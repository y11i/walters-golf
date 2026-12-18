// Tee honors follow the previous hole, keeping the previous order on ties.
export function teeOrder(players, hole) {
  const order = players.map((_, i) => i)
  for (let i = 0; i < hole; i++) order.sort((a, b) => players[a].scores[i] - players[b].scores[i])
  return order
}

export function nextPlayer(players, hole, last, { pinX = 0, pinZ = 0 } = {}) {
  const tee = teeOrder(players, hole).find((i) => !players[i].done && !players[i].n)
  if (tee !== undefined) return tee
  // Rotate exact ties, including two penalties that return both balls to the tee.
  let next = -1,
    farthest = -1
  for (let step = 1; step <= players.length; step++) {
    const i = (last + step) % players.length
    const p = players[i]
    const distance = Math.hypot(p.x - pinX, p.z - pinZ)
    if (!p.done && distance > farthest) {
      next = i
      farthest = distance
    }
  }
  return next
}

export function strokes(p) {
  return p.scores.reduce((sum, value) => sum + value, p.done ? 0 : p.n)
}

export function winners(players) {
  const low = Math.min(...players.map(strokes))
  return players.filter((p) => strokes(p) === low).map((p) => p.name)
}

export function recordInput(player, hole, phone) {
  player.inputs ??= []
  player.inputs[hole] ??= []
  player.inputs[hole].push(phone ? 'phone' : 'keyboard')
}
