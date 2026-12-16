import {
  isYouTubeConfigured,
  missingYouTubeConfigMessage,
  readYouTubeConfig,
  YOUTUBE_ACCESS_TOKEN_REFRESH_LEAD_MS,
  YOUTUBE_PKCE_MAX_AGE_MS,
  YOUTUBE_REFRESH_MAX_AGE_MS,
  type YouTubeConfig,
} from '../../config/youtube.ts'
import type { AuthError, AuthErrorCode, AuthStatus, YouTubeAccount } from '../../shared/types/index.ts'
import { fetchYouTubeChannel } from '../../services/youtube/channel.ts'
import { oauthStatesMatch, parseAuthorizationCallback } from './oauth.ts'
import { createCodeChallenge, generateCodeVerifier, generateOauthState } from './pkce.ts'
import {
  browserSessionStorage,
  YOUTUBE_AUTH_SESSION_STORAGE_KEY,
  YOUTUBE_PKCE_STORAGE_KEY,
  type KeyValueStorage,
} from './storage.ts'
import { isYouTubeAuthError, youtubeAuthError, YouTubeAuthError } from './youtube-errors.ts'
import { buildYouTubeAuthorizationUrl } from './youtube-oauth.ts'
import { exchangeYouTubeCode, refreshYouTubeAccessToken } from './youtube-token.ts'

export type YouTubeAuthSnapshot = {
  status: AuthStatus
  account: YouTubeAccount | null
  error: AuthError | null
  isConfigured: boolean
  configurationMessage: string | null
  grantedScopes: readonly string[]
}

type BrowserLocation = {
  pathname: string
  search: string
  assign(url: string): void
  replacePath(path: string): void
}

type PersistedSession = {
  accessToken: string
  refreshToken: string
  accessTokenExpiresAt: number
  refreshTokenExpiresAt: number
  scope: string
  account: YouTubeAccount | null
}

type PkceTransaction = {
  verifier: string
  state: string
  createdAt: number
}

type SessionOptions = {
  config?: YouTubeConfig
  storage?: KeyValueStorage
  fetchImpl?: typeof fetch
  now?: () => number
  location?: BrowserLocation
  randomBytes?: (length: number) => Uint8Array
}

export class YouTubeSession {
  private readonly config: YouTubeConfig
  private readonly storage: KeyValueStorage
  private readonly fetchImpl: typeof fetch
  private readonly now: () => number
  private readonly location: BrowserLocation
  private readonly randomBytes?: (length: number) => Uint8Array
  private snapshot: YouTubeAuthSnapshot
  private statusOverride: AuthStatus | null = null
  private error: AuthError | null = null
  private refreshInFlight: Promise<string> | null = null
  private callbackInFlight: Promise<void> | null = null
  private readonly listeners = new Set<(snapshot: YouTubeAuthSnapshot) => void>()

  constructor(options: SessionOptions = {}) {
    this.config = options.config ?? readYouTubeConfig()
    this.storage = options.storage ?? browserSessionStorage()
    this.fetchImpl = options.fetchImpl ?? fetch
    this.now = options.now ?? Date.now
    this.location = options.location ?? createBrowserLocation()
    this.randomBytes = options.randomBytes
    const expired = this.discardExpiredRefresh()
    this.error = expired ? youtubeAuthError('session_expired') : null
    this.snapshot = this.compute()
  }

  getSnapshot(): YouTubeAuthSnapshot {
    return this.snapshot
  }

