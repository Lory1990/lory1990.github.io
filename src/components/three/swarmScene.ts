// The "governed swarm" of the home page: a platform that powers up, a tower,
// guardrail rings and the seal that closes the story, authored in Blender
// (blender/build_swarm.py), and the swarm of agents (./swarm.ts), which is
// the one thing here that is not keyframed.

import { MathUtils, Matrix4, Plane, PointLight, Vector3 } from "three"

import { mountStory } from "./storyScene"
import type { Direction, StoryElements, StorySet } from "./storyScene"
import { createSwarm } from "./swarm"

export const mount = (elements: StoryElements, wanted: () => boolean) =>
  mountStory("/models/swarm.glb", direct, elements, wanted)

function direct({ renderer, scene, camera, materials, find }: StorySet): Direction {
  // The tower rises through the deck: hide what is still below it.
  renderer.localClippingEnabled = true
  materials.Tower.clippingPlanes = materials.TowerCap.clippingPlanes = [new Plane(new Vector3(0, 1, 0), 0)]
  materials.RingGlow.emissiveIntensity = 0.9
  materials.SealGlow.emissiveIntensity = 1.3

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

  return {
    update(position, time) {
      core.rotation.y = 0.4 * time

      // The platform and the tower power up in the first beat; the core flares
      // in the third, the one in which the lean swarm sends agents into it.
      const powered = MathUtils.smoothstep(position, 0.1, 0.9)
      const fed = MathUtils.smoothstep(position, 2.3, 3)
      materials.Platform.emissiveIntensity = 0.04 + 1.4 * powered
      materials.Tower.emissiveIntensity = 0.2 + 1.8 * powered
      materials.Ember.emissiveIntensity = 1.4 + 0.9 * fed
      coreLight.intensity = 3 + 22 * fed

      swarm.update(position, time)
    },
    dispose: swarm.dispose,
  }
}
