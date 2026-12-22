// The pictures on the twig cards: leaf scans arranged on stems in three dimensions and rendered flat.
// Card frame: x −0.5…0.5, y 0 (root) … 1 (tip), z towards the viewer, all in card heights.
import { Raster, loadScan, pieces, spread, sharp } from './raster.mjs'
import { scans, SRC } from './fetch.mjs'
import { random, norm, cross, add } from './grow.mjs'
const { sin, cos, PI, max, min, abs, pow, hypot } = Math
export const TILE = 512
const SS = 4, W = TILE * SS
const lerp = (a, b, t) => a + (b - a) * t
// Tints below are written as seen on a sunny day; real leaves reflect less.
const LEAF = 0.7
const WHITE = { w: 1, h: 1, rgb: new Float32Array([1, 1, 1]), a: new Float32Array([1]), rough: new Float32Array([0.65]), nx: null }

/** A scan cut into upright leaves with their mean colour divided out. `turn`: quarter turns that put the leaf base at the bottom. */
async function leaves(name, turn = 0, keep = null, size = 1024) {
  const s = await loadScan(SRC, scans[name], size)
  let list = pieces(s)
  if (keep) list = keep.map((i) => list[i]).filter(Boolean)
  return list.map((b) => {
    const bw = b.x1 - b.x0 + 3, bh = b.y1 - b.y0 + 3, w = turn % 2 ? bh : bw, h = turn % 2 ? bw : bh
    const o = { w, h, rgb: new Float32Array(w * h * 3), a: new Float32Array(w * h), rough: new Float32Array(w * h).fill(0.55), nx: new Float32Array(w * h), ny: new Float32Array(w * h) }
    const m = [0, 0, 0]
    let n = 0
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const [p, q] = [[x, y], [y, bh - 1 - x], [bw - 1 - x, bh - 1 - y], [bw - 1 - y, x]][turn]
        const i = Math.min(s.h - 1, max(0, b.y0 - 1 + q)) * s.w + Math.min(s.w - 1, max(0, b.x0 - 1 + p)), j = y * w + x
        o.a[j] = s.a[i]
        for (let k = 0; k < 3; k++) o.rgb[j * 3 + k] = s.rgb[i * 3 + k]
        if (s.a[i] > 0.6) {
          n++
          for (let k = 0; k < 3; k++) m[k] += s.rgb[i * 3 + k]
        }
      }
    for (let j = 0; j < w * h; j++) for (let k = 0; k < 3; k++) o.rgb[j * 3 + k] = min(2.6, o.rgb[j * 3 + k] / (m[k] / n))
    // Relief of the veins from the picture itself.
    const lum = (x, y) => { const j = min(h - 1, max(0, y)) * w + min(w - 1, max(0, x)); return o.a[j] > 0.5 ? o.rgb[j * 3 + 1] : 1 }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) (o.nx[y * w + x] = -(lum(x + 2, y) - lum(x - 2, y)) * 0.5), (o.ny[y * w + x] = (lum(x, y + 2) - lum(x, y - 2)) * 0.5)
    o.aspect = w / h
    return o
  })
}

