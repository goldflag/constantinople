// Every repeated object in the city: columns, houses, trees, props. Transforms sit in one GPU buffer that never changes.
// Each frame the CPU writes short lists of visible indices, one list per level of detail.
import * as THREE from 'three/webgpu'
import { attribute, mat3, normalize, positionGeometry, normalGeometry, storage, uint, vec3, vec4, dot } from 'three/tsl'

const CAPACITY = 640000, STRIDE = 16, CELL = 90
const data = new Float32Array(CAPACITY * STRIDE)
const attr = new THREE.StorageBufferAttribute(data, 4)
const buffer = storage(attr, 'vec4', CAPACITY * 4).toReadOnly()
let used = 0

/** Nodes for materials drawn through the instancer. */
export const instance = () => {
  const i = attribute('iid', 'uint').mul(uint(4))
  const a = buffer.element(i), b = buffer.element(i.add(1)), c = buffer.element(i.add(2)), extra = buffer.element(i.add(3))
  const p = vec4(positionGeometry, 1)
  const position = vec3(dot(a, p), dot(b, p), dot(c, p))
  const m = mat3(vec3(a.x, b.x, c.x), vec3(a.y, b.y, c.y), vec3(a.z, b.z, c.z))
  const s = vec3(dot(m.element(0), m.element(0)), dot(m.element(1), m.element(1)), dot(m.element(2), m.element(2)))
  const n = normalGeometry.xyz.div(s)
  const normal = normalize(vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n)))
  // Length of a piece that was stretched along x or z: how many metres one metre of its faces has become
  const stretch = normalGeometry.x.abs().greaterThan(0.6).select(s.z, s.x).sqrt()
  return { position, normal, tint: extra.xyz, seed: extra.w, origin: vec3(a.w, b.w, c.w), stretch }
}

const sphere = new THREE.Sphere(), frustum = new THREE.Frustum(), m4 = new THREE.Matrix4()

