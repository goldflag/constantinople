// The nave: two storeys of niches and arches, the poem, half domes over the exedrae, clerestory, gilded ceiling, apse.
import { PI, TAU, abs, cos, lerp, max, min, random, sin, sqrt } from '../../kit/geom.js'
import * as L from '../churches/lib.js'
import * as A from '../churches/paint.js'
import * as K from './pieces.js'
import { B, BRICK, CEIL, EXZ, G, GOLD, HEAD, HL, HU, INNER, LEAD, MASON, N, ND, POEM, R, RT, STONE, YC, YD, ZE, ZEo, ZW, ZWo, YS, ZS, bend, lead, wallFrame } from './dims.js'
const { M, P, put } = L

/** Straight bays between the exedrae: [centre z, width]. The two at the ends are wider. */
const GAP = 2 * B - 2 * R, END = ZW - EXZ[0] - R
export const STRAIGHT = [[ZW - END / 2, END], [(EXZ[0] + EXZ[1]) / 2, GAP], [(EXZ[1] + EXZ[2]) / 2, GAP], [ZE + END / 2, END]]
export const APSE = { r: 5.4, h: 12.9, z: ZE - 0.62 }
const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })
/** Frame of bay k (−1, 0, 1 from left to right) of the exedra at z: front at the origin, hollow towards +Z. */
export const bay = (g, s, z, k, fn) => wallFrame(g, s, z, () => g.at(0, 0, 0, (-k * PI) / 3, () => g.at(0, 0, -R, 0, fn)))

export default function nave(m) {
  walls(m)
  poem(m)
  upper(m)
  ceiling(m)
  apse(m)
}

/** Both storeys up to the cornice at HU, made of repeated bays. */
function walls(m) {
  const n = [K.niche(m, 0), K.niche(m, 1)], st = { [GAP]: K.straight(m, GAP), [END]: K.straight(m, END) }, p = [0, 1, 2].map((k) => K.pier(m, k)), rail = K.rail(m)
  L.hangingLamp(m, 'niche-lamp', 0.62)
  m.part('nave-storeys', { interior: true, solid: true }, (g) => {
    const r = random(5)
    for (const s of [-1, 1]) for (const y of [0, HL]) {
      EXZ.forEach((z, j) => {
        for (const k of [-1, 0, 1]) bay(g, s, z, k, () => {
          put(m, g, n[r() < (y ? 0.35 : 0.6) ? 1 : 0], 0, y, 0, 0, { tint: L.shadeOf(0xffffff, 0.95 + 0.05 * r()) })
          // Lamps hang from the beaks of the birds.
          put(m, g, 'niche-lamp', 0, y + 2.92, -0.02, 0, { solid: false })
          L.lampAt(m, g, 0, y + 2.92, 0.1, 1.2)
          if (y) put(m, g, rail, 0, G, -0.42)
          else if (j === 2) put(m, g, rail, 0, 0, -0.42) // the third pair stands inside the sanctuary
        })
        for (const k of [-0.5, 0.5]) bay(g, s, z, k, () => put(m, g, p[(j + (y ? 1 : 0) + (k > 0 ? 1 : 0)) % 2], 0, y, 0.03))
      })
      STRAIGHT.forEach(([z, w], i) => wallFrame(g, s, z, () => {
        put(m, g, st[w], 0, y, 0)
        const e = K.DOOR.r + (w / 2 - K.DOOR.r) / 2
        for (const q of [-1, 1]) put(m, g, p[2], q * e, y, 0.005, 0, { scale: [min(1, (w / 2 - K.DOOR.r) / 1.2), 1, 1] })
        if (y) put(m, g, rail, 0, G, -0.45, 0, { scale: [0.75, 1, 1] })
        else if (i === 3) put(m, g, rail, 0, 0, -0.45, 0, { scale: [0.75, 1, 1] })
      }))
    }
  })
}

