// Makes sculpture/*.bin. node sculpture.mjs <meshoptimizer dir> <scan dir> [name…]
// Scans: Three D Scans (see data/credits.md). Everything else is modelled in clay.js.
// Only needed when a sculpture changes; the finished files are committed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import * as figures from './figures.js'
const [lib, scans, ...only] = process.argv.slice(2)
const { MeshoptSimplifier: simp } = await import(lib + '/meshopt_simplifier.js')
await simp.ready

/** Merge equal points (to a grid) and drop empty triangles. */
function weld(pos, idx, grid) {
  const map = new Map(), out = [], id = new Uint32Array(pos.length / 3), key = (i) => Math.round(pos[i * 3] / grid) + ',' + Math.round(pos[i * 3 + 1] / grid) + ',' + Math.round(pos[i * 3 + 2] / grid)
  for (let i = 0; i < id.length; i++) {
    const k = key(i)
    let j = map.get(k)
    if (j === undefined) map.set(k, (j = out.length / 3)), out.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
    id[i] = j
  }
  const t = []
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [id[idx[i]], id[idx[i + 1]], id[idx[i + 2]]]
    if (a !== b && b !== c && a !== c) t.push(a, b, c)
  }
  return { pos: Float32Array.from(out), idx: Uint32Array.from(t) }
}
function normals({ pos, idx }) {
  const n = new Float32Array(pos.length)
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]
    const u = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], v = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]]
    const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const k of [a, b, c]) for (let q = 0; q < 3; q++) n[k + q] += x[q]
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
    n[i] /= l, n[i + 1] /= l, n[i + 2] /= l
  }
  return n
}
function readScan(file) {
  const buf = readFileSync(file)
  if (/\.obj$/i.test(file)) {
    const pos = [], idx = []
    let at = 0
    while (at < buf.length) {
      let e = buf.indexOf(10, at)
      if (e < 0) e = buf.length
      if (buf[at] === 118 && buf[at + 1] === 32) { const p = buf.toString('latin1', at + 2, e).trim().split(/\s+/); pos.push(+p[0], +p[1], +p[2]) }
      else if (buf[at] === 102 && buf[at + 1] === 32) {
        const p = buf.toString('latin1', at + 2, e).trim().split(/\s+/).map((s) => parseInt(s) - 1)
        for (let i = 1; i + 1 < p.length; i++) idx.push(p[0], p[i], p[i + 1])
      }
      at = e + 1
    }
    return { pos, idx }
  }
  const n = buf.readUInt32LE(80), pos = new Float32Array(n * 9)
  for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) pos[i * 9 + k] = buf.readFloatLE(84 + i * 50 + 12 + k * 4)
  return { pos, idx: Uint32Array.from({ length: n * 3 }, (_, i) => i) }
}
/** Turn, scale to height h, centre and stand on y = 0. */
function settle(mesh, { up = 'y', yaw = 0, h, base = 0 }) {
  const { pos } = mesh, c = Math.cos(yaw), s = Math.sin(yaw), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (let i = 0; i < pos.length; i += 3) {
    let [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]]
    if (up === 'z') [y, z] = [z, -y]
    ;[x, z] = [x * c + z * s, -x * s + z * c]
    ;[x, y, z].forEach((v, k) => { pos[i + k] = v; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v) })
  }
  const k = h ? h / (hi[1] - lo[1]) : 1
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = (pos[i] - (h ? (lo[0] + hi[0]) / 2 : 0)) * k
    pos[i + 1] = (pos[i + 1] - (h ? lo[1] : 0)) * k - base
    pos[i + 2] = (pos[i + 2] - (h ? (lo[2] + hi[2]) / 2 : 0)) * k
  }
  return mesh
}
function occlusion(mesh, points, nrm, reach) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(mesh.pos, 3))
  g.setIndex(new THREE.BufferAttribute(mesh.idx.slice(), 1))
  const bvh = new MeshBVH(g), ray = new THREE.Ray(), N = 48, out = []
  for (const i of points) {
    const n = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]]
    let open = 0, all = 0
    for (let k = 0; k < N; k++) {
      const y = 1 - (2 * (k + 0.5)) / N, a = k * 2.399963, r = Math.sqrt(1 - y * y), d = [r * Math.cos(a), y, r * Math.sin(a)], w = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]
      if (w <= 0.05) continue
      ray.origin.set(mesh.pos[i * 3] + n[0] * reach * 0.01, mesh.pos[i * 3 + 1] + n[1] * reach * 0.01, mesh.pos[i * 3 + 2] + n[2] * reach * 0.01)
      ray.direction.set(...d)
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, reach)
      all += w
      if (!hit) open += w
      else open += w * Math.min(1, hit.distance / reach) * 0.6
    }
    out.push(open / (all || 1))
  }
  return out
}
function save(name, mesh, counts) {
  const nrm = normals(mesh), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (let i = 0; i < mesh.pos.length; i++) lo[i % 3] = Math.min(lo[i % 3], mesh.pos[i]), hi[i % 3] = Math.max(hi[i % 3], mesh.pos[i])
  const reach = Math.max(...hi.map((v, k) => v - lo[k])) * 0.16
  const [coarseIdx] = simp.simplify(mesh.idx, mesh.pos, 3, Math.min(mesh.idx.length, 240000), 0.02)
  const coarse = { pos: mesh.pos, idx: coarseIdx }
  const chunks = [], lods = []
  let size = 0
  const put = (a) => { const at = size, pad = (4 - (a.byteLength % 4)) % 4; chunks.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.alloc(pad)); size += a.byteLength + pad; return at }
  for (const n of counts) {
    let [idx] = simp.simplifyWithAttributes(mesh.idx, mesh.pos, 3, nrm, 3, [0.25, 0.25, 0.25], null, n * 3, 1)
    if (idx.length > n * 4) [idx] = simp.simplifySloppy(mesh.idx, mesh.pos, 3, null, n * 3, 1)
    const map = new Map(), list = []
    const id = Array.from(idx, (i) => { if (!map.has(i)) map.set(i, list.length), list.push(i); return map.get(i) })
    // On coarse levels the original normals are too local; use those of the reduced surface.
    const reduced = normals({ pos: Float32Array.from(list.flatMap((i) => [mesh.pos[i * 3], mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2]])), idx: id })
    const ao = occlusion(coarse, list, nrm, reach), P = new Uint16Array(list.length * 4), N = new Int8Array(list.length * 4), mix = n > 6000 ? 0.15 : n > 1500 ? 0.6 : 1
    list.forEach((i, k) => {
      const v = [0, 1, 2].map((c) => nrm[i * 3 + c] * (1 - mix) + reduced[k * 3 + c] * mix), l = Math.hypot(...v) || 1
      for (let c = 0; c < 3; c++) P[k * 4 + c] = Math.round(((mesh.pos[i * 3 + c] - lo[c]) / (hi[c] - lo[c])) * 65535), N[k * 4 + c] = Math.round((v[c] / l) * 127)
      N[k * 4 + 3] = Math.round(127 * Math.min(1, 0.12 + 0.95 * ao[k]))
    })
    lods.push({ n: list.length, tris: id.length / 3, pos: put(P), nor: put(N), idx: put(list.length < 65536 ? Uint16Array.from(id) : Uint32Array.from(id)) })
  }
  let json = Buffer.from(JSON.stringify({ min: lo, max: hi, lods }))
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)])
  const head = Buffer.alloc(4)
  head.writeUInt32LE(json.length)
  const data = Buffer.concat([head, json, ...chunks])
  writeFileSync(new URL('sculpture/' + name + '.bin', import.meta.url), data)
  console.log(`${name}: ${mesh.idx.length / 3} → ${lods.map((l) => l.tris).join(' / ')} triangles, ${(data.length / 1e3).toFixed(0)} kB, ${hi.map((v, k) => (v - lo[k]).toFixed(2)).join(' × ')} m, from ${lo.map((v) => v.toFixed(2))}`)
}
const want = (n) => !only.length || only.includes(n)
for (const [name, make] of Object.entries(figures.list)) {
  if (!want(name)) continue
  const { clay, lo, hi, cell, counts, mesh } = make()
  save(name, mesh ?? clay.mesh(lo, hi, cell), counts)
}
for (const [name, { file, counts, ...o }] of Object.entries(figures.scans)) {
  if (!want(name) || !existsSync(scans + '/' + file)) continue
  const raw = readScan(scans + '/' + file), m = settle(raw, o)
  save(name, weld(m.pos, m.idx, 1e-5), counts)
}
