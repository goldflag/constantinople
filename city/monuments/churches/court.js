// Walled yards of churches and monasteries: gate, cells, well, board to strike, garden beds, vines.
import { PI, cos, lerp, max, min, round, sin } from '../../kit/geom.js'
import * as L from './lib.js'
import * as Fit from './fittings.js'
import * as Mural from './murals.js'
const { M, P, put } = L

/** A monk's cell under a lean-to roof: back wall on x = 0, front with door at x = 3.9, w wide along z. */
export function cell(m, wall = [M.rubble, 0xeaddca], w = 3.4) {
  const D = 3.9, y0 = 2.75, y1 = 3.75
  return L.piece(m, `cell-${wall[0]}-${w}`, { far: 70, plain: 260, end: 900 }, (g) => {
    L.houseInto(m, g, { x0: 0, x1: D, z0: 0, z1: w, h: y0, rise: y1 - y0, t: 0.38, wall, inner: [M.plaster, 0xe6dbc6], roof: 's', ceiling: null, open: { s: [{ x: 1.15, y: 0, w: 0.85, h: 1.9, leaf: 0 }, { x: 2.45, y: 1.15, w: 0.45, h: 0.5, arch: 1 }] } })
    const k = (y1 - y0) / D, s = g.solid
    g.solid = false
    const lean = [[D + 0.4, y0 - 0.4 * k + 0.07, w + 0.02], [D + 0.4, y0 - 0.4 * k + 0.07, -0.02], [-0.1, y1 + 0.1 * k + 0.07, -0.02], [-0.1, y1 + 0.1 * k + 0.07, w + 0.02]]
    g.use(M.rooftile).tiles(...lean, { relief: g.level ? 0 : 1 })
    if (!g.level) L.boards(g, lean)
    if (!g.level) g.use(M.marble, 0xd9cebb).box(D + 0.25, 0, w - 1.15, 0.5, 0.12, 1.1, { bevel: 0.02 })
    g.solid = s
  })
}
/** Row of n cells along a side of a yard, doors facing inwards. side as in L.face, X the back wall, from the starting end. */
export function cells(m, g, side, X, from, n, wall, w = 3.4) {
  const p = cell(m, wall, w)
  for (let i = 0; i < n; i++) {
    const a = from + i * w, tint = L.shadeOf(0xffffff, 0.93 + 0.07 * ((i * 37) % 5) / 4)
    if (side === 'n') put(m, g, p, X, 0, a, 0, { tint })
    else if (side === 's') put(m, g, p, X, 0, a + w, PI, { tint })
    else if (side === 'e') put(m, g, p, a + w, 0, X, -PI / 2, { tint })
    else put(m, g, p, a, 0, X, PI / 2, { tint })
  }
}
/** Wall round a yard with tile coping; gates: { side: [{ x, w, h }] } with x from the left end seen from outside. */
export function walls(m, name, { x0, z0, x1, z1, h = 2.6, t = 0.5, wall = [M.rubble, 0xeaddca], gates = {}, skip = '', close = null, porch = true }) {
  L.shell(m, name, { far: 240, end: 1300 }, (g) => {
    // close: the wall towards the church stops at its flanks, x = ±close.
    const runs = [['s', x1, z0, z1], ['e', z0, x0, x1], ['w', z1, x0, x1], ['n', x0, z0, z1]]
    if (close) runs.push(['w', z0 + t, x0, -close], ['w', z0 + t, close, x1])
    for (const [s, q, a, b] of runs) if (!skip.includes(s)) L.face(g, s, q, a, b, (l) => {
      const list = (q === z1 || s !== 'w' ? gates[s] ?? [] : []).map((o) => ({ y: 0, w: 1.7, h: 2.2, arch: 1, ...o })), H = list.length ? h + 0.9 : h
      g.use(...wall)
      L.facade(m, g, { len: l, y: 0, h: H, t, openings: list, ends: false })
      // End faces only where the neighbouring side is left out.
      const [p, o2] = { s: 'we', n: 'ew', w: 'ns', e: 'sn' }[s]
      if (skip.includes(p) && !close) g.quad([0, 0, -t], [0, 0, 0], [0, H, 0], [0, H, -t])
      if (skip.includes(o2) && !close) g.quad([l, 0, 0], [l, 0, -t], [l, H, -t], [l, H, 0])
      const f = g.solid
      g.solid = false
      for (const o of list) {
        L.voussoirs(g, o, { w: 0.32, hood: true })
        g.at(o.x, 0, 0, () => L.leaves(m, g, o.w, o.h, -0.3))
        if (porch && g.level !== 2) { // little tiled roof on brackets over the gate
          const y = o.h + o.w / 2 + 0.55, k = o.w / 2 + 0.6
          const lean = [[o.x - k, y, 0.95], [o.x + k, y, 0.95], [o.x + k, y + 0.5, 0], [o.x - k, y + 0.5, 0]]
          g.use(M.rooftile).tiles(...lean, { relief: g.level ? 0 : 1 })
          L.boards(g, lean)
          g.use(M.planks, 0xb39473).quad([o.x - k, y + 0.45, 0], [o.x + k, y + 0.45, 0], [o.x + k, y - 0.05, 0.95], [o.x - k, y - 0.05, 0.95])
          g.use(M.timber, 0xd0b592)
          for (const e of [-1, 1]) g.tube([[o.x + e * (k - 0.12), y - 0.75, 0], [o.x + e * (k - 0.12), y - 0.08, 0.8]], 0.055, { seg: 5 })
        }
      }
      // Coping of roof tiles.
      const n = g.level === 2 ? 1 : max(1, round(l / 14))
      g.use(M.rooftile)
      for (let i = 0; i < n; i++) { const a2 = (i * l) / n, b2 = ((i + 1) * l) / n; g.tiles([a2, H - 0.02, 0.14], [b2, H - 0.02, 0.14], [b2, H + 0.2, -t / 2], [a2, H + 0.2, -t / 2], { relief: g.level ? 0 : 1 }).tiles([b2, H - 0.02, -t - 0.14], [a2, H - 0.02, -t - 0.14], [a2, H + 0.2, -t / 2], [b2, H + 0.2, -t / 2], { relief: g.level ? 0 : 1 }) }
      g.solid = f
    })
  })
}
/** Raised garden bed: brick edge and soil. What grows in it is planted by `grow`. */
export function bed(g, x0, z0, x1, z1) {
  g.collidable(() => { for (const [a, b, c, d] of [[x0, z0, x1, z0 + 0.2], [x0, z1 - 0.2, x1, z1], [x0, z0 + 0.2, x0 + 0.2, z1 - 0.2], [x1 - 0.2, z0 + 0.2, x1, z1 - 0.2]]) g.use(M.brick, 0xe8d3bf).box((a + c) / 2, 0, (b + d) / 2, c - a, 0.26, d - b, { bevel: 0 }) })
  g.use(M.soil).surf(5, 8, (u, v) => { const x = lerp(x0 + 0.18, x1 - 0.18, u), z = lerp(z1 - 0.18, z0 + 0.18, v); return [x, SOIL + 0.04 * sin(z * 9) + 0.02 * sin(x * 7), z] })
}
const SOIL = 0.2, ROW = 2.9 // a row of vegetables is one plant of the engine, 2.9 m long
/** Plants a bed made by `bed` with the same corners, in the frame of m: rows of vegetables or 'vines' on stakes. y: height of the soil. */
export function grow(m, x0, z0, x1, z1, kind = 'greens', y = SOIL) {
  const tree = m.tree ?? ((...o) => void (m.more.trees ??= []).push(o)), along = x1 - x0 > z1 - z0, L = max(x1 - x0, z1 - z0) - 0.5, W = min(x1 - x0, z1 - z0) - 0.5, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
  const at = (k, l, w, h, turn) => tree(k, cx + (along ? l : w), cz + (along ? w : l), h, y, turn)
  const vines = kind === 'vines', n = vines ? max(1, Math.floor(L / 1.3)) : max(1, Math.round(L / ROW)), rows = max(1, Math.floor(W / (vines ? 1.4 : 0.72)))
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const w = ((r + 0.5) / rows - 0.5) * W, l = ((i + 0.5) / n - 0.5) * (vines ? L : max(L - ROW, 0) * n / max(n - 1, 1))
    if (vines) at('vine', l, w, 1.25 + ((r * 7 + i * 3) % 5) * 0.06, (r * 5 + i * 2.4) % 6.28)
    else at(['cabbages', 'leeks', 'greens', 'cabbages'][Math.abs(Math.floor(cx * 3 + cz * 7) + (r >> 1)) % 4], l, w, 0, (along ? 0 : PI / 2) + (r % 2) * PI)
  }
}
void min
/**
 * Covered walk inside a court: arcades on columns, lean-to roofs rising to the walls behind. x0…z1: inner faces of the court walls, d depth,
 * h column height, col: name of the column proto, bay: spacing, sides: which walks exist ('nsw'), n = −X, s = +X, w = +Z, e = −Z.
 */
