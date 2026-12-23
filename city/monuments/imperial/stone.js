// Pieces shared by the Hippodrome, the Augustaion, the Milion and the Baths of Zeuxippos.
import { M } from '../../kit/materials.js'
import { PI, TAU, clamp, cos, floor, hypot, lerp, max, min, random, round, sin, sqrt } from '../../kit/geom.js'
import { prof } from '../../kit/parts.js'
import { drawSculpture, sculpture } from './sculpture.js'
import { lion } from '../palace/lion.js'

/** Vary a colour: value ± v, warmth ± w. */
export function vary(r, hex = 0xffffff, v = 0.08, w = 0.03) {
  const k = 1 + (r() * 2 - 1) * v, q = (r() * 2 - 1) * w
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].reduce((s, c, i) => s * 256 + clamp(round(c * k * (1 + q * (1 - i))), 0, 255), 0)
}
export const WHITE = 0xf1eadc, OLD = 0xddd3c0, GREY = 0xcfc8ba, STONE = 0xd9cdb6

/**
 * Levels of detail for a unique part: levels = [[far, build(g)], …] fine to coarse. All levels get the same bounding box,
 * so that exactly one is drawn at any distance. The first may be solid.
 */
export function lods(m, name, levels, { solid = false, shadow = true, near = 0 } = {}) {
  const from = m.parts.length
  let d = near
  levels.forEach(([far, build], i) => {
    m.part(name + '-' + i, { near: d, far, solid: solid && i === 0, shadow }, build)
    d = far
  })
  const mine = m.parts.slice(from), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (const p of mine) for (let i = 0; i < p.g.pos.length; i++) lo[i % 3] = min(lo[i % 3], p.g.pos[i]), hi[i % 3] = max(hi[i % 3], p.g.pos[i])
  for (const { g } of mine) {
    const k = g.pos.length / 3
    for (const p of [lo, hi, hi]) g.pos.push(...p), g.nor.push(0, 1, 0), g.uv.push(0, 0), g.col.push(255, 255, 255, 255), g.mat.push(g.mat[0])
    g.idx.push(k, k + 1, k + 2)
  }
}
/** Rectangle path that a moulding can follow with `out` pointing away from the middle. */
export const rect = (w, d, x = 0, z = 0) => [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]]
/** Moulding all round a w × d block at height y. */
export const band = (g, name, w, d, y, h, out = h * 0.6, x = 0, z = 0) => g.sweep(prof(name, h, out), rect(w, d, x, z), { y, closed: true })

