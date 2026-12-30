import type { Metadata } from "next"
import { Outfit, Nunito } from "next/font/google"
import Script from "next/script"
import { iubenda, siteConfig } from "@/data/site"
import { hasPosts } from "@/lib/blog"
import { personSchema, websiteSchema } from "@/data/person"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import JsonLd from "@/components/seo/JsonLd"
import RecaptchaProvider from "@/components/providers/RecaptchaProvider"
import "./globals.css"

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
  weight: ["400", "500", "600"],
})

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
  weight: ["400", "500"],
})

const gaId = process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID

// gtag.js setup. It loads gtag.js itself and runs at most once per page, so
// a second copy of the tag can never count a page view twice.
const gaInit = `if (!window.__gaStarted) {
  window.__gaStarted = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { dataLayer.push(arguments); };
  gtag('js', new Date());
  gtag('config', '${gaId}');
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=${gaId}';
  document.head.appendChild(s);
}`

// With the cookie banner on, the browser must not run the tag by itself:
// as text/plain it stays inert until iubenda activates it, which happens
// when the visitor accepts measurement (purpose 4).
const heldUntilConsent = {
  type: "text/plain",
  className: "_iub_cs_activate-inline",
  "data-iub-purposes": "4",
}

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} | ${siteConfig.title}`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: [
    "CTO",
    "Chief Technology Officer",
    "Lorenzo De Francesco",
    "fintech",
    "cloud architecture",
    "software development",
    "IT governance",
    "Azimut Marketplace",
    "tech speaker",
    "React",
    "Java",
    "Node.js",
    "Azure",
    "Kubernetes",
  ],
  authors: [{ name: siteConfig.name, url: siteConfig.url }],
  creator: siteConfig.name,
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicons/favicon.ico", sizes: "any" },
      { url: "/favicons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicons/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicons/favicon-64x64.png", sizes: "64x64", type: "image/png" },
      { url: "/favicons/favicon-128x128.png", sizes: "128x128", type: "image/png" },
      { url: "/favicons/favicon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicons/favicon-256x256.png", sizes: "256x256", type: "image/png" },
      { url: "/favicons/favicon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/favicons/favicon-180x180.png", sizes: "180x180" },
    ],
  },
  alternates: {
    canonical: siteConfig.url,
    types: {
      "text/markdown": [
        { url: "/llms.txt", title: "Lorenzo De Francesco — short profile (markdown)" },
        { url: "/llms-full.txt", title: "Lorenzo De Francesco — full profile (markdown)" },
      ],
    },
  },
  openGraph: {
    title: `${siteConfig.name} | ${siteConfig.title}`,
    description: siteConfig.description,
    url: siteConfig.url,
    siteName: siteConfig.name,
    locale: "en_US",
    type: "website",
    images: [
      {
        url: siteConfig.image,
        width: 800,
        height: 800,
        alt: `${siteConfig.name} - ${siteConfig.title}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} | ${siteConfig.title}`,
    description: siteConfig.description,
    images: [siteConfig.image],
  },
}

// Async because the navigation depends on the CMS: the "Blog" entry only
// appears once there is a post to show. The query runs at build time and is
// shared with the rest of the build through the fetch cache.
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const blogHasPosts = await hasPosts()

  return (
    <html lang="en" className={`${outfit.variable} ${nunito.variable}`}>
      <head>
        <link
          rel="alternate"
          type="text/markdown"
          href="/llms.txt"
          title="LLM-friendly summary"
        />
        <link
          rel="alternate"
          type="text/markdown"
          href="/llms-full.txt"
          title="LLM-friendly full profile"
        />
        {/*
          The canonical entity graph, emitted on every page: Lorenzo as a
          natural person / independent professional, plus the website he
          publishes. Other pages link to these nodes by @id.
        */}
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@graph": [personSchema, websiteSchema],
          }}
        />
        {gaId && (
          <script
            {...(iubenda.widgetUrl && heldUntilConsent)}
            dangerouslySetInnerHTML={{ __html: gaInit }}
          />
        )}
      </head>
      <body>
        <RecaptchaProvider>
          <div className="flex min-h-screen flex-col">
            <Header hasPosts={blogHasPosts} />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
        </RecaptchaProvider>
        {/*
          The cookie banner. After hydration on purpose: the widget adds its
          own scripts to <head>, and doing that before React hydrates makes
          the server HTML mismatch.
        */}
        {iubenda.widgetUrl && (
          <Script src={iubenda.widgetUrl} strategy="afterInteractive" />
        )}
      </body>
    </html>
  )
}
