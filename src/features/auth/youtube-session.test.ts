import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from './storage.ts'
import { YouTubeSession } from './youtube-session.ts'

const redirectUri = 'http://127.0.0.1:5173/youtube/callback'

describe('YouTube sign-in session', () => {
  it('exchanges the callback for a channel and returns to the YouTube section', async () => {
    const storage = createMemoryStorage()
    const location = fakeLocation('/youtube')
    const session = new YouTubeSession({
      config: { clientId: 'google-client', redirectUri },
      storage,
      location,
      now: () => 1_000,
      randomBytes: () => Uint8Array.from({ length: 64 }, () => 7),
      fetchImpl: async (input, init) => {
        const url = String(input)
        expect(url).not.toContain('client_secret')
        if (url === 'https://oauth2.googleapis.com/token') {
          const body = init?.body instanceof URLSearchParams ? init.body : new URLSearchParams()
          expect(body.get('grant_type')).toBe('authorization_code')
          expect(body.get('code_verifier')).toBeTruthy()
          expect(body.has('client_secret')).toBe(false)
          return json({
            access_token: 'access-token',
            refresh_token: 'refresh-token',
            expires_in: 3600,
            scope: 'https://www.googleapis.com/auth/youtube',
            token_type: 'Bearer',
          })
        }
        expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer access-token')
        return json({
          items: [{
            id: 'channel-1',
            snippet: { title: 'Ada', customUrl: '@ada', thumbnails: { default: { url: 'https://i.ytimg.com/ada.jpg' } } },
          }],
        })
      },
    })

    await session.connect()
    const authorize = new URL(location.assigned)
    location.pathname = '/youtube/callback'
    location.search = `?code=auth-code&state=${authorize.searchParams.get('state')}`
    await session.handleCallbackIfPresent()

    expect(location.pathname).toBe('/youtube')
    expect(session.getSnapshot()).toMatchObject({
      status: 'signed_in',
      account: { channelId: 'channel-1', title: 'Ada', profileUrl: 'https://www.youtube.com/@ada' },
      error: null,
    })
    expect(storage.get('youtube-playlist-importer.auth-session')).not.toContain('client_secret')
  })

  it('ignores a Spotify callback', async () => {
    let called = false
    const session = new YouTubeSession({
      config: { clientId: 'google-client', redirectUri },
      storage: createMemoryStorage(),
      location: fakeLocation('/callback', '?code=auth-code&state=abc'),
      fetchImpl: async () => {
        called = true
        return json({})
      },
    })

    await session.handleCallbackIfPresent()

    expect(called).toBe(false)
    expect(session.getSnapshot().status).toBe('signed_out')
  })
})

function fakeLocation(pathname: string, search = '') {
  return {
    pathname,
    search,
    assigned: '',
    assign(url: string) {
      this.assigned = url
    },
    replacePath(path: string) {
      this.pathname = path
      this.search = ''
    },
  }
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}
