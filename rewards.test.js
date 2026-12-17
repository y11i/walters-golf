import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shotFeedback } from './src/rewards.js'

function feedback(points, options = {}) {
  const path = points.map(([x, z]) => ({ x, z }))
  const end = path.at(-1)
  return shotFeedback({
    flight: { path, end, putt: options.club === 14, treeHit: options.treeHit, sink: options.sink, penalty: options.penalty },
    surface: 'Green',
    strokes: 1,
    par: 3,
    club: 8,
    ...options,
  })
}

test('putt reactions distinguish a close pass from a wide miss or a tiny tap', () => {
  const putt = { club: 14 }
  const close = feedback([[0, 4], [0.18, 0], [0.2, -1]], putt)
  assert.equal(close.title, 'Just missed!')
  assert.equal(close.detail, 'Past the cup · 3 ft remaining')
  assert.equal(feedback([[0, 4], [1, 0]], putt).title, 'Right of the cup')
  assert.equal(feedback([[0, 4], [-1, 0]], putt).title, 'Left of the cup')
  assert.equal(feedback([[4, 0], [-1, 0]], putt).title, 'Past the cup')
  assert.deepEqual(feedback([[0, 0.21], [0, 0.2]], putt),
    { title: 'Short of the cup', detail: '7 in remaining', reward: false })
})

test('approaches show the leave and the actual scoring opportunity', () => {
  const shot = [[0, 155], [0, 4]]
  assert.equal(feedback([[0, 155], [0, 2]]).title, 'Great approach!')
  assert.deepEqual(feedback(shot), { title: 'Nice shot!', detail: '12 ft for birdie', reward: true })
  assert.equal(feedback(shot, { par: 5, strokes: 2 }).detail, '12 ft for eagle')
  assert.equal(feedback(shot, { strokes: 3 }).detail, '12 ft to the cup')
})

test('nice drives require a solid tee shot that finds the fairway', () => {
  const drive = [[0, 400], [0, 130]]
  const tee = { club: 0, surface: 'Fairway', par: 4 }
  assert.deepEqual(feedback(drive, tee), { title: 'Nice drive!', detail: '270 yd · Fairway', reward: true })
  assert.equal(feedback(drive, { ...tee, surface: 'Rough' }).reward, false)
  assert.equal(feedback(drive, { ...tee, treeHit: {} }).reward, false)
  assert.equal(feedback([[0, 400], [0, 250]], tee).reward, false)
})

test('hole-outs credit the shot played and penalties never earn praise', () => {
  const shot = [[0, 6], [0, 0]]
  assert.deepEqual(feedback(shot, { club: 14, sink: true, strokes: 3 }),
    { title: 'Long putt!', detail: '18 ft', reward: true })
  assert.equal(feedback(shot, { penalty: 'Water' }).reward, false)
  assert.equal(feedback(shot, { sink: true, strokes: 2 }).title, 'Holed out!')
})
