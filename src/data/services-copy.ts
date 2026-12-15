export type ServicesCopy = {
  metaTitle: string
  metaDescription: string
  eyebrow: string
  title: string
  lead: string
  servicesTitle: string
  services: { title: string; body: string }[]
  problemsTitle: string
  problems: { question: string; answer: string }[]
  caseStudy: string
  audienceTitle: string
  audience: string
}

export const servicesCopy: Record<"it" | "en", ServicesCopy> = {
  it: {
    metaTitle: "CTO fractional per PMI",
    metaDescription:
      "CTO fractional per piccole imprese fino a 10 dipendenti: assessment IT, guida tecnica continuativa e progetti AI piccoli.",
    eyebrow: "Consulenza tecnica",
    title: "CTO fractional per piccole imprese",
    lead: "Ti aiuto a capire dove la tecnologia ti fa risparmiare o crescere, e a realizzarla senza assumere un CTO a tempo pieno. Lavoro con PMI fino a 10 dipendenti.",
    servicesTitle: "Come posso aiutarti",
    services: [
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
    ],
    problemsTitle: "Problemi che risolvo",
    problems: [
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
    ],
    caseStudy:
      "Un riferimento concreto: in un gruppo finanziario ho tagliato circa il 70% dei costi IT ricorrenti, oltre 700 mila euro, con rinegoziazione dei fornitori e ottimizzazione del cloud. Ho anche costruito il reparto IT da zero.",
    audienceTitle: "Per chi è",
    audience:
      "Titolari di PMI fino a 10 dipendenti che vogliono una guida tecnica senza un dipendente a tempo pieno.",
  },
  en: {
    metaTitle: "CTO fractional for small businesses",
    metaDescription:
      "Fractional CTO for small businesses with up to 10 employees: IT assessment, ongoing technical guidance and small AI projects.",
    eyebrow: "Technical consulting",
    title: "CTO fractional for small businesses",
    lead: "I help you see where technology can save you money or help you grow, and put it in place without hiring a full-time CTO. I work with SMEs of up to 10 employees.",
    servicesTitle: "How I can help",
    services: [
      {
        title: "IT assessment",
        body: "Over two or three weeks I inventory your software, subscriptions and licences, check who has access to what, review backups and basic security, and go through your supplier contracts. You get a document with priorities ranked by impact and an estimate of possible savings.",
      },
      {
        title: "Fractional CTO",
        body: "A monthly retainer for a few hours of technical guidance: choosing suppliers, controlling spending, technology decisions. You work directly with me, with no middlemen.",
      },
      {
        title: "Technical and AI projects",
        body: "I automate a process, build an internal assistant or integrate AI tools. Small projects with a measurable goal.",
      },
    ],
    problemsTitle: "Problems I solve",
    problems: [
      {
        question: "Paying for software you don't use?",
        answer:
          "Licences, subscriptions and duplicate tools are almost always the first saving. I show you the numbers.",
      },
      {
        question: "Nobody decides on technology?",
        answer:
          "Software gets bought from whichever supplier called last. I bring criteria to the decision.",
      },
    ],
    caseStudy:
      "A concrete example: at a financial group I cut about 70% of recurring IT costs, over €700k, by renegotiating suppliers and optimising cloud spending. I also built the IT department from scratch.",
    audienceTitle: "Who it's for",
    audience:
      "Owners of SMEs with up to 10 employees who need technical guidance without a full-time employee.",
  },
}
