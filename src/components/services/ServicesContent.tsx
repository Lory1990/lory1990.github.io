import PageWrapper from "@/components/layout/PageWrapper"
import SectionTitle from "@/components/ui/SectionTitle"
import ContactSection from "@/components/sections/ContactSection"
import ScrollReveal from "@/components/ui/ScrollReveal"
import type { ServicesCopy } from "@/data/services-copy"

// Pagina non in menu, non in sitemap, non indicizzabile.
// Raggiungibile solo con il link diretto.
export default function ServicesContent({ copy }: { copy: ServicesCopy }) {
  return (
    <>
      {/* Hero */}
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

      {/* Servizi */}
      <PageWrapper className="py-16">
        <ScrollReveal>
          <SectionTitle>{copy.servicesTitle}</SectionTitle>
          <div className="grid gap-6 md:grid-cols-3">
            {copy.services.map((service) => (
              <div
                key={service.title}
                className="rounded-lg border border-border bg-surface p-6"
              >
                <h3 className="font-heading text-xl text-text-primary">
                  {service.title}
                </h3>
                <p className="mt-3 leading-relaxed text-text-secondary">
                  {service.body}
                </p>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </PageWrapper>

      {/* Problemi */}
      <PageWrapper className="pb-16">
        <ScrollReveal>
          <SectionTitle>{copy.problemsTitle}</SectionTitle>
          <div className="grid gap-6 md:grid-cols-2">
            {copy.problems.map((problem) => (
              <div
                key={problem.question}
                className="rounded-lg border border-gold/40 bg-surface p-6"
              >
                <h3 className="font-heading text-xl text-text-primary">
                  {problem.question}
                </h3>
                <p className="mt-3 leading-relaxed text-text-secondary">
                  {problem.answer}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-8 max-w-3xl leading-relaxed text-text-secondary">
            {copy.caseStudy}
          </p>
        </ScrollReveal>
      </PageWrapper>

      {/* Per chi è */}
      <PageWrapper className="pb-16">
        <ScrollReveal>
          <SectionTitle>{copy.audienceTitle}</SectionTitle>
          <p className="max-w-3xl leading-relaxed text-text-secondary">
            {copy.audience}
          </p>
        </ScrollReveal>
      </PageWrapper>

      <ContactSection />
    </>
  )
}
