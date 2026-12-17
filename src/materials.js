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