/** Stepped base of separate worn blocks. Returns the height of the top. w, d = size of the top step's tread edge. */
export function krepis(g, r, w, d, n, rise, run, { mat = M.proconnesian, tint = OLD, y = 0, block = 1.6 } = {}) {
  for (let i = 0; i < n; i++) {
    const W = w + 2 * run * (n - 1 - i), D = d + 2 * run * (n - 1 - i), y0 = y + i * rise, t = run + 0.35
    const side = (len, fn) => {
      const k = max(1, round(len / block))
      let a = -len / 2
      for (let j = 0; j < k; j++) {
        const b = j === k - 1 ? len / 2 : -len / 2 + (len * (j + 1 + (r() - 0.5) * 0.35)) / k
        g.use(mat, vary(r, tint, 0.09, 0.02))
        fn((a + b) / 2, b - a - 0.006)
        a = b
      }
    }
    for (const s of [-1, 1]) {
      side(W, (c, l) => g.box(c, y0 + (r() - 0.5) * 0.006, s * (D / 2 - t / 2), l, rise, t, { bevel: 0.016, skip: 'bottom' }))
      side(D - 2 * t, (c, l) => g.box(s * (W / 2 - t / 2), y0 + (r() - 0.5) * 0.006, c, t, rise, l, { bevel: 0.016, skip: 'bottom' }))
    }
  }
  g.use(mat, tint).box(0, y + n * rise - 0.05, 0, w - 0.6, 0.046, d - 0.6)
  return y + n * rise
}
/** Statue base: plinth, moulded foot, die, moulded crown. Returns its height h. */
export function pedestal(g, w, d, h, { mat = M.marble, tint = OLD, x = 0, z = 0, y = 0, level = 0, inscription = null } = {}) {
  g.use(mat, tint)
  if (level > 1) return g.box(x, y, z, w * 1.1, h, d * 1.1), h
  const p = h * 0.09, a = h * 0.1, c = h * 0.13, iw = w * 0.86, id = d * 0.86
  g.box(x, y, z, w * 1.12, p, d * 1.12, { bevel: level ? 0 : 0.015, skip: 'bottom' })
  if (level) g.box(x, y + p, z, iw, h - p - c, id, { skip: 'bottom top' }).box(x, y + h - c, z, w * 1.08, c, d * 1.08)
  else {
    band(g, 'base', iw, id, y + p, a, w * 0.13, x, z)
    g.box(x, y + p, z, iw, h - p - c, id, { bevel: 0.012, skip: 'bottom top' })
    band(g, 'string', iw, id, y + h - c, c * 0.78, w * 0.14, x, z)
    g.box(x, y + h - c * 0.24, z, w * 1.1, c * 0.24, d * 1.1, { bevel: 0.012 })
    if (inscription) g.at(x, y + p + a, z + id / 2 + 0.0015, 0, () => text(g, inscription, iw * 0.82, (h - p - a - c) * 0.9))
  }
  return h
}

// ------------------------------------------------------------------ inscriptions

