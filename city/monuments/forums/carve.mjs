// Makes sculpture/*.bin from meshes. node monuments/forums/carve.mjs <dir with name.obj and name-head.obj> [name…]
// The figures are composed from public-domain scans of the Cleveland Museum of Art (see data/credits.md): posed and draped in Blender, then reduced here.
// What cannot be seen from outside is taken away; the light that reaches each point is stored in the fourth byte of its normal.
// Only needed when a figure changes; the finished files are kept with the source.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { MeshoptSimplifier as simp } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
const [dir, ...only] = process.argv.slice(2)
await simp.ready
/** Triangles per level, and how many of them the head gets. faces: 'open' keeps thin edges that belong to nothing else. */
const STATUE = [[13000, 4600], [3400, 900], [820, 170], [190, 36]], RELIEF = [[5200, 0], [1300, 0], [300, 0]]
export const list = {
  cuirass: STATUE, chlamys: STATUE, orator: STATUE, sage: STATUE, nude: [[11000, 4600], [3000, 900], [760, 170], [180, 36]], helios: STATUE, athena: [[17000, 5000], [5000, 1000], [1200, 200], [240, 40]], lady: STATUE, muse: [[17000, 0], [4400, 0], [1000, 0], [210, 0]],
  nike: [[17000, 4200], [4600, 900], [1100, 160], [240, 36]],
  hercules: [[13000, 0], [3400, 0], [820, 0], [190, 0]], rider: [[20000, 4200], [5400, 900], [1300, 160], [300, 36]], barbarian: [[12000, 0], [3200, 0], [800, 0], [190, 0]], eros: [[8000, 0], [2200, 0], [600, 0]],
  'r-strike': RELIEF, 'r-wrestle': RELIEF, 'r-rest': RELIEF, 'r-recline': RELIEF, 'r-kneel': RELIEF, 'r-lead': RELIEF, 'r-bull': RELIEF, 'r-nymph': RELIEF, 'r-satyress': [[9000, 0], [1800, 0], [350, 0]],
  'r-lion': RELIEF, 'r-horse': RELIEF, 'r-dog': RELIEF, 'r-wing': [[2600, 0], [900, 0], [250, 0]],
  tetrarchs: [[24000, 0], [6000, 0], [1400, 0], [300, 0]],
  elephant: [[14000, 0], [3800, 0], [900, 0], [220, 0]], 'elephant-gilt': [[2600, 0], [800, 0], [180, 0]], 'elephant-ivory': [[700, 0], [240, 0], [60, 0]],
}
function readObj(file) {
  const pos = [], idx = []
  for (const l of readFileSync(file, 'latin1').split('\n')) {
    if (l[0] === 'v' && l[1] === ' ') { const p = l.split(/\s+/); pos.push(+p[1], +p[2], +p[3]) } else if (l[0] === 'f') { const p = l.trim().split(/\s+/).slice(1).map((s) => parseInt(s) - 1); for (let i = 1; i + 1 < p.length; i++) idx.push(p[0], p[i], p[i + 1]) }
  }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) }
}
function weld({ pos, idx }, grid = 2e-4) {
  const map = new Map(), out = [], id = new Uint32Array(pos.length / 3), t = []
  for (let i = 0; i < id.length; i++) { const k = Math.round(pos[i * 3] / grid) + ',' + Math.round(pos[i * 3 + 1] / grid) + ',' + Math.round(pos[i * 3 + 2] / grid); let j = map.get(k); if (j === undefined) { map.set(k, (j = out.length / 3)); out.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) } id[i] = j }
  for (let i = 0; i < idx.length; i += 3) { const a = id[idx[i]], b = id[idx[i + 1]], c = id[idx[i + 2]]; if (a !== b && b !== c && a !== c) t.push(a, b, c) }
  // only the points that are used
  const used = new Map(), p = []; const u = t.map((i) => { if (!used.has(i)) { used.set(i, used.size); p.push(out[i * 3], out[i * 3 + 1], out[i * 3 + 2]) } return used.get(i) })
  return { pos: Float32Array.from(p), idx: Uint32Array.from(u) }
}
function normals({ pos, idx }) {
  const n = new Float32Array(pos.length)
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], u = [0, 1, 2].map((q) => pos[b + q] - pos[a + q]), v = [0, 1, 2].map((q) => pos[c + q] - pos[a + q]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const k of [a, b, c]) for (let q = 0; q < 3; q++) n[k + q] += x[q]
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l }
  return n
}
/** Share of the sky each point sees within reach; points inside something get 0. */
function light(bvh, pos, nrm, points, reach, N = 32) {
  const ray = new THREE.Ray(), out = new Float32Array(pos.length / 3)
  for (const i of points) {
    const n = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]]
    let open = 0, all = 0, free = 0
    for (let k = 0; k < N; k++) {
      const y = 1 - (2 * (k + 0.5)) / N, a = k * 2.399963, r = Math.sqrt(1 - y * y), d = [r * Math.cos(a), y, r * Math.sin(a)], w = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]
      if (w <= 0.05) continue
      ray.origin.set(pos[i * 3] + n[0] * 0.003, pos[i * 3 + 1] + n[1] * 0.003, pos[i * 3 + 2] + n[2] * 0.003); ray.direction.set(...d)
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, 4)
      all += w
      if (!hit) { open += w; free++ } else if (hit.distance > reach) open += w * 0.8; else open += w * (hit.distance / reach) * 0.55
    }
    out[i] = free ? open / (all || 1) : 0
  }
  return out
}
const tree = (m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setIndex(new THREE.BufferAttribute(m.idx.slice(), 1)); return new MeshBVH(g) }
for (const [name, counts] of Object.entries(list)) {
  if ((only.length && !only.includes(name)) || !existsSync(`${dir}/${name}.obj`)) continue
  // No finer than the finest level can use: about ten times its triangles
  const load = (file, n) => { const m = weld(readObj(file)); if (m.idx.length > n * 30) { const [i] = simp.simplify(m.idx, m.pos, 3, n * 30, 0.01); return weld({ pos: m.pos, idx: i }) } return m }
  const parts = [load(`${dir}/${name}.obj`, counts[0][0] - counts[0][1])]
  if (existsSync(`${dir}/${name}-head.obj`)) parts.push(load(`${dir}/${name}-head.obj`, counts[0][1]))
  const nv = parts.reduce((t, p) => t + p.pos.length / 3, 0), whole = { pos: new Float32Array(nv * 3), idx: new Uint32Array(parts.reduce((t, p) => t + p.idx.length, 0)) }
  { let v = 0, i = 0; for (const p of parts) { whole.pos.set(p.pos, v * 3); for (let k = 0; k < p.idx.length; k++) whole.idx[i + k] = p.idx[k] + v; p.from = v; v += p.pos.length / 3; i += p.idx.length } }
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (let i = 0; i < whole.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], whole.pos[i]); hi[i % 3] = Math.max(hi[i % 3], whole.pos[i]) }
  const bvh = tree(whole), nrm = normals(whole), seen = light(bvh, whole.pos, nrm, Array(nv).keys(), 0.3), before = whole.idx.length / 3
  for (const p of parts) {
    const t = []
    for (let i = 0; i < p.idx.length; i += 3) if (seen[p.idx[i] + p.from] + seen[p.idx[i + 1] + p.from] + seen[p.idx[i + 2] + p.from] > 0.02) t.push(p.idx[i], p.idx[i + 1], p.idx[i + 2])
    p.idx = Uint32Array.from(t); p.nrm = nrm.subarray(p.from * 3, p.from * 3 + p.pos.length)
  }
  const chunks = [], lods = []
  let size = 0
  const put = (a) => { const at = size, pad = (4 - (a.byteLength % 4)) % 4; chunks.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.alloc(pad)); size += a.byteLength + pad; return at }
  for (const [level, [total, forHead]] of counts.entries()) {
    const list = [], id = [], N0 = []
    for (const [k, p] of parts.entries()) {
      const n = parts.length === 1 ? total : k ? forHead : total - forHead
      let [idx] = simp.simplifyWithAttributes(p.idx, p.pos, 3, p.nrm, 3, [0.3, 0.3, 0.3], null, n * 3, 1)
      if (idx.length > n * 3.6) [idx] = simp.simplifySloppy(p.idx, p.pos, 3, null, n * 3, 1)
      const map = new Map(), start = list.length, own = Array.from(idx, (i) => { if (!map.has(i)) map.set(i, list.length), list.push([p, i]); return map.get(i) })
      const red = normals({ pos: Float32Array.from(list.slice(start).flatMap(([q, i]) => [q.pos[i * 3], q.pos[i * 3 + 1], q.pos[i * 3 + 2]])), idx: own.map((i) => i - start) })
      const mix = [0.15, 0.5, 0.9, 1][level]
      for (let j = start; j < list.length; j++) { const i = list[j][1], v = [0, 1, 2].map((c) => p.nrm[i * 3 + c] * (1 - mix) + red[(j - start) * 3 + c] * mix), l = Math.hypot(...v) || 1; N0.push(v.map((x) => x / l)) }
      id.push(...own)
    }
    const P = new Uint16Array(list.length * 4), N = new Int8Array(list.length * 4)
    list.forEach(([p, i], k) => { for (let c = 0; c < 3; c++) { P[k * 4 + c] = Math.round(((p.pos[i * 3 + c] - lo[c]) / (hi[c] - lo[c])) * 65535); N[k * 4 + c] = Math.round(N0[k][c] * 127) } N[k * 4 + 3] = Math.round(127 * Math.min(1, 0.1 + 1.0 * seen[i + p.from])) })
    lods.push({ n: list.length, tris: id.length / 3, pos: put(P), nor: put(N), idx: put(list.length < 65536 ? Uint16Array.from(id) : Uint32Array.from(id)) })
  }
  let json = Buffer.from(JSON.stringify({ min: lo, max: hi, lods }))
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)])
  const head = Buffer.alloc(4); head.writeUInt32LE(json.length)
  const data = Buffer.concat([head, json, ...chunks]); writeFileSync(new URL('sculpture/' + name + '.bin', import.meta.url), data)
  console.log(`${name}: ${before} → ${parts.reduce((t, p) => t + p.idx.length / 3, 0)} seen → ${lods.map((l) => l.tris).join(' / ')} triangles, ${(data.length / 1e3).toFixed(0)} kB, ${hi.map((v, k) => (v - lo[k]).toFixed(2)).join(' × ')} m, from ${lo.map((v) => v.toFixed(2))}`)
}
