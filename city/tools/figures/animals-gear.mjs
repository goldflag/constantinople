// Harness, loads and carts. Loads lie on the finished shape of the animal: straps and cloths are laid on its field, so they fit wherever the animal's tables change.
// Pack saddle with crossed timbers, wicker panniers, sacks and jars slung from it: as in Byzantine book pictures and as still used around the Aegean; the details are conjecture.
import { PI, TAU, DEG, abs, min, max, sin, cos, hypot, sqrt, clamp, mix, smooth, noise, rng, gradient } from './animals-core.mjs'
import { joined } from './animals-body.mjs'
import { curve } from './animals-hair.mjs'
import { donkey, horse } from './animals-equid.mjs'
import { ox, camel } from './animals-farm.mjs'
import { farm, farmClips } from './animals-gaits.mjs'
import { place, pose } from './animals-rig.mjs'
import { F } from '../../kit/figures/materials.js'

/** What the harness has to know about an animal: its skin without ears and mane, places on it, bones of the back. */
function mount(d) {
  const parts = d.parts.filter((p) => p.name !== 'ear' && p.name !== 'mane'), field = joined(parts), spine = d.parts[0].bones, head = d.parts.find((p) => p.name === 'head').field, H = d.eye
  /** Outline of the back at f from the top down one side by arc length; below the widest place it hangs straight down. */
  const lines = new Map()
  const outline = (f, yc) => {
    const key = Math.round(f * 500)
    if (!lines.has(key)) {
      const l = []
      let widest = 0, s = 0, last = null
      for (let k = 0; k <= 60; k++) { const a = (k / 60) * PI * 0.86, dx = sin(a), dy = cos(a); let lo = 0, hi = 1; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; field(dx * m, f, yc + dy * m) < 0 ? (lo = m) : (hi = m) } let x = dx * lo, y = yc + dy * lo; if (x < widest) x = widest; else widest = x; if (last) s += hypot(x - last[0], y - last[1]); last = [x, y]; l.push([s, x, y]) }
      lines.set(key, l)
    }
    return lines.get(key)
  }
  const drape = (f, s, off, yc) => { const l = outline(f, yc), q = abs(s); let i = 0; while (i < l.length - 2 && l[i + 1][0] < q) i++; const a = l[i], b = l[i + 1], u = clamp((q - a[0]) / (b[0] - a[0] || 1)), t = [b[1] - a[1], b[2] - a[2]], n = hypot(...t) || 1; return [f, mix(a[2], b[2], u) + (t[0] / n) * off, (mix(a[1], b[1], u) - (t[1] / n) * off) * Math.sign(s || 1)] }
  /** Point of the skin met from o in direction d. */
  const hit = (o, dir, off = 0, far = 1, fld = field) => { const l = hypot(...dir), q = dir.map((v) => v / l); const out = (m) => fld(abs(o[2] + q[2] * m), o[0] + q[0] * m, o[1] + q[1] * m) >= 0; let lo = 0, hi = far; for (let m = 0.02; m < far; m += 0.02) if (out(m)) { hi = m; lo = m - 0.02; break } for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; fld(abs(o[2] + q[2] * m), o[0] + q[0] * m, o[1] + q[1] * m) < 0 ? (lo = m) : (hi = m) } return o.map((v, k) => v + q[k] * (lo + off)) }
  const normal = (p) => { const g = gradient(field, abs(p[2]), p[1], -p[0], 0.015); return [-g[2], g[1], g[0] * (p[2] < 0 ? -1 : 1)] }
  return { d, field, spine, head, drape, hit, normal, at: H.frame, sk: d.sk }
}
const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), rod2 = (a, b, n = 2) => Array.from({ length: n }, (_, i) => lerp(a, b, i / (n - 1)))
const WOOD = 0xb4a48e, ROPE = 0xc4b698, LEATHER = 0xa88c70

/** Strap lying on the skin: points and their outward normals. */
function strap(g, pts, w, { mat = F.tack, tint = LEATHER, slot = 'leather', across = 2, normals, size = 0.4, thick = 0.003, close = false }) {
  g.use(mat, tint, slot)
  const n = pts.length
  let L = 0; const S = pts.map((p, i) => (i ? (L += hypot(...p.map((v, k) => v - pts[i - 1][k]))) : 0))
  const side = pts.map((p, i) => { const a = pts[close ? (i + n - 2) % (n - 1) : max(i - 1, 0)], b = pts[close ? (i + 1) % (n - 1) : min(i + 1, n - 1)], t = b.map((v, k) => v - a[k]), m = normals[i], s = [t[1] * m[2] - t[2] * m[1], t[2] * m[0] - t[0] * m[2], t[0] * m[1] - t[1] * m[0]], l = hypot(...s) || 1; return s.map((v) => v / l) })
  g.sheet(across, n - 1, (u, v) => { const i = Math.round(v * (n - 1)), e = u - 0.5, k = thick * (1 - (2 * e) ** 2); return pts[i].map((p, q) => p + side[i][q] * w * e + normals[i][q] * k) }, { uv: (u, v) => [(u * w) / size, S[Math.round(v * (n - 1))] / size], normal: (p, u, v) => { const i = Math.round(v * (n - 1)), e = (u - 0.5) * 1.1; return normals[i].map((q, k) => q + side[i][k] * e) } })
}
/** Cloth or pad over the back from f0 to f1, s down each side. thick: height of the stuffing. */
function cover(g, M, { f0, f1, s, yc, off = 0.008, thick = 0, nu = 18, nv = 8, mat, tint, slot, size = 0.6, wave = 0, bones, ragged = 0 }) {
  g.use(mat, tint, slot).on(bones ?? ((p) => M.spine(p[2], p[0])))
  g.sheet(nu, nv, (u, v) => { const q = (u - 0.5) * 2, f = mix(f0, f1, v), e = min(1 - abs(q), min(v, 1 - v) * 2.2), hang = smooth(0.45, 1, abs(q)); return M.drape(f, q * s * (1 + ragged * noise(v * 9, q, 1)) || 1e-5, off + thick * sqrt(clamp(e / 0.24)) + wave * hang * (0.5 + 0.5 * sin(v * 17 + q * 2)), yc) }, { uv: (u, v) => [((v - 0.5) * abs(f1 - f0)) / size, ((u - 0.5) * 2 * s) / size] })
  if (thick || size === 0.6) g.sheet(nu, nv, (u, v) => { const q = (u - 0.5) * 2; return M.drape(mix(f0, f1, v), q * s || 1e-5, off * 0.4, yc) }, { flip: true, uv: (u, v) => [((v - 0.5) * abs(f1 - f0)) / size, ((u - 0.5) * 2 * s) / size] })
}
/** Belt right round the trunk at f. */
function girth(g, M, f, w, yc, n, more = {}) {
  const pts = [], nn = []
  for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, p = M.hit([f, yc, 0], [0, cos(a), sin(a) + 1e-6], 0.004); pts.push(p); nn.push(M.normal(p)) }
  g.on((p) => M.spine(p[2], p[0])); strap(g, pts, w, { normals: nn, close: true, ...more })
}
/** Strap round the breast (dir 1) or the haunches (dir −1) at height y, from f0 on one side to f0 on the other. */
function round(g, M, f0, y, dir, w, n, { drop = 0, ...more } = {}) {
  const pts = [], nn = []
  for (let i = 0; i <= n; i++) { const t = (i / n - 0.5) * PI, h = y - drop * cos(t), o = [f0, h, 0], p = M.hit(o, [cos(t) * dir * 1.6 + 1e-6, 0, sin(t)], 0.005, 1.2); pts.push(p); nn.push(M.normal(p)) }
  g.on((p) => (dir > 0 ? { chest: 1 } : M.spine(p[2], p[0]))); strap(g, pts, w, { normals: nn, ...more })
}
/** Halter of rope, or bridle of straps with bit rings. o: { nose (s of the noseband), cheek (s, v of the side ring), k: size } */
function headgear(g, M, l, { nose, ring, throat, vc, bridle = false, r = 0.0055, reins = null, brow = null, k = 1 }) {
  if (l > 1) return
  const seg = l ? 3 : 5, n = l ? 9 : 20
  const around = (s, tilt = 0, low = 0, a0 = 0, a1 = TAU, v0 = vc) => Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n), under = max(0, -cos(a)), s0 = s + low * under, base = M.at(s0, v0), tip = M.at(s0 + (under ? 0 : tilt) * cos(a), v0 + cos(a)); return M.hit([...base, 0], [tip[0] - base[0], tip[1] - base[1], sin(a) + 1e-6], bridle ? 0.004 : r * 0.8, 0.5) })
  const line = (pts) => { if (bridle) { const nn = pts.map((p) => M.normal(p)); strap(g, pts, 0.017, { normals: nn, across: 1 }) } else { g.use(F.rope, ROPE, 'none'); g.tube(pts, r, { seg, size: 0.12, caps: false }) } }
  g.on('head')
  line(around(nose))
  for (const s of [1, -1]) {
    // cheek piece from the noseband to behind the ear, following the skin
    const E = M.d.eye, a = ring, way = curve([[...a, 0], [E.s + 0.03 * k, E.v - 0.05 * k, 0], [E.s - 0.062 * k, E.v - 0.03 * k, 0], [0.03 * k, vc * 0.2, 0], [0.012, vc * 0.1 + 0.03 * k, 0]]), m = l ? 6 : 16, p = Array.from({ length: m }, (_, i) => { const w = way(i / (m - 1)), [f, y] = M.at(w[0], w[1]); return M.hit([f, y, 0], [0, 0, s], bridle ? 0.004 : r * 0.8, 0.4) })
    line(p)
    g.use(F.tyre, 0xb8b0a4, 'none'); const c = p[0], R = bridle ? 0.022 : 0.014; g.tube(Array.from({ length: l ? 6 : 12 }, (_, i) => [c[0] + cos((i / (l ? 6 : 12)) * TAU) * R, c[1] + sin((i / (l ? 6 : 12)) * TAU) * R, c[2] + s * 0.004]), 0.0032, { seg: 4, close: true, size: 0.5 })
  }
  // over the poll behind the ears, and the throat latch
  g.on((p) => ({ head: 0.7, neck3: 0.3 }))
  line(around(...throat))
  g.on('head')
  if (brow) line(around(brow, 0.1, 0, -1.25, 1.25))
  if (reins) for (const s of [1, -1]) { const a = M.hit([...M.at(...ring), 0], [0, 0, s], 0.01, 0.4), pts = curve([a, ...reins.map((q) => [q[0], q[1], q[2] * s])]); g.on((p) => reinBones(p, a, reins)); g.use(F.tack, LEATHER, 'leather'); g.tube(Array.from({ length: l ? 7 : 16 }, (_, i) => pts(i / (l ? 6 : 15))), 0.006, { seg: 4, flat: 0.45, size: 0.4, caps: false }) }
}
const reinBones = (p, a, reins) => { const e = reins[reins.length - 1], t = clamp(hypot(p[0] - a[0], p[1] - a[1]) / hypot(e[0] - a[0], e[1] - a[1])), b = [['head', 0], ['neck3', 0.2], ['neck2', 0.42], ['neck1', 0.68], ['chest', 0.95]], o = {}; for (let i = 0; i < b.length - 1; i++) if (t >= b[i][1] && t <= b[i + 1][1]) { const u = (t - b[i][1]) / (b[i + 1][1] - b[i][1]); o[b[i][0]] = 1 - u; o[b[i + 1][0]] = u } return Object.keys(o).length ? o : { chest: 1 } }

