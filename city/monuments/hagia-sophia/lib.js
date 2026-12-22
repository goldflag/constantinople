// Drawing helpers on top of the kit: surfaces with arched openings, cut-stone revetment, mosaic drawing.
// A surface is a function P(u, v, d = 0) → [x,y,z]: u, v in metres along it, d metres out of its front face.
// The front faces along ∂P/∂u × ∂P/∂v.
import { M } from '../../kit/materials.js'
import { random } from '../../kit/geom.js'
import { PI, abs, atan2, ceil, clamp, cos, floor, hypot, lerp, max, min, mix3, round, sin, sqrt } from './math.js'

export const mirror = (g, sx, sz, fn) => (sx === 1 && sz === 1 ? fn(g) : g.at(0, 0, 0, 0, fn, { scale: [sx, 1, sz] }))
export const four = (fn) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) fn(sx, sz, (sz < 0 ? 'e' : 'w') + (sx < 0 ? 'n' : 's'))
}

// ---------------------------------------------------------------- surfaces

/** Vertical wall over the plan segment a→b (left to right seen from its front). */
export const plane = (a, b) => {
  const l = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  const P = (u, v, d = 0) => [a[0] + t[0] * u - t[1] * d, v, a[1] + t[1] * u + t[0] * d]
  P.len = l
  P.flat = true
  P.angle = -atan2(t[1], t[0])
  P.a = a
  return P
}
/** Cylinder wall about (x,z), front inside. u runs left to right seen from inside, from angle a1 down to a0 (0 = +Z towards +X). */
export const drumIn = (x, z, r, a0, a1) => {
  const P = (u, v, d = 0) => {
    const a = a1 - u / r, q = r - d
    return [x + q * sin(a), v, z + q * cos(a)]
  }
  P.len = (a1 - a0) * r
  return P
}
export const drumOut = (x, z, r, a0, a1) => {
  const P = (u, v, d = 0) => {
    const a = a0 + u / r, q = r + d
    return [x + q * sin(a), v, z + q * cos(a)]
  }
  P.len = (a1 - a0) * r
  return P
}
const head = (h) => (h.arch ? (h.w / 2) * h.arch : 0)
export const topOf = (h) => h.top ?? h.y + h.h + head(h)
const under = (h, u) => h.y + h.h + (h.arch ? (h.w / 2) * h.arch * sqrt(max(0, 1 - ((u - h.x) / (h.w / 2)) ** 2)) : 0)