/** All 41 verses that ran round the nave, clockwise from the south-east corner. */
function poem(m) {
  const h = 0.125, w0 = 0.027
  const runs = [] // [frame, map or bend, list of [length, map(s, t)]]
  const add = (frame, w, r, H, bent) => {
    const a = w / 2 - r - 0.37, q = r + 0.13, id = (p) => (bent ? bend(p) : p)
    const side = (x0) => [a, (u, v) => id([x0 + u, H - 0.045 + v, 0.012])]
    runs.push({ frame, list: [side(-w / 2), [PI * q - 0.08, (u, v) => { const t = PI - (u + 0.05) / q; return id([(q + v) * cos(t), H + (q + v) * sin(t), 0.006]) }], side(w / 2 - a)] })
  }
  const south = [], north = []
  for (const s of [1, -1]) {
    const l = s > 0 ? south : north
    EXZ.forEach((z) => { for (const k of [-1, 0, 1]) l.push([z + s * k * 2, () => add((g, fn) => bay(g, s, z, k, fn), K.ARC, K.NICHE.r, K.NICHE.h, true)]) })
    STRAIGHT.forEach(([z, w]) => l.push([z, () => add((g, fn) => wallFrame(g, s, z, fn), w, K.DOOR.r, K.DOOR.h, false)]))
  }
  for (const [, f] of south.sort((a, b) => a[0] - b[0])) f()
  for (const [, f] of north.sort((a, b) => b[0] - a[0])) f()
  const total = runs.reduce((t, q) => t + q.list.reduce((u, [l]) => u + l, 0), 0), step = total / POEM.length, k = min(1, (step * 1.12) / 0.0975)
  m.part('poem', { interior: true, far: 34, shadow: false }, (g) => {
    let at = 0, done = 0
    for (const { frame, list } of runs) frame(g, () => {
      for (const [len, map] of list) {
        const from = done, end = done + len, chars = []
        while ((at + 0.5) * step < end && at < POEM.length) chars.push([POEM[at], (at + 0.5) * step - from]), at++
        for (const [tint, lift, off] of [[0x46607c, 0.003, 0.008], [0xf6efdf, 0.017, 0]]) {
          const c = new A.Painter(g, { mat: M.marble, map: (u, v) => { const p = map(u + off, v - off); return p }, lift, step: 0, edge: 0.5 })
          for (const [ch, x] of chars) if (ch !== ' ') c.at(x, 0, 1, () => c.text(ch, 0, 0, h, tint, { w: w0 * (tint === 0xf6efdf ? 0.8 : 1) }), 0)
          void k
        }
        done = end
      }
    })
  })
}

