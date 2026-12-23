// Thin smoke from hearths, ovens and bakehouses: soft puffs that rise, spread and drift with the wind. Drawn as a sprinkle of opaque points that changes
// every frame; the temporal filter turns it into haze, so no sorting and no blending is needed. Nothing of it is in the shadows.
import * as THREE from 'three/webgpu'
import { Discard, Fn, attribute, cameraPosition, cross, dot, float, fract, max, normalize, positionGeometry, positionWorld, sin, smoothstep, uniform, varyingProperty, vec3, vec4 } from 'three/tsl'
import { motion, noise, restlessOut, shared, skyIrradiance, u } from '../engine/shading.js'
import { velocityOut } from '../engine/archmat.js'

const MOST = 26, PUFFS = 15
export class Smoke {
  /** sources: [[x, y, z, strength]…] */
  constructor(world, sources = []) {
    this.sources = sources
    this.time = shared(uniform(0))
    this.before = shared(uniform(0))
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * PUFFS * 4), 4)
    this.k = new THREE.InstancedBufferAttribute(new Float32Array(MOST * PUFFS), 1)
    this.k.array.forEach((_, i) => (this.k.array[i] = ((i % PUFFS) + ((i * 0.618) % 1) * 0.5) / PUFFS))
    g.setAttribute('at', this.at)
    g.setAttribute('phase', this.k)
    g.instanceCount = 1
    const m = new THREE.NodeMaterial(), vUv = varyingProperty('vec2', 'smokeUv'), vA = varyingProperty('float', 'smokeA'), vOld = varyingProperty('vec3', 'smokeOld')
    m.lights = m.fog = false
    m.side = THREE.DoubleSide
    m.positionNode = Fn(() => {
      const at = attribute('at', 'vec4'), k = attribute('phase', 'float'), q = positionGeometry.xy, seed = fract(at.x.mul(0.37).add(at.z.mul(0.73)))
      const place = (t) => {
        const life = fract(t.div(11).add(k).add(seed)), rise = life.mul(9).sub(life.mul(life).mul(2.6)), gust = sin(t.mul(0.31).add(seed.mul(20))).mul(0.3).add(1), drift = life.mul(life).mul(6.5).mul(gust), sway = sin(life.mul(9).add(seed.mul(30)).add(k.mul(40))).mul(life).mul(0.55)
        return vec4(at.xyz.add(vec3(drift.mul(0.86).add(sway.mul(0.5)), rise, drift.mul(0.5).sub(sway))), life)
      }
      const now = place(this.time).toVar(), old = place(this.before).toVar(), size = now.w.sqrt().mul(1.5).add(0.12), dir = normalize(cameraPosition.sub(now.xyz)), side = normalize(cross(vec3(0, 1, 0), dir)), up = cross(dir, side)
      vUv.assign(q)
      vA.assign(smoothstep(0, 0.06, now.w).mul(smoothstep(1, 0.25, now.w)).mul(at.w))
      vOld.assign(old.w.lessThan(now.w.add(0.001)).select(old.xyz.sub(now.xyz), vec3(0)))
      return now.xyz.add(side.mul(q.x).add(up.mul(q.y)).mul(size))
    })()
    m.colorNode = Fn(() => {
      const p = positionWorld, r = vUv.length(), near = smoothstep(1.5, 5, cameraPosition.distance(p)), a = smoothstep(1, 0.1, r).mul(vA).mul(0.2).mul(near)
      Discard(a.lessThan(noise(float(attribute('phase', 'float').toVarying('smokePh').mul(97)))))
      velocityOut.assign(motion(p, vOld))
      restlessOut.assign(0.12)
      const dir = normalize(p.sub(cameraPosition)), forward = max(dot(dir, u.sunDir), 0).pow(3).mul(0.7).add(0.32)
      return vec4(vec3(0.55, 0.57, 0.6).mul(skyIrradiance(vec3(0, 1, 0)).mul(0.31).add(u.sunColor.mul(forward).mul(0.16))), 1)
    })()
    this.mesh = new THREE.Mesh(g, m)
    this.mesh.name = 'smoke'
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    world.scene.add(this.mesh)
    this.wait = 0
  }
  hide() { this.mesh.visible = false }
  update(dt, eye) {
    this.before.value = this.time.value
    this.time.value += dt
    if (!this.sources.length) return
    if ((this.wait -= dt) > 0) return
    // The nearest hearths smoke; which these are is looked up twice a second
    this.wait = 0.5
    const near = []
    for (const s of this.sources) { const d = Math.hypot(s[0] - eye.x, s[2] - eye.z); if (d < 420) near.push([d, s]) }
    near.sort((a, b) => a[0] - b[0])
    const n = Math.min(MOST, near.length)
    for (let i = 0; i < n; i++) { const [d, s] = near[i], k = s[3] * Math.min(1, (420 - d) / 80); for (let j = 0; j < PUFFS; j++) this.at.array.set([s[0], s[1], s[2], k], (i * PUFFS + j) * 4) }
    this.at.needsUpdate = true
    this.mesh.geometry.instanceCount = Math.max(1, n * PUFFS)
    this.mesh.visible = n > 0
  }
}