/** Pack saddle: stuffed pad, two pairs of crossed timbers, long rails, girth and breeching. z: { f0, f1 (the timbers), top, wide, low, yc } */
function packSaddle(g, M, l, z) {
  const fix = M.spine(0, (z.f0 + z.f1) / 2)
  cover(g, M, { f0: z.f1 - 0.1 * z.k, f1: z.f0 + 0.1 * z.k, s: z.side, yc: z.yc, off: 0.006, thick: 0.03 * z.k, nu: [18, 10, 6, 4][l], nv: [9, 5, 2, 1][l], mat: F.sackcloth, tint: 0xb0a088, slot: 'none', size: 0.3 })
  if (l > 2) return
  g.on(fix)
  for (const f of [z.f0, z.f1]) for (const s of [1, -1]) { const a = [f + 0.012 * s, z.low, z.wide * s], b = [f + 0.012 * s, z.top, -z.wide * 0.22 * s], t = b.map((v, i) => v - a[i]), L = hypot(...t), d = t.map((v) => v / L); g.use(F.cartwood, WOOD, 'none'); g.box(lerp(a, b, 0.5), [L / 2, 0.028 * z.k, 0.011 * z.k], [d, [0, -d[2], d[1]], [1, 0, 0]], { size: 0.8, bevel: l ? 0 : 0.004 }) }
  for (const s of [1, -1]) for (const t of l > 1 ? [0.1] : [0.12, 0.62]) { const y = mix(z.low, z.top, t), x = mix(z.wide, -z.wide * 0.22, t) * s + 0.02 * s; g.use(F.cartwood, WOOD, 'none'); g.tube([[z.f1 - 0.07 * z.k, y, x], [z.f0 + 0.07 * z.k, y, x]], 0.014 * z.k, { seg: l ? 4 : 7, size: 0.8 }) }
  if (l > 1) return
  girth(g, M, (z.f0 + z.f1) / 2 - 0.02, 0.055 * z.k, z.yc - 0.1 * z.k, l ? 14 : 30, { mat: F.sackcloth, tint: 0x948470, slot: 'none', size: 0.3 })
  round(g, M, z.f1 - 0.05, z.breech, -1, 0.05 * z.k, l ? 8 : 18, { mat: F.sackcloth, tint: 0x948470, slot: 'none', size: 0.3 })
  round(g, M, z.f0, z.breast, 1, 0.045 * z.k, l ? 8 : 18, { mat: F.sackcloth, tint: 0x948470, slot: 'none', size: 0.3, drop: 0.03 })
  for (const s of [1, -1]) for (const [f, y] of [[z.f1 - 0.05, z.breech], [z.f0, z.breast]]) { const p = M.hit([f, y, 0], [0, 0, s], 0.006); g.on(fix).use(F.rope, ROPE, 'none'); g.tube([p, [f, mix(z.low, z.top, 0.12), (mix(z.wide, 0, 0.12) + 0.02) * s]], 0.006, { seg: 4, size: 0.12, caps: false }) }
}
const loop = (g, pts, r, l, close = true) => { g.use(F.rope, ROPE, 'none'); g.tube(pts, r, { seg: l ? 4 : 6, size: 0.12, close, caps: !close }) }
/** Basket of wickerwork, oval, open on top. c: middle of the bottom, a × b half axes along f and x, h. */
function basket(g, l, c, a, b, h, fill) {
  const n = [20, 10, 6, 4][l], m = [5, 3, 1, 1][l], R = (v) => 0.74 + 0.26 * sin(min(1, v * 1.15) * PI * 0.5), P = (u, v, k = 1) => { const e = u * TAU, q = R(v) * k; return [c[0] + cos(e) * a * q, c[1] + h * v, c[2] + sin(e) * b * q] }, per = PI * (a + b)
  g.use(F.wicker, 0xffffff, 'none')
  g.sheet(n, m, (u, v) => P(u, v), { close: true, flip: true, uv: (u, v) => [(Math.round(per / 0.36) * u), (h * v) / 0.36] })
  if (l < 2) { g.sheet(n, 2, (u, v) => P(u, 1 - 0.4 * v, 0.95), { close: true, uv: (u, v) => [Math.round(per / 0.36) * u, (h * (1 - 0.4 * v)) / 0.36] }); g.use(F.rope, 0xb89868, 'none'); g.tube(Array.from({ length: n }, (_, i) => P(i / n, 1.0, 0.985)), 0.013, { seg: l ? 4 : 6, close: true, size: 0.12 }) }
  if (l < 3) g.sheet(n, 1, (u, v) => P(u, 0, 1 - v), { close: true })
  fill?.((u, v) => P(u, 0.86, v), n)
}
/** Full sack: a cushion with creases, tied at one end. c centre, h half sizes [f, y, x]. */
function sack(g, l, c, h, seed, { tint = 0xffffff, slot = 'none', tie = 1 } = {}) {
  const nu = [22, 12, 7, 5][l], nv = [14, 8, 4, 2][l]
  g.use(F.sackcloth, tint, slot)
  g.sheet(nu, nv, (u, v) => {
    const e = u * TAU, t = v * 2 - 1, k = (1 - abs(t) ** 3.2) ** 0.42, sag = 0.16 * h[1] * (1 - t * t), C = cos(e), S = sin(e), sq = (abs(C) ** 2.6 + abs(S) ** 2.6) ** (-1 / 2.6), n = 1 + 0.07 * noise(t * 2.4 + seed, C * 1.8, S * 1.8) + 0.03 * noise(t * 7 + seed, C * 5, S * 5) - 0.05 * smooth(0.55, 0.95, abs(t)) * (0.5 + 0.5 * sin(e * 9 + seed))
    return [c[0] + t * h[0], c[1] + C * sq * h[1] * k * n - sag * (0.4 + 0.6 * smooth(0.5, -1, C)), c[2] + S * sq * h[2] * k * n * (1 + 0.18 * smooth(0.4, -0.8, C))]
  }, { close: true, uv: (u, v) => [(u * 2 * PI * (h[1] + h[2])) / 2 / 0.3, (v * 2 * h[0]) / 0.3] })
  if (l < 2 && tie) { const f = c[0] + h[0] * 0.98 * tie; g.sheet(l ? 6 : 10, 2, (u, v) => { const e = u * TAU, r = mix(0.022, 0.055, v) * (1 + 0.25 * sin(e * 4 + seed)); return [f + tie * 0.075 * v, c[1] - 0.06 * h[1] + cos(e) * r - 0.02 * v, c[2] + sin(e) * r] }, { close: true, uv: (u, v) => [u * 0.5, v * 0.3] }); loop(g, Array.from({ length: 8 }, (_, i) => [f + tie * 0.006, c[1] - 0.06 * h[1] + cos((i / 8) * TAU) * 0.027, c[2] + sin((i / 8) * TAU) * 0.027]), 0.006, 1) }
}
/** Amphora of the Byzantine pear-shaped kind, about 0.45 m: o = foot, dir = its axis. */
function amphora(g, l, o, dir, k = 1, tint = 0xffffff, turn = 0) {
  g.use(F.clay, tint, 'none')
  const prof = [[0.001, 0], [0.05, 0.012], [0.092, 0.05], [0.12, 0.11], [0.133, 0.19], [0.13, 0.26], [0.112, 0.32], [0.082, 0.358], [0.05, 0.378], [0.038, 0.4], [0.036, 0.43], [0.046, 0.44], [0.046, 0.455], [0.034, 0.458]].map(([r, h]) => [r * k, h * k])
  g.lathe(o, dir, l === 0 ? prof : (l === 1 ? [1, 3, 5, 8, 12] : l === 2 ? [1, 4, 7, 12] : [2, 5, 9]).map((i) => prof[i]), { seg: [16, 7, 5, 4][l], size: 0.8 })
  if (l > 1) return
  const n = hypot(...dir), a = dir.map((v) => v / n), s0 = abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], q = s0.map((v, i) => v - a[i] * (s0[0] * a[0] + s0[1] * a[1] + s0[2] * a[2])), ql = hypot(...q), s = q.map((v) => v / ql), w = [a[1] * s[2] - a[2] * s[1], a[2] * s[0] - a[0] * s[2], a[0] * s[1] - a[1] * s[0]], dirs = s.map((v, i) => v * cos(turn) + w[i] * sin(turn)), at = (r, h) => [0, 1, 2].map((i) => o[i] + (a[i] * h + dirs[i] * r) * k)
  for (const e of [1, -1]) g.tube(Array.from({ length: l ? 3 : 7 }, (_, i) => { const t = i / (l ? 2 : 6); return at(e * (mix(0.036, 0.096, t) + 0.045 * sin(t * PI) * (1 - 0.3 * t)), mix(0.425, 0.332, t) + 0.018 * sin(t * PI)) }), 0.0115 * k, { seg: l ? 3 : 6, size: 0.8, caps: false })
}
/** Bundle of split and round wood along f, tied. c centre, r radius, L length. */
function faggot(g, l, c, r, L, count, seed) {
  const R = rng(seed)
  if (l > 1) { g.use(F.bark, 0xffffff, 'none'); return void g.tube([[c[0] - L / 2, c[1], c[2]], [c[0] + L / 2, c[1], c[2]]], r * 0.95, { seg: l > 2 ? 4 : 7, size: 0.5 }) }
  const used = []
  for (let i = 0; i < count; i++) {
    const q = R.range(0.02, 0.033), rr = sqrt((i + 0.4) / count) * (r - q * 0.6), a = i * 2.39996 + R() * 0.25, y = c[1] + cos(a) * rr, x = c[2] + sin(a) * rr, a0 = c[0] - (L / 2) * R.range(0.84, 1.04), a1 = c[0] + (L / 2) * R.range(0.84, 1.04), bend = R.range(-0.016, 0.016), t = R.range(0.8, 1.1)
    used.push([y, x, q * 0.92]); g.uvAt = [R(), R()]; g.use(F.bark, [205 * t, 196 * t, 184 * t].map((v) => min(255, Math.round(v))), 'none')
    const pts = l ? rod2([a0, y, x], [a1, y + bend, x], 2) : [0, 0.33, 0.66, 1].map((u) => [mix(a0, a1, u), y + bend * sin(u * PI) + R.range(-0.006, 0.006), x + R.range(-0.008, 0.008)])
    g.tube(pts, (u) => q * (1 - 0.22 * u), { seg: l ? 5 : 7, size: 0.5, caps: false, flat: R.range(0.72, 1), twist: R() * 3 })
    for (const [p, s] of [[pts[0], -1], [pts[pts.length - 1], 1]]) { const w = s < 0 ? q : q * 0.78, m = l ? 5 : 7; g.use(F.endgrain, 0xffffff, 'none'); const o = g.v([p[0] + s * 0.001, p[1], p[2]], [s, 0, 0], 0.5, 0.5), v = []; for (let k = 0; k < m; k++) { const e = (k / m) * TAU; v.push(g.v([p[0], p[1] + cos(e) * w, p[2] + sin(e) * w], [s, 0, 0], 0.5 + 0.48 * cos(e), 0.5 + 0.48 * sin(e))) } for (let k = 0; k < m; k++) g.tri(o, v[k], v[(k + 1) % m]) }
  }
  g.uvAt = [0, 0]
  const hull = (n) => Array.from({ length: n }, (_, i) => { const C = cos((i / n) * TAU), S = sin((i / n) * TAU); let far = -1, b = null; for (const u of used) { const h = (u[0] - c[1]) * C + (u[1] - c[2]) * S + u[2]; if (h > far) { far = h; b = u } } return [b[0] + C * (b[2] + 0.004), b[1] + S * (b[2] + 0.004)] })
  for (const f of [-0.27, 0.27]) loop(g, hull(l ? 9 : 22).map(([y, x]) => [c[0] + f * L, y, x]), 0.007, l)
}
const HEAD_D = { nose: 0.315, ring: [0.31, -0.055], throat: [0.012, -0.36, 0.1], vc: -0.085 }
const PACK_D = { f0: 0.27, f1: -0.05, top: 1.235, low: 0.985, wide: 0.225, side: 0.42, yc: 0.86, k: 1, breech: 0.87, breast: 0.86 }
const slings = (g, l, fs, x, y, top, wide) => { if (l < 2) for (const s of [1, -1]) for (const f of fs) loop(g, curve2([[f, top, 0.05 * s], [f, top - 0.05, wide * s], [f, y + 0.02, (x + 0.02) * s]], l ? 4 : 7), 0.007, l, false) }
const curve2 = (p, n) => { const c = curve(p); return Array.from({ length: n }, (_, i) => c(i / (n - 1))) }

