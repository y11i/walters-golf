import { characterFor } from './src/characters.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assignHats, chooseHat } from './src/hatSelection.js'
import { random } from './src/holes.js'

test('New rounds draw distinct wearable hats for one to four golfers', () => {
  const rnd = random(99)
  for (let size = 1; size <= 4; size++) {
    const seen = new Set()
    for (let round = 0; round < 50; round++) {
      const players = Array.from({ length: size }, () => ({}))
      assignHats(players, rnd)
      const ids = players.map((p) => p.hat)
      assert.equal(new Set(ids).size, size)
      assert.ok(ids.every((id) => id >= 1 && id <= 4))
      seen.add(ids[0])
    }
    assert.equal(seen.size, 4)
  }
})
test('Swaps, manual bare heads and older saves preserve uniqueness', () => {
  const players = [{ hat: 4 }, { hat: 1 }, { hat: 1 }, {}]
  assignHats(players, () => 0)
  assert.deepEqual(
    players.map((p) => p.hat),
    [4, 1, 2, 3],
  )
  chooseHat(players, 0, 2)
  chooseHat(players, 1, 0)
  chooseHat(players, 3, 0)
  assignHats(players)
  assert.deepEqual(
    players.map((p) => p.hat),
    [2, 3, 4, 0],
  )
})

test('special golfers use exact names independent of case and outer spaces', () => {
  assert.equal(characterFor('  LoRy '), 'lory')
  assert.equal(characterFor('ALI'), 'ali')
  for (const name of ['Lory 2', 'Mallory', 'Alison', '', undefined]) {
    assert.equal(characterFor(name), null)
  }
})

test('Lory stays bare across old saves, new rounds and swaps without reserving a hat', () => {
  const players = [{ name: 'Lory', hat: 2 }, { name: 'Ali', hat: 2 }, { name: ' LORY ' }, { hat: 1 }]
  assignHats(players)
  assert.deepEqual(players.map(p => p.hat), [0, 2, 0, 1])
  chooseHat(players, 0, 2)
  chooseHat(players, 3, 0)
  chooseHat(players, 1, 0)
  assert.deepEqual(players.map(p => p.hat), [0, 0, 0, 2])
  assignHats(players)
  assert.deepEqual(players.map(p => p.hat), [0, 0, 0, 2])
})
