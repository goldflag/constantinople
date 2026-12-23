// The three great open reservoirs inside the land walls: Aetius (421), Aspar (459) and Mokios (about 500), in world coordinates.
// Sources: Janin, Constantinople byzantine (1964), 203–6; Müller-Wiener, Bildlexikon (1977), 278–9; Crow, Bardill & Bayliss, The Water Supply of
// Byzantine Constantinople (2008), 128–32. Walls about 5 m thick of alternating stone and brick, depth 10 to 15 m.
// How full they stood around 1000 is not recorded; later writers know them as gardens. Here a dam keeps water in one part and the rest is planted (conjecture).
import * as A from './forums/arch.js'
import { M } from '../kit/materials.js'
import { PI, ceil, max, min, random } from '../kit/geom.js'
import { ground, sites, toLocal, toWorld } from './forums/geo.js'
import { noise2, string, weathered } from './forums/masonry.js'
import { amphora, basket } from './forums/portico.js'

const list = [
  // turn: rotates the plan so that the garden lies on +X. dam: position of the dam, level: water above the floor, T: height of the walls
  { id: 'cistern-aspar', title: 'Cistern of Aspar', turn: 0, T: 10.5, dam: 24, level: 3.6, seed: 459, note: 'Aspar\'s reservoir of 459 is a walled square of 152 metres, one of three open basins that stored water for the city.' },
  { id: 'cistern-aetius', title: 'Cistern of Aetius', turn: -PI / 2, T: 11.5, dam: 8, level: 3.2, seed: 421, note: 'The prefect Aetius built this basin of 244 by 85 metres in 421, beside the road to the Gate of Charisius.' },
  { id: 'cistern-mokios', title: 'Cistern of Mokios', turn: 0, T: 11.5, dam: -42, level: 2.8, seed: 500, note: 'The largest open basin, dug under Anastasius near the church of Saint Mokios; today a park fills it.' },
]

export default function build(m) {
  plants(m)
  const trees = []
  for (const c of list) basin(m, c, trees)
  m.extra('trees', trees)
}

