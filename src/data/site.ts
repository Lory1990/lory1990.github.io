export const siteConfig = {
  name: "Lorenzo De Francesco",
  title: "Chief Technology Officer",
  company: "Azimut Marketplace",
  // Kept under ~160 characters on purpose: this string is the meta description
  // on every page that does not override it, and Google truncates the tag
  // around there. The longer form of the same facts lives in
  // `disambiguatingDescription` on the Person schema and in llms.txt, which
  // have no length budget.
  description:
    "Technology leader with 10+ years in fintech and cloud architecture. Leads the tech at TNB Project (Gruppo Azimut), CTO at Azimut Marketplace.",
  url: "https://lorenzodefrancesco.it",
  image: "/img/lorenzo-de-francesco.jpeg",
  social: {
    github: "https://github.com/Lory1990",
    linkedin: "https://www.linkedin.com/in/lorenzodefrancesco",
  },
  // `requiresPosts` marks an entry that stays hidden until the CMS has
  // something to show. The flag is on every entry, not only the ones that use
  // it, because `as const` would otherwise make it absent from the other
  // members of the union and unreadable in a filter. See visibleNav below.
  nav: [
    { label: "About", href: "/about", requiresPosts: false },
    { label: "Projects", href: "/projects", requiresPosts: false },
    { label: "Events", href: "/events", requiresPosts: false },
    { label: "Blog", href: "/blog", requiresPosts: true },
  ],
  contactFormRules: [
    {
      route: "/it/crm",
      exact: true,
      title: "Hai un CRM da costruire?",
      subtitle: "Raccontami come gestisci clienti e trattative oggi, e ne parliamo.",
    },
    {
      route: "/en/crm",
      exact: true,
      title: "Need a CRM built?",
      subtitle: "Tell me how you manage customers and deals today, and we'll talk.",
    },
    {
      route: "/it/servizi",
      exact: true,
      title: "Parliamone",
      subtitle: "Scrivimi due righe sulla tua azienda: ti rispondo con un'idea concreta.",
    },
    {
      route: "/en/servizi",
      exact: true,
      title: "Let's talk",
      subtitle: "Send me a few lines about your company and I'll reply with a concrete idea.",
    },
    {
      route: "/it/cto-piccole-imprese",
      exact: true,
      title: "Hai costi IT da controllare?",
      subtitle: "Raccontami la tua azienda: ti dico da dove partirei.",
    },
    {
      route: "/en/cto-piccole-imprese",
      exact: true,
      title: "Need your IT costs under control?",
      subtitle: "Tell me about your company and I'll tell you where I'd start.",
    },
    {
      route: "/it/ai-architect",
      exact: true,
      title: "Quale processo vuoi automatizzare?",
      subtitle: "Scrivimi quale attività ti porta via più tempo, e ne parliamo.",
    },
    {
      route: "/en/ai-architect",
      exact: true,
      title: "Which process should we automate?",
      subtitle: "Tell me which task takes up most of your time, and we'll talk about it.",
    },
    {
      route: "/",
      exact: true,
      title: "Looking for a technology leader?",
      subtitle:
        "Whether it's strategy, architecture, or a talk for your event — let's have a chat.",
    },
    {
      route: "/projects/",
      title: "Interested in building something like this?",
      subtitle: "Let's talk about how I can help bring it to life.",
    },
    {
      route: "/projects",
      exact: true,
      title: "Like what you see?",
      subtitle:
        "From architecture to delivery, let's talk about your next platform.",
    },
    {
      route: "/events/",
      title: "Want me to speak at your event?",
      subtitle: "Drop me a message — I love sharing what I've learned.",
    },
    {
      route: "/events",
      exact: true,
      title: "Looking for a speaker?",
      subtitle:
        "Tech leadership, cloud, architecture, microfrontends — let's talk.",
    },
    {
      route: "/blog/",
      title: "Want to dig into this?",
      subtitle:
        "If any of this is a problem you're facing right now, I'm happy to talk it through.",
    },
    {
      route: "/blog",
      exact: true,
      title: "Reading something you recognise?",
      subtitle:
        "Architecture, teams, governance — let's talk about yours.",
    },
    {
      route: "/about",
      title: "Need a CTO or technical advisor?",
      subtitle: "Let's start a conversation about working together.",
    },
  ],
} as const

// iubenda hosts the privacy and cookie policies, and its widget shows the
// cookie banner, keeps the consent and releases Google Analytics once the
// visitor accepts it (see the root layout). The two ids are public and come
// from the iubenda dashboard: the widget id is the UUID in the embed code
// (embeds.iubenda.com/widgets/<id>.js), the policy id the number in the
// policy link. In CI they are variables of the github-pages environment.
// Without them the site has no banner and no policy links.
const iubendaWidgetId = process.env.NEXT_PUBLIC_IUBENDA_WIDGET_ID
const iubendaPolicyId = process.env.NEXT_PUBLIC_IUBENDA_POLICY_ID
const iubendaPolicyUrl =
  iubendaPolicyId && `https://www.iubenda.com/privacy-policy/${iubendaPolicyId}`

export const iubenda = {
  widgetUrl:
    iubendaWidgetId && `https://embeds.iubenda.com/widgets/${iubendaWidgetId}.js`,
  privacyPolicyUrl: iubendaPolicyUrl,
  cookiePolicyUrl: iubendaPolicyUrl && `${iubendaPolicyUrl}/cookie-policy`,
}

export type NavItem = (typeof siteConfig.nav)[number]

// The navigation a visitor should actually see.
//
// While the blog has no posts the entry disappears: sending someone to an
// empty section is worse than not offering the link at all. The route keeps
// working — direct URL, RSS, sitemap — nothing advertises it. `hasPosts` is
// resolved once at build time in the root layout.
export function visibleNav(hasPosts: boolean): readonly NavItem[] {
  return siteConfig.nav.filter((item) => hasPosts || !item.requiresPosts)
}

// Next appends the `%s | Lorenzo De Francesco` template to every page title,
// which costs 24 characters. Past ~36 characters of its own a title would be
// pushed over the ~60 Google renders and cut off mid-suffix, so a long title
// ships on its own instead.
export function pageTitle(title: string) {
  return title.length > 36 ? { absolute: title } : title
}

// Cutting a description at a fixed character count lands mid-word about as
// often as not, and Google renders the fragment exactly as it finds it —
// "...the challenges I faced " is what the searcher reads. Cut at the last
// space before the limit instead, and say the sentence continues.
export function clampDescription(text?: string, max = 157) {
  if (!text) return undefined
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  return cut.slice(0, cut.lastIndexOf(" ")).trimEnd() + "\u2026"
}
