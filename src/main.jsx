import React from 'react'
import { characterFor } from './characters.js'
import { visualSwing } from './visualSwing.js'
import { finishPose } from './followThrough.js'
import { classicPower } from './classic.js'
import { uuid, lobbyLink } from './lobbyLink'
import { createRoot } from 'react-dom/client'
import { phoneSensor } from './motion'
import {
  backswingAngle,
  maxBackswingDegrees,
  fullPuttDegrees,
  chargePower,
  meterPower,
  safePower,
  percent,
  resolveSwing,
} from './swing'
import qrcode from 'qrcode-generator'
import { holes, lie, clamp, par, holeWind, pinDistance, placePin } from './holes'
import { clubs, chip, usesPuttStroke, bag, range, roughLoss, isPutt, putter, puttYards } from './clubs'
import { HoleMap } from './map'
import { shotFeedback } from './rewards.js'
import { rewardSound, unlock, swingSound, practiceSound, finishSound, muted, toggleSound } from './audio'
import { hats, assignHats, chooseHat, canWearHat } from './hatSelection'
import { recordShot } from './records.js'
import { contactMs, phoneContactMs, directShot } from './shotTime.js'
import './style.css'
import { nextPlayer, teeOrder, strokes, winners, recordInput } from './multiplayer'
import { controllerLink } from './controllerLink'
import { MotionDebugger } from './motionDebugger'
const phonePoseTimeout = 240
let caddie, simulate, predictShot, targetPower, readGreen, shotGuide
const params = new URLSearchParams(location.search),
  phone = params.has('remote'),
  room = params.get('remote') || uuid()
const root = createRoot(document.getElementById('root'))
const score = (v) => (v === 0 ? 'E' : v > 0 ? '+' + v : '−' + Math.abs(v))
const pad = (v) => String(v).padStart(2, '0')
const yd = (v) => +v.toFixed(1) + ' yd'
const resultName = (n, par) =>
  n === 1
    ? 'Hole in one!'
    : {
        '-3': 'Albatross!',
        '-2': 'Eagle!',
        '-1': 'Birdie!',
        0: 'Par!',
        1: 'Bogey',
        2: 'Double bogey',
        3: 'Triple bogey',
      }[n - par] || n + ' strokes'
const clubMotion = visualSwing()
let swingAt = -5000,
  swingPower = 0,
  releasedFrom = null,
  liveBackswing = 0,
  finishTracker = null,
  phoneBackswing = 0,
  phonePoseAt = -Infinity,
  hi = 0,
  h = placePin(holes[0]),
  wind = holeWind(h),
  x = 0,
  z = h.length,
  angle = 0,
  n = 0,
  done = false,
  flight = null,
  level = 0,
  mark = null,
  held = 0,
  training = false,
  ci = 7,
  notice = '',
  reaction = null,
  until = 0,
  armed = false
let loadError = false,
  scout = false,
  scores = [],
  panel = phone ? '' : 'title',
  introStart = null,
  flyovers = localStorage.waltersFlyovers !== 'off',
  screen = {},
  manualPower = null,
  target = 0,
  preview = null,
  ready = false,
  best = +(localStorage.waltersBest || 0)
const teeYards = () => Math.round(pinDistance(h, 0, h.length))
let records = {}
try {
  const saved = JSON.parse(localStorage.waltersRecords)
  if (saved && typeof saved === 'object') records = saved
} catch {}
const sweetSpot = () => Math.min(1, target)
const d = () => pinDistance(h, x, z),
  surface = () => lie(h, x, z),
  cap = () => range(ci, surface())
const relative = () => scores.reduce((s, n, i) => s + n - holes[i].par, 0)
const total = () => scores.reduce((s, n) => s + n, 0)
let players = [{ name: 'Player 1', scores: [] }],
  active = 0,
  turn = 0
const links = []
const multi = () => players.length > 1
const seat = () => links[active]
let draft = null,
  pairing = -1
function snapshot() {
  return { ...players[active], x, z, n, scores, done, ci, angle }
}
function takeTurn(index) {
  active = index
  turn++
  ;({ x, z, n, scores, done, ci, angle } = players[index])
  phonePoseAt = -Infinity
  clubMotion.reset()
  liveBackswing = lastLive = 0
  swingAt = -5000
  token = ''
  select(online ? players[index].manualPower : null)
}
function update() {
  if (phone) return
  const scorecard = draft || panel === 'title' ? undefined : players.map((player, index) => {
    const { name, hat, scores, n, done, inputs } = index === active ? snapshot() : player
    return { name, hat, scores, n, done, inputs }
  })
  links.forEach((link, i) =>
    link.send({
      state: true,
      scorecard,
      turn,
      name: draft ? draft[i] || 'Player ' + (i + 1) : multi() ? players[i].name : '',
      waiting: draft
        ? 'Setting up round'
        : i !== active
          ? done
            ? 'Hole complete'
            : players[active].name + ' to play'
          : '',
      ci,
      angle,
      n,
      d: d(),
      done,
      presentation: panel === 'title' || panel === 'intro' ? panel : '',
      busy: !!flight || !!panel || !myTurn(),
      hole: hi + 1,
      cap: cap(),
      guidePower: sweetSpot(),
      carry: preview?.power === sweetSpot() ? preview.carry : undefined,
      manual: manualPower !== null,
      lie: surface(),
      lieLabel: preview?.lieLabel,
      green: surface() === 'Green',
      last: hi === 8,
    }),
  )
}
function msg(t, ms = 2000) {
  reaction = null
  notice = t
  until = performance.now() + ms
}
function save() {
  if (online) return online.send('aim', { ci, angle, manualPower })
  players[active] = snapshot()
  localStorage.waltersAlpine = JSON.stringify({ hi, wind, players, active, pin: [h.pinX, h.pinZ] })
}
function refreshGuide() {
  // A previous rehearsal's distance or hazard no longer applies after aiming or changing clubs.
  if (notice.startsWith('Practice')) until = 0
  target = manualPower ?? targetPower(h, x, z, angle, ci)
  preview = shotGuide(h, x, z, angle, ci, sweetSpot())
}
function select(power = null) {
  finishTracker = null
  manualPower = power
  level = 0
  mark = null
  refreshGuide()
}
function recommend() {
  const rec = caddie(h, x, z)
  ci = rec.ci
  angle = rec.angle
  select()
}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const shirts = ['#ef392e', '#2878ed', '#16ae59', '#ffda24']
function enterCourse(showIntro) {
  panel = showIntro && flyovers && !reducedMotion.matches ? 'intro' : ''
  introStart = null
  update()
}
function play() {
  unlock()
  if (done && hi < holes.length - 1) startHole(hi + 1)
  else if (done) openPanel('')
  else {
    save()
    enterCourse(players.every((p) => !p.n))
  }
}
function startHole(i, replay = false) {
  if (online) return online.send(replay ? 'reset' : done && !panel ? 'next' : 'restart')
  scout = false
  phonePoseAt = -Infinity
  liveBackswing = 0
  hi = i
  if (!replay) {
    h = placePin(holes[i])
    wind = holeWind(h)
  }
  x = 0
  z = h.length
  n = 0
  done = false
  panel = ''
  scores = []
  flight = null
  reaction = null
  until = 0
  swingAt = -5000
  recommend()
  players = players.map((p) => ({
    name: p.name,
    hat: !i && !replay ? undefined : p.hat,
    scores: p.scores.slice(0, i),
    inputs: p.inputs?.slice(0, i) ?? [],
    x,
    z,
    n,
    done,
    ci,
    angle,
  }))
  assignHats(players)
  takeTurn(teeOrder(players, i)[0])
  save()
  enterCourse(!replay)
}
function restore() {
  try {
    const data = JSON.parse(localStorage.waltersAlpine)
    const list = data.players ?? [{ ...data, name: 'Player 1' }]
    const index = data.active ?? 0
    if (
      !Number.isInteger(data.hi) ||
      !holes[data.hi] ||
      !Array.isArray(list) ||
      list.length > 4 ||
      !Number.isInteger(index) ||
      !list[index]
    )
      throw Error()
    for (const p of list) {
      if (p.ci === 15 || p.ci === 16) p.ci = putter
      if (
        !clubs[p.ci] ||
        typeof p.name !== 'string' ||
        typeof p.done !== 'boolean' ||
        !Array.isArray(p.scores) ||
        p.scores.length !== data.hi + Number(p.done) ||
        ![p.x, p.z, p.n, p.angle, ...p.scores].every(Number.isFinite)
      )
        throw Error()
      p.angle = clamp(Math.round(p.angle), -70, 70)
    }
    if (list[index].done && !list.every((p) => p.done)) throw Error()
    hi = data.hi
    h = placePin(holes[hi], Array.isArray(data.pin) ? data.pin : [0, 0])
    wind =
      Array.isArray(data.wind) && data.wind.length === 2 && data.wind.every(Number.isFinite)
        ? data.wind
        : holeWind(h)
    assignHats(list)
    players = list
    ensureLinks(players.length)
    if (players.some((p) => !p.done && ['Water', 'Out'].includes(lie(h, p.x, p.z)))) {
      startHole(hi, true)
      panel = 'title'
      return
    }
    for (const p of players)
      if (!p.done && !bag(lie(h, p.x, p.z)).includes(p.ci)) {
        const rec = caddie(h, p.x, p.z)
        p.ci = rec.ci
        p.angle = rec.angle
      }
    takeTurn(index)
    return
  } catch {}
  assignHats(players)
  select()
}
function openPanel(p) {
  if (flight || held || armed || !ready) return
  phonePoseAt = -Infinity
  if (online && p === 'title') return leaveLobby()
  if (p === 'bag' && !myTurn()) return
  panel = p
  if (p !== 'pair' && p !== 'setup') pairing = -1
  update()
  draw()
}
function change(k, choice) {
  if (flight || held || armed || !ready) return
  phonePoseAt = -Infinity
  if (panel === 'title' && k === 'play') return play()
  if (panel === 'intro' && k === 'skip') return openPanel('')
  if (panel) return
  if (k === 'next' && done) {
    startHole((hi + 1) % holes.length)
    return
  }
  if (k === 'reset') {
    startHole(hi, true)
    return
  }
  if (done) return
  if (k === 'camera') {
    scout = !scout
    until = 0
    return
  }
  if (!myTurn()) return
  if (k === 'distance') {
    if (!Number.isFinite(choice) || !choice) return
    const step = isPutt(ci) ? 0.005 : 0.01
    const power = clamp(sweetSpot() + choice * step, step, 1)
    if (power === target) return
    select(power)
  } else if (k === 'autoDistance') {
    select()
  } else if (k === 'pickClub') {
    if (!bag(surface()).includes(choice) || choice === ci) return
    ci = choice
    select()
  } else if (k === 'club' || k === 'prev') {
    const a = bag(surface())
    if (a.length === 1) return
    ci = a[(a.indexOf(ci) + (k === 'prev' ? -1 : 1) + a.length) % a.length]
    select()
  }
  if (typeof k === 'number' && Number.isFinite(k)) {
    // An older paired phone can still send ±0.5. Each press is one step.
    angle = clamp(angle + Math.sign(k), -70, 70)
    refreshGuide()
  }
  save()
  update()
}
function missText(degrees) {
  if (Math.abs(degrees) < 0.05) return 'On line'
  return Math.abs(degrees).toFixed(1) + '° ' + (degrees < 0 ? 'left' : 'right')
}
function strike(p, practice, motion = null, resolved = null) {
  if (!ready || done || panel || flight || !Number.isFinite(p)) return
  if (!resolved && !myTurn()) return
  if (online && !practice && !resolved) {
    if (p < 0.002) return
    pendingShot = true
    online.send('swing', { power: p, ci, angle, phone: !!motion })
    update()
    return
  }
  if (!practice) scout = false
  const { power, miss } = resolved || resolveSwing(p, ci)
  const fromPhone = !!motion
  const feedback = power > safePower ? missText(miss) : ''
  level = power
  swingAt = performance.now()
  releasedFrom = null
  if (fromPhone) releasedFrom = liveBackswing
  if (!fromPhone) releasedFrom = backswingAngle(power * (isPutt(ci) ? fullPuttDegrees : maxBackswingDegrees), isPutt(ci))
  phonePoseAt = -Infinity
  clubMotion.reset()
  liveBackswing = 0
  swingPower = Math.min(1, level)
  const windup = releasedFrom === null ? contactMs : phoneContactMs
  finishTracker = fromPhone ? finishPose(swingAt + windup, isPutt(ci), swingPower, practice) : null
  if (practice) {
    mark = level
    const trial = predictShot(h, x, z, angle + miss, ci, level)
    const distance = yd(Math.hypot(trial.end.x - x, trial.end.z - z))
    const result = trial.penalty === 'Out' ? 'Out of bounds' : trial.penalty || distance
    const readout = Math.round(100 * level) + '% · ' + result + (feedback ? ' · ' + feedback : '')
    msg('Practice · ' + readout, 3100)
    if (fromPhone) send({ rehearsal: readout })
    practiceSound(ci, level, windup)
    return
  }
  if (level < 0.002) return
  flight = simulate(h, x, z, angle + miss, ci, level, true, wind)
  flight.phone = resolved?.phone ?? fromPhone
  if (!resolved) recordInput(players[active], hi, flight.phone)
  flight.perfect = false
  flight.surface = surface()
  directShot(flight, h, reducedMotion.matches)
  flight.miss = miss
  flight.feedback = feedback
  if (fromPhone && level <= safePower && feedback) send({ feedback })
  if (level > safePower) send({ overswing: true, miss: feedback })
  flight.t = swingAt
  flight.windup = windup
  swingSound(ci, level, flight, windup)
  n++
  armed = false
  update()
}
function settle() {
  const f = flight
  flight = null
  if (f.penalty) {
    n++
  } else {
    x = f.end.x
    z = f.end.z
  }
  reaction = shotFeedback({
    flight: f,
    club: ci,
    strokes: n,
    par: h.par,
    surface: surface(),
    pinX: h.pinX,
    pinZ: h.pinZ,
  })
  reaction.penalty = !!f.penalty
  reaction.keyboard = !f.phone
  notice = ''
  until = performance.now() + 3400
  if (!multi()) {
    recordShot(records, h, hi, f, n, surface())
    localStorage.waltersRecords = JSON.stringify(records)
  }
  if (f.sink || n >= h.par + 5) {
    done = true
    scores[hi] = n
    finishSound(n - h.par, hi === 8, f.sink && n === 1)
    if (!multi() && hi === 8 && (!best || total() < best)) {
      best = total()
      localStorage.waltersBest = String(best)
    }
  } else {
    if (reaction.reward) rewardSound()
    recommend()
    if (!f.penalty && hi === 5 && d() > range(1, surface()) + 3 && d() < 352)
      reaction.detail = 'Stay left or carry the lake'
  }
  if (multi()) {
    players[active] = snapshot()
    const next = nextPlayer(players, hi, active, h)
    if (next !== -1) {
      if (f.penalty) reaction.detail = '+1 penalty · Back to previous lie'
      reaction.title =
        players[active].name +
        ' · ' +
        (done ? (f.sink ? resultName(n, h.par) : 'Stroke limit') : reaction.title)
      if (f.sink) reaction.tier = celebrationTier(n, h.par)
      // The lobby snapshot below owns the turn transition online. Applying a
      // local turn first resets the swing clock in the same frame the flight
      // disappears, which can flash the golfer/camera on contact.
      if (!online) takeTurn(next)
    }
  }
  if (online) {
    const state = queuedState
    queuedState = null
    if (state) applyGame(state, true)
    else update()
    return
  }
  save()
  update()
}
function begin(pr) {
  if (!myTurn()) return
  if (!ready || done || panel || flight || held || armed) return
  phonePoseAt = -Infinity
  if (!pr) scout = false
  finishTracker = null
  held = performance.now()
  training = pr
  until = 0
  level = 0
}
function end(cancel = false) {
  if (!held) return
  const elapsed = performance.now() - held
  held = 0
  if (!cancel && elapsed < 85 && !training && d() > 26) {
    level = mark ?? 0
    msg('Hold to build power, then release', 2250)
    return
  }
  if (!cancel) strike(chargePower(elapsed, ci, training), training)
  else level = mark ?? 0
}
let token = '',
  lastSignal = 0,
  speed = 0,
  angularSpeed = false,
  debug = false,
  enabled = false,
  err = '',
  remoteState = {},
  pickingClub = false,
  viewingScores = false,
  result = '',
  status = '',
  lastLive = 0
