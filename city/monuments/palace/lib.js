// Shared building blocks for the palace quarter: local frames, tiled and leaded roofs, walls with brick arches,
// porticoes, marble revetment, drums, terraces. Everything is in metres and drawn in the current frame of `g`.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, atan2, ceil, clamp, cos, floor, hypot, lerp, max, min, random, round, sin, sqrt, vec } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { velum } from './court.js'
import { hang, wallFields } from './murals.js'

/** A named frame inside a model. Passes parts, instances, lamps, stops, zones and volumes through a move and a turn. */
export class Local {
  constructor(m, name, x = 0, y = 0, z = 0, yaw = 0) {
    Object.assign(this, { m, name, x, y, z, yaw })
    this.c = cos(yaw)
    this.s = sin(yaw)
  }
  sub(name, x, y, z, yaw = 0) {
    const [a, b] = this.p(x, z)
    return new Local(this.m, this.name + '-' + name, a, this.y + y, b, this.yaw + yaw)
  }
  p(x, z) {
    return [this.x + x * this.c + z * this.s, this.z - x * this.s + z * this.c]
  }
  part(name, options, fn) {
    if (typeof options === 'function') [options, fn] = [{}, options]
    this.m.part(this.name + '-' + name, options, (g) => g.at(this.x, this.y, this.z, this.yaw, () => fn(g)))
    return this
  }
  collide(fn) {
    this.m.collide((g) => g.at(this.x, this.y, this.z, this.yaw, () => fn(g)))
    return this
  }
  instance(name, x, y, z, yaw = 0, o) {
    const [a, b] = this.p(x, z)
    this.m.instance(name, a, this.y + y, b, this.yaw + yaw, o)
    return this
  }
  lamp(x, y, z, ...r) {
    const [a, b] = this.p(x, z)
    this.m.lamp(a, this.y + y, b, ...r)
    return this
  }
  volume(lo, hi, cell) {
    const q = [[lo[0], lo[2]], [hi[0], lo[2]], [hi[0], hi[2]], [lo[0], hi[2]]].map(([x, z]) => this.p(x, z))
    this.m.volume([min(...q.map((p) => p[0])), this.y + lo[1], min(...q.map((p) => p[1]))], [max(...q.map((p) => p[0])), this.y + hi[1], max(...q.map((p) => p[1]))], cell)
    return this
  }
  zone(title, poly, y0 = -1e3, y1 = 1e3) {
    this.m.zone(title, poly.map(([x, z]) => this.p(x, z)), this.y + y0, this.y + y1)
    return this
  }
  stop(id, s) {
    const [x, z] = this.p(s.x, s.z)
    this.m.stop(id, { ...s, x, y: this.y + s.y, z, yaw: (s.yaw ?? 0) - this.yaw })
    return this
  }
}

export const rect = (x0, z0, x1, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]] // front (+Z) wall first, then right, back, left
export const shade = (hex, k) => [16, 8, 0].reduce((s, b) => s | (clamp(round(((hex >> b) & 255) * k), 0, 255) << b), 0)
export const mixHex = (a, b, t) => [16, 8, 0].reduce((s, q) => s | (round(lerp((a >> q) & 255, (b >> q) & 255, t)) << q), 0)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]

// ---------------------------------------------------------------- masonry

/** Walls around a plan ring (outside on the right when walking it). openings[i] belongs to side i. */
export function walls(g, ring, y, h, t, openings = [], options = {}) {
  // In a closed ring the end of every wall would lie in the outer face of its neighbour: only the tops are closed there.
  const closed = !options.only && options.caps !== false
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], top = options.tops?.[i]
    if (options.only && !options.only.includes(i)) return
    const was = [g.id, g.rgb, g.wear]
    g.wallBetween(a, b, y, h, t, openings[i] ?? [], { ...options, topline: top, ...(closed ? { caps: false } : {}) })
    ;[g.id, g.rgb, g.wear] = was
    if (closed) side(g, ring, i, (len) => {
      const line = top ?? [[0, y + h], [len, y + h]], mat = options.mats?.top
      if (mat) g.use(...(Array.isArray(mat) ? mat : [mat]))
      for (let k = 0; k < line.length - 1; k++) { const p = line[k], q = line[k + 1]; g.quad([p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], -t], [p[0], p[1], -t]) }
      ;[g.id, g.rgb, g.wear] = was
    })
  })
}
/** Run fn in the frame of side i of a ring: x along the wall, z = 0 on its outer face. */
export function side(g, ring, i, fn) {
  const a = ring[i], b = ring[(i + 1) % ring.length]
  return g.at(a[0], 0, a[1], -atan2(b[1] - a[1], b[0] - a[0]), () => fn(hypot(b[0] - a[0], b[1] - a[1])))
}
/** n evenly spaced openings along a wall of the given length. */
export const row = (len, n, o, margin = 0) => Array.from({ length: n }, (_, i) => ({ ...o, x: margin + ((len - 2 * margin) * (i + 0.5)) / n }))
/** Brick (or stone) arch rings standing a little proud of the wall face. */
export function archBands(g, openings, { w = 0.34, proud = 0.03, mat = M.brick, tint = 0xf0cdb4, seg = 14, both = 0, sill = true, double = false } = {}) {
  for (const o of openings) {
    if (!o.arch) {
      g.use(M.marble, 0xe9e2d3).box(o.x, o.y + o.h, proud, o.w + 0.5, 0.3, 0.12, { bevel: 0.01 })
    } else {
      g.use(mat, tint).arch(o.x, o.y + o.h, proud - 0.1, o.w / 2 + 0.002, w, 0.2, { seg, rise: o.arch, soffit: false })
      if (double) g.use(mat, shade(tint, 0.9)).arch(o.x, o.y + o.h, proud - 0.06, o.w / 2 + w + 0.02, 0.09, 0.2, { seg, rise: o.arch, soffit: false })
      if (both) g.use(mat, tint).arch(o.x, o.y + o.h, -both - proud + 0.1, o.w / 2 + 0.002, w, 0.2, { seg, rise: o.arch, soffit: false })
    }
    if (sill && o.y > 0.5) g.use(M.marble, 0xe6dfd0).box(o.x, o.y - 0.12, 0.02, o.w + 0.3, 0.12, 0.24, { bevel: 0.015 })
  }
}
/** Cornice of brick set diagonally between projecting courses, the usual Byzantine eaves. */
export function sawtooth(g, path, y, { closed = true, out = 0.2, h = 0.34, near = true, tint = 0xe8c3a8 } = {}) {
  g.use(M.brick, tint)
  const k = h / 3
  g.sweep([[0, 0], [out * 0.35, 0], [out * 0.35, k * 0.7], [0.02, k * 0.7]], path, { y, closed })
  g.sweep([[out * 0.4, 0], [out, 0], [out, k * 1.1], [0, k * 1.15]], path, { y: y + h - k * 1.15, closed })
  if (!near) {
    g.use(M.brick, shade(tint, 0.62)).sweep([[out * 0.42, 0], [out * 0.5, k * 1.2]], path, { y: y + k * 0.7, closed })
    return
  }
  g.use(M.brick, shade(tint, 0.95))
  const n = closed ? path.length : path.length - 1
  for (let i = 0; i < n; i++) {
    const a = path[i], b = path[(i + 1) % path.length], L = hypot(b[0] - a[0], b[1] - a[1]), c = max(1, round(L / 0.2)), w = L / c, y0 = y + k * 0.7, y1 = y + h - k * 1.15
    g.at(a[0], 0, a[1], -atan2(b[1] - a[1], b[0] - a[0]), () => {
      for (let j = 0; j < c; j++) {
        const x = j * w, d = out * 0.85
        g.quad([x, y0, 0.02], [x + w / 2, y0, d], [x + w / 2, y1, d], [x, y1, 0.02])
        g.quad([x + w / 2, y0, d], [x + w, y0, 0.02], [x + w, y1, 0.02], [x + w / 2, y1, d])
      }
    })
  }
}
/** Marble string course or crown along a ring. */
export const band = (g, path, y, h, { kind = 'string', out = h * 0.9, mat = M.marble, tint = 0xece5d6, closed = true, flip = false } = {}) =>
  g.use(mat, tint).sweep(P.prof(kind, h, out), path, { y, closed, flip })
