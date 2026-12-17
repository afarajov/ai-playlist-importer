import { describe, expect, it } from 'vitest'
import { addYouTubeVideos, readPlaylists } from './playlists.ts'

describe('YouTube playlists', () => {
  it('reads the signed-in channel playlists', () => {
    expect(readPlaylists({
      items: [
        { id: 'PL123', snippet: { title: ' Night drive ' }, status: { privacyStatus: 'private' } },
        { id: 'bad id', snippet: { title: 'Skipped' } },
      ],
    })).toEqual([{ id: 'PL123', title: 'Night drive', privacy: 'private' }])
  })

  it('adds a video once and skips one that is already in the playlist', async () => {
    const posts: unknown[] = []
    const results = await addYouTubeVideos({
      playlistId: 'PL123',
      videoIds: ['dQw4w9WgXcQ', 'dQw4w9WgXcQ', 'jNQXAC9IVRw'],
      tokenSource: { getValidAccessToken: async () => 'token', forceRefreshAccessToken: async () => 'token' },
      fetchImpl: async (_input, init) => {
        posts.push(JSON.parse(String(init?.body)))
        const body = JSON.parse(String(init?.body)) as { snippet: { resourceId: { videoId: string } } }
        if (body.snippet.resourceId.videoId === 'jNQXAC9IVRw') {
          return new Response(JSON.stringify({ error: { errors: [{ reason: 'videoAlreadyInPlaylist' }] } }), { status: 409 })
        }
        return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } })
      },
    })

    expect(posts).toHaveLength(2)
    expect(results.map((result) => result.outcome)).toEqual(['added', 'skipped', 'skipped'])
  })

  it('stops when YouTube cannot say whether a later video was added', async () => {
    const results = await addYouTubeVideos({
      playlistId: 'PL123',
      videoIds: ['dQw4w9WgXcQ', 'jNQXAC9IVRw'],
      tokenSource: { getValidAccessToken: async () => 'token', forceRefreshAccessToken: async () => 'token' },
      fetchImpl: async () => new Response('{}', { status: 500 }),
    })

    expect(results).toEqual([{ videoId: 'dQw4w9WgXcQ', outcome: 'stopped' }])
  })
})
