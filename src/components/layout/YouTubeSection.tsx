export function YouTubeSection() {
  return (
    <section aria-labelledby="youtube-heading">
      <p className="text-sm font-medium text-youtube">YouTube</p>
      <h1
        id="youtube-heading"
        className="mt-3 max-w-[16ch] text-[2.35rem] leading-[1.05] font-semibold tracking-[-0.045em] text-balance sm:text-[2.75rem]"
      >
        A playlist on your channel.
      </h1>
      <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted sm:text-base">
        Prepare the list here, keep any YouTube link that is already in it, and search only the songs that still need a video. Playlists are created on your channel.
      </p>
    </section>
  )
}
