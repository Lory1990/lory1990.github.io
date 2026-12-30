import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { GoogleReCaptchaContext } from "react-google-recaptcha-v3"
import RecaptchaProvider from "@/components/providers/RecaptchaProvider"
import ContactSection from "./ContactSection"

const pathname = vi.hoisted(() => ({ current: "/" }))
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }))

const ENDPOINT = "https://contact.example"
const send = vi.fn<typeof fetch>()

beforeEach(() => {
  pathname.current = "/"
  vi.stubGlobal("fetch", send)
  vi.stubEnv("NEXT_PUBLIC_CONTACT_ENDPOINT", ENDPOINT)
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY", "")
  send.mockImplementation(async () => new Response("{}", { status: 200 }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  send.mockReset()
})

function sentBody() {
  return JSON.parse(send.mock.calls[0][1]!.body as string)
}

function fillAndSubmit(message = "Hello") {
  fireEvent.change(screen.getByPlaceholderText("Your email"), {
    target: { value: "visitor@example.com" },
  })
  fireEvent.change(screen.getByPlaceholderText("Your message"), {
    target: { value: message },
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
    ENDPOINT,
    expect.objectContaining({
      method: "POST",
      headers: { "Content-Type": "application/json" },
    })
  )
  expect(sentBody()).toEqual({
    email: "visitor@example.com",
    message: "Hello",
    path: "/",
    recaptchaToken: "",
  })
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
  expect(sentBody()).toMatchObject({ recaptchaToken: "recaptcha-token" })
})

test("shows an error and keeps the form when the endpoint refuses the message", async () => {
  send.mockImplementation(async () => new Response("{}", { status: 502 }))
  render(
    <RecaptchaProvider>
      <ContactSection />
    </RecaptchaProvider>
  )

  fillAndSubmit()

  expect(await screen.findByText(/Something went wrong/)).toBeDefined()
  expect(screen.getByRole("button", { name: "Send Message" })).toBeDefined()
})

test("shows an error when the endpoint cannot be reached", async () => {
  send.mockRejectedValue(new TypeError("Failed to fetch"))
  render(
    <RecaptchaProvider>
      <ContactSection />
    </RecaptchaProvider>
  )

  fillAndSubmit()

  expect(await screen.findByText(/Something went wrong/)).toBeDefined()
})

test("does not send a message made only of spaces", () => {
  render(
    <RecaptchaProvider>
      <ContactSection />
    </RecaptchaProvider>
  )

  fillAndSubmit("   ")

  expect(send).not.toHaveBeenCalled()
})

test.each([
  ["/it/servizi", /Salvo la tua email tra i miei contatti su Brevo/],
  ["/en/servizi", /I save your email in my contacts on Brevo/],
])("tells visitors of %s where their data goes, in the page's language", (path, note) => {
  pathname.current = path
  render(
    <RecaptchaProvider>
      <ContactSection />
    </RecaptchaProvider>
  )

  expect(screen.getByText(note)).toBeDefined()
})