/** Ring moved outwards by d (right-hand side of the walk). */
export function grow(ring, d) {
  const n = ring.length
  return ring.map((b, i) => {
    const a = ring[(i + n - 1) % n], c = ring[(i + 1) % n]
    const p = [b[0] - a[0], b[1] - a[1]], q = [c[0] - b[0], c[1] - b[1]], lp = hypot(...p) || 1, lq = hypot(...q) || 1
    const r = [-p[1] / lp, p[0] / lp], s = [-q[1] / lq, q[0] / lq], v = [r[0] + s[0], r[1] + s[1]], k = (2 * d) / max(0.3, v[0] * v[0] + v[1] * v[1])
    return [b[0] + v[0] * k, b[1] + v[1] * k]
  })
}

// ---------------------------------------------------------------- roofs

/**
 * One slope of pan-and-cover tiles. a, b = eave corners (left, right seen from outside), c, d = upper right, upper left.
 * Hips are cut, the tile rows stay parallel. lod 2: single tiles in courses, 1: rows, 0: flat.
 */
export function tileSlope(g, a, b, c, d, lod = 1, tint = 0xffffff, skip = null) {
  const poly = [a, b, c, d].filter((p, i, l) => hypot(...vec.sub(p, l[(i + 1) % 4])) > 0.02)
  if (poly.length < 3) return g
  if (lod === 0) return g.use(M.rooftile, tint).poly(poly)
  const u = vec.norm(vec.sub(b, a)), n = g.newell(poly), v = vec.cross(n, u)
  const flat = poly.map((p) => [dot(vec.sub(p, a), u), dot(vec.sub(p, a), v)])
  const X0 = min(...flat.map((p) => p[0])), X1 = max(...flat.map((p) => p[0])), W = X1 - X0
  // Lowest and highest point of the outline at x.
  const span = (x) => {
    let lo = 1e9, hi = -1e9
    x = clamp(x, X0 + 1e-4, X1 - 1e-4)
    flat.forEach((p, i) => {
      const q = flat[(i + 1) % flat.length]
      if ((p[0] <= x && q[0] > x) || (q[0] <= x && p[0] > x)) { const y = p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]); lo = min(lo, y); hi = max(hi, y) }
    })
    return [lo, hi]
  }
  const at = (x, y, h) => add(add(add(a, u, x), v, y), n, h)
  const cols = max(1, round(W / 0.31)), w = W / cols
  const prof = [[0, 0.012, 0], [0.12, 0.066, -0.9], [0.3, 0.092, 0], [0.48, 0.066, 0.9], [0.6, 0.012, 0], [1, 0.012, 0]]
  for (let i = 0; i < cols; i++) {
    const x0 = X0 + i * w
    if (skip?.(x0 + w / 2)) continue
    const sp = prof.map(([f]) => span(x0 + f * w))
    const L0 = min(...sp.map((q) => q[0])), L1 = max(...sp.map((q) => q[1])), rows = lod === 2 ? max(1, ceil((L1 - L0) / 0.44)) : 1
    for (let r = 0; r < rows; r++) {
      const k = 0.8 + g.rand() * 0.34, warm = g.rand()
      g.use(M.terracotta, shade(mixHex(mixHex(0xe9b595, 0xd59d80, warm), tint, 0.25), lod === 2 ? k : 0.9 + (k - 0.97) * 0.5))
      const y0 = lod === 2 ? L0 + r * 0.44 : L0, y1 = lod === 2 ? y0 + 0.47 : L1, lift = lod === 2 ? 0.022 : 0, off = g.rand() * 5
      let prev = null
      prof.forEach(([f, h, s], j) => {
        const x = x0 + f * w, nn = vec.norm(add(n, u, s * 0.8)), lo = clamp(y0, ...sp[j]), hi = clamp(y1, ...sp[j])
        const p0 = at(x, lo, h + lift), e = [g.vertex(p0, nn, x + off, lo), g.vertex(at(x, hi, h), nn, x + off, hi), p0, hi - lo]
        if (prev && (e[3] > 1e-4 || prev[3] > 1e-4)) {
          g.face(prev[0], e[0], e[1])
          g.face(prev[0], e[1], prev[1])
          if (lod === 2 && r === 0) g.quad(add(prev[2], n, -0.05), add(p0, n, -0.05), p0, prev[2])
        }
        prev = e
      })
    }
  }
  return g
}
/** Row of half-round ridge tiles between two points. */
export function ridge(g, a, b, lod = 1, r = 0.13) {
  const L = hypot(...vec.sub(b, a)), n = lod === 2 ? max(1, round(L / 0.42)) : 1
  for (let i = 0; i < n; i++) {
    g.use(M.terracotta, shade(0xe2ac8c, 0.85 + g.rand() * 0.25))
    const p = add(a, vec.sub(b, a), i / n), q = add(a, vec.sub(b, a), min(1, (i + 1.08) / n))
    g.tube([p, q], r * (lod === 2 ? 1.08 : 1), { seg: lod ? 8 : 4, end: r, caps: lod === 2 })
  }
}
/**
 * Pitched roof over the rectangle x0..x1 × z0..z1 with eaves at y. kind 'gable' (ridge along axis), 'hip', 'shed' (rises towards −Z).
 * over = eaves overhang. Includes board soffit at the overhang.
 */
export function roof(g, x0, z0, x1, z1, y, rise, { kind = 'gable', axis = 'z', over = 0.45, lod = 1, tint = 0xffffff, soffit = true, thick = 0.12, tiles = true } = {}) {
  if (axis === 'x' && kind !== 'shed') {
    // Turn a quarter so that the ridge runs along local Z.
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = (x1 - x0) / 2, d = (z1 - z0) / 2
    return g.at(cx, 0, cz, PI / 2, () => roof(g, -d, -w, d, w, y, rise, { kind, axis: 'z', over, lod, tint, soffit, thick, tiles }))
  }
  const slope = kind === 'shed' ? rise / (z1 - z0) : rise / ((x1 - x0) / 2), drop = over * slope
  const X0 = x0 - over, X1 = x1 + over, Z0 = z0 - (kind === 'hip' ? over : kind === 'shed' ? 0 : 0.12), Z1 = z1 + (kind === 'gable' ? 0.12 : over)
  const e = y - drop + thick, t = y + rise + thick, xm = (x0 + x1) / 2
  const S = (a, b, c, d) => tiles && tileSlope(g, a, b, c, d, lod, tint)
  if (kind === 'shed') {
    S([X0 + over - 0.1, e, Z1], [X1 - over + 0.1, e, Z1], [X1 - over + 0.1, t, Z0], [X0 + over - 0.1, t, Z0])
    if (soffit) g.use(M.planks, 0xa88d70).quad([x0, e - thick, Z1], [x0, t - thick, Z0], [x1, t - thick, Z0], [x1, e - thick, Z1])
    g.use(M.timber, 0xb79a7c).quad([x0 - 0.1, e - thick, Z1], [x1 + 0.1, e - thick, Z1], [x1 + 0.1, e, Z1], [x0 - 0.1, e, Z1])
    return
  }
  const hip = kind === 'hip' ? min((x1 - x0) / 2, (z1 - z0) / 2) + over : 0
  S([X1, e, Z1], [X1, e, Z0], [xm, t, Z0 + hip], [xm, t, Z1 - hip])
  S([X0, e, Z0], [X0, e, Z1], [xm, t, Z1 - hip], [xm, t, Z0 + hip])
  if (hip) {
    S([X0, e, Z1], [X1, e, Z1], [xm, t, Z1 - hip], [xm, t, Z1 - hip])
    S([X1, e, Z0], [X0, e, Z0], [xm, t, Z0 + hip], [xm, t, Z0 + hip])
    for (const [a, c] of [[[X0, e, Z1], Z1 - hip], [[X1, e, Z1], Z1 - hip], [[X0, e, Z0], Z0 + hip], [[X1, e, Z0], Z0 + hip]]) ridge(g, add(a, [0, 0.03, 0]), [xm, t + 0.03, c], lod)
  }
  if (Z1 - hip - (Z0 + hip) > 0.1) ridge(g, [xm, t + 0.04, Z0 + hip], [xm, t + 0.04, Z1 - hip], lod)
  if (soffit) {
    // Boards under the eaves and a fascia.
    g.use(M.timber, 0xb79a7c)
    const b = e - thick
    for (const [p, q, r, s] of hip
      ? [[[X0, Z1], [X1, Z1], [x1, z1], [x0, z1]], [[X1, Z1], [X1, Z0], [x1, z0], [x1, z1]], [[X1, Z0], [X0, Z0], [x0, z0], [x1, z0]], [[X0, Z0], [X0, Z1], [x0, z1], [x0, z0]]]
      : [[[X1, Z1], [X1, Z0], [x1, Z0], [x1, Z1]], [[X0, Z0], [X0, Z1], [x0, Z1], [x0, Z0]]]) {
      g.quad([p[0], b, p[1]], [q[0], b, q[1]], [q[0], e + 0.02, q[1]], [p[0], e + 0.02, p[1]])
      g.quad([p[0], b, p[1]], [s[0], y, s[1]], [r[0], y, r[1]], [q[0], b, q[1]])
    }
    if (!hip) for (const [z, f] of [[Z1, 1], [Z0, -1]])
      for (const s of [-1, 1]) {
        const a = [s < 0 ? X0 : X1, b, z], c = [xm, t - thick, z], p = [[...a], [...c], [c[0], t + 0.02, z], [a[0], e + 0.02, z]]
        g.poly(s * f > 0 ? p : p.reverse())
      }
  }
}
/**
 * A rectangular slope covered with repeated 3 m strips of tiles instead of its own geometry. a, b = eave corners (left, right seen from outside),
 * D = horizontal depth, R = rise. Single tiles up to `tile` metres, rows up to 400 m; pair it with a flat roof beyond 300 m.
 */
