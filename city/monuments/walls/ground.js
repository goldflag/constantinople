// Levels of the Theodosian defences and the matching cut in the terrain.
//
// shapeGround(geo, field) is called by the geography pipeline as the last step before height.bin is written.
// field = { size, cell, x0, z0, h } is the finished natural height grid; h is changed in place, only within about
// 110 m of the land wall. The levels go to data/wall-levels.json, which the wall models read.
//
// Section of the defences (after Meyer-Plath & Schneider, Die Landmauer von Konstantinopel II, 1943, and
// B. C. P. Tsangadas, The Fortifications and Defense of Constantinople, 1980), seen from the city outwards:
// inner wall 4.8 m thick, 12 m high · peribolos 15–20 m · outer wall · parateichion about 18 m, 4–5 m lower ·
// breastwork · moat 18–20 m wide · country.
import { abs, clamp, hypot, lerp, max, min, smooth } from '../../kit/geom.js'
import { Run, blur, dist, lengths, project } from './path.js'

export const D = {
  half: 2.4, // half thickness of the inner wall
  height: 12.2, // wall walk above the peribolos
  outer: 20.6, // axis of the outer wall
  outerHalf: 1.4,
  scarp: 39.5, // moat edge of the parateichion
  moat: 19, // width at the top
  berm: 12, // path along the outer edge of the moat; hides the slope of the terrain grid (4 m cells)
}
export const isGolden = (g) => g.kind === 'triumphal' || (!g.kind && /^golden|aurea/i.test(g.name ?? ''))
/** Public gates had bridges. The military gates only led into the outworks, except that the road to the Pempton is kept open. */
export const hasBridge = (g) => isGolden(g) || (g.kind !== 'postern' && !/third|fourth/i.test(g.name ?? ''))

/** Distance from p along direction n to a polyline, or null. */
function ray(line, p, n, reach = 110) {
  let best = null
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], ex = b[0] - a[0], ez = b[1] - a[1], w = n[0] * ez - n[1] * ex
    if (abs(w) < 1e-9) continue
    const t = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / w, k = ((a[0] - p[0]) * n[1] - (a[1] - p[1]) * n[0]) / w
    if (k < 0 || k > 1 || t < 4 || t > reach) continue
    if (best === null || t < best) best = t
  }
  return best
}
/** Fills holes in a sampled curve from its neighbours. */
function mend(v, fallback) {
  const known = v.map((x, i) => (x === null ? -1 : i)).filter((i) => i >= 0)
  if (!known.length) return v.map(() => fallback)
  return v.map((x, i) => {
    if (x !== null) return x
    const b = known.find((k) => k > i), a = [...known].reverse().find((k) => k < i)
    if (a === undefined) return v[b]
    if (b === undefined) return v[a]
    return lerp(v[a], v[b], (i - a) / (b - a))
  })
}

