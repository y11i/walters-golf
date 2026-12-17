import * as T from 'three'
import { random } from './holes.js'

// A cylindrical panorama painted at startup. The camera can turn through 360°.
export function alpineSky() {
  const rnd = random(735),
    canvas = document.createElement('canvas')
  const W = (canvas.width = 4096),
    H = (canvas.height = 1024),
    c = canvas.getContext('2d')
  function gradient(y1, y2, ...stops) {
    const g = c.createLinearGradient(0, y1, 0, y2)
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s))
    return g
  }
  function poly(points, color) {
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
  c.fillStyle = gradient(0, 745, '#0962c8', '#1a91ef', '#27a8f5', '#b3edff', '#fcffea')
  c.fillRect(0, 0, W, H)
  // Sunlit, scalloped cumulus banks with blue undersides.
  function cloud(x, y, s) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    const puffs = []
    for (let i = 0; i < 34; i++) {
      const a = rnd() * 2 - 1,
        r = (1 - Math.abs(a)) ** 0.8 * 52 + rnd() * 18 + 7
      puffs.push([a * 172, -r * 0.56 - rnd() * r * 0.35, r])
    }
    function stamp(offset, color) {
      c.beginPath()
      for (const [cx, cy, r] of puffs) {
        c.moveTo(cx + r * 1.34, cy + offset)
        c.ellipse(cx, cy + offset, r * 1.34, r * 0.92, 0, 0, Math.PI * 2)
      }
      c.fillStyle = color
      c.fill()
    }
    stamp(0, gradient(-130, 15, '#ffffff', '#fffef3', '#ddf6ff', '#bce7fc'))
    c.globalAlpha = 0.55
    for (let i = 0; i < 19; i++) {
      const a = rnd() * 2 - 1,
        r = (1 - Math.abs(a)) * 31 + rnd() * 18 + 4
      c.fillStyle = gradient(-r * 1.7, 9, '#fff', '#c1eaff')
      c.beginPath()
      c.ellipse(a * 193, -r * 0.35, r * 1.34, r * 0.85, 0, 0, 7)
      c.fill()
    }
    c.restore()
  }
  for (let i = 0; i < 18; i++) cloud(i * 237 - 110, 488 + rnd() * 112, 0.52 + rnd() * 0.92)
  for (const [x, y, s] of [
    [175, 295, 1.02],
    [900, 376, 0.55],
    [1540, 307, 0.88],
    [2250, 306, 1.3],
    [3080, 340, 1.2],
    [3840, 270, 0.92],
  ])
    cloud(x, y, s)
  // Broken ridgelines, crags and fragmented snow fields.
  function rough(a, b, scale) {
    if (Math.abs(a[0] - b[0]) < 4) return [a]
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (rnd() - 0.5) * scale]
    return [...rough(a, m, scale * 0.59), ...rough(m, b, scale * 0.59)]
  }
  for (let layer = 0; layer < 2; layer++) {
    let x = -180
    while (x < W + 340) {
      const w = 140 + rnd() * 200,
        y = (layer ? 458 : 405) + rnd() * 122
      const apex = [x, y],
        left = [x - w, 785],
        right = [x + w * 1.1, 788]
      const l = rough(left, apex, 85),
        r = rough(apex, right, 78)
      const spine = rough(apex, [x - w * 0.32, 796], 53)
      poly([...l, ...spine], gradient(y, 790, layer ? '#76a3c5' : '#a2c4dc', '#96c6d8', '#c5eced'))
      poly(
        [...r, right, ...spine.slice().reverse()],
        gradient(y, 790, layer ? '#4c77a7' : '#749ec6', '#75a5c6', '#c6e9ee'),
      )
      for (const [line, side] of [
        [l, -1],
        [r, 1],
      ]) {
        for (let i = 0; i < line.length - 2; i++) {
          const [a, b] = line[i],
            len = rnd() * 95
          poly(
            [[a, b], line[i + 2], [a + len * side * 0.41 - 20, b + len + 31]],
            rnd() > 0.48 ? '#ecfbff21' : '#254d8c21',
          )
        }
        const top = [...line, apex].filter((p) => p[1] < Math.min(568, y + 97)).sort((a, b) => a[0] - b[0])
        if (top.length < 2) continue
        const edge = top.map(([u, v]) => [
          u + (rnd() - 0.5) * 9,
          v + (1 - Math.min(1, Math.abs(u - x) / 100)) * (16 + rnd() ** 2 * 38),
        ])
        poly([...top, ...edge.reverse()], side < 0 ? '#f8fdff' : '#c3e2f7')
      }
      x += 125 + rnd() * 162
    }
  }
  for (let i = 0; i < 3; i++) {
    const ridge = Array.from({ length: W + 1 }, (_, x) => [
      x,
      588 +
        i * 48 +
        25 * Math.sin(x * 0.011 + i * 2.9) +
        18 * Math.cos(x * 0.022 + i) -
        rnd() * (5 + i * 3),
    ])
    poly(
      [[0, H], ...ridge, [W, H]],
      gradient(570 + i * 42, 800, ['#6299b8', '#4a8d9e', '#397f87'][i], '#aad6cb'),
    )
  }
  const map = new T.CanvasTexture(canvas)
  map.wrapS = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  const sky = new T.Mesh(
    new T.SphereGeometry(930, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { map: { value: map }, yaw: { value: 0 }, dusk: { value: 0 } },
      vertexShader:
        'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 v;uniform sampler2D map;uniform float yaw;uniform float dusk;
   void main(){vec3 n=normalize(v);
     vec2 uv=vec2(atan(n.x,-n.z)/3.14159265+yaw,.284+asin(n.y)*2.06);
     uv.x=fract(uv.x)*.932;
     vec4 tex=texture2D(map,uv);
     float edge=smoothstep(.0,.065,fract(uv.x));
     tex=mix(texture2D(map,vec2(.932+fract(uv.x),uv.y)),tex,edge);
     vec3 glow=vec3(1.,.45,.19)*smoothstep(.073,.41,n.y+ .22)*(1.-smoothstep(.01,.34,n.y));
     gl_FragColor=vec4(mix(tex.rgb,tex.rgb*vec3(1.09,.65,.64)+glow*.48,dusk),1.);
     #include <colorspace_fragment>
   }`,
    }),
  )
  sky.renderOrder = -2
  return sky
}