export function strips(L, a, b, D, R, { tile = 40, tint = 0xffffff } = {}) {
  const m = L.m, len = hypot(b[0] - a[0], b[2] - a[2]), n = max(1, round(len / 3)), yaw = -atan2(b[2] - a[2], b[0] - a[0]), key = `tiles-${D.toFixed(2)}-${R.toFixed(2)}-${tile}`
  const slope = (lod) => (g) => tileSlope(g, [-1.5, 0, 0], [1.5, 0, 0], [1.5, R, -D], [-1.5, R, -D], lod)
  if (!m.protos.has(key)) m.proto(key, [...(tile ? [{ far: tile, build: slope(2) }] : []), { far: 390, build: slope(1) }], { shadow: false })
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, k = 0.93 + ((i * 7 + round(a[0] * 3)) % 5) * 0.03; L.instance(key, lerp(a[0], b[0], t), a[1], lerp(a[2], b[2], t), yaw, { scale: [len / n / 3, 1, 1], tint: shade(tint, k) }) }
}
const tiledRoof = (...a) => roofing(...a)
/** Tiled gable or shed roof as in roof(), with repeated strips near by and one flat mesh far away. */
export function roofing(L, name, x0, z0, x1, z1, y, rise, { kind = 'gable', axis = 'z', over = 0.45, thick = 0.12, tile = 60, soffit = true, extra = null } = {}) {
  if (axis === 'x' && kind === 'gable') { const w = (x1 - x0) / 2, d = (z1 - z0) / 2; return roofing(L.sub('t', (x0 + x1) / 2, 0, (z0 + z1) / 2, PI / 2), name, -d, -w, d, w, y, rise, { over, thick, tile, soffit, extra }) }
  const shed = kind === 'shed', slope = shed ? rise / (z1 - z0) : rise / ((x1 - x0) / 2), e = y - over * slope + thick, X0 = x0 - over, X1 = x1 + over, Z0 = z0 - 0.12, Z1 = z1 + 0.12, o = { kind, over, thick, soffit }
  if (shed) strips(L, [x0 - 0.1, e, z1 + over], [x1 + 0.1, e, z1 + over], z1 - z0 + over, y + rise + thick - e, { tile })
  else {
    const D = (x1 - x0) / 2 + over, R = y + rise + thick - e
    strips(L, [X1, e, Z1], [X1, e, Z0], D, R, { tile })
    strips(L, [X0, e, Z0], [X0, e, Z1], D, R, { tile })
  }
  L.part(name + '-wood', { far: 300 }, (g) => { roof(g, x0, z0, x1, z1, y, rise, { ...o, lod: tile ? 2 : 1, tiles: false }); extra?.(g) })
  L.part(name + '-flat', { near: 300 }, (g) => roof(g, x0, z0, x1, z1, y, rise, { ...o, lod: 0, soffit: false }))
  // Shadows come from a plain sheet under the tiles.
  L.part(name + '-under', { far: 300 }, (g) => { const v = 0.05; if (shed) g.use(M.rooftile).poly([[x0, e - v, z1 + over], [x1, e - v, z1 + over], [x1, y + rise + thick - v, z0], [x0, y + rise + thick - v, z0]]); else { const xm = (x0 + x1) / 2, t = y + rise + thick - v; g.use(M.rooftile).poly([[X1, e - v, Z1], [X1, e - v, Z0], [xm, t, Z0], [xm, t, Z1]]).poly([[X0, e - v, Z0], [X0, e - v, Z1], [xm, t, Z1], [xm, t, Z0]]) } })
}
/** Gable outline for wall `topline`: eaves at h, ridge at h + rise in the middle. */
export const gableTop = (len, y, rise) => [[0, y], [len / 2, y + rise], [len, y]]

/** Outer shell of a dome in sheet lead with rolled seams, or gilded tiles. */
export function domeSkin(g, x, y, z, r, { rise = 1, ribs = 24, seg = 48, rows = 12, mat = M.lead, tint = 0xc4cad0, e0 = 0, lod = 1, scallop = null, finial = true, skirt = true } = {}) {
  g.use(mat, tint).dome(x, y, z, r, { rise, seg: lod ? seg : 20, rows: lod ? rows : 6, outside: true, e0, scallop })
  if (lod > 1)
    for (let i = 0; i < ribs; i++) {
      const a = (i / ribs) * TAU, p = []
      for (let k = 0; k <= 10; k++) {
        const e = lerp(e0, PI / 2 - 0.12, k / 10), q = r * cos(e) * (scallop ? 1 + (scallop.depth / r) * abs(sin((a * scallop.n) / 2)) * cos(e) : 1)
        p.push([x + q * sin(a), y + r * rise * sin(e) + 0.005, z + q * cos(a)])
      }
      g.tube(p, 0.035, { seg: 5, end: 0.03, caps: false })
    }
  if (skirt && lod) g.use(mat, shade(tint, 0.9)).lathe([[r * cos(e0) + 0.28, -0.1], [r * cos(e0) + 0.26, 0.02], [r * cos(e0), 0.16]], { x, y: y + r * rise * sin(e0), z, seg })
  if (finial) {
    const t = y + r * rise
    g.use(M.gilt, 0xf4d9a0).lathe([[0.3, -0.06], [0.16, 0.1], [0.08, 0.18], [0.17, 0.3], [0.08, 0.44], [0.05, 0.5]].map(([a, b]) => [a * min(1, r / 4), b]), { x, y: t, z, seg: 14 })
    g.at(x, t + 0.45, z, () => P.cross(g, 0.55 + r * 0.17))
  }
}

