// Where people can walk: tested point by point against the colliders of the finished city, plus things without colliders that nobody walks through
// (baskets, mats, awning posts, goods in front of the shops, trees, people who stand or sit). Finds ways, smooths them and measures the room beside them.
import * as THREE from 'three'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { json, path, waters } from './world.mjs'

const { hypot, floor, max, min, abs, ceil, round, cos, sin } = Math
const CELL = 0.3, HASH = 4

export class Nav {
  constructor(city, surface) {
    Object.assign(this, { city, surface, physics: city.physics, soft: new Map(), cells: new Map(), p: new THREE.Vector3(), water: waters(city) })
    this.furniture()
    this.trees()
  }
  /** Something to walk round: a disc, or a turned box { x, z, a, b, yaw } (half sizes along its own x and z). */
  block(o) {
    const e = o.r ?? hypot(o.a, o.b)
    if (o.yaw !== undefined) (o.c = cos(o.yaw)), (o.s = sin(o.yaw))
    for (let i = floor((o.x - e - 1.4) / HASH); i <= floor((o.x + e + 1.4) / HASH); i++) for (let j = floor((o.z - e - 1.4) / HASH); j <= floor((o.z + e + 1.4) / HASH); j++) { const k = i * 65536 + j; this.soft.has(k) ? this.soft.get(k).push(o) : this.soft.set(k, [o]) }
    return o
  }
  /** Metres to the nearest soft obstacle at height y (0 inside). */
  softly(x, z, y, reach = 1.4) {
    let d = reach
    for (const o of this.soft.get(floor(x / HASH) * 65536 + floor(z / HASH)) ?? []) {
      if (o.y !== undefined && abs(o.y - y) > 1.6) continue
      const X = x - o.x, Z = z - o.z, e = o.r !== undefined ? hypot(X, Z) - o.r : hypot(max(0, abs(X * o.c - Z * o.s) - o.a), max(0, abs(X * o.s + Z * o.c) - o.b))
      if (e < d) d = max(0, e)
    }
    return d
  }
  furniture() {
    const { places } = this.city, all = (names, r, dx = 0, dz = 0) => { for (const n of names) for (const o of places.get(n) ?? []) { const c = cos(o.yaw), s = sin(o.yaw); this.block({ x: o.x + dx * c + dz * s, z: o.z - dx * s + dz * c, r, y: o.y }) } }
    all(['p-baskets', 'g-baskets', 's-baskets', 'p-pots', 's-pots'], 0.65, 0, 0.35)
    all(['p-rubbish', 'g-rubbish', 's-rubbish', 'rubbish'], 0.8)
    all(['p-mat'], 1.1)
    all(['p-dung'], 0.9)
    all(['p-line'], 0.35, -1.7), all(['p-line'], 0.35, 1.7)
    all(['jar'], 0.35), all(['g-anchors'], 1.2), all(['tuft', 'shrub'], 0.2)
    // Benches: room for the knees of those who sit on them
    all(['p-bench', 'g-bench', 's-bench'], 0.75, 0, 0.55)
    // Mese: posts of the awnings, goods in front of the shops (bay frame of monuments/forums/portico.js: x along the street 0…3.7, shop wall at z = −4.7)
    for (const n of ['awning-0', 'awning-1', 'awning-2']) all([n], 0.12, 0.25, 2.42), all([n], 0.12, 3.45, 2.42)
    for (const n of ['pottery', 'cloth', 'bread', 'wine', 'grocer']) for (const o of places.get('shop-' + n) ?? []) { const c = cos(o.yaw), s = sin(o.yaw), u = 1.85 * o.sx, v = -4.2; this.block({ x: o.x + u * c + v * s, z: o.z - u * s + v * c, a: 1.7, b: n === 'grocer' ? 0.52 : 0.28, yaw: o.yaw, y: o.y }) }
  }
  trees() {
    const plots = json('public/data/plots.json'), b = gunzipSync(readFileSync(path('public/data/plots.bin'))), d = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), r = { plane: 0.55, pine: 0.4, cypress: 0.35, olive: 0.45, fig: 0.4, fruit: 0.3 }
    for (const p of plots.points) for (let k = p.first; k < p.first + p.count; k++) this.block({ x: d[k * 4], z: d[k * 4 + 1], r: (r[p.kind] ?? 0.35) * d[k * 4 + 2] })
    for (const { file, world } of this.city.drawn) for (const [, x, z, h] of file.head.extra?.trees ?? []) { const v = new THREE.Vector3(x, 0, z).applyMatrix4(world); if (!(h < 1.2)) this.block({ x: v.x, z: v.z, r: 0.35 }) }
  }
  /** Can somebody stand here who comes from height `from`? Returns the floor height or NaN. */
  stand(x, z, from, gap = 0.2) {
    const { physics, p } = this, y = physics.floor(x, z, from + 0.45)
    if (!(y > from - 0.75 && y < from + 0.45) || y < 0.25 || physics.underWater(x, z, y) || this.softly(x, z, y, gap + 0.01) < gap || this.water.wet(x, z, y, 0.25)) return NaN
    // Low things (troughs, blocks, benches) could be stepped on, but nobody walks over them. Up to 24 cm it is a step of a stair or the next slab.
    for (const o of physics.near(x, z)) {
      if (o.y1 < y + 0.24 || o.y1 > y + 0.46 || o.y0 > y + 0.4) continue
      const X = x - o.x, Z = z - o.z, e = o.r !== undefined ? hypot(X, Z) - o.r : hypot(max(0, abs(X * o.c - Z * o.s) - o.a), max(0, abs(X * o.s + Z * o.c) - o.b))
      if (e < gap) return NaN
    }
    p.set(x, y, z)
    physics.resolve(p)
    return hypot(p.x - x, p.z - z) > 0.015 ? NaN : y
  }
  /** Grid version with a memory. One level per cell: asked from another storey, it is measured anew. */
  cell(i, j, from, r) {
    const key = (r > 0.3 ? round(r * 20) : 0) * 2 ** 40 + (i + 60000) * 131072 + (j + 60000)
    let c = this.cells.get(key)
    if (c === undefined || abs(c.from - from) > 1.1) {
      let y
      if (r > 0.3) {
        // Something wide fits where a person fits everywhere round the place
        const base = this.cell(i, j, from, 0.3), d = r - 0.22
        y = base.y
        for (let k = 0; y === y && k < 8; k++) if (!(abs(this.cell(i + round((cos(k * 0.785) * d) / CELL), j + round((sin(k * 0.785) * d) / CELL), y, 0.3).y - y) < 0.35)) y = NaN
      } else y = this.stand(i * CELL, j * CELL, from)
      c = { y, from: y === y ? y : from, near: -1 }
      this.cells.set(key, c)
    }
    return c
  }
  /** 0 with room all round … 1 right beside something: looks at the four cells next to it. */
  tight(i, j, c, r) {
    if (c.near >= 0) return c.near
    let n = 0
    for (let k = 0; k < 4; k++) if (!(abs(this.cell(i + ((k & 1) * 2 - 1), j + ((k >> 1) * 2 - 1), c.y, r).y - c.y) < 0.3)) n++
    return (c.near = min(1, n / 2))
  }
  /** Nearest place to stand within `reach` of a point. from: height to look from (a floor nearby). */
  near(x, z, from, reach = 3, r = 0.3) {
    for (let d = 0; d <= reach; d += 0.3) for (let k = 0, n = d ? ceil(d * 12) : 1; k < n; k++) {
      const X = x + cos((k / n) * 6.283) * d, Z = z + sin((k / n) * 6.283) * d, i = round(X / CELL), j = round(Z / CELL), c = this.cell(i, j, from, r)
      if (c.y === c.y) return { x: i * CELL, z: j * CELL, y: c.y }
    }
    return null
  }
  /** Cheapest way from a to b ({x,y,z}); keeps near the line between them. Returns [[x, y, z]…] or null. */
  way(a, b, { r = 0.3, margin = 6, pull = 0.12, most = 60000 } = {}) {
    const i0 = floor((min(a.x, b.x) - margin) / CELL), i1 = ceil((max(a.x, b.x) + margin) / CELL), j0 = floor((min(a.z, b.z) - margin) / CELL), j1 = ceil((max(a.z, b.z) + margin) / CELL), W = i1 - i0 + 1, H = j1 - j0 + 1
    const cost = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), Y = new Float32Array(W * H), done = new Uint8Array(W * H), heap = [], key = []
    const push = (k, f) => { let i = heap.length; heap.push(k); key.push(f); while (i) { const q = (i - 1) >> 1; if (key[q] <= f) break; heap[i] = heap[q]; key[i] = key[q]; i = q } heap[i] = k; key[i] = f }
    const pop = () => { const k = heap[0], l = heap.pop(), f = key.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && key[c + 1] < key[c]) c++; if (key[c] >= f) break; heap[i] = heap[c]; key[i] = key[c]; i = c } heap[i] = l; key[i] = f } return k }
    const at = (p) => (round(p.z / CELL) - j0) * W + round(p.x / CELL) - i0, s = at(a), g = at(b), gx = g % W, gz = floor(g / W), dx = b.x - a.x, dz = b.z - a.z, L = hypot(dx, dz) || 1
    cost[s] = 0
    Y[s] = a.y
    push(s, 0)
    let steps = 0
    while (heap.length && steps++ < most) {
      const k = pop()
      if (done[k]) continue
      done[k] = 1
      if (k === g) {
        const out = []
        for (let q = g; q >= 0; q = from[q]) out.push([((q % W) + i0) * CELL, Y[q], (floor(q / W) + j0) * CELL])
        return out.reverse()
      }
      const u = k % W, v = floor(k / W)
      for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) {
        if (!e && !f) continue
        const U = u + e, V = v + f, q = V * W + U
        if (U < 0 || V < 0 || U >= W || V >= H || done[q]) continue
        const c = this.cell(U + i0, V + j0, Y[k], r), rise = abs(c.y - Y[k])
        if (!(rise < 0.45)) continue
        // Not across the corner of a wall
        if (e && f && !(abs(this.cell(u + e + i0, v + j0, Y[k], r).y - Y[k]) < 0.45 && abs(this.cell(u + i0, v + f + j0, Y[k], r).y - Y[k]) < 0.45)) continue
        const off = abs((U * CELL + i0 * CELL - a.x) * dz - (V * CELL + j0 * CELL - a.z) * dx) / L, n = cost[k] + (e && f ? 1.414 : 1) * (1 + this.tight(U + i0, V + j0, c, r) * 1.2 + off * off * pull + rise * 2.5)
        if (n < cost[q]) { cost[q] = n; from[q] = k; Y[q] = c.y; push(q, n + hypot(U - gx, V - gz)) }
      }
    }
    return null
  }
  /**
   * A route along a guide [[x, z]…] (closed or open), starting on the floor near height y. Returns [{x, y, z}…] about every 0.4 m, smooth, or null.
   * miss: how many guide points in a row may lie in unreachable places.
   */
  follow(guide, y, { closed = true, r = 0.3, miss = 2, reach = 2.6, margin = 6, pull = 0.12 } = {}) {
    const stops = []
    let from = y, lost = 0
    for (const g of guide) {
      const ground = this.city.height(g[0], g[1]) + 0.25, p = g[2] !== undefined ? this.near(g[0], g[1], g[2], reach, r) : this.near(g[0], g[1], from, reach, r) ?? this.near(g[0], g[1], ground, reach, r)
      if (!p) { if (++lost > miss) return null; continue }
      const last = stops.at(-1)
      if (last && hypot(last.x - p.x, last.z - p.z) < 0.7) continue
      lost = 0
      from = p.y
      stops.push(p)
    }
    if (stops.length < 2) return null
    let line = [], bad = 0
    for (let i = 1; i <= stops.length - (closed ? 0 : 1); i++) {
      const a = line.length ? { x: line.at(-1)[0], y: line.at(-1)[1], z: line.at(-1)[2] } : stops[0], b = stops[i % stops.length], w = this.way(a, b, { r, margin, pull })
      if (!w) { if (++bad > miss || i % stops.length === 0) return null; continue }
      bad = 0
      line.push(...(line.length ? w.slice(1) : w))
    }
    if (closed) line.pop()
    return line.length > 4 ? this.smooth(line, closed, r) : null
  }
  smooth(line, closed, r) {
    let P = resample(line, 0.4, closed)
    const n = P.length
    for (let t = 0; t < 46; t++) {
      const w = t < 20 ? 3 : t < 36 ? 2 : 1
      for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
        let x = 0, z = 0, c = 0
        for (let k = -w; k <= w; k++) { const q = closed ? (i + k + n * 4) % n : min(n - 1, max(0, i + k)); x += P[q][0]; z += P[q][2]; c++ }
        x = P[i][0] + (x / c - P[i][0]) * 0.8
        z = P[i][2] + (z / c - P[i][2]) * 0.8
        const y = r > 0.3 && !(this.cell(round(x / CELL), round(z / CELL), P[i][1], r).y > -99) ? NaN : this.stand(x, z, P[i][1])
        if (y === y && abs(y - P[i][1]) < 0.4) P[i] = [x, y, z]
      }
    }
    return resample(P, 0.4, closed).map(([x, y, z]) => ({ x, y, z }))
  }
  /**
   * Heights of the drawn surface, room to both sides, and only as many points as it takes. wide: how far aside anybody may step.
   * → [{ x, y, z, lo, hi, sl, sr }], lo ≤ 0 ≤ hi in metres to the left and right, sl, sr: rise per metre towards that side.
   */
  finish(P, { closed = true, wide = 1.6, r = 0.3 } = {}) {
    const n = P.length, { surface } = this, F = [], g = (i) => P[closed ? (i + n * 2) % n : min(n - 1, max(0, i))]
    for (let i = 0; i < n; i++) {
      const a = g(i - 1), b = g(i + 1), l = hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / l, tz = (b.z - a.z) / l, p = P[i], here = this.stand(p.x, p.z, p.y, 0.1), y0 = here === here ? here : p.y
      const y = (surface(p.x, p.z, y0) * 2 + surface(p.x + tx * 0.15, p.z + tz * 0.15, y0) + surface(p.x - tx * 0.15, p.z - tz * 0.15, y0)) / 4, side = []
      for (const s of [-1, 1]) {
        let d = 0, slope = 0, h = y0
        for (let e = 0.2; e <= wide + 0.01; e += 0.2) {
          const X = p.x - tz * s * e, Z = p.z + tx * s * e, v = r > 0.3 && !(this.cell(round(X / CELL), round(Z / CELL), h, r).y > -99) ? NaN : this.stand(X, Z, h)
          if (!(abs(v - h) < 0.14)) break
          const w = surface(X, Z, v) - y
          if (e < 0.5) slope = w / e
          else if (abs(w - slope * e) > 0.05 + e * 0.02) break
          else slope = w / e
          h = v
          d = e
        }
        side.push(d, slope)
      }
      F.push({ x: p.x, y, z: p.z, lo: -max(0, side[0] - 0.05), hi: max(0, side[2] - 0.05), sl: side[1], sr: side[3] })
    }
    // Keep a point where the way bends, climbs or changes its width
    const keep = [0]
    for (let i = 0; i < n; ) {
      let j = i + 1
      for (; j < i + 9 && j < n; j++) {
        const a = F[i], b = F[(j + 1) % n]
        if (!closed && j + 1 >= n) break
        const l = hypot(b.x - a.x, b.z - a.z) || 1
        let ok = true
        for (let k = i + 1; k <= j && ok; k++) {
          const q = F[k], t = ((q.x - a.x) * (b.x - a.x) + (q.z - a.z) * (b.z - a.z)) / (l * l)
          if (abs((q.x - a.x) * (b.z - a.z) - (q.z - a.z) * (b.x - a.x)) / l > 0.035 || abs(a.y + (b.y - a.y) * t - q.y) > 0.018 || abs(q.sl - a.sl) > 0.03 || abs(q.sr - a.sr) > 0.03 || abs(q.lo - a.lo) > 0.45 || abs(q.hi - a.hi) > 0.45) ok = false
        }
        if (!ok) break
      }
      i = j
      if (i < n) keep.push(i)
    }
    return keep.map((i, k) => {
      const q = F[i], e = k + 1 < keep.length ? keep[k + 1] : closed ? n + keep[0] : n - 1, b = k ? keep[k - 1] : closed ? keep.at(-1) - n : 0
      let lo = -9, hi = 9
      for (let j = b; j <= e; j++) { const f = F[(j + n) % n]; lo = max(lo, f.lo); hi = min(hi, f.hi) }
      return { ...q, lo: min(0, lo), hi: max(0, hi) }
    })
  }
}
export function resample(line, step, closed) {
  const P = closed ? [...line, line[0]] : line, out = []
  let L = 0
  for (let i = 1; i < P.length; i++) L += hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])
  const n = max(4, round(L / step))
  let i = 1, s0 = 0, l = hypot(P[1][0] - P[0][0], P[1][2] - P[0][2])
  for (let k = 0; k < (closed ? n : n + 1); k++) {
    const s = (L * k) / n
    while (i < P.length - 1 && s > s0 + l) { s0 += l; i++; l = hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]) }
    const t = l ? min(1, (s - s0) / l) : 0
    out.push([0, 1, 2].map((c) => P[i - 1][c] + (P[i][c] - P[i - 1][c]) * t))
  }
  return out
}
