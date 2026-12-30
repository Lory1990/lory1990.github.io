import { afterEach, expect, test } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import PolicyLink from "./PolicyLink"

// jsdom has no modal dialogs.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}

afterEach(cleanup)

const policy = "https://www.iubenda.com/privacy-policy/123"

test("opens the policy in a dialog, and asks iubenda for nothing before that", () => {
  render(<PolicyLink href={policy}>Privacy policy</PolicyLink>)

  expect(document.querySelector("iframe")).toBeNull()

  fireEvent.click(screen.getByRole("link", { name: "Privacy policy" }))

  expect(document.querySelector("dialog")?.open).toBe(true)
  expect(document.querySelector("dialog iframe")?.getAttribute("src")).toBe(
    policy
  )
})

// Cmd or Ctrl + click means "in a new tab": the link must keep doing that.
test("leaves a click with a modifier key to the browser", () => {
  render(<PolicyLink href={policy}>Privacy policy</PolicyLink>)
  const link = screen.getByRole("link", { name: "Privacy policy" })

  const notPrevented = fireEvent.click(link, { metaKey: true })

  expect(notPrevented).toBe(true)
  expect(link.getAttribute("href")).toBe(policy)
  expect(document.querySelector("dialog")).toBeNull()
})
