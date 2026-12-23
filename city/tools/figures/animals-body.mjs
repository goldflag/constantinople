// From a described animal to its files: mesh with four detail levels, atlas layout, bone weights, coat.
import { writeFileSync, mkdirSync } from 'node:fs'
import { PI, TAU, abs, min, max, sin, cos, hypot, sqrt, ceil, clamp, mix, smooth, halfMesh, dropCrumbs, simplify, snap, gradient, rod, smin } from './animals-core.mjs'
import { bake, save } from './animals-paint.mjs'
import { packMesh, DYE } from '../../kit/figure.js'
import { F } from '../../kit/figures/materials.js'

export const OUT = new URL('../../public/models/figures/', import.meta.url).pathname
export const FAR = [7, 22, 70, 350]
const SIDED = /^(ear|scapula|humerus|radius|cannon|foot|femur|tibia|tarsus|toes|wing)/

// ---- free geometry: eyes, locks of hair, harness, loads, carts -----------------------------------------------------------
/** Collects triangles. Points are [f, y, x]. State: mat, tint (sRGB 0–255), dye, bones: point → { bone: weight }. */
export class Geo {
  constructor(index) { Object.assign(this, { index, pos: [], nor: [], mat: [], uv: [], col: [], dye: [], bone: [], weight: [], idx: [], m: 0, tint: [255, 255, 255], slot: 0, bones: () => ({}), uvAt: [0, 0] }) }
  use(m, tint = 0xffffff, slot = 'none') { this.m = m; this.tint = Array.isArray(tint) ? tint : [tint >> 16, (tint >> 8) & 255, tint & 255]; this.slot = DYE[slot] ?? 0; return this }
  on(b) { this.bones = typeof b === 'function' ? b : () => (typeof b === 'string' ? { [b]: 1 } : b); return this }
  v(p, n, u, v, tint = this.tint) {
    const i = this.pos.length / 3
    this.pos.push(p[2] ?? 0, p[1], -p[0]); this.nor.push(n[2] ?? 0, n[1], -n[0]); this.uv.push(u, v); this.mat.push(this.m); this.col.push(...tint); this.dye.push(this.slot)
    const w = influences(this.bones(p), p[2] ?? 0, this.index)
    this.bone.push(...w.b); this.weight.push(...w.w)
    return i
  }
  tri(a, b, c) {
    const P = this.pos, N = this.nor, q = (i, k) => P[i * 3 + k], u = [0, 1, 2].map((k) => q(b, k) - q(a, k)), v = [0, 1, 2].map((k) => q(c, k) - q(a, k))
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    if (hypot(...n) < 1e-12) return
    const s = [0, 1, 2].reduce((t, k) => t + n[k] * (N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k]), 0)
    s < 0 ? this.idx.push(a, c, b) : this.idx.push(a, b, c)
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d) }
  /** Grid of points fn(u, v) → [f, y, x], normals from the grid; flip turns them. uv(u, v) → texture coordinates. */
  sheet(nu, nv, fn, { flip = false, uv = (u, v) => [u, v], close = false, both = false, tint, normal } = {}) {
    const g = [], P = []
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv))
    const at = (i, j) => P[clamp(j, 0, nv) * (nu + 1) + (close ? ((i % nu) + nu) % nu : clamp(i, 0, nu))]
    for (const side of both ? [false, true] : [flip]) {
      g.length = 0
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const a = at(i + 1, j), b = at(i - 1, j), c = at(i, j + 1), d = at(i, j - 1), s = [a[0] - b[0], a[1] - b[1], (a[2] ?? 0) - (b[2] ?? 0)], t = [c[0] - d[0], c[1] - d[1], (c[2] ?? 0) - (d[2] ?? 0)]
        let n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]
        let l = hypot(...n)
        if (l < 1e-9 && close) {
          // a row drawn together in one point: the way out of the closed end
          const k = j ? j - 1 : 1, m = [0, 0, 0]
          for (let q = 0; q < nu; q++) at(q, k).forEach((e, w) => (m[w] += (e ?? 0) / nu))
          const o = at(i, j), turn = side ? -1 : 1
          n = m.map((e, w) => ((o[w] ?? 0) - e) * turn); l = hypot(...n)
        }
        l ||= 1
        n = normal ? normal(at(i, j), i / nu, j / nv) : n.map((q) => (side ? -q : q) / l)
        g.push(this.v(at(i, j), n, ...uv(i / nu, j / nv), tint?.(i / nu, j / nv)))
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; this.quad(g[q], g[q + 1], g[q + nu + 2], g[q + nu + 1]) }
    }
    return this
  }
  /**
   * Hair or fringe as a sheet cut out by the 'lock' texture: root(t) → [f, y, x], fall(t, v) → offset from the root at v = 0 (root) … 1 (tip),
   * tiles: how often the texture repeats along the root. The material must have been chosen with use().
   */
  fringe(nu, nv, root, fall, { tiles = 1, shift = 0, normal, tint, v0 = 0, v1 = 1 } = {}) {
    return this.sheet(nu, nv, (t, v) => { const a = root(t), b = fall(t, v); return [a[0] + b[0], a[1] + b[1], (a[2] ?? 0) + (b[2] ?? 0)] }, { uv: (t, v) => [t * tiles + shift, mix(v0, v1, v)], normal, tint })
  }
  /** Round or flattened bar along points. r: number or t → radius; flat: thickness across `up`. */
  tube(path, r, { seg = 8, size = 1, caps = true, flat = 1, up = [0, 1, 0], close = false, uvu = 1, tint, twist = 0 } = {}) {
    const n = path.length, R = typeof r === 'function' ? r : () => r, rings = []
    let L = 0
    for (let i = 0; i < n; i++) {
      const p = path[i], a = path[close ? (i + n - 1) % n : max(i - 1, 0)], b = path[close ? (i + 1) % n : min(i + 1, n - 1)]
      let t = [b[0] - a[0], b[1] - a[1], (b[2] ?? 0) - (a[2] ?? 0)], l = hypot(...t) || 1
      t = t.map((q) => q / l)
      let k = up[0] * t[0] + up[1] * t[1] + up[2] * t[2], w = [up[0] - t[0] * k, up[1] - t[1] * k, up[2] - t[2] * k]
      if (hypot(...w) < 0.05) w = abs(t[0]) < 0.9 ? [1 - t[0] * t[0], -t[0] * t[1], -t[0] * t[2]] : [-t[0] * t[2], -t[1] * t[2], 1 - t[2] * t[2]]
      l = hypot(...w); w = w.map((q) => q / l)
      const s = [t[1] * w[2] - t[2] * w[1], t[2] * w[0] - t[0] * w[2], t[0] * w[1] - t[1] * w[0]]
      if (i) L += hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1], (p[2] ?? 0) - (path[i - 1][2] ?? 0))
      const q = R(n > 1 ? i / (n - 1) : 0), ring = []
      for (let j = 0; j <= seg; j++) {
        const e = (j / seg) * TAU + twist, c = cos(e), d = sin(e), nn = [0, 1, 2].map((m) => s[m] * c * flat + w[m] * d), nl = hypot(...nn) || 1
        ring.push(this.v([0, 1, 2].map((m) => (p[m] ?? 0) + (s[m] * c + w[m] * d * flat) * q), nn.map((m) => m / nl), ((j / seg) * TAU * q * uvu) / size + this.uvAt[0], L / size + this.uvAt[1], tint?.(i / (n - 1), j / seg)))
      }
      rings.push([ring, p, t, q])
    }
    if (close) rings.push(rings[0])
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) this.quad(rings[i][0][j], rings[i][0][j + 1], rings[i + 1][0][j + 1], rings[i + 1][0][j])
    if (caps && !close) for (const [e, sg] of [[0, -1], [n - 1, 1]]) {
      const [ring, p, t, q] = rings[e]
      if (q < 0.0008) continue
      const nn = t.map((m) => m * sg), c = this.v(p, nn, 0.5, 0.5), rim = []
      for (let j = 0; j < seg; j++) { const i = ring[j] * 3; rim.push(this.v([-this.pos[i + 2], this.pos[i + 1], this.pos[i]], nn, 0.5 + (cos((j / seg) * TAU) * q) / size, 0.5 + (sin((j / seg) * TAU) * q) / size)) }
      for (let j = 0; j < seg; j++) this.tri(c, rim[j], rim[(j + 1) % seg])
    }
    return this
  }
  /** Block with softly bevelled edges: centre, half sizes, axes (three unit vectors in [f, y, x]); grain runs along the first axis. */
  box(c, h, ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], { size = 1, bevel = 0.004, tint } = {}) {
    const b = min(bevel, ...h.map((q) => q * 0.45)), at = (a) => [0, 1, 2].map((k) => c[k] + ax[0][k] * a[0] + ax[1][k] * a[1] + ax[2][k] * a[2]), nr = (a) => [0, 1, 2].map((k) => ax[0][k] * a[0] + ax[1][k] * a[1] + ax[2][k] * a[2])
    const o = [this.uvAt[0] + c[0] * 0.37 + c[2] * 0.71, this.uvAt[1] + c[1] * 0.53 + c[2] * 0.29]
    for (let q = 0; q < 3; q++) for (const s of [-1, 1]) {
      const r = (q + 1) % 3, t = (q + 2) % 3, n = [0, 0, 0]
      n[q] = s
      const quad = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
        const a = [0, 0, 0]
        a[q] = s * h[q]; a[r] = i * (h[r] - b); a[t] = j * (h[t] - b)
        // corner normals lean a little outwards, which reads as a rounded edge
        const m = [0, 0, 0]
        m[q] = s; m[r] = i * 0.18; m[t] = j * 0.18
        const l = hypot(...m), U = q === 0 ? a[t] : a[q === 1 ? 2 : 1], V = q === 0 ? a[r] : a[0]
        return this.v(at(a), nr(m.map((k) => k / l)), U / size + o[0], V / size + o[1], tint)
      })
      this.quad(...quad)
    }
    // bevel strips
    if (b > 0.0015) for (let q = 0; q < 3; q++) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const r = (q + 1) % 3, t = (q + 2) % 3, n = [0, 0, 0]
      n[r] = i * Math.SQRT1_2; n[t] = j * Math.SQRT1_2
      const e = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([s, k]) => { const a = [0, 0, 0]; a[q] = s * (h[q] - b); a[r] = i * (k ? h[r] - b : h[r]); a[t] = j * (k ? h[t] : h[t] - b); return this.v(at(a), nr(n), k * b / size + o[0], a[0] / size + o[1], tint) })
      this.quad(...e)
    }
    return this
  }
  /** Turned shape: profile [[radius, along]…] round an axis from point o in direction d. */
  lathe(o, d, profile, { seg = 16, size = 1, uvu = 1, tint, from = 0, to = TAU } = {}) {
    const l = hypot(...d), a = d.map((q) => q / l), w0 = abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], k = w0[0] * a[0] + w0[1] * a[1] + w0[2] * a[2]
    let w = w0.map((q, i) => q - a[i] * k); const wl = hypot(...w); w = w.map((q) => q / wl)
    const s = [a[1] * w[2] - a[2] * w[1], a[2] * w[0] - a[0] * w[2], a[0] * w[1] - a[1] * w[0]], rows = [], R = max(...profile.map((p) => p[0]))
    let L = 0
    profile.forEach(([r, h], i) => {
      const p0 = profile[max(i - 1, 0)], p1 = profile[min(i + 1, profile.length - 1)]
      if (i) L += hypot(r - profile[i - 1][0], h - profile[i - 1][1])
      const tr = p1[0] - p0[0], th = p1[1] - p0[1], tl = hypot(tr, th) || 1, nr = th / tl, na = -tr / tl, row = []
      for (let j = 0; j <= seg; j++) {
        const e = mix(from, to, j / seg), c = cos(e), q = sin(e), dir = [0, 1, 2].map((m) => s[m] * c + w[m] * q)
        row.push(this.v([0, 1, 2].map((m) => o[m] + a[m] * h + dir[m] * r), [0, 1, 2].map((m) => dir[m] * nr + a[m] * na), (e * R * uvu) / size + this.uvAt[0], L / size + this.uvAt[1], tint?.(i / (profile.length - 1), j / seg)))
      }
      rows.push(row)
    })
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) this.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j])
    return this
  }
  get tris() { return this.idx.length / 3 }
}
export function influences(map, x, index) {
  const l = []
  for (let [n, w] of Object.entries(map)) {
    if (!(w > 0.004)) continue
    if (index[n] === undefined && SIDED.test(n)) { const r = smooth(-0.02, 0.02, x); if (r > 0.004) l.push([index[n + '.R'], w * r]); if (r < 0.996) l.push([index[n + '.L'], w * (1 - r)]) }
    else l.push([index[n], w])
  }
  if (l.some(([i]) => i === undefined)) throw new Error('Unknown bone in ' + JSON.stringify(map))
  l.sort((a, b) => b[1] - a[1])
  l.length = min(l.length, 4)
  while (l.length < 4) l.push([0, 0])
  const s = l.reduce((q, [, w]) => q + w, 0) || 1
  return { b: l.map((q) => q[0]), w: l.map((q) => q[1] / s) }
}

