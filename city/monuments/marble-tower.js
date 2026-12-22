// The Marble Tower at the south end of the land walls, standing in the sea on its own mole. +Z looks out over the Marmara.
// Sources: U. Peschlow, Die befestigte Residenz an der Mermerkule, JÖB 45 (1995) 257–294; B. Meyer-Plath & A. M. Schneider (1943) 77.
// Known: place, plan (about 13 × 11 m with a lower wing towards the wall), four storeys, facing of reused marble blocks.
// Disputed: its date. The surviving masonry has been dated from the tenth to the fifteenth century; shown here is a plain
// sea tower of the time of Basil II. Conjecture: windows, battlements, mole and landing.
import { M } from '../kit/materials.js'
import { PI, max, random } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { GREY, blocks, merlon } from './walls/marble.js'
import { RING, bandRows, face, outline, reveal, weather } from './walls/masonry.js'
import { riprap } from './walls/shore.js'
import { ground } from './walls/place.js'

const A = { x0: -6.5, x1: 6.5, z0: -3, z1: 8, mid: 12.4, top: 20.6 }, B = { x0: -8, x1: 8, z0: -8.2, z1: -3, mid: 6, top: 11.6 }
const sides = ({ x0, x1, z0, z1 }) => [
  { at: [x0, z1], yaw: 0, len: x1 - x0 }, { at: [x1, z1], yaw: PI / 2, len: z1 - z0 }, { at: [x1, z0], yaw: PI, len: x1 - x0 }, { at: [x0, z0], yaw: -PI / 2, len: z1 - z0 },
]
const window = (x, y, w = 1.05, h = 1.7) => ({ x, y, w, h, arch: w > 0.6 ? 1 : 0 })

function block(g, box, L, seed, windows) {
  sides(box).forEach((s, i) => g.at(s.at[0], 0, s.at[1], s.yaw, () => {
    const low = windows(s, i).filter((o) => o.y < box.mid), high = windows(s, i).filter((o) => o.y >= box.mid)
    blocks(g, s.len, -3.6, box.mid, { L, holes: L > 1 ? [] : low, seed: seed + i, ch: [0.55, 0.95], bw: [0.9, 2.3], tints: GREY, foot: -0.4, soil: 1.4 })
    const rows = bandRows(box.mid + 0.3, box.top, { top: box.top, first: 1.1, stone: 1.9, courses: 3, tint: 0xe6dece })
    face(g, { x0: 0, x1: s.len, rows, holes: L > 1 ? [] : high, cols: L ? 40 : 2.4, ledge: !L, tone: L < 2 ? weather({ foot: -8, top: box.top, seed: seed + i }) : null, arcs: L ? 5 : 12 })
    g.use(M.marble, 0xded6c8)
    if (L < 2) for (const [y, h] of [[box.mid, 0.3], [box.top - 0.25, 0.3]]) g.at(0, y, 0, 0, () => g.sweep(P.prof('string', h, 0.2), [[-0.2, 0], [s.len + 0.2, 0]]))
    else g.box(s.len / 2, box.mid, 0.02, s.len, 0.3, 0.2)
    // Column drums built into the lower courses
    if (!L) { const r = random(seed + i); for (let k = 0; k < s.len / 2.2; k++) if (r.chance(0.6)) g.use(M.marble, r.pick([0xc9c0b0, 0xd8d0c2]), 0.9).at((k + 0.6) * 2.2, 1.6 + r.int(3) * 1.4, 0, 0, () => g.cyl(0, 0, 0, r.range(0.28, 0.4), 0.05, { seg: 20 }), { pitch: PI / 2 }) }
    for (const o of L < 2 ? [...low, ...high] : []) {
      g.use(M.marble, 0xdfd7c9, 0.95, 0.55)
      reveal(g, o, 1.1, { ground: -99, seg: L ? 5 : 12 })
      g.use(M.limestone, 0x14110e, 1, 0.08).shape(outline(o, L ? 5 : 12), [], (a, b) => [a, b, -1.1])
      if (L) continue
      if (o.w > 0.6) {
        g.use(M.brick, 0xeeddcd).arch(o.x, o.y + o.h, RING, o.w / 2, 0.36, 0.045, { seg: 14 })
        g.use(M.marble, 0xe6dfd2).box(o.x, o.y - 0.16, 0, o.w + 0.5, 0.16, 0.36, { bevel: 0.02 })
        g.use(M.iron, 0x5b4a3e)
        for (const k of [-0.3, 0, 0.3]) g.box(o.x + k, o.y, -0.5, 0.035, o.h + 0.45, 0.035)
        for (const k of [0.5, 1.1, 1.65]) g.box(o.x, o.y + k, -0.5, o.w, 0.04, 0.03)
      }
    }
    // Battlements
    const n = Math.round(s.len / 2.1), w = s.len / n
    g.use(M.marble, 0xc3b9a6).box(s.len / 2, box.top, -0.32, s.len, 0.95, 0.64, { bevel: L ? 0 : 0.02, skip: 'bottom' })
    for (let k = 0; k < n; k++) merlon(g, (k + 0.5) * w, box.top + 0.95, -0.32, 1.3, 0.95, 0.64, L, 0xc3b9a6)
  }))
  g.use(M.paving, 0xd4cab9).quad([box.x0, box.top + 0.02, box.z1], [box.x1, box.top + 0.02, box.z1], [box.x1, box.top + 0.02, box.z0], [box.x0, box.top + 0.02, box.z0])
}

