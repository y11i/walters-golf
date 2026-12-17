import { wardrobe } from './materials'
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
  const head = new T.Mesh(new T.SphereGeometry(0.36, 48, 32), ballMaterial)
  head.castShadow = true
  body.add(head)
  const polo = part('WalterPolo'),
    legs = part('WalterLegs'),
    club = part('Iron')
  club.material = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.19,
    roughness: 0.3,
    side: T.DoubleSide,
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
  const animate = (t, theta, visible, ci, liftAtTee, impact) => {
    body.visible = visible
    if (!visible) return
    freeHand.visible = false
    shaft.visible = grip.visible = club.visible = true
    const lift = 1 - Math.cos(theta),
      sweep = Math.sin(theta),
      breath = Math.sin(t * 0.002) * 0.008
    const turn = -theta * 0.53
    legs.rotation.y = turn * 0.23
    legs.position.set(
      0.135 + 1.407 * (Math.cos(turn * 0.23) - 1),
      0,
      -1.407 * Math.sin(turn * 0.23) - sweep * 0.05,
    )
    // Lean from the hips, keeping the head seated on the shirt through the shoulder turn.
    polo.rotation.set(-sweep * 0.13, turn, -0.433 + lift * 0.045, 'YZX')
    const waist = V(-1.275, 0.75 + breath * 0.5, -sweep * 0.05)
    polo.position.copy(waist).add(V(0, 0.288, 0).applyQuaternion(polo.quaternion))
    head.position
      .copy(polo.position)
      .add(V(0.119, 0.598 + breath * 0.5, 0).applyQuaternion(polo.quaternion))
    head.rotation.set(0, turn * 0.4, -0.36 + lift * 0.065 + breath)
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
    club.rotation.x = -hinge
    const socket = V(-0.045, 0.065, 0).applyQuaternion(club.quaternion).add(end)
    const dir = socket.clone().sub(hands).normalize()
    joint(shaft, hands, socket)
    joint(grip, hands, hands.clone().addScaledVector(dir, 0.246))
    club.geometry = ci < 3 ? models.Wood : ci >= 14 ? models.Putter : models.Iron
    club.position.copy(end)

    hand.position.copy(hands)
  }
  // At the cup the floating grip separates for a small celebratory wave.
  animate.finish = (t, over) => {
    const nod = Math.sin(t * 0.0035),
      cheer = over <= 0
    body.visible = freeHand.visible = true
    shaft.visible = grip.visible = club.visible = false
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
  animate.body = body
  return animate
}
