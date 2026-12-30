// Scroll-driven "governed swarm" for the home page.
//
// The set (platform, tower, guardrail rings, seal), its animation and the
// camera path are authored in Blender (blender/build_swarm.py) and arrive in
// a single .glb. This file lights the set, maps the scroll position onto the
// Blender timeline and hands the same position to the swarm (./swarm.ts),
// which is the one thing here that is not keyframed.
//
// DOM contract, read from the element passed as `story`:
// - [data-story-stop]: one element per timeline stop, in order. A stop is
//   reached when its element is vertically centred in the viewport.
// - `stage` is the box, inside the pinned layer, the scene has to fit in.
//   Its position is plain CSS, which keeps the responsive layout out of here.

import {
  AnimationMixer,
  DirectionalLight,
  HalfFloatType,
  MathUtils,
  Matrix4,
  NeutralToneMapping,
  PMREMGenerator,
  Plane,
  PointLight,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three"
import type { Material, Mesh, MeshStandardMaterial, PerspectiveCamera, Texture } from "three"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import type { GLTF } from "three/addons/loaders/GLTFLoader.js"
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js"
import { OutputPass } from "three/addons/postprocessing/OutputPass.js"
import { RenderPass } from "three/addons/postprocessing/RenderPass.js"
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js"

import { createSwarm } from "./swarm"

const MODEL_URL = "/models/swarm.glb"
// One beat of the Blender timeline (48 frames at 24 fps) per story stop.
const SECONDS_PER_STOP = 2

/** Story position: 0 at the first stop, fractional between two stops. */
function readPosition(stops: HTMLElement[]) {
  const middle = window.innerHeight / 2
  let previous = 0
  for (let i = 0; i < stops.length; i++) {
    const rect = stops[i].getBoundingClientRect()
    const offset = rect.top + rect.height / 2 - middle
    if (offset >= 0) return i === 0 ? 0 : i - 1 + previous / (previous - offset)
    previous = offset
  }
  return stops.length - 1
}

interface StoryElements {
  canvas: HTMLCanvasElement
  story: HTMLElement
  stage: HTMLElement
}

/**
 * Shows the scene on the canvas; the promise gives the function that takes it
 * down again, or nothing if `wanted` said no by the time the model had arrived.
 */
export async function mountSwarmScene(elements: StoryElements, wanted: () => boolean) {
  // Throws where WebGL is missing, before anything is downloaded: the caller
  // leaves the page without the scene.
  const renderer = new WebGLRenderer({ canvas: elements.canvas, alpha: true })
  let cleanup: (() => void) | undefined
  try {
    const gltf = await new GLTFLoader().loadAsync(MODEL_URL)
    if (wanted()) cleanup = startScene(renderer, gltf, elements)
  } finally {
    if (!cleanup) renderer.dispose()
  }
  return cleanup
}

function startScene(renderer: WebGLRenderer, gltf: GLTF, { canvas, story, stage }: StoryElements) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = NeutralToneMapping
  renderer.localClippingEnabled = true

  const stops = Array.from(story.querySelectorAll<HTMLElement>("[data-story-stop]"))
  // People who ask for less motion get the last stop, standing still.
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches

  const scene = new Scene()
  scene.add(gltf.scene)

  // The set is dark metal and glass: without a room to reflect it would read
  // as flat black. A cool key from the front left and a rim from behind do
  // the rest; everything else is light the set gives off itself.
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

  const find = (name: string) => gltf.scene.getObjectByName(name)!
  const glow: Record<string, MeshStandardMaterial> = {}
  gltf.scene.traverse((object) => {
    const material = (object as Mesh).material as MeshStandardMaterial | undefined
    if (material) glow[material.name] = material
  })

  // The tower rises through the deck: hide what is still below it.
  glow.Tower.clippingPlanes = glow.TowerCap.clippingPlanes = [new Plane(new Vector3(0, 1, 0), 0)]
  glow.RingGlow.emissiveIntensity = 0.9
  glow.SealGlow.emissiveIntensity = 1.3

  const core = find("Core")
  const coreLight = new PointLight(0xff8a3d, 0, 12)
  core.add(coreLight)

  // Blender lists the docking pads as x, y pairs in its own axes. Inner pads
  // come first, so a small swarm gathers around the tower.
  const flat = find("Platform").userData.pads as number[]
  const pads = Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], -flat[2 * i + 1]])
    .sort((a, b) => Math.hypot(...a) - Math.hypot(...b))
    .flat()

  const rails = [1, 2, 3].map((n) => {
    const ring = find(`Ring${n}`)
    const gates = ring.children.filter((child) => child.name.startsWith("Gate"))
    // Agents fly through the middle of the gates, which stand on the ring.
    const { x, y, z } = gates[0].position
    return {
      // Without the scale: the rings grow in, their lanes do not.
      matrix: new Matrix4().compose(ring.position, ring.quaternion, new Vector3(1, 1, 1)),
      radius: Math.hypot(x, z),
      height: y,
      gates: gates.map((gate) => Math.atan2(-gate.position.z, gate.position.x)),
    }
  })

  const mixer = new AnimationMixer(gltf.scene)
  for (const clip of gltf.animations) mixer.clipAction(clip).play()
  // Just short of the end: at the exact duration a looping clip wraps to 0.
  const end = Math.max(...gltf.animations.map((clip) => clip.duration)) - 1e-3

  // What the Blender camera frames is what must fit in the stage.
  const camera = gltf.cameras[0] as PerspectiveCamera
  const tanY = Math.tan(MathUtils.degToRad(camera.fov) / 2)
  const tanX = tanY * camera.aspect

  // Few enough to tell one robot from the next: one per docking pad of the
  // inner three rings of the platform, of the inner two on small screens.
  const bot = find("Agent")
  bot.removeFromParent()
  const swarm = createSwarm({
    bot,
    count: window.matchMedia("(min-width: 1024px)").matches ? 36 : 18,
    pads,
    rails,
    core,
    viewer: camera,
  })
  scene.add(swarm.object)

  // Bloom makes the lights of the set and the agents glow. The frame is
  // rendered in half floats, so they can be brighter than white, and
  // multisampled, because the composer bypasses the canvas antialiasing.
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
    const target = still ? stops.length - 1 : readPosition(stops)
    // Ease towards the scroll position so a wheel notch does not look stepped.
    position = position < 0 ? target : position + (target - position) * (1 - Math.exp(-elapsed * 8))
    const time = still ? 0 : now / 1000

    mixer.setTime(Math.min(position * SECONDS_PER_STOP, end))
    core.rotation.y = 0.4 * time

    // The platform and the tower power up in the first beat; the core flares
    // in the third, the one in which the lean swarm sends agents into it.
    const powered = MathUtils.smoothstep(position, 0.1, 0.9)
    const fed = MathUtils.smoothstep(position, 2.3, 3)
    glow.Platform.emissiveIntensity = 0.04 + 1.4 * powered
    glow.Tower.emissiveIntensity = 0.2 + 1.8 * powered
    glow.Ember.emissiveIntensity = 1.4 + 0.9 * fed
    coreLight.intensity = 3 + 22 * fed

    swarm.update(position, time)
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
    scene.traverse((object) => {
      const { geometry, material } = object as Mesh<Mesh["geometry"], Material>
      geometry?.dispose()
      if (!material) return
      for (const value of Object.values(material)) if ((value as Texture | null)?.isTexture) value.dispose()
      material.dispose()
    })
    swarm.dispose()
    environment.dispose()
    for (const pass of composer.passes) pass.dispose()
    composer.dispose()
    renderer.dispose()
    delete canvas.dataset.ready
  }
}
