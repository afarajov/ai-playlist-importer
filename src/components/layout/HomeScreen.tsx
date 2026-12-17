import type { PlatformId } from '../../app/platform.ts'

type HomeScreenProps = {
  onOpen: (platform: PlatformId) => void
}

const libraries: {
  id: PlatformId
  label: string
  detail: string
  action: string
}[] = [
  {
    id: 'spotify',
    label: 'Spotify',
    detail: 'Create or update a playlist on your Spotify account.',
    action: 'Open Spotify',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    detail: 'Create or update a playlist of videos on your channel.',
    action: 'Open YouTube',
  },
]

export function HomeScreen({ onOpen }: HomeScreenProps) {
  return (
    <section aria-labelledby="home-heading">
      <p className="text-sm font-medium tracking-wide text-muted">Two libraries</p>
      <h1
        id="home-heading"
        className="mt-3 max-w-[12ch] text-[2.6rem] leading-[1.02] font-semibold tracking-[-0.05em] text-balance sm:max-w-none sm:text-[3.25rem]"
      >
        One list. Two places to keep it.
      </h1>
      <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted sm:text-base">
        Prepare the songs, check the matches, then send them to Spotify or YouTube. Nothing is
        saved until you confirm.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {libraries.map((library) => (
          <button
            key={library.id}
            type="button"
            aria-label={library.action}
            onClick={() => onOpen(library.id)}
            className={`flex min-h-56 flex-col rounded-[1.75rem] border border-line bg-panel/90 p-6 text-left shadow-[inset_0_1px_0_rgb(255_255_255/0.04)] transition-colors duration-150 hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 ${
              library.id === 'spotify'
                ? 'focus-visible:outline-accent'
                : 'focus-visible:outline-youtube'
            }`}
          >
            <span
              className={`h-1 w-10 rounded-full ${library.id === 'spotify' ? 'bg-accent' : 'bg-youtube'}`}
              aria-hidden="true"
            />
            <span className="mt-auto pt-10 text-xl font-semibold tracking-[-0.03em]">{library.label}</span>
            <span className="mt-2 text-sm leading-relaxed text-muted">{library.detail}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
