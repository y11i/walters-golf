import { contactMs, eventTime } from './shotTime.js'
import { contactSample, contactType, cupSample } from './contact.js'

import { distanceTicks } from './distanceTicks.js'

const contacts = new Map()
let ctx, master, noise
let nextCall = 0, quietUntil = 0

// Slowly changing, overlapping breaths of filtered noise. Each starts
// at a fresh offset with a different pitch and drifts across the stereo field.
function breeze() {
  const t = ctx.currentTime
  const air = ctx.createBufferSource()
  const filter = ctx.createBiquadFilter()
  const pan = ctx.createStereoPanner()
  const gain = ctx.createGain()
  const duration = 7 + Math.random() * 2
  air.buffer = noise
  air.playbackRate.value = 0.24 + Math.random() * 0.05
  filter.type = 'bandpass'
  filter.Q.value = 0.38
  filter.frequency.setValueAtTime(350 + Math.random() * 250, t)
  filter.frequency.linearRampToValueAtTime(650 + Math.random() * 450, t + duration * 0.5)
  filter.frequency.linearRampToValueAtTime(400, t + duration)
  const side = Math.random() - 0.5
  pan.pan.setValueAtTime(side, t)
  pan.pan.linearRampToValueAtTime(-side, t + duration)
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(0.004 + Math.random() * 0.004, t + duration * 0.45)
  gain.gain.linearRampToValueAtTime(0, t + duration)
  air.connect(filter).connect(pan).connect(gain).connect(master)
  air.start(t, Math.random() * 0.3)
  air.stop(t + duration)
  return t + duration * 0.55
}
let nextBreeze = 0

function birdsong() {
  const base = 1840 + Math.random() * 920
  const pan = ctx.createStereoPanner()
  pan.pan.value = Math.random() * 1.5 - 0.75
  pan.connect(master)
  let t = ctx.currentTime
  const count = 2 + Math.floor(Math.random() * 3)
  for (let i = 0; i < count; i++) {
    const voice = ctx.createOscillator(), gain = ctx.createGain()
    const length = 0.085 + Math.random() * 0.12
    const pitch = base * (0.9 + Math.random() * 0.2)
    voice.frequency.setValueAtTime(pitch, t)
    voice.frequency.exponentialRampToValueAtTime(pitch * 1.18, t + length * 0.36)
    voice.frequency.exponentialRampToValueAtTime(pitch * 0.83, t + length)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.002 + Math.random() * 0.002, t + 0.028)
    gain.gain.exponentialRampToValueAtTime(0.00001, t + length)
    voice.connect(gain).connect(pan)
    voice.start(t)
    voice.stop(t + length)
    t += length + 0.05 + Math.random() * 0.13
  }
}

function landscape() {
  if (!muted && !document.hidden && ctx.state === 'running') {
    if (ctx.currentTime >= nextBreeze) nextBreeze = breeze()
    if (ctx.currentTime >= Math.max(nextCall, quietUntil)) {
      birdsong()
      nextCall = ctx.currentTime + 12 + Math.random() * 23
    }
  }
  setTimeout(landscape, 1400 + Math.random() * 2100)
}