export class Instances {
  constructor(scene, shadowScene) {
    this.scene = scene
    this.shadowScene = shadowScene
    this.groups = []
    this.squares = new Map() // one entry per square of the map, shared by all groups: tested once per frame
  }
  /**
   * lods: [{ geometry, far }], matrices: Float32Array of 12 (rows of a 3×4 world matrix) per instance,
   * tints: Uint32Array or null. material / shadowMaterial built on instance(). shadow: LOD index for shadows or false.
   */
  add({ name, lods, matrices, tints, material, shadowMaterial, shadow = 1, far = 1e9 }) {
    const count = matrices.length / 12
    if (!count) return null
    if (used + count > CAPACITY) throw new Error(`Too many instances (${used + count}): raise CAPACITY in instances.js`)
    const box = new THREE.Box3()
    for (const l of lods) {
      if (!l.geometry.boundingBox) l.geometry.computeBoundingBox()
      box.union(l.geometry.boundingBox)
    }
    const local = box.getBoundingSphere(new THREE.Sphere())
    const cells = new Map(), first = used
    const bound = new Float32Array(count * 4)
    for (let k = 0; k < count; k++) {
      const m = matrices.subarray(k * 12, k * 12 + 12), o = (first + k) * STRIDE
      data.set(m, o)
      const t = tints ? tints[k] : 0xffffff
      const lin = (c) => ((c / 255) ** 2.2)
      data[o + 12] = lin((t >> 16) & 255)
      data[o + 13] = lin((t >> 8) & 255)
      data[o + 14] = lin(t & 255)
      data[o + 15] = ((k * 0.61803398875) % 1) * 0.999
      const c = local.center
      const s = Math.max(Math.hypot(m[0], m[4], m[8]), Math.hypot(m[1], m[5], m[9]), Math.hypot(m[2], m[6], m[10]))
      const x = m[0] * c.x + m[1] * c.y + m[2] * c.z + m[3], y = m[4] * c.x + m[5] * c.y + m[6] * c.z + m[7], z = m[8] * c.x + m[9] * c.y + m[10] * c.z + m[11]
      bound.set([x, y, z, local.radius * s], k * 4)
      const key = Math.floor(x / CELL) + ',' + Math.floor(z / CELL)
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key).push(k)
    }
    used += count
    attr.addUpdateRange(first * STRIDE, count * STRIDE)
    attr.needsUpdate = true
    const make = (lod, scene, mat) => {
      const g = new THREE.InstancedBufferGeometry(), fill = ({ index, attributes }) => {
        g.index = index
        for (const [n, a] of Object.entries(attributes)) g.setAttribute(n, a)
      }
      if (lod.geometry.pending) lod.geometry.then_.push(fill)
      else fill(lod.geometry)
      const list = new Uint32Array(count), iid = new THREE.InstancedBufferAttribute(list, 1)
      iid.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute('iid', iid)
      g.instanceCount = 0
      const mesh = new THREE.Mesh(g, mat)
      mesh.name = name
      mesh.frustumCulled = false
      mesh.matrixAutoUpdate = false
      mesh.visible = false
      scene.add(mesh)
      return { mesh, g, list, iid, n: 0, from: 0, tris: lod.geometry.tris ?? lod.geometry.index.count / 3 }
    }
    const group = {
      name, first, bound, far,
      reach: lods.map((l) => l.far),
      cells: [...cells].map(([key, ids]) => {
        const s = new THREE.Box3(), p = new THREE.Vector3()
        let r = 0
        for (const k of ids) {
          s.expandByPoint(p.fromArray(bound, k * 4))
          r = Math.max(r, bound[k * 4 + 3])
        }
        s.getBoundingSphere(sphere)
        const box = s.clone().expandByScalar(r)
        let square = this.squares.get(key)
        if (!square) this.squares.set(key, (square = { box: new THREE.Box3(), seen: true }))
        square.box.union(box)
        return { ids: Uint32Array.from(ids), center: sphere.center.clone(), radius: sphere.radius + r, box, square }
      }),
      main: lods.map((l) => make(l, this.scene, material)),
      show: null, // what is drawn for each level of detail: the level itself, or another while it is still on its way
      casters: [], // the same for shadows, made when they are first needed
      // Level of detail for each shadow level, false for none
      shade: (Array.isArray(shadow) ? shadow : [shadow]).map((k) => (k === false ? false : Math.min(k, lods.length - 1))),
      cast: (k) => (group.casters[k] ??= make(lods[k], this.shadowScene, shadowMaterial)),
    }
    // The nearest coarser level that is there, or else a finer one
    const stand = (k) => {
      let i = k
      while (i < lods.length && lods[i].geometry.pending) i++
      if (i === lods.length) for (i = k; i >= 0 && lods[i].geometry.pending; ) i--
      return i
    }
    const choose = () => {
      group.show = lods.map((_, k) => group.main[stand(k)] ?? null)
      group.stand = lods.map((_, k) => stand(k))
    }
    choose()
    for (const l of lods)
      if (l.geometry.pending) {
        l.geometry.then_.push(choose)
        for (const c of group.cells) l.geometry.pending.places.push({ box: c.box, far: Math.min(l.far, far) })
      }
    this.groups.push(group)
    return group
  }
  finish(l) {
    l.g.instanceCount = l.n
    l.mesh.visible = l.n > 0
    // Only the part of the list that differs from the last frame goes to the GPU.
    if (l.from >= l.n) return
    l.iid.clearUpdateRanges()
    l.iid.addUpdateRange(l.from, l.n - l.from)
    l.iid.needsUpdate = true
  }
  update(camera, detail = 1, occlusion = null) {
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    const { x, y, z } = camera.position
    let tris = 0
    for (const q of this.squares.values()) q.seen = frustum.intersectsBox(q.box) && !occlusion?.box(q.box)
    for (const g of this.groups) {
      for (const l of g.main) (l.n = 0), (l.from = 1e9)
      const { bound, first, reach, main, show } = g, last = reach.length - 1
      for (const c of g.cells) {
        if (!c.square.seen) continue
        const away = c.center.distanceTo(camera.position), from = (away - c.radius) / detail, to = (away + c.radius) / detail
        if (from > g.far) continue
        if (!frustum.intersectsSphere(sphere.set(c.center, c.radius))) continue
        // Far away a whole cell shares one level of detail, and nothing hides single objects: no need to look at each of them.
        if (from > 900 && to < g.far) {
          let i = 0
          while (i < last && from >= reach[i]) i++
          if (i > 0 && to < reach[i]) {
            const l = show[i]
            if (!l) continue
            for (const k of c.ids) {
              if (l.list[l.n] !== first + k) {
                l.list[l.n] = first + k
                if (l.from > l.n) l.from = l.n
              }
              l.n++
            }
            continue
          }
        }
        // A tighter look pays only for a good handful of objects.
        if (c.ids.length > 6 && occlusion?.box(c.box)) {
          occlusion.hiddenInstances += c.ids.length
          continue
        }
        for (const k of c.ids) {
          const o = k * 4, dx = bound[o] - x, dy = bound[o + 1] - y, dz = bound[o + 2] - z, r = bound[o + 3]
          const d = Math.max(0, Math.sqrt(dx * dx + dy * dy + dz * dz) - r) / detail
          if (d > g.far) continue
          let i = 0
          while (i < last && d >= reach[i]) i++
          if (d >= reach[i] || !show[i]) continue
          if (i === 0) {
            sphere.center.set(bound[o], bound[o + 1], bound[o + 2])
            sphere.radius = r
            if (!frustum.intersectsSphere(sphere)) continue
          }
          if (occlusion && d > 6 && d < 900 && occlusion.sphere(bound[o], bound[o + 1], bound[o + 2], r)) {
            occlusion.hiddenInstances++
            continue
          }
          const l = show[i]
          if (l.list[l.n] !== first + k) {
            l.list[l.n] = first + k
            if (l.from > l.n) l.from = l.n
          }
          l.n++
        }
      }
      for (const l of main) {
        this.finish(l)
        tris += l.n * l.tris
      }
    }
    return tris
  }
  shadows(level, camera, eye, radius) {
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    for (const g of this.groups) {
      for (const o of g.casters) if (o) o.mesh.visible = false
      const want = g.shade[Math.min(level, g.shade.length - 1)], k = want === false ? -1 : g.stand[want]
      if (k < 0) continue
      const l = g.cast(k)
      l.n = l.from = 0
      for (const c of g.cells) {
        // Skip things too small to matter at this level's resolution, and those past their drawing distance.
        if (c.center.distanceTo(eye) - c.radius > g.far) continue
        if (!frustum.intersectsSphere(sphere.set(c.center, c.radius))) continue
        for (const k of c.ids) if (g.bound[k * 4 + 3] > radius * 0.0012) l.list[l.n++] = g.first + k
      }
      this.finish(l)
    }
  }
}
