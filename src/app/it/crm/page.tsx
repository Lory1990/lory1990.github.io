import type { Metadata } from "next"
import LandingContent from "@/components/landing/LandingContent"
import { crmLanding } from "@/data/landing-copy"

const copy = crmLanding.it

// Landing nascosta: noindex, fuori sitemap, non linkata.
export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
  robots: { index: false, follow: false },
}

export default function CrmLandingIt() {
  return <LandingContent copy={copy} />
}