const beasts = new Map(), get = (n, make) => { if (!beasts.has(n)) beasts.set(n, mount(make())); return beasts.get(n) }
/** The same load for the donkey and, a fifth bigger, for the mule. */
const packs = {
  panniers: (g, l, M) => { packSaddle(g, M, l, PACK_D); g.on(M.spine(0, 0.1)); for (const s of [1, -1]) { basket(g, l, [0.11, 0.66, 0.4 * s], 0.225, 0.145, 0.38, (P, n) => { g.use(F.sackcloth, s > 0 ? 0xc9b08a : 0xb59a74, 'none'); g.sheet(n, l ? 1 : 3, (u, v) => { const p = P(u, 0.97 * (1 - v)); return [p[0], p[1] + 0.085 * sin(v * PI * 0.5) + 0.02 * noise(p[0] * 14, p[2] * 14, s) * v, p[2]] }, { close: true, uv: (u, v) => [cos(u * TAU) * 0.6 * (1 - v), sin(u * TAU) * 0.6 * (1 - v)] }) }) } slings(g, l, [0.0, 0.22], 0.27, 1.02, 1.12, 0.17) },
  firewood: (g, l, M) => { packSaddle(g, M, l, PACK_D); g.on(M.spine(0, 0.1)); for (const s of [1, -1]) faggot(g, l, [0.12, 0.9, 0.375 * s], 0.135, 0.92, l ? 9 : 15, 5 + s); faggot(g, l, [0.1, 1.285, 0], 0.115, 0.82, l ? 6 : 11, 9); slings(g, l, [-0.08, 0.3], 0.4, 1.02, 1.18, 0.2) },
  amphorae: (g, l, M) => {
    packSaddle(g, M, l, PACK_D); g.on(M.spine(0, 0.1))
    for (const s of [1, -1]) for (const [i, f] of [-0.045, 0.265].entries()) {
      amphora(g, l, [f, 0.665, 0.355 * s], [0.02 * (i ? 1 : -1), 1, -0.03 * s], 1.02, [0xffffff, 0xf4e2cc, 0xe8d0b8, 0xfff0dc][i + (s > 0 ? 2 : 0)], 0.3 * s + i)
      if (l < 2) { for (const [y, r] of [[0.75, 0.128], [0.865, 0.141], [0.965, 0.13]]) loop(g, Array.from({ length: l ? 8 : 14 }, (_, k) => [f + cos((k / (l ? 8 : 14)) * TAU) * r, y, 0.353 * s + sin((k / (l ? 8 : 14)) * TAU) * r]), 0.0065, l); for (let k = 0; k < (l ? 0 : 6); k++) { const a = (k / 6) * TAU + 0.4, q = (r, y) => [f + cos(a) * r, y, 0.353 * s + sin(a) * r]; loop(g, [[f, 0.655, 0.355 * s], q(0.1, 0.695), q(0.129, 0.75), q(0.142, 0.865), q(0.131, 0.965), [mix(f + cos(a) * 0.1, f, 0.4), 1.02, 0.29 * s]], 0.005, 1, false) } }
    }
    slings(g, l, [-0.045, 0.265], 0.27, 1.02, 1.16, 0.2)
  },
  sacks: (g, l, M) => { packSaddle(g, M, l, PACK_D); g.on(M.spine(0, 0.1)); for (const s of [1, -1]) { sack(g, l, [0.11, 0.88, 0.365 * s], [0.4, 0.22, 0.135], 3 + s, { tint: s > 0 ? 0xe6d3b0 : 0xd2bc98, tie: s }); if (l < 2) for (const f of [-0.06, 0.28]) loop(g, Array.from({ length: l ? 8 : 16 }, (_, i) => { const e = (i / (l ? 8 : 16)) * TAU, C = cos(e), S = sin(e), q = (abs(C) ** 2.6 + abs(S) ** 2.6) ** (-1 / 2.6); return [f, 0.868 + C * q * 0.232, 0.375 * s + S * q * 0.147] }), 0.007, l) } sack(g, l, [0.1, 1.27, 0], [0.33, 0.115, 0.2], 9, { tint: 0xdcc6a2 }); slings(g, l, [-0.06, 0.28], 0.36, 1.05, 1.2, 0.2) },
  hay: (g, l, M) => {
    packSaddle(g, M, l, PACK_D); g.on(M.spine(0, 0.1)); const R = rng(4)
    for (const s of [1, -1]) {
      g.use(F.hay, 0xe4c888, 'none'); const nu = [18, 10, 6, 4][l], nv = [12, 6, 3, 2][l], c = [0.1, 0.87, 0.45 * s], P = (u, v, k = 1) => { const e = u * TAU, t = v * 2 - 1, q = sqrt(max(0, 1 - abs(t) ** 2.6)); const n = 1 + 0.16 * noise(t * 3 + s * 5, cos(e) * 2.4, sin(e) * 2.4) + 0.07 * noise(t * 9, cos(e) * 7, sin(e) * 7 + s); return [c[0] + t * 0.5, c[1] + cos(e) * 0.3 * q * n * k, c[2] + sin(e) * 0.215 * q * n * k] }
      g.sheet(nu, nv, (u, v) => P(u, v), { close: true, uv: (u, v) => [u * 3, v * 2] })
      if (l < 2) for (let i = 0; i < (l ? 26 : 90); i++) { const u = R(), v = R.range(0.04, 0.96), a = P(u, v, 0.96), b = P(u + R.range(-0.05, 0.05), clamp(v + R.range(-0.16, 0.16)), R.range(1.1, 1.3)); g.use(F.hay, [222, 190, 120], 'none'); const n = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = 0.006; g.tri(g.v([a[0], a[1] + w, a[2]], [0, 0.5, s], 0, 0), g.v([a[0], a[1] - w, a[2]], [0, 0.5, s], 0.03, 0), g.v(b, [n[0], n[1] + 0.1, n[2]], 0.015, 0.4)) }
      if (l < 2) for (const t of [-0.45, 0.45]) loop(g, Array.from({ length: l ? 8 : 16 }, (_, i) => P(i / (l ? 8 : 16), (t + 1) / 2, 0.99)), 0.009, l)
    }
    slings(g, l, [-0.1, 0.32], 0.42, 1.05, 1.2, 0.2)
  },
  'riding-saddle': (g, l, M) => {
    // for people who ride donkeys and mules: thick cloth, a stuffed seat and stirrups of rope and wood
    cover(g, M, { f0: -0.24, f1: 0.36, s: 0.47, yc: 0.86, off: 0.007, nu: [22, 12, 6, 4][l], nv: [10, 5, 2, 1][l], mat: F.blanket, tint: 0xffffff, slot: 'main', wave: 0.012 })
    cover(g, M, { f0: -0.13, f1: 0.27, s: 0.27, yc: 0.86, off: 0.014, thick: 0.034, nu: [16, 8, 4, 2][l], nv: [8, 4, 2, 1][l], mat: F.tack, tint: LEATHER, slot: 'leather', size: 0.4 })
    if (l > 1) return
    girth(g, M, 0.16, 0.05, 0.8, l ? 14 : 30); round(g, M, -0.12, 0.9, -1, 0.03, l ? 8 : 18); stirrups(g, M, l, { f: 0.13, y0: 1.02, y1: 0.6, yc: 0.86 })
    headgear(g, M, l, { ...HEAD_D, r: 0.007 })
  },
}
function stirrups(g, M, l, { f, y0, y1, k = 1, out = 0.03 }) {
  for (const s of [1, -1]) {
    const a = M.hit([f, y0, 0], [0, 0, s], 0.03), b = M.hit([f, (y0 + y1) / 2 + 0.05, 0], [0, 0, s], out), e = [f, y1 + 0.13 * k, b[2] + 0.012 * s], pts = curve2([a, b, e], l ? 4 : 8)
    g.on(M.spine(0, f)); strap(g, pts, 0.028 * k, { normals: pts.map(() => [0, 0, s]), across: 1 })
    g.use(F.tyre, 0xc2bab0, 'none')
    const n = l ? 6 : 12, arch = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, q = (t - 0.5) * 2; return [e[0] + 0.056 * k * Math.sign(q) * min(1, abs(q) * 1.9) ** 0.7, mix(e[1], y1, min(1, max(0, abs(q) - 0.22) / 0.78)), e[2]] })
    g.tube(arch, 0.0055 * k, { seg: l ? 4 : 6, size: 0.5 }); g.box([e[0], y1, e[2]], [0.058 * k, 0.004, 0.018 * k], undefined, { size: 0.5, bevel: 0.002 })
  }
}
/** Saddle of the cavalry and of rich people: patterned cloth, wooden tree with pommel and cantle, breast and tail straps with pendants, bridle. */
function horseSaddle(g, l) {
  const M = get('horse', horse), yc = 1.06, f = 0.09
  cover(g, M, { f0: -0.3, f1: 0.42, s: 0.62, yc, off: 0.008, nu: [24, 12, 6, 4][l], nv: [12, 6, 2, 1][l], mat: F.blanket, tint: 0xffffff, slot: 'main', wave: 0.016 })
  // seat: a sheet with raised front and back
  g.use(F.tack, LEATHER, 'leather').on(M.spine(0, f))
  const top = (t) => 0.036 + 0.105 * smooth(0.72, 1, t) ** 1.5 + 0.115 * smooth(0.26, 0, t) ** 1.5
  g.sheet([14, 8, 4, 2][l], [12, 7, 3, 2][l], (u, v) => { const q = (u - 0.5) * 2, ff = mix(-0.17, 0.31, v), p = M.drape(ff, q * mix(0.3, 0.36, sin(v * PI)) || 1e-5, 0.03, yc); p[1] += (top(v) - 0.03) * (1 - smooth(0.12, 0.85, abs(q))); return p }, { uv: (u, v) => [u * 1.6, v * 1.2] })
  if (l > 1) return
  for (const [ff, h, t] of [[0.318, 0.125, 1], [-0.178, 0.135, -1]]) { // pommel and cantle boards
    const n = l ? 7 : 14, P = (u, v) => { const q = (u - 0.5) * 2, p = M.drape(ff, q * 0.27 || 1e-5, 0.02, yc); return [p[0] + t * 0.018 * v, p[1] + (h + 0.01) * v * (1 - q * q) ** 0.6, p[2]] }
    g.use(F.tack, 0x9c7450, 'leather'); g.sheet(n, 2, (u, v) => P(u, v), { flip: t > 0 }); g.sheet(n, 2, (u, v) => { const p = P(u, v); return [p[0] - t * 0.022, p[1], p[2]] }, { flip: t < 0 }); g.use(F.tyre, 0xd8b878, 'none'); g.tube(Array.from({ length: n + 1 }, (_, i) => { const p = P(i / n, 1); return [p[0] - t * 0.011, p[1] + 0.002, p[2]] }), 0.0125, { seg: l ? 4 : 6, size: 0.5 })
  }
  girth(g, M, 0.17, 0.06, 1.05, l ? 16 : 34); round(g, M, 0.32, 1.16, 1, 0.03, l ? 8 : 20, { drop: 0.05 }); round(g, M, -0.2, 1.17, -1, 0.028, l ? 8 : 20); stirrups(g, M, l, { f: 0.13, y0: 1.33, y1: 0.74, k: 1.1, out: 0.022 })
  if (!l) for (let i = -3; i <= 3; i++) for (const [ff, y, dir, drop] of [[0.32, 1.16, 1, 0.05], [-0.2, 1.17, -1, 0]]) { const t = (i / 7) * PI, p = M.hit([ff, y - drop * cos(t), 0], [cos(t) * dir * 1.6 + 1e-6, 0, sin(t)], 0.011, 1.2); g.on(dir > 0 ? { chest: 1 } : M.spine(0, p[0])).use(F.tyre, 0xe0b870, 'none'); g.lathe([p[0], p[1] - 0.012, p[2]], [0, -1, 0], [[0.002, 0], [0.004, 0.012], [0.013, 0.034], [0.009, 0.046], [0.001, 0.05]], { seg: 6, size: 0.5 }) } // pendants
  headgear(g, M, l, { nose: 0.4, ring: [0.485, -0.088], throat: [0.02, -0.34, 0.12], vc: -0.1, k: 1.15, bridle: true, brow: 0.055, reins: [[1.02, 1.5, 0.13], [0.78, 1.47, 0.14], [0.5, 1.5, 0.1], [0.33, 1.52, 0.02]] })
}
/** Camel: frame before and behind the hump, bales on both sides, rope halter. */
function camelLoad(g, l) {
  const M = get('camel', camel), fix = { loin: 1 }
  for (const [a, b] of [[0.2, 0.46], [-0.52, -0.3]]) cover(g, M, { f0: a, f1: b, s: 0.52, yc: 1.42, off: 0.008, thick: 0.04, nu: [16, 8, 5, 3][l], nv: [5, 3, 1, 1][l], mat: F.sackcloth, tint: 0xa88c66, slot: 'none', size: 0.3 })
  g.on(fix)
  if (l < 3) {
    for (const f of [0.33, -0.41]) for (const s of [1, -1]) { const a = [f + 0.015 * s, 1.5, 0.33 * s], b = [f + 0.015 * s, f > 0 ? 2.02 : 1.99, -0.06 * s], t = b.map((v, i) => v - a[i]), L = hypot(...t), d = t.map((v) => v / L); g.use(F.cartwood, WOOD, 'none'); g.box(lerp(a, b, 0.5), [L / 2, 0.036, 0.015], [d, [0, -d[2], d[1]], [1, 0, 0]], { size: 0.8, bevel: l ? 0 : 0.005 }) }
    for (const s of [1, -1]) for (const [y, x] of l > 1 ? [[1.56, 0.32]] : [[1.56, 0.33], [1.86, 0.1]]) { g.use(F.cartwood, WOOD, 'none'); g.tube([[-0.55, y, x * s], [0.47, y, x * s]], 0.02, { seg: l ? 4 : 7, size: 0.8 }) }
  }
  for (const s of [1, -1]) {
    sack(g, l, [-0.04, 1.3, 0.5 * s], [0.62, 0.27, 0.19], 11 + s, { tint: 0xc4a47a, tie: 0 }); sack(g, l, [-0.02, 1.76, 0.36 * s], [0.46, 0.16, 0.16], 14 + s, { tint: 0xe0cba6, tie: s })
    if (l < 2) for (const f of [-0.38, -0.04, 0.3]) loop(g, Array.from({ length: l ? 9 : 18 }, (_, i) => { const e = (i / (l ? 9 : 18)) * TAU, C = cos(e), S = sin(e), q = (abs(C) ** 2.6 + abs(S) ** 2.6) ** (-1 / 2.6), k = f === -0.04 ? 1.03 : 0.985; return [f, 1.285 + C * q * 0.275 * k, 0.515 * s + S * q * 0.2 * k] }), 0.011, l)
  }
  if (l > 1) return
  girth(g, M, 0.34, 0.07, 1.35, l ? 16 : 32, { mat: F.sackcloth, tint: 0x8f7450, slot: 'none', size: 0.3 }); slings(g, l, [-0.38, 0.3], 0.5, 1.55, 1.95, 0.3)
  headgear(g, M, l, { nose: 0.27, ring: [0.265, -0.07], throat: [0.012, -0.3, 0.07], vc: -0.08, r: 0.008 })
}