/** Part of a surface between two curves lo(u), hi(u). */
export function patch(g, P, ua, ub, lo, hi, nu, nv, { flip = false, off = [0, 0], cosu = false, d = 0, turn = false } = {}) {
  if (ub - ua < 1e-5) return
  const f = typeof lo === 'function' ? lo : () => lo, h = typeof hi === 'function' ? hi : () => hi
  const U = (s) => (cosu ? lerp(ua, ub, (1 - cos(PI * s)) / 2) : lerp(ua, ub, s))
  g.surf(nu, nv, (s, t) => {
    const u = U(s)
    return P(u, lerp(f(u), h(u), t), d)
  }, {
    flip,
    uv: (s, t) => {
      const u = U(s), v = lerp(f(u), h(u), t)
      return turn ? [v + off[0], u + off[1]] : [u + off[0], v + off[1]]
    },
  })
}
/** Surface u0..u1 × v0..v1 with arched openings in rows (all openings of a row share sill and springing). */
export function skin(g, P, u0, u1, v0, v1, holes = [], o = {}) {
  const { du = P.flat ? 1e3 : 1, dv = P.flat ? 1e3 : 1, seg = 12, flip = false, d = 0 } = o
  const opt = { flip, d, off: o.off ?? g.grain() }
  const N = (a, b, s) => max(1, ceil((b - a) / s - 1e-6))
  const piece = (a, b, lo, hi) => hi - lo > 1e-4 && patch(g, P, a, b, lo, hi, N(a, b, du), N(lo, hi, dv), opt)
  const rows = []
  for (const h of [...holes].sort((a, b) => a.y - b.y)) {
    const r = rows[rows.length - 1]
    if (r && h.y < r.top) r.list.push(h), (r.top = max(r.top, topOf(h)))
    else rows.push({ list: [h], y: h.y, top: topOf(h) })
  }
  if (!rows.length) return piece(u0, u1, v0, v1)
  let va = v0
  rows.forEach((r, i) => {
    const vb = i + 1 < rows.length ? (r.top + rows[i + 1].y) / 2 : v1
    const list = r.list.sort((a, b) => a.x - b.x), sill = max(va, list[0].y), spring = list[0].y + list[0].h
    const strip = (a, b) => {
      if (b - a < 1e-4) return
      piece(a, b, va, sill)
      piece(a, b, sill, spring)
      piece(a, b, spring, vb)
    }
    let u = u0
    for (const h of list) {
      const a = h.x - h.w / 2, b = h.x + h.w / 2
      strip(u, a)
      if (sill > va + 1e-4) patch(g, P, a, b, va, sill, h.arch ? seg : N(a, b, du), N(va, sill, dv), { ...opt, cosu: !!h.arch })
      patch(g, P, a, b, (q) => under(h, q), vb, h.arch ? seg : N(a, b, du), N(spring, vb, dv), { ...opt, cosu: !!h.arch })
      u = b
    }
    strip(u, u1)
    va = vb
  })
}
/** Sides of an opening from the front (d0) back to d1. splay widens the opening at d0. */
export function reveal(g, P, h, d1, { d0 = 0, seg = 12, sill = true, n = 1, splay = 0, flip = false } = {}) {
  const big = splay ? { ...h, w: h.w + splay * 2, y: h.y - (sill ? splay : 0), h: h.h + (sill ? splay : 0) } : h
  const at = (f) => (s, t) => mix3(P(...f(big, s), d0), P(...f(h, s), d1), t)
  const W = (q) => q.w / 2
  if (sill) g.surf(1, 1, at((q, s) => [q.x - W(q) + q.w * s, q.y]), { flip })
  g.surf(n, 1, at((q, s) => [q.x + W(q), q.y + q.h * s]), { flip })
  g.surf(n, 1, at((q, s) => [q.x - W(q), q.y + q.h * (1 - s)]), { flip })
  if (h.arch) g.surf(seg, 1, at((q, s) => [q.x + W(q) * cos(PI * s), q.y + q.h + W(q) * q.arch * sin(PI * s)]), { flip })
  else g.surf(1, 1, at((q, s) => [q.x + W(q) - q.w * s, q.y + q.h]), { flip })
}
/** Window panes at depth d, seen from both sides. */
export function panes(g, P, h, d, { seg = 10, tint = 0xffffff, n = 1 } = {}) {
  g.use(M.window, tint)
  for (const s of [1, -1]) patch(g, P, h.x - h.w / 2, h.x + h.w / 2, h.y, (u) => under(h, u), h.arch ? seg : 1, n, { cosu: !!h.arch, d: d + s * 0.012, flip: s < 0 })
}
/** Rectangular bar lying in a surface, between depths d0 (back) and d1 (front). */
export function bar(g, P, ua, ub, va, vb, d0, d1, { back = true, ends = false, n = 1 } = {}) {
  g.surf(1, n, (s, t) => P(lerp(ua, ub, s), lerp(va, vb, t), d1))
  if (back) g.surf(1, n, (s, t) => P(lerp(ub, ua, s), lerp(va, vb, t), d0))
  g.surf(1, n, (s, t) => P(ua, lerp(va, vb, t), lerp(d0, d1, s)))
  g.surf(1, n, (s, t) => P(ub, lerp(va, vb, t), lerp(d1, d0, s)))
  if (ends || ub - ua > vb - va) {
    g.surf(1, 1, (s, t) => P(lerp(ua, ub, s), vb, lerp(d1, d0, t)))
    g.surf(1, 1, (s, t) => P(lerp(ua, ub, s), va, lerp(d0, d1, t)))
  }
}
/** Marble grille: posts and transom, then a lattice of small bars (step > 0) that really stands in the opening. */
export function grille(g, P, h, d, { posts = 0, transom = 0, step = 0, w = 0.16, t = 0.2, mat = M.marble, tint = 0xf1ebdf } = {}) {
  g.use(mat, tint)
  const a = h.x - h.w / 2
  for (let i = 1; i <= posts; i++) {
    const x = a + (h.w * i) / (posts + 1)
    bar(g, P, x - w / 2, x + w / 2, h.y, under(h, x), d - t / 2, d + t / 2)
  }
  if (transom) bar(g, P, a, a + h.w, transom - w * 0.45, transom + w * 0.45, d - t * 0.6, d + t * 0.6)
  if (!step) return
  const e = 0.028, k = 0.035
  const nu = round(h.w / step), nv = round((topOf(h) - h.y) / (step * 1.15))
  for (let i = 1; i < nu; i++) {
    const x = a + (h.w * i) / nu
    bar(g, P, x - e, x + e, h.y, under(h, x), d - k, d + k)
  }
  for (let j = 1; j < nv; j++) {
    const v = h.y + ((topOf(h) - h.y) * j) / nv, over = (v - h.y - h.h) / (head(h) || 1)
    const half = over <= 0 ? h.w / 2 : (h.w / 2) * sqrt(max(0, 1 - over * over))
    if (half > 0.1) bar(g, P, h.x - half, h.x + half, v - e, v + e, d - k * 0.9, d + k * 0.9)
  }
}
/** Moulded arch band lying on a surface: section [[out from the arch, height above the surface]…] from inner to outer edge. */
export function archivolt(g, P, x, y, r, section, { seg = 16, rise = 1, a0 = 0, a1 = PI, legs = 0 } = {}) {
  const pt = (a, q, d) => P(x + q * cos(a), y + q * rise * sin(a), d)
  for (let i = 0; i < section.length - 1; i++) {
    const [q0, d0] = section[i], [q1, d1] = section[i + 1]
    g.surf(seg, 1, (s, t) => pt(lerp(a1, a0, s), r + lerp(q0, q1, t), lerp(d0, d1, t)))
    if (legs)
      for (const e of [-1, 1])
        g.surf(1, 1, (s, t) => P(x + e * (r + lerp(q0, q1, t)), y - legs * (e > 0 ? s : 1 - s), lerp(d0, d1, t)))
  }
}
/** Flat outline [[u,v]…] laid on a surface d metres in front of it. */
export const decal = (g, P, outline, d, { flip = false } = {}) => g.shape(outline, [], (u, v) => P(u, v, d), flip)
export const disc = (g, P, u, v, r, d, n = 20) =>
  decal(g, P, Array.from({ length: n }, (_, i) => [u + r * cos((i / n) * 2 * PI), v + r * sin((i / n) * 2 * PI)]), d)
