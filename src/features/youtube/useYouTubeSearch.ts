import { useRef, useState } from 'react'
import type { SearchProgress } from '../matching/useSpotifyMatching.ts'
import type { SongEntry } from '../../shared/types/index.ts'
import { YouTubeApiError } from '../../services/youtube/client.ts'
import { chooseVideo, searchMusicVideos } from '../../services/youtube/search.ts'
import { useYouTubeAuth } from '../auth/youtube-auth-context.ts'

const SEARCH_GAP_MS = 200

export function useYouTubeSearch() {
  const auth = useYouTubeAuth()
  const [progress, setProgress] = useState<SearchProgress | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [titles, setTitles] = useState<Record<string, string>>({})
  const abortRef = useRef<AbortController | null>(null)

  async function search(entries: readonly SongEntry[], onVideo: (songId: string, videoId: string) => void) {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const targets = entries.filter((entry) => !entry.youtubeVideoId && entry.artist.trim() && entry.title.trim() && !entry.issue)
    setNotice(null)
    setProgress({ active: true, total: targets.length, completed: 0, matched: 0, needsReview: 0, notFound: 0, errors: 0 })
    let completed = 0
    let matched = 0
    let notFound = 0
    let stoppedMessage: string | null = null
    for (const entry of targets) {
      if (controller.signal.aborted) {
        break
      }
      try {
        const candidates = await searchMusicVideos({
          tokenSource: auth,
          artist: entry.artist,
          title: entry.title,
          signal: controller.signal,
        })
        const chosen = chooseVideo(entry.artist, entry.title, candidates)
        if (chosen) {
          matched += 1
          onVideo(entry.id, chosen.videoId)
          setTitles((current) => ({ ...current, [entry.id]: `${chosen.title} · ${chosen.channel}` }))
        } else {
          notFound += 1
        }
      } catch (error) {
        if (isAbort(error)) {
          break
        }
        const quota = error instanceof YouTubeApiError && error.kind === 'quota'
        stoppedMessage = quota
          ? 'YouTube’s daily search limit is used up. Links you already have can still be added.'
          : 'YouTube search stopped before every song was checked.'
        break
      }
      completed += 1
      setProgress({ active: true, total: targets.length, completed, matched, needsReview: 0, notFound, errors: 0 })
      if (completed < targets.length) {
        await wait(SEARCH_GAP_MS, controller.signal)
      }
    }
    setProgress((current) => current ? { ...current, active: false, completed, matched, notFound } : current)
    if (stoppedMessage) {
      setNotice(stoppedMessage)
    } else if (notFound > 0) {
      setNotice(`${notFound} ${notFound === 1 ? 'song has' : 'songs have'} no YouTube video.`)
    }
  }

  function cancel() {
    abortRef.current?.abort()
  }

  return {
    progress,
    notice,
    titles,
    search,
    cancel,
    isAuthenticated: auth.isAuthenticated,
  }
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      resolve()
    }, { once: true })
  })
}

function isAbort(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError'
}
