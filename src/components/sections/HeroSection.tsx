import Link from "next/link"
import { siteConfig } from "@/data/site"
import { GithubIcon, LinkedinIcon } from "@/components/icons/SocialIcons"
import ScrollReveal from "@/components/ui/ScrollReveal"

const socialLinks = [
  { icon: GithubIcon, href: siteConfig.social.github, label: "GitHub" },
  { icon: LinkedinIcon, href: siteConfig.social.linkedin, label: "LinkedIn" },
]

const credentials = [
  "ex-Costa Crociere",
  "ex-Banca Sella",
  "Azimut Marketplace",
  "45+ Talks",
]

export default function HeroSection() {
  return (
    // Background and 3D scene come from BuildStory, which pins them behind
    // this section. Where the two are stacked (see globals.css) the scene has
    // the upper half of the screen to itself and the text starts below it, on
    // a veil that keeps it readable when it scrolls over the scene.
    <section
      data-story-stop
      className="flex min-h-svh flex-col justify-center pt-28 pb-12 stacked:justify-start stacked:pt-[54svh] stacked:pb-0"
    >
      <div aria-hidden="true" className="h-12 bg-gradient-to-b from-navy/0 to-navy/85 beside:hidden" />
      <div className="mx-auto w-full max-w-[1200px] px-6 text-center stacked:bg-navy/85 beside:text-left">
        <div className="beside:w-1/2">
          <ScrollReveal>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-hero-border px-4 py-1.5 text-xs font-medium uppercase tracking-[0.25em] text-gold">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              Chief Technology Officer
            </p>
          </ScrollReveal>

          <ScrollReveal delay={0.1}>
            <h1 className="font-heading text-5xl font-semibold leading-tight text-hero-text stacked:md:text-7xl beside:max-md:text-[6.5vw] lg:text-6xl xl:text-7xl">
              Lorenzo
              <br />
              De Francesco
            </h1>
          </ScrollReveal>

          <ScrollReveal delay={0.2}>
            <p className="mx-auto mt-8 max-w-2xl font-heading text-xl leading-snug text-hero-text md:text-2xl beside:mx-0">
              Technology leader in banking &amp; AI. I build banks, teams and
              platforms from scratch.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={0.25}>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-hero-muted beside:mx-0">
              Leading the technology development at TNB Project (Gruppo Azimut),
              and CTO at Azimut Marketplace. 10+ years in fintech, turning IT into
              a strategic asset — with a relentless focus on cyber security, data
              governance, and data integrity.
            </p>
          </ScrollReveal>

          {/* <ScrollReveal delay={0.3}>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
              {credentials.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-hero-border px-3 py-1 text-xs font-medium text-hero-muted"
                >
                  {item}
                </span>
              ))}
            </div>
          </ScrollReveal> */}

          <ScrollReveal delay={0.4}>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-4 beside:justify-start">
              <Link
                href="/about"
                className="rounded-lg bg-gold px-6 py-3 text-sm font-semibold uppercase tracking-wider text-navy no-underline transition-colors hover:bg-gold-light"
              >
                About me
              </Link>
              <Link
                href="/events"
                className="rounded-lg border border-hero-border px-6 py-3 text-sm font-medium uppercase tracking-wider text-hero-text no-underline transition-colors hover:border-gold hover:text-gold"
              >
                Speaking &amp; Talks
              </Link>
              <div className="flex items-center gap-3">
                {socialLinks.map(({ icon: Icon, href, label }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-hero-border text-hero-muted transition-all hover:border-gold hover:text-gold"
                    aria-label={label}
                  >
                    <Icon size={18} />
                  </a>
                ))}
              </div>
            </div>
          </ScrollReveal>

          {/* Scroll indicator */}
          <ScrollReveal delay={0.5}>
            <div className="mt-16 flex flex-col items-center gap-2 beside:items-start">
              <span className="text-xs uppercase tracking-widest text-hero-muted">
                Scroll
              </span>
              <div className="h-8 w-px animate-pulse bg-gradient-to-b from-gold/50 to-transparent" />
            </div>
          </ScrollReveal>
        </div>
      </div>
      <div aria-hidden="true" className="h-16 bg-gradient-to-b from-navy/85 to-navy/0 beside:hidden" />
    </section>
  )
}
