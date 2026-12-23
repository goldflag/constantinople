// Painted walls of the palace porticoes: a marble dado, framed fields with a picture in each, narrow strips with candelabra between them and
// a frieze of rosettes. The pictures are drawn once each and repeated along the walls in changing order.
//
// Sources: framed fields with single animals and vases on walls and floors of the 5th–6th century (Ephesus, terrace houses; the Peristyle
// mosaic of the Great Palace); Constantine VII's Life of Basil 89 describes painted and inlaid halls. Which walls carried which pictures is conjecture.
import { M } from '../../kit/materials.js'
import { PI, cos, lerp, random, round, sin } from '../../kit/geom.js'
import * as I from './icons.js'
import { shade } from './lib.js'

/** Garland of leaves and fruit hanging between two ribbons. */
export const garland = (sh, x, y, w) => {
  const n = Math.round(w / 0.1), at = (t) => [x + (t - 0.5) * w, y - 0.52 * (1 - (2 * t - 1) ** 2)]
  for (const q of [-1, 1]) { sh.limb(0xa8322a, [[x + (q * w) / 2, y + 0.05, 0.05], [x + q * (w / 2 + 0.05), y - 0.25, 0.04], [x + q * (w / 2 - 0.02), y - 0.52, 0.055]]).limb(0xd0604c, [[x + (q * w) / 2, y + 0.04, 0.016], [x + q * (w / 2 + 0.05), y - 0.25, 0.014], [x + q * (w / 2 - 0.02), y - 0.5, 0.016]]) }
  for (let i = 0; i <= n; i++) { const [a, b] = at(i / n), sl = Math.atan2(at(i / n + 0.02)[1] - b, 0.02 * w); for (const q of [-1, 0, 1]) sh.ellipse([0x3f6a3c, 0x6f8f4c, 0x4f7a44][(i + q + 3) % 3], a, b + q * 0.075, 0.095, 0.042, sl + q * 0.8 + 0.3, 8); if (i % 4 === 2) sh.ellipse([0xb03a34, 0xd89a3c, 0x7a3a5a][(i >> 2) % 3], a, b, 0.055, 0.055, 0, 10) }
}
/** Gilded vase with vine shoots and two birds. */
export const urn = (sh, x, y, k) => {
  sh.at(x, y, k, () => {
    for (const q of [-1, 1]) {
      sh.limb(0x3d5f34, [[0, 0.62, 0.035], [q * 0.16, 0.95, 0.03], [q * 0.42, 1.02, 0.024], [q * 0.56, 0.8, 0.02], [q * 0.4, 0.68, 0.014]])
      for (const [a, b, t] of [[0.12, 0.98, 0.6], [0.28, 1.08, 0.2], [0.42, 1.08, -0.3], [0.58, 0.92, -1], [0.3, 0.9, 2.6], [0.46, 0.66, 2]]) sh.blob(0x5f8a4a, [[q * a, b], [q * (a + 0.07 * cos(t) - 0.03 * sin(t)), b + 0.07 * sin(t) + 0.03 * cos(t)], [q * (a + 0.12 * cos(t)), b + 0.12 * sin(t)], [q * (a + 0.07 * cos(t) + 0.03 * sin(t)), b + 0.07 * sin(t) - 0.03 * cos(t)]], 3)
      for (let i = 0; i < 6; i++) sh.ellipse(0x6a2c50, q * (0.4 + ((i % 3) - 1) * 0.035 + (i > 2 ? 0.01 : 0)), 0.92 - Math.floor(i / 3) * 0.045, 0.025, 0.025, 0, 8)
      // a dove on each side, looking at the vase
      sh.at(q * 0.62, 0, 0.42, () => sh.outlined(() => { sh.mass(0xcfd6d8, [[-0.5, 0.36], [-0.12, 0.42], [0.12, 0.6], [0.24, 0.62], [0.32, 0.52], [0.24, 0.3], [0.05, 0.14], [-0.2, 0.18]], 0.02); sh.blob(0x7f97a8, [[-0.56, 0.32], [-0.2, 0.34], [0.08, 0.42], [0.04, 0.24], [-0.2, 0.2]]); sh.fill(0xc07a3a, [[0.31, 0.55], [0.4, 0.51], [0.31, 0.49]]).ellipse(0x2a1a14, 0.24, 0.55, 0.018, 0.018, 0, 7); for (const e of [-0.02, 0.08]) sh.limb(0xb0483a, [[e, 0.16, 0.03], [e + 0.02, 0, 0.03]], { curve: false }) }, { w: 0.014 }), { flip: q > 0 })
    }
    sh.outlined(() => { sh.mass(0xb98a3c, [[-0.1, 0], [0.1, 0], [0.05, 0.1], [0.17, 0.26], [0.19, 0.42], [0.11, 0.54], [0.15, 0.62], [-0.15, 0.62], [-0.11, 0.54], [-0.19, 0.42], [-0.17, 0.26], [-0.05, 0.1]], 0.02); for (const q of [-1, 1]) sh.limb(0xd8a850, [[q * 0.13, 0.58, 0.03], [q * 0.26, 0.56, 0.028], [q * 0.27, 0.42, 0.026], [q * 0.18, 0.34, 0.026]]); sh.limb(0x7c2620, [[-0.17, 0.4, 0.05], [0, 0.375, 0.05], [0.17, 0.4, 0.05]]) }, { w: 0.012 })
  })
}

