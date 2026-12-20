import { loryHead } from './lory'
import { blondeHair } from './hair'
import { equipmentMaterial, texture, wardrobe } from './materials'
import { wardrobeHats } from './hats'
import * as T from 'three'
import { models } from './models'
const V = (...a) => new T.Vector3(...a),
  up = V(0, 1, 0)
export function golfer(scene, ballMaterial) {
  const body = new T.Group(),
    fabric = wardrobe()
  scene.add(body)
  function part(name) {
    const mesh = new T.Mesh(models[name], fabric(name, models[name]))
    mesh.castShadow = true
    body.add(mesh)
    return mesh
  }
  const head = new T.Group()
  const ball = new T.Mesh(new T.SphereGeometry(0.36, 48, 32), ballMaterial)
  ball.castShadow = true
  head.add(ball)
  body.add(head)
  const polo = part('WalterPolo'),
    legs = part('WalterLegs'),
    heads = ['Wood', 'Iron', 'Putter'].map((name) => {
      const mesh = new T.Mesh(models[name], equipmentMaterial(name, models[name]))
      mesh.castShadow = true
      body.add(mesh)
      return mesh
    })
  const hand = part('WalterGrip'),
    freeHand = part('WalterGrip')
  function stick(radius, color) {
    const geo = new T.CylinderGeometry(radius, radius, 1, 12)
    geo.translate(0, 0.5, 0)
    const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.32 }))
    mesh.castShadow = true
    body.add(mesh)
    return mesh
  }
  function joint(mesh, a, b) {
    const d = b.clone().sub(a)
    mesh.position.copy(a)
    mesh.scale.y = d.length()
    mesh.quaternion.setFromUnitVectors(up, d.normalize())
  }
  const shaft = stick(0.009, 0x899394),
    grip = stick(0.017, 0x1c2323)
  const wrap = texture(128, (c) => {
    c.fillStyle = '#eee'
    c.fillRect(0, 0, 128, 128)
    for (let y = -8; y < 128; y += 8) {
      c.fillStyle = y === 112 ? '#ffc949' : '#293e40'
      c.beginPath()
      c.moveTo(0, y)
      c.lineTo(128, y + 8)
      c.lineTo(128, y + 10)
      c.lineTo(0, y + 2)
      c.fill()
    }
  })
  grip.material.color.set(0x39534f)
  grip.material.map = wrap
  shaft.material.metalness = 0.32
  // Shoes share one mesh with the trousers. Fit a plane under each sole,
  // blending back to the moving hips above the knees. Keep the bind mesh intact.
  const bind = legs.geometry.attributes.position
  legs.geometry = legs.geometry.clone()
  const posed = legs.geometry.attributes.position
  function plantFeet(setup) {
    const c = Math.cos(legs.rotation.y), s = Math.sin(legs.rotation.y)
    const ground = (x, z) => setup.turf(
      legs.position.x + c * x + s * z, legs.position.z - s * x + c * z,
    )
    const feet = [-0.193, 0.193].map(z => {
      const dx = (ground(-1.08, z) - ground(-1.44, z)) / 0.36
      const dz = (ground(-1.26, z + 0.09) - ground(-1.26, z - 0.09)) / 0.18
      const tilt = new T.Quaternion().setFromUnitVectors(up, V(-dx, 1, -dz).normalize())
      return { z, y: ground(-1.26, z), tilt }
    })
    // Rigid shoes pivot about the sole. Flex the lower leg toward the ankle
    // rather than shearing the toes down a steep bunker face.
    const v = V()
    for (let i = 0; i < bind.count; i++) {
      const x = bind.getX(i), y = bind.getY(i), z = bind.getZ(i)
      const foot = feet[Number(z > 0)]
      v.set(x + 1.26, Math.min(y, 0.17), z - foot.z).applyQuaternion(foot.tilt)
      const bend = T.MathUtils.smoothstep(y, 0.17, 0.66)
      posed.setXYZ(i,
        T.MathUtils.lerp(v.x - 1.26, x, bend),
        T.MathUtils.lerp(v.y + foot.y + Math.max(0, y - 0.17), y + setup.level, bend),
        T.MathUtils.lerp(v.z + foot.z, z, bend),
      )
    }
    posed.needsUpdate = true
  }
  const animate = (t, theta, visible, ci, liftAtTee, impact, setup) => {
    body.visible = visible
    if (!visible) return
    freeHand.visible = false
    const club = heads[ci < 3 ? 0 : ci >= 14 ? 2 : 1]
    for (const head of heads) head.visible = head === club
    shaft.visible = grip.visible = true
    const lift = 1 - Math.cos(theta),
      sweep = Math.sin(theta),
      breath = Math.sin(t * 0.002) * 0.008
    const turn = -theta * 0.53
    legs.rotation.y = turn * 0.23
    legs.position.set(
      0.135 + setup.shift + 1.407 * (Math.cos(turn * 0.23) - 1),
      0,
      -1.407 * Math.sin(turn * 0.23) - sweep * 0.05,
    )
    plantFeet(setup)
    const incline = Math.atan(setup.along), side = Math.atan(setup.across)
    // Lean from the hips, keeping the head seated on the shirt through the shoulder turn.
    polo.rotation.set(-sweep * 0.13 + incline * 0.48, turn, -0.433 + side * 0.35 + lift * 0.045, 'YZX')
    const waist = V(-1.275 + setup.shift, 0.75 + setup.level + breath * 0.5, -sweep * 0.05)
    polo.position.copy(waist).add(V(0, 0.288, 0).applyQuaternion(polo.quaternion))
    head.position.copy(polo.position).add(V(0.119, 0.598 + breath * 0.5, 0).applyQuaternion(polo.quaternion))
    // Face the ball at address and follow the shot through the finish.
    const tilt = lory?.visible ? -0.72 + lift * 0.22 : -0.36 + lift * 0.065
    head.rotation.set(0, turn * 0.4, tilt + breath)
    // Keep the grip outside the head on both arcs, including the high finish.
    const reach = Math.sign(theta) * T.MathUtils.smoothstep(Math.abs(theta), 0.54, 2.2)
    const hands = V(-0.761 - 0.185 * lift, 0.901 + 0.387 * lift, 0.707 * sweep + 0.32 * reach + 0.008)
    // Wrist hinge brings the club above the shoulder at the top of the arc.
    const hinge = theta + Math.sign(theta) * 1.17 * T.MathUtils.smoothstep(Math.abs(theta), 0.48, 1.68)
    const contact = 1 - T.MathUtils.smoothstep(Math.abs(impact), 0, 115)
    hands.y += contact * (0.01 + liftAtTee)
    // The head rotates around the hosel. Both ends of the shaft use that same transform.
    const addressZ = T.MathUtils.lerp(ci < 3 ? 0.205 : 0.154, ci < 3 ? 0.102 : 0.082, contact)
    const end = hands
      .clone()
      .add(V(0.666 * Math.cos(hinge), -0.858 * Math.cos(hinge), 1.086 * Math.sin(hinge) + addressZ - 0.008))
    // Keep the shaft connected as the golfer reaches down or chokes up.
    // The club follows the turf near impact, then swings clear of the bank.
    const low = 1 - T.MathUtils.smoothstep(Math.abs(theta), 0.12, 0.85)
    const clubGround = setup.turf(end.x + 0.105, end.z)
    hands.x += setup.shift * (1 - 0.32 * low)
    end.x += setup.shift * (1 - low)
    hands.y += setup.level - 0.32 * (setup.level - setup.turf(0, 0)) * low
    end.y += T.MathUtils.lerp(setup.level, clubGround, low)
    club.rotation.set(-hinge + incline * low, 0, side * low)
    end.y -= 0.105 * Math.sin(side * low)
    const socket = V(-0.045, 0.065, 0).applyQuaternion(club.quaternion).add(end)
    const dir = socket.clone().sub(hands).normalize()
    joint(shaft, hands, socket)
    joint(grip, hands, hands.clone().addScaledVector(dir, 0.246))
    club.position.copy(end)

    hand.position.copy(hands)
  }
  // At the cup the floating grip separates for a small celebratory wave.
  animate.finish = (t, over) => {
    const nod = Math.sin(t * 0.0035),
      cheer = over <= 0
    body.visible = freeHand.visible = true
    for (const head of heads) head.visible = false
    shaft.visible = grip.visible = false
    posed.copyArray(bind.array)
    posed.needsUpdate = true
    legs.rotation.y = 0
    legs.position.set(0, 0, 0)
    polo.position.set(-1.39, 1.047 + nod * 0.008, 0)
    polo.rotation.set(0.035 * nod, 0, -0.042)
    head.position.set(-1.362, 1.637 + nod * 0.008, 0)
    head.rotation.set(0, 0, nod * 0.042)
    hand.position.set(-1.26, 0.866 + nod * 0.011, 0.326)
    if (cheer) freeHand.position.set(-1.231, 1.49 + nod * 0.047, -0.53 + 0.095 * Math.sin(t * 0.008))
    else freeHand.position.set(-1.26, 0.866 - nod * 0.011, -0.326)
  }
  // The original polo bakes red into every vertex. Keep its folds as neutral shading.
  const colors = polo.geometry.attributes.color
  for (let i = 0; i < colors.count; i++) {
    const shade = colors.getX(i) / 0.84
    colors.setXYZ(i, shade, shade, shade)
  }
  // Both grips share the model's baked red vertex tint.
  hand.material.vertexColors = freeHand.material.vertexColors = false
  animate.shirt = (color) => {
    for (const part of [polo, hand, freeHand]) part.material.color.set(color)
  }
  const selectHat = wardrobeHats(head)
  const styles = new Map()
  let hair, lory
  animate.hat = (index, character) => {
    const isLory = character === 'lory'
    if (isLory && !lory) {
      lory = loryHead()
      lory.rotation.y = 1.19
      head.add(lory)
    }
    if (lory) lory.visible = isLory
    ball.visible = !isLory
    selectHat(isLory ? 0 : index)
    if (hair) hair.visible = false
    if (character !== 'ali') return
    const hatted = Boolean(index)
    if (!styles.has(hatted)) {
      const style = blondeHair(hatted)
      styles.set(hatted, style)
      head.add(style)
    }
    hair = styles.get(hatted)
    hair.visible = true
  }
  animate.body = body
  return animate
}
