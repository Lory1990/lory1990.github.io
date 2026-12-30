"use client"

import {
  GoogleReCaptchaContext,
  GoogleReCaptchaProvider,
} from "react-google-recaptcha-v3"

// Without a provider, useGoogleReCaptcha returns an executeRecaptcha that
// throws when called. An empty context leaves it undefined instead, which is
// what callers check before asking for a token.
const recaptchaDisabled = {}

export default function RecaptchaProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY
  if (!siteKey) {
    return (
      <GoogleReCaptchaContext.Provider value={recaptchaDisabled}>
        {children}
      </GoogleReCaptchaContext.Provider>
    )
  }

  return (
    <GoogleReCaptchaProvider reCaptchaKey={siteKey}>
      {children}
    </GoogleReCaptchaProvider>
  )
}
