import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { GoogleReCaptchaContext } from "react-google-recaptcha-v3"
import emailjs from "@emailjs/browser"
import RecaptchaProvider from "@/components/providers/RecaptchaProvider"
import ContactSection from "./ContactSection"

vi.mock("next/navigation", () => ({ usePathname: () => "/" }))
vi.mock("@emailjs/browser", () => ({ default: { send: vi.fn() } }))

const send = vi.mocked(emailjs.send)

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_EMAILJS_SERVICEID", "service")
  vi.stubEnv("NEXT_PUBLIC_EMAILJS_TEMPLATE", "template")
  vi.stubEnv("NEXT_PUBLIC_EMAILJS_APIKEY", "public-key")
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY", "")
  send.mockResolvedValue({ status: 200, text: "OK" })
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  send.mockReset()
})

function fillAndSubmit() {
  fireEvent.change(screen.getByPlaceholderText("Your email"), {
    target: { value: "visitor@example.com" },
  })
  fireEvent.change(screen.getByPlaceholderText("Your message"), {
    target: { value: "Hello" },
  })
  fireEvent.click(screen.getByRole("button", { name: "Send Message" }))
}

// The site is deployed without a reCAPTCHA site key, wrapped in
// RecaptchaProvider exactly as in the root layout.
test("sends the message when no reCAPTCHA site key is configured", async () => {
  render(
    <RecaptchaProvider>
      <ContactSection />
    </RecaptchaProvider>
  )

  fillAndSubmit()

  expect(await screen.findByText(/Thank you!/)).toBeDefined()
  expect(send).toHaveBeenCalledExactlyOnceWith(
    "service",
    "template",
    {
      email: "visitor@example.com",
      text: "Hello",
      path: "/",
      "g-recaptcha-response": "",
    },
    "public-key"
  )
})

test("sends the reCAPTCHA token when reCAPTCHA is available", async () => {
  const executeRecaptcha = vi.fn().mockResolvedValue("recaptcha-token")
  render(
    <GoogleReCaptchaContext.Provider value={{ executeRecaptcha }}>
      <ContactSection />
    </GoogleReCaptchaContext.Provider>
  )

  fillAndSubmit()

  expect(await screen.findByText(/Thank you!/)).toBeDefined()
  expect(executeRecaptcha).toHaveBeenCalledWith("contact_form")
  expect(send.mock.calls[0][2]).toMatchObject({
    "g-recaptcha-response": "recaptcha-token",
  })
})

test("shows an error and keeps the form when the email service fails", async () => {
  send.mockRejectedValue({ status: 400, text: "Bad Request" })
  render(
    <RecaptchaProvider>
      <ContactSection />
    </RecaptchaProvider>
  )

  fillAndSubmit()

  expect(await screen.findByText(/Something went wrong/)).toBeDefined()
  expect(screen.getByRole("button", { name: "Send Message" })).toBeDefined()
})
