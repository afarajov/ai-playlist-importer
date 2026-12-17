const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/

export function isYoutubeVideoId(value: string): boolean {
  return VIDEO_ID.test(value)
}

export function youtubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`
}
