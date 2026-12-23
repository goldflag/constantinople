// Pieces shared by the covered cisterns: walls of the basin, stair along a wall, landing stage, plank walk, boat, wellheads, yard and stair house above.
import { M } from '../../kit/materials.js'
import { PI, abs, cos, lerp, random, sin, sqrt } from '../../kit/geom.js'
import * as A from './arch.js'
import { mortarWall } from './cistern-skin.js'

/**
 * The four walls seen from inside: hydraulic mortar with the lines of the water up to the old high-water mark, bare brick above, springers for the vaults.
 * lineX, lineZ: positions of the walls and of the column lines between them. mortar: its height above the floor. water: present depth. top: where the wall ends.
 * panels: different pieces of wall that take turns; step, grain: size of the mesh, on the whole and at broken edges.
 */
export function basin(m, { lineX, lineZ, floor, spring, top, mortar = 5.6, water = 0.7, far = 170, panels = 3, step = 0.6, grain = 0.17 }) {
  const [X0, X1] = [lineX[0], lineX.at(-1)], [Z0, Z1] = [lineZ[0], lineZ.at(-1)], nx = lineX.length - 1, nz = lineZ.length - 1
  const faces = [[[X0, Z1], [X1, Z1], nx], [[X1, Z1], [X1, Z0], nz], [[X1, Z0], [X0, Z0], nx], [[X0, Z0], [X0, Z1], nz]]
  const PANEL = 22, o = { floor, top, mortar, water, step, grain }
  for (let k = 0; k < panels; k++) m.proto('basin-' + k, [{ far: 40, build: (g) => mortarWall(g, PANEL, { ...o, seed: k * 7 + 1 }) }, { far, build: (g) => mortarWall(g, PANEL, { ...o, seed: k * 7 + 1, step: 1.4, fine: false }) }], { shadow: false })
  let turn = 0
  faces.forEach(([a, b, n], f) => {
    // The visible face looks inwards: walk it with the room on the right-hand side.
    m.part('wall-' + f, { shadow: false, far }, (g) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = -Math.atan2(a[1] - b[1], a[0] - b[0]), k = Math.max(1, Math.round(L / PANEL))
      for (let i = 0; i < k; i++) m.instance('basin-' + (turn++ % panels), lerp(b[0], a[0], i / k), 0, lerp(b[1], a[1], i / k), yaw, { scale: [L / k / PANEL, 1, 1] })
      g.at(b[0], 0, b[1], yaw, () => {
        g.use(M.brick, 0xd0bfae, 1, 0.8).sweep([[0, 0], [0.09, 0.05], [0.12, 0.1], [0.12, 0.16], [0, 0.17]], [[0, 0], [L, 0]], { y: spring - 0.17 })
        // springers for the vaults: flat brick piers against the wall
        for (let i = 1; i < n; i++) {
          const x = f % 2 ? abs((f === 1 ? lineZ[i] : lineZ[n - i]) - b[1]) : abs((f === 2 ? lineX[n - i] : lineX[i]) - b[0])
          g.use(M.brick, 0xc9b8a8, 1, 0.8).box(x, spring - 0.62, 0.06, 0.62, 0.45, 0.22, { bevel: 0.015 })
        }
      })
    })
  })
  return faces
}

