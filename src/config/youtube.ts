import type { AuthErrorCode } from '../shared/types/index.ts'

export const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
export const YOUTUBE_API_BASE_URL = 'https://www.googleapis.com/youtube/v3'
export const YOUTUBE_SCOPE = 'https://www.googleapis.com/auth/youtube'
export const YOUTUBE_REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
export const YOUTUBE_ACCESS_TOKEN_REFRESH_LEAD_MS = 60_000
export const YOUTUBE_PKCE_MAX_AGE_MS = 10 * 60 * 1000

export type YouTubeConfig = {
  clientId: string
  redirectUri: string
}

type YouTubeEnvSource = {
  VITE_YOUTUBE_CLIENT_ID?: string
  VITE_YOUTUBE_REDIRECT_URI?: string
}

export function readYouTubeConfig(source: YouTubeEnvSource = import.meta.env): YouTubeConfig {
  return {
    clientId: source.VITE_YOUTUBE_CLIENT_ID?.trim() ?? '',
    redirectUri: source.VITE_YOUTUBE_REDIRECT_URI?.trim() ?? '',
  }
}

export function isYouTubeConfigured(config: YouTubeConfig): boolean {
  return config.clientId.length > 0 && config.redirectUri.length > 0
}

export function missingYouTubeConfigMessage(config: YouTubeConfig): string | null {
  const missing: string[] = []
  if (!config.clientId) {
    missing.push('VITE_YOUTUBE_CLIENT_ID')
  }
  if (!config.redirectUri) {
    missing.push('VITE_YOUTUBE_REDIRECT_URI')
  }
  if (missing.length === 0) {
    return null
  }
  return `Add ${missing.join(' and ')} before connecting a YouTube account.`
}

export const youtubeAuthMessages: Record<AuthErrorCode, string> = {
  missing_configuration: 'YouTube sign-in is not configured yet.',
  access_denied: 'YouTube access was declined. You can connect again when you are ready.',
  invalid_state: 'The YouTube sign-in response could not be verified. Connect again.',
  missing_code: 'YouTube did not return an authorization code. Connect again.',
  missing_verifier: 'The YouTube sign-in session expired before it finished. Connect again.',
  expired_verifier: 'The YouTube sign-in session expired before it finished. Connect again.',
  token_exchange_failed: 'YouTube could not finish signing you in. Connect again.',
  refresh_failed: 'YouTube could not renew the connection. Connect again.',
  session_expired: 'Your YouTube connection expired. Connect again to continue.',
  invalid_grant: 'Your YouTube connection expired. Connect again to continue.',
  unauthorized: 'YouTube rejected the connection. Connect again.',
  forbidden: 'YouTube refused this request because the required permission was not granted.',
  rate_limited: 'YouTube is limiting requests right now. Wait a moment, then try again.',
  network: 'Could not reach YouTube. Check your connection and try again.',
  profile_failed: 'Signed in, but the YouTube channel could not be loaded.',
}