// Capital letters as strokes in a unit box, x 0..1, y 0..1.
const O = [[0.5, 1], [0.12, 0.8], [0, 0.5], [0.12, 0.2], [0.5, 0], [0.88, 0.2], [1, 0.5], [0.88, 0.8], [0.5, 1]]
const glyphs = {
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.2, 0.38], [0.8, 0.38]]], B: [[[0, 0], [0, 1], [0.7, 0.88], [0.7, 0.62], [0, 0.52], [0.85, 0.38], [0.8, 0.08], [0, 0]]],
  C: [[[0.95, 0.85], [0.5, 1], [0.1, 0.8], [0, 0.5], [0.1, 0.2], [0.5, 0], [0.95, 0.15]]], D: [[[0, 0], [0, 1], [0.7, 0.85], [0.95, 0.5], [0.7, 0.12], [0, 0]]],
  E: [[[0.8, 1], [0, 1], [0, 0], [0.8, 0]], [[0, 0.5], [0.6, 0.5]]], F: [[[0.8, 1], [0, 1], [0, 0]], [[0, 0.5], [0.6, 0.5]]], G: [[[0.95, 0.85], [0.5, 1], [0.1, 0.8], [0, 0.5], [0.1, 0.2], [0.5, 0], [0.95, 0.15], [0.95, 0.45]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]], I: [[[0.5, 0], [0.5, 1]]], K: [[[0, 0], [0, 1]], [[0.9, 1], [0, 0.45], [0.95, 0]]], L: [[[0, 1], [0, 0], [0.8, 0]]],
  M: [[[0, 0], [0.12, 1], [0.5, 0.25], [0.88, 1], [1, 0]]], N: [[[0, 0], [0, 1], [1, 0], [1, 1]]], O: [O], P: [[[0, 0], [0, 1], [0.8, 0.88], [0.8, 0.58], [0, 0.45]]], Q: [O, [[0.55, 0.2], [1.05, -0.12]]],
  R: [[[0, 0], [0, 1], [0.8, 0.88], [0.8, 0.6], [0, 0.48], [0.95, 0]]], S: [[[0.85, 0.88], [0.45, 1], [0.08, 0.8], [0.5, 0.52], [0.9, 0.25], [0.5, 0], [0.05, 0.12]]], T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  V: [[[0, 1], [0.5, 0], [1, 1]]], X: [[[0, 1], [1, 0]], [[1, 1], [0, 0]]], Y: [[[0, 1], [0.5, 0.5], [1, 1]], [[0.5, 0.5], [0.5, 0]]], Z: [[[0, 1], [1, 1], [0, 0], [1, 0]]],
  'Γ': [[[0.85, 1], [0, 1], [0, 0]]], 'Δ': [[[0, 0], [0.5, 1], [1, 0], [0, 0]]], 'Θ': [O, [[0.25, 0.5], [0.75, 0.5]]], 'Λ': [[[0, 0], [0.5, 1], [1, 0]]], 'Ξ': [[[0, 1], [1, 1]], [[0.15, 0.5], [0.85, 0.5]], [[0, 0], [1, 0]]],
  'Π': [[[0, 0], [0, 1], [1, 1], [1, 0]]], 'Φ': [[[0.5, 1.1], [0.5, -0.1]], O.map(([x, y]) => [x, 0.5 + (y - 0.5) * 0.7])], 'Ψ': [[[0, 1], [0.1, 0.55], [0.5, 0.4], [0.9, 0.55], [1, 1]], [[0.5, 1], [0.5, 0]]],
  'Ω': [[[0, 1], [0, 0.25], [0.25, 0], [0.5, 0.25], [0.5, 0.7], [0.5, 0.25], [0.75, 0], [1, 0.25], [1, 1]]],
}
const greek = { 'Α': 'A', 'Β': 'B', 'Ε': 'E', 'Ζ': 'Z', 'Η': 'H', 'Ι': 'I', 'Κ': 'K', 'Μ': 'M', 'Ν': 'N', 'Ο': 'O', 'Ρ': 'P', 'Σ': 'C', 'Τ': 'T', 'Υ': 'V', 'Χ': 'X', U: 'V', J: 'I', W: 'V' }
/** Incised lines of capitals filling w × h on the local XY plane, centred on x, standing on y = 0. */
export function text(g, lines, w, h, { mat = M.limestone, tint = 0x4a4136, weight = 0.13, most = 0.16 } = {}) {
  const n = lines.length, step = min(h / n, most / 0.62), H = step * 0.62
  g.with(mat, tint, () => lines.forEach((line, i) => {
    const adv = (ch) => (ch === ' ' ? 0.45 : /[IΙ]/.test(ch) ? 0.5 : 1), len = [...line].reduce((s, c) => s + adv(c), 0), cw = min(w / len, H * 0.95)
    let x = (-cw * len) / 2
    const y = h - (i + 1) * step + (step - H) / 2
    for (const ch of line) {
      const a = adv(ch) * cw, q = glyphs[greek[ch] ?? ch]
      if (q) for (const s of q) for (let k = 0; k + 1 < s.length; k++) {
        const A = [x + a * (0.12 + 0.72 * s[k][0]), y + H * s[k][1]], B = [x + a * (0.12 + 0.72 * s[k + 1][0]), y + H * s[k + 1][1]], l = hypot(B[0] - A[0], B[1] - A[1]) || 1, t = (H * weight) / 2
        const nx = (-(B[1] - A[1]) / l) * t, ny = ((B[0] - A[0]) / l) * t
        g.quad([A[0] - nx, A[1] - ny, 0], [B[0] - nx, B[1] - ny, 0], [B[0] + nx, B[1] + ny, 0], [A[0] + nx, A[1] + ny, 0])
      }
      x += a
    }
  }))
}

// ------------------------------------------------------------------ sculpture on pedestals

