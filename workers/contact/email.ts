// The e-mail the site owner receives for each message sent from the form.
//
// Mail clients ignore most CSS, Gmail first: the layout is made of tables and
// every style is inline. The colours are the site's light theme
// (src/app/globals.css); the two oranges darker than the brand one are there
// because text needs the contrast.

const BACKGROUND = "#F4F5F7"
const CARD = "#FFFFFF"
const BORDER = "#E0E3E8"
const NAVY = "#141C26"
const ON_NAVY = "#F4F5F7"
const ON_NAVY_MUTED = "#BFCFE0"
const ORANGE = "#D4580F"
const ORANGE_TEXT = "#B84E2D"
const TEXT_SECONDARY = "#5B6A80"
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

const SUBJECT_EXCERPT_LENGTH = 60
// Brevo's limit for the sender name.
const SENDER_NAME_LENGTH = 70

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

// Brevo runs the subject and the bodies of every e-mail through its template
// language, with or without a template: a visitor who writes "{{ name }}" or
// "{% if %}" makes the send fail after the API has accepted it, and the
// message is lost. So in everything sent to Brevo a zero-width space follows
// a brace that would open a tag: the text reads the same, and "{{", "{%" and
// "{#" open nothing. Writing the brace as an HTML entity did not work: the
// send failed all the same. (Both tried against Brevo on 2026-12-30.)
function withoutTemplateTags(text: string): string {
  return text.replace(/\{(?=[{%#])/g, "{\u200b")
}

// White space, control characters, and the zero-width and text-direction
// marks that would let a subject line show something other than what it says.
const INVISIBLE = /[\s\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g

// The first words of the message, on one line. Cut by code point, because
// slicing the string could split an emoji in two, and at the end of a word
// when there is one in the second half.
function excerpt(message: string): string {
  const characters = [...message.replace(INVISIBLE, " ").trim()]
  if (characters.length === 0) return "(senza testo)"
  if (characters.length <= SUBJECT_EXCERPT_LENGTH) return characters.join("")
  const cut = characters.slice(0, SUBJECT_EXCERPT_LENGTH - 1).join("")
  const lastSpace = cut.lastIndexOf(" ")
  return `${lastSpace > cut.length / 2 ? cut.slice(0, lastSpace) : cut}…`
}

// The page the message was sent from, as a link only when it really is a page
// of the site: the path comes from the visitor's browser.
function pageLink(path: string, siteOrigin: string): string {
  const label = escapeHtml(path)
  const url = URL.parse(path, siteOrigin)
  if (!path.startsWith("/") || url?.origin !== siteOrigin) return label
  return `<a href="${escapeHtml(url.href)}" style="color:${ORANGE_TEXT};text-decoration:underline;">${label}</a>`
}

export interface ContactEmail {
  senderName: string
  subject: string
  html: string
  text: string
}

export function contactEmail(input: {
  email: string
  message: string
  path: string
  siteOrigin: string
  contactSaved: boolean
}): ContactEmail {
  const { email, message, siteOrigin, contactSaved } = input
  const path = input.path || "/"
  const site = new URL(siteOrigin).host
  const safeEmail = escapeHtml(email)
  const [mailbox, domain] = email.split("@")
  const mailto = escapeHtml(`mailto:${encodeURIComponent(mailbox)}@${encodeURIComponent(domain)}`)
  const warning = contactSaved
    ? ""
    : "Attenzione: il contatto non è stato salvato nella lista Brevo (dettagli nei log del Worker)."

  const html = `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
</head>
<body style="margin:0;padding:0;background:${BACKGROUND};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Da ${safeEmail}, dalla pagina ${escapeHtml(path)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BACKGROUND};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;font-family:${FONT};">
<tr><td style="background:${NAVY};border-radius:12px 12px 0 0;border-bottom:4px solid ${ORANGE};padding:20px 28px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:14px;"><img src="${siteOrigin}/favicons/favicon-128x128.png" width="44" height="44" alt="" style="display:block;border:0;border-radius:50%;"></td>
<td>
<div style="color:${ON_NAVY};font-size:17px;line-height:22px;font-weight:700;">${escapeHtml(site)}</div>
<div style="color:${ON_NAVY_MUTED};font-size:13px;line-height:18px;">Form contatti</div>
</td>
</tr></table>
</td></tr>
<tr><td style="background:${CARD};border:1px solid ${BORDER};border-top:0;border-radius:0 0 12px 12px;padding:28px;">
<div style="color:${ORANGE_TEXT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">Nuovo messaggio</div>
<h1 style="margin:6px 0 4px;color:${NAVY};font-size:22px;line-height:28px;font-weight:700;word-break:break-word;overflow-wrap:anywhere;"><a href="${mailto}" style="color:${NAVY};text-decoration:none;">${safeEmail}</a></h1>
<div style="color:${TEXT_SECONDARY};font-size:14px;line-height:20px;word-break:break-word;overflow-wrap:anywhere;">ti ha scritto dalla pagina ${pageLink(path, siteOrigin)}</div>
<div style="margin:22px 0 0;background:${BACKGROUND};border-left:4px solid ${ORANGE};border-radius:0 8px 8px 0;padding:16px 18px;color:${NAVY};font-size:16px;line-height:25px;word-break:break-word;overflow-wrap:anywhere;">${escapeHtml(message).replace(/\r?\n/g, "<br>")}</div>
${warning && `<div style="margin:16px 0 0;background:#FFF4E5;border:1px solid #F0C48A;border-radius:8px;padding:12px 14px;color:#7A3E00;font-size:14px;line-height:20px;">${warning}</div>`}
<div style="margin:22px 0 0;color:${TEXT_SECONDARY};font-size:14px;line-height:20px;word-break:break-word;overflow-wrap:anywhere;">Per rispondere usa «Rispondi»: la risposta va a ${safeEmail}.</div>
</td></tr>
<tr><td style="padding:16px 28px 0;color:${TEXT_SECONDARY};font-size:12px;line-height:18px;text-align:center;">Inviato dal form di contatto di ${escapeHtml(site)}${contactSaved ? ". Il contatto è nella lista Brevo." : "."}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`

  // The address is the visitor's own text: it becomes the sender name only
  // when it can be shown exactly as it is. An address with characters removed
  // or its end cut off could read as somebody else's.
  const via = ` via ${site}`
  const showsAddress = /^[\w.@+-]+$/.test(email) && email.length + via.length <= SENDER_NAME_LENGTH

  return {
    senderName: (showsAddress ? email : "Form contatti") + via,
    subject: withoutTemplateTags(`Nuovo messaggio dal sito: ${excerpt(message)}`),
    html: withoutTemplateTags(html),
    text: withoutTemplateTags(
      `${message}\n\nDa: ${email}\nPagina: ${path}` + (warning && `\n\n${warning}`)
    ),
  }
}
