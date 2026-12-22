// Under the church: vaulted room below the narthex, passage along the axis, square crypt below the altar, two stairs up into the sanctuary.
// Harrison found the passage and the crypt; the second stair, the columns and the shrine are guesses. y = 0 is the level of the atrium.
import { PI, lerp } from '../../kit/geom.js'
import * as L from '../churches/lib.js'
import { T, YS } from './dims.js'
const { M, P, put } = L
export const DOORX = [-9.6, 9.6]
/** Stairs into the sanctuary: x of the inner and outer wall, z of foot, of the edge of the floor above and of the head. */
export const LANE = { a: 4.95, b: 6.15, foot: -17.2, edge: -20.4, head: -24.4 }
const WALL = [M.brick, 0xdcc6b4], LOW = [M.ashlar, 0xd6c9b4], VAULT = [M.brick, 0xd2bcaa]

export default function crypt(m) {
  P.column(m, 'crypt-col', { h: 2.05, r: 0.24, shaft: M.proconnesian, kind: 'impost', cap: 0.42, interior: true })
  L.hangingLamp(m, 'crypt-lamp', 0.55)
  const zw0 = 19.2, zw1 = 23.2, xr = 12.2, cz0 = -23.7, cz1 = -15.9, cx = 4, r = 1.2
  m.part('crypt', { interior: true, solid: true }, (g) => {
    const floor = (x0, z0, x1, z1) => g.use(M.paving, 0xc9bca6).quad([x0, 0.01, z1], [x1, 0.01, z1], [x1, 0.01, z0], [x0, 0.01, z0])
    // Inner faces only: wall(from, to) seen from the room on its left hand side … front looks at +Z of its own frame.
    const wall = (x, z, yaw, len, h, holes = [], mat = WALL) => g.at(x, 0, z, yaw, () => { g.use(...mat).wall(len, 0, h, 0.62, holes, { mats: { back: WALL, reveal: LOW }, caps: false }); const q = g.solid; g.solid = false; for (const o of holes) L.voussoirs(g, o, { w: 0.3 }); g.solid = q })
    // Room under the narthex, barrel along x.
    floor(-xr, zw0, xr, zw1 + 1.2)
    const w2 = (zw1 - zw0) / 2, zm = (zw0 + zw1) / 2, top = 2.0
    g.at(0, 0, zm, PI / 2, () => g.use(...VAULT).barrel(0, top, 0, w2, 2 * xr, { seg: 16, rise: 0.72 }))
    wall(-xr, zw0, 0, 2 * xr, top + 0.02, [{ x: xr, y: 0, w: 2 * r, h: 1.62, arch: 0.3 }])
    wall(xr, zw1, PI, 2 * xr, top + 0.02, DOORX.map((x) => ({ x: xr - x, y: 0, w: 1.5, h: 1.6, arch: 0.5 })))
    for (const s of [-1, 1]) g.at(s * xr, 0, s > 0 ? zw0 : zw1, (-s * PI) / 2, () => g.use(...WALL).wall(2 * w2, 0, 0, 0.5, [], { topline: Array.from({ length: 13 }, (_, i) => { const a = PI - (i / 12) * PI; return [w2 + w2 * Math.cos(a), top + 0.72 * w2 * Math.sin(a)] }), mats: { back: WALL }, caps: false }))
    // Doorways through the front of the platform.
    for (const x of DOORX) { const q = 0.75; g.use(...LOW).quad([x - q, 0, zw1 + 1.21], [x - q, 0, zw1], [x - q, 2.4, zw1], [x - q, 2.4, zw1 + 1.21]).quad([x + q, 0, zw1], [x + q, 0, zw1 + 1.21], [x + q, 2.4, zw1 + 1.21], [x + q, 2.4, zw1]) }
    // Passage: walls to the springing, barrel, strengthening arches, a round widening under the ambo.
    floor(-r, cz1, r, zw0)
    const len = zw0 - cz1
    wall(-r, zw0, PI / 2, len, 2.02)
    wall(r, cz1, -PI / 2, len, 2.02)
    g.use(...VAULT).barrel(0, 2.0, (zw0 + cz1) / 2, r, len + 0.1, { seg: 14 })
    for (let i = 0; i < 6; i++) { const z = lerp(zw0 - 2.4, cz1 + 2.6, i / 5); g.use(...LOW); for (const s of [-1, 1]) g.box(s * (r - 0.09), 0, z, 0.2, 2.0, 0.55, { bevel: 0.01 }); g.arch(0, 2.0, z, r - 0.18, 0.3, 0.55, { seg: 14 }) }
    // Lunette that closes the passage above its door to the room.
    g.use(...WALL).shape([[-r, 1.62], ...Array.from({ length: 11 }, (_, i) => [-r * Math.cos(((i + 1) / 12) * PI), 1.62 + 0.36 * Math.sin(((i + 1) / 12) * PI)]), [r, 1.62], [r, 2.0], ...Array.from({ length: 13 }, (_, i) => [r * Math.cos((i / 12) * PI), 2.0 + r * Math.sin((i / 12) * PI)]), [-r, 2.0]], [], (a, b) => [-a, b, zw0 - 0.63])
    // Crypt: nine vaults on four columns.
    floor(-cx, cz0, cx, cz1)
    const h = 3.55, side = (s) => [{ x: s > 0 ? cz1 - 0.68 - cz0 : 0.68, y: 0, w: 1.0, h: 1.75, arch: 1 }]
    wall(-cx, cz0, 0, 2 * cx, h, [], LOW)
    wall(cx, cz1, PI, 2 * cx, h, [{ x: cx, y: 0, w: 2 * r, h: 2.0, arch: 1 }], LOW)
    wall(-cx, cz1, PI / 2, cz1 - cz0, h, side(-1), LOW)
    wall(cx, cz0, -PI / 2, cz1 - cz0, h, side(1), LOW)
    const ax = [-cx, -1.35, 1.35, cx], az = [cz0, cz0 + 2.55, cz1 - 2.55, cz1]
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const w = ax[i + 1] - ax[i], d = az[j + 1] - az[j]; crossVault(g.use(...VAULT), (ax[i] + ax[i + 1]) / 2, 2.05, (az[j] + az[j + 1]) / 2, w, d, 1.3) }
    const q = g.solid
    g.solid = false
    for (const x of ax.slice(1, 3)) for (const z of az.slice(1, 3)) put(m, g, 'crypt-col', x, 0, z)
    // Shrine for a relic in the east wall, under the altar.
    g.at(0, 0, cz0, 0, () => {
      g.use(M.marble, 0xe6dccb).box(0, 0, 0.45, 1.7, 0.18, 0.9, { bevel: 0.02 }).box(0, 0.18, 0.35, 1.3, 0.82, 0.6, { bevel: 0.02 }).box(0, 1.0, 0.38, 1.5, 0.1, 0.72, { bevel: 0.02 })
      g.use(M.silver, 0xf0e8d8).box(0, 1.1, 0.35, 0.62, 0.3, 0.36, { bevel: 0.02 }); g.use(M.gilt).prismY([[-0.31, 0], [0.31, 0], [0, 0.16]], 0.36)
      g.at(0, 1.4, 0.35, 0, () => g.use(M.gilt).prismY([[-0.32, 0], [0.32, 0], [0, 0.17]], 0.38))
      for (const s of [-1, 1]) g.use(M.verde).box(s * 0.95, 0, 0.3, 0.2, 2.0, 0.2, { bevel: 0.01 })
      g.use(M.marble, 0xeee5d5).arch(0, 2.0, 0.3, 0.85, 0.2, 0.24, { seg: 14, rise: 0.8 })
      g.at(0, 1.72, 0.03, () => P.cross(g, 0.8))
    })
    g.solid = q
    g.collider(() => g.box(0, 0, cz0 + 0.45, 1.7, 1.2, 0.9))
    lanes(m, g, cx, cz1)
  })
  m.part('crypt-lamps', { interior: true }, (g) => {
    const lamp = (x, y, z, p) => { put(m, g, 'crypt-lamp', x, y, z); L.lampAt(m, g, x, y, z, p) }
    for (const x of [-7.5, 0, 7.5]) lamp(x, 2.75, zm(zw0, zw1), 12)
    for (let i = 0; i < 5; i++) lamp(0, 2.45, lerp(zw0 - 5.4, cz1 + 5.6, i / 4), 7)
    for (const [x, z] of [[-2.7, -22.4], [2.7, -22.4], [0, -19.8], [-2.7, -17.2], [2.7, -17.2]]) lamp(x, 2.65, z, 9)
  })
}
const zm = (a, b) => (a + b) / 2

