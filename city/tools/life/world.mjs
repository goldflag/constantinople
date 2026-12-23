// The finished city as people walk through it: the same colliders as in the browser (see tools/layout/walk.mjs), and on request the surfaces that are
// drawn, because paving, steps and quays lie a few centimetres off their colliders.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { Physics } from '../../src/engine/physics.js'
import { M } from '../../kit/materials.js'
import { paved } from '../layout/world.mjs'

const root = new URL('../../', import.meta.url)
export const path = (p) => new URL(p, root)
/** The open paved ground round the great buildings (the crossing at the Milion, the surroundings of Hagia Sophia …): { poly, area, share }, share 1 = as lively as a forum. */
export const openGround = (city) => paved(city.sites).filter((p) => !p.covered).map((poly, i) => ({ poly, share: i ? 0.6 : 1, area: Math.abs(poly.reduce((s, [x, z], k) => { const [a, b] = poly[(k + 1) % poly.length]; return s + (x * b - a * z) / 2 }, 0)) }))
/** Where the visitor is taken: { id, title, x, y, z, yaw } */
export const viewpoints = (city) => city.drawn.flatMap(({ id, file, world }) => (file.head.stops ?? []).map((s) => { const v = new THREE.Vector3(s.x, s.y, s.z).applyMatrix4(world); return { id, title: s.title, x: v.x, y: v.y, z: v.z } }))
export const json = (p, other) => (other !== undefined && !existsSync(path(p)) ? other : JSON.parse(readFileSync(path(p))))
const open = (p) => {
  const file = readFileSync(path(p)), buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.length), n = new DataView(buffer).getUint32(0, true)
  return { buffer, base: 4 + n, head: JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))) }
}
const indices = (f, m) => (m.wide ? new Uint32Array(f.buffer, f.base + m.idx, m.tris * 3) : Uint32Array.from(new Uint16Array(f.buffer, f.base + m.idx, m.tris * 3)))

/** @returns { height, physics, layout, items, sites, geo, places } ; places: every instance of a prototype: { model, name, x, y, z, yaw, sx, sy, sz } by name */
export function loadCity() {
  const info = json('public/data/height.json'), raw = readFileSync(path('public/data/height.bin')), h = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
  const { size, cell, x0, z0 } = info
  const height = (x, z) => {
    const a = Math.min(Math.max((x - x0) / cell, 0), size - 1.001), b = Math.min(Math.max((z - z0) / cell, 0), size - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * size + i
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + size] * (1 - u) + h[k + size + 1] * u) * v
  }
  const sites = json('data/sites.json'), geo = json('data/geo.json'), layout = json('public/data/layout.json'), physics = new Physics(height), places = new Map()
  const put = (name, o) => (places.has(name) ? places.get(name).push(o) : places.set(name, [o]))
  const b = gunzipSync(readFileSync(path('public/data/layout.bin'))), data = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
  const houses = open('public/models/houses.bin')
  for (const p of layout.protos) {
    const walls = p.open && houses.head.protos.find((q) => q.name === p.name + '#walls').lods[0].mesh
    const pos = walls && new Float32Array(houses.buffer, houses.base + walls.pos, walls.n * 3), idx = walls && indices(houses, walls)
    for (let k = 0; k < p.count; k++) {
      const o = (p.first + k) * 9, [x, y, z, yaw, sx, sy, sz, tilt] = data.subarray(o, o + 8), c = Math.cos(yaw), s = Math.sin(yaw)
      put(p.name, { model: 'houses', name: p.name, x, y, z, yaw, sx, sy, sz, tilt })
      for (const [u, v, a, d, e] of p.solids) physics.addSolid({ x: x + u * sx * c + v * sz * s, z: z - u * sx * s + v * sz * c, y0: y - 3, y1: y + e * sy, a: a * sx, b: d * sz, c, s, name: p.name })
      if (walls) physics.addMesh(pos, idx, new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z), p.name)
    }
  }
  const drawn = [] // monuments, for surface()
  for (const f of readdirSync(path('public/models')).filter((f) => f.endsWith('.bin') && !/^(test-|houses|ships)/.test(f))) {
    const file = open('public/models/' + f), { head: m, buffer, base } = file
    const s = sites.find((q) => q.id === m.id) ?? { x: 0, y: 0, z: 0, yaw: 0 }, world = new THREE.Matrix4().makeRotationY(s.yaw).setPosition(s.x, s.y, s.z), w = world.elements
    drawn.push({ id: m.id, file, world })
    for (const h of m.holes ?? []) physics.holes.push(h.map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(world)).map((v) => [v.x, v.z]))
    if (m.collider) physics.addMesh(new Float32Array(buffer, base + m.collider.pos, m.collider.n * 3), new Uint32Array(buffer, base + m.collider.idx, m.collider.tris * 3), world, m.id)
    for (const p of m.protos) {
      if (!p.count) continue
      const src = new Float32Array(buffer, base + p.instances, p.count * 13), out = new Float32Array(p.count * 12)
      for (let k = 0; k < p.count; k++) {
        for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) out[k * 12 + i * 4 + j] = w[i] * src[k * 13 + j] + w[4 + i] * src[k * 13 + 4 + j] + w[8 + i] * src[k * 13 + 8 + j] + (j === 3 ? w[12 + i] : 0)
        const q = out.subarray(k * 12, k * 12 + 12)
        put(p.name, { model: m.id, name: p.name, x: q[3], y: q[7], z: q[11], yaw: Math.atan2(-q[8], q[0]), sx: Math.hypot(q[0], q[8]), sy: Math.hypot(q[1], q[5], q[9]), sz: Math.hypot(q[2], q[10]) })
      }
      const { min, max } = p.lods[0].mesh
      if (p.solid) physics.addInstances({ min: { x: min[0], y: min[1], z: min[2] }, max: { x: max[0], y: max[1], z: max[2] } }, out, p.solid, p.solidScale)
    }
  }
  return { info, height, physics, layout, sites, geo, places, houses, drawn }
}

