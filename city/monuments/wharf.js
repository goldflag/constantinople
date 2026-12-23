// The waterfront of the Golden Horn outside the sea wall, from the Neorion to the Gate of the Plateia: the busiest shore of the city.
// World coordinates, y = 0 is the sea.
//
// Sources: P. Magdalino, The Maritime Neighborhoods of Constantinople, DOP 54 (2000) 209-26: from the tenth century trade moved from the
// Marmara harbours to this shore; M. Balard, Les ports de Constantinople (1997); the Venetian and Genoese documents of 1148-1202 list a row
// of landing stages (skalai) with sheds and money changers' tables below the wall between Perama and the Drungarios; W. Müller-Wiener,
// Die Häfen von Byzantion (1994). Known: a strip of shore outside the wall, timber landing stages opposite the gates, stores against the wall.
// Conjecture: number and length of the stages, the make of the quay (after the piled and stone-filled quays found at Yenikapı), every shed.
import { M } from '../kit/materials.js'
import { PI, abs, ceil, clamp, cos, floor, hypot, lerp, max, min, random, sin, smooth } from '../kit/geom.js'
import { house } from './fabric/house.js'
import { geo, ground, heading, seaRun } from './walls/place.js'
import { noise2 } from './walls/path.js'
import { harbourProtos } from './walls/quays.js'
import { riprap } from './walls/shore.js'
import { goodsProtos, sheds } from './walls/goods.js'
import { BAY, DECK, FRONTS, SKALAI, TOP, skalaFloor, wharfProtos } from './walls/wharf.js'
import { plan as wallPlan } from './sea-walls.js'

const S0 = 2694, S1 = 4000, S2 = 4031 // S2: the way goes on behind the western mole of the Neorion; along the wall, counted from Blachernae; the Plateia gate lies at 2757, the Neorion gate at 4045
const PATH = [10.5, 15.3] // the way along the wharf, measured from the wall
const TOWERS = { a: { w: 8.2, l: 6.4 }, b: { w: 7.4, l: 7.2 }, c: { w: 8.4, l: 8.6 }, d: { w: 10.6, l: 8.4 } }

