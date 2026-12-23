// Finds surfaces that share a plane and gives the one that belongs on top a higher layer (kit/layer.js), so that they do not flicker.
// node tools/layers.mjs [id…] [--part 0/5]     without ids: all monuments and the houses. Run it after tools/build.mjs; it changes public/models/*.bin in place.
// node tools/layers.mjs --check [id…]          reports what can still flicker, and floors that the ground covers, with places; writes nothing
//
// Which one is on top? The one that lies further out; at the same height the smaller one (inlays, trim, decals), then the one drawn later.
import { statSync, writeFileSync } from 'node:fs'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import * as THREE from 'three'
import { LAYERS, layerOf } from '../kit/layer.js'
import { materials } from '../kit/materials.js'
import { ground, ids, open, root, world } from './scene.mjs'
const args = isMainThread ? process.argv.slice(2) : workerData.args, opt = (n, d) => (args.includes(n) ? args.splice(args.indexOf(n), 2)[1] : d), flag = (n) => args.includes(n) && !!args.splice(args.indexOf(n), 1)
const check = flag('--check'), [part, parts] = opt('--part', '0/1').split('/').map(Number), all = [...ids(), 'houses'], mine = args.length ? args : all.filter((_, i) => i % parts === part)
// Distances at which the city is looked at, and how close surfaces may lie there before they count as one plane
const DISTANCES = check ? [[0, 0.004]] : [[0, 0.02], [25, 0.02], [100, 0.03], [400, 0.08], [1500, 0.2]]
// Whatever is on top at one distance keeps its layer at the others, so the distances can be worked out side by side: one thread each, unless
// the run is already split into parts.
const split = isMainThread && !check && parts === 1, VIEWS = split ? [] : isMainThread ? DISTANCES : [DISTANCES[workerData.view]]
const V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), n = V(), p = V(), q = V(), hit = V(), tn = V(), local = V(), ln = V(), M4 = new THREE.Matrix4(), ray = new THREE.Ray(), COUNT = 10
const age = (id) => statSync(root + `public/models/${id}.bin`).mtimeMs, born = new Map(all.map((id) => [id, age(id)])), files = new Map(all.map((id) => [id, open(id)]))