export let muted = localStorage.waltersMuted === '1'
export function unlock() {
  if (!window.AudioContext) return
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume()
    return
  }
  ctx = new AudioContext()
  master = ctx.createGain()
  master.gain.value = muted ? 0 : 0.9
  master.connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1
  nextCall = ctx.currentTime + 3
  landscape()
}
export function toggleSound() {
  unlock()
  muted = !muted
  localStorage.waltersMuted = muted ? '1' : '0'
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.015)
}
function envelope(src, d, v, wait, attack = 0.003, out = src) {
  const start = ctx.currentTime + wait,
    g = ctx.createGain()
  g.gain.setValueAtTime(0.00001, start)
  g.gain.exponentialRampToValueAtTime(v, start + attack)
  g.gain.exponentialRampToValueAtTime(0.00001, start + d)
  out.connect(g).connect(master)
  src.start(start)
  src.stop(start + d + 0.01)
}
function note(freq, d, v, wait) {
  if (!ctx || muted) return
  const o = ctx.createOscillator()
  o.type = 'sine'
  o.frequency.value = freq
  envelope(o, d, v, wait, 0.031)
}
function rush(freq, d, v, wait = 0, attack = 0.003, end = freq) {
  if (!ctx || muted) return
  const b = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter()
  b.buffer = noise
  b.playbackRate.value = 0.86 + Math.random() * 0.26
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(freq, ctx.currentTime + wait)
  filter.frequency.exponentialRampToValueAtTime(end, ctx.currentTime + wait + d)
  b.connect(filter)
  envelope(b, d, v, wait, attack, filter)
}
function playSample(type, when, volume, pitch) {
  if (!contacts.has(type)) {
    const samples =
      type === 'cup'
        ? cupSample(ctx.sampleRate, noise.getChannelData(0))
        : contactSample(type, ctx.sampleRate, noise.getChannelData(0))
    const channels = type === 'driver' ? 2 : 1
    const buffer = ctx.createBuffer(channels, samples.length, ctx.sampleRate)
    for (let side = 0; side < channels; side++) {
      buffer.copyToChannel(samples, side)
      if (type === 'driver') {
        // Bake scattered, progressively softer reflections into the cached strike.
        const data = buffer.getChannelData(side)
        for (let tap = 0; tap < 80; tap++) {
          const delay = 0.015 + tap * 0.004 + Math.random() * 0.004
          const offset = Math.round(delay * ctx.sampleRate)
          const level = (tap % 2 ? -1 : 1) * 0.056 * Math.exp(-delay / 0.122)
          // Soften the treble on the return so the initial crack stays distinct.
          let reflected = 0
          const damping = 1 - Math.exp(-2 * Math.PI * 1900 / ctx.sampleRate)
          for (let i = offset; i < data.length; i++) {
            reflected += damping * (samples[i - offset] - reflected)
            data[i] += reflected * level
          }
        }
      }
    }
    contacts.set(type, buffer)
  }
  const source = ctx.createBufferSource(),
    gain = ctx.createGain()
  source.buffer = contacts.get(type)
  source.playbackRate.value = pitch
  gain.gain.value = volume
  source.connect(gain).connect(master)
  source.start(when)
}
// Two short passes leave the apex quiet, even on long carries.
function flightSound(shot, start, strength, iron) {
  const end = Math.min(shot.impacts[0]?.index ?? shot.rollAt, shot.treeHit?.index ?? Infinity)
  const duration = eventTime(shot, end) / 1000
  if (duration < 0.35) return
  const level = strength * Math.min(1, duration / 1.6)
  function pass(t, length, pitch, q, volume, side) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    const pan = ctx.createStereoPanner()
    const gain = ctx.createGain()
    source.connect(filter).connect(pan).connect(gain).connect(master)
    // A quick pitch drop as the ball passes, then a much softer trailing edge.
    for (const [u, ratio, amplitude, position] of [
      [0, 0.65, 0, -1],
      [0.19, 1.32, 0.52, -0.65],
      [0.34, 1, 1, 0],
      [0.51, 0.57, 0.8, 0.6],
      [0.74, 0.35, 0.31, 0.9],
      [1, 0.23, 0, 1],
    ]) {
      const at = t + length * u
      filter.frequency.linearRampToValueAtTime(pitch * ratio, at)
      pan.pan.linearRampToValueAtTime(side * position, at)
      gain.gain.linearRampToValueAtTime(level * volume * amplitude, at)
    }
    source.start(t, Math.random() * (noise.duration - length))
    source.stop(t + length)
  }
  // Offset the bright "sh" and lower rush so the sound opens up after the strike.
  const launch = Math.min(1.04, duration * 0.54)
  pass(start + 0.09, launch * 0.86, 2950, 1.35, 0.34, 0.85)
  pass(start + 0.14, launch, 940, 1.1, iron ? 0.58 : 0.72, 0.65)
  if (iron) pass(start + 0.12, launch, 2030, 13, 0.28, 0.48)
  if (duration > 1.1) {
    const descent = Math.min(0.45, duration * 0.25)
    pass(start + duration - descent, descent, 1100, 1.2, 0.25, -0.4)
  }
}

