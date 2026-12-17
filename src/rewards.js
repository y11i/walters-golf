import { range } from './clubs.js'

function feet(yards) {
  return yards < 1 / 3 ? Math.max(1, Math.round(yards * 36)) + ' in' : Math.round(yards * 3) + ' ft'
}

export function shotFeedback({ flight, club, strokes, par, surface, pinX = 0, pinZ = 0 }) {
  const { path, end, penalty, sink, putt, treeHit } = flight
  const start = { x: path[0].x - pinX, z: path[0].z - pinZ }
  const from = Math.hypot(start.x, start.z)
  const distance = Math.hypot(end.x - pinX, end.z - pinZ)
  const yards = Math.round(Math.hypot(end.x - path[0].x, end.z - path[0].z)) + ' yd'
  const result = (title, detail, reward = false) => ({ title, detail, reward })

  if (penalty)
    return result(penalty === 'Water' ? 'In the water' : 'Out of bounds', '+1 penalty · Replay shot')
  if (sink) {
    if (putt) return result(from >= 5 ? 'Long putt!' : 'Putt made', feet(from), true)
    return result(strokes === 1 ? 'Ace!' : 'Holed out!', yards, true)
  }
  if (putt) {
    // Project onto the original line to the cup, independent of camera angle or break.
    const along = ((end.x - pinX) * start.x + (end.z - pinZ) * start.z) / from
    const across = ((end.x - pinX) * start.z - (end.z - pinZ) * start.x) / from
    const near = Math.min(8 / 36, from / 2)
    const close = path.some(({ x, z }) => (x - pinX) ** 2 + (z - pinZ) ** 2 <= near * near)
    const direction =
      Math.abs(across) > Math.abs(along)
        ? across < 0
          ? 'Left of the cup'
          : 'Right of the cup'
        : along < 0
          ? 'Past the cup'
          : 'Short of the cup'
    const leave = feet(distance) + ' remaining'
    return close ? result('Just missed!', direction + ' · ' + leave) : result(direction, leave)
  }
  if (surface === 'Green') {
    const chance = { 4: 'Albatross', 3: 'Eagle', 2: 'Birdie', 1: 'Par' }[par - strokes]
    const detail = feet(distance) + (chance ? ' for ' + chance.toLowerCase() : ' to the cup')
    if (distance <= 2) return result('Great approach!', detail, true)
    if (strokes <= par - 2) return result('Nice shot!', detail, true)
    return result('On the green', detail)
  }
  const remaining = Number(distance.toFixed(1)) + ' yd left'
  if (surface === 'Fairway' && strokes === 1 && par >= 4 && !treeHit) {
    const solid = Math.hypot(end.x - path[0].x, end.z - path[0].z) >= range(club, 'Tee') * 0.8
    if (solid) return result(club <= 2 ? 'Nice drive!' : 'Nice tee shot!', yards + ' · Fairway', true)
  }
  return result(
    treeHit ? 'Caught a tree' : surface === 'Sand' ? 'In the bunker' : surface,
    (treeHit ? surface : yards) + ' · ' + remaining,
  )
}
