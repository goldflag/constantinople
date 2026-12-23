// Decoration without figures, as the churches rebuilt in the 8th century had it. The conch and the arch bands follow the mosaic that still stands in
// Hagia Irene (cross in black outline on three steps over a green ground; folded pattern, two inscriptions, garland). Vault nets and roundels are conjecture.
import { PI, TAU, cos, hypot, lerp, max, min, random, round, sin } from '../../kit/geom.js'
import { M } from '../../kit/materials.js'
import * as L from './lib.js'
import * as A from './paint.js'

const INK = 0x1f221d, DEEP = 0x22302c, CREAM = 0xe9dfc4, BLUE = 0x5b7f9c, PALE = 0xc3d2d6, OCHRE = 0xc8953c, RED = 0x8c2f2a

/** Yellow glass set in short runs among the gold: gold leaf was dear, and the matt stones keep a vault bright where the gold has nothing to mirror. */
export function matt(g, r, y, z, { a0 = PI / 2, sweep = PI, share = 0.72, cover = 0.78, rows = 110, tint = 0xd4ab62, seed = 5, e0 = 0, e1 = PI / 2 } = {}) {
  const q = random(seed), R = r - 0.012, step = (e1 - e0) / rows
  for (let i = 0; i < rows; i++) {
    const e = e0 + i * step, k = cos(e) * R, len = sweep * k
    for (let x = -q() * 2; x < len;) {
      const l = 0.5 + q() * q() * 3.4, a = max(0, x), b = min(len, x + l), h = step * share * (0.7 + 0.6 * q())
      x += l / cover
      if (b - a < 0.06 || k < 0.3) continue
      g.use(M.mosaic, L.shadeOf(tint, 0.82 + 0.3 * q()))
      g.surf(max(1, round((b - a) / 0.75)), 1, (u, v) => { const w = a0 + lerp(a, b, u) / k, t = e + h * v; return [R * cos(t) * sin(w), y + R * sin(t), z + R * cos(t) * cos(w)] }, { flip: true, uv: (u, v) => [lerp(a, b, u), (e + h * v) * R] })
    }
  }
}

/**
 * The cross of Hagia Irene in the plane of a Painter, its steps on y = 0, H high: broad arms a little wider at their ends, a black outline, and at
 * every corner a small open drop.
 */
export function outlineCross(c, H, { fill = 0xf6dc9c, line = INK, w = H * 0.0145, steps = 0xe9c67c } = {}) {
  const base = H * 0.105, cy = H * 0.68, t = H * 0.03, arms = [[H * 0.3, 0], [H * 0.262, -PI / 2], [cy - base, PI], [H * 0.262, PI / 2]]
  const turn = ([x, y], a) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a) + cy], at = (x, y, a) => turn([x, y], a)
  const ring = []
  for (const [l, a] of arms) { // slightly hollow sides and ends
    ring.push(at(-t, t, a), at(-t * 1.12, l * 0.55, a), at(-t * 1.75, l, a), at(-t * 0.7, l - t * 0.22, a), at(t * 0.7, l - t * 0.22, a), at(t * 1.75, l, a), at(t * 1.12, l * 0.55, a))
  }
  c.poly(ring, fill).line(ring, w, line, { closed: true })
  for (const [l, a] of arms) for (const s of [-1, 1]) {
    const d = [], q = H * 0.017
    for (let i = 0; i < 14; i++) { const b = (i / 14) * TAU, r = q * (1 - 0.34 * cos(b)); d.push([s * (t * 1.75 + q * 0.8 - r * cos(b) * 0.8), l + q * 0.95 - r * cos(b) * 0.8 + 0 * b, sin(b) * r]) }
    c.line(d.map(([x, y, k]) => at(x - s * k * 0.7, y + k * 0.7, a)), w * 0.62, line, { closed: true })
  }
  // Three steps, light on the green ground.
  const st = [], W = [0.15, 0.1, 0.055].map((k) => k * H), h = base / 3
  for (let i = 0; i < 3; i++) st.push([W[i], i * h], [W[i], i * h + h])
  const o = [...st, ...st.slice().reverse().map(([x, y]) => [-x, y])]
  return c.poly(o, steps).line(o, w * 0.8, line, { closed: true })
}
/** Four small leaves round a dot. */
const crosslet = (c, x, y, r, col, a = 0) => { for (let k = 0; k < 4; k++) { const b = a + (k * PI) / 2, p = (u, v) => [x + u * cos(b) - v * sin(b), y + u * sin(b) + v * cos(b)]; c.poly([p(0, 0), p(r * 0.5, -r * 0.34), p(r, -r * 0.2), p(r, r * 0.2), p(r * 0.5, r * 0.34)], col) } }
/**
 * Bands round the arch in front of a conch, as pieces of 1/n of the half circle. cone: radius r0 at the back to r1 at the front over depth d
 * (the folded pattern with the first inscription), face: from r1 outwards (garland and second inscription, w wide).
 */
