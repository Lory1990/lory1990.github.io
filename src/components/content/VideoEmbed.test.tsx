import { afterEach, expect, test } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import VideoEmbed, { embedUrl } from "./VideoEmbed"

afterEach(cleanup)

// The player stores cookies, and no consent has been asked for it: until the
// visitor presses play the page must not contain it at all.
test("loads nothing from YouTube until the visitor presses play", () => {
  const { container } = render(
    <VideoEmbed url="https://www.youtube.com/watch?v=4yucOO2SZxQ" />
  )

  expect(container.querySelector("iframe")).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: /Play video/ }))

  expect(container.querySelector("iframe")?.getAttribute("src")).toBe(
    "https://www.youtube-nocookie.com/embed/4yucOO2SZxQ?autoplay=1"
  )
})

// The three shapes of link found in src/data.
test.each([
  [
    "https://www.youtube.com/watch?v=4yucOO2SZxQ",
    "https://www.youtube-nocookie.com/embed/4yucOO2SZxQ?autoplay=1",
  ],
  [
    "https://youtu.be/0nf1SQNDckY",
    "https://www.youtube-nocookie.com/embed/0nf1SQNDckY?autoplay=1",
  ],
  [
    "https://www.youtube.com/live/SkM0rXwO3Pw?si=1uqiYMq5mjvJTjch&t=23422",
    "https://www.youtube-nocookie.com/embed/SkM0rXwO3Pw?autoplay=1&start=23422",
  ],
])("turns %s into the player address", (link, player) => {
  expect(embedUrl(link)).toBe(player)
})
