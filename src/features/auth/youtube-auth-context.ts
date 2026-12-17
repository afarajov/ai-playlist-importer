import { createContext, useContext } from 'react'
import type { AuthError, AuthStatus, YouTubeAccount } from '../../shared/types/index.ts'

export type YouTubeAuthContextValue = {
  isAuthenticated: boolean
  isLoading: boolean
  status: AuthStatus
  account: YouTubeAccount | null
  error: AuthError | null
  isConfigured: boolean
  configurationMessage: string | null
  connect: () => Promise<void>
  disconnect: () => void
  getValidAccessToken: () => Promise<string>
  forceRefreshAccessToken: () => Promise<string>
}

export const YouTubeAuthContext = createContext<YouTubeAuthContextValue | null>(null)

export function useYouTubeAuth(): YouTubeAuthContextValue {
  const value = useContext(YouTubeAuthContext)
  if (!value) {
    throw new Error('useYouTubeAuth must be used within YouTubeAuthProvider')
  }
  return value
}
