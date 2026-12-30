import HeroSection from "@/components/sections/HeroSection"
import PageWrapper from "@/components/layout/PageWrapper"
import StoryCanvas from "@/components/three/StoryCanvas"
import StoryLoader from "@/components/three/StoryLoader"

// One step per beat of the Blender timeline (blender/build_swarm.py) and per
// formation of the swarm (src/components/three/swarm.ts), in this order: the
// platform powers up, the agents form teams, the swarm gets lean, the
// guardrails go up and the seal closes the story. Adding, removing or
// reordering steps means re-timing both.
const steps = [
  {
    title: "Platform Transformation",
    value: "Excel → DevOps",
    description:
      "Turned a software development lifecycle governed by a single Excel file into an orchestrated Agile process on Azure DevOps, from backlog to release.",
  },
  {
    title: "Team Building",
    description:
      "Built an IT department from scratch and mentored two developers into technology leaders, creating a self-sustaining engineering culture.",
  },
  {
    title: "Cost Optimization",
    value: "-€700k",
    description:
      "Cut over €700k (~70%) of recurring IT costs through vendor renegotiations, cloud optimization, and strategic insourcing.",
  },
  {
    title: "IT Governance",
    value: "100%",
    description:
      "Established complete IT governance for a CONSOB-regulated platform and wrote the full IT policy framework required by Bank of Italy and CONSOB, from disaster recovery to business continuity.",
  },
]

// The hero and the "What I Bring to the Table" steps share one pinned 3D
// scene: a loose swarm of AI agents behind the hero that gets organised, one
// step at a time, as the page scrolls. The block is dark in both themes, like
// the hero always was, so the scene needs a single set of lights.
export default function BuildStory() {
  return (
    <div data-story className="relative bg-navy">
      <div className="pointer-events-none sticky top-0 h-svh overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_33%,var(--navy-light),transparent_65%)] beside:bg-[radial-gradient(ellipse_at_73%_52%,var(--navy-light),transparent_60%)]" />
        {/* Where the scene sits. Stacked: the upper half, bleeding off both
            sides, or less on a short screen, where the bottom 19rem stay free
            for the step card (the tallest one, on the narrowest phones).
            Beside: the right half. */}
        <div
          data-story-stage
          className="absolute -inset-x-6 top-[8%] h-[min(50%,calc(92%-19rem))] beside:top-[11%] beside:right-[3%] beside:left-[48%] beside:h-[76%]"
        >
          <StoryLoader />
        </div>
        <StoryCanvas scene="swarm" />
      </div>

      <div className="relative -mt-[100svh]">
        <HeroSection />

        <section aria-labelledby="what-i-bring">
          <PageWrapper>
            <h2 id="what-i-bring" className="sr-only">
              What I Bring to the Table
            </h2>
            {/* The role keeps it a list for VoiceOver, which drops lists without markers. */}
            <ol role="list">
              {steps.map((step, i) => (
                <li
                  key={step.title}
                  data-story-stop
                  className="flex min-h-svh items-end pb-4 beside:min-h-[85svh] beside:items-center beside:pb-0 beside:[@media(max-height:40rem)]:pt-17"
                >
                  {/* Stacked: a compact card at the bottom, clear of the scene
                      above it. Beside: centred, below the page header where the
                      screen is too short to leave it room anyway. */}
                  <div className="w-full rounded-lg border border-hero-border bg-navy/90 p-4 beside:w-[42%] beside:border-0 beside:bg-transparent beside:p-0">
                    <p
                      aria-hidden="true"
                      className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.25em] text-hero-muted"
                    >
                      <span className="text-gold">0{i + 1}</span>
                      <span className="h-px w-8 bg-gold/50" />
                      <span className="max-lg:hidden">What I bring to the table</span>
                    </p>
                    <h3 className="mt-3 font-heading text-2xl font-semibold leading-tight text-hero-text lg:mt-4 lg:text-5xl">
                      {step.title}
                    </h3>
                    {step.value && (
                      <p className="mt-3 inline-block rounded-sm bg-gold/10 px-2.5 py-1 text-sm font-semibold text-gold lg:mt-4">
                        {step.value}
                      </p>
                    )}
                    <p className="mt-3 text-sm leading-relaxed text-hero-muted lg:mt-4 lg:text-lg">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </PageWrapper>
        </section>
      </div>
    </div>
  )
}
