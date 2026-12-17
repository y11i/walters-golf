import * as T from 'three'
import { random } from './holes'

export function texture(size, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d'), size)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function textile(c, size) {
  const rnd = random(22)
  c.fillStyle = 'white'
  c.fillRect(0, 0, size, size)
  for (let i = 0; i < size; i++) {
    c.fillStyle = i % 4 < 2 ? '#324a5609' : '#fff5'
    c.fillRect(i, 0, 1, size)
    c.fillStyle = i % 3 ? '#1012260c' : '#fffa'
    c.fillRect(0, i, size, 1)
  }
  for (let i = 0; i < 17000; i++) {
    c.fillStyle = '#27364b0b'
    c.fillRect(rnd() * size, rnd() * size, 1, 3)
  }
}
export function wardrobe() {
  const weave = texture(256, textile)
  weave.wrapS = weave.wrapT = T.RepeatWrapping
  return (name, geo) => {
    const map = /Legs|Polo/.test(name) ? weave : null
    if (map) {
      const pos = geo.attributes.position,
        uv = []
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i)
        uv.push((x + z * 0.86) * 2.7, y * 2.8)
      }
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    }
    const roughness = name === 'WalterGrip' ? 0.55 : 0.78
    return new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness, map })
  }
}

// Tile fine surface detail in model space so the finish follows the swing.
function brushed(c, size) {
  const rnd = random(42)
  c.fillStyle = '#fff'
  c.fillRect(0, 0, size, size)
  for (let i = 0; i < size; i++) {
    c.fillStyle = 'rgba(39,59,68,' + rnd() * 0.21 + ')'
    c.fillRect(0, i, size, 1)
  }
}
function enamel(c, size) {
  const rnd = random(31)
  c.fillStyle = '#fff'
  c.fillRect(0, 0, size, size)
  c.fillStyle = '#3d261617'
  for (let i = 0; i < 11000; i++) c.fillRect(rnd() * size, rnd() * size, 2, 1)
}
const finishes = new Map()
export function equipmentMaterial(name, geo) {
  const bag = name === 'GolfBag', cart = name === 'Cart'
  const paint = bag ? textile : cart ? enamel : brushed
  if (!finishes.has(paint)) {
    const map = texture(256, paint)
    map.wrapS = map.wrapT = T.RepeatWrapping
    finishes.set(paint, map)
  }
  if (!geo.attributes.uv) {
    const pos = geo.attributes.position
    const scale = bag ? 1.6 : cart ? 1.2 : 4
    const uv = []
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      uv.push((x + z * 0.73) * scale, (y - z * 0.48) * scale)
    }
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  }
  const map = finishes.get(paint)
  return new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, map,
    roughness: bag ? 0.84 : cart ? 0.41 : 0.28,
    metalness: bag ? 0 : cart ? 0.08 : 0.32,
    bumpMap: map, bumpScale: bag ? 0.003 : 0.0003,
  })
}
