// Coursed masonry faces: limestone ashlar with brick bands, repairs, openings and weathering.
// A face is drawn in (x, y, o): x to the right as seen from the front, y up, o outwards. `map` places it in space,
// so the same code covers straight tower sides and long walls that bend and follow the ground.
import { M } from '../../kit/materials.js'
import { PI, abs, clamp, cos, floor, lerp, max, min, sin, smooth, sqrt } from '../../kit/geom.js'
import { noise2 } from './path.js'

export const STONE = 0xf2ecdf, BRICKS = 0xf0e2d6
const rgb = (t) => [(t >> 16) & 255, (t >> 8) & 255, t & 255]

// Bed joints of the ashlar scan (metres from v = 0) and the course height of the brick scan.
const BEDS = [0, 0.356, 0.72, 1.1, 1.46, 1.85, 2.2, 2.62, 3, 3.356, 3.72, 4.1, 4.46, 4.85], COURSE = 2 / 21
export const BRICK5 = COURSE * 5
/** Texture placement of a stone field so that its lower and upper edges fall on bed joints. n = courses of stone. */
export const stoneBeds = (k, n = 5) => {
  const i = ((k * 3) % 8 + 8) % 8
  return [BEDS[i], BEDS[i + n]]
}
/**
 * Horizontal rows between y0 and y1: ashlar with brick bands, anchored at y = top − first and repeating both ways.
 * Real bands: five courses of brick, about 0.45 m, between fields of about five courses of small ashlar.
 */
export function bandRows(y0, y1, { top = 0, first = 1.2, brick = BRICK5, stone = 1.56, mat = M.ashlar, tint = STONE, band = M.brick, bandTint = BRICKS, proud = 0.022, courses = 5 } = {}) {
  const rows = [], pitch = brick + stone, base = top - first
  for (let k = floor((y0 - base) / pitch) - 1; base + (k - 1) * pitch < y1; k++) {
    const y = base + k * pitch, h = floor(noise2(k * 7.7, 0.5, 11) * 1000)
    const add = (a, b, r) => {
      const lo = max(a, y0), hi = min(b, y1)
      if (hi - lo > 0.02) rows.push({ a: lo, b: hi, ...r })
    }
    if (brick) add(y - brick, y, { mat: band, tint: bandTint, out: proud, brick: true, uv: [h * 0.137, 1, COURSE * (h % 21) - (y - brick), 1] })
    const [v0, v1] = mat === M.ashlar ? stoneBeds(k, courses) : [0, stone], q = (v1 - v0) / stone
    add(y, y + stone, { mat, tint, out: 0, uv: [h * 0.313, mat === M.ashlar ? 1.18 : 1, v0 - y * q, q] })
  }
  return rows.sort((a, b) => a.a - b.a)
}
export const plainRows = (y0, y1, mat, tint = 0xffffff, h = 3) => {
  const n = max(1, Math.round((y1 - y0) / h))
  return Array.from({ length: n }, (_, i) => ({ a: lerp(y0, y1, i / n), b: lerp(y0, y1, (i + 1) / n), mat, tint, out: 0 }))
}
/** Weathering: broad tonal drift, damp and dirt at the foot, wash-down below the top. Returns rgb multipliers and occlusion. */
export function weather({ foot = -12, top = 0, seed = 1, damp = 1, spread = 1 } = {}) {
  return (x, y) => {
    const a = noise2(x / 7.3, y / 4.1, seed), b = noise2(x / 2.1, y / 1.3, seed + 5), c = noise2(x / 1.4, y / 9, seed + 9)
    const h = y - (typeof foot === 'function' ? foot(x) : foot)
    let k = 1 + (0.2 * (a - 0.5) + 0.12 * (b - 0.5)) * spread
    const wet = damp * (1 - smooth(0.1, 1.2 + a * 1.6, h)), run = smooth(0.62, 0.9, c) * (1 - smooth(0.2, 3.4, top - y)) * 0.22
    k *= 1 - 0.3 * wet - run
    return [k * (1 - 0.05 * wet), k * (1 - 0.01 * wet), k * (1 - 0.1 * wet), clamp(0.55 + 0.45 * smooth(-0.1, 0.9, h), 0, 1)]
  }
}
const topOf = (o, x) => {
  const W = o.w / 2
  return o.y + o.h + (o.arch ? W * o.arch * sqrt(max(0, 1 - ((x - o.x) / W) ** 2)) : 0)
}
/**
 * holes: [{ x, y, w, h, arch }] as in g.wall. patches: [{ x0, x1, y0, y1, mat, tint }] replace whole rows with toothed edges.
 * breaks: x positions where the wall bends. cols: widest quad, a number or a function of the row. ledge: draw the small steps between rows.
 */
