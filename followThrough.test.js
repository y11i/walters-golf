import test from 'node:test'
import assert from 'node:assert/strict'
import { finishPose, followThrough } from './src/followThrough.js'

test('The return snaps in the last 12 percent and waits for braking before rearming', () => {
  const advance = followThrough(0.4, 0, 1)
  let state
  for (let i = 0; i < 20; i++) state = advance(-9, false, 0.01)
  assert.ok(state.pose > 0.2 && !state.done)
  for (let i = 0; i < 19; i++) state = advance(9, false, 0.01)
  assert.equal(state.pose, 0)
  assert.ok(!state.done)
  assert.ok(advance(9, false, 0.01).done)
})

test('The golfer tracks the finish through a full arc even with an early address signal', () => {
  const pose = finishPose(100, false, 1)
  assert.equal(pose.sample(90), null)
  pose.release(95)
  assert.equal(Math.abs(pose.sample(100)), 0)
  assert.ok(pose.sample(220) < -1.5)
  assert.equal(pose.sample(320), -2.2)
  assert.ok(Math.abs(pose.sample(462.5) + 1.1) < 1e-6)
  assert.equal(Math.abs(pose.sample(605)), 0)
})

test('The club stays at the finish until the phone signals ready', () => {
  for (const putt of [true, false]) {
    const pose = finishPose(0, putt, 0.65)
    const top = pose.sample(270)
    assert.ok(top < 0)
    assert.equal(pose.sample(5000), top)
    pose.release(5000)
    assert.ok(pose.sample(5100) > top)
    assert.equal(Math.abs(pose.sample(5300)), 0)
  }
})

test('Unusable tracking eventually releases even if the position estimate is stuck', () => {
  const advance = followThrough(0.4, 0, 1)
  let state
  for (let i = 0; i < 510; i++) state = advance(0, true, 0.01)
  assert.ok(state.done)
})

test('A noisy finish does not restart after the return begins', () => {
  const pose = finishPose(0, false, 1)
  pose.release(220)
  pose.sample(180)
  let previous = pose.sample(220)
  for (let t = 240; t <= 400; t += 20) {
    pose.release(t)
    const angle = pose.sample(t)
    assert.ok(angle >= previous)
    previous = angle
  }
})

test('Practice completes the full arc and returns even without an address packet', () => {
  for (const putt of [true, false]) {
    const pose = finishPose(100, putt, 1, true)
    const peak = putt ? 255 : 320
    assert.ok(pose.sample(peak) < 0)
    assert.equal(pose.sample(peak + 70), pose.sample(peak))
    assert.ok(pose.sample(peak + 180) > pose.sample(peak))
    assert.equal(Math.abs(pose.sample(peak + 400)), 0)
  }
})