function basin(m, c, trees) {
  const site = sites.find((s) => s.id === c.id), s = { x: site.x, z: site.z, yaw: site.yaw + c.turn }, y0 = site.y, { T, dam } = c, r = random(c.seed), tag = c.id.slice(8)
  const q = site.footprint.map((p) => toLocal(s, p)), hx = max(...q.map((p) => Math.abs(p[0]))), hz = max(...q.map((p) => Math.abs(p[1])))
  const gnd = (x, z) => ground(...toWorld(s, [x, z])) - y0, W = ([x, z]) => toWorld(s, [x, z])
  const frame = (g, fn) => g.at(s.x, y0, s.z, s.yaw, fn)
  const put = (name, x, y, z, yaw = 0, o) => { const [a, b] = W([x, z]); m.instance(name, a, y0 + y, b, s.yaw + yaw, o) }
  const age = (g, fn, o = {}) => weathered(g, { seed: c.seed % 97, top: y0 + T, run: 7, lime: 0.55, dark: 0.7, moss: 0.4, blotch: 0.16, wet: (x, y) => { const h = y - y0; return h < c.level + 0.5 ? 0.55 : h < c.level + 2.6 ? 0.25 * noise2(x * 0.5, h, 3) : 0 }, ...o }, () => frame(g, () => fn()))
  // ---------------------------------------------------------------- walls. Side frames: x along the wall, +Z to the middle, inner face at z = −h
  const stairX = 6, IN = 3.3 // the walls stand a little inside the excavation, whose slope would show otherwise
  for (let k = 0; k < 4; k++) {
    const h = (k % 2 ? hx : hz) - IN, half = (k % 2 ? hz : hx) - IN, n = Math.round((2 * half) / 38), L = (2 * half) / n, side = (g, fn) => g.at(0, 0, 0, (k * PI) / 2, fn)
    const rim = (x) => { let t = -9; for (const o of [4.2, 5.5, 7]) { const z = -h - IN - o, a = (k * PI) / 2; t = max(t, gnd(x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a))) } return t }
    for (let i = 0; i < n; i++) {
      const x0 = -half + i * L, x1 = x0 + L, name = `${tag}-${k}-${i}`
      const face = (g, dx, dy) => { const a = ceil(L / dx), b = ceil((T + 0.6) / dy); for (let u = 0; u < a; u++) for (let v = 0; v < b; v++) { const X = [x0 + (u * L) / a, x0 + ((u + 1) * L) / a], Y = [-0.6 + ((T + 0.3) * v) / b, -0.6 + ((T + 0.3) * (v + 1)) / b]; g.use(M.bands, 0xe4dccc, 1, v ? 1 : 0.8).quad([X[0], Y[0], -h], [X[1], Y[0], -h], [X[1], Y[1], -h], [X[0], Y[1], -h]) } }
      const back = (g, step) => { // top of the wall, and where the ground lies higher a rubble wall holds the bank
        const segs = Array.from({ length: step }, (_, j) => [x0 + (j * L) / step, x0 + ((j + 1) * L) / step])
        const tall = (x, e) => max(rim(x + 0.1), rim(e - 0.1), rim((x + e) / 2)), E = (x, e) => (tall(x, e) > T + 0.45 ? 5.3 : 8.7)
        if (i === 0) segs.unshift([x0 - E(x0 - 5, x0), x0])
        if (i === n - 1) segs.push([x1, x1 + E(x1, x1 + 5)])
        const T0 = c.T, d = (k % 2) * 0.012
        for (const [x, e] of segs) {
          const hi = tall(x, e), bank = hi > T0 + 0.45, T = T0 - d
          g.use(M.paving, 0xe4dccc).quad([x, T, -h - 0.7], [e, T, -h - 0.7], [e, T, -h - (bank ? 4.6 : 5.2)], [x, T, -h - (bank ? 4.6 : 5.2)])
          if (bank) {
            const t = hi + 0.95, mid = (x + e) / 2
            g.use(M.rubble, 0xe0d6c4).box(mid, T - 1, -h - 4.9, e - x + 0.01, t - T + 1, 0.8, { skip: 'bottom' })
            g.use(M.limestone, 0xccc6b8).box(mid, t, -h - 4.9, e - x - 0.01, 0.16, 0.96, { bevel: 0.03 })
            g.use(M.dirt, 0xf0e6d6).quad([x, hi - 0.05, -h - 5.25], [e, hi - 0.05, -h - 5.25], [e, hi - 0.02, -h - 8.8], [x, hi - 0.02, -h - 8.8])
          } else if (hi > T - 0.04) g.use(M.bands, 0xe4dccc).quad([x, T, -h - 5.2], [e, T, -h - 5.2], [e, T - 1, -h - 5.21], [x, T - 1, -h - 5.21]) // the ground outside is as high as the wall
          else g.use(M.dirt, 0xf0e6d6).quad([x, T, -h - 5.2], [e, T, -h - 5.2], [e, T, -h - 8.7], [x, T, -h - 8.7]).use(M.bands, 0xe4dccc).quad([e, T - 5, -h - 8.7], [x, T - 5, -h - 8.7], [x, T, -h - 8.7], [e, T, -h - 8.7])
        }
      }
      const cell = Math.max(4, Math.round(L / 6))
      m.part(name, { far: 190 }, (g) => age(g, () => side(g, () => {
        face(g, 2.1, 1.25)
        g.use(M.limestone, 0xc4beb0).box((x0 + x1) / 2, -0.3, -h + 0.4, L, 0.85, 0.9, { bevel: 0.04, skip: 'back left right' })
        string(g, x0, x1, T - 0.3, 0.3, -h, 0.1, { tint: 0xd2ccc0, deep: 0.75, lost: 0.03 })
        g.solid = true; back(g, cell); g.solid = false
      })))
      m.part(name + '-far', { near: 190 }, (g) => age(g, () => side(g, () => { face(g, 13, 4); string(g, x0, x1, T - 0.3, 0.3, -h, 0.1, { level: 1, tint: 0xd2ccc0, deep: 0.75 }); back(g, cell >> 1) })))
      m.collide((g) => frame(g, () => side(g, () => g.box((x0 + x1) / 2, -1, -h - 2.6, L, T + 1, 5.2))))
    }
    if (k !== 3) continue
    // ---------------------------------------------------------------- stair down into the garden, and steps up from outside
    const steps = Math.round(T / 0.17), rise = T / steps, run = 0.3, lo = rim(stairX + 1.3)
    m.part(tag + '-stair', { far: 260 }, (g) => age(g, () => side(g, () => {
      g.at(stairX - steps * run, 0, -h + 1.2, -PI / 2, () => g.use(M.limestone, 0xd2ccc0).stairs(0, 0, 0, 2.4, steps, rise, run))
      g.collidable(() => g.use(M.bands, 0xe4dccc).box(stairX + 1.4, -0.5, -h + 1.2, 2.8, T + 0.2, 2.4, { skip: 'top bottom' }))
      // landing of worn slabs, with a parapet on the two sides above the drop
      const row = random(c.seed + 3)
      for (let j = 0, z = -h - 0.05; j < 4; j++, z += 0.625) for (let i = 0, x = stairX - 0.05; x < stairX + 2.8; i++) { const w = min(stairX + 2.85 - x, i ? row.range(0.8, 1.15) : j % 2 ? 0.55 : 1.0), e = stairX + 2.85 - x - w < 0.35 ? stairX + 2.85 - x : w; g.use(M.limestone, row.pick([0xd2ccc0, 0xc4bcac, 0xdad2c2, 0xbcb6aa])).box(x + e / 2, T - 0.28, z + 0.3125, e - 0.008, 0.28 - row() * 0.008, 0.617, { bevel: 0.014, skip: 'bottom' }); x += e }
      g.collidable(() => {
        for (const [x, z, w, d] of [[stairX + 1.4, -h + 2.28, 2.86, 0.3], [stairX + 2.68, -h + 1.02, 0.3, 2.2]]) g.use(M.ashlar, 0xd6d0c4).box(x, T - 0.05, z, w, 0.8, d, { skip: 'bottom' }).use(M.limestone, 0xccc6b8).box(x, T + 0.74, z, w + 0.1, 0.14, d + 0.1, { bevel: 0.03 })
      })
      if (lo < T - 0.3) { const e = Math.max(1, Math.round((T - lo) / 0.17)), w = 3.2; g.at(stairX + 1.4, lo, -h - 8.7 - e * 0.32, PI, () => g.use(M.limestone, 0xd2ccc0).stairs(0, 0, 0, w, e, (T - lo) / e, 0.32)) }
    })))
    const [px, pz] = W([h + 2.4, stairX + 1.4]) // side 3 lies on +X, its x axis runs along +Z
    m.stop(tag, { title: c.title, x: px, y: y0 + T, z: pz, yaw: -PI / 2 - s.yaw, pitch: -0.18, note: c.note })
  }
  // ---------------------------------------------------------------- dam and water
  const IZ = hz - IN, IX = hx - IN, H = c.level + 0.75
  m.part(tag + '-dam', {}, (g) => age(g, () => {
    const n = Math.round((2 * IZ) / 2.6), w = (2 * IZ) / n
    for (let i = 0; i < n; i++) for (let v = 0; v < 3; v++) { const a = -IZ + i * w, b = a + w, ya = -0.4 + ((H + 0.4) * v) / 3, yb = -0.4 + ((H + 0.4) * (v + 1)) / 3; g.use(M.ashlar, 0xd6d0c4).quad([dam + 1.1, ya, b], [dam + 1.1, ya, a], [dam + 1.1, yb, a], [dam + 1.1, yb, b]).quad([dam - 1.1, ya, a], [dam - 1.1, ya, b], [dam - 1.1, yb, b], [dam - 1.1, yb, a]) }
    for (let i = 0; i < n; i++) g.use(M.limestone, [0xccc6b8, 0xc2bcae, 0xd4cfc2][r.int(3)]).box(dam, H - 0.02, -IZ + (i + 0.5) * w, 2.5, 0.26, w - 0.012, { bevel: 0.03 })
    for (let z = -IZ + 5; z < IZ - 3; z += 8.2) if (Math.abs(z) > 2.5) g.use(M.ashlar, 0xd0cabd).prism([[dam + 1, z - 0.8], [dam + 2.1, z - 0.8], [dam + 2.1, z + 0.8], [dam + 1, z + 0.8]], -0.4, H - 0.7).use(M.limestone, 0xccc6b8).quad([dam + 2.12, H - 0.7, z + 0.82], [dam + 2.12, H - 0.7, z - 0.82], [dam + 1.05, H - 0.1, z - 0.82], [dam + 1.05, H - 0.1, z + 0.82])
    // sluice: a bronze spout under a round-headed niche, and the channel that waters the beds
    g.at(dam + 1.1, 0, 0, PI / 2, () => { g.use(M.limestone, 0xd4cfc2).arch(0, 1.5, 0, 0.75, 0.3, 0.16, { seg: 12 }).box(-0.9, 0, 0.08, 0.3, 1.5, 0.18).box(0.9, 0, 0.08, 0.3, 1.5, 0.18).use(M.bronze, 0x8a7a58).box(0, 0.35, 0.03, 1.2, 1.1, 0.06); g.use(M.timber, 0x9a8468).box(0, 0.35, 0.09, 0.14, 2.4, 0.08) })
  }))
  m.collide((g) => frame(g, () => g.box(dam, -1, 0, 2.4, H + 1.2, 2 * IZ)))
  const x1 = IX - 4, chan = (g) => { for (const z of [-0.62, 0.62]) g.use(M.limestone, 0xccc6b8).box((dam + 1.1 + x1) / 2, 0, z, x1 - dam - 1.1, 0.34, 0.26, { bevel: 0.03 }) }
  m.part(tag + '-channel', { far: 400 }, (g) => age(g, () => chan(g), { lime: 0.1, moss: 0.8 }))
  const poly = [[-IX, -IZ], [dam - 1, -IZ], [dam - 1, IZ], [-IX, IZ]], runnel = [[dam + 1.1, -0.5], [x1, -0.5], [x1, 0.5], [dam + 1.1, 0.5]]
  // Stand-ins for the water surface, replaced by world.water.still() from the `water` list.
  m.part('water-' + tag, { shadow: false }, (g) => frame(g, () => { g.use(M.wetstone, 0x4e6258, 1).quad(...poly.map(([x, z]) => [x, c.level, z]).reverse()).use(M.wetstone, 0x5a6656).quad(...runnel.map(([x, z]) => [x, 0.22, z]).reverse()) }))
  const water = (m.more.water ??= [])
  water.push({ poly: poly.map(W), y: y0 + c.level, sky: true, tint: 0x7d9a7c, ripple: 0.5 }, { poly: runnel.map(W), y: y0 + 0.22, sky: true, tint: 0x9db8a4, ripple: 0.4 })
  // ---------------------------------------------------------------- the garden: beds between paths
  const gx0 = dam + 4.2, gx1 = IX - 4.4, nx = Math.max(2, Math.round((gx1 - gx0) / 14)), nz = Math.round((2 * IZ - 5) / 13), px = (gx1 - gx0) / nx, pz = (2 * IZ - 5) / nz
  const beds = []
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const a = gx0 + i * px + 0.8, b = a + px - 1.6, z0 = -IZ + 2.5 + j * pz + 0.7, z1 = z0 + pz - 1.4
    if (z0 < 1 && z1 > -1) { if (1 - z0 > z1 + 1) beds.push([a, b, z0, -1.1, r.int(5)]); else beds.push([a, b, 1.1, z1, r.int(5)]) } else beds.push([a, b, z0, z1, r.int(5)])
  }
  m.part(tag + '-beds', { shadow: false }, (g) => frame(g, () => {
    g.use(M.dirt, 0xf4ead8).quad([dam + 1, 0.05, IZ], [IX, 0.05, IZ], [IX, 0.05, -IZ], [dam + 1, 0.05, -IZ])
    for (const [a, b, z0, z1, kind] of beds) {
      if (z1 - z0 < 2) continue
      if (kind === 2 || kind === 4) { g.use(kind === 2 ? M.grass : M.drygrass, kind === 2 ? 0xc8d0a8 : 0xdcd8a4).quad([a, 0.1, z1], [b, 0.1, z1], [b, 0.1, z0], [a, 0.1, z0]); continue }
      const n = Math.round((z1 - z0) / 0.85) // ridges along x
      g.use(M.soil, 0xe8dccb).surf(1, n * 4, (u, v) => [a + (b - a) * u, 0.19 + 0.1 * Math.cos(v * n * 2 * PI + PI), z1 + (z0 - z1) * v], { flip: false })
    }
  }))
  m.collide((g) => frame(g, () => g.quad([dam + 1, 0.05, IZ], [IX, 0.05, IZ], [IX, 0.05, -IZ], [dam + 1, 0.05, -IZ])))
  for (const [a, b, z0, z1, kind] of beds) {
    if (z1 - z0 < 2) continue
    if (kind === 2) { for (let x = a + 2.2; x < b - 1.4; x += 5) for (let z = z0 + 2.2; z < z1 - 1.4; z += 4.8) if (r() > 0.1) trees.push([r.pick(['fruit', 'fruit', 'olive', 'fig', 'pomegranate']), ...W([x + r.range(-0.4, 0.4), z + r.range(-0.4, 0.4)]).map((v) => +v.toFixed(2)), +r.range(3.2, 5.6).toFixed(1)]); continue }
    if (kind === 4) { // mown grass or straw, set up in cocks to dry
      for (let x = a + 1.8; x < b - 1; x += 3.1) for (let z = z0 + 1.6; z < z1 - 1; z += 3.2) if (r() > 0.25) put('haycock', x + r.range(-0.5, 0.5), 0.09, z + r.range(-0.5, 0.5), r() * 6, { scale: r.range(0.75, 1.15), tint: r.pick([0xffffff, 0xf0e4c8, 0xe4dcb8]) })
      continue
    }
    const n = Math.round((z1 - z0) / 0.85), name = kind === 3 ? 'leek' : 'cabbage', step = kind === 3 ? 0.42 : 0.62, tone = r.pick([0xffffff, 0xe8f0d8, 0xd8e4e4, 0xf4e8d0])
    for (let k = 0; k < n; k++) for (let x = a + 0.3; x < b; x += step) if (r() > 0.09) put(name, x + r.range(-0.06, 0.06), 0.27, z1 + ((z0 - z1) * (k + 0.5)) / n + r.range(-0.05, 0.05), r() * 6, { scale: r.range(0.7, 1.2), tint: tone })
  }
  for (let z = -IZ + 4; z < IZ; z += 9) if (Math.abs(z - stairX) > 30 || z > stairX + 4) trees.push(['cypress', ...W([IX - 2.1, z]).map((v) => +v.toFixed(2)), +r.range(9, 13).toFixed(1)])
  // gardener's hut, tools and baskets
  m.part(tag + '-hut', { far: 700 }, (g) => frame(g, () => g.at(dam + 4.6, 0, -IZ + 5.2, PI / 2, () => {
    g.solid = true
    g.use(M.plasterWorn, 0xe8dcc4).at(-3, 0, 1.9, 0, () => g.wall(6, -0.3, 3, 0.45, [{ x: 1.6, y: 0, w: 1.0, h: 2.05 }, { x: 4.3, y: 1.1, w: 0.7, h: 0.8 }]))
    for (const [x, yaw, w] of [[3, PI / 2, 3.8], [-3, -PI / 2, 3.8]]) g.at(x, 0, 0, yaw, () => g.at(-w / 2, 0, 0, 0, () => g.wall(w, -0.3, 3, 0.45, [])))
    g.at(0, 0, -1.9, PI, () => g.at(-3, 0, 0, 0, () => g.wall(6, -0.3, 3, 0.45, [])))
    g.solid = false
    A.tiled(A.tiled(g.use(M.rooftile, 0xf0dcc8), [-3.4, 2.65, 2.45], [3.4, 2.65, 2.45], [3.4, 3.6, 0], [-3.4, 3.6, 0], { relief: 1 }), [3.4, 2.65, -2.45], [-3.4, 2.65, -2.45], [-3.4, 3.6, 0], [3.4, 3.6, 0], { relief: 1 })
    g.use(M.planks, 0x9a8266).quad([-3.4, 2.62, -2.45], [3.4, 2.62, -2.45], [3.4, 2.62, 2.45], [-3.4, 2.62, 2.45])
    for (const x of [-3, 3]) g.use(M.plasterWorn, 0xe8dcc4).quad(...(x > 0 ? [[x, 2.6, 1.9], [x, 2.6, -1.9], [x, 3.5, 0], [x, 3.5, 0]] : [[x, 2.6, -1.9], [x, 2.6, 1.9], [x, 3.5, 0], [x, 3.5, 0]]))
    basket(g, 0.4, 0.05, 2.6, 0.3, 0.28, 0, [M.cloth, 0x8aa060, 0.05]); basket(g, 1.1, 0.05, 2.7, 0.26, 0.24, 0, [M.cloth, 0xb85a34, 0.04]); amphora(g, 2.4, 0.05, 2.5, 1.2, 0, { yaw: 1 })
  })))
  m.zone(c.title, [[-hx - 4, -hz - 4], [hx + 4, -hz - 4], [hx + 4, hz + 4], [-hx - 4, hz + 4]].map(W), y0 - 3, y0 + 40)
  m.zone('water:' + tag, poly.map(W), y0, y0 + c.level)
}

