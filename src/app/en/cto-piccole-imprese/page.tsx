import type { Metadata } from "next"
import LandingContent from "@/components/landing/LandingContent"
import { ctoLanding } from "@/data/landing-copy"

const copy = ctoLanding.en

// Landing nascosta: noindex, fuori sitemap, non linkata.
export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
  robots: { index: false, follow: false },
}

export default function ctoLandingEn() {
  return <LandingContent copy={copy} />
}
