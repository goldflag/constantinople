// Twin aisles and galleries on both sides, the narthex with the gallery over it, the stairs, the outer walls.
import { PI, abs, cos, lerp, max, min, random, sin } from '../../kit/geom.js'
import * as L from '../churches/lib.js'
import * as A from '../churches/paint.js'
import * as K from './pieces.js'
import { APSE } from './nave.js'
import { B, BAYS, BRICK, CEIL, CX, EAVE, EXZ, G, GOLD, HEAD, HU, IN, INNER, LEAD, MASON, N, ND, OUT, RIDGE, RISE, SPR, STONE, T, XS, YC, ZE, ZEo, ZF, ZN, ZW, ZWo, edge, lead } from './dims.js'
const { M, P, put } = L
const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })
const KINDS = ['A', 'E', 'S', 'E', 'S', 'E', 'Z']
/** Doors between narthex and church: [x, width, height]. The front has three, over the stairs. */
export const DOORS = [[0, 2.7, 4.1], [-5.3, 1.9, 3.4], [5.3, 1.9, 3.4], [-13.6, 1.8, 3.3], [13.6, 1.8, 3.3]]
export const FRONT = [[0, 2.8, 4.3], [-5, 1.9, 3.5], [5, 1.9, 3.5]]

export default function aisles(m) {
  outer(m)
  west(m)
  east(m)
  rooms(m)
  stairs(m)
}

/** North and south walls: two rows of windows in shallow arches, buttresses at the joints of the vaults. */
function outer(m) {
  const len = ZF - ZEo, shut = new Set(['s3', 's9', 'n1', 'n12', 'n22', 's25'])
  L.shell(m, 'outer-walls', { end: 1600 }, (g) => {
    for (const side of ['n', 's']) L.face(g, side, side === 's' ? OUT : -OUT, ZEo, ZF, () => {
      const at = (z) => (side === 's' ? ZF - z : z - ZEo), xs = BAYS.flatMap((z) => [z + 1.55, z - 1.55])
      const row = (y, sill, h, k0) => [...xs.map((z, i) => ({ x: at(z), w: 2.6, y: y + 0.5, h, steps: 2, windows: shut.has(side + (i + k0)) ? [] : [win(at(z), sill, 1.6, y + 0.5 + h - sill - 0.05)] })), { x: at((ZN + ZWo) / 2), w: 2.4, y: y + 0.5, h, steps: 2, windows: [win(at((ZN + ZWo) / 2), sill, 1.4, y + 0.5 + h - sill - 0.15)] }]
      g.use(...MASON)
      const low = row(0, 1.75, 3.0, 0), up = row(G, G + 1.25, 2.85, 14)
      L.facade(m, g, { len, y: 0, h: G, t: OUT - IN, bays: low, mats: { back: INNER, reveal: INNER } })
      g.use(...MASON)
      L.facade(m, g, { len, y: G, h: EAVE - G, t: OUT - IN, bays: up, mats: { back: INNER, reveal: INNER } })
      const q = g.solid, coarse = g.level === 2
      g.solid = false
      if (!coarse) for (const b of [...low, ...up]) if (!b.windows.length) g.at(b.x, 0, -0.2, 0, () => { // windows walled up after some earthquake
        g.use(M.brick, 0xd6b59d).shape([[-0.8, b.y + 1.0], [0.8, b.y + 1.0], [0.8, b.y + b.h], ...Array.from({ length: 9 }, (_, k) => [0.8 * cos(((k + 1) / 10) * PI), b.y + b.h + 0.8 * sin(((k + 1) / 10) * PI)]), [-0.8, b.y + b.h]], [], (a, c) => [a, c, -0.02])
      })
      g.use(M.marble, 0xd9cfbd).sweep(coarse ? [[0, 0], [0.2, 0.16], [0.2, 0.28]] : P.prof('string', 0.28, 0.24), [[0, 0], [len, 0]], { y: G - 0.12, caps: false })
      L.eaves(m, g, [[0, 0], [len, 0]], EAVE - 0.4, { rows: 2 })
      // Buttresses down to the ground.
      for (const z of [ZW, ...BAYS.map((z) => z - B / 2)]) buttress(g, at(max(z, ZEo + 0.75)), z < ZE + 1 ? 1.5 : 1.15, 9.2)
      g.solid = q
      if (q) g.collider(() => { for (const z of [ZW, ...BAYS.map((z) => z - B / 2)]) g.box(at(max(z, ZEo + 0.75)), -T, 0.4, 1.2, 9, 1.7, { bevel: 0 }) })
    })
  })
}
function buttress(g, x, w, h) {
  const d = g.level === 2 ? 0 : 0.02
  g.use(...MASON).box(x, -T - 0.45, 0.62, w + 0.3, T + 2.65, 1.24, { bevel: d, skip: 'bottom back' }).box(x, 2.2, 0.36, w, h - 2.2, 0.72, { bevel: d, skip: 'bottom back' })
  const cap = (y, z, up, ww) => g.use(M.limestone, 0xd9ccb4).quad([x - ww / 2 - 0.05, y, z], [x + ww / 2 + 0.05, y, z], [x + ww / 2 + 0.05, y + up, 0], [x - ww / 2 - 0.05, y + up, 0]).quad([x - ww / 2 - 0.05, y - 0.1, z], [x + ww / 2 + 0.05, y - 0.1, z], [x + ww / 2 + 0.05, y, z], [x - ww / 2 - 0.05, y, z]).tri([x + ww / 2 + 0.05, y, z], [x + ww / 2 + 0.05, y, 0], [x + ww / 2 + 0.05, y + up, 0]).tri([x - ww / 2 - 0.05, y, 0], [x - ww / 2 - 0.05, y, z], [x - ww / 2 - 0.05, y + up, 0])
  cap(2.2, 1.28, 0.75, w + 0.3)
  cap(h, 0.76, 0.6, w)
}
/** Outline of the nave above the lead roofs, with its gable; for the walls at both ends. */
const gable = (l) => { const c = l / 2, k = N + ND; return [[0, EAVE + 0.02], [c - k - 0.01, lead(k)], [c - k, HEAD], [c, RIDGE], [c + k, HEAD], [c + k + 0.01, lead(k)], [l, EAVE + 0.02]] }

