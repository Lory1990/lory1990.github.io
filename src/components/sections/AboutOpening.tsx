import Image from "next/image"
import Link from "next/link"
import { ArrowDown } from "lucide-react"
import { GithubIcon, LinkedinIcon } from "@/components/icons/SocialIcons"
import PageWrapper from "@/components/layout/PageWrapper"
import StoryCanvas from "@/components/three/StoryCanvas"
import StoryLoader from "@/components/three/StoryLoader"
import ScrollReveal from "@/components/ui/ScrollReveal"
import { siteConfig } from "@/data/site"

const socialLinks = [
  { icon: GithubIcon, href: siteConfig.social.github, label: "GitHub" },
  { icon: LinkedinIcon, href: siteConfig.social.linkedin, label: "LinkedIn" },
]

// The opening of the About page: who Lorenzo is, next to the route of his
// career in 3D. It is the set the Experience story flies through further down
// the page (CareerStory.tsx), seen whole: a story without stops stays on the
// last frame of its timeline. Dark in both themes, like it.
export default function AboutOpening() {
  return (
    <section data-story className="group relative bg-navy">
      {/* Stacked, the scene is a band above the words, left out where it
          cannot be shown. Beside, it stays on the right while they scroll. */}
      <div className="pointer-events-none relative h-[44svh] overflow-hidden stacked:group-data-story-off:hidden beside:sticky beside:top-0 beside:h-svh">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_60%,var(--navy-light),transparent_70%)] beside:bg-[radial-gradient(ellipse_at_77%_52%,var(--navy-light),transparent_60%)]" />
        <div
          data-story-stage
          className="absolute inset-x-0 top-17 bottom-12 beside:top-[12%] beside:right-0 beside:bottom-auto beside:left-[55%] beside:h-[80%]"
        >
          <StoryLoader />
        </div>
        <StoryCanvas scene="voyage" />
        {/* The sea ends in the page, not on an edge; beside, it also stops
            short of the words. */}
        <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-b from-transparent to-navy beside:h-20" />
        <div className="absolute inset-0 hidden beside:block">
          <PageWrapper className="h-full">
            <div className="relative h-full w-[54%]">
              <div className="absolute inset-y-0 right-0 w-screen bg-navy" />
              <div className="absolute inset-y-0 left-full w-[8vw] bg-gradient-to-r from-navy to-transparent" />
            </div>
          </PageWrapper>
        </div>
      </div>

      <div className="relative pt-2 pb-14 stacked:group-data-story-off:pt-28 beside:-mt-[100svh] beside:min-h-svh beside:pb-20 beside:max-lg:pt-24 lg:pt-32">
        <PageWrapper>
          <div className="beside:w-[54%]">
            <ScrollReveal>
              {/* Side by side where the column is wide enough for the name. */}
              <div className="flex flex-col items-center gap-8 stacked:md:flex-row beside:max-lg:items-start beside:max-lg:gap-5 lg:flex-row">
                <div className="relative h-40 w-40 shrink-0 overflow-hidden beside:max-lg:h-24 beside:max-lg:w-24">
                  <Image
                    src="/img/lorenzo-de-francesco.jpeg"
                    alt="Lorenzo De Francesco"
                    fill
                    className="object-cover"
                  />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.25em] text-gold-light">About</p>
                  <h1 className="mt-2 font-heading text-4xl font-semibold leading-tight text-hero-text stacked:md:text-5xl beside:max-md:text-[length:min(2.25rem,6.5vw)]">
                    Lorenzo De Francesco
                  </h1>
                  <p className="mt-2 text-lg text-hero-muted">
                    Leading the technology development at TNB Project (Gruppo Azimut) &amp; CTO at Azimut
                    Marketplace &mdash; 10+ years in Fintech
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    {socialLinks.map(({ icon: Icon, href, label }) => (
                      <a
                        key={label}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-hero-border text-hero-muted transition-all hover:border-gold hover:text-gold"
                        aria-label={label}
                      >
                        <Icon size={16} />
                      </a>
                    ))}
                    {/* To the career story, which the page wraps in this id. A
                        Link, so that the router knows the history entry. */}
                    <Link
                      href="#career"
                      className="ml-2 inline-flex items-center gap-2 border-b border-gold pb-0.5 text-sm font-medium uppercase tracking-wider text-gold-light no-underline transition-colors hover:text-hero-text"
                    >
                      <span>
                        Follow the route<span className="sr-only"> through my career</span>
                      </span>
                      <ArrowDown size={14} />
                    </Link>
                  </div>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal>
              <div className="mt-12 space-y-4 leading-relaxed text-hero-muted">
                <p>
                  I turn IT from a cost center into a strategic asset. I&apos;m a CTO with 10+ years in
                  fintech and banking. In finance, trust is the real product, and technology either
                  protects it or puts it at risk. The hardest problems I deal with are rarely technical:
                  they are about governance, cost, risk and people.
                </p>
                <h2 className="pt-4 font-heading text-xl text-hero-text">What I do today</h2>
                <p>
                  At TNB Project (Gruppo Azimut) I lead the technology development of Italy&apos;s first
                  wealth management bank, where AI works for the financial advisor. AI also shapes how
                  the bank works: business teams build the apps they need with AI, within rules that
                  keep every app compliant with banking regulations.
                </p>
                <p>
                  Before that, as CTO of Azimut Marketplace, a CONSOB-regulated fintech platform where I
                  still lead technology, I built the IT department from scratch, cut recurring IT costs
                  by about 70% (over €700k) and wrote the IT policies required by Bank of Italy and
                  CONSOB.
                </p>
                <h2 className="pt-4 font-heading text-xl text-hero-text">What I work on</h2>
                <ul className="list-disc space-y-1 pl-5">
                  <li>Regulated platforms that stay secure and auditable as they grow</li>
                  <li>AI and agents in regulated environments, without losing control</li>
                  <li>Technology compliance: DORA, NIS2, AI Act, GDPR, ISO 9001</li>
                  <li>Making IT speak the language of the CFO and the board</li>
                  <li>Engineering teams and a strong technical culture</li>
                </ul>
              </div>
            </ScrollReveal>
          </div>
        </PageWrapper>
      </div>
    </section>
  )
}