/** Proto of a figure on its base, foot at the origin. size = height multiplier over life size. base = [w, d, h] or null. */
export function statue(m, name, figure, { mat = M.bronze, tint = 0xffffff, size = 1.25, base = [1, 1, 1.6], stone = M.marble, stoneTint = OLD, inscription = null, far = 1500, column = null } = {}) {
  const top = (level) => (g) => {
    let y = 0
    if (base) y = pedestal(g, ...base, { mat: stone, tint: stoneTint, level, inscription })
    if (column) y = column(g, y, level)
    g.use(mat, tint)
    g.at(0, y - 0.01 * size, 0, 0, () => {
      if (level < 3) figure === 'lion' ? lion(g, level) : drawSculpture(g, figure, level)
      else { const s = sculpture(figure), w = s.max[0] - s.min[0]; g.box(0, 0, (s.max[2] + s.min[2]) / 2, w * 0.6, s.max[1], (s.max[2] - s.min[2]) * 0.6) }
    }, { scale: size })
  }
  return m.proto(name, [{ far: 14 * size, build: top(0) }, { far: 55 * size, build: top(1) }, { far: min(far, 230), build: top(2) }, { far, build: top(3) }], { shadow: 2, solid: 'box', solidScale: base ? 0.9 : 0.5 })
}

// ------------------------------------------------------------------ plants

/** Tufts of dry and green grass. Use m.instance(name, …) along edges and joints. */
export function tufts(m, name, { h = 0.28, spread = 0.16, n = 18, mat = M.drygrass, tint = 0xffffff, seed = 3 } = {}) {
  const blades = (count, seg) => (g) => {
    const r = random(seed)
    for (let i = 0; i < count; i++) {
      const a = r() * TAU, q = sqrt(r()) * spread * 0.6, l = h * r.range(0.45, 1.05), lean = r.range(0.15, 0.75) * l, w = 0.006 + r() * 0.007, c = r() * TAU
      g.use(mat, vary(r, tint, 0.2, 0.1))
      const p = (t, s) => [q * sin(a) + sin(c) * lean * t * t + cos(c) * w * s * (1 - t * 0.9), l * (t - 0.18 * t * t), q * cos(a) + cos(c) * lean * t * t - sin(c) * w * s * (1 - t * 0.9)]
      for (let k = 0; k < seg; k++) {
        const t0 = k / seg, t1 = (k + 1) / seg
        g.quad(p(t0, -1), p(t0, 1), p(t1, 1), p(t1, -1))
        g.quad(p(t0, 1), p(t0, -1), p(t1, -1), p(t1, 1))
      }
    }
  }
  return m.proto(name, [{ far: 16, build: blades(n, 3) }, { far: 60, build: blades(max(4, floor(n * 0.45)), 1) }], { shadow: false })
}
/** Flat patch of ground with a ragged outline, fan of triangles lying on y. */
export function patch(g, r, x, z, rx, rz, y, { n = 18, rough = 0.35 } = {}) {
  const ph = [r() * TAU, r() * TAU, r() * TAU]
  const ring = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU, k = 1 + rough * (0.5 * sin(a * 2 + ph[0]) + 0.35 * sin(a * 3 + ph[1]) + 0.3 * sin(a * 5 + ph[2]) + 0.25 * (r() - 0.5))
    return [x + rx * k * cos(a), y, z - rz * k * sin(a)]
  })
  g.poly(ring)
}
/** What is left of a floor slab x0…x1 × z0…z1 whose +z side has broken away: jagged edge, splinters on the bed at `low`. Set the material before. */
export function brokenSlab(g, r, x0, x1, z0, z1, y, low, left = r.range(0.25, 0.7)) {
  const n = 7, cut = Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [lerp(x0, x1, u), lerp(z0, z1, clamp(left + (r() - 0.5) * 0.34 + (u - 0.5) * 0.3, 0.05, 0.94))] })
  for (let i = 0; i < n; i++) { const [a, b] = [cut[i], cut[i + 1]]; g.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y, z0], [a[0], y, z0]).quad([a[0], low, a[1]], [b[0], low, b[1]], [b[0], y, b[1]], [a[0], y, a[1]]) }
  for (let i = 0; i < 4; i++) { const u = r.range(x0 + 0.15, x1 - 0.15), v = r.range(lerp(z0, z1, 0.76), z1 - 0.1), w = r.range(0.05, 0.13); g.poly(Array.from({ length: 5 }, (_, j) => { const a = (j * TAU) / 5 + u * 9, l = w * (0.7 + 0.5 * r()); return [u + l * sin(a), low + 0.012, v + l * cos(a)] })) }
}
/** Courses of separate blocks filling w × h on the XY plane at z = 0, thickness t behind it. For plinths and quoins seen close up. */
export function ashlar(g, r, w, h, { x = 0, y = 0, course = 0.5, block = 1.1, t = 0.3, mat = M.limestone, tint = STONE, bevel = 0.014, gap = 0.006, rough = 0.012 } = {}) {
  const rows = max(1, round(h / course)), H = h / rows
  for (let i = 0; i < rows; i++) {
    const n = max(1, round(w / block)), off = i % 2 ? 0.5 : 0
    let a = -w / 2
    for (let j = 0; j <= n; j++) {
      const b = j === n ? w / 2 : min(w / 2, -w / 2 + (w * (j + 1 - off + (off ? 0 : 0) + (r() - 0.5) * 0.25)) / n)
      if (b - a < 0.06) continue
      const d = (r() - 0.5) * rough
      g.use(mat, vary(r, tint, 0.1, 0.04)).box(x + (a + b) / 2, y + i * H, -t / 2 + d, b - a - gap, H - gap, t, { bevel, skip: 'back' })
      a = b
    }
  }
}
/** Smooth value noise in the plane, 0..1. */
export function noise2(seed = 1) {
  const h = (i, j) => { let n = (i * 374761393 + j * 668265263 + seed * 144269) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
  const one = (x, y) => {
    const i = floor(x), j = floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b)
    return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v)
  }
  return (x, y, oct = 3) => { let s = 0, w = 0.5, t = 0; for (let o = 0; o < oct; o++) s += w * one(x, y), t += w, w *= 0.5, x = x * 2.03 + 17, y = y * 2.03 + 31; return s / t }
}
/** Ground sheet with a colour per vertex. at(u, v) → [x, z]; height(x, z) → y; tint(x, z) → [r, g, b] 0..255. Material chosen beforehand. */
export function sheet(g, nu, nv, at, height, tint) {
  const id = [], rgb = g.rgb
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const [x, z] = at(i / nu, j / nv), y = height(x, z), e = 0.4
    g.rgb = tint(x, z).map((c) => clamp(round(c), 0, 255))
    id.push(g.vertex([x, y, z], [height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)], x, -z))
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = id[j * (nu + 1) + i], b = id[j * (nu + 1) + i + 1], c = id[(j + 1) * (nu + 1) + i + 1], d = id[(j + 1) * (nu + 1) + i]
    g.face(a, d, c), g.face(a, c, b)
  }
  g.rgb = rgb
}
/**
 * Straight wall given by plan coordinates. axis 'x': runs from a to b along X at z = c; axis 'z': runs along Z at x = c.
 * dir = ±1: side its front faces. Openings use the plan coordinate along the wall as x. Other options as in g.wall.
 */