function west(m) {
  // Wall between narthex and church; above the roof of the narthex it is the west front of the nave.
  L.shell(m, 'west-wall', { end: 1600 }, (g) => {
    L.face(g, 'w', ZWo, -OUT + 0.02, OUT - 0.02, (l) => {
      const c = l / 2, doors = DOORS.map(([x, w, h]) => ({ x: c + x, y: 0, w, h })), t = ZWo - ZW
      const up = [...[-5.2, 0, 5.2].map((d) => ({ x: c + d, y: G, w: 3.6, h: 2.6, arch: 1 })), ...[-14, 14].map((d) => ({ x: c + d, y: G, w: 2.2, h: 3, arch: 1 }))]
      g.use(...INNER)
      L.facade(m, g, { len: l, y: 0, h: G, t, openings: doors, mats: { front: INNER, back: INNER, reveal: STONE } })
      L.facade(m, g, { len: l, y: G, h: HU - G, t, openings: up, mats: { front: INNER, back: INNER, reveal: STONE } })
      g.use(...MASON)
      const wins = [[0, 1.9, 5.2], [-3.1, 1.7, 4.2], [3.1, 1.7, 4.2], [-6.1, 1.5, 2.9], [6.1, 1.5, 2.9]].map(([d, w, h]) => win(c + d, 13.4, w, h))
      L.facade(m, g, { len: l, y: HU, h: 0, t, topline: gable(l), mats: { back: GOLD, reveal: STONE }, bays: [{ x: c, w: 15.6, y: 12.95, h: 0.1, steps: 2, windows: wins }] })
      const q = g.solid
      g.solid = false
      if (g.level !== 2) {
        g.use(M.marble, 0xd9cfbd).sweep(P.prof('string', 0.3, 0.26), [[c - N - ND, 0], [c + N + ND, 0]], { y: HEAD - 0.4, caps: false })
        g.at(c, HEAD + 1.4, 0.03, 0, () => { g.use(M.brick, 0xf2dccb).arch(0, 0, 0, 0.75, 0.24, 0.08, { seg: 28, sweep: PI * 2 }); g.at(0, -0.62, 0.02, () => P.cross(g, 1.24, { mat: M.brick, tint: 0xe9c9b4, t: 0.06 })) })
      }
      g.solid = q
      if (!g.level) {
        for (const o of doors) g.at(o.x, 0, 0, () => { L.doorframe(g, o.w, o.h, { depth: t, f: o.w > 2.4 ? 0.4 : 0.32 }); g.at(0, 0, -0.6, () => P.doors(g, o.w, o.h, { open: 1.4, tint: 0xb99468, panels: 5 })) })
        for (const o of up.slice(0, 3)) { g.at(o.x, G, -0.6, () => P.parapet(g, 3.7, { h: 1, every: 3.7 })); for (const z of [0, -t]) L.ringArch(g.use(M.marble, 0xf2ebdd), o.x, o.y + o.h, z + (z ? -0.03 : 0.03), o.w / 2 - 0.01, 0.2, 0.06, 20) }
      }
    })
  })
  // Front of the narthex over the great stairs.
  L.shell(m, 'front', { end: 1600 }, (g) => L.face(g, 'w', ZF, -OUT, OUT, (l) => {
    const c = l / 2, doors = FRONT.map(([x, w, h]) => ({ x: c + x, y: 0, w, h })), far = [9.2, 13.1, 17, 21.4], ys = [-1, 1]
    g.use(...MASON)
    L.facade(m, g, { len: l, y: 0, h: G, t: ZF - ZN, openings: doors, mats: { back: INNER, reveal: INNER }, bays: ys.flatMap((s) => far.map((d) => ({ x: c + s * d, w: 2.7, y: 0.5, h: 3.0, steps: 2, windows: [win(c + s * d, 1.75, 1.5, 1.7)] }))) })
    g.use(...MASON)
    L.facade(m, g, { len: l, y: G, h: EAVE - G, t: ZF - ZN, mats: { back: INNER, reveal: INNER }, bays: [-21.4, -17, -13.1, -9.2, -4.9, 0, 4.9, 9.2, 13.1, 17, 21.4].map((d) => ({ x: c + d, w: 2.9, y: G + 0.5, h: 2.75, steps: 2, windows: [win(c + d, G + 1.2, 1.6, 2.0)] })) })
    if (!g.level) for (const o of doors) g.at(o.x, 0, 0, () => { L.doorframe(g, o.w, o.h, { depth: ZF - ZN, f: o.w > 2.4 ? 0.44 : 0.34 }); g.at(0, 0, -0.62, () => P.doors(g, o.w, o.h, { open: 1.42, tint: 0xb99468, panels: 5 })) })
    const q = g.solid
    g.solid = false
    g.use(M.marble, 0xd9cfbd).sweep(g.level === 2 ? [[0, 0], [0.2, 0.16], [0.2, 0.28]] : P.prof('string', 0.28, 0.24), [[0, 0], [l, 0]], { y: G - 0.12, caps: false })
    L.eaves(m, g, [[0, 0], [l, 0]], EAVE - 0.4, { rows: 2 })
    for (const d of [-24.6, -11.15, -7.25, 7.25, 11.15, 24.6]) buttress2(g, c + d)
    g.solid = q
  }))
}
const buttress2 = (g, x) => { g.use(...MASON).box(x, 0, 0.2, 0.9, 9.6, 0.4, { bevel: g.level === 2 ? 0 : 0.02, skip: 'bottom back' }); g.use(M.limestone, 0xd9ccb4).quad([x - 0.5, 9.6, 0.45], [x + 0.5, 9.6, 0.45], [x + 0.5, 10.1, 0], [x - 0.5, 10.1, 0]) }

