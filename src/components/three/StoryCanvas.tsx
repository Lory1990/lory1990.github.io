"use client"

import { useEffect, useRef } from "react"

// The 3D runtime is large and has nothing to draw before the page is
// interactive, so it stays out of the main bundle and loads after hydration,
// once the story is within a screen of the viewport. While it is on its way
// the story is marked `data-story-loading`, which is what shows the loader in
// its stage (./StoryLoader.tsx). The canvas fades in on its first frame; if
// the scene cannot be shown (no WebGL, failed download) the page keeps working
// as plain text, and the story is marked `data-story-off` for a layout that
// wants the room it left for the scene.
//
// Browsers take the graphics context away from pages in the background and
// give it back empty. The scene keeps some of what it draws only there, its
// reflections for one, so it is taken down when the context goes and built
// again when it comes back.
const scenes = {
  swarm: () => import("./swarmScene"),
  voyage: () => import("./voyageScene"),
}

export default function StoryCanvas({ scene }: { scene: keyof typeof scenes }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const story = canvas?.closest<HTMLElement>("[data-story]")
    const stage = story?.querySelector<HTMLElement>("[data-story-stage]")
    if (!canvas || !story || !stage) return

    const elements = { canvas, story, stage }
    // Counts the scenes asked for: one that arrives after it has been called
    // off is taken down at once.
    let asked = 0
    let dispose: (() => void) | undefined

    function mount() {
      const mine = ++asked
      const wanted = () => mine === asked
      elements.story.dataset.storyLoading = ""
      scenes[scene]()
        .then((loaded) => (wanted() ? loaded.mount(elements, wanted) : undefined))
        .then((cleanup) => {
          if (!wanted()) return cleanup?.()
          dispose = cleanup
          delete elements.story.dataset.storyOff
        })
        .catch((error) => {
          console.warn("3D scene unavailable", error)
          if (wanted()) elements.story.dataset.storyOff = ""
        })
        .finally(() => {
          if (wanted()) delete elements.story.dataset.storyLoading
        })
    }

    function unmount() {
      asked++
      dispose?.()
      dispose = undefined
      delete elements.story.dataset.storyLoading
    }

    function onContextLost(event: Event) {
      // Without this the browser never gives the context back.
      event.preventDefault()
      unmount()
    }

    const nearby = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        nearby.disconnect()
        mount()
      },
      { rootMargin: "100% 0px" }
    )
    nearby.observe(story)
    canvas.addEventListener("webglcontextlost", onContextLost)
    canvas.addEventListener("webglcontextrestored", mount)
    return () => {
      nearby.disconnect()
      canvas.removeEventListener("webglcontextlost", onContextLost)
      canvas.removeEventListener("webglcontextrestored", mount)
      unmount()
    }
  }, [scene])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-1000 data-ready:opacity-100"
    />
  )
}