const motionDebugger = new MotionDebugger()
const captureMotion = import.meta.env.VITE_CAPTURE_MOTION === '1'
let captureTimer, captureDeadline, capturedSamples = 0
let motionRecording = null,
  lastOrientation = {},
  motionLabel = 'normal'
function startMotionRecording() {
  capturedSamples = 0
  motionLabel = 'normal'
  motionDebugger.start()
  if (captureMotion || import.meta.env.VITE_CAPTURE_MOTION === 'manual') {
    captureTimer = setInterval(() => saveMotionChunk(false), 3000)
    captureDeadline = setTimeout(finishMotionRecording, 120000)
  }
  motionRecording = motionDebugger.session
  draw()
}
async function finishMotionRecording() {
  clearInterval(captureTimer)
  clearTimeout(captureDeadline)
  return saveMotionChunk(true)
}
async function saveMotionChunk(final) {
  const recording = motionDebugger.stop()
  if (!recording) return
  if (!final) {
    motionDebugger.start()
    motionDebugger.session.startedAt = recording.startedAt
  }
  motionRecording = motionDebugger.session
  recording.offset = capturedSamples
  capturedSamples += recording.samples.length
  if (!recording.samples.length && !recording.events.length && !recording.labels.length) return draw()
  try {
    const response = await fetch('/debug-sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(recording),
    })
    if (!response.ok) throw Error('Save failed')
    if (final) result = 'Motion saved on Mac'
  } catch {
    result = 'Mac was unreachable; session stayed on phone'
    const blob = new Blob([JSON.stringify(recording, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'walters-golf-motion-' + recording.startedAt.replace(/[:.]/g, '-') + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  draw()
}
function labelMotion(name) {
  motionLabel = name
  motionDebugger.label(name)
  draw()
}
const controller = phoneSensor((o) => {
  if (motionRecording) motionDebugger.event({ at: performance.now(), label: motionLabel, stance: controller.stance(), ...o })
  if (o.retry) result = 'Return too far off line · Try again'
  if (o.missed) result = o.missed + ' · Try again'
  if (o.speed !== undefined) {
    angularSpeed = !!o.angular
    speed = o.speed
    lastLive = performance.now()
  }
  if (o.practice !== undefined) result = 'Practice'
  if (o.hit !== undefined) result = 'Shot'
  if (status && o.hit !== undefined) status = 'Lift to reset'
  if (seat().linked) send(o)
})
function send(o) {
  if (phone && remoteState.waiting) return
  seat().send(phone ? { ...o, turn: remoteState.turn } : o)
}
function release() {
  status = ''
  controller.cancel()
}
function ensureLinks(count) {
  while (links.length > count) links.pop().close()
  while (links.length < count)
    links.push(controllerLink(links.length ? uuid() : room, phone, onLink, receive))
}
function onLink(link) {
  link.motionEnabled = false
  if (link === seat()) {
    armed = false
    token = ''
    speed = lastLive = 0
    finishTracker?.release(performance.now())
    phonePoseAt = -Infinity
    if (phone) {
      release()
      pickingClub = false
      viewingScores = false
      remoteState = {}
      if (link.linked) send({ protocol: 3, motionEnabled: enabled })
    }
  }
  update()
}
function receive(link, o, now) {
  if (phone) {
    if (o.rehearsal) result = 'Practice · ' + o.rehearsal
    if (o.feedback) result += ' · ' + o.feedback
    if (o.overswing) result = 'Overswing · ' + o.miss
    if (o.state) {
      if (o.turn !== remoteState.turn || o.waiting !== remoteState.waiting) {
        release()
        result = ''
      }
      if (o.ci !== remoteState.ci || o.n < remoteState.n) result = ''
      if (o.busy || o.done || o.waiting || o.turn !== remoteState.turn) pickingClub = false
      controller.setClub(o.ci)
      if (!o.scorecard) viewingScores = false
      remoteState = o
    }
    return
  }
  if (o.protocol !== 3) return
  if (typeof o.motionEnabled === 'boolean') link.motionEnabled = o.motionEnabled
  if (!link.current) {
    link.current = true
    if (pairing === links.indexOf(link)) {
      pairing = -1
      if (panel === 'pair') openPanel('')
    }
  }
  if (link !== seat() || draft || !myTurn() || (multi() && o.turn !== turn)) return
  if (multi() && o.action === 'reset') return
  if (o.address || Number.isFinite(o.followThrough)) {
    if (o.address) finishTracker?.release(now)
    return
  }
  if (o.cancel) {
    armed = false
    token = ''
    phonePoseAt = -Infinity
    if (!flight && !held) level = mark ?? 0
  }
  if (o.action !== undefined && !armed) {
    change(o.action, o.action === 'distance' ? o.steps : o.ci)
    return
  }
  if (o.speed !== undefined) {
    angularSpeed = !!o.angular
    speed = o.speed
    lastLive = now
  }
  if (done || flight || held || panel || !ready) return
  if (o.retry || o.missed) msg(o.retry ? 'Return too far off line' : String(o.missed).slice(0, 40))
  // Keep a spurious pose packet from cutting a confirmed rehearsal short.
  // Pressing the pad still takes priority over any practice animation.
  if (finishTracker && o.backswing != null &&
      now - swingAt < phoneContactMs + 180) return
  if ((o.arm || o.backswing > 0)) {
    // Retire the old animation before a short rehearsal can uncover it.
    if (finishTracker) clubMotion.reset(finishTracker.sample(now) ?? 0)
    finishTracker = null
    swingAt = -5000
    if (notice.startsWith('Practice')) until = 0
  }
  if (o.arm) {
    armed = true
    token = o.arm
    phoneBackswing = level = 0
    mark = null
    releasedFrom = null
    phonePoseAt = -Infinity
    until = 0
    scout = false
  }
  if (Number.isFinite(o.backswing)) {
    const pose = ci === chip ? o.backswing * maxBackswingDegrees / fullPuttDegrees : o.backswing
    phoneBackswing = backswingAngle(pose, isPutt(ci))
    phonePoseAt = phoneBackswing ? now : -Infinity
  }
  if (!Number.isFinite(o.peak)) return
  if (Number.isFinite(o.puttArc) && !usesPuttStroke(ci)) return
  const strength = classicPower(o, ci)
  if (!armed && o.practice !== undefined) strike(strength, true, o)
  if (armed && token === o.token && o.hit !== undefined) {
    armed = false
    token = ''
    strike(strength, false, o)
  }
}
ensureLinks(1)
async function enable() {
  try {
    if (!window.DeviceMotionEvent) throw Error()
    const [motion, orientation] = await Promise.allSettled([
      DeviceMotionEvent.requestPermission?.() ?? 'granted',
      window.DeviceOrientationEvent?.requestPermission?.() ?? 'granted',
    ])
    if (motion.value !== 'granted') throw Error()
    if (orientation.value === 'granted') addEventListener('deviceorientation', (e) => {
      lastOrientation = { alpha: e.alpha, beta: e.beta, gamma: e.gamma }
      controller.orient(e)
    })
    enabled = true
    if (captureMotion && !motionRecording) startMotionRecording()
    seat().send({ motionEnabled: true })
    err = ''
    addEventListener('devicemotion', (e) => {
      if (document.hidden || viewingScores || pickingClub || remoteState.waiting || !seat().linked) return
      if (motionRecording) {
        motionDebugger.sample({
          at: performance.now(),
          label: motionLabel,
          timestamp: e.timeStamp,
          ci: remoteState.ci, busy: remoteState.busy,
          hole: remoteState.hole, shot: remoteState.n, pad: status,
          acceleration: e.acceleration
            ? { x: e.acceleration.x, y: e.acceleration.y, z: e.acceleration.z }
            : null,
          accelerationIncludingGravity: e.accelerationIncludingGravity
            ? { x: e.accelerationIncludingGravity.x, y: e.accelerationIncludingGravity.y, z: e.accelerationIncludingGravity.z }
            : null,
          rotationRate: e.rotationRate
            ? { alpha: e.rotationRate.alpha, beta: e.rotationRate.beta, gamma: e.rotationRate.gamma }
            : null,
          orientation: lastOrientation,
          stance: controller.stance(),
        })
      }
      if (remoteState.busy || remoteState.done) return
      err = controller.sample(e, e.timeStamp || performance.now()) ? '' : 'Motion travel unavailable · Check motion access'
    })
  } catch {
    err = 'Open in Safari over HTTPS and allow motion access.'
  }
}
function ClubChoices({ lie, selected, onPick }) {
  return (
    <div className="bagGrid">
      {bag(lie).map((i) => (
        <button
          key={i}
          aria-pressed={selected === i}
          className={selected === i ? 'gold' : ''}
          onClick={() => onPick(i)}
        >
          {clubs[i][0]} <small>{range(i, lie)} yd</small>
        </button>
      ))}
    </div>
  )
}
function PhoneInfo({ distance = false }) {
  const dialog = React.useRef(null)
  return (
    <>
      <button className="phoneInfoButton" aria-label="Controller instructions"
        onClick={() => dialog.current?.showModal()}>i</button>
      <dialog className="phoneInfoDialog" ref={dialog}
        onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        <div>
          <h2>{distance ? 'Distance controls' : 'Controller guide'}</h2>
          {distance ? (
            <p>Swipe up on the dial for more distance or down for less. Use + and − for small adjustments. Auto restores the suggested distance.</p>
          ) : (
            <>
              <p>Enable motion and allow access when prompted.</p>
              <p>Clear some space and hold your phone securely with the screen facing up. Swing gently to practice.</p>
              <p>Hold the pad with your thumb through impact to take a shot. Use a shorter swing for chips and putts.</p>
            </>
          )}
          <button className="gold" onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </dialog>
    </>
  )
}
function DistanceDial({ s, close }) {
  const drag = React.useRef(null)
  const adjust = (steps) => send({ action: 'distance', steps })
  return (
    <section className="remote phoneBag distanceDial">
      <div className="phoneInfoHeading"><h2>Distance</h2><PhoneInfo distance /></div>
      <p>{clubs[s.ci][0]} · {yd(s.d)} to pin</p>
      <strong>{isPutt(s.ci) ? yd(puttYards(s.guidePower)) + ' flat' :
        s.carry != null ? yd(s.carry) + ' carry' : percent(s.guidePower) + '%'}</strong>
      <small>{s.manual ? 'Manual' : 'Auto'} · {+(100 * s.guidePower).toFixed(1)}% power</small>
      <button aria-label="Increase distance" onClick={() => adjust(1)}>＋</button>
      <div className="roller" style={{backgroundPositionY: -s.guidePower * 600}}
        onPointerDown={e => {
          if (!e.isPrimary) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = e.clientY
        }}
        onPointerMove={e => {
          if (drag.current === null || !e.currentTarget.hasPointerCapture(e.pointerId)) return
          const steps = Math.trunc((drag.current - e.clientY) / 6)
          if (steps) {
            drag.current -= steps * 6
            adjust(steps)
          }
        }}
        onLostPointerCapture={() => { drag.current = null }}
      />
      <button aria-label="Decrease distance" onClick={() => adjust(-1)}>−</button>
      <nav>
        <button onClick={() => send({ action: 'autoDistance' })}>Auto</button>
        <button className="gold" onClick={close}>Done</button>
      </nav>
    </section>
  )
}
function Phone() {
  const s = remoteState,
    { linked } = seat()
  if (linked && (s.presentation === 'title' || s.waiting === 'Setting up round')) {
    return (
      <section className="remote phoneWelcome">
        <div className="phoneInfoHeading"><PhoneInfo /></div>
        <small>✓ {s.name || 'Phone'} connected</small>
        <h2>{motionRecording ? 'Recording motion' : enabled ? 'Ready to swing' : 'Use your phone as a golf club'}</h2>
        {err && <p role="alert">{err}</p>}
        {!enabled ? (
          <button className="gold" onClick={enable}>
            Enable motion
          </button>
        ) : s.waiting ? (
          <p>{s.waiting === 'Setting up round' ? 'Start the round on the big screen.' : s.waiting}</p>
        ) : (
          <button className="gold" onClick={() => send({ action: 'play' })}>
            {s.done && s.last ? 'View results' : s.hole > 1 || s.n ? 'Continue' : 'Start round'}
          </button>
        )}
      </section>
    )
  }
  if (viewingScores && s.scorecard) {
    return (
      <section className="remote phoneScores">
        <h2>Scorecard</h2>
        <p>{s.done && s.last ? 'Round complete' : 'Hole ' + s.hole + ' of 9'}</p>
        <Card roster={s.scorecard} hole={s.hole - 1} />
        <button className="gold" onClick={() => {
          viewingScores = false
          draw()
        }}>Back to controller</button>
      </section>
    )
  }
  if (pickingClub) {
    function closeBag() {
      pickingClub = false
      draw()
    }
    if (pickingClub === 'distance') return <DistanceDial s={s} close={closeBag} />
    return (
      <section className="remote phoneBag">
        <h2>Pick a club</h2>
        <p>
          {s.lie}{s.lieLabel && ' · ' + s.lieLabel} · {yd(s.d)} to the pin
        </p>
        <ClubChoices
          lie={s.lie}
          selected={s.ci}
          onPick={(ci) => {
            send({ action: 'pickClub', ci })
            closeBag()
          }}
        />
        <button onClick={closeBag}>Cancel</button>
      </section>
    )
  }
  const stance = controller.stance()
  const padTone =
    status === 'Lift to reset'
      ? 'locked'
      : status
        ? 'armed'
        : stance === 'ready'
          ? 'ready'
          : 'not-ready'
  const pad =
    status === 'Lift to reset'
      ? status
      : stance === 'tilt'
        ? 'Turn screen up'
        : stance === 'settle'
          ? 'Hold still'
          : status
            ? stance === 'ready'
              ? isPutt(s.ci)
                ? 'Ready · Putt'
                : 'Ready · Swing'
              : 'Keep holding'
            : stance === 'swing'
              ? 'Practice'
              : (stance === 'return' ? '' : 'Ready · ') + (isPutt(s.ci) ? 'Hold to putt' : 'Hold to shoot')
  return (
    <section className="remote">
      <header className="controllerHeader">
        <small>{s.name || 'Walter’s Golf'} • {linked ? 'Linked' : 'Waiting for laptop'}</small>
        <PhoneInfo />
        {s.scorecard && (
          <button disabled={!!status} onClick={() => {
            release()
            viewingScores = true
            draw()
          }}>Scorecard</button>
        )}
      </header>
      <h2>
        {s.waiting ||
          (s.presentation
            ? 'Walter’s Golf'
            : s.done
              ? s.last
                ? 'Round complete'
                : 'Hole complete'
              : s.busy
                ? 'Ball in play'
                : s.state
                  ? '#' + s.hole + ' · ' + clubs[s.ci][0] + ' · ' + yd(s.d) + ' · ' + s.angle + '°'
                  : 'Controller')}
      </h2>
      {err && <p role="alert">{err}</p>}
      {!enabled && <button onClick={enable}>Enable motion</button>}
      {(import.meta.env.DEV || captureMotion || import.meta.env.VITE_CAPTURE_MOTION === 'manual') && enabled && (
        <details className="motionRecorder">
          <summary>Motion tools</summary>
          <strong>Motion debugger</strong>
          <div className="motionLabels">
            {['normal', 'phantom', 'missed', 'weak', 'strong'].map((label) => (
              <button
                key={label}
                className={motionLabel === label ? 'selected' : ''}
                disabled={!motionRecording}
                onClick={() => labelMotion(label)}
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={motionRecording ? finishMotionRecording : startMotionRecording}>
            {motionRecording ? 'Stop recording' : 'Record motion test'}
          </button>
          <small>
            {motionRecording
              ? 'Recording · ' + (capturedSamples + motionDebugger.count) + ' samples'
              : 'Use this to capture phantom, missed, weak, and strong swings.'}
          </small>
        </details>
      )}
      {s.waiting ? (
        <p>Waiting for your turn</p>
      ) : (
        <>
          <button
            className={'pad ' + padTone + (status && (stance === 'ready' || stance === 'swing') ? ' down' : '')}
            disabled={!enabled || !linked || s.done || s.busy}
            onPointerDown={(e) => {
              if (status) return
              e.currentTarget.setPointerCapture(e.pointerId)
              result = ''
              status = 'Armed'
              if (motionRecording) motionDebugger.event({ at: performance.now(), action: 'press' })
              controller.press()
            }}
            onPointerUp={() => {
              if (motionRecording) motionDebugger.event({ at: performance.now(), action: 'lift' })
              controller.lift()
              status = ''
            }}
            onPointerCancel={() => {
              if (motionRecording) motionDebugger.event({ at: performance.now(), action: 'cancel' })
              if (status === 'Armed') {
                result = 'Touch interrupted · Try again'
                send({ missed: 'Touch interrupted' })
              }
              release()
            }}
            onLostPointerCapture={() => {
              if (status) release()
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            {enabled && linked ? pad : 'Hold to shoot'}
          </button>
          <div>
            {enabled &&
              (!lastLive || performance.now() - lastLive > 1500
                ? 'Waiting for motion data'
                : result ||
                  'Thumb off to practice')}
          </div>
          <nav className="shotControls" aria-label="Shot controls">
            <button disabled={!myTurn()} aria-label="Aim left" onClick={() => send({ action: -1 })}>
              <Icon name="left" /> Aim
            </button>
            <button
              className="phoneClub"
              aria-label="Choose club"
              disabled={!linked || s.busy || s.done || s.green || !!status || !s.state}
              onClick={() => {
                if (!s.lie) return send({ action: 'club' })
                release()
                pickingClub = true
                draw()
              }}
            >
              {clubs[s.ci]?.[0] ?? 'Club'}
              {!s.green && ' ▾'}
            </button>
            <button disabled={!myTurn()} aria-label="Aim right" onClick={() => send({ action: 1 })}>
              Aim <Icon name="right" />
            </button>
          </nav>
          <nav className="utilityControls" aria-label="Controller options">
            <button onClick={() => send({ action: 'camera' })}>View</button>
            <button disabled={!linked || s.busy || s.done || !!status || s.guidePower == null}
              onClick={() => {
                release()
                pickingClub = 'distance'
                draw()
              }}>Distance</button>
            {(!s.name || s.presentation || s.done) && (
              <button
                onClick={() =>
                  send({
                    action:
                      s.presentation === 'title'
                        ? 'play'
                        : s.presentation
                          ? 'skip'
                          : s.done
                            ? 'next'
                            : 'reset',
                  })
                }
              >
                {s.presentation === 'title'
                  ? 'Open round'
                  : s.presentation
                    ? 'Skip'
                    : s.done
                      ? s.last
                        ? 'Play again'
                        : 'Next hole'
                      : 'Replay'}
              </button>
            )}
          </nav>
        </>
      )}
    </section>
  )
}
function PairCode({ link }) {
  const [code, setCode] = React.useState(null)
  const [retry, setRetry] = React.useState(0)
  React.useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const { origin } = await (await fetch('/pair-config')).json()
        if (cancelled) return
        const url = (origin || location.origin) + '/?v=5&remote=' + link.room
        const qr = qrcode(0, 'M')
        qr.addData(url)
        qr.make()
        link.start()
        setCode({ url, svg: qr.createSvgTag(5, 20), local: !origin && location.protocol !== 'https:' })
      } catch {
        if (!cancelled) setCode({ error: true })
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [link, retry])
  if (!code) return <p>Getting your code…</p>
  if (code.error)
    return (
      <button
        onClick={() => {
          setCode(null)
          setRetry(retry + 1)
        }}
      >
        Retry pairing
      </button>
    )
  if (code.local)
    return (
      <p>
        For phone motion, open <a href="https://golf.ysc.dev">golf.ysc.dev</a> on this screen and scan the
        code there.
        {import.meta.env.DEV && (
          <>
            {' '}
            Or open the <a href="http://127.0.0.1:4173/">local phone build</a>.
          </>
        )}
      </p>
    )
  return (
    <>
      <a
        className="pairCode"
        aria-label="Controller"
        href={code.url}
        target="_blank"
        rel="noreferrer"
        dangerouslySetInnerHTML={{ __html: code.svg }}
      />
      <p>
        Scan with your phone’s camera, then tap <b>Enable motion</b>.
      </p>
    </>
  )
}
function pair(index = active) {
  if (flight || held || armed) return
  pairing = index
  if (!draft) openPanel('pair')
}
function PhoneInvite() {
  const link = seat()
  return (
    <aside className="phoneInvite">
      <div className="inviteHeading">
        <small>
          <Icon name="phone" /> {multi() ? players[active].name : 'Motion controls'}
        </small>
        <h2>
          {link.current
            ? link.motionEnabled
              ? 'Ready to swing!'
              : 'Phone connected'
            : 'Swing with your phone'}
        </h2>
      </div>
      {link.current ? (
        <p role="status">
          {link.motionEnabled
            ? 'Start on either screen. For sound, click on the big screen first.'
            : 'Tap Enable motion on your phone and allow access.'}
        </p>
      ) : (
        <PairCode key={link.room} link={link} />
      )}
    </aside>
  )
}
const hold = (pr) => ({
  onPointerDown: (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    begin(pr)
  },
  onPointerUp: () => end(),
  onPointerCancel: () => end(true),
  onLostPointerCapture: () => end(true),
})
function Icon({ name }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'phone' ? (
        <>
          <rect x="5.5" y="2" width="13" height="20" rx="2.6" />
          <path d="M11 18.8h2" />
        </>
      ) : name === 'sound' ? (
        <>
          <path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3Z" />
          {muted ? <path d="m16 10 5 5m0-5-5 5" /> : <path d="M16 8q4 4 0 8m3-11q6 7 0 14" />}
        </>
      ) : name === 'pause' ? (
        <path strokeWidth="4.5" d="M8 5v14m8-14v14" />
      ) : name === 'expand' ? (
        <path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5" />
      ) : name === 'collapse' ? (
        <path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5" />
      ) : name === 'left' || name === 'right' ? (
        <path d={name === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
      ) : (
        <path d="M6 6l12 12M18 6 6 18" />
      )}
    </svg>
  )
}
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    msg('Fullscreen unavailable')
  }
}
function FullscreenButton({ compact = false }) {
  if (!document.fullscreenEnabled) return null
  const active = !!document.fullscreenElement
  const label = active ? 'Exit fullscreen' : 'Enter fullscreen'
  return (
    <button aria-label={label} title={label + ' (F)'} aria-pressed={active} onClick={toggleFullscreen}>
      {compact ? <Icon name={active ? 'collapse' : 'expand'} /> : 'Fullscreen'}
    </button>
  )
}
function Logo() {
  return (
    <div className="logo">
      Walter’s <span>Golf</span>
    </div>
  )
}
let online = null,
  lobbyError = '',
  pendingShot = false,
  queuedState = null
const myTurn = () => !online || (online.connected && online.seats[active]?.mine && !pendingShot)
function connectLobby(code) {
  const create = !code
  if (create)
    code = Array.from(
      crypto.getRandomValues(new Uint8Array(6)),
      (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32],
    ).join('')
  lobbyError = ''
  pairing = -1
  online = lobbyLink(code, create, receiveLobby, (error) => {
    delete sessionStorage.golfLobby
    lobbyError = error
    online = null
    if (!draft || draft.length < 2) {
      sessionStorage.golfError = error
      location.reload()
    }
  })
  draw()
}
function leaveLobby() {
  delete sessionStorage.golfLobby
  online.send('leave')
  online.close()
  location.reload()
}
function receiveLobby(state) {
  if (!state) {
    pendingShot = false
    held = 0
    armed = false
    update()
    return
  }
  sessionStorage.golfLobby = online.code
  if (flight) {
    // A background tab may miss multiple turns. Catch up to the newest snapshot on landing.
    queuedState = state
    return
  }
  const { seats, game, revision, shot } = state
  if (!game) {
    const old = online.seats
    if (old.length) {
      const prior = links.splice(0)
      for (const s of seats) {
        const i = old.findIndex((p) => p.id === s.id)
        links.push(prior[i] || controllerLink(uuid(), false, onLink, receive))
        delete prior[i]
      }
      prior.forEach((link) => link.close())
    } else {
      ensureLinks(seats.length)
      // Move the phone paired on the title screen to this laptop's first seat.
      const local = seats.findIndex((s) => s.mine)
      if (local > 0) [links[0], links[local]] = [links[local], links[0]]
    }
    online.seats = seats
    draft = seats.map((s) => s.name)
    if (pairing >= 0 && seats[pairing]?.id !== old[pairing]?.id) pairing = -1
    update()
    return
  }
  online.seats = seats
  pendingShot = false
  if (shot && !draft && revision === online.revision + 1) {
    panel = ''
    held = 0
    armed = false
    ci = shot.ci
    angle = shot.angle
    refreshGuide()
    queuedState = state
    strike(shot.power, false, myTurn() && shot.phone ? {} : null, shot)
    return
  }
  applyGame(state)
}
function applyGame({ game, revision, seats }, landed = false) {
  const changed = draft || revision !== online.revision
  const opening = !!draft || hi !== game.hi
  online.seats = seats
  online.revision = revision
  if (changed) {
    draft = null
    pairing = -1
    ensureLinks(seats.length)
    held = 0
    armed = scout = false
    hi = game.hi
    if (h.index !== hi || h.pinX !== game.pin[0] || h.pinZ !== game.pin[1]) h = placePin(holes[hi], game.pin)
    wind = game.wind
    players = game.players
    takeTurn(game.active)
    panel = ''
    if (opening && !landed && !done && players.every((p) => !p.n)) enterCourse(true)
    if (!landed) {
      reaction = null
      until = 0
    }
  } else if (!myTurn()) {
    const p = game.players[active]
    if (ci !== p.ci || angle !== p.angle || manualPower !== (p.manualPower ?? null)) {
      ci = p.ci
      angle = p.angle
      select(p.manualPower)
    }
  }
  update()
}
function LobbyOptions() {
  const [code, setCode] = React.useState('')
  return (
    <div className="lobbyOptions">
      <button className="gold" onClick={() => connectLobby()}>Create lobby</button>
      <span>or join with a code</span>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (/^[A-HJ-NP-Z2-9]{6}$/.test(code)) connectLobby(code)
          else lobbyError = 'Check your code. It cannot contain I, O, 0 or 1.'
        }}
      >
        <input
          aria-label="Join code"
          placeholder="Join code"
          maxLength={6}
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
        />
        <button disabled={code.length !== 6}>Join</button>
      </form>
    </div>
  )
}
function OnlineSetup() {
  const [copied, setCopied] = React.useState('')
  const { seats, code, connected, error, send } = online
  const canStart = connected && seats.length >= 2 && seats.every((s) => s.online)
  return (
    <div className="overlay">
      <article className="setup">
        <button className="close" aria-label="Leave lobby" onClick={leaveLobby}>
          <Icon />
        </button>
        <h2>Multiplayer lobby</h2>
        {seats.length > 0 && (
          <>
            <div className="inviteCode">
              Join code <strong>{code}</strong>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(code)
                    setCopied('Copied!')
                  } catch {
                    setCopied('Select code to copy')
                  }
                  setTimeout(() => setCopied(''), 2200)
                }}
              >
                {copied || 'Copy code'}
              </button>
            </div>
            <p>Everyone can invite friends, add local players and start the round.</p>
            {seats.map((s, i) => (
              <div className="seat onlineSeat" key={s.id}>
                <b>{i + 1}</b>
                <input
                  aria-label={'Player ' + (i + 1)}
                  maxLength={14}
                  placeholder={'Player ' + (i + 1)}
                  defaultValue={s.name}
                  ref={(el) => {
                    if (el && el !== document.activeElement && el.value !== s.name) el.value = s.name
                  }}
                  onChange={(e) => send('name', { id: s.id, name: e.target.value })}
                />
                {s.mine ? (
                  <button className="gold" onClick={() => pair(i)}>
                    {links[i].current ? '✓ Linked' : 'Pair phone'}
                  </button>
                ) : (
                  <span>{s.online ? 'Remote' : 'Offline'}</span>
                )}
                {s.removable ? (
                  <button
                    aria-label={'Remove player ' + (i + 1)}
                    onClick={() => send('remove', { id: s.id })}
                  >
                    ×
                  </button>
                ) : (
                  <span />
                )}
                {pairing === i && (
                  <div className="scan">
                    <PairCode link={links[i]} />
                    <button onClick={() => (pairing = -1)}>Hide code</button>
                  </div>
                )}
              </div>
            ))}
            <div className="actions">
              {seats.length < 4 && (
                <button disabled={!connected} onClick={() => send('add')}>
                  + Add local player
                </button>
              )}
              <button className="gold" disabled={!canStart} onClick={() => send('start')}>
                Start round　→
              </button>
            </div>
          </>
        )}
        <p role="status">
          {!connected
            ? seats.length
              ? 'Reconnecting…'
              : 'Connecting…'
            : error ||
              (seats.length === 1
                ? 'Invite a friend or add a second golfer.'
                : seats.length + ' / 4 golfers · 9 holes')}
        </p>
      </article>
    </div>
  )
}

