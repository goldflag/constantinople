// The Strategion, the old market square above the Neorion, about 1000. Local +Z faces the street on its east side, +X the harbour.
//
// Sources: Notitia urbis Constantinopolitanae, regio V ("Strategium, in quo est forum Theodosiacum et obeliscus Thebaeus quadrus"); Socrates, HE I.16
// (the law that named the city New Rome, cut on a pillar of stone in the Strategion beside the emperor's equestrian statue); Patria II (tripod, statue of
// Leo I); R. Janin, Constantinople byzantine (1964); C. Mango, The Triumphal Way of Constantinople and the Golden Gate, DOP 54 (2000);
// N. Westbrook, Forum Strategion (2013); A. Berger, The Statues of Constantinople (2021); Book of the Eparch 15 (the butchers buy their livestock here).
// Known: a square in this quarter with an obelisk, a pillar with a law, imperial statues and a tripod, still a market in the tenth century.
// Conjecture: everything one can measure: size, porticoes, the terrace with its vaults, the look of the obelisk, which statues were still in place,
// and the wording of the inscriptions (only the content of the law is reported).
import { M } from '../kit/materials.js'
import { PI, abs, clamp, cos, hypot, lerp, max, min, random, sin, smooth } from '../kit/geom.js'
import { column } from './forums/arch.js'
import { basin } from './forums/monument.js'
import * as S from './forums/sculpt.js'
import { pedestal, text } from './imperial/stone.js'
import { list } from './fabric/props.js'
import { geo, ground } from './walls/place.js'
import { noise2 } from './walls/path.js'
import { plants } from './walls/parts.js'
import { D, FLOOR, KINDS, T, W, party, roofY, solids } from './strategion/bays.js'
import { obelisk } from './strategion/obelisk.js'

const CX = 28.8, CZ = -21.8, FRONT = 28.6, BACK = -29, SIDE = 36 // lines of the columns, front end of the side porticoes, outer faces of the walls
const TX = 10.4, TZ = 38.4 // the terrace over the vaults reaches from TX to SIDE and out to TZ
const WEST = 'open open2 open store wallA shopA loft | open open ruin open | store shopB wallB store open'.replaceAll('| ', '').split(' ') // from south to north
const SOUTH = 'open shopA loft store wallA open open open2 open wallB shopB store open open'.split(' ') // from the back to the street
const NORTH = 'store loft wallB store shopB wallA store store loft wallB store shopA open open'.split(' ')

