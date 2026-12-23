// Geometry builder. Pure JS, runs in Node and in the browser.
//
// State: a transform stack, the current material/tint, and whether triangles are also colliders.
// Every primitive works in the current local frame: metres, +Y up, counter-clockwise = front face.
// UVs are in metres. Masonry is mapped from model space so courses line up between separate pieces,
// cut stone gets a random offset per block so neighbouring slabs never repeat.
import { ShapeUtils, Vector2 } from 'three'
import { M, materials } from './materials.js'
import { SHAFT } from './shaft.js'

export const PI = Math.PI,
  TAU = PI * 2
export const { sin, cos, sqrt, abs, max, min, hypot, floor, ceil, round, atan2, sign, pow } = Math
export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Deterministic random numbers. `const r = random(7); r(); r.range(a,b); r.pick(list); r.int(n)` */
export function random(seed = 1) {
  let s = seed >>> 0 || 1
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  r.range = (a, b) => a + (b - a) * r()
  r.int = (n) => floor(r() * n)
  r.pick = (list) => list[floor(r() * list.length)]
  r.chance = (p) => r() < p
  return r
}

// Materials cut from blocks: every face gets its own piece of the scan.
const cut = new Set(
  ['marble', 'proconnesian', 'verde', 'porphyry', 'giallo', 'rosso', 'blackmarble', 'limestone', 'planks', 'timber'].map(
    (n) => M[n],
  ),
)

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => {
  const l = hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
export const vec = { sub, cross, norm }

class Buffer {
  constructor() {
    this.pos = []
    this.nor = []
    this.uv = []
    this.col = []
    this.mat = []
    this.idx = []
  }
}

export class Geom {
  constructor(seed = 1) {
    this.b = new Buffer()
    this.col = { pos: [], idx: [] } // collider
    this.solid = false // while true, triangles are also colliders
    this.visible = true // while false, triangles are colliders only
    this.t = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] // rows of a 3×4 affine matrix
    this.warps = []
    this.rand = random(seed)
    this.id = M.limestone
    this.rgb = [255, 255, 255]
    this.wear = 255
    this.offset = [0, 0]
  }

  // ---------------------------------------------------------------- state

  /** Current material. tint multiplies the scan (0xffffff = as scanned), shade scales it, ao 0..1 is baked occlusion. */
  use(id, tint = 0xffffff, shade = 1, ao = 1) {
    if (id === undefined) throw new Error('Unknown material')
    this.id = id
    this.rgb = [(tint >> 16) & 255, (tint >> 8) & 255, tint & 255].map((c) => clamp(round(c * shade), 0, 255))
    this.wear = round(clamp(ao, 0, 1) * 255)
    return this
  }
  /** Run fn with another material, then restore the current one. */
  with(id, tint, fn) {
    if (typeof tint === 'function') [tint, fn] = [0xffffff, tint]
    const old = [this.id, this.rgb, this.wear]
    this.use(id, tint)
    fn(this)
    ;[this.id, this.rgb, this.wear] = old
    return this
  }
  /** Run fn in a frame moved to x,y,z and turned by yaw about +Y, then optional pitch (X) and roll (Z), scale. */
  at(x, y, z, yaw, fn, options) {
    if (typeof yaw === 'function') [yaw, fn, options] = [0, yaw, fn]
    const { pitch = 0, roll = 0, scale = 1 } = options ?? {}
    const [sx, sy, sz] = Array.isArray(scale) ? scale : [scale, scale, scale]
    const c = cos(yaw), s = sin(yaw), a = cos(pitch), b = sin(pitch), e = cos(roll), f = sin(roll)
    // R = Ry · Rx · Rz
    const r = [
      c * e + s * b * f, -c * f + s * b * e, s * a,
      a * f, a * e, -b,
      -s * e + c * b * f, s * f + c * b * e, c * a,
    ]
    return this.frame([r[0] * sx, r[1] * sy, r[2] * sz, x, r[3] * sx, r[4] * sy, r[5] * sz, y, r[6] * sx, r[7] * sy, r[8] * sz, z], fn)
  }
  /** Run fn in the frame given by a 3×4 row-major affine matrix, relative to the current frame. */
  frame(m, fn) {
    const p = this.t, o = new Array(12)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++)
        o[i * 4 + j] = p[i * 4] * m[j] + p[i * 4 + 1] * m[4 + j] + p[i * 4 + 2] * m[8 + j] + (j === 3 ? p[i * 4 + 3] : 0)
    this.t = o
    fn(this)
    this.t = p
    return this
  }
  /** Repeat fn n times around +Y: fn(g, i, angle). */
  around(n, fn, start = 0, sweep = TAU) {
    for (let i = 0; i < n; i++) {
      const a = start + (sweep * i) / n
      this.at(0, 0, 0, a, () => fn(this, i, a))
    }
    return this
  }
  /** Mirror: run fn for s = -1 and s = 1. Position things with s yourself; geometry is not reflected. */
  sides(fn) {
    fn(-1)
    fn(1)
    return this
  }
  /** Triangles made inside fn are also colliders. */
  collidable(fn) {
    const old = this.solid
    this.solid = true
    fn(this)
    this.solid = old
    return this
  }
  /** Triangles made inside fn are invisible colliders: ramps over stairs, simplified walls. */
  collider(fn) {
    const old = [this.solid, this.visible]
    this.solid = true
    this.visible = false
    fn(this)
    ;[this.solid, this.visible] = old
    return this
  }
  /**
   * Bend everything built inside fn: map([x,y,z]) → [x,y,z] in the current local frame.
   * Triangles are first split until no edge is longer than maxDx along local x.
   */
  warp(map, maxDx, fn) {
    const inner = new Geom(1)
    inner.rand = this.rand
    inner.id = this.id
    inner.rgb = this.rgb
    inner.wear = this.wear
    inner.solid = this.solid
    inner.visible = this.visible
    fn(inner)
    const e = 1e-3
    const put = (B, k, posOnly) => {
      const p = [B.pos[k * 3], B.pos[k * 3 + 1], B.pos[k * 3 + 2]]
      const q = map(p)
      if (posOnly) return q
      const n = [B.nor[k * 3], B.nor[k * 3 + 1], B.nor[k * 3 + 2]]
      // Transform two tangents through the numerical Jacobian to get the bent normal.
      const h = abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
      const t = norm(cross(h, n)), u = cross(n, t)
      const T = sub(map([p[0] + t[0] * e, p[1] + t[1] * e, p[2] + t[2] * e]), q)
      const U = sub(map([p[0] + u[0] * e, p[1] + u[1] * e, p[2] + u[2] * e]), q)
      return [q, norm(cross(T, U))]
    }
    const split = splitX(inner.b, maxDx)
    const saved = [this.id, this.rgb, this.wear, this.solid]
    this.solid = false
    const base = []
    for (let k = 0; k < split.pos.length / 3; k++) {
      const [q, n] = put(split, k)
      this.id = split.mat[k]
      this.rgb = [split.col[k * 4], split.col[k * 4 + 1], split.col[k * 4 + 2]]
      this.wear = split.col[k * 4 + 3]
      base.push(this.vertex(q, n, split.uv[k * 2], split.uv[k * 2 + 1]))
    }
    for (let i = 0; i < split.idx.length; i += 3) this.face(base[split.idx[i]], base[split.idx[i + 1]], base[split.idx[i + 2]])
    ;[this.id, this.rgb, this.wear, this.solid] = saved
    if (inner.col.idx.length) {
      const c = new Buffer()
      c.pos = inner.col.pos
      c.idx = inner.col.idx
      const s = splitX(c, maxDx, true)
      const first = this.col.pos.length / 3
      for (let k = 0; k < s.pos.length / 3; k++) this.col.pos.push(...this.world(put(s, k, true)))
      for (const i of s.idx) this.col.idx.push(first + i)
    }
    return this
  }

  // ---------------------------------------------------------------- vertices

  /** Local point → model space. */
  world([x, y, z]) {
    const t = this.t
    return [t[0] * x + t[1] * y + t[2] * z + t[3], t[4] * x + t[5] * y + t[6] * z + t[7], t[8] * x + t[9] * y + t[10] * z + t[11]]
  }
  dir([x, y, z]) {
    // Inverse transpose, so that non-uniform scale keeps normals right.
    const t = this.t
    const a = [t[0], t[4], t[8]], b = [t[1], t[5], t[9]], c = [t[2], t[6], t[10]]
    const p = cross(b, c), q = cross(c, a), r = cross(a, b)
    const d = a[0] * p[0] + a[1] * p[1] + a[2] * p[2] < 0 ? -1 : 1
    return norm([d * (p[0] * x + q[0] * y + r[0] * z), d * (p[1] * x + q[1] * y + r[1] * z), d * (p[2] * x + q[2] * y + r[2] * z)])
  }
  get mirrored() {
    const t = this.t
    const c = cross([t[0], t[4], t[8]], [t[1], t[5], t[9]])
    return c[0] * t[2] + c[1] * t[6] + c[2] * t[10] < 0
  }
  vertex(p, n, u, v) {
    const b = this.b, w = this.world(p), d = this.dir(n)
    const i = b.pos.length / 3
    b.pos.push(w[0], w[1], w[2])
    b.nor.push(d[0], d[1], d[2])
    b.uv.push(u, v)
    b.col.push(this.rgb[0], this.rgb[1], this.rgb[2], this.wear)
    b.mat.push(this.id)
    return i
  }
  face(a, b, c) {
    const B = this.b
    if (this.mirrored) [b, c] = [c, b]
    B.idx.push(a, b, c)
    if (this.solid) this.solidFace(a, b, c)
  }
  solidFace(a, b, c) {
    const B = this.b.pos, C = this.col, k = C.pos.length / 3
    for (const i of [a, b, c]) C.pos.push(B[i * 3], B[i * 3 + 1], B[i * 3 + 2])
    C.idx.push(k, k + 1, k + 2)
  }
  /** Planar UV in metres for a flat face. Masonry uses model space so that courses run through. */
  planar(p, n) {
    const w = this.world(p), d = this.dir(n)
    if (abs(d[1]) > 0.75) return [w[0], -w[2]]
    const t = norm(cross([0, 1, 0], d))
    const s = sqrt(1 - d[1] * d[1]) || 1
    return [w[0] * t[0] + w[2] * t[2], w[1] / s]
  }
  /** Offset that gives each cut block its own grain. Zero for masonry. */
  grain() {
    return cut.has(this.id) ? [this.rand() * 37, this.rand() * 41] : [0, 0]
  }

  // ---------------------------------------------------------------- flat things

  /** Flat convex polygon from points in order (counter-clockwise seen from the front). uvs optional. */
  poly(points, uvs) {
    if (!this.visible) return this.colliderPoly(points)
    const n = this.newell(points)
    const [ou, ov] = this.grain()
    const k = points.map((p, i) => {
      const [u, v] = uvs ? uvs[i] : this.planar(p, n)
      return this.vertex(p, n, u + ou, v + ov)
    })
    for (let i = 1; i + 1 < k.length; i++) this.face(k[0], k[i], k[i + 1])
    return this
  }
  quad(a, b, c, d, uvs) {
    return this.poly([a, b, c, d], uvs)
  }
  tri(a, b, c, uvs) {
    return this.poly([a, b, c], uvs)
  }
  newell(points) {
    const n = [0, 0, 0]
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length]
      n[0] += (a[1] - b[1]) * (a[2] + b[2])
      n[1] += (a[2] - b[2]) * (a[0] + b[0])
      n[2] += (a[0] - b[0]) * (a[1] + b[1])
    }
    return norm(n)
  }
  colliderPoly(points) {
    const C = this.col, k = C.pos.length / 3
    for (const p of points) C.pos.push(...this.world(p))
    for (let i = 1; i + 1 < points.length; i++) C.idx.push(k, k + i, k + i + 1)
    return this
  }
  /**
   * Any flat outline with holes. outline/holes are 2D points; map2 places them in 3D.
   * `flip` turns the face over.
   */
  shape(outline, holes, map2, flip = false) {
    const to = (l) => l.map(([x, y]) => new Vector2(x, y))
    let o = to(outline)
    if (ShapeUtils.area(o) < 0) o = o.reverse()
    const hs = holes.map((h) => {
      const v = to(h)
      return ShapeUtils.area(v) > 0 ? v.reverse() : v
    })
    const tris = ShapeUtils.triangulateShape(o, hs)
    const all = [...o, ...hs.flat()].map((v) => map2(v.x, v.y))
    if (!all.length || !tris.length) return this
    const [p, q, r] = tris[0].map((i) => all[i])
    let n = norm(cross(sub(q, p), sub(r, p)))
    if (flip) n = n.map((c) => -c)
    if (!this.visible) {
      const C = this.col, k = C.pos.length / 3
      for (const a of all) C.pos.push(...this.world(a))
      for (const [a, b, c] of tris) C.idx.push(k + a, k + b, k + c)
      return this
    }
    const [ou, ov] = this.grain()
    const id = all.map((a) => {
      const [u, v] = this.planar(a, n)
      return this.vertex(a, n, u + ou, v + ov)
    })
    for (const [a, b, c] of tris) flip ? this.face(id[a], id[c], id[b]) : this.face(id[a], id[b], id[c])
    return this
  }

  // ---------------------------------------------------------------- blocks

  /**
   * Box centred on x,z standing on y. bevel > 0 rounds the edges (with soft normals), the cheapest way to
   * make stone catch the light. `skip` drops faces: any of 'bottom','top','left','right','front','back'.
   */
  box(x, y, z, w, h, d, { bevel = 0, skip = '' } = {}) {
    const X = w / 2, Z = d / 2
    if (!this.visible) bevel = 0
    const e = min(bevel, X, Z, h / 2)
    const P = (sx, sy, sz, ix, iy, iz) => [
      x + sx * (X - (ix ? e : 0)),
      y + (sy > 0 ? h - (iy ? e : 0) : iy ? e : 0),
      z + sz * (Z - (iz ? e : 0)),
    ]
    const faces = {
      front: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [1, 1, 0]],
      back: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, 1, 0]],
      left: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [0, 1, 1]],
      right: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], [0, 1, 1]],
      top: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], [1, 0, 1]],
      bottom: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [1, 0, 1]],
    }
    for (const [name, f] of Object.entries(faces)) {
      if (skip.includes(name)) continue
      const inset = f[4]
      this.poly(f.slice(0, 4).map((s) => P(s[0], s[1], s[2], inset[0], inset[1], inset[2])))
    }
    if (!e) return this
    // Edge strips whose vertices keep the normals of the two faces they join.
    const N = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
    const at = (s, axis) => {
      const i = [1, 1, 1]
      i[axis] = 0
      return P(s[0], s[1], s[2], ...i)
    }
    const nn = (s, axis) => N[axis].map((c) => c * s[axis])
    const solid = this.solid
    this.solid = false
    for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]])
      for (const sa of [-1, 1])
        for (const sb of [-1, 1]) {
          const s0 = [], s1 = []
          s0[a] = s1[a] = sa
          s0[b] = s1[b] = sb
          s0[c] = -1
          s1[c] = 1
          const q = [[s0, a], [s1, a], [s1, b], [s0, b]].map(([s, ax]) => [at(s, ax), nn(s, ax)])
          if (sa * sb > 0) q.reverse()
          // One direction of the texture for the whole strip: taken from both faces it would be squeezed together between them
          const k = q.map(([p, n]) => this.vertex(p, n, ...this.planar(p, q[0][1])))
          this.face(k[0], k[1], k[2])
          this.face(k[0], k[2], k[3])
        }
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        for (const sz of [-1, 1]) {
          const s = [sx, sy, sz]
          const q = [0, 1, 2].map((ax) => [at(s, ax), nn(s, ax)])
          if (sx * sy * sz < 0) q.reverse()
          const k = q.map(([p, n]) => this.vertex(p, n, ...this.planar(p, q[0][1])))
          this.face(k[0], k[1], k[2])
        }
    this.solid = solid
    return this
  }
  /** Upright prism over a plan outline [[x,z]…]. Options: holes, bottom face, no top. */
  prism(outline, y0, y1, { holes = [], bottom = false, top = true, sides = true } = {}) {
    const area = outline.reduce((s, a, i) => {
      const b = outline[(i + 1) % outline.length]
      return s + a[0] * b[1] - b[0] * a[1]
    }, 0)
    const ring = area > 0 ? [...outline].reverse() : outline // counter-clockwise seen from above (+Y)
    const walls = (r) => {
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length]
        this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]])
      }
    }
    if (sides) {
      walls(ring)
      for (const h of holes) {
        const s = h.reduce((t, a, i) => t + a[0] * h[(i + 1) % h.length][1] - h[(i + 1) % h.length][0] * a[1], 0)
        walls(s > 0 ? h : [...h].reverse())
      }
    }
    const flat = (l) => l.map(([a, b]) => [a, -b])
    if (top) this.shape(flat(outline), holes.map(flat), (a, b) => [a, y1, -b])
    if (bottom) this.shape(flat(outline), holes.map(flat), (a, b) => [a, y0, -b], true)
    return this
  }

  /** Outline [[x,y]…] in the local XY plane given thickness t, centred on z = 0. */
  prismY(outline, t, { bevel = 0 } = {}) {
    const area = outline.reduce((s, a, i) => s + a[0] * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * a[1], 0)
    const o = area < 0 ? [...outline].reverse() : outline
    this.shape(o, [], (a, b) => [a, b, t / 2])
    this.shape(o, [], (a, b) => [a, b, -t / 2], true)
    for (let i = 0; i < o.length; i++) {
      const a = o[i], b = o[(i + 1) % o.length]
      this.quad([a[0], a[1], t / 2], [a[0], a[1], -t / 2], [b[0], b[1], -t / 2], [b[0], b[1], t / 2])
    }
    return this
  }

  // ---------------------------------------------------------------- curved things

  /**
   * Parametric surface. fn(u,v) → [x,y,z] with u,v in 0..1. Normals are numerical and smooth.
   * uv(u,v) → metres; by default measured along the middle of the surface. `flip` turns it over.
   */
  surf(nu, nv, fn, { flip = false, uv = null } = {}) {
    const e = 1e-4
    if (!uv) {
      const lu = this.length((t) => fn(t, 0.5), 24), lv = this.length((t) => fn(0.5, t), 24)
      const [ou, ov] = this.grain()
      uv = (u, v) => [ou + u * lu, ov + v * lv]
    }
    const pts = []
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, p = fn(u, v)
        if (!this.visible) {
          pts.push(p)
          continue
        }
        // Step inwards at poles and rims, where one derivative may vanish.
        const at = (a, b) => {
          const du = sub(fn(min(a + e, 1), b), fn(max(a - e, 0), b)), dv = sub(fn(a, min(b + e, 1)), fn(a, max(b - e, 0)))
          return cross(du, dv)
        }
        let n = at(u, v)
        if (hypot(...n) < 1e-13) n = at(clamp(u, 0.002, 0.998), clamp(v, 0.002, 0.998))
        n = norm(n)
        if (flip) n = n.map((c) => -c)
        pts.push(this.vertex(p, n, ...uv(u, v)))
      }
    const w = nu + 1
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = pts[j * w + i], b = pts[j * w + i + 1], c = pts[(j + 1) * w + i + 1], d = pts[(j + 1) * w + i]
        if (!this.visible) this.colliderPoly(flip ? [a, d, c, b] : [a, b, c, d])
        else if (flip) this.face(a, d, c), this.face(a, c, b)
        else this.face(a, b, c), this.face(a, c, d)
      }
    return this
  }
  length(fn, n) {
    let l = 0, p = fn(0)
    for (let i = 1; i <= n; i++) {
      const q = fn(i / n)
      l += hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])
      p = q
    }
    return l
  }
  /**
   * Turned shape about the local Y axis. profile = [[radius, y]…] from bottom to top gives an outward surface.
   * Corners sharper than `crease` (radians) stay sharp.
   */
  lathe(profile, { x = 0, y = 0, z = 0, seg = 24, start = 0, sweep = TAU, crease = 0.6, flip = false } = {}) {
    const n = profile.length
    if (n < 2) return this
    const seglen = [], sn = []
    for (let i = 0; i < n - 1; i++) {
      const dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1], l = hypot(dr, dy) || 1e-9
      seglen.push(l)
      sn.push([dy / l, -dr / l])
    }
    const R = max(...profile.map((p) => p[0]))
    const [ou, ov] = this.grain()
    let len = 0
    const s = flip ? -1 : 1
    const laid = !cut.has(this.id)
    // All the way round, a shaft of one stone takes a whole number of tiles, so that the texture meets itself without a seam.
    // The material must not shift it then (SHAFT). Everything else runs up to the back and returns mirrored.
    const id = this.id, size = materials[id]?.size ?? 1, tiles = max(1, round((TAU * R) / size)), fit = (tiles * size) / (TAU * R)
    const whole = sweep === TAU && cut.has(id) && fit < 2.6, scale = whole ? fit : 1
    const turn = (k) => ((sweep === TAU && seg % 2 === 0 && !whole ? min(k, seg - k) : k) * sweep) / seg
    if (whole) this.id = id + SHAFT
    for (let i = 0; i < n - 1; i++) {
      const smoothTo = (j) => {
        if (j < 0 || j > n - 2) return sn[i]
        const d = clamp(sn[i][0] * sn[j][0] + sn[i][1] * sn[j][1], -1, 1)
        if (Math.acos(d) > crease) return sn[i]
        const v = [sn[i][0] + sn[j][0], sn[i][1] + sn[j][1]], l = hypot(...v) || 1
        return [v[0] / l, v[1] / l]
      }
      const ends = [[profile[i], smoothTo(i - 1), len], [profile[i + 1], smoothTo(i + 1), len + seglen[i]]]
      const rows = ends.map(([[r, h], nr, v]) => {
        const row = []
        for (let k = 0; k <= seg; k++) {
          const a = start + (sweep * k) / seg, c = cos(a), q = sin(a)
          const p = [x + r * q, y + h, z + r * c]
          if (!this.visible) row.push(p)
          else row.push(this.vertex(p, [s * nr[0] * q, s * nr[1], s * nr[0] * c], ou + turn(k) * R * scale, laid && abs(nr[1]) < 0.7 ? this.world(p)[1] : ov + v * scale))
        }
        return row
      })
      for (let k = 0; k < seg; k++) {
        const a = rows[0][k], b = rows[0][k + 1], c = rows[1][k + 1], d = rows[1][k]
        const lower = profile[i][0] > 1e-6, upper = profile[i + 1][0] > 1e-6
        if (!this.visible) {
          this.colliderPoly(flip ? [a, d, c, b] : [a, b, c, d])
          continue
        }
        if (lower) flip ? this.face(a, c, b) : this.face(a, b, c)
        if (upper) flip ? this.face(a, d, c) : this.face(a, c, d)
      }
      len += seglen[i]
    }
    this.id = id
    return this
  }
  cyl(x, y, z, r, h, { seg = 20, top = r, cap = true } = {}) {
    this.lathe(cap ? [[0, 0], [r, 0], [top, h], [0, h]] : [[r, 0], [top, h]], { x, y, z, seg })
    return this
  }
  ball(x, y, z, r, { seg = 16, sy = 1 } = {}) {
    const p = [], rows = Math.ceil(seg / 2)
    for (let i = 0; i <= rows; i++) {
      const a = (i / rows) * PI - PI / 2
      p.push([max(0, r * cos(a)), r * sy * sin(a)])
    }
    return this.lathe(p, { x, y, z, seg, crease: 2 })
  }
  /** Round rod or cable through 3D points. */
  tube(points, r, { seg = 8, closed = false, end = r, caps = true } = {}) {
    const n = points.length, rings = []
    let up = [0, 1, 0]
    let len = 0
    for (let i = 0; i < n; i++) {
      const a = points[closed ? (i + n - 1) % n : max(0, i - 1)], b = points[closed ? (i + 1) % n : min(n - 1, i + 1)]
      const t = norm(sub(b, a))
      if (abs(t[0] * up[0] + t[1] * up[1] + t[2] * up[2]) > 0.96) up = abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
      const s = norm(cross(t, up)), q = cross(s, t)
      up = q
      if (i) len += hypot(...sub(points[i], points[i - 1]))
      const R = lerp(r, end, n > 1 ? i / (n - 1) : 0)
      const ring = []
      for (let k = 0; k <= seg; k++) {
        const w = (k / seg) * TAU, d = [0, 1, 2].map((c) => s[c] * cos(w) - q[c] * sin(w))
        const p = [0, 1, 2].map((c) => points[i][c] + d[c] * R)
        ring.push(this.visible ? this.vertex(p, d, (k / seg) * TAU * r, len) : p)
      }
      rings.push(ring)
    }
    const m = closed ? n : n - 1
    for (let i = 0; i < m; i++)
      for (let k = 0; k < seg; k++) {
        const a = rings[i], b = rings[(i + 1) % n]
        if (!this.visible) this.colliderPoly([a[k], a[k + 1], b[k + 1], b[k]])
        else this.face(a[k], a[k + 1], b[k + 1]), this.face(a[k], b[k + 1], b[k])
      }
    if (caps && !closed && r > 0.02 && this.visible) {
      this.poly(Array.from({ length: seg }, (_, k) => this.back(rings[0][seg - 1 - k])))
      if (end > 0.02) this.poly(Array.from({ length: seg }, (_, k) => this.back(rings[n - 1][k])))
    }
    return this
  }
  // Model-space vertex → current local frame (rigid or scaled frames).
  back(i) {
    const p = this.b.pos, t = this.t
    const d = [p[i * 3] - t[3], p[i * 3 + 1] - t[7], p[i * 3 + 2] - t[11]]
    const a = [t[0], t[4], t[8]], b = [t[1], t[5], t[9]], c = [t[2], t[6], t[10]]
    const bc = cross(b, c), ca = cross(c, a), ab = cross(a, b)
    const det = a[0] * bc[0] + a[1] * bc[1] + a[2] * bc[2]
    const dot = (u) => (u[0] * d[0] + u[1] * d[1] + u[2] * d[2]) / det
    return [dot(bc), dot(ca), dot(ab)]
  }
  /**
   * Moulding: sweep a section along a plan path with mitred corners. section = [[out, y]…] listed bottom to top.
   * `out` points to the right-hand side when walking along the path (walking +X, that is +Z), or to the left with flip.
   * path = [[x,z]…]. Use closed for a ring. crease as in lathe.
   */
  sweep(section, path, { y = 0, closed = false, flip = false, caps = true, crease = 0.5 } = {}) {
    const n = path.length, m = section.length
    const dirs = []
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = path[i], b = path[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1
      dirs.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l])
    }
    const s = flip ? -1 : 1
    const right = (d) => [-d[1] * s, d[0] * s]
    const miter = (i) => {
      const p = closed ? dirs[(i + dirs.length - 1) % dirs.length] : dirs[max(0, i - 1)], q = closed ? dirs[i % dirs.length] : dirs[min(dirs.length - 1, i)]
      const a = right(p), b = right(q), v = [a[0] + b[0], a[1] + b[1]]
      const k = 2 / max(0.3, v[0] * v[0] + v[1] * v[1])
      return [v[0] * k, v[1] * k]
    }
    const sn = []
    for (let j = 0; j < m - 1; j++) {
      const dx = section[j + 1][0] - section[j][0], dy = section[j + 1][1] - section[j][1], l = hypot(dx, dy) || 1e-9
      sn.push([dy / l, -dx / l, l])
    }
    const [ou, ov] = this.grain()
    let along = 0
    for (let i = 0; i < dirs.length; i++) {
      const A = path[i], B = path[(i + 1) % n], ma = miter(i), mb = miter((i + 1) % n === 0 && !closed ? n - 1 : i + 1), r = right(dirs[i])
      const L = hypot(B[0] - A[0], B[1] - A[1])
      let v = 0
      for (let j = 0; j < m - 1; j++) {
        const nrm = (k) => {
          if (k < 0 || k > m - 2) return sn[j]
          const d = clamp(sn[j][0] * sn[k][0] + sn[j][1] * sn[k][1], -1, 1)
          return Math.acos(d) > crease ? sn[j] : [sn[j][0] + sn[k][0], sn[j][1] + sn[k][1]]
        }
        const n0 = nrm(j - 1), n1 = nrm(j + 1)
        const P = (o, mi, [out, h]) => [o[0] + mi[0] * out, y + h, o[1] + mi[1] * out]
        const to3 = (q) => norm([r[0] * q[0], q[1], r[1] * q[0]])
        const quad = [
          [P(A, ma, section[j]), to3(n0), along, v],
          [P(B, mb, section[j]), to3(n0), along + L, v],
          [P(B, mb, section[j + 1]), to3(n1), along + L, v + sn[j][2]],
          [P(A, ma, section[j + 1]), to3(n1), along, v + sn[j][2]],
        ]
        if (!this.visible) this.colliderPoly(quad.map((q) => q[0]))
        else {
          const k = quad.map(([p, nn, a, b]) => this.vertex(p, nn, ou + a, ov + b))
          if (!flip) this.face(k[0], k[1], k[2]), this.face(k[0], k[2], k[3])
          else this.face(k[0], k[2], k[1]), this.face(k[0], k[3], k[2])
        }
        v += sn[j][2]
      }
      along += L
    }
    if (caps && !closed && this.visible) {
      for (const [i, d, f] of [[0, dirs[0], flip], [n - 1, dirs[dirs.length - 1], !flip]]) {
        const r = right(d), o = path[i]
        const outline = [...section, [0, section[m - 1][1]], [0, section[0][1]]].filter((p, k, l) => !k || p[0] !== l[k - 1][0] || p[1] !== l[k - 1][1])
        if (outline.length < 3) continue
        const a2 = outline.reduce((t, p, k) => t + p[0] * outline[(k + 1) % outline.length][1] - outline[(k + 1) % outline.length][0] * p[1], 0)
        if (abs(a2) < 1e-6) continue
        this.shape(outline, [], (a, b) => [o[0] + r[0] * a, y + b, o[1] + r[1] * a], f)
      }
    }
    return this
  }
  /** Ring of voussoirs standing in the local XY plane, centred on z. r = inner radius, w = band width, d = depth. */
  arch(x, y, z, r, w, d, { seg = 20, start = 0, sweep = PI, rise = 1, soffit = true } = {}) {
    const P = (a, q, k) => [x + q * cos(a), y + q * sin(a) * rise, z + k]
    const A = (u) => start + sweep * u
    const R = r + w
    const [ou, ov] = this.grain()
    const radial = (u, v) => [ou + v * w, ov + u * sweep * (r + w / 2)]
    this.surf(seg, 1, (u, v) => P(A(u), lerp(R, r, v), d / 2), { uv: (u, v) => radial(u, 1 - v) })
    this.surf(seg, 1, (u, v) => P(A(u), lerp(r, R, v), -d / 2), { uv: radial })
    const face = (u, v) => [ou + v * d, ov + u * sweep * (r + w / 2)]
    if (soffit) this.surf(seg, 1, (u, v) => P(A(u), r, lerp(d / 2, -d / 2, v)), { uv: face })
    this.surf(seg, 1, (u, v) => P(A(u), R, lerp(-d / 2, d / 2, v)), { uv: face })
    return this
  }

  // ---------------------------------------------------------------- architecture

  /**
   * Straight wall along local X from 0 to len, standing on y, outer face towards +Z at z = 0, inner at z = −t.
   * openings: [{ x, y, w, h, arch }]: x = centre, y = sill, h = height to the springing, arch = 0 for square,
   * 1 for a round head, or a fraction for a flatter segment. Options per opening: `back` false for a niche with depth `depth`.
   * mats: { front, back, reveal, top } as [id, tint]. Curve it with g.warp for apses and drums.
   */
  wall(len, y, h, t, openings = [], { mats = {}, seg = 12, caps = true, topline = null } = {}) {
    const cur = [this.id, this.rgb, this.wear]
    const set = (m) => {
      if (!m) [this.id, this.rgb, this.wear] = cur
      else this.use(...(Array.isArray(m) ? m : [m]))
    }
    const e = 1e-4
    const outlineOf = (o) => {
      const W = o.w / 2, p = [[o.x - W, o.y], [o.x + W, o.y], [o.x + W, o.y + o.h]]
      if (o.arch) for (let i = 1; i < seg; i++) p.push([o.x + W * cos((PI * i) / seg), o.y + o.h + W * o.arch * sin((PI * i) / seg)])
      p.push([o.x - W, o.y + o.h])
      return p
    }
    const doors = openings.filter((o) => o.y <= y + e), rest = openings.filter((o) => o.y > y + e)
    const base = [[0, y]]
    // Openings that reach the ground notch the outline rather than becoming holes.
    for (const o of [...doors].sort((a, b) => a.x - b.x)) {
      const p = outlineOf({ ...o, y }) // bl, br, … , tl
      base.push([p[0][0], y], ...p.slice(2).reverse(), [p[1][0], y])
    }
    base.push([len, y])
    const top = topline ? [...topline].reverse() : [[len, y + h], [0, y + h]]
    const outline = [...base, ...top]
    const holes = rest.map(outlineOf)
    const through = (list) => list.filter((o) => o.back !== false)
    set(mats.front)
    this.shape(outline, holes, (a, b) => [a, b, 0])
    set(mats.back)
    if (through(openings).length === openings.length) this.shape(outline, holes, (a, b) => [a, b, -t], true)
    else {
      const b2 = [[0, y]]
      for (const o of through(doors).sort((a, b) => a.x - b.x)) {
        const p = outlineOf({ ...o, y })
        b2.push([p[0][0], y], ...p.slice(2).reverse(), [p[1][0], y])
      }
      b2.push([len, y])
      this.shape([...b2, ...top], through(rest).map(outlineOf), (a, b) => [a, b, -t], true)
    }
    set(mats.reveal)
    for (const o of openings) {
      const p = outlineOf(o.y <= y + e ? { ...o, y } : o)
      const depth = o.back === false ? (o.depth ?? t / 2) : t
      const start = o.y <= y + e ? 1 : 0
      for (let i = start; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length]
        this.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -depth], [a[0], a[1], -depth])
      }
      if (o.back === false) {
        set(o.mat ?? mats.front)
        this.shape(p, [], (a, b) => [a, b, -depth])
        set(mats.reveal)
      }
    }
    if (caps) {
      set(mats.top)
      const line = topline ?? [[0, y + h], [len, y + h]]
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1]
        this.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -t], [a[0], a[1], -t])
      }
      set(mats.front)
      const l = line[0][1], r = line[line.length - 1][1]
      this.quad([0, y, -t], [0, y, 0], [0, l, 0], [0, l, -t])
      this.quad([len, y, 0], [len, y, -t], [len, r, -t], [len, r, 0])
    }
    ;[this.id, this.rgb, this.wear] = cur
    return this
  }
  /** Wall between two plan points. Seen from outside, a is on the left and b on the right. */
  wallBetween(a, b, y, h, t, openings, options) {
    const len = hypot(b[0] - a[0], b[1] - a[1])
    return this.at(a[0], 0, a[1], -atan2(b[1] - a[1], b[0] - a[0]), () => this.wall(len, y, h, t, openings, options))
  }
  /**
   * Curved wall: like wall(), bent to radius r about the local origin, from angle a0 to a1 (0 = +Z, growing towards +X).
   * Opening x is the arc length from a0. The outer face is at radius r. inward: true puts the front face inside.
   */
  curvedWall(r, a0, a1, y, h, t, openings = [], options = {}) {
    const len = (a1 - a0) * r
    const map = ([x, b, z]) => {
      const a = a0 + x / r, q = r + z
      return [q * sin(a), b, q * cos(a)]
    }
    return this.warp(map, options.step ?? max(0.25, r * 0.09), (g) => g.wall(len, y, h, t, openings, options))
  }
  /** Barrel vault along Z, inner surface seen from below. Springing at y, half-span r, rise factor. */
  barrel(x, y, z, r, len, { seg = 18, rise = 1, outside = false, start = 0, sweep = PI } = {}) {
    return this.surf(seg, max(1, round(len / 3)), (u, v) => {
      const a = start + sweep * u
      return [x + r * cos(a), y + r * rise * sin(a), z - len / 2 + len * v]
    }, { flip: !outside })
  }
  /** Groin vault over a w × d bay centred on x,z, springing at y. Seen from below. */
  groin(x, y, z, w, d, { seg = 8, rise = min(w, d) / 2 } = {}) {
    // Four webs meeting on the diagonals, each cut from one of the two crossing barrels.
    const H = (t) => rise * sqrt(max(0, 1 - t * t))
    for (const s of [-1, 1]) {
      this.surf(seg * 2, seg, (u, v) => {
        const q = v, a = lerp(-1, 1, u) * q
        return [x + (a * w) / 2, y + H(a), z + (s * q * d) / 2]
      }, { flip: s < 0 })
      this.surf(seg * 2, seg, (u, v) => {
        const q = v, a = lerp(-1, 1, u) * q
        return [x + (s * q * w) / 2, y + H(a), z + (a * d) / 2]
      }, { flip: s > 0 })
    }
    return this
  }
  /** Sail (pendentive) vault over a w × d bay: part of a sphere through the four corners, optionally flattened. */
  sail(x, y, z, w, d, { seg = 12, rise = null } = {}) {
    const R = hypot(w, d) / 2, f = rise ? rise / R : 1
    return this.surf(seg, seg, (u, v) => {
      const a = (u - 0.5) * w, b = (v - 0.5) * d
      return [x + a, y + f * sqrt(max(0, R * R - a * a - b * b)), z + b]
    })
  }
  /** Four pendentives from a square of half-width h at the springing level y up to the circle of radius h. */
  pendentives(x, y, z, h, { seg = 14, foot = true } = {}) {
    // The lower edges take the very points of arches drawn with `seg` (even) equal steps over the half circle: no slits of light between them.
    for (let q = 0; q < 4; q++)
      this.at(x, 0, z, (q * PI) / 2, () =>
        this.surf(seg, max(6, seg >> 1), (u, v) => {
          const a = PI * u, e = u <= 0.5 ? [h * sin(a), h] : [h, h * sin(a)], l = h / hypot(...e)
          const px = lerp(e[0], e[0] * l, v), pz = lerp(e[1], e[1] * l, v)
          return [px, y + sqrt(max(0, 2 * h * h - px * px - pz * pz)), pz]
        }, { flip: true }))
    // A ring above the joint with whatever round thing stands on them, whose corners lie elsewhere
    if (foot) this.surf(48, 1, (u, v) => { const a = u * TAU, r = lerp(h - 0.03, h + 0.3, v); return [x + r * sin(a), y + h + 0.006, z + r * cos(a)] })
    return this
  }
  /**
   * Dome or part of one, inner surface unless outside. r = radius of the sphere, from elevation e0 to e1 (0 = springing),
   * sweeping a0..a0+sweep about +Y (0 = +Z). ribs/scallop: { n, depth } for melon domes.
   */
  dome(x, y, z, r, { e0 = 0, e1 = PI / 2, a0 = 0, sweep = TAU, seg = 48, rows = 16, rise = 1, outside = false, scallop = null } = {}) {
    return this.surf(seg, rows, (u, v) => {
      const a = a0 + sweep * u, e = lerp(e0, e1, v)
      let q = r * cos(e)
      if (scallop) q *= 1 + (scallop.depth / r) * abs(sin((a * scallop.n) / 2)) * cos(e)
      return [x + q * sin(a), y + r * rise * sin(e), z + q * cos(a)]
    }, { flip: !outside, uv: (u, v) => [u * sweep * r * 0.8, v * (e1 - e0) * r] })
  }
  /**
   * Straight stair rising towards −Z: first riser at z = 0, n steps. Includes an invisible ramp so the walk is smooth.
   */
  stairs(x, y, z, w, n, rise, run, { side = true, bevel = 0.012, ramp = true } = {}) {
    this.at(x, y, z, 0, () => {
      const solid = this.solid
      this.solid = false
      for (let i = 0; i < n; i++) {
        const y0 = i * rise, z0 = -i * run
        this.box(0, y0, z0 - run / 2 + 0.01, w, rise, run + 0.02, { bevel, skip: 'bottom back' })
      }
      if (side)
        for (const s of [-1, 1]) {
          const p = [[0, 0]]
          for (let i = 0; i < n; i++) p.push([i * run, (i + 1) * rise], [(i + 1) * run, (i + 1) * rise])
          p.push([n * run, 0])
          this.shape(p, [], (a, b) => [(s * w) / 2, b, -a], s < 0)
        }
      if (ramp)
        this.collider(() => {
          const L = n * run, H = n * rise
          this.quad([-w / 2, 0, run * 0.6], [w / 2, 0, run * 0.6], [w / 2, H, -L + run * 0.6], [-w / 2, H, -L + run * 0.6])
          this.quad([-w / 2, H, -L + run * 0.6], [w / 2, H, -L + run * 0.6], [w / 2, H, -L], [-w / 2, H, -L])
        })
      this.solid = solid
    })
    return this
  }
  /**
   * One slope of a tiled roof in the current material (use M.rooftile): a, b = eave corners (left, right seen from outside), c, d = the matching upper corners.
   * relief 2 = real cover tiles in stepped courses, 1 = corrugated, 0 = flat with the scanned normal map.
   */
  tiles(a, b, c, d, { relief = 1, pitch = 0.28, course = 0.42, thick = 0.05 } = {}) {
    const u0 = sub(b, a), v0 = sub(d, a), W = hypot(...u0), n = norm(cross(u0, sub(c, a)))
    const L = max(hypot(...v0), hypot(...sub(c, b)))
    const P = (u, v, h) => [0, 1, 2].map((k) => lerp(lerp(a[k], b[k], u), lerp(d[k], c[k], u), v) + n[k] * h)
    const under = (h) => this.quad(P(0, 1, h), P(1, 1, h), P(1, 0, h), P(0, 0, h), [[0, L], [hypot(...sub(c, d)), L], [W, 0], [0, 0]])
    if (relief === 0) return this.quad(a, b, c, d, [[0, 0], [W, 0], [hypot(...sub(c, d)), L], [0, L]]), under(-0.012)
    const cols = max(1, round(W / pitch)), rows = relief === 2 ? max(1, round(L / course)) : 1
    const steps = relief === 2 ? 6 : 4, base = -0.012, edge = thick * 0.3
    // A surface under the tiles, facing down, and closed ends, or the sky shows through from below.
    under(base)
    this.quad(P(0, 1, base), P(0, 0, base), P(0, 0, edge), P(0, 1, edge)).quad(P(1, 0, base), P(1, 1, base), P(1, 1, edge), P(1, 0, edge))
    for (let r = 0; r < rows; r++) {
      const v1 = r / rows, v2 = min(1, (r + 1.06) / rows)
      const lift = relief === 2 ? 0.022 : 0
      const wave = (u) => {
        const f = (u * cols) % 1
        return f < 0.5 ? sin(f * 2 * PI) * 0.055 : -sin((f - 0.5) * 2 * PI) * 0.012
      }
      this.surf(cols * steps, 1, (u, v) => P(u, lerp(v1, v2, v), edge + wave(u) + lift * (1 - v)), { uv: (u, v) => [u * W, lerp(v1, v2, v) * L] })
      this.surf(cols * steps, 1, (u, v) => P(u, v1, lerp(base, edge + wave(u) + lift, v)), { uv: (u, v) => [u * W, v1 * L + v * 0.06] })
    }
    return this
  }
}