/** Nave walls above the second storey with the openings of the half domes, the windows and what covers them outside. */
function upper(m) {
  const len = ZWo - ZEo, X = N + ND, seg = 24
  const half = (z, x0) => EXZ.map((c) => ({ x: x0(c), y: HU, w: 2 * R, h: YD - HU, arch: 1 }))
  const wz = Array.from({ length: 14 }, (_, i) => ZW - (B / 2) * (i + 0.5)), shut = new Set([-3, 9, 13])
  L.shell(m, 'clerestory', { end: 1600 }, (g) => {
    for (const side of ['n', 's']) L.face(g, side, side === 's' ? X : -X, ZEo, ZWo, () => {
      const s = side === 's' ? 1 : -1, at = (z) => (s > 0 ? ZWo - z : z - ZEo)
      g.use(...MASON).wall(len, HU, YC - HU, ND, half(0, at), { mats: { front: MASON, back: GOLD, reveal: GOLD }, seg: g.level === 2 ? 8 : seg, caps: false })
      const bays = wz.map((z, i) => ({ x: at(z), w: 2.3, y: YC + 0.55, h: 2.35, steps: 1, windows: shut.has(s * i) ? [] : [win(at(z), YC + 1.05, 1.5, 1.95)] }))
      g.use(...MASON)
      L.facade(m, g, { len, y: YC, h: HEAD - YC, t: ND, bays, mats: { front: MASON, back: GOLD, reveal: STONE } })
      const q = g.solid
      g.solid = false
      if (g.level !== 2) for (const i of [3, 9, 13]) if (shut.has(s * i)) g.at(at(wz[i]), 0, -0.1, 0, () => { g.use(M.brick, 0xd9b9a2).shape([[-0.86, YC + 1], ...Array.from({ length: 13 }, (_, k) => [-0.86 * cos((k / 12) * PI), YC + 3 + 0.8 * sin((k / 12) * PI)]), [0.86, YC + 1]], [], (a, b) => [a, b, 0]) })
      g.use(M.marble, 0xd9cfbd).sweep(g.level === 2 ? [[0, 0], [0.2, 0.18], [0.2, 0.3]] : P.prof('string', 0.3, 0.26), [[0, 0], [len, 0]], { y: YC + 0.12, caps: false })
      L.eaves(m, g, [[0, 0], [len, 0]], HEAD - 0.36, { rows: 2 })
      // Buttresses between the half domes, stepped back over the lead roofs.
      for (const [z, w] of [[(EXZ[0] + EXZ[1]) / 2, 1.5], [(EXZ[1] + EXZ[2]) / 2, 1.5], [EXZ[0] + 5.6, 1.2], [EXZ[2] - 5.6, 1.2]]) {
        g.use(...MASON).box(at(z), HU, 0.6, w, 3.4, 1.2, { bevel: 0.02, skip: 'bottom back' })
        g.use(...LEAD).quad([at(z) - w / 2 - 0.06, HU + 3.4, 1.28], [at(z) + w / 2 + 0.06, HU + 3.4, 1.28], [at(z) + w / 2 + 0.06, HU + 4.2, 0], [at(z) - w / 2 - 0.06, HU + 4.2, 0])
      }
      g.solid = q
    })
  })
  // Half domes: low drum with three windows each, gold inside, lead outside.
  const RO = R + 0.72, sill = 1.08, dw = 1.25, dh = 0.48, arcs = [-0.88, 0, 0.88]
  L.shell(m, 'half-domes', { solid: false, end: 1600 }, (g) => {
    for (const s of [-1, 1]) for (const z of EXZ) g.at(s * N, 0, z, 0, () => {
      const a0 = s > 0 ? 0 : -PI, list = arcs.map((a) => ({ x: (PI / 2 + a) * RO, y: HU + sill, w: dw, h: dh, arch: 1 }))
      if (g.level === 2) { g.use(...BRICK).lathe([[RO, HU], [RO, YD]], { seg: 10, start: a0, sweep: PI }); for (const a of arcs) g.at(0, 0, 0, s * (PI / 2) + s * a, () => g.at(0, 0, RO, () => L.darkWindows(g, [{ x: 0, y: HU + sill, w: dw, h: dh, arch: 1 }], 0.05))) }
      else L.bentWall(g, RO, a0, a0 + PI, HU, YD - HU, 0.72, list, { step: 0.7, mats: { front: BRICK, back: STONE, reveal: STONE } })
      if (!g.level) for (const a of arcs) g.at(0, 0, 0, s * (PI / 2) + s * a, () => g.at(0, 0, RO - 0.02, () => { const o = { x: 0, y: HU + sill, w: dw, h: dh, arch: 1 }; L.voussoirs(g, o, { w: 0.26, d: 0.1 }); L.glaze(m, g, o, -0.36) }))
      const path = L.arcPts(0, 0, RO, a0 + PI, a0, 20)
      if (g.level !== 2) L.eaves(m, g, path, YD - 0.16, { rows: 1, flip: true })
      g.use(...LEAD).dome(0, YD + 0.16, 0, RO + 0.26, { a0, sweep: PI, seg: g.level === 2 ? 10 : 30, rows: g.level === 2 ? 4 : 10, rise: 0.86, outside: true })
      if (g.level !== 2) for (let i = 1; i < 8; i++) { const a = a0 + (i / 8) * PI, l = Array.from({ length: 9 }, (_, k) => { const e = (k / 8) * 1.5, q = (RO + 0.27) * cos(e); return [q * sin(a), YD + 0.16 + (RO + 0.27) * 0.86 * sin(e), q * cos(a)] }); g.tube(l, 0.035, { seg: 4, caps: false }) }
    })
  })
  m.part('half-domes-in', { interior: true }, (g) => {
    for (const s of [-1, 1]) for (const z of EXZ) g.at(s * N, 0, z, 0, () => {
      const a0 = s > 0 ? 0 : -PI
      g.use(...GOLD).dome(0, YD, 0, R, { a0, sweep: PI, seg: 40, rows: seg / 2 })
      L.carvedCornice(g, L.arcPts(0, 0, R, a0, a0 + PI, 26), YD - 0.24, 0.24, { out: 0.16, caps: false, flip: true })
      // Scroll of vines on blue along the foot, a cross in a wreath at the middle.
      const c = new A.Painter(g, { map: L.domeMap(R, YD, s * (PI / 2)), edge: 0.35, q: 0.8 })
      c.at((-PI * R) / 2, 0, 1, () => A.border(c, PI * R, 0.06, 0.52, 'scroll'))
      c.oval(0, 2.6, 1.02, 1.02, 0x47703f, { n: 40 }).oval(0, 2.6, 0.84, 0.84, 0x2f4f78, { n: 40 })
      for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; c.oval(0.93 * cos(a), 2.6 + 0.93 * sin(a), 0.1, 0.045, i % 3 ? 0x86a45c : 0xb8432f, { n: 8, a: a + 0.8 }) }
      c.at(0, 1.98, 1.25, () => A.steppedCross(c, { steps: false }))
    })
    // Borders round the great arches, vines and vases on the gold between them, bands under and over the windows.
    for (const s of [-1, 1]) wallFrame(g, s, 0, () => {
      const X = (z) => s * z, x0 = min(X(ZE), X(ZW)), x1 = max(X(ZE), X(ZW)), L0 = x1 - x0
      const flat = new A.Painter(g, { lift: 0.008 })
      flat.at(x0, 0, 1, () => A.border(flat, L0, YC - 0.36, 0.34, 'jewels'))
      const again = () => (flat.z = 0.008)
      for (const z of EXZ) {
        const e = new A.Painter(g, { map: (u, v) => { const t = PI / 2 - u / (R + 0.3); return [X(z) + (R + v) * cos(t), YD + (R + v) * sin(t), 0] }, edge: 0.4 })
        e.at((-PI * (R + 0.3)) / 2, 0, 1, () => A.border(e, PI * (R + 0.3), 0.02, 0.32, 'rosette'))
        g.use(M.marble, 0xf0e8d9).arch(X(z), YD, 0.02, R - 0.005, 0.07, 0.1, { seg: 30 })
      }
      for (const [z, w] of STRAIGHT) again(), tree(flat, X(z), HU + 1.62, min(w, GAP) * 0.42, 4.5)
      for (const [z, w] of STRAIGHT) g.at(X(z) - w / 2, 0, 0, () => L.revet(g, w, HU, HU + 1.5, [], { seed: 3 + z, plinth: 0.12, rows: [{ h: 0.2, w: 1.1, mats: [M.porphyry] }, { h: 0.98, w: 0.72, mats: [M.proconnesian] }, { h: 0.2, w: 1.1, mats: [M.verde] }] }))
      g.at(x0, 0, 0, () => { L.carvedCornice(g, [[0, 0], [L0, 0]], YC, 0.4, { out: 0.42, caps: false }); L.carvedCornice(g, [[0, 0], [L0, 0]], CEIL - 0.42, 0.42, { out: 0.5, caps: false }) })
      // Surrounds of the windows and a cross between each pair.
      wz.forEach((z, i) => {
        const o = win(X(z), YC + 1.05, 1.5, 1.95), c = X(z - B / 4)
        again()
        flat.line([[o.x - 0.86, o.y], [o.x - 0.86, o.y + o.h], ...Array.from({ length: 11 }, (_, k) => [o.x - 0.86 * cos(((k + 1) / 12) * PI), o.y + o.h + 0.86 * sin(((k + 1) / 12) * PI)]), [o.x + 0.86, o.y + o.h], [o.x + 0.86, o.y]], 0.14, i % 2 ? 0x9a3626 : 0x2f5a78)
        if (i < 13) flat.at(c, YC + 1.0, 1.9, () => A.steppedCross(flat, { fill: 0x2f4f78 }))
        if (shut.has(s * i)) flat.poly([[o.x - 0.79, o.y], [o.x + 0.79, o.y], [o.x + 0.79, o.y + o.h], ...Array.from({ length: 9 }, (_, k) => [o.x + 0.79 * cos(((k + 1) / 10) * PI), o.y + o.h + 0.79 * sin(((k + 1) / 10) * PI)]), [o.x - 0.79, o.y + o.h]], 0xb9a27a)
      })
    })
  })
}
/** Vine growing out of a vase: the picture of the gold walls. Centre x, foot y, half width w, height h. */
export function tree(c, x, y, w, h) {
  const rr = random(Math.round(x * 13 + 99))
  c.at(x, y, 1, () => {
    c.poly([[-0.12, 0], [0.12, 0], [0.08, 0.1], [0.05, 0.16], [0.22, 0.34], [0.2, 0.6], [0.28, 0.68], [-0.28, 0.68], [-0.2, 0.6], [-0.22, 0.34], [-0.05, 0.16], [-0.08, 0.1]], 0x7d9db4, { smooth: 2 })
    c.line([[-0.2, 0.46], [0.2, 0.46]], 0.05, 0xb8432f)
    c.line([[0, 0.66], [0.03, h * 0.5], [0, h - 0.3]], 0.06, 0x5d6b35, { smooth: 5 })
    const n = Math.floor((h - 1) / 0.62)
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const y0 = 0.85 + i * 0.62 + (s > 0 ? 0.2 : 0), l = w * (1 - 0.35 * (i / n)), p = [[0, y0], [s * l * 0.6, y0 + 0.12], [s * l, y0 + 0.5], [s * l * 0.7, y0 + 0.72], [s * l * 0.45, y0 + 0.52]]
      c.line(p, 0.04, 0x5d6b35, { smooth: 5, taper: 0.4 })
      for (const [a, b] of [[0.3, 0.02], [0.75, 0.2], [1.02, 0.52], [0.72, 0.78]]) { const t = rr() * TAU, X = s * l * a, Y = y0 + b; for (let k = 0; k < 3; k++) c.oval(X + 0.09 * cos(t + k * 2.1), Y + 0.09 * sin(t + k * 2.1), 0.1, 0.055, k ? 0x5f8a45 : 0x86a45c, { n: 8, a: t + k * 2.1 }) }
      const X = s * l * 0.47, Y = y0 + 0.46
      if (i % 2) for (const [a, b] of [[0, 0], [0.06, 0], [-0.06, 0], [0.03, -0.06], [-0.03, -0.06], [0, -0.12]]) c.oval(X + a, Y + b, 0.036, 0.036, 0x6b3a5e, { n: 7 })
      else c.oval(X, Y, 0.09, 0.09, 0xb8432f, { n: 12 }).oval(X, Y, 0.045, 0.045, 'gold', { n: 8 })
    }
    c.at(0, h - 0.32, 0.62, () => A.steppedCross(c, { steps: false, fill: 0x2f4f78 }))
  })
}

