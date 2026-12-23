// Puts a house together from a short description. The front faces +Z along z = 0, the house lies behind it (z < 0),
// x = 0 is the middle of the front, y = 0 the ground floor. Walls go 3 m into the ground so that slopes are no problem.
import { M, materials } from '../../kit/materials.js'
import { PI, abs, clamp, cos, floor, hypot, lerp, max, min, random, round, sin } from '../../kit/geom.js'
import * as F from './parts.js'
import { bend, dress, marks, pipe, relax, settling, smokeHole, split, tuft } from './age.js'

const names = materials.map((m) => m.name)
const hash = (s) => [...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7)
const FOOT = 3
export const WALL = 0.45 // thickness of the walls of rooms that can be entered

/** Wall finishes. Plaster is near white and takes the colour of the instance; where it has fallen off is up to the shader (houseWear in archmat.js). */
export const skins = {
  lime: { mat: M.plasterWorn, peel: 0 },
  limeold: { mat: M.plasterWorn, tint: 0xf8f2e8, peel: 0 },
  limestone: { mat: M.plasterWorn, tint: 0xf4efe6, peel: 0 },
  fresh: { mat: M.plaster, peel: 0 },
  worn: { mat: M.plasterWorn, peel: 0 },
  brick: { mat: M.brick, peel: 0 },
  rubble: { mat: M.rubble, peel: 0 },
  bands: { mat: M.bands, peel: 0 },
  ashlar: { mat: M.ashlar, tint: 0xf4ebdc, peel: 0 },
  planks: { mat: M.planks, tint: 0xa8937c, peel: 0 },
}

// ------------------------------------------------------------------ facade patterns

const T = {
  w: { see: true, w: 0.7, h: 0.92, sill: 1.08, fill: (g, l, o, s) => F.windowFill(g, l, o, { kind: 'shutters', tint: s.paint }) },
  W: { see: true, w: 0.95, h: 1.25, sill: 0.92, fill: (g, l, o, s) => F.windowFill(g, l, o, { kind: 'shutters', tint: s.paint, frame: s.frame }) },
  c: { w: 0.8, h: 1.05, sill: 1, fill: (g, l, o, s) => F.windowFill(g, l, o, { kind: 'closed', tint: s.paint }) },
  a: { see: true, w: 0.78, h: 0.9, sill: 1.05, arch: 1, fill: (g, l, o, s) => F.windowFill(g, l, o, { kind: ['closed', 'lattice', 'shutters'][floor(o.v * 3)], tint: s.paint, brick: 0.2 }) },
  l: { see: true, w: 0.85, h: 1.05, sill: 1, fill: (g, l, o, s) => F.windowFill(g, l, o, { kind: 'lattice', tint: s.wood }) },
  r: { see: true, w: 0.9, h: 1.15, sill: 0.95, fill: (g, l, o, s) => F.windowFill(g, l, o, { kind: 'reed', tint: s.wood }) },
  g: { w: 0.85, h: 1.15, sill: 0.95, arch: 1, fill: (g, l, o) => F.windowFill(g, l, o, { kind: 'glass', brick: 0.2, frame: 'stone' }) },
  i: { see: true, w: 0.62, h: 0.62, sill: 1.55, fill: (g, l, o) => F.windowFill(g, l, o, { kind: 'bars', frame: 'timber', sill: false }) },
  o: { see: true, w: 0.32, h: 0.42, sill: 1.75, fill: (g, l, o) => F.windowFill(g, l, o, { kind: 'bare', frame: 'none', sill: false }) },
  b: { see: true, w: 1.55, h: 1.5, sill: 0.9, fill: (g, l, o) => F.biforium(g, l, o) },
  D: { w: 1.02, h: 2.02, sill: 0, door: true, fill: (g, l, o, s) => F.doorFill(g, l, o, { tint: s.door }) },
  d: { w: 0.9, h: 1.9, sill: 0, door: true, fill: (g, l, o, s) => F.doorFill(g, l, o, { tint: s.door, style: 'timber' }) },
  A: { w: 1.15, h: 1.75, sill: 0, arch: 1, door: true, fill: (g, l, o, s) => F.doorFill(g, l, o, { tint: s.door }) },
  H: { w: 1.05, h: 2.02, sill: 0, door: true, fill: (g, l, o, s) => F.doorFill(g, l, o, { tint: s.door, hood: true }) },
  G: { w: 2.3, h: 2.35, sill: 0, arch: 0.55, door: true, fill: (g, l, o, s) => F.doorFill(g, l, o, { tint: s.door, step: 0 }) },
  P: { w: 2.2, h: 2.4, sill: 0, door: true, fill: (g, l, o, s) => F.doorFill(g, l, o, { tint: s.door, style: 'gate', step: 0 }) },
  S: { w: 2.5, h: 2.15, sill: 0, deep: 1.5, raw: [M.plaster, 0x9b8a74, 0.85, 0.42], room: [M.plaster, 0x7d6c58, 0.8, 0.3], fill: shop },
  T: { w: 2.3, h: 2.15, sill: 0, fill: shopShut },
  O: { w: 1.1, h: 2.1, sill: 0, door: true, fill: (g, l, o, s) => F.doorFill(g, l, o, { tint: s.door, swing: 1.5 }) },
  Q: { w: 2.3, h: 2.35, sill: 0, arch: 0.55, door: true, fill: (g, l, o, s) => F.doorFill(g, l, o, { tint: s.door, swing: 1.5, step: 0 }) },
  B: { w: 0.95, h: 1.95, sill: 0.04, fill: (g, l, o, s) => (F.doorFill(g, l, o, { tint: s.door, style: 'timber', step: 0 }), F.balcony(g, l, o.x, 0, o.v < 0.5 ? 2.1 : 2.9, 0.85, { rail: ['bars', 'cross', 'boards'][floor(o.v * 2.99)], tint: s.wood, cloth: o.v > 0.45 ? s.cloth : null, roof: o.v > 0.7 ? 2.55 : 0 })) },
  E: { w: 2.1, h: 0, sill: 0, none: true, fill: bay },
}
/** Pattern string → openings along a wall of length len with floor-to-floor height H. */
function openings(pattern, len, H, rnd, y = 0) {
  const list = pattern.split(/\s+/).filter(Boolean).map((k) => (k === '.' ? { k, w: 0.5, gap: true } : { k, ...T[k] }))
  if (!list.length) return []
  const used = list.reduce((s, o) => s + o.w, 0)
  let gap = (len - used) / (list.length + 1)
  if (gap < 0.12) {
    const q = (len - 0.2 * (list.length + 1)) / used
    for (const o of list) o.w *= q
    gap = 0.2
  }
  let x = 0
  const out = []
  for (const o of list) {
    const e = gap * (1 + (rnd() - 0.5) * 0.3)
    x += e + o.w / 2
    const v = rnd()
    if (!o.gap) {
      const h = min(o.h, H - o.sill - 0.42 - (o.arch ? (o.w / 2) * o.arch : 0))
      const lift = o.door || !o.sill ? 0 : (rnd() - 0.5) * 0.12
      out.push({ ...o, x: clamp(x, o.w / 2 + 0.1, len - o.w / 2 - 0.1), h, y: y + (o.door ? 0 : o.sill * min(1, H / 2.8)) + lift, v })
    }
    x += o.w / 2 + (gap - e)
  }
  return out
}

