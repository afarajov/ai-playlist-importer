import type { YouTubeAccount } from '../../shared/types/index.ts'
import { YouTubeAuthError } from '../../features/auth/youtube-errors.ts'
import { youtubeJson, type YouTubeTokenSource } from './client.ts'

export async function fetchYouTubeChannel(
  tokenSource: YouTubeTokenSource,
  fetchImpl?: typeof fetch,
): Promise<YouTubeAccount> {
  const body = await youtubeJson<unknown>({
    path: '/channels?part=snippet&mine=true',
    tokenSource,
    fetchImpl,
  })
  const account = readChannel(body)
  if (!account) {
    throw new YouTubeAuthError('profile_failed')
  }
  return account
}

export function readChannel(body: unknown): YouTubeAccount | null {
  if (typeof body !== 'object' || body === null || !('items' in body) || !Array.isArray(body.items)) {
    return null
  }
  const item = body.items[0]
  if (typeof item !== 'object' || item === null) {
    return null
  }
  const record = item as { id?: unknown; snippet?: unknown }
  if (typeof record.id !== 'string' || record.id.length === 0 || typeof record.snippet !== 'object' || record.snippet === null) {
    return null
  }
  const snippet = record.snippet as { title?: unknown; customUrl?: unknown; thumbnails?: unknown }
  const handle = typeof snippet.customUrl === 'string' && snippet.customUrl.length > 0 ? snippet.customUrl : null
  return {
    channelId: record.id,
    title: typeof snippet.title === 'string' && snippet.title.length > 0 ? snippet.title : null,
    imageUrl: thumbnailUrl(snippet.thumbnails),
    profileUrl: handle ? `https://www.youtube.com/${handle.startsWith('@') ? handle : `@${handle}`}` : `https://www.youtube.com/channel/${record.id}`,
  }
}

function thumbnailUrl(value: unknown): string | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }
  const thumbs = value as { default?: { url?: unknown }; medium?: { url?: unknown } }
  const url = thumbs.medium?.url ?? thumbs.default?.url
  return typeof url === 'string' && url.startsWith('https://') ? url : null
}