/** Flat ring on a surface. */
export const annulus = (g, P, u, v, r0, r1, d, n = 24) =>
  g.surf(n, 1, (s, t) => P(u + lerp(r0, r1, t) * cos(-s * 2 * PI), v + lerp(r0, r1, t) * sin(-s * 2 * PI), d))
/** Curved stripe through 2D points. */
export function ribbon(g, P, pts, w, d, end = w) {
  const n = pts.length
  const L = [], R = []
  for (let i = 0; i < n; i++) {
    const a = pts[max(0, i - 1)], b = pts[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1
    const q = lerp(w, end, i / (n - 1)) / 2, nx = (-(b[1] - a[1]) / l) * q, ny = ((b[0] - a[0]) / l) * q
    L.push([pts[i][0] + nx, pts[i][1] + ny])
    R.push([pts[i][0] - nx, pts[i][1] - ny])
  }
  for (let i = 0; i < n - 1; i++) g.quad(...[R[i], R[i + 1], L[i + 1], L[i]].map(([u, v]) => P(u, v, d)))
}

// ---------------------------------------------------------------- cut stone

/** One sawn slab on a surface, clipped by rectangular openings. mirrorU turns the veins over for book-matching. */
export function slab(g, P, x0, y0, x1, y1, off, mirrorU, holes = [], d = 0, turn = false) {
  let rects = [[x0, y0, x1, y1]]
  for (const h of holes) {
    const a = h.x - h.w / 2, b = h.x + h.w / 2, c = h.y, e = topOf(h)
    rects = rects.flatMap((r) => {
      if (b <= r[0] || a >= r[2] || e <= r[1] || c >= r[3]) return [r]
      const out = []
      if (a > r[0]) out.push([r[0], r[1], a, r[3]])
      if (b < r[2]) out.push([b, r[1], r[2], r[3]])
      const l = max(a, r[0]), q = min(b, r[2])
      if (c > r[1]) out.push([l, r[1], q, c])
      if (e < r[3]) out.push([l, e, q, r[3]])
      return out
    })
  }
  for (const r of rects) {
    if (r[2] - r[0] < 0.004 || r[3] - r[1] < 0.004) continue
    const n = P.flat ? 1 : max(1, ceil((r[2] - r[0]) / 0.7))
    g.surf(n, 1, (s, t) => P(lerp(r[0], r[2], s), lerp(r[1], r[3], t), d), {
      uv: (s, t) => {
        const u = lerp(r[0], r[2], s) - x0, v = lerp(r[1], r[3], t) - y0, m = mirrorU ? x1 - x0 - u : u
        return turn ? [v + off[0], m + off[1]] : [m + off[0], v + off[1]]
      },
    })
  }
}
const shadeOf = (r, k = 0.08) => 1 - k + r() * k * 1.6
const STONE = {
  white: [M.marble, 0xf6f1e6], pro: [M.proconnesian, 0xffffff], verde: [M.verde, 0xffffff], por: [M.porphyry, 0xffffff],
  gia: [M.giallo, 0xffffff], ros: [M.rosso, 0xffffff], blk: [M.blackmarble, 0xffffff],
}
export const stone = (g, name, shade = 1) => g.use(STONE[name][0], STONE[name][1], shade)
/** White fillet with a soft top, the notched strip that separates every field. */
export function fillet(g, P, x0, x1, y, h = 0.05, d = 0.022, holes = []) {
  stone(g, 'white')
  let runs = [[x0, x1]]
  for (const q of holes) {
    if (q.y > y + h || topOf(q) < y) continue
    const a = q.x - q.w / 2, b = q.x + q.w / 2
    runs = runs.flatMap(([s, e]) => (b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([p, r]) => r - p > 0.02)))
  }
  for (const [a, b] of runs) {
    const n = P.flat ? 1 : max(1, ceil((b - a) / 0.7))
    for (const [y0, d0, y1, d1] of [[y, 0, y + h * 0.2, d], [y + h * 0.2, d, y + h * 0.8, d], [y + h * 0.8, d, y + h, 0]])
      g.surf(n, 1, (s, t) => P(lerp(a, b, s), lerp(y0, y1, t), lerp(d0, d1, t)))
  }
}
/** Raised frame round a rectangle on a surface. */
export function frame(g, P, x0, y0, x1, y1, w = 0.11, d = 0.045) {
  const sec = [[0, 0], [0.12, 0.7], [0.3, 1], [0.44, 0.55], [0.62, 0.62], [0.8, 1], [1, 0.25]]
  const n = P.flat ? 1 : max(1, ceil((x1 - x0) / 0.7))
  for (let i = 0; i < sec.length - 1; i++) {
    const [a, p] = sec[i], [b, q] = sec[i + 1], A = a * w, B = b * w
    g.surf(n, 1, (s, t) => P(lerp(x0 + lerp(A, B, t), x1 - lerp(A, B, t), s), y0 + lerp(A, B, t), lerp(p, q, t) * d))
    g.surf(n, 1, (s, t) => P(lerp(x1 - lerp(A, B, t), x0 + lerp(A, B, t), s), y1 - lerp(A, B, t), lerp(p, q, t) * d))
    g.surf(1, 1, (s, t) => P(x0 + lerp(A, B, t), lerp(y1 - lerp(A, B, t), y0 + lerp(A, B, t), s), lerp(p, q, t) * d))
    g.surf(1, 1, (s, t) => P(x1 - lerp(A, B, t), lerp(y0 + lerp(A, B, t), y1 - lerp(A, B, t), s), lerp(p, q, t) * d))
  }
}
/**
 * Marble revetment over a surface from u0 to u1. zones: [{ y0, y1, kind, a, b }]
 * kinds: band (long slabs lying down), sheets (upright book-matched pairs, stones a / b in turn),
 * panels (framed fields: stone a between uprights of b), opus (inlaid frieze). holes: rectangles or arched openings, treated as boxes.
 */
