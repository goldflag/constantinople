// Halls of the palace: rectangular rooms with doors, rows of windows, marble walls, beamed or coffered ceilings and tiled
// roofs, optionally with two rows of columns, a clerestory and an apse. Local frame: origin in the middle of the floor,
// front at +Z, apse at −Z.
import { M } from '../../kit/materials.js'
import { PI, abs, cos, hypot, max, min, round, sin, sqrt } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { archBands, band, ceiling, doorFrame, gableTop, plinth, rect, revetment, roof, roofing as tiled, sawtooth, scheme, side } from './lib.js'

const PALE = [M.proconnesian, 0xf6efe2]

/**
 * w × d = clear inside, h = height of the outer walls. nave = half width between the colonnades (0 = none), H = height of the nave walls.
 * doors [{ side: 'front'|'back'|'left'|'right', at, w, h, open }], windows { front, back, left, right: count or [offsets] }.
 */
export function hall(L, name, o) {
  const {
    w, d, h, t = 0.95, nave = 0, H = h, bays = max(2, round(d / 3.6)), colH = 5, shaft = M.verde, shaft2 = shaft, kind = 'corinthian', doors = [], windows = {}, win = {},
    skin = [M.bands, 0xf0dcc8], rise = nave ? nave * 0.42 : w * 0.21, axis = 'z', roofKind = 'gable', ceil = {}, marble = 0, rich = true, far = 900, foot = 1, apse = null,
    lamps = null, floor = true, floorMat = [M.marblefloor, 0xf4ecdd], roofing = true, volume = true, cell = 1, gold = [M.goldmosaic, 0xe9efff], blind = true, footing = true, closed = false, niches = null, tiles = 60,
  } = o
  const X = w / 2 + t, Z = d / 2 + t, ring = rect(-X, -Z, X, Z), m = L.m, names = ['front', 'right', 'back', 'left']
  const along = [(u) => u + X, (u) => Z - u, (u) => X - u, (u) => u + Z], lens = [2 * X, 2 * Z, 2 * X, 2 * Z]
  const T2 = 0.7, aisle = nave ? w / 2 - nave : 0, shed = aisle * 0.34, wn = { y: h * 0.42, w: 1.3, h: h * 0.24, arch: 1, ...win }
  const spread = (n, len) => (Array.isArray(n) ? n : Array.from({ length: n ?? 0 }, (_, i) => ((i + 0.5) / n - 0.5) * len))
  const ops = names.map((s, i) => [
    ...doors.filter((q) => q.side === s).map((q) => ({ x: along[i](q.at ?? 0), y: 0, w: q.w ?? 1.9, h: q.h ?? 3, arch: q.arch ?? 0, door: true, open: q.open ?? 1.42, mat: undefined, leaf: q.mat, tint: q.tint, bare: q.bare })),
    ...spread(windows[s], i % 2 ? d : w).map((u) => ({ ...wn, x: along[i](u) })),
  ])
  if (apse) ops[2].push({ x: X, y: 0, w: 2 * apse.r, h: apse.h, arch: 1, door: true, apse: true })
  if (niches) for (const i of [1, 3]) for (let k = 0; k < niches.n; k++) ops[i].push({ x: 2 * Z - ((k + 0.5) * 2 * (d / 2)) / niches.n - t, y: 0, w: 2 * niches.r, h: niches.h, arch: 1, door: true, apse: true })
  // Outline of the end walls.
  const end = nave
    ? [[0, h], [X - nave - T2, h + shed], [X - nave - T2 + 0.001, H], [X, H + rise], [X + nave + T2 - 0.001, H], [X + nave + T2, h + shed], [2 * X, h]]
    : axis === 'z' && roofKind === 'gable' ? gableTop(2 * X, h, rise) : null
  const flank = !nave && axis === 'x' && roofKind === 'gable' ? gableTop(2 * Z, h, rise) : null
  const tops = [end, flank, end, flank]
  const mats = { front: skin, back: PALE, reveal: PALE }
  const clere = nave ? { y: h + shed + 0.5, w: 1.25, h: max(0.5, H - h - shed - 1.9), arch: 1 } : null
  const bay = d / bays, arches = Array.from({ length: bays }, (_, i) => ({ x: (i + 0.5) * bay, y: colH, w: bay - 0.75, h: 0.02, arch: 1 }))
  const close = min(far, 230)
  L.part(name + '-walls', { far: close, solid: true }, (g) => {
    ring.forEach((a, i) => g.use(...skin).wallBetween(a, ring[(i + 1) % 4], 0, h, t, ops[i], { mats, topline: tops[i] }))
    if (footing) g.use(M.ashlar, 0xe9dfcf).prism(rect(-X - 0.1, -Z - 0.1, X + 0.1, Z + 0.1), -foot, 0.0, { top: false })
    if (apse) {
      const { r, h: hh } = apse, y1 = hh + r * 0.62, lights = apse.lights ?? 3
      const holes = Array.from({ length: lights }, (_, i) => ((i - (lights - 1) / 2) * 0.72 + PI / 2)).map((f) => ({ f, y: hh * 0.42, w: r * 0.34, h: hh * 0.26, arch: 1 }))
      g.at(0, 0, -Z + 0.02, () => {
        g.use(...skin).curvedWall(r + t, PI / 2, PI * 1.5, 0, y1, t, holes.map((q) => ({ ...q, x: q.f * (r + t), w: q.w * (1 + t / r) })), { mats: { back: PALE, reveal: PALE }, step: 0.5 })
        g.use(...gold).dome(0, hh, 0, r, { a0: PI / 2, sweep: PI, seg: 24, rows: 12 })
        g.use(M.brick).dome(0, hh, 0, r + 0.35, { a0: PI / 2, sweep: PI, seg: 12, rows: 6, outside: true })
        g.use(M.ashlar, 0xe9dfcf).curvedWall(r + t + 0.1, PI / 2, PI * 1.5, -foot, foot, 0.4, [], { step: 0.7 })
        const ringA = Array.from({ length: 13 }, (_, i) => { const f = PI / 2 + (i * PI) / 12; return [(r + t) * sin(f), (r + t) * cos(f)] })
        sawtooth(g, ringA, y1 - 0.32, { closed: false })
        g.use(M.rooftile).lathe([[r + t + 0.35, y1], [0, y1 + r * 0.55]], { start: PI / 2 - 0.05, sweep: PI + 0.1, seg: 12 })
        for (const q of holes) g.at((r + t) * sin(q.f + PI / 2), 0, (r + t) * cos(q.f + PI / 2), q.f + PI / 2, () => { archBands(g, [{ ...q, x: 0 }]); P.glazing(g, { ...q, x: 0 }, -t * 0.5) })
        g.use(...floorMat).lathe([[r + 0.05, apse.step ?? 0], [0, apse.step ?? 0]], { start: PI / 2, sweep: PI, seg: 16 })
      })
      if (apse.step) g.use(M.marble, 0xf4eddf).box(0, 0, -d / 2 - t / 2, 2 * r, apse.step, t + 0.3, { bevel: 0.02 })
    }
    if (nave) for (const q of [-1, 1]) g.at(q * (nave + T2), 0, (q * d) / 2, (q * PI) / 2, () => g.use(...skin).wall(d, colH, H - colH, T2, [...arches, ...arches.map((a) => ({ ...a, ...clere }))], { mats: { front: skin, back: rich ? gold : PALE, reveal: rich ? gold : PALE } }))
  })
  L.part(name + '-trim', { far: 130 }, (g) => {
    ring.forEach((_, i) => side(g, ring, i, (len) => {
      const ws = ops[i].filter((q) => !q.door)
      archBands(g, ws, { w: 0.28, double: true })
      for (const q of ws) P.glazing(g, q, -t * 0.55)
      for (const q of ops[i].filter((v) => v.door && !v.apse && !v.bare)) {
        if (q.arch) archBands(g, [q], { w: 0.34, double: true })
        else doorFrame(g, q, 0.02, { t: 0.3 })
        g.at(q.x, 0, -t * 0.55, () => P.doors(g, q.w, q.h, { open: q.open, mat: q.leaf ?? M.bronze, tint: q.tint ?? 0xc9a070 }))
      }
      if (blind) {
        // Flat brick buttresses joined by arches, the usual way to break up a long wall.
        const n = max(2, round(len / 4.4)), b = len / n
        for (let k = 0; k <= n; k++) { const x = min(len - 0.32, max(0.32, k * b)); if (!ops[i].some((q) => abs(q.x - x) < q.w / 2 + 0.6)) g.use(M.brick, 0xe9c9b0).box(x, 0, 0.03, 0.62, h - 0.5, 0.18, { skip: 'back bottom' }) }
      }
      plinth(g, len, ops[i].filter((q) => q.door))
    }))
    if (axis === 'z') for (const i of [1, 3]) side(g, ring, i, (len) => sawtooth(g, [[-0.15, 0], [len + 0.15, 0]], h - 0.34, { closed: false }))
    else for (const i of [0, 2]) side(g, ring, i, (len) => sawtooth(g, [[-0.15, 0], [len + 0.15, 0]], h - 0.34, { closed: false }))
    if (nave) for (const q of [-1, 1]) g.at(q * (nave + T2), 0, (q * d) / 2, (q * PI) / 2, () => {
      const ws = arches.map((a) => ({ ...a, ...clere }))
      archBands(g, ws, { w: 0.26 })
      for (const v of ws) P.glazing(g, v, -T2 * 0.5)
      sawtooth(g, [[0, 0], [d, 0]], H - 0.34, { closed: false })
    })
  })
  if (nave) {
    P.column(m, name + '-col', { h: colH, r: colH * 0.056, shaft, kind, cap: colH * 0.14, impost: colH * 0.06, interior: true })
    P.column(m, name + '-col2', { h: colH, r: colH * 0.056, shaft: shaft2, kind, cap: colH * 0.14, impost: colH * 0.06, interior: true })
    for (let i = 1; i < bays; i++) for (const q of [-1, 1]) L.instance(name + (i % 2 ? '-col' : '-col2'), q * (nave + T2 / 2), 0, -d / 2 + i * bay)
  }
  // ---------------------------------------------------------------- inside
  if (!closed) L.part(name + '-inside', { interior: true }, (g) => {
    const inner = (i, fn) => side(g, ring, i, (len) => g.at(len - t, 0, -t, PI, () => fn(len - 2 * t, ops[i].map((q) => ({ ...q, x: len - t - q.x })))))
    for (let i = 0; i < 4; i++) inner(i, (len, q) => {
      if (marble !== false) revetment(g, len, 0, scheme(min(h - 0.4, nave ? colH + 0.4 : h * 0.86), marble), q, { clear: 0.3, fillet: rich ? 'light' : false })
      for (const v of q) if (v.door && !v.apse && !v.bare) doorFrame(g, v, 0.02, { t: 0.26, hood: false })
      band(g, [[0, 0], [len, 0]], (nave ? colH + 0.4 : h * 0.86) - 0.02, 0.24, { closed: false, tint: 0xf6f0e2 })
    })
    if (nave) {
      ceiling(g, -nave, -d / 2, nave, d / 2, H - 0.12, ceil)
      for (const q of [-1, 1]) {
        const a = q * nave + q * T2, b = q * (w / 2), pts = [[a, h + shed - 0.25, d / 2], [a, h + shed - 0.25, -d / 2], [b, h - 0.15, -d / 2], [b, h - 0.15, d / 2]]
        g.use(M.planks, 0xa98a6c).poly(q > 0 ? pts : pts.reverse())
        for (let i = 0; i <= d / 1.5; i++) g.use(M.timber, 0xb0876a).at((a + b) / 2, h + shed / 2 - 0.42, -d / 2 + i * 1.5, 0, () => g.box(0, 0, 0, hypot(aisle - T2, shed), 0.22, 0.18, { bevel: 0.01, skip: 'left right top' }), { roll: -q * Math.atan2(shed - 0.1, aisle - T2) })
        g.at(q * nave, 0, (-q * d) / 2, (-q * PI) / 2, () => { band(g, [[0, 0], [d, 0]], colH + bay / 2 + 0.35, 0.26, { closed: false, tint: 0xf6f0e2 }); archBands(g, arches, { w: 0.22, mat: M.marble, tint: 0xf4ecdd, sill: false, proud: 0.02 }) })
      }
    } else ceiling(g, -w / 2, -d / 2, w / 2, d / 2, h - 0.12, ceil)
    if (apse) {
      const r = apse.r, len = PI * r, hh = apse.h - 0.3, s = apse.step ?? 0, lights = apse.lights ?? 3
      g.at(0, 0, -Z + 0.02, () => g.warp(([x, y, z]) => { const f = PI * 1.5 - x / r; return [(r - z) * sin(f), y, (r - z) * cos(f)] }, 0.5, (q) => {
        revetment(q, len, s, scheme(hh - s, 2), Array.from({ length: lights }, (_, i) => ({ x: ((i - (lights - 1) / 2) * 0.72 + PI / 2) * r, y: apse.h * 0.42, w: r * 0.34, h: apse.h * 0.26, arch: 1 })), { fillet: 'light' })
        q.use(M.marble, 0xf6f0e2).sweep(P.prof('cornice', 0.34, 0.24), [[0, 0], [len, 0]], { y: hh, caps: false })
      }))
      g.at(0, 0, -d / 2 + 0.02, () => g.use(M.marble, 0xf6f0e2).arch(0, apse.h, 0.03, r + 0.005, 0.42, 0.1, { seg: 28, soffit: false }))
    }
  })
  if (floor) L.part(name + '-floor', { interior: !!volume, solid: true, shadow: false, far: volume ? undefined : 300 }, (g) => g.use(...floorMat).prism(rect(-X + 0.1, -Z + 0.1, X - 0.1, Z - 0.1), -0.3, 0))
  for (const v of ops.flatMap((q, i) => q.filter((u) => u.door && !u.apse).map((u) => [i, u]))) L.part(name + '-sills', { far: 300, solid: true, shadow: false }, (g) => side(g, ring, v[0], () => g.use(M.marble, 0xe9e2d4).box(v[1].x, -0.2, -t / 2 + 0.1, v[1].w, 0.2, t + 0.3)))
  // ---------------------------------------------------------------- roofs
  if (roofing) {
    if (!nave && roofKind === 'gable') tiled(L, name + '-roof', -X, -Z, X, Z, h, rise, { axis, tile: tiles })
    else if (!nave) for (const [lod, near, fr] of tiles ? [[2, 0, tiles], [1, tiles, 380], [0, 380, undefined]] : [[1, 0, 300], [0, 300, undefined]]) L.part(name + '-roof' + lod, { near, far: fr }, (g) => roof(g, -X, -Z, X, Z, h, rise, { kind: roofKind, axis, lod }))
    else {
      tiled(L, name + '-roof', -nave - T2, -Z, nave + T2, Z, H, rise, { tile: tiles })
      for (const q of [-1, 1]) tiled(L.sub('shed' + q, q * (nave + T2), 0, 0, (q * PI) / 2), name, -Z, 0, Z, X - nave - T2, h, shed, { kind: 'shed', tile: tiles })
    }
  }
  L.collide((g) => g.box(0, h, 0, 2 * X, 0.4, 2 * Z))
  if (far < 5000) L.part(name + '-far', { near: close }, (g) => {
    g.use(M.ashlar, 0xe9dfcf).prism(ring, -foot, 0, { top: false })
    const dark = (q, z) => g.use(M.blackmarble, 0x5a5048).quad([q.x - q.w / 2, q.y, z], [q.x + q.w / 2, q.y, z], [q.x + q.w / 2, q.y + q.h, z], [q.x - q.w / 2, q.y + q.h, z])
    ring.forEach((_, i) => side(g, ring, i, (len) => { const top = (tops[i] ?? [[0, h], [len, h]]).map(([x, y]) => [x, y, 0]); g.use(...skin).poly([[0, 0, 0], [len, 0, 0], ...top.reverse()]); for (const q of ops[i]) if (!q.apse) dark(q, 0.03) }))
    if (apse) g.at(0, 0, -Z, () => { const r = apse.r + t, y = apse.h + apse.r * 0.62, arc = { start: PI / 2, sweep: PI, seg: 8, crease: 0.6 }; g.use(...skin).lathe([[r, -foot], [r, y]], arc).use(M.rooftile).lathe([[r + 0.35, y], [0, y + apse.r * 0.55]], arc) })
    if (niches) for (const i of [1, 3]) side(g, ring, i, () => { for (const q of ops[i]) if (q.apse) g.at(q.x, 0, 0, () => { const r = niches.r + t * 0.8, y = niches.h + niches.r * 0.6, arc = { start: -PI / 2, sweep: PI, seg: 6, crease: 0.6 }; g.use(...skin).lathe([[r, -foot], [r, y]], arc).use(M.rooftile).lathe([[r + 0.3, y], [0, y + r * 0.5]], arc) }) })
    if (nave) for (const q of [-1, 1]) g.at(q * (nave + T2), 0, (q * d) / 2, (q * PI) / 2, () => { g.use(...skin).quad([0, h, 0], [d, h, 0], [d, H, 0], [0, H, 0]); for (const a of arches) dark({ ...a, ...clere }, 0.03) })
  })
  for (const [x, y, z, n, r = 0.45] of lamps ?? []) {
    const key = `${name}-lamp${n}`
    if (!m.protos.has(key)) P.polykandelon(m, key, { r, n, drop: (nave && abs(x) < nave ? H : h) - 0.2 - y })
    P.placeLamp(L, key, x, y, z, { n })
  }
  const wide = niches ? niches.r + 0.9 : 0.3
  if (volume) L.volume([-X - wide, -0.4, -Z - (apse ? apse.r + t : 0) - 0.3], [X + wide, H + 0.3, Z + 0.3], cell)
  return { X, Z, H, top: H + rise }
}
export const throneSteps = (g, n, w, d, { rise = 0.17, run = 0.34, mat = M.marble, tint = 0xf4eddf } = {}) => {
  for (let i = 0; i < n; i++) g.collidable(() => g.use(i === n - 1 ? M.porphyry : mat, i === n - 1 ? 0xffffff : tint).box(0, i * rise, 0, w - 2 * i * run, rise, d - 2 * i * run, { bevel: 0.018 }))
}
export { cos, sqrt }