export default function build(m, site) {
  const H = ground(), c = cos(site.yaw), n = sin(site.yaw), rnd = random(1016)
  const G = (x, z) => H(site.x + x * c + z * n, site.z - x * n + z * c) - site.y
  plants(m, { far: 60 })

  // ---------------------------------------------------------------- porticoes
  const reach = [30, 100, 420, 1e9]
  for (const [k, f] of Object.entries(KINDS)) m.proto('st-' + k, reach.map((far, L) => ({ far, build: (g) => f(g, L) })), { shadow: 2 })
  m.proto('st-party', [{ far: 60, build: (g) => party(g, 0) }, { far: 600, build: (g) => party(g, 2) }], { shadow: 1 })
  const h = 4.4
  column(m, 'st-col-a', { h, r: 0.27, kind: 'corinthian', shaft: M.marble, tint: 0xd9cfbe, stoneTint: 0xd6ccba, impost: 0.12, reach: [13, 40, 130], last: 500 })
  column(m, 'st-col-b', { h, r: 0.27, kind: 'impost', shaft: M.proconnesian, tint: 0xc9c5bd, stoneTint: 0xd2c8b6, reach: [13, 40, 130], last: 500 })
  m.proto('st-stump', [0, 1].map((L) => ({ far: L ? 260 : 50, build: (g) => {
    const seg = L ? 7 : 20
    g.use(M.marble, 0xd2c8b6).box(0, 0, 0, 0.74, 0.12, 0.74, { bevel: L ? 0 : 0.02 }).lathe([[0.36, 0.12], [0.37, 0.2], [0.3, 0.27], [0.27, 0.3], [0.265, 1.2], [0.2, 1.32], [0.05, 1.24]], { seg })
    for (const [x, z, l, a] of [[0.3, 2.2, 1.7, 0.5], [-1.3, 1.6, 1.1, 1.9]]) g.at(x, 0.25 - FLOOR, z, a, () => g.lathe([[0.02, -0.05], [0.25, 0], [0.262, l * 0.5], [0.255, l], [0.06, l + 0.07]], { seg }), { pitch: PI / 2 })
  } })), { shadow: 1, solid: null })
  const sides = [[WEST, (u) => [-CX + u, CZ], 0], [SOUTH, (u) => [-CX, FRONT - 50.4 + 0 + (50.4 - u)], PI / 2, true], [NORTH, (u) => [CX, CZ + u], -PI / 2]]
  const tints = [0xffffff, 0xf4ebdd, 0xe9ddca, 0xf6eee4], isOpen = (k) => !k || /^(open|ruin)/.test(k)
  for (const [kinds, at, yaw, flip] of sides) {
    // SOUTH is written from the back to the street, but its bay frame runs the other way
    const row = flip ? [...kinds].reverse() : kinds, dir = [cos(yaw), -sin(yaw)], out = [sin(yaw), cos(yaw)], N = row.length, O = flip ? [-CX, FRONT] : at(0)
    const P = (u, v = 0) => [O[0] + dir[0] * u + out[0] * v, O[1] + dir[1] * u + out[1] * v]
    row.forEach((k, i) => {
      const [x, z] = P((i + 0.5) * W)
      m.instance('st-' + k, x, 0, z, yaw, { tint: rnd.pick(tints) })
      m.collide((g) => g.at(x, 0, z, yaw, () => solids(g, k)))
    })
    for (let i = 0; i <= N; i++) {
      const a = row[i - 1], b = row[i], [x, z] = P(i * W), broken = a === 'ruin' || b === 'ruin'
      if (isOpen(a) !== isOpen(b) && !/^shop/.test(a ?? '') && !/^shop/.test(b ?? '')) m.instance('st-party', x, 0, z, yaw).collide((g) => g.at(x, 0, z, yaw, () => g.box(0, 0, -D / 2, 0.32, 5, D)))
      if (yaw && i === (flip ? N : 0)) continue // the corner column belongs to the west side
      if (b === 'ruin') m.instance('st-stump', x, FLOOR, z, yaw)
      else m.instance(rnd() < 0.55 ? 'st-col-a' : 'st-col-b', x, FLOOR, z, rnd.int(4) * PI / 2, { tint: rnd.pick(broken ? [0xf0e8da] : [0xffffff, 0xe9dfcf, 0xf3e6d4, 0xdcd6cc]) })
    }
    m.collide((g) => { const [x, z] = P((N * W) / 2, 0); g.at(x, 0, z, yaw, () => g.box(0, -4, -D / 2 + 0.25, N * W, 4 + FLOOR, D + 0.5).box(0, -4, 0.68, N * W, 4.15, 0.36).box(0, -4, -D - T / 2, N * W, 11.3, T)) })
  }
  // Outer faces of the back walls in long stretches, with buttresses; the ruined bay is lower
  const outside = (L) => (g) => {
    const top = roofY(-D) + 0.08, face = (x0, x1, y1 = top) => {
      g.use(M.rubble, 0xd9cdb9, 0.9).quad([x0, -3.8, 0], [x1, -3.8, 0], [x1, 1.2, 0], [x0, 1.2, 0]).use(M.bands, 0xe6dac8, 0.94).quad([x0, 1.2, 0], [x1, 1.2, 0], [x1, y1, 0], [x0, y1, 0])
      if (L) return
      g.use(M.limestone, 0xcdc2ae, 0.9).box((x0 + x1) / 2, 1.1, 0.02, x1 - x0, 0.18, 0.16, { bevel: 0, skip: 'back' })
      const r = random(Math.round(x0 * 7 + x1)); for (let i = 0; i < (x1 - x0) / 5; i++) g.use(r.pick([M.rubble, M.brick, M.plasterWorn]), 0xdccfba, 0.9).box(r.range(x0 + 1.5, x1 - 1.5), r.range(1.6, 4.6), 0, r.range(0.9, 2.4), r.range(0.6, 1.5), 0.05, { bevel: 0, skip: 'back' })
    }
    const legs = (x0, x1, k) => { for (let i = 1; i < k; i++) { const x = lerp(x0, x1, i / k); g.use(M.ashlar, 0xd6cab6, 0.9).box(x, -3.8, 0.35, 1.1, 7.1, 0.7, { bevel: 0, skip: 'back bottom top' }).use(M.limestone, 0xcdc2ae).quad([x - 0.6, 3.25, 0.74], [x + 0.6, 3.25, 0.74], [x + 0.6, 4.1, 0], [x - 0.6, 4.1, 0]) } }
    const ruin = WEST.indexOf('ruin') * W - CX // seen from behind the axis runs the other way
    g.at(0, 0, BACK, PI, () => { face(-CX, -ruin - W); face(-ruin - W, -ruin, 5.74); face(-ruin, CX); legs(-SIDE, SIDE, 9) })
    g.at(-SIDE, 0, 0, -PI / 2, () => { face(CZ, FRONT); legs(BACK, FRONT, 7) })
    g.at(SIDE, 0, 0, PI / 2, () => { face(-FRONT, -CZ); legs(-FRONT, -BACK, 7) })
  }
  m.part('outside-near', { far: 90 }, outside(0))
  m.part('outside-far', { near: 90 }, outside(1))
  // Corners: floor, two walls, the valley of the roofs
  for (const e of [-1, 1]) {
    const Q = D + T, build = (L) => (g) => g.at(e * CX, 0, CZ, 0, () => {
      const v = (a, b, y) => [e * a, y, -b], fan = (q, up) => g.poly(e > 0 === up ? q : [...q].reverse())
      g.use(L < 2 ? M.opusfloor : M.marblefloor, 0xc4b8a3, 0.84, 0.62).quad(...((q) => (e > 0 ? q : q.reverse()))([v(-0.0, 0, FLOOR - 0.008), v(D, 0, FLOOR - 0.008), v(D, D, FLOOR - 0.008), v(0, D, FLOOR - 0.008)]))
      const top = roofY(-D) - 0.06, uv = (q) => q.map(([x, , z]) => [abs(x), abs(z)])
      for (const [a, b] of [[(u, y) => v(u, D, y), true], [(u, y) => v(D, u, y), false]]) {
        const w = (u0, u1, y0, y1, mat, t, s) => { const q = [a(u0, y0), a(u1, y0), a(u1, y1), a(u0, y1)]; g.use(mat, t, s, 0.6).quad(...(e > 0 === b ? q : q.reverse())) }
        w(0, D, FLOOR, 1.75, M.rubble, 0xcabda8, 0.84); w(0, D, 1.75, top, M.plasterWorn, 0xd9c6a8, 0.92)
        const o = (u0, u1, y0, y1, mat, t) => { const s = b ? (u, y) => v(u, Q, y) : (u, y) => v(Q, u, y), q = [s(u0, y0), s(u1, y0), s(u1, y1), s(u0, y1)]; g.use(mat, t, 0.92).quad(...(e > 0 === b ? q.reverse() : q)) }
        o(0, Q, -3.8, 1.2, M.rubble, 0xd9cdb9); o(0, Q, 1.2, top + 0.2, M.bands, 0xe6dac8)
      }
      g.use(M.limestone, 0xcfc5b4, 0.95).box((e * Q) / 2, top + 0.12, -D - T / 2, Q, 0.16, T + 0.2).box(e * (D + T / 2), top + 0.121, -Q / 2, T + 0.2, 0.16, Q)
      const y = (d) => roofY(-d), tri = (q, up, dy) => { const p = q.map(([a, b, d]) => v(a, b, y(d) + dy)); g.poly(e > 0 === up ? p : [...p].reverse(), (e > 0 === up ? q : [...q].reverse()).map(([a, b]) => (q[1][1] ? [a, b] : [b, a]))) }
      g.use(M.rooftile, 0xe3cdb8, 0.92); tri([[0, 0, 0], [Q - 0.7, Q - 0.7, Q - 0.7], [0, Q - 0.7, Q - 0.7]], true, 0.02); tri([[0, 0, 0], [Q - 0.7, 0, Q - 0.7], [Q - 0.7, Q - 0.7, Q - 0.7]], true, 0.02)
      g.use(M.planks, 0x8f7c66, 0.7, 0.5); tri([[0, 0, 0], [D, D, D], [0, D, D]], false, -0.12); tri([[0, 0, 0], [D, 0, D], [D, D, D]], false, -0.12)
      if (L < 2) g.use(M.timber, 0x927e68, 0.7, 0.6).tube([v(0, 0, y(0) - 0.24), v(D, D, y(D) - 0.24)], 0.13, { seg: 5 }).use(M.lead, 0xb9b4ac).tube([v(0.1, 0.1, y(0) + 0.05), v(Q - 0.7, Q - 0.7, y(Q - 0.7) + 0.05)], 0.07, { seg: 5 })
    })
    m.part('corner' + e + '-near', { far: 90 }, build(0))
    m.part('corner' + e + '-far', { near: 90 }, build(2))
    m.collide((g) => g.at(e * CX, 0, CZ, 0, () => g.box((e * D) / 2, -4, -D / 2, D, 4 + FLOOR, D).box((e * Q) / 2, -4, -D - T / 2, Q, 11.3, T).box(e * (D + T / 2), -4, -Q / 2, T, 11.3, Q)))
  }

  // ---------------------------------------------------------------- ground of the square
  const tone = (x, z) => 0.8 + 0.36 * (0.6 * noise2(x / 7.3, z / 7.3, 5) + 0.4 * noise2(x / 2.1, z / 2.1, 8) - 0.35)
  const grid = (g, mat, tint, xs, zs, y, k = 1) => { const id = xs.map((x) => zs.map((z) => { g.use(mat, tint, tone(x, z) * k); return g.vertex([x, typeof y === 'function' ? y(x, z) : y, z], [0, 1, 0], x, -z) })); for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) { g.face(id[i - 1][j - 1], id[i - 1][j], id[i][j]); g.face(id[i - 1][j - 1], id[i][j], id[i][j - 1]) } }
  const range = (a, b, st) => { const k = max(1, Math.round((b - a) / st)); return Array.from({ length: k + 1 }, (_, i) => lerp(a, b, i / k)) }
  /** Ragged patch: a fan with its own soil, slightly raised so that it covers the slabs. */
  const patch = (g, r, mat, tint, x, z, a, b, y) => { const N2 = max(18, Math.round((a + b) * 7)), ph = r() * 9; g.use(mat, tint, 0.9); const o = g.vertex([x, y, z], [0, 1, 0], x, -z), id = Array.from({ length: N2 }, (_, i) => { const t = (i / N2) * 2 * PI, q = 0.76 + 0.14 * sin(t * 3 + ph) + 0.08 * sin(t * 7 + ph * 2) + (N2 > 18 ? 0.24 * (noise2(cos(t) * a, sin(t) * b, 31) - 0.5) : 0), X = x + cos(t) * a * q, Z = z + sin(t) * b * q; g.use(mat, tint, tone(X, Z)); return g.vertex([X, y, Z], [0, 1, 0], X, -Z) }); id.forEach((v, i) => g.face(o, id[(i + 1) % N2], v)) }
  const court = [-CX + 0.8, CZ + 0.8, CX - 0.8, FRONT + 0.4]
  m.part('court-near', { far: 95, shadow: false }, (g) => {
    const r = random(9)
    grid(g, M.paving, 0xd6cbb8, range(court[0], court[2], 1.9), range(court[1], court[3], 1.9), 0)
    // Slabs carried off, holes filled with cobbles and earth
    for (const [mat, tint, k] of [[M.cobble, 0xc4b8a4, 12], [M.dirt, 0xb8a78c, 13], [M.gravel, 0xc2b69f, 7]]) for (let i = 0; i < k; i++) { const x = r.range(court[0] + 3, court[2] - 3), z = r.range(court[1] + 3, court[3] - 3); if (hypot(x - 1, z + 5) < 5) continue; patch(g, r, mat, tint, x, z, r.range(0.8, 2.8), r.range(0.7, 2.2), 0.006 + i * 0.0007 + (mat === M.dirt ? 0.009 : mat === M.gravel ? 0.018 : 0)) }
    // Trampled earth and straw between the stalls
    patch(g, r, M.drygrass, 0xe0d0a2, 13.5, 12.5, 11, 2.3, 0.03); patch(g, r, M.dirt, 0xa79678, 15, 12.4, 8, 1.4, 0.034); patch(g, r, M.drygrass, 0xdccb9b, -20, 20, 3.6, 2.6, 0.028)
  })
  m.part('court-far', { near: 95, shadow: false }, (g) => grid(g, M.paving, 0xd0c4b0, range(court[0], court[2], 9), range(court[1], court[3], 9), 0))
  // Open drain from the south-west corner to the ramp: kerbs, a dark wet bed, cover slabs at the crossings
  const drain = [[-24, -17.5], [-10.5, 1.5], [-3.5, 14], [-1, FRONT + 0.6]]
  m.part('drain', { far: 130, shadow: false }, (g) => { for (let i = 0; i + 1 < drain.length; i++) {
    const [a, b] = [drain[i], drain[i + 1]], l = hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), r = random(i + 3)
    g.at(a[0], 0, a[1], yaw, () => {
      g.use(M.wetstone, 0x7f8272, 0.62, 0.7).quad([-0.24, 0.012, l], [0.24, 0.012, l], [0.24, 0.012, 0], [-0.24, 0.012, 0])
      for (let z = 0; z < l - 0.2;) { const s = min(l - z, r.range(0.8, 1.5)); for (const e of [-1, 1]) if (r() < 0.95) g.use(M.limestone, 0xc9beab, 0.86 + r() * 0.2).box(e * 0.4 + (r() - 0.5) * 0.02, -0.02, z + s / 2, 0.32, 0.075 + r() * 0.02, s - 0.02, { bevel: 0.02, skip: 'bottom' }); if (r() < 0.3) g.use(M.proconnesian, 0xc6c0b4, 0.9).box(0, 0.03, z + s / 2, 0.94, 0.07, s - 0.04, { bevel: 0.02, skip: 'bottom' }); z += s }
    })
  } })
  // Marble gully with a rosette of holes, by the fountain
  m.part('gully', { far: 40, shadow: false }, (g) => { g.use(M.marble, 0xcfc6b6).box(-10.5, 0, 1.5, 1.2, 0.09, 1.2, { bevel: 0.02, skip: 'bottom' }); g.use(M.plaster, 0x1c1814, 1, 0.2); for (let k = 0; k < 7; k++) { const a = (k * PI) / 3, d = k ? 0.3 : 0; g.lathe([[0.085, 0], [0, 0.001]], { x: -10.5 + cos(a) * d, y: 0.0915, z: 1.5 + sin(a) * d, seg: 10 }) } })
  m.collide((g) => g.box(0, -1, (BACK + FRONT + 0.4) / 2, 2 * SIDE, 1, FRONT + 0.4 - BACK))

  front(m, G, { grid, range, rnd })
  monuments(m)
  market(m, rnd)

  // Weeds in the corners and round the bases that nobody uses
  for (const [x, z, k] of [[-27, -20.4, 9], [27, -20.6, 9], [15, -14, 10], [-17, -13.5, 8], [23.5, 27.5, 7], [-26.6, 27, 6], [6.2, -20.4, 9]]) for (let i = 0; i < k; i++) m.instance(rnd() < 0.6 ? 'tuft-dry' : 'tuft-green', x + rnd.range(-1.6, 1.6), 0, z + rnd.range(-0.9, 0.9), rnd() * 6, { scale: rnd.range(0.5, 1.05) })
  m.extra('trees', [['plane', -21.5, 7.5, 11]])
  for (const [k, p] of m.protos) if (!p.instances.length) m.protos.delete(k)
  m.zone('Strategion', [[-SIDE, BACK], [SIDE, BACK], [SIDE, TZ], [-SIDE, TZ]], -5, 40)
  m.stop('strategion', { title: 'Strategion', x: -9.5, y: 0, z: 24.5, yaw: 0.36, pitch: 0.09, note: 'One of the oldest squares of the city; in the tenth century butchers bought their sheep here. An obelisk and imperial statues are recorded here; the porticoes, partly walled up as shops, and the form of the obelisk are conjecture.' })
}