export function revet(g, P, u0, u1, zones, holes = [], { fine = true } = {}) {
  const W = u1 - u0, r = g.rand
  if (W < 0.03) return
  // The skirting reaches a little below the floor, so that no light creeps under it.
  if (zones[0]?.kind === 'band' && zones[0].d) zones = [{ ...zones[0], y0: zones[0].y0 - 0.1 }, ...zones.slice(1)]
  for (const z of zones) {
    const off = () => [r() * 37, r() * 41]
    if (z.kind === 'band') {
      const n = max(1, round(W / (z.len ?? 2.3)))
      let o = off()
      for (let i = 0; i < n; i++) {
        if (i % 2 === 0) o = off()
        stone(g, z.a, shadeOf(r))
        slab(g, P, u0 + (W * i) / n - (i ? 0 : z.d ?? 0), z.y0, u0 + (W * (i + 1)) / n + (i < n - 1 ? 0 : z.d ?? 0), z.y1, o, i % 2 === 1, holes, z.d ?? 0, z.turn ?? false)
      }
      // Weathered top edge of a projecting course.
      if (z.d) {
        stone(g, z.a)
        let runs = [[u0 - z.d, u1 + z.d]]
        for (const h of holes) if (h.y < z.y1 && topOf(h) > z.y1) runs = runs.flatMap(([s, e]) => (h.x + h.w / 2 <= s || h.x - h.w / 2 >= e ? [[s, e]] : [[s, h.x - h.w / 2], [h.x + h.w / 2, e]].filter(([p, q]) => q - p > 0.01)))
        for (const [s, e] of runs) g.surf(P.flat ? 1 : max(1, ceil((e - s) / 0.7)), 1, (a, t) => P(lerp(s, e, a), z.y1 + t * z.d * 0.5, z.d * (1 - t)))
      }
    } else if (z.kind === 'sheets') {
      let n = max(1, round(W / (z.len ?? 0.95)))
      if (n > 1 && n % 2) n++
      let o = off()
      for (let i = 0; i < n; i++) {
        const pair = floor(i / 2)
        if (i % 2 === 0) o = off()
        stone(g, pair % 2 && z.b ? z.b : z.a, shadeOf(r))
        slab(g, P, u0 + (W * i) / n, z.y0, u0 + (W * (i + 1)) / n, z.y1, o, i % 2 === 1, holes)
      }
    } else if (z.kind === 'panels') {
      const n = max(1, round(W / (z.len ?? 2.9))), w = W / n
      for (let i = 0; i < n; i++) {
        const a = u0 + i * w, m = 0.07, x0 = a + m, x1 = a + w - m
        stone(g, 'white')
        slab(g, P, a, z.y0, a + w, z.y1, off(), false, holes)
        if (holes.some((h) => h.x - h.w / 2 < x1 && h.x + h.w / 2 > x0 && h.y < z.y1 && topOf(h) > z.y0) || x1 - x0 < 0.35) continue
        const fw = min(0.13, (x1 - x0) * 0.12)
        if (fine) stone(g, 'white'), frame(g, P, x0, z.y0 + m, x1, z.y1 - m, fw, 0.05)
        const p0 = x0 + fw * 0.95, p1 = x1 - fw * 0.95, q0 = z.y0 + m + fw * 0.95, q1 = z.y1 - m - fw * 0.95, side = z.b && p1 - p0 > 1.4 ? (p1 - p0) * 0.2 : 0
        const A = (i % 2 && z.c) || z.a
        const o = off(), c = (p0 + p1) / 2
        stone(g, A, shadeOf(r))
        slab(g, P, p0 + side, q0, c, q1, o, false, [], 0.012)
        slab(g, P, c, q0, p1 - side, q1, o, true, [], 0.012)
        if (side) {
          const o2 = off()
          stone(g, z.b, shadeOf(r))
          slab(g, P, p0, q0, p0 + side - 0.03, q1, o2, false, [], 0.012)
          slab(g, P, p1 - side + 0.03, q0, p1, q1, o2, true, [], 0.012)
          if (fine) stone(g, 'white'), [p0 + side - 0.03, p1 - side].forEach((x) => bar(g, P, x, x + 0.03, q0, q1, 0, 0.026, { back: false }))
        }
      }
    } else if (z.kind === 'opus') opus(g, P, u0, u1, z.y0, z.y1, holes, z)
    if (z.fillet !== false) fillet(g, P, u0, u1, z.y1 - 0.025, 0.05, 0.022, holes)
  }
}
/** Inlaid frieze: discs, lozenges and small squares of coloured marble in a pale ground. */
export function opus(g, P, u0, u1, y0, y1, holes = [], { ground = 'white', set = ['por', 'verde', 'gia'], unit = 0 } = {}) {
  const H = y1 - y0, W = u1 - u0, r = g.rand, len = unit || H * 1.15, n = max(1, round(W / len)), w = W / n
  stone(g, ground)
  slab(g, P, u0, y0, u1, y1, [r() * 9, r() * 9], false, holes)
  const e = H * 0.07
  stone(g, 'por')
  for (const y of [y0 + e, y1 - e * 2]) slab(g, P, u0, y, u1, y + e, [r() * 9, r() * 9], false, holes, 0.004)
  const free = (a, b) => !holes.some((h) => h.x - h.w / 2 < b && h.x + h.w / 2 > a && h.y < y1 && topOf(h) > y0)
  for (let i = 0; i < n; i++) {
    const a = u0 + i * w, c = a + w / 2, m = (y0 + y1) / 2, q = H * 0.3
    if (!free(a, a + w)) continue
    stone(g, set[i % set.length], shadeOf(r))
    if (i % 2 === 0) {
      disc(g, P, c, m, q, 0.006, 16)
      stone(g, set[(i + 1) % set.length], shadeOf(r))
      disc(g, P, c, m, q * 0.5, 0.01, 12)
    } else {
      decal(g, P, [[c, m - q * 1.12], [c + w * 0.42, m], [c, m + q * 1.12], [c - w * 0.42, m]], 0.006)
      stone(g, 'white')
      decal(g, P, [[c, m - q * 0.6], [c + w * 0.22, m], [c, m + q * 0.6], [c - w * 0.22, m]], 0.01)
      stone(g, set[(i + 2) % set.length], shadeOf(r))
      decal(g, P, [[c, m - q * 0.36], [c + w * 0.13, m], [c, m + q * 0.36], [c - w * 0.13, m]], 0.014)
    }
    if (i === 0) continue
    stone(g, set[(i + 1) % set.length], shadeOf(r))
    for (const s of [-1, 1]) decal(g, P, [[a, m + s * q - q * 0.22], [a + q * 0.22, m + s * q], [a, m + s * q + q * 0.22], [a - q * 0.22, m + s * q]], 0.008)
  }
}