/** Cylindrical drum with n arched windows, brick outside, any material inside. Colonnettes between windows, arcuated eaves. */
export function drum(g, r, y, h, t, n, { ww, wy, wh, inner = [M.goldmosaic], outer = [M.brick, 0xe9c9b0], shafts = true, lod = 1, glass = true, phase = 0, cap = true } = {}) {
  const c = (TAU * r) / n, o = Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * c, y: y + wy, w: ww, h: wh, arch: 1 }))
  g.at(0, 0, 0, phase, () => {
    for (let i = 0; i < n; i++) g.use(...outer).curvedWall(r, ((2 * i - 1) * PI) / n, ((2 * i + 1) * PI) / n, y, h, t, [{ ...o[0] }], { mats: { back: inner, reveal: inner }, seg: lod ? 8 : 4, caps: false, step: max(c / 4, 0.3) })
    g.around(n, () => {
      if (glass) g.at(0, 0, r - t * 0.55, () => P.glazing(g, { x: 0, y: y + wy, w: ww * 1.02, h: wh, arch: 1 }, 0, { mat: M.marble }))
      if (!lod) return
      g.use(M.brick, 0xf0cdb4).arch(0, y + wy + wh, r - 0.06, ww / 2 + 0.004, min(0.24, (c - ww) / 2.2), 0.2, { seg: 10, soffit: false })
    })
    if (shafts && lod)
      g.around(n, () => {
        g.use(M.marble, 0xe9e2d2)
        const q = min(0.13, (c - ww) * 0.2)
        g.lathe([[q * 1.5, 0], [q * 1.5, q], [q, q * 1.6], [q * 0.92, h * 0.66], [q * 1.2, h * 0.68], [q * 1.6, h * 0.74], [q * 1.6, h * 0.77]], { y, z: r + q * 0.4, seg: 10 })
      }, PI / n)
  })
  if (cap) {
    const e = P.prof('string', 0.3, 0.3)
    g.use(M.marble, 0xe6dfd0).lathe([...e].map(([a, b]) => [r + a, b]), { y: y + h - 0.3, seg: 48 })
    g.use(M.lead).lathe([[r + 0.34, 0], [r - t, 0.12]], { y: y + h, seg: 48 })
  }
}

// ---------------------------------------------------------------- interiors

const slabQuad = (g, x0, x1, y0, y1, z, flip, uo, vo) => {
  const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => g.vertex([x, y, z], [0, 0, 1], uo + (flip ? x1 - x : x - x0), vo + y - y0))
  g.face(q[0], q[1], q[2])
  g.face(q[0], q[2], q[3])
}
/**
 * Marble revetment in the local XY plane facing +Z, len along x from 0. Rows of slabs sawn from one block and opened like
 * a book, between narrow fillets. openings (with their frames) are left free. rows = [{ h, mat:[id,tint], w }…] from the floor.
 */
export function revetment(g, len, y, rows, openings = [], { z = 0.02, fillet = true, clear = 0.18, x0 = 0 } = {}) {
  let yy = y
  for (const r of rows) {
    const y1 = yy + r.h
    // Free stretches of this row.
    let free = [[x0, x0 + len]]
    for (const o of openings) {
      const a = o.x - o.w / 2 - clear, b = o.x + o.w / 2 + clear, t = o.y + o.h + (o.arch ? (o.w / 2) * o.arch : 0) + clear
      if (o.y - clear * 0.5 > y1 - 0.02 || t < yy + 0.02) continue
      free = free.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([s, e]) => e - s > 0.06)))
    }
    for (const [p, q] of free) {
      const n = max(1, round((q - p) / (r.w ?? 1.1))), w = (q - p) / n
      let uo = 0, vo = 0
      for (let i = 0; i < n; i++) {
        if (i % 2 === 0) [uo, vo] = [g.rand() * 9, g.rand() * 9]
        const mat = r.mats ? r.mats[i % r.mats.length] : r.mat
        g.use(mat[0], shade(mat[1] ?? 0xffffff, 0.95 + g.rand() * 0.06))
        const e = r.gap ?? 0.02
        slabQuad(g, p + i * w + e / 2, p + (i + 1) * w - e / 2, yy, y1, z, i % 2 === 1, uo, vo)
        if (fillet && r.frame !== false) {
          g.use(M.marble, 0xf6f0e2)
          const strip = (x) => (fillet === 'light' ? g.quad([x - 0.022, yy, z], [x, yy, z + 0.026], [x, y1, z + 0.026], [x - 0.022, y1, z]).quad([x, yy, z + 0.026], [x + 0.022, yy, z], [x + 0.022, y1, z], [x, y1, z + 0.026]) : g.box(x, yy, z, 0.045, r.h, 0.05, { bevel: 0.012, skip: 'back bottom top' }))
          strip(p + i * w)
          if (i === n - 1) strip(q)
        }
      }
      if (fillet === 'light') g.use(M.marble, 0xf6f0e2).quad([p, y1 - 0.07, z], [q, y1 - 0.07, z], [q, y1 - 0.035, z + 0.036], [p, y1 - 0.035, z + 0.036]).quad([p, y1 - 0.035, z + 0.036], [q, y1 - 0.035, z + 0.036], [q, y1, z], [p, y1, z])
      else if (fillet) g.use(M.marble, 0xf6f0e2).box((p + q) / 2, y1 - 0.035, z, q - p, 0.07, 0.07, { bevel: 0.018, skip: 'back left right' })
    }
    yy = y1
  }
}
/** The usual scheme: verde dado, tall veined slabs, a coloured band, pale slabs. */
export const scheme = (h, k = 0) => {
  const a = [[M.verde], [M.rosso], [M.porphyry]][k % 3], b = [[M.proconnesian, 0xfaf4ea], [M.marble, 0xf6efe2], [M.giallo]][k % 3], c = [[M.rosso], [M.verde], [M.giallo]][k % 3]
  return [
    { h: 0.32, mat: [M.marble, 0xe9e2d4], w: 2.2, frame: false },
    { h: h * 0.2, mat: a, w: 0.9 },
    { h: h * 0.42 - 0.32, mat: b, w: 0.85 },
    { h: h * 0.1, mats: [c, [M.porphyry]], w: 0.55 },
    { h: h * 0.28, mat: k % 2 ? [M.verde] : [M.proconnesian, 0xf4ecdd], w: 0.85 },
  ]
}
/** Coffered or beamed timber ceiling over a rectangle, seen from below at height y. */
export function ceiling(g, x0, z0, x1, z1, y, { beams = 1.6, coffer = false, gild = true, tint = 0xb0876a } = {}) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
  if (!coffer) {
    g.use(M.planks, 0xa98a6c).quad([x0, y, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1])
    const n = max(1, round(d / beams))
    for (let i = 0; i <= n; i++) g.use(M.timber, tint).box(cx, y - 0.3, z0 + (d * i) / n, w, 0.3, 0.22, { bevel: 0.012, skip: 'top left right' })
    return
  }
  // Gilded octagonal coffers on a blue ground, after the ceiling Constantine VII gave the Nineteen Couches.
  g.use(M.plaster, 0x35507e).quad([x0, y, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1])
  const nx = max(1, round(w / coffer)), nz = max(1, round(d / coffer)), a = w / nx, b = d / nz
  const oct = (r) => Array.from({ length: 8 }, (_, i) => [cos((i + 0.5) * PI / 4) * r * 1.08, sin((i + 0.5) * PI / 4) * r * 1.08])
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      g.at(x0 + (i + 0.5) * a, y, z0 + (j + 0.5) * b, () => {
        const r = min(a, b) * 0.44, sq = [[-a / 2, b / 2], [a / 2, b / 2], [a / 2, -b / 2], [-a / 2, -b / 2]]
        g.use(M.gilt, 0xf6e2b4).prism(sq, -0.2, -0.02, { holes: [oct(r)], bottom: true, top: false, sides: true })
        g.use(M.gilt, 0xe6c78a).prism(oct(r), -0.1, -0.02, { holes: [oct(r * 0.72)], bottom: true, top: false })
        g.use(M.gilt, 0xffe8b8).lathe([[0, -0.16], [0.07, -0.13], [0.05, -0.07], [0.16, -0.05], [0.12, 0]], { seg: 10 })
      })
}
/** Marble door frame around an opening o = { x, w, h } standing on y = 0, in the plane z. */
export function doorFrame(g, o, z = 0.02, { t = 0.34, mat = M.marble, tint = 0xf0e9da, hood = true, y = 0, out = 0.16, flip = false } = {}) {
  const f = flip ? PI : 0
  g.at(o.x, y, z, f, () => {
    g.use(mat, tint)
    const sec = [[-0.02, 0], [out * 0.5, 0], [out * 0.5, t * 0.3], [out * 0.75, t * 0.36], [out * 0.75, t * 0.68], [out, t * 0.76], [out, t], [0, t]]
    // Section bent round jambs and lintel: out = towards the viewer, up = away from the opening. It begins on the wall, 2 cm behind the frame.
    const w = o.w / 2, line = [[-w, 0], [-w, o.h], [w, o.h], [w, 0]]
    const P3 = (k, [a, b]) => {
      const [x, yy] = line[k], sx = k < 2 ? -1 : 1, top = k === 1 || k === 2
      return [x + sx * b, yy + (top ? b : 0), a]
    }
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < sec.length - 1; i++) g.quad(P3(k, sec[i]), P3(k + 1, sec[i]), P3(k + 1, sec[i + 1]), P3(k, sec[i + 1]))
    if (hood) {
      const wide = w + t
      g.sweep(P.prof('cornice', 0.3, 0.34), [[-wide, 0], [wide, 0]], { y: o.h + t + 0.16 })
      g.with(M.carved, tint, () => g.quad([-wide, o.h + t, 0.05], [wide, o.h + t, 0.05], [wide, o.h + t + 0.16, 0.05], [-wide, o.h + t + 0.16, 0.05]))
    }
  })
}
/** Steps all round or on one side: n steps descending towards +Z from z = 0 at floor level y. */
export function frontSteps(g, x, y, z, w, n, { rise = 0.16, run = 0.34, mat = M.marble, tint = 0xe6dfd0 } = {}) {
  g.use(mat, tint).at(x, y - n * rise, z + n * run, () => g.stairs(0, 0, 0, w, n, rise, run, { bevel: 0.018 }))
}