export function archBands(m, g, { r0, r1, d, w, y, z, n = 26, words = [], q = 0.7 }) {
  const step = PI / n, S = hypot(d, r1 - r0), rm = (r0 + r1) / 2, name = `arch-bands-${r0}-${r1}-${w}`
  // Pictures lie in a plane: u along the arch (metres at the middle radius, 0 at the crown, growing to the right as seen from the nave), v from the edge of the conch outwards.
  const cone = (u, v) => { const a = u / rm, k = v / S, r = lerp(r0, r1, k); return [r * sin(a), r * cos(a), k * d] }
  const face = (u, v) => { const a = u / (r1 + w / 2), r = r1 + v; return [r * sin(a), r * cos(a), d + 0.012] }
  L.piece(m, name + '-cone', { interior: true, plain: 0, shadow: false, far: 130 }, (h) => {
    const c = new A.Painter(h, { map: cone, edge: 0.45, q: 0.6, lift: 0.012 }), l = step * rm, b = S * 0.335
    c.rect(-l / 2, 0, l, S, 'gold').rect(-l / 2, 0.04, l, b - 0.04, DEEP).rect(-l / 2, S - b, l, b - 0.05, DEEP)
    c.rect(-l / 2, 0, l, 0.03, RED).rect(-l / 2, S - 0.04, l, 0.03, RED)
    const zz = c.z
    for (let i = 0; i < 2; i++) for (const s of [0, 1]) {
      c.z = zz
      const x = -l / 2 + (i + 0.5) * (l / 2), Y = s ? S - b : 0.04, H = b - 0.045, e = l * 0.2, k = s ? -1 : 1, my = Y + H / 2
      const box = [[x - e * 1.02, my - H * 0.3 + k * H * 0.12], [x + e * 0.55, my - H * 0.42], [x + e * 1.02, my + H * 0.3 + k * -H * 0.02], [x - e * 0.62, my + H * 0.43]]
      c.line(box, 0.03, CREAM, { closed: true }).line(box.map(([a, f]) => [x + (a - x) * 0.74, my + (f - my) * 0.74]), 0.011, 0x9fae9a, { closed: true })
      crosslet(c, x, my, H * 0.2, i % 2 === s ? CREAM : 0xd9b566, 0.5)
      crosslet(c, x + l / 4, Y + (s ? 0.19 : 0.81) * H, H * 0.105, CREAM, 0.2)
      crosslet(c, x + l / 4, Y + (s ? 0.78 : 0.22) * H, H * 0.105, BLUE, 0.6)
    }
  })
  L.piece(m, name + '-face', { interior: true, plain: 0, shadow: false, far: 130 }, (h) => {
    const c = new A.Painter(h, { map: face, edge: 0.45, q: 0.6, lift: 0 }), l = step * (r1 + w / 2)
    c.rect(-l / 2, 0, l, w, 'gold').rect(-l / 2, 0, l, 0.025, RED).rect(-l / 2, w - 0.03, l, 0.03, RED)
    // Garland: overlapping leaves, blue and buff in turn, on a dark ragged ground.
    const m0 = w * 0.2, half = w * 0.145, edge = []
    for (let i = 0; i <= 8; i++) edge.push([-l / 2 + (i * l) / 8, m0 + half + (i % 2) * half * 0.16])
    for (let i = 8; i >= 0; i--) edge.push([-l / 2 + (i * l) / 8, m0 - half - (i % 2) * half * 0.16])
    c.poly(edge, DEEP)
    for (let i = 0; i < 6; i++) {
      const x = -l / 2 + (i * l) / 6, cool = i < 3
      for (const [dy, s] of [[-0.62, 0.8], [0.62, 0.8], [0, 1.1]]) { const p = half * 0.62 * s, X = x + (dy ? 0 : l / 14), Y = m0 + dy * half * 0.85; c.poly([[X, Y - p * 0.62], [X + p * 0.75, Y - p * 0.5], [X + p * 1.55, Y], [X + p * 0.75, Y + p * 0.5], [X, Y + p * 0.62]], cool ? PALE : 0xb7a37c).poly([[X + p * 0.1, Y - p * 0.36], [X + p * 0.72, Y - p * 0.28], [X + p * 1.2, Y], [X + p * 0.72, Y + p * 0.28], [X + p * 0.1, Y + p * 0.36]], cool ? BLUE : 0x8b7853) }
    }
    // Outermost: a thin laurel wreath.
    const o = w * 0.885, t = w * 0.075
    c.rect(-l / 2, o - t, l, 2 * t, DEEP)
    for (let i = 0; i < 5; i++) { const x = -l / 2 + (i * l) / 5; for (const s of [-1, 1]) c.poly([[x, o + s * t * 0.1], [x + l * 0.08, o + s * t * 0.85], [x + l * 0.17, o + s * t * 0.75], [x + l * 0.1, o + s * t * 0.15]], i % 2 ? 0x7f9a86 : 0x9db0a2) }
  })
  if (g.level) return
  for (let i = 0; i < n; i++) for (const k of ['-cone', '-face']) L.put(m, g, name + k, 0, y, z, 0, { roll: PI / 2 - (i + 0.5) * step })
  const say = (text, map, len, v, h) => { const c = new A.Painter(g, { map: (u, vv) => { const p = map(u, vv); return [p[0], y + p[1], z + p[2]] }, edge: 0.4, lift: 0.03 }); const adv = len / text.length, hh = min(h, adv / 0.78); let i = 0; for (const ch of text) { c.text(ch, (i - (text.length - 1) / 2) * adv, v - hh / 2, hh, INK, { w: hh * 0.15 }); i++ } }
  if (words[0]) say(words[0], cone, PI * rm - 0.3, S / 2, S * 0.24)
  if (words[1]) say(words[1], face, PI * (r1 + w / 2) - 0.3, w * 0.59, w * 0.3)
}

