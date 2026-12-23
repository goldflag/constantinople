// Continuous painted or mosaic decoration of walls: fields with red frames in which figures stand side by side, ornament on arches and vaults,
// painted hangings below. Used where a church once had such a programme and nobody knows the pictures, so all of it is conjecture.
import { PI, TAU, abs, cos, max, min, round, sin } from '../../kit/geom.js'
import { M } from '../../kit/materials.js'
import * as L from './lib.js'
import * as A from './paint.js'

const FRAME = 0x9a3428, LINE = 0xe6d8b4
const gold = (mat) => (mat === M.fresco ? 0xc99a4a : undefined)
const outline = (o, e = 0, n = 10) => {
  const W = o.w / 2 + e, l = [[o.x - W, o.y - e], [o.x + W, o.y - e], [o.x + W, o.y + o.h]]
  if (o.arch) for (let i = 1; i < n; i++) l.push([o.x + W * cos((PI * i) / n), o.y + o.h + W * o.arch * sin((PI * i) / n)])
  else l[2][1] += e
  l.push([o.x - W, l[2][1]])
  return l
}
/**
 * Field on a flat wall (local XY plane facing +Z), x 0…len, y0…y1. holes: windows and doors [{ x, w, y, h, arch }].
 * sky: colour or 'gold', earth: colour of the ground on which figures stand, split: its height as a share of the field.
 */
export function field(g, len, y0, y1, holes = [], { mat = M.fresco, sky = 0x2f4a66, earth = 0x67744a, split = 0.2, z = 0.01, frame = FRAME, e = 0.045 } = {}) {
  if (g.level) return
  const doors = holes.filter((o) => o.y <= y0 + 0.05 && o.y + o.h > y0).sort((a, b) => a.x - b.x), wins = holes.filter((o) => o.y > y0 + 0.05 && o.y < y1 - 0.1)
  let x = 0
  const spans = []
  for (const d of doors) { const a = d.x - d.w / 2; if (a - x > 0.25) spans.push([x, a]); x = max(x, d.x + d.w / 2) }
  if (len - x > 0.25) spans.push([x, len])
  for (const [a, b] of spans) {
    const cut = wins.filter((o) => o.x - o.w / 2 - e > a + 0.02 && o.x + o.w / 2 + e < b - 0.02 && o.y + o.h + (o.w / 2 + e) * (o.arch ?? 0) < y1 - 0.02), r = [[a, y0], [b, y0], [b, y1], [a, y1]], h = (y1 - y0) * split
    if (sky === 'gold') g.use(M.goldmosaic); else g.use(mat, sky)
    g.shape(r, cut.map((o) => outline(o, e * 0.6)), (p, q) => [p, q, z])
    const c = new A.Painter(g, { mat, gold: gold(mat), lift: z + 0.001, step: 0.0008 })
    // Ground, lower where a window comes down into it.
    let p = a
    for (const o of [...cut.filter((o) => o.y - e < y0 + h).sort((q, s) => q.x - s.x), null]) {
      const q = o ? o.x - o.w / 2 - e : b
      if (q - p > 0.01) c.rect(p, y0, q - p, h, earth).line([[p, y0 + h], [q, y0 + h]], 0.012, A.shade(earth, 0.6))
      if (o) { p = o.x + o.w / 2 + e; if (o.y - e - y0 > 0.02) c.rect(q, y0, p - q, o.y - e - y0, earth) }
    }
    const box = (k) => [[a + k, y0 + k], [b - k, y0 + k], [b - k, y1 - k], [a + k, y1 - k]]
    c.line(box(e / 2), e, frame, { closed: true }).line(box(e + 0.008), 0.012, LINE, { closed: true })
    for (const o of cut) { c.line(outline(o, e * 0.5), e, frame, { closed: true }); c.line(outline(o, e + 0.008), 0.012, LINE, { closed: true }) }
  }
}
/** Four repeats of an ornament, 1 high and 3.8 long; long strips are put together from it. */
const RUN = 3.8, unit = (m, style, mat) => L.piece(m, `strip-${style}-${mat}`, { interior: true, plain: 0, shadow: false, far: 50 }, (g) => { const c = new A.Painter(g, { mat, gold: gold(mat), q: 0.6, lift: 0, step: 0.0008 }); A.border(c, RUN, 0, 1, style) })
/** Ornament strip along a wall. With m the repeats are shared. */
export const strip = (g, x0, x1, y, h, style = 'scroll', { m = null, mat = M.fresco, z = 0.01, ...o } = {}) => {
  if (m && !g.level && x1 - x0 > 2.4 * h) { const p = unit(m, style, mat), n = max(1, round((x1 - x0) / (RUN * h))), w = (x1 - x0) / n; for (let i = 0; i < n; i++) L.put(m, g, p, x0 + i * w, y, z, 0, { scale: [w / RUN, h, 1] }); return }
   if (!g.level && x1 - x0 > h) { const c = new A.Painter(g, { mat, gold: gold(mat), q: 0.6, lift: z, step: 0.0008 }); c.at(x0, 0, 1, () => A.border(c, x1 - x0, y, h, style, o)) } }