// ---- the body ---------------------------------------------------------------------------------------------------------------
/** Joins the parts of an animal into one field. */
export function joined(parts, finish) {
  const p = parts.filter((q) => !q.ghost)
  return (x, f, y) => { let d = 1e9; for (const q of p) d = d > 1e8 ? q.field(x, f, y) : smin(d, q.field(x, f, y), q.k ?? 0.03); return finish ? finish(x, f, y, d) : d }
}
/** Bone weights of the skin near a point: every part pulls with its own bones, near parts stronger. */
export function skinning(parts, soft = 0.02, spread = 0.012) {
  const p = parts.filter((q) => q.bones)
  const one = (x, f, y, out, share) => {
    const d = p.map((q) => q.field(x, f, y) - (q.pull ?? 0)), m = min(...d)
    let sum = 0
    const w = d.map((q, i) => { const e = Math.exp(-(q - m) / (p[i].soft ?? soft)); sum += e; return e })
    w.forEach((e, i) => { if (e / sum < 0.01) return; const b = p[i].bones(x, f, y); for (const n in b) out[n] = (out[n] ?? 0) + (b[n] * e * share) / sum })
  }
  return (x, f, y) => {
    const out = {}
    for (const [a, b, c] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) one(abs(x + a * spread), f + b * spread, y + c * spread, out, 1 / 7)
    return out
  }
}
/** Blend along a chain: values t with joints at the given places. names has one more entry than joints. */
export const chain = (names, joints, width) => (t) => {
  const o = {}
  let left = 1
  for (let i = 0; i < joints.length; i++) { const w = Array.isArray(width) ? width[i] : width, s = smooth(joints[i] - w, joints[i] + w, t); if (left * (1 - s) > 0.002) o[names[i]] = (o[names[i]] ?? 0) + left * (1 - s); left *= s }
  if (left > 0.002) o[names[joints.length]] = (o[names[joints.length]] ?? 0) + left
  return o
}