/** Peacock seen from the side, about 1.5 wide and 1 high, facing right. */
export const peacock = (s) => s.outlined(() => {
  for (const x of [0.02, 0.12]) s.limb(0x8a6a4a, [[x, 0.3, 0.03], [x + 0.02, 0.02, 0.026]]).fill(0x8a6a4a, [[x - 0.05, 0], [x + 0.12, 0], [x + 0.02, 0.05]])
  s.mass(0x2f6a5a, [[0.1, 0.5], [-0.1, 0.5], [-0.5, 0.34], [-0.95, 0.16], [-1.12, 0.06], [-1.0, 0.02], [-0.6, 0.08], [-0.2, 0.22], [0.08, 0.34]], 0.02)
  for (let i = 0; i < 9; i++) { const t = i / 9, x = -0.2 - t * 0.78, y = 0.345 - t * 0.25 + (i % 2 ? 0.045 : -0.035) * (1 - t * 0.5); s.ellipse(0xc79a3f, x, y, 0.055, 0.04, 0.4, 10).ellipse(0x2f4f9f, x, y, 0.034, 0.024, 0.4, 8).ellipse(0x1c2440, x + 0.006, y, 0.015, 0.011, 0.4, 6) }
  s.mass(0x2a5a9a, [[-0.16, 0.5], [0.04, 0.6], [0.2, 0.74], [0.24, 0.92], [0.33, 0.97], [0.39, 0.9], [0.36, 0.72], [0.34, 0.5], [0.22, 0.32], [0.02, 0.26], [-0.14, 0.34]], 0.02)
  s.blob(0xb88a5a, [[-0.2, 0.52], [0.02, 0.55], [0.14, 0.46], [0.02, 0.36], [-0.2, 0.38]])
  for (let i = 0; i < 4; i++) s.line(0x6f4a30, 0.012, [[-0.16 + i * 0.07, 0.5], [-0.12 + i * 0.07, 0.4]])
  s.fill(0xd8b070, [[0.385, 0.92], [0.47, 0.885], [0.385, 0.87]]).ellipse(0xf2ead8, 0.335, 0.915, 0.024, 0.018, 0, 9).ellipse(0x1a1410, 0.34, 0.915, 0.011, 0.011, 0, 7)
  for (const q of [-0.05, 0, 0.05]) s.line(0x2a5a9a, 0.01, [[0.32, 0.97], [0.31 + q, 1.07]]).ellipse(0x2f6a5a, 0.31 + q, 1.08, 0.016, 0.016, 0, 7)
}, { w: 0.012 })
/** Wreath with a cross in it. */
export const wreath = (s) => {
  for (let i = 0; i < 40; i++) { const a = (i * 2 * PI) / 40; for (const q of [-1, 1]) s.ellipse([0x3f6a3c, 0x6f8f4c, 0x4f7a44][(i + q + 3) % 3], 0.58 * cos(a) * (1 + q * 0.06), 0.6 + 0.58 * sin(a) * (1 + q * 0.06), 0.085, 0.036, a + PI / 2 + q * 0.5, 8) }
  for (const a of [0, PI / 2, PI, 1.5 * PI]) s.ellipse(0xb03a34, 0.58 * cos(a), 0.6 + 0.58 * sin(a), 0.07).ellipse(0xe8c878, 0.58 * cos(a), 0.6 + 0.58 * sin(a), 0.035)
  for (const [w, c] of [[1, 0x6a241e], [0.72, 0xd8b060]]) for (const [dx, dy, l] of [[0, 1, 0.42], [0, -1, 0.42], [1, 0, 0.34], [-1, 0, 0.34]]) { const e = 0.035 * w, f = 0.085 * w, L = l - (1 - w) * 0.05; s.fill(c, dx ? [[0, 0.6 - e], [dx * L, 0.6 - f], [dx * L, 0.6 + f], [0, 0.6 + e]] : [[-e, 0.6], [-f, 0.6 + dy * L], [f, 0.6 + dy * L], [e, 0.6]]) }
}
/** Basket heaped with fruit. */
const basket = (s) => s.outlined(() => {
  for (const [x, y, r, c] of [[-0.3, 0.6, 0.14, 0xb03a34], [-0.06, 0.66, 0.16, 0xd89a3c], [0.2, 0.62, 0.15, 0x8a9a4a], [0.38, 0.54, 0.11, 0xb03a34], [-0.18, 0.8, 0.12, 0x8a9a4a], [0.08, 0.84, 0.13, 0xb8483a], [-0.42, 0.5, 0.09, 0xd8b04a]]) s.ellipse(shade(c, 0.75), x, y, r).ellipse(c, x + r * 0.12, y + r * 0.1, r * 0.8).ellipse(shade(c, 1.25), x + r * 0.3, y + r * 0.34, r * 0.26, r * 0.2)
  for (let i = 0; i < 9; i++) s.ellipse(i % 2 ? 0x5a2a52 : 0x7a4270, 0.44 + ((i % 3) - 1) * 0.065, 0.42 - ((i / 3) | 0) * 0.075, 0.042, 0.042, 0, 8)
  s.mass(0xb98a4c, [[-0.46, 0.46], [0.46, 0.46], [0.3, 0.04], [-0.3, 0.04]], 0.02, { k: 1 })
  for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) if ((i + j) % 2) { const y = 0.1 + j * 0.095, w = 0.29 + y * 0.32; s.rect(0x7c5628, -w + (i * 2 * w) / 7 + 0.01, y, -w + ((i + 1) * 2 * w) / 7 - 0.01, y + 0.05) }
}, { w: 0.012 })
const ground = (s, w) => { s.fill(0x8a7a4a, [[-w, 0], [w, 0], [w * 0.8, 0.06], [-w * 0.75, 0.07]]); for (const x of [-0.8, -0.3, 0.45, 0.85]) for (const q of [-0.05, 0, 0.05]) s.line(0x4f6a3a, 0.016, [[x * w, 0.04], [x * w + q, 0.17 - Math.abs(q)]]) }
/** Pictures by name: [half width, drawing]. All stand on y = 0. */
const PICTURES = {
  peacock: (s) => { ground(s, 0.9); s.at(0.3, 0.05, 1, () => peacock(s)) },
  urn: (s) => urn(s, 0, 0, 1.15),
  stag: (s) => { ground(s, 0.9); s.at(-0.72, 0.03, 0.8, () => I.tree(s, { kind: 0 })); s.at(0.1, 0.05, 0.86, () => I.beasts.stag(s)) },
  rider: (s) => { ground(s, 0.95); s.at(0, 0.03, 0.88, () => I.beasts.rider(s, { tunic: 0x9a3a30 })) },
  basket: (s) => { ground(s, 0.6); s.at(0, 0.03, 1.1, () => basket(s)) },
  wreath: (s) => wreath(s),
  griffin: (s) => { ground(s, 0.9); s.at(0, 0.05, 0.92, () => I.beasts.griffin(s)) },
  goose: (s) => { ground(s, 0.8); s.at(0, 0.05, 0.92, () => I.beasts.goose(s)) },
  guard: (s) => { ground(s, 0.5); s.at(0, 0.03, 1.6, () => I.soldier(s, { tunic: 0x9a3a30, cloak: 0x2f4f7a, beard: 0x4a2f20 })) },
  guard2: (s) => { ground(s, 0.5); s.at(0, 0.03, 1.6, () => I.soldier(s, { tunic: 0x3f6f5a, cloak: 0x7c2620, sign: 1 })) },
}
const candle = (s, H) => {
  s.limb(0xb98a3c, [[0, 0.1, 0.05], [0, H - 0.1, 0.034]], { curve: false }).fill(0xb98a3c, [[-0.13, 0], [0.13, 0], [0.04, 0.14], [-0.04, 0.14]])
  for (let i = 1; i < 5; i++) { const y = (i * H) / 5; s.ellipse(0x7c2620, 0, y, 0.055, 0.04, 0, 10); for (const q of [-1, 1]) s.limb(0x4f7a44, [[0, y - 0.03, 0.02], [q * 0.1, y - 0.12, 0.02], [q * 0.15, y - 0.02, 0.018], [q * 0.09, y + 0.05, 0.012]]).ellipse(0xb03a34, q * 0.075, y + 0.045, 0.022, 0.022, 0, 7) }
  s.blob(0xe8a040, [[-0.04, H - 0.08], [0, H + 0.08], [0.04, H - 0.08]], 3)
}
const plain = (map) => ({ mat: M.plaster, fade: 0.34, step: 9, per: 0.0006, ...map })
function register(m, H) {
  const add = (key, fn, far = 46) => { if (!m.protos.has(key)) m.proto(key, [[far * 0.4, 0.003], [far, 0.014]].map(([d, tol]) => ({ far: d, build: (g) => { const s = new I.Sheet(); fn(s); I.lay(g, s, (x, y, l) => [x, y, l], plain({ tol })) } })), { shadow: 0 }) }
  return { picture: (n) => { add('mural-' + n, PICTURES[n]); return 'mural-' + n }, garland: () => { add('mural-garland', (s) => garland(s, 0, 0.62, 3.1), 60); return 'mural-garland' }, strip: () => { const key = 'mural-strip-' + H.toFixed(1); add(key, (s) => candle(s, H), 34); return key }, rose: () => { add('mural-rose', (s) => { for (let i = 0; i < 6; i++) { const a = (i * PI) / 3; s.ellipse(0xe8d8b0, 0.055 * cos(a), 0.055 * sin(a), 0.045, 0.028, a, 7) } s.ellipse(0xb98a3c, 0, 0, 0.028, 0.028, 0, 7); for (const q of [-1, 1]) s.limb(0x9aa86a, [[q * 0.12, 0, 0.022], [q * 0.26, 0.05, 0.02], [q * 0.38, -0.02, 0.02], [q * 0.46, 0.02, 0.01]]) }, 30); return 'mural-rose' } }
}
const GROUND = [0xf0d8a8, 0x8c4a3a, 0xf0e2c4, 0x959a80], LINE = [0x8a4a3a, 0xd8c090, 0x5f7060, 0xe0d2b0]
/**
 * Painted wall along +X, 0..len, h high, in the plane z = 0 seen from +Z. doors = [{ a, b, y, h }] stay free. Draws the fields into g and returns
 * the places of the pictures as [name, x, y]. dado = false leaves out the marble below; y0 = lower edge of the fields, gap = distance to the next field / 2.
 */
