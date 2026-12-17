import { describe, expect, it } from 'vitest'
import { buildYouTubeAuthorizationUrl } from './youtube-oauth.ts'
import { YOUTUBE_SCOPE } from '../../config/youtube.ts'

describe('YouTube authorization URL', () => {
  it('asks Google for offline access without a client secret', () => {
    const url = new URL(buildYouTubeAuthorizationUrl({
      clientId: 'google-client',
      redirectUri: 'http://127.0.0.1:5173/youtube/callback',
      codeChallenge: 'challenge',
      state: 'state-1',
    }))

    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
    expect(url.searchParams.get('client_id')).toBe('google-client')
    expect(url.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:5173/youtube/callback')
    expect(url.searchParams.get('response_type')).toBe('code')
    expect(url.searchParams.get('scope')).toBe(YOUTUBE_SCOPE)
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    expect(url.searchParams.get('access_type')).toBe('offline')
    expect(url.searchParams.get('prompt')).toBe('consent')
    expect(url.searchParams.has('client_secret')).toBe(false)
  })
})
