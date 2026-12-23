// Harbours and landing places about 1000. World coordinates, y = 0 is the sea. Ships are another model; berths stay free and are
// listed in public/data/berths.json.
//
// Sources: W. Müller-Wiener, Die Häfen von Byzantion, Konstantinupolis, Istanbul (1994); C. Mango, The Shoreline of Constantinople in
// the Fourth Century (2001); U. Kocabaş, The Yenikapı Shipwrecks (IJNA 44, 2015); E. Ginalis et al., Harbours of Byzantium (2019).
// Known: places of the basins; Theodosius mostly silted (Yenikapı), Prosphorion filled in and built over, harbour of Julian/Sophia
// dredged and in use, Neorion the arsenal, a chain-closed Kontoskalion. Conjecture: quay lines, jetties, the arched form of the Sophia
// mole (arched moles are described for other harbours), lighthouse, slipways, sheds.
import { writeFileSync } from 'node:fs'
import { M } from '../kit/materials.js'
import { PI, cos, hypot, lerp, max, random, sin } from '../kit/geom.js'
import { geo, ground, heading, seaRun } from './walls/place.js'
import { riprap } from './walls/shore.js'
import { plants, tidy } from './walls/parts.js'
import { bandRows, face } from './walls/masonry.js'
import { BOLLARDS, arcade, bar, harbourProtos, hullOnStocks, lighthouse, offset, quay, wallFace } from './walls/quays.js'
import { goodsProtos } from './walls/goods.js'
import { layout } from './wharf.js'

/** How far two berths reach into each other (separating axes); negative when they are apart. */
function overlap(p, q) {
  const axes = (b) => [[sin(b.yaw), cos(b.yaw), b.length / 2], [cos(b.yaw), -sin(b.yaw), b.beam / 2]], P = axes(p), Q = axes(q)
  const reach = (A, n) => A.reduce((r, [x, z, h]) => r + h * Math.abs(x * n[0] + z * n[1]), 0)
  return Math.min(...[...P, ...Q].map((n) => reach(P, n) + reach(Q, n) - Math.abs((q.x - p.x) * n[0] + (q.z - p.z) * n[1])))
}

