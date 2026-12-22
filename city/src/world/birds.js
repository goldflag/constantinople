// Gulls over the water and swallows over the roofs. Each bird is eight triangles; the vertex shader flies it along wandering
// circles, beats its wings now and then and lets it glide in between.
import * as THREE from 'three/webgpu'
import { Fn, attribute, cos, cross, dFdx, dFdy, float, dot, fract, instanceIndex, cameraPosition, mix, normalize, positionWorld, sin, smoothstep, uniform, vec3, vec4, max } from 'three/tsl'
import { lit, motion, restlessOut, shared } from '../engine/shading.js'
import { velocityOut } from '../engine/archmat.js'

/** Wings as strips: x = side −1 … 1 (0 = body), z = nose − … tail +. */
function shape(gull) {
  const P = [], C = [], idx = [], half = gull
    ? [[0, -0.2, 0.2], [0.22, -0.22, 0.12], [0.52, -0.24, 0.05], [1, 0.02, 0.1]]
    : [[0, -0.16, 0.13], [0.16, -0.17, 0.02], [0.46, -0.08, 0.05], [1, 0.26, 0.3]]
  for (const s of [-1, 1]) {
    const o = P.length / 3
    for (const [x, a, b] of half) { P.push(x * s, 0, a, x * s, 0, b); const tip = gull && x === 1 ? 0.1 : 1; C.push(tip, tip) }
    for (let i = 0; i < 3; i++) { const k = o + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
  }
  // Body: a slim diamond, with the swallow's forked tail
  const o = P.length / 3, y = gull ? 0.13 : 0.12, w = gull ? 0.11 : 0.12
  P.push(0, 0, gull ? -0.42 : -0.3, -w, 0, -0.05, w, 0, -0.05, 0, -y, -0.02, 0, y * 0.8, -0.05, -0.05, 0, gull ? 0.4 : 0.5, 0.05, 0, gull ? 0.4 : 0.5, 0, 0, 0.22)
  C.push(1, 1, 1, 1, 1, 1, 1, 1)
  idx.push(o, o + 1, o + 3, o, o + 3, o + 2, o, o + 4, o + 1, o, o + 2, o + 4, o + 1, o + 5, o + 7, o + 2, o + 7, o + 6, o + 1, o + 7, o + 3, o + 2, o + 3, o + 7, o + 1, o + 4, o + 7, o + 2, o + 7, o + 4)
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.setAttribute('pale', new THREE.Float32BufferAttribute(C, 1))
  g.setIndex(idx)
  return g
}

export class Birds {
  constructor({ scene, heights }) {
    this.time = shared(uniform(0))
    this.before = shared(uniform(0))
    // [x, z, height above ground or sea, radius of the circles, how many]
    const gulls = [[-350, -850, 9, 42, 11], [-150, -900, 10, 50, 9], [-1370, 640, 9, 45, 11], [-820, 600, 9, 48, 11], [-2420, 380, 8, 45, 10], [330, 250, 22, 70, 7], [-320, 740, 11, 45, 9], [-500, -960, 9, 50, 8], [-1000, -1180, 10, 60, 7], [-1250, 800, 6, 60, 6]]
    const swallows = [[-1414, -137, 26, 60, 7], [-60, 120, 34, 70, 8], [-2424, 8, 22, 55, 6], [-560, 40, 24, 50, 6], [-1900, -420, 24, 80, 6], [-3400, -300, 14, 70, 7], [-4326, 1381, 24, 60, 6], [-1100, 350, 24, 70, 6], [-2750, -900, 18, 70, 6]]
    this.meshes = [this.flock(gulls, heights, { gull: true, span: 0.66, speed: 8.5, color: [0.62, 0.62, 0.6], back: [0.34, 0.36, 0.38] }), this.flock(swallows, heights, { gull: false, span: 0.165, speed: 11, color: [0.42, 0.38, 0.33], back: [0.02, 0.024, 0.04] })]
    for (const m of this.meshes) scene.add(m)
  }
  flock(places, heights, { gull, span, speed, color, back }) {
    const g = shape(gull), home = [], n = places.reduce((s, p) => s + p[4], 0)
    for (const [x, z, h, r, count] of places) for (let i = 0; i < count; i++) home.push(x + r * 0.8 * Math.cos(i * 2.4), Math.max(0, heights.at(x, z)) + h * (0.75 + 0.6 * ((i * 0.618) % 1)), z + r * 0.8 * Math.sin(i * 2.4), r)
    g.setAttribute('home', new THREE.InstancedBufferAttribute(new Float32Array(home), 4))
    g.instanceCount = n
    const at = attribute('home', 'vec4'), id = float(instanceIndex), a = fract(id.mul(0.618)), b = fract(id.mul(0.755)), q = attribute('position', 'vec3')
    const turn = a.lessThan(0.5).select(float(-1), float(1)), R = at.w.mul(b.mul(0.5).add(0.4)), rate = float(speed).div(R).mul(turn).mul(a.mul(0.3).add(0.85))
    const path = (t) => {
      const f = t.mul(rate).add(b.mul(6.283)), w = gull ? 0.22 : 0.42
      return at.xyz.add(vec3(cos(f).add(sin(f.mul(2.3).add(a.mul(9))).mul(w)), sin(t.mul(gull ? 0.23 : 0.61).add(a.mul(20))).mul(gull ? 0.06 : 0.12), sin(f).add(cos(f.mul(1.7).add(b.mul(7))).mul(w))).mul(R))
    }
    const place = (t) => {
      const p = path(t).toVar(), ahead = path(t.add(0.12)).toVar(), later = path(t.add(0.5))
      const d = normalize(ahead.sub(p)).toVar(), d2 = normalize(later.sub(ahead)), bank = cross(d, d2).y.mul(gull ? 1.5 : 1.1).clamp(-1, 1)
      const side = normalize(cross(d, vec3(0, 1, 0)).add(vec3(0, bank, 0))).toVar(), up = cross(side, d)
      // Bursts of wing beats between long glides
      const burst = smoothstep(gull ? 0.35 : -0.1, gull ? 0.7 : 0.4, sin(t.mul(gull ? 0.7 : 1.3).add(a.mul(40)))), beat = sin(t.mul(gull ? 17 : 46).add(b.mul(9))).mul(burst)
      const x = q.x.abs(), lift = x.mul(gull ? 0.16 : 0.1).sub(x.mul(x).mul(gull ? 0.12 : 0.06)).add(beat.mul(x.mul(0.42).add(x.mul(x).mul(0.2))))
      return p.add(side.mul(q.x.mul(span))).add(up.mul(q.y.add(lift).mul(span))).sub(d.mul(q.z.mul(span)))
    }
    const m = new THREE.NodeMaterial(), now = place(this.time).toVar()
    m.lights = m.fog = false
    m.side = THREE.DoubleSide
    m.positionNode = now
    const old = place(this.before).sub(now).toVarying('bOld'), pale = attribute('pale', 'float').toVarying('bPale')
    m.colorNode = Fn(() => {
      const p = positionWorld, n = normalize(cross(dFdx(p), dFdy(p))).toVar()
      n.mulAssign(dot(n, cameraPosition.sub(p)).lessThan(0).select(float(-1), float(1)))
      velocityOut.assign(motion(p, old))
      restlessOut.assign(0.9)
      const albedo = mix(vec3(...color), vec3(...back), smoothstep(-0.2, 0.2, n.y)).mul(max(pale, 0.12))
      return vec4(lit({ albedo, normal: n, rough: float(0.7), ao: float(1), sss: vec3(gull ? 0.35 : 0.05), sky: float(1) }), 1)
    })()
    const mesh = new THREE.Mesh(g, m)
    mesh.frustumCulled = false
    mesh.name = gull ? 'gulls' : 'swallows'
    return mesh
  }
  update(dt) {
    this.before.value = this.time.value
    this.time.value += Math.min(dt, 0.1)
  }
}

