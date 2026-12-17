import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { getYouTubeSession, type YouTubeSession } from './youtube-session.ts'
import { YouTubeAuthContext, type YouTubeAuthContextValue } from './youtube-auth-context.ts'

export function YouTubeAuthProvider({
  children,
  session,
}: {
  children: ReactNode
  session?: YouTubeSession
}) {
  const [youtubeSession] = useState(() => session ?? getYouTubeSession())
  const [snapshot, setSnapshot] = useState(() => youtubeSession.getSnapshot())

  useEffect(() => youtubeSession.subscribe((next) => {
    setSnapshot(next)
  }), [youtubeSession])

  useEffect(() => {
    void youtubeSession.handleCallbackIfPresent()
  }, [youtubeSession])

  const value = useMemo<YouTubeAuthContextValue>(() => ({
    isAuthenticated: snapshot.status === 'signed_in',
    isLoading: snapshot.status === 'redirecting' || snapshot.status === 'exchanging',
    status: snapshot.status,
    account: snapshot.account,
    error: snapshot.error,
    isConfigured: snapshot.isConfigured,
    configurationMessage: snapshot.configurationMessage,
    connect: () => youtubeSession.connect(),
    disconnect: () => {
      youtubeSession.disconnect()
    },
    getValidAccessToken: () => youtubeSession.getValidAccessToken(),
    forceRefreshAccessToken: () => youtubeSession.forceRefreshAccessToken(),
  }), [snapshot, youtubeSession])

  return <YouTubeAuthContext.Provider value={value}>{children}</YouTubeAuthContext.Provider>
}
