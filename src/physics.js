import { stance, lieLaunch, lieLabel } from './stance.js'
import { forest } from './forest.js'
import { Vector3 } from 'three'
import { rightLane, height, lie, terrainLie, outOfBounds, clamp, rad, center, pinDistance, pinBearing } from './holes.js'

import { clubs, bag, range, isPutt, putter, puttYards } from './clubs.js'
export { clubs, bag, range, isPutt }

export function caddie(h, x, z) {
  const surface = lie(h, x, z),
    d = pinDistance(h, x, z),
    choices = bag(surface)
  const uphill = h.climb && d > 35 ? Math.max(0, height(h, 0, 0) - height(h, x, z)) : 0
  // Allow for the earlier landing and shorter rollout on the uphill approach.
  const goal = (d + 1.5 * uphill) / (surface === 'Green' ? 0.9 : 0.94)
  let ci = choices[0]
  for (const i of choices) if (range(i, surface) >= goal && range(i, surface) < range(ci, surface)) ci = i
  if (surface === 'Fringe') ci = d > 10 && d <= 18 ? 13 : putter
  // Leave a wedge in when a full recovery would finish in the water.
  const pond = h.elbow && surface !== 'Tee' && d < 352 && z > 160 && d > range(1, surface) + 3
  const inlet = h.name === 'Summit Club' && surface === 'Rough' && d > range(1, surface) && d < 265
  if (pond || inlet) {
    const layup = choices.find((i) => range(i, surface) < d - 90)
    if (layup !== undefined) ci = layup
  }
  if (h.name === 'Split Rock' && surface === 'Tee') ci = 3
  const targetZ = Math.max(0, z - (h.teeDrop && surface === 'Tee' ? 320 : 255))
  const bearing = pinBearing(h, x, z)
  const layupZ = z - range(ci, surface)
  const route = pond && layupZ > 60
    ? Math.atan2((x > 0 ? rightLane(layupZ) : center(h, layupZ)) - x, z - layupZ)
    : d > 285 ? Math.atan2(center(h, targetZ) - x, z - targetZ) : bearing
  return { ci, angle: Math.round((route - bearing) / rad) }
}
// World units are yards. Share the size of the opening with the renderer.
export const cupRadius = 0.146
export const ballRadius = 0.061
export const cupDepth = 0.186
const captureRadius = cupRadius - 0.012
// A longer crossing gives gravity more time to pull the ball below the rim.
// Use the incoming line so the allowance is independent of the simulation step.
function canDrop(h, p, velocity, rolling) {
  const speed = velocity.length()
  if (speed < 1.87) return true
  if (!rolling || speed >= 2.17) return false
  const dx = p.x - (h.pinX ?? 0), dz = p.z - (h.pinZ ?? 0)
  const offset = Math.abs(dx * velocity.z - dz * velocity.x) / (speed * captureRadius)
  return speed < 1.87 + 0.30 * Math.max(0, 1 - offset ** 2)
}
const drag = { Green: 0.68, Fringe: 1.72, Tee: 2.35, Fairway: 2.1, Rough: 9.5, Sand: 14 }
// Preserve the familiar break over a given putting distance as the green
// gets faster. The ratio of slope acceleration to friction sets that curve.
const greenSlopeFactor = drag.Green / 0.86
const dt = 1 / 120,
  g = 10.73
