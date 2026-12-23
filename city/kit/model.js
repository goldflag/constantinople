// A model: named parts with distance ranges, repeated prototypes, colliders, lamps and visitor information.
import { Geom } from './geom.js'
import { withLayer } from './layer.js'

const matrix = (x, y, z, yaw, scale, pitch, roll) => {
  const g = new Geom()
  let m
  g.at(x, y, z, yaw, () => (m = g.t), { pitch, roll, scale })
  return m
}

export class Model {
  constructor(id) {
    this.id = id
    this.parts = []
    this.protos = new Map()
    this.colliders = []
    this.lamps = []
    this.volumes = []
    this.holes = []
    this.stops = []
    this.zones = []
    this.more = {}
    this.seed = [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7)
  }
  /**
   * Visible geometry, drawn while the camera is between near and far metres from the part's bounding box.
   * interior: only drawn within 120 m. shadow: casts sun shadows. solid: all of it is also a collider.
   * Split large models into parts of 10–40 m so that off-screen pieces can be culled.
   */
  part(name, options, build) {
    if (typeof options === 'function') [options, build] = [{}, options]
    const { near = 0, far = options.interior ? 120 : 1e9, interior = false, shadow = true, solid = false } = options
    const g = new Geom(this.seed + this.parts.length * 7919)
    g.solid = solid
    build(g)
    if (g.b.idx.length) this.parts.push({ name, near, far, interior, shadow, g: g.b })
    if (g.col.idx.length) this.colliders.push(g.col)
    return this
  }
  /** Invisible colliders only: floors, ramps, simplified walls. */
  collide(build) {
    const g = new Geom(1)
    g.collider(() => build(g))
    if (g.col.idx.length) this.colliders.push(g.col)
    return this
  }
  /**
   * A repeated piece. lods = [{ far, build(g) }…] from fine to coarse. shadow: index of the level used in shadow maps, or false.
   * solid: 'box' | 'cylinder' | null gives every instance a collider from the finest level's bounds (scaled by solidScale).
   */
  proto(name, lods, { shadow = Math.min(1, lods.length - 1), interior = false, solid = null, solidScale = 1 } = {}) {
    const list = lods.map((l, i) => {
      const g = new Geom(this.seed + 13 * i + name.length)
      l.build(g)
      return { far: l.far ?? 1e9, g: g.b }
    })
    this.protos.set(name, { lods: list, shadow, interior, solid, solidScale, instances: [] })
    return this
  }
  /** Place a proto. scale is a number or [sx,sy,sz]; tint multiplies its colours. */
  instance(name, x, y, z, yaw = 0, { scale = 1, tint = 0xffffff, pitch = 0, roll = 0 } = {}) {
    const p = this.protos.get(name)
    if (!p) throw new Error('No proto ' + name)
    p.instances.push({ m: matrix(x, y, z, yaw, scale, pitch, roll), tint })
    return this
  }
  /** Oil lamp or candle, for the light bake. power about 1 for a single glass lamp. Colour is linear RGB. */
  lamp(x, y, z, power = 1, color = [1, 0.56, 0.22]) {
    this.lamps.push([x, y, z, power, ...color])
    return this
  }
  /** Box in which baked indirect light is stored. cell = probe spacing in metres (0.8–1.5). */
  volume(min, max, cell = 1) {
    this.volumes.push({ min, max, cell })
    return this
  }
  /** Outline [[x,z]…] cut out of the terrain, for basements, cisterns and sunken floors. */
  hole(poly) {
    this.holes.push(poly)
    return this
  }
  /** A place a visitor can jump to: eye position on the floor, heading (yaw 0 = local −Z, positive to the right), pitch. */
  stop(id, { title, x, y, z, yaw = 0, pitch = 0, note = '' }) {
    this.stops.push({ id, title, x, y, z, yaw, pitch, note })
    return this
  }
  /** Named area for the location label. poly = [[x,z]…], y range optional. */
  zone(title, poly, y0 = -1e3, y1 = 1e3) {
    this.zones.push({ title, poly, y0, y1 })
    return this
  }

  /** Any extra data for other tools, kept in the header under `extra`, e.g. m.extra('trees', [[kind, x, z, height]…]). */
  extra(key, value) {
    this.more[key] = value
    return this
  }

  /** Binary: u32 header length, JSON header, then 4-byte aligned arrays. */
  serialize() {
    const chunks = []
    let size = 0
    const put = (a) => {
      const pad = (4 - (a.byteLength % 4)) % 4
      const at = size
      chunks.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), new Uint8Array(pad))
      size += a.byteLength + pad
      return at
    }
    const mesh = (b) => {
      const n = b.pos.length / 3
      const nor = new Int8Array(n * 4), col = Uint8Array.from(b.col)
      for (let i = 3; i < col.length; i += 4) col[i] = withLayer(col[i]) // tools/layers.mjs fills in the layers
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < 3; c++) {
          nor[i * 4 + c] = Math.round(b.nor[i * 3 + c] * 127)
          const p = b.pos[i * 3 + c]
          if (!Number.isFinite(p)) throw new Error('Bad coordinate in ' + this.id)
          if (p < min[c]) min[c] = p
          if (p > max[c]) max[c] = p
        }
        nor[i * 4 + 3] = b.mat[i]
      }
      const idx = n < 65536 ? Uint16Array.from(b.idx) : Uint32Array.from(b.idx)
      return { n, tris: b.idx.length / 3, wide: n >= 65536, min, max, pos: put(Float32Array.from(b.pos)), nor: put(nor), uv: put(Float32Array.from(b.uv)), col: put(col), idx: put(idx) }
    }
    const parts = this.parts.map(({ g, ...p }) => ({ ...p, mesh: mesh(g) }))
    const protos = [...this.protos].map(([name, p]) => {
      const data = new Float32Array(p.instances.length * 13)
      p.instances.forEach(({ m, tint }, i) => {
        data.set(m, i * 13)
        data[i * 13 + 12] = tint
      })
      return {
        name, shadow: p.shadow, interior: p.interior, solid: p.solid, solidScale: p.solidScale,
        lods: p.lods.map((l) => ({ far: l.far, mesh: mesh(l.g) })),
        count: p.instances.length, instances: put(data),
      }
    })
    const cp = [], ci = []
    for (const c of this.colliders) {
      const k = cp.length / 3
      for (const v of c.pos) cp.push(v)
      for (const i of c.idx) ci.push(k + i)
    }
    const collider = ci.length ? { n: cp.length / 3, tris: ci.length / 3, pos: put(Float32Array.from(cp)), idx: put(Uint32Array.from(ci)) } : null
    const { id, lamps, volumes, holes, stops, zones } = this
    const head = { format: 1, id, parts, protos, collider, lamps, volumes, holes, stops, zones }
    if (Object.keys(this.more).length) head.extra = this.more
    let json = new TextEncoder().encode(JSON.stringify(head))
    const pad = (4 - (json.length % 4)) % 4
    const out = new Uint8Array(4 + json.length + pad + size)
    new DataView(out.buffer).setUint32(0, json.length + pad, true)
    out.set(json, 4)
    out.fill(32, 4 + json.length, 4 + json.length + pad)
    let o = 4 + json.length + pad
    for (const c of chunks) {
      out.set(c, o)
      o += c.length
    }
    return out
  }
}