function east(m) {
  L.shell(m, 'east-wall', { end: 1600 }, (g) => L.face(g, 'e', ZEo, -OUT + 0.02, OUT - 0.02, (l) => {
    const c = l / 2, side = [13, 21.2].flatMap((d) => [c - d, c + d]), { r, h } = APSE
    g.use(...MASON)
    L.facade(m, g, { len: l, y: 0, h: 0, t: ZE - ZEo, topline: gable(l), openings: [{ x: c, y: 0, w: 2 * r, h, arch: 1 }], mats: { back: INNER, reveal: STONE }, seg: 32,
      bays: [...side.flatMap((x) => [{ x, w: 2.7, y: 0.5, h: 3.0, windows: [win(x, 1.75, 1.6, 1.7)] }, { x, w: 2.7, y: G + 0.5, h: 2.85, windows: [win(x, G + 1.25, 1.6, 2.0)] }]), { x: c, w: 7.4, y: 19.3, h: 0.05, steps: 0, windows: [-2.3, 0, 2.3].map((d) => win(c + d, 19.4, 1.4, d ? 1.4 : 2.1)) }] })
    const q = g.solid
    g.solid = false
    g.use(M.marble, 0xd9cfbd)
    for (const [a, b] of [[0, c - r - 1.4], [c + r + 1.4, l]]) { g.sweep(g.level === 2 ? [[0, 0], [0.2, 0.16], [0.2, 0.28]] : P.prof('string', 0.28, 0.24), [[a, 0], [b, 0]], { y: G - 0.12, caps: false }); L.eaves(m, g, [[a, 0], [b, 0]], EAVE - 0.4, { rows: 2 }) }
    for (const d of [-24.6, -17.1, -8.9, 8.9, 17.1, 24.6]) buttress(g, c + d, 1.1, abs(d) < 10 ? 10.4 : 9.2)
    g.solid = q
  }))
  // Gold on the wall over the apse, which the wall itself carries as plaster.
  m.part('east-gold', { interior: true }, (g) => {
    const { r, h } = APSE, z = ZE + 0.006, y0 = HU + 1.4, list = [-2.3, 0, 2.3].map((d) => win(d, 19.4, 1.4, d ? 1.4 : 2.1))
    const arcs = [[-r, y0], ...Array.from({ length: 33 }, (_, i) => [-r * cos((i / 32) * PI), h + r * sin((i / 32) * PI)]), [r, y0]]
    const hole = (o) => [[o.x - o.w / 2, o.y], [o.x + o.w / 2, o.y], ...Array.from({ length: 13 }, (_, i) => [o.x + (o.w / 2) * cos((i / 12) * PI), o.y + o.h + (o.w / 2) * sin((i / 12) * PI)])]
    g.use(...GOLD).shape([[-N, y0], ...arcs, [N, y0], [N, CEIL], [-N, CEIL]], list.map(hole), (a, b) => [a, b, z])
    L.carvedCornice(g, [[-N, ZE], [N, ZE]], CEIL - 0.42, 0.42, { out: 0.5, caps: false })
    const c = new A.Painter(g, { map: (u, v) => [u, v, ZE + 0.012], lift: 0.008 })
    for (const s of [-1, 1]) c.at(s * 5.7, 19.1, 2.7, () => A.steppedCross(c, { steps: false, fill: 0x2f4f78 }))
  })
  // The same on the west side, seen when leaving.
  m.part('west-inside', { interior: true }, (g) => g.at(0, 0, ZW - 0.004, PI, () => {
    const c = new A.Painter(g, { lift: 0.01 })
    c.at(-N, 0, 1, () => { A.border(c, 2 * N, HU + 0.55, 0.5, 'scroll'); A.border(c, 2 * N, 20.7, 0.4, 'jewels') })
    for (const s of [-1, 0, 1]) c.at(s * 4.6, 21.2, 1.5, () => A.steppedCross(c, { steps: false, fill: 0x2f4f78 }))
    for (const [y, h] of [[HU - 0.45, 0.45], [G - 0.5, 0.45], [CEIL - 0.42, 0.42]]) L.carvedCornice(g, [[-N, 0], [N, 0]], y, h, { out: h * 0.85, caps: false })
    const holes = DOORS.map(([x, w, h]) => ({ x0: 9 - x - w / 2 - 0.42, x1: 9 - x + w / 2 + 0.42, y0: 0, y1: h + 0.85 }))
    g.at(-N, 0, 0, () => {
      L.revet(g, 2 * N, 0, G - 0.5, holes, { seed: 12, rows: [{ h: 1.9, w: 0.95, mats: [M.verde] }, { h: 0.3, w: 1.4, mats: [M.porphyry] }, { h: 3, w: 0.95, mats: [M.proconnesian] }] })
      L.revet(g, 2 * N, G, HU - 0.45, [-5.2, 0, 5.2].map((x) => ({ x0: 9 + x - 2.05, x1: 9 + x + 2.05, y0: G, y1: G + 4.65 })), { seed: 14, plinth: 0.1, rows: [{ h: 2.2, w: 0.8, mats: [M.proconnesian] }, { h: 0.3, w: 1.4, mats: [M.porphyry] }, { h: 3, w: 0.8, mats: [M.verde] }] })
    })
  }))
}

