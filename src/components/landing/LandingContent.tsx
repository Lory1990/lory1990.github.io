import PageWrapper from "@/components/layout/PageWrapper"
import SectionTitle from "@/components/ui/SectionTitle"
import ContactSection from "@/components/sections/ContactSection"
import ScrollReveal from "@/components/ui/ScrollReveal"
import type { LandingCopy } from "@/data/landing-copy"

// Landing nascosta: noindex, fuori sitemap, non linkata da menu o footer.
export default function LandingContent({ copy }: { copy: LandingCopy }) {
  return (
    <>
      <section className="relative overflow-hidden pb-10 pt-32">
        <div className="absolute inset-0 bg-gradient-to-b from-navy via-navy-light/40 to-background" />
        <PageWrapper className="relative z-10">
          <ScrollReveal>
            <p className="text-sm font-medium uppercase tracking-[0.3em] text-gold">
              {copy.eyebrow}
            </p>
            <h1 className="mt-2 font-heading text-4xl text-text-primary md:text-5xl">
              {copy.title}
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-text-secondary">
              {copy.lead}
            </p>
          </ScrollReveal>
        </PageWrapper>
      </section>

      <PageWrapper className="py-16">
        <ScrollReveal>
          <SectionTitle>{copy.stepsTitle}</SectionTitle>
          <div className="grid gap-6 md:grid-cols-3">
            {copy.steps.map((step) => (
              <div key={step.title} className="rounded-lg border border-border bg-surface p-6">
                <h3 className="font-heading text-xl text-text-primary">{step.title}</h3>
                <p className="mt-3 leading-relaxed text-text-secondary">{step.body}</p>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </PageWrapper>

      <PageWrapper className="pb-16">
        <ScrollReveal>
          <SectionTitle>{copy.pointsTitle}</SectionTitle>
          <ul className="list-disc space-y-2 pl-5 leading-relaxed text-text-secondary">
            {copy.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </ScrollReveal>
      </PageWrapper>

      <PageWrapper className="pb-16">
        <ScrollReveal>
          <SectionTitle>{copy.audienceTitle}</SectionTitle>
          <p className="max-w-3xl leading-relaxed text-text-secondary">{copy.audience}</p>
        </ScrollReveal>
      </PageWrapper>

      <ContactSection />
    </>
  )
}
