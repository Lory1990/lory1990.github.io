// A scroll-driven 3D story: a set authored in Blender, pinned behind the text,
// whose timeline follows the scroll position.
//
// The set, its animation and the camera path arrive in a single .glb. This
// file lights the set, maps the scroll position onto the Blender timeline and
// hands the same position to the story's direction (./swarmScene.ts for the
// home page, ./voyageScene.ts for the career), which moves whatever is not
// keyframed.
//
// DOM contract, read from the element passed as `story`:
// - [data-story-stop]: one element per timeline stop, in order. A stop is
//   reached when the middle of its element crosses the focus line. A story
//   without stops stays at the end of the timeline.
// - [data-story-focus]: where the focus line is; without one it is the middle
//   of the viewport.
// - `stage` is the box, inside the pinned layer, the scene has to fit in.
//   Both are placed with plain CSS, which keeps the responsive layout out of
//   here.

import {
  AnimationMixer,
  DirectionalLight,
  HalfFloatType,
  MathUtils,
  NeutralToneMapping,
  PMREMGenerator,
  Scene,
  Vector2,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three"
import type { Material, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, Texture } from "three"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import type { GLTF } from "three/addons/loaders/GLTFLoader.js"
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js"
import { OutputPass } from "three/addons/postprocessing/OutputPass.js"
import { RenderPass } from "three/addons/postprocessing/RenderPass.js"
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js"

// One beat of the Blender timeline (48 frames at 24 fps) per story stop.
const SECONDS_PER_STOP = 2

export interface StoryElements {
  canvas: HTMLCanvasElement
  story: HTMLElement
  stage: HTMLElement
}

/** The set as it arrives from Blender, lit and with its timeline at the start. */
export interface StorySet {
  renderer: WebGLRenderer
  scene: Scene
  camera: PerspectiveCamera
  /** The materials of the set by name, as they come: shared by every mesh that uses them. */
  materials: Record<string, MeshStandardMaterial>
  find(name: string): Object3D
}

/** What a story adds to its set. */
export interface Direction {
  /** Runs before every frame: the story position (0 at the first stop) and a clock in seconds. */
  update(position: number, time: number): void
  dispose?(): void
}

/** Story position: 0 at the first stop, fractional between two stops. */
function readPosition(stops: HTMLElement[], focus: Element | null) {
  const line = focus ? focus.getBoundingClientRect().top : window.innerHeight / 2
  let previous = 0
  for (let i = 0; i < stops.length; i++) {
    const rect = stops[i].getBoundingClientRect()
    const offset = rect.top + rect.height / 2 - line
    if (offset >= 0) return i === 0 ? 0 : i - 1 + previous / (previous - offset)
    previous = offset
  }
  return stops.length - 1
}

/**
 * Shows the set at `url` on the canvas, directed by `direct`; the promise
 * gives the function that takes it down again, or nothing if `wanted` said no
 * by the time the model had arrived.
 */
export async function mountStory(
  url: string,
  direct: (set: StorySet) => Direction,
  elements: StoryElements,
  wanted: () => boolean
) {
  // Throws where WebGL is missing, before anything is downloaded: the caller
  // leaves the page without the scene.
  const renderer = new WebGLRenderer({ canvas: elements.canvas, alpha: true })
  let cleanup: (() => void) | undefined
  try {
    const gltf = await new GLTFLoader().loadAsync(url)
    if (wanted()) cleanup = startScene(renderer, gltf, direct, elements)
  } finally {
    if (!cleanup) renderer.dispose()
  }
  return cleanup
}

function startScene(
  renderer: WebGLRenderer,
  gltf: GLTF,
  direct: (set: StorySet) => Direction,
  { canvas, story, stage }: StoryElements
) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = NeutralToneMapping

  const stops = Array.from(story.querySelectorAll<HTMLElement>("[data-story-stop]"))
  const focus = story.querySelector("[data-story-focus]")
  // People who ask for less motion get the end of the story, standing still.
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches

  const scene = new Scene()
  scene.add(gltf.scene)

  // The sets are dark metal and glass: without a room to reflect they would
  // read as flat black. A cool key from the front left and a rim from behind
  // do the rest; everything else is light the set gives off itself.
  const pmrem = new PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.04)
  room.dispose()
  pmrem.dispose()
  scene.environment = environment.texture
  scene.environmentIntensity = 0.8
  const key = new DirectionalLight(0xdfe9ff, 2)
  key.position.set(-6, 9, 7)
  const rim = new DirectionalLight(0x8fb4e8, 1.4)
  rim.position.set(7, 4, -8)
  scene.add(key, rim)

  const materials: Record<string, MeshStandardMaterial> = {}
  gltf.scene.traverse((object) => {
    const material = (object as Mesh).material as MeshStandardMaterial | undefined
    if (material) materials[material.name] = material
  })

  const mixer = new AnimationMixer(gltf.scene)
  for (const clip of gltf.animations) mixer.clipAction(clip).play()
  // Just short of the end: at the exact duration a looping clip wraps to 0.
  const end = Math.max(...gltf.animations.map((clip) => clip.duration)) - 1e-3
  const last = stops.length ? stops.length - 1 : end / SECONDS_PER_STOP

  // What the Blender camera frames is what must fit in the stage.
  const camera = gltf.cameras[0] as PerspectiveCamera
  const tanY = Math.tan(MathUtils.degToRad(camera.fov) / 2)
  const tanX = tanY * camera.aspect

  const direction = direct({
    renderer,
    scene,
    camera,
    materials,
    find: (name) => gltf.scene.getObjectByName(name)!,
  })

  // Bloom makes the lights of the set glow. The frame is rendered in half
  // floats, so they can be brighter than white, and multisampled, because the
  // composer bypasses the canvas antialiasing.
  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }))
  composer.setPixelRatio(renderer.getPixelRatio())
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(new UnrealBloomPass(new Vector2(1, 1), 0.4, 0.12, 0.95))
  composer.addPass(new OutputPass())

  function fitToStage() {
    const box = canvas.getBoundingClientRect()
    const target = stage.getBoundingClientRect()
    if (!box.width || !box.height || !target.width || !target.height) return
    renderer.setSize(box.width, box.height, false)
    composer.setSize(box.width, box.height)
    const pixelsPerTan = Math.min(target.width / (2 * tanX), target.height / (2 * tanY))
    camera.aspect = box.width / box.height
    camera.fov = MathUtils.radToDeg(2 * Math.atan(box.height / (2 * pixelsPerTan)))
    // Shift the optical centre from the middle of the canvas to the middle
    // of the stage, without touching the camera the animation is moving.
    camera.setViewOffset(
      box.width,
      box.height,
      box.width / 2 - (target.left - box.left + target.width / 2),
      box.height / 2 - (target.top - box.top + target.height / 2),
      box.width,
      box.height
    )
  }

  let onScreen = true
  let frame = 0
  let lastTime = 0
  let position = -1

  function draw(now: number) {
    const elapsed = lastTime ? MathUtils.clamp((now - lastTime) / 1000, 0, 0.1) : 0
    lastTime = now
    const target = still || !stops.length ? last : readPosition(stops, focus)
    // Ease towards the scroll position so a wheel notch does not look stepped.
    position = position < 0 ? target : position + (target - position) * (1 - Math.exp(-elapsed * 8))

    mixer.setTime(Math.min(position * SECONDS_PER_STOP, end))
    direction.update(position, still ? 0 : now / 1000)
    composer.render()
  }

  function loop(now: number) {
    frame = 0
    if (!onScreen || document.hidden) return
    draw(now)
    if (!still) frame = requestAnimationFrame(loop)
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(loop)
  }

  fitToStage()
  draw(performance.now())
  canvas.dataset.ready = ""
  wake()

  // Resizing clears the canvas: redraw at once, not a frame later.
  const resizeObserver = new ResizeObserver(() => {
    fitToStage()
    draw(performance.now())
  })
  resizeObserver.observe(canvas)
  const intersectionObserver = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting
    wake()
  })
  intersectionObserver.observe(story)
  document.addEventListener("visibilitychange", wake)

  return () => {
    cancelAnimationFrame(frame)
    resizeObserver.disconnect()
    intersectionObserver.disconnect()
    document.removeEventListener("visibilitychange", wake)
    direction.dispose?.()
    scene.traverse((object) => {
      const { geometry, material } = object as Mesh<Mesh["geometry"], Material>
      geometry?.dispose()
      if (!material) return
      for (const value of Object.values(material)) if ((value as Texture | null)?.isTexture) value.dispose()
      material.dispose()
    })
    environment.dispose()
    for (const pass of composer.passes) pass.dispose()
    composer.dispose()
    renderer.dispose()
    delete canvas.dataset.ready
  }
}