/** Towards the street: a ramp of broad steps where the ground allows it, north of it a terrace on vaults that open to the street. */
function front(m, G, { grid, range, rnd }) {
  const Z0 = FRONT + 0.4, Z1 = 40.6, X0 = -28.8, rows = 13, dz = (Z1 - Z0) / rows, xs = range(X0, TX, 1.3)
  const soil = (x, z) => { let v = -99; for (const a of [-1, 0, 1]) for (const b of [-0.8, 0, 0.8]) v = max(v, G(x + a, z + b)); return v + 0.06 }
  // Height of every tread: never under the soil, never above the square until the ground itself rises
  const lift = xs.map((x) => { const l = []; for (let i = 0; i < rows; i++) { const z = Z0 + i * dz, s = max(soil(x, z), soil(x, z + dz)); l.push(i ? (s < l[i - 1] ? max(s, l[i - 1] - 0.19) : min(s, l[i - 1] + 0.12)) : clamp(s, -0.14, 0)) } return l })
  const hAt = (x, i) => { const t = clamp((x - X0) / (TX - X0), 0, 1 - 1e-9) * (xs.length - 1), k = Math.floor(t); return lerp(lift[k][i], lift[k + 1][i], t - k) }
  const tread = (L) => (g) => {
    for (let i = 0; i < rows; i++) {
      const z0 = Z0 + i * dz, z1 = z0 + dz
      grid(g, M.paving, 0xd2c6b2, L ? range(X0, TX, 5) : xs, [z0, z1], (x) => hAt(x, i))
      const u = L ? range(X0, TX, 5) : range(X0, TX, 1.3)
      for (let k = 1; k < u.length; k++) {
        const [a, b] = [u[k - 1], u[k]], p = (x, j) => (j < rows ? hAt(x, j) : hAt(x, rows - 1) - 0.4), up = p((a + b) / 2, i) > p((a + b) / 2, i + 1), q = [[a, p(a, i + 1), z1], [b, p(b, i + 1), z1], [b, p(b, i), z1], [a, p(a, i), z1]]
        g.use(M.limestone, 0xc4b9a6, 0.72).quad(...(up ? q : q.reverse()))
      }
      if (L) continue
      // Edge stones of the treads
      for (let x = X0 + 6; x < TX - 0.3;) { const s = 1 + g.rand() * 1.1, e = min(TX, x + s), y = (hAt(x, i) + hAt(e, i)) / 2, d = hAt(x, min(rows - 1, i)) - hAt(x, min(rows - 1, i + 1)); if (d > 0.05 && g.rand() < 0.94) g.use(M.limestone, 0xd0c5b2, 0.84 + g.rand() * 0.2).at((x + e) / 2, y, z1 - 0.17, 0, () => g.box(0, -0.2, 0, e - x - 0.02, 0.215, 0.36, { bevel: 0.025, skip: 'bottom' }), { roll: Math.atan2(hAt(e, i) - hAt(x, i), e - x) }); x = e }
    }
  }
  m.part('ramp-near', { far: 70 }, tread(0))
  m.part('ramp-far', { near: 70, shadow: false }, tread(1))
  m.collide((g) => { const u = range(X0, TX, 2.6), z = (i) => Z0 + (i + 0.5) * dz, v = (x, i) => (i < 0 ? [x, 0, Z0 - 0.3] : [x, hAt(x, i), z(i)]); for (let k = 1; k < u.length; k++) { for (let i = 0; i < rows; i++) g.quad(v(u[k - 1], i), v(u[k], i), v(u[k], i - 1), v(u[k - 1], i - 1)); const y = (x) => hAt(x, rows - 1); g.quad([u[k - 1], y(u[k - 1]) - 0.5, Z1 + 0.8], [u[k], y(u[k]) - 0.5, Z1 + 0.8], v(u[k], rows - 1), v(u[k - 1], rows - 1)) } })
  // Pavement before the vaults, down to the edge of the street
  const foot = (st) => (g) => grid(g, M.cobble, 0xc6baa6, range(TX - 0.2, SIDE + 0.6, st), [TZ - 0.5, TZ + 1, TZ + 2.4], (x, z) => max(...[-0.7, 0, 0.7].flatMap((a) => [-0.5, 0.5].map((b) => G(x + a, max(TZ + 0.2, z + b))))) + 0.05)
  m.part('foot-near', { far: 70, shadow: false }, foot(1.3))
  m.part('foot-far', { near: 70, shadow: false }, foot(6))
  // Terrace: paving, front wall with seven vaults, side walls, parapet
  const N = 7, len = SIDE - TX, p = len / N, spring = -1.42, r = 0.98, base = -6
  const vaults = Array.from({ length: N }, (_, i) => { const x = (i + 0.5) * p, g0 = max(...[-1, 0, 1].map((a) => G(TX + x + a, TZ + 0.5))); return { x, y: min(g0 + 0.03, spring - 0.8), w: 2 * r, h: spring - min(g0 + 0.03, spring - 0.8), arch: 1, back: false, depth: 0.62, mat: i % 3 === 1 ? [M.plaster, 0x2e261f, 0.9, 0.3] : [M.planks, [0x9a856d, 0x7d8f86, 0x8a6a4c, 0x8f7b66][i % 4], 0.72, 0.7] } })
  const vaulted = (L) => (g) => {
    grid(g, M.paving, 0xccc0ab, L ? range(TX, SIDE - 0.4, 9) : range(TX, SIDE - 0.4, 2), L ? [Z0, TZ - 0.3] : range(Z0, TZ - 0.3, 2), 0)
    g.at(TX, 0, TZ, 0, () => {
      if (L > 1) g.use(M.bands, 0xe2d6c2).quad([0, base, 0], [len, base, 0], [len, 0.95, 0], [0, 0.95, 0])
      else g.use(M.bands, 0xe6dac6, 0.95).wall(len, base, 0.95 - base, 0.9, vaults, { seg: L ? 6 : 14, caps: false, mats: { back: [M.rubble, 0xd6cab6, 0.95], reveal: [M.brick, 0xe2cbb8, 0.8, 0.7] } })
      if (L > 1) { for (const o of vaults) g.use(M.planks, 0x6d5c4a, 0.6).quad([o.x - r, o.y, 0.03], [o.x + r, o.y, 0.03], [o.x + r, spring + 0.6, 0.03], [o.x - r, spring + 0.6, 0.03]); return }
      g.use(M.limestone, 0xd0c6b4).box(len / 2, 0.95, -0.45, len + 0.1, 0.16, 1.05, { bevel: L ? 0 : 0.03 }).box(len / 2, -0.12, 0.03, len, 0.16, 0.16, { bevel: L ? 0 : 0.03, skip: 'back' })
      vaults.forEach((o, i) => {
        g.use(M.brick, 0xe6cdb8, 0.95).arch(o.x, spring, 0.015, r, 0.42, 0.05, { seg: L ? 6 : 14 })
        if (L) return
        for (const e of [-1, 1]) g.use(M.limestone, 0xd6ccba, 0.92).box(o.x + e * (r + 0.16), spring - 0.2, 0.02, 0.4, 0.2, 0.14, { bevel: 0.015, skip: 'back' })
        if (i % 3 === 1) { // stands open: counter and wares in the mouth of the vault
          g.use(M.rubble, 0xcfc3ae, 0.9).box(o.x - 0.35, o.y, -0.24, 1.2, 0.82, 0.36, { skip: 'bottom' }).use(M.planks, 0xb39a7a).box(o.x - 0.35, o.y + 0.82, -0.2, 1.3, 0.05, 0.5)
          for (let k = 0; k < 4; k++) g.use(M.terracotta, [0xd39a78, 0xb0502c, 0xc9a06c, 0xd8b48e][k], 0.9).lathe([[0.06, 0], [0.12, 0.08], [0.15, 0.2], [0.1, 0.3], [0.12, 0.33]], { x: o.x - 0.8 + k * 0.3, y: o.y + 0.87, z: -0.2, seg: 10 })
          const col = [0xb8543c, 0xd4c49c][(i / 3) | 0] ?? 0xc9b48a, f = (u, q) => [o.x + (u - 0.5) * 2.9, spring + 0.75 - 0.55 * q - 0.09 * sin(PI * u) * q, 0.06 + 1.6 * q]
          g.use(M.cloth, col).surf(9, 5, (u, q) => f(u, 1 - q), { uv: (u, q) => [u * 3, q * 1.7] }).use(M.cloth, col, 0.7, 0.8).surf(9, 5, (u, q) => { const v = f(u, 1 - q); return [v[0], v[1] - 0.012, v[2]] }, { flip: true })
          for (const e of [-1, 1]) g.use(M.timber, 0xa08a70).tube([[o.x + e * 1.35, spring + 0.24, 1.62], [o.x + e * 1.2, spring - 0.75, 0.02]], 0.035, { seg: 5 })
        } else { // boarded doors with iron straps
          g.use(M.timber, 0x8d7a64, 0.8).box(o.x, spring - 0.02, -0.5, 2 * r, 0.16, 0.16)
          g.use(M.iron, 0x5c4a3e).box(o.x, o.y + 0.5, -0.61, 1.8, 0.07, 0.04).box(o.x, o.y + o.h - 0.45, -0.61, 1.8, 0.07, 0.04).box(o.x + 0.1, o.y + 1.05, -0.58, 0.05, 0.16, 0.06)
          g.use(M.plaster, 0x1f1914, 1, 0.3).box(o.x, o.y, -0.605, 0.025, o.h, 0.02)
        }
      })
    })
    // Sides of the terrace, with their parapets
    for (const [x, f] of [[TX, -1], [SIDE, 1]]) {
      const zs = L ? [Z0, TZ] : range(Z0, TZ, 2.4)
      for (let i = 1; i < zs.length; i++) { const [a, b] = [zs[i - 1], zs[i]], q = (o, y0, y1) => [[x + o, y0, a], [x + o, y0, b], [x + o, y1, b], [x + o, y1, a]]; g.use(M.rubble, 0xd9cdb9, 0.94); const A = q(0, base, 0.95), B = q(-f * 0.5, 0, 0.95); g.quad(...(f < 0 ? A : A.reverse())).quad(...(f < 0 ? B.reverse() : B)) }
      g.use(M.limestone, 0xcfc5b3).box(x - f * 0.25, 0.95, (Z0 + TZ) / 2, 0.62, 0.16, TZ - Z0, { bevel: L ? 0 : 0.03 })
    }
  }
  m.part('terrace-near', { far: 60 }, vaulted(0))
  m.part('terrace-mid', { near: 60, far: 260 }, vaulted(1))
  m.part('terrace-far', { near: 260 }, vaulted(2))
  m.collide((g) => g.box((TX + SIDE) / 2, base, (Z0 + TZ) / 2, len, -base, TZ - Z0).box((TX + SIDE) / 2, 0, TZ - 0.45, len, 1.1, 0.95).box(TX + 0.25, 0, (Z0 + TZ) / 2, 0.55, 1.1, TZ - Z0).box(SIDE - 0.25, 0, (Z0 + TZ) / 2, 0.55, 1.1, TZ - Z0))
}

