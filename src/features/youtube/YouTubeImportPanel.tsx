import { useEffect, useState } from 'react'
import type { SongEntry } from '../../shared/types/index.ts'
import { useYouTubeAuth } from '../auth/youtube-auth-context.ts'
import { YouTubeApiError } from '../../services/youtube/client.ts'
import {
  addYouTubeVideos,
  createYouTubePlaylist,
  listMyYouTubePlaylists,
  type YouTubePlaylist,
  type VideoAddResult,
} from '../../services/youtube/playlists.ts'

type YouTubeImportPanelProps = {
  entries: readonly SongEntry[]
  onBack: () => void
}

export function YouTubeImportPanel({ entries, onBack }: YouTubeImportPanelProps) {
  const auth = useYouTubeAuth()
  const videos = uniqueVideoIds(entries)
  const [playlists, setPlaylists] = useState<YouTubePlaylist[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [privacy, setPrivacy] = useState<'private' | 'public'>('private')
  const [loading, setLoading] = useState(auth.isAuthenticated)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<VideoAddResult[] | null>(null)

  useEffect(() => {
    if (!auth.isAuthenticated) {
      return
    }
    let cancelled = false
    void listMyYouTubePlaylists(auth)
      .then((next) => {
        if (!cancelled) {
          setPlaylists(next)
          setSelectedId(next[0]?.id ?? null)
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(messageFor(caught))
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [auth])

  async function addTo(playlistId: string) {
    setAdding(true)
    setError(null)
    setResults(null)
    try {
      const added = await addYouTubeVideos({ tokenSource: auth, playlistId, videoIds: videos })
      setResults(added)
      if (added.some((item) => item.outcome === 'stopped')) {
        setError('Adding stopped before every video was saved. Videos already added were not removed.')
      }
    } catch (caught) {
      setError(messageFor(caught))
    } finally {
      setAdding(false)
    }
  }

  async function createAndAdd() {
    setAdding(true)
    setError(null)
    setResults(null)
    try {
      const created = await createYouTubePlaylist({ tokenSource: auth, title: name, privacy })
      setPlaylists((current) => [created, ...current])
      setSelectedId(created.id)
      const added = await addYouTubeVideos({ tokenSource: auth, playlistId: created.id, videoIds: videos })
      setResults(added)
    } catch (caught) {
      setError(messageFor(caught))
    } finally {
      setAdding(false)
    }
  }

  const addedCount = results?.filter((item) => item.outcome === 'added').length ?? 0
  const skippedCount = results?.filter((item) => item.outcome === 'skipped').length ?? 0

  return (
    <section aria-labelledby="youtube-import-title" className="mt-5 rounded-[28px] border border-line bg-panel p-4 sm:p-5">
      <h2 id="youtube-import-title" className="text-lg font-semibold tracking-[-0.03em]">Choose a YouTube playlist</h2>
      <p className="mt-2 text-sm leading-6 text-muted">
        {videos.length} {videos.length === 1 ? 'video is' : 'videos are'} ready. Each one is added on its own, and nothing is written until you confirm.
      </p>
      {!auth.isAuthenticated ? <p className="mt-3 text-sm text-spot">Connect YouTube in the header before adding videos.</p> : null}
      {loading ? <p className="mt-4 text-sm text-muted">Loading your playlists…</p> : null}
      {playlists.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {playlists.map((playlist) => (
            <li key={playlist.id}>
              <label className="flex items-center gap-3 rounded-2xl border border-line px-3 py-3 text-sm">
                <input
                  type="radio"
                  name="youtube-playlist"
                  checked={selectedId === playlist.id}
                  onChange={() => setSelectedId(playlist.id)}
                />
                <span className="min-w-0 flex-1 truncate font-medium">{playlist.title}</span>
                <span className="text-xs text-faint">{playlist.privacy}</span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="text-xs text-muted">
          New playlist
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 h-11 w-full rounded-2xl border border-line bg-field px-3 text-sm text-text outline-none focus-visible:border-youtube"
          />
        </label>
        <label className="text-xs text-muted">
          Privacy
          <select
            value={privacy}
            onChange={(event) => setPrivacy(event.target.value === 'public' ? 'public' : 'private')}
            className="mt-1 h-11 w-full rounded-2xl border border-line bg-field px-3 text-sm text-text sm:w-36"
          >
            <option value="private">Private</option>
            <option value="public">Public</option>
          </select>
        </label>
      </div>
      {error ? <p role="alert" className="mt-3 text-sm text-spot">{error}</p> : null}
      {results ? (
        <p className="mt-3 text-sm text-muted">Added {addedCount}. Skipped {skippedCount}.</p>
      ) : null}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={!auth.isAuthenticated || adding || !selectedId || videos.length === 0}
          onClick={() => {
            if (selectedId) {
              void addTo(selectedId)
            }
          }}
          className="inline-flex h-11 items-center justify-center rounded-full bg-youtube px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {adding ? 'Adding…' : 'Add to selected playlist'}
        </button>
        <button
          type="button"
          disabled={!auth.isAuthenticated || adding || name.trim().length === 0 || videos.length === 0}
          onClick={() => {
            void createAndAdd()
          }}
          className="inline-flex h-11 items-center justify-center rounded-full border border-line px-5 text-sm font-semibold text-text disabled:cursor-not-allowed disabled:opacity-50"
        >
          Create playlist and add
        </button>
        <button type="button" onClick={onBack} className="inline-flex h-11 items-center justify-center rounded-full px-4 text-sm text-muted">
          Back to songs
        </button>
      </div>
    </section>
  )
}

function uniqueVideoIds(entries: readonly SongEntry[]): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  for (const entry of entries) {
    const videoId = entry.youtubeVideoId
    if (!videoId || entry.issue || seen.has(videoId)) {
      continue
    }
    seen.add(videoId)
    ids.push(videoId)
  }
  return ids
}

function messageFor(error: unknown): string {
  if (error instanceof YouTubeApiError && error.kind === 'quota') {
    return 'YouTube’s daily limit is used up. Try again after it resets.'
  }
  if (error instanceof YouTubeApiError && error.kind === 'forbidden') {
    return 'YouTube refused the change. Reconnect and allow playlist access.'
  }
  return 'YouTube could not finish this change. Nothing uncertain was retried.'
}
