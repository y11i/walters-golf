import * as T from 'three'

// Use the 162 vertices of a subdivided icosahedron as dimple centers.
// Measure on the sphere so the pattern crosses the UV seam and poles intact.
function dimpleCenters() {
  const grid = new T.IcosahedronGeometry(1, 3)
  const positions = grid.getAttribute('position')
  const unique = new Map()
  for (let i = 0; i < positions.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(positions, i)
    unique.set(
      p
        .toArray()
        .map((v) => Math.round(v * 10000))
        .join(','),
      p,
    )
  }
  grid.dispose()
  const points = [...unique.values()]
  return points.map((center) => {
    let spacing = Infinity
    for (const p of points) if (p !== center) spacing = Math.min(spacing, p.distanceTo(center))
    return { center, radius: spacing * 0.41 }
  })
}

function surfaceMap(data, width, height, format) {
  const map = new T.DataTexture(data, width, height, format)
  map.wrapS = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Bake once. Object-space normals give each hollow a sunlit lip without
// adding geometry or doing any dimple calculations during the swing.
export function golfBallMaterial() {
  const width = 768,
    height = width / 2
  const dimples = dimpleCenters()
  const normals = new Uint8Array(width * height * 4)
  const occlusion = new Uint8Array(width * height).fill(255)
  const p = new T.Vector3(),
    normal = new T.Vector3()
  for (let j = 0; j < height; j++) {
    const latitude = Math.PI * ((j + 0.5) / height - 0.5)
    const y = Math.sin(latitude),
      ring = Math.cos(latitude)
    const row = dimples.filter((d) => Math.abs(d.center.y - y) < d.radius)
    for (let i = 0; i < width; i++) {
      const pixel = j * width + i
      const phi = (2 * Math.PI * (i + 0.5)) / width
      p.set(-ring * Math.cos(phi), y, ring * Math.sin(phi))
      normal.copy(p)
      for (const { center, radius } of row) {
        const r2 = p.distanceToSquared(center) / (radius * radius)
        if (r2 >= 1) continue
        // Tilt toward the center, rolling the edge back into the shell.
        const slope = (0.325 * (1 - r2 ** 3)) / radius
        normal
          .multiplyScalar(1 - slope * p.dot(center))
          .addScaledVector(center, slope)
          .normalize()
        occlusion[pixel] = Math.round(255 - 31 * (1 - r2))
        break
      }
      normals[4 * pixel] = Math.round((normal.x + 1) * 127.5)
      normals[4 * pixel + 1] = Math.round((normal.y + 1) * 127.5)
      normals[4 * pixel + 2] = Math.round((normal.z + 1) * 127.5)
      normals[4 * pixel + 3] = 255
    }
  }
  return new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.55,
    normalMap: surfaceMap(normals, width, height, T.RGBAFormat),
    normalMapType: T.ObjectSpaceNormalMap,
    aoMap: surfaceMap(occlusion, width, height, T.RedFormat),
  })
}
