// Guides for the routes of all walkers: rough closed lines through lanes, streets, porticoes, forums, quays, gates and churches. nav.mjs turns them into ways.
// → [{ kind, n, y, guide: [[x, z, y?]…], r (half width kept free), alt: narrower guides to try when the first one fails }]
import { random } from '../../src/world/crowd-kinds.js'
import { inside, world } from './places.mjs'
import { openGround, viewpoints } from './world.mjs'
const { hypot, floor, min, max, abs, round, sin, cos, ceil } = Math

const length = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s }
/** Points every `step` metres. */
export const even = (p, step) => {
  const out = [p[0]]
  let left = step
  for (let i = 1; i < p.length; i++) { const l = hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); let s = left; for (; s < l; s += step) out.push([p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * s) / l, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * s) / l]); left = s - l }
  if (hypot(out.at(-1)[0] - p.at(-1)[0], out.at(-1)[1] - p.at(-1)[1]) > 0.5) out.push(p.at(-1))
  return out
}
/** The line moved o metres to its right (the way people walk here), corners mitred. */
const beside = (p, o) => p.map((q, i) => {
  const a = p[max(0, i - 1)], b = p[min(p.length - 1, i + 1)], u = [q[0] - a[0], q[1] - a[1]], v = [b[0] - q[0], b[1] - q[1]], lu = hypot(...u) || 1, lv = hypot(...v) || 1
  let nx = -(i ? u[1] / lu : v[1] / lv) - (i < p.length - 1 ? v[1] / lv : u[1] / lu), nz = (i ? u[0] / lu : v[0] / lv) + (i < p.length - 1 ? v[0] / lv : u[0] / lu)
  const l = hypot(nx, nz) || 1
  return [q[0] + (nx / l) * o * min(1.4, 2 / l), q[1] + (nz / l) * o * min(1.4, 2 / l)]
})
const thereAndBack = (p, a, b = a) => [...beside(p, a), ...beside([...p].reverse(), b)]

