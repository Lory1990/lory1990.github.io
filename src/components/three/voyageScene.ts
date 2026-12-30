// The voyage of the About page: a route of light from the sea up to a tower,
// with a station for every role, authored in Blender (blender/build_voyage.py).
// The camera's flight from one station to the next is keyframed there;
// whatever else moves does it here: the guide robot that flies ahead, the
// robots round the tower, the ships on the swell, the beam of the beacon.

import { AdditiveBlending, DoubleSide, MathUtils, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from "three"
import type { BufferGeometry, Material, Mesh, MeshStandardMaterial } from "three"

import { mountStory } from "./storyScene"
import type { Direction, StoryElements, StorySet } from "./storyScene"

export const mount = (elements: StoryElements, wanted: () => boolean) =>
  mountStory("/models/voyage.glb", direct, elements, wanted)

const TAU = Math.PI * 2
const ORIGIN = new Vector3()
const UP = new Vector3(0, 1, 0)
const ALONG = new Vector3(1, 0, 0)

// One per story stop but the last, which looks at the whole route.
const STATIONS = 7
// How much of its light a station keeps while the story is elsewhere.
const DIMMED = 0.3
// How bright the beams of the beacon are, next to the colour in their mesh.
const BEAM = 0.45
// The guide: its size next to the other robots, the part of a leg (0 at one
// stop, 1 at the next) it spends in the air, how high it hops over a straight
// line, and how many radians it can turn in a second.
const GUIDE_SCALE = 1.4
const TAKE_OFF = 0.12
const LANDING = 0.72
const HOP = 1.4
const TURN_RATE = 5
// The robots round the tower, shared between its rings.
const ORBITERS = 6
const ORBITER_SCALE = 0.7

function direct({ scene, camera, materials, find }: StorySet): Direction {
  scene.updateMatrixWorld()

  // The beams of the beacon are light, not a surface: they add to what is
  // behind them. Their colour, and how they thin out, is in their mesh.
  const lamp = find("Lamp") as Mesh<BufferGeometry, Material>
  const lampRest = lamp.quaternion.clone()
  const beams = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  lamp.material.dispose()
  lamp.material = beams

  // Every station gets its own copy of the materials that give off light, so
  // that it can be dimmed without the others.
  const lights = Array.from({ length: STATIONS }, (_, k) => {
    const copies = new Map<MeshStandardMaterial, MeshStandardMaterial>()
    find(`Station${k}`).traverse((object) => {
      const mesh = object as Mesh<BufferGeometry, MeshStandardMaterial>
      const shared = mesh.material
      if (!mesh.isMesh || !(shared.emissiveMap || shared.emissive?.getHex())) return
      if (!copies.has(shared)) copies.set(shared, shared.clone())
      mesh.material = copies.get(shared)!
    })
    return Array.from(copies.values(), (material) => ({ material, full: material.emissiveIntensity }))
  })

  const bot = find("Agent")
  bot.removeFromParent()
  // Brighter than the page palette so the bloom pass picks them up.
  materials.BotGlow.emissive.set(0xe8702a)
  materials.BotGlow.emissiveIntensity = 2.4
  const ice = materials.BotGlow.clone()
  ice.emissive.set(0xbfdcff)
  ice.emissiveIntensity = 1.5

  // The robots round the tower ride its rings through the middle of the
  // gates, which stand on them; their lights are the colour of the rings.
  const lanes = [1, 2].map((n) => {
    const ring = find(`Ring${n}`)
    const { x, y, z } = ring.children.find((child) => child.name.startsWith("Gate"))!.position
    return { ring, radius: Math.hypot(x, z), height: y, up: UP.clone().transformDirection(ring.matrixWorld) }
  })
  const orbiters = Array.from({ length: ORBITERS }, () => {
    const robot = bot.clone()
    for (const part of robot.children as Mesh[]) if ((part.material as Material).name === "BotGlow") part.material = ice
    robot.scale.setScalar(ORBITER_SCALE)
    return robot
  })
  scene.add(...orbiters)

  // The guide hovers just clear of the pad it has landed on.
  const feet = Math.max(
    ...(bot.children as Mesh[]).map(({ geometry }) => {
      geometry.computeBoundingBox()
      return -geometry.boundingBox!.min.y
    })
  )
  const perches = Array.from({ length: STATIONS }, (_, k) => {
    const perch = find(`Pad${k}`).getWorldPosition(new Vector3())
    perch.y += feet * GUIDE_SCALE + 0.12
    return perch
  })
  bot.scale.setScalar(GUIDE_SCALE)
  scene.add(bot)

  const core = find("Core")
  const globe = find("Globe")
  const tiles = [1, 2, 3].map((n) => {
    const tile = find(`Tile${n}`)
    return { tile, rest: tile.position.y }
  })
  const ships = ["Liner", "Frigate"].map((name) => {
    const ship = find(name)
    return { ship, rest: ship.quaternion.clone() }
  })
  const ripples = materials.Water.normalMap!
  const flow = materials.RailGlow.emissiveMap!

  const place = new Vector3()
  const ahead = new Vector3()
  const heading = new Vector3()
  const facing = new Matrix4()
  const wanted = new Quaternion()
  const turn = new Quaternion()
  let clock = 0
  let before = -1
  // Which way along the route the guide last flew: 1 towards the sea.
  let course = 1

  return {
    update(position, time) {
      const sinceLast = time - clock
      clock = time

      // The station the story is at is fully lit; at the last stop they all are.
      const whole = MathUtils.smoothstep(position, STATIONS - 0.8, STATIONS)
      const lit = (k: number) =>
        MathUtils.lerp(DIMMED, 1, Math.max(MathUtils.smoothstep(1 - Math.abs(position - k), 0, 1), whole))
      lights.forEach((own, k) => {
        for (const { material, full } of own) material.emissiveIntensity = full * lit(k)
      })
      // The beacon is the last station.
      beams.color.setScalar(BEAM * lit(STATIONS - 1))

      // The guide leaves for the next station ahead of the camera and is on
      // its pad by the time the camera gets there.
      const leg = Math.min(Math.floor(position), STATIONS - 2)
      const flown = MathUtils.smootherstep(position - leg, TAKE_OFF, LANDING)
      place.lerpVectors(perches[leg], perches[leg + 1], flown)
      place.y += HOP * 4 * flown * (1 - flown)
      if (before >= 0 && position !== before) course = Math.sign(position - before)
      // In the air it faces where it is going, leaning into the climb or the
      // dive; on a pad it faces whoever is watching.
      if (flown > 0 && flown < 1) {
        heading.subVectors(perches[leg + 1], perches[leg]).multiplyScalar(course)
        heading.y *= 0.3
      } else camera.getWorldPosition(heading).sub(place).setY(0)
      wanted.setFromRotationMatrix(facing.lookAt(heading, ORIGIN, UP))
      // Newly placed, or back after the page was hidden or scrolled away: it
      // faces the right way at once.
      if (before < 0 || sinceLast <= 0 || sinceLast > 0.5) bot.quaternion.copy(wanted)
      else bot.quaternion.rotateTowards(wanted, TURN_RATE * sinceLast)
      before = position
      bot.position.copy(place).setY(place.y + 0.05 * Math.sin(1.7 * time))

      orbiters.forEach((robot, i) => {
        const { ring, radius, height, up } = lanes[i % lanes.length]
        const way = i % lanes.length ? -1 : 1
        const angle = (TAU * Math.floor(i / lanes.length)) / (ORBITERS / lanes.length) + way * 0.3 * time
        robot.position.set(radius * Math.cos(angle), height, -radius * Math.sin(angle))
        ring.localToWorld(robot.position)
        ahead.set(radius * Math.cos(angle + 0.2 * way), height, -radius * Math.sin(angle + 0.2 * way))
        robot.up.copy(up)
        robot.lookAt(ring.localToWorld(ahead))
      })

      core.rotation.y = 0.4 * time
      globe.rotation.y = 0.5 * Math.sin(0.3 * time)
      tiles.forEach(({ tile, rest }, i) => (tile.position.y = rest + 0.05 * Math.sin(1.1 * time + 2 * i)))
      ships.forEach(({ ship, rest }, i) => {
        ship.position.y = 0.03 * Math.sin(0.8 * time + 2 * i)
        ship.quaternion.copy(rest).multiply(turn.setFromAxisAngle(ALONG, 0.014 * Math.sin(0.6 * time + i)))
      })
      lamp.quaternion.setFromAxisAngle(UP, 0.5 * time).multiply(lampRest)
      // The light on the rails runs up the route, towards today.
      flow.offset.y = -0.3 * time
      ripples.offset.set(0.012 * time, 0.02 * time)
    },
  }
}