/** Stone flight along the wall x = wall, rising towards −Z from `deck` at zFoot to `head` at zTop, with a brick wall under it and a parapet on the open side. */
export function wallStair(m, { wall, x, w, head, deck, floor, zTop, zFoot, steps, rise, run }) {
  // steps hollowed by feet, deeper towards the open side where one holds on
  const profile = [[0.0, 0], [0, rise - 0.03], [-0.006, rise - 0.01], [-0.026, rise], [-run * 0.5, rise], [-run - 0.03, rise]], W = w + 0.05
  for (const k of [0, 1]) m.proto('step-' + k, [{ far: 30, build: (g) => {
    const worn = (u) => 0.022 * sin(PI * u) ** 2 * (0.75 + 0.5 * u) + 0.004 * sin(u * 23 + k * 2)
    g.use(M.limestone, 0xc9bfac, 1, 0.8).surf(9, 5, (u, v) => {
      const i = Math.min(4, Math.floor(v * 5)), f = v * 5 - i, [z, y] = [0, 1].map((c) => lerp(profile[i][c], profile[i + 1][c], f))
      return [(u - 0.5) * W, y - (y > rise * 0.6 ? worn(u) * (1 - 0.55 * Math.min(1, -z / run)) : 0), z]
    })
  } }, { build: (g) => g.use(M.limestone, 0xc9bfac, 1, 0.8).quad([-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, rise, 0], [-W / 2, rise, 0]).quad([-W / 2, rise, 0], [W / 2, rise, 0], [W / 2, rise, -run], [-W / 2, rise, -run]) }], { shadow: false })
  for (let i = 0; i < steps; i++) { const c = 205 + ((i * 37) % 46); m.instance('step-' + ((i * 7) % 3 ? 0 : 1), x, deck + i * rise, zFoot - i * run, 0, { tint: (c << 16) | ((c - 2) << 8) | (c - 6) }) }
  m.collide((g) => g.at(x, deck, zFoot, 0, () => {
    const L = steps * run, H = steps * rise, a = run * 0.6
    g.quad([-w / 2, 0, a], [w / 2, 0, a], [w / 2, H, a - L], [-w / 2, H, a - L]).quad([-w / 2, H, a - L], [w / 2, H, a - L], [w / 2, H, -L], [-w / 2, H, -L])
  }))
  m.part('stair', { solid: false }, (g) => {
    g.use(M.brick, 0xd8c8b8, 1, 0.8)
    const x1 = x + w / 2
    g.collidable(() => {
      g.quad([x1 + 0.4, floor, zFoot], [x1 + 0.4, floor, zTop], [x1 + 0.4, head + 0.95, zTop], [x1 + 0.4, deck + 0.95, zFoot])
      g.quad([x1, deck, zTop], [x1, deck, zFoot], [x1, deck + 0.95, zFoot], [x1, head + 0.95, zTop])
      g.quad([x1, floor, zFoot], [x1 + 0.4, floor, zFoot], [x1 + 0.4, deck + 0.95, zFoot], [x1, deck + 0.95, zFoot])
      g.quad([wall, floor, zFoot + 0.01], [x1, floor, zFoot + 0.01], [x1, deck, zFoot + 0.01], [wall, deck, zFoot + 0.01])
    })
    g.use(M.limestone, 0xd0c4b0, 1, 0.8).quad([x1 - 0.05, deck + 0.96, zFoot], [x1 + 0.45, deck + 0.96, zFoot], [x1 + 0.45, head + 0.96, zTop], [x1 - 0.05, head + 0.96, zTop])
    g.quad([x1 - 0.05, deck + 0.84, zFoot], [x1 - 0.05, deck + 0.96, zFoot], [x1 - 0.05, head + 0.96, zTop], [x1 - 0.05, head + 0.84, zTop])
    g.quad([x1 + 0.45, deck + 0.96, zFoot], [x1 + 0.45, deck + 0.84, zFoot], [x1 + 0.45, head + 0.84, zTop], [x1 + 0.45, head + 0.96, zTop])
  })
}

/** Protos `deck` (one bay of planks along +X), `trestle` and `rail` (rope on the +Z side) of a walk of height h above the floor. */
export function walkway(m, bay, h) {
  m.proto('deck', [
    { far: 22, build: (g) => { const r = random(4); A.deck(g, bay, 1.7, r, 0, { ao: 0.85 }); for (const s of [-0.62, 0.62]) g.use(M.timber, 0xb09880, 0.8, 0.7).at(bay / 2, -0.17, s, PI / 2, () => g.box(0, 0, 0, 0.13, 0.12, bay)) } },
    { far: 150, build: (g) => { A.deck(g, bay, 1.7, null, 1, { ao: 0.85 }); for (const s of [-0.62, 0.62]) g.use(M.timber, 0xb09880, 0.8, 0.7).box(bay / 2, -0.17, s, bay, 0.12, 0.13, { skip: 'top' }) } },
  ], { shadow: false })
  const post = (level) => (g) => {
    g.use(M.timber, 0xa08c76, 0.8, 0.8)
    for (const s of [-0.78, 0.78]) level ? g.box(0, 0, s, 0.13, h + (s > 0 ? 0.98 : 0), 0.13) : g.lathe([[0.075, 0], [0.07, h + (s > 0 ? 0.96 : -0.02)], [0.05, h + (s > 0 ? 0.99 : 0)], [0, h + (s > 0 ? 0.99 : 0)]], { z: s, seg: 9 })
    g.box(0, h - 0.27, 0, 0.1, 0.12, 1.8)
    if (!level) g.at(0, h * 0.5, 0, 0, () => g.box(0, -0.04, 0, 0.05, 0.08, 1.75), { pitch: 0.5 })
  }
  m.proto('trestle', [{ far: 22, build: post(0) }, { far: 150, build: post(1) }], { shadow: false })
  m.proto('rail', [{ far: 60, build: (g) => { const p = []; for (let i = 0; i <= 8; i++) p.push([(bay * i) / 8, 0.92 - 0.1 * sin((PI * i) / 8), 0.78]); g.use(M.reed, 0xb8a27e, 0.8).tube(p, 0.016, { seg: 5, caps: false }) } }], { shadow: false })
}

