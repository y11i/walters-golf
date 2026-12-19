// One takeaway, one reversal, one contact. Rotation tracks the club while
// gravity-free acceleration on the return supplies the effort measurement.
import { chip as chipClub, isPutt } from './clubs.js'

export function phoneStroke(send) {
  let club = 0, putt = false, chip = false
  let arm = null, spent = false, releaseTimer, releaseAt
  let tick = -Infinity, last = null, stroke = null, readyAt = 0, pose = 0, sentAt = -Infinity
  let direction = 0, directionAt = -Infinity
  function preview(value, t) {
    const next = Math.round(Math.min(85, Math.max(0, value)))
    if (next === 0 ? !pose : t - sentAt < (pose === next ? 95 : 30)) return
    pose = next
    sentAt = t
    send({ backswing: pose })
  }
  function reset() {
    stroke = null
    preview(0, last)
    sentAt = -Infinity
  }
  function clearPad() {
    clearTimeout(releaseTimer)
    releaseAt = null
    arm = null
    spent = false
  }
  function cancel() {
    clearPad()
    reset()
    send({ cancel: true })
  }
  function press() {
    clearPad()
    reset()
    readyAt = 0
    arm = crypto.randomUUID()
    send({ arm })
  }
  function lift() {
    if (arm && !spent && stroke?.returning && !releaseAt) {
      releaseAt = last + 160
      releaseTimer = setTimeout(cancel, 160)
    } else cancel()
  }
  function setClub(ci) {
    if (ci === club) return
    club = ci
    putt = isPutt(ci)
    chip = ci === chipClub
    direction = readyAt = 0
    cancel()
  }
  function stance() {
    return readyAt ? 'return' : stroke ? 'swing' : 'ready'
  }
  function sample(event, t) {
    const dt = last == null ? 0 : (t - last) / 1000
    last = t
    const a = event.acceleration, r = event.rotationRate
    if (releaseAt && t > releaseAt) cancel()
    if (!Number.isFinite(a?.x) || !Number.isFinite(a?.y) || !Number.isFinite(r?.gamma)) {
      reset()
      return false
    }
    if (dt <= 0 || dt > 0.12) reset()
    if (readyAt && t >= readyAt) {
      readyAt = 0
      send({address: true})
    }
    if (t - tick >= 200) {
      tick = t
      send({ speed: Math.round(Math.abs(r.gamma)), angular: true })
    }
    if (spent || readyAt || dt <= 0 || dt > 0.12) return true

    const force = Math.hypot(a.x, a.y, a.z || 0)
    // Side-to-side swing with the phone held screen up. Either sign
    // can be the takeaway. Ignore recoil in the opposite direction.
    const rate = r.gamma
    const minArc = putt ? 3 : 12
    if (!stroke) {
      if (Math.abs(rate) < (putt ? 12 : 60) || force < (putt ? 0.9 : 1.8)) return true
      if (direction && t - directionAt < 5000 && rate * direction < 0) return true
      stroke = {
        start: t, moved: t, sign: Math.sign(rate), angle: 0, top: 0,
        returning: false, effort: 0, speed: 0, peak: 0,
      }
    }
    const s = stroke
    const v = rate * s.sign
    if (Math.abs(v) > (putt ? 15 : 40)) s.moved = t
    s.angle += v * dt
    s.top = Math.max(s.top, s.angle)
    const down = s.top - s.angle
    // Abandon a stalled preview without waiting for the phone to trace
    // its way back. Short adjustments expire sooner than a held top.
    const idleLimit = s.top < 30 ? 220 : 1450
    if ((s.angle < 0 && s.top < minArc) || t - s.moved > idleLimit || t - s.start > 2600) {
      reset()
      return true
    }
    if (s.top >= minArc && down > 2) s.returning = true
    const scale = putt ? 140 : chip ? 185 : 145
    if (s.returning) {
      s.effort += ((v < 0 ? force : 0) - s.effort) * (1 - Math.exp(-dt / 0.055))
      // Accumulate the forward impulse across frames. A curved swing
      // reaches peak rotation and peak acceleration at different times.
      s.speed = Math.max(s.speed, -v)
      if (v < 0) s.peak = Math.max(s.peak, s.effort)
      if (down >= Math.min(s.top * 0.45, 36) && t - s.start >= 170 &&
          s.speed >= (putt ? 35 : 145) && s.peak > (putt ? 4 : 6)) {
        const length = Math.min(1.15, s.top / scale)
        const effort = Math.min(1.15, Math.sqrt(s.peak / (putt ? 44 : 32)))
        const strength = Math.min(putt || chip ? 1 : 1.15, 0.7 * effort + 0.3 * length, putt ? 0.14 + length : length * 1.6)
        const metrics = { peak: s.peak, arcDegrees: s.top, strokePower: strength }
        direction = s.sign
        directionAt = t
        stroke = null
        pose = 0
        readyAt = t + (putt ? 390 : 550)
        if (arm) {
          spent = true
          send({hit: strength, token: arm, ...metrics})
        } else send({practice: strength, ...metrics})
        if (releaseAt) cancel()
        return true
      }
      if (s.angle <= 0) {
        reset()
        return true
      }
    }
    if (s.top >= minArc && t - s.start >= 100)
      preview(s.angle * 85 / scale, t)
    return true
  }
  return { sample, setClub, press, lift, cancel, stance, get pose() {return pose} }
}