/** Everything that harbours.js also needs: the line of the wharf, the landing stages and the berths beside them. */
export function layout() {
  const H = ground(), w = geo().walls.sea.goldenHorn, run = seaRun(w.line)
  const n = Math.round((S1 - S0) / BAY), step = (S1 - S0) / n, all = n + ceil((S2 - S1) / step), mean = (v, r) => v.map((_, i) => { let s = 0, c = 0; for (let k = -r; k <= r; k++) if (v[i + k] !== undefined) (s += v[i + k], c++); return s / c })
  const s = Array.from({ length: all + 1 }, (_, i) => S0 + i * step)
  const nor = s.map((q) => { let a = 0, b = 0; for (const k of [-18, -9, 0, 9, 18]) { const [x, z] = run.normal(clamp(q + k, 0, run.length)); a += x; b += z } const l = hypot(a, b); return [a / l, b / l] })
  // The edge follows the line where the water is about 0.9 m deep.
  const edge = mean(mean(s.map((q, i) => { const p = run.point(q); let d = 21; while (d < 29 && H(p[0] + nor[i][0] * d, p[1] + nor[i][1] * d) > -0.9) d += 0.25; return clamp(d + 0.6, 24, 28.5) }), 2), 1)
  const top = s.map((q) => lerp(TOP, 2.02, smooth(3930, 3990, q)))
  const at = (q, d) => { const t = clamp((q - S0) / step, 0, all - 1e-6), i = floor(t), f = t - i, p = run.point(s[i]), r = run.point(s[i + 1]), a = [p[0] + nor[i][0] * d, p[1] + nor[i][1] * d], b = [r[0] + nor[i + 1][0] * d, r[1] + nor[i + 1][1] * d]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)] }
  const along = (v) => (q) => { const t = clamp((q - S0) / step, 0, all - 1e-6), i = floor(t); return Array.isArray(v[0]) ? [0, 1].map((k) => lerp(v[i][k], v[i + 1][k], t - i)) : lerp(v[i], v[i + 1], t - i) }
  const E = along(edge), Y = along(top), N = along(nor)
  // Beyond S1 the ground ends at the masonry of the mole.
  const P = geo().harbours.find((h) => /Neorion/.test(h.name)).poly, [a6, b6] = [P[6], P[7]], l6 = hypot(b6[0] - a6[0], b6[1] - a6[1]), off = ([x, z]) => ((x - a6[0]) * (b6[1] - a6[1]) - (z - a6[1]) * (b6[0] - a6[0])) / l6
  const cap = (q) => { if (q <= S1 + 0.01) return 1e9; let d = 1.4; while (d < 26 && off(at(q, d)) > 4.3) d += 0.1; return d }
  const nodes = wallPlan(run, w, { H, T: TOWERS, G: { main: 'main', small: 'small' }, seed: 7, first: false, last: false })
  const gates = nodes.flatMap((q, i) => (q.gate ? [{ name: q.gateName, s: (q.s + nodes[i + 1].s) / 2, y: (q.y + nodes[i + 1].y) / 2 - 8.6 }] : [])).filter((g) => g.s > S0 && g.s < S1)
  const towers = nodes.filter((q) => q.tower && q.s > S0 - 10 && q.s < S1 + 10).map((q) => ({ s: q.s, half: (q.tower.T.w * q.tower.scale[0]) / 2, out: 1.5 + q.tower.T.l }))
  // Landing stages: one opposite every gate with a smaller one on either side, the rest 44-56 m apart.
  const rnd = random(1000), stages = []
  for (const g of gates) { stages.push({ s: g.s, kind: 'skala-big', gate: g.name }); for (const e of [-1, 1]) stages.push({ s: g.s + e * (27 + rnd() * 3), kind: 'skala-mid' }) }
  stages.sort((a, b) => a.s - b.s)
  const ends = [{ s: S0 - 14 }, ...stages, { s: S1 - 6 }]
  for (let i = 1; i < ends.length; i++) { const a = ends[i - 1].s, l = ends[i].s - a, k = Math.round(l / 50); for (let j = 1; j < k; j++) stages.push({ s: a + (l * (j + (rnd() - 0.5) * 0.12)) / k, kind: rnd() < 0.45 ? 'skala-low' : 'skala-mid' }) }
  stages.sort((a, b) => a.s - b.s)
  const berths = [], put = (name, q, d, turn, length, beam) => { const [x, z] = at(q, d), [nx, nz] = N(q); berths.push({ harbour: 'Golden Horn, ' + name, x: +x.toFixed(1), z: +z.toFixed(1), yaw: +(turn ? Math.atan2(-nz, nx) : Math.atan2(-nx, -nz)).toFixed(3), length, beam }) }
  stages.forEach((t, i) => {
    const { w: wide, len, head } = SKALAI[t.kind], near = gates.reduce((a, g) => (abs(g.s - t.s) < abs(a.s - t.s) ? g : a)), q = E(t.s), next = stages[i + 1]
    t.k = t.gate ? 1 : 0.9 + rnd() * 0.2
    t.p = at(t.s, q); t.n = N(t.s); t.y = Y(t.s) - 0.05
    // Beside the stage, bow to the open water; behind a cross head there is room for a shorter hull
    const L = head ? len - 6.5 : len * t.k - 2
    for (const e of [-1, 1]) { const o = e * (wide / 2 + 3.15), d = 2 + L / 2; berths.push({ harbour: 'Golden Horn, ' + near.name, x: +(t.p[0] + t.n[0] * d + t.n[1] * o).toFixed(1), z: +(t.p[1] + t.n[1] * d - t.n[0] * o).toFixed(1), yaw: +Math.atan2(-t.n[0], -t.n[1]).toFixed(3), length: +min(22, L).toFixed(1), beam: 5.8 }) }
    // Along the quay between two stages
    if (next && next.s - t.s > 43 && rnd() < 0.55) put(near.name, (t.s + next.s) / 2, E((t.s + next.s) / 2) + 3.3, true, 20, 5.6)
  })
  return { H, run, n, all, step, s, nor, edge, top, at, cap, E, Y, N, gates, towers, stages, berths }
}