export function face(g, { x0, x1, rows, map = (x, y, o) => [x, y, o], nor = () => [0, 0, 1], holes = [], patches = [], breaks = [], cols = 2.75, ledge = true, tone = null, u0 = 0, v0 = 0, arcs = 10 }) {
  const old = [g.id, g.rgb, g.wear]
  const seg = [x0, ...breaks.filter((b) => b > x0 + 0.02 && b < x1 - 0.02).sort((a, b) => a - b), x1]
  const grid = new Map()
  const columns = (c) => {
    if (grid.has(c)) return grid.get(c)
    const base = [x0]
    for (let i = 1; i < seg.length; i++) {
      const n = max(1, Math.ceil((seg[i] - seg[i - 1]) / c - 1e-6))
      for (let k = 1; k <= n; k++) base.push(lerp(seg[i - 1], seg[i], k / n))
    }
    grid.set(c, base)
    return base
  }
  // Where a repair crosses a stone field the field is drawn course by course, so that old and new work interlock.
  if (ledge && patches.length)
    rows = rows.flatMap((r) => {
      const hit = !r.brick && r.b - r.a > 0.7 && patches.some((p) => p.x1 > x0 && p.x0 < x1 && p.y1 > r.a && p.y0 < r.b)
      if (!hit) return [r]
      const n = Math.round((r.b - r.a) / 0.31)
      return Array.from({ length: n }, (_, i) => ({ ...r, split: true, a: lerp(r.a, r.b, i / n), b: lerp(r.a, r.b, (i + 1) / n) }))
    })
  rows.forEach((r, j) => {
    const here = holes.filter((o) => o.x + o.w / 2 > x0 && o.x - o.w / 2 < x1 && o.y < r.b && topOf(o, o.x) > r.a)
    const over = patches.filter((p) => (r.a + r.b) / 2 > p.y0 && (r.a + r.b) / 2 < p.y1).map((p) => {
      const t = p.tooth ?? 0.5
      return { ...p, x0: p.x0 + t * ((noise2(j * 3.7, p.x0, 3) - 0.5) * 2 + 1.6 * (noise2(j * 0.31, p.x0, 13) - 0.5)), x1: p.x1 + t * ((noise2(j * 5.1, p.x1, 7) - 0.5) * 2 + 1.6 * (noise2(j * 0.27, p.x1, 17) - 0.5)) }
    })
    let xs = [...columns(r.split ? 99 : typeof cols === 'function' ? cols(r) : cols)]
    for (const o of here) {
      const a = o.x - o.w / 2, b = o.x + o.w / 2
      xs.push(a, b)
      if (o.arch && o.y + o.h < r.b) for (let k = 1; k < arcs; k++) xs.push(o.x - (o.w / 2) * cos((PI * k) / arcs))
    }
    for (const p of over) xs.push(p.x0, p.x1)
    xs = xs.filter((x) => x >= x0 - 1e-6 && x <= x1 + 1e-6).sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 4e-3)
    if (xs[xs.length - 1] < x1) xs[xs.length - 1] = x1
    const put = (x, y, s) => {
      const t = tone ? tone(x, y) : [1, 1, 1, 1], c = s.c
      g.id = s.mat
      g.rgb = [clamp(floor(c[0] * t[0]), 0, 255), clamp(floor(c[1] * t[1]), 0, 255), clamp(floor(c[2] * t[2]), 0, 255)]
      g.wear = floor(t[3] * 255)
      const [du, ku, dv, kv] = s.uv ?? [0, 1, 0, 1]
      return g.vertex(map(x, y, r.out), nor(x), (x + u0) * ku + du, y * kv + dv + v0)
    }
    const own = { mat: r.mat, c: rgb(r.tint), uv: r.uv }
    const styles = over.map((p) => ({ mat: p.mat, c: rgb(p.tint ?? 0xffffff), uv: p.mat === M.ashlar && !r.brick ? r.uv : [p.x0 * 0.7, 1, p.y0, 1] }))
    let last = null
    for (let i = 1; i < xs.length; i++) {
      const a = xs[i - 1], b = xs[i], m = (a + b) / 2
      let st = own
      over.forEach((p, k) => {
        if (m > p.x0 && m < p.x1) st = styles[k]
      })
      const hole = here.find((o) => abs(m - o.x) < o.w / 2)
      const quad = (y0a, y0b, y1a, y1b, reuse) => {
        if (y1a - y0a < 1e-3 && y1b - y0b < 1e-3) return
        if (!g.visible) return g.colliderPoly([map(a, y0a, r.out), map(b, y0b, r.out), map(b, y1b, r.out), map(a, y1a, r.out)])
        const p = reuse && last && last.st === st && last.x === a ? [last.lo, last.hi] : [put(a, y0a, st), put(a, y1a, st)]
        const q = [put(b, y0b, st), put(b, y1b, st)]
        g.face(p[0], q[0], q[1])
        g.face(p[0], q[1], p[1])
        last = reuse ? { st, x: b, lo: q[0], hi: q[1] } : null
      }
      if (!hole) quad(r.a, r.a, r.b, r.b, true)
      else {
        last = null
        const ta = clamp(topOf(hole, a + 1e-6), r.a, r.b), tb = clamp(topOf(hole, b - 1e-6), r.a, r.b)
        if (hole.y > r.a) quad(r.a, r.a, min(hole.y, r.b), min(hole.y, r.b))
        quad(ta, tb, r.b, r.b)
      }
    }
    // Ends of a row that stands proud. The neighbouring piece may have its bands at other heights, and one would look in behind the face.
    if (ledge && g.visible && r.out > 1e-3)
      for (const [x, e] of [[x0, -1], [x1, 1], ...here.filter((o) => o.y <= r.a && o.y + o.h >= r.b).flatMap((o) => [[o.x - o.w / 2, 1], [o.x + o.w / 2, -1]])]) {
        if (x < x0 || x > x1 || here.some((o) => abs(x - o.x) < o.w / 2 - 1e-6)) continue
        const p = map(x, r.a, 0), i = map(x - e * 0.02, r.a, 0), l = Math.hypot(p[0] - i[0], p[2] - i[2]) || 1, n = [(p[0] - i[0]) / l, 0, (p[2] - i[2]) / l]
        g.id = r.mat
        g.rgb = rgb(r.tint).map((c) => c * 0.9)
        g.wear = 200
        const q = [map(x, r.a, r.out), p, map(x, r.b, 0), map(x, r.b, r.out)].map((v, k) => g.vertex(v, n, k === 1 || k === 2 ? r.out : 0, k > 1 ? r.b : r.a))
        if (e < 0) q.reverse()
        g.face(q[0], q[1], q[2])
        g.face(q[0], q[2], q[3])
      }
    // The step up to the next row.
    const n = rows[j + 1]
    if (ledge && g.visible && n && abs(n.out - r.out) > 1e-3 && abs(n.a - r.b) < 1e-3) {
      const [lo, hi] = [min(r.out, n.out), max(r.out, n.out)], up = r.out > n.out, s = up ? r : n
      for (let i = 1; i < seg.length; i++) {
        const spans = []
        let at = seg[i - 1]
        for (const o of holes.filter((o) => o.y < r.b && topOf(o, o.x) > r.b).sort((p, q) => p.x - q.x)) {
          const w = o.arch && r.b > o.y + o.h ? (o.w / 2) * sqrt(max(0, 1 - ((r.b - o.y - o.h) / (o.arch * o.w * 0.5)) ** 2)) : o.w / 2
          if (o.x + w < at || o.x - w > seg[i]) continue
          if (o.x - w > at) spans.push([at, o.x - w])
          at = min(seg[i], o.x + w)
        }
        if (at < seg[i]) spans.push([at, seg[i]])
        g.id = s.mat
        g.rgb = rgb(s.tint).map((c) => c * 0.9)
        g.wear = 200
        for (const [a, b] of spans) {
          const q = up ? [map(a, r.b, hi), map(b, r.b, hi), map(b, r.b, lo), map(a, r.b, lo)] : [map(a, r.b, lo), map(b, r.b, lo), map(b, r.b, hi), map(a, r.b, hi)]
          const k = q.map((p, z) => g.vertex(p, [0, up ? 1 : -1, 0], (z === 1 || z === 2 ? b : a) + u0, r.b + (z > 1 ? 0.05 : 0)))
          g.face(k[0], k[1], k[2])
          g.face(k[0], k[2], k[3])
        }
      }
    }
  })
  ;[g.id, g.rgb, g.wear] = old
  return g
}
/** Arch rings are thin plates just proud of the wall: centre depth for a 4.5 cm plate that dips 5 mm into the face. */
export const RING = 0.0175
export const outline = (o, seg = 10) => {
  const W = o.w / 2, p = [[o.x - W, o.y], [o.x + W, o.y], [o.x + W, o.y + o.h]]
  if (o.arch) for (let i = 1; i < seg; i++) p.push([o.x + W * cos((PI * i) / seg), o.y + o.h + W * o.arch * sin((PI * i) / seg)])
  p.push([o.x - W, o.y + o.h])
  return p
}
/** Sides of an opening from the front (z = 0) back to z = −t. Openings on the floor `ground` have no sill. */
export function reveal(g, o, t, { ground = -1e9, seg = 10, front = 0 } = {}) {
  const p = outline(o, seg)
  for (let i = o.y <= ground + 1e-3 ? 1 : 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length]
    g.quad([a[0], a[1], front], [b[0], b[1], front], [b[0], b[1], -t], [a[0], a[1], -t])
  }
}
/**
 * Straight wall like g.wall, front face at z = 0 in rows, back at z = −t in one material.
 * level 0: brick arches over openings, ledges. level 1: flat. inside: [mat, tint, ao] of the back face.
 */
