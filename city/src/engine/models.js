// Loads monuments/*.bin (see kit/model.js) and puts their parts, prototypes and colliders into the world.
import * as THREE from 'three/webgpu'
import { archMaterial } from './archmat.js'
import { FarParts } from './farparts.js'

export function parse(buffer) {
  const n = new DataView(buffer).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)))
  const base = 4 + n
  const geometry = (m) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buffer, base + m.pos, m.n * 3), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buffer, base + m.nor, m.n * 4), 4, true))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buffer, base + m.uv, m.n * 2), 2))
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(buffer, base + m.col, m.n * 4), 4, true))
    g.setIndex(new THREE.BufferAttribute(m.wide ? new Uint32Array(buffer, base + m.idx, m.tris * 3) : new Uint16Array(buffer, base + m.idx, m.tris * 3), 1))
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...m.min), new THREE.Vector3(...m.max))
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere())
    return g
  }
  return { head, base, buffer, geometry }
}

export class Models {
  constructor({ scene, shadowScene, instances, physics, sky = null }) {
    Object.assign(this, { scene, shadowScene, instances, physics, sky })
    this.parts = []
    this.far = new FarParts()
    this.loaded = new Map()
    this.common = { parts: archMaterial({ sky }), instanced: archMaterial({ sky, instanced: true }) }
  }
  /** site: { x, y, z, yaw }. materials: optional { parts, instanced } with baked light. */
  async add(url, site, materials = this.common) {
    const r = await fetch(url)
    if (!r.ok) throw new Error(url + ' ' + r.status)
    const file = parse(await r.arrayBuffer()), { head } = file
    const world = new THREE.Matrix4().makeRotationY(site.yaw).setPosition(site.x, site.y, site.z)
    for (const p of head.parts) {
      const g = file.geometry(p.mesh)
      if (p.near >= 100 && !this.far.built) {
        this.far.add({ geometry: g, world, name: head.id + ':' + p.name, shadow: p.shadow, box: g.boundingBox.clone().applyMatrix4(world), near: p.near, far: p.far })
        continue
      }
      const mesh = new THREE.Mesh(g, materials.parts.material)
      const put = (m, scene) => {
        m.name = head.id + ':' + p.name
        m.matrixAutoUpdate = false
        m.matrixWorldAutoUpdate = false
        m.matrix.copy(world)
        m.matrixWorld.copy(world)
        m.visible = false
        scene.add(m)
        return m
      }
      put(mesh, this.scene)
      const box = g.boundingBox.clone().applyMatrix4(world)
      this.parts.push({ mesh, shade: p.shadow ? put(new THREE.Mesh(g, materials.parts.shadow), this.shadowScene) : null, box, near: p.near, far: p.far })
    }
    const w = world.elements
    const place = (m, o, out) => {
      // world (rigid, column-major) × instance (row-major 3×4)
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 4; j++) out[o + i * 4 + j] = w[i] * m[j] + w[4 + i] * m[4 + j] + w[8 + i] * m[8 + j] + (j === 3 ? w[12 + i] : 0)
    }
    for (const p of head.protos) {
      const src = new Float32Array(file.buffer, file.base + p.instances, p.count * 13)
      const matrices = new Float32Array(p.count * 12), tints = new Uint32Array(p.count)
      for (let k = 0; k < p.count; k++) {
        place(src.subarray(k * 13, k * 13 + 12), k * 12, matrices)
        tints[k] = src[k * 13 + 12]
      }
      const lods = p.lods.map((l) => ({ far: l.far, geometry: file.geometry(l.mesh) }))
      this.instances.add({ name: head.id + ':' + p.name, lods, matrices, tints, material: materials.instanced.material, shadowMaterial: materials.instanced.shadow, shadow: p.shadow, far: p.interior ? 130 : 1e9 })
      if (p.solid) this.physics.addInstances(lods[0].geometry.boundingBox, matrices, p.solid, p.solidScale)
    }
    if (head.collider) {
      const c = head.collider
      this.physics.addMesh(new Float32Array(file.buffer, file.base + c.pos, c.n * 3), new Uint32Array(file.buffer, file.base + c.idx, c.tris * 3), world, head.id)
    }
    const at = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(world)
    const flat = (poly) => poly.map(([x, z]) => at(x, 0, z)).map((v) => [v.x, v.z])
    const info = {
      id: head.id, site, world, lamps: head.lamps, volumes: head.volumes,
      holes: head.holes.map(flat),
      extra: head.extra ?? {}, // see m.extra() in kit/model.js
      stops: head.stops.map((s) => ({ ...s, at: at(s.x, s.y, s.z), heading: s.yaw - site.yaw })),
      zones: head.zones.map((z) => ({ title: z.title, poly: flat(z.poly), y0: z.y0 + site.y, y1: z.y1 + site.y })),
    }
    this.loaded.set(head.id, info)
    return info
  }
  /** Take away the parts whose names start with `name` ("model:part"). */
  drop(name) {
    this.parts = this.parts.filter((p) => {
      if (!p.mesh.name.startsWith(name)) return true
      p.mesh.removeFromParent()
      p.shade?.removeFromParent()
      return false
    })
  }
  /** Call once when all models are loaded. */
  merge() {
    this.far.build(this.scene, this.shadowScene, this.common.parts)
  }
  update(eye, detail = 1, occlusion = null) {
    let tris = this.far.update(eye, detail)
    for (const p of this.parts) {
      const d = p.box.distanceToPoint(eye) / detail
      const on = d >= p.near && d < p.far
      const hidden = on && d > 3 && occlusion?.box(p.box)
      p.mesh.visible = on && !hidden
      if (p.shade) p.shade.visible = on
      if (hidden) occlusion.hiddenParts++
      else if (on) tris += p.mesh.geometry.index.count / 3
    }
    return tris
  }
}