/**
 * The surface one sees under a point: the paving of the Mese (its collider is flat, the paving has a camber and ruts) and the step blocks of steep lanes,
 * which have no collider at all. surface(x, z, y) → height of what is drawn within 30 cm of y, or y itself.
 */
export function surfaces({ drawn, houses, places }) {
  const down = new THREE.Vector3(0, -1, 0), roads = []
  for (const { id, file, world } of drawn) {
    if (id !== 'mese') continue
    for (const p of file.head.parts) {
      if (!/^road (?!far)/.test(p.name)) continue
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(file.buffer, file.base + p.mesh.pos, p.mesh.n * 3).slice(), 3))
      g.setIndex(new THREE.BufferAttribute(indices(file, p.mesh).slice(), 1))
      g.applyMatrix4(world)
      g.computeBoundingBox()
      roads.push({ box: g.boundingBox, bvh: new MeshBVH(g, { maxLeafSize: 8 }) })
    }
  }
  // Step blocks as boxes: half width, half depth, top (all of them are plain blocks, see monuments/fabric/props.js)
  const steps = new Map(), G = 6
  for (const name of ['p-step', 'p-stair']) {
    const proto = houses.head.protos.find((p) => p.name === name), m = proto?.lods[0].mesh
    if (!m) continue
    for (const o of places.get(name) ?? []) {
      const c = Math.cos(o.yaw), s = Math.sin(o.yaw), b = { x: o.x, z: o.z, c, s, x0: m.min[0] * o.sx, x1: m.max[0] * o.sx, z0: m.min[2] * o.sz, z1: m.max[2] * o.sz, top: o.y + m.max[1] * o.sy }
      for (let i = Math.floor((o.x - 3) / G); i <= Math.floor((o.x + 3) / G); i++) for (let j = Math.floor((o.z - 3) / G); j <= Math.floor((o.z + 3) / G); j++) { const k = i * 65536 + j; steps.has(k) ? steps.get(k).push(b) : steps.set(k, [b]) }
    }
  }
  const ray = new THREE.Ray(new THREE.Vector3(), down)
  return (x, z, y) => {
    let best = y
    for (const r of roads) {
      if (x < r.box.min.x || x > r.box.max.x || z < r.box.min.z || z > r.box.max.z) continue
      ray.origin.set(x, y + 0.3, z)
      const hit = r.bvh.raycastFirst(ray, THREE.DoubleSide, 0, 0.6)
      if (hit) best = y + 0.3 - hit.distance
    }
    for (const b of steps.get(Math.floor(x / G) * 65536 + Math.floor(z / G)) ?? []) {
      const u = (x - b.x) * b.c - (z - b.z) * b.s, v = (x - b.x) * b.s + (z - b.z) * b.c
      if (u > b.x0 && u < b.x1 && v > b.z0 && v < b.z1 && b.top > best && b.top < y + 0.4) best = b.top
    }
    return best
  }
}