/** Landing stage x0…x1 × z0…z1 on posts, with two mooring posts on its +X edge. */
export function landing(m, { x0, x1, z0, z1 }, deck, floor) {
  m.part('stage', { shadow: false }, (g) => {
    const r = random(9)
    g.at(x0, deck, (z0 + z1) / 2, 0, () => A.deck(g, x1 - x0, z1 - z0, r, 0, { ao: 0.85 }))
    g.use(M.timber, 0xa08c76, 0.8, 0.75)
    for (const x of [x0 + 0.15, (x0 + x1) / 2, x1 - 0.15]) {
      g.box(x, deck - 0.2, (z0 + z1) / 2, 0.14, 0.15, z1 - z0)
      for (const z of [z0 + 0.2, z1 - 0.2]) g.lathe([[0.09, 0], [0.085, deck - floor - 0.05]], { x, y: floor, z, seg: 10 })
    }
    for (const z of [z1 - 0.12, z0 + 0.6]) g.lathe([[0.1, 0], [0.095, 0.75], [0.07, 0.8], [0, 0.8]], { x: x1 - 0.1, y: deck, z, seg: 10 })
  })
}

/** Flat-bottomed boat of the cleaners, 4.2 m, lying along Z at the water line y = 0.12. */
export function boat(m, x, y, z, yaw = 0.06) {
  m.part('boat', { shadow: false, far: 90 }, (g) => {
    g.at(x, y, z, yaw, () => {
      const L = 4.2, hull = (o) => (u, v) => {
        const t = v * 2 - 1, w = (0.62 - o) * (1 - abs(t) ** 3 * 0.55), a = (u - 0.5) * 2
        const y = abs(a) < 0.6 ? 0.0 : ((abs(a) - 0.6) / 0.4) * 0.42
        return [a * (abs(a) < 0.6 ? w * 0.95 : w), y + 0.2 * t ** 4 + o, t * (L / 2 - o)]
      }
      g.use(M.planks, 0x9a8468, 0.75, 0.9).surf(10, 14, hull(0), { flip: true, uv: (u, v) => [u * 1.6, v * L] })
      g.use(M.planks, 0x8a765c, 0.7, 0.7).surf(10, 14, hull(0.035), { uv: (u, v) => [u * 1.6, v * L] })
      for (const z of [-0.95, 0.85]) g.use(M.planks, 0xa8916f, 0.8, 0.9).at(0, 0.3, z, PI / 2, () => g.box(0, 0, 0, 0.26, 0.035, 1.12, { bevel: 0.008 }))
      for (const s of [-1, 1]) g.use(M.timber, 0x9a8468, 0.8).tube(Array.from({ length: 13 }, (_, i) => { const p = hull(0)(s > 0 ? 1 : 0, i / 12); return [p[0], p[1] + 0.02, p[2]] }), 0.03, { seg: 6 })
      g.use(M.timber, 0xb49c7c, 0.8).tube([[0.25, 0.36, -1.7], [-0.15, 0.4, 1.9]], 0.022, { seg: 6 })
    })
  })
}