// ---- carts --------------------------------------------------------------------------------------------------------------------------------------------------
// The origin is the ground under the axle; the ox walks 3.1 m in front of it (src/world/crowd-sim.js), so the yoke is part of the cart and lies where the clip `pull` has the neck.
export const AHEAD = 3.1, R1 = 0.56, R2 = 0.4
const frameOf = (names) => { const bones = names.map(([name, h, t]) => ({ name, parent: name === 'body' ? -1 : 0, h: [h[2], h[1], -h[0]], t: [t[2], t[1], -t[0]] })); return { kind: 'cart', bones, index: Object.fromEntries(names.map(([n], i) => [n, i])), list: bones.map((b) => ({ name: b.name, parent: b.parent, head: b.h, tail: b.t })) } }
export const cartFrame = frameOf([['body', [0, R1, 0], [1, R1, 0]], ['wheel.L', [0, R1, -0.62], [0, R1, -0.72]], ['wheel.R', [0, R1, 0.62], [0, R1, 0.72]]]), handFrame = frameOf([['body', [0, R2, 0], [1, R2, 0]], ['wheel.L', [0, R2, -0.42], [0, R2, -0.5]], ['wheel.R', [0, R2, 0.42], [0, R2, 0.5]]])
/** roll: the wheels turn once; the body rocks a little on the stones, the pole end stays at the yoke. */
export function cartClips(sk, R, { rock = 0.5, seconds = 4 } = {}) {
  const make = (name, n, fps, speed) => {
    const m = new Float32Array(n * 3 * 12)
    for (let i = 0; i < n; i++) for (let b = 0; b < 3; b++) {
      const t = i / n, h = sk.bones[b].h, a = b ? -t * TAU : speed ? DEG * rock * (0.5 * sin(TAU * 3 * t) + 0.35 * sin(TAU * 7 * t + 1) + 0.25 * sin(TAU * 11 * t)) * 0.5 : 0, z = !b && speed ? DEG * rock * (0.16 * sin(TAU * 2 * t + 2) + 0.1 * sin(TAU * 5 * t)) : 0, c = cos(a), s = sin(a), cz = cos(z), sz = sin(z)
      const M = [cz, -sz * c, sz * s, sz, cz * c, -cz * s, 0, s, c], o = (i * 3 + b) * 12 // forward roll: the top goes to −Z
      for (let r = 0; r < 3; r++) { for (let k = 0; k < 3; k++) m[o + r * 4 + k] = M[r * 3 + k]; m[o + r * 4 + 3] = h[r] - M[r * 3] * h[0] - M[r * 3 + 1] * h[1] - M[r * 3 + 2] * h[2] }
    }
    return { name, fps, loop: true, speed, frames: n, matrices: m }
  }
  const n = Math.round(seconds * 30)
  return [make('roll', n, 30, +((TAU * R) / (n / 30)).toFixed(5)), make('stand', 2, 2, 0)]
}
function wheel(g, l, s, x, R, { spokes = 10, solid = false, k = 1, tint = WOOD } = {}) {
  const bone = `wheel.${s > 0 ? 'R' : 'L'}`, n = [36, 18, 12, 6][l], X = x * s, at = (a, r, o = 0) => [cos(a) * r, R + sin(a) * r, X + o * s], w = 0.034 * k, D = 0.075 * k
  g.on(bone)
  if (l > 1) {
    // far away: a flat ring or disc with a tread and flat spokes
    g.use(F.cartwood, tint, 'none'); const flat = (a, r0, r1, m, o) => g.sheet(m, 1, (u, v) => at(u * TAU, mix(r0, r1, v), o), { uv: (u, v) => [v * 0.12, u * 3], normal: () => [0, 0, Math.sign(o) * s] })
    for (const o of l > 2 ? [w] : [w, -w]) flat(0, solid ? 0.002 : R - D, R, n, o)
    g.use(F.tyre, 0xb0a8a0, 'none'); g.sheet(n, 1, (u, v) => at(u * TAU, R, mix(-w, w, v)), { uv: (u, v) => [v * 0.13, u * 7], normal: (p, u) => [cos(u * TAU), sin(u * TAU), 0] })
    g.use(F.cartwood, tint, 'none')
    if (!solid) for (let i = 0; i < (l > 2 ? 3 : spokes / 2); i++) { const a = (i / (l > 2 ? 3 : spokes / 2)) * PI, c = cos(a), d = sin(a), t = l > 2 ? 0.03 : 0.02, q = (r, e) => g.v([c * r - d * t * e, R + d * r + c * t * e, X], [0, 0, s], e * 0.03, r); g.quad(q(-R + D, -1), q(R - D, -1), q(R - D, 1), q(-R + D, 1)) }
    if (l < 3) g.lathe([0, R, X - 0.13 * k * s], [0, 0, s], [[0.07 * k, 0], [0.085 * k, 0.13 * k], [0.05 * k, 0.26 * k], [0.002, 0.262 * k]], { seg: 6, size: 0.8 })
    return
  }
  // iron tyre and wooden rim
  const ring = (r0, r1, w0, mat, tnt, size) => { g.use(mat, tnt, 'none'); const P = [[r0, -w0], [r1, -w0], [r1, w0], [r0, w0]]; for (let q = 0; q < 4; q++) { const a = P[q], b = P[(q + 1) % 4], nn = [[0, -1], [1, 0], [0, 1], [-1, 0]][q]; if (mat === F.tyre && (q === 3 || (l && q !== 1))) continue; if (l && mat !== F.tyre && q === 1) continue; g.sheet(n, 1, (u, v) => at(u * TAU, mix(a[0], b[0], v), mix(a[1], b[1], v)), { uv: (u, v) => [(v * hypot(b[0] - a[0], b[1] - a[1])) / size, u * Math.round((TAU * R) / size)], normal: (p, u) => [cos(u * TAU) * nn[0], sin(u * TAU) * nn[0], nn[1] * s] }) } }
  ring(R - 0.009, R, w * 0.96, F.tyre, 0xb0a8a0, 0.5)
  if (solid) {
    // three planks held by two battens, as on the carts of Anatolian villages
    g.use(F.cartwood, tint, 'none')
    for (const e of [1, -1]) g.sheet(n, 1, (u, v) => at(u * TAU, mix(0.001, R - 0.008, v), e * w), { uv: (u, v) => { const r = v * R, y = sin(u * TAU) * r, c = cos(u * TAU) * r; return [(y + 0.05) / 0.8, c / 0.8] }, normal: () => [0, 0, e * s] })
    if (l < 2) for (const e of [1, -1]) { for (const q of [-0.36, 0.36]) { g.use(F.tyre, 0x3a302a, 'none'); const yy = q * R, c = sqrt(R * R - yy * yy) * 0.985; g.box([0, R + yy, X + e * (w + 0.0004)], [c, 0.0028, 0.0006], undefined, { bevel: 0 }) } g.use(F.cartwood, tint, 'none'); for (const c of [-0.45, 0.45]) g.box([c * R, R, X + e * (w + 0.014)], [0.028, R * 0.72, 0.014], undefined, { size: 0.8, bevel: l ? 0 : 0.004 }) }
  } else {
    ring(R - D, R - 0.008, w, F.cartwood, tint, 0.8)
    for (let i = 0; i < (l > 2 ? 4 : l > 1 ? 6 : spokes); i++) { const a = (i / (l > 2 ? 4 : l > 1 ? 6 : spokes)) * TAU, r0 = 0.07 * k, r1 = R - D * 0.9; g.use(F.cartwood, tint, 'none'); if (l > 1) g.box(at(a, (r0 + r1) / 2), [(r1 - r0) / 2, 0.02, 0.012], [[cos(a), sin(a), 0], [-sin(a), cos(a), 0], [0, 0, 1]], { size: 0.8, bevel: 0 }); else g.tube(rod2(at(a, r0), at(a, r1)), (t) => mix(0.021, 0.0165, t) * k, { seg: l ? 4 : 7, size: 0.8, caps: false, flat: 0.75 }) }
  }
  g.use(F.cartwood, tint, 'none'); g.lathe([0, R, X - 0.13 * k * s], [0, 0, s], [[0.001, 0], [0.058, 0], [0.066, 0.02], [0.07, 0.05], [0.088, 0.09], [0.09, 0.15], [0.074, 0.2], [0.066, 0.25], [0.04, 0.252], [0.034, 0.27], [0.001, 0.272]].map(([r, h]) => [r * k, h * k]).filter((_, i) => !l || [0, 1, 3, 5, 7, 10].includes(i)), { seg: [16, 7, 5, 4][l], size: 0.8 })
  if (!l) { g.use(F.tyre, 0x9a928a, 'none'); for (const h of [0.03, 0.235]) g.lathe([0, R, X + (-0.13 * k + h * k - 0.012) * s], [0, 0, s], [[0.071 * k, 0], [0.0735 * k, 0.001], [0.0735 * k, 0.022], [0.07 * k, 0.023]], { seg: l ? 9 : 16, size: 0.5 }) }
}
const plank = (g, l, a, b, w, t, up = [0, 1, 0], tint = WOOD) => { const d0 = b.map((v, i) => v - a[i]), L = hypot(...d0), d = d0.map((v) => v / L), k = up[0] * d[0] + up[1] * d[1] + up[2] * d[2]; let u = up.map((v, i) => v - d[i] * k); const ul = hypot(...u); u = u.map((v) => v / ul); const s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; g.use(F.cartwood, tint, 'none'); g.box(lerp(a, b, 0.5), [L / 2, t / 2, w / 2], [d, u, s], { size: 0.8, bevel: l ? 0 : 0.004 }) }
/** Neck of the ox in the middle of the clip pull, for the yoke: height of its top and half width at f. */
function yokePlace() {
  const d = ox(), M = mount(d), clip = farmClips(d, { walk: farm.ox.walk, pull: farm.ox.pull }).find((c) => c.name === 'pull'), p = [0.63, 0, 0]
  p[1] = M.hit([0.63, 1.05, 0], [0, 1, 0])[1]
  let y = 0, f = 0, n = 0
  for (let t = 0; t < 1; t += 0.1) { const q = place(d.sk, pose(d.sk, clip.fn(t)), 'neck1', p), c = place(d.sk, pose(d.sk, clip.fn(t)), 'chest', p); y += (q[1] + c[1]) / 2; f += (q[0] + c[0]) / 2; n++ }
  return { y: y / n, f: f / n, half: M.hit([0.63, 1.0, 0], [0, 0, 1])[2] }
}
/** Two-wheeled ox cart with shafts for one ox. load: 'sacks' | 'jars' | 'wood' */
function oxCart(g, l, { solid, load }) {
  const Y = yokePlace(), floor = 0.71, B = [-0.95, 0.72], W = 0.43, yf = Y.f + AHEAD, body = { body: 1 }, tint = solid ? 0xa39480 : WOOD
  for (const s of [1, -1]) wheel(g, l, s, 0.62, R1, { solid, tint })
  g.on(body)
  if (l > 2) {
    const c = [(B[0] + B[1]) / 2, floor + 0.19, 0], h = (B[1] - B[0]) / 2; g.use(F.wicker, 0xc9b292, 'none'); g.box(c, [h, 0.23, W + 0.03], undefined, { size: 0.36, bevel: 0 })
    if (load) { g.use(load === 'wood' ? F.bark : load === 'jars' ? F.clay : F.sackcloth, 0xffffff, 'none'); g.box([c[0], floor + (load === 'wood' ? 0.52 : 0.42), 0], [h * 0.92, 0.09, W * 0.85], undefined, { size: 0.5, bevel: 0 }) }
    for (const s of [1, -1]) { g.use(F.cartwood, tint, 'none'); g.tube([[B[1] - 0.05, 0.665, W * s], [2.2, 0.83, 0.43 * s], [yf, Y.y - 0.2, 0.415 * s]], 0.035, { seg: 3, size: 0.8, caps: false }) }
    g.use(F.cartwood, 0x9c866c, 'none'); g.tube([[yf, Y.y - 0.16, -0.46], [yf, Y.y + 0.05, 0], [yf, Y.y - 0.16, 0.46]], 0.045, { seg: 3, size: 0.8, up: [1, 0, 0], caps: false })
    return
  }
  // axle, side beams that run forward as shafts, floor
  g.use(F.cartwood, tint, 'none'); g.box([0, R1, 0], [0.045, 0.045, 0.52], undefined, { size: 0.8, bevel: l ? 0 : 0.006 }); plank(g, l, [0, R1 + 0.07, -0.4], [0, R1 + 0.07, 0.4], 0.09, 0.07, [0, 1, 0], tint)
  for (const s of [1, -1]) { const c = curve([[B[0], 0.66, W * s], [B[1], 0.665, W * s], [1.6, 0.73, 0.425 * s], [2.6, 0.93, 0.44 * s], [yf + 0.04, Y.y - 0.2, 0.415 * s]]), n = [14, 7, 4, 2][l]; g.use(F.cartwood, tint, 'none'); g.tube(Array.from({ length: n + 1 }, (_, i) => c(i / n)), (t) => mix(0.042, 0.028, smooth(0.35, 1, t)), { seg: [8, 5, 4, 3][l], size: 0.8, twist: PI / 4 }) }
  {
    const n = l > 1 ? 1 : l ? 3 : 6
    for (let i = 0; i < n; i++) { const x = mix(-W, W, (i + 0.5) / n); plank(g, l, [B[0] - 0.02 * (i % 2), floor, x], [B[1] + 0.015 * ((i * 3) % 4), floor, x], (2 * W) / n - 0.008, 0.026, [0, 1, 0], [tint, 0xbeb09a, 0xa49684][i % 3]) }
    if (!l) for (const f of [-0.75, 0.55]) plank(g, l, [f, floor - 0.035, -W - 0.05], [f, floor - 0.035, W + 0.05], 0.06, 0.045, [0, 1, 0], tint)
    // sides: posts with rails and wattle between
    const H = 0.42
    for (const s of [1, -1]) {
      for (let i = 0; i < (l > 1 ? 0 : l ? 4 : 6); i++) { const f = mix(B[0] + 0.04, B[1] - 0.04, i / (l ? 3 : 5)); g.use(F.cartwood, tint, 'none'); g.tube([[f, floor - 0.05, W * s], [f - 0.01, floor + H + 0.05, (W + 0.06) * s]], 0.017, { seg: l ? 4 : 6, size: 0.8 }) }
      for (const h of l ? [1] : [0.52, 1]) { g.use(F.cartwood, tint, 'none'); g.tube([[B[0] - 0.05, floor + H * h, (W + 0.06 * h + 0.018) * s], [B[1] + 0.05, floor + H * h, (W + 0.06 * h + 0.018) * s]], 0.016, { seg: l ? 4 : 6, size: 0.8 }) }
      g.use(F.wicker, 0xe6d2b4, 'none'); for (const e of l > 1 ? [0] : [0, 1]) g.sheet([12, 5, 1][l], l ? 1 : 2, (u, v) => [mix(B[0] + 0.03, B[1] - 0.03, u), floor + 0.02 + (H - 0.06) * v, (W + 0.055 * v + (e ? 0.006 : -0.006) + (l ? 0 : 0.006 * sin(u * 31))) * s], { flip: (s > 0) === !!e, uv: (u, v) => [((B[1] - B[0]) * u) / 0.36, ((H - 0.06) * v) / 0.36] })
    }
    // boards before and behind
    if (l < 2) for (const [f, h] of [[B[1] - 0.02, 0.3], [B[0] + 0.02, 0.22]]) plank(g, l, [f, floor + h / 2 + 0.02, -W + 0.01], [f, floor + h / 2 + 0.02, W - 0.01], 0.022, h, [0, 1, 0], tint)
    // props that carry the cart when it stands without the ox, tied up
    if (!l) plank(g, l, [1.15, 0.7, 0.43], [0.62, 0.6, 0.43], 0.03, 0.03, [0, 1, 0], tint)
  }
  // yoke: beam over the neck, bow under it, lashings to the shafts
  if (l < 3) {
    const n = [14, 8, 3][l], P = (t) => { const q = t * 2 - 1; return [yf, Y.y + 0.045 + 0.02 * cos(q * PI) - 0.215 * smooth(0.42, 1, abs(q)) + 0.012, q * 0.46] }
    g.use(F.cartwood, 0x9c866c, 'none'); g.tube(Array.from({ length: n + 1 }, (_, i) => P(i / n)), (t) => 0.044 - 0.012 * abs(t * 2 - 1), { seg: [9, 6, 4][l], size: 0.8, up: [1, 0, 0], flat: 1.15 })
    if (l < 2) {
      const m = l ? 8 : 16, w = Y.half + 0.035; g.use(F.cartwood, 0xac967c, 'none'); g.tube(Array.from({ length: m + 1 }, (_, i) => { const a = mix(-0.12, PI + 0.12, i / m); return [yf + 0.01, Y.y - 0.28 - 0.3 * sin(a) + (sin(a) < 0 ? 0.0 : 0), -cos(a) * w] }).concat([]), 0.0125, { seg: l ? 4 : 6, size: 0.8, caps: false })
      for (const s of [1, -1]) { g.tube([[yf + 0.01, Y.y - 0.25, w * 0.995 * s], [yf, Y.y + 0.05, w * 0.97 * s]], 0.0125, { seg: l ? 4 : 6, size: 0.8 }); for (const o of [-0.012, 0.012]) loop(g, Array.from({ length: l ? 6 : 10 }, (_, i) => { const e = (i / (l ? 6 : 10)) * TAU; return [yf + o + cos(e) * 0.043, Y.y - 0.18 + sin(e) * 0.075, 0.425 * s] }), 0.0085, l) }
      g.use(F.sackcloth, 0xa89070, 'none'); g.sheet(l ? 6 : 12, 3, (u, v) => { const q = (u - 0.5) * 2; const a = v * PI - PI / 2; return [yf + sin(a) * 0.07, Y.y + 0.006 + cos(a) * 0.012 - 0.1 * q * q, q * 0.2] }, {})
    }
  }
  // the load
  const top = floor + 0.014
  if (load === 'sacks') { for (const [i, [f, y, x, a]] of [[-0.58, 0.13, -0.2, 0], [-0.58, 0.13, 0.21, 0], [0.1, 0.13, -0.21, 0], [0.12, 0.13, 0.2, 0], [-0.25, 0.37, -0.02, 0], [-0.62, 0.36, 0.05, 0]].entries()) sack(g, l > 1 ? 3 : l && i < 4 ? 2 : l, [f + (i > 3 ? 0.06 : 0), top + y, x], [0.32, 0.135, 0.185], 20 + i, { tint: [0xe6d3b0, 0xd2bc98, 0xdcc6a2, 0xcbb28a, 0xe0cba6, 0xd8c09a][i], tie: i % 2 ? 1 : -1 }); void 0 }
  else if (load === 'jars') { const R = rng(3), rows = l === 1 ? 5 : 6; for (let i = 0; i < rows; i++) for (let k = 0; k < 3; k++) if (l < 2 || k !== 1) amphora(g, l > 1 ? 3 : l && k === 1 ? 2 : 1, [mix(B[0] + 0.17, B[1] - 0.17, i / (rows - 1)) + R.range(-0.012, 0.012), top + 0.01, (k - 1) * 0.272 + R.range(-0.008, 0.008)], [R.range(-0.05, 0.05), 1, R.range(-0.04, 0.04)], 1, [0xffffff, 0xf4e2cc, 0xe8d0b8, 0xfff0dc, 0xdcc4ac][Math.floor(R() * 5)], R() * 6); if (l < 2) { g.use(F.hay, 0xffffff, 'none'); g.sheet(l ? 3 : 16, l ? 2 : 9, (u, v) => { const f = mix(B[0] + 0.04, B[1] - 0.04, u), x = mix(-W + 0.01, W - 0.01, v); return [f, top + 0.12 + 0.07 * noise(f * 9, x * 9, 2), x] }, { uv: (u, v) => [u * 3.3, v * 1.7] }) } }
  else if (load === 'wood') { const R = rng(8); for (let y = 0, i = 0; y < 5; y++) for (let k = 0; k < 6 - (y % 2); k++, i++) { const q = R.range(0.05, 0.068), x = (k - (5 - (y % 2)) / 2) * 0.142, h = top + 0.066 + y * 0.118; if (l > 0 && y < 4 && k > 0 && k < 5 - (y % 2)) continue; const a = mix(B[0], B[1], 0) + R.range(-0.12, 0.06), b = B[1] - 0.05 + R.range(-0.12, 0.1); g.uvAt = [R(), R()]; g.use(F.bark, 0xe0d6c6, 'none'); g.tube(rod2([a, h, x], [b, h + R.range(-0.01, 0.01), x + R.range(-0.012, 0.012)], l ? 2 : 3), q, { seg: [9, 6, 4, 3][l], size: 0.5, caps: false, flat: R.range(0.8, 1), twist: R() }); for (const [p, s] of [[a, -1], [b, 1]]) { if (l > 1 && s > 0) continue; const m = [9, 6, 4][l]; g.use(F.endgrain, 0xffffff, 'none'); const o = g.v([p + s * 0.002, h, x], [s, 0, 0], 0.5, 0.5), v = Array.from({ length: m }, (_, j) => { const e = (j / m) * TAU; return g.v([p, h + cos(e) * q, x + sin(e) * q], [s, 0, 0], 0.5 + 0.48 * cos(e), 0.5 + 0.48 * sin(e)) }); for (let j = 0; j < m; j++) g.tri(o, v[j], v[(j + 1) % m]) } } g.uvAt = [0, 0] }
}
/** Small barrow with two wheels, pushed or pulled by hand; baskets on it. */
function handCart(g, l) {
  for (const s of [1, -1]) wheel(g, l, s, 0.42, R2, { spokes: 8, k: 0.72 })
  g.on({ body: 1 }); const y = 0.52, a = [-0.52, 0.5], W = 0.3
  if (l > 2) { g.use(F.cartwood, WOOD, 'none'); g.box([0, y + 0.03, 0], [0.51, 0.035, W], undefined, { size: 0.8, bevel: 0 }); for (const s of [1, -1]) g.tube([[a[0], y, W * s], [-1.22, y + 0.3, 0.27 * s]], 0.022, { seg: 3, size: 0.8, caps: false }); g.use(F.wicker, 0xffffff, 'none'); return void g.box([0, y + 0.17, 0], [0.43, 0.13, 0.2], undefined, { size: 0.36, bevel: 0 }) }
  g.use(F.cartwood, WOOD, 'none'); g.box([0, R2, 0], [0.028, 0.028, 0.36], undefined, { size: 0.8, bevel: l ? 0 : 0.004 }); g.box([0, R2 + 0.06, 0], [0.03, 0.035, 0.3], undefined, { size: 0.8, bevel: l ? 0 : 0.004 })
  for (const s of [1, -1]) { const c = curve([[a[1] + 0.02, y, W * s], [a[0], y, W * s], [-0.85, y + 0.09, W * s], [-1.22, y + 0.3, 0.27 * s]]), n = [10, 5, 2, 1][l]; g.use(F.cartwood, WOOD, 'none'); g.tube(Array.from({ length: n + 1 }, (_, i) => c(i / n)), (t) => mix(0.026, 0.017, t), { seg: [8, 5, 4, 3][l], size: 0.8 }); if (l < 3) { g.tube([[-0.5, y - 0.01, W * 0.9 * s], [-0.53, 0.012, W * 0.95 * s]], 0.017, { seg: l ? 4 : 6, size: 0.8 }) } }
  const n = l > 1 ? 1 : l ? 3 : 5; for (let i = 0; i < n; i++) { const x = mix(-W, W, (i + 0.5) / n); plank(g, l, [a[0], y + 0.03, x], [a[1], y + 0.03, x], (2 * W) / n - 0.006, 0.018, [0, 1, 0], [WOOD, 0xbeb09a, 0xa49684][i % 3]) }
  if (l < 2) for (const s of [1, -1]) { plank(g, l, [a[0], y + 0.13, W * s], [a[1], y + 0.13, W * s], 0.016, 0.1); for (const f of [a[0] + 0.06, a[1] - 0.06]) plank(g, l, [f, y - 0.01, (W + 0.012) * s], [f, y + 0.2, (W + 0.012) * s], 0.03, 0.02, [1, 0, 0]) }
  for (const [f, k] of [[-0.24, 1], [0.24, 0]]) basket(g, l, [f, y + 0.042, 0], 0.215, 0.235, 0.27, (P, m) => { g.use(k ? F.hay : F.sackcloth, k ? 0xffffff : 0xc9b08a, 'none'); g.sheet(m, l ? 1 : 3, (u, v) => { const p = P(u, 0.97 * (1 - v)); return [p[0], p[1] + 0.07 * sin(v * PI * 0.5) + 0.015 * noise(p[0] * 18, p[2] * 18, k) * v, p[2]] }, { close: true, uv: (u, v) => [cos(u * TAU) * 0.6 * (1 - v), sin(u * TAU) * 0.6 * (1 - v)] }) })
}