function plants(m) {
  const leaf = (g, a, len, w, up, curl, n) => g.at(0, 0, 0, a, () => { for (const flip of [false, true]) g.surf(2, n, (u, v) => { const k = Math.sqrt(Math.max(0.02, 1 - (1.72 * min(1, 0.06 + v * 0.94) - 0.8) ** 2)) * w; return [(u - 0.5) * k * 2, up * v - curl * v * v + 0.12 * k * Math.abs(u - 0.5) + (flip ? -0.002 : 0), 0.02 + len * v] }, { flip }) })
  m.proto('cabbage', [{ far: 9, build: (g) => { for (let i = 0; i < 11; i++) { const k = i / 11; g.use(M.cloth, [0x7c9a6c, 0x89a878, 0x9ab684][(i / 4) | 0], 1, 0.7 + 0.3 * k); leaf(g, i * 2.4, 0.3 - 0.17 * k, 0.12 - 0.04 * k, 0.16 + 0.16 * k, 0.12 - 0.05 * k, 4) } } }, { far: 34, build: (g) => { g.use(M.cloth, 0x7f9d70, 0.95, 0.8); for (let i = 0; i < 6; i++) leaf(g, i * 1.05, 0.28 - (i % 2) * 0.1, 0.12, 0.13 + (i % 2) * 0.12, 0.08, 2) } }, { far: 110, build: (g) => g.use(M.cloth, 0x728f62, 0.9).lathe([[0.27, 0.02], [0.2, 0.14], [0, 0.17]], { seg: 5 }) }], { shadow: 1 })
  // haycock: a rough heap with single stalks standing out
  const heap = (seg, rows, stalks) => (g) => {
    const f = (u, v) => { const a = u * 2 * PI, k = Math.sqrt(1 - v ** 2.2) * (1 - 0.35 * v) * (0.62 + 0.05 * Math.sin(a * 5 + v * 6) + 0.035 * Math.sin(a * 11 - v * 13)); return [k * Math.sin(a), v * 0.92 + 0.02 * Math.sin(a * 7), k * Math.cos(a)] }
    g.use(M.drygrass, 0xf6e6b8, 1).surf(seg, rows, f)
    const r = random(41)
    for (let i = 0; i < stalks; i++) { const u = r(), v = r() * 0.9, p = f(u, v), a = u * 2 * PI + r.range(-0.8, 0.8), l = r.range(0.1, 0.28), up = r.range(-0.12, 0.1), w = 0.004, d = [Math.sin(a) * l, up, Math.cos(a) * l]; for (const s of [1, -1]) g.use(M.cloth, r.pick([0xd8c084, 0xbfa468])).quad([p[0] * 0.96, p[1] - w * s, p[2] * 0.96], [p[0] + d[0], p[1] + d[1] - w * s, p[2] + d[2]], [p[0] + d[0], p[1] + d[1] + w * s, p[2] + d[2]], [p[0] * 0.96, p[1] + w * s, p[2] * 0.96]) }
  }
  m.proto('haycock', [{ far: 26, build: heap(22, 8, 70) }, { far: 90, build: heap(11, 4, 0) }, { far: 420, build: heap(6, 2, 0) }], { shadow: 1 })
  m.proto('leek', [{ far: 24, build: (g) => { for (let i = 0; i < 6; i++) { g.use(M.cloth, i % 2 ? 0x7a9c60 : 0x6a8f58); leaf(g, i * 1.05, 0.1 + 0.02 * i, 0.02, 0.42 - 0.02 * i, 0.1, 2) } } }, { far: 80, build: (g) => { g.use(M.cloth, 0x6f9358); for (const a of [0, 2.1, 4.2]) leaf(g, a, 0.12, 0.035, 0.38, 0.08, 1) } }], { shadow: 1 })
}