export function portico(m, name, { goods = null, x0, z0, x1, z1, d = 3.2, h = 3.4, col, bay = 2.9, sides = 'nsw', wall = [M.brick, 0xf0dccc], inner = [M.plaster, 0xe8dcc6], beam = false, skip = null }) {
  const has = (s) => sides.includes(s), X0 = x0 + (has('n') ? d : 0), X1 = x1 - (has('s') ? d : 0), Z0 = z0 + (has('e') ? d : 0), Z1 = z1 - (has('w') ? d : 0), top = h + 1.55, up = d * 0.32
  const run = (g, len, corner) => { // arcade along x, seen from the court at +z; columns stand under it
    const k = max(2, round(len / bay)), w = len / k, list = Array.from({ length: k }, (_, i) => ({ x: (i + 0.5) * w, y: h, w: w - 0.44, h: 0.04, arch: beam ? 0 : 0.76 }))
    for (let i = corner[0] ? 0 : 1; i <= (corner[1] ? k : k - 1); i++) if (!skip?.(g.world([i * w, 0, 0]))) put(m, g, col, i * w, 0, 0)
    if (beam) L.carvedCornice(g.use(M.marble, 0xece4d5).box(len / 2, h, 0, len + 0.3, 0.5, 0.5, { bevel: 0.01 }), [[-0.15, 0.25], [len + 0.15, 0.25]], h + 0.5, 0.26)
    else { g.at(0, 0, 0.25, () => { g.use(...wall).wall(len, h, top - h, 0.5, list, { mats: { back: inner }, caps: false, seg: g.level ? 5 : 12 }); for (const q of list) L.voussoirs(g, q, { w: 0.22 }); L.eaves(m, g, [[0, 0], [len, 0]], top - 0.12, { rows: 1 }) }) }
  }
  L.shell(m, name, { solid: false, far: 220, end: 1200 }, (g) => {
    if (has('s')) g.at(X1, 0, Z0, -PI / 2, () => run(g, Z1 - Z0, [has('e'), has('w')]))
    if (has('n')) g.at(X0, 0, Z1, PI / 2, () => run(g, Z1 - Z0, [has('w'), has('e')]))
    if (has('w')) g.at(X1, 0, Z1, PI, () => run(g, X1 - X0, [!has('s'), !has('n')]))
    if (has('e')) g.at(X0, 0, Z0, 0, () => run(g, X1 - X0, [!has('n'), !has('s')]))
    if (g.level === 2) return
    const e = top + 0.05
    g.use(M.planks, 0xb89a78)
    if (has('s')) g.quad([x1, e + up, z0], [x1, e + up, z1], [X1, e, z1], [X1, e, z0])
    if (has('n')) g.quad([X0, e, z0], [X0, e, z1], [x0, e + up, z1], [x0, e + up, z0])
    if (has('w')) g.quad([x0, e, Z1], [x1, e, Z1], [x1, e + up, z1], [x0, e + up, z1])
    if (has('e')) g.quad([x0, e + up, z0], [x1, e + up, z0], [x1, e, Z0], [x0, e, Z0])
    // Head of the wall behind, up to the roof, whatever the height of the wall itself.
    const hw = 0.75, yy = e + up - hw + 0.08, k = 0.28
    g.use(...wall)
    if (has('s')) g.box(x1 + k / 2 - 0.01, yy, (z0 + z1) / 2, k, hw, z1 - z0, { bevel: 0 })
    if (has('n')) g.box(x0 - k / 2 + 0.01, yy, (z0 + z1) / 2, k, hw, z1 - z0, { bevel: 0 })
    if (has('w')) g.box((x0 + x1) / 2, yy, z1 + k / 2 - 0.01, x1 - x0, hw, k, { bevel: 0 })
    if (has('e')) g.box((x0 + x1) / 2, yy, z0 - k / 2 + 0.01, x1 - x0, hw, k, { bevel: 0 })
  })
  const e = top + 0.16, o = 0.5
  L.roof(m, name + '-roof', [
    ...(has('s') ? [[[X1 - o, e - 0.1, Z0], [X1 - o, e - 0.1, Z1 - (has('w') ? o : 0)], [x1, e + up, z1], [x1, e + up, z0]]] : []),
    ...(has('n') ? [[[X0 + o, e - 0.1, Z1 - (has('w') ? o : 0)], [X0 + o, e - 0.1, Z0], [x0, e + up, z0], [x0, e + up, z1]]] : []),
    ...(has('w') ? [[[X1 - (has('s') ? o : 0), e - 0.1, Z1 - o], [X0 + (has('n') ? o : 0), e - 0.1, Z1 - o], [x0, e + up, z1], [x1, e + up, z1]]] : []),
    ...(has('e') ? [[[X0, e - 0.1, Z0 + o], [X1, e - 0.1, Z0 + o], [x1, e + up, z0], [x0, e + up, z0]]] : []),
  ], { far: 1200 })
  // Painted dado, benches, lamps and drains. goods: free stretches for doors on each wall, { n: [[z, width, height]…], s: […], w: [[x, width, height]…] }.
  if (goods) {
    L.hangingLamp(m, 'glass-lamp', 1.3)
    const e0 = top + 0.05
    m.part(name + '-goods', { far: 170 }, (g) => {
      const lamp = (x, z) => { put(m, g, 'glass-lamp', x, h - 0.35, z, 0, { scale: [1, (top - h + 0.35 + up / 2) / 1.3, 1] }); L.lampAt(m, g, x, h - 0.35, z, 1.2) }
      for (const [k, side, at, a, b, map] of [['s', 'n', x1, z0, z1, (t) => t - z0], ['n', 's', x0, z0, z1, (t) => z1 - t], ['w', 'e', z1, x0, x1, (t) => x1 - t]]) if (has(k)) L.face(g, side, at, a, b, (l) => {
        const doors = (goods[k] ?? []).map(([t, w, dh = 3]) => ({ x: map(t), y: 0, w: w + 0.5, h: dh + 0.45 })).sort((p, q) => p.x - q.x), c = k === 'w' ? d + 0.6 : 0.8
        // Plaster over the masonry, cut round the gates.
        Mural.coat(g, l, 0, e0 + up - 0.06, doors, { mat: inner[0], tint: inner[1], z: 0.026 })
        g.at(0, 0, 0.022, 0, () => Mural.dado(g, l, doors, { m, first: k === 's' ? 1 : 0, h: 1.5 }))
        const e = k === 'w' ? l - c : l - (has('w') && k === 's' ? d : 0.4)
        for (let q = c + 1.6, i = 0; q < e; q += 5.2, i++) if (!doors.some((o) => Math.abs(o.x - q) < o.w / 2 + 1.4)) put(m, g, Fit.wallBench(m, 2.4), q, 0, 0.03)
      })
      for (let q = Z0 + 3; q < Z1; q += 7) { if (has('n')) lamp(x0 + d / 2, q); if (has('s')) lamp(x1 - d / 2, q) }
      if (has('w')) for (const q of [-1, 1]) lamp((x0 + x1) / 2 + q * (X1 - X0) * 0.27, z1 - d / 2)
      if (has('n')) put(m, g, Fit.jars(m), x0 + 0.7, 0, z1 - 0.8, PI)
      if (has('s')) put(m, g, Fit.cleaning(m), x1 - 0.9, 0, z1 - 0.06, PI)
      for (const q of [-1, 1]) put(m, g, Fit.drain(m), (x0 + x1) / 2 + q * ((X1 - X0) / 2 - 1.1), 0.004, Z1 - 1.6)
      // Slabs of marble under the walks with a kerb below the columns.
      const flat = (a, b, c, e) => L.slabFloor(g, a, b, c, e, 0.006, { a: 1.7, b: 0.95, vary: 0.2, tilt: 0.003 })
      if (has('n')) flat(x0, z0, X0 + 0.34, z1); if (has('s')) flat(X1 - 0.34, z0, x1, z1); if (has('w')) flat(X0 + 0.34, Z1 - 0.34, X1 - 0.34, z1)
    })
  }
  return { X0, X1, Z0, Z1, top: e + up }
}
/** Open gallery in front of a building: arcade on columns along a face, lean-to roof rising to the wall behind. side and X as in L.face, d depth. */
export function stoa(m, name, { side, X, a, b, d, h = 3.3, col, bay = 3, wall = [M.brick, 0xf0dccc], inner = [M.plaster, 0xeee2cc], far = 300, floor = [M.paving, 0xe5d8c4], y = 0, ends = true }) {
  const f = { n: [-1, 0], s: [1, 0], e: [0, -1], w: [0, 1] }[side], k = max(2, round((b - a) / bay)), top = h + 1.7, up = d * 0.3
  L.shell(m, name, { far, end: 1400 }, (g) => L.face(g, side, X, a, b, (l) => g.at(0, y, 0, 0, () => {
    const w = l / k, list = Array.from({ length: k }, (_, i) => ({ x: (i + 0.5) * w, y: h, w: w - 0.46, h: 0.03, arch: 0.8 })), q = g.solid
    g.solid = false
    g.use(...wall).wall(l, h, top - h, 0.55, list, { mats: { back: inner }, seg: g.level ? 6 : 14 })
    for (const o of list) L.voussoirs(g, o, { w: 0.28, hood: true })
    for (let i = 1; i < k; i++) put(m, g, col, i * w, 0, -0.27)
    L.eaves(m, g, [[0, 0], [l, 0]], top - 0.3, { rows: 1 })
    if (g.level !== 2) { g.use(M.planks, 0xb89a78).quad([0, top + 0.05 + up, -d], [l, top + 0.05 + up, -d], [l, top + 0.05, 0], [0, top + 0.05, 0]); g.use(...floor).quad([0, 0.005, 0], [l, 0.005, 0], [l, 0.005, -d], [0, 0.005, -d]) }
    g.solid = q
    for (const x of [0.28, l - 0.28]) g.use(...wall).box(x, 0, -0.28, 0.56, h, 0.56, { bevel: 0.01 })
    if (ends) for (const s of [0, 1]) g.at(s ? l - 0.5 : 0.5, 0, s ? 0 : -d, s ? PI / 2 : -PI / 2, () => g.use(...wall).wall(d, 0, 0, 0.5, [{ x: d / 2, y: 0, w: min(1.7, d - 1.2), h: 2.6, arch: 1 }], { topline: s ? [[0, top], [d, top + up]] : [[0, top + up], [d, top]], mats: { back: inner } }))
  })))
  const o = 0.4, P2 = (t, out, yy) => (side === 'n' || side === 's' ? [X + f[0] * out, y + yy, t] : [t, y + yy, X + f[1] * out]), A = side === 's' || side === 'e' ? b + 0.2 : a - 0.2, B = side === 's' || side === 'e' ? a - 0.2 : b + 0.2
  L.roof(m, name + '-roof', [[P2(A, o, top - 0.02), P2(B, o, top - 0.02), P2(B, -d, top + up + 0.1), P2(A, -d, top + up + 0.1)]], { far: 1400 })
  return top + up
}
