// The distant versions of all monuments in one mesh. Each is a few dozen triangles, but as separate meshes they cost
// hundreds of draw calls. Vertices stay on the GPU; when a part comes into range or leaves it, the index list is rewritten.
import * as THREE from 'three/webgpu'

export class FarParts {
  constructor() {
    this.list = []
    this.built = false
  }
  add({ geometry, world, name, shadow, box, near, far }) {
    this.list.push({ geometry, world: world.clone(), name, shadow, box, near, far, on: false, stand: 0 })
    return this.list.at(-1)
  }
  build(scene, shadowScene, { material, shadow }) {
    this.built = true
    if (!this.list.length) return
    let n = 0, t = 0
    for (const p of this.list) n += p.geometry.attributes.position.count, t += p.geometry.index.count
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), col = new Uint8Array(n * 4), v = new THREE.Vector3()
    let o = 0
    for (const p of this.list) {
      const { position, normal, uv: tex, color } = p.geometry.attributes, count = position.count
      for (let i = 0; i < count; i++) {
        v.fromArray(position.array, i * 3).applyMatrix4(p.world).toArray(pos, (o + i) * 3)
        // The fourth number of a normal is the material and must not change.
        v.set(normal.array[i * 4], normal.array[i * 4 + 1], normal.array[i * 4 + 2]).transformDirection(p.world)
        nor[(o + i) * 4] = Math.round(v.x * 127)
        nor[(o + i) * 4 + 1] = Math.round(v.y * 127)
        nor[(o + i) * 4 + 2] = Math.round(v.z * 127)
        nor[(o + i) * 4 + 3] = normal.array[i * 4 + 3]
      }
      uv.set(tex.array, o * 2)
      col.set(color.array, o * 4)
      p.index = Uint32Array.from(p.geometry.index.array, (i) => i + o)
      delete p.geometry
      o += count
    }
    const attributes = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), uv: new THREE.BufferAttribute(uv, 2), color: new THREE.BufferAttribute(col, 4, true) }
    const make = (scene, material, size) => {
      const g = new THREE.BufferGeometry()
      for (const [k, a] of Object.entries(attributes)) g.setAttribute(k, a)
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(size), 1).setUsage(THREE.DynamicDrawUsage))
      g.setDrawRange(0, 0)
      const mesh = new THREE.Mesh(g, material)
      mesh.name = 'far parts'
      mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.visible = false
      scene.add(mesh)
      return mesh
    }
    this.mesh = make(scene, material, t)
    this.shade = make(shadowScene, shadow, t)
  }
  write(mesh, parts) {
    const { index } = mesh.geometry
    let n = 0
    for (const p of parts) {
      index.array.set(p.index, n)
      n += p.index.length
    }
    mesh.visible = n > 0
    mesh.geometry.setDrawRange(0, n)
    index.clearUpdateRanges()
    index.addUpdateRange(0, n)
    index.needsUpdate = true
    return n / 3
  }
  /** Returns the number of triangles drawn. now: parts marked with it stand in for finer ones that are still on their way. */
  update(eye, detail, now = -1) {
    if (!this.mesh) return 0
    let changed = false
    for (const p of this.list) {
      const d = p.box.distanceToPoint(eye) / detail, on = p.stand === now || (d >= p.near && d < p.far)
      if (on !== p.on) (p.on = on), (changed = true)
    }
    if (changed) {
      const on = this.list.filter((p) => p.on)
      this.tris = this.write(this.mesh, on)
      this.write(this.shade, on.filter((p) => p.shadow))
    }
    return this.tris ?? 0
  }
}
