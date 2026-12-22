// Middle Byzantine domed churches: a dome over four arms, on columns or piers, with three apses, narthex and painted vaults.
import { PI, TAU, abs, cos, max, min, sin, sqrt } from '../../kit/geom.js'
import * as L from './lib.js'
import * as A from './paint.js'
const { M, P, put } = L
const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })

/** Pictures drawn once at unit size and shared, scaled, by every church of a model. */
export const art = {
  pantokrator: (m, mat = M.fresco) => L.piece(m, 'art-pantokrator-' + mat, { interior: true, plain: 0, shadow: false, far: 60 }, (g) => {
    const c = new A.Painter(g, { map: L.crownMap(1, 0, 0.92), edge: 0.12, q: 0.6, mat, gold: mat === M.fresco ? 0xc99a4a : undefined, lift: 0.01, step: 0.001 })
    c.oval(0, 0, 0.72, 0.72, 0x8c2f26, { n: 40 }).oval(0, 0, 0.685, 0.685, 0xd9c08a, { n: 40 }).oval(0, 0, 0.655, 0.655, 0x2f4f78, { n: 40 }).oval(0, 0, 0.62, 0.62, 'gold', { n: 40 })
    c.at(0, 0, 0.6, () => A.pantokrator(c))
  }),
  mother: (m, mat = M.fresco) => L.piece(m, 'art-mother-' + mat, { interior: true, plain: 0, shadow: false, far: 60 }, (g) => {
    const c = new A.Painter(g, { map: L.conchMap(1, 0), edge: 0.12, q: 0.6, mat, gold: mat === M.fresco ? 0xc99a4a : undefined, lift: 0.008, step: 0.0008 })
    c.at(0, 0.14, 1.06, () => A.saint(c, { kind: 'mother', name: null }))
  }),
  medal: (m, i, mat = M.fresco) => L.piece(m, `art-medal-${i}-${mat}`, { interior: true, plain: 0, shadow: false, far: 45 }, (g) => {
    const c = new A.Painter(g, { q: 0.5, mat, gold: mat === M.fresco ? 0xc99a4a : undefined, lift: 0.01, step: 0.002 })
    A.medallion(c, { hair: [0x7d6a58, 0x3f2c1f, 0xd8d2c6, 0x5a3a22][i], beard: ['long', 'round', 'long', 'none'][i], age: [0.8, 0.2, 1, 0][i], mantle: [0xb98f5a, 0x9b5a4a, 0x7f8d6a, 0x5f7d8c][i] })
  }),
  saint: (m, kind, o = {}, mat = M.fresco) => L.piece(m, `art-${kind}-${mat}`, { interior: true, plain: 0, shadow: false, far: 45 }, (g) => { // 1 m high panel, 0.5 m wide
    const c = new A.Painter(g, { q: 0.55, mat, gold: mat === M.fresco ? 0xc99a4a : undefined, lift: 0.006, step: 0.0009 })
    c.rect(-0.25, -0.02, 0.5, 1.12, 0x9a3428).rect(-0.235, -0.005, 0.47, 1.09, 0xe6d8b4).rect(-0.225, 0.005, 0.45, 1.07, o.field ?? 0x2f4a66).rect(-0.225, 0.005, 0.45, 0.13, 0x6d7a45)
    c.at(0, 0.05, 0.94, () => A.saint(c, { kind, name: null, ground: 0, ...o }))
  }),
}
const FIGURES = [['bishop', { age: 0.8, beard: 'long', mantle: 0xd9cfc0 }], ['apostle', { beard: 'round', mantle: 0xb5654a }], ['warrior', { mantle: 0x9b3a35 }], ['monk', { age: 0.7, beard: 'long', mantle: 0x5c4532 }], ['angel', { tunic: 0xd9d6cc, mantle: 0x9fb4c0 }]]

/**
 * r: inner radius of the dome, b: clear width of the corner bays, e: depth of the bema, d: depth of the narthex (0: none), h: springing of the lower
 * arches, w: half width of the arches, t: wall, dt: drum wall, drum: options of L.drumDome, gable: 'round' (lead over vaults) or 'tile' (pediments),
 * piers: masonry piers instead of columns, buttress: half-round brick buttresses, wall / inner: [material, tint], paint: material of pictures or null.
 * Origin: under the dome, floor y = 0. Returns the levels and four builders: shell(g), inside(g), furnish(g), sky(g).
 */