// Split triangles until no edge spans more than maxDx in x. The test depends only on the edge, so no cracks open.
function splitX(b, maxDx, posOnly = false) {
  const out = { pos: [...b.pos], nor: [...b.nor], uv: [...b.uv], col: [...b.col], mat: [...b.mat], idx: [] }
  const cache = new Map()
  const mid = (i, j) => {
    const key = i < j ? i + '_' + j : j + '_' + i
    if (cache.has(key)) return cache.get(key)
    const k = out.pos.length / 3
    for (let c = 0; c < 3; c++) out.pos.push((out.pos[i * 3 + c] + out.pos[j * 3 + c]) / 2)
    if (!posOnly) {
      const n = norm([0, 1, 2].map((c) => out.nor[i * 3 + c] + out.nor[j * 3 + c]))
      out.nor.push(...n)
      for (let c = 0; c < 2; c++) out.uv.push((out.uv[i * 2 + c] + out.uv[j * 2 + c]) / 2)
      for (let c = 0; c < 4; c++) out.col.push(round((out.col[i * 4 + c] + out.col[j * 4 + c]) / 2))
      out.mat.push(out.mat[i])
    }
    cache.set(key, k)
    return k
  }
  const long = (i, j) => abs(out.pos[i * 3] - out.pos[j * 3]) > maxDx
  const work = []
  for (let i = 0; i < b.idx.length; i += 3) work.push([b.idx[i], b.idx[i + 1], b.idx[i + 2]])
  while (work.length) {
    const [i, j, k] = work.pop()
    const a = long(i, j), c = long(j, k), d = long(k, i)
    if (!a && !c && !d) {
      out.idx.push(i, j, k)
      continue
    }
    if (a && c && d) {
      const p = mid(i, j), q = mid(j, k), r = mid(k, i)
      work.push([i, p, r], [p, j, q], [r, q, k], [p, q, r])
    } else if (a && c) {
      const p = mid(i, j), q = mid(j, k)
      work.push([p, j, q], [i, p, q], [i, q, k])
    } else if (c && d) {
      const q = mid(j, k), r = mid(k, i)
      work.push([q, k, r], [j, q, r], [i, j, r])
    } else if (a && d) {
      const p = mid(i, j), r = mid(k, i)
      work.push([i, p, r], [p, j, k], [p, k, r])
    } else if (a) {
      const p = mid(i, j)
      work.push([i, p, k], [p, j, k])
    } else if (c) {
      const q = mid(j, k)
      work.push([i, j, q], [i, q, k])
    } else {
      const r = mid(k, i)
      work.push([i, j, r], [r, j, k])
    }
  }
  return out
}
