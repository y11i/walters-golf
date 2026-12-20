import { equipmentMaterial } from './materials'
import { effects } from './effects'
import { models, loadModels } from './models'
import * as T from 'three'
import { stance } from './stance.js'
import { golfer } from './golfer'
import { golfBallMaterial } from './golfBall'
import { landscape } from './landscape'
import { alpineSky } from './sky'
import { height, clamp, rad, holes, crestHidesPin, lie } from './holes'
import { sample, isPutt, cupRadius, cupDepth, ballRadius } from './physics'
import { teeLift } from './clubs'
import { contactMs, phoneContactMs, eventTime, playbackTime } from './shotTime.js'
import { swingAngle } from './swing'
const V = (...v) => new T.Vector3(...v)
// Opening crane shots, in yards. Start beside and above the tee line,
// facing either the green or the first decision on a longer hole.
// [side, ahead, lift, target X, target Z]
const openings = [
  [-39, 48, 24, 0, 7], // Mirror Lake
  [38, 62, 47, -21, 132], // Pine Bend
  [-39, 78, 44, 16, 155], // Phillips Park
  [32, 24, 23, 0, 0], // Lookout Point
  [-34, 68, 54, -22, 130], // Split Rock
  [47, 71, 56, 12, 260], // Glacier Run
  [-42, 55, 45, 21, 131], // Lodge Lane
  [46, 47, 26, 0, 0], // Kingfisher Isle
  [-53, 67, 50, 23, 235], // Summit Club
]

function flyIn(h, progress, camera, look) {
  const [side, ahead, lift, tx, tz] = openings[h.index ?? holes.indexOf(h)]
  const mix = 1 - T.MathUtils.smoothstep(progress, 0, 1)
  const start = V(side, height(h, 0, h.length) + lift, h.length - ahead)
  const direction = V(tx, height(h, tx, tz), tz)
    .sub(start)
    .normalize()
  // Blend directions, since the aerial target can be hundreds of yards
  // farther away than the normal aiming point. Center before descending.
  look.sub(camera.position).normalize().lerp(direction, mix)
  camera.position.x = T.MathUtils.lerp(camera.position.x, side, mix * mix)
  camera.position.y = T.MathUtils.lerp(camera.position.y, start.y, mix)
  camera.position.z = T.MathUtils.lerp(camera.position.z, start.z, mix)
  look.add(camera.position)
}