/** Proto `wellhead`: square marble curb with two uprights, a roller and its rope. */
export function wellhead(m) {
  m.proto('wellhead', [
    { far: 25, build: (g) => { g.use(M.marble, 0xe9e0cf); for (const [a, b] of [[0, 1], [1, 1], [2, 1], [3, 1]]) g.at(0, 0, 0, (a * PI) / 2, () => { g.box(0, 0, 0.66, 1.52, 0.82, 0.2, { bevel: 0.03 }); g.box(0, 0.82, 0.66, 1.62, 0.1, 0.3, { bevel: 0.03 }); g.with(M.carved, 0xe9e0cf, () => g.quad([-0.5, 0.14, 0.765], [0.5, 0.14, 0.765], [0.5, 0.7, 0.765], [-0.5, 0.7, 0.765])) })
      g.use(M.timber, 0xb49c7c); for (const s of [-1, 1]) g.box(s * 0.72, 0.9, 0, 0.12, 1.5, 0.12, { bevel: 0.01 }); g.at(-0.85, 2.2, 0, 0, () => g.tube([[0, 0, 0], [1.7, 0, 0]], 0.07, { seg: 10 })); g.use(M.reed, 0xc8b48c).tube([[0.1, 2.12, 0.06], [0.1, -1, 0.06]], 0.014, { seg: 5, caps: false }) } },
    { build: (g) => { g.use(M.marble, 0xe9e0cf); for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.box(0, 0, 0.66, 1.56, 0.92, 0.24, { skip: 'bottom' })); g.use(M.timber, 0xb49c7c).box(0, 2.16, 0, 1.6, 0.1, 0.1); for (const q of [-0.72, 0.72]) g.box(q, 0.9, 0, 0.12, 1.5, 0.12, { skip: 'bottom' }) } },
  ], { solid: 'box', shadow: 1 })
}

/** Lays the pieces of walkway() along straight spans [[x,z],[x,z]]; the rope runs on the right-hand side. */
export function walks(m, spans, { bay, deck, floor, rand }) {
  for (const [a, b] of spans) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / bay), yaw = -Math.atan2(b[1] - a[1], b[0] - a[0])
    for (let i = 0; i <= n; i++) {
      const px = lerp(a[0], b[0], i / n), pz = lerp(a[1], b[1], i / n)
      m.instance('trestle', px, floor, pz, yaw)
      if (i < n) m.instance('deck', px, deck, pz, yaw, { scale: [L / n / bay, 1, 1], tint: rand.pick([0xffffff, 0xe8e0d4, 0xd8cdbd]) }).instance('rail', px, deck, pz, yaw, { scale: [L / n / bay, 1, 1] })
    }
  }
}

/** Floor of the stage and the spans, and unseen fences (lists of [x,z]) that keep people on the boards. */
export function boards(m, { stage, spans, deck, fences }) {
  m.collide((g) => {
    g.box((stage.x0 + stage.x1) / 2, deck - 0.2, (stage.z0 + stage.z1) / 2, stage.x1 - stage.x0, 0.2, stage.z1 - stage.z0)
    for (const [a, b] of spans) g.box((a[0] + b[0]) / 2, deck - 0.2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) || 1.7, 0.2, Math.abs(b[1] - a[1]) || 1.7)
    // unseen fences along the edges keep people on the boards
    const fence = (...p) => { for (let i = 1; i < p.length; i++) g.quad([p[i - 1][0], deck - 0.3, p[i - 1][1]], [p[i][0], deck - 0.3, p[i][1]], [p[i][0], deck + 1.1, p[i][1]], [p[i - 1][0], deck + 1.1, p[i - 1][1]]) }
    for (const f of fences) fence(...f)
  })
}

const flat = ([a, b, c, d]) => [[a, -c], [b, -c], [b, -d], [a, -d]], box = ([a, b, c, d]) => [[a, -c], [a, -d], [b, -d], [b, -c]]
const curbsOf = (wells, q) => wells.map(([a, b]) => [a - q, a + q, b - q, b + q])

/** Rubble over the vaults of a hall x0…−x0 × z0…−z0, open over the stair shaft, with the brick shafts of the wells (centres, half-width q). */
export function cover(m, G, { x0, z0, crown, shaft, wells, q }) {
  const curbs = curbsOf(wells, q)
  m.part('fill', { far: 170, shadow: true }, (g) => {
    const cut = [[shaft.x0 - 0.01, shaft.x1, shaft.z0, shaft.z1], ...curbs].map(box), F = flat([x0 - 0.25, -x0 + 0.25, z0 - 0.25, -z0 + 0.25]) // hardly wider than the walls, or it shows where the ground falls away
    g.use(M.brick, 0xb0a090, 0.7, 0.5).shape(F, cut, (a, b) => [a, crown + 0.03, -b], true)
    g.shape(F, cut, (a, b) => [a, crown + 0.33, -b])
    g.use(M.wetstone, 0xd8d0c0, 1, 0.7)
    for (const [a, b, c, d] of curbs) {
      const y0 = crown - 0.16, y1 = G((a + b) / 2, (c + d) / 2) + 0.05
      for (const [s, t] of [[[a, c], [b, c]], [[b, d], [a, d]], [[a, d], [a, c]], [[b, c], [b, d]]]) g.quad([s[0], y0, s[1]], [t[0], y0, t[1]], [t[0], y1, t[1]], [s[0], y1, s[1]])
    }
  })
}