export default function build(m) {
  const W = layout(), { H, run, n, all, step, s, nor, edge, top, at, cap, E, Y, N, gates, towers, stages } = W, rnd = random(515)
  harbourProtos(m); wharfProtos(m); goodsProtos(m); riprap(m)
  const lean = sheds(m), nearGate = (q) => gates.reduce((a, g) => min(a, abs(g.s - q)), 1e9)

  // ---------------------------------------------------------------- kinds of front, bay by bay
  const kind = []
  for (let i = 0; i < n;) { const k = rnd.pick(['timber', 'timber', 'stone', 'crib', 'stone']), l = k === 'timber' ? 3 + rnd.int(4) : 2 + rnd.int(3); for (let j = 0; j < l && i < n; j++, i++) kind[i] = kind[i - j - 1] === k && !j ? 'crib' : k }
  for (let i = 0; i < n; i++) { const d = nearGate(S0 + (i + 0.5) * step); if (d < 16) kind[i] = 'stone'; else if (d < 40 && kind[i] === 'crib') kind[i] = 'timber' }
  const free = (i) => stages.every((t) => abs(t.s - S0 - (i + 0.5) * step) > 7.5)
  for (let i = 3; i < n; i++) if (kind[i] === 'stone' && free(i) && i % 5 === 1) kind[i] = 'steps'
  const front = (i) => at(s[min(i, n - 1)] + (i === n ? step : 0), edge[i])
  for (let i = 0; i < n; i++) {
    const a = front(i), b = front(i + 1), k = BAY, N1 = [nor[i][0] + nor[i + 1][0], nor[i][1] + nor[i + 1][1]], l = hypot(...N1), x = [(a[0] - b[0]) / k, (a[1] - b[1]) / k], z = [N1[0] / l, N1[1] / l], y = (top[i] + top[i + 1]) / 2 - (i % 2) * 0.007
    m.protos.get(rnd.pick(FRONTS[kind[i]])).instances.push({ m: [x[0], 0, z[0], (a[0] + b[0]) / 2, (top[i] - top[i + 1]) / k, 1, 0, y, x[1], 0, z[1], (a[1] + b[1]) / 2], tint: rnd.pick([0xffffff, 0xf4ede2, 0xe9e0d2]) })
  }

  // ---------------------------------------------------------------- ground of the strip between wall and deck
  const D = [1.2, 3, 5, 7, 9, PATH[0]], cut = 4, rows = all * cut, sOf = (j) => S0 + (j * step) / cut
  // Never below the soil; at the gates on the level of their paving
  const soil = Array.from({ length: rows + 1 }, (_, j) => D.map((d) => { let h = -9; for (const a of [-2.4, -1.2, 0, 1.2, 2.4]) for (const b of [-1.2, 0, 1.2]) h = max(h, H(...at(clamp(sOf(j) + a, S0, s[all]), max(0.4, d + b)))); return h + 0.13 }))
  const lie = soil.map((r, j) => r.map((_, k) => { let v = 0, c = 0; for (let q = -2; q <= 2; q++) if (soil[j + q]) (v += soil[j + q][k], c++); return max(r[k], v / c, Y(sOf(j)) + max(0, 9 - D[k]) * 0.012) }))
  lie.forEach((r, j) => { const g = gates.find((g) => abs(g.s - sOf(j)) < 6.4); if (!g) return; const w = 1 - smooth(4.2, 6.4, abs(g.s - sOf(j))); r[0] = lerp(r[0], g.y + 0.035, w); r[1] = max(r[1], lerp(r[1], g.y + 0.035, w)); for (let k = 2; k < 5; k++) r[k] = max(r[k], lerp(r[k], lerp(g.y + 0.035, Y(sOf(j)), (D[k] - 3) / 7.5), w)) })
  lie.forEach((r, j) => (r[5] = max(Y(sOf(j)) - 0.012, soil[j][5])))
  const level = (q, d) => { const Y0 = Y(q); if (d >= PATH[0]) return Y0; const t = clamp(((q - S0) / step) * cut, 0, rows - 1e-6), j = floor(t); let k = 0; while (k < D.length - 2 && D[k + 1] < d) k++; const f = clamp((d - D[k]) / (D[k + 1] - D[k]), 0, 1); return lerp(lerp(lie[j][k], lie[j][k + 1], f), lerp(lie[j + 1][k], lie[j + 1][k + 1], f), t - j) }
  const tone = (x, z, seed, k = 0.34) => 0.84 + k * (0.6 * noise2(x / 6.1, z / 6.1, seed) + 0.4 * noise2(x / 1.9, z / 1.9, seed + 3) - 0.4)
  /** Patch of ground: grid of columns u (along) and lines v (outwards), shaded vertex by vertex. */
  const sheet = (g, mat, tint, us, vs, dy, seed, k) => {
    const id = us.map((q) => vs.map((v) => { const d = min(typeof v === 'function' ? v(q) : v, cap(q)), [x, z] = at(q, d); g.use(mat, tint, tone(x, z, seed, k)); return g.vertex([x, level(q, d) + dy, z], [0, 1, 0], x, -z) }))
    for (let i = 1; i < id.length; i++) for (let j = 1; j < id[0].length; j++) { g.face(id[i - 1][j - 1], id[i][j], id[i - 1][j]); g.face(id[i - 1][j - 1], id[i][j - 1], id[i][j]) }
  }
  const range = (a, b, st) => { const k = max(1, Math.round((b - a) / st)); return Array.from({ length: k + 1 }, (_, i) => lerp(a, b, i / k)) }
  const deck = (q) => E(q) - DECK + 0.45, CH = 5 // bays in one piece
  for (let c = 0; c < all; c = c < n ? min(n, c + CH) : all) {
    const last = c >= n, a = s[c], b = last ? S2 : s[min(n, c + CH)], name = 'strip-' + c, mid = (a + b) / 2
    m.part(name + '-near', { far: 75, shadow: false }, (g) => {
      const r = random(c + 40)
      // Trodden earth against the wall, harder ground towards the deck
      const crossing = gates.filter((t) => t.s > a - 5 && t.s < b + 5), open = (q) => crossing.some((t) => abs(q - t.s) < 3.5)
      const cuts = [a, ...crossing.flatMap((t) => [t.s - 3.5, t.s + 3.5]).filter((q) => q > a && q < b), b], beside = cuts.slice(1).map((q, i) => [cuts[i], q]).filter(([p, q]) => !open((p + q) / 2))
      for (const [p, q] of beside) sheet(g, M.dirt, 0xb8a78e, range(p, q, 1.5), [...D, PATH[0] + 0.5], -0.004, 3)
      if (!last) for (let i = c; i < min(n, c + CH); i++) { const hard = kind[i] === 'stone' || kind[i] === 'steps'; sheet(g, hard ? M.cobble : M.gravel, hard ? 0xc6bba9 : 0xbdb099, range(s[i], s[i + 1], 1.5), [14.4, 16.5, deck], hard ? -0.004 : -0.014, 9) }
      // The paved way between two rows of kerb slabs. kerb(line, u0, u1, side): line(u) → [q, d], side: towards which the outer face looks
      const kerb = (line, u0, u1, out) => {
        for (let u = u0; u < u1 - 0.05;) {
          const e = u1 - u < 1.7 ? u1 : u + 0.8 + r() * 0.75, h = 0.034 + r() * 0.012, k = 0.78 + r() * 0.26, c = r.pick([0xd4cbba, 0xc8bfae, 0xbdb5a6])
          const p = (u, w, y) => { const [q, d] = line(u, w), [x, z] = at(q, d); return [x, level(q, d) + y, z] }, f = [p(u + 0.006, 0, h), p(e - 0.006, 0, h), p(e - 0.006, 0.34, h), p(u + 0.006, 0.34, h)], v = [p(u + 0.006, 0.34, h), p(e - 0.006, 0.34, h), p(e - 0.006, 0.36, -0.06), p(u + 0.006, 0.36, -0.06)]
          g.use(M.limestone, c, k).quad(...(out > 0 ? f : f.reverse())).quad(...(out > 0 ? v : v.reverse()))
          u = e
        }
      }
      sheet(g, M.paving, 0xcbc1b0, range(a, b, 1.1), [PATH[0], 12.9, PATH[1]], 0.014, 14, 0.24)
      if (!last) for (const [p, q] of beside) { kerb((s, w) => [s, PATH[0] + 0.02 - w], p, q, -1); kerb((s, w) => [s, PATH[1] - 0.02 + w], p, q, 1) }
      if (last) sheet(g, M.paving, 0xcbc1b0, range(a, b, 1), [PATH[1] - 0.6, 19, 26], 0.01, 14, 0.24)
      // Paving from the gates to the landing stages
      for (const t of crossing) for (const [d0, d1] of [[1.6, PATH[0]], [PATH[1], deck(t.s)]]) {
        const x0 = max(a, t.s - 3.5), x1 = min(b, t.s + 3.5)
        if (x1 <= x0 || d1 <= d0) continue
        sheet(g, M.paving, 0xcbc1b0, range(x0, x1, 1.75), range(d0, d1, 1), 0.014, 14, 0.24)
        for (const e of [-1, 1]) if (t.s + e * 3.5 >= a && t.s + e * 3.5 <= b) kerb((d, w) => [t.s + e * (3.48 + w), d], d0 + (d0 > 2 ? 0.34 : 0), d1 - (d0 > 2 ? 0 : 0.34), -e)
      }
      // Puddled mud, chaff and shavings
      for (let k = 0; k < (last ? 0 : 9); k++) {
        const R = 0.7 + r() * 1.4, x = lerp(a + 3, b - 3, r()), d = r() < 0.6 ? clamp(2.5 + r() * 7, 1.8 + R, PATH[0] - 0.45 - R) : PATH[1] + 0.45 + R + r() * 2.2, mat = r.pick([[M.gravel, 0xb5a78f], [M.drygrass, 0xe2d2a6], [M.dirt, 0x94836b], [M.gravel, 0xc2b6a2]]), ph = r() * 9
        if (open(x - R * 1.4) || open(x + R * 1.4) || open(x)) continue
        const ring = Array.from({ length: 44 }, (_, i) => { const t = (-i / 44) * 2 * PI, q = R * (0.75 + 0.14 * sin(t * 3 + ph) + 0.09 * sin(t * 5 + ph * 2) + (r() - 0.5) * 0.12); return [clamp(x + cos(t) * q * 1.4, a, b), d + sin(t) * q] })
        const lay = ([u, v]) => { const [X, Z] = at(u, v); return g.vertex([X, level(u, v) + 0.007 + k * 0.0006, Z], [0, 1, 0], X, -Z) }
        g.use(...mat, 0.9); const o = lay([x, d]), id = ring.map(lay)
        id.forEach((v, i) => g.face(o, id[(i + 1) % id.length], v))
      }
    })
    for (const [L, near, far, st] of [[1, 75, 330, 6], [2, 330, 1e9, 12]]) m.part(name + (L > 1 ? '-far' : '-mid'), { near, far, shadow: false }, (g) => {
      sheet(g, M.dirt, 0xb3a289, range(a, b, st), L > 1 ? [1.2, 5, PATH[0]] : [1.2, 3, 5, 7, 9, PATH[0]], 0, 3)
      sheet(g, M.paving, 0xc4baa9, range(a, b, st), PATH, 0, 14, 0.24)
      last ? sheet(g, M.paving, 0xc4baa9, range(a, b, 3), [PATH[1], 26], 0, 14, 0.24) : sheet(g, M.gravel, 0xbfb29c, range(a, b, st), [PATH[1], deck], 0, 9)
    })
    m.collide((g) => {
      const v = (q, d0, y0) => { const d = min(d0, cap(q)), y = y0 ?? level(q, d), [x, z] = at(q, d); return [x, y, z] }, us = range(a, b, last ? 1.5 : step / cut)
      for (let i = 1; i < us.length; i++) {
        const [p, q] = [us[i - 1], us[i]]
        for (let k = 1; k < D.length; k++) g.quad(v(q, D[k - 1]), v(q, D[k]), v(p, D[k]), v(p, D[k - 1]))
        if (last) g.quad(v(q, PATH[0]), v(q, 26), v(p, 26), v(p, PATH[0]))
      }
      if (last) return
      for (let i = c; i < min(n, c + CH); i++) { const [p, q] = [s[i], s[i + 1]]; g.quad(v(q, PATH[0]), v(q, edge[i + 1]), v(p, edge[i]), v(p, PATH[0])).quad(v(p, edge[i], -3), v(q, edge[i + 1], -3), v(q, edge[i + 1], top[i + 1] - 0.02), v(p, edge[i], top[i] - 0.02)) }
    })
  }
  // Closed end beyond the Plateia gate, and boulders at its foot
  m.part('end-west', {}, (g) => {
    const y = (d) => level(S0, d), p = [1.2, 3, 5, 7, 9, 10.5, 18, edge[0]], P = (d, h) => { const [x, z] = at(S0, d); return [x, h, z] }
    g.use(M.rubble, 0xd8cdbb, 0.9); for (let i = 1; i < p.length; i++) g.quad(P(p[i], -3), P(p[i - 1], -3), P(p[i - 1], y(p[i - 1])), P(p[i], y(p[i])))
  })
  for (let i = 0; i < 4; i++) { const q = at(S0, 8 + i * 5.2), [x, z] = N(S0); m.instance('riprap0', q[0] - z * -1.2 * -1, max(0.05, H(...q)) - 0.1, q[1], Math.atan2(-(-z), -(x)) + PI) }

  // ---------------------------------------------------------------- landing stages
  for (const t of stages) {
    m.instance(t.kind, t.p[0], t.y, t.p[1], Math.atan2(t.n[0], t.n[1]), { scale: [1, 1, t.k], tint: rnd.pick([0xffffff, 0xefe7da, 0xf8f2e8]) })
    skalaFloor(m, t.kind, t.p, t.n, t.y, t.k)
  }

  // ---------------------------------------------------------------- buildings against the wall
  const f = (h, front, o = {}) => ({ h, front, ...o }), SHED = { kind: 'shed', pitch: 0.29 }
  const built = [
    { name: 'store-a', w: 9.4, d: 5.6, floors: [f(3.2, 'P . i')], roof: SHED, skin: 'limestone' },
    { name: 'shop-a', w: 6.6, d: 5.2, floors: [f(3.0, 'S D')], roof: SHED, skin: 'limeold' },
    { name: 'loft-a', w: 8.2, d: 5.5, floors: [f(2.9, 'G S', { skin: 'rubble' }), f(2.4, 'w . w', { jut: 0.45, skin: 'limeold', struts: true })], roof: SHED, skin: 'limeold' },
    { name: 'barn-a', w: 11.4, d: 5.6, floors: [f(3.3, 'P . P')], roof: SHED, skin: 'planks', side: 'planks' },
    { name: 'loft-b', w: 6.4, d: 5.4, floors: [f(2.9, 'D i', { skin: 'bands', side: 'bands' }), f(2.5, 'a a', { skin: 'brick', side: 'brick' })], roof: SHED, skin: 'brick' },
  ]
  const units = Object.entries(lean).map(([k, [w, d, collide]]) => ({ k, w, d, open: true, weight: k === 'shed-a' ? 5 : 3, collide }))
  for (const spec of built) { const h = house({ kind: 'store', party: [false, false], fars: [26, 110, 420], ...spec }); m.proto('w-' + spec.name, h.lods, { shadow: 1 }); units.push({ k: 'w-' + spec.name, w: spec.w, d: spec.d, weight: 3, collide: (g) => g.box(0, -1, -spec.d / 2, spec.w, 5, spec.d) }) }
  const bag = units.flatMap((u) => Array(u.weight).fill(u)), taken = [], tints = [0xffffff, 0xf3e4cc, 0xe8d2b0, 0xeadfcf, 0xf0d9bb, 0xe3cdb4]
  const spans = [{ s: S0 - 4, half: 0 }, ...towers, { s: S1 + 6, half: 0 }]
  for (let i = 1; i < spans.length; i++) {
    let q = max(S0 + 1, spans[i - 1].s + spans[i - 1].half + 0.5 + rnd() * 1.5)
    const end = min(S1 - 14, spans[i].s - spans[i].half - 0.4)
    let last = null
    while (q < end - 5) {
      const pool = bag.filter((u) => u.w < end - q && u !== last)
      if (!pool.length) break
      const u = rnd.pick(pool), c = q + u.w / 2
      if (gates.some((g) => abs(g.s - c) < u.w / 2 + 5.2)) { q += 1.5; continue }
      if (rnd() < 0.13) { q += 4 + rnd() * 5; last = null; continue }
      // Straight wall between two towers: take its direction from the plan
      const A = at(c - u.w / 2, 1.62), B = at(c + u.w / 2, 1.62), l = hypot(B[0] - A[0], B[1] - A[1]), nx = (B[1] - A[1]) / l, nz = -(B[0] - A[0]) / l, sg = nx * N(c)[0] + nz * N(c)[1] < 0 ? -1 : 1, yaw = Math.atan2(nx * sg, nz * sg), grade = [-0.5, -0.25, 0, 0.25, 0.5].flatMap((k) => [level(c + k * u.w, u.d), level(c + k * u.w, u.d / 2)]), y = u.open ? min(grade[0], grade[4], grade[8]) + 0.02 : min(max(...grade), min(...grade) + 0.25) + 0.03, [x, z] = at(c, 1.62)
      const p = u.open ? [x, z] : [x + nx * sg * u.d, z + nz * sg * u.d]
      m.instance(u.k, p[0], y, p[1], yaw, { tint: u.open ? rnd.pick([0xffffff, 0xf2ebe0, 0xe8dfd2]) : rnd.pick(tints) })
      m.collide((g) => g.at(p[0], y, p[1], yaw, () => u.collide(g)))
      taken.push([c - u.w / 2 - 0.2, c + u.w / 2 + 0.2, 0, u.d + 2.2])
      last = u
      q += u.w + (rnd() < 0.55 ? 0.12 : 1 + rnd() * 3.5)
    }
  }
  for (const t of towers) taken.push([t.s - t.half - 0.2, t.s + t.half + 0.2, 0, t.out + 0.3])
  // Keep open: the way along the shore, the ways through the gates, the roots of the landing stages
  taken.push([S0, S1, PATH[0] - 0.3, PATH[1] + 0.2])
  for (const g of gates) taken.push([g.s - 4.4, g.s + 4.4, 0, 40])
  for (const t of stages) taken.push([t.s - SKALAI[t.kind].w / 2 - 0.9, t.s + SKALAI[t.kind].w / 2 + 0.9, 15, 40])
  taken.push([S1 - 12, S1 + 9, 0, 40])

  // ---------------------------------------------------------------- goods and gear
  /** Puts a thing at (q, d) unless something is in the way; half sizes along and across. */
  const put = (name, q, d, a, b, turn = 0, o = {}) => {
    if (q - a < S0 + 0.5 || taken.some(([p, r, u, v]) => q + a > p && q - a < r && d + b > u && d - b < v)) return false
    const [x, z] = at(q, d), [nx, nz] = N(q)
    m.instance(name, x, level(q, d) + (o.dy ?? 0.005), z, Math.atan2(nx, nz) + turn, { tint: rnd.pick([0xffffff, 0xf4ece0, 0xeae0d0, 0xfff6e8]), scale: o.scale ?? 1 })
    taken.push([q - a - 0.35, q + a + 0.35, d - b - 0.3, d + b + 0.3])
    return true
  }
  // Cranes at the edge; the two great wheels stand by the Perama and the Plateia
  const wheels = gates.filter((g) => /Perama|Plateia/.test(g.name)).map((g) => g.s + (/(Perama)/.test(g.name) ? 13 : 14))
  for (const q of wheels) if (put('g-treadwheel', q, E(q) - 3.4, 1.7, 3.1)) { const [x, z] = at(q, E(q) - 3.4), [nx, nz] = N(q); m.collide((g) => g.at(x, Y(q), z, Math.atan2(nx, nz), () => g.box(0, 0, 0, 2.6, 5, 5.2))) }
  for (let i = 0; i + 1 < stages.length; i++) {
    const c = lerp(stages[i].s, stages[i + 1].s, 0.28 + rnd() * 0.44)
    if (rnd() < 0.42 && put('g-crane', c, E(c) - 1.5, 1.7, 1.1)) { const [x, z] = at(c, E(c) - 1.5), [nx, nz] = N(c); m.collide((g) => g.at(x, Y(c), z, Math.atan2(nx, nz), () => { for (const e of [-1, 1]) g.box(e * 1.3, 0, 0.1, 0.5, 2.2, 0.6); g.box(0, 0.8, 0.45, 3, 0.4, 0.3); g.box(0, 0, -4.6, 0.3, 0.8, 0.3) })); taken.push([c - 0.4, c + 0.4, E(c) - 6.4, E(c) - 1.5]) }
  }
  // Sheds standing free between the way and the deck
  for (let q = S0 + 20; q < S1 - 30; q += 46 + rnd() * 34) for (const e of [0, 6, -6, 12]) if (E(q + e) > 25 && put('shed', q + e, 18.7, 6.6, 3.1)) { const [x, z] = at(q + e, 18.7), [nx, nz] = N(q + e); m.collide((g) => g.at(x, Y(q), z, Math.atan2(nx, nz), () => { for (let i = 0; i < 5; i++) for (const b of [-3, 3]) g.box(-6 + i * 3, 0, b, 0.3, 3, 0.3); g.box(-0.2, 0, -2.1, 10.6, 0.9, 1) })); break }
  const heavy = [['g-jars', 1.75, 0.8], ['g-jars', 1.75, 0.8], ['g-barrels', 2.2, 0.95], ['g-sacks', 1.8, 0.6], ['g-bales', 1.6, 0.5], ['g-crates', 1.5, 0.65], ['g-wood', 2.3, 0.65], ['g-stone', 1.95, 1.05], ['logs', 4, 1.4], ['boards', 3.2, 0.8], ['g-boat', 3.5, 1.5], ['g-cart', 0.95, 2.4], ['g-nets', 1.8, 0.4], ['g-anchors', 1.8, 1.3], ['g-steelyard', 1, 1], ['g-pithoi', 1, 0.6]]
  const small = [['g-jars-few', 1.4, 0.6], ['g-baskets', 0.9, 0.9], ['g-crates', 1.5, 0.65], ['g-sacks', 1.8, 0.6], ['g-jars-few', 1.4, 0.6], ['g-stall-a', 1.5, 1.2], ['g-stall-c', 1.5, 1.2], ['g-bench', 0.9, 0.5], ['g-rubbish', 0.8, 0.7]]
  for (let q = S0 + 3; q < S1 - 14; q += 1.1) {
    const busy = lerp(1, 0.6, smooth(25, 120, nearGate(q))), e = E(q)
    // Behind the way, on the harder ground and the first planks of the deck
    if (rnd() < 0.8 * busy) { const [k, a, b] = rnd.pick(heavy), turn = b > a ? 0 : (rnd() < 0.5 ? 0 : PI) + (rnd() - 0.5) * 0.12; put(k, q, PATH[1] + 0.5 + b + rnd() * 1.3, a, b, turn) }
    if (rnd() < 0.42 * busy) { const [k, a, b] = rnd.pick([...heavy.slice(0, 7), ...small.slice(0, 5)]); put(k, q, e - 1.9 - b - rnd() * 1.6, a, b, rnd() < 0.5 ? 0 : PI) }
    // In the gaps between the stores, against the wall and the towers
    if (rnd() < 0.7) { const [k, a, b] = rnd.pick([...small, ...heavy.slice(0, 9)]); put(k, q, 2 + b + rnd() * 0.5, a, b, (rnd() - 0.5) * 0.1) }
    if (rnd() < 0.42 * busy) { const [k, a, b] = rnd.pick(small); put(k, q, PATH[0] - 0.5 - b, a, b, k.includes('stall') ? 0 : rnd() * 0.4) }
  }
  // Bollards and rings along the edge
  for (let i = 0; i < n; i++) if (/stone|steps/.test(kind[i])) for (const t of [0.22, 0.74]) { const q = lerp(s[i], s[i + 1], t); if (stages.some((g) => abs(g.s - q) < SKALAI[g.kind].w / 2 + 0.8)) continue; const p = at(q, E(q) - 0.95), v = at(q + 2, E(q + 2) + 0.03), [nx, nz] = N(q); m.instance('bollard', p[0], Y(q), p[1], rnd() * 6, { scale: 0.86 + rnd() * 0.2, tint: rnd.pick([0xffffff, 0xe6dccb, 0xcfc4b4]), pitch: (rnd() - 0.5) * 0.12 }); if (kind[i] === 'stone') m.instance('mooring', v[0], Y(q) - 0.62, v[1], Math.atan2(nx, nz)) }

  for (const [k, p] of m.protos) if (!p.instances.length) m.protos.delete(k)
  const g = gates.find((g) => /Drung/.test(g.name)), eye = at(g.s - 17, 13.2), look = at(g.s - 60, 17)
  m.stop('wharf', { title: 'Wharf below the Drungarios Gate', x: eye[0], y: Y(g.s - 17) + 0.02, z: eye[1], yaw: heading(eye, look), pitch: 0.02, note: 'From the tenth century the trade of the city moved to this shore. Later documents name a row of timber landing stages outside the gates; the stores and cranes shown here are conjecture.' })
  m.zone('Wharves of the Golden Horn', [...range(S0, S1, 40).map((q) => at(q, 1.5)), ...range(S0, S1, 40).reverse().map((q) => at(q, E(q) + 28))])
}
