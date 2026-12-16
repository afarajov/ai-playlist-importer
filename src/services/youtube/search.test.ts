import { describe, expect, it } from 'vitest'
import { chooseVideo, searchMusicVideos } from './search.ts'

describe('YouTube video choice', () => {
  it('prefers the candidate whose title and channel match the song', () => {
    const chosen = chooseVideo('Radiohead', 'Creep', [
      { videoId: 'aaaaaaaaaaa', title: 'Random clip', channel: 'Someone' },
      { videoId: 'bbbbbbbbbbb', title: 'Radiohead - Creep (Official Audio)', channel: 'Radiohead' },
    ])

    expect(chosen?.videoId).toBe('bbbbbbbbbbb')
  })

  it('keeps the first result when nothing in the text matches', () => {
    const chosen = chooseVideo('Radiohead', 'Creep', [
      { videoId: 'aaaaaaaaaaa', title: 'Live somewhere', channel: 'A fan' },
      { videoId: 'bbbbbbbbbbb', title: 'Another clip', channel: 'B fan' },
    ])

    expect(chosen?.videoId).toBe('aaaaaaaaaaa')
  })

  it('searches the music category, then the wider catalog when that is empty', async () => {
    const paths: string[] = []
    const videos = await searchMusicVideos({
      artist: 'Radiohead',
      title: 'Creep',
      tokenSource: { getValidAccessToken: async () => 'token', forceRefreshAccessToken: async () => 'token' },
      fetchImpl: async (input) => {
        const url = String(input)
        paths.push(url)
        if (url.includes('videoCategoryId=10')) {
          return json({ items: [] })
        }
        return json({
          items: [{ id: { videoId: 'dQw4w9WgXcQ' }, snippet: { title: 'Creep', channelTitle: 'Radiohead' } }],
        })
      },
    })

    expect(paths).toHaveLength(2)
    expect(paths[0]).toContain('videoCategoryId=10')
    expect(videos).toEqual([{ videoId: 'dQw4w9WgXcQ', title: 'Creep', channel: 'Radiohead' }])
  })
})

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}