export default function build(m) {
  const H = ground(), all = geo().harbours, find = (re) => all.find((h) => re.test(h.name)), berths = []
  harbourProtos(m)
  goodsProtos(m)
  riprap(m)
  const sign = (P) => (P.reduce((t, a, i) => { const b = P[(i + 1) % P.length]; return t + a[0] * b[1] - b[0] * a[1] }, 0) > 0 ? 1 : -1) // normal (dz, −dx)·s points out of the basin
  const ring = (P, a, b) => { const out = []; for (let i = a; ; i = (i + 1) % P.length) { out.push(P[i]); if (i === b) return out } }
  /** Jetties and berths along a quay: every `gap` metres a timber jetty into the basin, ships lie between them. */
  const front = (name, q, line, s, { every = 34, y = 1.75, len = 24, first = 0.5, jetties = true, d0 = -3 } = {}) => {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]), [nx, nz] = q.nor(i), n = Math.floor(l / every)
      for (let j = 0; j < max(n, l > 26 ? 1 : 0); j++) {
        const t = (j + first) / max(1, n), [x, z] = q.at(i, t, d0), ex = x - nx * len, ez = z - nz * len
        const free = H(ex, ez) < -0.9 && H(x - nx * len * 0.5, z - nz * len * 0.5) < -0.6
        if (jetties && free && l > 40) {
          m.instance('jetty', x, y - 0.12, z, Math.atan2(-nx, -nz))
          for (const k of BOLLARDS) { const posts = m.protos.get(k); posts.instances = posts.instances.filter((o) => hypot(o.m[3] - x, o.m[11] - z) > 2.2) } // none in the way onto the jetty
          m.collide((g) => { const w = 1.7, p = (u, v) => [x - nx * u + nz * v, y - 0.1, z - nz * u - nx * v]; g.quad(p(0, -w), p(len, -w), p(len, w), p(0, w)) })
          for (const e of [-1, 1]) berths.push({ harbour: name, x: +(x - nx * 13 + nz * e * 5).toFixed(1), z: +(z - nz * 13 - nx * e * 5).toFixed(1), yaw: +Math.atan2(nx, nz).toFixed(3), length: 20, beam: 6 })
        } else if (l > 22) {
          m.instance('water-steps', x, y, z, Math.atan2(-nx, -nz))
          m.collide((g) => g.at(x, y, z, Math.atan2(-nx, -nz), () => { g.quad([-2.4, 0, 1.47], [-2.4, 0, 0], [1.2, -2.4, 0], [1.2, -2.4, 1.47]); g.box(1.95, -3, 0.72, 1.5, 0.6, 1.5) }))
          if (H(x - nx * 6, z - nz * 6) < -0.7) berths.push({ harbour: name, x: +(x - nx * 4 - nz * 14).toFixed(1), z: +(z - nz * 4 + nx * 14).toFixed(1), yaw: +Math.atan2(nz, -nx).toFixed(3), length: 22, beam: 6 })
        }
      }
    }
  }
  const stones = (line, d, s, rnd) => { for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]), nx = (s * (b[1] - a[1])) / l, nz = (-s * (b[0] - a[0])) / l; for (let t = 2.6; t < l; t += 5.4) m.instance('riprap' + rnd.int(3), a[0] + ((b[0] - a[0]) * t) / l + nx * d, -0.1, a[1] + ((b[1] - a[1]) * t) / l + nz * d, Math.atan2(nx, nz)) } }
  const rnd = random(77)
  /**
   * Gear and cargo along the rear of a quay, `gap` metres apart: nets hung out to dry, anchors, jars, sacks, timber. d: how far from the harbour line.
   * off: [segment, from, to] stretches in metres that stay empty.
   */
  const gear = (q, line, y, { d = 4.6, gap = 9, seed = 1, kinds = ['g-nets', 'g-jars-few', 'net-heap', 'g-anchors', 'g-sacks', 'net-heap', 'g-nets', 'boards', 'g-jars-few', 'g-barrels', 'g-stone'], off = [], skip = 0.3 } = {}) => {
    const r = random(seed * 91), DEPTH = { 'g-nets': 0.5, 'g-boat': 1.2 }
    for (let i = 0; i + 1 < line.length; i++) {
      const l = hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]), [nx, nz] = q.nor(i)
      for (let u = 5 + r() * 5; u < l - 5; u += gap * r.range(0.75, 1.6)) {
        if (r() < skip || off.some(([k, a, b]) => k === i && u > a && u < b)) continue
        const kind = r.pick(kinds), e = d + r.range(-0.4, 0.4) + (DEPTH[kind] ?? 0), [x, z] = q.at(i, u / l, e)
        m.instance(kind, x, y - 0.01, z, Math.atan2(-nx, -nz) + r.range(-0.16, 0.16) + (r() < 0.5 ? PI : 0))
      }
      // Coils of rope beside the bollards
      for (let j = 0, k = max(1, Math.floor(l / 10.5)); j < k; j++) if (r() < 0.45) { const [x, z] = q.at(i, (j + 0.5) / k, (q.d0 ?? -3) + 2.05); m.instance('coil', x + r.range(-0.5, 0.5), y, z + r.range(-0.5, 0.5), r() * 6, { tint: r.pick([0xffffff, 0xd8ccb4]) }) }
    }
  }

  // ---------------------------------------------------------------- Kontoskalion
  {
    const P = find(/Kontoskalion/).poly, s = sign(P), line = ring(P, 0, 7), mole = [...ring(P, 8, 11), P[0]]
    const q = quay(m, 'kontoskalion', line, { s, seed: 3, ends: [false, true] })
    front('Kontoskalion', q, line, s)
    const w = quay(m, 'kontoskalion-mole', mole, { s, d0: -1.6, d1: 13.4, y: 2.05, double: true, ends: [true, false], seed: 21 })
    front('Kontoskalion', w, mole, s, { y: 2.05, jetties: false, d0: -1.6, every: 40 })
    stones(mole, 15.4, s, rnd)
    const [x, z] = w.at(0, 0.09, 6.2)
    gear(q, line, 1.75, { seed: 3 })
    gear(w, mole, 2.05, { seed: 8, d: 9.7, gap: 13, off: [[0, 0, 16], [0, 34, 56], [1, 8, 36], [1, 42, 66], [2, 26, 50]] })
    lighthouse(m, x, 2.05, z, Math.atan2(mole[0][0] - mole[1][0], mole[0][1] - mole[1][1]) + PI / 2, { id: 'lighthouse', h: 15.5 })
    for (const [i, t] of [[0, 0.62], [1, 0.3], [1, 0.72], [2, 0.5]]) { const [a, b] = w.at(i, t, 8.6), [u, v] = w.nor(i); m.instance('shed', a, 2.05, b, Math.atan2(-u, -v)) }
    const eye = w.at(0, 0.42, 1.2)
    m.stop('kontoskalion', { title: 'Harbour of Kontoskalion', x: eye[0], y: 2.07, z: eye[1], yaw: heading(eye, [x, z]), pitch: 0.12, note: 'One of the open harbours on the Marmara, used by the war fleet and by merchants. The light on the mole is an assumption; a beacon is only recorded for the palace.' })
  }
  // ---------------------------------------------------------------- Harbour of Julian, later of Sophia
  {
    const P = find(/Julian/).poly, s = sign(P), line = ring(P, 1, 11)
    const q = quay(m, 'sophia', line, { s, seed: 5 })
    front('Harbour of Sophia', q, line, s)
    gear(q, line, 1.75, { seed: 6 })
    const a = P[12], b = P[0], l = hypot(b[0] - a[0], b[1] - a[1]), at = (u) => [lerp(a[0], b[0], u / l), lerp(a[1], b[1], u / l)]
    arcade(m, 'sophia-east', at(-4), at(l / 2 - 14), { seed: 1 })
    arcade(m, 'sophia-west', at(l / 2 + 14), at(l + 4), { seed: 4 })
    // Ways up onto the moles: from the landing before the Iron Gate, and from the end of the western quay.
    root(m, 'sophia-root-e', at(-4), Math.atan2(-(b[1] - a[1]), b[0] - a[0]), { x0: -17, x1: -5.4, z0: -4.2, z1: 2, y: 1.3, up: 9, block: 1.9, w: 3.4, skirt: 1.4, seed: 61 })
    root(m, 'sophia-root-w', [-868.4, 675.4], -PI / 2, { x0: -17.7, x1: -2.3, z0: -2.2, z1: 2.2, y: 1.76, up: 7, block: 0, w: 4, skirt: 0, seed: 66 })
    for (const [u, d] of [[-8, 4.4], [-13.2, 4.2]]) { const [x, z] = at(-4 + u + 0.0), k = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], f = k[1] < 0 ? -1 : 1; m.instance('riprap' + rnd.int(3), x + k[0] * f * d, -0.1, z + k[1] * f * d, Math.atan2(k[0] * f, k[1] * f)) }
    const eye = q.at(4, 0.5, 1)
    m.stop('harbour-sophia', { title: 'Harbour of Sophia', x: eye[0], y: 1.77, z: eye[1], yaw: heading(eye, at(l / 2)), pitch: 0.04, note: 'Emperor Julian had this basin dug in 362, and Justin II dredged it and named it after his wife Sophia. The arches let the current through and slowed the silting.' })
  }
  // ---------------------------------------------------------------- Harbour of the Boukoleon
  {
    const P = find(/Boukoleon/).poly, s = sign(P), east = ring(P, 3, 5), west = [P[6], P[7], P[8], P[0]]
    for (const [k, line, ends] of [['east', east, [false, true]], ['west', west, [true, false]]]) quay(m, 'boukoleon-' + k, line, { s, d0: -1.6, d1: 10.6, y: 2.05, double: true, ends, seed: k === 'east' ? 31 : 36 })
    stones(east, 12.6, s, rnd)
    stones(west, 12.6, s, rnd)
    berths.push({ harbour: 'Boukoleon', x: -330, z: 712, yaw: 1.35, length: 32, beam: 7 })
  }
  // ---------------------------------------------------------------- Neorion with the arsenal
  neorion(m, find(/Neorion/).poly, { sign, ring, front, gear, stones, rnd, H, berths })
  // ---------------------------------------------------------------- Harbour of Theodosius, mostly silted
  {
    plants(m)
    const P = find(/Theodosius/).poly, s = sign(P), line = ring(P, 13, 16)
    const q = quay(m, 'theodosius', line, { s, seed: 9, ends: [true, true] })
    front('Harbour of Theodosius', q, line, s, { every: 30 })
    gear(q, line, 1.75, { seed: 13, kinds: ['g-nets', 'net-heap', 'net-heap', 'g-boat', 'g-anchors', 'g-jars-few', 'g-sacks'] })
    // Mud banks with reeds where the Lycus brought its silt
    const inner = [[-2560, 420, 62, 34, 0.5], [-2592, 372, 46, 26, 1.2], [-2520, 330, 54, 24, 0.2], [-2455, 300, 44, 22, -0.3], [-2500, 392, 38, 18, 0.9]]
    m.part('mud', {}, (g) => inner.forEach(([x, z, a, b, w], i) => g.use(M.soil, 0xa8997c, 0.9).at(x, 0, z, w, () => g.surf(26, 5, (u, v) => { const t = u * 2 * PI, k = v * (1 + 0.16 * sin(t * 3 + i) + 0.09 * sin(t * 7 + i * 2)); return [cos(t) * a * k * 0.5, 0.42 - 2.6 * v ** 3, sin(t) * b * k * 0.5] }, { flip: false }))))
    reeds(m)
    const spot = (x, z) => { const k = 0.8 + rnd() * 0.6; m.instance('reeds' + rnd.int(2), x, max(-0.35, H(x, z)) - 0.05, z, rnd() * 6, { scale: [k, k * (0.8 + rnd() * 0.4), k], tint: rnd.pick([0xffffff, 0xe6e2c4, 0xd4d8b0]) }) }
    for (const [x, z, a, b, w] of inner) for (let i = 0; i < 46; i++) { const t = rnd() * 2 * PI, k = 0.62 + rnd() * 0.42, u = cos(t) * a * 0.5 * k, v = sin(t) * b * 0.5 * k; m.instance('reeds' + rnd.int(2), x + u * cos(w) + v * sin(w), 0.0, z - u * sin(w) + v * cos(w), rnd() * 6, { scale: 0.8 + rnd() * 0.5, tint: rnd.pick([0xffffff, 0xe6e2c4, 0xd4d8b0]) }) }
    const shore = ring(P, 5, 13)
    for (let i = 0; i + 1 < shore.length; i++) { const a = shore[i], b = shore[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]), nx = (s * (b[1] - a[1])) / l, nz = (-s * (b[0] - a[0])) / l; for (let t = 0; t < l; t += 1.7) if (rnd() < 0.8) { const d = -4.5 + rnd() * 6; spot(a[0] + ((b[0] - a[0]) * t) / l + nx * d, a[1] + ((b[1] - a[1]) * t) / l + nz * d) } }
    const eye = q.at(1, 0.6, 0.5)
    m.stop('harbour-theodosius', { title: 'Harbour of Theodosius', x: eye[0], y: 1.77, z: eye[1], yaw: heading(eye, [-2540, 380]), pitch: 0.02, note: 'The largest harbour of late antiquity was choked by the mud of the Lycus. Small merchantmen still used its eastern corner; 37 of them were found at Yenikapi after 2004.' })
  }
  // ---------------------------------------------------------------- Landing stages
  {
    /** Timber jetty from the land point (x, z) out along (nx, nz): its root lies where the ground sinks to the shore. */
    const landing = (name, x, z, nx, nz, { load = false } = {}) => {
      let d = 0
      const at = (u, v = 0) => [x + nx * u + nz * v, z + nz * u - nx * v]
      while (d < 45 && H(...at(d)) > 0.45) d += 0.5
      if (d >= 45 || H(...at(d + 19.5)) > -0.7) return
      const p = at(d - 2.5), y = max(1.15, H(...p) + 0.08), yaw = Math.atan2(nx, nz), v = (a, b, c) => { const q = at(d - 2.5 + a, b); return [q[0], c, q[1]] }
      m.instance('jetty', p[0], y, p[1], yaw)
      m.collide((g) => g.quad(v(0, -1.7, y), v(24, -1.7, y), v(24, 1.7, y), v(0, 1.7, y)).quad(v(-1.6, -1.7, y - 0.3), v(0, -1.7, y), v(0, 1.7, y), v(-1.6, 1.7, y - 0.3)))
      // The hulls lie as far out as their draught asks, but still with a good part of their length beside the jetty
      for (const e of [-1, 1]) { let c = 12.5; while (c < 21 && [-9, -4.5, 0, 4.5, 9].some((o) => H(...at(d + c + o, e * 5)) > -1.25)) c += 0.5; const q = at(d + c, e * 5); berths.push({ harbour: name, x: +q[0].toFixed(1), z: +q[1].toFixed(1), yaw: +Math.atan2(-nx, -nz).toFixed(3), length: 18, beam: 5.5 }) }
      if (load && d > 10) { const q = at(d - 7, 9); m.instance('boards', q[0], H(...q), q[1], yaw + 0.2) }
      return { d: d - 2.5, y, at }
    }
    // The gates west and east of the great wharf (wharf.js) have a jetty each, the Phanarion three.
    const w = geo().walls.sea.goldenHorn, run = seaRun(w.line), wharf = layout()
    for (const g of w.gates) {
      const s = run.project([g.x, g.z]).s
      if (/Neorion|Horaia|Xyloporta/i.test(g.name) || s > 4500 || wharf.gates.some((o) => o.name === g.name)) continue
      for (const k of /Phanar/i.test(g.name) ? [-17, 6, 29] : [5]) landing('Golden Horn, ' + g.name, ...run.point(s + k, 4), ...run.normal(s + k), { load: k === 6 })
    }
    berths.push(...wharf.berths)
    const s = wharf.gates.find((g) => /Perama/i.test(g.name)).s, eye = wharf.at(s - 5, 14.4)
    m.stop('perama', { title: 'Landing stages at Perama', x: eye[0], y: wharf.Y(s - 5) + 0.02, z: eye[1], yaw: heading(eye, wharf.at(s + 7, 40)), pitch: 0.02, note: 'Here the ferries crossed to Galata. In 992 the Venetians were granted reduced tolls on ships and trade; their quarter by this gate dates from 1082.' })
    // The suburbs over the water: Sykai, Chrysopolis, Chalcedon. A plain jetty or two, an open shed, some timber. Places are conjecture.
    for (const [name, list] of [
      ['Sykai', [[-548, -1536, 0, 1], [-452, -1534, 0, 1]]],
      ['Chrysopolis', [[2262, -1478, -1, 0], [2272, -1546, -0.98, 0.2]]],
      ['Chalcedon', [[3694, 1730, -0.68, -0.733], [3742, 1680, -0.74, -0.673]]],
    ]) list.forEach(([x, z, nx, nz], i) => {
      const o = landing(name, x, z, nx, nz)
      if (!o) return console.warn('no room for the jetty at ' + name)
      const back = max(-1, o.d - 5.5), put = (k, u, v, turn) => { const q = o.at(u, v), h = H(...q); if (h > 0.5) m.instance(k, q[0], h - 0.02, q[1], Math.atan2(nx, nz) + turn) }
      put(i ? 'boards' : 'logs', back, i ? 7.5 : -8.5, 0.12)
      if (!i) { const u = back - 3, v = 11, q = o.at(u, v), h = max(...[-6, 0, 6].flatMap((a) => [-3, 3].map((b) => H(...o.at(u + b, v + a))))); m.instance('shed', q[0], h + 0.02, q[1], Math.atan2(nx, nz)); m.collide((g) => g.at(q[0], h, q[1], Math.atan2(nx, nz), () => { for (let j = 0; j < 5; j++) for (const b of [-3, 3]) g.box(-6 + j * 3, -0.6, b, 0.3, 3.6, 0.3) })) }
    })
  }
  // Place names: basin with its quays
  for (const [re, title] of [[/Kontoskalion/, 'Harbour of Kontoskalion'], [/Julian/, 'Harbour of Sophia'], [/Neorion/, 'Neorion'], [/Theodosius/, 'Harbour of Theodosius'], [/Prosphorion/, 'Prosphorion']]) {
    const P = find(re).poly, s = sign(P)
    m.zone(title, offset([P.at(-1), ...P, P[0]], 9, s).slice(1, -1))
  }
  writeFileSync(new URL('../public/data/berths.json', import.meta.url), JSON.stringify(berths.filter((b, i) => !berths.slice(0, i).some((o) => overlap(o, b) > 0.4))))
  tidy(m)
}
/**
 * Landing at the foot of a mole with a flight up to its deck (y = 3). Frame: origin at the end of the mole, +X along the mole.
 * The landing spans x0…x1, z0…z1 at height y; `up` steps lead to a block of the given length against the mole.
 */