function pack(charts, N, pad) {
  // shelf packing, tallest first; the scale is found by halving
  const tryAt = (s) => {
    const l = charts.map((c) => { let w = (c.hi[0] - c.lo[0]) * c.density * s + pad * 2, h = (c.hi[1] - c.lo[1]) * c.density * s + pad * 2; const turn = h > w; if (turn) [w, h] = [h, w]; return { c, w, h, turn } }).sort((a, b) => b.h - a.h)
    // skyline
    const sky = [[0, 0, N]]
    for (const r of l) {
      let best = null
      for (let i = 0; i < sky.length; i++) {
        const x = sky[i][0]
        if (x + r.w > N) continue
        let y = 0
        for (const [sx, sy, sw] of sky) if (sx < x + r.w && sx + sw > x) y = max(y, sy)
        if (y + r.h <= N && (!best || y < best.y - 0.5)) best = { x, y }
      }
      if (!best) return false
      r.x = best.x; r.y = best.y
      const next = []
      for (const [sx, sy, sw] of sky) { if (sx < best.x) next.push([sx, sy, min(sw, best.x - sx)]); if (sx + sw > best.x + r.w) next.push([max(sx, best.x + r.w), sy, sx + sw - max(sx, best.x + r.w)]) }
      next.push([best.x, best.y + r.h, r.w])
      sky.length = 0
      sky.push(...next.filter((q) => q[2] > 0.5).sort((a, b) => a[0] - b[0]))
    }
    return l
  }
  let lo = 10, hi = 20000, ok = null
  for (let i = 0; i < 40; i++) { const m = sqrt(lo * hi), r = tryAt(m); if (r) { ok = [m, r]; lo = m } else hi = m }
  const [s, l] = ok
  for (const r of l) Object.assign(r.c, { place: r, scale: s })
  return s
}

