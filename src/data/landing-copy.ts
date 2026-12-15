export type LandingCopy = {
  metaTitle: string
  metaDescription: string
  eyebrow: string
  title: string
  lead: string
  stepsTitle: string
  steps: { title: string; body: string }[]
  pointsTitle: string
  points: string[]
  audienceTitle: string
  audience: string
}

export const ctoLanding: Record<"it" | "en", LandingCopy> = {
  it: {
    metaTitle: "CTO per piccole imprese",
    metaDescription:
      "Un CTO esterno per piccole imprese fino a 10 dipendenti: costi IT sotto controllo, fornitori scelti con criterio, guida tecnica continuativa.",
    eyebrow: "CTO fractional",
    title: "Il CTO che la tua PMI non può assumere a tempo pieno",
    lead: "Ti aiuto a mettere ordine nei costi IT, nella sicurezza di base e nelle decisioni tecniche. Lavoro con imprese fino a 10 dipendenti, senza un reparto IT.",
    stepsTitle: "Come lavoriamo",
    steps: [
      {
        title: "Analisi",
        body: "Due o tre settimane per capire cosa paghi e cosa usi davvero.",
      },
      {
        title: "Piano",
        body: "Priorità chiare, con costi e risparmi stimati per ciascuna.",
      },
      {
        title: "Guida",
        body: "Un canone mensile per restare al tuo fianco nelle decisioni tecniche.",
      },
    ],
    pointsTitle: "Cosa sistemo di solito",
    points: [
      "Software e abbonamenti sotto controllo",
      "Fornitori scelti con criterio, non all'ultimo momento",
      "Backup e accessi verificati",
    ],
    audienceTitle: "Per chi è",
    audience:
      "Titolari di piccole imprese, fino a 10 dipendenti, senza un reparto IT interno.",
  },
  en: {
    metaTitle: "CTO for small businesses",
    metaDescription:
      "An external CTO for small businesses with up to 10 employees: IT costs under control, suppliers chosen with criteria, ongoing technical guidance.",
    eyebrow: "Fractional CTO",
    title: "The CTO your small business can't hire full-time",
    lead: "I help you bring order to IT costs, basic security and technology decisions. I work with businesses of up to 10 employees, with no IT department.",
    stepsTitle: "How we work",
    steps: [
      {
        title: "Analysis",
        body: "Two or three weeks to understand what you pay for and what you really use.",
      },
      {
        title: "Plan",
        body: "Clear priorities, with estimated costs and savings for each one.",
      },
      {
        title: "Guidance",
        body: "A monthly retainer to stay by your side on technical decisions.",
      },
    ],
    pointsTitle: "What I usually fix",
    points: [
      "Software and subscriptions under control",
      "Suppliers chosen with criteria, not at the last minute",
      "Backups and access checked",
    ],
    audienceTitle: "Who it's for",
    audience:
      "Owners of small businesses, up to 10 employees, with no in-house IT department.",
  },
}

