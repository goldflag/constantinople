// Halters: a slack rope from the hand of whoever leads an animal to its head. One small tube, bent in the vertex shader, drawn once for all of them.
import * as THREE from 'three/webgpu'
import { Fn, attribute, cameraPosition, cross, float, mix, normalize, positionGeometry, positionWorld, sin, smoothstep, varyingProperty, vec3, vec4 } from 'three/tsl'
import { lit, motion, restlessOut } from '../engine/shading.js'
import { velocityOut } from '../engine/archmat.js'

const MOST = 64, SEG = 10, SIDES = 5, R = 0.011
export class Ropes {
  constructor(world, life) {
    this.life = life
    const P = [], idx = []
    for (let i = 0; i <= SEG; i++) for (let k = 0; k < SIDES; k++) P.push(i / SEG, Math.cos((k / SIDES) * 6.2832), Math.sin((k / SIDES) * 6.2832))
    for (let i = 0; i < SEG; i++) for (let k = 0; k < SIDES; k++) { const a = i * SIDES + k, b = i * SIDES + ((k + 1) % SIDES); idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES) }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    g.setIndex(idx)
    this.data = ['ra', 'rb', 'pa', 'pb'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a })
    g.instanceCount = 1
    const m = new THREE.NodeMaterial(), vN = varyingProperty('vec3', 'ropeN'), vOld = varyingProperty('vec3', 'ropeOld')
    m.lights = m.fog = false
    m.positionNode = Fn(() => {
      const t = positionGeometry.x, curve = (a, b) => mix(a, b, t).sub(vec3(0, sin(t.mul(Math.PI)).mul(0.17), 0))
      const a = attribute('ra', 'vec3'), b = attribute('rb', 'vec3'), d = normalize(b.sub(a)), side = normalize(cross(d, vec3(0, 1, 0))), up = cross(side, d), n = side.mul(positionGeometry.y).add(up.mul(positionGeometry.z)).toVar(), p = curve(a, b).add(n.mul(R)).toVar()
      vN.assign(n)
      vOld.assign(curve(attribute('pa', 'vec3'), attribute('pb', 'vec3')).add(n.mul(R)).sub(p))
      return p
    })()
    m.colorNode = Fn(() => {
      const p = positionWorld, n = normalize(vN)
      velocityOut.assign(motion(p, vOld))
      restlessOut.assign(smoothstep(0, 0.0012, vOld.length().div(cameraPosition.distance(p))).mul(0.5))
      return vec4(lit({ albedo: vec3(0.33, 0.25, 0.16), normal: n, geo: n, rough: float(0.9), metal: float(0), ao: float(1) }), 1)
    })()
    this.mesh = new THREE.Mesh(g, m)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.mesh.name = 'halters'
    world.scene.add(this.mesh)
    this.old = new Map()
  }
  hide() { this.mesh.visible = false }
  /** World position of a point of a bone of o. */
  point(o, bone, q, out) {
    const { rig, clip } = o, f = Math.min(clip.frames - 1, o.f | 0), m = clip.matrices, i = (f * rig.B + bone) * 12, k = o.size, g = o.girth * k, c = Math.cos(o.yaw), s = Math.sin(o.yaw)
    const x = (m[i] * q[0] + m[i + 1] * q[1] + m[i + 2] * q[2] + m[i + 3]) * g, y = (m[i + 4] * q[0] + m[i + 5] * q[1] + m[i + 6] * q[2] + m[i + 7]) * k, z = (m[i + 8] * q[0] + m[i + 9] * q[1] + m[i + 10] * q[2] + m[i + 11]) * g
    out[0] = o.x + x * c - z * s; out[1] = o.y + y - (o.beast ? z * o.slope : 0); out[2] = o.z + x * s + z * c
    return out
  }
  update() {
    const { life, data, old } = this, [ra, rb, pa, pb] = data
    let n = 0
    for (const o of life.crowd.live) {
      if (!o.led || o.away > 45 || n >= MOST) continue
      const l = o.leader, hand = l.rig.bones[l.rig.hand], head = o.rig.bones[o.rig.head]
      if (!hand || !head) continue
      // From under the chin to the palm
      const h = head.head, t = head.tail, a = this.point(l, l.rig.hand, hand.tail, []), b = this.point(o, o.rig.head, [h[0] + (t[0] - h[0]) * 0.55, h[1] + (t[1] - h[1]) * 0.55 - 0.08, h[2] + (t[2] - h[2]) * 0.55], []), q = old.get(o.id)
      ra.array.set(a, n * 3); rb.array.set(b, n * 3); pa.array.set(q ? q[0] : a, n * 3); pb.array.set(q ? q[1] : b, n * 3)
      old.set(o.id, [a, b])
      n++
    }
    if (!n) old.clear()
    this.mesh.visible = n > 0 && life.visible
    this.mesh.geometry.instanceCount = Math.max(1, n)
    for (const a of data) a.needsUpdate = n > 0
  }
}