function setup(solo = false) {
  lobbyError = sessionStorage.golfError || ''
  delete sessionStorage.golfError
  draft = solo ? [multi() ? '' : players[0].name] : multi() ? players.map((p) => p.name) : ['', '']
  pairing = -1
  ensureLinks(Math.max(players.length, draft.length))
  openPanel('setup')
}
function cancelSetup() {
  if (online) return leaveLobby()
  draft = null
  pairing = -1
  ensureLinks(players.length)
  openPanel('title')
}
function startGroup() {
  unlock()
  players = draft.map((name, i) => ({ name: name.trim() || 'Player ' + (i + 1), scores: [] }))
  draft = null
  pairing = -1
  ensureLinks(players.length)
  startHole(0)
}
function Setup() {
  if (online) return <OnlineSetup />
  return (
    <div className="overlay">
      <article className="setup">
        <button className="close" aria-label="Cancel setup" onClick={cancelSetup}>
          <Icon />
        </button>
        <h2>{draft.length === 1 ? 'Solo round' : 'Multiplayer'}</h2>
        {draft.length > 1 && <>
          <LobbyOptions />
          {lobbyError && <p role="alert">{lobbyError}</p>}
          <div className="localHeading">Play on this device</div>
        </>}
        <p>
          Each player can swing with their own phone. Choose Pair phone and scan your code, or share the
          keyboard.
        </p>
        {draft.map((name, i) => (
          <div key={i} className="seat">
            <b>{i + 1}</b>
            <input
              aria-label={'Player ' + (i + 1)}
              maxLength={14}
              value={name}
              placeholder={'Player ' + (i + 1)}
              onChange={(e) => {
                draft[i] = e.target.value
                update()
                draw()
              }}
            />
            <button className={links[i].current ? 'linkedSeat' : 'gold'} onClick={() => pair(i)}>
              {links[i].current ? (links[i].motionEnabled ? '✓ Ready' : '✓ Linked') : 'Pair phone'}
            </button>
            {pairing === i && (
              <div className="scan">
                <PairCode link={links[i]} />
                <button onClick={() => (pairing = -1)}>Hide code</button>
              </div>
            )}
          </div>
        ))}
        <div className="actions">
          {draft.length < 4 && (
            <button
              onClick={() => {
                draft.push('')
                ensureLinks(Math.max(players.length, draft.length))
                update()
              }}
            >
              + Add player
            </button>
          )}
          {draft.length > 1 && (
            <button
              onClick={() => {
                draft.pop()
                pairing = -1
                ensureLinks(Math.max(players.length, draft.length))
                update()
              }}
            >
              {draft.length === 2 ? 'Play solo' : 'Remove last'}
            </button>
          )}
        </div>
        <p>
          {hi || players.some((p) => p.n) ? 'Starting replaces the saved round.' : '1–4 players · 9 holes'}
        </p>
        <button className="gold" onClick={startGroup}>
          Start round　→
        </button>
      </article>
    </div>
  )
}
function LoryPortrait() {
  return (
    <g>
      <path fill="#e2b77b" stroke="#995d44" d="M6 27 5 12Q5 9 17 15Q24 13 31 15Q43 9 43 12L42 27Q44 41 24 43Q4 41 6 27Z" />
      {[false, true].map(mirror => (
        <g key={String(mirror)} transform={mirror ? 'translate(48 0) scale(-1 1)' : undefined}>
          <path fill="#ca8762" d="M8 14L14 18 8 23Z" />
          <path fill="#bb8046" d="M16 16L21 24 20 15ZM6 27L12 30 6 30ZM7 32L13 34 8 35Z" />
          <path d="M12.5 24.6L21.5 25.4V28C21.5 32.5 12.5 32.5 12.5 28Z" fill="#afa062" stroke="#633f29" />
          <ellipse cx="17" cy="28" rx="1.7" ry="2.8" fill="#30251e" />
          <circle cx="16" cy="26.5" r="0.65" fill="white" />
          <path d="M24 32H17V34H15V38H18V40H24Z" fill="#f5d8ac" />
          <path stroke="#fff7e7" strokeLinecap="round" d="M17 35L2 33M17 37L3 39" />
        </g>
      ))}
      <path fill="#b8675c" d="M21 33H27V35H25V36H23V35H21Z" />
    </g>
  )
}