export function guides(city, { lanes, crossings, dense, churches, wharf }) {
  const rnd = random(5), out = [], H = city.height, streets = city.geo.streets, S = (id) => city.sites.find((s) => s.id === id)
  const add = (kind, n, guide, y, o = {}) => n > 0 && guide.length > 2 && out.push({ kind, n: round(n), guide, y, r: 0.3, ...o })

  // ---------------------------------------------------------------- the great streets
  const crowd = (s) => (/Milion|to Forum of Theodosius/.test(s.name) ? 4.2 : /to Philadelphion/.test(s.name) ? 2.8 : /Philadelphion to Forum Bovis/.test(s.name) ? 1.3 : /Forum Bovis to/.test(s.name) ? 0.5 : /Makros/.test(s.name) ? 1.5 : /Maurianos/.test(s.name) ? 1.1 : /Philadelphion to the Holy/.test(s.name) ? 0.4 : 0.2)
  const great = streets.filter((s) => s.porticoed || s.width >= 14)
  for (const s of great) {
    const L = length(s.points), C = s.width / 2 - 4.7, c = crowd(s), line = even(s.points, 4), part = (a, b) => line.slice(max(0, round(a / 4)), min(line.length, round(b / 4) + 1)), road = C - 1.6
    for (let a = 0; a < L - 40; a += 75) {
      const l = rnd.range(130, 260), b = min(L, a + l), p = part(a, b)
      if (p.length < 8) continue
      const o = rnd.range(0.25, 0.8) * road, q = rnd.range(0.3, 0.95) * road
      add('street', ((b - a) * 2 * 0.042 * c), thereAndBack(p, o, q), null)
      add('street', ((b - a) * 2 * 0.034 * c), thereAndBack(p, rnd.range(0.55, 1) * road, rnd.range(0.1, 0.5) * road), null)
    }
    // Under the porticoes, from bay to bay
    for (const side of [1, -1]) {
      const bays = porticoes(city, s, side)
      for (let a = 0; a < bays.length - 12; a += 22) {
        const n = 30 + floor(rnd() * 40), row = bays.slice(a, a + n)
        if (row.length < 12) continue
        const walk = [...row.map((o) => [...world(o, 1.85, -2.55), o.y + 0.1]), ...[...row].reverse().map((o) => [...world(o, 1.85, -1.35), o.y + 0.1])]
        add('street', row.length * 3.7 * 2 * 0.042 * min(c, 1.6), walk, row[0].y + 0.1, { pull: 0.05, miss: 5 })
      }
    }
    // Carts and beasts keep to the middle
    for (let a = 0; a < L - 100; a += 260) { const p = part(a, min(L, a + rnd.range(260, 420))); if (p.length > 24) { const o = min(2.2, road * 0.45); add('traffic', length(p) * 2 * 0.011 * min(1.4, max(0.4, c)), thereAndBack(p, o), null, { r: 0.75, margin: 9 }); if (/Mese/.test(s.name) || c > 0.6) add('carts', 1 + (c > 0.5), thereAndBack(p, o * 0.9), null, { r: 1.05, margin: 10 }) } }
  }

  // ---------------------------------------------------------------- lanes: walks of a few hundred metres that turn off here and there
  const seen = lanes.map((l) => new Uint8Array(l.pts.length))
  const order = lanes.flatMap((l, i) => (great.some((s) => abs(s.width - l.w) < 0.01 && hypot(s.points[0][0] - l.pts[0][0], s.points[0][1] - l.pts[0][1]) < 2) ? [] : Array.from({ length: ceil(l.pts.length / 24) }, (_, k) => [i, min(l.pts.length - 1, k * 24), rnd()]))).sort((a, b) => a[2] - b[2])
  for (const l of lanes) if (great.some((s) => hypot(s.points[0][0] - l.pts[0][0], s.points[0][1] - l.pts[0][1]) < 2)) seen[l.id].fill(1)
  const wander = (i, j, want) => {
    const path = [], been = new Set([i])
    let dir = j > lanes[i].pts.length / 2 ? -1 : 1, l = 0, last = null
    for (;;) {
      const p = lanes[i].pts[j]
      if (!p) break
      if (last) l += hypot(p[0] - last[0], p[1] - last[1])
      path.push([p[0], p[1], lanes[i].w, i, j])
      last = p
      if (l > want) break
      const turns = (crossings[i].get(j) ?? []).filter(([m]) => !been.has(m)), end = !lanes[i].pts[j + dir]
      if (turns.length && (end || rnd() < 0.3)) { const [m, n] = rnd.pick(turns); been.add(m); i = m; j = n; dir = n < 3 ? 1 : n > lanes[m].pts.length - 4 ? -1 : rnd() < 0.5 ? 1 : -1; continue }
      if (end) break
      j += dir
    }
    return { path, l }
  }
  for (const [i, j] of order) {
    if (seen[i][j]) continue
    const d = dense(...lanes[i].pts[j])
    // In the fields and on the outskirts only some of the lanes are walked
    if (rnd() > (lanes[i].w >= 5 ? 1 : 0.2 + d * 0.75)) continue
    const { path, l } = wander(i, j, rnd.range(110, 300))
    if (l < 35) continue
    for (const q of path) seen[q[3]][q[4]] = 1
    const p = even(path.map((q) => [q[0], q[1]]), 4), w = min(...path.map((q) => q[2])), wide = path.reduce((s, q) => s + q[2], 0) / path.length, o = min(w / 2 - 0.75, w * 0.24, 2.6)
    const k = 0.0008 + 0.003 * d * d * (wide > 7 ? 2.2 : wide > 4.5 ? 1.4 : 1), kind = d < 0.09 ? 'country' : 'lane', y = null, n = l * 2 * k + rnd() - 0.45
    // Many lanes are empty for the moment
    if (n >= 0.5) add(kind, n, thereAndBack(p, o), y, { alt: [thereAndBack(p, 0.25), thereAndBack(p, 0), ...(p.length > 14 ? [p.slice(0, p.length * 0.55), p.slice(p.length * 0.45), p.slice(0, p.length * 0.3), p.slice(p.length * 0.7)].map((q) => thereAndBack(q, 0.2)) : [])] })
    if (w >= 4.6 && rnd() < 0.3 + d * 0.3) add('lane-animals', 1 + (wide > 8), thereAndBack(p, min(o, w / 2 - 1.5)), y, { r: 0.7, alt: [thereAndBack(p, 0.3)] })
    if (rnd() < 0.1 * d) add('dogs', 1, thereAndBack(p.slice(0, 26), o * 0.6), y, { alt: [thereAndBack(p.slice(0, 26), 0)] })
    if (rnd() < 0.09 * d) { const a = floor(rnd() * max(1, p.length - 8)); add('kids', 2 + floor(rnd() * 2), thereAndBack(p.slice(a, a + 6), o * 0.8), y) }
    if (d < 0.16 && w >= 4 && rnd() < 0.22) add('flock', 1, thereAndBack(p, 0.6), y, { r: 0.7 })
  }
  // The streets outside the great ones that carry more: a second and third band of walkers
  for (const s of streets) {
    if (great.includes(s) || s.width < 8) continue
    const L = length(s.points), line = even(s.points, 4)
    for (let a = 0; a < L - 40; a += 170) { const p = line.slice(round(a / 4), round((a + rnd.range(120, 240)) / 4)); if (p.length < 8) continue; const [x, z] = p[p.length >> 1], d = dense(x, z); add('street', length(p) * 2 * 0.026 * d, thereAndBack(p, s.width * 0.3), null, { alt: [thereAndBack(p, s.width * 0.15)] }); add('traffic', length(p) * 0.012 * max(0.4, d), thereAndBack(p, 1.4), null, { r: 0.75, alt: [thereAndBack(p, 0.5)] }) }
  }

  // ---------------------------------------------------------------- forums and squares
  const ramble = (poly, y, n, step, kind, count, o = {}) => {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cz = poly.reduce((s, p) => s + p[1], 0) / poly.length
    for (let k = 0; k < n; k++) {
      const c = [], turn = rnd() < 0.5 ? -1 : 1, m = 4 + floor(rnd() * 3), a0 = rnd() * 6.283, R = [min(...xs), max(...xs), min(...zs), max(...zs)]
      // Corners round a random centre, so that the loop does not cross itself
      const ex = cx + rnd.range(-0.18, 0.18) * (R[1] - R[0]), ez = cz + rnd.range(-0.18, 0.18) * (R[3] - R[2])
      for (let i = 0; i < m; i++) { const a = a0 + ((i + rnd.range(-0.25, 0.25)) / m) * 6.283 * turn; let r = 200; while (r > 2 && !inside(ex + cos(a) * r, ez + sin(a) * r, poly)) r -= 1.5; r *= rnd.range(0.3, 0.88); c.push([ex + cos(a) * r, ez + sin(a) * r]) }
      add(kind, count, even([...c, c[0]], step).slice(0, -1).map(([x, z]) => [x, z]), y, { miss: 4, reach: 3.5, margin: 9, pull: 0.03, ...o })
    }
  }
  for (const f of city.geo.forums) {
    const y = (S(f.id)?.y ?? H(...f.poly[0])) + 0.2, [n, c, beasts] = { strategion: [14, 8, 3], augustaion: [10, 7, 0], 'forum-constantine': [17, 9, 3], 'forum-theodosius': [18, 8, 3], philadelphion: [8, 7, 1], 'forum-bovis': [13, 7, 4], 'forum-arcadius': [7, 4, 2] }[f.id]
    ramble(f.poly, y, n, 7, /strategion|bovis/.test(f.id) ? 'market' : 'street', c)
    ramble(f.poly, y, beasts, 7, 'traffic', 2, { r: 0.75 })
    ramble(f.poly, y, 2, 6, 'kids', 2)
    if (/augustaion|constantine|strategion/.test(f.id)) ramble(f.poly, y, 1, 7, 'patrol', 1)
  }
  for (const [x, z, r] of city.layout.squares) { const p = Array.from({ length: 10 }, (_, i) => [x + cos(i * 0.628) * r, z + sin(i * 0.628) * r]), d = dense(x, z); ramble(p, H(x, z) + 0.3, 1 + round(d * 2), 5, 'lane', 1 + round(d * 3)); if (rnd() < 0.5) ramble(p, H(x, z) + 0.3, 1, 4, 'kids', 3) }

  // ---------------------------------------------------------------- the wharf of the Golden Horn and the other harbours
  const W = wharf
  for (let q = W.s[0] + 10; q < 3900; q += 42) {
    const l = rnd.range(70, 170), d1 = rnd.range(10.8, 12.6), d2 = rnd.range(13.4, 15.6), steps = (a, b, d) => { const r = []; for (let i = 0, n = max(1, round(abs(b - a) / 6)); i <= n; i++) r.push(W.at(a + ((b - a) * i) / n, d)); return r }, y = W.Y(q) + 0.2
    add('wharf', l * 2 * 0.055, [...steps(q, min(3985, q + l), d1), ...steps(min(3985, q + l), q, d2)], y, { reach: 3.2, miss: 4, margin: 8 })
    if (rnd() < 0.85) add('traffic', 3, [...steps(q, min(3985, q + l), 11.6), ...steps(min(3985, q + l), q, 14.4)], y, { r: 0.75, reach: 3, miss: 4, margin: 8 })
  }
  // Porters between the landing stages and the stores
  for (const t of W.stages) for (const e of [0, 1]) {
    if (e && !t.gate) continue
    const out0 = 6 + rnd() * 9, y = t.y + 0.25, P = (d, o) => [t.p[0] + t.n[0] * d + t.n[1] * o, t.p[1] + t.n[1] * d - t.n[0] * o], s = rnd.range(-9, 9) + e * 14, E = W.E(t.s)
    const store = W.at(t.s + s, 7.5), a = [P(out0, 0.7), P(out0 / 2, 0.7), P(-1, 0.8), P(-6, 1.2), W.at(t.s + s * 0.6, 12.4), store], b = [W.at(t.s + s * 0.6 + 1.6, 12), P(-6, -1), P(-1, -0.8), P(out0 / 2, -0.7), P(out0, -0.7)]
    void E
    add('porters', 2 + floor(rnd() * 3), [...a, ...b].map((v) => v), y, { reach: 2.4, miss: 3, margin: 8 })
  }
  const posts = city.places.get('bollard')?.filter((o) => o.model === 'harbours') ?? []
  for (const h of city.geo.harbours) {
    const near = posts.filter((o) => { let d = 1e9; for (const p of h.poly) d = min(d, hypot(p[0] - o.x, p[1] - o.z)); return d < 70 })
    if (near.length < 6) continue
    // Follow the quay from post to post
    const left = new Set(near)
    while (left.size > 5) {
      let o = left.values().next().value
      const row = [o]
      left.delete(o)
      for (;;) { let b = null, d = 34; for (const q of left) { const e = hypot(q.x - o.x, q.z - o.z); if (e < d) (d = e), (b = q) } if (!b || row.length > 11) break; row.push(b); left.delete(b); o = b }
      if (row.length < 5) continue
      const line = row.map((q) => [q.x, q.z])
      add('wharf', max(2, length(line) * 2 * 0.03), thereAndBack(even(line, 6), 1.4, -2.4), row[0].y + 0.2, { reach: 3.5, miss: 5, margin: 8, alt: [thereAndBack(even(line, 6), -1.4, 2.4)] })
      add('porters', 2 + length(line) / 40, thereAndBack(even(line, 6), 1.9, -2.9), row[0].y + 0.2, { reach: 3.5, miss: 5, margin: 8, alt: [thereAndBack(even(line, 6), -1.9, 2.9)] })
      add('traffic', 1 + length(line) / 90, thereAndBack(even(line, 6), 3.4), row[0].y + 0.2, { r: 0.75, reach: 3.5, miss: 5, margin: 8, alt: [thereAndBack(even(line, 6), -3.4)] })
    }
  }

  // ---------------------------------------------------------------- gates of the land walls: from the street across the moat into the country
  for (const g of city.geo.walls.land.gates) {
    if (g.kind === 'postern' || g.kind === 'triumphal') continue
    const dx = sin(g.yaw), dz = cos(g.yaw), P = []
    for (let d = -46; d <= 92; d += 6) P.push([g.x + dx * d, g.z + dz * d])
    // The military gates have no bridge over the moat: only soldiers, and they stay inside
    if (g.kind === 'military') { const y = city.physics.floor(P[0][0], P[0][1], H(...P[0]) + 1.2); add('patrol', 2, thereAndBack(P.slice(0, 9), 0.9), y, { reach: 4, miss: 3, margin: 9, alt: [thereAndBack(P.slice(0, 7), 0.5), thereAndBack(P.slice(2, 8), 0.3)] }); continue }
    const n = 7, y = city.physics.floor(P[0][0], P[0][1], H(...P[0]) + 1.2)
    add('gate', n, thereAndBack(P, 0.95), y, { r: 0.7, reach: 4, miss: 6, margin: 9, alt: [thereAndBack(P, 0.5), thereAndBack(P.slice(5), 0.6), thereAndBack(P.slice(0, 14), 0.6)] })
    if (g.kind === 'main') { add('gate', n - 1, thereAndBack(P.slice(2, -3), 0.8), y, { reach: 4, miss: 6, margin: 9, alt: [thereAndBack(P, 0.3), thereAndBack(P.slice(5), 0.4), thereAndBack(P.slice(0, 14), 0.4)] }); add('patrol', 3, thereAndBack(P.slice(0, 7), 1.6), y, { reach: 4, miss: 3 }) }
    if (g.kind === 'main' && rnd() < 0.8) { const Q = [[g.x + dx * 95, g.z + dz * 95], [g.x + dx * 150 - dz * 40, g.z + dz * 150 + dx * 40], [g.x + dx * 170 + dz * 50, g.z + dz * 170 - dx * 50], [g.x + dx * 110 + dz * 30, g.z + dz * 110 - dx * 30]]; add('flock', 1, even([...Q, Q[0]], 8).slice(0, -1), H(...Q[0]), { r: 0.7, miss: 4, reach: 4 }) }
  }

  // ---------------------------------------------------------------- churches: from the street through the gate to the nave and back
  for (const c of Object.values(churches)) {
    const p = even(c.points, 2.5)
    add('church', 1 + (rnd() < 0.5), thereAndBack(p, 0.32), H(...c.points[0]) + 0.4, { reach: 1.6, miss: 2, margin: 4, alt: [thereAndBack(p, 0)] })
  }
  const tour = (kind, n, y, pts, o) => add(kind, n, even([...pts, pts[0]], 3.5).slice(0, -1), y, { reach: 2.6, miss: 4, margin: 8, pull: 0.02, ...o })
  // Hagia Sophia: atrium, narthex, nave, aisles
  tour('church', 5, 33.2, [[-81, -36], [-70, -53], [-52, -50], [-47, -40], [-58, -26], [-72, -24]])
  tour('church', 4, 33.2, [[-62, -45], [-74, -32], [-59, -19], [-48, -36]])
  tour('church', 4, 33.2, [[-58.8, -33.4], [-46, -26], [-38.1, -21.9], [-24, -12], [-8, -8], [6, 4], [-2, 8], [-14, -3], [-27, -14], [-40, -24], [-50, -30]])
  tour('church', 4, 33.2, [[-28.7, -35.7], [-44, -13], [-52, -2], [-46, -8], [-30, -32]])
  tour('church', 3, 33.2, [[-14, -8], [-2, -14], [12, 2], [4, 14], [-10, 6]])
  tour('church', 3, 33.2, [[6.1, -26.4], [-14, -36], [-10, -31], [18, -14], [22, -16]])
  tour('church', 3, 33.2, [[-26, 8], [-12, 22], [2, 32], [-2, 28], [-20, 16]])
  tour('street', 5, 32.6, [[-89, 69], [-70, 40], [-52, 60], [-60, 88], [-80, 80]])
  tour('street', 5, 32.6, [[-120, 60], [-150, 52], [-172, 48], [-160, 60], [-130, 72]])
  for (const [kind, n, y, pts] of [
    ['church', 2, 31.6, [[33, -181], [48, -170], [65, -158], [74, -148], [64, -154], [46, -168]]],
    ['church', 3, 61.1, [[-2596, -1300], [-2575, -1279], [-2559, -1262], [-2558, -1240], [-2563, -1258], [-2580, -1283]]],
    ['monastery', 3, 20.5, [[-4376, 1368], [-4362, 1366], [-4358, 1378], [-4372, 1382]]], ['monastery', 2, 20.5, [[-4362, 1374], [-4346, 1377], [-4334, 1380], [-4345, 1375]]],
    ['church', 3, 6.2, [[-3206, -3328], [-3192, -3326], [-3178, -3325], [-3190, -3322]]], ['church', 2, 53.3, [[-3702, -126], [-3690, -122], [-3678, -118], [-3692, -120]]],
    ['church', 2, 5.7, [[-696, 632], [-684, 637], [-666, 643], [-682, 640]]], ['church', 2, 33.7, [[-2318, -628], [-2304, -622], [-2306, -632], [-2314, -618]]],
    ['palace', 3, 30.7, [[-140, 200], [-150, 208], [-165, 212], [-150, 192]]], ['palace', 3, 30.7, [[-282, 361], [-300, 372], [-318, 366], [-290, 350]]], ['palace', 3, 30.7, [[-350, 380], [-366, 396], [-380, 404], [-360, 384]]],
    ['palace', 3, 16.2, [[-183, 497], [-172, 500], [-160, 530], [-144, 544], [-150, 526]]], ['palace', 3, 26.2, [[-280, 445], [-296, 470], [-270, 480], [-262, 455]]], ['palace', 2, 26.2, [[-97, 332], [-80, 310], [-63, 296], [-75, 318]]],
    ['palace', 2, 17.2, [[-57, 452], [-70, 440], [-50, 436], [-40, 446]]], ['palace', 3, 24.4, [[-3216, -3219], [-3232, -3208], [-3249, -3199], [-3236, -3216]]], ['palace', 2, 27.2, [[4, 134], [20, 128], [30, 138], [14, 146]]],
    ['palace', 3, 32.3, [[-57, 95], [-64, 108], [-72, 122], [-68, 110]]], ['palace', 2, 9.2, [[-330, 660], [-316, 672], [-300, 664], [-314, 652]]],
    ['street', 5, 31.6, [[-262, 146], [-280, 158], [-300, 196], [-320, 226], [-300, 210], [-276, 168]]], ['street', 4, 31.3, [[-323, 230], [-380, 300], [-420, 330], [-440, 366], [-400, 330], [-340, 260]]],
    ['street', 4, 32.1, [[-150, 2], [-166, 10], [-180, 0], [-164, -8]]], ['street', 3, 31.7, [[-114, 90], [-128, 104], [-143, 124], [-130, 112]]],
    ['church', 3, 32.1, [[20, -83], [28, -78], [38, -72], [30, -86]]], ['patrol', 3, 14.2, [[497, -295], [506, -320], [500, -350], [490, -320]]], ['patrol', 2, 3, [[-298, -1516], [-280, -1512], [-290, -1540], [-310, -1530]]],
  ]) tour(kind, n, y, pts)
  // Round the monasteries of the layout
  const bells = city.places.get('p-semantron') ?? []
  for (const o of bells) { const a = rnd() * 6.283, R = rnd.range(7, 14), p = Array.from({ length: 6 }, (_, i) => [o.x + cos(a + i * 1.047) * R, o.z + sin(a + i * 1.047) * R]); tour('monastery', 2 + (rnd() < 0.5), o.y + 0.2, p) }
  // … and monks in the lanes round about
  for (const o of bells) {
    let best = null, d = 110
    for (const l of lanes) for (let j = 0; j < l.pts.length; j++) { const e = hypot(l.pts[j][0] - o.x, l.pts[j][1] - o.z); if (e < d) (d = e), (best = [l.id, j]) }
    if (!best) continue
    const { path, l } = wander(...best, rnd.range(90, 170)), p = even(path.map((q) => [q[0], q[1]]), 4), w = min(...path.map((q) => q[2]))
    if (l > 35) add('monastery', 2 + floor(rnd() * 2), thereAndBack(p, min(w / 2 - 0.75, w * 0.24, 2)), null, { alt: [thereAndBack(p, 0.25), thereAndBack(p, 0)] })
  }
  // Patrols on the land walls and the guard at the Golden Gate
  tour('patrol', 2, 13.6, [[-4840, 1736], [-4848, 1722], [-4838, 1712], [-4832, 1728]])
  const sights = viewpoints(city)
  for (const s of sights) if (s.id === 'land-walls' && /^On the inner wall/.test(s.title)) {
    const g = city.geo.walls.land.gates.reduce((a, b) => (hypot(b.x - s.x, b.z - s.z) < hypot(a.x - s.x, a.z - s.z) ? b : a)), tx = cos(g.yaw), tz = -sin(g.yaw)
    for (const e of [-1, 1]) { const line = (o) => Array.from({ length: 9 }, (_, i) => [s.x + tx * e * i * 4 + tz * o, s.z + tz * e * i * 4 - tx * o]); add('patrol', 2, thereAndBack(line(0), 0.35), s.y + 0.2, { reach: 3, miss: 3, margin: 6, alt: [thereAndBack(line(1), 0.3), thereAndBack(line(-1), 0.3), thereAndBack(line(0).slice(0, 5), 0)] }) }
  }

  // ---------------------------------------------------------------- open paved ground round the great buildings
  for (const { poly, area, share } of openGround(city)) {
    const n = max(1, round((area * share) / 620))
    ramble(poly, null, n, 6, 'street', max(3, min(8, round((area * share) / n / 80))))
    if (area > 5000) ramble(poly, null, 3, 7, 'traffic', 2, { r: 0.75 }), ramble(poly, null, 2, 6, 'kids', 2), ramble(poly, null, 1, 7, 'patrol', 2)
  }
  // The arena of the Hippodrome on a day without races: strollers round the spina, horses being led and ridden
  const hippo = S('hippodrome')
  if (hippo) for (const [kind, n, mid, u, v, r] of [ // middle of the loop across the arena, half width, half length; the spina reaches 115 m each way
    ['street', 9, 0, 12, 134, 0.3], ['street', 8, 0, 23, 150, 0.3], ['traffic', 6, 0, 29, 160, 0.75], ['kids', 3, 20, 6, 28, 0.3], ['street', 6, 18, 8, 55, 0.3], ['street', 6, -18, 8, 60, 0.3], ['patrol', 2, -30, 4, 90, 0.3]]) {
    const ring = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.283; return world(hippo, mid + u * max(-1, min(1, cos(a) * 1.6)), v * sin(a)) })
    tour(kind, n, hippo.y + 0.2, ring, { r })
  }
  return out
}

/** Bays of the porticoes on one side of a street, in order. */
function porticoes(city, s, side) {
  const list = [], line = even(s.points, 4)
  for (const n of ['pottery', 'cloth', 'bread', 'metal', 'wine', 'grocer', 'shut']) for (const o of city.places.get('shop-' + n) ?? []) {
    let d = 1e9, k = 0
    for (let i = 0; i < line.length; i++) { const e = hypot(line[i][0] - o.x, line[i][1] - o.z); if (e < d) (d = e), (k = i) }
    if (d > s.width / 2 + 3 || k < 1 || k > line.length - 2) continue
    const a = line[k - 1], b = line[k + 1], c = (b[0] - a[0]) * (o.z - a[1]) - (b[1] - a[1]) * (o.x - a[0])
    if (Math.sign(c) === side) list.push([((o.x - a[0]) * (b[0] - a[0]) + (o.z - a[1]) * (b[1] - a[1])) / hypot(b[0] - a[0], b[1] - a[1]) + k * 4, o])
  }
  return list.sort((a, b) => a[0] - b[0]).map((l) => l[1])
}