/** Net of lozenges on a vault: one square cell of width s, drawn flat; the cells are small enough to follow the curve. */
export const net = (m, s = 1.5, { mat = M.fresco, line = RED, thin = 0x35557f, leaf = 0x35557f } = {}) => L.piece(m, `net-${s.toFixed(2)}-${line}-${mat}`, { interior: true, plain: 0, shadow: false, far: 120 }, (g) => {
  const c = new A.Painter(g, { mat, gold: mat === M.fresco ? 0xc99a4a : undefined, q: 0.6, lift: 0.008, step: 0.0008 }), h = s / 2
  const l = (a, b, w, col) => c.line([a, b], w, col), k = 0.86
  for (const [a, b] of [[[-h, 0], [0, h]], [[0, h], [h, 0]], [[h, 0], [0, -h]], [[0, -h], [-h, 0]]]) { l(a, b, s * 0.034, line); l(a.map((v) => v * k), b.map((v) => v * k), s * 0.012, thin) }
  crosslet(c, 0, 0, s * 0.15, leaf, PI / 4)
  crosslet(c, 0, 0, s * 0.1, 0xc99a4a)
  c.oval(0, 0, s * 0.03, s * 0.03, line, { n: 8 })
  for (const [x, y] of [[-h, h], [h, h], [h, -h], [-h, -h]]) c.poly([[x, y], [x - Math.sign(x) * s * 0.12, y], [x, y - Math.sign(y) * s * 0.12]], line)
  for (const [x, y] of [[-h, 0], [0, h], [h, 0], [0, -h]]) { const p = [x * 0.955, y * 0.955]; c.poly([[p[0] - s * 0.035, p[1]], [p[0], p[1] - s * 0.035], [p[0] + s * 0.035, p[1]], [p[0], p[1] + s * 0.035]], 0xc99a4a) }
})
/** Covers the inside of a barrel vault along local Z (springing y, radius r, from z0 to z1) with a net, from angle a0 to PI − a0. */
export function netVault(m, g, r, y, z0, z1, { s = 1.5, a0 = 0.12, rise = 1, ...o } = {}) {
  if (g.level) return
  const nz = max(1, round((z1 - z0) / s)), dz = (z1 - z0) / nz, na = max(1, round(((PI - 2 * a0) * r) / dz)), da = (PI - 2 * a0) / na, p = net(m, dz, o), rr = r * cos(da / 2) - 0.002
  for (let i = 0; i < na; i++) { const a = a0 + (i + 0.5) * da; for (let j = 0; j < nz; j++) g.at(rr * cos(a), y + rr * rise * sin(a), z0 + (j + 0.5) * dz, 0, () => L.put(m, g, p, 0, 0, 0, 0, { scale: [(2 * r * sin(da / 2)) / dz, 1, 1], pitch: PI / 2 }), { roll: a - PI / 2 }) }
}
/** Roundel with a jewelled cross, vines on both sides, on a sphere of radius R round the origin: azimuth a (0 = +Z), elevation e. */
export const pendant = (m, R, r, e, { mat = M.fresco, field = 0x2f4f78 } = {}) => L.piece(m, `pendant-${R.toFixed(2)}-${r}-${mat}`, { interior: true, plain: 0, shadow: false, far: 120 }, (g) => {
  const c = new A.Painter(g, { map: (u, v) => { const el = e + v / R, a = -u / (R * cos(el)); return [R * cos(el) * sin(a), R * sin(el), R * cos(el) * cos(a)] }, edge: 0.7, q: 0.8, mat, gold: mat === M.fresco ? 0xd8a24c : undefined, lift: 0.05 })
  c.oval(0, 0, r, r, RED, { n: 44 }).oval(0, 0, r * 0.945, r * 0.945, CREAM, { n: 44 }).oval(0, 0, r * 0.915, r * 0.915, 0xc8953c, { n: 44 })
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; c.oval(r * 0.83 * cos(a), r * 0.83 * sin(a), r * 0.05, r * 0.05, i % 2 ? RED : 0x3f6a58, { n: 8 }) }
  c.oval(0, 0, r * 0.75, r * 0.75, RED, { n: 40 }).oval(0, 0, r * 0.72, r * 0.72, field, { n: 40 })
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; crosslet(c, r * 0.52 * cos(a), r * 0.52 * sin(a), r * 0.055, CREAM, a) }
  c.at(0, -r * 0.62, r * 1.24, () => A.steppedCross(c, { steps: false, fill: 'gold', w: 0.02 }))
  // Vine tendrils that fill the corners of the pendentive.
  for (const s of [-1, 1]) {
    const run = (pts, w) => c.line(pts.map(([x, y]) => [s * x * r, y * r]), w * r, 0x4c6b46, { smooth: 5, taper: 0.4 })
    run([[0.1, -1.1], [0.42, -1.55], [0.2, -1.95], [0.02, -1.7]], 0.05)
    run([[0.62, 0.95], [1.25, 1.2], [1.75, 0.92], [1.55, 0.55], [1.28, 0.72]], 0.05)
    run([[1.62, 1.05], [2.2, 1.35], [2.65, 1.2], [2.5, 0.95]], 0.04)
    for (const [x, y, a] of [[0.42, -1.4, 0.3], [0.1, -1.85, 2], [1.05, 1.25, 1], [1.7, 0.75, -1], [1.3, 0.62, 2.4], [2.15, 1.45, 0.8], [2.55, 1.05, -0.8]]) c.at(s * x * r, y * r, r * 0.2, () => c.poly([[0, -0.5], [0.42, -0.1], [0.5, 0.35], [0, 1], [-0.5, 0.35], [-0.42, -0.1]], 0x5f7f52, { smooth: 2 }), a, s)
    for (const [x, y] of [[0.3, -1.68], [1.45, 0.98], [2.4, 1.18]]) for (const [dx, dy] of [[0, 0], [0.07, 0.05], [-0.06, 0.06], [0.01, 0.11]]) c.oval(s * (x + dx) * r, (y + dy) * r, r * 0.04, r * 0.04, 0x7c2f3a, { n: 7 })
  }
})
/** One of n ribs of a painted dome of radius r, from its foot to the crown roundel (radius R0 there). */
export const domeRib = (m, r, n, { rise = 1, top = 0.215, mat = M.fresco } = {}) => L.piece(m, `dome-rib-${r.toFixed(2)}-${n}-${mat}`, { interior: true, plain: 0, shadow: false, far: 120 }, (g) => {
  const H = (PI / 2) * r, c = new A.Painter(g, { map: (u, v) => { const e = v / r, a = -u / r; return [r * cos(e) * sin(a), r * rise * sin(e), r * cos(e) * cos(a)] }, edge: 0.6, q: 0.7, mat, gold: mat === M.fresco ? 0xd8a24c : undefined, lift: 0.018 })
  // u is measured at the foot, so every shape narrows towards the crown by itself.
  const w = (TAU * r) / n, t = H * (1 - top)
  c.line([[-w / 2, 0.1], [-w / 2, t]], w * 0.13, RED).line([[-w / 2, 0.1], [-w / 2, t]], w * 0.035, CREAM)
  const row = [[0.12, 0.27], [0.31, 0.24], [0.48, 0.22], [0.64, 0.19]]
  row.forEach(([y, h], i) => { const Y = y * H + H * 0.03, R = min(w * 0.3, h * H * 0.42); c.poly([[0, Y - R * 1.5], [R, Y], [0, Y + R * 1.5], [-R, Y]], i % 2 ? 0x3f6a58 : 0x35557f).poly([[0, Y - R], [R * 0.66, Y], [0, Y + R], [-R * 0.66, Y]], CREAM); crosslet(c, 0, Y, R * 0.5, i % 2 ? RED : 0x35557f, PI / 4) })
})
/** Painted frame round an arched window on a flat wall: red line, ornament dots, cream line. */
export function windowFrame(g, o, { z = 0.012, e = 0.07, w = 0.2, field = OCHRE, line = RED, mat = M.fresco } = {}) {
  if (g.level) return
  const W = o.w / 2 + e, H = o.y + o.h, c = new A.Painter(g, { mat, gold: 0xc99a4a, lift: z, step: 0.0008, q: 0.6 }), n = 9
  const path = (k) => [[o.x - W - k, o.y], ...Array.from({ length: n + 1 }, (_, i) => { const a = PI - (i / n) * PI; return [o.x + (W + k) * cos(a), H + (W + k) * (o.arch ?? 1) * sin(a)] }), [o.x + W + k, o.y]]
  c.line(path(w / 2), w, field).line(path(0.015), 0.035, line).line(path(w), 0.045, line).line(path(w - 0.045), 0.013, CREAM)
  const mid = path(w / 2)
  for (let i = 0; i < mid.length - 1; i++) { const [a, b] = [mid[i], mid[i + 1]], len = hypot(b[0] - a[0], b[1] - a[1]), k = max(1, round(len / 0.3)); for (let j = 0; j < k; j++) { const x = lerp(a[0], b[0], (j + 0.5) / k), y = lerp(a[1], b[1], (j + 0.5) / k); c.oval(x, y, w * 0.2, w * 0.2, (i + j) % 2 ? 0x3f6a58 : 0x35557f, { n: 7 }) } }
}
/** Ornament on the underside of a groin vault bay w × d (as Geom.groin, springing at y = 0): borders, a net of lozenges and a roundel in the middle. */
export const groinArt = (m, w, d, rise, { mat = M.mosaic, line = 0x3c5145, leaf = 0x35557f, field = 0x35557f, net = true, s = 0.62 } = {}) => L.piece(m, `groin-art-${w.toFixed(2)}-${d.toFixed(2)}-${mat}-${net ? 'net' : 'plain'}`, { interior: true, plain: 0, shadow: false, far: 60 }, (g) => {
  const X = w / 2, Z = d / 2, c = new A.Painter(g, { map: (u, v) => { const k = min(Math.abs(u) / X, Math.abs(v) / Z, 1); return [u, rise * Math.sqrt(max(0, 1 - k * k)), v] }, edge: 0.42, q: 0.6, mat, gold: mat === M.fresco ? 0xc99a4a : undefined, lift: 0.045 }), R = min(X, Z) * 0.42
  const box = (e) => [[-X + e, -Z + e], [X - e, -Z + e], [X - e, Z - e], [-X + e, Z - e]]
  c.line(box(0.1), 0.17, field, { closed: true }).line(box(0.2), 0.035, RED, { closed: true }).line(box(0.03), 0.03, CREAM, { closed: true })
  for (const [n, f] of [[round(w / 0.3), (t) => [lerp(-X, X, t), -Z + 0.1]], [round(d / 0.3), (t) => [X - 0.1, lerp(-Z, Z, t)]]]) for (let i = 0; i < n; i++) for (const q of [-1, 1]) { const [x, y] = f((i + 0.5) / n); c.poly([[q * x - 0.045, q * y], [q * x, q * y - 0.045], [q * x + 0.045, q * y], [q * x, q * y + 0.045]], i % 2 ? CREAM : 0xd9b566) }
  if (net) { // lozenges: crossing lines cut off at the border and round the roundel
    const xs = X - 0.24, zs = Z - 0.24, keep = (x, y) => Math.abs(x) < xs - 0.1 && Math.abs(y) < zs - 0.1 && hypot(x, y) > R * 1.32
    for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) { const x = (i + 0.5) * s, y = (j + 0.5) * s * 0.8; if ((i + j) % 2 || !keep(x, y)) continue; crosslet(c, x, y, s * 0.15, (i & 2) ? leaf : RED, 0) }
    for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) for (const q of [-1, 1]) { const a = [(i + 0.5) * s, (j - 0.5) * s * 0.8], b = [a[0] + q * s, a[1] + s * 0.8]; if ((i + j) % 2 || !keep(...a) || !keep(...b)) continue; c.line([a, b], 0.028, line) }
  } else for (const [a, b] of [[1, 1], [-1, 1]]) for (const q of [-1, 1]) c.line([[q * a * R * 0.95, q * b * R * 0.95 * (Z / X)], [q * a * (X - 0.3), q * b * (Z - 0.3)]], 0.05, line)
  c.oval(0, 0, R * 1.12, R * 1.12, RED, { n: 36 }).oval(0, 0, R * 1.05, R * 1.05, CREAM, { n: 36 }).oval(0, 0, R, R, field, { n: 36 })
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.oval(R * 0.86 * cos(a), R * 0.86 * sin(a), R * 0.05, R * 0.05, CREAM, { n: 6 }) }
  c.at(0, -R * 0.68, R * 1.36, () => A.steppedCross(c, { steps: false, fill: 'gold', w: 0.018 }))
})
/** Marble slabs in pairs on the inside of a round wall (axis Y, angles as in lib.skin), rows [{ y0, y1, w, mats }], openings [{ a, w, y, h }] left out. */
export function roundSlabs(g, r, a0, a1, rows, openings = [], { z = 0.025, seed = 3 } = {}) {
  if (g.level) return
  const R = r - z, solid = g.solid
  g.solid = false
  rows.forEach((row, ri) => {
    const cuts = [a0, a1]
    for (const o of openings) if (o.y < row.y1 && o.y + o.h > row.y0) cuts.push(o.a - o.w / 2 / r, o.a + o.w / 2 / r)
    cuts.sort((p, q) => p - q)
    for (let i = 0; i < cuts.length - 1; i++) {
      const p = cuts[i], q = cuts[i + 1], mid = (p + q) / 2
      if (q - p < 0.03 || openings.some((o) => Math.abs(mid - o.a) < o.w / 2 / r - 1e-4 && o.y < row.y1 && o.y + o.h > row.y0)) continue
      const n = max(1, round(((q - p) * r) / row.w)), da = (q - p) / n
      for (let k = 0; k < n; k++) {
        const pair = k >> 1, rnd = random(seed + ri * 977 + pair * 31 + i * 131), id = row.mats[(pair + ri + i) % row.mats.length], w = da * r, ou = rnd() * 9, ov = rnd() * 9
        g.use(id, L.shadeOf(row.tint ?? 0xffffff, 0.92 + 0.1 * g.rand()))
        g.surf(2, 1, (u, v) => { const a = p + (k + 0.004 + u * 0.992) * da; return [R * sin(a), lerp(row.y0 + 0.004, row.y1 - 0.004, v), R * cos(a)] }, { flip: true, uv: (u, v) => [ou + (k % 2 ? 1 - u : u) * w, ov + v * (row.y1 - row.y0)] })
      }
    }
  })
  g.solid = solid
}