// ---------------------------------------------------------------- colonnades

/**
 * Portico along local X from 0 to len: columns at z = depth, wall line at z = 0 (not drawn), floor at y = 0.
 * L is a Local. column = proto name of height h. arches: arcade, otherwise an architrave. The tiled shed roof rises to the wall.
 */
export function portico(L, name, { len, depth, bays, h, column, arches = true, rise = depth * 0.3, wall = M.brick, wallTint = 0xf0d3bc, roofing = true, far = 420, ends = [true, true], ceil = true, plinth = 0, tint, dado = true, tile = 60, pics, doors } = {}) {
  let places = []
  const w = len / bays, top = h + (arches ? w * 0.5 + 0.55 : 0.95), t = 0.62, ar = w / 2 - 0.36
  const spans = Array.from({ length: bays }, (_, i) => ({ x: (i + 0.5) * w, y: h, w: ar * 2, h: 0.02, arch: 1 }))
  for (let i = 0; i <= bays; i++) if ((i > 0 || ends[0]) && (i < bays || ends[1])) L.instance(column, i * w, plinth, depth, 0, tint ? { tint } : undefined)
  for (const [lod, near, to] of far > 150 ? [[1, 0, 150], [0, 150, far]] : [[1, 0, far]]) L.part(name + (lod ? '-front' : '-front-far'), { near, far: to }, (g) => {
    if (!lod) return void g.at(-t / 2, 0, depth + t / 2, () => { if (arches) g.use(wall, wallTint).wall(len + t, h, top - h, t, spans.map((s) => ({ ...s, x: s.x + t / 2 })), { seg: 5, caps: false }); else g.use(M.marble, 0xece5d6).box(len / 2 + t / 2, h, -t / 2, len + t, 0.95, t) })
    g.at(-t / 2, 0, depth + t / 2, () => {
      if (arches) {
        g.use(wall, wallTint).wall(len + t, h, top - h, t, spans.map((s) => ({ ...s, x: s.x + t / 2 })), { mats: { reveal: [M.brick, 0xf0cdb4] }, seg: 10 })
        archBands(g, spans.map((s) => ({ ...s, x: s.x + t / 2 })), { w: 0.3, seg: 10, sill: false, both: t })
        band(g, [[0, 0], [len + t, 0]], top - 0.28, 0.24, { closed: false })
      } else {
        g.use(M.marble, 0xece5d6).box(len / 2 + t / 2, h, -t / 2, len + t, 0.5, t * 0.86)
        for (const [z, f] of [[0, false], [-t, true]]) g.use(M.marble, 0xf0e9da).sweep(P.prof('architrave', 0.5, 0.12), [[0, z], [len + t, z]].map(([a, b]) => [a, b + (f ? 0.05 : -0.05)]), { y: h, flip: f })
        g.use(M.carved, 0xece5d6).box(len / 2 + t / 2, h + 0.5, -t / 2, len + t, 0.2, t * 0.9)
        g.use(M.marble, 0xf0e9da).sweep(P.prof('cornice', 0.27, 0.3), [[0, 0], [len + t, 0]], { y: h + 0.68 })
      }
    })
  })
  if (dado) L.part(name + '-dado', { far: 90, shadow: false }, (g) => {
    if (dado === true) return void (places = wallFields(L.m, g, len, h, { seed: 1 + round(len) % 7, bay: w, pics, doors }))
    g.use(M.fresco, 0x9c4a3a).quad([0, 0.0, 0.012], [len, 0.0, 0.012], [len, 1.15, 0.012], [0, 1.15, 0.012])
    g.use(M.marble, 0xf0e9da).box(len / 2, 1.15, 0.01, len, 0.07, 0.06, { bevel: 0.01, skip: 'back left right' })
    for (let i = 0; i < bays; i++) {
      const a = i * w + 0.3, b = (i + 1) * w - 0.3, t1 = h - 0.1
      g.use(M.fresco, i % 2 ? 0xe9cf9c : 0xd9d3bd).quad([a, 1.4, 0.01], [b, 1.4, 0.01], [b, t1, 0.01], [a, t1, 0.01])
      g.use(M.fresco, i % 2 ? 0x7c2f28 : 0x4d6a52)
      for (const [x0, y0, x1, y1] of [[a, 1.4, b, 1.48], [a, t1 - 0.08, b, t1], [a, 1.48, a + 0.08, t1 - 0.08], [b - 0.08, 1.48, b, t1 - 0.08]]) g.quad([x0, y0, 0.014], [x1, y0, 0.014], [x1, y1, 0.014], [x0, y1, 0.014])
    }
  }), hang(L, places)
  if (roofing) {
    const y = top + 0.1
    tiledRoof(L, name, 0, 0, len, depth + t / 2, y, rise, { kind: 'shed', tile, extra: (g) => {
      if (ceil) for (let i = 0, n = round(len / 1.1); i <= n; i++) {
        g.use(M.timber, 0xa98b6e).at((len * i) / n, y - 0.1, (depth + t / 2) / 2, 0, () => g.box(0, 0, 0, 0.14, 0.16, hypot(depth, rise), { bevel: len > 60 ? 0 : 0.01, skip: 'front back top' }), { pitch: atan2(rise, depth + t / 2) })
      }
    } })
  }
  return top + 0.1 + rise
}