/** Painted hanging (podea) with folds along the foot of a wall. */
export function hanging(g, len, y0, y1, holes = [], { m = null, mat = M.fresco, cloth = 0xe5d9bd, mark = 0x9a3428, z = 0.01 } = {}) {
  if (g.level) return
  if (m) { // one cloth, shared
    const p = L.piece(m, `hanging-${cloth}-${mark}-${mat}`, { interior: true, plain: 0, shadow: false, far: 40 }, (q) => hanging(q, 0.9, 0, 1.5, [], { mat, cloth, mark, z: 0 })), n = max(1, round(len / 0.9)), w = len / n
    for (let i = 0; i < n; i++) if (!holes.some((o) => o.y < y0 + 0.1 && i * w < o.x + o.w / 2 && (i + 1) * w > o.x - o.w / 2)) L.put(m, g, p, i * w, y0, z, 0, { scale: [w / 0.9, (y1 - y0) / 1.5, 1] })
    return
  }
  const free = (a, b) => !holes.some((o) => o.y < y0 + 0.1 && a < o.x + o.w / 2 && b > o.x - o.w / 2), n = max(1, round(len / 0.9)), w = len / n, c = new A.Painter(g, { mat, gold: gold(mat), lift: z, step: 0.0008, q: 0.7 }), h = y1 - y0
  for (let i = 0; i < n; i++) {
    const a = i * w, b = a + w
    if (!free(a, b)) continue
    c.rect(a, y0, w, h, 0x4a3530)
    c.poly([[a, y1], [a, y0 + h * 0.1], [a + w * 0.25, y0 + h * 0.04], [a + w * 0.5, y0 + h * 0.02], [a + w * 0.75, y0 + h * 0.04], [b, y0 + h * 0.1], [b, y1], [a + w * 0.75, y1 - h * 0.05], [a + w * 0.5, y1 - h * 0.09], [a + w * 0.25, y1 - h * 0.05]], cloth)
    for (let k = 1; k < 6; k++) { const x = a + (k * w) / 6, q = 0.5 - k / 6; c.line([[x + q * 0.1, y1 - h * 0.07], [x + q * 0.03, y0 + h * 0.5], [x, y0 + h * 0.06]], 0.012, A.shade(cloth, 0.72), { taper: 0.6 }) }
    c.line([[a, y0 + h * 0.2], [a + w * 0.5, y0 + h * 0.13], [b, y0 + h * 0.2]], 0.03, mark, { smooth: 3 }).ring(a + w / 2, y0 + h * 0.5, w * 0.17, 0.016, mark, { n: 18 })
    c.at(a + w / 2, y0 + h * 0.5, 1, () => { for (let k = 0; k < 4; k++) c.line([[0, 0], [w * 0.12 * cos((k * PI) / 2), w * 0.12 * sin((k * PI) / 2)]], 0.018, mark) })
    for (const s of [a, b]) c.oval(s, y1 - 0.02, 0.022, 0.022, 0xc99a4a, { n: 8 })
  }
}
/** A sixteenth of an ornament ring on the inside of a cylinder of radius 1 round Y, 0.12 high: arches and rings are put together from it. */
const segment = (m, style, mat) => L.piece(m, `mural-${style}-${mat}`, { interior: true, plain: 0, shadow: false, far: 60 }, (g) => {
  const c = new A.Painter(g, { map: (u, v) => { const a = PI + PI / 16 - u; return [sin(a), v, cos(a)] }, edge: 0.13, q: 0.6, mat, gold: gold(mat), lift: 0.007, step: 0.0005 })
  A.border(c, PI / 8, 0, 0.12, style)
})
/** Ornament ring on the inside of a drum of radius r round Y, rising from y. half: only the half towards −Z (an apse). */
export function hoop(m, g, x, y, z, r, style = 'rosette', { mat = M.fresco, half = false, h = 1 } = {}) {
  const p = segment(m, style, mat), n = half ? 8 : 16
  for (let i = 0; i < n; i++) L.put(m, g, p, x, y, z, half ? ((i + 0.5) / 8 - 0.5) * PI : ((i + 0.5) / 16) * TAU, { scale: [r, r * h, r] })
}
/** Ornament on the underside of a round arch or vault of radius r round the Z axis through x, y; it covers z … z + 0.12 r h. */
export const arc = (m, g, x, y, z, r, style = 'rosette', { mat = M.fresco, h = 1 } = {}) => g.at(x, y, z, 0, () => hoop(m, g, 0, 0, 0, r, style, { mat, half: true, h }), { pitch: PI / 2 })
/** One figure 1 m high without frame or ground, for standing on a field. */
export const figure = (m, kind, i = 0, mat = M.fresco) => L.piece(m, `mural-${kind}-${i % (LOOKS[kind]?.length ?? 1)}-${mat}`, { interior: true, plain: 0, shadow: false, far: 45 }, (g) => {
  const c = new A.Painter(g, { q: 0.5, mat, gold: gold(mat), lift: 0.004, step: 0.0008 }), o = LOOKS[kind]?.[i % LOOKS[kind].length] ?? {}
  A.saint(c, { kind, ground: 0, ...o })
})
const LOOKS = {
  bishop: [{ age: 0.85, beard: 'long', mantle: 0xd9cfc0, name: 'ΒΑCΙΛΕΙΟC', ink: 0x2a1c14 }, { age: 0.5, beard: 'round', mantle: 0x8b5a4a, name: 'ΝΙΚΟΛΑΟC' }, { age: 0.2, beard: 'short', mantle: 0xb9a27c, name: 'ΙΩΑΝΝΗC' }],
  apostle: [{ beard: 'round', mantle: 0xb5654a, tunic: 0x8fa7ba, name: 'ΠΑΥΛΟC' }, { age: 0.9, beard: 'round', mantle: 0xc9a867, tunic: 0x7f95a8, name: 'ΠΕΤΡΟC', book: false }, { beard: 'none', mantle: 0x7d8f63, tunic: 0xd8c9ae, name: 'ΘΩΜΑC', book: false }],
  warrior: [{ mantle: 0x9b3a35, tunic: 0x56708a, name: 'ΘΕΟΔΩΡΟC' }, { mantle: 0x3f6b5a, tunic: 0x9a7d4c, beard: 'none', name: 'ΓΕΩΡΓΙΟC' }],
  monk: [{ age: 0.7, beard: 'long', mantle: 0x5c4532, name: 'ΑΝΤΩΝΙΟC' }, { age: 1, beard: 'long', name: 'ΕΥΘΥΜΙΟC' }],
  angel: [{ tunic: 0xd9d6cc, mantle: 0x9fb4c0, name: '' }, { tunic: 0xd8c08a, mantle: 0x9b5a4a, name: '' }],
  emperor: [{ beard: 'short', name: 'ΚΩΝCΤΑΝΤΙΝΟC' }], virgin: [{ mantle: 0x3b2540 }], mother: [{ mantle: 0x3b2540 }],
}
/** A row of figures standing on fields: free spans between the holes are filled at about `pitch` metres, H high, feet at y. */
export function row(m, g, len, y, H, holes, kinds, { mat = M.fresco, first = 0, pitch = H * 0.52, z = 0.016 } = {}) {
  if (g.level) return first
  const cuts = holes.map((o) => [o.x - o.w / 2 - 0.05, o.x + o.w / 2 + 0.05]).sort((a, b) => a[0] - b[0])
  let x = 0, k = first
  for (const [a, b] of [...cuts, [len, len]]) {
    const w = a - x, n = Math.floor((w - 0.06) / pitch + 0.12)
    for (let i = 0; i < n; i++) { const q = kinds[k % kinds.length]; L.put(m, g, figure(m, q, (k / kinds.length) | 0, mat), x + ((i + 0.5) * w) / n, y, z, 0, { scale: [H, H, H] }); k++ }
    x = max(x, b)
  }
  return k
}