// ------------------------------------------------------------------ shops and bays

const STUFF = [0x9a5f4c, 0xd5c7a6, 0x74838f, 0xb0935c, 0x838765, 0xe0d8c6, 0x7a4b45]
const SOLD = ['apple', 'cherry', 'onion', 'fig', 'quince', 'pear', 'olive', 'walnut', 'lentils']
function goods(g, level, x, y, z, w, v, back = false) {
  // A shelf or counter with things on it.
  const r = g.rand, n = floor(w / 0.24), kind = floor(v * 4)
  if (level) {
    // From across the street a row of dark and light lumps
    for (let i = 0; i < 2; i++) { const a = x - w / 2 + (i * w) / 2 + 0.03, b = a + w / 2 - 0.1, h = y + 0.1 + r() * 0.06, c = [0xb98467, 0xb98a58, 0x9a8a78, 0x7d6a45][kind]; g.use(kind === 2 ? M.cloth : M.plaster, c, 0.75 + r() * 0.3, 0.7).quad([a, y, z + 0.1], [b, y, z + 0.1], [b, h, z + 0.05], [a, h, z + 0.05]).quad([a, h, z + 0.05], [b, h, z + 0.05], [b, h, z - 0.12], [a, h, z - 0.12]) }
    return
  }
  for (let i = 0; i < n; i++) {
    if (r() < 0.18) continue
    const px = x - w / 2 + (i + 0.5) * (w / n)
    if (kind === 0) F.pot(g, 0, px, y, z + (r() - 0.5) * 0.08, 0.055 + r() * 0.065, { plant: false, tint: r() < 0.3 ? 0x9fae8c : 0xd89a76 })
    else if (kind === 1) F.loaf(g, px, y, z + (r() - 0.5) * 0.08, 0.085 + r() * 0.03)
    else if (kind === 2) i % 3 === 2 ? F.bolt(g, [px, y + 0.06, z - 0.16], [px, y + 0.06, z + 0.13], 0.06, r.pick(STUFF)) : F.folded(g, px, y, z, w / n - 0.02, 0.27, 2 + floor(r() * 4), STUFF)
    else {
      g.use(M.reed, 0xd9c08c, 0.8 + r() * 0.25).lathe([[0.085, 0], [0.12, 0.1], [0.125, 0.115], [0.112, 0.115], [0.1, 0.07]], { x: px, y, z, seg: 10, crease: 0.9 })
      F.heap(g, px, y + 0.085, z, 0.108, r.pick(SOLD), back ? 9 : 16, back)
    }
  }
}
const r2 = (i) => (i * 0.618) % 1
function shop(g, level, o, s) {
  const { x, w, h, v, y } = o, X = w / 2
  if (level >= 2) {
    g.use(M.plaster, 0x3a2e24, 1.2).quad([x - X, y, 0.03], [x + X, y, 0.03], [x + X, y + h, 0.03], [x - X, y + h, 0.03])
    g.use(M.planks, s.wood).quad([x - X, y + h - 0.25, 0.9], [x + X, y + h - 0.25, 0.9], [x + X, y + h + 0.1, 0.03], [x - X, y + h + 0.1, 0.03])
    return
  }
  g.at(x, y, 0, () => {
    // Floor, lintel, counter with a way in on one side
    const e = v < 0.5 ? -1 : 1, cw = w - 0.95, cx = -e * 0.475
    g.use(M.limestone, 0xcabda9, 0.8).quad([-X, 0.02, 0.1], [X, 0.02, 0.1], [X, 0.02, -1.5], [-X, 0.02, -1.5])
    g.use(M.timber, F.BEAM[2])
    F.beam(g, [-X - 0.25, h + 0.13, 0], [X + 0.25, h + 0.13, 0], 0.24, 0.26)
    for (const q of [-1, 1]) g.use(M.limestone, 0xe3d7c4).box(q * (X + 0.02), 0, 0, 0.22, h, 0.16, { bevel: level ? 0 : 0.015, skip: 'back bottom' })
    g.use(M.rubble, 0xf2e6d6).box(cx, -0.3, -0.12, cw, 1.08, 0.34, { skip: 'bottom' })
    F.decking(g, cx - cw / 2, cx + cw / 2, -0.36, 0.16, 0.84, 0.06, { level, along: 'x', w: 0.17, tint: s.wood })
    goods(g, level, cx, 0.84, -0.06, cw - 0.2, (v * 7) % 1)
    if (!level) {
      for (const [k, yy] of [[0, 1.15], [1, 1.6]]) {
        g.use(M.planks, 0xa08c76, 0.8, 0.5)
        F.beam(g, [-X + 0.05, yy, -1.32], [X - 0.05, yy, -1.32], 0.3, 0.035, { ends: false })
        goods(g, 0, 0, yy + 0.02, -1.34, w - 0.3, (v * 5 + k * 0.31) % 1, true)
      }
      // The boards that close the shop at night are lifted out and lean inside against the side wall, some of them already in use elsewhere
      for (let i = 0; i < 2 + floor(v * 2.9); i++) g.at(e * (X - 0.12 - i * 0.045), 0.02, -0.5 - i * 0.06, PI / 2, () => (g.use(M.planks, s.paint, 0.82 + r2(i) * 0.2), F.board(g, 0, 0, 0, 0.42, h - 0.08, 0.03, 'bottom')), { roll: 0 })
    }
    // Flap raised as an awning, or a cloth on poles
    const D = 0.95 + v * 0.35
    if (v < 0.55) {
      g.at(0, h + 0.02, 0.1, () => {
        const a = 0.12
        if (level) g.use(M.planks, s.wood).quad([-X, a, D], [X, a, D], [X, 0, 0], [-X, 0, 0]).quad([X, a, D], [-X, a, D], [-X, 0, 0], [X, 0, 0])
        else for (let i = 0; i < 5; i++) g.use(M.planks, s.wood, 0.8 + g.rand() * 0.3), F.beam(g, [-X, a * (i + 0.5) / 5, ((i + 0.5) * D) / 5], [X, a * (i + 0.5) / 5, ((i + 0.5) * D) / 5], D / 5 - 0.012, 0.028)
        g.use(M.timber, F.BEAM[0])
        for (const q of [-1, 1]) F.beam(g, [q * (X - 0.15), a - 0.02, D - 0.1], [q * (X - 0.12), -0.95, 0], 0.045, 0.045)
      })
    } else {
      F.canopy(g, level, -X - 0.15, X + 0.15, [h + 0.28, 0.05], [h - 0.2, D + 0.38], s.cloth, v)
      g.use(M.timber, F.BEAM[0])
      for (const q of [-1, 1]) F.beam(g, [q * (X + 0.1), h - 0.25, D + 0.38], [q * (X + 0.1), h - 0.55, 0], 0.045, 0.045)
      F.beam(g, [-X - 0.2, h - 0.235, D + 0.38], [X + 0.2, h - 0.235, D + 0.38], 0.045, 0.045)
    }
  })
}
function shopShut(g, level, o, s) {
  const { x, w, h, y } = o, X = w / 2
  if (level >= 2) return void g.use(M.planks, s.paint, 0.75).quad([x - X, y, 0.03], [x + X, y, 0.03], [x + X, y + h, 0.03], [x - X, y + h, 0.03])
  g.at(x, y, 0, () => {
    g.use(M.timber, F.BEAM[2])
    F.beam(g, [-X - 0.25, h + 0.12, 0], [X + 0.25, h + 0.12, 0], 0.22, 0.24)
    g.use(M.limestone, 0xd6cab6).box(0, -1.05, 0.05, w + 0.3, 1.1, 0.36, { bevel: level ? 0 : 0.02, skip: 'back bottom' })
    const n = 4, q = w / n
    for (let i = 0; i < n; i++) g.at(-X + (i + (i % 2 ? 1 : 0)) * q, 0.05, -0.09, (i % 2 ? -1 : 1) * -0.1, () => {
      const c = ((i % 2 ? -1 : 1) * q) / 2
      if (level) return g.use(M.planks, s.paint, 0.9).quad([c - q / 2, 0, 0.02], [c + q / 2, 0, 0.02], [c + q / 2, h - 0.05, 0.02], [c - q / 2, h - 0.05, 0.02])
      for (let k = 0; k < 3; k++) g.use(M.planks, s.paint, 0.8 + g.rand() * 0.3), F.board(g, c - q / 2 + ((k + 0.5) * q) / 3, 0, 0, q / 3 - 0.008, h - 0.06, 0.03, 'back bottom')
      for (const k of [0.2, 0.75]) g.use(M.iron, 0x8a7c70), F.beam(g, [c - q * 0.45, h * k, 0.04], [c + q * 0.45, h * k, 0.04], 0.012, 0.05, { ends: false, skip: 'l' })
    })
  })
}
/** Closed timber bay on struts with latticed windows (the "solarion" that the building laws keep complaining about). */
function bay(g, level, o, s) {
  const { x, w, v } = o, H = 2.25, d = 0.72, X = w / 2, y = 0.12
  g.at(x, y, 0, () => {
    if (level >= 2) {
      g.use(M.planks, s.wood, 0.85).box(0, 0, d / 2, w, H, d, { skip: level > 2 ? 'back' : 'back' })
      if (level === 2) g.use(M.plaster, 0x2b221b).quad([-X + 0.2, 0.95, d + 0.03], [X - 0.2, 0.95, d + 0.03], [X - 0.2, 1.8, d + 0.03], [-X + 0.2, 1.8, d + 0.03])
      return
    }
    const front = [{ x: X * 0.5, y: 0.95, w: X * 0.78, h: 0.88 }, { x: X * 1.5, y: 0.95, w: X * 0.78, h: 0.88 }], side = [{ x: d / 2, y: 0.95, w: d * 0.6, h: 0.88 }]
    const wall = (L, open) => {
      if (level) F.facade(g, 1, L, 0, H, open, { mat: M.planks, tint: s.wood }, { reveal: 0.1 })
      else {
        // Boards below and above, windows framed between posts
        const n = round(L / 0.19), q = L / n
        for (let i = 0; i < n; i++) {
          g.use(M.planks, s.wood, 0.78 + g.rand() * 0.3)
          F.board(g, (i + 0.5) * q, 0, -0.03, q - 0.008, 0.95, 0.03 + g.rand() * 0.006, 'back bottom')
          F.board(g, (i + 0.5) * q, 1.83, -0.03, q - 0.008, H - 1.83, 0.03 + g.rand() * 0.006, 'back bottom')
        }
        F.inside(g).quad([0, 0.9, -0.16], [L, 0.9, -0.16], [L, 1.88, -0.16], [0, 1.88, -0.16])
        g.use(M.timber, s.wood)
        for (const h of [0.93, 1.86]) F.beam(g, [0, h, 0.01], [L, h, 0.01], 0.07, 0.08)
        for (const p of [0.04, ...open.flatMap((q) => [q.x - q.w / 2 - 0.03, q.x + q.w / 2 + 0.03]), L - 0.04]) F.board(g, p, 0, -0.02, 0.075, H, 0.05, 'back bottom')
      }
      for (const q of open) F.windowFill(g, level, q, { kind: 'lattice', tint: s.wood, frame: 'none', sill: false })
    }
    g.at(-X, 0, d, 0, () => wall(w, front))
    g.at(X, 0, d, PI / 2, () => wall(d, side))
    g.at(-X, 0, 0, -PI / 2, () => wall(d, side))
    F.jetty(g, level, -X, X, 0, d, 0, { struts: true })
    F.pantiles(g, [-X - 0.15, H - 0.16, d + 0.25], [X + 0.15, H - 0.16, d + 0.25], [X + 0.15, H + 0.24, 0], [-X - 0.15, H + 0.24, 0], { level })
    F.eaves(g, -X - 0.15, X + 0.15, H + 0.22, 0, d + 0.25, 0.38, level)
  })
}