/** Walled yard [x0, x1, z0, z1] on the slope, with a wellhead over every well, a trough and the terrain hole. foot: depth of the wall below the ground; bed: level that no footing goes below, so that none shows in the vaults. The stair house stands in its north-west corner. */
export function wellYard(m, G, { yard, house, wells, q, gate, trough, foot = 1.2, bed = -Infinity }) {
  const curbs = curbsOf(wells, q)
  m.part('yard', { solid: true, far: 700 }, (g) => {
    const [a, b, c, d] = [yard[0] - 0.4, yard[1] + 0.4, yard[2] - 0.4, yard[3] + 0.4], nx = 13, nz = 11, Y = (px, pz) => G(px, pz) + 0.05
    const xs = [...new Set([...Array.from({ length: nx + 1 }, (_, i) => a + ((b - a) * i) / nx), ...curbs.flatMap((k) => [k[0], k[1]]), house[0] + 0.1, house[1]])].sort((p, r) => p - r)
    const zs = [...new Set([...Array.from({ length: nz + 1 }, (_, i) => c + ((d - c) * i) / nz), ...curbs.flatMap((k) => [k[2], k[3]]), house[2] + 0.1, house[3]])].sort((p, r) => p - r)
    g.use(M.paving, 0xd8ccb8)
    for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) {
      const [p, r, s, t] = [xs[i - 1], xs[i], zs[j - 1], zs[j]], mx = (p + r) / 2, mz = (s + t) / 2
      if (curbs.some((k) => mx > k[0] && mx < k[1] && mz > k[2] && mz < k[3]) || (mx > house[0] + 0.1 && mx < house[1] && mz > house[2] + 0.1 && mz < house[3])) continue
      g.quad([p, Y(p, t), t], [r, Y(r, t), t], [r, Y(r, s), s], [p, Y(p, s), s])
    }
  })
  m.hole([[yard[0], yard[2]], [yard[1], yard[2]], [yard[1], yard[3]], [yard[0], yard[3]]])
  wellhead(m)
  for (const [a, b] of wells) m.instance('wellhead', a, G(a, b) + 0.02, b)
  // low rubble wall round the yard, open on the +Z side between the x of `gate`
  m.part('yard-wall', { far: 700 }, (g) => g.collidable(() => {
    const [a, b, c, d] = yard, line = [[a + 0.2, house[3]], [a + 0.2, d - 0.2], [gate[0], d - 0.2], null, [gate[1], d - 0.2], [b - 0.2, d - 0.2], [b - 0.2, c + 0.2], [house[1], c + 0.2]]
    for (let k = 1; k < line.length; k++) {
      const [s, t] = [line[k - 1], line[k]]
      if (!s || !t) continue
      const L = Math.hypot(t[0] - s[0], t[1] - s[1]), n = Math.ceil(L / 3)
      for (let i = 0; i < n; i++) {
        const [px, pz] = [lerp(s[0], t[0], (i + 0.5) / n), lerp(s[1], t[1], (i + 0.5) / n)], y = G(px, pz), lo = Math.max(y - foot, bed), along = Math.abs(t[0] - s[0]) > 0.1
        g.use(M.rubble, 0xd8ccb8).box(px, lo, pz, along ? L / n + 0.02 : 0.45, y + 1.3 - lo, along ? 0.45 : L / n + 0.02, { skip: 'bottom' })
        g.use(M.limestone, 0xd8ccb8).box(px, y + 1.3, pz, along ? L / n + 0.02 : 0.56, 0.12, along ? 0.56 : L / n + 0.02, { bevel: 0.015 })
      }
    }
    g.use(M.limestone, 0xd8ccb8) // gate piers
    for (const px of gate) { const y = G(px, d - 0.2), lo = Math.max(y - 0.8, bed); g.box(px, lo, d - 0.2, 0.62, y + 2.1 - lo, 0.62, { bevel: 0.02 }).box(px, y + 2.1, d - 0.2, 0.78, 0.16, 0.78, { bevel: 0.03 }) }
    // trough beside the first well
    const [tx, tz] = trough, y = G(tx, tz) + 0.03
    g.use(M.marble, 0xddd4c4).box(tx, y, tz, 0.75, 0.5, 2.1, { bevel: 0.02, skip: 'top' })
    for (const [u, v, w, l] of [[-0.31, 0, 0.13, 2.1], [0.31, 0, 0.13, 2.1], [0, -0.98, 0.5, 0.14], [0, 0.98, 0.5, 0.14]]) g.box(tx + u, y + 0.5, tz + v, w, 0.1, l)
    g.use(M.wetstone, 0x6a766c).quad([tx - 0.25, y + 0.52, tz + 0.95], [tx + 0.25, y + 0.52, tz + 0.95], [tx + 0.25, y + 0.52, tz - 0.95], [tx - 0.25, y + 0.52, tz - 0.95])
  }))
}