export function swingSound(ci, p, shot, windup = contactMs) {
  if (!ctx || muted) return
  quietUntil = ctx.currentTime + 1 + (shot?.duration || shot?.dur || 0) / 1000
  const type = contactType(ci),
    putt = type === 'putter'
  const strength = Math.sqrt(Math.min(p, 1))
  // Let the air sweep peak just ahead of the strike. A putter barely moves air.
  rush(
    putt ? 200 : 280,
    putt ? 0.26 : 0.39,
    putt ? 0.032 : 0.15 + 0.27 * strength,
    (0.095 * windup) / contactMs,
    (0.207 * windup) / contactMs,
    putt ? 410 : 1420,
  )
  if (!shot) return
  const impact = Math.max(0, windup - (performance.now() - shot.t)) / 1000
  const contactAt = ctx.currentTime + impact
  const volume = putt ? 0.64 : type === 'driver' ? 0.96 : type === 'wood' ? 0.9 : 0.86
  const pitch = (putt ? 0.94 : ci >= 9 ? 1.1 : 1) * (0.9 + 0.1 * strength)
  playSample(type, contactAt, volume * (0.31 + 0.69 * strength), pitch)
  if (ci < 9) flightSound(shot, contactAt, strength, type === 'iron')
  // Short, pitched clicks with a brighter overtone every 50 yards.
  for (const { at, hz, accent, rolling } of distanceTicks(shot)) {
    const wait = impact + at / 1000
    const tick = ctx.createOscillator()
    tick.type = 'triangle'
    tick.frequency.setValueAtTime(hz * 1.14, ctx.currentTime + wait)
    tick.frequency.exponentialRampToValueAtTime(hz, ctx.currentTime + wait + 0.018)
    envelope(tick, accent ? 0.15 : 0.085, rolling ? 0.027 : 0.063, wait, 0.004)
    if (accent) note(hz * 1.5, 0.16, rolling ? 0.012 : 0.0255, wait)
  }
  if(shot.perfect){
    rush(3600,.105,putt?.055:.23,impact,.004,1150)
    note(1318,.32,.038,impact+.015)
    note(1976,.36,.026,impact+.065)
  }
  if(shot.drama){
    const peak=impact+eventTime(shot,shot.drama.index)/1000
    crowd(Math.max(0,peak-.54),.54,145,255)
    if(!shot.sink) crowd(peak+.05,.66,208,102)
  }
  if (shot.sink) {
    // Enter the liner first, then reach the bottom as the ball disappears.
    playSample('cup', contactAt + eventTime(shot, shot.cupAt) / 1000 + 0.064, 0.79, 1)
  }
  const at = (i) => impact + eventTime(shot, i) / 1000
  if (shot.treeHit) rush(680, 0.61, 0.17, at(shot.treeHit.index), 0.075, 1220)
  const first = shot.impacts[0]
  if (first && first.index !== shot.cupAt) {
    const sand = first.surface === 'Sand'
    rush(
      sand ? 1570 : 510,
      sand ? 0.48 : 0.29,
      0.14 + 0.15 * strength,
      at(first.index),
      0.009,
      sand ? 420 : 140,
    )
    const second = shot.impacts[1]
    if (second && second.index !== shot.cupAt)
      rush(340, 0.2, 0.108 * strength, at(second.index), 0.012, 160)
  }
  if (shot.penalty === 'Water') {
    rush(380, 0.98, 0.58, impact + shot.duration / 1000, 0.08, 2050)
    rush(1660, 0.86, 0.19, impact + shot.duration / 1000 + 0.16, 0.145, 370)
  }
}

// Practice swings get a lighter, unmistakable club-through-air cue without
// pretending there was ball contact.
export function practiceSound(ci, p, windup = contactMs) {
  if (!ctx || muted) return
  const putt = ci >= 14
  const strength = Math.sqrt(Math.min(Math.max(0, p), 1))
  quietUntil = ctx.currentTime + 0.8
  rush(
    putt ? 180 : 250,
    putt ? 0.2 : 0.32,
    putt ? 0.026 : 0.09 + 0.16 * strength,
    (0.11 * windup) / contactMs,
    (0.18 * windup) / contactMs,
    putt ? 330 : 1180,
  )
  note(putt ? 280 : 190, 0.12, putt ? 0.018 : 0.03, 0.16)
}
// Slightly detuned groups swell in pitch on a close approach and fall on a miss.
function crowd(wait,d,from,to) {
  rush(780,d+.28,.13,wait,d*.6,1300)
  for(let i=0;i<12;i++){
    const voice=ctx.createOscillator(),start=wait+Math.random()*.08
    const pitch=(.89+Math.random()*.22)*(i%3===0?2:1)
    voice.type='triangle'
    voice.frequency.setValueAtTime(from*pitch,ctx.currentTime+start)
    voice.frequency.exponentialRampToValueAtTime(to*pitch,ctx.currentTime+start+d)
    envelope(voice,d+.22,.009,start,d*.59)
  }
}
export function finishSound(over, last, ace=false) {
  if (!ctx || muted) return
  quietUntil = ctx.currentTime + 2
  if(over<0){
    crowd(0,.92,195,385)
    const count=ace?64:over<=-2?42:21
    for(let i=0;i<count;i++) rush(920+Math.random()*1200,.13,.084,.12+i*.024+Math.random()*.09)
  }
  const notes = ace ? [392,523,659,784,1046,1318,1568,2093,1568,2093] : over<=-2 ? [523,659,784,1046,988,1175,1568] : last
    ? [392, 494, 587, 784, 988, 1175, 1568]
    : over < 0
      ? [523, 659, 784, 1046, 1318]
      : over === 0
        ? [523, 659, 784, 1046]
        : [392, 523, 659]
  notes.forEach((n, i) => {
    note(n, 0.65, 0.058, 0.12 + i * 0.105)
    note(n / 2, 0.86, 0.068, 0.13 + i * 0.105)
  })
}

export function rewardSound() {
  note(784, 0.28, 0.046, 0)
  note(1175, 0.42, 0.042, 0.09)
}
