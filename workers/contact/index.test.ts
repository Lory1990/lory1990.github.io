// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import worker, { type Env } from "./index"

const ORIGIN = "https://lorenzodefrancesco.it"

const limit = vi.fn<Env["RATE_LIMITER"]["limit"]>()

const env: Env = {
  BREVO_API_KEY: "brevo-key",
  BREVO_LIST_ID: "7",
  CONTACT_TO: "owner@example.com",
  CONTACT_FROM: "site@example.com",
  ALLOWED_ORIGIN: ORIGIN,
  RATE_LIMITER: { limit },
}

const upstream = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal("fetch", upstream)
  vi.spyOn(console, "error").mockImplementation(() => {})
  upstream.mockImplementation(async () => new Response("{}", { status: 201 }))
  limit.mockResolvedValue({ success: true })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  upstream.mockReset()
  limit.mockReset()
})

function post(body: unknown, headers: Record<string, string> = { Origin: ORIGIN }) {
  return new Request("https://worker.example", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })
}

const valid = { email: "visitor@example.com", message: "Hello", path: "/it/crm" }

function calledBrevo() {
  return upstream.mock.calls.some(([url]) => String(url).includes("brevo"))
}

function sentTo(path: string) {
  const call = upstream.mock.calls.find(([url]) => String(url).endsWith(path))
  if (!call) throw new Error(`No request to ${path}`)
  const init = call[1]!
  return { headers: init.headers, body: JSON.parse(init.body as string) }
}

function failBrevo(path: string) {
  upstream.mockImplementation(async (url) =>
    String(url).endsWith(path)
      ? new Response('{"code":"unauthorized"}', { status: 401 })
      : new Response("{}", { status: 201 })
  )
}

test("saves the sender in the Brevo list and e-mails the message to the owner", async () => {
  const response = await worker.fetch(post(valid), env)

  expect(response.status).toBe(200)
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN)
  expect(upstream).toHaveBeenCalledTimes(2)

  expect(sentTo("/contacts").body).toEqual({
    email: "visitor@example.com",
    listIds: [7],
    updateEnabled: true,
  })

  const mail = sentTo("/smtp/email")
  expect(mail.headers).toMatchObject({ "api-key": "brevo-key" })
  expect(mail.body).toMatchObject({
    sender: { name: "visitor@example.com via lorenzodefrancesco.it", email: "site@example.com" },
    to: [{ email: "owner@example.com" }],
    replyTo: { email: "visitor@example.com" },
    subject: "Nuovo messaggio dal sito: Hello",
    textContent: "Hello\n\nDa: visitor@example.com\nPagina: /it/crm",
  })
})

test("escapes everything the visitor controls in the HTML body", async () => {
  await worker.fetch(
    post({
      email: "<b>visitor@example.com",
      message: '<a href="https://evil.example">x</a>\nbye',
      path: "/<i>crm",
    }),
    env
  )

  const { htmlContent } = sentTo("/smtp/email").body
  expect(htmlContent).toContain("&lt;a href=&quot;https://evil.example&quot;&gt;x&lt;/a&gt;<br>bye")
  expect(htmlContent).toContain("&lt;b&gt;visitor@example.com")
  expect(htmlContent).toContain("/&lt;i&gt;crm")
  expect(htmlContent).not.toMatch(/<(b|i)[ >]/)
  expect(htmlContent).not.toContain('href="https://evil.example')
})

test.each([
  ["another origin", { Origin: "https://evil.example" }],
  ["no origin at all", {}],
])("refuses requests from %s without calling Brevo", async (_case, headers) => {
  const response = await worker.fetch(post(valid, headers), env)

  expect(response.status).toBe(403)
  expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull()
  expect(upstream).not.toHaveBeenCalled()
})

test("answers the browser's CORS preflight without spending the rate limit", async () => {
  const response = await worker.fetch(
    new Request("https://worker.example", { method: "OPTIONS", headers: { Origin: ORIGIN } }),
    env
  )

  expect(response.status).toBe(204)
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN)
  expect(response.headers.get("Access-Control-Allow-Methods")).toBe("POST")
  expect(response.headers.get("Access-Control-Allow-Headers")).toBe("Content-Type")
  expect(limit).not.toHaveBeenCalled()
})

test("accepts only POST", async () => {
  const response = await worker.fetch(
    new Request("https://worker.example", { headers: { Origin: ORIGIN } }),
    env
  )

  expect(response.status).toBe(405)
  expect(upstream).not.toHaveBeenCalled()
})