export function wallOn(g, axis, dir, a, b, c, y, h, t, openings = [], options = {}) {
  const L = b - a, tl = options.topline
  if (axis === 'x') {
    if (dir > 0) return g.at(a, 0, c, 0, () => g.wall(L, y, h, t, openings.map((o) => ({ ...o, x: o.x - a })), { ...options, topline: tl && tl.map(([u, v]) => [u - a, v]) }))
    return g.at(b, 0, c, PI, () => g.wall(L, y, h, t, openings.map((o) => ({ ...o, x: b - o.x })), { ...options, topline: tl && tl.map(([u, v]) => [b - u, v]).reverse() }))
  }
  if (dir > 0) return g.at(c, 0, b, PI / 2, () => g.wall(L, y, h, t, openings.map((o) => ({ ...o, x: b - o.x })), { ...options, topline: tl && tl.map(([u, v]) => [b - u, v]).reverse() }))
  return g.at(c, 0, a, -PI / 2, () => g.wall(L, y, h, t, openings.map((o) => ({ ...o, x: o.x - a })), { ...options, topline: tl && tl.map(([u, v]) => [u - a, v]) }))
}
/** Run fn in the frame of such a wall: local x along it as the wall sees it, +Z out of its front. Returns nothing. */
export function onWall(g, axis, dir, x, c, fn) {
  return axis === 'x' ? g.at(x, 0, c, dir > 0 ? 0 : PI, fn) : g.at(c, 0, x, dir > 0 ? PI / 2 : -PI / 2, fn)
}
/** Gabled roof with real tiles: ridge along Z (or X with turn), eaves at y, rise to the ridge, over w × d, overhang o. */
export function gable(g, x, y, z, w, d, rise, { o = 0.45, turn = false, relief = 1, tint = 0xffffff, ends = null, under = M.planks } = {}) {
  return g.at(x, 0, z, turn ? PI / 2 : 0, () => {
    const W = w / 2 + o, D = d / 2 + o, k = rise / (w / 2), e = y - k * o
    g.use(M.rooftile, tint)
    g.tiles([W, e, D], [W, e, -D], [0, y + rise, -D], [0, y + rise, D], { relief }).tiles([-W, e, -D], [-W, e, D], [0, y + rise, D], [0, y + rise, -D], { relief })
    if (relief) g.tube([[0, y + rise + 0.05, -D], [0, y + rise + 0.05, D]], 0.11, { seg: 8 })
    g.use(under, 0x9a8468)
    g.quad([W, e - 0.06, -D], [W, e - 0.06, D], [0, y + rise - 0.06, D], [0, y + rise - 0.06, -D]).quad([-W, e - 0.06, D], [-W, e - 0.06, -D], [0, y + rise - 0.06, -D], [0, y + rise - 0.06, D])
    for (const s of [-1, 1]) g.quad([-W, e - 0.06, s * D], [0, y + rise - 0.06, s * D], [0, y + rise + 0.04, s * D], [-W, e + 0.04, s * D]).quad([0, y + rise - 0.06, s * D], [W, e - 0.06, s * D], [W, e + 0.04, s * D], [0, y + rise + 0.04, s * D])
    if (ends) for (const s of [-1, 1]) g.use(...ends).shape([[-w / 2, y], [w / 2, y], [0, y + rise - 0.06]], [], (a, b) => [a, b, (s * d) / 2], s < 0)
  })
}
/** Hipped roof over a rectangle. */
export function hipped(g, x, y, z, w, d, rise, { o = 0.4, relief = 1, tint = 0xffffff } = {}) {
  return g.at(x, 0, z, w > d ? PI / 2 : 0, () => {
    const a = min(w, d), b = max(w, d), W = a / 2 + o, D = b / 2 + o, r = D - W, e = y - (rise / (a / 2)) * o
    g.use(M.rooftile, tint)
    g.tiles([W, e, D], [W, e, -D], [0, y + rise, -r], [0, y + rise, r], { relief }).tiles([-W, e, -D], [-W, e, D], [0, y + rise, r], [0, y + rise, -r], { relief })
    g.tiles([-W, e, D], [W, e, D], [0.001, y + rise, r], [-0.001, y + rise, r], { relief }).tiles([W, e, -D], [-W, e, -D], [-0.001, y + rise, -r], [0.001, y + rise, -r], { relief })
    if (relief) for (const [p, q] of [[[W, e, D], [0, y + rise, r]], [[-W, e, D], [0, y + rise, r]], [[W, e, -D], [0, y + rise, -r]], [[-W, e, -D], [0, y + rise, -r]], [[0, y + rise, r], [0, y + rise, -r]]]) g.tube([p, q].map(([i, j, k]) => [i, j + 0.05, k]), 0.1, { seg: 7 })
    g.use(M.planks, 0x9a8468).quad([-W, e - 0.05, -D], [W, e - 0.05, -D], [W, e - 0.05, D], [-W, e - 0.05, D])
  })
}
