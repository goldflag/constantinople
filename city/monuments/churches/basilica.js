// Early Byzantine basilica: nave and two aisles, with or without galleries, timber roof, apse to the east (−Z), narthex to the west.
import { PI, abs, clamp, cos, lerp, max, min, round, sin } from '../../kit/geom.js'
import * as L from './lib.js'
import * as A from './paint.js'
import * as Fit from './fittings.js'
import * as Mural from './murals.js'
import * as Frieze from './friezes.js'
const { M, P, put } = L

/**
 * nw: half nave width measured to the column axis, aw: clear aisle width, z0: chord of the apse, z1: inside of the west wall, n: columns a side,
 * col: { h, r, shafts, kind }, beam: flat carved entablature instead of arches, gal: { h, r, shafts } columns of a gallery or null,
 * clear: height of the clerestory, apse: { r, sides, windows }, narthex: depth, porch: 'columns' | 'doors', wall / inner: [material, tint],
 * saints: kinds of the figures painted between the clerestory windows, murals / goods: false leaves out the painted walls or the movable things, doors: width and height of the main door, conch: draws the picture in the apse.
 * Returns the levels, for furniture, stops and volumes.
 */
export function basilica(m, o) {
  const { nw, aw, z0, z1, n, col, beam = false, gal = null, clear = 3, narthex: nd = 4.2, porch = 'doors', wall = [M.brick, 0xf0dccc], inner = [M.plaster, 0xeadfc9], upper = inner, t = 0.85, nt = 0.68, roofTint = 0xffffff, door = [2, 3.6], ceiling = null, floor = 'slab', court = true, stair = !!gal, dado = true, steps = 1, near = 300, transept = null } = o
  const apse = { r: nw * 0.72, sides: 3, ...o.apse }
  const X = nw + nt / 2 + aw, XO = X + t, len = z1 - z0, s = len / (n + 1), ZE = z0 - t, ZW = z1 + t
  const SO = o.socle ?? 0.42 // height of the base course outside
  const pier = 0.3 // half depth of the responds at both ends of the colonnade
  const A0 = col.h + (beam ? 0.98 : s / 2 + 0.5), G = gal ? A0 + 0.12 : null
  const HA = gal ? G + gal.h + 0.95 : col.h + 1.3, lean = aw * 0.36, HL = HA + lean, HN = HL + clear, up = (nw + nt / 2) * 0.44
  const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })
  for (const [k, c] of [['c', col], ['g', gal]]) if (c) c.shafts.forEach((q, i) => L.column(m, `${o.id}-${k}${i}`, { h: c.h, r: c.r, shaft: q, kind: c.kind ?? 'composite', impost: beam && k === 'c' ? 0 : c.r * 0.9, interior: true }))
  const at = (i) => z1 - i * s
  const west = nd + t // depth of the narthex including its west wall
  const Z2 = ZW + west, HX = gal ? HA : col.h + 1.1, rx = (gal ? HL : HX + nd * 0.36)

  // One bay of the aisle wall, one with a door, and one of the clerestory: repeated along both sides.
  const bayW = min(s - 0.55, 2.7), low = { y: 0.5, h: (gal ? G - 0.9 : HA - 0.7) - bayW / 2 - 0.5 }, ww = min(1.3, bayW * 0.5)
  // Sills stand above the marble facing of the walls inside, or the facing ends below them.
  const wy = dado && low.y + low.h - 2.62 > 0.9 ? max(2.62, low.y + low.h * 0.42) : low.y + low.h * 0.42, DH = min(2.35, wy - 0.2)
  const bays = (k) => Array.from({ length: n + 1 }, (_, i) => { const z = z1 - (i + 0.5) * s, arm = (o.arms?.[k > 0 ? 's' : 'n'] ?? []).some((q) => abs((k > 0 ? z1 - (q + 0.5) * s : z0 + (q + 0.5) * s) - z) < 0.1); return { x: k > 0 ? z - z0 : z1 - z, z, door: i === 1 && o.sideDoor !== false && !arm, arm } })
  const aisle = (door) => (g) => {
    const x = s / 2, d = { x, y: 0, w: 1.3, h: 2.6 }
    g.use(...wall)
    L.facade(m, g, { len: s, y: 0, h: gal ? G : HA, t, ends: false, socle: SO, bays: door ? [] : [{ x, w: bayW, y: low.y, h: low.h, steps, windows: [win(x, wy, ww, low.y + low.h - wy - 0.1)] }], openings: door ? [d] : [], mats: { back: inner } })
    if (door) g.at(x, 0, 0, () => { L.doorframe(g, d.w, d.h, { depth: t, f: 0.24 }); L.leaves(m, g, d.w, d.h, -t * 0.55, 0) })
    if (gal) { g.use(...wall); L.facade(m, g, { len: s, y: G, h: HA - G, t, ends: false, bays: [{ x, w: bayW, y: G + 0.7, h: HA - G - 1.35 - bayW / 2, steps, windows: [win(x, G + 1.1, ww * 0.9, HA - G - 1.75 - bayW / 2)] }], mats: { back: inner } }) }
  }
  const far = { far: 110, plain: near, coarse: false }
  const aisleBay = L.piece(m, `${o.id}-aisle`, far, aisle(false)), doorBay = o.sideDoor === false ? null : L.piece(m, `${o.id}-aisle-door`, far, aisle(true))
  const clere = (g) => {
    const b = gal ? G + gal.h : A0, x = s / 2
    // Below the aisle roof the outer side of this wall is seen from the gallery or aisle, so it is plastered too.
    g.use(...inner).wall(s, b, HL - b, nt, gal ? [{ x, y: b, w: s - 0.5, h: 0.05, arch: 1 }] : [], { mats: { front: inner, back: upper, reveal: inner }, seg: g.level ? 6 : 14, caps: false })
    g.use(...wall)
    L.facade(m, g, { len: s, y: HL, h: HN - HL, t: nt, ends: false, bays: [{ x, w: min(s - 0.7, 2.2), y: HL + 0.2, h: 0.05, steps: 0, windows: [win(x, HL + 0.35, min(1.35, s * 0.42), clear * 0.52)] }], mats: { back: upper } })
  }
  const clereBay = L.piece(m, `${o.id}-clerestory`, { ...far, solid: false }, clere)
  // Outer walls: aisles, east end, west wall.
  L.shell(m, 'walls', { far: near }, (g) => {
    for (const side of ['n', 's']) L.face(g, side, side === 's' ? XO : -XO, ZE, ZW, (l) => {
      const dx = side === 's' ? 1 : n - 1
      const arm = o.arms?.[side] ?? [] // bays opened to a side room, counted from the left as seen from outside
      if (!g.level) for (const i of arm) g.at(t + i * s, 0, 0, () => { g.use(...wall); L.facade(m, g, { len: s, y: 0, h: HA, t, ends: false, openings: [{ x: s / 2, y: 0, w: s - 0.7, h: HA - 1.1 - (s - 0.7) / 2, arch: 1 }], mats: { front: inner, back: inner, reveal: inner } }) })
      for (let i = 0; i <= n; i++) if (!arm.includes(i)) put(m, g, i === dx && o.sideDoor !== false ? doorBay : aisleBay, t + i * s, 0, 0, 0, { tint: L.shadeOf(0xffffff, 0.95 + 0.05 * g.rand()) })
      if (g.level === 1 && o.holes) for (let i = 0; i <= n; i++) { if (!arm.includes(i)) g.at(t + i * s, 0, 0, () => aisle(i === dx && o.sideDoor !== false)(g)) }
      if (g.level === 1 && o.holes) for (const x of [0, l - t]) g.at(x, 0, 0, () => g.use(...wall).wall(t, 0, HA, t, [], { mats: { back: inner }, caps: false }))
      else if (g.level) { const w = min(s - 0.55, 2.7); g.use(...wall).wall(l, 0, HA, t, [], { mats: { back: inner }, caps: false }); for (let i = 0; i <= n; i++) L.darkWindows(g, [win(t + (i + 0.5) * s, max(2.4, wy), min(1.3, w * 0.5), 1.4)]) }
      else for (const x of [0, l - t]) g.at(x, 0, 0, () => g.use(...wall).wall(t, 0, HA, t, [], { mats: { back: inner }, caps: false }))
      const q = g.solid
      g.solid = false
      if (gal && !g.level) g.use(M.marble, 0xe2d9c8).sweep(P.prof('string', 0.24), [[0, 0], [l, 0]], { y: G - 0.1, caps: false })
      L.eaves(m, g, [[0, 0], [l, 0]], HA - 0.36, { rows: 2 })
      g.solid = q
    })
    const gable = (l) => { const c = l / 2, k = nw + nt / 2; return [[0, HA], [c - k - 0.01, HL], [c - k, HN + 0.06], [c, HN + up + 0.06], [c + k, HN + 0.06], [c + k + 0.01, HL], [l, HA]] }
    const flank = XO - (nw + nt / 2 + aw / 2)
    L.face(g, 'e', ZE, -XO, XO, (l) => {
      const c = l / 2, k = apse.r
      const bays = [flank, l - flank].flatMap((x) => [{ x, w: min(2.6, aw - 0.8), y: 0.6, h: (gal ? G : HA) - 2.4, steps, windows: [win(x, 2.2, 1.1, 1.5)] }, ...(gal ? [{ x, w: min(2.6, aw - 0.8), y: G + 0.5, h: HA - G - 2, steps, windows: [win(x, G + 1.1, 1, 1.1)] }] : [])])
      const high = HL + 0.4 > (apse.h ?? HL - k - 1.2) + k ? [-1, 0, 1].map((i) => win(c + i * 1.9, HL + 0.5, 1.05, clear * 0.45 + (i ? 0 : 0.5))) : []
      g.use(...wall)
      L.facade(m, g, { len: l, y: 0, h: 0, t, ends: false, socle: SO, topline: gable(l), openings: [{ x: c, y: 0, w: 2 * k, h: apse.h ?? HL - k - 1.2, arch: 1, back: true }], bays: [...bays, { x: c, w: 5.6, y: HL + 0.1, h: 0.05, steps: 0, windows: high }], mats: { back: upper, reveal: upper } })
    })
    L.face(g, 'w', ZW, -XO, XO, (l) => {
      const c = l / 2, d = [{ x: c, y: 0, w: door[0], h: door[1] }, ...[-1, 1].map((q) => ({ x: c + q * min(nw * 0.56, 3.1), y: 0, w: door[0] * 0.72, h: door[1] * 0.8 })), ...[-1, 1].map((q) => ({ x: c + q * (nw + nt / 2 + aw / 2), y: 0, w: door[0] * 0.72, h: door[1] * 0.8 }))]
      const above = gal ? [...[-1, 0, 1].map((i) => ({ x: c + i * nw * 0.6, y: G, w: nw * 0.42, h: gal.h - 0.5, arch: 1, up: true })), ...[-1, 1].map((q) => ({ x: c + q * (nw + nt / 2 + aw / 2), y: G, w: 1.3, h: 2.3, arch: 1, up: true }))] : []
      const wins = [-1, 0, 1].map((i) => win(c + i * nw * 0.56, HL + 0.35, min(1.7, nw * 0.3), clear * 0.55 + (i ? 0 : 0.7)))
      g.use(...wall)
      if (gal) { L.facade(m, g, { len: l, y: 0, h: G, t, ends: false, openings: d, mats: { front: inner, back: inner } }); g.use(...wall) }
      // Inside a single-storey narthex the wall is plastered as far as the roof boards.
      const low2 = !gal && nd ? HA - 0.06 : 0
      if (low2) { L.facade(m, g, { len: l, y: 0, h: low2, t, ends: false, openings: d, mats: { front: inner, back: upper } }); g.use(...inner).quad([0.1, low2 - 0.04, 0.014], [l - 0.1, low2 - 0.04, 0.014], [l - 0.1, rx - 0.04, 0.014], [0.1, rx - 0.04, 0.014]); g.use(...wall) }
      L.facade(m, g, { len: l, y: gal ? G : low2, h: 0, t, ends: false, socle: nd ? 0 : SO, openings: gal ? above : low2 ? [] : d, topline: gable(l), bays: [{ x: c, w: 5.6, y: HL + 0.1, h: 0.05, steps: 0, windows: wins }], mats: { back: upper } })
      for (const e of d) g.at(e.x, 0, 0, () => { L.doorframe(g, e.w, e.h, { depth: t, f: e.w > 1.6 ? 0.36 : 0.26 }); L.leaves(m, g, e.w, e.h, -t * 0.55) })
    })
    // Clerestory walls above the aisle roofs, plastered inside.
    for (const side of ['n', 's']) L.face(g, side, side === 's' ? nw + nt / 2 : -nw - nt / 2, z0, z1, (l) => {
      if (g.level === 1 && o.holes) for (let i = 0; i <= n; i++) g.at(i * s, 0, 0, () => clere(g))
      else if (g.level) { g.use(...wall).wall(l, HL - 0.4, HN - HL + 0.4, nt, [], { mats: { back: upper } }); for (let i = 0; i <= n; i++) L.darkWindows(g, [win((i + 0.5) * s, HL + 0.35, min(1.35, s * 0.42), clear * 0.52)]) }
      else for (let i = 0; i <= n; i++) put(m, g, clereBay, i * s, 0, 0)
      const q = g.solid
      g.solid = false
      L.eaves(m, g, [[0, 0], [l, 0]], HN - 0.34, { rows: 2 })
      // Lead flashing where the aisle roof meets the wall.
      { const q2 = 0.34, y2 = HL + 0.2 - q2 * (lean / aw); g.use(M.lead, 0xe4e2dc).quad([0, y2, q2], [l, y2, q2], [l, HL + 0.3, 0.012], [0, HL + 0.3, 0.012]) }
      g.solid = q
    })
  })
  // Lower arcade or entablature, seen from both sides, and its columns.
  m.part('nave', { far: 120, interior: true }, (g) => {
    for (const k of [-1, 1]) g.at(k * nw, 0, k > 0 ? z0 : z1, k > 0 ? -PI / 2 : PI / 2, () => g.at(0, 0, nt / 2, () => { // local +Z looks into the nave
      if (beam) {
        const y = col.h
        g.use(M.marble, 0xf0e8da).box(len / 2, y, -nt / 2, len, 0.4, nt * 0.92, { bevel: 0.012 })
        for (const [z, f] of [[-0.03, 0], [-nt + 0.03, PI]]) g.at(f ? len : 0, 0, z, f, () => {
          if (o.carved) return Frieze.entablature(m, g, 0, len, y)
          g.use(M.marble, 0xf0e8da).sweep(P.prof('architrave', 0.4, 0.08), [[0, 0], [len, 0]], { y, caps: false })
          g.use(M.carved, 0xf4ecdc).sweep([[0.0, 0], [0.09, 0.05], [0.1, 0.16], [0.04, 0.24]], [[0, 0], [len, 0]], { y: y + 0.42, caps: false })
          L.carvedCornice(g, [[0, 0], [len, 0]], y + 0.66, 0.32, { out: 0.26 })
        })
        g.use(M.marble, 0xf0e8da).box(len / 2, y + 0.4, -nt / 2, len, 0.58, nt * 0.8, { bevel: 0 })
      } else {
        const list = Array.from({ length: n + 1 }, (_, i) => ({ x: (i + 0.5) * s, y: col.h, w: s - 0.55, h: 0.06, arch: 1 }))
        g.use(...upper).wall(len, col.h, A0 - col.h, nt, list, { mats: { front: o.spandrel ?? upper, back: inner, reveal: [M.marble, 0xeae2d3] }, seg: 16, caps: false })
        for (const q of list) L.ringArch(g.use(M.marble, 0xf1e9da), q.x, q.y + q.h, 0.03, q.w / 2 - 0.01, 0.13, 0.05, 16)
        L.carvedCornice(g, [[0, 0], [len, 0]], A0 - 0.02, 0.26)
      }
      for (let i = 1; i <= n; i++) put(m, g, `${o.id}-c${i % col.shafts.length}`, i * s, 0, -nt / 2)
      if (gal) for (let i = 1; i <= n; i++) put(m, g, `${o.id}-g${i % gal.shafts.length}`, i * s, G, -nt / 2)
      for (const x of [pier / 2, len - pier / 2]) { g.use(M.marble, 0xe9e1d2).box(x, 0, -nt / 2, pier, col.h, nt * 0.9, { bevel: 0.01 }); if (gal) g.box(x, G, -nt / 2, pier, gal.h, nt * 0.8, { bevel: 0.01 }) }
      if (gal) {
        const rail = L.piece(m, `${o.id}-rail`, { interior: true, far: 60 }, (q) => (q.level ? q.use(M.marble, 0xf0e8da).box(0, 0, 0, s - gal.r * 2.6, 1.0, 0.18) : P.parapet(q, s - gal.r * 2.6, { h: 1.0, every: 4 })))
        for (let i = 0; i <= n; i++) put(m, g, rail, (i + 0.5) * s, G, -nt / 2)
        for (let i = 0; i <= n; i++) L.ringArch(g.use(M.marble, 0xf1e9da), (i + 0.5) * s, G + gal.h + 0.05, 0.03, (s - 0.5) / 2 - 0.01, 0.1, 0.05, 14)
      }
    }))
  })
  // Apse.
  const hs = apse.h ?? HL - apse.r - 1.2, ao = { z: ZE, r: apse.r, h: hs, t: 0.8, sides: apse.sides, windows: apse.windows ?? { y: 1.9 + (o.synthronon ? o.synthronon * 0.42 : 0), w: min(1.5, apse.r * 0.42), h: hs * 0.42 }, outer: wall, inner: apse.inner ?? [M.marble, 0xe8e0d2], conch: apse.conch ?? [M.goldmosaic, 0xffffff], deep: 0.12, socle: SO }
  L.shell(m, 'apse', { far: near, solid: true }, (g) => L.apse(m, g, null, ao))
  m.part('apse-in', { interior: true }, (g) => {
    L.apse(m, null, g, ao)
    const y = hs + 0.02
    g.use(M.marble, 0xf0e8da)
    L.carvedCornice(g, L.arcPts(0, ZE, apse.r + 0.01, PI / 2, PI * 1.5, 24), y - 0.3, 0.3)
    g.collidable(() => g.use(M.marblefloor, 0xe9e1d3).lathe([[apse.r + 0.1, 0], [0, 0.0002]], { z: ZE, seg: 32 }))
    o.conch?.(g, new A.Painter(g, { map: L.conchMap(apse.r, hs, ZE), edge: 0.5, q: 0.7 }), apse.r)
    // Mosaic band on the arch of the apse.
    if (o.band !== false) g.at(0, hs, z0 + 0.02, () => { const c = new A.Painter(g, { map: (u, v) => [-(apse.r + 0.08 + v) * cos(u / apse.r), (apse.r + 0.08 + v) * sin(u / apse.r), 0], edge: 0.4 }); A.border(c, PI * apse.r, 0, 0.55, o.band ?? 'rosette') })
  })
  // Floors.
  m.part('floor', { interior: true, solid: true }, (g) => {
    g.use(M.marblefloor, 0xe4dccd).quad([-X, -0.004, ZW + west], [X, -0.004, ZW + west], [X, -0.004, ZE], [-X, -0.004, ZE])
    g.solid = false
    if (floor === 'opus') {
      const d = nw * 2 - nt - 0.6, k = max(1, round((len - 1) / d)), w = (len - 1) / k
      for (let i = 0; i < k; i++) L.opusField(g, -d / 2, z1 - 0.5 - (i + 1) * w + 0.15, d / 2, z1 - 0.5 - i * w - 0.15, 0.002, { mats: i % 2 ? [M.verde, M.marble, M.porphyry] : [M.porphyry, M.marble, M.verde] })
      for (const k2 of [-1, 1]) L.slabFloor(g, k2 > 0 ? nw + nt / 2 : -X, z0, k2 > 0 ? X : -nw - nt / 2, z1, 0, { a: 1.5, b: 1 })
    } else {
      L.slabFloor(g, -X, z0, X, z1, 0, { a: 2, b: 1.05 })
      // Bands of green marble across the nave and discs between them.
      const b0 = z0 + 7, b1 = z1 - 1.6, k = max(1, round((b1 - b0) / 7)), wn = nw - nt / 2 - 0.42
      if (nw > 4.5) for (let i = 0; i <= k; i++) { const z = lerp(b0, b1, i / k); g.use(M.verde, 0xe6e6de).quad([-wn, 0.007, z + 0.24], [wn, 0.007, z + 0.24], [wn, 0.007, z - 0.24], [-wn, 0.007, z - 0.24]); if (i < k) { const c = lerp(b0, b1, (i + 0.5) / k); [[1.25, M.marble, 0xf1eadb], [1.12, i % 2 ? M.verde : M.porphyry, 0xffffff], [0.72, M.marble, 0xf1eadb], [0.6, i % 2 ? M.giallo : M.verde, 0xffffff]].forEach(([r, id, tn], j) => g.use(id, tn).lathe([[r, 0], [0, 0.0001]], { y: 0.007 + j * 0.0016, z: c, seg: 40 })) } }
    }
    L.slabFloor(g, -X, ZW, X, ZW + nd, 0, { a: 1.7, b: 0.95 })
    if (dado) for (const k of [-1, 1]) g.at(k * X, 0, k > 0 ? z0 : z1, k > 0 ? -PI / 2 : PI / 2, () => {
      // Facing and moulding stop at the side door and at the openings of side arms, taken from the same list of bays as the wall itself.
      const B = bays(k).filter((b) => b.x > 0 && b.x < len).sort((a, b) => a.x - b.x), gaps = B.filter((b) => b.door || b.arm).map((b) => (b.arm ? [b.x - s / 2, b.x + s / 2, DH] : [b.x - 0.9, b.x + 0.9, DH]))
      L.revet(g, len, 0, DH, gaps.map(([x0, x1]) => ({ x0, x1, y0: 0, y1: DH })), { seed: 5 + k, rows: [{ h: DH - 0.35, w: 0.95, mats: o.dado ?? [M.proconnesian, M.verde, M.proconnesian, M.rosso] }] })
      let from = 0
      for (const [a, b] of [...gaps, [len, len]]) { if (a - from > 0.2) L.carvedCornice(g, [[from, 0.02], [a, 0.02]], DH, 0.16, { caps: true }); from = b }
    })
  })
  if (o.murals !== false) m.part('wall-paint', { interior: true, shadow: false }, (g) => {
    const top = (gal ? G - 0.58 : HA - 0.36), y0 = (dado ? DH + 0.17 : 1.75), first = o.first ?? 0, S = { m, mat: o.fresco ?? M.fresco }, KIN = ['bishop', 'monk', 'apostle', 'warrior', 'bishop', 'apostle', 'monk'], mat = o.fresco ?? M.fresco, H = clamp(top - 0.36 - y0 - 0.25, 0.9, 1.9)
    let nr = first
    for (const k of [-1, 1]) g.at(k * X, 0, k > 0 ? z0 : z1, k > 0 ? -PI / 2 : PI / 2, () => {
      // Aisle walls: fields of three bays with standing saints between the windows, an ornament under the roof.
      const all = bays(k).sort((a, b) => a.x - b.x), hole = (b) => (b.door ? { x: b.x, y: 0, w: 1.8, h: 2.95 } : { x: b.x, y: wy, w: ww, h: low.y + low.h - wy - 0.1, arch: 1 })
      let run = []
      const flush = () => {
        if (!run.length) return
        const a = run[0].x - s / 2, w = run.length * s, hs = run.map((b) => ({ ...hole(b), x: b.x - a }))
        g.at(a, 0, 0, 0, () => {
          if (!dado) Mural.hanging(g, w, 0.12, 1.7, hs, S)
          if (H > 0.95) { Mural.field(g, w, y0, top - 0.36, hs, { mat, sky: [0x2f4a66, 0x3a5a5e, 0x33496a][nr % 3], split: 0.14 }); nr = Mural.row(m, g, w, y0 + 0.12, H, hs, KIN, { mat, first: nr }) }
          Mural.strip(g, 0, w, top - 0.31, 0.29, ['scroll', 'rosette', 'jewels'][first % 3], S)
        })
        run = []
      }
      for (const b of all) { if (b.arm) flush(); else { run.push(b); if (run.length === 3) flush() } }
      flush()
    })
    for (const k of [-1, 1]) {
      const a = k > 0 ? nw + nt / 2 : -X, w = X - nw - nt / 2
      // East and west ends of the aisles.
      g.at(a, 0, z0, 0, () => { const h = [{ x: w / 2 - k * 0, y: 2.2, w: 1.1, h: 1.5, arch: 1 }]; Mural.hanging(g, w, 0.12, 1.6, [], S); Mural.field(g, w, 1.68, top - 0.36, h, { mat, sky: 0x3a5a5e, split: 0.12 }); Mural.strip(g, 0, w, top - 0.31, 0.29, 'scroll', S) })
      g.at(k > 0 ? X : -nw - nt / 2, 0, z1, PI, () => { const d = [{ x: w / 2, y: 0, w: door[0] * 0.72 + 0.5, h: door[1] * 0.8 + 0.4 }]; Mural.hanging(g, w, 0.12, 1.6, d, S); if (top - 0.4 > door[1] * 0.8 + 0.7) Mural.field(g, w, 1.68, top - 0.36, d, { mat, sky: 0x2f4a66, split: 0.1 }); Mural.strip(g, 0, w, top - 0.31, 0.29, 'scroll', S) })
      // Archangels beside the apse.
      const e = apse.r + 0.62, free = nw - nt / 2 - e
      if (free > 0.62 && o.angels !== false) g.at(k > 0 ? e - 0.12 : -nw + nt / 2, 0, z0, 0, () => { Mural.hanging(g, free + 0.12, 0.3, 1.7, [], S); Mural.field(g, free + 0.12, 1.75, 5.05, [], { mat, sky: 0x2f4a66, split: 0.16 }) })
      if (free > 0.62 && o.angels !== false) L.put(m, g, Mural.figure(m, 'angel', k > 0 ? 1 : 0, mat), k * (e + free / 2 - 0.06), 1.98, z0 + 0.016, 0, { scale: [2.5, 2.5, 2.5] })
      if (o.saints) for (let i = 1; i <= n; i++) L.put(m, g, Mural.figure(m, o.saints[(i + (k > 0 ? 2 : 0)) % o.saints.length], i, mat), k * (nw - nt / 2 - 0.014), HL + 0.32, z1 - i * s, k > 0 ? -PI / 2 : PI / 2, { scale: [2, 2, 2] })
      if (o.saints) g.at(k * (nw - nt / 2), 0, k > 0 ? z0 : z1, k > 0 ? -PI / 2 : PI / 2, () => Mural.strip(g, 0, len, HL - 0.42, 0.44, 'scroll', S))
    }
    // West wall over the main door: Christ, the Virgin and saints.
    if (!gal) { const l = 2 * nw - nt, a = door[1] + 0.8, b = min(HL - 0.1, a + 3.4), h = b - a; if (h > 1.3) g.at(nw - nt / 2, 0, z1, PI, () => { Mural.field(g, l, a, b, [], { mat, sky: 0x2f4a66, split: 0.16 }); Mural.row(m, g, l, a + 0.14, min(2.4, h - 0.35), [], ['bishop', 'apostle', 'angel', 'mother', 'christ', 'angel', 'apostle', 'monk'], { mat, pitch: l / 8.4 }) }) }
    // Marble bands and slabs round the apse between the seats of the clergy and the windows.
    if (!o.apse?.plain) {
      const r = apse.r - 0.012, q = 26, p = L.arcPts(0, ZE, r, PI / 2, PI * 1.5, q), sit = (o.synthronon ?? 0) * 0.42, sill = ao.windows?.y ?? 1.9, H1 = sill - 0.22
      if (H1 - sit > 0.5) {
        const belt = (u, v, c) => { for (let i = 0; i < q; i++) { const [a, b] = [p[i], p[i + 1]]; g.use(...c(i)).quad([a[0], u, a[1]], [b[0], u, b[1]], [b[0], v, b[1]], [a[0], v, a[1]]) } }
        belt(sit, H1 - 0.24, (i) => [[M.verde], [M.proconnesian], [M.rosso, 0xf6e6dc], [M.proconnesian]][i % 4]); belt(H1 - 0.24, H1 - 0.04, () => [M.porphyry])
        g.use(M.marble, 0xf0e8da)
        for (let i = 0; i <= q; i++) g.at(p[i][0], sit, p[i][1], 0, () => g.cyl(0, 0, 0, 0.022, H1 - 0.24 - sit, { seg: 6 }))
        L.carvedCornice(g, p, H1 - 0.05, 0.13, { caps: false })
      }
    }
    // Narthex: painted dado and a row of saints beside the doors.
    if (nd) {
      const HX2 = gal ? G - 0.6 : col.h + 0.8, a = stair && gal ? -X + 3.75 : -X, w = X - a, dd = [[0, door[0], door[1]], ...[-1, 1].map((q) => [q * min(nw * 0.56, 3.1), door[0] * 0.72, door[1] * 0.8]), ...[-1, 1].map((q) => [q * (nw + nt / 2 + aw / 2), door[0] * 0.72, door[1] * 0.8])].filter(([x]) => x > a)
      const hs = dd.map(([x, dw, dh]) => ({ x: x - a, y: 0, w: dw + 0.66, h: dh + 0.5 }))
      g.at(a, 0, ZW, 0, () => { Mural.dado(g, w, hs, { m, h: 1.35, first }); Mural.field(g, w, 1.86, min(HX2, 4.2), hs, { mat, sky: 0x33496a, split: 0.1 }); Mural.row(m, g, w, 1.95, min(1.85, min(HX2, 4.2) - 2.2), hs, ['monk', 'bishop', 'warrior', 'apostle'], { mat, first }) })
      const zz = ZW + nd
      for (const k of [-1, 1]) if (k > 0 || a === -X) g.at(k > 0 ? X : a, 0, k > 0 ? ZW : zz, k > 0 ? -PI / 2 : PI / 2, () => Mural.dado(g, nd, [], { m, h: 1.35, first: first + k }))
    }
  })
  // Timber roofs: trusses, boards seen from below, tiles above.
  L.truss(m, `${o.id}-truss`, 2 * nw, up * 0.96)
  m.part('roof-in', { interior: true }, (g) => {
    const k = nw + nt / 2, kx0 = k, y = HN + 0.02, wood = [M.planks, 0xb89a78]
    g.use(...wood).quad([0, y + up, z0], [0, y + up, z1], [-k, y, z1], [-k, y, z0]).quad([k, y, z0], [k, y, z1], [0, y + up, z1], [0, y + up, z0])
    for (const q of [-1, 1]) {
      const a = q * (nw + nt / 2), b = q * X, h1 = HL - 0.03, h0 = HA - 0.03
      q > 0 ? g.quad([b, h0, z0], [b, h0, z1], [a, h1, z1], [a, h1, z0]) : g.quad([a, h1, z0], [a, h1, z1], [b, h0, z1], [b, h0, z0])
    }
    if (ceiling) ceiling(g, HN - 0.15, k)
    else for (let i = 0; i <= (n + 1) * (s > 3.4 ? 2 : 1); i++) { const z = lerp(z0 + 0.3, z1 - 0.3, i / ((n + 1) * (s > 3.4 ? 2 : 1))); put(m, g, `${o.id}-truss`, 0, HN - 0.08, z) }
    // Wall plates that carry the rafters of the aisle roofs.
    g.use(M.timber, 0xb89a78)
    for (const q of [-1, 1]) g.box(q * (kx0 + 0.08), HL - 0.33, (z0 + z1) / 2, 0.17, 0.27, len, { bevel: 0, skip: 'front back' }).box(q * (X - 0.07), HA - 0.2, (z0 + z1) / 2, 0.15, 0.18, len, { bevel: 0, skip: 'front back' })
    g.use(M.timber, 0xdac3a4)
    for (let i = 0; i <= 2 * (n + 1); i++) for (const q of [-1, 1]) { const z = lerp(z0 + 0.1, z1 - 0.1, i / (2 * n + 2)), a = nw + nt / 2, l = Math.hypot(aw, lean); g.at(q * (a + aw / 2), (HL + HA) / 2 - 0.16, z, 0, () => g.box(0, 0, 0, l, 0.18, 0.15, { bevel: 0 }), { roll: -q * Math.atan2(lean, aw) }) }
    if (gal) for (const q of [-1, 1]) { // gallery floor on beams
      const a = q > 0 ? nw - nt / 2 : -X, b = q > 0 ? X : -nw + nt / 2
      g.collidable(() => g.use(M.marblefloor, 0xdfd6c6).quad([a, G, z1], [b, G, z1], [b, G, z0], [a, G, z0]))
      g.use(...wood).quad([a, G - 0.3, z0], [b, G - 0.3, z0], [b, G - 0.3, z1], [a, G - 0.3, z1])
      g.use(M.timber, 0xdac3a4)
      for (let i = 0; i <= 3 * (n + 1); i++) g.box(q * (nw + nt / 2 + aw / 2), G - 0.52, lerp(z0 + 0.12, z1 - 0.12, i / (3 * n + 3)), aw, 0.24, 0.17, { bevel: 0 })
    }
    g.collider(() => { g.quad([-k, HN + 0.2, z0], [0, HN + up, z0], [0, HN + up, z1], [-k, HN + 0.2, z1]).quad([0, HN + up, z0], [k, HN + 0.2, z0], [k, HN + 0.2, z1], [0, HN + up, z1]); for (const q of [-1, 1]) g.quad([q * k, HL, z0], [q * XO, HA, z0], [q * XO, HA, z1], [q * k, HL, z1]) })
  })
  const ov = 0.45, kn = up / (nw + nt / 2), ka = lean / aw, kx = nw + nt / 2
  L.roof(m, 'nave-roof', [
    [[kx + ov, HN - ov * kn + 0.08, ZW + 0.3], [kx + ov, HN - ov * kn + 0.08, ZE - 0.3], [0, HN + up + 0.08, ZE - 0.3], [0, HN + up + 0.08, ZW + 0.3]],
    [[-kx - ov, HN - ov * kn + 0.08, ZE - 0.3], [-kx - ov, HN - ov * kn + 0.08, ZW + 0.3], [0, HN + up + 0.08, ZW + 0.3], [0, HN + up + 0.08, ZE - 0.3]],
  ], { ridges: [[[0, HN + up + 0.12, ZE - 0.3], [0, HN + up + 0.12, ZW + 0.3]]], tint: roofTint })
  L.roof(m, 'aisle-roofs', [
    [[XO + ov, HA - (t + ov) * ka * 0.4 + 0.05, ZW + 0.2], [XO + ov, HA - (t + ov) * ka * 0.4 + 0.05, ZE - 0.2], [kx, HL + 0.08, ZE - 0.2], [kx, HL + 0.08, ZW + 0.2]],
    [[-XO - ov, HA - (t + ov) * ka * 0.4 + 0.05, ZE - 0.2], [-XO - ov, HA - (t + ov) * ka * 0.4 + 0.05, ZW + 0.2], [-kx, HL + 0.08, ZW + 0.2], [-kx, HL + 0.08, ZE - 0.2]],
  ], { tint: roofTint })

  // Narthex: one storey, or two when there is a gallery. Its west front is open between columns or closed with doors.
  const stairW = 1.1, well = 3.45
  if (nd) {
    if (porch === 'columns') L.column(m, `${o.id}-porch`, { h: G ? G - 0.95 : col.h, r: 0.36, shaft: M.proconnesian, kind: col.kind ?? 'composite' })
    L.shell(m, 'narthex', { far: near }, (g) => {
      const base = gal ? G : HX
      L.face(g, 'w', Z2, -XO, XO, (l) => {
        const c = l / 2, wide = porch === 'columns' ? nw * 1.9 : 0
        const open = porch === 'columns' ? [{ x: c, y: 0, w: wide, h: base - 0.95 }] : [{ x: c, y: 0, w: door[0], h: door[1] }, ...[-1, 1].map((q) => ({ x: c + q * nw * 0.72, y: 0, w: door[0] * 0.75, h: door[1] * 0.82 }))]
        const w = min(2.6, aw * 0.6), side = [-1, 1].map((q) => ({ x: c + q * (nw + nt / 2 + aw / 2), w, y: 0.6, h: base - 1.4 - w / 2, steps, windows: [win(c + q * (nw + nt / 2 + aw / 2), 2.1, w * 0.45, base - 3.4 - w / 2 + 0.5)] }))
        g.use(...wall)
        L.facade(m, g, { len: l, y: 0, h: base, t, ends: false, socle: SO, openings: open, bays: side, mats: { back: inner } })
        if (porch !== 'columns') for (const e of open) g.at(e.x, 0, 0, () => { L.doorframe(g, e.w, e.h, { depth: t, f: 0.3 }); L.leaves(m, g, e.w, e.h, -t * 0.55) })
        else {
          const y = base - 0.95, k = 4, d = wide / (k + 1)
          for (let i = 1; i <= k; i++) put(m, g, `${o.id}-porch`, c - wide / 2 + i * d, 0, -t * 0.45)
          const q = g.solid
          g.solid = false
          g.use(M.marble, 0xece4d5).box(c, y, -t * 0.45, wide + 0.4, o.carved ? 0.94 : 0.42, 0.72, { bevel: 0.01 })
          if (o.carved) for (const [z, f] of [[-t * 0.45 + 0.35, 0], [-t * 0.45 - 0.35, PI]]) g.at(f ? 2 * c : 0, 0, z, f, () => Frieze.entablature(m, g, c - wide / 2 - (f ? 0 : 0.2), c + wide / 2 + (f ? 0 : 0.2), y, { interior: false }))
          else for (const [z, f] of [[-0.06, 0], [-t * 0.9 + 0.06, PI]]) g.at(f ? 2 * c : 0, 0, z, f, () => { g.use(M.carved, 0xf0e8d8).sweep([[0, 0], [0.1, 0.05], [0.11, 0.15], [0.05, 0.24]], [[c - wide / 2, 0], [c + wide / 2, 0]], { y: y + 0.42, caps: false }); L.carvedCornice(g, [[c - wide / 2 - 0.2, 0], [c + wide / 2 + 0.2, 0]], y + 0.66, 0.3) })
          if (!o.carved) g.use(...wall).box(c, y + 0.42, -t * 0.45, wide, 0.53, 0.6)
          g.solid = q
        }
        if (gal) { g.use(...wall); L.facade(m, g, { len: l, y: G, h: HA - G, t, ends: false, bays: [-2, -1, 0, 1, 2].map((q) => ({ x: c + (q * (l - 4)) / 4.6, w: 2.4, y: G + 0.7, h: HA - G - 2.6, steps, windows: [win(c + (q * (l - 4)) / 4.6, G + 1.1, 1.15, HA - G - 3)] })), mats: { back: inner } }) }
        const q = g.solid
        g.solid = false
        L.eaves(m, g, [[0, 0], [l, 0]], HX - 0.36, { rows: 2 })
        g.solid = q
      })
      for (const side of ['n', 's']) L.face(g, side, side === 's' ? XO : -XO, ZW, Z2, (l) => {
        g.use(...wall).wall(l, 0, 0, t, [], { topline: side === 's' ? [[0, HX], [l, rx]] : [[0, rx], [l, HX]], mats: { back: inner }, caps: false })
        L.baseCourse(g, 0, l, 0, SO)
      })
      if (g.level !== 2) {
        g.use(M.planks, 0xb89a78)
        const y0 = HX - 0.03, y1 = rx - 0.03
        g.quad([-X, y1, ZW], [X, y1, ZW], [X, y0, Z2 - t], [-X, y0, Z2 - t])
        if (!g.level) { g.use(M.timber, 0xb89a78).box(0, y1 - 0.31, ZW + 0.09, 2 * X, 0.28, 0.17, { bevel: 0, skip: 'left right' }).box(0, y0 - 0.16, Z2 - t - 0.07, 2 * X, 0.18, 0.15, { bevel: 0, skip: 'left right' }); g.use(M.timber, 0xdac3a4); const a = Math.atan2(y1 - y0, nd), c = Math.hypot(nd, y1 - y0); for (let i = 0, k = round(2 * X / 0.95); i <= k; i++) g.at(lerp(-X + 0.12, X - 0.12, i / k), (y0 + y1) / 2 - 0.15, (ZW + Z2 - t) / 2, 0, () => g.box(0, 0, 0, 0.13, 0.15, c, { bevel: 0, skip: 'front back top' }), { pitch: a }); g.use(M.planks, 0xb89a78) }
        if (gal) {
          const a = -X + (stair ? well + 0.3 : 0)
          g.quad([a, G - 0.3, ZW], [X, G - 0.3, ZW], [X, G - 0.3, Z2 - t], [a, G - 0.3, Z2 - t])
          g.use(M.marblefloor, 0xdfd6c6).quad([a, G, Z2 - t], [X, G, Z2 - t], [X, G, ZW], [a, G, ZW])
          if (!g.level) { const q = g.solid; g.solid = false; g.use(M.timber, 0xdac3a4); for (let i = 0; i < 2 * X; i += 0.8) if (-X + i > a) g.box(-X + i, G - 0.52, (ZW + Z2 - t) / 2, 0.17, 0.24, nd, { bevel: 0 }); g.solid = q }
        }
      }
      if (stair && gal && g.level !== 2) {
        const w = stairW, xa = -X + well - w / 2 - 0.06, xb = -X + w / 2 + 0.03, za = Z2 - t - w / 2 - 0.05, zb = max(ZW + w / 2 + 0.05, za - well + w)
        const per = [9, 8, 9, 8, 9, 8], total = round(G / 0.178), fl = []
        for (let k = 0, left = total; left > 0; k++) { const c = min(left, k % 2 ? 8 : 9); fl.push(c); left -= c }
        o.stairs = { xa, xb, za, zb, flights: fl }
        L.wellStair(g, [[xa, za], [xa, zb], [xb, zb], [xb, za]], w, 0, G, fl, { m, tint: 0xcfc5b4 })
        // Light wall between the stair and the narthex, with a doorway at the foot.
        const zz = Z2 - t, x = -X + well + 0.3
        g.use(...inner).at(x, 0, zz, PI / 2, () => g.wall(zz - ZW, 0, G + 0.02, 0.18, [{ x: 0.62, y: 0, w: 1, h: 2.2, arch: 1 }], { caps: true }))
      }
    })
    L.roof(m, 'narthex-roof', [[[-XO - 0.3, HX - 0.1, Z2 + ov], [XO + 0.3, HX - 0.1, Z2 + ov], [XO + 0.3, rx + 0.06, ZW - 0.02], [-XO - 0.3, rx + 0.06, ZW - 0.02]]], { tint: roofTint })
  }
  // Plain volumes for the skyline.
  m.part('far', { near: 1440 }, (g) => {
    const w = wall[1], roof = [M.rooftile, roofTint]
    g.use(wall[0], w).box(0, 0, (ZE + ZW) / 2, 2 * XO, HA, ZW - ZE, { bevel: 0, skip: 'top bottom' }).box(0, HL, (ZE + ZW) / 2, 2 * kx, HN - HL, ZW - ZE, { bevel: 0, skip: 'top bottom' })
    if (nd) g.box(0, 0, (ZW + Z2) / 2, 2 * XO, HX, west, { bevel: 0, skip: 'top bottom' })
    for (const z of [ZE, ZW]) z < 0 ? g.tri([kx, HN, z], [-kx, HN, z], [0, HN + up, z]) : g.tri([-kx, HN, z], [kx, HN, z], [0, HN + up, z])
    g.use(...roof).quad([kx, HN, ZW], [kx, HN, ZE], [0, HN + up, ZE], [0, HN + up, ZW]).quad([-kx, HN, ZE], [-kx, HN, ZW], [0, HN + up, ZW], [0, HN + up, ZE])
    g.quad([XO, HA, ZW], [XO, HA, ZE], [kx, HL, ZE], [kx, HL, ZW]).quad([-XO, HA, ZE], [-XO, HA, ZW], [-kx, HL, ZW], [-kx, HL, ZE])
    if (nd) g.quad([-XO, HX, Z2], [XO, HX, Z2], [XO, rx, ZW], [-XO, rx, ZW])
    g.use(wall[0], w).lathe([[apse.r + 0.8, 0], [apse.r + 0.8, hs + 0.5]], { z: ZE, seg: 6, start: PI / 2, sweep: PI })
    g.use(...roof).lathe([[apse.r + 1, hs + 0.5], [0, hs + 0.8 + apse.r * 0.95]], { z: ZE, seg: 6, start: PI / 2, sweep: PI })
  })
  const wq = nd ? [0.75, 0.82, nw * 0.72] : [0.72, 0.8, min(nw * 0.56, 3.1)]
  o.frame = { DH, wy, bays }
  return { doors: [[0, nd ? Z2 : ZW, door[0], door[1], t], ...[-1, 1].map((q) => [q * wq[2], nd ? Z2 : ZW, door[0] * wq[0], door[1] * wq[1], t])], half: XO, east: ZE - apse.r - 0.9, west: nd ? Z2 : ZW, X, XO, ZE, ZW, Z2, G, HA, HL, HN, A0, hs, up, s, r: apse.r, stairs: o.stairs, top: HN + up }
}
/** Movable things of a church in use, conjecture after inventories and pictures: icons with lights, book stands, benches, hangings, chests. */
function goods(m, g, o, k, z, step, d, templon, ambo) {
  const n = o.n, set = (p, ...a) => put(m, g, p, ...a), nt = o.nt ?? 0.68, door = o.door ?? [2, 3.6], first = o.first ?? 0, tint = [0x7a2436, 0x2f4660, 0x5e2140][first % 3], w = 2 * (o.nw - 0.45), az = o.z0 + d * 0.42
  Fit.chancel(m, g, { z: z - 0.2, h: step, w: w - 0.3, az, door: templon.door ?? 1.2, top: (templon.h ?? 2.9) - 0.36, cloth: tint, veil: [0x5e2140, 0x7d2f35, 0x3b4a3a][first % 3], lect: min(2.4, o.nw - 1.6), icons: 1.05, candles: false, sides: d > 4.4 && o.nw > 4.5 })
  for (const q of [-1, 1]) {
    for (const [i, b] of o.frame.bays(q).entries()) if (!b.door && !b.arm && (i + (q > 0 ? 1 : 0)) % 2 === 0) set(Fit.wallBench(m, min(2.4, k.s - 0.4)), q * (k.X - 0.03), 0, b.z, (-q * PI) / 2)
    if (o.nw > 4.5) { const zi = o.z1 - 2 * k.s; set(Fit.icon(m, q > 0 ? 'mother' : 'christ', tint), q * (o.nw - 0.62), 0, zi - k.s / 2, (-q * PI) / 2 + q * 0.12); set(Fit.tapers(m), q * (o.nw - 0.7), 0, zi - k.s / 2 + 0.85) }
  }
  const e = o.nw + nt / 2 + o.aw / 2
  set(Fit.chest(m), -e - 0.3, 0, o.z0 + 0.6); set(Fit.jars(m), -e + o.aw / 2 - 0.9, 0, o.z0 + 0.55); if (o.aw > 3) set(Fit.bookcase(m), e, 0, o.z0 + 0.35)
  set(Fit.cleaning(m), e + o.aw / 2 - 0.5, 0, o.z1 - 0.06, PI)
  // Curtains in the doors of the west wall, benches and candles in the narthex.
  const dd = [[0, door[0], door[1]], ...[-1, 1].map((q) => [q * min(o.nw * 0.56, 3.1), door[0] * 0.72, door[1] * 0.8]), ...[-1, 1].map((q) => [q * e, door[0] * 0.72, door[1] * 0.8])]
  dd.forEach(([x, a, b], i) => Fit.curtain(m, g, a - 0.08, b - 0.08, { tint: i ? 0x7d2f35 : 0x5e2140, open: i ? 1 : 2, x, z: k.ZW - 0.14 }))
  const nd = o.narthex ?? 4.2
  if (nd) {
    const zz = k.ZW + nd
    if (o.porch !== 'columns') for (const q of [-1, 1]) set(Fit.wallBench(m, 1.8), q * (o.nw * 0.36 + 0.55), 0, zz - 0.03, PI)
    set(Fit.greatCandle(m), door[0] / 2 + 0.55, 0, k.ZW + 0.45); set(Fit.wallBench(m, min(2.4, o.aw - 0.9)), e, 0, zz - 0.03, PI)
    set(Fit.icon(m, 'mother', tint), k.X - 0.55, 0, k.ZW + nd / 2, -PI / 2); set(Fit.tapers(m), k.X - 0.8, 0, k.ZW + nd / 2 + 0.9)
    if (!k.G) { L.hangRing(m, g, 0, 3.4, k.ZW + nd / 2, { r: 0.45, n: 8, drop: (o.col.h + 1.3 + nd * 0.18) - 3.5 }); L.lampAt(m, g, 0, 3.4, k.ZW + nd / 2, 5) }
  }
  void [n, ambo]
}
/** Sanctuary furniture and lamps common to these churches. Chancel in front of the apse, d deep. */
export function furnish(m, o, k, { d = 5, templon = {}, altar = {}, ambo = null, lamps = 3, side = true, step = 0.16 } = {}) {
  const w = 2 * (o.nw - 0.45), z = o.z0 + d
  L.hangingLamp(m, 'glass-lamp', 2.2)
  L.candlestick(m)
  m.part('sanctuary', { interior: true }, (g) => {
    g.collidable(() => g.use(M.marble, 0xece4d4).box(0, 0, (k.ZE + z) / 2, w, step, z - k.ZE, { bevel: 0.02 }).box(0, 0, z + 0.2, 2.4, step / 2, 0.4, { bevel: 0.02 }))
    L.opusField(g, -w / 2 + 0.4, o.z0 + 0.4, w / 2 - 0.4, z - 0.4, step, { roundel: false })
    g.at(0, step, z - 0.2, () => L.templon(m, g, w - 0.3, { n: 4, h: 2.9, ...templon }))
    g.at(0, step, o.z0 + d * 0.42, () => L.altar(m, g, { size: 2.5, h: 4.5, ...altar }))
    for (const x of [-1.9, 1.9]) { put(m, g, 'candlestick', x, step, o.z0 + d * 0.42 + 0.9); L.lampAt(m, g, x, step + 1.55, o.z0 + d * 0.42 + 0.9, 1.5) }
    for (const x of [-0.36, 0.36].map((q) => q * w)) { put(m, g, 'glass-lamp', x, 2.45, z - 0.2, 0, { scale: [1, 0.7, 1] }); L.lampAt(m, g, x, 2.45, z - 0.2, 1.5) }
    put(m, g, 'glass-lamp', 0, 4.4, k.ZE + 0.4, 0, { scale: [1.6, max(1, (k.hs + k.r - 4.6) / 2.2), 1.6] })
    L.lampAt(m, g, 0, 4.5, k.ZE + 0.4, 9)
    if (o.synthronon) g.at(0, 0, k.ZE, () => L.synthronon(g, k.r - 0.02, o.synthronon, {}))
    if (ambo) g.at(0, 0, ambo, () => L.ambo(m, g, { h: 1.7, r: 1.1 }))
    for (let i = 0; i < lamps; i++) { const q = lerp(z + 2, o.z1 - 2, lamps > 1 ? i / (lamps - 1) : 0.5); L.hangRing(m, g, 0, 4.6, q, { drop: k.HN - 4.7 }); L.lampAt(m, g, 0, 4.7, q, 6) }
    if (side) for (const x of [-1, 1]) for (let i = 0; i < 3; i++) { const q = lerp(z, o.z1 - 2, i / 2); put(m, g, 'glass-lamp', x * (o.nw + 0.34 + o.aw / 2), 2.7, q, 0, { scale: [1, max(1, (k.G ?? k.HA + 0.8) - 2.9) / 2.2, 1] }); L.lampAt(m, g, x * (o.nw + 0.34 + o.aw / 2), 2.7, q, 1) }
    if (o.goods !== false) goods(m, g, o, k, z, step, d, templon, ambo)
  })
}
