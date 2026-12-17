import { youtubeJson, type YouTubeTokenSource } from './client.ts'

export type YouTubeVideoCandidate = {
  videoId: string
  title: string
  channel: string
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/

export async function searchMusicVideos(input: {
  tokenSource: YouTubeTokenSource
  artist: string
  title: string
  fetchImpl?: typeof fetch
  signal?: AbortSignal
}): Promise<YouTubeVideoCandidate[]> {
  const query = `${input.artist} ${input.title}`.trim()
  const categorized = await searchVideos(input, query, true)
  if (categorized.length > 0) {
    return categorized
  }
  return searchVideos(input, query, false)
}

export function chooseVideo(
  artist: string,
  title: string,
  candidates: readonly YouTubeVideoCandidate[],
): YouTubeVideoCandidate | null {
  if (candidates.length === 0) {
    return null
  }
  return [...candidates].sort((left, right) => score(artist, title, right) - score(artist, title, left))[0] ?? null
}

async function searchVideos(
  input: {
    tokenSource: YouTubeTokenSource
    fetchImpl?: typeof fetch
    signal?: AbortSignal
  },
  query: string,
  musicCategory: boolean,
): Promise<YouTubeVideoCandidate[]> {
  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    maxResults: '5',
    q: query,
  })
  if (musicCategory) {
    params.set('videoCategoryId', '10')
  }
  const body = await youtubeJson<unknown>({
    path: `/search?${params.toString()}`,
    tokenSource: input.tokenSource,
    fetchImpl: input.fetchImpl,
    signal: input.signal,
  })
  return readCandidates(body)
}

function readCandidates(body: unknown): YouTubeVideoCandidate[] {
  if (typeof body !== 'object' || body === null || !('items' in body) || !Array.isArray(body.items)) {
    return []
  }
  const videos: YouTubeVideoCandidate[] = []
  for (const item of body.items) {
    if (typeof item !== 'object' || item === null) {
      continue
    }
    const record = item as { id?: { videoId?: unknown }; snippet?: { title?: unknown; channelTitle?: unknown } }
    const videoId = record.id?.videoId
    const title = record.snippet?.title
    const channel = record.snippet?.channelTitle
    if (typeof videoId !== 'string' || !VIDEO_ID.test(videoId) || typeof title !== 'string' || typeof channel !== 'string') {
      continue
    }
    videos.push({ videoId, title, channel })
  }
  return videos
}

function score(artist: string, title: string, candidate: YouTubeVideoCandidate): number {
  const haystack = normalize(`${candidate.title} ${candidate.channel}`)
  let value = 0
  const normalizedTitle = normalize(title)
  const normalizedArtist = normalize(artist)
  if (normalizedTitle && haystack.includes(normalizedTitle)) {
    value += 60
  }
  if (normalizedArtist && haystack.includes(normalizedArtist)) {
    value += 30
  }
  if (/official audio|topic/.test(haystack)) {
    value += 10
  }
  return value
}

function normalize(value: string): string {
  return value.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}