// ------------------------------------------------------------------ roofs

const PITCH = 0.38
/** Roof over x0..x1, z0..z1 (z1 = street side) with walls ending at y. Returns the ridge height. Gable walls are drawn by block(). */
function roofOver(g, level, r, x0, x1, z0, z1, y, party) {
  const p = r.pitch ?? PITCH, of = r.over ?? 0.42, ob = 0.3, sl = party[0] ? 0 : 0.18, sr = party[1] ? 0 : 0.18, t = 0.05, Y = y + t
  const X0 = x0 - sl, X1 = x1 + sr, top = r.kind.startsWith('shed'), tile = (...q) => F.pantiles(g, ...q, { level, top, under: false }), rear = (...q) => F.pantiles(g, ...q, { level, lite: true, top, under: false })
  const verge = (a, b) => {
    // Raw edge of the tiles at a gable: mortar and a board.
    if (level > 1) return
    g.use(M.timber, 0xb39c84, 0.85)
    F.beam(g, [a[0], a[1] - 0.09, a[2]], [b[0], b[1] - 0.09, b[2]], 0.05, 0.16, { ends: !level, skip: level ? 't' : '' })
  }
  if (r.kind === 'gx') {
    const zm = (z0 + z1) / 2, H = Y + p * (z1 - zm)
    const A = [X0, Y - p * of, z1 + of], B = [X1, Y - p * of, z1 + of], C = [X1, H, zm], D = [X0, H, zm]
    const E = [X1, Y - p * ob, z0 - ob], K = [X0, Y - p * ob, z0 - ob]
    tile(A, B, C, D)
    rear(E, K, D, C)
    F.ridge(g, D, C, level)
    for (const [a, b, c] of [[A, D, K], [B, C, E]]) verge(a, b), verge(b, c)
    F.eaves(g, X0, X1, y, z1, of, p * of, level)
    g.at(0, 0, 0, PI, () => F.eaves(g, -X1, -X0, y, -z0, ob, p * ob, level ? level : 1))
    return H
  }
  if (r.kind === 'gz') {
    const xm = (x0 + x1) / 2, H = Y + p * (x1 - xm), os = party[0] || party[1] ? 0.04 : 0.3, F1 = z1 + of * 0.7, B1 = z0 - 0.15
    const A = [x1 + os, Y - p * os, F1], B = [x1 + os, Y - p * os, B1], C = [xm, H, B1], D = [xm, H, F1], E = [x0 - os, Y - p * os, F1], K = [x0 - os, Y - p * os, B1]
    tile(A, B, C, D)
    tile(K, E, D, C)
    F.ridge(g, C, D, level)
    verge(A, D), verge(D, E), verge(B, C), verge(C, K)
    if (level < 2) {
      g.use(M.planks, 0x94826e, 0.85, 0.55)
      g.quad([xm, H - 0.1, z1 - 0.02], [x1 + os, Y - p * os - 0.1, z1 - 0.02], [x1 + os, Y - p * os - 0.1, F1], [xm, H - 0.1, F1])
      g.quad([x0 - os, Y - p * os - 0.1, z1 - 0.02], [xm, H - 0.1, z1 - 0.02], [xm, H - 0.1, F1], [x0 - os, Y - p * os - 0.1, F1])
      if (os > 0.1) for (const [q, a] of [[x1, PI / 2], [-x0, -PI / 2]]) g.at(0, 0, 0, a, () => F.eaves(g, a > 0 ? -z1 : z0, a > 0 ? -z0 : z1, y, q, os, p * os, level))
    }
    return H
  }
  if (r.kind === 'hip') {
    const o = 0.38, W = x1 - x0, D0 = z1 - z0, run = min(W, D0) / 2, H = Y + p * run, e = Y - p * o
    const a = [x0 - o, e, z1 + o], b = [x1 + o, e, z1 + o], c = [x1 + o, e, z0 - o], d = [x0 - o, e, z0 - o]
    const along = W >= D0, R = along ? [[x0 + run, H, (z0 + z1) / 2], [x1 - run, H, (z0 + z1) / 2]] : [[(x0 + x1) / 2, H, z1 - run], [(x0 + x1) / 2, H, z0 + run]]
    if (along) tile(a, b, R[1], R[0]), tile(b, c, R[1], R[1]), rear(c, d, R[0], R[1]), tile(d, a, R[0], R[0])
    else tile(a, b, R[0], R[0]), tile(b, c, R[1], R[0]), rear(c, d, R[1], R[1]), tile(d, a, R[0], R[1])
    for (const [q, w] of along ? [[a, R[0]], [d, R[0]], [b, R[1]], [c, R[1]]] : [[a, R[0]], [b, R[0]], [c, R[1]], [d, R[1]]]) F.ridge(g, q, w, level, 0.1)
    if (hypot(R[0][0] - R[1][0], R[0][2] - R[1][2]) > 0.1) F.ridge(g, R[0], R[1], level)
    if (level < 2) {
      F.eaves(g, x0 - o, x1 + o, y, z1, o, p * o, level)
      g.at(0, 0, 0, PI, () => F.eaves(g, -x1 - o, -x0 + o, y, -z0, o, p * o, max(level, 1)))
      g.at(0, 0, 0, PI / 2, () => F.eaves(g, -z1 - o, -z0 + o, y, x1, o, p * o, level))
      g.at(0, 0, 0, -PI / 2, () => F.eaves(g, z0 - o, z1 + o, y, -x0, o, p * o, level))
    }
    return H
  }
  if (r.kind === 'shed' || r.kind === 'shedback') {
    const q = r.pitch ?? 0.3, back = r.kind === 'shedback'
    const [za, zb] = back ? [z0, z1] : [z1, z0], s = back ? -1 : 1, over = back ? ob : of, H = Y + q * abs(z1 - z0)
    const A = [X0, Y - q * over, za + s * over], B = [X1, Y - q * over, za + s * over], C = [X1, H + q * 0.12, zb - s * 0.12], D = [X0, H + q * 0.12, zb - s * 0.12]
    if (back) rear(B, A, D, C)
    else tile(A, B, C, D)
    verge(A, D), verge(B, C)
    if (back) g.at(0, 0, 0, PI, () => F.eaves(g, -X1, -X0, y, -z0, ob, q * ob, max(level, 1)))
    else F.eaves(g, X0, X1, y, z1, of, q * of, level)
    return H
  }
  return Y
}
/** Flat roof with parapet: floor at y, walls carried up by h. */
function terrace(g, level, x0, x1, z0, z1, y, h, skin) {
  const W = x1 - x0, D = z1 - z0, t = 0.24, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
  g.use(M.opusfloor, 0xd9cbb6).quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0])
  if (level > 2) return
  g.use(skin.mat, skin.tint ?? 0xffffff, 0.97)
  g.quad([x1, y, z1 - t], [x0, y, z1 - t], [x0, y + h, z1 - t], [x1, y + h, z1 - t])
  g.quad([x0, y, z0 + t], [x1, y, z0 + t], [x1, y + h, z0 + t], [x0, y + h, z0 + t])
  g.quad([x0 + t, y, z1], [x0 + t, y, z0], [x0 + t, y + h, z0], [x0 + t, y + h, z1])
  g.quad([x1 - t, y, z0], [x1 - t, y, z1], [x1 - t, y + h, z1], [x1 - t, y + h, z0])
  g.use(M.limestone, 0xdacdb9)
  const c = level ? {} : { bevel: 0.015 }, k = level > 1 ? 'bottom left right front back' : 'bottom'
  g.box(cx, y + h, z1 - t / 2, W + 0.08, 0.07, t + 0.1, { ...c, skip: k }).box(cx, y + h, z0 + t / 2, W + 0.08, 0.07, t + 0.1, { ...c, skip: k })
  g.box(x0 + t / 2, y + h, cz, t + 0.1, 0.07, D - t * 2, { ...c, skip: k }).box(x1 - t / 2, y + h, cz, t + 0.1, 0.07, D - t * 2, { ...c, skip: k })
}