test("refuses a visitor over the rate limit, counted by their address", async () => {
  limit.mockResolvedValue({ success: false })

  const response = await worker.fetch(
    post(valid, { Origin: ORIGIN, "CF-Connecting-IP": "203.0.113.9" }),
    env
  )

  expect(response.status).toBe(429)
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN)
  expect(limit).toHaveBeenCalledExactlyOnceWith({ key: "203.0.113.9" })
  expect(upstream).not.toHaveBeenCalled()
})

test.each([
  ["a malformed email", { ...valid, email: "not-an-email" }],
  ["an empty message", { ...valid, message: "   " }],
  ["a message over the size limit", { ...valid, message: "x".repeat(5001) }],
  ["a body that is not JSON", "email=visitor@example.com"],
  ["a JSON body that is not an object", "null"],
])("rejects %s without calling Brevo", async (_case, body) => {
  const response = await worker.fetch(post(body), env)

  expect(response.status).toBe(400)
  expect(upstream).not.toHaveBeenCalled()
})

test("refuses an address with half an emoji in it, which Brevo could not take", async () => {
  const response = await worker.fetch(post({ ...valid, email: "\ud800a@example.com" }), env)

  expect(response.status).toBe(400)
  expect(upstream).not.toHaveBeenCalled()
})

test("when the contact cannot be saved, still delivers the message and tells the owner", async () => {
  failBrevo("/contacts")

  const response = await worker.fetch(post(valid), env)

  expect(response.status).toBe(200)
  const mail = sentTo("/smtp/email").body
  expect(mail.textContent).toContain("il contatto non è stato salvato")
  expect(mail.htmlContent).toContain("il contatto non è stato salvato")
  expect(console.error).toHaveBeenCalled()
})

test("says nothing about the contact in the e-mail when it was saved", async () => {
  await worker.fetch(post(valid), env)

  expect(sentTo("/smtp/email").body.htmlContent).not.toContain("Attenzione")
})

test("reports a failure when the message cannot be sent", async () => {
  failBrevo("/smtp/email")

  const response = await worker.fetch(post(valid), env)

  expect(response.status).toBe(502)
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN)
})

test("removes control characters from the path", async () => {
  await worker.fetch(post({ ...valid, path: "/it/crm\r\nBcc: x@example.com" }), env)

  expect(sentTo("/smtp/email").body.textContent).toContain("Pagina: /it/crmBcc: x@example.com")
})

const withRecaptcha = { ...env, RECAPTCHA_SECRET: "secret" }

test("the weekly run reads the Brevo list with the key, which keeps the key in use", async () => {
  upstream.mockResolvedValue(new Response("{}", { status: 200 }))

  await worker.scheduled(undefined, env)

  expect(upstream).toHaveBeenCalledTimes(1)
  const [url, init] = upstream.mock.calls[0]
  expect(url).toBe("https://api.brevo.com/v3/contacts/lists/7")
  expect(init!.headers).toMatchObject({ "api-key": "brevo-key" })
  expect(init!.method).toBeUndefined()
})

test("the weekly run fails when Brevo refuses the key", async () => {
  upstream.mockResolvedValue(new Response('{"code":"unauthorized"}', { status: 401 }))

  await expect(worker.scheduled(undefined, env)).rejects.toThrow("401")
})

function recaptchaAnswers(answer: () => Response) {
  upstream.mockImplementation(async (url) =>
    String(url).includes("recaptcha") ? answer() : new Response("{}", { status: 201 })
  )
}

test("with a reCAPTCHA secret, verifies the token before calling Brevo", async () => {
  recaptchaAnswers(() => Response.json({ success: true, score: 0.9 }))

  const response = await worker.fetch(post({ ...valid, recaptchaToken: "token" }), withRecaptcha)

  expect(response.status).toBe(200)
  const [, init] = upstream.mock.calls.find(([url]) => String(url).includes("recaptcha"))!
  expect(String(init!.body)).toBe("secret=secret&response=token")
  expect(calledBrevo()).toBe(true)
})

test.each([
  ["is missing", valid, () => Response.json({ success: true, score: 0.9 })],
  ["is rejected by Google", { ...valid, recaptchaToken: "token" }, () => Response.json({ success: false })],
  ["scores like a bot", { ...valid, recaptchaToken: "token" }, () => Response.json({ success: true, score: 0.1 })],
  ["cannot be verified", { ...valid, recaptchaToken: "token" }, () => new Response("Bad Gateway", { status: 502 })],
])("with a reCAPTCHA secret, refuses a token that %s", async (_case, body, answer) => {
  recaptchaAnswers(answer)

  const response = await worker.fetch(post(body), withRecaptcha)

  expect(response.status).toBe(403)
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN)
  expect(calledBrevo()).toBe(false)
})