let fit = 1
const px = ([x, y, z]) => [(x * fit + 0.5) * W, (1 - y * fit) * W, z * fit * W]
/** Stands in for the raster on the first pass and only measures. */
class Measure {
  constructor() { this.x = 0; this.y = 0 }
  tri(...v) { for (let i = 0; i < 3; i++) (this.x = max(this.x, abs(v[i].p[0] / W - 0.5))), (this.y = max(this.y, 1 - v[i].p[1] / W)) }
}
class Card {
  constructor(seed, out) {
    this.r = random(seed)
    this.out = out
  }
  /** One leaf: base point, heading in the card plane, length, options. */
  leaf(mat, base, angle, length, { width = 1, roll = 0, pitch = 0, curl = 0.2, fold = 0.15, tint = [0.1, 0.16, 0.05], back = null, stalk = 0, stalkTint = [0.2, 0.22, 0.08] } = {}) {
    const d0 = [sin(angle), cos(angle), 0]
    if (stalk) {
      const end = add(base, d0, stalk * length)
      this.stem([base, [end[0], end[1], end[2] + 0.01]], 0.0022, 0.0018, stalkTint)
      base = end
    }
    const nu = 4, nv = 6, X = [cos(angle), -sin(angle), 0], Y = d0, cr = cos(roll), sr = sin(roll), half = (length * mat.aspect * width) / 2
    const at = (u, v) => {
      const s = (u - 0.5) * 2 * half, lift = -curl * length * v * v + fold * abs(s) + pitch * length * v
      const a = s * cr + lift * sr * 0, z = s * sr + lift
      return [base[0] + X[0] * a + Y[0] * v * length * cos(min(1.2, abs(pitch))), base[1] + X[1] * a + Y[1] * v * length * cos(min(1.2, abs(pitch))), base[2] + z]
    }
    const grid = []
    const flipped = cr < 0
    const shade = this.r.range(0.82, 1.18), col = (flipped && back ? back : tint).map((c, k) => c * LEAF * shade * (1 + this.r.pm(k === 0 ? 0.16 : 0.07)))
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = at(u, v), du = add(at(u + 0.01, v), at(u - 0.01, v), -1), dv = add(at(u, v + 0.01), at(u, v - 0.01), -1)
      let n = norm(cross(du, dv))
      if (n[2] < 0) n = n.map((c) => -c)
      grid.push({ p: px(p), uv: [u, v], n, t: norm(du) })
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = grid[j * (nu + 1) + i], b = grid[j * (nu + 1) + i + 1], c = grid[(j + 1) * (nu + 1) + i], e = grid[(j + 1) * (nu + 1) + i + 1]
      this.out.tri(a, b, e, mat, col, 1, 0.6)
      this.out.tri(a, e, c, mat, col, 1, 0.6)
    }
  }
  /** Round stem as a ribbon with a cylinder's normals. kind 2 = wood (no light through it), 1 = soft. */
  stem(points, r0, r1, tint, kind = 2) {
    const n = points.length
    let prev = null
    for (let i = 0; i < n; i++) {
      const a = points[max(0, i - 1)], b = points[min(n - 1, i + 1)], d = norm(add(b, a, -1)), s = norm([d[1], -d[0], 0]), r = lerp(r0, r1, i / max(1, n - 1)), p = points[i]
      const row = [-1, 0, 1].map((k) => ({ p: px([p[0] + s[0] * k * r, p[1] + s[1] * k * r, p[2] + (k ? 0 : r)]), uv: [0.5, 0.5], n: norm([s[0] * k * 0.95, s[1] * k * 0.95, k ? 0.3 : 1]) }))
      if (prev) for (let k = 0; k < 2; k++) (this.out.tri(prev[k], prev[k + 1], row[k + 1], WHITE, tint, kind), this.out.tri(prev[k], row[k + 1], row[k], WHITE, tint, kind))
      prev = row
    }
  }
  /** Bent line from a point: returns points. */
  line(p, angle, length, { bend = 0, wander = 0.05, n = 10, z = 0 } = {}) {
    const out = [p]
    let a = angle, q = p
    for (let i = 0; i < n; i++) {
      a += bend / n + this.r.pm(wander)
      q = [q[0] + (sin(a) * length) / n, q[1] + (cos(a) * length) / n, q[2] + z / n]
      out.push(q)
    }
    return out
  }
  ball(p, r, tint, kind = 2) {
    const seg = 10, at = (i, j) => { const a = (i / seg) * 2 * PI, b = (j / 5) * (PI / 2), n = [cos(a) * cos(b), sin(a) * cos(b), sin(b)]; return { p: px(add(p, n, r)), uv: [0.5, 0.5], n } }
    for (let j = 0; j < 5; j++) for (let i = 0; i < seg; i++) (this.out.tri(at(i, j), at(i + 1, j), at(i + 1, j + 1), WHITE, tint, kind), this.out.tri(at(i, j), at(i + 1, j + 1), at(i, j + 1), WHITE, tint, kind))
  }
}
const angleAt = (l, i) => { const a = l[max(0, i - 1)], b = l[min(l.length - 1, i + 1)]; return Math.atan2(b[0] - a[0], b[1] - a[1]) }

