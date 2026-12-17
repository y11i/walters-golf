export const hats = ['Bare', 'Club cap', 'Sun bucket', 'Alpine knit', 'Top hat']

// Reserve valid saved choices first, including an explicitly bare head.
// Fresh rounds and older saves draw only from the four wearable hats.
export function assignHats(players, random = Math.random) {
  const available = new Set(hats.keys())
  const missing = players.filter((player) => !available.delete(player.hat))
  available.delete(0)
  const pool = [...available]
  for (const player of missing) {
    const index = Math.floor(random() * pool.length)
    player.hat = pool.splice(index, 1)[0]
  }
}

export function chooseHat(players, active, hat) {
  const other = players.find((player) => player.hat === hat)
  if (other) other.hat = players[active].hat
  players[active].hat = hat
}