export function makeBody(def, sk, { texture = true, draft = false, log = console.log } = {}) {
  const t0 = Date.now(), field = joined(def.parts, def.finish), charts = new Map()
  const partOf = (x, f, y) => { let b = null, d = 1e9; for (const p of def.parts) { if (!p.chart) continue; const q = p.field(x, f, y) - (p.pull ?? 0) - (p.favour ?? 0); if (q < d) { d = q; b = p } } return b }
  // chart name and metric uv of a point
  const chartOf = (x, f, y) => { const p = partOf(x, f, y); if (p.side) return p.chart + (p.side(x, f, y) ? '+' : '-'); return p.chart }
  const flat = (name, x, f, y) => {
    const base = name.replace(/[+-]$/, ''), p = def.parts.find((q) => q.chart === base && (!q.owns || q.owns(x, f, y))) ?? def.parts.find((q) => q.chart === base)
    if (p.uv) return p.uv(x, f, y, name)
    const q = p.field.param(x, f, y), R = hypot(q.r), rho = max(1e-6, q.r + q.d)
    // round the ends the angle keeps its meaning and the way inwards becomes length
    const s = q.over ? q.s + Math.sign(q.over) * max(0, q.r - rho * min(1, cap(p, q))) * 0.6 : q.s, rad = q.over ? q.r * cap(p, q) : q.r
    let a = q.a
    if (p.side) a = name.endsWith('-') ? (a > 0.5 * PI ? a - TAU : a) * -1 : a < -0.5 * PI ? a + TAU : a
    return [s, (a - PI / 2) * rad]
  }
  const cap = (p, q) => { const c = 0.9 * q.r; return sqrt(max(0.02, 1 - (q.over / c) ** 2)) }
  let mesh = halfMesh(field, def.box[0], def.box[1], def.cell * (draft ? 1.6 : 1))
  mesh = dropCrumbs(mesh, 200)
  const t1 = Date.now(), full = mesh.F.length / 3
  if (mesh.pieces.length > 1 && mesh.pieces[1] > 200) log(`   ${def.id}: pieces ${mesh.pieces.slice(0, 5)}`)
  const extras = [0, 1, 2, 3].map((l) => { const g = new Geo(sk.index); if (def.eye) eyeball(g, def.eye, l); def.extras?.(g, l, { field }); return g })
  const targets = def.tris ?? [8800, 2450, 590, 116]
  // seen from afar: the same parts without thin ears and fine folds, on a coarse grid, so that few triangles are enough
  const plain = def.parts.map((p) => (p.name === 'ear' && p.field.axis ? { ...p, field: rod(p.from, p.from.map((q, i) => q + p.field.axis[i] * p.field.len * 0.9), p.thick, p.thick * 0.45, 1), k: 0.02 * (def.fine ?? 1) } : p)), farField = def.farField ?? joined(plain, (x, f, y, d) => max(d, 0.0005 - y))
  const half = targets.map((n, i) => max(20, Math.round((n - extras[i].tris) / 2))), lodsHalf = simplify(mesh, half.slice(0, 3), (x, y, z) => def.importance?.(x, -z, y) ?? 1, def.stretch ?? 2e-5)
  lodsHalf.forEach((m, i) => { snap(m, field, [0.01, 0.02, 0.03][i]) })
  lodsHalf.push(simplify(dropCrumbs(halfMesh(farField, def.box[0], def.box[1], def.cell * 3), 60), [half[3]], () => 1, def.stretch ?? 2e-5)[0])
  snap(lodsHalf[3], farField, 0.02)
  const t2 = Date.now()
  const labels = lodsHalf.map((m) => {
    const n = m.F.length / 3, lab = new Array(n)
    for (let t = 0; t < n; t++) { const c = [0, 1, 2].map((q) => (m.P[m.F[t * 3] * 3 + q] + m.P[m.F[t * 3 + 1] * 3 + q] + m.P[m.F[t * 3 + 2] * 3 + q]) / 3); lab[t] = chartOf(c[0], -c[2], c[1]) }
    // a lone triangle takes the chart of its neighbours
    for (let k = 0; k < 3; k++) { const e = new Map(); for (let t = 0; t < n; t++) for (let i = 0; i < 3; i++) { const a = m.F[t * 3 + i], b = m.F[t * 3 + ((i + 1) % 3)], q = a < b ? a * 1e7 + b : b * 1e7 + a; e.has(q) ? e.get(q).push(t) : e.set(q, [t]) }
      const near = Array.from({ length: n }, () => []); for (const l of e.values()) if (l.length === 2) { near[l[0]].push(lab[l[1]]); near[l[1]].push(lab[l[0]]) }
      for (let t = 0; t < n; t++) { const o = near[t].filter((q) => q !== lab[t]); if (o.length >= 2 && o[0] === o[1] ) lab[t] = o[0] } }
    return lab
  })
  labels[0].forEach((name, t) => {
    if (!charts.has(name)) { const p = def.parts.find((q) => q.chart === name.replace(/[+-]$/, '')); charts.set(name, { name, density: (p.density ?? 1) * (name.endsWith('-') ? 0.75 : 1), lo: [1e9, 1e9], hi: [-1e9, -1e9] }) }
    const c = charts.get(name), m = lodsHalf[0]
    for (let i = 0; i < 3; i++) { const v = m.F[t * 3 + i] * 3, uv = flat(name, m.P[v], -m.P[v + 2], m.P[v + 1]); for (const k of [0, 1]) { c.lo[k] = min(c.lo[k], uv[k]); c.hi[k] = max(c.hi[k], uv[k]) } }
  })
  const list = [...charts.values()], scale = pack(list, 1024, 5)
  const place = (name, x, f, y) => {
    const c = charts.get(name) ?? list.find((q) => q.name.startsWith(name.slice(0, -1))) ?? list[0], [a, b] = flat(c.name, x, f, y), r = c.place
    let u = (clamp(a, c.lo[0], c.hi[0]) - c.lo[0]) * c.density * c.scale + 5, v = (clamp(b, c.lo[1], c.hi[1]) - c.lo[1]) * c.density * c.scale + 5
    if (r.turn) [u, v] = [v, r.h - u]
    return [(r.x + u) / 1024, (r.y + v) / 1024]
  }
  const weigh = skinning(def.parts, def.soft, def.spread)
  const lods = lodsHalf.map((m, l) => {
    const g = extras[l], L = { far: FAR[l], pos: [], nor: [], mat: [], uv: [], col: [], dye: [], bone: [], weight: [], idx: [] }, map = new Map(), cache = new Map(), e = [0.005, 0.012, 0.025, 0.04][l] * (def.fine ?? 1)
    const info = (v) => {
      if (!cache.has(v)) { const x = m.P[v * 3], y = m.P[v * 3 + 1], z = m.P[v * 3 + 2], n = gradient(field, x, y, z, e); if (x === 0) { n[0] = 0 } cache.set(v, { x, y, z, n, w: weigh(x, -z, y) }) }
      return cache.get(v)
    }
    const vert = (v, name, s) => {
      const o = info(v), k = v + name + (o.x === 0 && false ? 0 : s)
      if (!map.has(k)) {
        const [u, w] = place(name, o.x, -o.z, o.y), b = influences(o.w, s * o.x, sk.index), t = def.tint?.(s * o.x, -o.z, o.y, name) ?? [255, 255, 255]
        map.set(k, L.pos.length / 3)
        L.pos.push(s * o.x, o.y, o.z); L.nor.push(s * o.n[0], o.n[1], o.n[2]); L.mat.push(def.material); L.uv.push(u, w); L.col.push(...t); L.dye.push(DYE[def.dye ?? 'coat']); L.bone.push(...b.b); L.weight.push(...b.w)
      }
      return map.get(k)
    }
    for (const s of [1, -1]) for (let t = 0; t < m.F.length / 3; t++) { const q = [0, 1, 2].map((i) => vert(m.F[t * 3 + i], labels[l][t], s)); L.idx.push(...(s > 0 ? q : [q[0], q[2], q[1]])) }
    const off = L.pos.length / 3
    for (const k of ['pos', 'nor', 'mat', 'uv', 'col', 'dye', 'bone', 'weight']) for (const v of g[k]) L[k].push(v)
    for (const v of g.idx) L.idx.push(v + off)
    if (def.shape && l < 3) def.shape(L, sk) // what differs between left and right
    if (def.grow) for (let i = 0; i < L.pos.length; i++) L.pos[i] *= def.grow
    return L
  })
  const t3 = Date.now()
  let tex = null
  if (texture) {
    const m = lodsHalf[0], n = m.F.length / 3, names = list.map((c) => c.name), T = { pos: new Float32Array(n * 9), nor: new Float32Array(n * 9), uv: new Float32Array(n * 6), label: new Uint16Array(n), names }
    const N0 = new Map()
    for (let t = 0; t < n; t++) { T.label[t] = names.indexOf(labels[0][t]); for (let i = 0; i < 3; i++) { const v = m.F[t * 3 + i]; if (!N0.has(v)) { const q = gradient(field, m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2], 0.005 * (def.fine ?? 1)); if (m.P[v * 3] === 0) q[0] = 0; N0.set(v, q) } const q = N0.get(v); for (let k = 0; k < 3; k++) { T.pos[t * 9 + i * 3 + k] = m.P[v * 3 + k]; T.nor[t * 9 + i * 3 + k] = q[k] } const [a, b] = place(labels[0][t], m.P[v * 3], -m.P[v * 3 + 2], m.P[v * 3 + 1]); T.uv[t * 6 + i * 2] = a; T.uv[t * 6 + i * 2 + 1] = b } }
    tex = bake(T, { field, paint: def.paint, flow: def.flow, hair: def.hair, ao: def.ao, detail: def.detail })
  }
  log(`   ${def.id}: ${full * 2} → ${lods.map((l) => l.idx.length / 3)} triangles, ${(1000 / scale).toFixed(2)} mm per texel; mesh ${t1 - t0}, simplify ${t2 - t1}, skin ${t3 - t2}, paint ${Date.now() - t3} ms`)
  return { lods, tex, field, weigh, charts: list }
}
/** Both eyes as shallow caps; the texture holds 3 × 3 eyes seen from the front. e: ball of eye() plus frame (s, v) → [f, y], turn, kind, mat. */
function eyeball(g, e, l) {
  if (l > 1) return
  const T = e.turn, dir = (n) => [n[0] * cos(T) - n[1] * sin(T), n[0] * sin(T) + n[1] * cos(T), n[2]], c = e.frame(e.s, e.v), N = dir(e.n), A = dir(e.A), B = dir(e.B), seg = l ? 8 : 14, rings = l ? 2 : 4, cu = (e.kind % 3 + 0.5) / 3, cv = (Math.floor(e.kind / 3) + 0.5) / 3
  g.use(F['animal-eye']).on(e.bone ?? 'head')
  for (const s of [1, -1]) {
    const v = [], at = (a, r) => { const S = sin(r), C = cos(r), n = [0, 1, 2].map((k) => N[k] * C + (A[k] * cos(a) + B[k] * sin(a)) * S), p = [c[0] + n[0] * e.r, c[1] + n[1] * e.r, (e.x + n[2] * e.r) * s]; return g.v(p, [n[0], n[1], n[2] * s], cu + (cos(a) * S * 0.46) / 3, cv - (sin(a) * S * 0.46) / 3) }
    const mid = at(0, 0)
    for (let i = 1; i <= rings; i++) { const row = []; for (let j = 0; j < seg; j++) row.push(at((j / seg) * TAU, (i / rings) * 1.5)); v.push(row) }
    for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; g.tri(mid, v[0][j], v[0][k]); for (let i = 0; i < rings - 1; i++) g.quad(v[i][j], v[i][k], v[i + 1][k], v[i + 1][j]) }
  }
}

export function writeMesh(def, lods, index) {
  mkdirSync(OUT, { recursive: true })
  let R = 0
  for (let i = 0; i < lods[0].pos.length; i += 3) R = max(R, hypot(lods[0].pos[i], lods[0].pos[i + 2]))
  const head = { id: def.id, rig: def.rig, kind: def.kind ?? 'animal', roles: def.roles ?? [], height: def.height, radius: Math.round(R * 1000) / 1000, clips: def.clips ?? null, dyes: def.dyes ?? {}, ...(def.skinName ? { skin: def.skinName } : {}), ...(def.more ?? {}) }
  const data = packMesh({ ...head, lods })
  writeFileSync(OUT + def.id + '.bin', data)
  return { ...head, tris: lods.map((l) => l.idx.length / 3), bytes: data.length }
}
export { save }
