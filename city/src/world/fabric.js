// The ordinary city: some 30,000 houses and everything that stands around them, from public/data/layout.* and models/houses.bin.
import * as THREE from 'three/webgpu'
import { parse } from '../engine/models.js'
import { archMaterial } from '../engine/archmat.js'

async function unpack(url) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(url + ' ' + r.status)
  const raw = await r.arrayBuffer(), b = new Uint8Array(raw)
  return b[0] === 31 && b[1] === 139 ? new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : raw
}

export async function addFabric(world, report = () => {}) {
  const { base, instances, physics } = world
  const [file, head, raw] = await Promise.all([
    fetch(base + 'models/houses.bin').then((r) => { if (!r.ok) throw new Error('houses.bin'); return r.arrayBuffer() }).then(parse),
    fetch(base + 'data/layout.json').then((r) => r.json()),
    unpack(base + 'data/layout.bin'),
  ])
  report('Houses', 0.5)
  const data = new Float32Array(raw), S = head.stride, models = new Map(file.head.protos.map((p) => [p.name, p]))
  const { material, shadow } = archMaterial({ instanced: true, house: true })
  for (const p of head.protos) {
    const m = models.get(p.name)
    if (!m) { console.warn('No model for ' + p.name); continue }
    const matrices = new Float32Array(p.count * 12), tints = new Uint32Array(p.count)
    for (let k = 0; k < p.count; k++) {
      const o = (p.first + k) * S, x = data[o], y = data[o + 1], z = data[o + 2], sx = data[o + 4], sy = data[o + 5], sz = data[o + 6], tilt = data[o + 7]
      const c = Math.cos(data[o + 3]), s = Math.sin(data[o + 3])
      matrices.set([c * sx, 0, s * sz, x, tilt * sx, sy, 0, y, -s * sx, 0, c * sz, z], k * 12)
      tints[k] = data[o + 8]
      for (const [u, v, a, b, h] of p.solids) physics.addSolid({ x: x + u * sx * c + v * sz * s, z: z - u * sx * s + v * sz * c, y0: y - 3, y1: y + h * sy, a: a * sx, b: b * sz, c, s })
    }
    const walls = p.open && models.get(p.name + '#walls')?.lods[0].mesh
    if (walls) {
      // A house to go into: its walls, floor and furniture collide as a mesh
      const g = file.geometry(walls), pos = g.attributes.position.array, idx = Uint32Array.from(g.index.array)
      for (let k = 0; k < p.count; k++) {
        const m = matrices.subarray(k * 12, k * 12 + 12)
        physics.addMesh(pos, idx, new THREE.Matrix4().set(...m, 0, 0, 0, 1), p.name + '-' + k)
      }
    }
    const lods = m.lods.map((l) => ({ far: l.far, geometry: file.geometry(l.mesh) }))
    instances.add({ name: 'houses:' + p.name, lods, matrices, tints, material, shadowMaterial: shadow, shadow: m.shadow, far: lods.at(-1).far })
  }
  world.fabric = { layout: head, data }
  report('Houses', 1)
}
