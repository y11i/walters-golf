// World units are yards. Green center is at (0, 0) and +z runs towards the tee.
// Each lake and bunker is [x, z, radiusX, radiusZ, rotation in radians].
export const holes = [
  {
    name: 'Mirror Lake',
    par: 3,
    length: 155,
    rise: 19,
    bend: 0,
    wind: [4, 65],
    green: [22, 11],
    contour: [-1.6, -0.4, 1.15, 0, 1.2],
    width: 18,
    lakes: [[-61, 71, 46, 55]],
    sand: [
      [-21, 13, 6, 4, -0.48],
      [13, -11, 8, 4, 0.2],
      [23, 9, 5, 4],
    ],
    lodge: [44, -23],
    hint: 'Keep the lake on your left. Land short and let the ball run onto the wide green.',
  },
  {
    name: 'Pine Bend',
    par: 4,
    length: 348,
    rise: 9,
    bend: -24,
    turn: -4,
    width: 15,
    wind: [6, 285],
    green: [15, 19],
    contour: [1.75, -0.95, -1.2, 1.4, 0.75],
    lakes: [[36, 153, 46, 119]],
    sand: [
      [-40, 85, 7, 19, -0.28],
      [-12, 63, 6, 11, -0.3],
      [11, 11, 5, 8, -0.4],
      [-17, 9, 5, 8, 0.4],
    ],
    lodge: [-53, 17],
    hint: 'Aim left of the lake. A shorter drive leaves more room before the staggered bunkers.',
  },
  {
    name: 'Phillips Park',
    par: 4,
    length: 448,
    rise: 5,
    teeDrop: 19,
    crest: 214,
    climb: 15,
    parkland: true,
    bend: 18,
    turn: 4,
    width: 14,
    wind: [6, 155],
    green: [10, 14],
    contour: [-1.25, -1.55, 0.95, -1.35, -1.2],
    lakes: [],
    sand: [
      [17, 4, 7, 11, 0.16],
      [18, 28, 8, 10, 0.38],
    ],
    bunkerDepth: 1.65,
    lodge: [-78, 385],
    hint: 'Drive just right of center to clear the rise and see the flag. Stay left of the twin bunkers.',
  },
  {
    name: 'Lookout Point',
    par: 3,
    length: 107,
    rise: 14,
    bend: 0,
    wind: [8, 245],
    green: [10, 11],
    contour: [1.85, 0.65, 1.4, -0.9, -1.35],
    lakes: [
      [-55, -2, 42, 109],
      [54, 0, 41, 97],
      [0, -48, 101, 34],
    ],
    sand: [
      [-10, 9, 6, 5],
      [9, 10, 6, 5],
      [5, -12, 6, 3],
    ],
    lodge: [68, 85],
    hint: 'The big drop adds carry. Take a little off your wedge.',
  },
  {
    name: 'Split Rock',
    par: 4,
    length: 388,
    rise: 18,
    bend: -36,
    turn: 3,
    width: 14,
    wind: [7, 30],
    green: [12, 12],
    contour: [-1.45, -1.2, -1.25, 1.35, -0.85],
    lakes: [[22, 88, 87, 55, 0.29]],
    sand: [
      [-49, 148, 9, 18, -0.24],
      [-14, -10, 9, 5, 0.3],
      [13, 7, 6, 8],
    ],
    lodge: [39, -35],
    hint: 'Stop short of the inlet and leave yourself an iron across the water.',
  },
  {
    name: 'Glacier Run',
    dusk: 0.13,
    par: 5,
    length: 538,
    rise: 12,
    elbow: [-78, 264],
    obAtRest: true,
    width: 19,
    wind: [6, 15], // Favor the right ridge carry while keeping the usual gust range.
    green: [17, 11],
    contour: [1.5, 1.3, 0.65, -1.4, 1.45],
    lakes: [
      [-6, 169, 34, 132, 0.064],
      [10, 213, 27, 58, -0.15],
      [-3, 72, 19, 39],
    ],
    sand: [
      [-75, 236, 20, 7, 0.12],
      [-80, 91, 7, 13, -0.25],
      [-29, 6, 9, 5, -0.4],
      [-9, 20, 9, 4, -0.2],
      [69, 234, 5, 13],
    ],
    lodge: [49, -24],
    hint: 'Play left for a safe layup, or power over the ridge on the right to reach the green in two.',
  },
  {
    name: 'Lodge Lane',
    dusk: 0.29,
    par: 4,
    length: 371,
    rise: 7,
    bend: 23,
    turn: -12,
    width: 13,
    wind: [8, 100],
    green: [13, 11],
    contour: [-1.85, 0.55, -1.15, -1.3, 0.85],
    lakes: [[78, 116, 51, 132]],
    sand: [
      [-8, 12, 8, 5, 0.3],
      [-4, 101, 8, 22, -0.3],
      [33, 192, 10, 17],
    ],
    lodge: [-42, -12],
    hint: 'The lake pinches the right side near the green. Lay back for a wider landing area.',
  },
  {
    name: 'Kingfisher Isle',
    dusk: 0.47,
    par: 3,
    length: 137,
    rise: 10,
    bend: 0,
    wind: [5, 310],
    green: [10, 11],
    contour: [1.25, -1.45, 1.5, 1.2, -1.05],
    lakes: [[0, 28, 108, 85]],
    sand: [
      [8, 9, 5, 4, -0.2],
      [-9, -7, 4, 5, 0.3],
    ],
    island: true,
    lodge: [-51, -73],
    hint: 'Play for the center. Sand guards opposite corners and water catches a long bounce.',
  },
  {
    name: 'Summit Club',
    dusk: 0.84,
    par: 5,
    length: 531,
    rise: 16,
    bend: 40,
    turn: -4,
    width: 13,
    wind: [7, 345],
    green: [12, 14],
    contour: [-1.65, 0.95, 1.15, 0.95, -1.55],
    lakes: [
      [-54, 260, 76, 232],
      [-44, 18, 30, 79],
      [0, 51, 50, 17, 0.31],
    ],
    sand: [
      [57, 251, 10, 32, 0.1],
      [36, 113, 8, 16],
      [14, 11, 6, 11, -0.4],
      [-13, -14, 9, 5],
    ],
    lodge: [24, -35],
    hint: 'Thread the drive between water and sand. Lay up past the bend or carry the inlet in two.',
  },
]
// Roll once per hole for the whole group. Exposed holes have the strongest gusts.
export function holeWind(h, rnd = Math.random) {
  const [speed, bearing] = h.wind
  const mph = speed - 1 + Math.floor(rnd() * 12)
  const direction = (bearing + Math.round(rnd() * 90) - 45 + 360) % 360
  return [mph, direction]
}
export const par = holes.reduce((s, h) => s + h.par, 0)
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const rad = Math.PI / 180
const smooth = (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t))
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
function ellipse(x, z, [cx, cz, w, d, a = 0]) {
  const c = Math.cos(a),
    s = Math.sin(a),
    u = x - cx,
    v = z - cz
  return (Math.sqrt(((u * c + v * s) / w) ** 2 + ((v * c - u * s) / d) ** 2) - 1) * Math.min(w, d)
}
// Bend offsets the midpoint. Turn shifts the two halves in opposite directions.
export function center(h, z) {
  if (h.elbow) {
    const [x, corner] = h.elbow
    if (z >= corner) return x * (1 - smooth((z - corner) / (h.length - corner)))
    return x * (1 - Math.exp(-((Math.max(0, z) / 71) ** 1.45)))
  }
  if (!h.bend) return 0
  const t = Math.PI * clamp(z / h.length, 0, 1)
  return h.bend * Math.sin(t) + h.turn * Math.sin(2 * t)
}
export function shore(h, x, z) {
  if (!h.lakes.length) return 1000 // Keep the terrain shader’s shore attribute finite.
  let edge = Infinity
  for (const b of h.lakes) edge = Math.min(edge, ellipse(x, z, b))
  edge += 1.35 * Math.sin(x * 0.109 + z * 0.07) + 0.7 * Math.sin(z * 0.24 - x * 0.17)
  if (h.island) edge = Math.max(edge, -ellipse(x, z, [0, 0, 15, 16]) + 0.7 * Math.sin(x * 0.32 + z * 0.23))
  // Leave room for a bank beyond the collar, even on the island.
  if (edge < 6 && Math.abs(x) < 32 && Math.abs(z) < 32) edge = Math.max(edge, 5.5 - 1.35 * greenEdge(h, x, z))
  return edge
}
export function bunker(h, x, z) {
  let edge = Infinity
  for (const b of h.sand) edge = Math.min(edge, ellipse(x, z, b))
  return edge + 0.6 * Math.sin(x * 0.53 + z * 0.26) + 0.36 * Math.cos(z * 0.72)
}
export function greenEdge(h, x, z) {
  return ellipse(x, z, [0, 0, ...h.green]) + 0.62 * Math.cos(x * 0.29 + z * 0.24) + 0.65 * Math.sin(z * 0.4)
}
// Negative inside the staked cut. Glacier Run scores this boundary at rest.
export function boundary(h, x, z) {
  if (!h.elbow) return 100
  // A wooded ridge guards the carry to the right landing shelf.
  return ellipse(x, z, [36, 314, 58, 53, 0.22]) + 1.6 * Math.sin(x * 0.16 + z * 0.09)
}
export function rightLane(z) {
  return 54 * smooth(z / 95) + 5 * Math.sin(z / 31)
}
export function fairway(h, x, z) {
  const half = (h.width ?? 12) + 2.5 * Math.sin(z * 0.055) + 2 * Math.sin(z * 0.025 + 1.8)
  if (h.parkland) {
    // Phillips Park opens up beyond the tee hollow, then pinches at driver distance.
    const neck = 4 * smooth(1 - Math.abs(z - 145) / 54)
    return Math.max(Math.abs(x - center(h, z)) - half + neck, -z - 5, z - h.length + 90)
  }
  const main = Math.max(Math.abs(x - center(h, z)) - half, -z - 5, z - h.length + 26)
  if (!h.elbow) return main
  const right = Math.max(Math.abs(x - rightLane(z)) - 14 - 3 * Math.cos(z / 21), -z, z - 257)
  return Math.min(Math.max(main, z - 450), right, ellipse(x, z, [58, 248, 17, 33]),
    ellipse(x, z, [-36, 436, 21, 32, 0.24]))
}
export function outOfBounds(h, x, z) {
  return boundary(h, x, z) < 0 || Math.abs(x) > 95 || z < -48 || z > h.length + 33
}
export function lie(h, x, z) {
  return outOfBounds(h, x, z) ? 'Out' : terrainLie(h, x, z)
}
export function terrainLie(h, x, z) {
  if (shore(h, x, z) < 0) return 'Water'
  if (Math.abs(x) < 6 && Math.abs(z - h.length) < 5) return 'Tee'
  if (bunker(h, x, z) < 0) return 'Sand'
  const g = greenEdge(h, x, z)
  if (g < 0) return 'Green'
  if (g < 2.5) return 'Fringe'
  return fairway(h, x, z) < 0 ? 'Fairway' : 'Rough'
}
// Grades in percent at green center, then the two shoulders and a diagonal
// saddle. All three curved terms have zero rise and slope at green center.
function greenRise(h, x, z) {
  const [gx, gz, side, depth, twist] = h.contour
  const span = 5.5,
    u = x / span,
    v = z / span
  return (
    0.01 *
    (gx * x +
      gz * z +
      span * (side * (1 - Math.cos(u)) + depth * (1 - Math.cos(v)) + twist * Math.sin(u) * Math.sin(v)))
  )
}
export function height(h, x, z) {
  const bank = shore(h, x, z)
  if (bank < 0) return Math.max(-3, bank * 0.65)
  const tee = Math.hypot(x, z - h.length),
    r = Math.hypot(x, z)
  const v = clamp((z - 20) / (h.length - 36), 0, 1)
  const laneDistance = Math.abs(x - center(h, z))
  const outer = smooth(((h.elbow && z < 300 ? Math.min(laneDistance, Math.abs(x - rightLane(z))) : laneDistance) - 19) / 65)
  let y =
    2.2 +
    h.rise * smooth(v) +
    (0.8 * Math.cos(x * 0.09 + z * 0.045) + 0.6 * Math.sin(z * 0.082)) * smooth((r - 14) / 24)
  y +=
    outer * (4 + 3 * Math.sin(x * 0.087 + z * 0.062) + 1.7 * Math.cos(z * 0.13)) + smooth((-z - 25) / 68) * 9
  y += (2.2 + h.rise - y) * smooth((18 - tee) / 10)
  if (h.par > 3) {
    y -= 3.4 * smooth((h.length - z - 5) / 29) * smooth((z - 24) / 69)
  }
  if (h.par === 3) {
    // A short, level tee shelf, then a steep bank down to the lake.
    const shelf = smooth((z - h.length + 23) / 20)
    y = Math.min(y, 2.2 + h.rise * shelf + outer * 5 + smooth((-z - 25) / 68) * 9)
  }
  // Keep the back tee level, then descend into the hollow before the fairway starts.
  if (h.teeDrop) y += h.teeDrop * (1 - smooth((h.length - z - 6) / 78))
  // The drive crosses a valley, then a ridge high enough to hide the flag from the back tee.
  if (h.crest) {
    const span = z > h.crest ? 80 : 76
    y += (26.8 - y) * smooth(1 - Math.abs(z - h.crest) / span) * smooth((116 - laneDistance) / 83)
  }
  // Most of the climb comes on the approach.
  const climb = h.climb ?? 0
  if (climb) {
    y += climb * smooth((230 - z) / 222) ** 1.35
    // The approach bunker sits below a steep right bank. Keep the green-side trap level.
    const bankSpan = smooth((z - 16) / 10) * smooth((56 - z) / 20)
    const shoulder = smooth((x - 3) / 5) * smooth((13 - x) / 5)
    const drop = smooth((x - 8) / 9) * smooth((55 - x) / 24)
    y += bankSpan * (0.6 * shoulder - 2.6 * drop)
    // Lower the front lip so the sand face reads from the fairway.
    y -= 1.4 * smooth((x - 5) / 12) * smooth(1 - Math.abs(z - 39) / 24)
  }
  // Blend outside the putting surface, including the wider sides of an oval green.
  if (r < 34) y += (2.2 + climb + greenRise(h, x, z) - y) * smooth((10 - greenEdge(h, x, z)) / 9)
  y = Math.max(1.1, y)
  y -= (h.bunkerDepth ?? 0.5) * smooth(-bunker(h, x, z) / 2.6)
  return Math.min(y, bank * (0.6 + 0.65 * smooth(v))) * (0.93 + 0.07 * smooth(bank / 5))
}