/** Everything the builders need to know about the land wall: a Run with height and offset curves, gates and ranges. */
export function levels(geo, at) {
  const land = geo.walls.land
  let inner = land.inner, back = false
  if (inner[0][1] < inner[inner.length - 1][1]) back = true // must run south to north
  const line = back ? [...inner].reverse() : inner
  const S = lengths(line)
  // Gates on the raw line, then the stretch around each is made straight. The mapped line runs along the back of the Golden Gate;
  // it is moved forward to the middle of its gate wall and turned to the direction of the surviving pylons.
  const raw = (land.gates ?? []).map((g) => ({ ...g, ...project(line, S, [g.x, g.z]) })).filter((g) => g.r < 60)
  const run = new Run(line, { step: 5.5, soft: 33, straight: raw.map((g) => ({ s: g.s, r: isGolden(g) ? 42 : g.kind === 'postern' ? 6 : 26, ...(isGolden(g) && g.yaw !== undefined ? { yaw: g.yaw, shift: 6.35 } : {}) })) })
  const L = run.length
  const gates = raw.map((g) => ({ name: g.name, kind: g.kind ?? 'main', x: g.x, z: g.z, s: run.project([g.x, g.z]).s, golden: isGolden(g), bridge: hasBridge(g) })).sort((a, b) => a.s - b.s)
  const reach = (other, d0) => {
    if (!other?.length) return [0, 0]
    const q = [other[0], other[other.length - 1]].map((p) => run.project(p).s)
    return [max(0, min(...q)), min(L, max(...q))]
  }
  const triple = reach(land.outer), ditch = reach(land.moat)
  const stations = Array.from({ length: run.n + 1 }, (_, i) => i * run.step)
  const offs = (other, d0) => {
    const v = stations.map((s) => (other?.length ? ray(other, run.point(s), run.normal(s)) : null))
    return blur(mend(v, d0), 7)
  }
  const dO = offs(land.outer, D.outer).map((d) => clamp(d, 18, 27))
  const mid = offs(land.moat, D.scarp + D.moat / 2)
  const dS = mid.map((d, i) => clamp(d - D.moat / 2, dO[i] + 15, dO[i] + 23))
  run.set('dO', dO).set('dS', blur(dS, 3)).set('dC', blur(dS, 3).map((d) => d + D.moat))

  // Natural ground on the two sides, smoothed the way builders level a road.
  run.curve('city', (s) => max(1.6, at(...run.point(s, -11))), 17)
  run.curve('land', (s) => max(0.7, at(...run.point(s, run.dC(s) + 13))), 17)
  // Level ground at the gates, taken from what lies right behind and in front of them.
  const mean = (g, d) => [-9, -3, 3, 9].reduce((t, e) => t + at(...run.point(g.s + e, d)), 0) / 4
  const wide = gates.filter((g) => g.kind !== 'postern')
  const near = (s) => {
    let k = 0, g = null
    for (const q of wide) {
      const r = q.golden ? 38 : 20, w = 1 - smooth(r, r + 34, abs(s - q.s))
      if (w > k) [k, g] = [w, q]
    }
    return [k, g]
  }
  const flat = (name, d) => {
    const v0 = new Map(wide.map((g) => [g, max(0.7, mean(g, d(g)) + 0.05)]))
    run.set(name, run.curves[name].map((v, i) => {
      const [k, g] = near(stations[i])
      return g ? lerp(v, v0.get(g), k) : v
    }))
  }
  flat('city', (g) => (g.golden ? 3 : -10))
  flat('land', (g) => run.dC(g.s) + D.berm + 3)
  run.curve('K', (s) => run.land(s))
  // Where the country lies higher than the city the terraces were banked up.
  run.curve('P', (s) => {
    const c = run.city(s), [k] = near(s)
    return lerp(clamp(run.K(s) + 1.2, c, c + 2.2), c, k)
  })
  run.curve('W', (s) => run.P(s) + D.height)
  run.curve('Q', (s) => {
    const P = run.P(s), K = run.K(s), [k] = near(s)
    return lerp(clamp(K + 0.5, P - 4.8, P - 2.6), clamp(K + 0.3, P - (near(s)[1]?.golden ? 2.5 : 3.4), P - 1.6), k)
  }, 11)
  run.curve('F', (s) => max(1.35, min(run.Q(s) - 6.6, run.K(s) - 4.2)), 17)
  return Object.assign(run, { gates, triple, ditch, towers: (land.towers ?? []).map((t) => ({ ...t, ...run.project([t.x, t.z]) })).filter((t) => t.r < 45) })
}
/** Height of the roadway through a gate at distance d outside the inner wall's axis. */
export function road(run, g, d) {
  const s = g.s, a = run.city(s), q = run.Q(s), k = run.K(s), dO = run.dO(s) + D.outerHalf, dS = run.dS(s), dC = run.dC(s)
  if (d <= D.half) return a
  if (d <= dO) return lerp(a, q, (d - D.half) / (dO - D.half))
  if (d <= dS) return q
  if (d <= dC) return lerp(q, k, (d - dS) / (dC - dS))
  return k
}

