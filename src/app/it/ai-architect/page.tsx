import type { Metadata } from "next"
import LandingContent from "@/components/landing/LandingContent"
import { aiLanding } from "@/data/landing-copy"

const copy = aiLanding.it

// Landing nascosta: noindex, fuori sitemap, non linkata.
export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
  robots: { index: false, follow: false },
}

export default function aiLandingIt() {
  return <LandingContent copy={copy} />
}
