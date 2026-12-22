// Round and many-sided churches: a dome on a ring of arches with a vaulted walk around it, apse to the east, door to the west.
import { PI, TAU, abs, cos, max, min, sin } from '../../kit/geom.js'
import * as L from './lib.js'
import * as A from './paint.js'
import { art } from './cross.js'
const { M, P, put } = L
const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })

/**
 * r: radius of the dome, n: sides (even), round: circular outside, a: width of the walk, h: height of the ring's columns or arch springing,
 * columns: shaft materials (two columns under each arch end) or null for piers, apse: radius or 0, centre: 'altar' | 'shrine' | 'spring' | null.
 */
export function rotunda(m, o) {
  const { id, r = 5, n = 8, round = false, a = 2.6, h = 4, t = 0.85, tw = 0.8, dt = 0.7, wall = [M.brick, 0xf0dccc], inner = [M.plaster, 0xeadfc9], vault = inner, roof = [M.rooftile, 0xffffff], drum = {}, apse = r * 0.5, door = [1.4, 2.6], columns = null, paint = M.fresco, conch = null, centre = 'altar', steps = 2, lamps = 1, doorSide = 0, floorMat = null } = o
  const R1 = r + tw, ap = R1 + a + t, bay = (TAU * R1) / n, w = bay * 0.66, H1 = h + w / 2 + 0.7, y0 = h + w / 2 + 0.14, H0 = y0 + a / 2 + 0.35, lean = max(0.7, a * 0.34), side = 2 * ap * Math.tan(PI / n)
  const D = { y: H1, r, n, h: max(2.2, lean + 2), t: dt, sides: round ? 0 : n, outer: wall, inner: vault, ripple: round ? 0 : 0.24, innerRise: 0.92, cross: 1.1, seg: 56, ...drum }
  D.h = max(D.h, H0 + lean - H1 + 2.1)
  D.sillY = H0 + lean - H1 + 0.45
  const ra = apse, hs = min(H0 - ra - 0.5, h + 0.4), top = H1 + D.h + r
  const Ro = (q) => { if (round) return ap - t; const k = (((q / TAU) * n + 0.5) % 1 + 1) % 1 - 0.5; return (ap - t) / cos((k * TAU) / n) }
  const apseWin = { y: 1.9, w: min(1.0, ra * 0.42), h: hs * 0.36 }
  const isApse = (i) => ra && i === n / 2
  const outline = Array.from({ length: n }, (_, i) => { const q = ((i + 0.5) / n) * TAU, R = ap / cos(PI / n); return [R * sin(q), R * cos(q)] })
  const shell = (g) => {
    const f = g.solid
    if (round) {
      const L0 = TAU * ap, list = [], at = (q) => ((q + PI / n) / TAU) * L0
      for (let i = 0; i < n; i++) { const x = at((i / n) * TAU); if (i === doorSide) list.push({ x, y: 0, w: door[0], h: door[1], arch: 0 }); else if (isApse(i)) list.push({ x, y: 0, w: 2 * ra, h: hs, arch: 1 }); else list.push(win(x, 1.8, 0.9, 1.5)) }
      const doors = list.filter((q) => q.y === 0)
      if (f) L.roundCollider(g, ap, -PI / n, TAU - PI / n, 0, H0, t, doors, 1.6)
      g.solid = false
      L.bentWall(g, ap, -PI / n, TAU - PI / n, 0, H0, t, g.level === 2 ? doors : list, { step: g.level ? 2.2 : 0.7, arcs: g.level ? 5 : 10, mats: { front: wall, back: inner, reveal: inner } })
      for (let i = 0; i < n; i++) if (i !== doorSide && !isApse(i)) g.at(0, 0, 0, (i / n) * TAU, () => g.at(0, 0, ap - 0.015, () => { if (g.level === 2) L.darkWindows(g, [win(0, 1.8, 0.9, 1.5)], 0.06); else { L.voussoirs(g, win(0, 1.8, 0.9, 1.5), { w: 0.26, z: 0.02 }); L.sill(g, win(0, 1.8, 0.9, 1.5), { z: 0.02 }); L.glaze(m, g, win(0, 1.8, 0.9, 1.5), -0.35) } }))
      if (g.level < 2) L.eaves(m, g, L.arcPts(0, 0, ap, TAU, 0, 48).slice(0, 48).reverse().reverse(), H0 - 0.32, { rows: 2, closed: true, flip: false })
    } else {
      for (let i = 0; i < n; i++) g.at(0, 0, 0, (i / n) * TAU, () => g.at(-side / 2, 0, ap, () => {
        const c = side / 2, open = i === doorSide ? [{ x: c, y: 0, w: door[0], h: door[1] }] : isApse(i) ? [{ x: c, y: 0, w: 2 * ra, h: hs, arch: 1 }] : [], bw = min(side - 1.1, 2.8)
        g.solid = f
        g.use(...wall)
        L.facade(m, g, { len: side, y: 0, h: H0, t, openings: open, mats: { back: inner, reveal: isApse(i) ? inner : undefined }, bays: isApse(i) ? [] : i === doorSide ? [{ x: c, w: bw, y: door[1] + 0.8, h: 0.05, arch: min(1, (H0 - door[1] - 1.6) / (bw / 2)), steps, windows: [] }] : [{ x: c, w: bw, y: 0.5, h: H0 - 1.2 - bw / 2, steps, windows: [win(c, 1.8, min(1.1, bw * 0.4), H0 - 3.6 - bw / 4)] }] })
        g.solid = false
      }))
      if (g.level < 2) L.eaves(m, g, L.ring(outline), H0 - 0.32, { rows: 2, closed: true })
    }
    g.at(0, 0, 0, (doorSide / n) * TAU, () => g.at(0, 0, ap, () => { L.doorframe(g, door[0], door[1], { depth: t, f: 0.3 }); L.leaves(m, g, door[0], door[1], -t * 0.55) }))
    // Lean-to roof round the drum.
    const N = round ? (g.level === 2 ? 16 : 40) : n, over = 0.35
    for (let i = 0; i < N; i++) {
      const q0 = ((i - 0.5) / N) * TAU, q1 = ((i + 0.5) / N) * TAU, k = 1 / cos(PI / N), P2 = (q, rr, y) => [rr * k * sin(q), y, rr * k * cos(q)]
      L.slope(g.use(...roof), P2(q0, ap + over, H0 + 0.02), P2(q1, ap + over, H0 + 0.02), P2(q1, r + dt - 0.02, H0 + lean), P2(q0, r + dt - 0.02, H0 + lean))
    }
    // Wall between the ring of arches and the drum, hidden under the roof but closing the shell.
    g.use(...wall).lathe([[r + dt - 0.03, H1 - 0.4], [r + dt - 0.03, H0 + lean + 0.3]], { seg: round ? 40 : n, start: round ? 0 : PI / n, crease: 0 })
    L.drumDome(m, g, null, D)
    if (ra) { g.solid = f; L.apse(m, g, null, { z: -ap, r: ra, h: hs, t: 0.65, sides: 3, windows: apseWin, outer: wall, roofMat: roof, parapetH: 0.4 }) }
    g.solid = f
  }
  if (columns) for (const [i, q] of columns.entries()) L.slimColumn(m, `${id}-col${i}`, { h, r: 0.24, shaft: q, cap: 0.6, interior: true, kind: 'corinthian' })
  const inside = (g) => {
    const f = g.solid
    g.collidable(() => { g.use(M.marblefloor, 0xe2d9ca).lathe([[round ? ap - t : (ap - t / 2) / cos(PI / n), 0], [0, 0.0004]], round ? { seg: 40 } : { seg: n, start: PI / n, crease: 0 }); if (ra) g.lathe([[ra + 0.05, 0], [0, 0.0002]], { z: -ap, seg: 24 }) })
    const list = Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * bay, y: columns ? h : 0, w, h: columns ? 0.05 : h, arch: 1 })), yb = columns ? h : 0
    g.collidable(() => L.bentWall(g, R1, -PI / n, TAU - PI / n, yb, H1 - yb, tw, list, { step: 0.6, arcs: g.level ? 6 : 14, mats: { front: inner, back: inner, reveal: o.reveal ?? inner } }))
    g.solid = false
    if (columns) for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const q = ((i + 0.5) / n) * TAU + (s * (bay - w) * 0.24) / R1; put(m, g, `${id}-col${i % columns.length}`, (r + tw / 2) * sin(q), 0, (r + tw / 2) * cos(q), q) }
    // Vault of the walk: half a tunnel bent round the centre.
    g.use(...vault).surf(n * (g.level ? 3 : 8), g.level ? 5 : 10, (u, v) => { const q = u * TAU, R = Ro(q) + 0.02, rr = R1 - 0.02 + (R - R1 + 0.02) * (0.5 - 0.5 * cos(PI * v)); return [rr * sin(q), y0 + (a / 2) * sin(PI * v), rr * cos(q)] }, { uv: (u, v) => [u * TAU * (R1 + a / 2), v * a * 1.5] })
    L.drumDome(m, null, g, { ...D, inner: vault })
    if (ra) L.apse(m, null, g, { z: -ap, r: ra, h: hs, sides: 3, windows: apseWin, inner, conch: conch ?? (paint ? [M.fresco, 0x7c9cc0] : inner), seg: 32 })
    g.collider(() => g.lathe([[ap - t, y0 + a / 2 + 0.05], [R1 - 0.05, y0 + a / 2 + 0.05]], { seg: 16, flip: true }))
    if (!g.level) {
      // Marble: rings under arches and dome, dado, floor roundel.
      const pr = P.prof('string', 0.22)
      g.use(M.marble, 0xebe3d3)
      g.sweep(pr, L.arcPts(0, 0, r, TAU, 0, 48), { y: H1 - 0.12, caps: false })
      if (!columns) for (let i = 0; i < n; i++) { const q = ((i + 0.5) / n) * TAU; g.at(0, 0, 0, q, () => g.sweep(P.prof('string', 0.16), L.arcPts(0, 0, r, ((bay - w) / 2) / R1, -((bay - w) / 2) / R1, 4), { y: h - 0.16, caps: false })) }
      if (o.pictures !== false && paint) { put(m, g, art.pantokrator(m, paint), 0, H1 + D.h, 0, 0, { scale: [r, r, r] }); if (ra) put(m, g, art.mother(m, paint), 0, hs, -ap, 0, { scale: [ra, ra, ra] }); const K = ['apostle', 'warrior', 'bishop', 'monk', 'angel']; for (let i = 0; i < n; i++) if (i !== doorSide && !isApse(i)) for (const s of [-1, 1]) g.at(0, 0, 0, (i / n) * TAU, () => { const x = s * min(side * 0.36, 1.35), z = round ? Math.sqrt((ap - t) ** 2 - x * x) - 0.05 : ap - t - 0.015; put(m, g, art.saint(m, K[(i * 2 + s + 11) % 5], {}, paint), x, 1.55, z, PI + (round ? x / ap : 0), { scale: [1.3, 1.3, 1.3] }) }) }
      const disc = (rr, mat, y, tint = 0xffffff) => g.use(mat, tint).lathe([[rr, y], [0, y + 0.0001]], { seg: 48 })
      disc(r * 0.92, M.marble, 0.004, 0xf1eadb); disc(r * 0.88, floorMat ?? M.opus, 0.006); disc(r * 0.52, M.marble, 0.008, 0xf1eadb); disc(r * 0.49, M.porphyry, 0.01)
    }
    g.solid = f
  }
  const furnish = (g) => {
    if (centre === 'altar' || centre === 'shrine') g.at(0, 0, 0, () => {
      g.collidable(() => g.use(M.marble, 0xece4d4).lathe([[2.1, 0], [2.1, 0.15], [1.75, 0.15], [1.75, 0.3], [0, 0.3005]], { seg: 32, crease: 0.4 }))
      g.at(0, 0.3, 0, () => L.altar(m, g, { size: 2.1, h: 4.3, w: 1.15, d: 0.8, shaft: centre === 'shrine' ? M.gilt : M.proconnesian, dome: true, clothTint: 0x5b2f63 }))
      if (centre === 'shrine') g.use(M.gilt, 0xf4e3b8).box(0, 1.36, 0, 0.8, 0.36, 0.42, { bevel: 0.02 }).box(0, 1.72, 0, 0.84, 0.05, 0.46, { bevel: 0.015 })
      for (const s of [-1, 1]) { put(m, g, 'candlestick', s * 1.45, 0.3, 0.9); L.lampAt(m, g, s * 1.45, 1.85, 0.9, 2.5 * lamps) }
    })
    if (centre === 'spring') spring(m, g, min(2.2, r * 0.46))
    if (ra) { g.collidable(() => g.use(M.marble, 0xece4d4).lathe([[ra - 0.03, 0.14], [0, 0.1402]], { z: -ap + 0.02, seg: 24 }).box(0, 0, -ap + t / 2 + 0.1, 2 * ra - 0.04, 0.14, t + 0.2, { bevel: 0.015 })); if (centre !== 'altar') g.at(0, 0.14, -ap - ra * 0.25, () => L.altar(m, g, { canopy: false, w: 1.0, d: 0.7 })); put(m, g, 'glass-lamp', 0, 2.5, -ap - 0.1, 0, { scale: [1.2, max(0.4, (hs + ra - 2.7) / 2.2), 1.2] }); L.lampAt(m, g, 0, 2.5, -ap - 0.1, 2.5 * lamps) }
    for (let i = 0; i < n; i++) { const q = (i / n) * TAU, R = R1 + a / 2; put(m, g, 'glass-lamp', R * sin(q), 2.5, R * cos(q), 0, { scale: [1, max(0.4, (y0 + a / 2 - 2.5) / 2.2), 1] }); L.lampAt(m, g, R * sin(q), 2.5, R * cos(q), 1.2 * lamps) }
    if (r > 3.4) { L.hangRing(m, g, 0, H1 - 1.2, 0, { r: min(2.2, r * 0.42), n: 18, drop: D.h + r * 0.92 + 1.2 }); L.lampAt(m, g, 0, H1 - 1.1, 0, 8 * lamps) }
  }
  L.hangingLamp(m, 'glass-lamp', 2.2)
  L.candlestick(m)
  const sky = (g) => {
    const seg = round ? 10 : n, st = { seg, start: round ? 0 : PI / n, crease: 0 }, R = round ? ap : ap / cos(PI / n)
    g.use(...wall).lathe([[R, 0], [R, H0]], st).lathe([[r + dt + 0.1, H0 + lean - 0.3], [r + dt + 0.1, H1 + D.h + 0.2]], st)
    g.use(...roof).lathe([[R + 0.3, H0], [r + dt, H0 + lean]], st)
    g.use(M.lead).dome(0, H1 + D.h + 0.2, 0, r + dt + 0.2, { outside: true, seg: 10, rows: 3, rise: 0.88 })
  }
  void abs; void A
  const dq = (doorSide / n) * TAU
  return { doors: [[ap * sin(dq), ap * cos(dq), door[0], door[1], t, dq]], half: round ? ap : ap / cos(PI / n), east: -ap - (ra ? ra + 0.7 : 0), west: ap, r, ap, R1, H0, H1, h, top, ra, hs, lean, shell, inside, furnish, sky, box: [[-ap - 1.3, -1, -ap - (ra ? ra + 1.7 : 1)], [ap + 1.3, top + 1.2, ap + 1.1]] }
}
/** Marble basin with running water, steps down on two sides. */
export function spring(m, g, r = 1.8) {
  g.collidable(() => g.use(M.marble, 0xe9e1d1).lathe([[r + 0.35, 0], [r + 0.35, 0.16], [r + 0.12, 0.16], [r + 0.12, 0.62], [r + 0.16, 0.7], [r - 0.08, 0.7], [r - 0.1, 0.62], [r - 0.1, 0.12], [0, 0.121]], { seg: 32, crease: 0.4 }))
  g.use(M.window, 0x9fb8ae).lathe([[r - 0.1, 0.5], [0, 0.5005]], { seg: 32 })
  g.use(M.marble, 0xf1e9da).lathe([[0.3, 0.12], [0.22, 0.2], [0.13, 0.35], [0.12, 1.0], [0.2, 1.1], [0.48, 1.22], [0.5, 1.28], [0.42, 1.27], [0.1, 1.2], [0, 1.2]], { seg: 24, crease: 0.4 })
  g.use(M.bronze, 0xc9a26a).lathe([[0.07, 1.2], [0.05, 1.42], [0.1, 1.5], [0.04, 1.6], [0, 1.62]], { seg: 12 })
}
