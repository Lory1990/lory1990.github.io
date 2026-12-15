import type { Metadata } from "next"
import LandingContent from "@/components/landing/LandingContent"
import { aiLanding } from "@/data/landing-copy"

const copy = aiLanding.en

// Landing nascosta: noindex, fuori sitemap, non linkata.
export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
  robots: { index: false, follow: false },
}

export default function aiLandingEn() {
  return <LandingContent copy={copy} />
}
