import { useCallback, useEffect, useState } from 'react'
import { pathForPlatform, platformFromPath, type PlatformId } from './platform.ts'

export function usePlatformPath() {
  const [path, setPath] = useState(() => window.location.pathname)

  useEffect(() => {
    const onPop = () => {
      setPath(window.location.pathname)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const navigate = useCallback((platform: PlatformId | null) => {
    const next = pathForPlatform(platform)
    if (window.location.pathname !== next) {
      window.history.pushState(null, '', next)
    }
    setPath(next)
  }, [])

  return { platform: platformFromPath(path), navigate }
}
