import * as T from 'three'

import { texture } from './materials'
import { random } from './holes'
import { hats } from './hatSelection'

// Paint the crowns in UV space. Wide motifs survive the tee camera,
// while the fine weave shows up in the scorecard close-up.
function crownFabric(mesh, style) {
  const map = texture(512, (c, size) => {
    const rnd = random(47)
    c.fillStyle = ['#193768', '#fff1cc', '#cc2534', '#272439'][style - 1]
    c.fillRect(0, 0, size, size)
    const stripe = (x, w, color) => {
      c.fillStyle = color
      c.fillRect(x, 0, w, size)
    }
    if (style === 1) {
      // Six panels with double rows of topstitching.
      for (let i = 0; i < 6; i++) {
        const x = ((i + 0.5) * size) / 6
        stripe(x - 1, 2, '#0b2244')
        c.fillStyle = '#93b1dc'
        for (let y = 0; y < size; y += 17) {
          c.fillRect(x - 3, y, 1, 10)
          c.fillRect(x + 2, y, 1, 10)
        }
      }
    } else if (style === 2) {
      // Woven windowpane check.
      for (let x = 0; x < size; x += 32) {
        stripe(x, 6, '#487e7140')
        stripe(x + 11, 1, '#bf803f99')
      }
      for (let y = 0; y < size; y += 128) {
        c.fillStyle = '#487e713b'
        c.fillRect(0, y, size, 24)
        c.fillStyle = '#bf803f99'
        c.fillRect(0, y + 44, size, 4)
      }
    } else if (style === 3) {
      // Nordic diamonds built from individual V stitches.
      for (let row = 0; row < 32; row++) {
        for (let col = 0; col < 128; col++) {
          const diamond = Math.abs((col % 16) - 8) + Math.abs(row - 23)
          const snow =
            row === 16 || row === 30 || (row === 23 && col % 16 === 0) || diamond === 5 || diamond <= 1
          c.strokeStyle = snow ? '#fff0c6' : rnd() > 0.5 ? '#ee4950' : '#aa1528'
          c.lineWidth = 1.6
          c.beginPath()
          c.moveTo(col * 4, row * 16)
          c.lineTo(col * 4 + 2, row * 16 + 13)
          c.lineTo(col * 4 + 4, row * 16)
          c.stroke()
        }
      }
    } else {
      for (let x = 0; x < size; x += 16) {
        stripe(x, 1.5, '#9287b4')
        stripe(x + 2, 1, '#110f21')
      }
    }
    for (let i = 0; i < 32000; i++) {
      c.fillStyle = rnd() < 0.5 ? '#ffffff19' : '#15091820'
      c.fillRect(rnd() * size, rnd() * size, 1, style === 4 ? 5 : 3)
    }
  })
  mesh.material.color.set(0xffffff)
  mesh.material.map = map
  mesh.material.bumpMap = map
  mesh.material.bumpScale = 0.0015
}

export function wardrobeHats(head) {
  const groups = hats.map(() => new T.Group())
  head.add(...groups)
  function piece(index, geo, color, y, x = 0) {
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.8 }))
    m.position.set(x, y, 0)
    m.castShadow = true
    groups[index].add(m)
    return m
  }
  const band = (i, top, bottom, d, y, color) => piece(i, new T.CylinderGeometry(top, bottom, d, 40), color, y)
  const dome = (i, color, y) =>
    piece(i, new T.SphereGeometry(0.38, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), color, y)
  const navy = 0x122856,
    gold = 0xffcd37,
    cream = 0xfff4ce
  const cap = dome(1, navy, 0.072)
  cap.scale.y = 0.88
  crownFabric(cap, 1)
  band(1, 0.381, 0.381, 0.043, 0.082, navy)
  const bill = piece(1, new T.SphereGeometry(1, 40, 12), gold, 0.075, 0.32)
  bill.scale.set(0.27, 0.025, 0.308)
  bill.rotation.z = -0.1
  piece(1, new T.SphereGeometry(0.041, 16, 10), gold, 0.401)
  piece(1, new T.OctahedronGeometry(0.076), cream, 0.226, 0.338).scale.x = 0.37
  crownFabric(band(2, 0.319, 0.385, 0.29, 0.235, cream), 2)
  band(2, 0.375, 0.391, 0.069, 0.133, 0x098777)
  band(2, 0.39, 0.526, 0.087, 0.058, cream)
  band(2, 0.526, 0.526, 0.018, 0.012, 0x098777)
  crownFabric(dome(3, 0xd62932, 0.12), 3)
  band(3, 0.385, 0.392, 0.116, 0.119, 0xcb2030)
  band(3, 0.391, 0.394, 0.038, 0.126, cream)
  piece(3, new T.IcosahedronGeometry(0.101, 2), cream, 0.539)
  band(4, 0.49, 0.49, 0.04, 0.115, 0x18172b)
  crownFabric(band(4, 0.372, 0.352, 0.453, 0.351, 0x242238), 4)
  band(4, 0.364, 0.359, 0.084, 0.19, 0xa02046)
  piece(4, new T.BoxGeometry(0.035, 0.077, 0.1), gold, 0.19, 0.359)
  return (index) => groups.forEach((g, i) => (g.visible = i === index))
}
