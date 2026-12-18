// Stock ranges include typical rollout. Loft and impact retention vary by club.
export const clubs = [
  ['Driver', 280, 14],
  ['3 Wood', 250, 18],
  ['5 Wood', 225, 21],
  ['4 Iron', 210, 24],
  ['5 Iron', 200, 26],
  ['6 Iron', 190, 28],
  ['7 Iron', 180, 31],
  ['8 Iron', 170, 34],
  ['9 Iron', 155, 38],
  ['PW', 140, 43],
  ['Sand Wedge', 105, 49],
  ['Lob Wedge', 70, 54],
  ['Wedge', 40, 46],
  ['Chip', 20, 26],
  // One fixed stroke scale, regardless of the distance to the cup.
  ['Putter', 38, 0],
]
// Lift above the turf. Irons and wedges sit just clear of the grass.
export const teeLift = (ci) => (ci === 0 ? 0.082 : ci < 3 ? 0.04 : 0.008)
export const chip = 13
export const isWedge = ci => ci >= 9 && ci < chip
export const putter = 14
export const isPutt = (ci) => ci === putter
export const usesPuttStroke = (ci, classic) => isPutt(ci) || (classic && ci === chip)
// Power controls initial speed. At constant rolling resistance the stopping
// distance is proportional to speed squared, giving touch near the cup.
export const puttYards = (power) => clubs[putter][1] * power ** 2 * (1 + 0.22 * Math.max(0, 1 - 4 * power ** 2) ** 2)
export function roughLoss(ci) {
  // Higher loft helps the club get through thick grass.
  return ci < 3 ? 30 : ci < 9 ? 25 : 15
}
export function range(ci, surface) {
  const penalty = surface === 'Sand' ? (ci < 9 ? 0.55 : 0.85) : surface === 'Rough' ? 1 - roughLoss(ci) / 100 : 1
  return +(clubs[ci][1] * penalty).toFixed(1)
}
export function bag(surface) {
  return surface === 'Green'
    ? [putter]
    : surface === 'Tee'
      ? [...clubs.keys()].slice(0, 14)
      : surface === 'Fringe'
        ? [13, putter, 12, 11]
        : [...clubs.keys()].slice(surface === 'Sand' ? 6 : 1, 14)
}
