import { eventTime } from './shotTime.js'
import * as T from 'three'
import { random, clamp } from './holes'

export function effects(scene) {
  const rnd = random(8231)
  const drops = Array.from({ length: 52 }, () => ({
    angle: rnd() * Math.PI * 2,
    lift: 3 + rnd() * 6,
    drift: 1 + rnd() * 3,
    size: 0.025 + rnd() * 0.05,
  }))
  const spray = new T.InstancedMesh(new T.SphereGeometry(1, 6, 4), new T.MeshBasicMaterial(), drops.length)
  const rings = [0, 1, 2].map(() => {
    const m = new T.Mesh(
      new T.RingGeometry(0.965, 1, 52),
      new T.MeshBasicMaterial({ color: 0xedffff, transparent: true, depthWrite: false }),
    )
    m.rotation.x = -Math.PI / 2
    scene.add(m)
    return m
  })
  spray.frustumCulled = false
  scene.add(spray)
  const temp = new T.Object3D(),
    color = new T.Color()
  return (f, elapsed) => {
    const water = f?.penalty === 'Water'
    const hit = f?.impacts[0]
    const start = water ? f.dur : hit ? eventTime(f, hit.index) : Infinity
    const age = (elapsed - start) / 1000
    const active = age >= 0 && age < (water ? 0.82 : 0.38)
    const sand = hit?.surface === 'Sand'
    spray.visible = active
    rings.forEach((m, i) => {
      const u = (age - 0.081 * i) / 0.69
      m.visible = water && u > 0 && u < 1
      if (!m.visible) return
      m.position.copy(f.end)
      m.position.y = 0.036 + i * 0.001
      m.scale.setScalar(0.34 + u * 2.65)
      m.material.opacity = 0.91 * (1 - u)
    })
    if (!active) return
    const origin = water ? f.end : f.path[hit.index],
      scale = water ? 1 : sand ? 0.46 : 0.22
    spray.count = water ? drops.length : sand ? 28 : 13
    for (let i = 0; i < spray.count; i++) {
      const { angle, lift, drift, size } = drops[i]
      const t = age / Math.sqrt(scale),
        r = t * drift * scale
      temp.position.copy(origin)
      temp.position.x += Math.sin(angle) * r
      temp.position.z += Math.cos(angle) * r
      const y = t * (lift - 11 * t) * scale
      temp.position.y += y
      temp.scale.setScalar(y < 0 ? 0 : size * scale ** 0.48 * (1 - clamp(t - 0.27, 0, 0.78)))
      temp.scale.y *= 1.8
      temp.rotation.z = 0.8 * Math.sin(angle) * t
      temp.updateMatrix()
      spray.setMatrixAt(i, temp.matrix)
      spray.setColorAt(
        i,
        color.setHex(water ? (i % 2 ? 0xd2f9ff : 0xffffff) : sand ? 0xf5d388 : i % 2 ? 0x6ca625 : 0xb1e04f),
      )
    }
    spray.instanceMatrix.needsUpdate = true
    spray.instanceColor.needsUpdate = true
  }
}