/** Calls fn(k, s, d, x, z) for every grid node k within R of the wall; s and d are its place in the (s, d) frame of the models. */
export function eachNode(run, field, R, fn) {
  const { size, cell, x0, z0 } = field, nearest = new Map()
  for (let i = 0; i <= run.n; i++) {
    const [x, z] = run.point(i * run.step), a = Math.round((x - x0) / cell), b = Math.round((z - z0) / cell), r = Math.ceil(R / cell)
    for (let q = max(0, b - r); q <= min(size - 1, b + r); q++)
      for (let p = max(0, a - r); p <= min(size - 1, a + r); p++) {
        const dd = hypot(x0 + p * cell - x, z0 + q * cell - z), k = q * size + p, o = nearest.get(k)
        if (dd < R && (!o || dd < o[1])) nearest.set(k, [i, dd])
      }
  }
  const C = Array.from({ length: run.n + 1 }, (_, i) => run.point(i * run.step))
  for (const [k, [i0]] of nearest) {
    const x = x0 + (k % size) * cell, z = z0 + Math.floor(k / size) * cell
    // Invert the (s, d) frame of the models: find the station whose normal passes through the node.
    let hit = null
    const f = (i) => (x - C[i][0]) * -run.nz[i] + (z - C[i][1]) * run.nx[i]
    for (let i = max(0, i0 - 16); i < min(run.n, i0 + 16); i++) {
      const a = f(i), b = f(i + 1)
      if (a >= 0 !== b >= 0 || a === 0) {
        const t = a / (a - b || 1e-9)
        if (t >= 0 && t <= 1 && (!hit || abs(i + t - i0) < abs(hit - i0))) hit = i + t
      }
    }
    if (hit === null) continue
    const s = hit * run.step, [cx, cz] = run.point(s), [nx, nz] = run.normal(s), d = (x - cx) * nx + (z - cz) * nz
    fn(k, s, d, x, z)
  }
}
const BACK = 2 // the ground of the city runs on this far into the inner wall, so that the 4 m cells stay level right up to its foot
/** Lowers the grid under the defences, levels the roads on both sides, leaves a causeway at every gate. */
export function shape(run, field, rivers = []) {
  const lines = rivers.map((r) => [r.points, lengths(r.points)]), river = (x, z) => lines.reduce((m, [l, S]) => min(m, project(l, S, [x, z]).r), 1e9)
  const { h } = field
  let changed = 0
  eachNode(run, field, 118, (k, s, d, x, z) => {
    const old = h[k], triple = s >= run.triple[0] && s <= run.triple[1], ditch = triple && s >= run.ditch[0] && s <= run.ditch[1]
    const dO = run.dO(s), dS = run.dS(s), dC = run.dC(s), P = run.P(s), Q = run.Q(s), K = run.K(s)
    let y = old
    if (d <= BACK) {
      y = lerp(run.city(s) - 0.06, old, smooth(12, 34, -d))
      if (river(x, z) < 13) y = min(y, old)
    }
    else if (triple) {
      if (d < dO - 4.6) y = min(old, max(0.45, P - 1.5))
      else if (d < (ditch ? dS - 5 : dS - 1)) y = min(old, max(0.45, Q - 1.6))
      else if (ditch && d < dC + 6.5) y = run.F(s) - 0.95 // stays above the sea, which is drawn at y = 0
      else y = lerp(K - 0.05, old, smooth(dC + D.berm + 1, dC + 38, d))
      const g = run.gates.find((g) => g.bridge && abs(s - g.s) < 3.2)
      if (g && d > -12 && d < dC + D.berm + 3) y = road(run, g, d) - 0.12
    } else if (d < 3) y = old
    if (y !== old) {
      h[k] = y
      changed++
    }
  })
  return changed
}
/** The same for the inner foot of the wall alone, on a grid that shape() has already been through with a narrower strip. */
export function levelFoot(run, field, rivers = []) {
  const lines = rivers.map((r) => [r.points, lengths(r.points)])
  let changed = 0
  eachNode(run, field, 12, (k, s, d, x, z) => {
    if (d < -12 || d > BACK || lines.some(([l, S]) => project(l, S, [x, z]).r < 13)) return
    const y = run.city(s) - 0.06
    if (abs(field.h[k] - y) > 0.02) field.h[k] = y, changed++
  })
  return changed
}
export const heightAt = ({ size, cell, x0, z0, h }) => (x, z) => {
  const a = clamp((x - x0) / cell, 0, size - 1.001), b = clamp((z - z0) / cell, 0, size - 1.001)
  const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * size + i
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + size] * (1 - u) + h[k + size + 1] * u) * v
}
export const save = (run) => {
  const r = (v) => v.map((x) => +x.toFixed(3))
  return {
    line: run.line.map(r), n: run.n, step: run.step, nx: run.nx.map((x) => +x.toFixed(6)), nz: run.nz.map((x) => +x.toFixed(6)),
    curves: Object.fromEntries(Object.entries(run.curves).map(([k, v]) => [k, r(v)])),
    gates: run.gates, towers: run.towers, triple: run.triple, ditch: run.ditch,
  }
}
export function load(o) {
  const run = Object.create(Run.prototype)
  Object.assign(run, o, { S: lengths(o.line), curves: {} })
  run.length = run.S[run.S.length - 1]
  for (const [k, v] of Object.entries(o.curves)) run.set(k, v)
  return run
}
export async function shapeGround(geo, field) {
  const run = levels(geo, heightAt(field)), changed = shape(run, field, geo.rivers ?? [])
  const { writeFileSync } = await import('node:fs')
  writeFileSync(new URL('../../data/wall-levels.json', import.meta.url), JSON.stringify(save(run)))
  return { changed, length: run.length }
}
export { dist }

/** Level of the path along the moat relative to K; k = 0 at the kerb, 1 at its outer edge. */
export const berm = (k) => 0.05 - 0.17 * smooth(0.6, 1, k)