/** Obelisk, pillar of the law, bases, bronzes, tripod, fountain. */
function monuments(m) {
  const one = (name, x, z, yaw, build, far = [30, 110, 900], solid = null) => { m.proto(name, far.map((f, L) => ({ far: f, build: (g) => build(g, L) })), { shadow: 1 }); m.instance(name, x, 0, z, yaw); if (solid) m.collide((g) => g.at(x, 0, z, yaw, () => solid(g))) }
  // The obelisk: about 13 m with its base, the tip lost
  one('st-obelisk', 1, -5, 0.05, (g, L) => {
    const b = L ? 0 : 0.03, r = random(4)
    for (const [w, y] of [[5.6, 0], [4.5, 0.32]]) { g.use(M.proconnesian, 0xcbc3b4, 0.92); if (L) g.box(0, y, 0, w, 0.32, w, { skip: 'bottom' }); else for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => { for (let i = 0; i < 4; i++) if (!(k === 1 && i === 3)) g.use(M.proconnesian, 0xcbc3b4, 0.84 + r() * 0.16).box(-w / 2 + ((i + 0.5) * (w - 0.7)) / 4, y + (r() - 0.5) * 0.015, w / 2 - 0.35, (w - 0.7) / 4 - 0.014, 0.32, 0.7, { bevel: b, skip: 'bottom' }) }).use(M.rubble, 0xc6baa5).quad([-w / 2 + 0.6, y + 0.3, w / 2 - 0.6], [w / 2 - 0.6, y + 0.3, w / 2 - 0.6], [w / 2 - 0.6, y + 0.3, -w / 2 + 0.6], [-w / 2 + 0.6, y + 0.3, -w / 2 + 0.6]) }
    pedestal(g, 2.7, 2.7, 2.3, { y: 0.64, level: L, tint: 0xd6ccba })
    g.use(M.bronze, 0x9db09a); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * 0.62, 2.93, z * 0.62, 0.34, 0.26, 0.34, { bevel: L ? 0 : 0.04 })
    g.at(0, 3.18, 0, 0, () => obelisk(g, 2.5, 1.86, 15.2, 0.35, L), { scale: 0.64 })
    if (!L) for (let i = 0; i < 5; i++) g.use(M.marble, 0xd8cebc, 0.9).at(2.2 + r() * 0.9, 0, 2.9 + r(), r() * 6, () => g.box(0, -0.03, 0, 0.3 + r() * 0.4, 0.2 + r() * 0.15, 0.3, { bevel: 0.03 }), { roll: r() * 0.3 })
  }, [34, 130, 4000], (g) => g.box(0, 0, 0, 5.6, 0.32, 5.6).box(0, 0.32, 0, 4.5, 0.32, 4.5).box(0, 0.64, 0, 2.9, 12, 2.9))
  // Pillar with the law of Constantine
  one('st-law', 14.6, -8.6, 0.1, (g, L) => {
    g.use(M.proconnesian, 0xcdc5b6).box(0, 0, 0, 2.1, 0.3, 1.5, { bevel: L ? 0 : 0.03, skip: 'bottom' }).box(0, 0.3, 0, 1.5, 0.24, 1.0, { bevel: L ? 0 : 0.02, skip: 'bottom' })
    g.use(M.marble, 0xd8cfbf, 0.95).box(0, 0.54, 0, 1.12, 2.9, 0.62, { bevel: L ? 0 : 0.02, skip: 'bottom' }).box(0, 3.44, 0, 1.3, 0.2, 0.8, { bevel: L ? 0 : 0.03 })
    if (!L) g.at(0, 1.1, 0.312, 0, () => text(g, ['ΑΥΤΟΚΡΑΤΩΡ', 'ΚΩΝΣΤΑΝΤΙΝΟΣ', 'ΤΗΝ ΠΟΛΙΝ', 'ΔΕΥΤΕΡΑΝ', 'ΡΩΜΗΝ', 'ΧΡΗΜΑΤΙΖΕΙΝ', 'ΝΟΜΩ', 'ΕΚΥΡΩΣΕΝ'], 0.94, 2.2, { most: 0.2, tint: 0x6a5e50 }))
  }, [26, 90, 400], (g) => g.box(0, 0, 0, 2.1, 0.3, 1.5).box(0, 0.3, 0, 1.4, 3.3, 0.9))
  // Long base of the emperor's horse, empty: sockets for the hooves, clamps torn out
  one('st-horsebase', 19.2, -9.2, 0.1, (g, L) => {
    g.use(M.proconnesian, 0xcac2b3).box(0, 0, 0, 3.3, 0.28, 5.2, { bevel: L ? 0 : 0.03, skip: 'bottom' })
    pedestal(g, 2.1, 4.0, 2.5, { y: 0.28, level: L, tint: 0xd3c9b7, inscription: L ? null : ['ΚΩΝΣΤΑΝΤΙΝΟΝ', 'ΤΟΝ ΜΕΓΑΝ'] })
    if (!L) { g.use(M.plaster, 0x2c251e, 1, 0.3); for (const [x, z] of [[-0.42, 0.95], [0.38, 0.75], [-0.36, -1.0], [0.42, -0.85]]) g.lathe([[0.13, 0], [0, 0.001]], { x, y: 2.782, z, seg: 10 }); g.use(M.drygrass, 0xd9cc9c); for (let i = 0; i < 26; i++) { const x = (g.rand() - 0.5) * 1.8, z = (g.rand() - 0.5) * 3.8, q = 0.12 + g.rand() * 0.2; g.tri([x - 0.02, 2.78, z], [x + 0.02, 2.78, z], [x + 0.03, 2.78 + q, z]).tri([x + 0.02, 2.78, z], [x - 0.02, 2.78, z], [x + 0.03, 2.78 + q, z]) } }
  }, [28, 100, 500], (g) => g.box(0, 0, 0, 3.3, 0.28, 5.2).box(0, 0.28, 0, 2.2, 2.5, 4.1))
  // Two bronzes that nobody has melted down yet, green and streaked
  S.statue(m, 'st-emperor', S.figure({ dress: 'cuirass', head: { beard: 0.5, wreath: true }, right: { elbow: [-0.36, 1.36, 0.1], hand: [-0.42, 1.62, 0.26] }, left: { elbow: [0.29, 1.16, 0.03], hand: [0.31, 0.95, 0.2] }, seed: 3 }), { cell: 0.021, tint: 0x8fae98, reach: [18, 50, 150], hi: [0.75, 2.05, 0.7], lo: [-0.75, -0.02, -0.6] })
  S.statue(m, 'st-magistrate', S.figure({ dress: 'toga', head: { beard: 0, hair: 1 }, seed: 8, turn: -0.15 }), { cell: 0.021, tint: 0x9ab39a, reach: [16, 45, 130] })
  const base = (name, w, d, h, tint, inscription = null) => m.proto(name, [40, 130, 500].map((far, L) => ({ far, build: (g) => { g.use(M.proconnesian, 0xcac1b1).box(0, 0, 0, w + 0.9, 0.24, d + 0.9, { bevel: L ? 0 : 0.03, skip: 'bottom' }); pedestal(g, w, d, h, { y: 0.24, level: L, tint, inscription: L ? null : inscription }) } })), { shadow: 1, solid: 'box', solidScale: 0.9 })
  base('st-base-tall', 1.35, 1.35, 2.7, 0xd6ccba, ['ΛΕΟΝΤΑ', 'ΤΟΝ ΝΙΚΗΤΗΝ', 'ΑΥΤΟΚΡΑΤΟΡΑ'])
  base('st-base', 1.05, 1.0, 1.55, 0xd0c6b4)
  m.instance('st-base-tall', -11.5, 0, -12.5, 0.12).instance('st-emperor', -11.5, 2.93, -12.5, 0.12, { scale: 1.45 })
  m.instance('st-base', 8.6, 0, -17.6, 0).instance('st-magistrate', 8.6, 1.78, -17.6, 0.1, { scale: 1.12 })
  for (const [x, z, yaw, s] of [[-4.6, -17.6, 0, 1], [-0.2, -17.6, 0.03, 0.92], [4.2, -17.7, -0.05, 1.05], [13, -17.5, 0.02, 0.9], [-23.6, 0.6, PI / 2, 1], [23.4, 1.5, -PI / 2, 0.95]]) m.instance('st-base', x, 0, z, yaw, { scale: s, tint: [0xffffff, 0xeee4d4, 0xe2d9cc][abs(Math.round(x)) % 3] })
  // Bronze tripod on a drum of porphyry
  one('st-tripod', -4.4, -11.4, 0.4, (g, L) => {
    const seg = L ? 8 : 24
    g.use(M.proconnesian, 0xcbc3b4).lathe([[1.1, 0], [1.1, 0.22], [0.86, 0.24], [0, 0.24]], { seg, crease: 0.9 }).use(M.porphyry, 0xd8c4bc).lathe([[0.72, 0.24], [0.7, 1.05], [0, 1.05]], { seg, crease: 0.9 })
    g.use(M.bronze, 0x94b09c)
    for (let k = 0; k < 3; k++) { const a = (k * PI * 2) / 3, q = (d, y) => [cos(a) * d, y, sin(a) * d]; g.tube([q(0.52, 1.05), q(0.44, 1.3), q(0.4, 1.9), q(0.5, 2.55)], 0.045, { seg: L ? 4 : 8 }); if (!L) { g.ball(...q(0.54, 1.1), 0.075, { seg: 8 }); g.tube(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * 2 * PI; return q(0.5 + cos(t) * 0.02, 2.82 + sin(t) * 0.14).map((v, j) => v + (j === 1 ? 0 : (j ? cos(a) : -sin(a)) * cos(t) * 0.13)) }), 0.018, { seg: 5, closed: true }) } }
    for (const y of [1.55, 2.1]) g.tube(Array.from({ length: 3 }, (_, k) => [cos((k * PI * 2) / 3) * 0.42, y, sin((k * PI * 2) / 3) * 0.42]), 0.02, { seg: 4, closed: true })
    g.lathe([[0, 2.32], [0.34, 2.38], [0.52, 2.52], [0.56, 2.66], [0.6, 2.7], [0.56, 2.71], [0.5, 2.56], [0, 2.4]], { seg, crease: 1 })
  }, [26, 90, 400], (g) => g.box(0, 0, 0, 1.6, 1.05, 1.6))
  // Round fountain with a reused capital as spout
  one('st-fountain', -15.4, 5.6, 0, (g, L) => {
    const seg = L ? 12 : 36
    g.use(M.proconnesian, 0xc6bead, 0.9).lathe([[3.0, 0], [3.0, 0.16], [2.4, 0.17]], { seg, crease: 0.9 })
    g.at(0, 0.14, 0, 0, () => basin(g, 2.25, 0.92, { level: L, tint: 0xd2c8b6, water: 0x4f6468 }))
    g.use(M.marble, 0xd2c9b9, 0.95).lathe([[0.4, 0.2], [0.4, 0.95], [0.3, 1.05], [0.26, 1.9], [0.3, 1.98]], { seg: L ? 8 : 20 }).use(M.marble, 0xdcd3c3).lathe([[0.27, 1.96], [0.32, 2.12], [0.5, 2.42], [0.56, 2.5], [0.56, 2.6], [0.2, 2.62], [0.04, 2.75]], { seg: L ? 8 : 20 })
    if (L < 2) { g.use(M.bronze, 0xa9b79a); for (let k = 0; k < 4; k++) { const a = (k * PI) / 2 + 0.4; g.tube([[cos(a) * 0.28, 1.62, sin(a) * 0.28], [cos(a) * 0.5, 1.6, sin(a) * 0.5]], 0.035, { seg: 6 }); g.use(M.window, 0xbfd4d8, 1).tube([[cos(a) * 0.5, 1.6, sin(a) * 0.5], [cos(a) * 0.72, 1.42, sin(a) * 0.72], [cos(a) * 0.86, 0.92, sin(a) * 0.86]], 0.014, { seg: 4 }).use(M.bronze, 0xa9b79a) } }
  }, [30, 110, 400], (g) => g.cyl(0, 0, 0, 2.4, 1.06, { seg: 16 }).cyl(0, 0, 0, 0.5, 2.6, { seg: 8 }))
}

