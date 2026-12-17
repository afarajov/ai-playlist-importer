import { describe, expect, it } from 'vitest'
import { pathForPlatform, platformFromPath } from './platform.ts'

describe('platform routes', () => {
  it('keeps the front door free of a platform', () => {
    expect(platformFromPath('/')).toBeNull()
    expect(platformFromPath('')).toBeNull()
  })

  it('opens Spotify for its section and for the OAuth return', () => {
    expect(platformFromPath('/spotify')).toBe('spotify')
    expect(platformFromPath('/spotify/')).toBe('spotify')
    expect(platformFromPath('/callback')).toBe('spotify')
    expect(platformFromPath('/callback/')).toBe('spotify')
  })

  it('opens YouTube on its own path', () => {
    expect(platformFromPath('/youtube')).toBe('youtube')
    expect(platformFromPath('/youtube/')).toBe('youtube')
    expect(platformFromPath('/youtube/callback')).toBe('youtube')
    expect(pathForPlatform('youtube')).toBe('/youtube')
    expect(pathForPlatform('spotify')).toBe('/spotify')
    expect(pathForPlatform(null)).toBe('/')
  })
})
