// The vaulted gallery under the east side, the passage from the track and a stair up to the middle walk.
// Frame of the east side: X = 153.5 − z runs north, +Z outwards. Used for stalls, stores and as a covered street.
import { M } from '../../kit/materials.js'
import { PI, cos, lerp, random, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { S } from './cavea.js'
import { OLD, STONE, vary } from './stone.js'

const L = S.bay
export const G = { first: 23, last: 42, gate: 30, stair: 33, slot: 35, entries: [26, 40], in: 53.2, out: 60.55, spring: 6.2, rise: 2.6 }
export const eastX = (x) => S.z1 - x // bay coordinate → world z
const mid = (G.in + G.out) / 2, span = (G.out - G.in) / 2
export const east = (g, fn) => g.at(0, 0, S.z1, PI / 2, fn)
const door = { x: L / 2, y: 0, w: 1.7, h: 1.45, arch: 1 }

function bay(kind, seed, level, given = null, t = 0.6) {
  return (g) => {
    const r = random(seed), seg = level ? 10 : 22
    g.use(kind === 2 ? M.brick : M.plasterWorn, vary(r, kind === 2 ? 0xe8d8c8 : 0xe4d8c4, 0.05))
    g.surf(seg, 2, (u, v) => { const a = PI * u; return [L * v, G.spring + G.rise * sin(a), mid + span * cos(a)] }, { flip: false })
    // inner wall with a stall, a store or a passage
    const o = given ?? (kind === 0 ? [{ x: L / 2, y: 0, w: 3.4, h: 2.0, arch: 0.7, back: false, depth: 1.6, mat: [M.brick, 0x8d7c6c] }] : kind === 1 ? [{ x: 2.4, y: 0, w: 1.5, h: 2.2, arch: 0, back: false, depth: 0.35, mat: [M.planks, 0x8d745a] }, { x: 5.6, y: 2.6, w: 1.0, h: 0.8, arch: 1, back: false, depth: 0.4, mat: [M.dirt, 0x2a241f] }] : [])
    walls(g, r, o, level, t)
    rib(g, r, 0, level)
    // floor: broken paving with earth trodden over it
    if (level) g.use(M.paving, 0xb7a893).quad([0, 0, G.out + 0.95], [L, 0, G.out + 0.95], [L, 0, G.in], [0, 0, G.in])
    else {
      g.use(M.dirt, 0xb5a48c).quad([0, 0, G.out + 0.95], [L, 0, G.out + 0.95], [L, 0, G.in - 1.6], [0, 0, G.in - 1.6])
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (r() < 0.6) {
        const w = L / 5, d = 1.45, x = i * w, z = G.in + 0.1 + j * d
        g.use(M.limestone, vary(r, 0xbbae9a, 0.12)).box(x + w / 2, -0.03 + r() * 0.012, z + d / 2, w - 0.05 - r() * 0.1, 0.05, d - 0.05 - r() * 0.1, { bevel: 0.015, skip: 'bottom' })
      }
      if (kind === 1) for (const [x, w] of [[2.4, 1.9]]) g.use(M.limestone, STONE).box(x, 2.2, G.in + 0.03, w, 0.28, 0.16, { bevel: 0.02 })
      if (kind === 1) for (let i = 1; i < 6; i++) g.use(M.timber, 0x9b8266).box(1.65 + (i * 1.5) / 6, 0, G.in - 0.34, 0.02, 2.2, 0.02)
      if (kind === 0) { g.use(M.timber, 0xb1967a).box(L / 2, 0.95, G.in - 0.1, 3.3, 0.12, 0.12, { bevel: 0.01 }).box(L / 2, 0.45, G.in - 0.1, 3.3, 0.1, 0.1, { bevel: 0.01 }).box(L / 2, 0, G.in - 0.1, 0.14, 1.1, 0.14, { bevel: 0.01 }); g.use(M.reed, 0xe8d8b0).quad([L / 2 - 1.6, 0.03, G.in - 0.2], [L / 2 + 1.6, 0.03, G.in - 0.2], [L / 2 + 1.6, 0.06, G.in - 1.6], [L / 2 - 1.6, 0.06, G.in - 1.6]) }
    }
  }
}
function walls(g, r, openings, level, t) {
  g.at(0, 0, G.in, 0, () => g.use(M.rubble, vary(r, 0xd8ccb8, 0.06)).wall(L, -0.1, G.spring + 0.1, t, openings, { caps: false, seg: level ? 6 : 14, mats: { reveal: [M.brick, 0xe0cdbb] } }))
  if (level) return
  g.use(M.limestone, vary(r, STONE)).box(L / 2, G.spring - 0.1, G.in + 0.05, L, 0.16, 0.24, { bevel: 0.03, skip: 'back left right' })
}
function rib(g, r, x, level) {
  g.at(x, 0, mid, PI / 2, () => g.use(M.brick, vary(r, 0xf0ddcb, 0.06)).arch(0, G.spring, 0, span - 0.36, 0.4, 0.9, { seg: level ? 10 : 22, rise: (G.rise - 0.36) / (span - 0.36) }))
  for (const [z, d] of [[G.in + 0.18, 0.36], [G.out - 0.18, 0.36]]) {
    g.use(M.brick, vary(r, 0xf0ddcb, 0.06)).box(x, 0, z, 0.9, G.spring - 0.1, d, { bevel: level ? 0 : 0.02, skip: 'bottom' })
    g.use(M.limestone, STONE).box(x, G.spring - 0.22, z, 1.06, 0.22, d + 0.14, { bevel: level ? 0 : 0.025 })
  }
}
export function gallery(m) {
  for (const k of [0, 1, 2]) m.proto('gal-bay' + k, [{ far: 32, build: bay(k, 31 + k * 9, 0) }, { far: 125, build: bay(k, 31 + k * 9, 1) }], { shadow: 1, interior: true })
  const r = random(18), special = [G.gate, G.stair, G.stair + 1, G.stair + 2]
  for (let i = G.first; i <= G.last; i++) if (!special.includes(i)) m.instance('gal-bay' + r.int(3), 0, 0, eastX(i * L), PI / 2)
  // bays with a passage or a stair door in the inner wall
  m.part('gal-special', { interior: true }, (g) => east(g, () => {
    for (const i of special) g.at(i * L, 0, 0, 0, () => bay(3, 5 + i, 0, i === G.gate ? [door] : i === G.stair ? [{ x: 3.9, y: 0, w: 1.4, h: 1.7, arch: 1 }] : [], i === G.gate ? 0.6 : 0.25)(g))
    // end walls
    for (const [x, d] of [[G.first * L, 1], [(G.last + 1) * L, -1]]) g.at(x, 0, mid, (d * PI) / 2, () => {
      g.use(M.brick, 0xe2d0be)
      const p = [[-span, -0.1], [span, -0.1]]
      for (let k = 0; k <= 18; k++) p.push([span * cos((PI * k) / 18), G.spring + G.rise * sin((PI * k) / 18)])
      g.shape(p, [], (a, b) => [a, b, 0.02])
      P.doors(g.use(M.planks), 1.8, 2.6, { open: 0.02, mat: M.planks, tint: 0xa58c70 })
      g.use(M.limestone, STONE).box(0, 2.6, 0.05, 2.5, 0.3, 0.2, { bevel: 0.02 })
      for (const s of [-1, 1]) g.box(s * 1.05, 0, 0.05, 0.28, 2.6, 0.18, { bevel: 0.02 })
    })
    passage(g), stair(g)
  }))
  // low walls between the outer piers, and steps where people go in
  m.part('gal-sills', { far: 420 }, (g) => east(g, () => {
    const q = random(90)
    for (let i = G.first; i <= G.last; i++) {
      const x = i * L + L / 2
      if (G.entries.includes(i)) { const n = i === 26 ? 4 : 3; for (let k = 0; k < n; k++) g.use(M.limestone, vary(q, STONE)).box(x, -0.18 * (k + 1) - 0.4, G.out + ((k + 0.5) * 0.95) / n, 5.4, 0.58, 0.95 / n + 0.02, { bevel: 0.02, skip: 'bottom' }) }
      else g.use(q() < 0.5 ? M.rubble : M.brick, vary(q, 0xe3d6c4)).box(x, -1.4, G.out + 0.5, 5.5, 2.35, 0.5, { bevel: 0.02, skip: 'bottom left right' }).use(M.limestone, vary(q, STONE)).box(x, 0.93, G.out + 0.5, 5.5, 0.12, 0.62, { bevel: 0.03, skip: 'left right' })
    }
  }))
  m.collide((g) => east(g, () => {
    const a = G.first * L, b = (G.last + 1) * L
    g.quad([a, 0, G.out + 0.05], [b, 0, G.out + 0.05], [b, 0, G.in - 1.7], [a, 0, G.in - 1.7])
    // inner wall
    const gate = G.gate * L + L / 2, sd = G.stair * L + 3.9
    for (const [p, q] of [[a, gate - 0.85], [gate + 0.85, sd - 0.7], [sd + 0.7, b]]) g.quad([p, 0, G.in], [q, 0, G.in], [q, 5, G.in], [p, 5, G.in])
    for (let i = G.first; i <= G.last + 1; i++) g.box(i * L, 0, G.in + 0.18, 0.9, 3, 0.36).box(i * L, -1, G.out + 0.45, 2.55, 6, 1.2).box(i * L, 0, G.out - 0.18, 0.9, 3, 0.36)
    for (let i = G.first; i <= G.last; i++) {
      const x = i * L + L / 2
      if (G.entries.includes(i)) { const h = i === 26 ? 0.72 : 0.54; g.quad([x - 2.75, -h, S.outer], [x + 2.75, -h, S.outer], [x + 2.75, 0, G.out], [x - 2.75, 0, G.out]) }
      else g.box(x, -1.4, G.out + 0.5, 5.6, 2.45, 0.5)
    }
    for (const x of [a, b]) g.quad([x, 0, G.in - 1], [x, 0, G.out + 1], [x, 4, G.out + 1], [x, 4, G.in - 1])
    // passage to the track
    g.quad([gate - 0.85, 0, G.in], [gate + 0.85, 0, G.in], [gate + 0.85, 0, S.arena - 0.2], [gate - 0.85, 0, S.arena - 0.2])
    for (const s of [-0.85, 0.85]) g.quad([gate + s, 0, S.arena], [gate + s, 0, G.in], [gate + s, 2.2, G.in], [gate + s, 2.2, S.arena])
    stairCollider(g)
  }))
}
function passage(g) {
  const x = G.gate * L + L / 2, w = 0.85, z0 = S.arena + 0.29, z1 = G.in - 0.59
  g.use(M.rubble, 0xcfc2ad)
  for (const s of [-1, 1]) g.quad(...(s < 0 ? [[x - w, 0, z1], [x - w, 0, z0], [x - w, 1.45, z0], [x - w, 1.45, z1]] : [[x + w, 0, z0], [x + w, 0, z1], [x + w, 1.45, z1], [x + w, 1.45, z0]]))
  g.use(M.brick, 0xdcc8b6).surf(14, 6, (u, v) => [x + w * cos(PI * u), 1.45 + w * sin(PI * u), lerp(z0, z1, v)], { flip: true })
  g.use(M.paving, 0xb9ab97).quad([x - w, 0.004, z1 + 0.6], [x + w, 0.004, z1 + 0.6], [x + w, 0.004, z0 - 0.35], [x - w, 0.004, z0 - 0.35])
}
// Stair behind the inner wall: 36 steps north along X, then three steps out into the mouth of the vomitorium.
const st = { x: G.stair * L, z0: 51.75, z1: 52.95, n: 36, rise: 6.9 / 36, run: 0.34, a: 5.2 }
st.b = st.a + st.n * st.run
st.end = 2 * L + L / 2 + 1.45
const mouth = 2 * L + L / 2 + 0.05
function stair(g) {
  g.at(st.x, 0, 0, 0, () => {
    const w = st.z1 - st.z0, zc = (st.z0 + st.z1) / 2, r = random(3)
    for (let i = 0; i < st.n; i++) g.use(M.limestone, vary(r, 0xcdc0ab, 0.08)).box(st.a + (i + 0.5) * st.run, i * st.rise - 0.1, zc, st.run + 0.03, st.rise + 0.1, w, { bevel: 0.014, skip: 'bottom front back right' })
    g.use(M.limestone, 0xc6b9a4).quad([2.9, 0.004, st.z1 + 0.4], [st.a, 0.004, st.z1 + 0.4], [st.a, 0.004, st.z0], [2.9, 0.004, st.z0]).quad([st.b, 6.9, st.z1], [st.end, 6.9, st.z1], [st.end, 6.9, st.z0], [st.b, 6.9, st.z0])
    for (let i = 0; i < 3; i++) g.use(M.marble, vary(r, OLD)).box((mouth + st.end) / 2, 6.9, (52.5 - i * 0.3 + S.wall) / 2, st.end - mouth, 0.2 * (i + 1), 52.5 - i * 0.3 - S.wall, { bevel: 0.014, skip: 'bottom back left right' })
    const top = [[2.9, 2.6], [st.a, 2.7], [st.b, 8.85], [mouth, 8.85]]
    g.use(M.plasterWorn, 0xd6c8b2)
    const side = [[2.9, 0], [st.a, 0], [st.b, 6.9], [mouth, 6.9], ...[...top].reverse()]
    g.shape(side, [], (a, b) => [a, b, st.z0])
    g.shape([[4.6, 0], [st.a, 0], [st.b, 6.9], [mouth, 6.9], ...[...top].reverse(), [2.9, 1.7], [3.2, 1.7], [3.4, 2.18], [3.9, 2.4], [4.4, 2.18], [4.6, 1.7]], [], (a, b) => [a, b, st.z1], true)
    g.shape([[mouth, 6.9], [st.end, 6.9], [st.end, 9.72], [mouth, 9.72]], [], (a, b) => [a, b, st.z1], true)
    g.quad([2.9, 0, st.z1], [2.9, 0, st.z0], [2.9, 2.6, st.z0], [2.9, 2.6, st.z1])
    g.quad([st.end, 6.8, st.z0 - 0.7], [st.end, 6.8, st.z1], [st.end, 9.72, st.z1], [st.end, 9.72, st.z0 - 0.7])
    g.quad([mouth, 8.85, st.z0], [mouth, 8.85, st.z1], [mouth, 9.72, st.z1], [mouth, 9.72, st.z0])
    g.quad([mouth, 6.8, st.z0], [mouth, 6.8, S.wall], [mouth, 7.6, S.wall], [mouth, 7.6, st.z0], [[0, 0], [1, 0], [1, 1], [0, 1]])
    g.use(M.brick, 0xd8c4b2)
    for (let i = 0; i < 3; i++) { const [p, q] = [top[i], top[i + 1]]; g.quad([p[0], p[1], st.z0], [q[0], q[1], st.z0], [q[0], q[1], st.z1], [p[0], p[1], st.z1]) }
  })
}
function stairCollider(g) {
  g.at(st.x, 0, 0, 0, () => {
    g.quad([2.9, 0, G.in + 0.1], [st.a, 0, G.in + 0.1], [st.a, 0, st.z0], [2.9, 0, st.z0])
    g.quad([st.a - 0.2, 0, st.z1], [st.b - 0.2, 6.9, st.z1], [st.b - 0.2, 6.9, st.z0], [st.a - 0.2, 0, st.z0])
    g.quad([st.b - 0.2, 6.9, st.z1], [st.end, 6.9, st.z1], [st.end, 6.9, st.z0], [st.b - 0.2, 6.9, st.z0])
    g.quad([mouth, 6.9, 52.55], [st.end, 6.9, 52.55], [st.end, 7.5, 51.75], [mouth, 7.5, 51.75]).quad([mouth, 7.5, 51.75], [st.end, 7.5, 51.75], [st.end, 7.5, S.wall - 0.1], [mouth, 7.5, S.wall - 0.1])
    const up = (x0, y0, x1, y1, z, h = 2.4) => g.quad([x0, y0, z], [x1, y1, z], [x1, y1 + h, z], [x0, y0 + h, z])
    up(2.9, 0, st.a, 0, st.z0), up(st.a, 0, st.b, 6.9, st.z0), up(st.b, 6.9, mouth, 6.9, st.z0)
    up(4.6, 0, st.a, 0, st.z1), up(st.a, 0, st.b, 6.9, st.z1), up(st.b, 6.9, st.end, 6.9, st.z1), up(2.9, 0, 3.2, 0, st.z1)
    for (const s of [3.2, 4.6]) g.quad([s, 0, st.z1], [s, 0, G.in], [s, 2.2, G.in], [s, 2.2, st.z1])
    g.quad([2.9, 0, st.z0], [2.9, 0, st.z1], [2.9, 2.4, st.z1], [2.9, 2.4, st.z0])
    g.quad([st.end, 6.9, S.wall], [st.end, 6.9, st.z1], [st.end, 9.4, st.z1], [st.end, 9.4, S.wall]).quad([mouth, 6.9, S.wall], [mouth, 6.9, st.z0], [mouth, 9.4, st.z0], [mouth, 9.4, S.wall])
  })
}