export async function course(el) {
  await loadModels()
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(1.8, devicePixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  el.appendChild(renderer.domElement)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(37, 1, 0.07, 1100)
  scene.fog = new T.FogExp2(0xbce8ff, 0.0028)
  scene.add(new T.HemisphereLight(0xfff9ee, 0xd8eeff, 1.76))
  const ballMaterial = golfBallMaterial(),
    particles = effects(scene),
    player = golfer(scene, ballMaterial),
    sky = alpineSky()
  scene.add(sky)
  const sun = new T.DirectionalLight(0xfff0cd, 2.04)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.1, far: 26 })
  sun.shadow.normalBias = 0.009
  sun.shadow.bias = -0.0003
  scene.add(sun, sun.target)
  function mesh(geo, color, options = {}) {
    const item = new T.Mesh(geo, new T.MeshStandardMaterial({ color, ...options }))
    scene.add(item)
    return item
  }
  const receiver = new T.Mesh(
    new T.PlaneGeometry(10, 10, 52, 52),
    new T.ShadowMaterial({ opacity: 0.37, color: 0x173d49, polygonOffset: true, polygonOffsetFactor: -1 }),
  )
  receiver.geometry.rotateX(-Math.PI / 2)
  receiver.receiveShadow = true
  scene.add(receiver)
  const pin = mesh(new T.CylinderGeometry(0.039, 0.043, 4, 12), 0xfff9db)
  const flag = mesh(new T.PlaneGeometry(2.13, 1.24, 18, 5), 0xf72024, {
    side: T.DoubleSide,
    emissive: 0x7a0908,
  })
  const cup = mesh(new T.CylinderGeometry(cupRadius, cupRadius, cupDepth + 0.01, 64, 1, true),
    0xb6c9be, { side: T.DoubleSide, roughness: 0.8 })
  const base = mesh(new T.CircleGeometry(cupRadius, 64), 0x486458)
  base.rotation.x = -Math.PI / 2
  const rim = mesh(new T.RingGeometry(cupRadius - 0.002, cupRadius + 0.012, 40), 0xf3ffec)
  rim.rotation.x = -Math.PI / 2
  const ball = new T.Mesh(new T.SphereGeometry(1, 26, 18), ballMaterial)
  scene.add(ball)
  ball.castShadow = true
  const clearance = 0.005
  const axis = V(),
    spinStep = new T.Quaternion(),
    lastRoll = V()
  let rollingShot = null
  const shade = mesh(new T.CircleGeometry(1, 30), 0x14350a, { transparent: true, opacity: 0.47 })
  shade.rotation.x = -Math.PI / 2
  const bag = new T.Mesh(models.GolfBag, equipmentMaterial('GolfBag', models.GolfBag))
  bag.castShadow = true
  scene.add(bag)
  bag.scale.setScalar(0.92)
  bag.rotation.y = -0.32
  const markers = []
  for (const sign of [-1, 1]) {
    for (const [y, r, col] of [
      [0.06, 0.143, 0x163b84],
      [0.105, 0.148, 0xffffff],
      [0.15, 0.145, 0x207bef],
    ]) {
      const m = mesh(new T.CylinderGeometry(r, r, 0.048, 24), col)
      m.castShadow = true
      markers.push([m, sign * 2.64, y])
    }
  }
  const post = mesh(new T.CylinderGeometry(0.023, 0.014, 0.081, 12), 0xfff8ea)
  const dots = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ color: 0xfffff1 }),
    96,
  )
  scene.add(dots)
  const trail = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ color: 0xfffdce, transparent: true, opacity: 0.72 }),
    28,
  )
  scene.add(trail)
  const tmp = new T.Object3D()
  dots.frustumCulled = trail.frustumCulled = false
  const lastEye = V(), lastFocus = V()
  let returning = false, lastShot = null, chaseY, addressMix = 0
  let active,
    terrain,
    time,
    last,
    scoutMix = 0,
    previous = 0
  const ring = mesh(new T.RingGeometry(0.93, 1, 64), 0xffed43, { emissive: 0x99701b, side: T.DoubleSide })
  ring.rotation.x = -Math.PI / 2
  function prepare(h) {
    if (terrain) {
      scene.remove(terrain)
      terrain.traverse((m) => {
        m.geometry?.dispose()
        m.material?.uniforms?.shade?.value.dispose()
        m.material?.dispose()
        if (m.isInstancedMesh) m.dispose()
      })
    }
    active = h
    terrain = new T.Group()
    scene.add(terrain)
    time = landscape(terrain, h)
    sky.material.uniforms.yaw.value = 0.29 + (h.index ?? holes.indexOf(h)) * 0.133
    sky.material.uniforms.dusk.value = h.dusk || 0
    sun.color.set(0xfff0cd).lerp(new T.Color(0xffad6d), h.dusk || 0)
    scene.fog.color.set(0xbce8ff).lerp(new T.Color(0xffd5ae), h.dusk || 0)
    const { pinX: px = 0, pinZ: pz = 0 } = h
    const ground = height(h, px, pz)
    pin.position.set(px, ground + 2, pz)
    flag.position.set(1.065, ground + 3.39, 0)
    cup.position.set(px, ground - cupDepth / 2 + 0.005, pz)
    base.position.set(px, ground - cupDepth, pz)
    rim.position.set(px, ground + 0.01, pz)
    for (const [m, x, y] of markers) m.position.set(x, height(h, x, h.length) + y, h.length - 0.17)
    bag.position.set(3.18, height(h, 3.18, h.length - 2.18), h.length - 2.18)
    last = null
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize', resize)
  return (s, t) => {
    const { h, x, z, angle, flight: f, done, ci, scout, preview, atAddress } = s
    const dt = clamp((t - previous) / 1000, 0, 0.1)
    previous = t
    addressMix = T.MathUtils.damp(addressMix, atAddress || f ? 1 : 0, 12, dt)
    scoutMix = clamp(scoutMix + dt * (scout ? 1.45 : -2.15), 0, 1)
    const fly = T.MathUtils.smoothstep(scoutMix, 0, 1)
    const changedHole = h !== active
    if (changedHole) prepare(h)
    if (lastShot && !f) returning = true
    if (f || changedHole || s.reduced || s.intro != null) returning = false
    if (f !== lastShot) chaseY = undefined
    lastShot = f
    const { pinX: px = 0, pinZ: pz = 0 } = h
    const D = Math.hypot(x - px, z - pz),
      tee = z === h.length && x === 0,
      liftAtTee = tee ? teeLift(ci) : 0,
      putt = isPutt(ci),
      ground = height(h, x, z)
    const bearing = Math.atan2(px - x, z - pz),
      a = bearing + angle * rad
    const age = t - s.swingAt
    const impact = age - (s.releasedFrom === null ? contactMs : phoneContactMs)
    player.hat(s.hat, s.character)
    player.shirt(s.shirt)
    // Practice alongside the ball, perpendicular to the shot at every bearing.
    player.body.position.set(x, ground + 0.012, z)
    player.body.rotation.y = -a
    // Limit the practice sidestep on steep banks to keep the ball within reach.
    const lieSetup = stance(h, x, z, a)
    const step = 0.46 * (1 - addressMix) / (1 + 4 * Math.abs(lieSetup.across))
    player.body.translateX(-step)
    sun.position.set(x + 7, ground + 10, z + 4)
    sun.target.position.set(x, ground, z)
    receiver.visible = !done || D === 0
    if (!last || x !== last.x || z !== last.z) {
      const v = receiver.geometry.attributes.position
      receiver.position.set(x, 0, z)
      for (let i = 0; i < v.count; i++) v.setY(i, height(h, x + v.getX(i), z + v.getZ(i)) + 0.022)
      v.needsUpdate = true
      last = { x, z }
    }
    const elapsed = f ? playbackTime(f, impact) : impact
    const u = f ? clamp(elapsed / f.dur, 0, 1) : 0,
      p = f ? sample(f, u) : V(x, ground, z)
    const air = p.y - Math.max(0, height(h, p.x, p.z)),
      follow = f && !putt ? T.MathUtils.smoothstep(u, 0.018, 0.25) : 0
    player(
      t,
      s.liveBackswing ?? s.finishAngle ?? swingAngle(age, s.power, putt, s.releasedFrom),
      !done && follow < 0.89,
      ci,
      liftAtTee,
      s.liveBackswing === null ? impact : -Infinity,
      step > 0.001 ? stance(h, x, z, a, step) : lieSetup,
    )
    particles(f, impact, s.reduced)
    post.visible = tee
    if (tee) {
      const top = liftAtTee + clearance
      post.position.set(x, ground + top * 0.5, z)
      post.scale.y = top / 0.081
    }
    const r = ballRadius + clamp(air * 0.009, 0, 0.115)
    // Roll without slipping. The axis follows each change of heading across
    // the green, and the angle depends on distance rather than frame count.
    if (f && elapsed >= f.airTime) {
      if (rollingShot !== f) {
        lastRoll.copy(f.path[f.rollAt])
        rollingShot = f
      }
      axis.set(p.z - lastRoll.z, 0, lastRoll.x - p.x)
      const travel = axis.length()
      if (travel > 0)
        ball.quaternion.premultiply(spinStep.setFromAxisAngle(axis.normalize(), travel / ballRadius))
      lastRoll.copy(p)
    } else {
      rollingShot = null
      ball.quaternion.identity()
    }
    ball.scale.setScalar(r)
    ball.position.copy(p)
    ball.position.y += r + clearance + liftAtTee * (1 - follow)
    ball.visible = !done && !(u === 1 && f?.penalty)
    shade.visible = ball.visible && Math.hypot(p.x - px, p.z - pz) > cupRadius
    shade.scale.set(r * 1.36, r, 1)
    shade.position.set(p.x - 0.01, p.y - air + 0.012, p.z)
    const yaw = bearing + rad * (angle - clamp(angle, -6, 6)) * (1 - follow) + angle * rad * follow
    const back = V(-Math.sin(yaw), 0, Math.cos(yaw))
    const portrait = innerWidth <= 600,
      narrow = Math.max(1, 0.79 / camera.aspect)
    const onHill = h.crest && Math.abs(z - h.crest) < 94
    const uneven = onHill || Math.abs(lieSetup.across) > 0.24 || Math.abs(lieSetup.along) > 0.24
    const bunker = lie(h, x, z) === 'Sand'
    const gap = (putt ? 5.3 + D * 0.28 : bunker ? 9.1 : uneven ? 8.4 : 6.86) * narrow
    const eyeHeight = tee && h.teeDrop ? 2.68 : putt ? 2.5 + D * 0.235 : ci <= 2 ? 1.95 : 2.13
    const behindBall = height(h, x + back.x * gap, z + back.z * gap)
    const up = Math.max(eyeHeight * (portrait ? 1.4 : 1), behindBall - ground + 0.65)
    // Look over the lip even when the camera itself is on lower ground.
    let lift = up
    if (bunker || uneven) {
      for (let i = 1; i < 10; i++) {
        const d = gap * i / 10
        const lip = height(h, x + back.x * d, z + back.z * d) - ground
        lift = Math.max(lift, lip * gap / d + 0.6)
      }
    }
    const frame = bunker ? 0.16 : uneven ? 0.19 : portrait ? 0.086 : innerHeight < 530 ? 0.157 : putt ? 0.176 : 0.19
    const pitch = Math.atan2(lift, gap) - frame
    camera.position.copy(V(x, ground + lift, z)).addScaledVector(back, gap)
    let look = V(x, ground + lift - Math.tan(pitch) * (gap + 10), z).addScaledVector(back, -10)
    if (follow) {
      const travel = Math.hypot(f.end.x - x, f.end.z - z),
        chase = Math.min(20, 7 + travel * 0.065) * narrow
      const zoom = 1 - 0.52 * T.MathUtils.smoothstep(u, 0.61, 1)
      const next = p.clone().addScaledVector(back, chase * zoom)
      if (!s.reduced) {
        // Sweep to the side on long drives and descend alongside the first bounce.
        const sweep =
          T.MathUtils.smoothstep(travel, 100, 220) * Math.sin(Math.PI * T.MathUtils.smoothstep(u, 0.23, 0.78))
        const landing = T.MathUtils.smoothstep(elapsed / f.airTime, 0.72, 1)
        const side = V(back.z, 0, -back.x)
        next.addScaledVector(side, chase * (sweep * 0.92 + landing * 0.32))
        next.y -= chase * zoom * landing * 0.23
      }
      next.y += chase * zoom * 0.52 + Math.min(air * 0.26, 5)
      next.y = Math.max(next.y, height(h, next.x, next.z) + 2.7)
      camera.position.lerp(next, follow)
      // The ball rises much faster than the chase camera moves away from the tee.
      // Track its height first so a high iron stays on screen through the cut.
      const track = T.MathUtils.smoothstep(elapsed - f.dur * 0.018, 0, 150)
      camera.position.y = Math.max(camera.position.y, p.y + track * up * 0.61)
      look.lerp(p.clone().addScaledVector(back, -3), track)
    }
    // Use one wide, elevated view for both a lip-out and a make. Ease into it
    // on the playback clock, so a bounce or a fast roll cannot reverse the zoom.
    if (f && !s.reduced && (f.drama || f.sink) && impact > 0) {
      const arrival = eventTime(f, f.cupAt ?? f.drama.index)
      const start = Math.max(0, arrival - 990)
      const mix = T.MathUtils.smootherstep(impact, start, Math.max(740, arrival))
      if (mix > 0) {
        const focus = V(px, height(h, px, pz), pz)
        const eye = focus.clone().addScaledVector(back, 2.45 * narrow)
          .addScaledVector(V(back.z, 0, -back.x), 1.05 * narrow)
        eye.y += 2.3 * narrow
        // Follow a miss out of frame without swinging back around the pin.
        if (!f.sink && impact > arrival) {
          const offset = p.clone().sub(focus)
          offset.multiplyScalar(T.MathUtils.smoothstep(offset.length(), 0.3, 1.6) *
            T.MathUtils.smoothstep(impact - arrival, 0, 250))
          focus.add(offset)
          eye.add(offset)
        }
        look.lerp(focus, mix)
        camera.position.lerp(eye, mix)
        if (mix > 0.35) player.body.visible = false
      }
    }
    // Center the scout camera on first contact, including wind drift.
    const introducing = s.intro != null && !done && !f
    ring.visible = fly > 0.94 && !f && !done && !putt && !introducing
    if (introducing) {
      flyIn(h, s.intro, camera, look)
    } else if (fly > 0 && putt && !done) {
      // Frame the ball and cup without aiming the camera at the predicted finish.
      const mid = V((x + px) / 2, (ground + height(h, px, pz)) / 2, (z + pz) / 2)
      const lift = Math.max(7.5, D * 2.52) * narrow
      const view = mid.clone().addScaledVector(back, lift * 0.38)
      view.y += lift
      camera.position.lerp(view, fly)
      look.lerp(mid, fly)
    } else if (fly > 0 && preview && !done) {
      const point = preview.landing,
        l = Math.hypot(point.x - x, point.z - z)
      const lift = clamp(l * 0.34, 8, 69)
      const orbit = V(-Math.sin(a), 0, Math.cos(a))
      const view = point.clone().addScaledVector(orbit, lift * 0.88)
      view.y += lift * narrow
      camera.position.lerp(view, fly)
      look.lerp(point, fly)
      ring.position.copy(point)
      ring.position.y += 0.33
      ring.scale.setScalar(clamp(lift * 0.117, 0.48, 8) * (1 + 0.045 * Math.sin(t * 0.006)))
    }
    if (done) {
      // Face the scorecard camera and keep the cup just beside the player.
      const turn = -1.13
      player.finish(t, s.over)
      player.body.rotation.y = turn
      player.body.position.set(1.4 * Math.cos(turn) - 0.84, 2.206, -1.4 * Math.sin(turn))
      sun.target.position.set(-0.84, 2.2, 0)
      sun.position.set(4.1, 10, 6)
      const offset = portrait ? 0 : Math.min(1.64, 1.4 * camera.aspect * 0.56)
      camera.position.set(-0.84 + offset, 3.53, portrait ? 4.85 : 4.26)
      look.set(-0.84 + offset, portrait ? 2.33 : 3.24, 0)
      const shift = V(px, height(h, px, pz) - 2.2, pz)
      const headroom = s.hat === 4 || s.hat === 3 ? 0.19 : 0
      camera.position.y += headroom
      look.y += headroom
      for (const obj of [player.body, sun.target, sun, camera]) obj.position.add(shift)
      look.add(shift)
      if (!s.reduced && s.over <= -2) {
        const age = Math.max(0, t - s.swingAt)
        const phase = age * 0.006
        player.body.position.y += Math.abs(Math.sin(phase)) * (s.ace ? 0.24 : 0.11)
        camera.position.x += 0.32 * Math.sin(age * 0.0016)
        const twist = 0.12 * Math.sin(phase)
        player.body.rotation.y += twist
        player.body.position.x += 1.4 * (Math.cos(turn + twist) - Math.cos(turn))
        player.body.position.z -= 1.4 * (Math.sin(turn + twist) - Math.sin(turn))
      }
    }
    // Smooth vertical bounce separately so tracking never falls behind a drive.
    if (follow && !s.reduced) {
      chaseY = T.MathUtils.damp(chaseY ?? camera.position.y, camera.position.y, 18, dt)
      camera.position.y = Math.max(chaseY, height(h, camera.position.x, camera.position.z) + 0.5)
    }
    // Keep nearby turn changes continuous. Long transfers across the course
    // use a clean cut instead of racing through trees or terrain.
    if (!changedHole && !s.reduced && !introducing && !f && !fly) {
      const distance = lastEye.distanceTo(camera.position)
      if (returning && (distance > 26 || distance < 0.01)) returning = false
      if (returning || (!done && distance < 4)) {
        const weight = Math.exp(-(returning ? 8 : 16) * dt)
        // Interpolate directions, keeping the far aim point from dominating
        // the first frame as we pull away from the much nearer cup.
        const direction = look.clone().sub(camera.position).normalize()
        const previousDirection = lastFocus.clone().sub(lastEye).normalize()
        const rotation = new T.Quaternion().setFromUnitVectors(direction, previousDirection)
        direction.applyQuaternion(new T.Quaternion().slerp(rotation, weight))
        camera.position.lerp(lastEye, weight)
        look.copy(camera.position).add(direction)
        camera.position.y = Math.max(camera.position.y, height(h, camera.position.x, camera.position.z) + 0.5)
      }
    }
    lastEye.copy(camera.position)
    lastFocus.copy(look)
    camera.lookAt(look)
    camera.updateMatrixWorld()
    sky.position.copy(camera.position)
    dots.visible = !f && !done && !introducing
    dots.count = 0
    if (dots.visible) {
      // Space dots in screen coordinates. Equal time steps would merge into
      // a solid stripe near the apex and bunch together at the end of a putt.
      const previous = V(),
        projected = V()
      const spacing = putt ? clamp(innerHeight * 0.014, 7, 16) : clamp(innerHeight * 0.019, 10, 22)
      let next = spacing,
        visible = false
      for (const point of preview.path) {
        projected.copy(point)
        projected.y += putt
          ? 0.048
          : ballRadius + clearance + liftAtTee * (1 - T.MathUtils.smoothstep(point.y - ground, 0, 1))
        projected.project(camera)
        // A high iron can leave the top of the frame. Do not draw a second
        // disconnected column where its descent re-enters the tee view.
        if (!putt && fly < 0.05 && projected.y > 1) break
        if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1 || Math.abs(projected.z) > 1) {
          visible = false
          continue
        }
        if (!visible) {
          previous.copy(projected)
          visible = true
          next = spacing
          continue
        }
        const segment = Math.hypot(
          ((projected.x - previous.x) * innerWidth) / 2,
          ((projected.y - previous.y) * innerHeight) / 2,
        )
        const descending = !putt && fly < 0.05 && projected.y < previous.y
        while (next <= segment && dots.count < dots.instanceMatrix.count) {
          tmp.position.lerpVectors(previous, projected, next / segment).unproject(camera)
          tmp.scale.setScalar(
            tmp.position.distanceTo(camera.position) * (putt ? 0.00225 : descending ? 0.00165 : 0.00255),
          )
          tmp.updateMatrix()
          dots.setMatrixAt(dots.count++, tmp.matrix)
          next += spacing
        }
        if (dots.count === dots.instanceMatrix.count) break
        next -= segment
        previous.copy(projected)
      }
      dots.instanceMatrix.needsUpdate = true
    }
    trail.visible =
      !!f && !putt && u > 0 && u < 1 && (!f.drama || impact < f.drama.start) && elapsed < f.airTime
    if (trail.visible) {
      trail.material.color.setHex(f.perfect ? 0xffbb18 : 0xfffdce)
      trail.material.opacity =
        (f.perfect ? 0.96 : 0.72) * (1 - T.MathUtils.smoothstep(elapsed / f.airTime, 0.87, 1))
      for (let i = 0; i < 28; i++) {
        tmp.position.copy(sample(f, u - i * (f.perfect ? 0.0022 : 0.00118)))
        tmp.position.y += r + clearance
        tmp.scale.setScalar((1 - i / 28) * r * (f.perfect ? 0.91 : 0.78))
        tmp.updateMatrix()
        trail.setMatrixAt(i, tmp.matrix)
      }
      trail.instanceMatrix.needsUpdate = true
    }
    const [mph, heading] = s.wind
    const pos = flag.geometry.attributes.position
    for (let i = 0; i < pos.count; i++)
      pos.setZ(i, 0.18 * Math.sin(pos.getX(i) * 3 - t * (0.003 + mph * 0.00025)) * (pos.getX(i) + 1.065))
    pos.needsUpdate = true
    flag.visible = pin.visible = !done && D > 26 && !(f && Math.hypot(p.x - px, p.z - pz) < 5)
    // Flag extends along local +X. Course bearings run clockwise from -Z.
    flag.rotation.y = (90 - heading) * rad
    flag.position.set(px + 1.065 * Math.sin(heading * rad), pin.position.y + 1.39, pz - 1.065 * Math.cos(heading * rad))
    time(t / 1000, x, z, putt && !f && !done && !introducing)
    renderer.render(scene, camera)
    const pinScreen = V(px, height(h, px, pz) + (pin.visible ? 4.2 : 0.18), pz).project(camera)
    return {
      heading: Math.atan2(look.x - camera.position.x, camera.position.z - look.z) / rad,
      behind: crestHidesPin(h, camera.position) || pinScreen.z > 1 || Math.abs(pinScreen.x) > 1 || Math.abs(pinScreen.y) > 1,
      left: (pinScreen.x + 1) * 50,
      top: (1 - pinScreen.y) * 50,
      travel: Math.hypot(p.x - x, p.z - z),
      u,
    }
  }
}