export function wallFields(m, g, len, h, { doors = [], seed = 1, pics = ['peacock', 'urn', 'stag', 'basket', 'wreath', 'rider'], dado = true, bay = 4, frieze = true, high = true, y0 = 1.38, gap = 0.34 } = {}) {
  const r = random(seed * 7 + 3), out = [], fr = frieze && h > 3 ? 0.34 : 0, y1 = h - 0.12 - fr, reg = register(m, y1 - y0 - 0.1), z = 0.012
  const flat = (mat, tint, a, b, c, d, l = z) => g.use(mat, tint).quad([a, b, l], [c, b, l], [c, d, l], [a, d, l])
  const free = (a, b, lo, hi) => { let list = [[a, b]]; for (const d of doors) if (d.y < hi && d.h > lo) list = list.flatMap(([p, q]) => (d.b <= p || d.a >= q ? [[p, q]] : [[p, d.a], [d.b, q]].filter(([s, e]) => e - s > 0.05))); return list }
  if (dado) for (const [a, b] of free(0, len, 0, 1.2)) {
    g.use(M.marble, 0xe9e2d4).box((a + b) / 2, 0, 0.012, b - a, 0.2, 0.05, { bevel: 0.012, skip: 'back left right bottom' }).box((a + b) / 2, 1.14, 0.012, b - a, 0.085, 0.07, { bevel: 0.014, skip: 'back left right' })
    const n = Math.max(1, round((b - a) / 1.25)), w = (b - a) / n
    for (let i = 0; i < n; i++) {
      const p = a + i * w, k = (i + seed) % 4, gone = r() < 0.05, tone = 0.9 + 0.14 * r()
      if (gone) { flat(M.plasterWorn, shade(0xdccbb0, tone), p, 0.2, p + w, 1.14); continue }
      flat(M.proconnesian, shade(0xf4ead8, tone), p, 0.2, p + w, 1.14)
      flat([M.rosso, M.verde, M.giallo, M.porphyry][k], shade(0xffffff, tone), p + 0.13, 0.31, p + w - 0.13, 1.03, z + 0.004)
    }
  }
  const n = Math.max(1, round(len / bay)), c = len / n
  let last = ''
  for (let k = 0; k < n; k++) {
    if (high && !doors.some((d) => d.a < (k + 1) * c && d.b > k * c && d.h > h)) out.push([reg.garland(), (k + 0.5) * c, h + 0.18])
    const a = k * c + gap, b = (k + 1) * c - gap, mid = (a + b) / 2, q = (k + seed) % 4
    if (k) if (!doors.some((d) => d.a < k * c + 0.25 && d.b > k * c - 0.25)) out.push([reg.strip(), k * c, y0 + 0.02])
    if (doors.some((d) => d.a < b && d.b > a && d.y < y1)) continue
    flat(M.plaster, shade(GROUND[q], 0.94 + 0.1 * r()), a, y0, b, y1)
    const line = (d, w, tint, l) => { for (const [e, f, s, t] of [[a + d, y0 + d, b - d, y0 + d + w], [a + d, y1 - d - w, b - d, y1 - d], [a + d, y0 + d + w, a + d + w, y1 - d - w], [b - d - w, y0 + d + w, b - d, y1 - d - w]]) flat(M.plaster, tint, e, f, s, t, l) }
    line(0, 0.085, q % 2 ? 0x5a2c24 : 0x84402f, z + 0.004), line(0.15, 0.022, LINE[q], z + 0.004)
    let pic = pics[(k + seed * 2 + r.int(2)) % pics.length]
    if (pic === last) pic = pics[(pics.indexOf(pic) + 2) % pics.length]
    last = pic
    const H = y1 - y0
    if (H > 1.5) out.push([reg.picture(pic), mid, y0 + (H - (pic.startsWith('guard') ? 1.75 : 1.2)) * 0.46])
  }
  if (fr) {
    for (const [a, b] of free(0, len, h - 0.4, h)) {
      flat(M.plaster, 0x6a3329, a, h - 0.1 - fr, b, h - 0.1), flat(M.plaster, 0xe8d2a0, a, h - 0.13 - fr, b, h - 0.1 - fr, z + 0.003), flat(M.plaster, 0xe8d2a0, a, h - 0.1, b, h - 0.07, z + 0.003)
      const t = Math.max(1, round((b - a) / 1.0)); for (let i = 0; i < t; i++) out.push([reg.rose(), lerp(a, b, (i + 0.5) / t), h - 0.1 - fr / 2])
    }
  }
  return out
}
/** One of the pictures as a prototype of model m, standing on y = 0 in the plane z = 0, about 1.2 high. */
export const picture = (m, n) => register(m, 2).picture(n)
/** Instances for the places that wallFields() returned; L = frame of that wall. */
export const hang = (L, places) => { for (const [n, x, y] of places) L.instance(n, x, y, 0.0165, 0) }
