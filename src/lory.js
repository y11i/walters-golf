import * as T from 'three'
import { texture } from './materials'

function tabby(c, size) {
  c.fillStyle = '#e2b77b'
  c.fillRect(0, 0, size, size)
  // The front of a Three.js sphere is a quarter turn around its UV seam.
  c.translate(size / 4, size / 2)
  c.scale(size / 1024, size / 512)
  // Six-unit pixels for the nose and muzzle.
  function pixels(x, y, rows, palette) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === '.') continue
        c.fillStyle = palette[row[i]]
        c.fillRect(x + i * 6, y + j * 6, 6, 6)
      }
    })
  }
  // Build up soft edges with translucent strokes, keeping the eyes crisp.
  function stripe(width, x, y, ...curve) {
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(...curve)
    c.lineCap = 'round'
    const fade = c.createLinearGradient(x, y, curve[4], curve[5])
    fade.addColorStop(0, 'rgba(168, 93, 32, 0.55)')
    fade.addColorStop(0.46, '#a85d20')
    fade.addColorStop(0.78, 'rgba(168, 93, 32, 0.82)')
    fade.addColorStop(1, 'rgba(168, 93, 32, 0)')
    c.strokeStyle = fade
    for (const [scale, alpha] of [[1.7, 0.07], [1.25, 0.11], [0.9, 0.14], [0.55, 0.12]]) {
      c.globalAlpha = alpha
      c.lineWidth = width * scale
      c.stroke()
    }
    c.globalAlpha = 1
  }
  // The forehead markings continue over the crown, narrowing toward the neck.
  c.save()
  c.translate(512, 0)
  stripe(30, -4, -249, -12, -122, 15, -51, 1, 114)
  stripe(23, -79, -234, -89, -105, -42, -58, -55, 56)
  stripe(26, 84, -239, 94, -136, 50, -61, 60, 80)
  stripe(22, -166, -169, -173, -92, -110, -36, -103, 15)
  stripe(19, 160, -172, 177, -91, 119, -28, 111, 27)
  c.restore()
  stripe(20, 0, -244, -5, -150, 4, -93, 0, -51)
  pixels(-60, 30, [
    '.....cccc..cccc.....',
    '...cccccccccccccc...',
    '..cccccppppppccccc..',
    '.cccccccrrrrccccccc.',
    '.ccccccccrrcccccccc.',
    'cccccccccmmccccccccc',
    'cccccccccmmccccccccc',
    'ccccccccmccmcccccccc',
    '.ccccmmmccccmmmcccc.',
    '..cccccccssccccccc..',
    '...ccccsssssscccc...',
    '....ssssssssssss....',
    '.....ssssssssss.....',
    '.......ssssss.......',
  ], { c: '#f5d8ac', s: '#efcc99', p: '#e18d80', r: '#bf7864', m: '#ac7754' })
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    stripe(23, 79, -238, 71, -150, 51, -95, 30, -55)
    stripe(21, 112, 12, 153, 13, 186, -10, 221, -43)
    stripe(17, 119, 60, 161, 57, 201, 32, 233, 0)

    // Scale about the eye center so the spacing stays the same.
    c.translate(60, -4)
    c.scale(1.02, 1.02)
    c.translate(-60, 4)
    c.fillStyle = '#382b1d'
    c.fillRect(34, -30, 52, 40)
    c.fillRect(76, -32, 14, 30)
    c.fillRect(30, -22, 56, 38)
    c.fillRect(40, 14, 38, 9)
    c.fillStyle = '#c3b766'
    c.fillRect(38, -22, 42, 32)
    c.fillRect(74, -24, 8, 16)
    c.fillRect(44, 10, 30, 7)
    c.fillStyle = '#261e15'
    c.fillRect(48, -22, 22, 38)
    c.fillStyle = '#fff8dc'
    c.fillRect(side === 1 ? 50 : 62, -16, 6, 6)
    c.restore()
  }
}

export function loryHead() {
  const cat = new T.Group()
  const map = texture(512, tabby)
  const face = new T.Mesh(
    new T.SphereGeometry(0.36, 16, 12),
    new T.MeshStandardMaterial({ map, flatShading: true, roughness: 1 }),
  )
  face.scale.set(1.06, 0.94, 1)
  face.castShadow = true
  cat.add(face)
  const fur = new T.MeshStandardMaterial({ color: 0xe2b77b, flatShading: true })
  const pink = new T.MeshStandardMaterial({ color: 0xca8762, flatShading: true })
  const strands = []
  const cone = new T.ConeGeometry(1, 1, 8)
  for (const side of [-1, 1]) {
    const ear = new T.Mesh(cone, fur)
    ear.scale.set(0.147, 0.275, 0.121)
    ear.rotation.z = -side * 0.37
    ear.position.set(side * 0.252, 0.294, 0.1)
    ear.castShadow = true
    const inset = new T.Mesh(cone, pink)
    inset.scale.set(0.72, 0.7, 0.6)
    inset.position.set(0, -0.04, 0.43)
    ear.add(inset)
    cat.add(ear)
    // A single screen-pixel line keeps the whiskers fine at every zoom.
    for (const [root, bend, tip, left, right] of [
      [-0.084, 0.008, 0.018, 0.43, 0.46],
      [-0.096, 0.002, -0.053, 0.56, 0.52],
      [-0.108, -0.042, -0.125, 0.60, 0.62],
      [-0.119, -0.089, -0.176, 0.47, 0.43],
      [-0.131, -0.117, -0.253, 0.51, 0.55],
    ]) {
      const length = side < 0 ? left : right
      const curve = new T.QuadraticBezierCurve3(
        new T.Vector3(side * 0.097, root, 0.331),
        new T.Vector3(side * (length + 0.097) / 2, bend, 0.385),
        new T.Vector3(side * length, tip, 0.26),
      )
      const points = curve.getPoints(12)
      for (let i = 1; i < points.length; i++) strands.push(points[i - 1], points[i])
    }
  }
  cat.add(new T.LineSegments(
    new T.BufferGeometry().setFromPoints(strands),
    new T.LineBasicMaterial({ color: 0xffffff }),
  ))
  return cat
}
