// People and animals: loads figures (crowd-draw.js), the plan of the city's life (crowd-sim.js), decides every frame who is drawn and how finely, and draws
// what goes with them: halters, pigeons, smoke. world.life.visible = false hides everybody. Data: tools/life/build.mjs.
import * as THREE from 'three/webgpu'
import { Figures } from './crowd-draw.js'
import { Cast } from './crowd-cast.js'
import { Crowd, decode } from './crowd-sim.js'
import { Pigeons } from './crowd-pigeons.js'
import { Ropes } from './crowd-ropes.js'
import { Smoke } from './crowd-smoke.js'
import { StreetSound } from './crowd-sound.js'
import { others } from '../ui/sound.js'

const FAR = 330, MOST = 2500
const { sin, cos, min, max, sqrt, abs } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c) // Math.hypot takes many times as long
const v = new THREE.Vector3()

export class Life {
  static async load(world) {
    const dir = world.base + 'data/life.', [figures, head, packed] = await Promise.all([
      Figures.load(world),
      fetch(dir + 'json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(dir + 'bin').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null),
    ])
    if (!figures || !head || !packed) return null
    const b = new Uint8Array(packed), data = b[0] === 31 && b[1] === 139 ? await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : packed
    return new Life(world, figures, head, data)
  }
  constructor(world, figures, head, data) {
    Object.assign(this, { world, figures, frame: 0, far: FAR, visible: true, stats: {} })
    measure(figures)
    this.crowd = new Crowd(decode(head, data), new Cast(figures.byIndex))
    this.crowd.sight.fill(0)
    this.pigeons = new Pigeons(this, head.flocks ?? [])
    const { all } = this.crowd, colors = new Uint32Array(all.length * 8)
    all.forEach((o, i) => { o.index = i; colors.set(o.dyes, i * 8) })
    figures.build(colors)
    this.room = new Float32Array(all.length * 13)
    this.lit = new Int32Array(all.length)
    this.spot = new Float32Array(12)
    this.ropes = new Ropes(world, this)
    this.smoke = new Smoke(world, head.smoke)
    this.frustum = new THREE.Frustum()
    this.m = new THREE.Matrix4()
    this.sphere = new THREE.Sphere()
    this.ahead = new THREE.Vector3()
    this.near = { people: 0, hooves: 0, wheels: 0 }
    this.bells = head.bells ?? []
    // Sound says when it is on; hooves and hammers then need every frame
    const listen = (sound) => { this.street = new StreetSound(sound, this, world); others.delete(listen) }
    others.add(listen)
  }
  /** Takes everybody out of the picture, also after an error. */
  stop() {
    this.visible = false
    for (const d of this.figures.draws ?? []) d.visible = false
    this.ropes?.hide()
    this.pigeons?.hide?.()
    this.smoke?.hide()
  }
  update(dt) {
    const { world, figures, crowd } = this, { camera, player } = world, eye = camera.position
    dt = min(dt, 0.1)
    figures.shown = this.visible
    // Also when nobody is shown: then it falls silent
    if (this.street) try { this.street.update() } catch (e) { this.street = null; console.warn('No street noise: ' + e.message) }
    if (!this.visible) return this.off ? undefined : ((this.off = true), this.stop(), this.clearShadows())
    this.off = false
    const feet = player.feet, high = player.fly && eye.y - world.physics.floor(eye.x, eye.z, eye.y) > 4
    const t0 = performance.now()
    crowd.step(dt, eye.x, high ? eye.y : feet.y, eye.z, high)
    this.pigeons.update(dt, eye, high)
    const t1 = performance.now()
    this.draw(dt, eye)
    this.ropes.update()
    this.smoke.update(dt, eye)
    this.pushVisitor(dt)
    const t2 = performance.now(), s = this.stats
    s.step = (s.step ?? 0) * 0.95 + (t1 - t0) * 0.05
    s.gather = (s.gather ?? 0) * 0.95 + (t2 - t1) * 0.05
    s.drawn = figures.drawn
    s.tris = figures.tris
  }
  draw(dt, eye) {
    const { world, figures, crowd, frustum, m, sphere, ahead } = this, { camera, shadows, occlusion } = world, live = crowd.live, far = this.far
    figures.begin(++this.frame)
    m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(m, camera.coordinateSystem, camera.reversedDepth)
    ahead.set(0, 0, -1).applyQuaternion(camera.quaternion)
    // Where the two shadow layers look: a little ahead of the visitor
    const a0 = v.copy(eye).addScaledVector(ahead, 9), sx = a0.x, sz = a0.z, fx = eye.x + ahead.x * 70, fz = eye.z + ahead.z * 70
    let people = 0, hooves = 0, wheels = 0
    const show = (o) => {
      const dx = o.x - eye.x, dy = o.y + o.height * 0.5 - eye.y, dz = o.z - eye.z, front = dx * ahead.x + dy * ahead.y + dz * ahead.z
      if (front < -40 || front > far) return
      const away = hypot(dx, dy, dz)
      if (away > far || (front < -3 && away > 40)) return
      if (away < 40 && !o.beast) people += 1 - away / 40
      if (o.v > 0.2 && away < 45 && o.role === 'handcart') wheels += (1 - away / 45) ** 2
      else if (o.v > 0.2 && away < 45 && o.beast && o.radius > 0.4) hooves += (1 - away / 45) ** 2
      if (o.tow && o.leader.v > 0.2 && away < 60) wheels += (1 - away / 60) ** 2
      sphere.center.set(o.x, o.y + o.height * 0.5, o.z)
      sphere.radius = o.height * 0.62 + (o.beast ? o.height * 0.35 : 0)
      let seen = frustum.intersectsSphere(sphere)
      if (seen && away > 9 && occlusion?.active) {
        // Behind a house? Asked anew every few frames
        if ((this.frame + o.id) % 5 === 0 || this.frame - o.checked > 6) { o.hidden = occlusion.sphere(o.x, sphere.center.y, o.z, sphere.radius); o.checked = this.frame }
        seen = !o.hidden
      }
      const near = abs(o.x - sx) < 17 && abs(o.z - sz) < 20, mid = away < 150 && abs(o.x - fx) < 112 && abs(o.z - fz) < 130
      const shade = near ? 2 : mid && (seen || away < 40) ? 1 : 0
      if (!seen && !shade) return
      if (o.unit) crowd.sight[o.unit] = crowd.frame
      const fade = away > far - 25 ? max(0.02, (far - away) / 25) : 1, { rig, clip } = o
      let { x, y, z } = o
      if (o.on) { const r = this.saddle(o); x = r.x; y = r.y; z = r.z }
      figures.add(o.index, rig.id, o.meshes, x, y, z, o.yaw, o.size * fade, o.girth, o.slope * (o.beast || o.tow ? 1 : 0), o.look, clip.first + o.f, o.was ? o.was.first + o.g : o.sway > 0 ? o.other.first + (o.f / clip.frames) * o.other.frames : 0, o.was ? o.blend * o.blend * (3 - 2 * o.blend) : clip === o.walk ? o.sway : 0, away, seen, shade, this.room, this.light(o, x, y, z))
    }
    for (const o of live) show(o)
    for (const o of crowd.behind) show(o)
    for (const c of crowd.cells.values()) {
      const d = hypot(c.x - eye.x, c.z - eye.z)
      if (d > far + 30) continue
      // Those far off or out of sight need not breathe
      sphere.center.set(c.x, c.list[0].y + 2, c.z)
      sphere.radius = 34
      if (d > 45 && !frustum.intersectsSphere(sphere)) continue
      for (const o of c.list) { o.away = hypot(o.x - eye.x, o.z - eye.z); crowd.idle(o, dt); show(o) }
    }
    this.pigeons.draw(show)
    figures.finish()
    // Not more than the computer can bear: the limit moves in when the streets are full
    if (figures.drawn > MOST) this.far = max(120, this.far - 2)
    else if (this.far < FAR && figures.drawn < MOST * 0.85) this.far = min(FAR, this.far + 1)
    this.near = { people, hooves, wheels }
    // Shadows: the fine layer every frame, the coarse one every other
    this.a ??= new THREE.Vector3(); this.b ??= new THREE.Vector3()
    if (figures.draws[2].visible || this.shaded) shadows.moving(0, this.a.set(sx, eye.y - 1.5, sz), figures.scenes[0])
    if (this.frame % 2 || !this.shaded) shadows.moving(1, this.b.set(fx, eye.y - 1.5, fz), figures.scenes[1])
    this.shaded = true
    figures.touchdown(eye, ahead)
  }
  /** The baked light where somebody stands: once for those who stay, every few frames for those who walk. Returns its place in `room`. */
  light(o, x, y, z) {
    const { room } = this, r = o.index * 13, was = this.lit[o.index]
    if (was && (o.still || this.frame - was < 6)) return r
    this.lit[o.index] = this.frame
    room[r + 12] = 0
    for (const p of this.world.probes ?? []) { const w = p.sample(x, y + min(1.2, o.height * 0.7), z, this.spot); if (w > room[r + 12]) { for (let k = 0; k < 12; k++) room[r + k] = this.spot[k]; room[r + 12] = w } }
    return r
  }
  clearShadows() { if (!this.shaded) return; const { shadows, camera } = this.world; for (const k of [0, 1]) shadows.moving(k, camera.position, this.figures.scenes[k]); this.figures.slots = 0; this.figures.touchdown(camera.position, { x: 0, z: 0 }); this.shaded = false }
  /** Where the rider sits: on the moving back of the animal. */
  saddle(o) {
    const m = o.on, { rig } = m, f = Math.min(m.clip.frames - 1, m.f | 0), at = m.clip.matrices, i = (f * rig.B + rig.back) * 12, [bx, by, bz] = this.figures.byIndex[m.meshes[0]].back, k = m.size
    const px = (at[i] * bx + at[i + 1] * by + at[i + 2] * bz + at[i + 3]) * k, py = (at[i + 4] * bx + at[i + 5] * by + at[i + 6] * bz + at[i + 7]) * k, pz = (at[i + 8] * bx + at[i + 9] * by + at[i + 10] * bz + at[i + 11]) * k
    const [hx, hy, hz] = o.clip.hips, c = cos(m.yaw), s = sin(m.yaw), u = px - hx * o.size, w = pz - hz * o.size
    return (this.at ??= {}), (this.at.x = m.x + u * c - w * s), (this.at.z = m.z + u * s + w * c), (this.at.y = m.y + py - (hy - 0.1) * o.size + (m.meshes.length > 1 ? 0.04 : 0)), this.at
  }
  /** A walking visitor does not go through people who stand: he is pushed gently aside. */
  pushVisitor() {
    const { player, physics } = this.world, p = player.feet
    if (player.fly || !player.enabled) return
    let moved = false
    const push = (o) => {
      if (o.away > 1.2 || Math.abs(o.y - p.y) > 1.2) return
      const r = o.radius + 0.24, dx = p.x - o.x, dz = p.z - o.z, d = hypot(dx, dz)
      if (d < r && d > 1e-3) { const k = min(0.06, (r - d) * 0.35); p.x += (dx / d) * k; p.z += (dz / d) * k; moved = true }
    }
    for (const o of this.crowd.live) push(o)
    this.crowd.around(p.x, p.z, 1.2, push)
    if (moved) { physics.resolve(p); player.sync() }
  }
}

/** What the simulation wants to know about rigs and meshes: where the hips are in a clip, how high the back of an animal is. */
function measure(figures) {
  for (const rig of figures.rigs.values()) {
    const find = (...names) => { for (const n of names) { const i = rig.bones.findIndex((b) => b.name.toLowerCase() === n); if (i >= 0) return i } return 0 }
    const hip = find('pelvis', 'hips', 'root'), h = rig.bones[hip].head
    rig.back = find('loin', 'chest', 'root')
    rig.hand = find('handr', 'hand.r', 'prop')
    for (const c of rig.clips.values()) {
      const m = c.matrices.subarray(hip * 12, hip * 12 + 12)
      c.hips = [0, 1, 2].map((k) => m[k * 4] * h[0] + m[k * 4 + 1] * h[1] + m[k * 4 + 2] * h[2] + m[k * 4 + 3])
    }
  }
  const pos = figures.geometry.position.array, idx = figures.geometry.index.array
  for (const m of figures.byIndex) {
    const b = m.rig.bones, near = b[m.rig.back].head, { first, count } = figures.ranges[m.lods[Math.min(1, m.lods.length - 1)].range]
    let top = 0
    for (let i = first; i < first + count; i++) { const o = idx[i] * 3; if (Math.abs(pos[o]) < 0.08 && Math.abs(pos[o + 2] - near[2] - 0.05) < 0.14 && pos[o + 1] > top) top = pos[o + 1] }
    m.back = [0, top || near[1], near[2]]
  }
}