// ------------------------------------------------------------------ blocks

/**
 * One building volume. b = { x, z, w, d, floors: [{ h, jut, front, back, left, right, skin }], roof: { kind, pitch, over, parapet }, party: [l, r], cornice }.
 * x = centre, z = front line. Styles s: paint, wood, door, cloth, frame.
 */
export function block(g, level, b, s) {
  const { x = 0, z = 0, w, d, party = [false, false], cornice = 'rafters', yaw = 0 } = b
  g.at(x, 0, z, yaw, () => {
    const x0 = -w / 2, x1 = w / 2, z0 = -d
    const total = b.floors.reduce((a, f) => a + f.h, 0)
    let y = 0, zf = 0
    if (level >= 3) {
      // Skyline: plain volumes in average colours.
      const jut = b.floors.reduce((a, f) => a + (f.jut ?? 0), 0), skin = b.floors[b.floors.length - 1].skin, k = 0.93
      const flat = b.roof.kind === 'flat', H = total + (flat ? b.roof.parapet ?? 0.8 : 0)
      g.use(skin.mat, skin.tint ?? 0xffffff, k, 0.9)
      const top = gableLine(b.roof, x0, x1, z0, jut, H)
      const side = { ...skin, tint: shade(skin.tint, k) }
      g.at(x0, 0, jut, 0, () => F.facade(g, 3, w, -FOOT, H, [], side, { top: top.front }))
      if (!party[1]) g.at(x1, 0, jut, PI / 2, () => F.facade(g, 3, jut - z0, -FOOT, H, [], side, { top: top.right }))
      else g.at(x1, 0, jut, PI / 2, () => F.facade(g, 3, jut - z0, 0, H, [], side, { top: top.right }))
      g.at(x0, 0, z0, -PI / 2, () => F.facade(g, 3, jut - z0, party[0] ? 0 : -FOOT, H, [], side, { top: top.left }))
      g.at(x1, 0, z0, PI, () => F.facade(g, 3, w, -FOOT, H, [], side, { top: top.back }))
      if (flat) g.use(M.opusfloor, 0xd9cbb6).quad([x0, H - 0.3, jut], [x1, H - 0.3, jut], [x1, H - 0.3, z0], [x0, H - 0.3, z0])
      else roofOver(g, 3, b.roof, x0, x1, z0, jut, H, party)
      return
    }
    b.floors.forEach((f, i) => {
      const last = i === b.floors.length - 1, jut = f.jut ?? 0, flat = b.roof.kind === 'flat'
      if (jut) F.jetty(g, level, x0, x1, zf, zf + jut, y, { struts: f.struts })
      zf += jut
      const y1 = y + f.h, H = last && flat ? y1 + (b.roof.parapet ?? 0.8) : y1, D = zf - z0
      const rr = level > 1 || f.skin.mat === M.planks ? 0 : 0.055 // corners worn round
      const tops = last && !flat ? gableLine(b.roof, x0, x1, z0, zf, y1) : {}
      const face = (key, len, skin, top) => {
        const list = f.open[key]
        const signs = f.marks?.[key]
        F.facade(g, level, len, y, H, list.filter((o) => !o.none).concat(level || !signs ? [] : signs.holes), skin, { top, inset: rr, reveal: skin.mat === M.planks ? 0.08 : 0.3 })
        if (signs) dress(g, level, signs)
        if (b.pipe && key === 'back' && level < 2) pipe(g, level, b.pipe < 0 ? 0.42 : len - 0.42, i ? y : 0.25, H - (last ? 0.12 : 0))
        if (level < 3) for (const o of list) g.at(0, o.sill === 0 || o.none || o.k === 'B' ? 0 : 0, 0, () => (o.none || o.k === 'B' ? g.at(0, y, 0, () => o.fill(g, level, { ...o, y: o.none ? 0 : o.y - y }, s)) : o.fill(g, level, o, s)))
        if (rr) F.corner(g, len, 0, y, top && last ? H + 0.001 : H, [0, 1], [1, 0], rr, skin, level)
      }
      const plain = f.side ?? f.skin
      g.at(x0, 0, zf, 0, () => face('front', w, f.skin, tops.front))
      g.at(x1, 0, zf, PI / 2, () => face('right', D, party[1] ? plain : f.skin, tops.right))
      g.at(x1, 0, z0, PI, () => face('back', w, plain, tops.back))
      g.at(x0, 0, z0, -PI / 2, () => face('left', D, party[0] ? plain : f.skin, tops.left))
      if (i === 0) {
        // Footing of rough stone, seen where the lane falls away.
        const foot = b.foot ?? [M.rubble, 0xf0e4d4]
        g.use(...foot)
        const e = level ? 0.02 : 0.045, ragged = level < 2 && /plaster/.test(names[(f.skin.mat ?? 0) & 63]) && b.hung, ring = [[x0 - (party[0] ? 0 : e), zf + e], [x1 + (party[1] ? 0 : e), zf + e], [x1 + (party[1] ? 0 : e), z0 - e], [x0 - (party[0] ? 0 : e), z0 - e]]
        for (let k = 0; k < 4; k++) {
          const p = ring[k], q = ring[(k + 1) % 4], L = hypot(q[0] - p[0], q[1] - p[1]), key = ['front', 'right', 'back', 'left'][k]
          if (!ragged) {
            g.quad([p[0], -FOOT, p[1]], [q[0], -FOOT, q[1]], [q[0], 0.012, q[1]], [p[0], 0.012, p[1]])
            continue
          }
          // The render ends in a ragged edge above the footing, further up where the damp has got into it. Not at doors.
          const n = max(1, round(L / (level ? 1.3 : 0.65))), shy = [...f.open[key].filter((o) => o.y < 0.4 || o.none), ...b.hung[key].map((x) => ({ x, w: 1.4 }))]
          const top = (i) => { const x = (i / n) * L; return i === 0 || i === n || shy.some((o) => abs(o.x - x) < o.w / 2 + 0.75) ? 0.014 : 0.014 + 0.36 * max(0, 0.4 + 0.5 * sin(x * 1.1 + k * 2 + w * 3) + 0.4 * sin(x * 2.9 + d * 5 + k)) ** 1.5 }
          g.poly([[p[0], -FOOT, p[1]], [q[0], -FOOT, q[1]], ...Array.from({ length: n + 1 }, (_, i) => { const t = 1 - i / n; return [lerp(p[0], q[0], t), top(n - i), lerp(p[1], q[1], t)] })])
          if (!level) for (let i = 0; i < n; i++) if (top(i) + top(i + 1) > 0.05) { const a = i / n, c = (i + 1) / n, N = [(q[1] - p[1]) / L, (p[0] - q[0]) / L], at = (t, o) => [lerp(p[0], q[0], t) - N[0] * -o, 0, lerp(p[1], q[1], t) - N[1] * -o]; const A = at(a, 0), B = at(c, 0), C = at(c, -e - 0.01), E = at(a, -e - 0.01); g.quad([A[0], top(i), A[2]], [B[0], top(i + 1), B[2]], [C[0], top(i + 1) + 0.02, C[2]], [E[0], top(i) + 0.02, E[2]]) }
        }
        if (!level && !ragged) g.prism(ring, 0, 0.012, { sides: false })
      }
      if (f.band && level < 2) g.at(x0, 0, zf, () => F.dentil(g, 0, w, y1 - 0.13, level))
      if (last && cornice === 'dentil' && level < 2 && !flat) {
        g.at(x0, 0, zf, () => F.dentil(g, 0, w, y1 - 0.27, level))
        if (b.roof.kind === 'hip') for (const [px, pz, a] of [[x1, zf, PI / 2], [x0, z0, -PI / 2]]) g.at(px, 0, pz, a, () => F.dentil(g, 0, D, y1 - 0.27, level))
      }
      if (f.laces && level < 2) {
        // Timber lacing: long beams let into the masonry
        for (const q of f.laces) {
          g.use(M.timber, F.BEAM[1], 0.95)
          const cut = f.open.front.filter((o) => o.y < y + q + 0.1 && F.topOf(o) > y + q - 0.1).sort((p, o) => p.x - o.x)
          let a = x0 + rr
          for (const o of [...cut, null]) {
            const e = o ? x0 + o.x - o.w / 2 - 0.05 : x1 - rr
            if (e - a > 0.3) F.beam(g, [a, y + q, zf + 0.004], [e, y + q, zf + 0.004], 0.03, 0.13, { ends: false, skip: 'l' })
            if (o) a = x0 + o.x + o.w / 2 + 0.05
          }
          for (const [px, sgn] of [[x1, 1], [x0, -1]]) if (!party[sgn > 0 ? 1 : 0]) F.beam(g, [px + sgn * 0.004, y + q, z0 + rr], [px + sgn * 0.004, y + q, zf - rr], 0.03, 0.13, { ends: false })
        }
      }
      y = y1
    })
    if (b.roof.kind === 'flat') terrace(g, level, x0, x1, z0, zf, y, b.roof.parapet ?? 0.8, b.floors[b.floors.length - 1].skin)
    else roofOver(g, level, b.roof, x0, x1, z0, zf, y, party)
  })
  return g
}
/** What age has done to each wall and roof (age.js), and the small windows that people broke through blind walls once the neighbour's roof was lower. */
function wear(spec, blocks, back, own) {
  const plain = /church|shed/.test(spec.kind)
  for (const b of blocks) {
    const party = b.party ?? [false, false], x0 = -b.w / 2, z0 = -b.d, wall = { back: true, pipe: own() < 0.4 ? (own() < 0.5 ? -1 : 1) : 0 }
    let y = 0, zf = 0
    b.floors.forEach((f, i) => {
      zf += f.jut ?? 0
      const last = i === b.floors.length - 1, D = b.d + zf, y1 = y + f.h, tops = last && b.roof.kind !== 'flat' ? gableLine(b.roof, x0, b.w / 2, z0, zf, y1) : {}
      f.marks = {}
      for (const [key, len] of [['front', b.w], ['right', D], ['back', b.w], ['left', D]]) {
        const blind = (key === 'left' && party[0]) || (key === 'right' && party[1]), skin = key === 'front' || ((key === 'right' || key === 'left') && !blind) ? f.skin : f.side ?? f.skin, open = f.open[key], line = tops[key] ?? null
        const add = (k, x, yy, o = {}) => { const t = { k, ...T[k], ...o }; if (x > t.w && x < len - t.w && open.every((q) => abs(q.x - x) > (q.w + t.w) / 2 + 0.3 || q.y > yy + t.h + 0.2 || q.y + q.h < yy - 0.2)) open.push({ ...t, x, y: yy, v: own() }) }
        if (!plain && blind && !f.room && own() < (i ? 0.62 : 0.25)) for (let n = 0; n < (i && own() < 0.4 ? 2 : 1); n++) add(own() < 0.6 ? 'o' : 'i', len * (0.2 + own() * 0.6), y + 1.6 + own() * 0.3)
        if (!plain && line && line.length > 2 && key !== 'front' && own() < 0.6) { const w = 0.3 + own() * 0.12, h = 0.34 + own() * 0.16, top = line[1][1]; if (top - y1 > 1.05) add('o', len / 2 + (own() - 0.5) * 0.9, y1 + (top - y1) * 0.36 - 0.1, { w, h }) }
        const hung = back.filter(([px, pz, a]) => (key === 'back' ? abs(abs(a) - PI) < 0.1 : key === 'right' ? abs(a - PI / 2) < 0.1 : key === 'left' && abs(a + PI / 2) < 0.1)).map(([px, pz]) => (key === 'back' ? (b.x ?? 0) + b.w / 2 - px : key === 'right' ? (b.z ?? 0) - pz : pz - (b.z ?? 0) + b.d))
        if (!i) (b.hung ??= {})[key] = hung
        if (plain && spec.kind === 'church') continue
        f.marks[key] = marks(own, { len, y, h: f.h, line, skin, open, hung, front: key === 'front', party: blind, floor: !last && (key === 'left' || key === 'right') && !f.band && spec.kind !== 'shed', gable: !!line && line.length > 2 && (key !== 'front' || b.roof.kind === 'gz') })
        if (key === 'back' && wall.pipe) { const at = wall.pipe < 0 ? 0.42 : len - 0.42; if ([...open, ...f.marks.back.holes, ...hung.map((x) => ({ x, w: 1.4 }))].some((o) => abs(o.x - at) < o.w / 2 + 0.45)) wall.pipe = 0; f.marks.back.patches = f.marks.back.patches.filter((q) => q.p.every(([x]) => abs(x - at) > 0.15)) }
      }
      y = y1
    })
    b.pipe = !plain && b.roof.kind !== 'flat' ? wall.pipe : 0
    b.smoke = b.roof.kind === 'gx' || b.roof.kind === 'shed' ? { hole: !plain && b.w < 9 && own() < 0.45 ? [(own() - 0.5) * b.w * 0.6, 0.35 + own() * 0.3] : null, grass: Array.from({ length: own() < 0.7 ? 3 + ((own() * 7) | 0) : 0 }, () => [own() - 0.5, own()]) } : null
  }
}
/** Smoke hole and weeds on a roof whose ridge runs along x. */
function roofLife(g, level, b) {
  const { x = 0, z = 0, w, d, roof, floors, jut, smoke } = b, H = floors.reduce((a, f) => a + f.h, 0) + 0.05, shed = roof.kind === 'shed', p = roof.pitch ?? (shed ? 0.3 : PITCH), D = d + jut, half = shed ? D : D / 2
  // Height of the tiles at a depth t behind the front eave, as a share of the whole depth
  const at = (t) => H + p * (shed || t < 0.5 ? t * D : (1 - t) * D)
  if (smoke.hole) { const [u, t] = smoke.hole, back = !shed, k = back ? 0.5 + t * 0.5 : t; g.at(x + u, at(k), z + jut - k * D, back ? PI : 0, () => smokeHole(g, level, 0, 0, 0, p)) }
  if (!level) for (const [u, t] of smoke.grass) { const k = t < 0.5 ? 0.01 + t * 0.06 : t < 0.8 ? (shed ? t : 0.485 + (t - 0.65) * 0.1) : t - 0.3; tuft(g, x + u * w * 0.9, at(k) + 0.045, z + jut - k * D, 0.12 + ((t * 7) % 1) * 0.16) }
}
const shade = (t = 0xffffff, k) => [16, 8, 0].reduce((s, b) => s | (round(((t >> b) & 255) * k) << b), 0)
/** Wall tops under the roof, in each facade's own coordinates. */
function gableLine(r, x0, x1, z0, z1, y) {
  const p = r.pitch ?? PITCH, W = x1 - x0, D = z1 - z0
  if (r.kind === 'gx') return { left: [[0, y], [D / 2, y + (p * D) / 2], [D, y]], right: [[0, y], [D / 2, y + (p * D) / 2], [D, y]] }
  if (r.kind === 'gz') return { front: [[0, y], [W / 2, y + (p * W) / 2], [W, y]], back: [[0, y], [W / 2, y + (p * W) / 2], [W, y]] }
  const q = r.pitch ?? 0.3
  if (r.kind === 'shed') return { left: [[0, y + q * D], [D, y]], right: [[0, y], [D, y + q * D]], back: [[0, y + q * D], [W, y + q * D]] }
  if (r.kind === 'shedback') return { left: [[0, y], [D, y + q * D]], right: [[0, y + q * D], [D, y]], front: [[0, y + q * D], [W, y + q * D]] }
  return {}
}
const roofTop = (b) => {
  const H = b.floors.reduce((a, f) => a + f.h, 0), D = b.d + b.floors.reduce((a, f) => a + (f.jut ?? 0), 0), p = b.roof.pitch ?? PITCH
  return H + ({ gx: (p * D) / 2, gz: (p * b.w) / 2, hip: (p * min(b.w, D)) / 2, shed: (b.roof.pitch ?? 0.3) * D, shedback: (b.roof.pitch ?? 0.3) * D, flat: b.roof.parapet ?? 0.8 }[b.roof.kind] ?? 0)
}

