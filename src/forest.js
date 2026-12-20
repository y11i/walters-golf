import { random, height, center } from './holes.js'

// Share positions between the instanced models and shot simulation. A 12 yard
// grid keeps the inner loop independent of the total forest size.
const cache = new WeakMap()
const cell = (v) => Math.floor(v / 12)
const key = (x, z) => x + 64 * z
export function forest(h) {
  if (cache.has(h)) return cache.get(h)
  const [hx, hz] = h.lodge,
    rnd = random(h.length * 13),
    trees = [],
    bins = new Map()
  function pine(x, z, size, cluster = false) {
    if (!cluster && h.elbow && z > 0 && z < 410 && x > -45 && x < 79) return
    const y = height(h, x, z),
      k = size * (0.73 + rnd() * 0.47)
    if (y < 0.8 || (Math.abs(x - hx) < 20 && Math.abs(z - hz) < 34)) return
    const color = [0xc4eeff, 0xd2fbc7, 0xbce7eb, 0x92bbcf, 0xe6fa97, 0x85c1b0][Math.floor(rnd() * 6)]
    const close = Math.abs(x - center(h, z)) < 34 || (Math.abs(z) < 31 && Math.abs(x) < 48)
    const tree = { x, y, z, k, color, kind: h.parkland ? 'oak' : close ? 'fir' : 'pine', yaw: rnd() * 6 }
    trees.push(tree)
    const r = (h.parkland ? 0.48 : 0.29) * k + 0.05
    for (let i = cell(x - r); i <= cell(x + r); i++)
      for (let j = cell(z - r); j <= cell(z + r); j++) {
        const id = key(i, j)
        if (!bins.has(id)) bins.set(id, [])
        bins.get(id).push(tree)
      }
  }
  for (let i = 0; i < 520 + h.length * 0.72; i++) {
    const z = rnd() * (h.length + 148) - 98,
      x = (rnd() - 0.5) * 250,
      margin = Math.abs(x - center(h, z))
    if (z > -33 && z < h.length + 16 && margin < 39 + 10 * Math.sin(z * 0.085)) continue
    if (Math.abs(x) < 23 && z > -70 && z < 0) continue
    pine(x, z, 6 + rnd() * 13)
  }
  if (h.parkland) {
    // One tall oak to the right of the hollow, with a line of trees up the left bank.
    pine(23, h.length - 66, 19)
    for (let z = 48; z < 345; z += 24) pine(center(h, z) - 26 - rnd() * 6, z, 13 + rnd() * 6)
  } else for (const k of [-1, 1])
    for (let i = 0; i < 6; i++) pine(k * (14 + rnd() * 10), h.length - 15 - rnd() * 28, 7 + rnd() * 8)
  if (h.elbow) {
    // Low clusters beneath the carry, taller trees beyond the right lane.
    for (const [cx, cz, size] of [[5, 323, 8], [24, 353, 10], [65, 332, 9], [49, 309, 6],
      [13, 366, 7], [54, 374, 11], [84, 265, 14], [85, 166, 12], [83, 97, 13]]) {
      for (let j = 0; j < 12; j++) {
        const x = cx + rnd() * 16 - 8, z = cz + rnd() * 32 - 16
        pine(x, z, size * (0.65 + 0.4 * rnd()), true)
      }
    }
  }
  function collision(p) {
    const local = bins.get(key(cell(p.x), cell(p.z)))
    if (!local) return null
    for (const tree of local) {
      const f = (p.y - tree.y) / tree.k
      if (f < -0.02 || f > 1) continue
      const dx = p.x - tree.x,
        dz = p.z - tree.z,
        r = Math.hypot(dx, dz)
      const trunk = r < tree.k * 0.025 + 0.055
      const crown = tree.kind === 'oak'
        ? (r / (0.44 * tree.k)) ** 2 + ((f - 0.69) / 0.31) ** 2 < 1
        : f > 0.15 && r < tree.k * 0.265 * (1 - f)
      if (trunk || crown) {
        return { nx: dx / (r || 1), nz: dz / (r || 1), trunk }
      }
    }
    return null
  }
  const result = { trees, collision }
  cache.set(h, result)
  return result
}
