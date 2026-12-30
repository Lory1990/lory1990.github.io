"use client"

import { useEffect, useRef } from "react"

// The 3D runtime is large and has nothing to draw before the page is
// interactive, so it stays out of the main bundle and loads after hydration.
// The canvas fades in on its first frame; if the scene cannot be shown (no
// WebGL, failed download) the page keeps working as plain text.
//
// Browsers take the graphics context away from pages in the background and
// give it back empty. The scene keeps some of what it draws only there, its
// reflections for one, so it is taken down when the context goes and built
// again when it comes back.
export default function SwarmCanvas() {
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
      import("./swarmScene")
        .then(({ mountSwarmScene }) => (wanted() ? mountSwarmScene(elements, wanted) : undefined))
        .then((cleanup) => {
          if (wanted()) dispose = cleanup
          else cleanup?.()
        })
        .catch((error) => console.warn("3D scene unavailable", error))
    }

    function unmount() {
      asked++
      dispose?.()
      dispose = undefined
    }

    function onContextLost(event: Event) {
      // Without this the browser never gives the context back.
      event.preventDefault()
      unmount()
    }

    mount()
    canvas.addEventListener("webglcontextlost", onContextLost)
    canvas.addEventListener("webglcontextrestored", mount)
    return () => {
      canvas.removeEventListener("webglcontextlost", onContextLost)
      canvas.removeEventListener("webglcontextrestored", mount)
      unmount()
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-1000 data-ready:opacity-100"
    />
  )
}