/**
 * Brick house [x0, x1, z0, z1] over the head of a wallStair(): floor at `head` with an opening from the wall to `out`, `open` metres long from zTop; door on the +X side at doorZ.
 */
export function stairHouse(m, { house, head, wall, out, zTop, open, doorZ, footing = 1.4 }) {
  const [a, b, c, d] = house, T = 0.55, eave = 3.1, ridge = 4.65, mid = (a + b) / 2, lx = b - a, lz = d - c, mats = { back: [M.plaster, 0xe0d4c0, 1, 0.8], reveal: [M.brick, 0xd8c8b8, 0.95, 0.8] }
  m.part('house', { far: 900 }, (g) => {
    const gable = [[0, eave], [lx / 2, ridge], [lx, eave]]
    g.collidable(() => {
      const side = (px, pz, yaw, l, holes, topline, foot = footing) => g.at(px, head, pz, yaw, () => {
        g.use(M.rubble, 0xd8ccb8).wall(l, -foot, foot, T, [], { caps: false })
        g.use(M.brick, 0xe6d8c8).wall(l, 0, eave, T, holes, { mats, topline })
      })
      side(b, d, PI / 2, lz, [{ x: d - doorZ, y: 0, w: 1.3, h: 1.65, arch: 1 }, { x: d - doorZ - 5, y: 1.3, w: 0.8, h: 0.9, arch: 1 }].filter((o) => o.x > 0.8), null)
      side(a, c, -PI / 2, lz, [], null)
      side(b, c, PI, lx, [{ x: lx / 2, y: 1.2, w: 0.9, h: 1.1, arch: 1 }], gable)
      side(a, d, 0, lx, [{ x: lx / 2, y: 1.2, w: 0.9, h: 1.1, arch: 1 }], gable, 0.4) // the stair passes below this one
    })
    // step before the door, open leaf
    g.collidable(() => g.use(M.limestone, 0xd8ccb8).box(b + 0.3, head - 0.6, doorZ, 0.7, 0.42, 1.8, { bevel: 0.02 }).box(b - T / 2, head - 0.2, doorZ, T + 0.1, 0.205, 1.3, { bevel: 0.01 }))
    g.use(M.planks, 0x9a7c5c).at(b - T - 0.02, head + 0.02, doorZ - 0.68, 0.1, () => g.box(-0.62, 0, 0, 1.24, 2.0, 0.06, { bevel: 0.008 }))
    // iron bars in the gable windows
    g.use(M.iron, 0x6a625a)
    for (const pz of [c + 0.28, d - 0.28]) for (const u of [-0.25, 0, 0.25]) g.box(mid + u, head + 1.2, pz, 0.025, 1.5, 0.025)
    // roof
    const o = 0.42, y = (px) => head + ridge + 0.1 - (Math.abs(px - mid) * (ridge - eave)) / (lx / 2), xl = a - o, xr = b + o, z0 = c - 0.3, z1 = d + 0.3
    g.use(M.rooftile, 0xf2dccb).tiles([xr, y(xr), z1], [xr, y(xr), z0], [mid, y(mid), z0], [mid, y(mid), z1], { relief: 2, pitch: 0.32, course: 0.52 }).tiles([xl, y(xl), z0], [xl, y(xl), z1], [mid, y(mid), z1], [mid, y(mid), z0], { relief: 2, pitch: 0.32, course: 0.52 })
    g.use(M.rooftile, 0xe2ccbb).at(mid, y(mid) + 0.02, z0, 0, () => g.tube([[0, 0, 0], [0, 0, z1 - z0]], 0.11, { seg: 8 }))
    g.use(M.planks, 0xa89078, 0.8, 0.6)
    const u = 0.11
    g.quad([mid, y(mid) - u, z1], [mid, y(mid) - u, z0], [xr, y(xr) - u, z0], [xr, y(xr) - u, z1]).quad([xl, y(xl) - u, z1], [xl, y(xl) - u, z0], [mid, y(mid) - u, z0], [mid, y(mid) - u, z1])
    g.use(M.timber, 0x9a8468, 0.85, 0.7)
    for (let k = 0; k <= 4; k++) { const pz = c + T + 0.3 + ((lz - 2 * T - 0.6) * k) / 4; A.beam(g, [a + 0.2, head + eave - 0.1, pz], [b - 0.2, head + eave - 0.1, pz], 0.16, 0.2); for (const s of [a + 0.1, b - 0.1]) A.beam(g, [s, y(s) - 0.24, pz], [mid, y(mid) - 0.24, pz], 0.1, 0.14) }
    // floor round the opening, its edge, and a parapet at the far end
    const h = [wall, out, zTop + 0.02, zTop + open]
    g.collidable(() => {
      g.use(M.paving, 0xe0d4c2).shape(flat([a + T - 0.02, b - T + 0.02, c + T - 0.02, d - T + 0.02]), [box(h)], (px, pz) => [px, head, -pz])
      g.use(M.limestone, 0xd8ccb8)
      g.quad([h[0], head - 0.45, h[3]], [h[0], head - 0.45, h[2]], [h[0], head, h[2]], [h[0], head, h[3]]).quad([h[0], head - 0.45, h[2]], [h[0], head - 0.45, h[3]], [h[0], head, h[3]], [h[0], head, h[2]])
      g.quad([h[1], head - 0.45, h[3]], [h[0], head - 0.45, h[3]], [h[0], head, h[3]], [h[1], head, h[3]]).quad([h[1], head - 0.45, h[2]], [h[1], head - 0.45, h[3]], [h[1], head, h[3]], [h[1], head, h[2]]).quad([h[0], head - 0.45, h[2]], [h[1], head - 0.45, h[2]], [h[1], head, h[2]], [h[0], head, h[2]])
      g.box((h[0] + h[1]) / 2, head, h[3] + 0.1, h[1] - h[0], 0.95, 0.2, { bevel: 0.02 }).box(h[1] - 0.2, head, (h[2] + h[3]) / 2, 0.4, 0.95, h[3] - h[2] - 0.02, { bevel: 0.02 })
    })
  })
}

