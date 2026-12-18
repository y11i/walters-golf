import { movingSweep } from './sweep.js'
import { Euler, Quaternion, Vector3 } from 'three'
import { usesPuttStroke, isPutt, isWedge } from './clubs.js'
import { followThrough } from './followThrough.js'
import { returnArc } from './returnArc.js'
import { fullPuttDegrees, maxBackswingDegrees, maxPower } from './swing.js'
// Calibration depends on sustained forward speed, independent of detection.
export const defaults = [155, 410, 850]
export const controllerCurve = Object.freeze(defaults.map((v) => (v * 140) / 100))
// A live hit must be protected from the follow-through long enough that the
// same motion cannot produce a second hit. Practice swings are deliberately
// looser: the player should be able to rehearse again without an artificial
// dead time after the preview has been reported.
export const liveSwingLockMs = 430
export const practiceSwingLockMs = 320
const practiceRecoveryMs = 700
export const recoilQuarantineMs = 650
// Average return speed relative to the takeaway keeps tap-ins and long putts
// on the same tempo scale. Time spent paused at the top is excluded.
export function puttPower(arc, speed) {
  if (arc <= 0) return 0
  const tempo = Number.isFinite(speed) ? speed / arc : 2
  const slow = Math.max(0, (0.7 - tempo) / 0.2)
  const fast = Math.max(0, (tempo - 5.5) / 3)
  const adjustment = 0.02 * Math.max(-1, Math.min(1, fast - slow))
  return Math.min(1, Math.min(1, arc / fullPuttDegrees) * (1 + adjustment))
}
export function power(v, [a, b, c]) {
  const p =
    v < a ? (0.2 * v) / a : v < b ? 0.2 + (0.3 * (v - a)) / (b - a) : 0.5 + (0.5 * (v - b)) / (c - b)
  // Averages can land a fraction above a calibrated boundary due to roundoff.
  return Math.max(0, Math.min(maxPower, Math.round(p * 1e9) / 1e9))
}
// Map level travel into the same units as the rotational detector.
export const degreesPerMetre = maxBackswingDegrees / 0.6
// Keep sensor thresholds and packet units stable. Scale only power and pose.
export const shortWedgeMetres = 0.3
const fullTravel = 0.85 // metres
export const fullSweep = fullTravel * degreesPerMetre
const fullArc = level => level ? fullSweep : 170
const fullReturnSpeed = 2.2 // metres per second

export function phonePower({ peak, puttArc, swingArc, levelSwing }, ci) {
  if (isPutt(ci) && Number.isFinite(puttArc)) return puttPower(puttArc, peak)
  if (isPutt(ci)) return power(peak, controllerCurve)
  const rate = levelSwing ? peak / degreesPerMetre * 851 / fullReturnSpeed : peak
  const speed = Math.min(maxPower, power(rate, controllerCurve) * 1.38)
  if (!Number.isFinite(swingArc)) return speed // earlier controllers
  const length = Math.min(maxPower, Math.max(0, swingArc / fullArc(levelSwing)))
  const lengthWeight = levelSwing ? 0.75 : 0.6
  const regular = speed * (1 - lengthWeight) + length * lengthWeight
  if (!levelSwing || length >= 0.65) return regular

  // Give short shots room for a natural through-swing. Scale by takeaway
  // length and limit the effect of a quick wrist flick, then blend back to
  // the stock curve as the backswing approaches half a metre.
  const touch = 0.65 * (0.85 * length + 0.15 * Math.min(speed, length * 1.5))
  const t = Math.max(0, (length - 0.3) / 0.35)
  return touch + (regular - touch) * t * t * (3 - 2 * t)
}
// The vertical component of the screen normal is independent of compass heading.
export function screenUp(beta, gamma) {
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return null
  const rad = Math.PI / 180
  return Math.cos(beta * rad) * Math.cos(gamma * rad) >= Math.cos(50 * rad)
}

