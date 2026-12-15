import type { Metadata } from "next"
import ServicesContent from "@/components/services/ServicesContent"
import { servicesCopy } from "@/data/services-copy"

const copy = servicesCopy.it

// Pagina nascosta: noindex, fuori sitemap, non linkata da menu o footer.
export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
  robots: { index: false, follow: false },
}

export default function ServicesPageIt() {
  return <ServicesContent copy={copy} />
}