export default function build(m, site) {
  const all = (L) => (g) => {
    block(g, A, L, 11, ({ len }, i) => {
      if (i === 2) return [window(len / 2 - 2.4, 14.6), window(len / 2 + 2.4, 14.6)]
      const u = [len / 2 - 2.6, len / 2 + 2.6]
      return [...u.map((x) => window(x, 13.6)), ...u.map((x) => window(x, 17, 0.9, 1.5)), ...u.map((x) => window(x, 7.4, 0.42, 1.4)), window(len / 2, 3.2, 0.42, 1.4)]
    })
    block(g, B, L, 31, ({ len }, i) => (i === 2 || i === 0 ? [] : [window(len / 2, 7.6, 0.9, 1.4), window(len / 2, 4, 0.4, 1.3)]))
    // Mole round the foot, a step down to the water in front.
    g.use(M.marble, 0xcfc6b6)
    const pave = (x0, x1, z0, z1, y) => { g.use(M.paving, 0xd6ccbb).quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]) }
    pave(-10.5, 10.5, -7, 13.5, 0.12)
    sides({ x0: -10.5, x1: 10.5, z0: -7, z1: 13.5 }).forEach((s, i) => i === 2 || g.at(s.at[0], 0, s.at[1], s.yaw, () => blocks(g, s.len, -5.5, 0.12, { L, seed: 60 + i, ch: [0.6, 0.8], tints: GREY, foot: -2.2, soil: 2 })))
    if (L < 2) for (let k = 0; k < 9; k++) g.use(M.marble, 0xc6bdad, 1 - k * 0.05).box(7.4, -0.14 - k * 0.26, 13.6 + k * 0.32, 3.4, 0.26, 0.9, { bevel: L ? 0 : 0.02 })
  }
  m.part('tower-near', { far: 90 }, all(0))
  m.part('tower-mid', { near: 90, far: 420 }, all(1))
  m.part('tower-far', { near: 420 }, all(2))
  // Gate to the wing, on the side of the land walls.
  m.part('door', { far: 160 }, (g) => g.at(B.x0 - 0.02, 0.12, -5.4, -PI / 2, () => {
    g.use(M.marble, 0xe6dfd2).box(-0.95, 0, 0.05, 0.3, 2.3, 0.3, { bevel: 0.02 }).box(0.95, 0, 0.05, 0.3, 2.3, 0.3, { bevel: 0.02 }).box(0, 2.3, 0.06, 2.5, 0.4, 0.34, { bevel: 0.02 })
    P.doors(g, 1.6, 2.3, { open: 0, mat: M.planks, tint: 0x9a8062 })
    g.at(0, 3.0, 0.02, 0, () => P.cross(g, 0.8, { mat: M.marble, tint: 0xe9e2d5, t: 0.08 }))
  }))
  riprap(m)
  const H = ground(), c = Math.cos(site.yaw), n = Math.sin(site.yaw), rnd = random(5)
  for (const [x, z, a] of [[-8, 15.5, 0], [-2.4, 15.6, 0], [13, 9, PI / 2], [13, 3.4, PI / 2], [13, -2, PI / 2], [-13, 9.5, -PI / 2], [-13, 4, -PI / 2], [-13, -1.5, -PI / 2]]) m.instance('riprap' + rnd.int(3), x, max(-1.75, H(site.x + x * c + z * n, site.z - x * n + z * c) - site.y + 0.15), z, a)
  m.collide((g) => {
    const b = (q, y0, y1) => g.box((q.x0 + q.x1) / 2, y0, (q.z0 + q.z1) / 2, q.x1 - q.x0, y1 - y0, q.z1 - q.z0)
    b(A, -4, A.top + 1.9)
    b(B, -4, B.top + 1.9)
    b({ x0: -10.5, x1: 10.5, z0: -7, z1: 13.5 }, -4, 0.12)
    for (let k = 0; k < 9; k++) g.box(7.4, -0.14 - k * 0.26 - 1, 13.6 + k * 0.32, 3.4, 1.26, 0.9)
  })
  m.stop('marble-tower', { title: 'Marble Tower', x: -9.4, y: 0.15, z: 12.4, yaw: 0.62, pitch: 0.3, note: 'The hinge between the land walls and the sea walls. The tower is faced with marble taken from older buildings. Whether the surviving structure is as old as Basil II is disputed.' })
  m.zone('Marble Tower', [[-16, -9], [16, -9], [16, 22], [-16, 22]])
}
