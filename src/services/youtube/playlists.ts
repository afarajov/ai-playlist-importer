import { youtubeJson, YouTubeApiError, type YouTubeTokenSource } from './client.ts'

export type YouTubePlaylist = {
  id: string
  title: string
  privacy: 'private' | 'public' | 'unlisted'
}

export type VideoAddResult = {
  videoId: string
  outcome: 'added' | 'skipped' | 'failed' | 'stopped'
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/
const PLAYLIST_ID = /^[A-Za-z0-9_-]+$/

export async function listMyYouTubePlaylists(
  tokenSource: YouTubeTokenSource,
  fetchImpl?: typeof fetch,
): Promise<YouTubePlaylist[]> {
  const body = await youtubeJson<unknown>({
    path: '/playlists?part=snippet,status&mine=true&maxResults=50',
    tokenSource,
    fetchImpl,
  })
  return readPlaylists(body)
}

export function readPlaylists(body: unknown): YouTubePlaylist[] {
  if (typeof body !== 'object' || body === null || !('items' in body) || !Array.isArray(body.items)) {
    return []
  }
  const playlists: YouTubePlaylist[] = []
  for (const item of body.items) {
    if (typeof item !== 'object' || item === null) {
      continue
    }
    const record = item as { id?: unknown; snippet?: { title?: unknown }; status?: { privacyStatus?: unknown } }
    if (typeof record.id !== 'string' || !PLAYLIST_ID.test(record.id)) {
      continue
    }
    const title = record.snippet?.title
    playlists.push({
      id: record.id,
      title: typeof title === 'string' && title.trim() ? title.trim() : 'Untitled playlist',
      privacy: privacyOf(record.status?.privacyStatus),
    })
  }
  return playlists
}

export async function createYouTubePlaylist(input: {
  tokenSource: YouTubeTokenSource
  title: string
  privacy: 'private' | 'public'
  fetchImpl?: typeof fetch
}): Promise<YouTubePlaylist> {
  const title = input.title.trim()
  if (!title) {
    throw new YouTubeApiError('rejected')
  }
  const body = await youtubeJson<unknown>({
    path: '/playlists?part=snippet,status',
    method: 'POST',
    tokenSource: input.tokenSource,
    fetchImpl: input.fetchImpl,
    body: {
      snippet: { title, description: 'Created with Playlist Importer' },
      status: { privacyStatus: input.privacy },
    },
  })
  const created = readPlaylists({ items: [body] })[0]
  if (!created) {
    throw new YouTubeApiError('request_failed')
  }
  return created
}

export async function addYouTubeVideos(input: {
  tokenSource: YouTubeTokenSource
  playlistId: string
  videoIds: readonly string[]
  fetchImpl?: typeof fetch
}): Promise<VideoAddResult[]> {
  if (!PLAYLIST_ID.test(input.playlistId)) {
    throw new YouTubeApiError('rejected')
  }
  const results: VideoAddResult[] = []
  const seen = new Set<string>()
  for (const videoId of input.videoIds) {
    if (!VIDEO_ID.test(videoId) || seen.has(videoId)) {
      results.push({ videoId, outcome: 'skipped' })
      continue
    }
    seen.add(videoId)
    try {
      await youtubeJson({
        path: '/playlistItems?part=snippet',
        method: 'POST',
        tokenSource: input.tokenSource,
        fetchImpl: input.fetchImpl,
        body: {
          snippet: {
            playlistId: input.playlistId,
            resourceId: { kind: 'youtube#video', videoId },
          },
        },
      })
      results.push({ videoId, outcome: 'added' })
    } catch (error) {
      if (!(error instanceof YouTubeApiError)) {
        results.push({ videoId, outcome: 'stopped' })
        break
      }
      if (error.kind === 'duplicate' || error.kind === 'rejected') {
        results.push({ videoId, outcome: error.kind === 'duplicate' ? 'skipped' : 'failed' })
        continue
      }
      results.push({ videoId, outcome: 'stopped' })
      break
    }
  }
  return results
}

function privacyOf(value: unknown): YouTubePlaylist['privacy'] {
  if (value === 'public' || value === 'private' || value === 'unlisted') {
    return value
  }
  return 'private'
}
