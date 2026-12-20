import { cupRadius } from './physics.js'
import { cards, material } from './foliage'
import { forest } from './forest'
import { resort } from './resort'
import { models } from './models'
import * as T from 'three'
import { boundary, height, shore, bunker, greenEdge, fairway, center, random } from './holes.js'

const vertexShader = `
attribute vec4 course; attribute float bounds;
varying float ob; varying vec3 p; varying vec2 downhill; varying vec4 zone; varying float light;
void main(){
  ob=bounds; downhill=normal.xz; p=position;zone=course;light=clamp(dot(normal,normalize(vec3(.63,1.,.35))),0.,1.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader = `
varying float ob; varying vec3 p; varying vec2 downhill; varying vec4 zone; varying float light;
uniform bool parkland; uniform vec2 pin; uniform vec4 putting; uniform sampler2D shade; uniform float lengthZ;uniform float warm;
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float stripe(float x){return smoothstep(-.08,.08,sin(x*3.141593));}
void main(){
  float d=distance(p,cameraPosition),g=zone.x,b=zone.y,l=zone.z,f=zone.w;
  vec2 q=p.xz;
  if(distance(q,pin)<${cupRadius}) discard;
  float grain=(noise(q*vec2(155.,65.))-.5)*.095*(1.-smoothstep(5.,24.,d))+(noise(q*29.)-.5)*.042*(1.-smoothstep(12.,55.,d));
  float broad=noise(q*.24)*.06+noise(q*.055)*.085;
  vec3 col=vec3(.216,.527,.186)+broad+grain;
  float check=stripe((p.z+p.x*.36)/10.)*.063+stripe((p.x-p.z*.36)/10.)*.036;
  col=mix(col,vec3(.435,.737,.215)+check+grain+broad*.43,1.-smoothstep(-.24,.24,f));
  col=mix(col,vec3(.31,.63,.18)+grain+broad,1.-smoothstep(2.26,2.61,g));
  col=mix(col,vec3(.575,.806,.295)+stripe((p.x+p.z*.34)/3.)*.028+grain*.62,1.-smoothstep(-.08,.08,g));
  vec2 tee=abs(q-vec2(0.,lengthZ));
  float box=max(tee.x-5.6,tee.y-4.6);
  col=mix(col,vec3(.47,.758,.218)+.049*stripe((p.z-lengthZ+.8)/1.63)+grain+broad*.53,1.-smoothstep(.03,.085,box));
  col=mix(col,vec3(.52,.36,.17),1.-smoothstep(.04,.23,b));
  col=mix(col,vec3(1.,.871,.583)+grain+broad*.51-.095*smoothstep(-.8,0.,b),1.-smoothstep(-.16,.045,b));
  col=mix(vec3(.74,.633,.399)+grain,col,smoothstep(.35,1.35,l));
  col=mix(col,vec3(.16,.435,.18)+broad+grain,1.-smoothstep(-.4,0.,ob));
  col=mix(col,vec3(.99,.98,.90),1.-smoothstep(.23,.51,abs(ob)));
  if(parkland){
    // The cart path crosses the tee hollow, then hugs the left bank.
    float pathX=-24.+19.*sin(p.z*.007)+3.*sin(p.z*.033)+35.*smoothstep(367.,430.,p.z);
    col=mix(col,vec3(.62,.61,.54)+grain,1.-smoothstep(1.15,1.35,abs(p.x-pathX)));
  }
  col*=.75+light*.31;
  vec2 st=(q+vec2(130.,110.))/vec2(260.,lengthZ+175.);
  col*=texture2D(shade,st).rgb;
  col*=mix(vec3(1.),vec3(1.19,.94,.81),warm);
  col=mix(col,vec3(.72,.892,.98),smoothstep(40.,640.,d)*.72);
  // One grid on the actual putting surface. Each moving mark slides down
  // its local slope, with a longer stroke on the steeper sections.
  if(putting.w>0. && g<0.){
    vec2 delta=putting.xy-pin;
    float u=clamp(dot(q-pin,delta)/max(.01,dot(delta,delta)),0.,1.);
    float fade=(1.-smoothstep(2.,5.,length(q-pin-u*delta))) * smoothstep(0.,.75,-g);
    vec2 grid=q/1.5, width=fwidth(grid);
    vec2 cell=fract(grid+.5)-.5;
    vec2 lines=1.-smoothstep(vec2(0.),width*1.15,abs(cell));
    col=mix(col,vec3(.10,.42,.27),.31*max(lines.x,lines.y)*fade);
    float cycle=fract(putting.z*.58);
    vec2 offset=abs(cell-downhill*22.*(cycle-.5));
    vec2 marks=1.-smoothstep(vec2(.013),vec2(.025)+width,offset);
    float pulse=sin(cycle*3.141593)*smoothstep(.001,.012,length(downhill));
    col=mix(col,vec3(1.,1.,.92),.85*marks.x*marks.y*pulse*fade);
  }
  gl_FragColor=vec4(col,1.);
}`
function terrain(scene, h, putting) {
  const w = 260,
    d = h.length + 175
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = Math.round((d / w) * 1536)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.scale(canvas.width / w, canvas.height / d)
  ctx.translate(130, 110)
  const shade = new T.CanvasTexture(canvas)
  shade.flipY = false
  const geo = new T.PlaneGeometry(w, d, Math.ceil(w * 1.3), Math.ceil(d * 1.3))
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, 0, d / 2 - 110)
  const pos = geo.attributes.position,
    bounds = new Float32Array(pos.count),
    zone = new Float32Array(pos.count * 4)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    pos.setY(i, height(h, x, z))
    bounds[i] = boundary(h, x, z)
    zone.set([greenEdge(h, x, z), bunker(h, x, z), shore(h, x, z), fairway(h, x, z)], i * 4)
  }
  geo.setAttribute('bounds', new T.BufferAttribute(bounds, 1))
  geo.setAttribute('course', new T.BufferAttribute(zone, 4))
  geo.computeVertexNormals()
  scene.add(
    new T.Mesh(
      geo,
      new T.ShaderMaterial({
        uniforms: {
          putting: { value: putting },
          parkland: { value: !!h.parkland },
          shade: { value: shade },
          warm: { value: h.dusk || 0 },
          pin: { value: new T.Vector2(h.pinX,h.pinZ) },
          lengthZ: { value: h.length },
        },
        vertexShader,
        fragmentShader,
      }),
    ),
  )
  return (x, z, w, d, opacity = 0.54) => {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(0.31)
    ctx.scale(w, d)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, 'rgba(5,38,65,' + opacity + ')')
    g.addColorStop(0.63, 'rgba(5,38,60,' + opacity * 0.8 + ')')
    g.addColorStop(1, 'rgba(5,38,60,0)')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
}
function lake(scene, h) {
  const geo = new T.PlaneGeometry(270, h.length + 174)
  geo.rotateX(-Math.PI / 2)
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
 varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p;uniform float time;
 void main(){
   vec3 v=normalize(cameraPosition-p);
   float u=p.x,z=p.z,t=time;
   float f=sin(z*2.4+.77*sin(u*.82+t)+t)*cos(z*3.65+sin(u*1.33-t*.88));
   float r=sin(z*7.8+sin(u*1.6+t)+t)*cos(u*.7-z*2.2+t*.51);
   vec3 col=mix(vec3(.18,.735,.82),vec3(.105,.54,.787),smoothstep(.1,.32,v.y));
   col+=vec3(.11,.065,.04)*f*.48+smoothstep(.85,1.,r)*.16+smoothstep(.92,.995,f)*.44;
   col+=.12*(1.-smoothstep(.03,.21,v.y));
   gl_FragColor=vec4(col,1.);
 }`,
  })
  const m = new T.Mesh(geo, mat)
  m.position.z = h.length * 0.5 - 23
  scene.add(m)
  return mat.uniforms.time
}
export function landscape(scene, h) {
  const putting = new T.Vector4(0, 0, 0, 0),
    shadow = terrain(scene, h, putting),
    time = lake(scene, h),
    rnd = random(h.length * 13)
  const animate = resort(scene, h, shadow)
  const batches = new Map(),
    obj = new T.Object3D()
  const geometries = {
    bush: cards('bush'),
    pine: cards('pine'),
    fir: cards('fir'),
    oak: cards('oak'),
    chalet: models.Clubhouse.clone(),
    box: new T.BoxGeometry(),
    stone: models.Granite.clone(),
    shrub: cards('shrub'),
    flower: models.Bloom.clone(),
  }
  const pos = geometries.stone.attributes.position,
    uv = []
  for (let i = 0; i < pos.count; i++)
    uv.push(pos.getX(i) * 0.75 + pos.getZ(i) * 0.27, pos.getY(i) * 0.8 + pos.getZ(i) * 0.56)
  geometries.stone.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  function add(kind, color, x, y, z, w, a, d, rx = 0, ry = 0, rz = 0) {
    obj.position.set(x, y, z)
    obj.rotation.set(rx, ry, rz)
    obj.scale.set(w, a, d)
    obj.updateMatrix()
    if (!batches.has(kind)) batches.set(kind, [])
    batches.get(kind).push([obj.matrix.clone(), new T.Color(color)])
  }
  const box = (...args) => add('box', ...args)
  const [hx, hz] = h.lodge
  for (const { x, y, z, k, color, kind, yaw } of forest(h).trees) {
    add(kind, color, x, y, z, k * 1.15, k, k * 1.15, 0, yaw)
    shadow(x - k * 0.26, z - k * 0.1, k * 0.57, k * 0.21)
  }
  for (let i = 0; i < 390; i++) {
    const z = rnd() * (h.length + 100) - 72,
      x = (rnd() - 0.5) * 215
    if (
      (h.elbow && fairway(h, x, z) < 6) ||
      (Math.abs(x - center(h, z)) < 28 && z > -24) ||
      height(h, x, z) < 0.5 ||
      (Math.abs(x - hx) < 18 && Math.abs(z - hz) < 19)
    )
      continue
    const size = 1 + rnd() * 3.6
    add('shrub', rnd() < 0.5 ? 0xf9ffc8 : 0xd1faff, x, height(h, x, z) - 0.06, z, size, size * 0.92, size)
    shadow(x, z, size * 1.45, size)
  }
  for (let i = 0; i < 540; i++) {
    const x = (rnd() - 0.5) * 204,
      z = rnd() * (h.length + 65) - 52
    if (Math.abs(shore(h, x, z)) > 4) continue
    const s = 0.6 + rnd() * 2.8
    add(
      'stone',
      rnd() > 0.5 ? 0xe3e4d9 : 0xb3c2ce,
      x,
      height(h, x, z) - 0.2,
      z,
      s,
      s * 0.64,
      s * 0.85,
      0.1,
      rnd() * 6,
      0.1,
    )
  }
  function flowers(x, z, r, count) {
    for (let i = 0; i < count; i++) {
      const a = rnd() * 6.28,
        s = rnd() * r,
        X = x + Math.sin(a) * s,
        Z = z + Math.cos(a) * s * 0.42
      const y = height(h, X, Z),
        size = 0.07 + rnd() * 0.16
      if (y < 0.6 || bunker(h, X, Z) < 0.4 || greenEdge(h, X, Z) < 0) continue
      add('bush', 0xcef9b2, X, y + 0.04, Z, size * 1.7, size, size * 1.4)
      add(
        'flower',
        [0xff769c, 0xfffbee, 0xffcb39, 0xfe5375][i % 4],
        X,
        y + size * 1.2,
        Z,
        size * 0.84,
        size * 0.79,
        size * 0.84,
        0.47,
        a,
      )
    }
  }
  for (let k of [-1, 1]) {
    for (let i = 0; i < 5; i++) flowers(k * (7 + rnd() * 4), h.length - 5 - i * 1.9, 2, 42)
    if (!h.parkland) for (let i = 0; i < 7; i++) flowers(k * (23 + rnd() * 4), -14 + i * 4, 3, 50)
  }
  shadow(hx - 3, hz, 23, 12)
  add('chalet', 0xffffff, hx, height(h, hx, hz), hz, 1, 1, 1, 0, hx > 0 ? -0.27 : 0.27)
  if (h.name === 'Mirror Lake') {
    const x0 = -37, z0 = 71, len = 104
    for (let i = 0; i <= len; i += 2) {
      const z = z0 - len / 2 + i,
        x = x0 + Math.sin((i / len) * Math.PI) * 3
      const y = 2.2 + 1.3 * Math.sin((Math.PI * i) / len)
      box(0xbc8050, x, y, z, 4.6, 0.43, 2.22)
      for (let k of [-1, 1]) {
        box(0x845136, x + k * 2.1, y * 0.5, z, 0.25, y + 2.6, 0.27)
        box(0xf1bc72, x + k * 2.1, y + 1.18, z, 0.27, 0.21, 2.33)
      }
    }
  }
  if (h.name === 'Lodge Lane')
    for (let i = -25; i < 27; i += 2) box(0x998d71, i, height(h, i, -17) + 0.45, -17, 2, 1.12, 0.8)
  for (const [kind, items] of batches) {
    const inst = new T.InstancedMesh(
      geometries[kind],
      material(kind) ??
        new T.MeshLambertMaterial({
          vertexColors: !!geometries[kind].attributes.color,
          side: T.DoubleSide,
        }),
      items.length,
    )
    // Move nearby foliage out of the camera corridor in deep rough.
    if (['pine', 'fir', 'oak', 'shrub', 'stone'].includes(kind)) {
      inst.material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <project_vertex>',
          `
         #include <project_vertex>
         vec2 delta=instanceMatrix[3].xz-cameraPosition.xz;
         if(dot(delta,delta)<89.)gl_Position=vec4(2.,2.,2.,1.);
       `,
        )
      }
    }
    items.forEach(([matrix, col], i) => {
      inst.setMatrixAt(i, matrix)
      inst.setColorAt(i, col)
    })
    scene.add(inst)
  }
  return (t, x, z, reading) => {
    putting.set(x, z, t, reading ? 1 : 0)
    time.value = t
    animate(t)
  }
}
