import { characterFor } from './characters.js'

export const canWearHat = (player) => characterFor(player.name) !== 'lory'

export const hats = ['Bare', 'Club cap', 'Sun bucket', 'Alpine knit', 'Top hat']

// Reserve valid saved choices first, including an explicitly bare head.
// Fresh rounds and older saves draw only from the four wearable hats.
export function assignHats(players, random = Math.random) {
  const available = new Set(hats.keys())
  const missing = players.filter((player) => {
    if (canWearHat(player)) return !available.delete(player.hat)
    // Lory never occupies the selectable bare slot, even in older saves.
    player.hat = 0
    return false
  })
  available.delete(0)
  const pool = [...available]
  for (const player of missing) {
    const index = Math.floor(random() * pool.length)
    player.hat = pool.splice(index, 1)[0]
  }
}

export function chooseHat(players, active, hat) {
  if (!canWearHat(players[active])) return
  const other = players.find((player) => canWearHat(player) && player.hat === hat)
  if (other) other.hat = players[active].hat
  players[active].hat = hat
}
