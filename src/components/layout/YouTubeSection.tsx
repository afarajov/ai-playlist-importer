const steps = [
  {
    title: 'Add songs',
    text: 'Paste a list, drop a file, or let the organizer read a messy note.',
  },
  {
    title: 'Review videos',
    text: 'Each song offers a video. You keep it, change it, or skip it.',
  },
  {
    title: 'Choose a playlist',
    text: 'Add to a playlist on your channel, or create a new one.',
  },
  {
    title: 'Add videos',
    text: 'Videos go in one by one, and only after you confirm.',
  },
]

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
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted sm:text-base">
        The same kind of song list becomes videos on YouTube. You check every match before
        anything is added.
      </p>
      <ol className="mt-8 grid gap-3 sm:grid-cols-2">
        {steps.map((step, index) => (
          <li key={step.title} className="rounded-2xl border border-line bg-panel/80 px-4 py-4">
            <p className="text-xs font-semibold tracking-wide text-faint">0{index + 1}</p>
            <p className="mt-2 text-sm font-semibold">{step.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{step.text}</p>
          </li>
        ))}
      </ol>
      <div className="mt-4 rounded-2xl border border-line bg-field px-5 py-5">
        <h2 className="text-base font-semibold tracking-[-0.02em]">Your Google account</h2>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
          Sign in with the Google account that owns the channel. A personal account works once it
          is listed on the app’s test screen. While Google keeps the app in testing, that sign-in
          lasts about seven days.
        </p>
        <ul className="mt-4 space-y-2 text-sm leading-relaxed text-muted">
          <li>About 100 song searches a day on the default quota.</li>
          <li>Each video is a separate add.</li>
          <li>Playlists land on your YouTube channel, and show in YouTube Music as well.</li>
        </ul>
        <p className="mt-4 text-sm font-medium text-text">Connecting YouTube is the next step.</p>
      </div>
    </section>
  )
}
