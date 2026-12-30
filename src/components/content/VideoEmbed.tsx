"use client"

import { useState } from "react"
import Image from "next/image"
import { Play } from "lucide-react"

// The address of the player for a YouTube link, on the host that sets no
// cookies before playback. Anything that is not a YouTube link is embedded
// as it is.
export function embedUrl(url: string) {
  let id: string | null | undefined
  let start: string | undefined
  if (url.includes("youtube.com/watch")) {
    id = new URL(url).searchParams.get("v")
  } else if (url.includes("youtu.be/")) {
    id = url.split("youtu.be/")[1]?.split("?")[0]
  } else if (url.includes("youtube.com/live/")) {
    id = url.split("youtube.com/live/")[1]?.split("?")[0]
    start = url.match(/[?&]t=(\d+)/)?.[1]
  } else {
    return url
  }

  // The visitor has already pressed play on the poster: start right away.
  const params = new URLSearchParams({ autoplay: "1" })
  if (start) params.set("start", start)
  return `https://www.youtube-nocookie.com/embed/${id}?${params}`
}

// A video the visitor starts on purpose. The player is a third-party page
// that stores cookies, so nothing of it is requested until the poster is
// clicked: the cookie banner has nothing to hold back here.
export default function VideoEmbed({
  url,
  poster,
}: {
  url: string
  poster?: string
}) {
  const [playing, setPlaying] = useState(false)
  const src = embedUrl(url)

  if (playing) {
    return (
      <div className="relative aspect-video overflow-hidden rounded-lg">
        {/*
          data-cmp-ab exempts the frame from iubenda's automatic blocking,
          which would otherwise empty it for anyone who has not accepted the
          banner: here the visitor has just asked for this video.
        */}
        <iframe
          src={src}
          data-cmp-ab="1"
          title="Video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className="group relative block aspect-video w-full cursor-pointer overflow-hidden rounded-lg bg-navy text-white"
    >
      {poster && (
        <Image src={poster} alt="" fill className="object-cover opacity-30" />
      )}
      <span className="absolute inset-0 flex flex-col items-center justify-center gap-3">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gold text-navy transition-colors group-hover:bg-gold-light">
          <Play size={28} fill="currentColor" aria-hidden />
        </span>
        <span className="text-sm font-medium">Play video</span>
      </span>
      <span className="absolute inset-x-0 bottom-0 bg-navy/80 px-4 py-2 text-xs text-white/80">
        Plays from {src === url ? "an external site" : "YouTube"}, which may set
        cookies on your device.
      </span>
    </button>
  )
}