function root(m, id, [px, pz], yaw, { x0, x1, z0, z1, y, up, block, w, skirt, seed }) {
  const run = (-block - x1) / up, rise = (3 - y) / up, c = (z0 + z1) / 2, at = (g, fn) => g.at(px, 0, pz, yaw, fn)
  const build = (L) => (g) => at(g, () => {
    wallFace(g, [x0, z1], [x1 + 0.2, z1], 0, 1, -3.2, y, L, seed)
    wallFace(g, [x0, z0], [x1 + 0.2, z0], 0, -1, -3.2, y, L, seed + 1)
    wallFace(g, [x0, z0], [x0, z1], -1, 0, -3.2, y, L, seed + 2)
    g.use(M.paving, 0xd0c7b7, 0.95).quad([x0 + 0.7, y - 0.01, z1 - 0.7], [x1 + 0.3, y - 0.01, z1 - 0.7], [x1 + 0.3, y - 0.01, z0 + 0.7], [x0 + 0.7, y - 0.01, z0 + 0.7])
    for (let i = 0; i < up; i++) g.use(M.limestone, 0xd8cebe, 0.95).box((x1 + i * run - block) / 2, -3.2, c, -block - x1 - i * run, 3.2 + y + rise * (i + 1), w, { bevel: L ? 0 : 0.02, skip: 'bottom' })
    if (skirt) for (let i = 1; i < 4; i++) g.use(M.limestone, 0xd4cab9, 0.95).box(-12.6, -3, z1 + 0.38 * i - 0.19, 7, 3 + y - 0.2 * i, 0.4, { bevel: L ? 0 : 0.02, skip: 'bottom' })
    if (block) g.use(M.ashlar, 0xd6ccbc, 0.95).box(-block / 2 + 0.1, -3.2, 0, block + 0.2, 6.18, 6.3, { bevel: L ? 0 : 0.03, skip: 'bottom' })
  })
  m.part(id + '-near', { far: 90 }, build(0))
  m.part(id + '-far', { near: 90 }, build(1))
  m.collide((g) => at(g, () => {
    g.box((x0 + x1) / 2, -3.2, c, x1 - x0, 3.2 + y, z1 - z0)
    if (skirt) g.quad([x0, y, z1], [x1, y, z1], [x1, y - 1.4, z1 + skirt * 1.5], [x0, y - 1.4, z1 + skirt * 1.5]).quad([x0, y, z1], [x0, y, z0], [x0 - skirt * 1.5, y - 1.4, z0], [x0 - skirt * 1.5, y - 1.4, z1])
    g.quad([x1, y, c - w / 2], [x1, y, c + w / 2], [-block, 3, c + w / 2], [-block, 3, c - w / 2])
    for (const e of [-1, 1]) g.quad([x1, y, c + (e * w) / 2], [-block, -3, c + (e * w) / 2], [-block, 3, c + (e * w) / 2], [x1, y, c + (e * w) / 2])
    if (block) g.box(-block / 2 + 0.1, -3.2, 0, block + 0.2, 6.2, 6.3)
  }))
}
/** Clump of reeds, about 2.2 m tall. */
function reeds(m) {
  for (const k of [0, 1]) {
    const make = (n, w) => (g) => { const r = random(k * 5 + 2); g.use(M.reed, 0xcfd09a); for (let i = 0; i < n; i++) { const a = r() * 2 * PI, q = Math.sqrt(r()) * 0.9, x = cos(a) * q, z = sin(a) * q, h = 1.4 + r() * 1.2, b = r() * PI, dx = cos(b) * w, dz = sin(b) * w, lx = (r() - 0.5) * 0.7, lz = (r() - 0.5) * 0.7; const t = [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + lx, h, z + lz]]; g.tri(...t).tri(t[1], t[0], t[2]) } }
    m.proto('reeds' + k, [{ far: 45, build: make(70, 0.022) }, { far: 260, build: make(16, 0.055) }], { shadow: false })
  }
}

