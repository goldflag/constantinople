// Platform with the great stairs, roofs, what grows on them, and the plain volumes for the skyline.
import { PI, abs, lerp, max, min, random } from '../../kit/geom.js'
import * as L from '../churches/lib.js'
import * as W from '../churches/ruin.js'
import { EAVE, EXZ, G, HEAD, HU, LEAD, MASON, N, ND, OUT, R, RIDGE, T, YC, YD, ZE, ZEo, ZF, ZWo, lead } from './dims.js'
import { APSE } from './nave.js'
const { M, P, put } = L
export const STAIR = 7 // half width of the great stairs
const X = 25.8, Z0 = -28.4, Z1 = 24.4

/** Substructure, 4.2 m high, with shallow arches; two doors lead under the church. */
export function platform(m, doors) {
  L.shell(m, 'platform', { end: 1600 }, (g) => {
    const wall = (l, list, openings = []) => { g.use(...MASON); L.facade(m, g, { len: l, ends: false, y: -0.4, h: T + 0.4, t: 1.2, openings, mats: { back: [M.rubble, 0xe2d3bd] }, bays: list.map((x) => ({ x, w: 3.2, y: -0.4, h: 1.7, steps: 1, windows: [] })) }) }
    for (const [s, q, a, b] of [['n', -X, Z0, Z1], ['s', X, Z0, Z1], ['e', Z0, -X, X], ['w', Z1, -X, X]]) L.face(g, s, q, a, b, (l) => {
      const n = 7, step = l / n
      if (s === 'w') { const o = doors.map((x) => ({ x: x + l / 2, y: -0.4, w: 1.5, h: 2.35, arch: 1 })); wall(l, [3.4, 7.6, 12.2, l - 12.2, l - 7.6, l - 3.4], o); for (const d of o) { L.voussoirs(g, d, { w: 0.36, hood: true }); g.at(d.x, -0.4, 0, () => L.leaves(m, g, 1.5, 2.35, -0.9, 1.45)) } }
      else wall(l, Array.from({ length: n }, (_, i) => (i + 0.5) * step))
      const f = g.solid
      g.solid = false
      if (s !== 'w') g.use(M.marble, 0xd0c5b1).sweep(P.prof('string', 0.26), [[0, 0], [l, 0]], { y: T - 0.24, caps: false })
      g.use(M.limestone, 0xd6c9b2).box(l / 2, -0.5, 0.12, l + 0.5, 0.75, 0.5, { bevel: 0.03, skip: 'bottom back' })
      g.solid = f
    })
    // Great stairs between two walls.
    const n = 24, run = 0.32
    g.at(0, 0, 0, 0, () => g.use(M.marble, 0xd6cbb8).stairs(0, 0, Z1 + n * run, 2 * STAIR, n, T / n, run, { bevel: g.level === 2 ? 0 : 0.014, side: false }))
    for (const s of [-1, 1]) {
      g.use(...MASON).prism([[s * STAIR, Z1], [s * STAIR, Z1 + 8.4], [s * (STAIR + 1), Z1 + 8.4], [s * (STAIR + 1), Z1]], -0.4, T - 0.02)
      g.use(M.marble, 0xd9cebb).box(s * (STAIR + 0.5), T - 0.02, Z1 + 4.25, 1.2, 0.2, 8.6, { bevel: 0.03 })
      g.box(s * (STAIR + 0.5), T + 0.18, Z1 + 7.7, 0.95, 0.9, 0.95, { bevel: 0.03 })
    }
    // Terrace in front of the doors.
    g.use(M.marble, 0xd9cebb).quad([-X, T, Z1], [X, T, Z1], [X, T, ZF - 1.2], [-X, T, ZF - 1.2])
    for (const [a, b, c, d] of [[-X, Z0, -OUT, Z1], [OUT, Z0, X, Z1], [-X, Z0, X, ZEo]]) g.quad([a, T, d], [c, T, d], [c, T, b], [a, T, b])
  })
}