// Match the floating yardage marker to the flag’s sightline over the fairway hill.
export function crestHidesPin(h, eye) {
  if (!h.crest || eye.z <= h.crest) return false
  const x = h.pinX ?? 0, z = h.pinZ ?? 0
  const t = (h.crest - z) / (eye.z - z)
  const top = height(h, x, z) + 4
  return height(h, x + (eye.x - x) * t, h.crest) > top + (eye.y - top) * t
}

// Keep terrain in world coordinates. Only the target moves.
export function pinDistance(h, x, z) {
  return Math.hypot(x - (h.pinX ?? 0), z - (h.pinZ ?? 0))
}
export function pinBearing(h, x, z) {
  return Math.atan2((h.pinX ?? 0) - x, z - (h.pinZ ?? 0))
}
export function safePin(h, x, z) {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    greenEdge(h, x, z) > -3 ||
    bunker(h, x, z) < 3 ||
    lie(h, x, z) !== 'Green'
  )
    return false
  const slope = Math.hypot(
    height(h, x + 0.5, z) - height(h, x - 0.5, z),
    height(h, x, z + 0.5) - height(h, x, z - 0.5),
  )
  return slope < 0.03
}
export function placePin(base, saved, rnd = Math.random) {
  let [pinX, pinZ] = [0, 0]
  if (saved) {
    if (safePin(base, saved[0], saved[1])) [pinX, pinZ] = saved
  } else {
    for (let i = 0; i < 64; i++) {
      const x = Math.round((rnd() - 0.5) * base.green[0] * 14) / 10
      const z = Math.round((rnd() - 0.5) * base.green[1] * 14) / 10
      if (safePin(base, x, z)) {
        pinX = x
        pinZ = z
        break
      }
    }
  }
  return { ...base, pinX, pinZ, index: holes.indexOf(base) }
}
