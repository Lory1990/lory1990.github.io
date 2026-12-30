import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react"
import StoryCanvas from "./StoryCanvas"
import { mount } from "./swarmScene"

vi.mock("./swarmScene", () => ({ mount: vi.fn() }))

const mountScene = vi.mocked(mount)

// jsdom has no IntersectionObserver. This one finds every story nearby at once.
class Nearby {
  constructor(private callback: IntersectionObserverCallback) {}
  observe() {
    this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
  }
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", Nearby)
  vi.spyOn(console, "warn").mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  mountScene.mockReset()
})

/** A story whose scene arrives when the test says so. */
function renderStory() {
  let arrive!: (takeDown: () => void) => void
  let fail!: (error: Error) => void
  mountScene.mockReturnValue(
    new Promise((resolve, reject) => {
      arrive = resolve
      fail = reject
    })
  )
  const { container, unmount } = render(
    <div data-story>
      <div data-story-stage />
      <StoryCanvas scene="swarm" />
    </div>
  )
  const story = container.querySelector<HTMLElement>("[data-story]")!
  return { story, canvas: story.querySelector("canvas")!, arrive, fail, unmount }
}

test("the story is marked as loading until its scene is up", async () => {
  const { story, arrive } = renderStory()
  expect(story.dataset.storyLoading).toBe("")
  await waitFor(() => expect(mountScene).toHaveBeenCalled())
  expect(story.dataset.storyLoading).toBe("")

  arrive(() => {})
  await waitFor(() => expect(story.dataset.storyLoading).toBeUndefined())
})

test("a scene that cannot be shown stops loading and marks the story off, until one can", async () => {
  const { story, canvas, fail } = renderStory()
  await waitFor(() => expect(mountScene).toHaveBeenCalled())

  fail(new Error("no WebGL"))
  await waitFor(() => expect(story.dataset.storyOff).toBe(""))
  expect(story.dataset.storyLoading).toBeUndefined()

  mountScene.mockResolvedValue(() => {})
  fireEvent(canvas, new Event("webglcontextlost"))
  fireEvent(canvas, new Event("webglcontextrestored"))
  expect(story.dataset.storyLoading).toBe("")
  await waitFor(() => expect(story.dataset.storyLoading).toBeUndefined())
  expect(story.dataset.storyOff).toBeUndefined()
})

test("a story that leaves the page while loading stops loading, and its scene is taken down on arrival", async () => {
  const { story, arrive, unmount } = renderStory()
  await waitFor(() => expect(mountScene).toHaveBeenCalled())

  unmount()
  expect(story.dataset.storyLoading).toBeUndefined()
  const takeDown = vi.fn()
  arrive(takeDown)
  await waitFor(() => expect(takeDown).toHaveBeenCalled())
})

test("a scene called off while loading does not leave the loader on, nor take the next one's down", async () => {
  const { story, canvas, arrive } = renderStory()
  await waitFor(() => expect(mountScene).toHaveBeenCalled())

  fireEvent(canvas, new Event("webglcontextlost"))
  expect(story.dataset.storyLoading).toBeUndefined()

  // The context is back: a second scene is on its way when the first arrives.
  mountScene.mockReturnValue(new Promise(() => {}))
  fireEvent(canvas, new Event("webglcontextrestored"))
  expect(story.dataset.storyLoading).toBe("")
  const takeDown = vi.fn()
  arrive(takeDown)
  await waitFor(() => expect(takeDown).toHaveBeenCalled())
  expect(story.dataset.storyLoading).toBe("")
})