function Portrait({ hat, slot, name }) {
  const character = characterFor(name)
  if (character === 'lory') hat = 0
  return (
    <svg className="portrait" viewBox="0 0 48 52" aria-hidden="true">
      <path fill={shirts[slot]} d="M3 52Q4 35 24 35T45 52Z" />
      {character === 'lory' ? <LoryPortrait /> : <>
      <circle cx="24" cy="26" r="15" fill="white" stroke="#678996" />
      <path stroke="#c0d5db" strokeWidth="3" strokeLinecap="round" d="M15 27h0m4 5h0m6 3h0m6-3h0m4-5h0m-11 0h0" />
      </>}
      {character === 'ali' && [false, true].map((mirror) => (
        <g key={String(mirror)} transform={mirror ? 'translate(48 0) scale(-1 1)' : undefined}>
          <path fill="#aa8954" d={`M${mirror ? 21 : 27} 10C8 7 4 20 6 30S1 42 9 50L9 45Q12 50 16 49C9 37 18 35 12 24Q21 21 ${mirror ? 21 : 27} 15Z`} />
          <path fill="none" stroke="#694729" strokeOpacity="0.45" strokeWidth="2" d="M14 14Q4 20 7 32M10 27Q12 32 9 44" />
          <path fill="none" stroke="#ffe3a0" strokeOpacity="0.52" strokeWidth="2" d="M22 12Q6 14 8 28T7 43M11 22C9 29 15 31 11 41" />
        </g>
      ))}
      {hat === 1 && <g fill="#122856">
        <path d="M8 21Q9 6 24 6T40 21Z" />
        <path fill="#ffcd37" d="M8 19H40L45 23H10Z" />
        <circle cx="24" cy="13" r="3" fill="#fff4ce" />
      </g>}
      {hat === 2 && <g fill="#098777">
        <path fill="#ffedbd" d="M5 23L12 7H36L43 23Z" />
        <path d="M8 16H40L41 20H7ZM3 22H45V24H3Z" />
      </g>}
      {hat === 3 && <g fill="#d62932">
        <path d="M8 22Q8 5 24 5T40 22Z" />
        <circle cx="24" cy="5" r="5" fill="#fff" stroke="#aac0ca" />
        <path fill="#af1829" d="M7 17H41V23H7Z" />
      </g>}
      {hat === 4 && <g fill="#242238">
        <path d="M10 2H38V20H45V23H3V20H10Z" />
        <path fill="#b62548" d="M10 14H38V19H10Z" />
      </g>}
    </svg>
  )
}
function KeyboardBadge({ label = 'Keyboard shot' }) {
  return (
    <i className="inputBadge" role="img" aria-label={label} title={label}>
      <svg viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <rect x="1" y="1" width="18" height="12" rx="2" />
        <path d="M3.5 4.3h13M3.5 7.1h13" strokeDasharray="1.8 1.9" />
        <path d="M6 10h8" />
      </svg>
    </i>
  )
}
function Card({ roster = players, hole = hi }) {
  return (
    <table>
      <tbody>
        <tr>
          <th>Hole</th>
          {holes.map((v, i) => (
            <td key={i}>{i + 1}</td>
          ))}
          <th>OUT</th>
        </tr>
        <tr>
          <th>Par</th>
          {holes.map((v, i) => (
            <td key={i}>{v.par}</td>
          ))}
          <th>{par}</th>
        </tr>
        {roster.map((p, j) => (
          <tr key={j}>
            <th className="playerName">
              <span><Portrait name={p.name} hat={p.hat} slot={j} />{roster.length > 1 ? p.name : 'You'}
                {p.inputs?.some((shots) => shots?.includes('keyboard')) && <KeyboardBadge label="Keyboard used this round" />}
              </span>
            </th>
            {holes.map((v, i) => (
              <td key={i} className={p.scores[i] < v.par ? 'under' : p.scores[i] > v.par ? 'over' : ''}>
                {p.scores[i] ?? (hole === i ? p.n || '–' : '–')}
                {p.inputs?.[i]?.includes('keyboard') && <KeyboardBadge label={`Keyboard used on hole ${i + 1}`} />}
              </td>
            ))}
            <th>{strokes(p) || '–'}</th>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
function Records() {
  const feet = (v) =>
    v == null
      ? '—'
      : v === 0
        ? 'Holed'
        : v < 1 / 3
          ? Math.max(1, Math.round(v * 36)) + ' in'
          : +(v * 3).toFixed(1) + ' ft'
  return (
    <section className="records">
      <div className="eyebrow">Solo personal records</div>
      <div className="bests">
        <span>
          Fairway drive<b>{records.drive ? yd(records.drive) : '—'}</b>
        </span>
        <span>
          Longest putt<b>{feet(records.putt)}</b>
        </span>
        <span>
          Closest approach<b>{feet(records.approach)}</b>
        </span>
      </div>
      <div className="holeBests">
        Best by hole{' '}
        {holes.map((v, i) => (
          <b key={i} title={v.name}>
            {records.holes?.[i] ?? '–'}
          </b>
        ))}
      </div>
    </section>
  )
}
const celebrationTier = (shots, par) => (shots === 1 ? 3 : clamp(par - shots, 0, 2))
function Celebration({ tier }) {
  if (!tier || reducedMotion.matches) return null
  const pieces = [0, 42, 102, 180][tier]
  return (
    <div className="confetti" aria-hidden="true">
      {tier >= 2 &&
        Array.from({ length: tier === 3 ? 7 : 3 }, (_, j) => (
          <b
            key={j}
            className="firework"
            style={{
              left: 12 + ((j * 37) % 78) + '%',
              top: 15 + ((j * 17) % 44) + '%',
              animationDelay: j * 0.26 + 's',
              color: ['#ffe152', '#ff7662', '#75faff'][j % 3],
            }}
          />
        ))}
      {Array.from({ length: pieces }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 43) % 101) + '%',
            animationDelay: ((i * 17) % 33) / 38 - 0.48 + 's',
            animationDuration: 1.8 + ((i * 29) % 19) / 14 + 's',
            background: ['#ffdc23', '#5fe8ff', '#ff514a', '#80ef73', '#fff'][i % 5],
          }}
        />
      ))}
    </div>
  )
}
function Menu() {
  const { linked, latency } = seat()
  const leaders = done && multi() ? winners(players) : []
  const last = done && hi === 8
  const made = done && d() === 0
  const tier = made ? celebrationTier(n, h.par) : 0
  return (
    <div className={done ? 'overlay finished' : 'overlay'}>
      <Celebration tier={tier} />
      <article className={panel === 'menu' ? 'scoreMenu' : undefined}>
        {panel && (
          <button className="close" aria-label="Close" onClick={() => openPanel('')}>
            <Icon />
          </button>
        )}
        {panel === 'pair' ? (
          <>
            <h2>Pair {multi() ? players[active].name + '’s phone' : 'your phone'}</h2>
            <PairCode link={seat()} />
          </>
        ) : panel === 'bag' ? (
          <>
            <h2>Pick a club</h2>
            <p>
              {surface()} · {yd(d())} to the pin
            </p>
            <ClubChoices
              lie={surface()}
              selected={ci}
              onPick={(i) => {
                ci = i
                select()
                save()
                openPanel('')
              }}
            />
          </>
        ) : panel === 'reset' || panel === 'restart' ? (
          <>
            <h2>{panel === 'reset' ? 'Replay this hole?' : 'Start a new round?'}</h2>
            <p>
              {panel === 'reset'
                ? 'All strokes on this hole will be cleared.'
                : 'This will clear the current scorecard.'}
            </p>
            <button onClick={() => openPanel('menu')}>Cancel</button>{' '}
            <button className="gold" onClick={() => startHole(panel === 'reset' ? hi : 0, panel === 'reset')}>
              Start
            </button>
          </>
        ) : panel === 'guide' ? (
          <>
            <h2>
              {pad(hi + 1)} · {h.name}
            </h2>
            <p>
              Par {h.par} · {teeYards()} yards
            </p>
            <HoleMap {...{ h, x, z, preview, players, active }} onOpen={() => openPanel('')} />
            <p>{h.hint}</p>
            <button
              onClick={() => {
                openPanel('')
                change('camera')
              }}
            >
              {scout ? 'Tee view' : 'Scout view'}　 C
            </button>{' '}
            <button className="gold" onClick={() => openPanel('')}>
              Back to play
            </button>
          </>
        ) : panel === 'menu' ? (
          <>
            <h2>Scorecard</h2>
            {online && <p>{online.connected ? 'Lobby ' + online.code : 'Reconnecting…'}</p>}
            <p>
              Hole {hi + 1} of 9　 •　 Par {par}　 •　 {score(relative())}
            </p>
            <Card />
            <details className="locker">
              <summary>{canWearHat(players[active]) ? 'Hats & personal records' : 'Personal records'}</summary>
              <Records />
              {canWearHat(players[active]) && <>
                {multi() && <p>{players[active].name} · Pick a taken hat to swap with its owner.</p>}
                <div className="hatPicker" role="group" aria-label="Walter’s hat">
                  {hats.map((name, i) => (
                    <button
                      key={name}
                      disabled={!myTurn()}
                      aria-pressed={players[active].hat === i}
                      onClick={() => {
                        if (online) return online.send('hat', { hat: i })
                        chooseHat(players, active, i)
                        save()
                      }}
                    >
                      {name}
                      {multi() && <small>{players.find((p) => canWearHat(p) && p.hat === i)?.name || 'Available'}</small>}
                    </button>
                  ))}
                </div>
              </>}
            </details>
            <p>
              {isPutt(ci) ? 'The arrow points downhill. Aim a little uphill to allow for the break.' : h.hint}
            </p>
            <div className="instructions">
              Start screen up. Swing back and through smoothly. Use a short backswing for touch and a quicker return for power. Practice freely or hold the pad to shoot. Practice estimates assume calm air. The dotted line shows calm-air flight or the first few feet of a putt. Hold P to practice or Space to shoot, then release.
            </div>
            <div className="instructions">
              Scroll for distance · R for auto · ← → aim　 •　 ↑ ↓ clubs　 •　 C scout　 •　 M sound　 •　 Esc menu
            </div>
            <div className="actions">
              <button onClick={() => openPanel('title')}>{online ? 'Leave round' : 'Title screen'}</button>
              <button onClick={() => openPanel('reset')}>Replay hole</button>
              <button onClick={() => openPanel('restart')}>New round</button>
              <button className="gold" onClick={() => openPanel('')}>
                Resume
              </button>
            </div>
            <button className="stats" onClick={() => (debug = !debug)}>
              {debug
                ? linked
                  ? lastLive && performance.now() - lastLive < 1500
                    ? speed + (angularSpeed ? ' °/s · ' : ' m/s · ') + latency + ' ms'
                    : 'No motion samples'
                  : 'No phone linked'
                : 'Motion stats'}
            </button>
          </>
        ) : (
          <>
            <div className="eyebrow">{last ? 'Final score' : pad(hi + 1) + '  /  09　 ' + h.name}</div>
            <h2>
              {multi()
                ? last
                  ? leaders.length === 1
                    ? leaders[0] + ' wins!'
                    : 'Tie · ' + leaders.join(' & ')
                  : 'Hole complete'
                : last
                  ? total() + ' strokes  (' + score(relative()) + ')'
                  : d() === 0
                    ? resultName(n, h.par)
                    : 'Stroke limit'}
            </h2>
            {reaction?.keyboard && <div className="eyebrow">Last shot <KeyboardBadge /></div>}
            {made && reaction && !multi() && (
              <div className="madeShot">
                {reaction.title} · {reaction.detail}
              </div>
            )}
            <p>
              {multi()
                ? last
                  ? Math.min(...players.map(strokes)) + ' strokes'
                  : 'Next on the tee · ' + players[teeOrder(players, hi + 1)[0]].name
                : last
                  ? 'Personal best · ' + best + ' strokes'
                  : n + ' strokes　 •　 Par ' + h.par + '　 •　 Round ' + score(relative())}
            </p>
            <Card />
            {last && !multi() && <Records />}
            {!last && (
              <p>
                Up next　 <b>{holes[hi + 1].name}</b>　·　Par {holes[hi + 1].par}　·　~{holes[hi + 1].length}{' '}
                yd
              </p>
            )}
            <button onClick={() => openPanel('title')}>{online ? 'Leave round' : 'Title screen'}</button>{' '}
            <button className="gold advance" onClick={() => change('next')}>
              {last ? 'Play again' : 'Next hole'}　▶
            </button>
          </>
        )}
      </article>
    </div>
  )
}
function Wind() {
  const yaw = screen.heading ?? 0
  const slope = isPutt(ci) ? readGreen(h, x, z) : null
  const direction = (slope ? slope.downhill : wind[1]) - yaw
  return (
    <div className="wind" title={slope ? 'Arrow points downhill' : 'Arrow shows wind direction'}>
      <svg viewBox="0 0 80 80">
        <defs>
          <radialGradient id="dial">
            <stop stopColor="#214555" />
            <stop offset=".78" stopColor="#193b4e" />
            <stop offset="1" stopColor="#112f40" />
          </radialGradient>
        </defs>
        <circle cx="40" cy="40" r="37" fill="url(#dial)" stroke="white" strokeWidth="1.5" />
        {Array.from({ length: 16 }, (_, i) => (
          <path
            key={i}
            d={'M40 7v' + (i % 4 ? 4 : 8)}
            transform={`rotate(${i * 22.5} 40 40)`}
            stroke="white"
            strokeWidth={i % 4 ? 1.5 : 3}
          />
        ))}
        <g transform={`rotate(${direction} 40 40)`}>
          <path
            d="M40 12 55 40 46 36 46 63H34V36L25 40Z"
            fill="#eafcff"
            stroke="#fff"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M40 17 40 60H36V33L29 36Z" fill="#74dbdf" />
        </g>
      </svg>
      <div>
        <small>{slope ? 'SLOPE' : 'WIND'}</small>
        <strong>
          {slope ? slope.percent.toFixed(1) : wind[0]} <em>{slope ? '%' : 'mph'}</em>
        </strong>
      </div>
    </div>
  )
}
// The address camera only sees the start of a high shot. Keep the side view
// on a fixed club scale so a half swing never fills the full diagram.
const FlightProfile = React.memo(function FlightProfile({ guide, rangeYd }) {
  const { path, power, carry } = guide
  const origin = path[0]
  const arc = Array.from({ length: 41 }, (_, i) => {
    const v = path[Math.round(((path.length - 1) * i) / 40)]
    return [Math.hypot(v.x - origin.x, v.z - origin.z), v.y - origin.y]
  })
  // Leave room below the tee line on elevated approaches.
  const drop = -Math.min(...arc.map(([, y]) => y))
  const rise = Math.max(...arc.map(([, y]) => y))
  const scale = Math.min(156 / Math.max(rangeYd * 1.2, ...arc.map(([x]) => x)), 49 / (rise + drop))
  const baseline = Math.min(49, 54 - drop * scale)
  const points = arc.map(([x, y]) => [5 + x * scale, baseline - y * scale])
  const [cx, cy] = points.at(-1)
  return (
    <div className="flightProfile">
      <div>
        <strong>{Math.round(power * 100)}%</strong>
        <span>{yd(carry)} carry</span>
      </div>
      <svg viewBox="0 0 166 59" aria-hidden="true">
        <path
          d={`M5 ${baseline}H161 M${5 + rangeYd * scale} ${baseline - 4}v8`}
          stroke="#caeaf678"
          strokeWidth="1"
        />
        <polyline
          points={points.join(' ')}
          fill="none"
          stroke="white"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray=".1 5.4"
        />
        <circle cx="5" cy={baseline} r="3" fill="white" />
        <circle cx={cx} cy={cy} r="3.8" stroke="#173847" fill="#ffdc59" />
      </svg>
    </div>
  )
})
function Opening() {
  const next = done && hi < holes.length - 1
  const savedRound = done || hi > 0 || n > 0 || multi()
  const label = next ? 'Next hole' : done ? 'View results' : 'Continue'
  if (panel === 'intro')
    return (
      <button className="flyover" onClick={() => openPanel('')} aria-label="Skip flyover">
        <span className="holeTitle">
          <small>Hole {pad(hi + 1)}　/　09</small>
          <strong>{h.name}</strong>
          <span>
            Par {h.par}　 ·　 {teeYards()} yd　 ·　 Wind {wind[0]} mph
          </span>
        </span>
        <span className="skip">Skip　›</span>
      </button>
    )
  return (
    <main className="titleScreen">
      <div className="titleCopy">
        <h1>
          Walter’s <span>Golf</span>
        </h1>
        <p>
          {done && !next
            ? 'Round complete'
            : hi || n
              ? 'Hole ' + pad(hi + (next ? 2 : 1)) + '　·　' + holes[hi + Number(next)].name
              : '9 holes　 ·　 Par ' + par}
          {best ? '　 ·　 Best ' + best : ''}
        </p>
        <div className="roundOptions">
          {savedRound && (
            <button className="teeOff" onClick={play}>
              {label}{multi() ? ' · ' + players.length + ' players' : ''}
            </button>
          )}
          <button className="teeOff group" onClick={savedRound ? () => setup(true) : play}>
            Single Player
          </button>
          <button className="teeOff group" onClick={() => setup()}>
            Multiplayer
          </button>
        </div>
        {(!done || next) && !seat().current && (
          <div className="keyboardHint">No phone? Play with the keyboard or touch controls.</div>
        )}
      </div>
      {(!done || next) && <PhoneInvite />}
      <div className="titleSettings">
        <FullscreenButton />
        <button onClick={toggleSound} aria-pressed={!muted}>
          Sound {muted ? 'off' : 'on'}
        </button>
        {!reducedMotion.matches && (
          <button
            aria-pressed={flyovers}
            onClick={() => {
              flyovers = !flyovers
              localStorage.waltersFlyovers = flyovers ? 'on' : 'off'
            }}
          >
            Flyovers {flyovers ? 'on' : 'off'}
          </button>
        )}
      </div>
    </main>
  )
}
function TV() {
  if (ready && panel === 'setup')
    return (
      <>
        <div id="course" />
        <Setup />
      </>
    )
  if (ready && (panel === 'title' || panel === 'intro'))
    return (
      <>
        <div id="course" />
        <Opening />
      </>
    )

  const { linked, current, connectedAt } = seat()
  const onGreen = surface() === 'Green'
  // Power is measured at contact. Keep the last rehearsal on screen while
  // the club moves, even if the next gesture is abandoned.
  const meter = held || flight ? level : (mark ?? 0)
  const over = meter > safePower
  const t = performance.now(),
    stale = linked && !current && t - connectedAt > 1600
  const prompt = stale
    ? 'Scan again to update phone'
    : flight
      ? screen.u === 1 && flight.penalty === 'Water'
        ? 'Splash!'
        : flight.feedback && t - swingAt < 1650
          ? (over ? 'Overswing · ' : '') + flight.feedback
          : yd(screen.travel || 0)
      : held
        ? over
          ? 'Overswing · ' + Math.round(meter * 100) + '%'
          : (training ? 'Practice' : 'Power') +
            '  ' +
            Math.round(meter * 100) +
            '%' +
            (isPutt(ci) ? ' · ' + yd(puttYards(meter)) + ' flat' : '')
        : armed
          ? 'Armed · Swing to shoot'
          : t < until
            ? notice
            : ''
  const num = done || flight ? n : n + 1
  return (
    <>
      <div id="course" />
      <header hidden={done}>
        <div>
          <button className="hole" aria-label="Scorecard and game menu" onClick={() => openPanel('menu')}>
            <div className="ribbon">
              <h1>{h.name}</h1>
              <small>
                PAR {h.par} <i /> {teeYards()} YD
              </small>
            </div>
            <div className="num">
              <small>HOLE</small>
              {pad(hi + 1)}
            </div>
            <div className="stroke">
              <b>
                {num}
                {['th', 'st', 'nd', 'rd'][num] || 'th'} shot
              </b>
              <span>{relative() === 0 ? 'Even' : score(relative())}</span>
            </div>
          </button>
          {multi() && !done && (
            <div className="turnBadge">
              <Portrait name={players[active].name} hat={players[active].hat} slot={active} />
              {players[active].name}
              <small>{flight ? 'In play' : myTurn() ? 'Your turn' : 'Remote turn'}</small>
            </div>
          )}
        </div>
        <div className="right">
          <Wind />
          <div className="tools">
            <button
              hidden={!myTurn()}
              aria-label="Pair phone"
              title="Pair phone"
              className={current ? 'paired' : ''}
              onClick={() => pair()}
            >
              <Icon name="phone" />
            </button>
            <button
              aria-label={muted ? 'Enable sound' : 'Mute sound'}
              title="Sound (M)"
              onClick={toggleSound}
            >
              <Icon name="sound" />
            </button>
            <FullscreenButton compact />
            <button aria-label="Pause game" title="Menu (Esc)" onClick={() => openPanel('menu')}>
              <Icon name="pause" />
            </button>
          </div>
        </div>
      </header>
      {!done && !flight && !screen.behind && screen.top && (
        <div
          className="pinLabel"
          style={{
            left: clamp(screen.left, 12, 88) + '%',
            top: clamp(screen.top, isPutt(ci) ? 10 : 26, 73) + '%',
          }}
        >
          <span>{yd(d())}</span>
          <i />
        </div>
      )}
      {!flight && !done && (
        <HoleMap {...{ h, x, z, preview, players, active }} onOpen={() => openPanel('guide')} />
      )}
      {scout && (
        <button
          className={isPutt(ci) ? 'toast scout greenScout' : 'toast scout'}
          onClick={() => change('camera')}
        >
          C　Back to ball
        </button>
      )}
      {reaction && t < until && !held && !armed && !flight && !panel && !done && !scout && !stale && (
        <>
          <Celebration tier={reaction.tier} />
          <div role="status" className={'shotResult' + (reaction.penalty ? ' risk' : reaction.reward ? ' earned' : '')}>
            <strong>{reaction.title} {reaction.keyboard && <KeyboardBadge />}</strong>
            <span>{reaction.detail}</span>
          </div>
        </>
      )}
      {flight?.perfect && t >= flight.t + flight.windup && t < flight.t + flight.windup + 780 && (
        <strong className="perfect">Perfect!</strong>
      )}
      {!!prompt && !done && !scout && (
        <div
          className={
            'toast ' + (over && (held || flight) ? 'risk ' : '') + (!flight && screen.top < 39 ? 'low' : '')
          }
        >
          {prompt}
        </div>
      )}
      <footer hidden={done}>
        <div className="clubWrap">
          {!flight && preview?.landing && <FlightProfile guide={preview} rangeYd={cap()} />}
          <div className="lie">
            {surface() === 'Tee' ? 'Tee box' : surface()}
            {surface() === 'Rough' && ' −' + roughLoss(ci) + '%'}
            {!flight && preview?.lieLabel && ' · ' + preview.lieLabel}
          </div>
          <div className="club">
            <button hidden={onGreen} disabled={!myTurn()} aria-label="Previous club" onClick={() => change('prev')}>
              ‹
            </button>
            <button
              className="pick"
              disabled={onGreen || !myTurn()}
              aria-label={onGreen ? 'Putter' : 'Choose club'}
              onClick={() => openPanel('bag')}
            >
              <svg viewBox="0 0 48 52">
                <path d="M39 2 19 40" stroke="#123976" strokeWidth="6" />
                <path d="M39 2 19 40" stroke="#daedf7" strokeWidth="3" />
                <path d="M40 2 32 17" stroke="#17294c" strokeWidth="6" />
                <path
                  d={
                    isPutt(ci)
                      ? 'M4 34H31V45H4Z'
                      : ci < 3
                        ? 'M18 30C31 30 32 46 18 48S-1 39 6 34Z'
                        : 'M26 34Q10 25 5 32T7 46L22 46Q27 46 26 34Z'
                  }
                  fill="#d9f3ff"
                  stroke="#18396c"
                  strokeWidth="2"
                />
                <path d="M8 36h13M8 39h13M8 42h13" stroke="#5784a7" strokeWidth="1.5" />
              </svg>
              <span>
                {clubs[ci][0]}
                <small>
                  {cap()} yd{isPutt(ci) ? ' flat' : ''}
                </small>
              </span>
            </button>
            <button hidden={onGreen} disabled={!myTurn()} aria-label="Next club" onClick={() => change('club')}>
              ›
            </button>
          </div>
        </div>
        <div className="power">
          {mark !== null && !flight && !held && <div className="rehearsal">Practice　{Math.round(mark * 100)}%</div>}
          <div className="aim">
            <button disabled={!myTurn()} aria-label="Aim left" onClick={() => change(-1)}>
              ‹
            </button>
            <b>{angle}°</b>
            <button disabled={!myTurn()} aria-label="Aim right" onClick={() => change(1)}>
              ›
            </button>
          </div>
          <div className="meter">
            <div className="track">
              <div className={over ? 'fill over' : 'fill'} style={{ width: meterPower(meter) * 100 + '%', transition: !held ? 'width 140ms ease-out' : undefined }} />
              <div className="ticks" />
              {target <= 1 && <i className="target" style={{ left: target * 100 + '%' }} />}
              {mark !== null && <i className="peak" style={{ left: meterPower(mark) * 100 + '%' }} />}
            </div>
          </div>
          <div className="scale">
            {[0, 25, 50, 75, 100].map((p) => (
              <span key={p} style={{ left: p + '%' }}>
                {isPutt(ci) ? yd(puttYards(p / 100)) : yd(cap() * p / 100)}
              </span>
            ))}
          </div>
        </div>
        <div className="play">
          {online && !myTurn() ? (
            !online.connected ? <span>Reconnecting…</span> :
            !online.seats[active].online ? <button onClick={() => online.send('claim')}>Take over · Offline</button> :
            <span>{pendingShot ? 'Sending…' : 'Watching ' + players[active].name}</span>
          ) : linked && current && !multi() ? (
            <span>Phone linked</span>
          ) : (
            <>
              <button className="practice" title="Hold P, then release to practice" {...hold(true)}>
                <kbd>P</kbd> Practice
              </button>
              <button
                className="swing gold"
                title="Hold Space to build power. Release to swing."
                {...hold(false)}
              >
                <kbd>Space</kbd> Swing
              </button>
            </>
          )}
        </div>
      </footer>
      {!ready && (
        <div className="loading">
          <Logo />
          <div>
            {loadError ? 'Could not load the course. Check WebGL and reload.' : 'Heading to the tee…'}
          </div>
        </div>
      )}
      {ready && (panel || done) && <Menu />}
    </>
  )
}
function draw() {
  root.render(phone ? <Phone /> : <TV />)
}
draw()
async function init() {
  if (!phone) {
    const [{ course }, physics] = await Promise.all([import('./course'), import('./physics')])
    ;({ caddie, simulate, predictShot, targetPower, readGreen, shotGuide } = physics)
    restore()
    while (!document.getElementById('course')) await new Promise((r) => requestAnimationFrame(r))
    const render = await course(document.getElementById('course'))
    let previousFrame = performance.now()
    function tick(t) {
      if (held) level = chargePower(t - held, ci, training)
      const phonePose =
        t - phonePoseAt <= phonePoseTimeout && !panel && !done && !flight && !held ? phoneBackswing : 0
      const frameMs = Math.max(0, t - previousFrame)
      if (held) liveBackswing = backswingAngle(level * (isPutt(ci) ? fullPuttDegrees : maxBackswingDegrees), isPutt(ci))
      else liveBackswing = clubMotion.update(phonePose, frameMs / 1000)
      previousFrame = t
      if (flight) {
        const landed = t - flight.t - flight.duration - flight.windup
        const pause = flight.penalty === 'Water' ? 1050 : flight.sink ? 900 : 720
        if (landed >= pause) {
          settle()
        }
      }
      // The map, scout camera and dots all share one prediction. Recompute
      // only when power changes or refreshGuide invalidates the current line.
      const power = held && !training ? level : Math.min(1, target)
      if (!done && !flight && preview?.power !== power) preview = shotGuide(h, x, z, angle, ci, power)
      const title = panel === 'title' || panel === 'setup'
      const backdrop = title && done && hi < holes.length - 1 ? holes[hi + 1] : h
      let intro = title ? 0 : null
      if (panel === 'intro') {
        introStart ??= t
        intro = (t - introStart) / 3000
        if (intro >= 1) {
          intro = null
          panel = ''
          update()
        }
      }
      screen = render(
        {
          h: backdrop,
          wind: backdrop === h ? wind : backdrop.wind,
          intro,
          x: title ? 0 : x,
          z: title ? backdrop.length : z,
          ci,
          angle,
          scout,
          over: n - h.par,
          reduced: reducedMotion.matches,
          hat: players[active].hat,
          character: characterFor(players[active].name),
          shirt: shirts[active],
          ace: done && n === 1,
          preview,
          flight,
          done: !title && done,
          swingAt,
          power: swingPower,
          liveBackswing: liveBackswing || null,
          finishAngle: finishTracker?.sample(t),
          releasedFrom,
          // Practice is a rehearsal from the back-left stance; only a live
          // shot hold/arm brings the golfer forward to address.
          atAddress: !!(armed || flight || (held && !training)),
        },
        t,
      )
      if (!ready) {
        ready = true
        if (sessionStorage.golfLobby || sessionStorage.golfError) {
          setup()
          if (sessionStorage.golfLobby) connectLobby(sessionStorage.golfLobby)
        }
        update()
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    addEventListener('pointerdown', unlock, { once: true })
    let remainder = 0, lastWheel = -Infinity
    addEventListener('wheel', e => {
      if (panel || flight || done || held || armed || !ready || !myTurn() || e.ctrlKey || !e.deltaY) return
      e.preventDefault()
      if (e.timeStamp - lastWheel > 180 || remainder * e.deltaY > 0) remainder = 0
      lastWheel = e.timeStamp
      remainder -= e.deltaY * (e.deltaMode ? 16 : 1)
      const steps = Math.trunc(remainder / 24)
      if (steps) {
        remainder %= 24
        change('distance', clamp(steps, -5, 5))
      }
    }, { passive: false })
    onkeydown = (e) => {
      unlock()
      if (document.fullscreenEnabled && e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey &&
          !e.target.matches('input, textarea, [contenteditable]')) {
        if (!e.repeat) toggleFullscreen()
        return
      }
      if (panel === 'setup') {
        if (e.key === 'Escape') cancelSetup()
        return
      }
      if (e.code === 'KeyR' && !e.repeat) change('autoDistance')
      if (e.code === 'KeyM' && !e.repeat) toggleSound()
      if (panel === 'title' || panel === 'intro') {
        if (!ready || (e.target instanceof HTMLButtonElement && e.key !== 'Escape')) return
        if (['Enter', 'Space'].includes(e.code) || (panel === 'intro' && e.key === 'Escape')) {
          e.preventDefault()
          if (!e.repeat) panel === 'title' ? play() : openPanel('')
        }
        return
      }
      if (e.key === 'Escape') {
        if (held) end(true)
        else if (scout && !panel) scout = false
        else if (!done) openPanel(panel ? '' : 'menu')
        return
      }
      if (panel) return
      if (done && e.key === 'Enter' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        change('next')
        return
      }
      if (['Space', 'KeyP'].includes(e.code)) {
        e.preventDefault()
        if (!e.repeat) begin(e.code === 'KeyP')
      }
      if (e.code === 'KeyC' && !e.repeat) change('camera')
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') change(e.key === 'ArrowLeft' ? -1 : 1)
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') change(e.key === 'ArrowUp' ? 'prev' : 'club')
    }
    onkeyup = (e) => {
      if (e.code === (training ? 'KeyP' : 'Space')) end()
    }
  }
}
init().catch((error) => {
  console.error(error)
  loadError = true
})
setInterval(draw, phone ? 65 : 33)
onblur = () => {
  if (phone) release()
  else end(true)
}
document.onvisibilitychange = () => {
  if (document.hidden) onblur()
}
