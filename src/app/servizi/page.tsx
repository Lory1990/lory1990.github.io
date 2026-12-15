import type { Metadata } from "next"
import PageWrapper from "@/components/layout/PageWrapper"
import SectionTitle from "@/components/ui/SectionTitle"
import ContactSection from "@/components/sections/ContactSection"
import ScrollReveal from "@/components/ui/ScrollReveal"

// Pagina non in menu, non in sitemap, non indicizzabile.
// Raggiungibile solo con il link diretto.
export const metadata: Metadata = {
  title: "CTO fractional per PMI",
  description:
    "CTO fractional per piccole imprese fino a 10 dipendenti: assessment IT, guida tecnica continuativa e progetti AI piccoli.",
  robots: { index: false, follow: false },
}

const services = [
  {
    title: "Assessment IT",
    body: "In due o tre settimane faccio l'inventario di software, abbonamenti e licenze, verifico chi ha accesso a cosa, controllo backup e sicurezza di base e rivedo i contratti con i fornitori. Ricevi un documento con le priorità e una stima del risparmio possibile, ordinata per impatto.",
  },
  {
    title: "CTO fractional",
    body: "Un canone mensile per poche ore di guida tecnica: scelta dei fornitori, controllo della spesa, decisioni sulla tecnologia. Parli direttamente con me, senza intermediari.",
  },
  {
    title: "Progetti tecnici e AI",
    body: "Automatizzo un processo, creo un assistente interno o integro strumenti AI. Progetti piccoli, con un obiettivo misurabile.",
  },
]

const problems = [
  {
    question: "Paghi per software che non usi?",
    answer:
      "Licenze, abbonamenti e strumenti duplicati sono quasi sempre il primo risparmio. Te lo mostro con i numeri.",
  },
  {
    question: "Nessuno decide sulla tecnologia?",
    answer:
      "Compri software in base all'ultimo fornitore che ha chiamato. Ti aiuto a scegliere con criterio.",
  },
]

export default function ServicesPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden pb-10 pt-32">
        <div className="absolute inset-0 bg-gradient-to-b from-navy via-navy-light/40 to-background" />
        <PageWrapper className="relative z-10">
          <ScrollReveal>
            <p className="text-sm font-medium uppercase tracking-[0.3em] text-gold">
              Consulenza tecnica
            </p>
            <h1 className="mt-2 font-heading text-4xl text-text-primary md:text-5xl">
              CTO fractional per piccole imprese
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-text-secondary">
              Ti aiuto a capire dove la tecnologia ti fa risparmiare o crescere,
              e a realizzarla senza assumere un CTO a tempo pieno. Lavoro con PMI
              fino a 10 dipendenti.
            </p>
          </ScrollReveal>
        </PageWrapper>
      </section>

      {/* Servizi */}
      <PageWrapper className="py-16">
        <ScrollReveal>
          <SectionTitle>Come posso aiutarti</SectionTitle>
          <div className="grid gap-6 md:grid-cols-3">
            {services.map((service) => (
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
          <SectionTitle>Problemi che risolvo</SectionTitle>
          <div className="grid gap-6 md:grid-cols-2">
            {problems.map((problem) => (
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
            Un riferimento concreto: in un gruppo finanziario ho tagliato circa
            il 70% dei costi IT ricorrenti, oltre 700 mila euro, con
            rinegoziazione dei fornitori e ottimizzazione del cloud. Ho anche
            costruito il reparto IT da zero.
          </p>
        </ScrollReveal>
      </PageWrapper>

      {/* Per chi è */}
      <PageWrapper className="pb-16">
        <ScrollReveal>
          <SectionTitle>Per chi è</SectionTitle>
          <p className="max-w-3xl leading-relaxed text-text-secondary">
            Titolari di PMI fino a 10 dipendenti che vogliono una guida tecnica
            senza un dipendente a tempo pieno.
          </p>
        </ScrollReveal>
      </PageWrapper>

      <ContactSection />
    </>
  )
}
