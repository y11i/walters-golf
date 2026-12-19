import * as T from 'three'

// The face points along +X. Open the side part into two face-framing
// waves, then let the ends fall past the shoulders.
export function blondeHair(hatted) {
  const columns = 144, rows = 48
  const geometry = new T.PlaneGeometry(1, 1, columns, rows)
  const positions = geometry.attributes.position
  const colors = new T.BufferAttribute(new Float32Array(positions.count * 3), 3)
  const base = new T.Color('#aa8954'), light = new T.Color('#ffe3a0')
  const dark = new T.Color(0x694729)
  const shade = new T.Color()
  for (let j = 0; j <= rows; j++) {
    const t = j / rows
    const crown = Math.min(t * 2.5, 1)
    const drop = Math.max(0, (t - 0.4) / 0.6)
    const arc = crown * Math.PI / 2
    const part = -0.42 * (1 - T.MathUtils.smoothstep(crown, 0.32, 0.94))
    for (let i = 0; i <= columns; i++) {
      const index = j * (columns + 1) + i
      const u = i / columns
      const phase = 24 * Math.PI * u
      const wave = Math.sin(drop * 7 + 0.45 * Math.sin(phase / 2))
      const opening = 1.08 * T.MathUtils.smoothstep(crown, 0.32, 1) - 0.18 * drop + 0.1 * wave * drop
      const angle = part + Math.PI + (1 - 2 * u) * (Math.PI - opening)
      const ridge = Math.cos(phase)
      const radius = Math.sin(arc) * (
        (hatted ? 0.364 + 0.028 * T.MathUtils.smoothstep(crown, 0.82, 1) : 0.397)
        + 0.009 * ridge + drop * (0.045 * wave - 0.035)
      )
      const y = (hatted ? 0.35 : 0.398) * Math.cos(arc)
        - drop * (0.606 + 0.035 * Math.sin(phase / 2) + 0.018 * ridge * drop ** 4)
      positions.setXYZ(index, radius * Math.cos(angle), y, radius * Math.sin(angle))
      const side = Math.min(u, 1 - u)
      const streak = Math.min(Math.abs(side - 0.04), Math.abs(side - 0.32))
      const lowlight = Math.min(Math.abs(side - 0.144), Math.abs(side - 0.415))
      shade.copy(base).lerp(light, (1 - T.MathUtils.smoothstep(streak, 0, 0.048)) * crown * 0.46)
        .lerp(dark, (1 - T.MathUtils.smoothstep(lowlight, 0, 0.058)) * crown * 0.52)
        .multiplyScalar(0.93 + 0.12 * ridge)
      colors.setXYZ(index, shade.r, shade.g, shade.b)
    }
  }
  geometry.setAttribute('color', colors)
  geometry.computeVertexNormals()
  const hair = new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }))
  hair.castShadow = true
  return hair
}