/** Retaining wall along local X (0..len), top at y = 0, foot at −h, facing +Z: blind arcade, buttresses, coping. */
export function retaining(g, len, h, { t = 1.2, bay = 5.2, mat = M.bands, tint = 0xf2e8da, near = true, parapet = 0, arcade = true, coping = true, foot = 1 } = {}) {
  const n = max(1, round(len / bay)), w = len / n
  const deep = arcade && h > 3.2
  const o = deep ? Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * w, y: -h + 0.05, w: w - 1.5, h: max(0.4, h - 1.3 - (w - 1.5) / 2), arch: 1, back: false, depth: 0.5 })) : []
  // its top lies 3 cm under the paving of the terrace, which runs out over it
  g.use(mat, tint).wall(len, -h - foot, h + foot - 0.03, t, o, { caps: true, seg: near ? 12 : 6, mats: { reveal: [M.brick, 0xe9c9b0] } })
  if (!near) return
  if (deep) archBands(g, o, { w: 0.42, sill: false })
  if (deep) {
    // Weep holes and putlog holes.
    for (let i = 0; i < n; i++) for (const q of [0.25, 0.6]) g.use(M.wetstone, 0x3a332b).box((i + 0.3 + g.rand() * 0.4) * w, -h * q - 0.3, -0.47, 0.16, 0.16, 0.02)
  }
  if (h > 5) for (let i = 0; i <= n; i++) if (i % 2 === 0) {
    const x = clamp(i * w, 0.6, len - 0.6), b = min(1.1, h * 0.12)
    g.use(mat, shade(tint, 0.94))
    g.poly([[x - 0.6, -h - foot, b * 1.4], [x + 0.6, -h - foot, b * 1.4], [x + 0.6, -h * 0.3, 0.45], [x - 0.6, -h * 0.3, 0.45]])
    g.poly([[x - 0.6, -h * 0.3, 0.45], [x + 0.6, -h * 0.3, 0.45], [x + 0.6, -h * 0.3 + 0.5, 0], [x - 0.6, -h * 0.3 + 0.5, 0]])
    for (const s of [-1, 1]) {
      const p = [[x + s * 0.6, -h - foot, b * 1.4], [x + s * 0.6, -h - foot, 0], [x + s * 0.6, -h * 0.3 + 0.5, 0], [x + s * 0.6, -h * 0.3, 0.45]]
      g.poly(s > 0 ? p : p.reverse())
    }
  }
  if (coping) g.use(M.marble, 0xdcd4c4).sweep(P.prof('string', 0.26, 0.2), [[0, 0], [len, 0]], { y: -0.2 })
  if (parapet) g.at(len / 2, 0, -0.3, () => P.parapet(g, len - 0.2, { h: parapet }))
}

/** Broad terrace stair rising towards −Z from (x, y, z), with landings and cheek walls. Returns the z of its head. */
export function terraceStair(g, x, y, z, w, H, { rise = 0.165, run = 0.36, landing = 14, mat = M.marble, tint = 0xddd5c5, cheeks = true, deep = 1 } = {}) {
  const n = max(1, round(H / rise)), r = H / n
  let k = 0, zz = z, yy = y
  const line = [[z, y]]
  while (k < n) {
    const c = min(landing, n - k)
    g.use(mat, shade(tint, 0.96 + g.rand() * 0.06)).stairs(x, yy, zz, w, c, r, run, { bevel: 0.02, side: false })
    k += c
    yy += c * r
    zz -= c * run
    line.push([zz, yy])
    if (k < n) {
      g.use(M.paving, 0xe8e0d0).collidable(() => g.quad([x - w / 2, yy, zz], [x + w / 2, yy, zz], [x + w / 2, yy, zz - 1.6], [x - w / 2, yy, zz - 1.6]))
      zz -= 1.6
      line.push([zz, yy])
    }
  }
  if (cheeks)
    for (const s of [-1, 1]) {
      const a = line.map(([q, h]) => [-q, h + 0.85]), o = [[-z - 0.02, y - deep], ...a, [-zz, y - deep]]
      g.collidable(() => g.at(x + s * (w / 2 + 0.25), 0, 0, PI / 2, () => g.use(M.ashlar, 0xeee4d4).prismY(o, 0.5)))
      for (let i = 0; i < a.length - 1; i++) {
        const p = a[i], q = a[i + 1], L = hypot(q[0] - p[0], q[1] - p[1])
        g.use(M.marble, 0xe4dccb).at(x + s * (w / 2 + 0.25), (p[1] + q[1]) / 2, -(p[0] + q[0]) / 2, 0, () => g.box(0, 0, 0, 0.62, 0.14, L + 0.05, { bevel: 0.02 }), { pitch: atan2(q[1] - p[1], q[0] - p[0]) })
      }
    }
  return zz
}

/**
 * Colonnade round a court. x0..x1 × z0..z1 = inner faces of the back walls, columns stand `depth` in front of them. sides: 0 at z1, 1 at x0,
 * 2 at z0, 3 at x1. bays = [along x, along z]. Roofs and ceilings are mitred at the corners. gaps = doors in the back walls, { side: [[at, w, y?, h?]…] },
 * at = world x or z of the local frame. tile = distance up to which single tiles are drawn (0 = never).
 */
