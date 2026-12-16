import { GOOGLE_TOKEN_URL } from '../../config/youtube.ts'
import type { AuthErrorCode } from '../../shared/types/index.ts'
import { YouTubeAuthError } from './youtube-errors.ts'

export type YouTubeTokenSet = {
  accessToken: string
  refreshToken: string | null
  expiresIn: number
  scope: string
}

export function exchangeYouTubeCode(input: {
  clientId: string
  code: string
  redirectUri: string
  codeVerifier: string
  fetchImpl: typeof fetch
}): Promise<YouTubeTokenSet> {
  return requestYouTubeToken({
    fetchImpl: input.fetchImpl,
    failure: 'token_exchange_failed',
    requireRefreshToken: true,
    body: new URLSearchParams({
      client_id: input.clientId,
      grant_type: 'authorization_code',
      code: input.code,
      redirect_uri: input.redirectUri,
      code_verifier: input.codeVerifier,
    }),
  })
}

export function refreshYouTubeAccessToken(input: {
  clientId: string
  refreshToken: string
  fetchImpl: typeof fetch
}): Promise<YouTubeTokenSet> {
  return requestYouTubeToken({
    fetchImpl: input.fetchImpl,
    failure: 'refresh_failed',
    requireRefreshToken: false,
    body: new URLSearchParams({
      client_id: input.clientId,
      grant_type: 'refresh_token',
      refresh_token: input.refreshToken,
    }),
  })
}

async function requestYouTubeToken(input: {
  body: URLSearchParams
  fetchImpl: typeof fetch
  failure: Extract<AuthErrorCode, 'token_exchange_failed' | 'refresh_failed'>
  requireRefreshToken: boolean
}): Promise<YouTubeTokenSet> {
  let response: Response
  try {
    response = await input.fetchImpl.call(globalThis, GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: input.body,
    })
  } catch (error) {
    if (error instanceof YouTubeAuthError) {
      throw error
    }
    throw new YouTubeAuthError('network')
  }

  const body = await readJson(response)
  if (isInvalidGrant(body)) {
    throw new YouTubeAuthError('invalid_grant')
  }
  if (!response.ok) {
    throw new YouTubeAuthError(input.failure)
  }
  return parseTokenSet(body, input.requireRefreshToken, input.failure)
}

function parseTokenSet(
  body: unknown,
  requireRefreshToken: boolean,
  failure: 'token_exchange_failed' | 'refresh_failed',
): YouTubeTokenSet {
  if (!isRecord(body)) {
    throw new YouTubeAuthError(failure)
  }
  if (body.token_type !== undefined && body.token_type !== 'Bearer') {
    throw new YouTubeAuthError(failure)
  }
  const accessToken = body.access_token
  const expiresIn = body.expires_in
  const refreshToken = body.refresh_token
  if (typeof accessToken !== 'string' || accessToken.length === 0) {
    throw new YouTubeAuthError(failure)
  }
  if (typeof expiresIn !== 'number' || !Number.isFinite(expiresIn) || expiresIn <= 0) {
    throw new YouTubeAuthError(failure)
  }
  if (requireRefreshToken && (typeof refreshToken !== 'string' || refreshToken.length === 0)) {
    throw new YouTubeAuthError(failure)
  }
  if (refreshToken !== undefined && typeof refreshToken !== 'string') {
    throw new YouTubeAuthError(failure)
  }
  return {
    accessToken,
    refreshToken: typeof refreshToken === 'string' && refreshToken.length > 0 ? refreshToken : null,
    expiresIn,
    scope: typeof body.scope === 'string' ? body.scope : '',
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function isInvalidGrant(body: unknown): boolean {
  return isRecord(body) && body.error === 'invalid_grant'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
