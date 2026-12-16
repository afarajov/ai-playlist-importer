import { useState } from 'react'
import { AppFooter } from '../components/layout/AppFooter.tsx'
import { AppHeader } from '../components/layout/AppHeader.tsx'
import { HeroSection } from '../components/layout/HeroSection.tsx'
import { HomeScreen } from '../components/layout/HomeScreen.tsx'
import { YouTubeSection } from '../components/layout/YouTubeSection.tsx'
import { WorkflowIndicator } from '../components/workflow/WorkflowIndicator.tsx'
import { SpotifyAuthProvider } from '../features/auth/SpotifyAuthProvider.tsx'
import { YouTubeAuthProvider } from '../features/auth/YouTubeAuthProvider.tsx'
import { SongInputPanel } from '../features/song-input/SongInputPanel.tsx'
import type { WorkflowStage } from '../shared/types/index.ts'
import { pageColumnClass } from './layout.ts'
import { usePlatformPath } from './use-platform-path.ts'

const homeColumnClass = 'mx-auto w-full max-w-[52rem] px-5 sm:px-6'

export function App() {
  const { platform, navigate } = usePlatformPath()

  return (
    <SpotifyAuthProvider>
      <YouTubeAuthProvider>
        <div className={`flex min-h-svh flex-col ${glowClass(platform)}`}>
          <AppHeader platform={platform} onNavigate={navigate} />
          <main className={`${platform ? pageColumnClass : homeColumnClass} flex-1 pt-8 pb-12 sm:pt-10`}>
            {platform === null ? <HomeScreen onOpen={navigate} /> : null}
            {platform === 'spotify' ? <SpotifyWorkspace /> : null}
            {platform === 'youtube' ? <YouTubeWorkspace /> : null}
          </main>
          <AppFooter />
        </div>
      </YouTubeAuthProvider>
    </SpotifyAuthProvider>
  )
}

function SpotifyWorkspace() {
  const [stage, setStage] = useState<WorkflowStage>('add_songs')

  return (
    <>
      <HeroSection />
      <WorkflowIndicator currentStage={stage} />
      <SongInputPanel onWorkflowStage={setStage} />
    </>
  )
}

function YouTubeWorkspace() {
  return (
    <>
      <YouTubeSection />
      <SongInputPanel library="youtube" />
    </>
  )
}

function glowClass(platform: ReturnType<typeof usePlatformPath>['platform']): string {
  if (platform === 'spotify') {
    return 'glow-spotify'
  }
  if (platform === 'youtube') {
    return 'glow-youtube'
  }
  return 'glow-home'
}
