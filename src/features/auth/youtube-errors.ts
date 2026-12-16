import { youtubeAuthMessages } from '../../config/youtube.ts'
import type { AuthError, AuthErrorCode } from '../../shared/types/index.ts'

export class YouTubeAuthError extends Error {
  readonly code: AuthErrorCode

  constructor(code: AuthErrorCode, message = youtubeAuthMessages[code]) {
    super(message)
    this.name = 'YouTubeAuthError'
    this.code = code
  }
}

export function youtubeAuthError(code: AuthErrorCode, message = youtubeAuthMessages[code]): AuthError {
  return { code, message }
}

export function isYouTubeAuthError(error: unknown): error is YouTubeAuthError {
  return error instanceof YouTubeAuthError
}
