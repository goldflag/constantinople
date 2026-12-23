// The city arrives in stages. The coarse form of every building comes first and never leaves. Whatever is only drawn from nearby lies in packs
// (tools/stream.mjs); a pack is fetched shortly before one of its meshes comes into range. Until then the next coarser form stands in for it.
import * as THREE from 'three/webgpu'
import { read } from './files.js'

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
const AHEAD = 3 // seconds: how far ahead of a moving visitor packs are fetched

export class Stream {
  constructor() {
    this.chunks = []
    this.arrived = []
    this.stats = { packs: 0, bytes: 0 }
    this.tick = 0
    this.last = new THREE.Vector3(1e9, 0, 0)
    this.speed = 0
    this.redraw = 0
    this.ahead = null // a place to fetch for instead of where the camera is
    this.onmaterials = () => {} // (ids) → these surfaces are near now
    this.onshapes = () => {} // new shapes that throw shadows
  }
  /** One entry of `chunks` in the head of a model. light: { load(rank) } of its rooms, or null. */
  chunk({ file, bytes, inside, materials }) {
    const c = { file, bytes, inside: !!inside, materials, meshes: [], places: [], light: null, state: 0, away: 1e9, box: 1e9, rest: 0 }
    this.chunks.push(c)
    return c
  }
  /** A mesh whose numbers are still to come. It knows its size, so that everything else can be set up at once. */
  geometry(chunk, m) {
    const g = new THREE.BufferGeometry()
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...m.min), new THREE.Vector3(...m.max))
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere())
    g.pending = chunk
    g.tris = m.tris
    g.then_ = [] // what to do when it is there
    chunk.meshes.push([m, g])
    return g
  }
  /** How far is the eye from coming into range of each pack? Asks for those that are close to it. */
  look(eye) {
    const lead = this.speed * AHEAD
    for (const c of this.chunks) {
      if (c.state === 2) continue
      let away = 1e9, box = 1e9
      for (const p of c.places) {
        const d = p.box.distanceToPoint(eye), a = d - p.far
        if (a < away) (away = a), (c.far = p.far)
        if (d < box) box = d
      }
      c.away = away
      c.box = box
      if (c.state === 1 || performance.now() < c.rest) continue
      if (away < 40 + c.far * 0.4 + lead) this.ask(c)
    }
  }
  ask(c) {
    c.state = 1
    // In sight first, what stands nearest before the rest. Rooms are only in sight for those who are about to enter
    const rank = (c.away < 0 && (!c.inside || c.box < 15) ? 1 : 2) + Math.min(0.8, c.box / 500)
    Promise.all([read(c.file, rank), c.inside ? c.light?.load(rank) : null]).then(
      ([buffer]) => this.arrived.push([c, buffer]),
      (e) => { console.warn(`Later: ${c.file}, ${e.message}`); c.state = 0; c.rest = performance.now() + 15000 },
    )
  }
  fill([c, buffer]) {
    for (const [m, g] of c.meshes) {
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buffer, m.pos, m.n * 3), 3))
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buffer, m.nor, m.n * 4), 4, true))
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buffer, m.uv, m.n * 2), 2))
      g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(buffer, m.col, m.n * 4), 4, true))
      g.setIndex(new THREE.BufferAttribute(m.wide ? new Uint32Array(buffer, m.idx, m.tris * 3) : new Uint16Array(buffer, m.idx, m.tris * 3), 1))
      g.pending = null
      for (const f of g.then_) f(g)
      g.then_ = null
    }
    c.state = 2
    c.meshes = c.places = null
    this.stats.packs++
    this.stats.bytes += c.bytes
    this.onmaterials(c.materials)
    this.shapes = true
  }
  /** Every frame. */
  update(eye, dt) {
    if (this.ahead) eye = this.ahead
    if (this.tick++ % 10 === 0) {
      const v = this.last.distanceTo(eye) / Math.max(dt * 10, 0.01)
      this.speed += (Math.min(v < 1500 ? v : 0, 120) - this.speed) * 0.4 // a jump is no speed
      this.last.copy(eye)
      this.look(eye)
    }
    if (this.arrived.length) this.fill(this.arrived.shift()) // one per frame keeps the walk smooth
    this.redraw -= dt
    if (this.shapes && this.redraw < 0) {
      this.shapes = false
      this.redraw = 0.6
      this.onshapes()
    }
  }
  /** Packs in range that are missing. Rooms count only for those who stand in or at them. */
  missing() {
    return this.chunks.filter((c) => c.state < 2 && c.away < 0 && (!c.inside || c.box < 15))
  }
  /** Waits until everything in sight of `eye` is there, but no longer than `seconds`. tell(bytes still to come). */
  async settle(eye, seconds = 20, tell = () => {}) {
    const end = performance.now() + seconds * 1000
    for (;;) {
      this.look(eye)
      while (this.arrived.length) this.fill(this.arrived.shift())
      const open = this.missing()
      if (!open.length || performance.now() > end) return open.length === 0
      tell(open.reduce((s, c) => s + c.bytes, 0))
      await wait(25)
    }
  }
}