/** Two stairs from the west corners of the crypt to the sanctuary, on either side of the altar. */
function lanes(m, g, cx, cz1) {
  const { a, b, foot, edge, head } = LANE, H = T + YS, n = 25, run = (foot - head) / n, w = b - a, mid = (a + b) / 2
  for (const s of [-1, 1]) {
    const X = (x) => s * x, q = (x0, z0, x1, z1, y, up = true) => { const [p, r] = s > 0 ? [x0, x1] : [-x1, -x0]; up ? g.quad([p, y, z1], [r, y, z1], [r, y, z0], [p, y, z0]) : g.quad([p, y, z0], [r, y, z0], [r, y, z1], [p, y, z1]) }
    g.use(M.paving, 0xc9bca6)
    q(cx - 0.1, foot, b, cz1, 0.01)
    g.use(M.marble, 0xcfc5b4).at(X(mid), 0, foot, 0, () => g.stairs(0, 0, 0, w, n, H / n, run, { side: false, bevel: 0.01 }))
    // Long walls, facing the stair; the inner one opens towards the crypt.
    const long = (x, face, holes) => g.at(X(x), 0, face * s > 0 ? cz1 : head - 0.02, (face * s * PI) / 2, () => g.use(...WALL).wall(cz1 - head + 0.02, 0, H, 0.35, holes(face * s > 0), { mats: { back: WALL, reveal: LOW }, caps: false }))
    long(a, 1, (rev) => [{ x: rev ? 0.68 : cz1 - 0.68 - head + 0.02, y: 0, w: 1.0, h: 1.75, arch: 1 }])
    long(b, -1, () => [])
    // Passage through the wall between crypt and stair.
    // West end, east end above the last step, ceiling of the covered part.
    g.use(...WALL)
    s > 0 ? g.quad([b, 0, cz1], [a, 0, cz1], [a, H, cz1], [b, H, cz1]) : g.quad([-a, 0, cz1], [-b, 0, cz1], [-b, H, cz1], [-a, H, cz1])
    g.use(...VAULT)
    q(a - 0.95, edge, b, cz1, H - 0.62, false)
    s > 0 ? g.quad([a, H - 0.62, edge], [a, H, edge], [b, H, edge], [b, H - 0.62, edge]) : g.quad([-b, H - 0.62, edge], [-b, H, edge], [-a, H, edge], [-a, H - 0.62, edge])
    // Side walls of the short way from the crypt to the foot of the stairs.
    L.lampAt(m, g, X(mid), 2.6, foot + 0.6, 7)
    put(m, g, 'crypt-lamp', X(mid), 2.6, foot + 0.6)
  }
}
/** Four webs meeting on the diagonals. Like g.groin, with the courses of brick running along the vaults. */
function crossVault(g, x, y, z, w, d, rise, seg = 8) {
  const H = (t) => rise * Math.sqrt(Math.max(0, 1 - t * t)), arc = (t, half) => Math.asin(Math.max(-1, Math.min(1, t))) * (half + rise) * 0.5
  for (const s of [-1, 1]) {
    g.surf(seg * 2, seg, (u, v) => { const a = lerp(-1, 1, u) * v; return [x + (a * w) / 2, y + H(a), z + (s * v * d) / 2] }, { flip: s < 0, uv: (u, v) => [(s * v * d) / 2, arc(lerp(-1, 1, u) * v, w / 2)] })
    g.surf(seg * 2, seg, (u, v) => { const a = lerp(-1, 1, u) * v; return [x + (s * v * w) / 2, y + H(a), z + (a * d) / 2] }, { flip: s > 0, uv: (u, v) => [(s * v * w) / 2, arc(lerp(-1, 1, u) * v, d / 2)] })
  }
}