/** Gilded coffers between eight tie beams. */
function ceiling(m) {
  const nx = 12, a = (2 * N) / nx, per = 4, beam = 0.5, b = (B - beam) / per
  const c = [K.coffer(m, a, b), K.coffer(m, a, b, true)]
  m.part('ceiling', { interior: true }, (g) => {
    const r = random(9)
    for (let i = 0; i < 7; i++) for (let j = 0; j < per; j++) for (let k = 0; k < nx; k++) put(m, g, c[r() < 0.06 ? 1 : 0], -N + (k + 0.5) * a, CEIL, ZW - B * i - beam / 2 - (j + 0.5) * b, 0, { tint: L.shadeOf(0xffffff, 0.86 + 0.14 * r()) })
    for (let i = 0; i <= 7; i++) {
      const z = ZW - B * i
      g.use(M.gilt, 0xe9cd90).box(0, CEIL - 0.5, z, 2 * N, 0.52, beam, { bevel: 0.03, skip: 'left right' })
      for (const f of [-1, 1]) g.use(M.carved, 0xe6c988).quad(...(f > 0 ? [[-N, CEIL - 0.42, z + 0.253], [N, CEIL - 0.42, z + 0.253], [N, CEIL - 0.08, z + 0.253], [-N, CEIL - 0.08, z + 0.253]] : [[N, CEIL - 0.42, z - 0.253], [-N, CEIL - 0.42, z - 0.253], [-N, CEIL - 0.08, z - 0.253], [N, CEIL - 0.08, z - 0.253]]))
      if (i && i < 7) for (const s of [-1, 1]) g.at(s * N, CEIL - 0.5, z, (-s * PI) / 2, () => { g.use(M.gilt, 0xe9cd90).prismY([[0, 0], [0.8, 0], [0.62, -0.18], [0.3, -0.34], [0.12, -0.75], [0, -0.8]], 0.42) })
    }
    // Lid above the coffers, so that no light comes through the roof space.
    g.use(M.planks, 0x9c7f60).quad([-N - 0.5, CEIL + 0.42, ZE - 0.3], [N + 0.5, CEIL + 0.42, ZE - 0.3], [N + 0.5, CEIL + 0.42, ZW + 0.3], [-N - 0.5, CEIL + 0.42, ZW + 0.3]).quad([-N - 0.5, CEIL + 0.44, ZW + 0.3], [N + 0.5, CEIL + 0.44, ZW + 0.3], [N + 0.5, CEIL + 0.44, ZE - 0.3], [-N - 0.5, CEIL + 0.44, ZE - 0.3])
    g.collider(() => g.quad([-N, CEIL, ZW], [N, CEIL, ZW], [N, CEIL, ZE], [-N, CEIL, ZE]))
  })
}

