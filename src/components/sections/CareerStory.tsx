import type { TimelineEvent } from "@/types"
import PageWrapper from "@/components/layout/PageWrapper"
import StoryCanvas from "@/components/three/StoryCanvas"
import StoryLoader from "@/components/three/StoryLoader"

// The career as a voyage: one pinned 3D scene, a route of light from the sea
// up to a tower, and a station on it for every role. The roles scroll past
// the scene, newest first, and the camera flies to the station of the one
// being read; a last stop shows the whole route.
//
// The stations are modelled one by one (blender/build_voyage.py) and paired
// with the roles by position: the first role with the tower, the last with
// the beacon. A role added, removed or moved needs its station too.
// The block is dark in both themes, like the home page story, so the scene
// needs a single set of lights; its small orange text is the lighter gold,
// which the darker one of the light theme would not be readable enough for.
export default function CareerStory({ events }: { events: TimelineEvent[] }) {
  return (
    <section data-story aria-labelledby="experience" className="group relative bg-navy">
      {/* Stacked, the pinned layer is above the roles: they scroll under the
          band the scene shows in. Beside, it is behind them. Where the scene
          cannot be shown the band would stay empty, so stacked it goes. */}
      <div className="pointer-events-none sticky top-0 h-svh stacked:z-10 stacked:group-data-story-off:hidden">
        <div className="absolute inset-x-0 top-0 h-[42svh] overflow-hidden bg-navy beside:h-full beside:bg-transparent">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_60%,var(--navy-light),transparent_70%)] beside:bg-[radial-gradient(ellipse_at_73%_52%,var(--navy-light),transparent_60%)]" />
          {/* Where the scene sits. Stacked: the band, below the page header.
              Beside: the right half. */}
          <div
            data-story-stage
            className="absolute inset-x-0 top-17 bottom-2 beside:top-[11%] beside:right-[3%] beside:bottom-auto beside:left-[48%] beside:h-[76%]"
          >
            <StoryLoader />
          </div>
          <StoryCanvas scene="voyage" />
          {/* Beside, the scene stops at the edge of the text column: in
              flight the camera pulls back, and a station would end up under
              the words. */}
          <div className="absolute inset-0 hidden beside:block">
            <PageWrapper className="h-full">
              <div className="relative h-full w-[42%]">
                <div className="absolute inset-y-0 right-0 w-screen bg-navy" />
                <div className="absolute inset-y-0 left-full w-[8vw] bg-gradient-to-r from-navy to-transparent" />
              </div>
            </PageWrapper>
          </div>
        </div>
        <div className="absolute inset-x-0 top-[42svh] h-6 bg-gradient-to-b from-navy to-transparent beside:hidden" />
        {/* A role is being read when its middle is here. Stacked, the roles
            start at 45svh and the line is at 71svh, the middle of the room
            under the band: the first stop is at least 2 x (71 - 45) = 52svh
            tall, so that its middle is on the line when the layer pins, and
            the last one 2 x (100 - 71) = 58svh, to get there before the layer
            lets go. Beside, the line is halfway down and the last stop a
            screen tall. */}
        <div data-story-focus className="absolute top-[71%] beside:top-1/2" />
      </div>

      <div className="relative -mt-[100svh] stacked:pt-[45svh] stacked:group-data-story-off:mt-0 stacked:group-data-story-off:pt-12">
        <PageWrapper>
          <h2 id="experience" className="sr-only">
            Experience
          </h2>
          {/* The role keeps it a list for VoiceOver, which drops lists without markers. */}
          <ol role="list">
            {events.map((event, i) => (
              <li
                key={`${event.company}-${event.from}`}
                data-story-stop
                className="pb-4 stacked:first:min-h-[52svh] stacked:group-data-story-off:first:min-h-0 beside:flex beside:min-h-[85svh] beside:items-center beside:pb-0 beside:[@media(max-height:40rem)]:pt-17"
              >
                <div
                  className={`rounded-lg border bg-white/[0.03] p-4 beside:w-[42%] beside:border-0 beside:bg-transparent beside:p-0 ${
                    event.highlight ? "border-gold/40" : "border-hero-border"
                  }`}
                >
                  <p
                    aria-hidden="true"
                    className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.25em] text-hero-muted"
                  >
                    <span className="text-gold-light">{String(i + 1).padStart(2, "0")}</span>
                    <span className="h-px w-8 bg-gold/50" />
                    Experience
                  </p>
                  <h3 className="mt-3 font-heading text-2xl font-semibold leading-tight text-hero-text lg:mt-4 lg:text-4xl">
                    {event.position}
                  </h3>
                  <p className="mt-2 text-hero-text lg:text-lg">{event.company}</p>
                  <p className="mt-1 text-sm text-hero-muted">
                    <span className="font-medium text-gold-light">
                      {event.from} &mdash; {event.to}
                    </span>{" "}
                    &middot; {event.location}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-hero-muted lg:mt-4 lg:text-base">
                    {event.description}
                  </p>
                  {event.tags && event.tags.length > 0 && (
                    <ul role="list" className="mt-4 flex flex-wrap gap-2">
                      {event.tags.map((tag) => (
                        <li
                          key={tag}
                          className="rounded-full border border-hero-border px-2.5 py-0.5 text-xs font-medium text-hero-muted"
                        >
                          {tag}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {/* The last stop, on the whole route: not a role, so not in the
              list. Stacked, its words sit right under the band. */}
          <div
            data-story-stop
            className="flex min-h-[58svh] items-start pt-8 stacked:group-data-story-off:min-h-0 stacked:group-data-story-off:pb-16 beside:min-h-svh beside:items-center beside:pt-0"
          >
            <div className="beside:w-[42%]">
              <p className="text-xs font-medium uppercase tracking-[0.25em] text-gold-light">
                {events[events.length - 1].from.split(" ").pop()} &mdash; Today
              </p>
              <p className="mt-3 font-heading text-3xl font-semibold leading-tight text-hero-text lg:mt-4 lg:text-5xl">
                From ships to an AI bank.
              </p>
            </div>
          </div>
        </PageWrapper>
      </div>
    </section>
  )
}