  subscribe(listener: (snapshot: YouTubeAuthSnapshot) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async connect(): Promise<void> {
    const missing = missingYouTubeConfigMessage(this.config)
    if (missing || !isYouTubeConfigured(this.config)) {
      this.fail('missing_configuration', missing ?? undefined)
      return
    }
    const verifier = generateCodeVerifier(this.randomBytes)
    const state = generateOauthState(this.randomBytes)
    const challenge = await createCodeChallenge(verifier)
    const transaction: PkceTransaction = { verifier, state, createdAt: this.now() }
    this.storage.set(YOUTUBE_PKCE_STORAGE_KEY, JSON.stringify(transaction))
    this.statusOverride = 'redirecting'
    this.error = null
    this.publish()
    this.location.assign(buildYouTubeAuthorizationUrl({
      clientId: this.config.clientId,
      redirectUri: this.config.redirectUri,
      codeChallenge: challenge,
      state,
    }))
  }

  disconnect(): void {
    this.storage.remove(YOUTUBE_AUTH_SESSION_STORAGE_KEY)
    this.storage.remove(YOUTUBE_PKCE_STORAGE_KEY)
    this.statusOverride = null
    this.error = null
    this.refreshInFlight = null
    this.publish()
  }

  handleCallbackIfPresent(): Promise<void> {
    if (this.callbackInFlight) {
      return this.callbackInFlight
    }
    const path = this.location.pathname.replace(/\/+$/, '') || '/'
    if (path !== '/youtube/callback') {
      return Promise.resolve()
    }
    const search = this.location.search
    this.location.replacePath('/youtube')
    this.callbackInFlight = this.finishCallback(search).finally(() => {
      this.callbackInFlight = null
    })
    return this.callbackInFlight
  }

  async getValidAccessToken(): Promise<string> {
    const session = this.readSession()
    if (!session) {
      throw new YouTubeAuthError('session_expired')
    }
    if (this.now() >= session.refreshTokenExpiresAt) {
      this.clearCredentials('session_expired')
      throw new YouTubeAuthError('session_expired')
    }
    if (this.now() < session.accessTokenExpiresAt - YOUTUBE_ACCESS_TOKEN_REFRESH_LEAD_MS) {
      return session.accessToken
    }
    return this.forceRefreshAccessToken()
  }

  forceRefreshAccessToken(): Promise<string> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.performRefresh().finally(() => {
        this.refreshInFlight = null
      })
    }
    return this.refreshInFlight
  }

  private async finishCallback(search: string): Promise<void> {
    this.statusOverride = 'exchanging'
    this.error = null
    this.publish()
    const transaction = this.takePkceTransaction()
    const callback = parseAuthorizationCallback(search)
    if (!transaction) {
      this.fail('missing_verifier')
      return
    }
    if (this.now() - transaction.createdAt > YOUTUBE_PKCE_MAX_AGE_MS) {
      this.fail('expired_verifier')
      return
    }
    if (!oauthStatesMatch(transaction.state, callback.state)) {
      this.fail('invalid_state')
      return
    }
    if (callback.kind === 'error') {
      this.fail(callback.error === 'access_denied' ? 'access_denied' : 'token_exchange_failed')
      return
    }
    if (!callback.code) {
      this.fail('missing_code')
      return
    }
    try {
      const tokens = await exchangeYouTubeCode({
        clientId: this.config.clientId,
        code: callback.code,
        redirectUri: this.config.redirectUri,
        codeVerifier: transaction.verifier,
        fetchImpl: this.fetchImpl,
      })
      const authorizedAt = this.now()
      this.writeSession({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken ?? '',
        accessTokenExpiresAt: authorizedAt + tokens.expiresIn * 1000,
        refreshTokenExpiresAt: authorizedAt + YOUTUBE_REFRESH_MAX_AGE_MS,
        scope: tokens.scope,
        account: null,
      })
      this.statusOverride = null
      this.publish()
      await this.loadChannel()
    } catch (error) {
      this.failFrom(error, 'token_exchange_failed')
    }
  }

  private async loadChannel(): Promise<void> {
    try {
      const account = await fetchYouTubeChannel(this, this.fetchImpl)
      const current = this.readSession()
      if (!current) {
        return
      }
      this.writeSession({ ...current, account })
      this.error = null
      this.publish()
    } catch (error) {
      this.error = isYouTubeAuthError(error) ? youtubeAuthError(error.code) : youtubeAuthError('profile_failed')
      this.publish()
    }
  }

  private async performRefresh(): Promise<string> {
    const session = this.readSession()
    if (!session) {
      this.clearCredentials('session_expired')
      throw new YouTubeAuthError('session_expired')
    }
    if (this.now() >= session.refreshTokenExpiresAt) {
      this.clearCredentials('session_expired')
      throw new YouTubeAuthError('session_expired')
    }
    try {
      const tokens = await refreshYouTubeAccessToken({
        clientId: this.config.clientId,
        refreshToken: session.refreshToken,
        fetchImpl: this.fetchImpl,
      })
      const refreshedAt = this.now()
      this.writeSession({
        ...session,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken ?? session.refreshToken,
        accessTokenExpiresAt: refreshedAt + tokens.expiresIn * 1000,
        scope: tokens.scope || session.scope,
      })
      this.error = null
      this.publish()
      return tokens.accessToken
    } catch (error) {
      const code = isYouTubeAuthError(error) && (error.code === 'invalid_grant' || error.code === 'refresh_failed')
        ? error.code
        : 'refresh_failed'
      this.clearCredentials(code)
      throw new YouTubeAuthError(code)
    }
  }

  private takePkceTransaction(): PkceTransaction | null {
    const raw = this.storage.get(YOUTUBE_PKCE_STORAGE_KEY)
    this.storage.remove(YOUTUBE_PKCE_STORAGE_KEY)
    if (!raw) {
      return null
    }
    try {
      const parsed = JSON.parse(raw) as Partial<PkceTransaction>
      if (typeof parsed.verifier !== 'string' || typeof parsed.state !== 'string' || typeof parsed.createdAt !== 'number') {
        return null
      }
      return { verifier: parsed.verifier, state: parsed.state, createdAt: parsed.createdAt }
    } catch {
      return null
    }
  }

  private readSession(): PersistedSession | null {
    const raw = this.storage.get(YOUTUBE_AUTH_SESSION_STORAGE_KEY)
    if (!raw) {
      return null
    }
    try {
      const parsed = JSON.parse(raw) as Partial<PersistedSession>
      if (!isPersistedSession(parsed)) {
        this.storage.remove(YOUTUBE_AUTH_SESSION_STORAGE_KEY)
        return null
      }
      return parsed
    } catch {
      this.storage.remove(YOUTUBE_AUTH_SESSION_STORAGE_KEY)
      return null
    }
  }

  private writeSession(session: PersistedSession): void {
    this.storage.set(YOUTUBE_AUTH_SESSION_STORAGE_KEY, JSON.stringify(session))
  }

  private discardExpiredRefresh(): boolean {
    const session = this.readSession()
    if (!session || this.now() < session.refreshTokenExpiresAt) {
      return false
    }
    this.storage.remove(YOUTUBE_AUTH_SESSION_STORAGE_KEY)
    return true
  }

  private clearCredentials(code: AuthErrorCode): void {
    this.storage.remove(YOUTUBE_AUTH_SESSION_STORAGE_KEY)
    this.statusOverride = null
    this.error = youtubeAuthError(code)
    this.publish()
  }

  private fail(code: AuthErrorCode, message?: string): void {
    this.statusOverride = null
    this.error = message ? { code, message } : youtubeAuthError(code)
    this.publish()
  }

  private failFrom(error: unknown, fallback: AuthErrorCode): void {
    if (isYouTubeAuthError(error)) {
      this.fail(error.code)
      return
    }
    this.fail(fallback)
  }

  private compute(): YouTubeAuthSnapshot {
    const session = this.readSession()
    const configured = isYouTubeConfigured(this.config)
    const status = this.statusOverride ?? (session ? 'signed_in' : 'signed_out')
    return {
      status,
      account: session?.account ?? null,
      error: this.error,
      isConfigured: configured,
      configurationMessage: missingYouTubeConfigMessage(this.config),
      grantedScopes: session?.scope.split(' ').filter(Boolean) ?? [],
    }
  }

  private publish(): void {
    this.snapshot = this.compute()
    for (const listener of this.listeners) {
      listener(this.snapshot)
    }
  }
}

