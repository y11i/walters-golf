import * as T from 'three'
import { equipmentMaterial } from './materials'
import { models } from './models'
import { height, holes } from './holes'

// Animated landmarks sit outside the intended line of play.
export function resort(scene, h, shadow) {
  const number = (h.index ?? holes.indexOf(h)) + 1,
    animations = []
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  function model(name, x, y, z, scale = 1, turn = 0) {
    const mesh = new T.Mesh(models[name].clone(), material)
    mesh.position.set(x, y, z)
    mesh.scale.setScalar(scale)
    mesh.rotation.y = turn
    scene.add(mesh)
    return mesh
  }
  function balloon(x, y, z, size) {
    const m = model('Balloon', x, y, z, size)
    animations.push((t) => {
      m.position.set(x + 3 * Math.sin(t * 0.055), y + Math.sin(t * 0.28), z)
      m.rotation.y = t * 0.057
    })
  }
  function boat(x, z, size, rotation) {
    const m = model('Sloop', x, 0.05, z, size, rotation)
    animations.push((t) => {
      m.rotation.z = 0.044 * Math.sin(t * 1.64)
      m.position.x = x + 1.5 * Math.sin(t * 0.19)
      m.position.y = 0.074 * Math.sin(t * 2.12)
    })
  }
  if (number === 2 || number === 6) {
    const z = h.length - (number === 2 ? 160 : 215),
      rise = number === 2 ? -0.092 : 0.068
    const y = height(h, 0, h.length) + 16
    const points = Array.from({ length: 41 }, (_, i) => {
      const x = (i - 20) * 6
      return new T.Vector3(x, y + rise * x + x * x * 0.00064, z)
    })
    const cable = new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 48, 0.079, 6, false),
      new T.MeshLambertMaterial({ color: 0x263746 }),
    )
    scene.add(cable)
    for (let i = 0; i < 4; i++) {
      const m = model('Gondola', 0, 0, z, 1.52)
      animations.push((t) => {
        const x = ((60 * i + (number === 2 ? 27 : 49) + t * 1.46) % 240) - 120
        m.position.set(x, y + rise * x + x * x * 0.00064 - 4.56, z)
        m.rotation.z = 0.028 * Math.sin(t * 1.8 + i)
      })
    }
  }
  if (number === 1) balloon(-51, 45, -58, 0.9)
  if (number === 3) {
    balloon(65, 53, h.length - 189, 1.32)
    balloon(94, 43, h.length - 212, 0.91)
  }
  if (number === 4) {
    boat(-37, -17, 0.95, 0.4)
    boat(44, -51, 1.1, -0.34)
  }
  if (number === 5) boat(38, 77, 1.05, 0.33)
  if (number === 7) balloon(-75, 39, h.length - 203, 1.38)
  if (number === 8) boat(49, 2, 0.93, -0.3)
  if (number === 9) {
    boat(-29, h.length - 122, 1.36, -0.2)
    balloon(68, 51, h.length - 198, 1.01)
  }
  if ([2, 3, 5, 7, 9].includes(number)) {
    const x = number === 3 ? 9.8 : -10.6,
      z = h.length - 19
    const cart = model('Cart', x, height(h, x, z) + 0.03, z, 1.13, x > 0 ? 2.7 : 0.34)
    cart.material = equipmentMaterial('Cart', cart.geometry)
    cart.rotation.x = -Math.atan((height(h, x, z + 1) - height(h, x, z - 1)) * 0.5)
    shadow(x - 0.6, z - 0.2, 2.9, 1.35)
  }
  // Little V-shaped birds cross the valley in the distance.
  for (let i = 0; i < 5; i++) {
    const geo = new T.BufferGeometry(),
      mat = new T.MeshBasicMaterial({ color: 0x2d5060, side: T.DoubleSide })
    geo.setAttribute(
      'position',
      new T.Float32BufferAttribute([-1, 0, 0, 0, 0, 0.14, 0, 0, -0.22, 1, 0, 0], 3),
    )
    geo.setIndex([0, 1, 2, 1, 2, 3])
    const bird = new T.Mesh(geo, mat)
    scene.add(bird)
    animations.push((t) => {
      const x = ((t * 2.1 + 75) % 260) - 130 + 3 * i
      bird.position.set(
        x,
        25 + h.rise + 1.3 * Math.sin(t * 0.9 + i) - Math.abs(i - 2),
        -38 + Math.abs(i - 2) * 4,
      )
      const a = 0.37 * Math.sin(t * 4.1 + i)
      geo.attributes.position.setY(0, a)
      geo.attributes.position.setY(3, a)
      geo.attributes.position.needsUpdate = true
    })
  }
  return (t) => {
    for (const animate of animations) animate(t)
  }
}
