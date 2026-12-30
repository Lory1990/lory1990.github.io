// What a story shows where its scene is going to be, while the scene is on its
// way: the 3D runtime and the set are a couple of megabytes, and on a slow
// connection the stage would stay empty for seconds. It goes inside the
// story's [data-story-stage], and shows for as long as StoryCanvas keeps the
// story marked `data-story-loading`.
//
// It borrows from the sets: guardrail rings round an ember core. It comes in
// half a second late, by when a scene that was already in the cache is up,
// and nothing in it moves while it is hidden or for people who ask for less
// motion. The scene is decoration and so is this: screen readers skip both,
// and the words are drawn by the stylesheet, which keeps them out of the text
// of the page, where a search engine would read them before its heading.
export default function StoryLoader() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 flex flex-col items-center justify-center gap-5 opacity-0 transition-opacity duration-500 not-story-loading:**:[animation-play-state:paused] story-loading:opacity-100 story-loading:delay-500"
    >
      <div className="relative h-16 w-16">
        <div className="absolute inset-0 rounded-full border border-hero-border" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-gold-light motion-safe:animate-orbit" />
        <div className="absolute inset-3 rounded-full border border-transparent border-b-hero-muted motion-safe:animate-orbit-back" />
        <div className="absolute inset-0 m-auto h-1.5 w-1.5 rounded-full bg-gold-light shadow-[0_0_12px_2px_var(--gold-light)] motion-safe:animate-ember" />
      </div>
      <div className="text-xs font-medium uppercase tracking-[0.25em] text-hero-muted before:content-['Loading_3D_scene']" />
    </div>
  )
}
