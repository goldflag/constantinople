// Where nothing grows: one bit per square metre for every monument, paved square, porticoed street and sunken floor.
// Streets and houses come from the ground map. world.built.near(x, z, margin) is true within `margin` metres of built ground.
import { storage, float, floor, uint, uvec2, step } from 'three/tsl'
import * as THREE from 'three/webgpu'
import { MAP } from './ground-kinds.js'

const N = MAP.size, PAVED = /forum|augustaion|milion|philadelphion|column-/
const DIRS = Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * 2 * Math.PI), Math.sin((i / 12) * 2 * Math.PI)])
const get = (url) => fetch(url).then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null)).catch(() => null)

export class Built {
  /** Porticoed streets and palace buildings are listed next to the modules that build them; the built app uses the copy made by tools/plants/scatter.mjs. */
  static async load(world) {
    const lists = await Promise.all(['forums', 'palace'].map((id) => get(world.base + `monuments/${id}/footprint.json`)))
    const rows = lists.every(Boolean) ? lists : [await get(world.base + 'tex/plants/built.json')]
    return new Built(world, rows.flatMap((r) => r?.occupied ?? []))
  }
  constructor({ sites, physics, ground, heights }, rows) {
    this.bits = new Uint32Array((N * N) / 32)
    this.ground = ground
    for (const s of sites) {
      if (s.footprint?.length > 2) this.fill(s.footprint)
      if (PAVED.test(s.id) && s.pad?.poly?.length > 2) this.fill(s.pad.poly)
    }
    for (const p of rows) this.fill(p)
    for (const h of physics.holes) this.fill(h)
    // Wherever one can stand on a model above the soil is built too: quays, galleries, steps outside a footprint.
    const t = performance.now()
    for (const m of physics.meshes) this.raised(m, heights)
    this.ms = performance.now() - t
  }
  /** Marks what a collider covers, where it lies above the terrain. */
  raised({ bvh, world }, heights) {
    const { position } = bvh.geometry.attributes, { array } = bvh.geometry.index, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
    for (let t = 0; t < array.length; t += 3) {
      a.fromBufferAttribute(position, array[t]).applyMatrix4(world)
      b.fromBufferAttribute(position, array[t + 1]).applyMatrix4(world).sub(a)
      c.fromBufferAttribute(position, array[t + 2]).applyMatrix4(world).sub(a)
      const n = Math.min(400, Math.ceil(Math.max(Math.hypot(b.x, b.z), Math.hypot(c.x, c.z), Math.hypot(b.x - c.x, b.z - c.z)) / 0.7) + 1)
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n - i; j++) {
          const u = i / n, v = j / n, x = a.x + b.x * u + c.x * v, z = a.z + b.z * u + c.z * v, p = Math.floor(x - MAP.x0), q = Math.floor(z - MAP.z0)
          if (p < 0 || q < 0 || p >= N || q >= N) continue
          const k = q * N + p
          if ((this.bits[k >>> 5] >>> (k & 31)) & 1) continue
          if (a.y + b.y * u + c.y * v > heights.at(x, z) + 0.12) this.bits[k >>> 5] |= 1 << (k & 31)
        }
    }
  }
  fill(poly) {
    let lo = 1e9, hi = -1e9
    for (const p of poly) (lo = Math.min(lo, p[1])), (hi = Math.max(hi, p[1]))
    for (let j = Math.max(0, Math.floor(lo - MAP.z0)); j <= Math.min(N - 1, Math.floor(hi - MAP.z0)); j++) {
      const z = MAP.z0 + j + 0.5, cuts = []
      for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) {
        const [a, b] = poly[i], [c, e] = poly[k]
        if (b > z !== e > z) cuts.push(((c - a) * (z - b)) / (e - b) + a)
      }
      cuts.sort((a, b) => a - b)
      for (let i = 0; i + 1 < cuts.length; i += 2)
        for (let q = Math.max(0, Math.floor(cuts[i] - MAP.x0)); q <= Math.min(N - 1, Math.floor(cuts[i + 1] - MAP.x0)); q++) { const k = j * N + q; this.bits[k >>> 5] |= 1 << (k & 31) }
    }
  }
  at(x, z) {
    const i = Math.floor(x - MAP.x0), j = Math.floor(z - MAP.z0)
    if (i < 0 || j < 0 || i >= N || j >= N) return false
    const k = j * N + i
    return ((this.bits[k >>> 5] >>> (k & 31)) & 1) === 1
  }
  near(x, z, margin = 1.5) {
    if (this.at(x, z)) return true
    margin += 0.7 // the map's own coarseness
    for (let r = margin; r > 0.4; r -= Math.max(1.4, margin / 4)) for (const [a, b] of DIRS) if (this.at(x + a * r, z + b * r)) return true
    return false
  }
  /** Metres inside a street, negative outside. */
  street(x, z) {
    return this.ground?.at(x, z).street ?? -10
  }
  house(x, z) {
    return this.ground?.at(x, z).kind === 'house'
  }
  /** Share of a crown of radius r that has room at x, z: 0 = no tree here, 1 = as large as it likes. */
  room(x, z, r) {
    if (this.street(x, z) > -0.4 || this.house(x, z)) return 0
    let k = 1
    for (; k >= 0.5; k -= 0.12) if (!this.near(x, z, r * k)) break
    if (k < 0.5) return 0
    // Twigs may hang over the eaves of a house, but not through its rooms.
    for (; k >= 0.45; k -= 0.1) if (!DIRS.some(([a, b]) => this.house(x + a * r * k * 0.8, z + b * r * k * 0.8))) return k
    return 0
  }
  /** The same bitmap for shaders: cell = vec2 position minus the map's corner. 1 = built. */
  node(cell) {
    this.buffer ??= storage(new THREE.StorageBufferAttribute(this.bits, 1), 'uint', this.bits.length).toReadOnly()
    const c = uvec2(floor(cell.clamp(0, N - 1))), k = c.y.mul(uint(N)).add(c.x), inside = step(0, cell.x).mul(step(0, cell.y)).mul(step(cell.x, N - 1)).mul(step(cell.y, N - 1))
    return float(this.buffer.element(k.shiftRight(uint(5))).shiftRight(k.bitAnd(uint(31))).bitAnd(uint(1))).mul(inside)
  }
}
