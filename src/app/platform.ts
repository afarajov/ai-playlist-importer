export type PlatformId = 'spotify' | 'youtube'

export function platformFromPath(pathname: string): PlatformId | null {
  const path = normalizePath(pathname)
  if (path === '/spotify' || path === '/callback') {
    return 'spotify'
  }
  if (path === '/youtube' || path === '/youtube/callback') {
    return 'youtube'
  }
  return null
}

export function pathForPlatform(platform: PlatformId | null): string {
  if (platform === 'spotify') {
    return '/spotify'
  }
  if (platform === 'youtube') {
    return '/youtube'
  }
  return '/'
}

function normalizePath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '')
  return trimmed.length > 0 ? trimmed : '/'
}