// With the screen facing up, gamma is rotation about
// the phone's long axis. Keep the arcade steering forgiving and bounded.
export function faceOffset(twist) {
  if (!Number.isFinite(twist)) return 0
  return Math.sign(twist) * Math.min(4, Math.max(0, Math.abs(twist) - 5) * 0.2)
}
const median = (a, b, c) => a + b + c - Math.max(a, b, c) - Math.min(a, b, c)
// The phone uses only gravity-free travel. Never switch input sources mid-shot.
// Keep the packet scale stable for the paired display and older saved clients.
export function phoneSensor(send) {
  const detector = sensor(send, controllerCurve, { freePractice: true })
  const frame = new Euler(0, 0, 0, 'ZXY')
  const orientation = new Quaternion()
  const acceleration = new Vector3()
  return {
    ...detector,
    // Chip uses the same low-speed detector and stroke scale as putting.
    // The selected club still determines ball flight on the host.
    setClub(ci, classic) {
      detector.setClassic(classic, ci)
      detector.setPutting(usesPuttStroke(ci, classic))
    },
    // Rotate linear acceleration into a common frame. Angles never supply power.
    orient({ alpha, beta, gamma }) {
      if (![alpha, beta, gamma].every(Number.isFinite)) return
      const rad = Math.PI / 180
      frame.set(beta * rad, gamma * rad, alpha * rad, 'ZXY')
      orientation.setFromEuler(frame)
    },
    get pose() { return detector.pose },
    sample(event, t) {
      const a = event.acceleration
      if (!Number.isFinite(a?.x) || !Number.isFinite(a?.y)) {
        detector.sample([NaN, 0, 0], t, true, null)
        return false
      }
      acceleration.set(a.x, a.y, Number.isFinite(a.z) ? a.z : 0).applyEuler(frame)
      const rate = event.rotationRate
      const spin = rate ? Math.hypot(rate.alpha, rate.beta, rate.gamma) : Infinity
      detector.sample([0, 0, 0], t, true, null, acceleration.toArray(), spin, orientation)
      return true
    },
  }
}
export function sensor(send, curve, { freePractice = false } = {}) {
  let sweep = null, sweepPose = 0, trackSweep = false, contactAt = -Infinity
  let classic = false
  let wedge = false
  function setClassic(value, ci) {
    const curved = value && !isPutt(ci)
    const shortGame = value && isWedge(ci)
    if (trackSweep === curved && classic === value && wedge === shortGame) return
    trackSweep = curved
    wedge = shortGame
    lastTakeaway = null
    classic = value
    finishMotion = null
    recoveryReady = true
    cancel()
  }
  let arm = null,
    spent = false,
    last = null,
    tick = -Infinity,
    poseTick = -Infinity,
    lastPose = 0,
    lock = 0
  let actualQuiet = 0
  let putterSelected = false,
    putting = false,
    facingUp = null,
    gyro = true,
    quiet = 0,
    history = [],
    glide = null,
    back = null,
    stroke = null,
    lastTakeaway = null,
    settleUntil = 0,
    recoverUntil = 0,
    recoveryReady = true,
    finishMotion = null,
    previousForward = null,
    addressOrientation = null
  const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0)
  const norm = (v) => Math.hypot(...v)
  const unit = (v) => v.map((x) => x / norm(v))
  function reset() {
    back = stroke = glide = null
    quiet = 0
  }
  function setPutting(value) {
    if (value === putterSelected) return
    finishMotion = null
    lastTakeaway = null
    putterSelected = value
    putting = putterSelected && gyro
    reset()
    previousForward = null
    history = []
    if (lastPose) send({ backswing: 0 })
    lastPose = 0
  }
  // A deliberate lift can arrive before the 100 ms power window fills.
  // Never commit a partial backswing, interrupted touch or disconnect.
  let liftTimer = null
  let liftDeadline = 0
  function clearLift() {
    clearTimeout(liftTimer)
    liftTimer = null
  }
  function lift() {
    // Allow the current forward stroke to reach contact after thumb-up.
    if (arm && stroke && !stroke.crossed && stroke.moving > 0) {
      if (liftTimer === null) {
        liftDeadline = last + 160
        liftTimer = setTimeout(cancel, 160)
      }
      return
    }
    if (!putting && arm && stroke?.crossed && stroke.moving >= 0.045 && stroke.peak >= 34 && stroke.distance >= stroke.required)
      finish(last)
    else if (arm && !spent && back && !putting && !completeArc(last) && lastPose)
      send({ missed: stroke ? 'Lifted before contact' : 'No return detected' })
    cancel()
  }
  function cancel() {
    sweep = null
    sweepPose = 0
    clearLift()
    arm = null
    spent = false
    reset()
    history = []
    lastPose = 0
    send({ cancel: true })
  }
  const dwell = () => facingUp === null ? 0.055 : 0.10
  const motionFloor = () => putting || wedge ? 0.4 : 0.55
  function stance() {
    if (sweepPose) return 'swing'
    if (finishMotion) return 'return'
    if (back) return 'swing'
    if (facingUp === false) return 'tilt'
    if (freePractice && !classic && !putting && !arm && last !== null) return 'ready'
    return quiet >= dwell() ? 'ready' : 'settle'
  }
  function press() {
    sweep = null
    sweepPose = 0
    clearLift()
    // A deliberate press establishes a fresh address, even mid-rehearsal.
    const atRest = classic || (stance() === 'ready' && (!freePractice || putting || actualQuiet >= dwell()))
    reset()
    if (classic) {
      contactAt = -Infinity
      finishMotion = lastTakeaway = previousForward = null
      lock = settleUntil = 0
      poseTick = -Infinity
      actualQuiet = 0
    }
    // Seed the median filter at zero so an immediate takeaway keeps its
    // first samples without importing any motion from the rehearsal.
    if (classic) {
      history = history.map(({ raw, acceleration }) => ({
        raw: raw.map(() => 0),
        acceleration: acceleration?.map(() => 0) ?? null,
      }))
    } else if (!atRest || (!putting && !history.every(h => h.acceleration))) history = []
    lastPose = 0
    spent = false
    recoverUntil = 0
    recoveryReady = true
    arm = crypto.randomUUID()
    if (atRest) quiet = dwell()
    send({ arm })
  }
  function isBackswing(arc, t) {
    if (classic && glide?.active) {
      // Ignore thumb pressure, grip adjustments and vertical phone lifts.
      const metres = arc / (putting ? fullPuttDegrees : degreesPerMetre)
      const minimum = putting || wedge ? 0.04 : 0.09
      return metres >= minimum && back.moving >= 0.1 &&
        glide.axis && Math.hypot(...glide.axis.slice(0, 2)) >= 0.4
    }
    if (putting || wedge) return arc >= 2 && back.moving >= 0.08
    if (glide?.active) return arc >= 0.075 * degreesPerMetre && back.moving >= 0.1
    const wrongWay = previousForward && t - previousForward.at < 30000 &&
      dot(previousForward.axis, back.turn) > 0.82 * arc
    return arc >= 4 && back.moving >= 0.076 && !wrongWay
  }
  // Measure displacement on the way back. Once velocity reverses, project
  // onto the axis at the top so passing address cannot flip the sign again.
  function glideRate(accel, dt, t, spin) {
    if (!accel || !accel.every(Number.isFinite)) {
      glide = null
      return 0
    }
    const strength = norm(accel)
    if (!glide) {
      if (strength < (classic ? 0.62 : motionFloor())) return 0
      glide = { speed: accel.map(() => 0), position: accel.map(() => 0),
        velocity: 0, rest: 0, start: t, active: false,
        confirmed: !!arm || putting || wedge || !Number.isFinite(spin) }
    }
    const g = glide
    // Keep the beginning of a gentle sweep, but don't animate accumulated
    // drift while the player rotates the phone back to a comfortable grip.
    if (strength >= 3 || (spin < 20 && strength >= 1.8) || (classic && t - g.start > 120 && norm(g.speed) > 0.12)) g.confirmed = true
    const before = norm(g.position)
    const axis = before ? unit(g.position) : null
    // Filtered acceleration on a resting phone can hover around 0.3–0.4
    // m/s². Otherwise residual velocity keeps lifting the preview at rest.
    if (classic && g.held) {
      if (strength < (putting || wedge ? 0.62 : 0.95)) return 0
      g.held = false
    }
    g.rest = strength < (classic ? 0.55 : motionFloor() * 0.85) ? g.rest + dt : 0
    for (let i = 0; i < accel.length; i++) g.speed[i] += accel[i] * dt
    // Low acceleration alone can mean steady travel. Zero only small
    // residual velocity at a pause, or a prolonged sensor plateau.
    // Freeze the travel estimate at a held top. Keep the measured
    // displacement indefinitely, but never integrate residual velocity.
    if (classic && !stroke && g.rest >= 0.07) {
      // The thumb press can give the phone a short impulse without a
      // corresponding stop. Do not treat the next takeaway as its return.
      const impulse = before < 0.16 && norm(g.speed) > 0.1
      if (impulse || !back || !isBackswing(norm(back.turn), t)) {
        reset()
        quiet = dwell()
        return 0
      }
      g.held = true
      g.speed.fill(0)
      g.velocity = 0
      return 0
    }
    if (g.rest > 0.12 && (norm(g.speed) < (putting ? 0.07 : 0.16) || g.rest > 0.48)) {
      g.speed.fill(0)
      g.velocity = 0
      return 0
    }
    g.velocity = norm(g.speed)
    for (let i = 0; i < accel.length; i++) g.position[i] += g.speed[i] * dt
    if (classic && !stroke && norm(g.position) > 1.35) {
      // Saturate an unusually long takeaway without cancelling the swing.
      g.position = unit(g.position).map(v => v * 1.35)
    }
    if (!g.active && t - g.start > 300) {
      glide = null
      return 0
    }
    const scale = putting ? fullPuttDegrees : degreesPerMetre
    if (stroke) return dot(g.speed, stroke.axis) * scale
    g.axis = axis
    return (norm(g.position) - before) / dt * scale
  }
  function sample(raw, t, hasGyro = true, up = null, acceleration = null, spin = Infinity, orientation = null) {
    if (!back && facingUp === null && up !== null) quiet = 0
    const previousUp = facingUp
    facingUp = up
    if (gyro !== hasGyro) {
      gyro = hasGyro
      // Linear acceleration reverses during braking, even before the top.
      putting = putterSelected && gyro
      reset()
      history = []
    }
    if (liftTimer !== null && t > liftDeadline) return cancel()
    sweepPose = 0
    track(raw, t, previousUp, acceleration, spin)
    if (liftTimer !== null) {
      if (!stroke) return cancel()
      if (stroke.crossed) return lift()
    }
    // A biased acceleration integral can keep growing after the hand returns
    // to address. Discard a stalled rehearsal once the grip has settled.
    if (!glide && orientation && spin < 35 && acceleration && norm(acceleration) < 1.15) {
      addressOrientation ??= new Quaternion()
      addressOrientation.copy(orientation)
    }
    let gripPose = null
    if (!classic && !arm && !putting && glide && orientation && Number.isFinite(spin)) {
      glide.origin ??= (addressOrientation ?? orientation).clone()
      const angle = orientation.angleTo(glide.origin) * 180 / Math.PI
      glide.maxAngle = Math.max(glide.maxAngle ?? 0, angle)
      const resting = spin < 35 && norm(acceleration) < 1.15
      if (!resting) glide.stillSince = null
      else glide.stillSince ??= t
      // Once the grip turns clearly, follow its signed rotation. Continuing
      // past address must not lift the club again on the follow-through.
      if (glide.maxAngle > 15 || (glide.active && glide.maxAngle > 8)) {
        const delta = glide.origin.clone().invert().multiply(orientation)
        const axis = new Vector3(delta.x, delta.y, delta.z)
        if (delta.w < 0) axis.negate()
        glide.turnAxis ??= axis.clone().normalize()
        const turn = 2 * Math.atan2(axis.dot(glide.turnAxis), Math.abs(delta.w)) * 180 / Math.PI
        gripPose = Math.max(0, turn - 3)
      }
      if (resting && t - glide.stillSince >= 160 && angle < glide.maxAngle * 0.55 && glide.maxAngle > 15 &&
          back && norm(back.turn) > 0.5 * degreesPerMetre) {
        reset()
        recoveryReady = false
      }
    }
    const arc = back ? norm(back.turn) : 0
    const remaining = arc - (stroke?.distance ?? 0)
    // Let the club lift visibly on shorter takeaways without boosting shot power.
    const shown = putting ? remaining : remaining * maxBackswingDegrees / (glide?.active ? fullArc(true) : 100)
    const travelPose = back && isBackswing(arc, t) ? Math.max(1, shown) : 0
    const preview = glide?.active && gripPose !== null ? gripPose : travelPose
    let pose = Math.round(Math.min(maxBackswingDegrees, preview))
    if (classic && back) {
      // Once the forward stroke is established, never lift the club again
      // on rebound samples. A fresh takeaway starts with a new back object.
      if (stroke && stroke.moving >= 0.045) back.lowering = true
      if (back.lowering) pose = Math.min(lastPose, pose)
      if (!lastPose && pose < (putting || wedge ? 3 : 6)) pose = 0
    }
    if (sweepPose) pose = Math.round(sweepPose)
    if (pose === 0 ? lastPose === 0 : t - poseTick < (pose === lastPose ? 96 : 32)) return
    lastPose = pose
    poseTick = t
    send({ backswing: pose })
  }
  function track(raw, t, previousUp, acceleration, spin) {
    const dt = last === null ? 0 : (t - last) / 1000
    last = t
    if (!raw.every(Number.isFinite) || dt > 0.12 || dt <= 0) {
      sweep = null
      if (finishMotion) endFinish()
      if (back && !putting && lastPose) send({ missed: 'Motion signal interrupted' })
      reset()
      history = []
      return
    }
    history.push({ raw, acceleration })
    if (history.length < 3) return
    const filtered = key => history[0][key].map((_, i) =>
      median(history[0][key][i], history[1][key][i], history[2][key][i]))
    let vec = filtered('raw')
    const accel = gyro && history.every(h => h.acceleration?.every(Number.isFinite)) ? filtered('acceleration') : null
    history.shift()
    actualQuiet = accel && norm(accel) < motionFloor() ? actualQuiet + dt : 0
    let speed = norm(vec)
    // Run alongside the address-based detector, including during recovery.
    // Exclude the initial follow-through impulse from the next takeaway.
    if (trackSweep && !spent && accel && t - contactAt > 650) {
      sweep ??= movingSweep()
      const previous = lastTakeaway && t - lastTakeaway.at < 15000 ? lastTakeaway : null
      const candidate = sweep(accel, dt, t, previous)
      if (candidate && !candidate.contact) {
        const scale = putting ? fullPuttDegrees : maxBackswingDegrees / fullTravel
        sweepPose = Math.min(maxBackswingDegrees, candidate.length * scale, lastPose + 0.28 * Math.min(50, t - poseTick))
      }
      if (candidate?.contact) {
        const { length, speed } = candidate
        const scale = putting ? fullPuttDegrees : degreesPerMetre
        const arc = length * scale
        const peak = speed * scale
        const metrics = putting ? { peak, puttArc: arc } : { peak, swingArc: arc, levelSwing: true }
        report(t, putting ? puttPower(arc, peak) : power(peak, curve), metrics, candidate)
        return
      }
    }
    if (finishMotion) {
      if (!accel) return endFinish()
      const { axis, advance } = finishMotion
      const resting = norm(accel) < (putting ? 0.5 : 0.85) && (!Number.isFinite(spin) || spin < 30)
      const state = advance(-dot(accel, axis), resting, dt)
      if (state.done) return endFinish()
      if (!sweepPose && t - poseTick >= 32 && (state.pose !== finishMotion.pose || t - poseTick >= 96)) {
        finishMotion.pose = state.pose
        send({ followThrough: state.pose })
        poseTick = t
      }
      return
    }
    if (spent || t < lock) return
    // Practice can start from the current grip without a new address pause.
    if (freePractice && !classic && !putting && !arm && !back) {
      quiet = dwell()
      recoveryReady = true
      settleUntil = 0
    }
    // Do not let the end of a rehearsal's follow-through become the next
    // backswing. This is separate from the shorter lock so the UI can reset
    // promptly while the detector still waits for a real address pause.
    if (!back && !recoveryReady) {
      // A steady grip allows a quicker restart even with hand tremor.
      const steady = accel && !putting && spin < 35
      if (t < recoverUntil && !steady) {
        quiet = 0
        return
      }
      const recoveryMotion = accel ? norm(accel) : speed
      const recoveryThreshold = accel ? (steady ? 1.15 : motionFloor()) : putting ? 1.5 : 14
      quiet = recoveryMotion < recoveryThreshold ? quiet + dt : 0
      if (quiet >= dwell()) recoveryReady = true
      return
    }
    // A rejected gesture must end before another can start. Otherwise
    // its return immediately drives a second backswing in free practice.
    if (classic && !back && !arm && quiet < dwell() && accel) {
      quiet = norm(accel) < 1.1 ? quiet + dt : 0
      if (quiet >= dwell()) settleUntil = 0
      return
    }
    if (t < settleUntil) {
      quiet = accel && norm(accel) < 0.45 ? quiet + dt : 0
      if (quiet >= 0.25) settleUntil = 0
      return
    }
    // The phone supplies zero rotation by design. Check linear acceleration
    // before counting a quiet setup, including after the follow-through lock.
    if (accel && !back && quiet < dwell() && norm(accel) >= motionFloor()) {
      quiet = 0
      return
    }
    if (gyro && (glide?.active || (!stroke && (back ? norm(back.turn) < 2 : quiet >= dwell())))) {
      if (glide?.active && !accel) return reset()
      const rate = glideRate(accel, dt, t, spin)
      if (glide?.confirmed && !glide.active && rate > Math.max(putting || wedge ? 4 : 15, speed * 1.4)) {
        // Choose one input before the preview starts and keep it through contact.
        glide.active = true
        back = null
        quiet = dwell()
      }
      if (glide?.active) {
        // Compare only horizontal travel. Both halves of a golf swing can
        // rise, and a new practice swing can establish either handedness.
        if (!stroke && lastTakeaway && t - lastTakeaway.at < 15000) {
          const horizontal = glide.position.slice(0, 2)
          const distance = norm(horizontal)
          if (distance >= 0.025 && dot(horizontal, lastTakeaway.axis) < -0.82 * distance) {
            reset()
            settleUntil = t + recoilQuarantineMs
            lastTakeaway = null
            if (!classic || arm) send({ missed: 'Settle, then swing back first' })
            return
          }
        }
        vec = [rate, 0, 0]
        speed = Math.abs(rate)
      }
    }
    if (t - tick >= 200) {
      tick = t
      send({ speed: accel ? Math.round(Math.abs(glide?.velocity ?? 0) * 100) / 100 : Math.round(speed) })
    }
    const startBack = () => ({
      rotation: gyro && !putting && !glide?.active ? returnArc() : null,
      checked: facingUp !== null,
      turn: vec.map((x) => x * dt),
      travel: speed * dt,
      start: t,
      rest: 0,
      moving: dt,
    })
    if (!back) {
      // Allow small hand movements while settling. Once ready, pick up
      // a slower takeaway without requiring another pause.
      const ready = quiet >= dwell()
      const threshold = putting || wedge ? (ready ? 2.5 : 10) : (ready ? (glide?.active ? 15 : 22) : 34)
      if (speed < threshold) {
        // Match tilt to the middle sample of the three-reading speed filter.
        // The newest reading may already be part of the takeaway.
        quiet = previousUp === false ? 0 : quiet + dt
        return
      }
      if (!ready) {
        quiet = 0
        return
      }
      back = startBack()
      back.rotation?.step(vec, speed, dt, t)
      return
    }
    back.rotation?.step(vec, speed, dt, t)
    // Keep the original speed and face calculation for a clean reversal.
    // A changing axis can leave that detector stalled or tracking a new
    // backswing even after the phone has rotated back through address.
    if (back.rotation?.ready(t) && (!stroke || stroke.distance < stroke.travel * 0.6 ||
        (stroke.distance < stroke.required && back.rotation.angle < 15))) {
      if (completeArc(t)) return
    }
    if (!stroke) {
      if (!classic && t - back.start > (putting ? 2600 : 3200)) {
        if (!putting && lastPose) send({ missed: 'Swing timed out' })
        reset()
        return
      }
      const still = putting || wedge ? 1.5 : glide?.active ? 9 : 14
      back.rest = speed < still ? back.rest + dt : 0
      if (!classic && back.rest > (putting ? 1.25 : glide?.active ? 1.15 : 0.85)) {
        if (!putting && lastPose) send({ missed: 'Paused too long at the top' })
        reset()
        if (facingUp === null && !accel) quiet = 0.1
        return
      }
      const arc = norm(back.turn)
      // A thumb tap or waggle often points forward before the real backswing.
      // If it was too small or brief, treat the reversal as the start of the backswing.
      const minReturn = back.checked && arc >= 30 ? 0.38 : 0.48
      if (!arc || speed < (putting || wedge ? 2 : glide?.active ? 16 : 24) || dot(back.turn, vec) > -minReturn * arc * speed) {
        if (speed >= still) {
          back.turn = back.turn.map((x, i) => x + vec[i] * dt)
          back.travel += speed * dt
          back.moving += dt
        }
        return
      }
      if (!isBackswing(arc, t)) {
        if (classic && glide?.active) return reset()
        back = startBack()
        return
      }
      const backwards = unit(back.turn)
      // Keep the return axis fixed. Rolling the wrist at the top cannot steer
      // the detector around to count a continued backswing as a strike.
      const touch = putting || (wedge && arc <= shortWedgeMetres * degreesPerMetre)
      stroke = {
        axis: glide?.active ? (glide.axis ?? unit(glide.position)) : null,
        start: t,
        minReturn,
        dir: backwards.map((v) => -v),
        samples: [],
        distance: 0,
        travel: 0,
        twist: 0,
        crossed: false,
        peak: 0,
        fall: t,
        touch,
        required: classic && glide?.active ? arc * 0.9 :
          touch ? arc * 0.85 : glide?.active ? arc * 0.55 : Math.max(5.1, Math.min(36, arc * 0.55)),
        moving: 0,
      }
    }
    const f = stroke
    const along = dot(f.dir, vec)
    if (f.touch) {
      // A putt can slow to a stop at the top. Track net travel through
      // the return, allowing a little drift around the starting position.
      f.distance += along * dt
      if (along > 1.5) f.moving += dt
      if (t - f.start > 1800) return reset()
      if (f.distance < -0.5) {
        back.turn = back.turn.map((x, i) => x + f.dir[i] * f.distance)
        stroke = null
      } else if (f.distance >= f.required && f.moving >= 0.08) {
        const puttArc = norm(back.turn)
        // Average return speed keeps the legacy peak field available.
        const peak = f.distance / ((t - f.start) / 1000 + dt)
        if (putting) report(t, puttPower(puttArc, peak), { peak, puttArc })
        else report(t, power(peak, curve), { peak, swingArc: puttArc, levelSwing: true })
      }
      return
    }
    const forwardSpeed = glide?.active ? glide.velocity * degreesPerMetre : gyro ? along : speed
    const v = along > 0 && along > Math.min(0.47, f.minReturn) * speed ? forwardSpeed : 0
    // Integrate only to the estimated return to address. Subtract the
    // roll expected from retracing the backswing, including a tilted grip.
    if (!f.crossed) {
      const remaining = norm(back.turn) - f.distance
      const step = along * dt >= remaining ? remaining / along : dt
      f.twist += (vec[2] - along * f.dir[2]) * step
      f.travel += speed * step
      f.crossed = along * dt >= remaining
    }
    f.distance += along * dt
    const returnThreshold = glide?.active ? 16 : 24
    if (v > returnThreshold) f.moving += dt
    f.samples.push({ t, v, dt })
    while (f.samples[0].t <= t - 100) f.samples.shift()
    const avg = f.samples.reduce((s, a) => s + a.v * Math.min(a.dt, (a.t - t + 100) / 1000), 0) / 0.1
    f.peak = Math.max(f.peak, avg)
    if (avg >= f.peak * 0.87) f.fall = t
    const returned = f.moving >= 0.065 && f.distance >= f.required && f.peak >= (glide?.active ? 24 : 34)
    if (!returned) {
      // A stopped partial return must not carry its distance into the next swing.
      if (glide?.active && f.moving >= 0.065 && f.distance < f.required &&
          !v && t - f.fall > 65 && glide.velocity < 0.1) return reset()
      // A little recoil at the top can reverse twice. Resume tracking the
      // original arc without disarming or requiring a second quiet period.
      if (along < -24 || t - f.start > (glide?.active ? 680 : 390) || (!v && t - f.fall > 65)) {
        back.turn = back.turn.map((x, i) => x + f.dir[i] * f.distance)
        stroke = null
      }
      return
    }
    // Once the phone passes address, capture the shot before the finish
    // can rotate away from the original axis or the player lifts a thumb.
    if (f.crossed && f.moving >= 0.1) return finish(t)
    // Allow a slightly different path back through the ball. A weak
    // reversal at the top still needs sustained travel before it can count.
    if (glide?.active && f.moving >= 0.1 && f.distance >= norm(back.turn) * 0.8) return finish(t)
    if (t - f.start < 700 && t - f.fall < 48 && along >= -20 && !(v < returnThreshold && t - f.start >= 78)) return
    finish(t)
  }
  function completeArc(t) {
    const rotation = back.rotation
    if (!rotation?.ready(t) || back.moving < 0.076) return false
    // With no verified address, a simple wrist roll is ambiguous.
    if (!back.checked && Math.hypot(back.turn[0], back.turn[1]) < 8) return false
    const peak = rotation.peak
    report(t, power(peak, curve), { peak, curved: true, swingArc: rotation.top })
    return true
  }
  function finish(t) {
    const f = stroke
    const arc = norm(back.turn)
    const alignment = Math.min(arc, f.distance) / f.travel
    // Reject mostly twisting in place, erratic takeaways and sideways
    // swipes. Leave the pad armed so a player can settle and try again.
    // A screen-up golf swing can rotate mainly about the long axis.
    // Require some cross-axis motion to distinguish it from a pure roll.
    const fullSwing = back.checked && arc >= 30
    const rollOnly = Math.abs(f.dir[2]) > 0.94 &&
      !(fullSwing && Math.hypot(back.turn[0], back.turn[1]) >= 8)
    if (gyro && (rollOnly || arc < back.travel * 0.45 || alignment < (fullSwing ? 0.45 : 0.6))) {
      if (completeArc(t)) return
      send({ retry: true })
      reset()
      return
    }
    const form = gyro ? { alignment } : {}
    if (!glide?.active && gyro && f.crossed && arc >= 12 && Math.abs(f.dir[2]) < 0.7) form.twist = f.twist
    const peak = f.peak,
      p = power(peak, curve)
    if (!glide?.active && peak >= 100 && f.distance >= 12) previousForward = { axis: f.dir, at: t }
    report(t, p, { peak, swingArc: arc, levelSwing: !!glide?.active, ...form })
  }
  function endFinish() {
    finishMotion = null
    quiet = dwell()
    poseTick = -Infinity
    send({ address: true })
  }
  function report(t, p, metrics, sweepContact) {
    if (!sweepContact && glide?.active && stroke?.axis && classic) {
      // A sideways swipe can project far enough onto the stroke axis
      // without ever coming back near the ball.
      const travel = norm(back.turn) / (putting ? fullPuttDegrees : degreesPerMetre)
      const along = dot(glide.position, stroke.axis)
      const lateral = norm(glide.position.map((v, i) => v - along * stroke.axis[i]))
      if (lateral > travel * (travel < 0.12 ? 0.35 : 0.75)) return reset()
    }
    const axis = sweepContact?.axis ?? (glide?.active ? stroke?.axis : null)
    if (axis) {
      const horizontal = axis.slice(0, 2)
      if (norm(horizontal) > 0.35) lastTakeaway = { axis: unit(horizontal), vertical: axis[2], at: t }
    }
    sweepPose = 0
    contactAt = t
    sweep = null
    if (arm) {
      spent = true
      send({ hit: p, token: arm, ...metrics })
    } else send({ practice: p, ...metrics })
    lastPose = 0
    if (classic && axis) {
      const position = sweepContact ? 0 : -dot(glide.position, axis)
      const velocity = sweepContact ? sweepContact.speed : -dot(glide.speed, axis)
      const advance = followThrough(position, velocity, putting ? 1 : fullTravel)
      finishMotion = { axis, advance }
      lock = 0
      recoveryReady = true
    } else {
      lock = t + (arm ? liveSwingLockMs : practiceSwingLockMs)
      recoverUntil = t + (arm ? liveSwingLockMs : practiceRecoveryMs)
      recoveryReady = false
    }
    reset()
  }
  return { press, lift, cancel, sample, stance, setPutting, setClassic, get pose() { return lastPose } }
}
