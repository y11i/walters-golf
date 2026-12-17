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
  const launch = launchEffects(scene, rnd)
  return (f, elapsed, reduced) => {
    launch(f, elapsed, reduced)
    const water = f?.penalty === 'Water'
    const hit = f?.impacts[0]
    const start = water ? (f.duration ?? f.dur) : hit ? eventTime(f, hit.index) : Infinity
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

// A separate burst at the club face lets landing particles run independently.
function launchEffects(scene, rnd) {
  const chips = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 60)
  chips.frustumCulled = false
  scene.add(chips)
  const bits = Array.from({ length: 60 }, () => [rnd() * Math.PI * 2, rnd(), rnd()])
  const temp = new T.Object3D(),
    color = new T.Color()
  const flock = new T.Group()
  scene.add(flock)
  const wing = new T.BufferGeometry()
  wing.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.21, 0.55, 0.08, 0.15], 3))
  const feather = new T.MeshBasicMaterial({ color: 0x244055, side: T.DoubleSide })
  for (let i = 0; i < 5; i++) {
    const bird = new T.Group()
    for (const side of [-1, 1]) {
      const m = new T.Mesh(wing, feather)
      m.scale.x = side
      bird.add(m)
    }
    flock.add(bird)
  }
  return (f, elapsed, reduced) => {
    chips.visible = flock.visible = false
    if (!f || reduced) return
    const hit = f.impacts[0]
    if (hit && f.airTime > 1500 && !f.penalty && hit.surface !== 'Green') {
      const age = (elapsed - eventTime(f, hit.index)) / 1000 + 0.27
      if (age >= 0 && age < 2.5) {
        flock.visible = true
        flock.position.copy(f.path[hit.index])
        flock.rotation.y = -f.dir
        flock.children.forEach((bird, i) => {
          const t = Math.max(0, age - i * 0.052),
            side = i % 2 ? 1 : -1
          bird.position.set(
            side * (2 + i * 0.6 + t * (4 + i)),
            0.22 + t * (4 + i * 0.47),
            -3 - i * 0.7 - t * 4,
          )
          bird.scale.setScalar(Math.min(1, t * 8, Math.max(0, (2.5 - age) * 3)))
          bird.rotation.y = -side * 0.8
          for (const m of bird.children) m.rotation.z = m.scale.x * Math.sin(t * 23 + i) * 0.95
        })
      }
    }
    const t = elapsed / 1000
    if (t < 0 || t > 0.46 || (f.putt && !f.perfect)) return
    const sand = f.surface === 'Sand'
    chips.visible = true
    chips.count = (f.putt ? 0 : sand ? 38 : 16) + (f.perfect ? 22 : 0)
    for (let i = 0; i < chips.count; i++) {
      const [a, b, c] = bits[i],
        spark = f.perfect && i < 22
      const speed = (spark ? 4 : sand ? 2.4 : 1.6) * (1 + b)
      const yaw = f.dir + (spark ? a : Math.sin(a) * 0.85)
      const size =
        (spark ? 0.045 : sand ? 0.035 : 0.05) * (1 + c) * Math.max(0, 1 - t / (spark ? 0.29 : 0.46))
      temp.position.copy(f.path[0])
      temp.position.x += Math.sin(yaw) * t * speed
      temp.position.z -= Math.cos(yaw) * t * speed
      temp.position.y += 0.06 + t * ((spark ? 5 : sand ? 4 : 3) * c + 1 - 11 * t)
      temp.rotation.set(a + t * 11, yaw, a + t * 8)
      temp.scale.set(size, size * (spark ? 2.7 : sand ? 1 : 1.6), size * 0.45)
      temp.updateMatrix()
      chips.setMatrixAt(i, temp.matrix)
      chips.setColorAt(
        i,
        color.setHex(spark ? (i % 3 ? 0xffc51a : 0xfffbd0) : sand ? 0xffdf9a : i % 3 ? 0x98cc38 : 0x755331),
      )
    }
    chips.instanceMatrix.needsUpdate = chips.instanceColor.needsUpdate = true
  }
}