export function roofs(m) {
  L.roofOver(m, 'nave-roof', 'z', -N - ND, ZEo, N + ND, ZWo, HEAD, RIDGE - HEAD, { over: 0.45, tint: 0xf2e6da })
  m.part('roof-patches', { far: 700 }, (g) => { // new tiles among the old ones
    const r = random(3), k = (RIDGE - HEAD) / (N + ND)
    for (let i = 0; i < 13; i++) {
      const s = r() < 0.5 ? -1 : 1, z = r.range(ZEo + 3, ZWo - 4), x0 = r.range(3.4, 9.6), x1 = x0 - r.range(1.2, 3), w = r.range(1.4, 4.2), y = (x) => RIDGE + 0.12 - x * k
      g.use(M.rooftile, [0xffdcc4, 0xd9c2ae, 0xffe9d6, 0xcbb09c][i % 4])
      s > 0 ? g.tiles([x0, y(x0), z + w], [x0, y(x0), z], [x1, y(x1), z], [x1, y(x1), z + w], { relief: 1 }) : g.tiles([-x0, y(x0), z], [-x0, y(x0), z + w], [-x1, y(x1), z + w], [-x1, y(x1), z], { relief: 1 })
    }
  })
  L.shell(m, 'lead-roofs', { solid: false, end: 1600 }, (g) => {
    const r = random(17), E = OUT + 0.42, F = ZF + 0.32, hip = E - (F - ZWo), n = g.level === 2 ? 3 : 14, tint = () => g.use(M.lead, L.shadeOf(0xe2e0da, 0.86 + 0.16 * r()))
    for (const s of [-1, 1]) {
      const P2 = (x, z, up = 0) => [s * x, lead(x) + up, z], q = (x0, x1, za, zb, up) => (s > 0 ? L.slope(g, P2(x0, zb, up), P2(x0, za, up), P2(x1, za, up), P2(x1, zb, up)) : L.slope(g, P2(x0, za, up), P2(x0, zb, up), P2(x1, zb, up), P2(x1, za, up)))
      for (let i = 0; i < n; i++) { const a = lerp(ZEo - 0.3, ZWo, i / n), b = lerp(ZEo - 0.3, ZWo, (i + 1) / n); for (const [x0, x1] of g.level === 2 ? [[E, N + 0.5]] : [[E, 20.4], [20.4, 15.2]]) { tint(); q(x0, x1, a, b, 0) } }
      // Next to the nave the sheets are cut round the drums of the half domes.
      if (g.level !== 2) {
        const rd = R + 0.64, cut = (z) => max(N + 0.5, ...EXZ.map((c) => (abs(z - c) < rd ? N + Math.sqrt(rd * rd - (z - c) ** 2) : 0)))
        const zs = [ZEo - 0.3, ZWo, ...EXZ.flatMap((c) => Array.from({ length: 21 }, (_, i) => c + rd * Math.sin(((i - 10) / 20) * PI) * 0.9999))].sort((a, b) => a - b)
        for (let i = 1; i < zs.length; i++) {
          if (i % 5 === 1) tint()
          const [a, b] = [zs[i - 1], zs[i]], [ca, cb] = [cut(a + 1e-3), cut(b - 1e-3)], uv = (x, z) => [z, x]
          const l = s > 0 ? [[15.2, b], [15.2, a], [ca, a], [cb, b]] : [[15.2, a], [15.2, b], [cb, b], [ca, a]]
          g.quad(...l.map(([x, z]) => P2(x, z)), l.map(([x, z]) => uv(x, z)))
        }
      }
      tint()
      const t = [P2(E, F), P2(E, ZWo), P2(hip, ZWo)]
      s > 0 ? g.tri(...t) : g.tri(t[1], t[0], t[2])
      if (g.level) continue
      // Patches of new sheet, brighter, and a stretch mended with tiles.
      for (let i = 0; i < 11; i++) { const z = r.range(-25, 14), x = r.range(12, 24.5), w = r.range(0.7, 2.2); g.use(M.lead, [0xffffff, 0xf4f1ea, 0xc9c6be][i % 3]); q(x + r.range(0.6, 1.6), x, z, z + w, 0.014) }
      const z = s > 0 ? -9.5 : 8.6
      g.use(M.rooftile, 0xe8d3c2)
      s > 0 ? g.tiles(P2(E, z + 4.4, 0.05), P2(E, z, 0.05), P2(18, z, 0.05), P2(18, z + 4.4, 0.05), { relief: 1 }) : g.tiles(P2(E, z, 0.05), P2(E, z + 4.4, 0.05), P2(18, z + 4.4, 0.05), P2(18, z, 0.05), { relief: 1 })
      // Rolled edge along the eaves.
      g.use(M.lead, 0xd6d3cc).tube([[s * E, EAVE + 0.01, ZEo - 0.3], [s * E, EAVE + 0.01, F]], 0.06, { seg: 5 })
    }
    const y1 = lead(hip), c = g.level === 2 ? 1 : 10
    for (let i = 0; i < c; i++) { const a = lerp(-1, 1, i / c), b = lerp(-1, 1, (i + 1) / c); tint(); L.slope(g, [a * E, EAVE, F], [b * E, EAVE, F], [b * hip, y1, ZWo], [a * hip, y1, ZWo]) }
    if (!g.level) g.use(M.lead, 0xd6d3cc).tube([[-E, EAVE + 0.01, F], [E, EAVE + 0.01, F]], 0.06, { seg: 5 })
    // Undersides of the eaves.
    g.use(M.brick, 0x9c8474)
    for (const s of [-1, 1]) s > 0 ? g.quad([OUT - 0.1, EAVE - 0.02, ZEo - 0.3], [E, EAVE - 0.02, ZEo - 0.3], [E, EAVE - 0.02, F], [OUT - 0.1, EAVE - 0.02, F]) : g.quad([-E, EAVE - 0.02, ZEo - 0.3], [-OUT + 0.1, EAVE - 0.02, ZEo - 0.3], [-OUT + 0.1, EAVE - 0.02, F], [-E, EAVE - 0.02, F])
    g.quad([-E, EAVE - 0.02, ZF - 0.1], [E, EAVE - 0.02, ZF - 0.1], [E, EAVE - 0.02, F], [-E, EAVE - 0.02, F])
  })
  m.part('ridge-cross', { far: 900 }, (g) => { g.at(0, RIDGE + 0.25, ZWo + 0.2, 0, () => P.cross(g, 1.7)); g.at(0, RIDGE + 0.25, ZEo - 0.1, 0, () => P.cross(g, 1.7)) })
}