// ---------------------------------------------------------------- mosaic

export const TILE = {
  blue: 0x2f4f86, deep: 0x1d2c55, green: 0x3f6b48, leaf: 0x5f8a4a, red: 0x9c3a2c, dark: 0x4a2230, white: 0xf0eadb, silver: 0xc9c9c2,
  black: 0x1b1a1e, rose: 0xc98a78, sky: 0x86a5bd, ochre: 0xb98a3c,
}
export const tile = (g, name) => (name === 'gold' ? g.use(M.goldmosaic) : g.use(M.mosaic, TILE[name]))
/** Patterned mosaic border along u: kinds lozenge, step, cross, disc, scroll, plain. */
export function border(g, P, u0, u1, v0, v1, { kind = 'lozenge', ground = 'deep', a = 'gold', b = 'white', edge = 'red', d = 0.022, du = 0.8 } = {}) {
  const W = u1 - u0, H = v1 - v0, n = max(1, round(W / (H * (kind === 'scroll' ? 1.6 : kind === 'cross' ? 1.25 : 0.95)))), w = W / n
  const nu = max(1, ceil(abs(W) / (du * 0.55)))
  const strip = (y0, y1, name, k) => (tile(g, name), patch(g, P, u0, u1, y0, y1, nu, 1, { d: k }))
  const e = H * 0.1
  strip(v0, v0 + e, edge, d)
  strip(v1 - e, v1, edge, d)
  strip(v0 + e, v1 - e, ground, d)
  if (kind === 'plain') return
  const q = H * 0.4 - e * 0.4, m = (v0 + v1) / 2
  d += 0.012 // clear of the chords on curved vaults
  for (let i = 0; i < n; i++) {
    const c = u0 + (i + 0.5) * w
    if (kind === 'lozenge') {
      tile(g, i % 2 ? a : b)
      decal(g, P, [[c, m - q], [c + w * 0.46, m], [c, m + q], [c - w * 0.46, m]], d + 0.006)
      tile(g, i % 2 ? 'green' : 'red')
      decal(g, P, [[c, m - q * 0.45], [c + w * 0.2, m], [c, m + q * 0.45], [c - w * 0.2, m]], d + 0.012)
    } else if (kind === 'step') {
      tile(g, i % 2 ? a : b)
      for (const [x, y] of [[0.46, 0.33], [0.3, 0.66], [0.14, 1]]) decal(g, P, [[c - w * x, m - q * y], [c + w * x, m - q * y], [c + w * x, m + q * y], [c - w * x, m + q * y]], d + 0.006 * (2 - y))
    } else if (kind === 'disc') {
      tile(g, a)
      disc(g, P, c, m, q, d + 0.006, 14)
      tile(g, i % 2 ? 'red' : 'blue')
      disc(g, P, c, m, q * 0.62, d + 0.012, 12)
      tile(g, b)
      disc(g, P, c, m, q * 0.24, d + 0.018, 8)
    } else if (kind === 'cross') crossOn(g, P, c, m, q * 1.05, d + 0.006, a)
    else if (kind === 'scroll') {
      tile(g, a)
      const s = i % 2 ? 1 : -1, p = []
      for (let k = 0; k <= 18; k++) {
        const t = k / 18, an = -PI / 2 + t * PI * 2.6, rr = q * lerp(0.95, 0.12, t)
        p.push([c + rr * cos(an) * 0.95, m + s * rr * sin(an)])
      }
      ribbon(g, P, p, q * 0.16, d + 0.006, q * 0.1)
      tile(g, i % 2 ? 'leaf' : 'rose')
      for (const t of [0.5, 2.2, 4]) decal(g, P, [0, 1, 2, 3, 4, 5].map((k) => [c + q * 0.75 * cos(t) + q * 0.22 * cos(k * 1.047), m + s * q * 0.75 * sin(t) + q * 0.16 * sin(k * 1.047)]), d + 0.012)
    }
  }
}
/** Equal-armed or Latin cross with flared arms, centred on u,v. */
export function crossOn(g, P, u, v, r, d, color = 'gold', foot = 1, outline = 'red') {
  const w0 = r * 0.1, w1 = r * 0.26
  const arms = (e) =>
    [[0, r], [PI / 2, r], [-PI / 2, r], [PI, r * foot]].map(([a, L]) => {
      const c = cos(a), s = sin(a)
      return [[-w0 - e, 0], [w0 + e, 0], [w1 + e, L + e], [-w1 - e, L + e]].map(([x, y]) => [u + x * c - y * s, v + x * s + y * c])
    })
  // Long arms are cut into short pieces that follow a curved vault.
  const lay = (p, k) => {
    const n = P.flat ? 1 : max(2, ceil(r / 0.3)), at = (s, t) => [lerp(lerp(p[0][0], p[1][0], s), lerp(p[3][0], p[2][0], s), t), lerp(lerp(p[0][1], p[1][1], s), lerp(p[3][1], p[2][1], s), t)]
    g.surf(1, n, (s, t) => P(...at(s, t), k))
  }
  if (outline) {
    tile(g, outline)
    for (const p of arms(r * 0.045)) lay(p, d)
  }
  tile(g, color)
  for (const p of arms(0)) lay(p, d + 0.008)
}

