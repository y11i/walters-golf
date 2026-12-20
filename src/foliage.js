import * as T from 'three'
import { random } from './holes'
import { texture } from './materials'

function pine(c, n) {
  const rnd = random(151)
  c.scale(n / 512, n / 1024)
  c.lineCap = 'round'
  const line = (x, y, u, v, col, w) => {
    c.strokeStyle = col
    c.lineWidth = w
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  line(256, 1018, 256, 235, '#4f3926', 23)
  line(262, 1018, 262, 235, '#816044', 7)
  line(256, 602, 256, 24, '#524833', 8)
  // Branches are drawn from bottom to top, leaving holes to see the sky through.
  for (let j = 0; j < 31; j++) {
    const y = 851 - j * 26,
      span = 26 + 206 * Math.pow(y / 851, 0.91)
    for (let k of [-1, 1]) {
      const w = span * (0.56 + 0.49 * rnd()),
        base = y - 46 * rnd(),
        down = 44 + rnd() * 43
      const shade = rnd() * 0.29 + 0.78 + j * 0.003
      const col = (f) => 'rgb(' + [58, 128, 77].map((v) => Math.floor(v * f * shade)).join(',') + ')'
      const at = (f) => [256 + k * w * f, base + down * f - 35 * f ** 4]
      line(256, base, ...at(0.92), '#274938', 8)
      for (let i = 0; i < 32; i++) {
        const f = (i + rnd()) / 33,
          [x, z] = at(f)
        const len = (0.42 + rnd() * 0.84) * (46 - 24 * f),
          slope = (rnd() - 0.56) * 69
        const X = x + k * len,
          Y = z + slope
        const tint = 0.55 + 0.48 * rnd() + 0.17 * f
        line(x, z, X, Y, col(tint), 4)
        for (let b = 0; b < 14; b++) {
          const t = rnd(),
            u = x + (X - x) * t,
            v = z + (Y - z) * t
          line(
            u,
            v,
            u + k * (5 + rnd() * 13),
            v + (rnd() - 0.49) * 28,
            col(tint * (0.7 + 0.53 * rnd())),
            2 + rnd() * 3,
          )
        }
      }
    }
  }
}
function shrub(c, n) {
  const rnd = random(2718)
  for (let i = 0; i < 112; i++) {
    const x = (rnd() - 0.5) * 1.84,
      y = 0.88 - Math.sqrt(1 - x * x) * (0.27 + 0.54 * rnd())
    const a = n * (0.5 + x * 0.46),
      b = n * y
    c.strokeStyle = '#54432b'
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(n * 0.5, n * 0.98)
    c.lineTo(a, b)
    c.stroke()
    for (let j = 0; j < 35; j++) {
      const u = a + (rnd() - 0.5) * n * 0.15,
        v = b + (rnd() - 0.5) * n * 0.18
      const f = (1 - v / n) * 0.79 + 0.33 + rnd() * 0.32
      c.fillStyle = 'rgb(' + [111, 169, 63].map((q) => Math.round(q * f)).join(',') + ')'
      c.beginPath()
      c.ellipse(u, v, 5 + rnd() * 11, 3 + rnd() * 4, rnd() * 3, 0, Math.PI * 2)
      c.fill()
    }
  }
}
function oak(c, n) {
  c.fillStyle = '#524333'
  c.fillRect(n * 0.48, n * 0.49, n * 0.04, n * 0.51)
  c.scale(1, 0.69)
  shrub(c, n)
}
// Crossed alpha-tested planes retain depth writes and do not need transparency sorting.
export function cards(kind) {
  const bush = kind === 'shrub' || kind === 'bush',
    planes = kind === 'fir' ? 5 : bush ? 4 : 3
  const positions = [],
    uv = [],
    idx = []
  for (let j = 0; j < planes; j++) {
    const angle = (Math.PI * j) / planes,
      w = bush ? 1.13 : kind === 'oak' ? 0.41 : 0.257,
      dx = w * Math.cos(angle),
      dz = w * Math.sin(angle)
    const mid = (j % 2 ? 1 : -1) * (bush ? 0.15 : 0.009)
    const top = (bush ? 1.09 : 1.015) * (1 - 0.029 * (j % 3))
    const offset = bush ? 0.32 : 0.015
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const h = mid * (v ? 1 : -1) * (bush ? 1 : 0.6)
      positions.push(
        dx * (2 * u - 1) + Math.sin(angle) * h,
        v * top - (1 - v) * offset,
        dz * (2 * u - 1) - Math.cos(angle) * h,
      )
      uv.push(j % 2 ? 1 - u : u, v)
    }
    const i = j * 4
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}
let pineMap, oakMap, leafMap, granite
export function material(kind) {
  if (kind === 'oak') return new T.MeshBasicMaterial({ map: oakMap ??= texture(512, oak), alphaTest: 0.47, side: T.DoubleSide })
  if (['pine', 'fir', 'shrub', 'bush'].includes(kind)) {
    const tree = kind === 'pine' || kind === 'fir'
    const map = tree ? (pineMap ??= texture(1024, pine)) : (leafMap ??= texture(512, shrub))
    return new T.MeshBasicMaterial({ map, alphaTest: 0.47, side: T.DoubleSide })
  }
  if (kind !== 'stone') return null
  granite ??= texture(512, (c, n) => {
    const rnd = random(7381)
    c.fillStyle = '#cdcdc9'
    c.fillRect(0, 0, n, n)
    const patch = document.createElement('canvas')
    for (const scale of [4, 8, 16, 32, 64, 128, 256, 512]) {
      patch.width = patch.height = scale
      const pc = patch.getContext('2d'),
        data = pc.createImageData(scale, scale)
      for (let i = 0; i < data.data.length; i += 4) {
        const v = rnd() * 120 + 123
        data.data.set([v, v + 2, v + rnd() * 10, 255], i)
      }
      pc.putImageData(data, 0, 0)
      c.globalAlpha = scale < 64 ? 0.43 : 0.23
      c.drawImage(patch, 0, 0, n, n)
    }
    c.globalAlpha = 1
    for (let i = 0; i < 5600; i++) {
      c.fillStyle = i % 3 ? '#403c3940' : '#f6f2e491'
      c.fillRect(rnd() * n, rnd() * n, rnd() * 3, rnd() * 3)
    }
    for (let i = 0; i < 45; i++) {
      const x = rnd() * n,
        y = rnd() * n
      c.fillStyle = '#9eab5988'
      for (let j = 0; j < 24; j++) c.fillRect(x + rnd() * 28, y + rnd() * 18, 2 + rnd() * 6, 1 + rnd() * 4)
    }
  })
  granite.wrapS = granite.wrapT = T.RepeatWrapping
  return new T.MeshLambertMaterial({ map: granite, vertexColors: true, side: T.DoubleSide })
}
