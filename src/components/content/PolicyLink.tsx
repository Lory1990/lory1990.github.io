"use client"

import { useState, type MouseEvent } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"

// A link to a policy hosted by iubenda, read in a dialog over the page
// instead of on iubenda's site. It stays a real link: with a modifier key, a
// middle click or no JavaScript it opens the policy in a new tab.
export default function PolicyLink({
  href,
  className,
  children,
}: {
  href: string
  className?: string
  children: string
}) {
  const [open, setOpen] = useState(false)

  function show(event: MouseEvent) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setOpen(true)
  }

  return (
    <>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={show}
        className={className}
      >
        {children}
      </a>
      {open &&
        // In the body: the link can sit inside a paragraph, where a dialog
        // is not allowed.
        createPortal(
          <dialog
            ref={(dialog) => {
              if (dialog && !dialog.open) dialog.showModal()
            }}
            onClose={() => setOpen(false)}
            // A click on the backdrop lands on the dialog itself.
            onClick={(event) => {
              if (event.target === event.currentTarget) event.currentTarget.close()
            }}
            className="m-auto h-[85vh] w-[min(56rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-border bg-surface text-text-primary backdrop:bg-navy/70"
          >
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-border py-2 pl-5 pr-2">
                <p className="font-heading text-base">{children}</p>
                <form method="dialog">
                  <button
                    aria-label="Close"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:text-gold"
                  >
                    <X size={18} aria-hidden />
                  </button>
                </form>
              </div>
              <iframe
                src={href}
                title={children}
                className="w-full flex-1 bg-white"
              />
            </div>
          </dialog>,
          document.body
        )}
    </>
  )
}