export function cloister(L, name, { x0, z0, x1, z1, depth = 4.6, bays = [8, 8], h = 4, column, column2 = column, sides = [0, 1, 2, 3], arches = true, rise = depth * 0.28, wall = [M.brick, 0xf0d3bc], far = 420, dado = true, roofing = true, foot = 0, t = 0.62, tile = 60, gaps = {}, pics, vela } = {}) {
  const spec = [[x1, z1, PI, x1 - x0], [x0, z1, PI / 2, z1 - z0], [x0, z0, 0, x1 - x0], [x1, z0, -PI / 2, z1 - z0]]
  const S = spec.map(([ox, oz, yaw, len], i) => {
    const p = sides.includes((i + 3) % 4), q = sides.includes((i + 1) % 4), a = p ? depth : 0, b = q ? len - depth : len, n = bays[i % 2], w = (b - a) / n
    return { ox, oz, yaw, len, p, q, a, b, n, w, ar: w / 2 - 0.34 - (w > 5 ? 0.1 : 0), up: arches ? w * 0.5 + 0.5 : 0.95 }
  })
  const top = h + max(...sides.map((i) => S[i].up)), each = (g, fn) => sides.forEach((i) => g.at(S[i].ox, 0, S[i].oz, S[i].yaw, () => fn(S[i], i)))
  for (const i of sides) { const { ox, oz, yaw, a, w, n, q } = S[i], C = L.sub(name + i, ox, 0, oz, yaw); for (let k = 0; k <= n - (q ? 1 : 0); k++) C.instance(k % 2 ? column2 : column, a + k * w, foot, depth, 0) }
  for (const [lod, near, to] of far > 150 ? [[1, 0, 150], [0, 150, far]] : [[1, 0, far]]) L.part(name + (lod ? '-front' : '-front-far'), { near, far: to }, (g) => each(g, ({ a, b, w, n, ar, up }) => g.at(a - t / 2, 0, depth + t / 2, () => {
    const l = b - a + t, sp = Array.from({ length: n }, (_, k) => ({ x: (k + 0.5) * w + t / 2, y: h, w: ar * 2, h: 0.02, arch: 1 }))
    if (!lod) return void (arches ? g.use(...wall).wall(l, h, top - h, t, sp, { seg: 5, caps: false }) : g.use(M.marble, 0xece5d6).box(l / 2, h, -t / 2, l, 0.95, t))
    if (arches) {
      g.use(...wall).wall(l, h, top - h, t, sp, { mats: { reveal: [M.brick, 0xf0cdb4] }, seg: 10 })
      archBands(g, sp, { w: 0.3, seg: 10, sill: false, both: t })
      band(g, [[0, 0], [l, 0]], top - 0.3, 0.24, { closed: false })
    } else {
      g.use(M.marble, 0xece5d6).box(l / 2, h, -t / 2, l, 0.5, t * 0.86)
      for (const [z, f] of [[-0.05, false], [-t + 0.05, true]]) g.use(M.marble, 0xf0e9da).sweep(P.prof('architrave', 0.5, 0.12), [[0, z], [l, z]], { y: h, flip: f })
      g.use(M.carved, 0xece5d6).box(l / 2, h + 0.5, -t / 2, l, 0.2, t * 0.9)
      g.use(M.marble, 0xf0e9da).sweep(P.prof('cornice', 0.27, 0.3), [[0, 0], [l, 0]], { y: h + 0.68 })
    }

  })))
  const places = [], frame = (i) => L.sub(name + i, S[i].ox, 0, S[i].oz, S[i].yaw)
  if (dado) L.part(name + '-dado', { far: 90, shadow: false }, (g) => each(g, ({ len }, i) => {
    const at = [(u) => x1 - u, (u) => z1 - u, (u) => u - x0, (u) => u - z0][i], doors = (gaps[i] ?? []).map(([u, w, y = 0, hh = 4.6]) => ({ a: at(u) - w / 2 - 0.42, b: at(u) + w / 2 + 0.42, y, h: y + hh + 0.5 })).sort((a, b) => a.a - b.a)
    if (dado === true) return void places.push([i, wallFields(L.m, g, len, h, { doors, seed: i + 1 + round(len) % 5, pics })])
    let u0 = 0
    for (const d of [...doors.filter((v) => v.y < 1), { a: len, b: len }]) {
      if (d.a - u0 > 0.1) {
        g.use(M.fresco, 0x9c4a3a).quad([u0, 0, 0.012], [d.a, 0, 0.012], [d.a, 1.15, 0.012], [u0, 1.15, 0.012])
        g.use(M.marble, 0xf0e9da).box((u0 + d.a) / 2, 1.15, 0.01, d.a - u0, 0.07, 0.06, { bevel: 0.01, skip: 'back left right' })
      }
      u0 = d.b
    }
    const m = max(1, round(len / 4)), c = len / m, y = h - 0.1
    if (dado !== 'plain') for (let k = 0; k < m; k++) {
      const u = k * c + 0.3, v = (k + 1) * c - 0.3
      if (doors.some((d) => d.a < v && d.b > u && d.y < y)) continue
      g.use(M.fresco, k % 2 ? 0xe9cf9c : 0xd9d3bd).quad([u, 1.4, 0.01], [v, 1.4, 0.01], [v, y, 0.01], [u, y, 0.01])
      g.use(M.fresco, k % 2 ? 0x7c2f28 : 0x4d6a52)
      for (const [r, e, f, d] of [[u, 1.4, v, 1.48], [u, y - 0.08, v, y], [u, 1.48, u + 0.08, y - 0.08], [v - 0.08, 1.48, v, y - 0.08]]) g.quad([r, e, 0.014], [f, e, 0.014], [f, d, 0.014], [r, d, 0.014])
    }
  }))
  for (const [i, list] of places) hang(frame(i), list)
  // Curtains on rods between some of the columns, drawn aside and tied. vela = [colours].
  if (vela) for (const i of sides) {
    const { a, w, n } = S[i], C = frame(i), half = Math.floor((w / 2 - 0.3) * 5) / 5, shut = (gaps[i] ?? []).map(([u]) => [x1 - u, z1 - u, u - x0, u - z0][i])
    for (let k = 0; k < n; k++) {
      const x = a + (k + 0.5) * w, c = vela[(k + i) % vela.length]
      if ((k * 3 + i) % 5 > 1 || shut.some((u) => Math.abs(u - x) < w)) continue
      const key = `velum-${half.toFixed(2)}-${h.toFixed(1)}-${c.toString(16)}`
      if (!L.m.protos.has(key)) L.m.proto(key, [[18, 0], [60, 1], [170, 2]].map(([to, lod]) => ({ far: to, build: (g) => { for (const s of [-1, 1]) velum(g, s * half, s * 0.06, h - 0.12, { tint: c, mode: 'tied', tie: 0.44, lod, rod: false, seed: 4 + s, folds: 6 }); g.use(M.bronze, 0xc79a62).tube([[-half - 0.25, h - 0.08, 0], [half + 0.25, h - 0.08, 0]], 0.022, { seg: lod ? 4 : 8 }) } })), { shadow: 1 })
      C.instance(key, x, foot, depth, 0)
    }
  }
  if (roofing) {
    const over = 0.45, D = depth + t / 2, slope = rise / D, E = D + over, y = top + 0.1, e = y - over * slope + 0.12, T = y + rise + 0.12
    const ends = ({ len, p, q }) => [p ? E : -0.1, q ? len - E : len + 0.1]
    const tiles = (lod) => (g) => each(g, (o) => { const [A, B] = ends(o); if (o.p || o.q) tileSlope(g, [A, e, E], [B, e, E], [o.q ? o.len : B, T, 0], [o.p ? 0 : A, T, 0], lod) })
    // The hipped corners are the same all round: one piece, turned.
    const c = E / round(E / 0.31), hip = (lod) => (g) => { tileSlope(g, [E, 0, E], [E + c, 0, E], [E + c, T - e, 0], [0, T - e, 0], lod, 0xffffff, (x) => x > 0); g.at(0, 0, 0, PI / 2, () => tileSlope(g, [-E - c, 0, E], [-E, 0, E], [0, T - e, 0], [-E - c, T - e, 0], lod, 0xffffff, (x) => x < c)) }, key = `hip-${E.toFixed(2)}-${(T - e).toFixed(2)}-${tile}`
    if (!L.m.protos.has(key)) L.m.proto(key, [...(tile ? [{ far: tile, build: hip(2) }] : []), { far: 300, build: hip(1) }], { shadow: false })
    for (const i of sides) if (S[i].p) L.sub(name + i, S[i].ox, 0, S[i].oz, S[i].yaw).instance(key, 0, e, 0, 0)
    for (const i of sides) { const o = S[i], [A, B] = ends(o); strips(L.sub(name + i, o.ox, 0, o.oz, o.yaw), [A, e, E], [B, e, E], E, T - e, { tile }) }
    L.part(name + '-wood', { far: 300 }, (g) => each(g, (o) => {
      const { len, p, q } = o, [A, B] = ends(o)
      g.use(M.planks, 0xa88d70).poly([[A, e - 0.12, E], [p ? 0 : A, T - 0.12, 0], [q ? len : B, T - 0.12, 0], [B, e - 0.12, E]])
      g.use(M.timber, 0xb79a7c).quad([A, e - 0.14, E], [B, e - 0.14, E], [B, e + 0.02, E], [A, e + 0.02, E])
      g.use(M.rooftile).poly([[A, e - 0.04, E], [B, e - 0.04, E], [q ? len : B, T - 0.04, 0], [p ? 0 : A, T - 0.04, 0]])
      if (p) ridge(g, [E, e + 0.05, E], [0, T + 0.05, 0], tile ? 2 : 1)
      for (let k = 0, m = round(len / 1.15); k <= m; k++) {
        const x = (len * k) / m, d0 = p && x < D ? D - x : 0, d1 = q && x > len - D ? D - (len - x) : 0, z = D - max(0, max(d0, d1))
        if (z < 0.6) continue
        g.use(M.timber, 0xa98b6e).at(x, y + rise * (1 - z / 2 / D) - 0.14, z / 2, 0, () => g.box(0, 0, 0, 0.14, 0.16, hypot(z, (rise * z) / D), { skip: 'front back top' }), { pitch: atan2(rise, D) })
      }
    }))
    L.part(name + '-flat', { near: 300 }, tiles(0))
  }
  return top + rise + 0.25
}
/**
 * Walls round a court with doors: x0..x1 × z0..z1 = inner faces. doors [{ side: 0 +Z, 1 −X, 2 −Z, 3 +X, at, w, h, y }] as in cloister; sides = walls to build.
 * Returns the gaps for cloister.
 */
