import { contactMs, eventTime } from './shotTime.js'
import { contactSample, contactType, cupSample } from './contact.js'

import { distanceTicks } from './distanceTicks.js'

const contacts = new Map()
let ctx, master, noise
let wind, water, hole = 0, mph = 4, nextCall = 0, quietUntil = 0
// Relative shoreline levels in course order. Bear Creek has a brighter, faster wash.
const shoreline = [0.013, 0, 0.016, 0, 0.009, 0.006, 0, 0.015, 0.008]

export function setAmbience(holeIndex, windMph) {
  hole = holeIndex
  mph = windMph
  if (ctx) drift()
}

function layer(rate, type) {
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
  src.buffer = noise
  src.playbackRate.value = rate
  src.loop = true
  filter.type = type
  filter.Q.value = 0.65
  gain.gain.value = 0
  src.connect(filter).connect(gain).connect(master)
  src.start(0, Math.random() * noise.duration)
  return { freq: filter.frequency, level: gain.gain }
}

function drift() {
  const t = ctx.currentTime
  const gust = mph * (0.65 + Math.random() * 0.7)
  wind.freq.setTargetAtTime(275 + 44 * gust, t, 1.1)
  wind.level.setTargetAtTime(0.018 + 0.0027 * gust, t, 1.1)
  water.freq.setTargetAtTime((hole === 2 ? 1550 : 690) + 320 * Math.random(), t, 0.6)
  water.level.setTargetAtTime((shoreline[hole] || 0) * (0.5 + Math.random()), t, 0.6)
}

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
    drift()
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
  master.gain.value = muted ? 0 : 0.68
  master.connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1
  wind = layer(0.82, 'lowpass')
  water = layer(1.09, 'bandpass')
  nextCall = ctx.currentTime + 3
  landscape()
}
export function toggleSound() {
  unlock()
  muted = !muted
  localStorage.waltersMuted = muted ? '1' : '0'
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.68, ctx.currentTime, 0.015)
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
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate)
    buffer.copyToChannel(samples, 0)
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
    putt ? 0.024 : 0.11 + 0.2 * strength,
    (0.095 * windup) / contactMs,
    (0.207 * windup) / contactMs,
    putt ? 410 : 1420,
  )
  if (!shot) return
  const impact = Math.max(0, windup - (performance.now() - shot.t)) / 1000
  const contactAt = ctx.currentTime + impact
  const volume = putt ? 0.56 : type === 'wood' ? 0.82 : 0.77
  const pitch = (putt ? 0.94 : ci === 0 ? 0.96 : ci >= 9 ? 1.1 : 1) * (0.9 + 0.1 * strength)
  playSample(type, contactAt, volume * (0.31 + 0.69 * strength), pitch)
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