function isPersistedSession(value: Partial<PersistedSession>): value is PersistedSession {
  return typeof value.accessToken === 'string'
    && value.accessToken.length > 0
    && typeof value.refreshToken === 'string'
    && value.refreshToken.length > 0
    && typeof value.accessTokenExpiresAt === 'number'
    && typeof value.refreshTokenExpiresAt === 'number'
    && typeof value.scope === 'string'
    && (value.account === null || value.account === undefined || isAccount(value.account))
    && value.account !== undefined
}

function isAccount(value: unknown): value is YouTubeAccount {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const account = value as Partial<YouTubeAccount>
  return typeof account.channelId === 'string'
    && (account.title === null || typeof account.title === 'string')
    && (account.imageUrl === null || typeof account.imageUrl === 'string')
    && (account.profileUrl === null || typeof account.profileUrl === 'string')
}

function createBrowserLocation(): BrowserLocation {
  return {
    get pathname() {
      return window.location.pathname
    },
    get search() {
      return window.location.search
    },
    assign(url: string) {
      window.location.assign(url)
    },
    replacePath(path: string) {
      window.history.replaceState(null, '', path)
    },
  }
}

let activeSession: YouTubeSession | null = null

export function getYouTubeSession(): YouTubeSession {
  if (!activeSession) {
    activeSession = new YouTubeSession()
  }
  return activeSession
}

export function resetYouTubeSessionForTests(): void {
  activeSession = null
}