/** Stalls, wares, pens. */
function market(m, rnd) {
  const used = ['stall-a', 'stall-b', 'stall-c', 'baskets', 'amphorae', 'sacks', 'pithoi', 'cart', 'hay', 'trough', 'coop', 'bench', 'spolia', 'rubbish', 'barrels', 'pots', 'tubs', 'shade']
  for (const k of used) { const p = list.find((q) => q.name === 'p-' + k); m.proto('s-' + k, p.lods.map((l) => ({ far: l.far * 1.3, build: l.build })), { shadow: p.lods.length - 1, solid: p.solid ? 'box' : null, solidScale: 0.84 }) }
  const put = (k, x, z, yaw, y = 0, s = 1) => m.instance('s-' + k, x, y, z, yaw + rnd.range(-0.06, 0.06), { tint: rnd.pick([0xffffff, 0xf4eadb, 0xe9dfd0, 0xfff6ea]), scale: s })
  const S3 = ['stall-a', 'stall-b', 'stall-c']
  for (let i = 0; i < 5; i++) { put(S3[i % 3], 6.4 + i * 4.1 + rnd.range(-0.3, 0.3), 9.3, 0); if (i !== 2) put(S3[(i + 1) % 3], 6.0 + i * 4.1 + rnd.range(-0.3, 0.3), 15.8, PI) }
  for (const [k, x, z, a] of [['baskets', 8.5, 11, 0.4], ['pots', 12.6, 14, 2], ['sacks', 24.6, 9.6, 0.1], ['amphorae', 22.7, 16.6, PI], ['shade', 14.5, 20.6, 0.2], ['tubs', 10.6, 20.8, 3], ['coop', 18.8, 21, 2.9], ['baskets', 20.4, 19.7, 1],
    ['trough', -19.3, 8.6, 1.9], ['cart', -22.4, 17.5, 0.9], ['cart', -17.2, 22.6, 2.3], ['hay', -24.2, 22.6, 0.3], ['spolia', 24.6, -15.4, -1.4], ['rubbish', 25.8, -19.4, 0.8], ['rubbish', -25.6, -18.6, 2], ['pithoi', 24.9, 5.2, -PI / 2], ['bench', -15.6, 20.2, 2.4], ['barrels', 25.4, 21.4, -PI / 2],
    ['stall-b', -25.2, -7.8, PI / 2], ['stall-c', -25.2, -12.2, PI / 2], ['sacks', -25.6, -15.3, PI / 2], ['stall-a', 24.8, -4, -PI / 2]]) put(k, x, z, a)
  // In the open stretches of the porticoes, against the back wall
  const back = -29 + T + 0.1
  for (const [k, x] of [['bench', -26.2], ['amphorae', -22.6], ['bench', -1.6], ['sacks', 1.2], ['pithoi', 11.6], ['baskets', 27.6]]) put(k, x, back, 0, FLOOR)
  for (const [k, z] of [['bench', 5.4], ['tubs', 1.6], ['bench', 8.8], ['amphorae', 25.6]]) put(k, -SIDE + T + 0.1, z, PI / 2, FLOOR)
  put('barrels', SIDE - T - 0.1, 24, -PI / 2, FLOOR)
  // On the terrace
  for (const [k, x, z, a] of [['stall-a', 16, 36.4, PI], ['stall-c', 21.5, 36.4, PI], ['hay', 33.6, 36.1, 0.8], ['cart', 27, 33, 1.2], ['sacks', 12.4, 34, PI / 2]]) put(k, x, z, a)
  // Pens of wattle for sheep and pigs; empty between two market days
  m.proto('st-hurdle', [0, 1].map((L) => ({ far: L ? 220 : 40, build: (g) => { g.use(M.timber, 0x9c8466); for (const x of [-1.2, 0, 1.2]) g.tube([[x, 0, 0], [x, 1.22, 0]], 0.04, { seg: L ? 4 : 6 }); g.use(M.reed, 0xb0946c); const n = L ? 3 : 9; for (let i = 0; i < n; i++) { const y = 0.16 + (i * 0.94) / (n - 1), f = i % 2 ? 1 : -1; g.tube(Array.from({ length: L ? 3 : 9 }, (_, k, N = L ? 2 : 8) => { const u = -1.3 + (2.6 * k) / N; return [u, y, f * 0.05 * cos((u * PI) / 1.2)] }), L ? 0.05 : 0.03, { seg: 4, caps: false }) } } })), { shadow: 1 })
  for (const [cx, cz, gap] of [[4.6, 21.8, 0], [-20.2, 13.2, 1]]) for (let k = 0; k < 4; k++) for (const o of [-1.28, 1.28]) {
    if (k === gap && o > 0) continue
    const a = (k * PI) / 2, x = cx + sin(a) * 2.58 + cos(a) * o, z = cz + cos(a) * 2.58 - sin(a) * o
    m.instance('st-hurdle', x, 0, z, a).collide((g) => g.at(x, 0, z, a, () => g.box(0, 0, 0, 2.5, 1.2, 0.1)))
  }
}