/** Vaults, columns, floors and marble of aisles and galleries, the same on both floors. */
function rooms(m) {
  const SHAFT = [M.verde, M.proconnesian, M.rosso]
  SHAFT.forEach((shaft, i) => L.column(m, `aisle-${i}`, { h: SPR, r: 0.29, shaft, kind: i === 1 ? 'basket' : 'polyeuktos', impost: 0.3, cap: 0.66, interior: true }))
  const VAULT = [GOLD, [M.mosaic, 0xdccaa2], [M.mosaic, 0xb9c4b4]], kinds = Object.fromEntries(['E', 'S', 'A', 'Z'].map((k) => [k, K.aisle(m, k, VAULT)]))
  L.hangingLamp(m, 'glass-lamp', 1.3)
  m.part('aisle-vaults', { interior: true }, (g) => {
    for (const s of [-1, 1]) for (const y of [0, G]) BAYS.forEach((z, i) => {
      g.at(0, y, z, s > 0 ? 0 : PI, () => {
        put(m, g, kinds[KINDS[s > 0 ? i : 6 - i]])
        L.hangRing(m, g, 21.7, 3.0, 0, { r: 0.42, n: 8, drop: SPR + RISE - 3.0 }); L.lampAt(m, g, 21.7, 3.0, 0, 4)
        if (KINDS[i] === 'S') { L.hangRing(m, g, 14.6, 3.0, 0, { r: 0.42, n: 8, drop: SPR + RISE - 3.0 }); L.lampAt(m, g, 14.6, 3.0, 0, 4) }
      })
      if (i) put(m, g, `aisle-${(i + (y ? 1 : 0)) % 3}`, s * CX, y, z + B / 2)
    })
  })
  m.part('aisle-responds', { interior: true, solid: true }, (g) => {
    for (const s of [-1, 1]) for (const y of [0, G]) {
      g.use(M.proconnesian, 0xe6ddcd)
      for (const z of [ZW - 0.16, ZE + 0.16]) g.box(s * CX, y, z, 0.62, SPR, 0.34, { bevel: 0.01 })
      for (const z of BAYS.slice(1).map((q) => q + B / 2)) { g.box(s * (IN - 0.11), y, z, 0.26, SPR, 0.62, { bevel: 0.01 }); const e = edge(z) + 0.1; g.box(s * e, y, z, 0.3, SPR, 0.62, { bevel: 0.01 }) }
    }
  })
  m.part('aisle-marble', { interior: true }, (g) => {
    // Outer walls: slabs up to the sills, a cornice; here and there plaster where they fell.
    const r = random(21), len = ZW - ZE
    for (const s of [-1, 1]) for (const y of [0, G]) {
      g.at(s * IN, 0, s > 0 ? ZE : ZW, (-s * PI) / 2, () => {
        const h = y ? 1.2 : 1.68, gone = Array.from({ length: 3 }, () => { const x = r.range(3, len - 5); return { x0: x, x1: x + r.range(0.9, 2), y0: y + 0.28, y1: y + h } })
        L.revet(g, len, y, y + h, gone, { seed: 31 + s + y, rows: [{ h: h - 0.28 - 0.24, w: 0.98, mats: [M.proconnesian] }, { h: 0.24, w: 1.5, mats: [y ? M.verde : M.porphyry] }] })
        for (const o of gone) g.use(M.plaster, 0xd3c1a2).quad([o.x0, o.y0, 0.006], [o.x1, o.y0, 0.006], [o.x1, o.y1, 0.006], [o.x0, o.y1, 0.006])
        L.carvedCornice(g, [[0, 0.02], [len, 0.02]], y + h, 0.13, { caps: false })
      })
      // Painted frames round the windows, a cross in a wreath between each pair: the plain dress of a later repair.
      g.at(s * IN, 0, 0, (-s * PI) / 2, () => {
        const c = new A.Painter(g, { mat: M.fresco, gold: 0xc79a4a, lift: 0.006 }), sill = y ? G + 1.25 : 1.75, top = y ? G + 3.3 : 3.45
        for (const z of BAYS) {
          c.z = 0.006
          for (const d of [-1.55, 1.55]) { const X = s * z + d, line = (q, w, t) => c.line([[X - q, sill - 0.02], [X - q, top], ...Array.from({ length: 11 }, (_, k) => [X - q * cos(((k + 1) / 12) * PI), top + q * sin(((k + 1) / 12) * PI)]), [X + q, top], [X + q, sill - 0.02]], w, t); line(0.95, 0.13, 0x9c4632); line(1.06, 0.035, 0x3f5a6b) }
          c.at(s * z, sill + 0.95, 1, () => { c.oval(0, 0, 0.4, 0.4, 0x55703f, { n: 28 }).oval(0, 0, 0.32, 0.32, 0xeadfc6, { n: 28 }); c.at(0, -0.29, 0.5, () => A.steppedCross(c, { steps: false, fill: 0x9c4632, outline: null })) })
        }
      })
      for (const [z, f] of [[ZE, 0], [ZW, PI]]) g.at(0, 0, z, f, () => { const a = f ? -s : s, x0 = a > 0 ? N + ND : -IN, d = DOORS.filter(([x]) => abs(x) > N).map(([x, w]) => ({ x0: abs(x) - w / 2 - 0.35, x1: abs(x) + w / 2 + 0.35 })), q = f ? (y ? [{ x0: 12.8, x1: 15.2 }] : d.slice(0, 1)) : []; g.at(x0, 0, 0, () => L.revet(g, IN - N - ND, y, y + 1.2, q.map((o) => ({ x0: a > 0 ? o.x0 - N - ND : IN - o.x1, x1: a > 0 ? o.x1 - N - ND : IN - o.x0, y0: y, y1: y + 1.2 })), { seed: 50 + s + y, rows: [{ h: 0.68, w: 0.98, mats: [M.proconnesian] }, { h: 0.24, w: 1.5, mats: [M.verde] }] })) })
    }
  })
  // Floors. The galleries reach through the arches to the edge over the nave.
  const cut = [...new Set([ZW, ZE, ...EXZ.flatMap((z) => Array.from({ length: 17 }, (_, i) => z + 4.1 * sin(((i - 8) / 16) * PI)))])].sort((a, b) => b - a)
  m.part('gallery-floor', { interior: true, solid: true }, (g) => {
    for (const s of [-1, 1]) for (let i = 1; i < cut.length; i++) {
      const [z1, z0] = [cut[i - 1], cut[i]], a = edge(z1 - 1e-4, false) + 0.03, b = edge(z0 + 1e-4, false) + 0.03
      g.use(M.marblefloor, 0xd9cfbd)
      s > 0 ? g.quad([a, G, z1], [IN, G, z1], [IN, G, z0], [b, G, z0]) : g.quad([-IN, G, z1], [-a, G, z1], [-b, G, z0], [-IN, G, z0])
    }
    g.use(M.marblefloor, 0xd9cfbd).quad([-XS, G, ZN], [XS, G, ZN], [XS, G, ZW], [-XS, G, ZW])
  })
  m.part('aisle-floor', { interior: true }, (g) => {
    for (const s of [-1, 1]) {
      const a = s > 0 ? N + ND : -CX + 0.45, b = s > 0 ? CX - 0.45 : -N - ND
      L.slabFloor(g, a, ZE, b, ZW, 0.002, { a: 1.7, b: 1.0, tint: 0xd8cebc, vary: 0.2 })
      L.slabFloor(g, s > 0 ? CX + 0.45 : -IN, ZE, s > 0 ? IN : -CX - 0.45, ZW, 0.002, { a: 1.7, b: 1.0, tint: 0xd8cebc, vary: 0.2 })
      g.use(M.verde, 0xe6e6de).quad([s * CX - 0.44, 0.003, ZW], [s * CX + 0.44, 0.003, ZW], [s * CX + 0.44, 0.003, ZE], [s * CX - 0.44, 0.003, ZE])
      for (const i of [2, 4]) { const x = 14.4; L.opusField(g, s * x - 2.1, BAYS[i] - 2.1, s * x + 2.1, BAYS[i] + 2.1, 0.006) }
    }
    L.slabFloor(g, -XS, ZWo, XS, ZN, 0.002, { a: 1.9, b: 1.05, tint: 0xd8cebc, vary: 0.2 })
    L.opusField(g, -2, 18.95, 2, 22.45, 0.006, { roundel: true })
  })
  m.part('floor-collider', {}, (g) => g.collider(() => { g.quad([-IN, 0, ZF + 0.02], [IN, 0, ZF + 0.02], [IN, 0, ZW - 0.02], [-IN, 0, ZW - 0.02]); for (const s of [-1, 1]) g.quad([s > 0 ? N : -IN, 0, ZW], [s > 0 ? IN : -N, 0, ZW], [s > 0 ? IN : -N, 0, ZE], [s > 0 ? N : -IN, 0, ZE]) }))
  narthex(m, VAULT)
}