export function wall(g, len, y0, y1, t, openings, { rows, level = 0, tone = null, inside = [M.ashlar, STONE, 0.5], cols = 2.2, patches = [], ring = 0.34, u0 = 0, back = true, y0back = y0, ringMat = [M.brick, BRICKS], breaks = [] } = {}) {
  face(g, { x0: 0, x1: len, rows, holes: openings, patches, tone, cols: level ? 40 : cols, ledge: level === 0, u0, arcs: level ? 6 : 12, breaks })
  if (back) {
    g.use(inside[0], inside[1], 1, inside[2])
    face(g, { x0: 0, x1: len, rows: [{ a: y0back, b: y1, mat: inside[0], tint: inside[1], out: 0 }], holes: openings.filter((o) => o.back !== false).map((o) => ({ ...o, x: len - o.x })), cols: 40, map: (x, y, o) => [len - x, y, -t - o], nor: () => [0, 0, -1], tone: () => [1, 1, 1, inside[2]], arcs: level ? 6 : 12 })
  }
  for (const o of openings) {
    g.use(M.limestone, 0xe9e2d2, 1, 0.7)
    reveal(g, o, o.back === false ? o.depth ?? t / 2 : t, { ground: y0, seg: level ? 6 : 12 })
    if (o.back === false) g.use(...(o.fill ?? [M.limestone, 0x15120f, 1, 0.1])).shape(outline(o, level ? 6 : 12), [], (a, b) => [a, b, -(o.depth ?? t / 2)])
    if (level === 0 && o.arch && ring) g.use(...ringMat).arch(o.x, o.y + o.h, RING, o.w / 2, ring, 0.045, { seg: 14, rise: o.arch })
    if (level === 0 && o.sill !== false && o.y > y0 + 0.3) g.use(M.limestone, 0xeee7d8).box(o.x, o.y - 0.14, -0.08, o.w + 0.36, 0.15, 0.34, { bevel: 0.02 })
  }
  return g
}