export function yard(L, name, { x0, z0, x1, z1, h, foot = 1, t = 0.8, doors = [], sides = [0, 1, 2, 3], skin = [M.bands, 0xf0dcc8], inside = [M.plaster, 0xffe6c0], far = 1200, leaves = true, fine = true } = {}) {
  const X0 = x0 - t, X1 = x1 + t, Z0 = z0 - t, Z1 = z1 + t, w = X1 - X0, d = Z1 - Z0
  // The walls along Z stop at the inner face of the walls along X, so that each corner is built once.
  const e0 = sides.includes(2) ? t : 0, e1 = sides.includes(0) ? t : 0, dz = d - e0 - e1
  const spec = [[X0, Z1, 0, w, (u) => u - X0], [X0, Z0 + e0, -PI / 2, dz, (u) => u - Z0 - e0], [X1, Z0, PI, w, (u) => X1 - u], [X1, Z1 - e1, PI / 2, dz, (u) => Z1 - e1 - u]]
  const of = (i) => doors.filter((q) => q.side === i).map((q) => ({ x: spec[i][4](q.at), y: q.y ?? 0, w: q.w ?? 2.4, h: q.h ?? 4, door: true, open: q.open ?? 1.42 }))
  const each = (g, fn) => sides.forEach((i) => g.at(spec[i][0], 0, spec[i][1], spec[i][2], () => fn(spec[i][3], of(i), i)))
  L.part(name + '-walls', { far, solid: true }, (g) => each(g, (len, ds) => {
    g.use(...skin).wall(len, -foot, h + foot, t, ds, { mats: { back: inside, reveal: [M.marble, 0xf0e9da] } })
    for (const q of ds) g.use(M.marble, 0xe9e2d4).box(q.x, q.y - 0.3, -t / 2, q.w, 0.31, t + 0.2)
  }))
  L.part(name + '-trim', { far: 130 }, (g) => each(g, (len, ds) => {
    sawtooth(g, [[0, 0], [len, 0]], h - 0.34, { closed: false, near: fine })
    const n = max(1, round(len / 5.2))
    for (let k = 0; k <= n; k++) { const x = min(len - 0.36, max(0.36, (len * k) / n)); if (!ds.some((q) => Math.abs(q.x - x) < q.w / 2 + 0.7)) g.use(M.brick, 0xe9c9b0).box(x, -foot, 0.03, 0.7, h + foot - 0.45, 0.2, { skip: 'back bottom', ...(fine ? {} : { bevel: 0 }) }) }
    for (const q of ds) {
      const o = { x: 0, w: q.w, h: q.h }
      g.at(q.x, q.y, 0, () => { doorFrame(g, o, 0.02, { t: 0.34 }); if (leaves) g.at(0, 0, -t * 0.5, () => P.doors(g, q.w, q.h, { open: q.open })) })
      g.at(q.x, q.y, -t, PI, () => doorFrame(g, o, 0.02, { t: 0.32 }))
    }
  }))
  return Object.fromEntries([0, 1, 2, 3].map((i) => [i, doors.filter((q) => q.side === i).map((q) => [q.at, q.w ?? 2.4, q.y ?? 0, q.h ?? 4])]))
}
/** Plan ring minus a set of doors: wall between two points with door openings given by their distance from the start. */
export const slab = (g, poly, y0, y1, mat, tint = 0xffffff, o) => g.use(mat, tint).prism(poly, y0, y1, o)

/**
 * Cut bank: the wall that holds the hillside behind a level court. path = [[x, z]…] with the hill on the LEFT hand of the walk; the ground is taken
 * D metres behind the wall and a strip of earth is laid from the wall to it. floor = level of the court at its foot.
 */
export function bank(g, path, ground, { D = 8.5, foot = 0.8, floor = 0, step = 5, t = 0.9, near = true, mat = [M.bands, 0xf2e8da], earth = [M.drygrass, 0xffffff], rail = false, minimum = 0.5 } = {}) {
  const pts = []
  path.forEach((a, i) => {
    const b = path[i + 1]
    if (!b) return pts.push([a, i - 1])
    const L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(L / step))
    for (let k = 0; k < n; k++) pts.push([[lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)], i])
  })
  // Left normal with mitres.
  const dir = (i) => { const a = path[i], b = path[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
  const list = pts.map(([p, i], k) => {
    let d = dir(min(i, path.length - 2)), n = [d[1], -d[0]]
    if (k && pts[k - 1][1] !== i && i < path.length - 1) { const e = dir(i - 1), m = [e[1], -e[0]], v = [n[0] + m[0], n[1] + m[1]], q = 2 / max(0.3, v[0] * v[0] + v[1] * v[1]); n = [v[0] * q, v[1] * q] }
    const far = [p[0] + n[0] * D, p[1] + n[1] * D]
    return { p, far, y: max(floor + minimum, ground(...far) + 0.06) }
  })
  for (let k = 0; k < list.length - 1; k++) {
    const a = list[k], b = list[k + 1], len = hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]), lo = min(a.y, b.y) - floor
    if (len < 0.05) continue
    const deep = near && lo > 3 && len > 3.4, w = len - 1.5
    g.at(a.p[0], 0, a.p[1], -atan2(b.p[1] - a.p[1], b.p[0] - a.p[0]), () => {
      const o = deep ? [{ x: len / 2, y: floor + 0.05, w, h: max(0.4, lo - 1.1 - w / 2), arch: 1, back: false, depth: 0.45 }] : []
      g.collidable(() => g.use(...mat).wall(len, floor - foot, a.y - floor + foot, t, o, { topline: [[0, a.y], [len, b.y]], caps: false, seg: near ? 12 : 6, mats: { reveal: [M.brick, 0xe9c9b0] } }))
      if (deep) archBands(g, o, { w: 0.4, sill: false })
      const s = atan2(b.y - a.y, len)
      g.at(0, a.y, 0, 0, () => g.use(M.marble, 0xdcd4c4).sweep(P.prof('string', 0.22, 0.16), [[0, 0], [hypot(len, b.y - a.y), 0]], { y: -0.16, caps: false }), { roll: s })
      if (rail) g.at(0, a.y, -0.3, 0, () => g.at(len / 2 / cos(s), 0, 0, () => P.parapet(g, len / cos(s), { h: 0.95, every: 2.6 })), { roll: s })
    })
    g.collidable(() => g.use(...earth).poly([[a.p[0], a.y, a.p[1]], [b.p[0], b.y, b.p[1]], [b.far[0], b.y, b.far[1]], [a.far[0], a.y, a.far[1]]]))
  }
  return list
}

/** Marble parapets between points [x, z], drawn from one repeated slab. runs = [[a, b, y?]…]. */
export function railing(L, runs, { h = 1.05, every = 2.1 } = {}) {
  const m = L.m, name = 'railing' + round(h * 100)
  if (!m.protos.has(name)) m.proto(name, [
    { far: 30, build: (g) => P.parapet(g, every, { h, every }) },
    { far: 350, build: (g) => { g.use(M.marble, 0xf3eee3).box(0, 0, 0, every, h * 0.94, 0.09, { skip: 'bottom left right' }); g.box(0, h * 0.94, 0, every, h * 0.1, 0.24, { skip: 'left right' }); for (const s of [-1, 1]) g.box((s * every) / 2, 0, 0, 0.2, h * 1.04, 0.21, { skip: 'bottom' }) } },
    { build: (g) => g.use(M.marble, 0xf3eee3).box(0, 0, 0, every, h, 0.14, { skip: 'bottom left right' }) },
  ], { shadow: 1, solid: 'box' })
  for (const [a, b, y = 0] of runs) {
    const len = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(len / every)), yaw = -atan2(b[1] - a[1], b[0] - a[0])
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; L.instance(name, lerp(a[0], b[0], t), y, lerp(a[1], b[1], t), yaw, { scale: [len / n / every, 1, 1] }) }
  }
}
/** Base moulding along a wall of the given length, left out at the doors [{ x, w }…]. */
export function plinth(g, len, doors = [], { y = 0.02, h = 0.32, tint = 0xe6dfd0, pad = 0.3 } = {}) {
  let x = 0
  for (const d of [...doors].sort((a, b) => a.x - b.x)) { const e = d.x - d.w / 2 - pad; if (e - x > 0.15) band(g, [[x, 0], [e, 0]], y, h, { kind: 'base', closed: false, tint }); x = d.x + d.w / 2 + pad }
  if (len - x > 0.15) band(g, [[x, 0], [len, 0]], y, h, { kind: 'base', closed: false, tint })
}

/** Stop drawing repeated pieces whose name matches beyond `far` metres. */
export const reach = (m, pattern, far) => { for (const [name, p] of m.protos) if (pattern.test(name)) p.lods.at(-1).far = Math.min(p.lods.at(-1).far, far) }
