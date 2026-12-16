import type { PlatformId } from '../../app/platform.ts'
import { pageColumnClass } from '../../app/layout.ts'
import { SpotifyAccountControl } from '../../features/auth/SpotifyAccountControl.tsx'
import { YouTubeAccountControl } from '../../features/auth/YouTubeAccountControl.tsx'

type AppHeaderProps = {
  platform: PlatformId | null
  onNavigate: (platform: PlatformId | null) => void
}

const libraries: { id: PlatformId; label: string }[] = [
  { id: 'spotify', label: 'Spotify' },
  { id: 'youtube', label: 'YouTube' },
]

export function AppHeader({ platform, onNavigate }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-line/90 bg-ink/80 backdrop-blur-md">
        {platform === 'spotify' || platform === 'youtube' ? (
          <a
            href="#song-list"
            className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-30 focus:rounded-full focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink focus:outline-none"
          >
            Skip to song list
          </a>
        ) : null}
      <div className={`${pageColumnClass} flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3`}>
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate(null)}
            className="flex min-w-0 items-center gap-2.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <BrandMark />
            <span className="truncate text-[15px] font-semibold tracking-[-0.02em]">Playlist Importer</span>
          </button>
          {platform ? (
            <nav aria-label="Library" className="flex rounded-full border border-line bg-field p-1">
              {libraries.map((library) => {
                const current = platform === library.id
                return (
                  <button
                    key={library.id}
                    type="button"
                    aria-current={current ? 'page' : undefined}
                    onClick={() => onNavigate(library.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-150 ${switcherClass(library.id, current)}`}
                  >
                    {library.label}
                  </button>
                )
              })}
            </nav>
          ) : null}
        </div>
        {platform === 'spotify' ? <SpotifyAccountControl /> : null}
        {platform === 'youtube' ? <YouTubeAccountControl /> : null}
      </div>
    </header>
  )
}

function switcherClass(id: PlatformId, current: boolean): string {
  if (!current) {
    return 'text-muted hover:text-text'
  }
  if (id === 'youtube') {
    return 'bg-youtube text-white'
  }
  return 'bg-accent text-accent-ink'
}

function BrandMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="9" fill="#163226" />
      <rect x="8" y="9" width="10" height="2.4" rx="1.2" fill="#3ddc84" />
      <rect x="8" y="14.8" width="16" height="2.4" rx="1.2" fill="#f3f5f2" />
      <rect x="8" y="20.6" width="13" height="2.4" rx="1.2" fill="#ff4b4b" opacity="0.9" />
    </svg>
  )
}