// ---------------------------------------------------------------- the arsenal

function neorion(m, P, { sign, ring, front, gear, stones, rnd, H, berths }) {
  const s = sign(P), quayA = ring(P, 0, 4), quayB = ring(P, 5, 6), mid = [P[4], P[5]]
  const q = quay(m, 'neorion', quayA, { s, seed: 12 })
  front('Neorion', q, quayA, s, { every: 30 })
  gear(q, quayA, 1.75, { seed: 17, kinds: ['g-anchors', 'boards', 'g-stone', 'g-barrels', 'logs', 'g-anchors'], gap: 12, off: [[0, 12, 40], [1, 20, 44], [2, 8, 40]] })
  quay(m, 'neorion-w', [...quayB, P[7]].slice(0, 2), { s, seed: 16 })
  const west = [P[6], P[7]], east = [P[9], P[0]]
  quay(m, 'neorion-mole-w', west, { s, d0: -8.6, d1: 4.4, y: 2.05, double: true, ends: [false, true], seed: 41, wall: false })
  // The western mole bends round the anchorage; both moles cover the banks of stone they were founded on.
  const bend = [[-446, -878], [-428, -902], [-385.5, -918.5]]
  quay(m, 'neorion-mole-n', bend, { s, d0: -6.8, d1: 6.8, y: 2.03, double: true, ends: [false, true], seed: 47, wall: false })
  stones(bend, 8.4, s, rnd)
  const e = [(P[0][0] - P[9][0]) / 52.5, (P[0][1] - P[9][1]) / 52.5], tip = [P[9][0] - e[0] * 9, P[9][1] - e[1] * 9], root = [[P[0][0] - e[0] * 17, P[0][1] - e[1] * 17], [P[0][0] + e[0] * 9, P[0][1] + e[1] * 9]]
  quay(m, 'neorion-mole-e', [tip, [P[0][0] + e[0] * 8, P[0][1] + e[1] * 8]], { s, d0: -4, d1: 17, y: 2.05, double: true, ends: [true, true], seed: 44 })
  quay(m, 'neorion-mole-r', root, { s, d0: -9, d1: -3.8, y: 2.04, double: true, ends: [true, true], seed: 52, wall: false })
  stones(east, 19, s, rnd)
  // Slipways on the short side below the wall: local +Z runs down into the basin.
  const l = hypot(mid[1][0] - mid[0][0], mid[1][1] - mid[0][1]), nx = (s * (mid[1][1] - mid[0][1])) / l, nz = (-s * (mid[1][0] - mid[0][0])) / l, yaw = Math.atan2(-nx, -nz)
  const O = [(mid[0][0] + mid[1][0]) / 2 + nx * 9, (mid[0][1] + mid[1][1]) / 2 + nz * 9], Y0 = max(1.9, H(...O) + 0.1), LEN = 40, W = 15.2, drop = Y0 + 1.2, fall = (z) => Y0 - drop * Math.max(0, (z - 6) / (LEN - 6)), tilt = Math.atan(drop / (LEN - 6))
  const here = (g, fn) => g.at(O[0], 0, O[1], yaw, fn), smoothAt = (z) => max(0, Math.min(1, (z - 18) / 12))
  const bed = (L) => (g) => here(g, () => {
    for (const x of [-1, 1]) {
      const c = [[x * W, -5, 0], [x * W, -5, LEN], [x * W, fall(LEN), LEN], [x * W, Y0, 6], [x * W, Y0, 0]]
      g.use(M.ashlar, 0xd6ccbc, 0.85)
      const f = x < 0 ? c : [...c].reverse()
      for (let i = 1; i < 4; i++) g.tri(f[0], f[i], f[i + 1])
    }
    g.at(-W, 0, LEN, 0, () => face(g, { x0: 0, x1: 2 * W, rows: bandRows(-5, fall(LEN), { top: 1, brick: 0, stone: 1.5 }), cols: 4, ledge: false }))
    g.use(M.paving, 0xcfc5b4).quad([-W, Y0, 6], [W, Y0, 6], [W, Y0, -1], [-W, Y0, -1])
    for (let i = 0; i < 6; i++) { const a = lerp(6, LEN, i / 6), b = lerp(6, LEN, (i + 1) / 6); g.use(i < 3 ? M.paving : M.wetstone, 0xc6bcab, lerp(0.95, 0.65, i / 6)).quad([-W, fall(b), b], [W, fall(b), b], [W, fall(a), a], [-W, fall(a), a]) }
    if (L > 1) return
    // Greased sleepers and rails of two slips
    for (const c of [-7.4, 7.4]) {
      g.use(M.timber, 0x7d6a54, 0.8)
      for (let z = 6.6; z < LEN - 2; z += L ? 2.6 : 1.3) { const o = rnd.range(-0.12, 0.12); g.use(M.timber, rnd.pick([0x8f7b63, 0x7d6a54, 0xa08a70, 0x6f5e4b]), lerp(0.95, 0.6, smoothAt(z))); g.at(c + o, fall(z), z, rnd.range(-0.02, 0.02), () => bar(g, [-2.5, 0.06, 0], [2.5, 0.06, 0], 0.3, 0.22, { bevel: L ? 0 : 0.02 }), { pitch: tilt }) }
      for (const x of [-0.9, 0.9]) for (let i = 0; i < 6; i++) { const z0 = lerp(6.5, LEN - 0.5, i / 6), z1 = lerp(6.5, LEN - 0.5, (i + 1) / 6) - 0.02; g.use(M.timber, i % 2 ? 0x8a755c : 0x9a846a, lerp(0.95, 0.62, smoothAt((z0 + z1) / 2))); bar(g, [c + x, fall(z0) + 0.27, z0], [c + x, fall(z1) + 0.27, z1], 0.26, 0.2, { bevel: L ? 0 : 0.02 }) }
    }
  })
  m.part('slips-near', { far: 110 }, bed(0))
  m.part('slips-mid', { near: 110, far: 420 }, bed(1))
  m.part('slips-far', { near: 420 }, bed(2))
  // Dromon under construction, stern towards the water
  const hull = (L) => (g) => here(g, () => g.at(-7.4, fall(17.5) + 1.28, 17.5, PI, () => hullOnStocks(g, L), { pitch: -tilt }))
  m.part('hull-near', { far: 70 }, hull(0))
  m.part('hull-mid', { near: 70, far: 330 }, hull(1))
  m.part('hull-far', { near: 330, far: 2500 }, hull(2))
  m.part('yard', { far: 200 }, (g) => here(g, () => {
    // Scaffold beside the hull
    g.use(M.timber, 0x9c876d, 0.9)
    for (const x of [-11.2, -12.6]) for (let z = 8; z < 28; z += 4) g.tube([[x, fall(z) - 0.1, z], [x, fall(z) + 4.2, z]], 0.07, { seg: 6 })
    for (const y of [1.7, 3.2]) { for (let z = 8; z < 28; z += 4) g.tube([[-11, fall(z) + y, z], [-12.8, fall(z) + y, z]], 0.05, { seg: 5 }); for (const x of [-11.4, -11.9, -12.4]) g.use(M.planks, 0xbfa582).at(x, (fall(8) + fall(24)) / 2 + y + 0.07, 16, 0, () => g.box(0, 0, 0, 0.4, 0.05, 17.5), { pitch: tilt }) }
    // Trestles, sawpit frame with a half-cut trunk, steaming kettle for pitch
    for (const z of [2.2, 3.6]) g.use(M.timber, 0xa58f73).tube([[-0.75, Y0 + 0.83, z], [0.75, Y0 + 0.83, z]], 0.09).tube([[-0.6, Y0, z - 0.3], [-0.5, Y0 + 0.8, z]], 0.05).tube([[0.6, Y0, z + 0.3], [0.5, Y0 + 0.8, z]], 0.05).tube([[-0.6, Y0, z + 0.3], [-0.5, Y0 + 0.8, z]], 0.05).tube([[0.6, Y0, z - 0.3], [0.5, Y0 + 0.8, z]], 0.05)
    g.use(M.timber, 0xc4aa84).at(0, Y0 + 1.05, 0.2, PI / 2, () => bar(g, [-5.5, 0.01, 0], [-0.1, 0.01, 0], 0.32, 0.3, { bevel: 0.03 }))
    g.use(M.iron, 0x3c332b).lathe([[0, 0.42], [0.42, 0.5], [0.52, 0.95], [0.5, 0.95], [0.38, 0.54], [0, 0.48]], { x: 2.6, y: Y0, z: 2.4, seg: 16 })
    g.use(M.rubble, 0xb8ab98).box(2.25, Y0, 2.4, 0.3, 0.45, 0.9).box(2.95, Y0, 2.4, 0.3, 0.45, 0.9)
  }))
  // Shed over the second slip
  const shed = (L) => (g) => here(g, () => {
    const w = 10.4, z0 = 3, z1 = 27, h = 6.2, c = 7.4
    for (let i = 0; i < 7; i++) for (const x of [-1, 1]) { const z = lerp(z0, z1, i / 6), y = fall(z); g.use(M.ashlar, 0xe0d6c5).box(c + (x * w) / 2, y - 0.4, z, 0.95, Y0 + h - y + 0.4, 0.95, { bevel: L ? 0 : 0.03 }) }
    g.use(M.timber, 0x957f66)
    for (const x of [-1, 1]) for (let i = 0; i < 6; i++) bar(g, [c + (x * w) / 2, Y0 + h + 0.2, lerp(z0 - 0.6, z1 + 0.6, i / 6)], [c + (x * w) / 2, Y0 + h + 0.2, lerp(z0 - 0.6, z1 + 0.6, (i + 1) / 6)], 0.4, 0.4)
    if (L < 2) for (let i = 0; i < 7; i++) { const z = lerp(z0, z1, i / 6); bar(g, [c - w / 2 - 0.4, Y0 + h + 0.22, z], [c + w / 2 + 0.4, Y0 + h + 0.22, z], 0.3, 0.34); for (const x of [-1, 1]) g.tube([[c + (x * w) / 2, Y0 + h + 0.4, z], [c, Y0 + h + 3, z]], 0.13, { seg: L ? 4 : 7 }); g.tube([[c, Y0 + h + 0.3, z], [c, Y0 + h + 3, z]], 0.11, { seg: L ? 4 : 7 }) }
    for (const x of [-1, 1]) { const e = c + x * (w / 2 + 0.8), q = [[e, Y0 + h + 0.1, z0 - 0.8], [e, Y0 + h + 0.1, z1 + 0.8], [c, Y0 + h + 3.2, z1 + 0.8], [c, Y0 + h + 3.2, z0 - 0.8]]; g.use(M.rooftile, 0xecdccb).quad(...(x > 0 ? [...q].reverse() : q)); const u = q.map(([a, b, d]) => [a, b - 0.12, d]); g.use(M.planks, 0x86725b, 0.6, 0.45).quad(...(x > 0 ? u : [...u].reverse())) }
    if (L < 2) g.use(M.rooftile, 0xe0cfbc).box(c, Y0 + h + 3.15, (z0 + z1) / 2, 0.4, 0.16, z1 - z0 + 1.6, { bevel: L ? 0 : 0.05 })
  })
  m.part('ship-shed-near', { far: 90 }, shed(0))
  m.part('ship-shed-mid', { near: 90, far: 420 }, shed(1))
  m.part('ship-shed-far', { near: 420 }, shed(2))
  const w = (x, z) => [O[0] + x * cos(yaw) + z * sin(yaw), O[1] - x * sin(yaw) + z * cos(yaw)]
  for (const [k, x, z, a] of [['logs', -0.4, 9.2, PI / 2], ['boards', -4, 2.2, 0.05], ['boards', -10.5, 1.8, -0.06]]) { const p = w(x, z); m.instance(k, p[0], fall(z) + (k === 'logs' ? -0.25 : 0.02), p[1], yaw + a) }
  for (const [i, t, k] of [[0, 0.3, 'logs'], [0, 0.72, 'boards'], [1, 0.5, 'logs'], [2, 0.4, 'boards']]) { const p = q.at(i, t, 4.4), [a, b] = q.nor(i); m.instance(k, p[0], 1.75, p[1], Math.atan2(a, b)) }
  m.collide((g) => here(g, () => {
    g.quad([-W, Y0, -1], [W, Y0, -1], [W, Y0, 6], [-W, Y0, 6]).quad([-W, Y0, 6], [W, Y0, 6], [W, fall(LEN), LEN], [-W, fall(LEN), LEN])
    g.box(-7.4, fall(18) - 0.6, 17.5, 3.4, 4, 24)
    for (let i = 0; i < 7; i++) for (const x of [-1, 1]) g.box(7.4 + x * 5.2, -2, lerp(3, 27, i / 6), 0.95, 10, 0.95)
  }))
  const eye = w(0.4, 3), look = w(-6.4, 16)
  m.stop('neorion', { title: 'Shipyard of the Neorion', x: eye[0], y: Y0 + 0.02, z: eye[1], yaw: heading(eye, look), pitch: 0.06, note: 'The oldest harbour of the city served as arsenal of the fleet. On the slip stands a dromon, the oared warship of the imperial navy, with its ribs set and planking under way.' })
  berths.push({ harbour: 'Neorion', x: +w(0, 58)[0].toFixed(1), z: +w(0, 58)[1].toFixed(1), yaw: +(yaw + PI).toFixed(3), length: 32, beam: 7 })
}
