// The swarm of agents: a few dozen small robots, instanced, with no
// keyframes. Every story stop has a formation, a function from (agent, time)
// to a place, a heading and an up direction. The scroll only gives each agent
// its cue to leave for the next formation: the flight then takes its own
// time, so the swarm reorganises as a wave and no agent is left hanging
// between two formations when the page stops halfway.

import {
  Color,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from "three"
import type { BufferGeometry, Material, Mesh } from "three"

/** A guardrail ring agents ride: its placement, the radius and height of their lane, and its gates as angles. */
export interface Rail {
  matrix: Matrix4
  radius: number
  height: number
  gates: number[]
}

type Formation = (agent: number, time: number, place: Vector3, heading: Vector3, up: Vector3) => void

const TAU = Math.PI * 2
// Brighter than the page palette so the bloom pass picks them up.
const EMBER = new Color(0xe8702a).multiplyScalar(2.4)
const ICE = new Color(0xbfdcff).multiplyScalar(1.5)
const ORIGIN = new Vector3()

// Team lanes around the tower: radius, height, direction of travel.
const LANES = [
  [2.4, 1.4, 1],
  [3.3, 2.6, -1],
  [4.2, 3.8, 1],
] as const
// A squad is a triangle: one agent in front, two behind, then three.
const SQUAD_SIZE = 6
// Gaps in a squad: between its rows, and between neighbours in a row.
const ROW_GAP = 0.75
const WING_GAP = 0.7
// The formation that lets one agent in three go; the next one is the guardrails.
const LEAN = 3
// Seconds an agent takes from one formation to the next, and radians it can turn in one.
const FLIGHT = 1.4
const TURN_RATE = 7
// How close to the tower's axis an agent may fly, and how far from a gate it starts to flare.
const TOWER_CLEARANCE = 0.85
const GATE_REACH = 0.5

export function createSwarm({
  bot,
  count,
  pads,
  rails,
  core,
  viewer,
}: {
  /** The robot to instance: one child mesh per material. */
  bot: Object3D
  count: number
  /** Docking points on the platform as x, z pairs, the ones to fill first at the front. */
  pads: number[]
  rails: Rail[]
  core: Object3D
  /** The camera: parked agents turn to face it. */
  viewer: Object3D
}) {
  // The robot's lights get an unlit material of their own, so that every
  // agent can have its own colour.
  const lights = new MeshBasicMaterial()
  const parts = (bot.children as Mesh<BufferGeometry, Material>[]).map(({ geometry, material }) => {
    const part = new InstancedMesh(geometry, material.name === "BotGlow" ? lights : material, count)
    part.frustumCulled = false
    return part
  })
  const lit = parts.filter((part) => part.material === lights)
  const object = new Group().add(...parts)
  // How far below its origin a robot reaches: parked, it hovers just clear of its pad.
  const feet = Math.max(
    ...parts.map(({ geometry }) => {
      geometry.computeBoundingBox()
      return -geometry.boundingBox!.min.y
    })
  )

  const random = (low: number, high: number) => low + Math.random() * (high - low)
  const squads = Math.max(LANES.length, Math.round(count / SQUAD_SIZE))
  let kept = 0
  const agents = Array.from({ length: count }, (_, i) => ({
    // The loose orbit of the opening: every agent has its own.
    radius: random(1.7, 4.7),
    height: random(1.2, 6),
    speed: random(0.1, 0.32) * (Math.random() < 0.5 ? -1 : 1),
    phase: random(0, TAU),
    tilt: random(0.2, 0.9),
    tiltPhase: random(0, TAU),
    // How far past a story stop this agent leaves for the next formation.
    cue: random(0.55, 0.85),
    // Place among the agents the lean beat keeps, two in three of every
    // squad; -1 for the ones that fly into the core.
    slot: Math.floor(i / squads) % 3 < 2 ? kept++ : -1,
  }))
  const padCount = pads.length / 2
  const corePlace = new Vector3()
  const eye = new Vector3()

  // The kept agents are dealt out to the rails in turn, evenly spaced on each.
  const railOf = (slot: number) => slot % rails.length
  const railAngle = (slot: number, time: number) =>
    (TAU * Math.floor(slot / rails.length)) / Math.ceil((kept - railOf(slot)) / rails.length) +
    (railOf(slot) === 1 ? -0.22 : 0.22) * time

  const formations: Formation[] = [
    // Opening: tilted orbits at every height and speed, half of them against the flow.
    (i, time, place, heading) => {
      const agent = agents[i]
      const angle = agent.phase + agent.speed * time
      place.set(
        agent.radius * Math.cos(angle),
        agent.height + agent.tilt * Math.sin(angle + agent.tiltPhase),
        agent.radius * Math.sin(angle)
      )
      heading
        .set(-Math.sin(angle), (agent.tilt * Math.cos(angle + agent.tiltPhase)) / agent.radius, Math.cos(angle))
        .multiplyScalar(Math.sign(agent.speed))
    },
    // Platform: each agent parked over its own docking pad, facing whoever is watching.
    (i, time, place, heading) => {
      const pad = 2 * (i % padCount)
      place.set(pads[pad], feet + 0.1 + 0.04 * Math.sin(1.4 * time + i), pads[pad + 1])
      heading.subVectors(eye, place).setY(0).normalize()
    },
    // Teams: squads in arrowhead, evenly spaced along each lane.
    (i, time, place, heading) => {
      const squad = i % squads
      const lane = squad % LANES.length
      const [radius, height, direction] = LANES[lane]
      // Row by row from the tip: one agent, then two, then three.
      const member = Math.floor(i / squads)
      const row = Math.floor((Math.sqrt(8 * member + 1) - 1) / 2)
      const across = WING_GAP * (member - (row * (row + 1)) / 2 - row / 2)
      const angle =
        lane * 1.1 +
        (TAU * Math.floor(squad / LANES.length)) / Math.ceil(squads / LANES.length) +
        direction * (0.2 * time - (row * ROW_GAP) / radius)
      // Banked: the wings of the arrowhead spread outwards and upwards.
      place.set((radius + 0.7 * across) * Math.cos(angle), height + 0.7 * across, (radius + 0.7 * across) * Math.sin(angle))
      heading.set(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(direction)
    },
    // Lean: the agents that stay close ranks on one tight orbit, the others end in the core.
    (i, time, place, heading) => {
      const { slot } = agents[i]
      if (slot < 0) {
        place.copy(corePlace)
        heading.set(0, 0, 1)
        return
      }
      const angle = (TAU * slot) / kept + 0.25 * time
      place.set(2.6 * Math.cos(angle), 2.3, 2.6 * Math.sin(angle))
      heading.set(-Math.sin(angle), 0, Math.cos(angle))
    },
    // Governance: the same agents ride the guardrail rings, through their gates.
    (i, time, place, heading, up) => {
      const { slot } = agents[i]
      if (slot < 0) return formations[LEAN](i, time, place, heading, up)
      const rail = rails[railOf(slot)]
      const angle = railAngle(slot, time)
      place.set(rail.radius * Math.cos(angle), rail.height, -rail.radius * Math.sin(angle)).applyMatrix4(rail.matrix)
      heading
        .set(-Math.sin(angle), 0, -Math.cos(angle))
        .multiplyScalar(railOf(slot) === 1 ? -1 : 1)
        .transformDirection(rail.matrix)
      up.transformDirection(rail.matrix)
    },
  ]

  const from = new Vector3()
  const to = new Vector3()
  const fromHeading = new Vector3()
  const toHeading = new Vector3()
  const fromUp = new Vector3()
  const toUp = new Vector3()
  const heading = new Vector3()
  const up = new Vector3()
  const pose = new Object3D()
  const facing = new Matrix4()
  const wanted = new Quaternion()
  const color = new Color()

  // Where each agent is along the formations: a whole number while it holds
  // one, in between while it flies to the next. Negative until first placed.
  const legs = new Float32Array(count).fill(-1)
  // How far round the tower each agent's flight takes it, in radians.
  const turns = new Float32Array(count)
  // The way each agent faces: it turns towards where it should at its own pace.
  const bearings = Array.from({ length: count }, () => new Quaternion())
  let clock = 0

  /** Places every agent for a story position (0 at the first stop) and a clock in seconds. */
  function update(position: number, time: number) {
    const sinceLast = time - clock
    const elapsed = MathUtils.clamp(sinceLast, 0, 0.1)
    clock = time
    viewer.getWorldPosition(eye)
    core.getWorldPosition(corePlace)
    // Agents steer around the tower, which ends just below the core.
    const towerTop = corePlace.y - 0.5

    for (let i = 0; i < count; i++) {
      const agent = agents[i]
      const goal = MathUtils.clamp(Math.floor(position - agent.cue) + 1, 0, formations.length - 1)
      const before = legs[i]
      // Negative when the story has gone back.
      const toGo = goal - before
      // One formation at a time, up to four times as fast for an agent with more than one to go.
      const reach = (elapsed / FLIGHT) * MathUtils.clamp(toGo * toGo, 1, 4)
      const leg = (legs[i] = before < 0 ? goal : before + MathUtils.clamp(toGo, -reach, reach))
      const beat = Math.min(Math.floor(leg), formations.length - 2)
      const blend = MathUtils.smootherstep(leg - beat, 0, 1)
      formations[beat](i, time, from, fromHeading, fromUp.set(0, 1, 0))
      formations[beat + 1](i, time, to, toHeading, toUp.set(0, 1, 0))

      // A flight goes round the tower, never through it: what is blended is
      // the distance from the tower's axis, the height and the angle around
      // it. Both ends keep moving, so an agent in flight holds on to the way
      // round it set off on, even once the other way has become the shorter.
      const fromRadius = Math.hypot(from.x, from.z)
      const toRadius = Math.hypot(to.x, to.z)
      const fromAngle = Math.atan2(from.z, from.x)
      // Straight in for the agents that end on the axis, in the core.
      const apart = toRadius > 1e-3 ? Math.atan2(to.z, to.x) - fromAngle : 0
      const held = blend > 0 && blend < 1 && Math.floor(before) === beat ? turns[i] : 0
      const turn = (turns[i] = apart - TAU * Math.round((apart - held) / TAU))

      // On the way over: a slight climb.
      const underway = 4 * blend * (1 - blend)
      const y = MathUtils.lerp(from.y, to.y, blend) + 0.4 * underway
      const clearance = TOWER_CLEARANCE * (1 - MathUtils.smoothstep(y, towerTop - 0.2, towerTop + 0.4))
      const radius = Math.max(MathUtils.lerp(fromRadius, toRadius, blend), clearance)
      const angle = fromAngle + turn * blend
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      pose.position.set(radius * cos, y, radius * sin)

      // In flight a robot faces where it is going, and turns into its place
      // as it arrives.
      if (underway > 0.3) {
        const outwards = toRadius - fromRadius
        heading
          .set(outwards * cos - radius * turn * sin, to.y - from.y, outwards * sin + radius * turn * cos)
          .multiplyScalar(Math.sign(toGo))
      } else heading.lerpVectors(fromHeading, toHeading, blend)
      // Robots stay upright: they lean into a climb or a dive, no more.
      heading.y *= 0.3
      wanted.setFromRotationMatrix(facing.lookAt(heading, ORIGIN, up.lerpVectors(fromUp, toUp, blend)))
      // Newly placed, or back after the page was hidden or scrolled away: it
      // has moved on meanwhile, so it faces the right way at once.
      if (before < 0 || sinceLast > 0.5) bearings[i].copy(wanted)
      pose.quaternion.copy(bearings[i].rotateTowards(wanted, TURN_RATE * elapsed))

      // Agents the lean beat lets go of shrink away as they reach the core.
      pose.scale.setScalar(agent.slot < 0 ? 1 - MathUtils.smootherstep(leg, LEAN - 1, LEAN) : 1)
      pose.updateMatrix()
      for (const part of parts) part.setMatrixAt(i, pose.matrix)

      // As it gets on its rail an agent's lights turn from ember to ice, and
      // from then on they flare up when it passes through a gate.
      const riding = agent.slot < 0 ? 0 : MathUtils.smootherstep(leg, LEAN, LEAN + 1)
      color.copy(EMBER).lerp(ICE, MathUtils.smoothstep(riding, 0.5, 1))
      if (riding > 0) {
        const rail = rails[railOf(agent.slot)]
        const onRail = railAngle(agent.slot, time)
        const toGate = Math.min(
          ...rail.gates.map((gate) => Math.abs(MathUtils.euclideanModulo(onRail - gate + Math.PI, TAU) - Math.PI))
        )
        color.multiplyScalar(1 + 1.5 * riding * Math.exp(-(((toGate * rail.radius) / GATE_REACH) ** 2)))
      }
      for (const part of lit) part.setColorAt(i, color)
    }
    for (const part of parts) part.instanceMatrix.needsUpdate = true
    for (const part of lit) part.instanceColor!.needsUpdate = true
  }

  return { object, update, dispose: () => parts.forEach((part) => part.dispose()) }
}
