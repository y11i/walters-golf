import React from 'react'
import { forest } from './forest.js'
import { lie, center, boundary, rightLane } from './holes'
const maps = new WeakMap()
function paint(h) {
  if (maps.has(h)) return maps.get(h)
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 256),
    d = (canvas.height = 438),
    c = canvas.getContext('2d')
  const image = c.createImageData(w, d),
    sx = h.elbow ? 210 : h.par === 3 ? 124 : 169,
    sz = h.length + 78
  const palette = {
    Tee: [181, 231, 77],
    Green: [197, 244, 95],
    Fringe: [104, 176, 50],
    Out: [34, 112, 59],
    Rough: [49, 142, 71],
    Water: [46, 185, 244],
    Fairway: [133, 207, 68],
    Sand: [255, 222, 151],
  }
  for (let j = 0; j < d; j++)
    for (let i = 0; i < w; i++) {
      const x = (i / w - 0.5) * sx,
        z = (j / d) * sz - 39,
        edge = Math.min(Math.hypot(x - center(h, z), Math.max(0, -z, z - h.length) * 1.32),
          h.elbow ? Math.hypot(Math.max(0, x - rightLane(z), -x), Math.max(0, -z, z - 344)) : Infinity)
      const border = (h.par === 3 ? 44 : 52) + 3 * Math.sin(z * 0.118) + 2 * Math.cos(x * 0.25 + z * 0.06)
      if (edge > border || z < -32 || z > h.length + 26) continue
      const surface = lie(h, x, z),
        col = Math.abs(boundary(h, x, z)) < 1 ? [248, 250, 230] : palette[surface] || palette.Rough
      const factor =
        edge > border - 1.8
          ? 0.72
          : surface === 'Fairway' && Math.cos(z * 0.46) < 0
            ? 0.94
            : surface === 'Water'
              ? 1 + 0.05 * Math.sin(z * 1.55)
              : 1
      image.data.set([...col.map((n) => n * factor), 255], (j * w + i) * 4)
    }
  c.putImageData(image, 0, 0)
  const point = (x, z) => [w * (x / sx + 0.5), (d * (z + 39)) / sz]
  // Show the same tree clusters players must carry from the sixth tee.
  if (h.elbow) {
    for (const { x, z, k } of forest(h).trees) {
      if (boundary(h, x, z) > -4) continue
      const [a, b] = point(x, z)
      c.fillStyle = '#124937'
      c.beginPath()
      c.arc(a, b, k * 0.55, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#40844a'
      c.beginPath()
      c.arc(a - 1, b - 1, k * 0.38, 0, Math.PI * 2)
      c.fill()
    }
  }
  for (let j = 0; j < 33; j++) {
    const z = (j / 33) * h.length,
      x = center(h, z) + (j % 2 ? 1 : -1) * ((h.par === 3 ? 31 : 39) + 7 * Math.sin(j * 7))
    if (lie(h, x, z) !== 'Rough') continue
    const [a, b] = point(x, z)
    c.fillStyle = '#11634e'
    c.beginPath()
    c.arc(a, b, 8, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#56ad4a'
    c.beginPath()
    c.arc(a - 2, b - 3, 6, 0, Math.PI * 2)
    c.fill()
  }
  const data = { url: canvas.toDataURL(), point }
  maps.set(h, data)
  return data
}
export function HoleMap({ h, x, z, preview, players, active, onOpen }) {
  const { url, point } = paint(h),
    [u, v] = point(x, z),
    [px, py] = point(h.pinX ?? 0, h.pinZ ?? 0)
  const [tx, ty] = preview?.landing ? point(preview.landing.x, preview.landing.z) : [u, v]
  const route = React.useMemo(() => {
    if (!preview?.landing) return ''
    const { path } = preview
    const stride = Math.max(1, Math.ceil(path.length / 24))
    let d = 'M' + point(path[0].x, path[0].z)
    for (let i = stride; i < path.length - 1; i += stride) d += 'L' + point(path[i].x, path[i].z)
    return d + 'L' + tx + ',' + ty
  }, [preview, point, tx, ty])
  return (
    <button className="map" onClick={onOpen} aria-label="View hole guide">
      <svg viewBox="0 0 256 438">
        <image href={url} width="256" height="438" />
        {route && (
          <>
            <path d={route} stroke="#132e59" strokeWidth="5" strokeDasharray="11 6" />
            <circle cx={tx} cy={ty} r="11" stroke="white" fill="none" strokeWidth="4" />
          </>
        )}
        <g transform={`translate(${px},${py})`} stroke="#fff" strokeWidth="4" strokeLinejoin="round">
          <path d="M0 1V-39L33 -29L0 -17" fill="#ff3c35" />
        </g>
        {players.map((p, i) => {
          if (i === active || p.done || !p.n) return null
          const [a, b] = point(p.x, p.z)
          return (
            <g key={i} transform={`translate(${a},${b})`}>
              <title>{p.name}</title>
              <circle r="15" fill="#ffdf76" stroke="#153359" strokeWidth="3" />
              <text textAnchor="middle" y="8" fontSize="23" fontWeight="bold" fill="#153359">
                {i + 1}
              </text>
            </g>
          )
        })}
        <circle cx={u} cy={v} r="12" fill="#fff" stroke="#153359" strokeWidth="4" />
      </svg>
    </button>
  )
}
