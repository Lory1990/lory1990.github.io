// Backend of the site's contact form, deployed as a Cloudflare Worker.
//
// The site is static HTML on GitHub Pages, so a Brevo API key cannot live in
// the browser. The form posts here instead, and this Worker saves the sender
// as a contact in a Brevo list and e-mails the message to the site owner.
//
// Configuration and deploy commands are in wrangler.jsonc, next to this file.

export interface Env {
  BREVO_API_KEY: string
  BREVO_LIST_ID: string
  CONTACT_TO: string
  CONTACT_FROM: string
  ALLOWED_ORIGIN: string
  RECAPTCHA_SECRET?: string
  RATE_LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> }
}

const BREVO_API = "https://api.brevo.com/v3"
const MAX_EMAIL_LENGTH = 254
// The form's textarea has the same limit (ContactSection.tsx).
const MAX_MESSAGE_LENGTH = 5000
const MAX_PATH_LENGTH = 200
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// reCAPTCHA v3 scores run from 0.0 (bot) to 1.0 (human); 0.5 is Google's
// suggested starting threshold.
const MIN_RECAPTCHA_SCORE = 0.5

const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char])
}

async function postToBrevo(env: Env, path: string, body: unknown): Promise<void> {
  const response = await fetch(`${BREVO_API}${path}`, {
    method: "POST",
    headers: {
      "api-key": env.BREVO_API_KEY,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    throw new Error(`Brevo ${path} answered ${response.status}: ${await response.text()}`)
  }
}

// updateEnabled: someone who writes a second time is already a contact, and
// without it Brevo refuses the request as a duplicate.
function saveContact(env: Env, email: string): Promise<void> {
  return postToBrevo(env, "/contacts", {
    email,
    listIds: [Number(env.BREVO_LIST_ID)],
    updateEnabled: true,
  })
}

function sendMessage(
  env: Env,
  email: string,
  message: string,
  path: string,
  contactSaved: boolean
): Promise<void> {
  const warning = contactSaved
    ? ""
    : "Attenzione: il contatto non è stato salvato nella lista Brevo (dettagli nei log del Worker)."
  return postToBrevo(env, "/smtp/email", {
    sender: { name: "lorenzodefrancesco.it", email: env.CONTACT_FROM },
    to: [{ email: env.CONTACT_TO }],
    replyTo: { email },
    subject: `Nuovo messaggio dal sito (${path})`,
    htmlContent:
      `<p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>` +
      `<p>Da: ${escapeHtml(email)}<br>Pagina: ${escapeHtml(path)}</p>` +
      (warning && `<p>${warning}</p>`),
    textContent: `${message}\n\nDa: ${email}\nPagina: ${path}` + (warning && `\n\n${warning}`),
  })
}

async function passesRecaptcha(secret: string, token: unknown): Promise<boolean> {
  if (typeof token !== "string" || !token) return false
  const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token }),
  })
  const result = (await response.json()) as { success?: boolean; score?: number }
  return result.success === true && (result.score ?? 0) >= MIN_RECAPTCHA_SCORE
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin")
    if (origin !== env.ALLOWED_ORIGIN) {
      return new Response("Forbidden", { status: 403 })
    }

    const cors = { "Access-Control-Allow-Origin": origin, Vary: "Origin" }
    const reply = (status: number, error?: string) =>
      Response.json(error ? { error } : { ok: true }, { status, headers: cors })

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          ...cors,
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
        },
      })
    }
    if (request.method !== "POST") return reply(405, "Method not allowed")

    // The Origin check only stops other websites: a script can send any
    // header it likes. This is what keeps one from flooding the inbox, the
    // Brevo list and the sending quota.
    const visitor = request.headers.get("CF-Connecting-IP") ?? "unknown"
    const { success: withinLimit } = await env.RATE_LIMITER.limit({ key: visitor })
    if (!withinLimit) return reply(429, "Too many messages")

    const form: unknown = await request.json().catch(() => null)
    if (typeof form !== "object" || form === null) return reply(400, "Invalid JSON")
    const fields = form as Record<string, unknown>

    const email = typeof fields.email === "string" ? fields.email.trim() : ""
    const message = typeof fields.message === "string" ? fields.message.trim() : ""
    if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
      return reply(400, "Invalid email")
    }
    if (!message || message.length > MAX_MESSAGE_LENGTH) {
      return reply(400, "Invalid message")
    }
    // The path ends up in the subject line: no control characters there.
    const path =
      typeof fields.path === "string"
        ? fields.path.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, MAX_PATH_LENGTH)
        : ""

    if (env.RECAPTCHA_SECRET) {
      // Google not answering counts as a failed check, not as a crash.
      const human = await passesRecaptcha(env.RECAPTCHA_SECRET, fields.recaptchaToken).catch(
        () => false
      )
      if (!human) return reply(403, "reCAPTCHA check failed")
    }

    // The contact is saved first so that a failure can be reported in the
    // e-mail itself, the one place the owner is sure to look. It is not shown
    // to the visitor: their message still arrives, and an error on screen
    // would make them send it twice.
    const contactSaved = await saveContact(env, email).then(
      () => true,
      (error: unknown) => {
        console.error("Contact not saved:", error)
        return false
      }
    )
    try {
      await sendMessage(env, email, message, path, contactSaved)
    } catch (error) {
      console.error("Message not sent:", error)
      return reply(502, "Message not sent")
    }
    return reply(200)
  },

  // Brevo retires an API key that goes unused for 90 days, and a form can
  // easily stay quiet that long: the next visitor would get an error. The cron
  // in wrangler.jsonc runs this read every week, which also puts a failed run
  // in the Worker's cron events if Brevo starts refusing the key.
  async scheduled(_controller: unknown, env: Env): Promise<void> {
    const response = await fetch(`${BREVO_API}/contacts/lists/${env.BREVO_LIST_ID}`, {
      headers: { "api-key": env.BREVO_API_KEY, accept: "application/json" },
    })
    if (!response.ok) {
      throw new Error(`Brevo key check answered ${response.status}: ${await response.text()}`)
    }
  },
}

export default worker