/** Grass and small figs that have taken root on ledges and roofs. */
export function weeds(m) {
  const k = W.weeds(m), iv = [1, 2].map((s) => W.ivy(m, 2.4, 2.8, s))
  m.part('weeds', { far: 170, shadow: false }, (g) => {
    const all = [k[0], k[1], k[1], k[2], k[3]], on = (x) => lead(x) + 0.01
    for (const s of [-1, 1]) {
      W.sow(m, g, s > 0 ? [OUT + 0.05, ZEo, X - 0.05, ZF] : [-X + 0.05, ZEo, -OUT - 0.05, ZF], 55, () => 0.02, 5 + s, all)
      W.sow(m, g, s > 0 ? [N + ND + 0.1, -24, N + 3, 16] : [-N - 3, -24, -N - ND - 0.1, 16], 26, (x, z) => (EXZ.some((c) => (abs(x) - N) ** 2 + (z - c) ** 2 < (R + 1.1) ** 2) ? null : on(x)), 15 + s, all)
      W.sow(m, g, s > 0 ? [OUT - 0.7, ZEo, OUT + 0.3, ZF] : [-OUT - 0.3, ZEo, -OUT + 0.7, ZF], 22, on, 25 + s, [k[1], k[2], k[2]])
    }
    W.sow(m, g, [-X, Z0, X, ZEo - 0.05], 20, () => 0.02, 33, all)
    for (const [x, z, yaw, h] of [[OUT + 0.02, -22.4, PI / 2, 5.6], [-OUT - 0.02, 3.4, -PI / 2, 5.4], [-X - 0.02, -8, -PI / 2, -0.1], [X + 0.02, 12, PI / 2, -0.1]]) put(m, g, iv[x > 0 ? 0 : 1], x, h, z, yaw)
  })
}

/** Plain volumes for views from more than a kilometre and a half. */
export function skyline(m) {
  m.part('far', { near: 1600 }, (g) => {
    const box = (x0, z0, x1, z1, y0, y1, r) => { g.use(M.bands, 0xe4d7c6).box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, { bevel: 0, skip: 'top bottom' }); if (r) g.use(r, 0xe2e0da).quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]) }
    box(-X, Z0, X, Z1, -T, 0, M.marble)
    box(-OUT, ZEo, OUT, ZF, 0, EAVE + 0.4, M.lead)
    const w = N + ND
    box(-w, ZEo, w, ZWo, EAVE, HEAD, null)
    g.use(M.rooftile, 0xf2e6da).quad([w + 0.4, HEAD, ZWo], [w + 0.4, HEAD, ZEo], [0, RIDGE, ZEo], [0, RIDGE, ZWo]).quad([-w - 0.4, HEAD, ZEo], [-w - 0.4, HEAD, ZWo], [0, RIDGE, ZWo], [0, RIDGE, ZEo])
    g.use(M.bands, 0xe4d7c6).tri([-w, HEAD, ZWo], [w, HEAD, ZWo], [0, RIDGE, ZWo]).tri([w, HEAD, ZEo], [-w, HEAD, ZEo], [0, RIDGE, ZEo])
    for (const s of [-1, 1]) for (const z of EXZ) { g.use(M.brick, 0xe4d0c0).lathe([[R + 0.7, HU], [R + 0.7, YD]], { x: s * N, z, seg: 7, start: s > 0 ? 0 : -PI, sweep: PI }); g.use(M.lead).dome(s * N, YD, z, R + 0.9, { a0: s > 0 ? 0 : -PI, sweep: PI, seg: 7, rows: 3, rise: 0.86, outside: true }) }
    g.use(M.bands, 0xe4d7c6).lathe([[APSE.r + 1, -T], [APSE.r + 1, APSE.h]], { z: ZE, seg: 5, start: PI / 2, sweep: PI })
    g.use(M.lead).lathe([[APSE.r + 1.2, APSE.h], [0, APSE.h + 5]], { z: ZE, seg: 5, start: PI / 2, sweep: PI })
  })
}
void [G, YC, max, min]
