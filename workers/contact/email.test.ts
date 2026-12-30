// @vitest-environment node
import { expect, test } from "vitest"
import { contactEmail } from "./email"

const SITE = "https://lorenzodefrancesco.it"

function mail(fields: { email?: string; message?: string; path?: string } = {}) {
  return contactEmail({
    email: "visitor@example.com",
    message: "Hello",
    path: "/it/crm",
    siteOrigin: SITE,
    contactSaved: true,
    ...fields,
  })
}

test("the subject is the start of the message, on one line", () => {
  expect(mail({ message: "Buongiorno,\r\n\tvorrei\u0000 un preventivo" }).subject).toBe(
    "Nuovo messaggio dal sito: Buongiorno, vorrei un preventivo"
  )
})

test("a long message is cut in the subject at the end of a word", () => {
  const message = "Ciao Lorenzo, questa è la prova del nuovo template della mail: oggetto e grafica."

  expect(mail({ message }).subject).toBe(
    "Nuovo messaggio dal sito: Ciao Lorenzo, questa è la prova del nuovo template della…"
  )
})

test("a long message is cut in the subject without splitting an emoji", () => {
  const { subject } = mail({ message: "a".repeat(58) + "😀😀😀" })

  expect(subject).toBe(`Nuovo messaggio dal sito: ${"a".repeat(58)}😀…`)
})

test("an invisible message still gets a subject, without its direction marks", () => {
  expect(mail({ message: "\u202Eoirartnoc la\u200b" }).subject).toBe(
    "Nuovo messaggio dal sito: oirartnoc la"
  )
  expect(mail({ message: "\u200b\u0000" }).subject).toBe("Nuovo messaggio dal sito: (senza testo)")
})

test("the sender name is the visitor's address", () => {
  expect(mail().senderName).toBe("visitor@example.com via lorenzodefrancesco.it")
})

test.each([
  ["has characters a display name cannot hold", '"a,b"<x>@example.com'],
  ["would read as another address without them", "support@googleé.com"],
  ["does not fit in Brevo's 70 characters", "giovanni.battista.rossi@dipartimento.universita-esempio.it"],
])("the sender name does not show an address that %s", (_case, email) => {
  const { senderName, html } = mail({ email })

  expect(senderName).toBe("Form contatti via lorenzodefrancesco.it")
  expect(html).toContain(email.replace(/[<>"]/g, (char) => ({ "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!))
})

test("the visitor's address is a link that writes to them and to nobody else", () => {
  expect(mail({ email: "a&b+c@example.com" }).html).toContain('href="mailto:a%26b%2Bc@example.com"')
  expect(mail({ email: "a@x.y?bcc=b%40evil.example" }).html).toContain(
    'href="mailto:a@x.y%3Fbcc%3Db%2540evil.example"'
  )
})

test("text that already looks like HTML entities is shown as typed", () => {
  expect(mail({ message: "&lt;b&gt;" }).html).toContain("&amp;lt;b&amp;gt;")
})

test("what looks like Brevo template syntax opens no tag in anything sent to Brevo", () => {
  const { subject, html, text } = mail({
    message: "{{ contact.NOME }} {% if x %} {# note #}",
    path: "/it/{{crm}}",
  })

  for (const part of [subject, html, text]) {
    expect(part).not.toMatch(/\{[{%#]/)
    expect(part.replaceAll("\u200b", "")).toContain("{{ contact.NOME }} {% if x %} {# note #}")
  }
})

test("without a page, both parts of the e-mail name the home page", () => {
  const { html, text } = mail({ path: "" })

  expect(html).toContain(`<a href="${SITE}/"`)
  expect(text).toContain("Pagina: /")
})

test("the page is a link when it is a page of the site", () => {
  expect(mail().html).toContain(`<a href="${SITE}/it/crm"`)
})

test.each(["//evil.example/x", "/\\evil.example/x", "https://evil.example/x", "javascript:alert(1)"])(
  "the page %s, which is not on the site, is printed without a link",
  (path) => {
    const { html } = mail({ path })

    expect(html).not.toContain("evil.example/x\"")
    expect(html).not.toContain('href="javascript')
    expect(html).toContain(`dalla pagina ${path}`)
  }
)