// Rolling resistance acts every step, including when the ball crosses a cut.
// Tall grass dissipates speed quickly. The green keeps its fixed putt scale.
const grassDrag = { Fairway: 0.025, Fringe: 0.045, Rough: 0.32, Tee: 0.025, Sand: 0.45 }
function rollForces(surface, grade2, speed2) {
  if (surface === 'Green') return { gravity: g * greenSlopeFactor, friction: drag.Green }
  const normal = 1 / Math.sqrt(1 + grade2)
  // Some of the energy going downhill goes into rotation (solid sphere).
  const gravity = (5 / 7) * g * normal * normal
  // As a fairway roll dies, the grass can hold the ball against a moderate
  // slope. Faster rolls still carry their momentum through the same patch.
  const grip = surface === 'Fairway' ? 0.85 / (1 + speed2 * 2) : 0
  const friction = ((drag[surface] || 4) + grip + (grassDrag[surface] || 0) * speed2) * normal
  return { gravity, friction }
}
// Use the same local slope for the putting dial and rolling acceleration.
export function gradient(h, x, z) {
  return [
    (height(h, x + 0.1, z) - height(h, x - 0.1, z)) * 5,
    (height(h, x, z + 0.1) - height(h, x, z - 0.1)) * 5,
  ]
}
export function readGreen(h, x, z) {
  const [sx, sz] = gradient(h, x, z)
  return { percent: Math.hypot(sx, sz) * 100, downhill: Math.atan2(-sx, sz) / rad }
}
// The aiming aids and practice swing all use the same still-air forecast.
// Keep the original hole object so its forest collision grid stays cached.
export function predictShot(h, x, z, angle, ci, power) {
  return simulate(h, x, z, angle, ci, power, true, [0, 0])
}
export function simulate(h, x, z, angle, ci, power, capture = true, [windSpeed, yaw] = h.wind) {
  const start = lie(h, x, z),
    putt = isPutt(ci),
    distance = putt ? puttYards(power) : range(ci, start) * power
  const loft = (clubs[ci][2] + (ci <= 2 ? 3 : 0)) * rad,
    aim = pinBearing(h, x, z) + angle * rad
  const setup = putt || start === 'Tee' ? null : stance(h, x, z, aim)
  const launch = setup && lieLaunch(setup, loft)
  const dir = aim + (launch?.turn ?? 0)
  const pitch = launch?.pitch ?? loft
  // Woods lose horizontal speed to drag over their longer flights.
  const carry = distance * (ci <= 2 ? 0.897 : ci === 13 ? 0.65 : ci < 7 ? 0.929 : ci < 10 ? 0.937 : 0.946)
  const speed = putt ? Math.sqrt(2 * drag.Green * distance) : Math.sqrt((carry * (launch?.carry ?? 1) * g) / Math.sin(2 * pitch))
  const velocity = new Vector3(
    Math.sin(dir) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(dir) * Math.cos(pitch),
  ).multiplyScalar(speed)
  const p = new Vector3(x, height(h, x, z), z),
    path = [p.clone()],
    impacts = []
  const wind = new Vector3(Math.sin(yaw * rad), 0, -Math.cos(yaw * rad)).multiplyScalar(windSpeed * 0.067)
  const grove = putt ? null : forest(h)
  // Play the physical deceleration curve on a single clock. No extra easing
  // on top of rolling friction, so distance, break and the meter stay in sync.
  const rollRate = putt ? 1.6 : 2.6
  let rollStart = putt ? 0 : null,
    cupAt = null
  let rolling = putt,
    sink = false,
    penalty = '',
    surface = start,
    treeHit = null
  for (let i = 1; i <= 4800; i++) {
    const prev = p.clone()
    if (rolling) {
      const [slopeX, slopeZ] = gradient(h, p.x, p.z)
      const grade2 = slopeX * slopeX + slopeZ * slopeZ
      // Horizontal component of gravity projected onto the local ground plane.
      // Keep the existing putting calibration on greens.
      const { gravity: slopeGravity, friction } = rollForces(surface, grade2, velocity.lengthSq())
      velocity.x -= slopeX * slopeGravity * dt
      velocity.z -= slopeZ * slopeGravity * dt
      // Integrate the mean speed over the step, including the final partial step.
      const before = velocity.length()
      const next = Math.max(0, before - friction * dt)
      if (before > 0) {
        const step = Math.min(dt, before / friction)
        p.addScaledVector(velocity, (step * (before + next)) / (2 * before))
      }
      velocity.setLength(next)
    } else {
      velocity.y -= g * dt
      if (!impacts.length) {
        velocity.addScaledVector(wind, dt)
        if (ci <= 2) {
          const airDrag = 0.00016 * velocity.length()
          velocity.x *= 1 - airDrag * dt
          velocity.z *= 1 - airDrag * dt
        }
      }
    }
    if (!rolling) p.addScaledVector(velocity, dt)
    // A trunk deflects the ball, a canopy takes the speed out of it.
    // Give a player recovering under a tree a clear first few yards.
    if (grove && !treeHit && p.y < 38 && (p.x - x) ** 2 + (p.z - z) ** 2 > 16) {
      const contact = grove.collision(p)
      if (contact) {
        const { nx, nz, trunk } = contact
        const approach = Math.min(0, velocity.x * nx + velocity.z * nz)
        const impulse = approach * (trunk ? 1.5 : 0.57)
        velocity.x = (velocity.x - nx * impulse) * (trunk ? 0.46 : 0.39)
        velocity.z = (velocity.z - nz * impulse) * (trunk ? 0.46 : 0.39)
        velocity.y *= 0.53
        treeHit = { index: i, trunk }
      }
    }
    const ground = height(h, p.x, p.z)
    surface = h.obAtRest ? terrainLie(h, p.x, p.z) : lie(h, p.x, p.z)
    if (rolling || p.y <= Math.max(ground, 0)) {
      p.y = Math.max(ground, 0)
      if (surface === 'Water' || surface === 'Out') {
        penalty = surface
        path.push(p.clone())
        break
      }
      if (!rolling) {
        impacts.push({ index: i, surface })
        const soft = surface === 'Sand' || surface === 'Rough'
        const bounce = surface === 'Sand' ? 0.035 : surface === 'Rough' ? 0.095 : ci < 3 ? 0.215 : 0.181
        // Resolve impact normal to the turf, preserving the tangential part
        // separately. This lets a downhill bounce skip and a bank kick sideways.
        const [gx, gz] = gradient(h, p.x, p.z)
        const normal = new Vector3(-gx, 1, -gz).normalize()
        const incoming = Math.min(0, velocity.dot(normal))
        velocity.addScaledVector(normal, -incoming)
        // Turf absorbs most of the energy on the first landing. Later skips
        // preserve forward momentum instead of applying the first loss again.
        const retention = soft
          ? surface === 'Sand'
            ? 0.055
            : 0.065
          : impacts.length > 1
            ? 0.73
            : ci === 13
              ? 0.45
              : ci < 3
                ? 0.169
                : ci < 7
                  ? 0.174
                  : 0.16
        velocity.multiplyScalar(retention)
        const rebound = -incoming * bounce
        if (rebound >= 1.14 && impacts.length < 3 && !soft) {
          velocity.addScaledVector(normal, rebound)
        } else {
          rolling = true
          velocity.y = 0
          rollStart = i
          // Backspin checks a wedge sooner than a wood. On firm turf the
          // remaining speed is lost to continuous rolling friction.
          const runSpeed = ci < 3 ? 6.45 : ci < 7 ? 4.55 : ci < 10 ? 3.26 : ci === 13 ? 3.28 : 2.38
          velocity.clampLength(0, runSpeed * Math.sqrt(power))
        }
      }
      // A soft lip catches a slow putt. A hard one can roll straight across.
      if (
        capture &&
        pinDistance(h, p.x, p.z) < captureRadius &&
        canDrop(h, p, velocity, rolling) &&
        (pinDistance(h, prev.x, prev.z) > captureRadius ||
          pinDistance(h, p.x, p.z) < pinDistance(h, prev.x, prev.z))
      ) {
        sink = true
        // Carry the ball across the lip, then let gravity take it out of view.
        cupAt = i
        rollStart ??= i
        const lip = p.clone()
        path.push(lip)
        // Integrate in real seconds inside the liner. The rounded lip guides
        // the center inward until the whole ball clears the opening.
        const step = dt / rollRate
        const cx = h.pinX ?? 0, cz = h.pinZ ?? 0
        const floor = height(h, cx, cz) - cupDepth - 0.005
        const normal = new Vector3()
        velocity.y = 0
        for (let j = 1; j <= Math.ceil(0.62 / step); j++) {
          velocity.y -= g * step
          p.addScaledVector(velocity, step)
          const inset = clamp((lip.y - p.y) / ballRadius, 0, 1)
          const limit = cupRadius - ballRadius * Math.sqrt(inset * (2 - inset))
          normal.set(p.x - cx, 0, p.z - cz)
          const radius = normal.length()
          if (radius > limit) {
            normal.normalize()
            p.addScaledVector(normal, limit - radius)
            velocity.addScaledVector(normal, -1.32 * Math.max(0, velocity.dot(normal)))
          }
          if (p.y <= floor) {
            p.y = floor
            velocity.y = velocity.y < -0.12 ? -velocity.y * 0.26 : 0
            const drag = Math.exp(-14 * step)
            velocity.x *= drag
            velocity.z *= drag
          }
          path.push(p.clone())
        }
        break
      }
      if (rolling && velocity.lengthSq() < 0.007 ** 2) {
        // A ball that slows to a stop going uphill can reverse on a steep bank.
        const grade = Math.hypot(...gradient(h, p.x, p.z))
        const { gravity, friction } = rollForces(surface, grade * grade, 0)
        if (gravity * grade <= friction) {
          path.push(p.clone())
          break
        }
      }
    }
    path.push(p.clone())
  }
  if (h.obAtRest && !penalty && !sink && outOfBounds(h, p.x, p.z)) penalty = 'Out'
  // Give rolling its own playback clock so lower friction never makes
  // putts look slower or stretches the aerial part of a drive.
  const rollAt = rollStart ?? path.length - 1
  const airTime = (rollAt * dt * 1000) / 1.8
  const rollTime = ((path.length - 1 - rollAt) * dt * 1000) / rollRate
  const dur = Math.max(220, airTime + rollTime)
  // Score to the pin even when the visible ball rests against the liner.
  if (sink) p.set(h.pinX ?? 0, p.y, h.pinZ ?? 0)
  return { path, impacts, dur, putt, penalty, sink, cupAt, end: p, dir, treeHit, rollAt, airTime, lieLabel: setup ? lieLabel(setup) : '' }
}
// Use exactly the simulated flight through first contact. Truncate putting
// paths here so neither the map nor the scout camera can reveal the break.
export function shotGuide(h, x, z, angle, ci, power) {
  const f = predictShot(h, x, z, angle, ci, power)
  if (f.putt) {
    const maxRun = Math.min(1.25, pinDistance(h, x, z) * 0.4)
    const path = [f.path[0]]
    let run = 0
    for (let i = 1; i < (f.cupAt ?? f.path.length); i++) {
      run += f.path[i].distanceTo(f.path[i - 1])
      if (run > maxRun) break
      path.push(f.path[i])
    }
    return { power, path, putt: true }
  }
  const last = f.impacts[0]?.index ?? f.path.length - 1
  const path = f.path.slice(0, last + 1)
  const landing = path[last]
  return { power, path, landing, lieLabel: f.lieLabel, carry: Math.hypot(landing.x - x, landing.z - z) }
}
export function sample(f, u) {
  if (u >= 1) return f.path.at(-1).clone()
  const elapsed = Math.max(0, u) * f.dur
  const j =
      elapsed < f.airTime
        ? (f.rollAt * elapsed) / f.airTime
        : f.rollAt + ((f.path.length - 1 - f.rollAt) * (elapsed - f.airTime)) / (f.dur - f.airTime),
    i = Math.floor(j)
  return f.path[i].clone().lerp(f.path[Math.min(i + 1, f.path.length - 1)], j - i)
}

// Find still-air power for pin depth. Players read both crosswind and headwind.
export function targetPower(h, x, z, angle, ci) {
  const D = pinDistance(h, x, z),
    surface = lie(h, x, z)
  const dir = pinBearing(h, x, z) + angle * rad
  const progress = (end) => (end.x - x) * Math.sin(dir) - (end.z - z) * Math.cos(dir)
  if (isPutt(ci)) {
    // Solve the very same rolling path the shot uses. Disable cup capture
    // while measuring so the lip cannot bias the meter toward a short putt.
    const reaches = (p) => {
      const { end } = simulate(h, x, z, angle, ci, p, false)
      return progress(end) >= D
    }
    if (!reaches(1)) return 2
    let lo = 0,
      hi = 1
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) * 0.5
      if (reaches(mid)) hi = mid
      else lo = mid
    }
    return hi
  }
  if (D > range(ci, surface) * 1.42) return 2
  let lo = 0,
    hi = 1
  for (let i = 0; i < 12; i++) {
    const p = i ? (lo + hi) / 2 : 1
    const { end } = predictShot(h, x, z, angle, ci, p)
    if (progress(end) < D) {
      if (!i) return 2
      lo = p
    } else hi = p
  }
  return hi
}
