import { YOUTUBE_API_BASE_URL } from '../../config/youtube.ts'
import { YouTubeAuthError } from '../../features/auth/youtube-errors.ts'

export type YouTubeTokenSource = {
  getValidAccessToken(): Promise<string>
  forceRefreshAccessToken(): Promise<string>
}

export type YouTubeFailureKind = 'quota' | 'duplicate' | 'rejected' | 'forbidden' | 'network' | 'request_failed'

export class YouTubeApiError extends Error {
  readonly kind: YouTubeFailureKind
  readonly status: number | null

  constructor(kind: YouTubeFailureKind, status: number | null = null) {
    super(kind)
    this.name = 'YouTubeApiError'
    this.kind = kind
    this.status = status
  }
}

type YouTubeRequest = {
  path: string
  tokenSource: YouTubeTokenSource
  fetchImpl?: typeof fetch
  method?: 'GET' | 'POST'
  body?: unknown
  signal?: AbortSignal
}

export async function youtubeJson<T>(request: YouTubeRequest): Promise<T> {
  const fetchImpl = request.fetchImpl ?? fetch
  const token = await request.tokenSource.getValidAccessToken()
  const first = await send(fetchImpl, request, token)
  if (first.response.status !== 401) {
    return parseSuccess<T>(first.response, first.body)
  }
  const refreshed = await request.tokenSource.forceRefreshAccessToken()
  const second = await send(fetchImpl, request, refreshed)
  return parseSuccess<T>(second.response, second.body)
}

async function send(
  fetchImpl: typeof fetch,
  request: YouTubeRequest,
  accessToken: string,
): Promise<{ response: Response; body: unknown }> {
  const path = request.path.startsWith('/') ? request.path : `/${request.path}`
  let response: Response
  try {
    response = await fetchImpl.call(globalThis, `${YOUTUBE_API_BASE_URL}${path}`, {
      method: request.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
        ...(request.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
      signal: request.signal,
    })
  } catch (error) {
    if (error instanceof YouTubeAuthError || error instanceof YouTubeApiError) {
      throw error
    }
    if (isAbort(error)) {
      throw error
    }
    throw new YouTubeApiError('network')
  }
  const body = await readJson(response)
  return { response, body }
}

function parseSuccess<T>(response: Response, body: unknown): T {
  if (response.ok) {
    return body as T
  }
  const reason = errorReason(body)
  if (response.status === 409) {
    throw new YouTubeApiError('duplicate', response.status)
  }
  if (response.status === 400 || response.status === 404) {
    throw new YouTubeApiError('rejected', response.status)
  }
  if (reason === 'quotaExceeded') {
    throw new YouTubeApiError('quota', response.status)
  }
  if (response.status === 403) {
    throw new YouTubeApiError('forbidden', response.status)
  }
  throw new YouTubeApiError('request_failed', response.status)
}

function errorReason(body: unknown): string {
  if (typeof body !== 'object' || body === null || !('error' in body)) {
    return ''
  }
  const error = body.error
  if (typeof error !== 'object' || error === null || !('errors' in error)) {
    return ''
  }
  const errors = error.errors
  if (!Array.isArray(errors) || typeof errors[0] !== 'object' || errors[0] === null) {
    return ''
  }
  const reason = (errors[0] as { reason?: unknown }).reason
  return typeof reason === 'string' ? reason : ''
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function isAbort(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError'
}