function narthex(m, VAULT) {
  const n = 7, d = (2 * XS) / n, w = ZN - ZWo, name = L.piece(m, 'narthex-bay', { interior: true, far: 30, plain: 130, solid: false }, (g) => {
    const k = g.level ? 6 : 12, y = (X, Z) => K.rise(X, Z)
    g.use(...GOLD).surf(k, k, (u, v) => [lerp(-d / 2, d / 2, u), y(2 * u - 1, 2 * v - 1), lerp(-w / 2, w / 2, v)])
    g.at(-d / 2, 0, 0, PI / 2, () => K.rib(g, w, VAULT[2], k))
  })
  m.part('narthex-vaults', { interior: true }, (g) => {
    for (const y of [0, G]) for (let i = 0; i < n; i++) {
      put(m, g, name, -XS + (i + 0.5) * d, y, (ZWo + ZN) / 2)
      if (i % 2) { L.hangRing(m, g, -XS + (i + 0.5) * d, y + 3.1, (ZWo + ZN) / 2, { r: 0.45, n: 8, drop: SPR + RISE - 3.1 }); L.lampAt(m, g, -XS + (i + 0.5) * d, y + 3.1, (ZWo + ZN) / 2, 6) }
      for (const z of [ZWo + 0.1, ZN - 0.1]) if (i) g.collidable(() => g.use(M.proconnesian, 0xe6ddcd).box(-XS + i * d, y, z, 0.6, SPR, 0.24, { bevel: 0.01 }))
    }
    // Marble slabs with holes for the doors.
    const row = [{ h: 1.7, w: 0.95, mats: [M.verde] }, { h: 0.25, w: 1.4, mats: [M.porphyry] }, { h: 1.2, w: 0.95, mats: [M.proconnesian] }]
    const hole = (list, l, flip) => list.map(([x, dw, dh]) => ({ x0: l / 2 + (flip ? -x : x) - dw / 2 - 0.4, x1: l / 2 + (flip ? -x : x) + dw / 2 + 0.4, y0: 0, y1: dh + 0.8 }))
    g.at(-XS, 0, ZWo, 0, () => L.revet(g, 2 * XS, 0, 3.4, hole(DOORS, 2 * XS), { seed: 71, rows: row }))
    g.at(XS, 0, ZN, PI, () => L.revet(g, 2 * XS, 0, 3.4, [...hole(FRONT, 2 * XS, true), ...[-1, 1].flatMap((s) => [9.2, 13.1, 17].map((x) => ({ x0: XS + s * x - 0.8, x1: XS + s * x + 0.8, y0: 1.7, y1: 4.2 })))], { seed: 72, rows: row }))
    // The baptism of Constantine: the poem says that it was painted over the entrance.
    g.at(-XS + 0.012, 0, 21.4, PI / 2, () => baptism(new A.Painter(g, { lift: 0.01 })))
  })
}
/** Pope Silvester and two servants round a font with the emperor in it. */
function baptism(c) {
  c.rect(-1.35, 1.15, 2.7, 3.1, 'gold').rect(-1.35, 1.15, 2.7, 0.5, 0x5f7a3c)
  c.line([[-1.35, 1.15], [1.35, 1.15], [1.35, 4.25], [-1.35, 4.25]], 0.1, 0x8c2f26, { closed: true })
  c.poly([[-1.2, 2.2], [-1.2, 3.6], [-0.95, 3.95], [-0.7, 3.6], [-0.7, 2.2]], 0x9db0bb).poly([[0.75, 2.2], [0.75, 3.5], [1.0, 3.8], [1.25, 3.5], [1.25, 2.2]], 0xc7a98a)
  c.at(0.02, 1.75, 1.75, () => A.saint(c, { kind: 'emperor', beard: 'short', ground: 0 }))
  c.at(-0.82, 1.4, 2.1, () => A.saint(c, { kind: 'bishop', age: 0.9, beard: 'round', ground: 0, mantle: 0xe9e0cc }))
  c.at(0.85, 1.4, 1.95, () => A.saint(c, { kind: 'apostle', beard: 'none', halo: null, ground: 0, book: false, tunic: 0xe6dcc4, mantle: 0xa8583c }))
  c.poly([[-0.5, 2.3], [0.5, 2.3], [0.42, 1.95], [0.4, 1.5], [0.5, 1.36], [-0.5, 1.36], [-0.4, 1.5], [-0.42, 1.95]], 0xb7a5a0)
  c.poly([[-0.46, 2.3], [0.46, 2.3], [0.44, 2.18], [-0.44, 2.18]], 0x4c7f9e)
  for (const x of [-0.25, 0, 0.25]) c.at(x, 1.55, 0.42, () => A.steppedCross(c, { steps: false }))
}