const dyes = { main: ['#8c3a2c', '#3f5a72', '#b08a48', '#5f6f4a', '#7a3f4c', '#a86a3a'], leather: ['#ffffff', '#c9a888', '#8f7460', '#e8c8a0'] }
const load = (id, M, build, more) => ({ id, rig: M.d.rig, sk: M.sk, roles: [M.d.rig === 'equid' ? 'donkey' : M.d.rig], height: M.d.height, build, dyes: {}, ...more })
export const gear = {}
for (const [name, build] of Object.entries(packs)) for (const mule of [false, true]) {
  const id = `${mule ? 'mule' : 'donkey'}-${name}`
  gear[id] = () => { const M = get('donkey', donkey), rides = name.startsWith('rid'); return load(id, M, (g, l) => { build(g, l, M); if (!rides) headgear(g, M, l, HEAD_D) }, { rig: mule ? 'mule' : 'equid', roles: [mule ? 'mule' : 'donkey'], grow: mule ? 1.2 : 0, dyes: rides ? dyes : {} }) }
}
gear['horse-riding-saddle'] = () => load('horse-riding-saddle', get('horse', horse), horseSaddle, { roles: ['horse'], dyes })
gear['camel-bales'] = () => load('camel-bales', get('camel', camel), camelLoad)
const cart = (id, more) => () => ({ id, rig: 'cart', kind: 'cart', sk: cartFrame, roles: ['cart'], height: 1.4, dyes: {}, more: { scale: [1, 1] }, build: (g, l) => oxCart(g, l, more) })
gear.cart = cart('cart', { solid: false, load: 'sacks' })
gear['cart-solid'] = cart('cart-solid', { solid: true, load: 'wood' })
gear['cart-jars'] = cart('cart-jars', { solid: true, load: 'jars' })
gear.handcart = () => ({ id: 'handcart', rig: 'handcart', kind: 'vehicle', sk: handFrame, roles: ['handcart'], height: 1, dyes: {}, more: { scale: [1, 1] }, build: handCart })
export const cartRigs = { cart: () => ({ sk: cartFrame, clips: cartClips(cartFrame, R1, { seconds: 4 }) }), handcart: () => ({ sk: handFrame, clips: cartClips(handFrame, R2, { seconds: 2.4, rock: 0.6 }) }) }
