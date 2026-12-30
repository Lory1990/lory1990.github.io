import { TimelineEvent } from "@/types"

// On the About page every role has a 3D station of its own, paired with it by
// position (src/components/sections/CareerStory.tsx): a role added, removed
// or moved here needs its station too.
const career: TimelineEvent[] = [
  {
    position: "IT Manager · Technology Lead",
    company: "TNB Project · Gruppo Azimut",
    location: "Milan, Italy",
    from: "May 2025",
    to: "Today",
    highlight: true,
    tags: ["Wealth Management", "AI for Advisors", "Vibe Coding", "Regulatory Compliance"],
    description:
      "I lead, from scratch, the technology development of Italy's first wealth management bank, where AI works for the financial advisor, with a relentless focus on cyber security, data governance and data integrity. I brought vibe coding into a regulated bank: business teams build their own apps with AI on an internal control tower I coordinate, automating manual processes that used to take days, each one compliant with banking regulations by design. I lead data integration with partner banks and fund distribution platforms, and oversee compliance with GDPR, DORA, NIS2, ISO 9001 and the AI Act.",
  },
  {
    position: "Chief Technology Officer",
    company: "Azimut Marketplace · Gruppo Azimut",
    location: "Milan, Italy",
    from: "May 2022",
    to: "Today",
    highlight: true,
    tags: ["IT Strategy", "Cloud Architecture", "Cost Optimization", "Governance"],
    description:
      "I lead technology at a CONSOB-regulated fintech platform serving SMEs. Before the bank, I built the IT department from scratch, cut over €700k (~70%) of recurring IT costs and turned a software development lifecycle governed by a single Excel file into an orchestrated Agile process on Azure DevOps. I wrote the full IT policy framework required by Bank of Italy and CONSOB, from disaster recovery to business continuity, and mentored two engineers into technology leaders.",
  },
  {
    position: "Chief Technology Officer",
    company: "Sula Inversiones · Gruppo Azimut",
    location: "Madrid, Spain · Remote",
    from: "January 2024",
    to: "February 2026",
    tags: ["Wealth Management", "Bank Integrations", "Azure"],
    description:
      "I designed from a green field the wealth-management platform of the Group's Spanish branch and supervised a team of five, on an Azure architecture with Kubernetes, SQL and NoSQL databases, Service Bus queues and Blob Storage.",
  },
  {
    position: "Architect & Team Leader — SME Banking",
    company: "Fabrick · Gruppo Banca Sella",
    location: "Milan, Italy",
    from: "November 2020",
    to: "May 2022",
    highlight: true,
    tags: ["SME Banking", "React Architecture", "Design System", "Team Leadership"],
    description:
      "Within the Sella banking group, I coordinated the development of SME Banking, leading a team of 8 engineers and mentoring junior developers. I defined and maintained the foundational React architecture and built the shared component libraries that powered the group's banking products, and I sat on the technical committee that moved the group's platforms from bare metal to the cloud.",
  },
  {
    position: "Senior Software Developer",
    company: "Costa Crociere",
    location: "Genova, Italy",
    from: "August 2018",
    to: "October 2020",
    tags: ["Mission-Critical Systems", "Real-Time Apps", "CI/CD", "On-Board Deploy"],
    description:
      "I built mission-critical, real-time web applications for the maritime industry, where failure is not an option. I designed CI/CD pipelines to safely deploy and update software directly on board cruise ships — operating in constrained, high-stakes environments far from the data center.",
  },
  {
    position: "ILS and Maintenance Engineer",
    company: "Delfi (a Fincantieri Company)",
    location: "La Spezia, Italy",
    from: "January 2017",
    to: "August 2018",
    description:
      "Integrated Logistic Support Technical Writer for the Italian Navy with skills in supplier management, spare parts identification and supply, and writing use and maintenance manuals for complex systems.",
  },
  {
    position: "Co Founder & CEO",
    company: "Navium",
    location: "Trieste, Italy",
    from: "January 2015",
    to: "December 2016",
    description:
      "Co-founder of a startup with focus on development of decision support products for the large cruise shipping market. Navium has been founded by the POR-FESR 2020 Program - 300k\u20AC.",
  },
]

export default career
