// Walking collisions: a person-sized capsule against triangle meshes (monuments), boxes and cylinders (houses, columns)
// and the terrain. Floors come from a ray straight down, so galleries, cisterns and stairs need no special cases.
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'

const RADIUS = 0.3, STEP = 0.42, HEIGHT = 1.75, GRID = 24
const inside = (x, z, poly) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i], [p, q] = poly[j]
    if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c
  }
  return c
}
export { inside }

export class Physics {
  constructor(heightAt = () => 0) {
    this.heightAt = heightAt
    this.meshes = []
    this.solids = new Map()
    this.holes = []
  }
  addMesh(pos, idx, world, id) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setIndex(new THREE.BufferAttribute(idx.slice(), 1))
    const bvh = new MeshBVH(g, { maxLeafSize: 8 })
    g.computeBoundingBox()
    this.meshes.push({ id, bvh, box: g.boundingBox.clone(), world: world.clone(), inverse: world.clone().invert() })
  }
  /** Oriented solid: { x, z, y0, y1, a, b, c, s } box half-sizes and yaw cosine/sine, or { r } for a cylinder. */
  addSolid(o) {
    const e = o.r ?? Math.hypot(o.a, o.b)
    for (let i = Math.floor((o.x - e - 1) / GRID); i <= Math.floor((o.x + e + 1) / GRID); i++)
      for (let j = Math.floor((o.z - e - 1) / GRID); j <= Math.floor((o.z + e + 1) / GRID); j++) {
        const key = i * 65536 + j
        if (!this.solids.has(key)) this.solids.set(key, [])
        this.solids.get(key).push(o)
      }
  }
  addInstances(box, matrices, kind, scale) {
    const w = box.max.x - box.min.x, h = box.max.y - box.min.y, d = box.max.z - box.min.z
    const cx = (box.max.x + box.min.x) / 2, cz = (box.max.z + box.min.z) / 2
    for (let k = 0; k < matrices.length; k += 12) {
      const m = matrices.subarray(k, k + 12)
      const sx = Math.hypot(m[0], m[8]) || 1, sz = Math.hypot(m[2], m[10]) || 1, sy = Math.hypot(m[1], m[5], m[9])
      const x = m[0] * cx + m[2] * cz + m[3], z = m[8] * cx + m[10] * cz + m[11], y0 = m[7] + box.min.y * sy
      if (kind === 'cylinder') this.addSolid({ x, z, y0, y1: y0 + h * sy, r: (Math.max(w * sx, d * sz) / 2) * scale })
      else this.addSolid({ x, z, y0, y1: y0 + h * sy, a: ((w * sx) / 2) * scale, b: ((d * sz) / 2) * scale, c: m[0] / sx, s: -m[8] / sx })
    }
  }
  near(x, z) {
    return this.solids.get(Math.floor(x / GRID) * 65536 + Math.floor(z / GRID)) ?? []
  }
  inHole(x, z) {
    return this.holes.some((h) => inside(x, z, h))
  }
  /** Is y the bed of the sea (or a deep pool in the terrain) rather than the floor of a cellar? */
  underWater(x, z, y) {
    return y < -0.7 && !this.inHole(x, z) && y < this.heightAt(x, z) + 0.05
  }
  /** Highest walkable height at x,z not above `from`. */
  floor(x, z, from) {
    let best = this.inHole(x, z) ? -Infinity : this.heightAt(x, z)
    if (best > from) best = this.heightAt(x, z) - from < 1.2 ? best : -Infinity
    const ray = new THREE.Ray(), p = new THREE.Vector3()
    for (const m of this.meshes) {
      p.set(x, from, z).applyMatrix4(m.inverse)
      const b = m.box
      if (p.x < b.min.x || p.x > b.max.x || p.z < b.min.z || p.z > b.max.z) continue
      ray.origin.copy(p)
      ray.direction.set(0, -1, 0)
      const hit = m.bvh.raycastFirst(ray, THREE.DoubleSide, 0, 400)
      if (hit) best = Math.max(best, from - hit.distance)
    }
    for (const o of this.near(x, z)) {
      if (o.y1 > from || o.y1 < best) continue
      const dx = x - o.x, dz = z - o.z
      if (o.r !== undefined ? dx * dx + dz * dz < o.r * o.r : Math.abs(dx * o.c - dz * o.s) < o.a && Math.abs(dx * o.s + dz * o.c) < o.b) best = o.y1
    }
    return best
  }
  /** Pushes p (feet position) sideways out of anything solid between knee and head height. */
  resolve(p) {
    const lo = p.y + STEP + 0.02, hi = p.y + HEIGHT
    for (const o of this.near(p.x, p.z)) {
      if (o.y0 > hi || o.y1 < lo) continue
      const x = p.x - o.x, z = p.z - o.z
      if (o.r !== undefined) {
        const r = o.r + RADIUS, d = Math.hypot(x, z)
        if (d < r) {
          const k = r / Math.max(d, 1e-4)
          p.x = o.x + x * k
          p.z = o.z + z * k
        }
      } else {
        const q = x * o.c - z * o.s, w = x * o.s + z * o.c
        const dx = o.a + RADIUS - Math.abs(q), dz = o.b + RADIUS - Math.abs(w)
        if (dx <= 0 || dz <= 0) continue
        if (dx < dz) {
          const m = Math.sign(q || 1) * dx
          p.x += m * o.c
          p.z -= m * o.s
        } else {
          const m = Math.sign(w || 1) * dz
          p.x += m * o.s
          p.z += m * o.c
        }
      }
    }
    const seg = new THREE.Line3(), box = new THREE.Box3(), t = new THREE.Vector3(), c = new THREE.Vector3()
    for (const m of this.meshes) {
      c.copy(p).applyMatrix4(m.inverse)
      if (c.x < m.box.min.x - 1 || c.x > m.box.max.x + 1 || c.z < m.box.min.z - 1 || c.z > m.box.max.z + 1) continue
      seg.start.set(c.x, c.y + STEP + RADIUS, c.z)
      seg.end.set(c.x, c.y + HEIGHT - RADIUS, c.z)
      const x0 = c.x, z0 = c.z
      m.bvh.shapecast({
        intersectsBounds: (b) => {
          box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end).expandByScalar(RADIUS)
          return b.intersectsBox(box)
        },
        intersectsTriangle: (tri) => {
          const d = tri.closestPointToSegment(seg, t, c)
          if (d >= RADIUS) return false
          const dx = c.x - t.x, dz = c.z - t.z, h = Math.hypot(dx, dz)
          if (h < 1e-4) return false
          const push = Math.sqrt(Math.max(0, RADIUS * RADIUS - (d * d - h * h))) - h
          if (push <= 0) return false
          for (const e of [seg.start, seg.end]) {
            e.x += (dx / h) * push
            e.z += (dz / h) * push
          }
          return false
        },
      })
      if (seg.start.x !== x0 || seg.start.z !== z0) {
        t.set(seg.start.x, 0, seg.start.z).applyMatrix4(m.world)
        p.x = t.x
        p.z = t.z
      }
    }
  }
}
export const body = { RADIUS, STEP, HEIGHT }
