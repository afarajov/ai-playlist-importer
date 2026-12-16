import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { resetSpotifySessionForTests } from '../features/auth/session.ts'
import { resetYouTubeSessionForTests } from '../features/auth/youtube-session.ts'

afterEach(() => {
  cleanup()
  window.sessionStorage.clear()
  resetSpotifySessionForTests()
  resetYouTubeSessionForTests()
  window.history.replaceState(null, '', '/')
})
