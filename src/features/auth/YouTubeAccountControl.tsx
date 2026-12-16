import { useEffect, useId, useRef, useState } from 'react'
import type { AuthError, AuthStatus, YouTubeAccount } from '../../shared/types/index.ts'
import { useYouTubeAuth } from './youtube-auth-context.ts'

const connectButtonClass =
  'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-line-strong bg-ink-raised px-3.5 text-sm font-medium text-text transition-colors hover:border-youtube/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-youtube'

export function YouTubeAccountControl() {
  const auth = useYouTubeAuth()
  return (
    <YouTubeAccountControlView
      status={auth.status}
      isConfigured={auth.isConfigured}
      account={auth.account}
      error={auth.error}
      configurationMessage={auth.configurationMessage}
      onConnect={() => {
        void auth.connect()
      }}
      onDisconnect={auth.disconnect}
    />
  )
}

export function YouTubeAccountControlView({
  status,
  isConfigured,
  account,
  error,
  configurationMessage,
  onConnect,
  onDisconnect,
}: {
  status: AuthStatus
  isConfigured: boolean
  account: YouTubeAccount | null
  error: AuthError | null
  configurationMessage: string | null
  onConnect: () => void
  onDisconnect: () => void
}) {
  const isLoading = status === 'redirecting' || status === 'exchanging'
  const banner = error?.message ?? (status === 'signed_out' && !isConfigured ? configurationMessage : null)

  return (
    <>
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        {status === 'signed_in' ? (
          <AccountMenu account={account} onDisconnect={onDisconnect} />
        ) : (
          <>
            {!isConfigured && !isLoading ? (
              <p className="flex items-center gap-2 text-xs text-muted">
                <span className="size-1.5 shrink-0 rounded-full bg-spot" aria-hidden="true" />
                Not configured
              </p>
            ) : null}
            <button
              type="button"
              className={isLoading || !isConfigured ? `${connectButtonClass} cursor-not-allowed text-muted` : connectButtonClass}
              disabled={isLoading || !isConfigured}
              aria-busy={isLoading || undefined}
              onClick={onConnect}
            >
              {isLoading ? 'Connecting…' : 'Connect YouTube'}
            </button>
          </>
        )}
      </div>
      {banner ? (
        <p className="basis-full text-xs leading-5 text-spot" role={error ? 'alert' : undefined}>
          {banner}
        </p>
      ) : null}
    </>
  )
}

function AccountMenu({ account, onDisconnect }: { account: YouTubeAccount | null; onDisconnect: () => void }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const label = account?.title || 'YouTube channel'
  const profileUrl = account?.profileUrl?.startsWith('https://') ? account.profileUrl : null

  useEffect(() => {
    if (!open) {
      return
    }
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        className="inline-flex h-10 max-w-[12rem] items-center gap-2 rounded-full border border-line-strong bg-ink-raised py-1 pr-3 pl-1.5 text-sm font-medium text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-youtube sm:max-w-[16rem]"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => {
          setOpen((current) => !current)
        }}
      >
        <span aria-hidden="true" className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#3a1212] text-[10px] font-semibold text-youtube">
          {initials(account?.title ?? null)}
        </span>
        <span className="truncate">{label}</span>
        <span className="size-1.5 shrink-0 rounded-full bg-youtube" aria-hidden="true" />
      </button>
      {open ? (
        <div id={menuId} role="menu" aria-label="YouTube account" className="absolute right-0 z-30 mt-2 w-64 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-line bg-panel p-1.5 shadow-[0_24px_60px_-36px_rgb(0_0_0/0.9)]">
          <p className="px-2.5 py-2 text-xs leading-5 text-muted">
            Connected as <span className="font-medium text-text">{label}</span>. Sign-in lasts about seven days while the Google app is in testing.
          </p>
          {profileUrl ? (
            <a
              role="menuitem"
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-xl px-2.5 py-2 text-sm text-text hover:bg-ink-raised"
              onClick={() => setOpen(false)}
            >
              Open YouTube channel
            </a>
          ) : null}
          <button
            type="button"
            role="menuitem"
            className="block w-full rounded-xl px-2.5 py-2 text-left text-sm text-text hover:bg-ink-raised"
            onClick={() => {
              setOpen(false)
              onDisconnect()
            }}
          >
            Disconnect
          </button>
        </div>
      ) : null}
    </div>
  )
}

function initials(name: string | null): string {
  if (!name) {
    return 'Y'
  }
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0).toUpperCase())
  return letters.join('') || 'Y'
}