/** Patches: triangles that meet at an edge without a crease and are made of the same material. Returns patch per triangle and area per patch. */
function patches(m) {
  if (m.patch) return m
  const { pos, idx, nor } = m, T = idx.length / 3, up = Int32Array.from({ length: T }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  const weld = new Map(), id = new Int32Array(m.n)
  for (let i = 0; i < m.n; i++) { const k = Math.round(pos[i * 3] * 1000) * 73856093 ^ Math.round(pos[i * 3 + 1] * 1000) * 19349663 ^ Math.round(pos[i * 3 + 2] * 1000) * 83492791; const l = weld.get(k); if (l === undefined) { weld.set(k, i); id[i] = i } else id[i] = Math.abs(pos[l * 3] - pos[i * 3]) + Math.abs(pos[l * 3 + 1] - pos[i * 3 + 1]) + Math.abs(pos[l * 3 + 2] - pos[i * 3 + 2]) < 0.002 ? l : i }
  const N = new Float32Array(T * 3), area = new Float32Array(T), edge = new Map()
  for (let t = 0; t < T; t++) {
    a.fromArray(pos, idx[t * 3] * 3); b.fromArray(pos, idx[t * 3 + 1] * 3).sub(a); c.fromArray(pos, idx[t * 3 + 2] * 3).sub(a)
    n.copy(b).cross(c)
    area[t] = n.length() / 2
    if (area[t] > 0) n.divideScalar(area[t] * 2)
    n.toArray(N, t * 3)
    const mat = nor[idx[t * 3] * 4 + 3] & 63
    for (let e = 0; e < 3; e++) {
      // The neighbour runs along the shared edge the other way round; what runs the same way lies on top of this triangle. Each edge joins two at most.
      const i = id[idx[t * 3 + e]], j = id[idx[t * 3 + ((e + 1) % 3)]], k = j * 4294967 + i, l = edge.get(k), o = l?.findIndex((o) => (nor[idx[o * 3] * 4 + 3] & 63) === mat && N[o * 3] * n.x + N[o * 3 + 1] * n.y + N[o * 3 + 2] * n.z > 0.9) ?? -1
      if (o >= 0) up[find(l.splice(o, 1)[0])] = find(t)
      else { const q = i * 4294967 + j, m = edge.get(q); if (m) m.push(t); else edge.set(q, [t]) }
    }
  }
  const patch = new Int32Array(T), size = new Float64Array(T)
  for (let t = 0; t < T; t++) size[(patch[t] = find(t))] += area[t]
  return Object.assign(m, { patch, size, area, N, layer: new Uint8Array(T) })
}
// Each mesh has a number that does not depend on the order of loading: it decides which of two equal surfaces is on top.
const numbers = new Map()
for (const id of all) for (const m of [...files.get(id).head.parts.map((p) => p.mesh), ...files.get(id).head.protos.flatMap((p) => p.lods.map((l) => l.mesh))]) if (!numbers.has(id + m.pos)) numbers.set(id + m.pos, numbers.size)
const cache = new Map(), meshOf = (id, m) => { const k = id + m.pos; if (!cache.has(k)) { const g = files.get(id).mesh(m); g.key = numbers.get(k); cache.set(k, g) } return cache.get(k) }
const report = new Map(), sunk = new Map(), touched = new Map(mine.map((id) => [id, new Set()]))
for (const [AT, D] of VIEWS) {
  const W = await world([], { soil: () => -1e4 }), near = (x, z) => W.grid.get(Math.floor(x / 16) * 65536 + Math.floor(z / 16)) ?? [], seenOf = new Map()
  for (const id of all) {
    const f = files.get(id), { x, y, z, yaw } = f.site, C = Math.cos(yaw), S = Math.sin(yaw), M = [C, 0, S, x, 0, 1, 0, y, -S, 0, C, z]
    if (id === 'houses') { if (mine.includes(id)) f.head.protos.forEach((p, i) => { const l = p.lods.find((l) => AT < l.far); if (l) W.put(id, p.name, -1, meshOf(id, l.mesh), [1, 0, 0, 20000 + i * 200, 0, 1, 0, 0, 0, 0, 1, 0]) }); continue }
    for (const h of f.head.holes) W.holes.push(h.map(([u, v]) => [x + u * C + v * S, z - u * S + v * C]))
    for (const p of f.head.parts) if (p.near <= AT && AT < p.far && !p.name.startsWith('water')) W.put(id, p.name, -1, meshOf(id, p.mesh), M)
    for (const p of f.head.protos) {
      const l = p.lods.find((l) => AT < l.far)
      if (!l || (p.interior && AT > 130)) continue
      const mesh = meshOf(id, l.mesh), I = f.instances(p)
      for (let k = 0; k < p.count; k++) { const m = I.subarray(k * 13, k * 13 + 12), o = new Float64Array(12); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) o[i * 4 + j] = M[i * 4] * m[j] + M[i * 4 + 1] * m[4 + j] + M[i * 4 + 2] * m[8 + j] + (j === 3 ? M[i * 4 + 3] : 0); W.put(id, p.name, k, mesh, o) }
      seenOf.set(id + ':' + p.name, Math.max(1, Math.ceil(p.count / COUNT)))
    }
  }
  const prep = (o) => { W.ready(o.mesh); patches(o.mesh); o.inv ??= M4.set(...o.m, 0, 0, 0, 1).invert().clone(); o.unit ??= 1 / Math.cbrt(Math.abs(M4.set(...o.m, 0, 0, 0, 1).determinant())); return o }
  const free = (p, n) => {
    const t = Math.abs(n.y) < 0.9 ? V().set(-n.z, 0, n.x).normalize() : V().set(1, 0, 0), u = V().crossVectors(n, t), s = V().copy(p).addScaledVector(n, 0.008)
    return [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].some(([i, j]) => {
      const e = V().copy(n).addScaledVector(t, i).addScaledVector(u, j).normalize().add(s)
      return !near(p.x, p.z).some((o) => {
        if (p.x < o.min[0] - 0.4 || p.x > o.max[0] + 0.4 || p.y < o.min[1] - 0.4 || p.y > o.max[1] + 0.4 || p.z < o.min[2] - 0.4 || p.z > o.max[2] + 0.4) return false
        prep(o)
        ray.origin.copy(s).applyMatrix4(o.inv)
        ray.direction.copy(e).applyMatrix4(o.inv).sub(ray.origin)
        const L = ray.direction.length()
        ray.direction.divideScalar(L)
        return !!o.mesh.bvh.raycastFirst(ray, THREE.DoubleSide, 0, 0.4 * L)
      })
    })
  }
  const rules = [] // lower mesh, triangle, upper mesh, triangle, …
  for (const o of W.objects) {
    if (!touched.has(o.model) || (o.k > 0 && o.k % seenOf.get(o.model + ':' + o.name))) continue
    prep(o)
    const { pos, idx, nor, area, patch, size } = o.mesh, m = o.m, big = o.unit ** -2, put = (v, i) => v.set(m[0] * pos[i * 3] + m[1] * pos[i * 3 + 1] + m[2] * pos[i * 3 + 2] + m[3], m[4] * pos[i * 3] + m[5] * pos[i * 3 + 1] + m[6] * pos[i * 3 + 2] + m[7], m[8] * pos[i * 3] + m[9] * pos[i * 3 + 1] + m[10] * pos[i * 3 + 2] + m[11])
    for (let t = 0; t < area.length; t++) {
      if (area[t] * big < (check ? 0.0012 : 0.0002)) continue
      put(a, idx[t * 3]); put(b, idx[t * 3 + 1]); put(c, idx[t * 3 + 2])
      n.copy(q.copy(b).sub(a)).cross(p.copy(c).sub(a)).normalize()
      let hits = 0, at = null, who = null
      const S = area[t] * big > 0.3 ? [[1 / 3, 1 / 3], [0.15, 0.15], [0.7, 0.15], [0.15, 0.7], [0.45, 0.45], [0.45, 0.08], [0.08, 0.45]] : area[t] * big > 0.004 ? [[1 / 3, 1 / 3], [0.2, 0.2], [0.6, 0.2], [0.2, 0.6]] : [[1 / 3, 1 / 3]]
      for (const [u, v] of S) {
        p.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v)
        for (const e of near(p.x, p.z)) {
          if (p.x < e.min[0] - D || p.x > e.max[0] + D || p.y < e.min[1] - D || p.y > e.max[1] + D || p.z < e.min[2] - D || p.z > e.max[2] + D) continue
          prep(e)
          const r = D * e.unit
          local.copy(p).applyMatrix4(e.inv)
          ln.copy(p).add(n).applyMatrix4(e.inv).sub(local).normalize()
          e.mesh.bvh.shapecast({ intersectsBounds: (box) => box.distanceToPoint(local) <= r, intersectsTriangle: (tri, i) => {
            if (e === o && i === t) return false
            const N = e.mesh.N, k = i * 3
            if (N[k] * ln.x + N[k + 1] * ln.y + N[k + 2] * ln.z < 0.998) return false
            tri.closestPointToPoint(local, hit)
            hit.sub(local)
            const flat = hit.dot(tn.set(N[k], N[k + 1], N[k + 2])), d = hit.length()
            if (d > r || d - Math.abs(flat) > 2e-4) return false // the point has to lie inside, not beyond an edge
            const h = flat / e.unit, em = e.mesh // h > 0: the other one lies further out
            if (check) {
              if (Math.abs(h) > 0.0015 && layerOf(em.col[em.idx[k] * 4 + 3]) >= layerOf(o.mesh.col[idx[t * 3] * 4 + 3]) === h > 0) return false
              if (layerOf(em.col[em.idx[k] * 4 + 3]) !== layerOf(o.mesh.col[idx[t * 3] * 4 + 3])) return false
              if (hits || free(p, n)) { hits++; at ??= p.toArray(); who ??= [e, i] }
              return true
            }
            const mineArea = size[patch[t]] * big, itsArea = em.size[em.patch[i]] / e.unit ** 2
            const above = Math.abs(h) > 0.0004 ? h > 0 : Math.abs(mineArea - itsArea) > 0.001 * mineArea ? itsArea < mineArea : em.key !== o.mesh.key ? em.key > o.mesh.key : em.patch[i] !== patch[t] ? em.patch[i] > patch[t] : i > t
            if (above) rules.push(o.mesh, t, em, i)
            else rules.push(em, i, o.mesh, t)
            return false
          } })
        }
      }
      if (check && !hits && o.model !== 'houses' && n.y > 0.97) {
        p.copy(a).add(b).add(c).divideScalar(3)
        const g = p.y - ground(p.x, p.z)
        if (g < -0.02 && g > -0.25 && !W.inHole(p.x, p.z) && free(p, n)) { const key = o.model + ':' + o.name, r = sunk.get(key) ?? { area: 0, g: 0 }; r.area += area[t] * big; if (g < r.g) Object.assign(r, { g, at: p.toArray() }); sunk.set(key, r) }
      }
      if (hits) { const x = o.model + ':' + o.name, y = who[0].model + ':' + who[0].name, key = x < y ? x + '  ~  ' + y : y + '  ~  ' + x, r = report.get(key) ?? { area: 0, n: 0, big: 0 }, A = (area[t] * big * hits) / S.length; r.n++; r.area += A; if (A > r.big) Object.assign(r, { big: A, at, mats: materials[nor[idx[t * 3] * 4 + 3] & 63].name + '/' + materials[who[0].mesh.nor[who[0].mesh.idx[who[1] * 3] * 4 + 3] & 63].name }); report.set(key, r) }
    }
  }
  if (check) continue
  // One node per patch. Rules between two patches are settled by the majority; circles are broken by size: the smaller patch lies on top.
  const nodes = new Map(), list = [], node = (m, t) => { const k = m.key * 1e7 + m.patch[t]; let i = nodes.get(k); if (i === undefined) { nodes.set(k, (i = list.length)); list.push({ m, p: m.patch[t], size: m.size[m.patch[t]], up: new Map(), layer: 0 }) } return i }, own = new Map()
  for (let r = 0; r < rules.length; r += 4) {
    const x = rules[r], s = rules[r + 1], y = rules[r + 2], t = rules[r + 3], i = node(x, s), j = node(y, t)
    if (i === j) { const [lo, hi] = s < t ? [s, t] : [t, s]; if (!own.has(x)) own.set(x, new Map()); const l = own.get(x); if (!l.has(hi)) l.set(hi, new Set()); l.get(hi).add(lo) } else list[i].up.set(j, (list[i].up.get(j) ?? 0) + 1)
  }
  list.forEach((v, i) => { for (const [j, w] of v.up) { const back = list[j].up.get(i) ?? 0; if (back > w || (back === w && (v.size < list[j].size || (v.size === list[j].size && i > j)))) v.up.delete(j); else if (back) list[j].up.delete(i) } })
  // Strongly connected groups (Tarjan, without recursion)
  const N = list.length, index = new Int32Array(N).fill(-1), low = new Int32Array(N), group = new Int32Array(N).fill(-1), stack = []
  let count = 0, groups = 0
  for (let s = 0; s < N; s++) {
    if (index[s] >= 0) continue
    const work = [[s, list[s].up.keys()]]
    index[s] = low[s] = count++; stack.push(s)
    while (work.length) {
      const [v, it] = work.at(-1), { value: w, done } = it.next()
      if (!done) { if (index[w] < 0) { index[w] = low[w] = count++; stack.push(w); work.push([w, list[w].up.keys()]) } else if (group[w] < 0) low[v] = Math.min(low[v], index[w]); continue }
      work.pop()
      if (work.length) { const u = work.at(-1)[0]; low[u] = Math.min(low[u], low[v]) }
      if (low[v] === index[v]) { for (;;) { const w = stack.pop(); group[w] = groups; if (w === v) break } groups++ }
    }
  }
  const upper = list.map(() => [])
  list.forEach((v, i) => { for (const j of v.up.keys()) { const flip = group[i] === group[j] && (v.size < list[j].size || (v.size === list[j].size && i > j)); if (flip) upper[j].push(i); else upper[i].push(j) } })
  // Longest chain from below
  const wait = new Int32Array(N)
  for (const l of upper) for (const j of l) wait[j]++
  const queue = []
  for (let i = 0; i < N; i++) if (!wait[i]) queue.push(i)
  for (let h = 0; h < queue.length; h++) { const i = queue[h]; for (const j of upper[i]) { list[j].layer = Math.max(list[j].layer, list[i].layer + 1); if (!--wait[j]) queue.push(j) } }
  const over = new Map()
  for (const v of list) if (v.layer) { if (!over.has(v.m)) over.set(v.m, new Map()); over.get(v.m).set(v.p, Math.min(LAYERS - 1, v.layer)) }
  for (const m of new Set([...over.keys(), ...own.keys()])) {
    const l = over.get(m), w = own.get(m), mineNow = new Uint8Array(m.layer.length)
    for (let t = 0; t < m.layer.length; t++) {
      let v = l?.get(m.patch[t]) ?? 0
      const below = w?.get(t)
      if (below) for (const s of below) v = Math.max(v, mineNow[s] + 1)
      mineNow[t] = Math.min(LAYERS - 1, v)
      if (mineNow[t] > m.layer[t]) m.layer[t] = mineNow[t]
    }
  }
}
if (split) {
  const job = (view) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { view, args: mine }, resourceLimits: { maxOldGenerationSizeMb: 8192 } }).once('message', ok).once('error', no))
  for (const found of await Promise.all(DISTANCES.map((_, i) => job(i)))) for (const [id, at, layer] of found) {
    const g = meshOf(id, at)
    if (!g.layer) g.layer = layer
    else for (let t = 0; t < layer.length; t++) if (layer[t] > g.layer[t]) g.layer[t] = layer[t]
  }
}
if (!isMainThread) {
  const out = []
  for (const id of mine) for (const m of new Set([...files.get(id).head.parts.map((p) => p.mesh), ...files.get(id).head.protos.flatMap((p) => p.lods.map((l) => l.mesh))])) { const g = cache.get(id + m.pos); if (g?.layer?.some((v) => v)) out.push([id, m, g.layer]) }
  parentPort.postMessage(out)
} else if (check) {
  const list = [...report].filter(([, e]) => e.area > 0.02).sort((x, y) => y[1].area - x[1].area)
  for (const [k, e] of list) console.log(`${k}  ${e.area.toFixed(2)} m² in ${e.n}  ${e.mats}  @${e.at.map((v) => v.toFixed(2)).join(',')}`)
  for (const [k, r] of [...sunk].filter(([, r]) => r.area > 1).sort((x, y) => y[1].area - x[1].area)) console.log(`covered: ${k}  ${r.area.toFixed(1)} m²  up to ${(-r.g * 100).toFixed(1)} cm under the ground  @${r.at.map((v) => v.toFixed(2)).join(',')}`)
  console.log(`${mine.length} models, ${list.length} pairs that can flicker, ${list.reduce((s, [, e]) => s + e.area, 0).toFixed(1)} m²`)
} else {
  for (const id of mine) {
    const f = files.get(id), count = Array(LAYERS).fill(0)
    for (const m of [...f.head.parts.map((p) => p.mesh), ...f.head.protos.flatMap((p) => p.lods.map((l) => l.mesh))]) {
      const g = meshOf(id, m), top = new Uint8Array(g.n)
      if (g.layer) for (let t = 0; t < g.layer.length; t++) { count[g.layer[t]]++; for (let k = 0; k < 3; k++) { const i = g.idx[t * 3 + k]; if (g.layer[t] > top[i]) top[i] = g.layer[t] } }
      for (let i = 0; i < g.n; i++) g.col[i * 4 + 3] = (g.col[i * 4 + 3] & 240) | top[i]
    }
    if (age(id) !== born.get(id)) { console.log(`${id}: rebuilt in the meantime, left alone. Run me again.`); process.exitCode = 1; continue }
    writeFileSync(root + `public/models/${id}.bin`, new Uint8Array(f.buffer))
    console.log(`${id}: triangles per layer ${count.join(' ')}`)
  }
}