/** Drawing made of tesserae: paint shapes into a grid of square cells, then lay the cells on a surface. */
export class Cartoon {
  constructor(w, h, cell = 0.03) {
    this.w = w
    this.h = h
    this.c = cell
    this.nx = round(w / cell)
    this.ny = round(h / cell)
    this.px = new Int32Array(this.nx * this.ny).fill(-1)
    this.r = random(91)
  }
  each(x0, y0, x1, y1, fn) {
    const { c, nx, ny } = this
    for (let j = max(0, floor(y0 / c)); j < min(ny, ceil(y1 / c)); j++)
      for (let i = max(0, floor(x0 / c)); i < min(nx, ceil(x1 / c)); i++) {
        const col = fn((i + 0.5) * c, (j + 0.5) * c)
        if (col !== undefined && col !== null) this.px[j * nx + i] = col === 'gold' ? -2 : col === 'clear' ? -1 : typeof col === 'string' ? TILE[col] : col
      }
    return this
  }
  /** col: colour, name, or (x, y) → colour. */
  poly(p, col) {
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1])
    const inside = (x, y) => {
      let c = false
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c
      return c
    }
    return this.each(min(...xs), min(...ys), max(...xs), max(...ys), (x, y) => (inside(x, y) ? (typeof col === 'function' ? col(x, y) : col) : null))
  }
  ellipse(x, y, a, b, col, turn = 0) {
    const R = max(a, b), c = cos(turn), s = sin(turn)
    return this.each(x - R, y - R, x + R, y + R, (p, q) => {
      const dx = p - x, dy = q - y, u = (dx * c + dy * s) / a, v = (-dx * s + dy * c) / b, d = u * u + v * v
      return d <= 1 ? (typeof col === 'function' ? col(u, v, sqrt(d)) : col) : null
    })
  }
  line(pts, w, col, end = w) {
    const n = max(1, pts.length - 1)
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-9
      const w0 = lerp(w, end, i / n) / 2, w1 = lerp(w, end, (i + 1) / n) / 2, e = max(w0, w1)
      this.each(min(ax, bx) - e, min(ay, by) - e, max(ax, bx) + e, max(ay, by) + e, (x, y) => {
        const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L, 0, 1)
        return hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t) <= lerp(w0, w1, t) ? col : null
      })
    }
    return this
  }
  /** Lay it on P with the lower left corner of the drawing at u,v. Equal neighbours are merged up to `run` metres. */
  lay(g, P, u, v, { d = 0.02, run = 0.5, jitter = 0.09 } = {}) {
    const { nx, ny, c, px } = this, done = new Uint8Array(nx * ny), n = max(1, round(run / c))
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i, col = px[k]
        if (done[k] || col === -1) continue
        let w = 1
        while (w < n && i + w < nx && px[k + w] === col && !done[k + w]) w++
        let h = 1
        grow: while (h < n && j + h < ny) {
          for (let q = 0; q < w; q++) if (px[k + h * nx + q] !== col || done[k + h * nx + q]) break grow
          h++
        }
        for (let a = 0; a < h; a++) for (let b = 0; b < w; b++) done[k + a * nx + b] = 1
        if (col === -2) g.use(M.goldmosaic)
        else g.use(M.mosaic, col, 1 - jitter + this.r() * jitter * 2)
        const u0 = u + i * c, u1 = u0 + w * c, v0 = v + j * c, v1 = v0 + h * c
        g.surf(1, 1, (s, t) => P(lerp(u0, u1, s), lerp(v0, v1, t), d), { uv: (s, t) => [lerp(u0, u1, s), lerp(v0, v1, t)] })
      }
  }
}