/** Stairs to the galleries at both ends of the narthex. */
function stairs(m) {
  L.hangingLamp(m, 'glass-lamp', 1.3)
  L.shell(m, 'stairs', { far: 90, end: 91 }, (g) => {
    if (g.level === 2) return
    for (const s of [-1, 1]) {
      const w = 1.24, x0 = s * (XS + 0.3 + w / 2 + 0.05), x1 = s * (IN - w / 2 - 0.03), z0 = ZWo + w / 2 + 0.03, z1 = ZN - w / 2 - 0.03
      L.wellStair(g, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], w, 0, G, [14, 5, 14], { m, tint: 0xcfc5b4, wall: M.plaster, lamp: 7 })
      // Partition with the door below and the exit to the gallery above.
      g.at(s * XS, 0, s > 0 ? ZN : ZWo, (s * PI) / 2, () => { // front (+Z) towards the stairs
        const X = (z) => (s > 0 ? ZN - z : z - ZWo), o = [{ x: X(z0), y: 0, w: 1.05, h: 2.3, arch: 1 }], u = [{ x: X(z1), y: G, w: 1.05, h: 2.2, arch: 1 }]
        g.at(0, 0, 0.3, () => { g.use(...INNER).wall(ZN - ZWo, 0, G - 0.02, 0.3, o, { mats: { front: INNER, back: INNER } }).wall(ZN - ZWo, G - 0.02, HU - G, 0.3, u.map((q) => ({ ...q, y: G - 0.02 })), { mats: { front: INNER, back: INNER } }) })
      })
      const [a, b] = s > 0 ? [XS, IN] : [-IN, -XS]
      g.use(...INNER).quad([a, 11.1, ZWo], [b, 11.1, ZWo], [b, 11.1, ZN], [a, 11.1, ZN])
      g.use(M.paving, 0xd9ccb6).quad([a, 0.004, ZN], [b, 0.004, ZN], [b, 0.004, ZWo], [a, 0.004, ZWo])
    }
  })
}
void [BRICK, LEAD, YC, min]