export const aiLanding: Record<"it" | "en", LandingCopy> = {
  it: {
    metaTitle: "AI Architect: automatizzo la tua azienda",
    metaDescription:
      "Individuo i processi che ti fanno perdere tempo e li automatizzo con strumenti AI controllati, con una persona responsabile delle decisioni.",
    eyebrow: "AI Architect",
    title: "Automatizzo la tua azienda con l'AI",
    lead: "Individuo i processi ripetitivi che ti portano via ore ogni settimana e li automatizzo con strumenti AI controllati. Le decisioni restano a una persona.",
    stepsTitle: "Come lavoriamo",
    steps: [
      {
        title: "Mappatura",
        body: "Trovo i processi che fanno perdere più tempo, e li ordino per impatto.",
      },
      {
        title: "Prototipo",
        body: "Costruisco una prima versione su un caso reale, per vedere se funziona davvero.",
      },
      {
        title: "Messa in produzione",
        body: "La attivo, la misuro e la mantengo, con regole chiare su cosa l'AI può e non può fare.",
      },
    ],
    pointsTitle: "Esempi di cosa si automatizza",
    points: [
      "Risposte alle richieste ricorrenti dei clienti",
      "Estrazione di dati da documenti e moduli",
      "Assistente interno sulla documentazione aziendale",
    ],
    audienceTitle: "Per chi è",
    audience:
      "Titolari di PMI che vogliono ridurre il lavoro manuale senza stravolgere l'organizzazione.",
  },
  en: {
    metaTitle: "AI Architect: I automate your business",
    metaDescription:
      "I identify the processes that waste your time and automate them with controlled AI tools, with a person responsible for decisions.",
    eyebrow: "AI Architect",
    title: "I automate your business with AI",
    lead: "I identify the repetitive processes that take hours of your week and automate them with controlled AI tools. Decisions stay with a person.",
    stepsTitle: "How we work",
    steps: [
      {
        title: "Mapping",
        body: "I find the processes that waste the most time, and rank them by impact.",
      },
      {
        title: "Prototype",
        body: "I build a first version on a real case, to see whether it actually works.",
      },
      {
        title: "Going live",
        body: "I switch it on, measure it and maintain it, with clear rules on what the AI can and cannot do.",
      },
    ],
    pointsTitle: "Examples of what gets automated",
    points: [
      "Answers to recurring customer requests",
      "Data extraction from documents and forms",
      "Internal assistant on company documentation",
    ],
    audienceTitle: "Who it's for",
    audience:
      "Owners of SMEs who want less manual work without overhauling the organisation.",
  },
}

export const crmLanding: Record<"it" | "en", LandingCopy> = {
  it: {
    metaTitle: "Creazione CRM per PMI",
    metaDescription:
      "Un CRM semplice per piccole imprese, costruito sul processo reale: contatti, trattative e attività, senza funzioni inutili.",
    eyebrow: "Creazione CRM",
    title: "Un CRM costruito sul modo in cui lavori davvero",
    lead: "Un gestionale clienti semplice, con contatti, trattative e attività, cucito sul processo della tua azienda. Niente funzioni che non userai.",
    stepsTitle: "Come lavoriamo",
    steps: [
      {
        title: "Analisi",
        body: "Capisco come vendi oggi: chi contatti, in che fasi, con quali strumenti.",
      },
      {
        title: "Progetto",
        body: "Decidiamo se costruire da zero o configurare uno strumento esistente, in base al tuo caso.",
      },
      {
        title: "Avvio",
        body: "Ti affianco nei primi giorni d'uso e sistemo quello che non funziona.",
      },
    ],
    pointsTitle: "Cosa include",
    points: [
      "Contatti e aziende in un unico posto",
      "Trattative con fasi che rispecchiano il tuo processo",
      "Promemoria e attività che non si perdono",
      "Semplice da usare e facile da modificare nel tempo",
    ],
    audienceTitle: "Per chi è",
    audience:
      "Titolari di PMI fino a 10 dipendenti che gestiscono clienti e trattative con fogli Excel, email o la memoria.",
  },
  en: {
    metaTitle: "CRM creation for small businesses",
    metaDescription:
      "A simple CRM for small businesses, built around the real process: contacts, deals and activities, with no unnecessary features.",
    eyebrow: "CRM creation",
    title: "A CRM built around how you actually work",
    lead: "A simple customer tool with contacts, deals and activities, fitted to your company's process. No features you won't use.",
    stepsTitle: "How we work",
    steps: [
      {
        title: "Analysis",
        body: "I understand how you sell today: who you contact, through which stages, with which tools.",
      },
      {
        title: "Design",
        body: "We decide whether to build from scratch or configure an existing tool, based on your case.",
      },
      {
        title: "Launch",
        body: "I support you in the first days of use and fix what doesn't work.",
      },
    ],
    pointsTitle: "What it includes",
    points: [
      "Contacts and companies in one place",
      "Deals with stages that mirror your process",
      "Reminders and activities that don't get lost",
      "Simple to use and easy to change over time",
    ],
    audienceTitle: "Who it's for",
    audience:
      "Owners of SMEs with up to 10 employees who manage customers and deals with Excel sheets, email or memory.",
  },
}