/**
 * Whole house. spec = { name, kind, w, d, blocks: […] or a single block's fields, extra(g, level, s, rnd), paint, wood, door, cloth, zones, weight }.
 * Returns { name, info, lods } where info is what the layout generator needs to know.
 */
export function house(spec) {
  const rnd = random(hash(spec.name)), s = {
    paint: spec.paint ?? rnd.pick(rnd.chance(0.4) ? F.PAINT : F.WOOD), wood: spec.wood ?? rnd.pick(F.WOOD), door: spec.door ?? rnd.pick([...F.WOOD, ...F.PAINT.slice(0, 3)]),
    cloth: spec.cloth ?? rnd.pick([0xb0705a, 0xd3c6a6, 0x82909a, 0xbfa477, 0xdcd4c2, 0x93967a]), frame: spec.frame ?? 'timber',
  }
  const own = random(hash(spec.name + ' age')) // for everything the layout does not know of
  const back = [] // doors at the sides and the back that lead out of the plot: the layout puts them in where the ground allows it
  const all = spec.blocks ?? [spec]
  const outer = all.some((b) => b.yaw) || !all.length ? null : [min(...all.map((b) => (b.x ?? 0) - b.w / 2)), max(...all.map((b) => (b.x ?? 0) + b.w / 2)), min(...all.map((b) => (b.z ?? 0) - b.d))]
  const blocks = all.map((b, bi) => {
    const jut = b.floors.reduce((a, f) => a + (f.jut ?? 0), 0)
    let y = 0, zf = 0
    const floors = b.floors.map((f, i) => {
      zf += f.jut ?? 0
      const get = (q) => ({ ...(typeof q === 'string' ? skins[q] : q), seed: rnd() * 1000, foot: !i || rnd() < 0.18 })
      const skin = get(f.skin ?? b.skin ?? spec.skin ?? 'lime'), side = f.side || b.side ? get(f.side ?? b.side) : null
      const D = b.d + zf, party = b.party ?? [false, false], open = {}
      for (const [key, len] of [['front', b.w], ['right', D], ['back', b.w], ['left', D]]) {
        const blind = (key === 'left' && party[0]) || (key === 'right' && party[1])
        const pat = f[key] ?? (blind ? '' : key === 'back' ? (i ? 'w . w' : 'd . o') : key === 'front' ? '' : i ? '. w .' : '. o .')
        open[key] = openings(pat, len, f.h, rnd, y)
        if (i || key === 'front' || !outer || spec.open || spec.kind === 'shed') continue
        const X = b.x ?? 0, Z = b.z ?? 0
        open[key] = open[key].filter((o) => {
          if (!o.door || o.w > 1.3) return true
          const [px, pz, nx, nz, a] = key === 'left' ? [X - b.w / 2, Z - b.d + o.x, -1, 0, -PI / 2] : key === 'right' ? [X + b.w / 2, Z - o.x, 1, 0, PI / 2] : [X + b.w / 2 - o.x, Z - b.d, 0, -1, PI]
          if (px + nx > outer[0] && px + nx < outer[1] && pz + nz > outer[2]) return true // into the court of the house itself
          back.push([+px.toFixed(2), +pz.toFixed(2), +a.toFixed(4)])
          return false
        })
      }
      y += f.h
      if (f.room) for (const l of Object.values(open)) for (const o of l) if (!o.none) (o.back = false), (o.deep = WALL)
      return { ...f, skin, side, open }
    })
    return { ...b, floors, jut }
  })
  if (spec.kind !== 'part') wear(spec, blocks, back, own)
  const solids = blocks.length ? [] : spec.boxes
  const extents = blocks.length ? blocks.reduce((e, b) => {
    const { x = 0, z = 0 } = b
    return b.yaw ? e : [min(e[0], x - b.w / 2), max(e[1], x + b.w / 2), min(e[2], z - b.d), max(e[3], z)]
  }, [1e9, -1e9, 1e9, -1e9]) : [-spec.w / 2, spec.w / 2, -spec.d, 0]
  const doors = blocks.flatMap((b) => (b.z || b.yaw ? [] : b.floors[0].open.front.filter((o) => o.door || o.k === 'S').map((o) => (b.x ?? 0) - b.w / 2 + o.x)))
  const H = max(...blocks.map(roofTop), ...solids.map((b) => b.h)), eave = max(...solids.map((b) => b.h), ...blocks.map((b) => b.floors.reduce((a, f) => a + f.h, 0)))
  const amp = spec.lean ?? 0.025, ph = [rnd() * 9, rnd() * 9, rnd() * 9, rnd() * 9], sag = spec.sag ?? 0.05 + rnd() * 0.09
  const W = spec.w ?? extents[1] - extents[0]
  // Nothing stays plumb for two hundred years. Every wing settles in its own way; whatever is added to the house goes with the first of them.
  const roofs = (blocks.length ? blocks : [{ x: 0, z: 0, w: W, d: spec.d, roof: {}, floors: [{ h: eave }] }]).map((b) => ({ x: b.x ?? 0, z: b.z ?? 0, w: b.w, d: b.d, kind: b.roof.kind, eave: b.floors.reduce((a, f) => a + f.h, 0), top: b.floors.length && blocks.length ? roofTop(b) : H }))
  const settle = spec.kind === 'part' ? null : settling(own, { amp, ph, sag, W, D: -extents[2], party: (blocks[0]?.party ?? []).some(Boolean), calm: spec.sag === 0 ? 0.4 : 1 })
  const build = (level) => (g) => {
    if (!settle) { for (const b of blocks) block(g, level, b, s); return void spec.extra?.(g, level, s, { ...ctx }) }
    const all = g.b
    const piece = (D, fn) => {
      const b = (g.b = new all.constructor()), first = all.pos.length / 3
      fn()
      if (level < 2) split(relax(b, level ? 6.5 : 2.1), level ? 6.5 : 2.1)
      bend(b, D)
      for (const k of ['pos', 'nor', 'uv', 'col', 'mat']) for (const v of b[k]) all[k].push(v)
      for (const i of b.idx) all.idx.push(first + i)
    }
    blocks.forEach((b, i) => piece(settle(roofs[i]), () => (block(g, level, b, s), b.smoke && level < 2 && roofLife(g, level, b))))
    if (spec.extra) piece(settle(roofs[0]), () => spec.extra(g, level, s, { ...ctx }))
    g.b = all
  }
  const ctx = { rnd, blocks, eave, H }
  const [n0, n1, n2] = spec.fars ?? [24, 105, 420]
  const party = blocks[0]?.party ?? [false, false]
  const info = {
    name: spec.name, kind: spec.kind, w: +(extents[1] - extents[0]).toFixed(2), d: +(-extents[2]).toFixed(2), cx: +((extents[0] + extents[1]) / 2).toFixed(2), front: +extents[3].toFixed(2),
    jut: +max(0, ...blocks.map((b) => (b.z ? 0 : b.jut))).toFixed(2), h: +H.toFixed(2), eave: +eave.toFixed(2), storeys: max(1, ...blocks.map((b) => b.floors.length)),
    door: +(spec.gate ?? doors[0] ?? 0).toFixed(2), party: party[0] && party[1] ? 'both' : party[0] ? 'left' : party[1] ? 'right' : 'free', weight: spec.weight ?? 1, zones: spec.zones ?? ['dense', 'urban'],
    back, boxes: spec.boxes ?? blocks.map((b) => (b.yaw ? { x: b.x ?? 0, z: b.z ?? 0, w: b.w, d: b.d, yaw: b.yaw, h: roofTop(b) } : { x: b.x ?? 0, z: (b.z ?? 0) - b.d / 2, w: b.w, d: b.d, h: +b.floors.reduce((a, f) => a + f.h, 0).toFixed(2) })), open: !!spec.open,
  }
  return { name: spec.name, info, spec: { ...spec, blocks }, solids: spec.solids ? (g) => spec.solids(g, blocks) : null, lods: [{ far: n0, build: build(0) }, { far: n1, build: build(1) }, { far: n2, build: build(2) }, { build: build(3) }] }
}