export function cross(m, o) {
  const { id, r = 2.3, b = 1.9, e = 1.6, d = 2.6, h = 3.5, w = 0.32, t = 0.75, dt = 0.55, drum = {}, wall = [M.brick, 0xf0dccc], inner = [M.plaster, 0xeadfc9], roof = [M.lead, 0xffffff], gable = 'round', piers = false, shafts = [M.proconnesian], kind = 'composite', buttress = 0, paint = M.fresco, conch = null, apseSides = 3, door = [1.25, 2.4], ring = 0.8, steps = 2, vault = inner, sideDoor = 's', templon = {}, lamps = 1, upper = false, floor = 'opus', cornice = 'brick' } = o
  const K = r + 2 * w, X = K + b, XO = X + t, S = h + b / 2 + 0.22, ZE = -X - e, EO = ZE - t, ZW = X + t, nt = 0.7, ZN = d ? ZW + d + nt : ZW
  const HC = S + 0.45, RO = r + 0.5, HE = S + r * 1.1 + 0.1 - 0.45 * RO, HP = HE + 0.45 * RO, HN = h + b / 2 - 0.12, B = r + dt + 0.08, TB = S + r + 0.28
  // hall: no corner bays. The dome rests on four solid corner piers, so inside there is one single nave.
  const hall = !!o.hall, two = hall ? [] : [-1, 1]
  const ra = r - 0.22, rs = min(b * 0.43, 0.95), xs = K + b / 2, hs = S - 0.3, hb = h - 0.1
  const D = { y: S + r, r, seg: 48, lobes: 0, n: 8, h: max(1.9, r * 0.85), t: dt, outer: wall, inner, cap: roof[0] === M.lead ? roof : [M.lead, 0xffffff], ripple: 0.22, innerRise: 0.92, cross: 0.9, ...drum }
  const top = S + r + D.h + r
  const crowns = (l, y, c) => {
    const k = [[0, y]]
    if (gable === 'tile') k.push([c - RO, y], [c - RO + 0.01, HE], [c, HP], [c + RO - 0.01, HE], [c + RO, y])
    else { const a = Math.asin((HC - S) / RO); for (let i = 0; i <= 14; i++) { const q = PI - a - ((PI - 2 * a) * i) / 14; k.push([c + RO * cos(q), S + RO * sin(q)]) } if (y < HC) { k.splice(1, 0, [c - RO * cos(a) - 0.01, y]); k.push([c + RO * cos(a) + 0.01, y]) } }
    k.push([l, y])
    return k
  }
  const lunette = (c) => [win(c, S - 0.1, r * 0.3, r * 0.52), ...[-1, 1].map((q) => win(c + q * r * 0.44, S - 0.1, r * 0.26, r * 0.28))]
  const dress = (g, l, c) => { // cornice, brick arch or gable line
    const q = g.solid
    g.solid = false
    if (cornice) for (const [a, z] of [[0, c - RO], [c + RO, l]]) if (z - a > 0.15) cornice === 'marble' ? L.carvedCornice(g, [[a, 0], [z, 0]], HC - 0.26, 0.26, { caps: false }) : L.eaves(m, g, [[a, 0], [z, 0]], HC - 0.32, { rows: 2 })
    if (gable === 'round') { const a = Math.asin((HC - S) / RO); g.use(M.brick, 0xf0dccc).arch(c, S, 0.03, RO - 0.3, 0.32, 0.3, { seg: g.level ? 8 : 22, start: a, sweep: PI - 2 * a }).arch(c, S, 0.1, RO + 0.02, 0.09, 0.5, { seg: g.level ? 8 : 22, start: a, sweep: PI - 2 * a }) }
    g.solid = q
  }
  const buttresses = (g, list, y) => { if (buttress && g.level !== 2) for (const x of list) { g.use(...wall).lathe([[buttress, 0], [buttress, y - 0.5]], { x, seg: g.level ? 6 : 14, start: -PI / 2, sweep: PI }); g.use(M.lead).lathe([[buttress + 0.07, y - 0.52], [buttress + 0.07, y - 0.46], [0.02, y + 0.02]], { x, seg: g.level ? 6 : 14, start: -PI / 2, sweep: PI, crease: 0.4 }) } }
  const leaf = (g, o2, th, open) => g.at(o2.x, 0, 0, () => { L.doorframe(g, o2.w, o2.h, { depth: th, f: 0.22 }); L.leaves(m, g, o2.w, o2.h, -th * 0.55, open) })

  const inDoors = (c) => [{ x: c, y: 0, w: door[0], h: door[1] }, ...(d ? two.map((k) => ({ x: c + k * xs, y: 0, w: min(0.95, b * 0.55), h: door[1] * 0.88 })) : [])]
  const shell = (g) => {
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? XO : -XO, EO, ZW, (l) => {
      const p = (z) => (s === 's' ? ZW - z : z - EO), dr = sideDoor === s ? [{ x: p(0), y: 0, w: door[0] * 0.9, h: door[1] * 0.92 }] : []
      const corner = (hall ? [] : [-xs, xs]).map((z) => ({ x: p(z), w: min(b * 0.86, 2.2), y: 0.55, h: h - 0.45 - 0.3 * b, steps, windows: [win(p(z), 1.75, min(0.7, b * 0.32), 0.95)] }))
      g.use(...wall)
      L.facade(m, g, { len: l, y: 0, h: 0, t, topline: crowns(l, HC, p(0)), openings: dr, mats: { back: inner }, bays: [...corner,
        { x: p(0), w: 2 * r - 0.05, y: dr.length ? 3.2 : 0.55, h: S - (dr.length ? 3.2 : 0.55), steps, windows: [...lunette(p(0)), ...(dr.length ? [] : [-1, 1].map((q) => win(p(0) + q * r * 0.36, 1.75, r * 0.34, 1.0)))] },
        ...(e > 1.3 ? [{ x: p(-X - e / 2), w: min(e * 0.8, 1.6), y: 0.55, h: h - 0.7, steps, windows: [win(p(-X - e / 2), 1.75, 0.5, 0.9)] }] : [])] })
      for (const q of dr) leaf(g, q, t, 0)
      dress(g, l, p(0))
      buttresses(g, [p(-r - w), p(r + w), p(-X - (e > 1.3 ? 0 : e)), p(ZW - 0.45)].filter((x) => x > 0.3 && x < l - 0.2), HC)
    })
    L.face(g, 'e', EO, -XO, XO, (l) => {
      const c = l / 2
      g.use(...wall)
      L.facade(m, g, { len: l, y: 0, h: 0, t, topline: crowns(l, HC, c), openings: [{ x: c, y: 0, w: 2 * ra, h: hs, arch: 1 }, ...two.map((q) => ({ x: c + q * xs, y: 0, w: 2 * rs, h: hb, arch: 1 }))], mats: { back: inner, reveal: inner } })
      dress(g, l, c)
    })
    if (d) L.face(g, 'w', ZW, -XO + 0.3, XO - 0.3, (l) => { g.use(...inner); L.facade(m, g, { len: l, y: 0, h: HN - 0.1, t, openings: inDoors(l / 2), mats: { front: inner, back: inner } }) })
    L.face(g, 'w', ZW, -XO, XO, (l) => {
      const c = l / 2, q = inDoors(c)
      g.use(...wall)
      L.facade(m, g, { len: l, y: d ? HN - 0.1 : 0, h: 0, t, openings: d ? [] : q, topline: crowns(l, HC, c), mats: { back: inner }, bays: [{ x: c, w: 2 * r - 0.05, y: d ? HN + 0.05 : 3.2, h: S - (d ? HN + 0.05 : 3.2), steps, windows: lunette(c) }, ...(d ? [] : two.map((k) => ({ x: c + k * xs, w: min(b * 0.86, 2.2), y: 0.55, h: h - 0.45 - 0.3 * b, steps, windows: [win(c + k * xs, 1.75, 0.6, 0.95)] })))] })
      for (const k of q) leaf(g, k, t, 1.35)
      dress(g, l, c)
    })
    if (d) {
      L.face(g, 'w', ZN, -XO, XO, (l) => {
        const c = l / 2, q = [{ x: c, y: 0, w: door[0] * 1.08, h: door[1] * 1.05 }]
        const over = { x: c, w: min(2 * r, 3.2), y: 0, h: HN - 0.7 - min(r, 1.6), steps, windows: [] }
        g.use(...wall)
        L.facade(m, g, { len: l, y: 0, h: HN, t: nt, openings: q, mats: { back: inner }, bays: [...(hall ? [-1, 1].map((k) => ({ x: c + k * (l / 4 + door[0] * 0.2), w: 1.15, y: 0.55, h: h - 1.2, steps, windows: [win(c + k * (l / 4 + door[0] * 0.2), 1.5, 0.55, 1.1)] })) : [-1, 1]).map((k) => typeof k === 'object' ? k : ({ x: c + k * xs, w: min(b * 0.86, 2.2), y: 0.55, h: h - 0.45 - 0.3 * b, steps, windows: [win(c + k * xs, 1.6, min(0.8, b * 0.36), 1.1)] })), { ...over, y: door[1] * 1.05 + 0.75, h: max(0.05, over.h - door[1] * 1.05 - 0.75), arch: over.h - door[1] - 0.75 > 0 ? 1 : 0.4 }] })
        for (const k of q) leaf(g, k, nt, 1.35)
        const f = g.solid
        g.solid = false
        cornice === 'marble' ? L.carvedCornice(g, [[0, 0], [l, 0]], HN - 0.26, 0.26, { caps: false }) : L.eaves(m, g, [[0, 0], [l, 0]], HN - 0.32, { rows: 2 })
        g.solid = f
        buttresses(g, [c - r - w, c + r + w, 0.5, l - 0.5], HN)
      })
      for (const s of ['n', 's']) L.face(g, s, s === 's' ? XO : -XO, ZW, ZN, (l) => {
        g.use(...wall)
        L.facade(m, g, { len: l, y: 0, h: HN + 0.02, t, mats: { back: inner }, bays: d > 1.8 ? [{ x: l / 2, w: min(d * 0.75, 2.2), y: 0.55, h: h - 0.8, steps, windows: [win(l / 2, 1.7, 0.6, 1)] }] : [] })
        const f = g.solid
        g.solid = false
        L.eaves(m, g, [[0, 0], [l, 0]], HN - 0.32, { rows: 2 })
        g.solid = f
      })
      const y0 = HN + 0.02, y1 = HN + 0.3
      L.slope(g.use(...roof), [-XO - 0.2, y0, ZN + 0.25], [XO + 0.2, y0, ZN + 0.25], [XO + 0.2, y1, ZW - 0.02], [-XO - 0.2, y1, ZW - 0.02])
    }
    const f = g.solid
    g.solid = false
    // Roofs over the corners, backs of the four arms, base of the drum.
    const lap = 0.2, z0 = EO - lap, z1 = ZW + lap, seg = g.level === 2 ? 6 : 20
    g.use(...roof)
    for (const [a, c] of [[z0, -RO + 0.1], [RO - 0.1, z1]]) { L.slope(g, [XO + lap, HC, c], [XO + lap, HC, a], [RO - 0.1, HC + 0.32, a], [RO - 0.1, HC + 0.32, c]); L.slope(g, [-XO - lap, HC, a], [-XO - lap, HC, c], [-RO + 0.1, HC + 0.32, c], [-RO + 0.1, HC + 0.32, a]) }
    const arms = [[0, -B + 0.2, EO], [PI / 2, -B + 0.2, -XO], [PI, -B + 0.2, -ZW], [-PI / 2, -B + 0.2, -XO]]
    for (const [a, n, end] of arms) g.at(0, 0, 0, a, () => {
      if (gable === 'round') {
        const cut = Math.asin((HC - 0.08 - S) / RO)
        g.use(...roof).surf(seg, 1, (u, v) => { const q = cut + (PI - 2 * cut) * u, R = RO + 0.12; return [R * cos(q), S + R * sin(q), n + (end - 0.06 - n) * (1 - v)] }, { uv: (u, v) => [v * (n - end), u * PI * RO] })
      } else {
        const E2 = end - 0.22, ov = 0.25
        g.use(...wall)
        g.quad([RO, HC - 0.2, n], [RO, HC - 0.2, end], [RO, HE, end], [RO, HE, n]).quad([-RO, HC - 0.2, end], [-RO, HC - 0.2, n], [-RO, HE, n], [-RO, HE, end])
        L.slope(g.use(...roof), [RO + ov, HE - ov * 0.45 + 0.06, n], [RO + ov, HE - ov * 0.45 + 0.06, E2], [0, HP + 0.06, E2], [0, HP + 0.06, n])
        L.slope(g, [-RO - ov, HE - ov * 0.45 + 0.06, E2], [-RO - ov, HE - ov * 0.45 + 0.06, n], [0, HP + 0.06, n], [0, HP + 0.06, E2])
        if (!g.level) { g.tube([[0, HP + 0.1, E2], [0, HP + 0.1, n]], 0.1, { seg: 6 }); g.use(M.brick, 0x9c8474).quad([RO + ov, HE - ov * 0.45, E2], [RO, HE - 0.02, E2], [0, HP - 0.02, E2], [0, HP + 0.05, E2]).quad([0, HP + 0.05, E2], [0, HP - 0.02, E2], [-RO, HE - 0.02, E2], [-RO - ov, HE - ov * 0.45, E2]) }
      }
    })
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
      g.at(-B, 0, B, () => g.use(...wall).wall(2 * B, S, TB - S, 0.25, [{ x: B, y: S, w: 2 * r + 0.1, h: 0.01, arch: 1 }], { seg: g.level === 2 ? 5 : 16, caps: false }))
    })
    // Lead skirt from the square base up to the drum, open in the middle so that the light of the drum gets down.
    g.use(M.lead).surf(g.level === 2 ? 8 : 32, 1, (u, v) => { const a = TAU * u, c = cos(a), e = sin(a), q = (1 - v) * ((B + 0.12) / max(abs(c), abs(e))) + v * (r + dt * 0.5); return [q * e, TB + 0.35 * v, q * c] }, { uv: (u, v) => [u * 8 * B, v * dt] })
    if (g.level !== 2) L.eaves(m, g, L.ring(L.rect(-B, -B, B, B)), TB - 0.18, { rows: 1, closed: true })
    g.solid = f
    L.drumDome(m, g, null, D)
    const A2 = { z: EO, t: 0.6, outer: wall, roofMat: roof[0] === M.lead ? roof : [M.rooftile, roof[1]] }
    L.apse(m, g, null, { ...A2, r: ra, h: hs, sides: apseSides, windows: apseWin, parapetH: 0.4 })
    for (const s of two) L.apse(m, g, null, { ...A2, t: 0.5, x: s * xs, r: rs, h: hb, sides: apseSides ? 3 : 0, windows: sideWin, parapetH: 0.35 })
  }
  const apseWin = o.apseWin ?? { y: 1.9, w: min(0.85, ra * 0.42), h: hs * 0.36 }, sideWin = { y: 1.7, w: min(0.42, rs * 0.5), h: 0.9, only: [1] }

  for (const [i, q] of (piers ? [] : shafts).entries()) (o.slim ? (_, n, c) => L.slimColumn(m, n, { ...c, cap: c.r * 2.4 }) : L.column)(m, `${id}-col${i}`, { h, r: o.colR ?? 0.24, shaft: q, kind, impost: 0.22, interior: true })
  const inside = (g) => {
    const solid = g.solid, soft = (fn) => { const q = g.solid; g.solid = false; fn(); g.solid = q }
    const zF = d ? ZN - nt : ZW
    g.collidable(() => g.use(M.marblefloor, 0xe0d7c8).quad([-X, -0.004, zF], [X, -0.004, zF], [X, -0.004, EO], [-X, -0.004, EO]).lathe([[ra + 0.05, 0], [0, 0.0002]], { z: EO, seg: 24 }))
    if (!g.level) soft(() => { L.slabFloor(g, -X, -X, X, X, 0, { a: 1.3, b: 0.85, tint: o.floorTint ?? 0xe4dccd }); if (d) L.slabFloor(g, -X, ZW, X, zF, 0, { a: 1.3, b: 0.8 }); if (floor === 'opus') L.opusField(g, -r + 0.1, -r + 0.1, r - 0.1, r - 0.1, 0.003, { strip: 0.16 }) })
    // Arches between columns and walls, piers, walls of the bema.
    const line = (s, X0, a, c, y, hh, list, th = 2 * w) => L.face(g, s, X0, a, c, (l) => g.use(...inner).wall(l, y, hh, th, list.map((q) => ({ ...q, x: s === 's' || s === 'e' ? c - q.x : q.x - a })), { mats: { front: inner, back: inner, reveal: inner }, seg: g.level ? 6 : 12, caps: s === 'n' || s === 's' }))
    const arch = (x) => ({ x, y: h - 0.04, w: b - 0.08, h: 0.03, arch: 1 })
    for (const s of [-1, 1]) {
      const A1 = s > 0 ? 'n' : 's'
      if (hall) {
        g.collidable(() => { for (const z of [-1, 1]) g.use(...inner).box(s * (r + X + 0.1) / 2, 0, z * (r + X + 0.1) / 2, X + 0.1 - r, S, X + 0.1 - r, { bevel: 0.012 }); if (e > 0.1) line(A1, s * r, EO, -X, 0, S, []) })
        continue
      }
      line(A1, s * r, r, X, h, S - h, [arch(xs)])
      line(A1, s * r, -X, -r, h, S - h, [arch(-xs)])
      line('e', r, ...(s > 0 ? [K, X] : [-X, -K]), h, S - h, [arch(s * xs)])
      line('w', -r, ...(s > 0 ? [K, X] : [-X, -K]), h, S - h, [arch(s * xs)])
      if (e > 0.1) { g.collidable(() => line(A1, s * r, EO, -X, 0, S, e > 1.2 ? [{ x: -X - e / 2 - 0.1, y: 0, w: 0.85, h: 1.95, arch: 0.5 }] : [])); if (e > 1.2) line('w', -X, ...(s > 0 ? [K, X] : [-X, -K]), h, S - h, [arch(s * xs)], 0.3) }
      for (const z of [-1, 1]) {
        if (piers) g.collidable(() => { const q = 2 * w + (o.pier ?? 0.25), x = s * (r + q / 2), zz = z * (r + q / 2); g.use(...inner).box(x, 0, zz, q, h, q, { bevel: 0.01 }); soft(() => g.use(M.marble, 0xe9e1d2).box(x, h - 0.16, zz, q + 0.16, 0.16, q + 0.16, { bevel: g.level ? 0 : 0.03 }).box(x, 0, zz, q + 0.12, 0.22, q + 0.12, { bevel: g.level ? 0 : 0.03 })) })
        else put(m, g, `${id}-col${(s * z > 0 ? 1 : 0) % shafts.length}`, s * (r + w), 0, z * (r + w))
        // Low groin vaults in the corners.
        soft(() => (g.level ? g.use(...inner).groin(s * xs, h + 0.02, z * xs, b, b, { seg: 3, rise: b / 2 }) : put(m, g, L.vaultBay(m, b, b, b / 2, vault), s * xs, h + 0.02, z * xs)))
      }
      if (e > 0.1) soft(() => g.use(...inner).groin(s * xs, h, -X - (e + t) / 2, b, e + t, { seg: g.level ? 3 : 5, rise: b / 2 }))
    }
    soft(() => {
      const sg = g.level ? 10 : 24
      g.use(...vault)
      for (const s of [-1, 1]) for (const [a, c] of [[EO, -r - 0.05], [r + 0.05, ZW - 0.1]]) { const [p, q] = s > 0 ? [r + 0.05, X + 0.1] : [-X - 0.1, -r - 0.05]; g.quad([p, HC - 0.1, a], [q, HC - 0.1, a], [q, HC - 0.1, c], [p, HC - 0.1, c]) } // dark space above the low vaults
      for (const [a, z0, z1] of [[0, -r, EO], [PI, -r, -X], [PI / 2, -r, -X], [-PI / 2, -r, -X]]) g.at(0, 0, 0, a, () => g.surf(sg, 3, (u, v) => { const q = PI * u; return [r * cos(q), S + r * sin(q), z1 + (z0 - z1) * v] }, { flip: true, uv: (u, v) => [v * (z0 - z1), u * PI * r] }))
      L.pendentives(g, S, r, sg)
      L.drumDome(m, null, g, { ...D, inner: vault })
      const C = conch ?? (paint ? [M.fresco, 0x7c9cc0] : inner)
      L.apse(m, null, g, { z: EO, r: ra, h: hs, sides: apseSides, windows: apseWin, inner, conch: C, seg: 32 })
      for (const s of two) L.apse(m, null, g, { x: s * xs, z: EO, r: rs, h: hb, sides: apseSides ? 3 : 0, windows: sideWin, inner, conch: C, seg: 20 })
      if (d) { const zc = (ZW + zF) / 2, dd = zF - ZW, rise = b / 2 + 0.15, y = HN - 0.12 - rise; for (const [x, ww] of [[-xs, b], [0, 2 * K], [xs, b]]) g.use(...inner).groin(x, y, zc, ww, dd, { seg: g.level ? 3 : 5, rise }); g.collider(() => g.quad([-X, HN, ZW], [X, HN, ZW], [X, HN, zF], [-X, HN, zF])) }
      g.collider(() => { g.quad([-X, S + r * 0.7, -X], [X, S + r * 0.7, -X], [X, S + r * 0.7, -r], [-X, S + r * 0.7, -r]).quad([-X, S + r * 0.7, r], [X, S + r * 0.7, r], [X, S + r * 0.7, X], [-X, S + r * 0.7, X]); for (const s of [-1, 1]) { const [a, c] = s > 0 ? [r, X] : [-X, -r]; g.quad([a, S + r * 0.7, -r], [c, S + r * 0.7, -r], [c, S + r * 0.7, r], [a, S + r * 0.7, r]) } })
      if (g.level) return
      // Cornice under the vaults and the ring of the drum.
      g.use(M.marble, 0xebe3d3)
      const pr = P.prof('string', 0.2)
      for (const [a, z0, z1] of [[0, -r, EO], [PI, -r, -X], [PI / 2, -r, -X], [-PI / 2, -r, -X]]) g.at(0, 0, 0, a, () => { g.sweep(pr, [[r, z0], [r, z1]], { y: S - 0.17, caps: false }); g.sweep(pr, [[-r, z1], [-r, z0]], { y: S - 0.17, caps: false }) })
      g.sweep(pr, L.arcPts(0, 0, r, TAU, 0, 40), { y: S + r - 0.08, caps: false })
      dado(g)
      if (paint) pictures(g)
    })
    g.solid = solid
  }
  const dado = (g) => {
    const rows = o.dado ?? [{ h: 1.2, w: 1.0, mats: [M.proconnesian, M.verde, M.proconnesian, M.rosso] }], H = rows.reduce((q, c) => q + c.h, 0.28)
    const run = (s, X0, a, c, holes) => L.face(g, { n: 's', s: 'n', e: 'w', w: 'e' }[s], X0, a, c, (l) => { const back = { n: 's', s: 'n', e: 'w', w: 'e' }[s]; L.revet(g, l, 0, H, holes.map(([z, ww]) => { const x = back === 's' || back === 'e' ? c - z : z - a; return { x0: x - ww, x1: x + ww, y0: 0, y1: H } }), { rows, seed: 7, plinth: 0.2 }) })
    const dw = door[0] / 2 + 0.24, sd = min(0.95, b * 0.55) / 2 + 0.24
    run('n', -X, -X, X, sideDoor === 'n' ? [[0, dw]] : [])
    run('s', X, -X, X, sideDoor === 's' ? [[0, dw]] : [])
    run('w', X, -X, X, [[0, dw], ...(d && !hall ? [[-xs, sd], [xs, sd]] : [])])
  }
  /** Christ in the dome, Mary in the apse, standing saints at eye level and higher. */
  const pictures = (g) => {
    const sc = (k) => ({ scale: [k, k, k] })
    put(m, g, art.pantokrator(m, paint), 0, S + r + D.h, 0, 0, sc(D.lobes ? r * 0.95 : r))
    put(m, g, art.mother(m, paint), 0, hs, EO, 0, sc(ra))
    const fig = (i) => { const [k, q] = FIGURES[i % FIGURES.length]; return art.saint(m, k, q, paint) }
    const H = min(1.75, S - 1.75), y = o.dadoH ?? 1.55
    let i = o.first ?? 0
    for (const s of [-1, 1]) {
      const yaw = s > 0 ? -PI / 2 : PI / 2, side = sideDoor === (s > 0 ? 's' : 'n')
      for (const z of [-0.86, 0.86]) put(m, g, fig(i++), s * (X - 0.012), y, z * r, yaw, sc(H * 0.78))
      if (!side) put(m, g, fig(0), s * (X - 0.012), y, 0, yaw, sc(H * 0.6))
      const f = min(1.3, (b - min(0.7, b * 0.32)) * 0.9)
      for (const z of [-1, 1]) for (const q of [-1, 1]) if (f > 0.75) put(m, g, fig(i++), s * (X - 0.012), y + 0.05, z * xs + q * (b / 4 + min(0.7, b * 0.32) / 4), yaw, sc(f))
      if (!hall) put(m, g, fig(i++), s * (r * 0.62), S - H * 0.92 - 0.25, X - 0.012, PI, sc(H * 0.82))
      if (d && !hall) put(m, g, fig(i++), s * xs, door[1] * 0.88 + 0.32, X - 0.012, PI, sc(min(1.2, h + b / 2 - door[1] * 0.88 - 0.75)))
      if (e > 1.3) put(m, g, fig(0), s * (r - 0.012), 2.35, -X - e / 2, yaw, sc(min(1.25, S - 2.9)))
      for (const z of [-1, 1]) { const q = r * 1.2247, k = 0.955; g.at((s * q * k) / Math.SQRT2, S + r * 0.7071 * k, (z * q * k) / Math.SQRT2, Math.atan2(-s, -z), () => put(m, g, art.medal(m, (s + 1) / 2 + z + 1, paint), 0, 0, 0, 0, sc(r * 0.3)), { pitch: PI / 6 }) }
    }
  }
  const furnish = (g) => {
    const z = -X + 0.15, zA = EO - 0.1, st = 0.15
    g.collidable(() => g.use(M.marble, 0xece4d4).box(0, 0, (EO + z) / 2, 2 * r - 0.06, st, z - EO, { bevel: 0.015 }).lathe([[ra - 0.02, st], [0, st + 0.0002]], { z: EO, seg: 24 }).box(0, 0, z + 0.17, 1.6, st / 2, 0.34, { bevel: 0.015 }))
    g.at(0, st, z - 0.14, () => L.templon(m, g, 2 * r - 0.12, { h: min(2.6, S - 0.8), n: 2, door: 0.95, shaft: M.verde, ...templon }))
    for (const s of two) g.at(s * xs, 0, z - 0.05, () => { g.collidable(() => g.use(M.marble, 0xece4d4).box(0, 0, 0, b, 0.95, 0.12, { bevel: 0.015 })); L.fillet(g, -b / 2, b / 2, 0.95, 0.09, -0.07, 0.17); g.use(M.cloth, 0x7d2f35).surf(20, 2, (u, v) => [(u - 0.5) * b, 1.05 + v * (h - 1.35), 0.03 * sin(u * 44)]) })
    g.at(0, st, e > 1.2 ? -X - e * 0.55 : zA, () => L.altar(m, g, { size: min(1.7, ra * 0.95), h: 3.5, w: 1.05, d: 0.75, canopy: o.canopy ?? false, clothTint: o.cloth ?? 0x8e2b34, shaft: M.proconnesian }))
    for (const x of [-1, 1]) { put(m, g, 'candlestick', x * min(1.1, r * 0.5), st, z - 0.6); L.lampAt(m, g, x * min(1.1, r * 0.5), st + 1.55, z - 0.6, 1.2 * lamps); put(m, g, 'glass-lamp', x * r * 0.6, 2.2, z - 0.14, 0, { scale: [1, max(0.4, (S - 2.3) / 2.2), 1] }); L.lampAt(m, g, x * r * 0.6, 2.2, z - 0.14, lamps) }
    const drop = S + r + D.h + r * 0.92 - 3.1
    L.hangRing(m, g, 0, 3.1, 0, { r: ring, drop }); L.lampAt(m, g, 0, 3.2, 0, 5 * lamps)
    for (const s of two) { put(m, g, 'glass-lamp', s * xs, 2.3, xs, 0, { scale: [1, max(0.4, (h + b / 2 - 2.3) / 2.2), 1] }); L.lampAt(m, g, s * xs, 2.3, xs, 0.8 * lamps) }
    if (d) { put(m, g, 'glass-lamp', 0, 2.5, (ZW + ZN - nt) / 2, 0, { scale: [1.2, max(0.3, (HN - 2.6) / 2.2), 1.2] }); L.lampAt(m, g, 0, 2.5, (ZW + ZN - nt) / 2, 1.2 * lamps) }
    if (o.ambo) g.at(0, 0, 0.4, () => L.ambo(m, g, { h: 1.2, r: 0.7 }))
    // Icon on a stand beside the entrance.
    g.at(r * 0.95, 0, X - 0.55, PI, () => { g.use(M.planks, 0x7d5c42).box(0, 0, 0, 0.08, 1.15, 0.08).box(0, 1.1, 0.02, 0.5, 0.05, 0.3); put(m, g, art.saint(m, 'virgin', { field: 0xb98a3f, mantle: 0x3b2540 }, M.fresco), 0, 1.16, 0.05, 0, { scale: [0.62, 0.62, 0.62] }); g.use(M.planks, 0x6d4f39).box(0, 1.14, 0.02, 0.34, 0.73, 0.03) })
  }
  L.hangingLamp(m, 'glass-lamp', 2.2)
  L.candlestick(m)
  const sky = (g) => {
    g.use(...wall).box(0, 0, (EO + ZW) / 2, 2 * XO, HC, ZW - EO, { bevel: 0, skip: 'top bottom' })
    if (d) g.box(0, 0, (ZW + ZN) / 2, 2 * XO, HN, ZN - ZW, { bevel: 0, skip: 'top bottom back' })
    g.box(0, HC, 0, 2 * RO, r * 0.8, ZW - EO, { bevel: 0, skip: 'top bottom' }).box(0, HC, 0, 2 * XO, r * 0.8, 2 * RO, { bevel: 0, skip: 'top bottom' })
    g.lathe([[r + dt, TB - 0.5], [r + dt, S + r + D.h + 0.2]], { seg: 8 }).lathe([[ra + 0.6, 0], [ra + 0.6, hs + 0.4]], { z: EO, seg: 4, start: PI / 2, sweep: PI })
    g.use(...roof).quad([-XO, HC, ZW], [XO, HC, ZW], [XO, HC, EO], [-XO, HC, EO]).quad([-RO, HC + r * 0.8, ZW], [RO, HC + r * 0.8, ZW], [RO, HC + r * 0.8, EO], [-RO, HC + r * 0.8, EO]).quad([-XO, HC + r * 0.8, RO], [XO, HC + r * 0.8, RO], [XO, HC + r * 0.8, -RO], [-XO, HC + r * 0.8, -RO])
    if (d) g.quad([-XO, HN, ZN], [XO, HN, ZN], [XO, HN, ZW], [-XO, HN, ZW])
    g.use(M.lead).dome(0, S + r + D.h + 0.2, 0, r + dt + 0.15, { outside: true, seg: 8, rows: 3, rise: 0.9 })
    g.use(...roof).lathe([[ra + 0.8, hs + 0.4], [0, hs + ra + 0.4]], { z: EO, seg: 4, start: PI / 2, sweep: PI })
  }
  return { doors: [[0, d ? ZN : ZW, door[0] * (d ? 1.08 : 1), door[1] * (d ? 1.05 : 1), d ? nt : t]], half: XO, east: EO - ra - 0.7, west: ZN, r, X, XO, ZE, EO, ZW, ZN, S, HC, HN, top, ra, hs, xs, h, K, w, shell, inside, furnish, sky, box: [[-XO - 0.9, -1, EO - ra - 1.6], [XO + 0.9, top + 1.4, ZN + 0.9]] }
}
/** One church as parts of its own. */
export function build(m, o, { enter = true, cell = 0.5 } = {}) {
  const c = cross(m, o)
  L.shell(m, 'church', {}, c.shell)
  if (enter) { m.part('inside', { interior: true }, c.inside); m.part('furniture', { interior: true }, c.furnish); m.volume(...c.box, cell) }
  m.part('sky', { near: 1440 }, c.sky)
  return c
}
/** The same church as pieces to be put at several places: place(g, x, y, z, yaw, options). */
export function pieces(m, o, { enter = true } = {}) {
  const c = cross(m, o)
  L.piece(m, o.id, { far: 100, plain: 330, end: 1500, sky: c.sky }, c.shell)
  if (enter) { L.piece(m, o.id + '-in', { interior: true, plain: 0, far: 90 }, c.inside); L.piece(m, o.id + '-things', { interior: true, plain: 0, far: 60 }, c.furnish) }
  c.place = (g, x = 0, y = 0, z = 0, yaw = 0, q = {}) => { put(m, g, o.id, x, y, z, yaw, q); if (enter && q.inside !== false) { put(m, g, o.id + '-in', x, y, z, yaw); put(m, g, o.id + '-things', x, y, z, yaw) } }
  return c
}
void TAU; void abs; void sqrt