/**
 * Every sheet of water: basins of fountains, troughs, wells, pools, cisterns. Found by what is drawn, level triangles of wet stone or black marble with
 * a tint of green, and by the pools that the models describe for the engine (extra.water). wet(x, z, y) says what is wrong with feet at that place:
 * 'in water', 'on the rim of a basin' (who stands beside a basin has his feet below its water), 'in the sea', or null.
 */
export function waters({ drawn, houses, places, sites, physics }) {
  const C = 4, NEAR = 0.6, grid = new Map(), list = [], v = new THREE.Vector3()
  const sheet = (name, tris) => {
    if (!tris.length) return
    const X = tris.flatMap((t) => [t[0], t[2], t[4]]), Z = tris.flatMap((t) => [t[1], t[3], t[5]]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), w = { name, y: tris[0][6], x: (x0 + x1) / 2, z: (z0 + z1) / 2, wide: Math.max(x1 - x0, z1 - z0) > 18 }
    list.push(w)
    for (const t of tris) {
      const o = { w, t }, a = Math.min(t[0], t[2], t[4]) - NEAR, b = Math.max(t[0], t[2], t[4]) + NEAR, c = Math.min(t[1], t[3], t[5]) - NEAR, d = Math.max(t[1], t[3], t[5]) + NEAR
      for (let i = Math.floor(a / C); i <= Math.floor(b / C); i++) for (let j = Math.floor(c / C); j <= Math.floor(d / C); j++) { const k = i * 65536 + j; grid.has(k) ? grid.get(k).push(o) : grid.set(k, [o]) }
    }
  }
  const flat = (file, m) => {
    const pos = new Float32Array(file.buffer, file.base + m.pos, m.n * 3), nor = new Int8Array(file.buffer, file.base + m.nor, m.n * 4), col = new Uint8Array(file.buffer, file.base + m.col, m.n * 4), idx = indices(file, m), out = []
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k], b = idx[k + 1], c = idx[k + 2], id = nor[a * 4 + 3] & 63 /* 64 marks turned pieces */
      if ((id !== M.wetstone && id !== M.blackmarble) || nor[a * 4 + 1] < 124 || nor[b * 4 + 1] < 124 || col[a * 4 + 1] < col[a * 4] * 1.03 + 2) continue
      out.push([a, b, c].map((i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]))
    }
    return out
  }
  const lay = (tris, matrix) => tris.map((t) => { const p = t.map((q) => v.fromArray(q).applyMatrix4(matrix).toArray()); return [p[0][0], p[0][2], p[1][0], p[1][2], p[2][0], p[2][2], p[0][1]] })
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
  for (const { id, file, world } of [...drawn, { id: 'houses', file: houses, world: new THREE.Matrix4() }]) {
    for (const p of file.head.parts ?? []) {
      // One part can hold several pools: those at the same height and close to each other belong together
      const left = lay(flat(file, p.mesh), world)
      while (left.length) { const one = [left.pop()]; for (let i = 0; i < one.length; i++) for (let k = left.length - 1; k >= 0; k--) { const a = one[i], b = left[k]; if (Math.abs(a[6] - b[6]) < 0.02 && [0, 2, 4].some((q) => [0, 2, 4].some((r) => Math.hypot(a[q] - b[r], a[q + 1] - b[r + 1]) < 0.02))) one.push(...left.splice(k, 1)) } sheet(id + ' ' + p.name, one) }
    }
    for (const p of file.head.protos ?? []) {
      const tris = p.lods?.[0]?.mesh ? flat(file, p.lods[0].mesh) : []
      if (tris.length) for (const o of places.get(p.name) ?? []) if (o.model === id) sheet(id + ' ' + p.name, lay(tris, at.compose(new THREE.Vector3(o.x, o.y, o.z), turn.setFromAxisAngle(up, o.yaw), new THREE.Vector3(o.sx, o.sy, o.sz))))
    }
    const y = sites.find((s) => s.id === id)?.y ?? 0
    for (const w of file.head.extra?.water ?? []) {
      const q = w.poly.map(([x, z]) => v.set(x, 0, z).applyMatrix4(world).toArray())
      sheet(id + ' pool', THREE.ShapeUtils.triangulateShape(q.map((p) => new THREE.Vector2(p[0], p[2])), []).map((t) => [...t.flatMap((i) => [q[i][0], q[i][2]]), w.y + y]))
    }
  }
  // The canopied fountains of the church courts (phiale in monuments/churches/lib.js) have a wellhead on a round platform: nobody stands under the canopy
  for (const [name, l] of places) if (/^phiale-\d/.test(name)) for (let i = 0; i + 8 <= l.length; i += 8) {
    const ring = l.slice(i, i + 8), x = ring.reduce((s, o) => s + o.x, 0) / 8, z = ring.reduce((s, o) => s + o.z, 0) / 8, r = Math.hypot(ring[0].x - x, ring[0].z - z) + 0.45, p = (k) => [x + r * Math.sin((k * Math.PI) / 12), z + r * Math.cos((k * Math.PI) / 12)]
    sheet(ring[0].model + ' phiale', Array.from({ length: 24 }, (_, k) => [x, z, ...p(k), ...p(k + 1), ring[0].y]))
  }
  const edge = (x, z, a, b, c, d) => { const u = c - a, w = d - b, t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * w) / (u * u + w * w || 1))); return Math.hypot(x - a - u * t, z - b - w * t) }
  // margin: metres kept clear of the water at any height, for those who look for a way
  const wet = (x, z, y, margin = 0) => {
    if (y < 0.2 || physics.underWater?.(x, z, y)) return 'in the sea'
    let rim = null
    for (const { w, t } of grid.get(Math.floor(x / C) * 65536 + Math.floor(z / C)) ?? []) {
      if (y < w.y - 1.9 || y > w.y + 0.6) continue
      const s = (a, b, c, d) => (c - a) * (z - b) - (d - b) * (x - a), p = s(t[0], t[1], t[2], t[3]), q = s(t[2], t[3], t[4], t[5]), r = s(t[4], t[5], t[0], t[1])
      if ((p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0)) return 'in water: ' + w.name
      if (!w.wide && Math.min(edge(x, z, t[0], t[1], t[2], t[3]), edge(x, z, t[2], t[3], t[4], t[5]), edge(x, z, t[4], t[5], t[0], t[1])) < (y > w.y - 0.12 ? NEAR : margin)) rim = 'on the rim of a basin: ' + w.name
    }
    return rim
  }
  return { list, wet }
}

/** Is (x, y, z) the top of something small: a desk, a block, a parapet? Then the floor falls away on nearly all sides. */
export const perched = (physics, x, y, z) => { let low = 0; for (let k = 0; k < 8; k++) { const f = physics.floor(x + 0.75 * Math.cos((k * Math.PI) / 4), z + 0.75 * Math.sin((k * Math.PI) / 4), y + 0.3); if (!(f > y - 0.3)) low++ } return low >= 6 }