const STONES = [[0xd9c7a6, 0xc2ab87], [0xb7bfa9, 0x93a28c], [0xc9a291, 0xad7a6a], [0xd2b67c, 0xb8955a]]
/**
 * Decoration without figures, as churches had it from the iconoclast time: painted slabs of coloured marble between red frames, with a lozenge,
 * a disc or a cross in the middle. Fills the wall between the holes [{ x, w, y, h, arch }] in panels about w wide.
 */
export function panels(g, len, y0, y1, holes = [], { mat = M.fresco, w = 1.5, z = 0.01, first = 0, motifs = ['lozenge', 'disc', 'vein', 'cross'] } = {}) {
  if (g.level) return first
  const cuts = holes.filter((o) => o.y < y1 && o.y + o.h + (o.w / 2) * (o.arch ?? 0) > y0).map((o) => [o.x - o.w / 2 - 0.12, o.x + o.w / 2 + 0.12]).sort((a, b) => a[0] - b[0])
  let x = 0, k = first
  for (const [a, b] of [...cuts, [len, len]]) {
    const s = a - x, n = max(1, round(s / w)), q = s / n
    if (s > 0.45) for (let i = 0; i < n; i++, k++) {
      const c = new A.Painter(g, { mat, gold: gold(mat), lift: z, step: 0.0008, q: 0.6 }), l = x + i * q, h = y1 - y0, W = q - 0.05, X = l + 0.025, cx = l + q / 2, cy = y0 + h / 2, R = min(W, h) / 2 - 0.13
      const [f, d] = STONES[(k * 5 + (k >> 2)) % 4], [f2, d2] = STONES[(k * 5 + (k >> 2) + 1 + (k % 2)) % 4], kind = q < 0.75 ? 'vein' : motifs[k % motifs.length]
      c.rect(X, y0, W, h, f)
      const box = (e) => [[X + e, y0 + e], [X + W - e, y0 + e], [X + W - e, y1 - e], [X + e, y1 - e]]
      const nv = kind === 'vein' ? 4 : 3
      for (let j = 0; j < nv; j++) { const t = y0 + 0.1 + ((j + 0.5) * (h - 0.2)) / nv, m2 = X + W / 2, up = min(0.3, h * 0.14); if (kind === 'vein' || abs(t - cy) > R * 0.9) c.line([[X + 0.08, t + up], [X + W * 0.27, t + up * 0.35], [m2, t], [X + W * 0.73, t + up * 0.35], [X + W - 0.08, t + up]].map(([a2, b2]) => [a2, min(b2, y1 - 0.08)]), 0.03, d, { taper: 0.5 }) }
      if (kind === 'lozenge') c.poly([[cx - R, cy], [cx, cy - R], [cx + R, cy], [cx, cy + R]], FRAME).poly([[cx - R * 0.88, cy], [cx, cy - R * 0.88], [cx + R * 0.88, cy], [cx, cy + R * 0.88]], f2).oval(cx, cy, R * 0.3, R * 0.3, d2, { n: 14 })
      if (kind === 'disc') c.oval(cx, cy, R, R, FRAME, { n: 34 }).oval(cx, cy, R * 0.9, R * 0.9, f2, { n: 34 }).oval(cx, cy, R * 0.4, R * 0.4, d2, { n: 22 }).oval(cx, cy, R * 0.32, R * 0.32, f, { n: 22 })
      if (kind === 'cross') { c.oval(cx, cy, R, R, FRAME, { n: 34 }).oval(cx, cy, R * 0.92, R * 0.92, 0x35557f, { n: 34 }); c.at(cx, cy - R * 0.92, R * 1.6, () => A.steppedCross(c, { steps: false, fill: 'gold', w: 0.02 })) }
      c.line(box(0.02), 0.04, FRAME, { closed: true }).line(box(0.05), 0.011, LINE, { closed: true })
    }
    x = max(x, b)
  }
  return k
}
/** Coat of plaster on a wall from y0 to y1, cut round doors and windows [{ x, w, y, h, arch }]. */
export function coat(g, len, y0, y1, holes = [], { mat = M.plaster, tint = 0xe8dcc6, z = 0.006 } = {}) {
  if (g.level === 2) return
  const pts = [[0, y0]]
  for (const o of holes.filter((o) => o.y <= y0 + 0.05).sort((a, b) => a.x - b.x)) pts.push([o.x - o.w / 2, y0], ...(o.arch ? Array.from({ length: 11 }, (_, i) => [o.x - (o.w / 2) * cos((i / 10) * PI), o.y + o.h + (o.w / 2) * o.arch * sin((i / 10) * PI)]) : [[o.x - o.w / 2, o.y + o.h], [o.x + o.w / 2, o.y + o.h]]), [o.x + o.w / 2, y0])
  const solid = g.solid
  g.solid = false
  g.use(mat, tint).shape([...pts, [len, y0], [len, y1], [0, y1]], holes.filter((o) => o.y > y0 + 0.05).map((o) => outline(o, 0.02)), (p, q) => [p, q, z])
  g.solid = solid
}
/** Painted dado in faded earth colours along a plastered wall, with an ornament strip above. holes: doors. */
export function dado(g, len, holes = [], { m = null, y = 0.14, h = 1.6, w = 3.2, first = 0, style = 'scroll', earths = [0x9a5a48, 0x8d8a74, 0xb8986a] } = {}) {
  if (g.level) return
  let x = 0, k = first
  for (const [a, b] of [...holes.map((o) => [o.x - o.w / 2 - 0.08, o.x + o.w / 2 + 0.08]).sort((p, q) => p[0] - q[0]), [len, len]]) {
    const s = a - x, n = max(1, round(s / w))
    if (s > 0.4) { for (let i = 0; i < n; i++, k++) g.at(x + (i * s) / n, 0, 0, 0, () => field(g, s / n, y, y + h, [], { sky: earths[(k * 5) % earths.length], earth: 0x4a2c26, split: 0.13 })); g.at(x, 0, 0, 0, () => strip(g, 0, s, y + h + 0.1, 0.28, style, { m })) }
    x = max(x, b)
  }
}