function apse(m) {
  const { r, h, z: az } = APSE, o = { z: az, r, h, t: 1.05, sides: 3, windows: { y: 5.6, w: 1.7, h: 3.9 }, outer: MASON, inner: [M.marble, 0xeae2d3], conch: GOLD, stilt: 0, roofMat: LEAD, base: -4.4, deep: 0.13 }
  L.shell(m, 'apse', {}, (g) => L.apse(m, g, null, o))
  m.part('apse-in', { interior: true }, (g) => {
    L.apse(m, null, g, o)
    const z = o.z
    L.carvedCornice(g, L.arcPts(0, z, r + 0.01, PI / 2, PI * 1.5, 28), h - 0.34, 0.34, { caps: false, flip: true })
    // Slabs of marble bent to the curve, in bands between strips of porphyry, with linings in the windows.
    const l = PI * r, wa = [1 / 6, 1 / 2, 5 / 6].map((k) => k * l), { y: wy, w: ww, h: wh } = o.windows
    const holes = wa.map((x) => ({ x0: x - ww / 2 - 0.16, x1: x + ww / 2 + 0.16, y0: wy - 0.14, y1: wy + wh + ww / 2 + 0.16 }))
    g.warp(([x, y, q]) => { const a = PI * 1.5 - x / r; return [(r - q) * sin(a), y, z + (r - q) * cos(a)] }, 0.35, (f) => {
      f.rand = g.rand
      L.revet(f, l, 1.7, h - 0.34, holes, { seed: 5, plinth: 0.12, rows: [{ h: 2.3, w: 0.94, mats: [M.verde] }, { h: 0.3, w: 1.4, mats: [M.porphyry] }, { h: 3.1, w: 0.94, mats: [M.proconnesian] }, { h: 0.3, w: 1.4, mats: [M.porphyry] }, { h: 2.6, w: 0.94, mats: [M.rosso] }, { h: 0.3, w: 1.4, mats: [M.porphyry] }, { h: 2.2, w: 0.94, mats: [M.proconnesian] }] })
      for (const x of wa) {
        const arc = (q, y0) => [[x - q, y0], ...Array.from({ length: 17 }, (_, i) => [x - q * cos((i / 16) * PI), wy + wh + q * sin((i / 16) * PI)]), [x + q, y0]], a = arc(ww / 2, wy), b = arc(ww / 2 + 0.18, wy - 0.16)
        f.use(M.marble, 0xf2ebdd)
        const c = [...a, a[0]], d = [...b, b[0]]
        for (let i = 1; i < c.length; i++) f.quad([d[i - 1][0], d[i - 1][1], 0.05], [c[i - 1][0], c[i - 1][1], 0.06], [c[i][0], c[i][1], 0.06], [d[i][0], d[i][1], 0.05]).quad([c[i - 1][0], c[i - 1][1], 0.06], [c[i - 1][0], c[i - 1][1], -0.74], [c[i][0], c[i][1], -0.74], [c[i][0], c[i][1], 0.06])
      }
    })
    // Jewelled cross on a starry disc above a meadow, as in the 6th-century apse at Classe.
    const c = new A.Painter(g, { map: L.conchMap(r, h, z), edge: 0.4 }), rr = random(8)
    c.poly([[-r * 1.5, 0], [r * 1.5, 0], [r * 1.5, 1.1], ...Array.from({ length: 13 }, (_, i) => [r * (1.4 - (2.8 * i) / 12), 1.2 + 0.18 * sin(i * 1.7)]), [-r * 1.5, 1.1]], 0x6d8f4c)
    for (let i = 0; i < 70; i++) { const x = rr.range(-r * 1.35, r * 1.35), y = rr.range(0.1, 1.05), t = [0xe9dcc0, 0xb8432f, 0xd9a441, 0x86a45c][(rr() * 4) | 0]; for (let k = 0; k < 4; k++) c.oval(x + 0.05 * cos(k * 1.57), y + 0.05 * sin(k * 1.57), 0.04, 0.03, t, { n: 6 }) }
    c.oval(0, 4.0, 2.45, 2.45, 'gold', { n: 60 }).oval(0, 4.0, 2.4, 2.4, 0xb8432f, { n: 60 }).oval(0, 4.0, 2.26, 2.26, 'gold', { n: 60 }).oval(0, 4.0, 2.14, 2.14, 0x274a78, { n: 60 })
    for (let i = 0; i < 60; i++) { const a = i * 2.4, q = 2.02 * sqrt((i + 0.5) / 60), x = q * cos(a), y = 4.0 + q * sin(a); if (abs(x) > 0.3 || y < 2.4) c.oval(x, y, 0.05, 0.05, 'gold', { n: 6 }) }
    c.at(0, 2.3, 3.5, () => A.jewelCross(c))
    const arch = new A.Painter(g, { map: (u, v) => { const t = PI / 2 - u / (r + 0.4); return [(r + v) * cos(t), h + (r + v) * sin(t), ZE + 0.012] }, edge: 0.4 })
    arch.at((-PI * (r + 0.4)) / 2, 0, 1, () => A.border(arch, PI * (r + 0.4), 0.05, 0.62, 'scroll'))
    for (const s of [-1, 1]) { const flat = new A.Painter(g, { map: (u, v) => [u, v, ZE + 0.012], lift: 0.008 }); tree(flat, s * 7.3, HU + 1.6, 1.0, 5) }
    for (const s of [-1, 1]) g.at(s > 0 ? r : -N, 0, ZE, () => { L.revet(g, N - r, 0, HU + 1.4, [], { seed: 40 + s, rows: [{ h: 3.84, w: 0.9, mats: [M.verde] }, { h: 0.3, w: 1.2, mats: [M.porphyry] }, { h: 3.1, w: 0.9, mats: [M.proconnesian] }, { h: 0.3, w: 1.2, mats: [M.porphyry] }, { h: 2.6, w: 0.9, mats: [M.rosso] }, { h: 0.3, w: 1.2, mats: [M.porphyry] }, { h: 3.6, w: 0.9, mats: [M.proconnesian] }] }) })
    // Soffit between the wall and the conch.
    g.use(...GOLD).barrel(0, h, (ZE + z) / 2, r, ZE - z + 0.04, { seg: 32 })
    for (const s of [-1, 1]) { g.use(M.marble, 0xeae2d3); s < 0 ? g.quad([-r, 0, ZE + 0.02], [-r, 0, z - 0.02], [-r, h, z - 0.02], [-r, h, ZE + 0.02]) : g.quad([r, 0, z - 0.02], [r, 0, ZE + 0.02], [r, h, ZE + 0.02], [r, h, z - 0.02]) }
  })
}
void [INNER, RT, YS, ZS, lead, lerp]