/**
 * Shallow sail vault over a square of half-width a, cut from a sphere of radius R whose centre lies at y = 0; courses parallel to the sides.
 * well: half-width of a square light well as a fraction of a.
 */
export function sail(g, a, R, { seg = 8, well = 0, mat = M.brick, tint = 0xffffff, ao = 0.85 } = {}) {
  g.use(mat, tint, 1, ao)
  const at = (u, v) => { const q = lerp(well, 1, v); return [lerp(-1, 1, u) * q * a, q * a] }, h = (x, z) => sqrt(R * R - x * x - z * z)
  for (const s of [-1, 1])
    for (const along of [true, false])
      g.surf(seg, seg >> 1, (u, v) => { const [t, q] = at(u, v), y = h(t, q); return along ? [t, y, s * q] : [s * q, y, t] }, { flip: along ? s < 0 : s > 0, uv: (u, v) => { const [t, q] = at(u, v); return [t, R * Math.asin(q / R)] } })
  return g
}

/**
 * Brick arch of a cistern along X, span 2r, `thick` high and `deep` wide, springing at y = 0. wall: height up to which the spandrels are filled, over a bay of length bay.
 */
export function archBand(g, r, { thick = 0.45, deep = 0.8, seg = 14, wall = 0, bay = 0, tint = 0xe6d8c8, ao = 0.85 } = {}) {
  g.use(M.brick, tint, 1, ao).arch(0, 0, 0, r, thick, deep + (wall ? 0.05 : 0), { seg })
  if (!wall) return g
  const line = [[bay / 2, 0], [bay / 2, wall], [-bay / 2, wall], [-bay / 2, 0], ...Array.from({ length: seg + 1 }, (_, i) => [-r * cos((PI * i) / seg), r * sin((PI * i) / seg)])]
  for (const s of [1, -1]) g.shape(line, [], (x, y) => [x, y, (s * deep) / 2], s < 0)
  return g
}