/** Leafy shoot: a stem with side shoots, leaves alternating or in pairs, and a rosette at each tip. */
function shoot(c, mats, o) {
  const { r } = c
  const main = c.line([r.pm(0.02), 0, 0], r.pm(0.08), o.reach ?? 0.78, { bend: r.pm(0.3), wander: o.wander ?? 0.05, n: 14 })
  const lines = [[main, 1]]
  const k = o.sides ?? 5
  for (let i = 0; i < k; i++) {
    const at = Math.round(lerp(o.first ?? 2, 11, i / max(1, k - 1))), s = i % 2 ? 1 : -1, p = main[at]
    lines.push([c.line(p, angleAt(main, at) + s * r.range(0.55, 1) * (o.open ?? 1), (o.sideLength ?? 0.36) * (1.15 - (at / 14) * 0.6) * r.range(0.8, 1.15), { bend: -s * 0.35, wander: 0.07, n: 9, z: r.range(-0.12, 0.12) }), 0.75])
  }
  for (const [l, w] of lines) c.stem(l, o.stem * w, o.stem * 0.4 * w, o.wood ?? [0.16, 0.11, 0.06])
  for (const [l] of lines) {
    const n = l.length, len = l.reduce((s, p, i) => (i ? s + hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0), count = max(2, Math.round((len / o.every) * (o.pairs ? 0.5 : 1)))
    for (let j = 0; j < count; j++) {
      const t = lerp(l === main ? (o.bare ?? 0.12) : 0.12, 1, j / max(1, count - 1)), f = t * (n - 1), i = min(n - 2, Math.floor(f)), g = f - i
      const p = [0, 1, 2].map((q) => lerp(l[i][q], l[i + 1][q], g)), a = angleAt(l, i), tip = j === count - 1
      for (const s of tip ? [0, -0.8, 0.8] : o.pairs ? [-1, 1] : [j % 2 ? 1 : -1]) {
        const size = o.leaf * r.range(0.72, 1.16) * (tip && s ? 0.8 : 1), over = r() < (o.backs ?? 0.18)
        c.leaf(r.pick(mats), [p[0], p[1], p[2] + r.range(0, 0.09)], a + s * r.range(0.6, 1.15) * (o.angle ?? 1) + r.pm(0.16), size, {
          width: (o.width ?? 1) * r.range(0.9, 1.1), roll: (over ? PI : 0) + r.pm(o.twist ?? 0.85), pitch: r.range(-0.5, 0.75) * (o.lift ?? 1), curl: r.range(0.05, 0.4), fold: r.range(0.05, 0.4), tint: o.odd && r() < o.oddShare ? o.odd : o.tint, back: o.back, stalk: o.stalk ?? 0.12, stalkTint: o.stalkTint,
        })
      }
    }
  }
  return lines.map((l) => l[0])
}
/** Fan of blades growing from the bottom edge. */
function blades(c, n, { h = [0.5, 0.98], w = 0.006, tint, tint2, spreadX = 0.2, lean = 0.45, bend = 0.8, root = 0.01, kind = 1 }) {
  const { r } = c
  for (let i = 0; i < n; i++) {
    const x = r.pm(spreadX), a = (x / spreadX) * lean * r.range(0.3, 1) + r.pm(0.14), l = c.line([x * 0.6, -root, r.pm(0.1)], a, r.range(...h), { bend: Math.sign(a) * r.range(0, bend), wander: 0.03, n: 14 })
    const t = r(), col = tint.map((q, k) => lerp(q, tint2[k], t) * r.range(0.85, 1.15)), W0 = w * r.range(0.6, 1.3)
    let prev = null
    for (let j = 0; j < l.length; j++) {
      const v = j / (l.length - 1), e = angleAt(l, j), s = [cos(e), -sin(e)], hw = W0 * (v < 0.15 ? 0.7 + v * 2 : pow(max(0, 1 - (v - 0.15) / 0.85), 0.7)), g = lerp(0.55, 1.15, v)
      const row = [-1, 0, 1].map((k) => ({ p: px([l[j][0] + s[0] * hw * k, l[j][1] + s[1] * hw * k, l[j][2] + (k ? 0.003 : 0)]), uv: [0.5, 0.5], n: norm([s[0] * k * 0.5, s[1] * k * 0.5, 1]) }))
      if (prev) for (let k = 0; k < 2; k++) (c.out.tri(prev[k], prev[k + 1], row[k + 1], WHITE, col.map((q) => q * g), kind), c.out.tri(prev[k], row[k + 1], row[k], WHITE, col.map((q) => q * g), kind))
      prev = row
    }
  }
}
/** Stalks that carry something at the end. */
function stalks(c, n, { h, w = 0.003, tint, lean = 0.3, spreadX = 0.2, head, branch = 0 }) {
  const { r } = c
  for (let i = 0; i < n; i++) {
    const x = r.pm(spreadX), l = c.line([x * 0.5, -0.01, r.pm(0.08)], (x / spreadX) * lean + r.pm(0.1), r.range(...h), { bend: r.pm(0.4), wander: 0.035, n: 14 })
    c.stem(l, w, w * 0.55, tint, 1)
    head(l.at(-1), angleAt(l, l.length - 1), r)
    for (let b = 0; b < branch; b++) {
      const at = 5 + Math.floor(r() * 7), s = r() < 0.5 ? -1 : 1, q = c.line(l[at], angleAt(l, at) + s * r.range(0.4, 0.9), r.range(0.1, 0.24), { bend: -s * 0.5, n: 6 })
      c.stem(q, w * 0.7, w * 0.4, tint, 1)
      head(q.at(-1), angleAt(q, 6), r)
    }
  }
}

/** name → { size: metres across, draw(card, scans) }. The order fixes the layer numbers. */
export async function designs() {
  const [oak, plane, fig, glossy, apple, poplar, ivy, cyp, dog, rosette, dandelion, umbel, rye, stalk, daisy, small, wisps] = await Promise.all([
    leaves('oak'), leaves('plane'), leaves('fig'), leaves('glossy'), leaves('apple'), leaves('poplar', 3), leaves('ivy'), leaves('cypress', 3), leaves('dogwood'),
    leaves('rosette'), leaves('dandelion'), leaves('umbel'), leaves('rye'), leaves('stalks'), leaves('daisies'), leaves('small'), leaves('wisps'),
  ])
  const L = {}
  const two = (name, fn) => { L[name + '0'] = (c) => fn(c, 0); L[name + '1'] = (c) => fn(c, 1) }
  two('cypress', (c, k) => {
    const { r } = c, green = [0.052, 0.082, 0.032]
    c.stem(c.line([0, 0, -0.1], 0, 0.75, {}), 0.007, 0.002, [0.16, 0.1, 0.06])
    for (let i = 0; i < 17; i++) {
      const y = r.range(0, 0.62), s = r.pm(1), size = r.range(0.34, 0.56) * (1 - y * 0.35)
      c.leaf(r.pick(cyp), [s * 0.05, y, r.pm(0.1)], s * r.range(0.35, 0.95) * (1 - y * 0.5), size, { width: 1.15, roll: r.pm(0.6) + (r() < 0.5 ? PI : 0), curl: r.range(-0.1, 0.25), fold: 0.1, tint: r() < 0.14 ? [0.1, 0.105, 0.04] : green, back: green })
    }
    if (k) for (let i = 0; i < 4; i++) c.ball([r.pm(0.2), r.range(0.3, 0.7), 0.1], 0.021, [0.17, 0.13, 0.075])
  })
  two('pine', (c, k) => {
    const { r } = c, main = c.line([0, 0, 0], r.pm(0.1), 0.6, { bend: r.pm(0.3), n: 12 }), lines = [main]
    for (let i = 0; i < 4 + k; i++) { const at = 2 + i * 2, s = i % 2 ? 1 : -1; lines.push(c.line(main[at], s * r.range(0.6, 0.95), r.range(0.2, 0.34), { bend: -s * 0.7, n: 7, z: r.pm(0.1) })) }
    for (const l of lines) c.stem(l, 0.009, 0.004, [0.2, 0.13, 0.075])
    for (const l of lines) for (let j = l === main ? 5 : 2; j < l.length; j++) for (let q = 0; q < 24; q++) {
      const a = angleAt(l, j) + r.pm(j === l.length - 1 ? 0.75 : 1.15), len = r.range(0.17, 0.3), p = l[j], b = c.line([p[0], p[1], p[2] + r.pm(0.03)], a, len, { bend: r.pm(0.35), wander: 0.015, n: 5, z: r.pm(0.16) })
      const g = r.range(0.7, 1.3), dead = r() < 0.04
      c.stem(b, 0.0021, 0.0011, dead ? [0.3, 0.2, 0.09] : [0.066 * g, 0.108 * g, 0.034 * g], 1)
    }
    if (k) c.ball([0.04, 0.33, 0.12], 0.045, [0.2, 0.125, 0.07])
  })
  const olive = { every: 0.032, leaf: 0.135, width: 0.36, stem: 0.0055, sides: 6, tint: [0.125, 0.15, 0.085], back: [0.27, 0.3, 0.215], backs: 0.3, twist: 0.7, pairs: true, stalk: 0.03, wood: [0.3, 0.26, 0.2], angle: 0.75, sideLength: 0.42 }
  two('olive', (c, k) => {
    const l = shoot(c, glossy, olive)
    if (k) for (let i = 0; i < 9; i++) { const q = c.r.pick(l), p = c.r.pick(q.slice(3)); c.ball([p[0] + c.r.pm(0.03), p[1] - 0.02, p[2] + 0.07], 0.0135, c.r() < 0.4 ? [0.05, 0.03, 0.05] : [0.17, 0.2, 0.05]) }
  })
  two('plane', (c) => shoot(c, plane, { every: 0.075, leaf: 0.215, width: 1, stem: 0.006, sides: 5, tint: [0.14, 0.2, 0.05], back: [0.24, 0.28, 0.13], odd: [0.34, 0.25, 0.06], oddShare: 0.09, stalk: 0.32, angle: 1.05, sideLength: 0.4 }))
  two('fig', (c, k) => {
    shoot(c, fig, { every: 0.13, leaf: 0.3, width: 0.95, stem: 0.013, sides: 3, first: 5, tint: [0.105, 0.165, 0.042], back: [0.2, 0.25, 0.11], stalk: 0.28, angle: 0.95, sideLength: 0.34, wood: [0.3, 0.27, 0.22], twist: 0.6 })
    if (k) for (let i = 0; i < 5; i++) c.ball([c.r.pm(0.12), c.r.range(0.25, 0.7), 0.13], 0.024, [0.13, 0.12, 0.07])
  })
  const fruit = { every: 0.05, leaf: 0.17, width: 0.86, stem: 0.006, sides: 6, tint: [0.115, 0.175, 0.048], back: [0.24, 0.28, 0.16], odd: [0.28, 0.22, 0.05], oddShare: 0.05, stalk: 0.2 }
  L.apple0 = (c) => shoot(c, apple, fruit)
  L.apple1 = (c) => { shoot(c, apple, fruit); for (let i = 0; i < 4; i++) c.ball([c.r.pm(0.26), c.r.range(0.2, 0.75), 0.12], 0.05, c.r() < 0.5 ? [0.27, 0.06, 0.025] : [0.25, 0.2, 0.045]) }
  const pom = { every: 0.034, leaf: 0.12, width: 0.62, stem: 0.005, sides: 7, tint: [0.115, 0.185, 0.04], back: [0.2, 0.25, 0.09], odd: [0.32, 0.24, 0.04], oddShare: 0.08, stalk: 0.05, pairs: true, angle: 0.85 }
  L.pom0 = (c) => shoot(c, glossy, pom)
  L.pom1 = (c) => { shoot(c, glossy, pom); for (let i = 0; i < 2; i++) { const p = [c.r.pm(0.2), c.r.range(0.3, 0.7), 0.11]; c.ball(p, 0.07, [0.27, 0.05, 0.028]); c.ball(add(p, [0, -0.07, 0.02]), 0.019, [0.2, 0.06, 0.03]) } }
  two('bay', (c) => shoot(c, dog, { every: 0.04, leaf: 0.19, width: 0.62, stem: 0.0055, sides: 6, tint: [0.052, 0.098, 0.024], back: [0.12, 0.17, 0.07], stalk: 0.06, angle: 0.75, twist: 0.6, sideLength: 0.36 }))
  two('poplar', (c) => shoot(c, poplar, { every: 0.052, leaf: 0.125, width: 1, stem: 0.005, sides: 6, tint: [0.135, 0.205, 0.062], back: [0.29, 0.32, 0.23], backs: 0.26, odd: [0.36, 0.28, 0.05], oddShare: 0.06, stalk: 0.45, angle: 1.1, twist: 1.1 }))
  two('oak', (c, k) => {
    shoot(c, oak, { every: 0.05, leaf: 0.185, width: 1, stem: 0.006, sides: 6, tint: [0.1, 0.15, 0.04], back: [0.19, 0.23, 0.11], odd: [0.27, 0.18, 0.06], oddShare: 0.08, stalk: 0.05, wood: [0.24, 0.19, 0.14] })
    if (k) for (let i = 0; i < 5; i++) c.ball([c.r.pm(0.25), c.r.range(0.2, 0.8), 0.1], 0.016, [0.26, 0.2, 0.07])
  })
  L.vine0 = (c) => shoot(c, plane, { every: 0.1, leaf: 0.24, width: 1.12, stem: 0.006, sides: 3, tint: [0.15, 0.2, 0.05], back: [0.26, 0.29, 0.15], odd: [0.36, 0.2, 0.05], oddShare: 0.16, stalk: 0.35, angle: 1.1, wood: [0.3, 0.2, 0.09] })
  L.vine1 = (c) => {
    L.vine0(c)
    for (const [x, y] of [[-0.12, 0.42], [0.13, 0.58]]) for (let i = 0; i < 46; i++) { const t = c.r(), w = 0.055 * (1 - t * 0.8); c.ball([x + c.r.pm(w), y - t * 0.19, 0.1 + c.r.pm(w)], 0.0125, c.r() < 0.15 ? [0.14, 0.05, 0.07] : [0.035, 0.025, 0.06]) }
  }
  two('ivy', (c, k) => {
    const { r } = c, tint = [0.05, 0.095, 0.026]
    for (let i = 0; i < 7; i++) c.stem(c.line([r.pm(0.42), 0, -0.1], r.pm(0.35), r.range(0.6, 0.98), { wander: 0.16 }), 0.005, 0.003, [0.17, 0.12, 0.08])
    for (let i = 0; i < 230; i++) {
      const x = r.pm(0.46), y = pow(r(), 0.85) * 0.94, edge = max(abs(x) * 2, y)
      if (edge > 0.62 + 0.36 * abs(sin(x * 13 + y * 9 + k * 2))) continue
      c.leaf(r.pick(ivy), [x, y + 0.04, r.range(-0.08, 0.1)], PI + r.pm(0.9), r.range(0.07, 0.125), { roll: r.pm(0.7), pitch: r.range(-0.1, 0.5), tint: r() < 0.1 ? [0.13, 0.16, 0.05] : tint, back: [0.12, 0.17, 0.07] })
    }
  })
  two('box', (c, k) => shoot(c, k ? glossy : dog, { every: 0.03, leaf: k ? 0.085 : 0.095, width: k ? 0.8 : 0.72, stem: 0.005, sides: 8, tint: k ? [0.085, 0.13, 0.036] : [0.07, 0.12, 0.03], back: [0.17, 0.21, 0.09], odd: [0.22, 0.17, 0.05], oddShare: 0.04, stalk: 0.03, pairs: true, angle: 0.8, sideLength: 0.44 }))
  two('bramble', (c, k) => {
    const l = shoot(c, k ? small : apple, { every: 0.055, leaf: 0.14, width: 0.92, stem: 0.005, sides: 5, tint: [0.1, 0.145, 0.042], back: [0.24, 0.27, 0.17], odd: [0.3, 0.12, 0.04], oddShare: 0.1, stalk: 0.2, wood: [0.24, 0.12, 0.08], wander: 0.1 })
    for (let i = 0; i < 16; i++) { const p = c.r.pick(c.r.pick(l).slice(4)); c.ball([p[0] + c.r.pm(0.03), p[1] + c.r.pm(0.03), p[2] + 0.09], 0.0125, c.r() < 0.3 ? [0.3, 0.04, 0.03] : [0.03, 0.015, 0.03]) }
  })
  L.broom = (c) => {
    for (let i = 0; i < 95; i++) { const x = c.r.pm(0.32), l = c.line([x * 0.3, 0, c.r.pm(0.1)], x * 1.9 + c.r.pm(0.15), c.r.range(0.5, 0.95), { bend: -x * 0.8, wander: 0.05 }), g = c.r.range(0.7, 1.25); c.stem(l, 0.0032, 0.0014, c.r() < 0.2 ? [0.2, 0.15, 0.08] : [0.1 * g, 0.13 * g, 0.045 * g], 1) }
  }
  L.reed = (c) => {
    const { r } = c
    for (let i = 0; i < 9; i++) {
      const x = r.pm(0.3), l = c.line([x, -0.01, r.pm(0.1)], r.pm(0.12), r.range(0.72, 0.9), { bend: r.pm(0.2), wander: 0.02, n: 16 })
      c.stem(l, 0.005, 0.0025, [0.32, 0.3, 0.13], 1)
      for (let j = 3; j < 14; j += 1) { const s = (i + j) % 2 ? 1 : -1, b = c.line(l[j], angleAt(l, j) + s * r.range(0.25, 0.6), r.range(0.14, 0.26), { bend: s * 1.2, wander: 0.03, n: 6 }); c.stem(b, 0.0062, 0.0008, r() < 0.45 ? [0.36, 0.31, 0.14] : [0.16, 0.2, 0.07], 1) }
      const top = l.at(-1), a = angleAt(l, 15)
      for (let q = 0; q < 46; q++) { const t = r(); c.stem(c.line([top[0] - sin(a) * 0.03, top[1] - 0.03 + t * 0.02, r.pm(0.03)], a + r.pm(0.45) * (1.2 - t), r.range(0.05, 0.14) * (0.6 + t * 0.4), { bend: 0.7, n: 4 }), 0.0022, 0.0008, [0.33 * r.range(0.8, 1.2), 0.24, 0.16], 1) }
    }
  }
  L.cabbage = (c) => { c.leaf(poplar[0], [0, 0.02, 0], 0.02, 0.95, { width: 1.06, curl: 0.1, fold: 0.1, tint: [0.17, 0.24, 0.17] }); c.stem(c.line([0, 0, 0.12], 0, 0.8, { wander: 0.01 }), 0.028, 0.005, [0.42, 0.47, 0.36], 1) }
  L.leek = (c) => { blades(c, 13, { h: [0.6, 0.98], w: 0.026, tint: [0.1, 0.17, 0.09], tint2: [0.17, 0.24, 0.12], spreadX: 0.12, lean: 0.7, bend: 0.9 }); c.stem([[0, -0.01, 0.12], [0, 0.17, 0.12]], 0.032, 0.026, [0.5, 0.52, 0.4], 1) }
  L.greens = (c) => { for (let i = 0; i < 15; i++) { const a = c.r.pm(1.05); c.leaf(c.r.pick(rosette), [c.r.pm(0.03), 0, 0.12 - i * 0.012], a, c.r.range(0.6, 0.92) * (1 - abs(a) * 0.18), { width: 1.25, curl: c.r.range(0, 0.3), tint: [0.15, 0.23, 0.06], stalk: 0.06 }) } }
  L.beans = (c) => { const l = shoot(c, apple, { every: 0.06, leaf: 0.19, width: 1, stem: 0.004, sides: 4, tint: [0.14, 0.21, 0.055], odd: [0.34, 0.29, 0.07], oddShare: 0.12, stalk: 0.3, wood: [0.18, 0.2, 0.07] }); for (let i = 0; i < 6; i++) { const p = c.r.pick(l[0].slice(3)); c.stem(c.line([p[0] + c.r.pm(0.1), p[1], 0.12], PI + c.r.pm(0.2), 0.13, { bend: 0.4 }), 0.007, 0.003, [0.24, 0.28, 0.1], 1) } }
  const green = { tint: [0.095, 0.15, 0.035], tint2: [0.17, 0.2, 0.06] }, straw = { tint: [0.33, 0.275, 0.145], tint2: [0.23, 0.205, 0.11] }
  L.grass0 = (c) => blades(c, 74, { ...green, h: [0.35, 0.96], w: 0.0062 })
  L.grass1 = (c) => { blades(c, 26, { ...green, h: [0.25, 0.7], w: 0.0055 }); blades(c, 46, { ...straw, h: [0.35, 0.97], w: 0.0045, bend: 1 }) }
  L.grass2 = (c) => {
    blades(c, 60, { ...straw, h: [0.3, 0.75], w: 0.0048, bend: 1.3 })
    stalks(c, 9, { h: [0.62, 0.82], tint: [0.4, 0.31, 0.15], head: (p, a, r) => { for (let i = 0; i < 26; i++) { const t = r(); c.stem(c.line([p[0] + sin(a) * t * 0.1, p[1] + cos(a) * t * 0.1, 0.05], a + r.pm(0.55), r.range(0.02, 0.05), { n: 3 }), 0.0022, 0.0008, [0.42 * r.range(0.8, 1.1), 0.33, 0.17], 1) } } })
  }
  L.grass3 = (c) => { blades(c, 34, { ...straw, h: [0.2, 0.5], w: 0.004, bend: 1.2 }); for (let i = 0; i < 13; i++) { const m = c.r.pick(c.r() < 0.6 ? rye : stalk); c.leaf(m, [c.r.pm(0.14), -0.01, c.r.pm(0.08)], c.r.pm(0.42), c.r.range(0.7, 0.98), { tint: [0.47, 0.39, 0.21], fold: 0, curl: 0.05, width: 1.1 }) } }
  L.daisy = (c) => {
    blades(c, 30, { ...green, h: [0.2, 0.55], w: 0.005 })
    stalks(c, 9, { h: [0.4, 0.85], w: 0.0026, tint: [0.13, 0.18, 0.05], spreadX: 0.3, head: (p, a, r) => { const s = r.range(0.085, 0.12); c.leaf(r.pick(daisy), [p[0], p[1] - s / 2, p[2] + 0.12], 0, s, { tint: [0.68, 0.66, 0.56], roll: r.pm(0.5), curl: 0, fold: 0, width: r.range(0.75, 1) }) } })
  }
  const bloom = (tint, n, size) => (c) => {
    blades(c, 24, { ...green, h: [0.2, 0.5], w: 0.005 })
    for (let i = 0; i < 7; i++) c.leaf(c.r.pick(dandelion), [c.r.pm(0.05), 0, 0.05], c.r.pm(1.1), c.r.range(0.25, 0.42), { tint: [0.1, 0.15, 0.04] })
    stalks(c, n, { h: [0.4, 0.88], w: 0.0028, tint: [0.14, 0.17, 0.06], branch: 2, head: (p, a, r) => { for (let i = 0; i < 20; i++) c.stem(c.line([p[0], p[1], p[2] + 0.1], a + r.pm(1.7), r.range(0.6, 1) * size, { n: 2 }), size * 0.13, size * 0.09, tint.map((q) => q * r.range(0.75, 1.1)), 1); c.ball([p[0], p[1], p[2] + 0.09], size * 0.35, [0.2, 0.17, 0.06], 1) } })
  }
  L.yellow = bloom([0.72, 0.42, 0.02], 7, 0.034)
  L.purple = bloom([0.3, 0.11, 0.4], 6, 0.036)
  L.thistle = (c) => {
    blades(c, 18, { ...straw, h: [0.15, 0.4], w: 0.005 })
    stalks(c, 5, { h: [0.6, 0.86], w: 0.0052, tint: [0.33, 0.25, 0.13], branch: 4, spreadX: 0.16, head: (p, a, r) => { c.ball([p[0], p[1], 0.06], 0.02, [0.36, 0.26, 0.12]); for (let i = 0; i < 26; i++) c.stem(c.line([p[0], p[1], 0.05], a + r.pm(2.2), r.range(0.03, 0.055), { n: 2 }), 0.0018, 0.0006, [0.45, 0.35, 0.18], 1) } })
    for (let i = 0; i < 16; i++) c.leaf(c.r.pick(dandelion), [c.r.pm(0.05), c.r.range(0, 0.55), 0.02], c.r.pm(1.4), c.r.range(0.14, 0.27), { tint: c.r() < 0.6 ? [0.3, 0.24, 0.11] : [0.15, 0.18, 0.08], width: 1.1 })
  }
  L.weeds = (c) => { for (let i = 0; i < 22; i++) { const m = c.r.pick([dandelion, dandelion, rosette][i % 3]); c.leaf(m, [c.r.pm(0.12), 0, c.r.pm(0.1)], c.r.pm(1.25), c.r.range(0.32, 0.8), { tint: [0.105 * c.r.range(0.8, 1.3), 0.155, 0.04], curl: 0.3 }) } ; blades(c, 16, { ...green, h: [0.2, 0.7], w: 0.005 }) }
  L.fern = (c) => { for (let i = 0; i < 6; i++) c.leaf(umbel[i % umbel.length], [c.r.pm(0.06), 0, 0.1 - i * 0.03], c.r.pm(0.85), c.r.range(0.7, 0.98), { tint: c.r() < 0.3 ? [0.3, 0.2, 0.07] : [0.12, 0.17, 0.045], curl: 0.2 }) }
  L.umbel = (c) => { blades(c, 14, { ...straw, h: [0.15, 0.4], w: 0.004 }); stalks(c, 4, { h: [0.6, 0.82], w: 0.0045, tint: [0.36, 0.28, 0.15], branch: 2, head: (p, a, r) => { for (let i = 0; i < 17; i++) { const q = c.line(p, a + r.pm(0.95), r.range(0.06, 0.1), { n: 3 }); c.stem(q, 0.0015, 0.001, [0.36, 0.28, 0.15], 1); for (let j = 0; j < 6; j++) c.ball(add(q.at(-1), [r.pm(0.012), r.pm(0.008), 0]), 0.0035, [0.3, 0.21, 0.1], 1) } } }) }
  L.wisp = (c) => { for (let i = 0; i < 9; i++) c.leaf(c.r.pick(wisps), [c.r.pm(0.1), -0.01, c.r.pm(0.08)], c.r.pm(0.5), c.r.range(0.6, 0.97), { tint: [0.44, 0.37, 0.21], fold: 0, curl: 0.1 }) ; blades(c, 26, { ...straw, h: [0.2, 0.6], w: 0.0035 }) }
  // Sour orange of the palace gardens
  const orange = { every: 0.042, leaf: 0.16, width: 0.8, stem: 0.006, sides: 6, tint: [0.06, 0.115, 0.026], back: [0.13, 0.18, 0.07], stalk: 0.12, angle: 0.85, twist: 0.7 }
  L.orange0 = (c) => shoot(c, dog, orange)
  L.orange1 = (c) => { shoot(c, dog, orange); for (let i = 0; i < 3; i++) c.ball([c.r.pm(0.22), c.r.range(0.25, 0.75), 0.12], 0.05, [0.5, 0.2, 0.02]) }
  return L
}

/** Renders one design to a 512 px tile: { rgb (linear), a, n, thin, rough }. */
export function render(draw, seed) {
  fit = 1
  const size = new Measure()
  draw(new Card(seed, size))
  fit = min(1, 0.985 / size.y, 0.49 / size.x)
  const c = new Card(seed, new Raster(W, W))
  draw(c)
  c.out.occlude(26 * (W / 2048), 60 * (W / 2048), 0.8)
  const t = c.out.down(SS)
  for (let i = 0; i < t.a.length; i++) for (let k = 0; k < 3; k++) t.rgb[i * 3 + k] *= 0.4 + 0.6 * t.ao[i]
  const known = Float32Array.from(t.a, (a) => (a > 0 ? 1 : 0))
  spread(t.rgb, known, t.w, t.h, 24)
  spread(t.n, known, t.w, t.h, 24)
  return t
}
/** Bark tile from a scan. */
export async function bark(name, tint = null) {
  const s = await loadScan(SRC, scans[name], TILE), n = TILE * TILE
  const t = { w: TILE, h: TILE, rgb: s.rgb, a: new Float32Array(n).fill(1), n: new Float32Array(n * 3), thin: new Float32Array(n), rough: new Float32Array(n).fill(0.85) }
  if (tint) {
    const m = [0, 0, 0]
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) m[k] += s.rgb[i * 3 + k] / n
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) t.rgb[i * 3 + k] *= tint[k] / m[k]
  }
  for (let i = 0; i < n; i++) t.n.set(norm([s.nx[i] * 1.3, s.ny[i] * 1.3, 1]), i * 3)
  return t
}
export { sharp }
