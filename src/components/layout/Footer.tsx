import { iubenda, siteConfig } from "@/data/site"
import { GithubIcon, LinkedinIcon } from "@/components/icons/SocialIcons"

const socialLinks = [
  { icon: GithubIcon, href: siteConfig.social.github, label: "GitHub" },
  { icon: LinkedinIcon, href: siteConfig.social.linkedin, label: "LinkedIn" },
]

const policyLinks = iubenda.privacyPolicyUrl
  ? [
      { label: "Privacy policy", href: iubenda.privacyPolicyUrl },
      { label: "Cookie policy", href: iubenda.cookiePolicyUrl },
    ]
  : []

export default function Footer() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-col items-center gap-6 px-6 py-12 md:flex-row md:justify-between">
        <div>
          <p className="font-heading text-lg text-text-primary">
            {siteConfig.name}
          </p>
          <p className="text-sm text-text-muted">
            {siteConfig.title} &mdash; Milan, Italy
          </p>
        </div>

        <div className="flex items-center gap-4">
          {socialLinks.map(({ icon: Icon, href, label }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-text-muted transition-all hover:border-gold hover:text-gold"
              aria-label={label}
            >
              <Icon size={18} />
            </a>
          ))}
        </div>

        <div className="flex flex-col items-center gap-2 text-xs text-text-muted md:items-end">
          <p>
            &copy; {new Date().getFullYear()} {siteConfig.name}
          </p>
          {(policyLinks.length > 0 || iubenda.widgetUrl) && (
            <nav aria-label="Legal" className="flex flex-wrap justify-center gap-4">
              {policyLinks.map(({ label, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-gold"
                >
                  {label}
                </a>
              ))}
              {iubenda.widgetUrl && (
                // iubenda opens the consent preferences on any link with this class.
                <a
                  href="#"
                  className="iubenda-cs-preferences-link transition-colors hover:text-gold"
                >
                  Cookie settings
                </a>
              )}
            </nav>
          )}
        </div>
      </div>
    </footer>
  )
}
