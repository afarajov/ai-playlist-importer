export function HeroSection() {
  return (
    <section aria-labelledby="product-heading">
      <p className="text-sm font-medium text-accent">Spotify</p>
      <h1
        className="mt-3 max-w-[14ch] text-[2.35rem] leading-[1.05] font-semibold tracking-[-0.045em] text-balance sm:max-w-none sm:text-[2.75rem]"
        id="product-heading"
      >
        Your music. One playlist.
      </h1>
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted sm:text-base">
        Turn a list of songs into a Spotify playlist in just a few steps.
      </p>
    </section>
  )
}