// ---------------------------------------------------------------- vaults

/** Domical vault over [x0,x1]×[z0,z1]: boundary arches rise f above the springing y; p = 2 is a sphere, larger is closer to a groin vault. */
export function domical(g, x0, x1, y, z0, z1, f, { p = 4, seg = 14, outside = false, lift = 0 } = {}) {
  const H = (a) => sqrt(max(0, 1 - a * a))
  g.surf(seg, seg, (u, v) => {
    // Denser towards the walls, where the curve is steep.
    const a = sin((u - 0.5) * PI), b = sin((v - 0.5) * PI)
    const q = (H(a) ** p + H(b) ** p) ** (1 / p)
    return [lerp(x0, x1, (a + 1) / 2), y + f * q + lift, lerp(z0, z1, (b + 1) / 2)]
  }, { flip: outside, uv: (u, v) => [((sin((u - 0.5) * PI) + 1) / 2) * abs(x1 - x0), ((sin((v - 0.5) * PI) + 1) / 2) * abs(z1 - z0)] })
}
/** Sides of an opening h in surface A joined to the opening k (same outline) in surface B. */
export function tunnel(g, A, h, B, k = h, { seg = 12, sill = true, n = 1, d0 = 0, d1 = 0 } = {}) {
  const at = (f) => (s, t) => mix3(A(...f(h, s), d0), B(...f(k, s), d1), t), W = (q) => q.w / 2
  // The sill is divided like the wall below it (see skin), so that no crack opens on curved shells.
  if (sill) g.surf(seg, 1, at((q, s) => [q.x - W(q) * cos(PI * s), q.y]))
  g.surf(n, 1, at((q, s) => [q.x + W(q), q.y + q.h * s]))
  g.surf(n, 1, at((q, s) => [q.x - W(q), q.y + q.h * (1 - s)]))
  g.surf(seg, 1, at((q, s) => [q.x + W(q) * cos(PI * s), q.y + q.h + W(q) * q.arch * sin(PI * s)]))
}
/** Coloured mosaic bands round an arched opening. */
export function halo(g, P, h, bands = [['red', 0.07], ['gold', 0.05], ['green', 0.1], ['white', 0.05]], { d = 0.012, legs = true, seg = 14 } = {}) {
  let q = 0
  for (const [name, w] of bands) {
    tile(g, name)
    // The first band reaches a little over the edge and covers the joint with the reveal.
    archivolt(g, P, h.x, h.y + h.h, h.w / 2 + q, [[q ? 0 : -0.015, d], [w, d]], { seg, rise: h.arch || 1, legs: legs ? h.h : 0 })
    q += w
  }
}
