// Trees, bushes, vines and crops. Meshes and pictures come from tools/plants/build.mjs, tree positions from public/data/plots.*
// (inside the city's surroundings) and public/tex/plants/wild.bin (woods and far shores, tools/plants/scatter.mjs).
//
// Close plants are meshes in up to three levels of detail that dissolve into each other, everything farther away is one
// upright card per plant with a picture taken from the nearest of 8 × 2 directions. Both read the same instance buffer.
// Woods are clumps of 7–9 trees on one card. Within CLUMP metres their trees (plants.json → species.wood[…].trees, the very ones
// in the picture) are planted one by one and the card dissolves into them.
// Other modules: world.plants.add([{ kind, x, y, z, yaw, scale }]) before the first frame. Kinds: see plants.json → species.
import * as THREE from 'three/webgpu'
import {
  Discard, Fn, If, asin, atan, attribute, cameraPosition, cos, cross, dFdx, dFdy, dot, float, floor, fract, int, length, max, min, mix, normalize,
  positionGeometry, positionWorld, sin, smoothstep, sqrt, step, storage, texture, uint, uniform, uniformArray, vec2, vec3, vec4,
} from 'three/tsl'
import { SHADOW_BIAS, bump, lit, motion, noise, restlessOut, u, shared } from '../engine/shading.js'
import { noiseMap, velocityOut } from '../engine/archmat.js'
import { groveMap } from './ground.js'
import { waving } from './grass.js'
import { stamp } from './stamp.js'
import { LEISURE, json, picture, read, streamed } from '../engine/files.js'

const CELL = 64, TILE = 2048, SPAN = 16384, MIN = -8192, DYNAMIC = 64000, BLOCK = 64, OVERLAP = 0.16, CLUMP = 128
const { PI } = Math

/** Names used by m.extra('trees', …) in the monuments. */
const ALIAS = { laurel: 'bay', plum: 'fruit', apple: 'fruit', pine: 'stonepine', aleppo: 'pine' }
const hash = (a, b, c = 0) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Array texture from sheets, one sheet per mip level. The first `later` levels come afterwards, with sharpen(); until then they are blown up from the next one. */
async function loadSheets(renderer, name, info, srgb, later = 0) {
  const { size, cols, layers, levels } = info
  const rt = new THREE.RenderTarget(size, size, { depth: layers, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
  const t = rt.texture
  t.isArrayTexture = true
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  renderer.initRenderTarget(rt)
  const gpu = renderer.backend.get(t).texture, { queue } = renderer.backend.device
  const put = async (l, from = l, rank = 0) => {
    const s = size >> l, options = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, b = await picture(`tex/plants/${name}${from}.webp`, rank)
    const source = await createImageBitmap(b, from === l ? options : { ...options, resizeWidth: cols * s, resizeHeight: Math.ceil(layers / cols) * s })
    for (let k = 0; k < layers; k++)
      queue.copyExternalImageToTexture({ source, origin: { x: (k % cols) * s, y: Math.floor(k / cols) * s } }, { texture: gpu, mipLevel: l, origin: { x: 0, y: 0, z: k }, premultipliedAlpha: false }, [s, s])
    source.close()
  }
  await Promise.all(Array.from({ length: levels }, (_, l) => put(l, Math.max(l, later))))
  // From coarse to fine; one that fails stays as it is
  if (later) sharpeners.push(async () => { for (let l = later - 1; l >= 0; l--) await put(l, l, LEISURE + 0.1).catch((e) => console.warn('Later: ' + e.message)) })
  return texture(t)
}
const sharpeners = []
/** The sharp pictures of leaves and distant trees, for the streamed city. */
export const sharpenPlants = () => sharpeners.splice(0).forEach((f) => f())

export class Plants {
  static async load(world, report = () => {}) {
    // Meshes and their index must come from the same build. While the plants are being rebuilt they may not: wait, or do without.
    let head, raw
    for (let tries = 0; ; tries++) {
      ;[head, raw] = await Promise.all([json('tex/plants/plants.json'), read('tex/plants/plants.bin')]).catch(() => [])
      if (raw && head.stamp === stamp(raw)) break
      if (tries === 4) throw new Error('plants.json and plants.bin do not belong together; run node tools/plants/build.mjs')
      await new Promise((ok) => setTimeout(ok, 1500))
    }
    const [twigA, twigN, farA, farN, plots, points, wild] = await Promise.all([
      loadSheets(world.renderer, 'twig_a', head.twig, true, streamed() ? 1 : 0), loadSheets(world.renderer, 'twig_n', head.twig, false, streamed() ? 1 : 0),
      loadSheets(world.renderer, 'far_a', head.far, true, streamed() ? 2 : 0), loadSheets(world.renderer, 'far_n', head.far, false, streamed() ? 2 : 0),
      world.query.has('basin') ? null : json('data/plots.json').catch(() => null),
      world.query.has('basin') ? null : read('data/plots.bin').catch(() => null),
      world.query.has('basin') ? null : read('tex/plants/wild.bin').catch(() => null),
    ])
    report('Plants', 0.6)
    return new Plants(world, { head, raw, maps: { twigA, twigN, farA, farN }, plots, points, wild })
  }

  constructor(world, { head, raw, maps, plots, points, wild }) {
    Object.assign(this, { world, head, maps, plots, extra: [], stats: {} })
    this.variants = []
    this.kinds = {}
    for (const [name, list] of Object.entries(head.species))
      this.kinds[name] = list.map((v) => {
        const lods = v.lods.map((l) => {
          const a = (T, at, n) => new T(raw, at, n)
          return { far: l.far, tris: l.tris, attributes: {
            position: new THREE.BufferAttribute(a(Int16Array, l.pos, l.n * 4), 4, true), crown: new THREE.BufferAttribute(a(Int8Array, l.nor, l.n * 4), 4, true),
            twig: new THREE.BufferAttribute(a(Uint16Array, l.uv, l.n * 2), 2, true), ext: new THREE.BufferAttribute(a(Uint8Array, l.ext, l.n * 4), 4, true),
          }, index: new THREE.BufferAttribute(l.wide ? a(Uint32Array, l.idx, l.tris * 3) : a(Uint16Array, l.idx, l.tris * 3), 1) }
        })
        const r = Math.max(v.r, v.h / 2)
        this.variants.push({ id: this.variants.length, name, h: v.h, r, trunk: v.trunk, flat: v.flat ?? -1, lods, trees: v.trees, far: v.trees ? CLUMP : (lods.at(-1)?.far ?? 0) })
        return this.variants.at(-1)
      })
    this.points = points && new Float32Array(points)
    this.wild = wild && new Float32Array(wild)
    this.frustum = new THREE.Frustum()
    this.m4 = new THREE.Matrix4()
    this.box = new THREE.Box3()
    this.sphere = new THREE.Sphere()
    this.time = shared(uniform(0))
    this.before = shared(uniform(0))
  }
  add(list) {
    this.extra.push(...list)
  }

  /** Collects all plants, sorts them into cells and builds the meshes. Call once, after others had their say. */
  start() {
    const { world, plots } = this, { heights, physics, built } = world, items = []
    this.views = [...world.models.loaded.values()].flatMap((m) => m.stops.map((s) => [s.at.x, s.at.z, Math.sin(s.heading), -Math.cos(s.heading)]))
    let dropped = 0
    const put = (kind, x, y, z, yaw, s, solid) => {
      const v = this.kinds[kind]
      if (!v) return
      const h = hash(x * 16, z * 16, 3)
      items.push({ x, y, z, yaw, s, v: v[Math.min(v.length - 1, Math.floor(h * v.length))], solid, cell: Math.floor((z - MIN) / CELL) * (SPAN / CELL) + Math.floor((x - MIN) / CELL) })
    }
    const ground = (x, z) => heights.at(x, z) - 0.04
    if (plots && this.points)
      for (const p of plots.points)
        for (let k = p.first; k < p.first + p.count; k++) {
          const o = k * 4, x = this.points[o], z = this.points[o + 1], q = hash(x * 8, z * 8, 9)
          let kind = p.kind
          // The city's planners know six kinds of tree; neighbours of the same family bring variety.
          if (kind === 'fruit' && q < 0.24) kind = 'pomegranate'
          else if (kind === 'pine' && q < 0.4) kind = 'stonepine'
          else if (kind === 'fig' && q < 0.22) kind = 'bay'
          else if (kind === 'plane' && q < 0.3) kind = 'oak'
          else if (kind === 'plane' && q < 0.45) kind = 'poplar'
          // Crowns stay clear of monuments, trunks out of streets, and trees next to a house are smaller.
          const s = this.points[o + 2] || 1, fit = built.room(x, z, this.kinds[kind][0].r * s)
          if (fit < 0.5 || this.hides(x, z, 9)) { dropped++; continue }
          put(kind, x, ground(x, z), z, this.points[o + 3], s * fit, true)
        }
    for (const [x0, z0, x1, z1] of plots?.hedges ?? []) {
      const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 1.9)), yaw = -Math.atan2(z1 - z0, x1 - x0)
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (built.near(x, z, 1.5) || built.street(x, z) > -0.4) { dropped++; continue } put('hedge', x, ground(x, z), z, yaw + (hash(x * 9, z * 9) < 0.5 ? PI : 0), 1) }
    }
    if (this.wild) {
      const names = this.head.wild ?? ['wood', 'pinewood', 'oak', 'pine', 'stonepine', 'cypress', 'plane', 'poplar', 'olive', 'bush', 'bramble', 'reeds', 'broom', 'bay']
      for (let o = 0; o + 4 < this.wild.length; o += 5) { const [x, z, s, yaw, k] = this.wild.subarray(o, o + 5); if (built.near(x, z, (this.kinds[names[k]]?.[0].r ?? 1) * s) || built.street(x, z) > -1.5 || this.hides(x, z, 9)) { dropped++; continue } put(names[k], x, ground(x, z), z, yaw, s) }
    }
    // Trees and garden plants that the builders of a monument asked for, in its own frame: [[kind, x, z, height, y?, yaw?]…]
    for (const m of world.models.loaded.values())
      for (const [name, lx, lz, h, ly, turn] of m.extra?.trees ?? []) {
        const kind = ALIAS[name] ?? name, list = this.kinds[kind], p = new THREE.Vector3(lx, ly ?? 0, lz).applyMatrix4(m.world)
        if (!list) { console.warn('Unknown tree ' + name + ' in ' + m.id); continue }
        const q = hash(p.x * 16, p.z * 16, 3), v = list[Math.min(list.length - 1, Math.floor(q * list.length))]
        put(kind, p.x, ly === undefined ? physics.floor(p.x, p.z, heights.at(p.x, p.z) + 6) - 0.04 : p.y, p.z, turn === undefined ? q * 6.28 : turn + m.site.yaw, h ? h / v.h : 0.9 + q * 0.2, true)
      }
    this.stats.dropped = dropped
    for (const e of this.extra) put(e.kind, e.x, e.y ?? ground(e.x, e.z), e.z, e.yaw ?? 0, e.scale ?? 1, e.solid)
    items.sort((a, b) => a.cell - b.cell)
    const n = (this.count = items.length), cap = n + DYNAMIC, grid = SPAN / CELL
    if (cap > 524287) throw new Error('Too many plants: ' + n)
    this.data = new Float32Array(cap * 8)
    this.kind = new Uint16Array(cap)
    this.cells = new Uint32Array(grid * grid + 1)
    const tiles = new Map()
    items.forEach((q, i) => {
      this.write(i, q.x, q.y, q.z, q.yaw, q.s, q.v, hash(q.x * 32, q.z * 32, 5), q.v.trees ? slope(heights, q.x, q.z) : 0)
      this.cells[q.cell + 1]++
      const key = Math.floor((q.z - MIN) / TILE) * 64 + Math.floor((q.x - MIN) / TILE)
      if (q.v.flat >= 0) {
        if (!tiles.has(key)) tiles.set(key, [])
        tiles.get(key).push(i)
      }
      if (q.solid && q.v.trunk) physics.addSolid({ x: q.x, z: q.z, y0: q.y - 1, y1: q.y + q.v.h * q.s * 0.3, r: Math.max(0.09, q.v.trunk * q.s * 1.05) })
    })
    for (let c = 0; c < grid * grid; c++) this.cells[c + 1] += this.cells[c]
    this.floor(items)
    this.attr = new THREE.StorageBufferAttribute(this.data, 4)
    this.items = storage(this.attr, 'vec4', cap * 2).toReadOnly()
    this.free = Array.from({ length: DYNAMIC / BLOCK | 0 }, (_, i) => n + i * BLOCK).reverse()
    this.patches = new Map()
    this.build(tiles)
    this.prepareAreas()
  }
  /** Tells ground.js and grass.js how much of the ground lies under trees. */
  floor(items) {
    const { x0, z0, size, cell } = this.world.heights, n = 2048, d = (size * cell) / n, sum = new Float32Array(n * n), bytes = new Uint8Array(n * n)
    for (const { x, z, s, v } of items) {
      if (v.trunk < 0.06 && !v.trees) continue
      const r = v.r * s * 0.95, share = Math.min(1, (PI * r * r) / (d * d)), a = (x - x0) / d - 0.5, b = (z - z0) / d - 0.5, i = Math.floor(a), j = Math.floor(b), u = a - i, w = b - j, k = r / d > 1 ? 1 : 0
      for (let q = -k; q <= k + 1; q++) for (let p = -k; p <= k + 1; p++) {
        if (i + p < 0 || j + q < 0 || i + p >= n || j + q >= n) continue
        const m = k ? Math.max(0, Math.min(1, r / d + 0.5 - Math.hypot(p - u, q - w))) : (p ? u : 1 - u) * (q ? w : 1 - w) * share
        sum[(j + q) * n + i + p] += m
      }
    }
    for (let k = 0; k < n * n; k++) bytes[k] = 255 * Math.min(1, sum[k])
    const t = new THREE.DataTexture(bytes, n, n, THREE.RedFormat)
    t.minFilter = t.magFilter = THREE.LinearFilter
    t.needsUpdate = true
    groveMap.value = t
  }
  /** extra: for a clump the slope of the ground beneath it, for a tree 1 if it stands in a wood. */
  write(i, x, y, z, yaw, s, v, seed, extra = 0) {
    this.data.set([x, y, z, yaw, s, seed, v.id, extra], i * 8)
    this.kind[i] = v.id
  }

  // ---------------------------------------------------------------- drawing

  build(tiles) {
    const { variants, world, head } = this, { scene, shadows } = world
    const near = this.nearMaterials(), flat = this.flatMaterials()
    const quad = { position: new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3), index: new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1) }
    const make = (attributes, index, list, material, parent, order, tris) => {
      const g = new THREE.InstancedBufferGeometry()
      for (const [k, a] of Object.entries(attributes)) g.setAttribute(k, a)
      g.setIndex(index)
      const iid = new THREE.InstancedBufferAttribute(list, 1)
      g.setAttribute('iid', iid)
      g.instanceCount = 0
      const mesh = new THREE.Mesh(g, material)
      mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.visible = false
      mesh.renderOrder = order
      parent.add(mesh)
      return { mesh, g, list, iid, n: 0, tris }
    }
    /** Lists that are rewritten while the eye moves, enlarged when they run full. */
    this.dynamic = (attributes, index, material, parent, order, tris, size = 256) => {
      const l = make(attributes, index, new Uint32Array(size), material, parent, order, tris)
      l.iid.setUsage(THREE.DynamicDrawUsage)
      l.push = (id) => {
        if (l.n === l.list.length) {
          const bigger = new Uint32Array(l.list.length * 2)
          bigger.set(l.list)
          l.list = bigger
          const g = new THREE.InstancedBufferGeometry()
          for (const [k, a] of Object.entries(l.g.attributes)) if (k !== 'iid') g.setAttribute(k, a)
          g.setIndex(l.g.index)
          l.iid = new THREE.InstancedBufferAttribute(bigger, 1)
          l.iid.setUsage(THREE.DynamicDrawUsage)
          g.setAttribute('iid', l.iid)
          l.g = l.mesh.geometry = g
        }
        l.list[l.n++] = id
      }
      l.finish = () => {
        l.g.instanceCount = l.n
        l.mesh.visible = l.n > 0
        if (!l.n) return
        l.iid.clearUpdateRanges()
        l.iid.addUpdateRange(0, l.n)
        l.iid.needsUpdate = true
      }
      return l
    }
    for (const v of variants) {
      v.lists = v.lods.map((l, i) => this.dynamic({ ...l.attributes }, l.index, near.material, scene, 1 + i, l.tris))
      v.shadow = v.lods.slice(0, v.trunk > 0.06 ? 3 : 2).map((l) => this.dynamic({ ...l.attributes }, l.index, near.shadow, shadows.scene, 0, l.tris))
    }
    this.flatList = this.dynamic({ position: quad.position }, quad.index, flat.material, scene, 5, 2, 4096)
    this.tiles = [...tiles].map(([key, ids]) => {
      ids.sort((a, b) => this.data[a * 8 + 5] - this.data[b * 8 + 5])
      const list = Uint32Array.from(ids), box = new THREE.Box3()
      let tall = 0
      for (const i of list) {
        const o = i * 8, r = variants[this.kind[i]].r * this.data[o + 4]
        box.min.min(new THREE.Vector3(this.data[o] - r, this.data[o + 1], this.data[o + 2] - r))
        box.max.max(new THREE.Vector3(this.data[o] + r, this.data[o + 1] + 2 * r, this.data[o + 2] + r))
        tall = Math.max(tall, r)
      }
      return { key, box, tall, main: make({ position: quad.position }, quad.index, list, flat.material, scene, 5, 2), cast: make({ position: quad.position }, quad.index, list, flat.shadow, shadows.scene, 0, 2) }
    })
    shadows.before.push((level, cam, eye) => this.shadows(level, cam, eye))
  }

  /** Reads one plant from the buffer. */
  item() {
    const code = attribute('iid', 'uint'), i = code.bitAnd(uint(0x7ffff)).mul(uint(2)), a = this.items.element(i).toVar(), b = this.items.element(i.add(uint(1))).toVar(), f = code.shiftRight(uint(19))
    return { pos: a.xyz, yaw: a.w, scale: b.x, seed: b.y, variant: int(b.z), extra: b.w, fade: float(f.bitAnd(uint(4095))).div(4095), arrives: float(f.shiftRight(uint(12))) }
  }
  /** Leaves of one tree share a tone, no two trees quite the same one. */
  tone(seed) {
    const a = fract(seed.mul(7.13)), b = fract(seed.mul(17.7)), dry = smoothstep(0.9, 1, fract(seed.mul(29.3)))
    return mix(vec3(0.8, 0.82, 0.84), vec3(1.14, 1.04, 0.98), a).mul(b.mul(0.3).add(0.82)).mul(mix(vec3(1), vec3(1.25, 1.04, 0.75), dry))
  }

  /** Colour of leaves out of the picture: a little greyer and more olive than the scans, each leaf (own: noise 0..1, twice) with a tone of its own; light that has already passed through others is greener and warmer. */
  leaf(rgb, tone, own, shade) {
    const c = mix(vec3(rgb.dot(vec3(0.3, 0.55, 0.15))), rgb, 0.84).mul(vec3(1.02, 0.95, 0.96))
    return c.mul(tone).mul(own.x.mul(0.7).add(0.65)).mul(mix(vec3(0.94, 1.02, 0.94), vec3(1.1, 0.99, 0.9), own.y)).mul(mix(vec3(0.94, 1.04, 0.8), vec3(1), shade))
  }
  /** Leaves light each other: what the sunny side of a crown sends into its shade. */
  glow(albedo, shade) { return albedo.mul(u.sunColor).mul(vec3(0.03, 0.036, 0.014)).mul(shade.mul(0.8).add(0.2)) }

  nearMaterials() {
    const { twigA, twigN } = this.maps, bark = this.head.firstBark
    const breeze = (p, q, t) => {
      // Gusts roll over the land from the north-east, as the waves do; trunks lean, branches rock, leaves tremble.
      const { pos, s, flutter, phase } = q, along = pos.z.mul(0.78).sub(pos.x.mul(0.62))
      const gust = sin(t.mul(0.55).sub(along.mul(0.035))).mul(0.5).add(sin(t.mul(0.21).sub(along.mul(0.011)).add(1.7)).mul(0.5)).add(1.15)
      const lean = s.mul(gust).mul(sin(t.mul(1.25).add(pos.x.mul(0.31)).add(pos.z.mul(0.23))).mul(0.35).add(0.65)).mul(0.08)
      const w = phase.mul(6.283), rock = s.mul(gust).mul(0.028), f = flutter.mul(gust).mul(0.005)
      return vec3(
        lean.mul(-0.62).add(sin(t.mul(2.1).add(w).add(p.y)).mul(rock)).add(sin(t.mul(7.3).add(w.mul(5)).add(p.z.mul(9))).mul(f)),
        sin(t.mul(2.6).add(w.mul(3))).mul(rock).mul(0.7).add(sin(t.mul(8.9).add(w.mul(7)).add(p.x.mul(8))).mul(f)),
        lean.mul(0.78).add(cos(t.mul(1.8).add(w.mul(2)).add(p.y)).mul(rock)).add(cos(t.mul(6.7).add(w.mul(4)).add(p.y.mul(7))).mul(f)),
      )
    }
    const shape = () => {
      const q = this.item(), c = cos(q.yaw), s = sin(q.yaw), g = attribute('position', 'vec4'), e = attribute('ext', 'vec4').mul(255)
      const turn = (v) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)))
      const p = turn(g.xyz.mul(q.scale.mul(32))).add(q.pos)
      const w = { pos: q.pos, s: e.y.div(255).mul(q.scale), flutter: e.z.div(255), phase: fract(e.w.div(255).add(q.seed.mul(3.7))) }
      return { q, p, turn, e, w }
    }
    const material = new THREE.NodeMaterial(), shadow = new THREE.NodeMaterial()
    for (const m of [material, shadow]) (m.lights = m.fog = false), (m.side = THREE.DoubleSide)
    const A = shape(), now = breeze(A.p, A.w, this.time), then = breeze(A.p, A.w, this.before)
    material.positionNode = A.p.add(now)
    const back = then.sub(now).toVarying('vBack'), crownV = A.turn(attribute('crown', 'vec4').xyz).toVarying('vCrown'), shadeV = attribute('crown', 'vec4').w.mul(sheltered(A.q.extra, attribute('position', 'vec4').y.mul(32).mul(A.q.scale))).toVarying('vShade')
    const uvV = attribute('twig', 'vec2').mul(32).toVarying('vTwig'), layerV = A.e.x.toVarying('vLayer'), toneV = this.tone(A.q.seed).toVarying('vTone'), fadeV = vec2(A.q.fade, A.q.arrives).toVarying('vFade')
    layerV.setInterpolation?.('flat')
    material.colorNode = Fn(() => {
      const p = positionWorld, layer = int(layerV.add(0.5)).toVar(), wood = layer.greaterThanEqual(int(bark)).toVar(), at = vec2(uvV.x, uvV.y.oneMinus())
      const n1 = noise(3).toVar(), n2 = noise(29)
      Discard(fadeV.x.greaterThan(0).and(fadeV.y.greaterThan(0.5).select(n2.greaterThan(fadeV.x), n2.lessThan(fadeV.x))))
      const a = twigA.sample(at).depth(layer).toVar(), b = twigN.sample(at).depth(layer).toVar()
      Discard(a.a.lessThan(n1.sub(0.5).mul(0.5).add(0.5)))
      const crown = normalize(crownV).toVar(), v = normalize(cameraPosition.sub(p)), face = normalize(cross(dFdx(p), dFdy(p))).toVar()
      face.mulAssign(dot(face, v).lessThan(0).select(float(-1), float(1)))
      const geo = wood.select(crown, face).toVar(), bent = bump(geo, p, uvV, b.rg, 1)
      const n = wood.select(bent, normalize(mix(bent, crown, 0.5))).toVar()
      const shade = shadeV.clamp(0, 1).toVar(), thin = wood.select(float(0), b.b)
      // The sun reaches a little way into the crown through the leaves instead of stopping at the first one.
      const at2 = p.add(u.sunDir.mul(wood.select(float(0), noise(41).mul(0.75))))
      velocityOut.assign(motion(p, back))
      restlessOut.assign(waving(p))
      // The same few twigs make the whole tree: tone and tilt of the leaves differ from place to place.
      const own = noiseMap.sample(vec2(p.x.add(p.y.mul(0.37)), p.z.sub(p.y.mul(0.81))).mul(0.83)).toVar()
      If(wood.not(), () => { n.assign(normalize(n.add(own.rgb.sub(0.5).mul(0.9)))) })
      const albedo = wood.select(a.rgb, this.leaf(a.rgb, toneV, own.ga, shade)).toVar()
      return vec4(lit({ albedo, normal: n, geo: wood.select(crown, n), rough: max(b.a, 0.62), gloss: wood.select(float(1), float(0.18)), ao: shade.mul(0.86).add(0.12), sss: vec3(0.92, 1, 0.36).mul(thin), at: at2, emissive: this.glow(albedo, shade) }), 1)
    })()
    const B = shape(), uvS = attribute('twig', 'vec2').mul(32).toVarying('sTwig'), layerS = B.e.x.toVarying('sLayer')
    shadow.positionNode = B.p
    shadow.colorNode = Fn(() => {
      Discard(twigA.sample(vec2(uvS.x, uvS.y.oneMinus())).depth(int(layerS.add(0.5))).a.lessThan(0.5))
      return vec4(dot(positionWorld, u.castDir).add(SHADOW_BIAS), 0, 0, 1)
    })()
    return { material, shadow }
  }

  flatMaterials() {
    const { farA, farN } = this.maps
    const boxes = shared(uniformArray(this.variants.map((v) => { const f = this.head.flats[v.flat]?.box; return new THREE.Vector4(f ? f[0] : 0, f ? f[1] : 0, f ? f[2] : 0, Math.max(0, v.flat)) })))
    const ends = shared(uniformArray(this.variants.map((v) => new THREE.Vector4(v.far, v.h * 0.5, v.h * (v.name === 'vine' ? 330 : 620), v.r))))
    this.ends = ends
    const quad = (sun) => {
      const q = this.item(), box = boxes.element(q.variant), end = ends.element(q.variant), mid = q.pos.add(vec3(0, box.y.add(box.z).mul(0.5).mul(q.scale), 0))
      const to = sun ? u.sunDir : cameraPosition.sub(mid), dist = length(to), flat = normalize(to.xz.add(vec2(1e-5, 0))), el = sun ? asin(u.sunDir.y) : asin(to.y.div(dist)).clamp(0, 0.95)
      const right = vec3(flat.y, 0, flat.x.negate()), up = vec3(sin(el).mul(flat.x).negate(), cos(el), sin(el).mul(flat.y).negate())
      // Same measure as on the CPU, so that a mesh leaves exactly where its picture arrives.
      const d = sun ? float(1e4) : length(cameraPosition.sub(q.pos.add(vec3(0, end.y.mul(q.scale), 0)))).sub(end.w.mul(q.scale))
      const lead = end.x.mul(1 - OVERLAP), fade = end.x.lessThan(1).select(float(1), d.sub(lead).div(end.x.mul(OVERLAP)).clamp(0, 1))
      // Far away some of the plants stand in for the rest.
      const share = this.share(d), keep = smoothstep(share, share.mul(0.85), q.seed).mul(smoothstep(end.z.mul(1.25), end.z, d.div(q.scale)))
      const size = sun ? q.scale : q.scale.mul(keep).mul(share.pow(-0.36)).mul(step(0.0001, fade))
      const g = positionGeometry.xy
      // The foot of a clump follows the slope, as its trees do.
      const clump = step(CLUMP - 1, end.x), hi = floor(q.extra.div(4096)), lift = vec2(hi, q.extra.sub(hi.mul(4096))).div(2000).sub(1).dot(vec2(right.x, right.z)).mul(clump)
      const p = mid.add(right.mul(g.x.mul(box.x).mul(size))).add(up.mul(g.y.mul(box.z.sub(box.y)).mul(0.5).mul(size))).add(vec3(0, lift.mul(g.x).mul(box.x).mul(size), 0))
      return { q, box, p, el, r: end.w.mul(q.scale), wood: q.extra.mul(clump.oneMinus()), fade: mix(fade, q.fade.negate(), step(0.0001, q.fade)), azimuth: atan(flat.x, flat.y).sub(q.yaw).div(2 * PI).mul(8).add(16) }
    }
    const pick = (az, el, layer, j, uvV) => {
      const f = fract(az), k = floor(az).add(step(j, smoothstep(0.2, 0.8, f))).mod(8), row = step(fract(j.mul(7.31)), smoothstep(0.25, 0.47, el)).mul(2)
      const cell = vec2(k.mod(4), floor(k.div(4)).add(row)), w = uvV.clamp(0.004, 0.996)
      return { at: vec2(cell.x.add(w.x), cell.y.add(w.y.oneMinus())).div(4), layer: int(layer.add(0.5)) }
    }
    const material = new THREE.NodeMaterial(), shadow = new THREE.NodeMaterial()
    for (const m of [material, shadow]) (m.lights = m.fog = false), (m.side = THREE.DoubleSide)
    const A = quad(false), uvV = positionGeometry.xy.mul(0.5).add(0.5).toVarying('fUv')
    const V = vec4(A.azimuth, A.el, A.box.w, A.fade).toVarying('fA'), W = vec4(cos(A.q.yaw), sin(A.q.yaw), A.r, mix(float(99), A.p.y.sub(A.q.pos.y), A.wood)).toVarying('fB'), toneV = this.tone(A.q.seed).toVarying('fTone')
    material.positionNode = A.p
    material.colorNode = Fn(() => {
      const j = noise(11).toVar(), gx = dFdx(uvV).div(4).toVar(), gy = dFdy(uvV).div(4).toVar(), { at, layer } = pick(V.x, V.y, V.z, j, uvV)
      // Negative: the tree of a wood, which gives way to the clump's card.
      Discard(V.w.lessThan(0).select(noise(29).lessThan(V.w.negate()), noise(29).greaterThan(V.w.add(0.001))))
      const a = farA.sample(at).depth(layer).grad(gx, gy).toVar()
      Discard(a.a.lessThan(noise(3).sub(0.5).mul(0.5).add(0.5)))
      const b = farN.sample(at).depth(layer).grad(gx, gy).toVar(), m = b.xyz.mul(2).sub(1)
      const n = normalize(vec3(m.x.mul(W.x).add(m.z.mul(W.y)), m.y, m.z.mul(W.x).sub(m.x.mul(W.y)))).toVar(), p = positionWorld
      velocityOut.assign(motion(p))
      restlessOut.assign(0.08)
      // Boughs stand out from each other: the picture is too small to show it. The noise belongs to the card, so nothing swims.
      const own = noiseMap.sample(uvV.mul(W.z).mul(0.115).add(toneV.xy.mul(7))).toVar()
      n.assign(normalize(n.add(own.rgb.sub(0.5).mul(1.1))))
      const shade = b.a.mul(sheltered(float(1), W.w)).mul(own.r.mul(0.9).add(0.55)).min(1).toVar(), albedo = this.leaf(a.rgb, toneV, own.ga, shade).toVar()
      return vec4(lit({ albedo, normal: n, rough: float(0.68), gloss: float(0.14), ao: shade.mul(0.86).add(0.12), sss: vec3(0.62, 0.68, 0.26), at: p.add(n.mul(W.z.mul(0.45))), emissive: this.glow(albedo, shade) }), 1)
    })()
    const B = quad(true), uvS = positionGeometry.xy.mul(0.5).add(0.5).toVarying('gUv'), S = vec4(B.azimuth, B.el, B.box.w, 0).toVarying('gA')
    shadow.positionNode = B.p
    shadow.colorNode = Fn(() => {
      const { at, layer } = pick(S.x, S.y, S.z, float(0.5), uvS)
      Discard(farA.sample(at).depth(layer).level(1).a.lessThan(0.5))
      return vec4(dot(positionWorld, u.castDir).add(SHADOW_BIAS), 0, 0, 1)
    })()
    return { material, shadow }
  }
  share(d) {
    return max(float(0.16), min(float(1), float(900).div(max(d, 1)).pow(0.9)))
  }

  // ---------------------------------------------------------------- choosing

  update(dt, camera) {
    this.before.value = this.time.value
    this.time.value += Math.min(dt, 0.1)
    const { frustum, m4, variants, data, kind, cells, sphere, stats } = this, eye = camera.position, { x: ex, y: ey, z: ez } = eye, grid = SPAN / CELL
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    this.tend(eye)
    for (const v of variants) for (const l of v.lists) l.n = 0
    this.flatList.n = 0
    const choose = (i, still, leave = 0) => {
      const o = i * 8, v = variants[kind[i]], s = data[o + 4], r = v.r * s, dx = data[o] - ex, dy = data[o + 1] + v.h * 0.5 * s - ey, dz = data[o + 2] - ez, d = Math.sqrt(dx * dx + dy * dy + dz * dz) - r
      const { lods } = v, last = lods.length - 1
      if (last < 0) return
      if (d >= v.far) {
        if (still || v.flat < 0) return
        this.flatList.push(leave ? ((leave << 19) | i) >>> 0 : i)
        return
      }
      sphere.center.set(data[o], data[o + 1] + v.h * 0.5 * s, data[o + 2])
      sphere.radius = r * 1.1
      if (!frustum.intersectsSphere(sphere)) return
      let k = 0
      while (k < last && d >= lods[k].far) k++
      const end = lods[k].far, t = (d - end * (1 - OVERLAP)) / (end * OVERLAP)
      if (t <= 0) return v.lists[k].push(i)
      const code = Math.max(1, Math.min(4095, Math.round(t * 4095)))
      v.lists[k].push(((code << 19) | i) >>> 0)
      if (k < last) v.lists[k + 1].push((((code | 4096) << 19) | i) >>> 0)
      else if (!still && v.flat >= 0) this.flatList.push(i)
    }
    const R = 150, i0 = Math.max(0, Math.floor((ex - R - MIN) / CELL)), i1 = Math.min(grid - 1, Math.floor((ex + R - MIN) / CELL)), j0 = Math.max(0, Math.floor((ez - R - MIN) / CELL)), j1 = Math.min(grid - 1, Math.floor((ez + R - MIN) / CELL))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const c = j * grid + i, a = cells[c], b = cells[c + 1]
        if (a === b) continue
        const y = data[a * 8 + 1]
        sphere.center.set(MIN + (i + 0.5) * CELL, y + 6, MIN + (j + 0.5) * CELL)
        sphere.radius = CELL * 0.72 + 24
        if (frustum.intersectsSphere(sphere)) for (let k = a; k < b; k++) choose(k, true)
      }
    for (const p of this.patches.values()) {
      if (!frustum.intersectsSphere(p.sphere)) continue
      if (p.clumps) {
        for (const [c, a, b] of p.clumps) {
          const o = c * 8, v = variants[kind[c]], s = data[o + 4], r = v.r * s, dx = data[o] - ex, dy = data[o + 1] + v.h * 0.5 * s - ey, dz = data[o + 2] - ez
          const t = (Math.sqrt(dx * dx + dy * dy + dz * dz) - r - CLUMP * (1 - OVERLAP)) / (CLUMP * OVERLAP)
          if (t >= 1) continue
          sphere.center.set(data[o], data[o + 1] + v.h * 0.4 * s, data[o + 2])
          sphere.radius = r * 1.5
          if (!frustum.intersectsSphere(sphere)) continue
          const leave = t <= 0 ? 0 : Math.max(1, Math.min(4095, Math.round(t * 4095)))
          for (let k = a; k < b; k++) choose(p.ids[k], false, leave)
        }
        continue
      }
      for (const [at, n] of p.runs) for (let k = at; k < at + n; k++) choose(k, false)
    }
    let tris = 0, near = 0
    for (const v of variants) for (const l of v.lists) (l.finish(), (tris += l.n * l.tris), (near += l.n))
    this.flatList.finish()
    let far = this.flatList.n
    for (const t of this.tiles) {
      const d = t.box.distanceToPoint(eye), seen = frustum.intersectsBox(t.box) && d < 14000
      t.main.mesh.visible = seen
      if (!seen) continue
      const share = Math.max(0.16, Math.min(1, (900 / Math.max(d, 1)) ** 0.9))
      t.main.g.instanceCount = Math.min(t.main.list.length, Math.ceil(t.main.list.length * share * 1.03) + 8)
      far += t.main.g.instanceCount
    }
    Object.assign(stats, { tris: tris + far * 2, near, far })
  }

  shadows(level, camera, eye) {
    const { variants, data, kind, cells } = this, grid = SPAN / CELL, f = new THREE.Frustum()
    f.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    for (const v of variants) for (const l of v.shadow) l.n = 0
    for (const t of this.tiles) {
      // From the third level on every tree is one card that faces the sun.
      t.cast.mesh.visible = level > 1 && f.intersectsBox(t.box)
      t.cast.g.instanceCount = level < 4 ? t.cast.list.length : Math.ceil(t.cast.list.length * 0.6)
    }
    if (level < 2) {
      const R = level ? 150 : 60, i0 = Math.max(0, Math.floor((eye.x - R - MIN) / CELL)), i1 = Math.min(grid - 1, Math.floor((eye.x + R - MIN) / CELL)), j0 = Math.max(0, Math.floor((eye.z - R - MIN) / CELL)), j1 = Math.min(grid - 1, Math.floor((eye.z + R - MIN) / CELL)), sphere = new THREE.Sphere()
      const cast = (i) => {
        const o = i * 8, v = variants[kind[i]], s = data[o + 4]
        if (!v.shadow.length || v.r * s < (level ? 0.4 : 0.12)) return
        // In a wood the shadows fall on each other: coarser meshes will do.
        const wood = !v.trees && data[o + 7] === 1 ? 1 : 0
        sphere.center.set(data[o], data[o + 1] + v.h * 0.5 * s, data[o + 2])
        sphere.radius = v.r * s * 1.1
        if (f.intersectsSphere(sphere)) v.shadow[Math.min(level + wood, wood ? 2 : 1, v.shadow.length - 1)].push(i)
      }
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = cells[j * grid + i]; k < cells[j * grid + i + 1]; k++) cast(k)
      for (const p of this.patches.values()) if (f.intersectsSphere(p.sphere)) for (const [at, n] of p.runs) for (let k = at; k < at + n; k++) cast(k)
    }
    for (const v of variants) for (const l of v.shadow) l.finish()
  }

  // ---------------------------------------------------------------- crops and undergrowth, planted while one walks

  prepareAreas() {
    const cell = 128, map = (this.areaCells = new Map())
    for (const a of this.plots?.areas ?? []) {
      if (a.kind !== 'vines' && a.kind !== 'vegetables') continue
      const xs = a.poly.map((p) => p[0]), zs = a.poly.map((p) => p[1])
      a.box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]
      const x = (a.box[0] + a.box[2]) / 2, z = (a.box[1] + a.box[3]) / 2, key = Math.floor(x / cell) + ',' + Math.floor(z / cell)
      a.x = x
      a.z = z
      a.reach = a.kind === 'vines' ? 420 : 75
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(a)
    }
    this.last = new THREE.Vector3(1e9, 0, 0)
    this.queue = []
    this.trunks = new Set() // cells of woods whose trunks are solid already
  }
  /** Plants what comes into reach and clears what was left behind, a little per frame. */
  tend(eye) {
    if (this.last.distanceTo(eye) > 6) {
      const jump = this.last.distanceTo(eye) > 200
      this.last.copy(eye)
      const want = new Map(), cell = 128, R = 500
      for (let i = Math.floor((eye.x - R) / cell); i <= Math.floor((eye.x + R) / cell); i++)
        for (let j = Math.floor((eye.z - R) / cell); j <= Math.floor((eye.z + R) / cell); j++)
          for (const a of this.areaCells.get(i + ',' + j) ?? []) {
            const d = Math.hypot(Math.max(a.box[0] - eye.x, 0, eye.x - a.box[2]), Math.max(a.box[1] - eye.z, 0, eye.z - a.box[3]))
            if (d < a.reach) want.set(a, { d, fill: () => this.crop(a) })
          }
      const T = 48, W = 170
      if (eye.y - this.world.heights.at(eye.x, eye.z) < 160)
        for (let i = Math.floor((eye.x - W) / T); i <= Math.floor((eye.x + W) / T); i++)
          for (let j = Math.floor((eye.z - W) / T); j <= Math.floor((eye.z + W) / T); j++) {
            const d = Math.hypot((i + 0.5) * T - eye.x, (j + 0.5) * T - eye.z) - T * 0.7
            if (d < W) want.set('t' + i + ',' + j, { d, fill: () => this.undergrowth(i, j, T) })
          }
      const R2 = CLUMP + 62, grid = SPAN / CELL
      for (let j = Math.max(0, Math.floor((eye.z - R2 - MIN) / CELL)); j <= Math.min(grid - 1, Math.floor((eye.z + R2 - MIN) / CELL)); j++)
        for (let i = Math.max(0, Math.floor((eye.x - R2 - MIN) / CELL)); i <= Math.min(grid - 1, Math.floor((eye.x + R2 - MIN) / CELL)); i++) {
          const c = j * grid + i
          if (this.cells[c] === this.cells[c + 1]) continue
          const d = Math.hypot(MIN + (i + 0.5) * CELL - eye.x, MIN + (j + 0.5) * CELL - eye.z) - CELL * 0.7
          // Before anything else: without its trees a wood would be missing.
          if (d < R2 && eye.y - this.data[this.cells[c] * 8 + 1] < R2 + 30) want.set('w' + c, { d: d - 1000, fill: () => this.grove(c) })
        }
      for (const [key, p] of this.patches) if (!want.has(key)) (this.free.push(...p.blocks), this.patches.delete(key))
      this.queue = [...want].filter(([k]) => !this.patches.has(k)).sort((a, b) => a[1].d - b[1].d)
      if (jump) for (let n = 0; n < 60 && this.queue.length; n++) this.plant(this.queue.shift())
    }
    for (let n = 0; n < 2 && this.queue.length; n++) while (this.plant(this.queue.shift()) === 0 && this.queue.length);
  }
  plant([key, { fill }]) {
    const list = fill(), blocks = [], runs = [], ids = list.clumps && []
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9
    for (let k = 0; k < list.length; k += BLOCK) {
      const at = this.free.pop()
      if (at === undefined) break
      const n = Math.min(BLOCK, list.length - k)
      blocks.push(at)
      runs.push([at, n])
      for (let i = 0; i < n; i++) {
        const [v, x, y, z, yaw, s, wood] = list[k + i]
        this.write(at + i, x, y, z, yaw, s, v, hash(x * 32, z * 32, 5), wood)
        ids?.push(at + i)
        x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y), z0 = Math.min(z0, z), z1 = Math.max(z1, z)
      }
      this.attr.addUpdateRange(at * 8, n * 8)
    }
    if (runs.length) this.attr.needsUpdate = true
    const c = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    this.patches.set(key, { blocks, runs, ids, clumps: ids && list.clumps.filter(([, , b]) => b <= ids.length), sphere: new THREE.Sphere(c, runs.length ? c.distanceTo(new THREE.Vector3(x1, y1, z1)) + (ids ? 26 : 3) : -1) })
    return list.length
  }
  /** The trees of every clump in a cell, with some bushes between them. */
  grove(c) {
    const { heights, built, ground, physics } = this.world, { data, kind, variants } = this, out = [], clumps = (out.clumps = []), first = !this.trunks.has(c)
    this.trunks.add(c)
    for (let i = this.cells[c]; i < this.cells[c + 1]; i++) {
      const { trees } = variants[kind[i]]
      if (!trees) continue
      const [x0, , z0, yaw, s] = data.subarray(i * 8, i * 8 + 5), C = Math.cos(yaw), S = Math.sin(yaw), from = out.length
      const spot = (dx, dz) => [x0 + (dx * C + dz * S) * s, z0 + (dz * C - dx * S) * s]
      for (const [name, variant, dx, dz, turn, k] of trees) {
        const [x, z] = spot(dx, dz), v = this.kinds[name][variant], y = heights.at(x, z)
        if (y < 0.6 || built.at(x, z) || !wild(ground, x, z, 1)) continue
        out.push([v, x, y - 0.06, z, yaw + turn, s * k, 1])
        if (first) physics.addSolid({ x, z, y0: y - 1, y1: y + 4, r: Math.max(0.09, v.trunk * s * k * 1.05) })
      }
      for (let q = 0; q < 3; q++) {
        const h = hash(x0 * 8 + q, z0 * 8, 11), a = h * 40, [x, z] = spot(Math.sin(a) * (4 + q * 3), Math.cos(a) * (4 + q * 3))
        if (h < 0.75 && !built.at(x, z) && wild(ground, x, z, 1.6)) out.push([this.pick(h < 0.3 ? 'bramble' : 'bush', fractional(h * 23)), x, heights.at(x, z) - 0.05, z, a, 0.6 + fractional(h * 57) * 0.7])
      }
      clumps.push([i, from, out.length])
    }
    return out
  }
  /** Would something growing here stand in front of one of the viewpoints? */
  hides(x, z, far = 14) {
    for (const [a, b, u, v] of this.views) {
      const dx = x - a, dz = z - b, ahead = dx * u + dz * v
      if (dx * dx + dz * dz < 6 || (ahead > 0 && ahead < far && Math.abs(dx * v - dz * u) < 1 + ahead * 0.7)) return true
    }
    return false
  }
  pick(kind, h) {
    const l = this.kinds[kind]
    return l[Math.min(l.length - 1, Math.floor(h * l.length))]
  }
  crop(a) {
    const { heights, built, ground } = this.world, out = [], c = Math.cos(a.row), s = Math.sin(a.row), vines = a.kind === 'vines', gap = vines ? 1.95 : 0.72, step = vines ? 1.35 : 2.9
    const R = Math.hypot(a.box[2] - a.box[0], a.box[3] - a.box[1]) / 2, id = Math.round(a.x * 3 + a.z * 7)
    const inside = (x, z) => { let k = false; for (let i = 0, j = a.poly.length - 1; i < a.poly.length; j = i++) { const [p, q] = a.poly[i], [m, n] = a.poly[j]; if (q > z !== n > z && x < ((m - p) * (z - q)) / (n - q) + p) k = !k } return k }
    // Only on tilled ground: a plot may reach across a lane or a corner of a house
    const tilled = (x, z) => { const g = ground?.at(x, z); return !g || (g.street < -0.6 && (vines ? g.kind.startsWith('ploughed') : g.kind === 'garden')) }, half = vines ? 0.6 : 1.3
    for (let v = -R; v <= R; v += gap) {
      const kind = vines ? 'vine' : ['cabbages', 'leeks', 'greens', 'beans', 'cabbages'][Math.floor(hash(id, Math.floor(v / (gap * 4.01)), 4) * 5)]
      if (!vines && kind === 'beans' && Math.round(v / gap) % 2) continue
      for (let w = -R; w <= R; w += step) {
        const h = hash(id + Math.round(w * 10), Math.round(v * 10), 1)
        if (h < (vines ? 0.05 : 0.07)) continue
        const j = vines ? (h - 0.5) * 0.25 : 0, x = a.x + (w + j) * c - v * s, z = a.z + (w + j) * s + v * c
        if (!inside(x, z) || !tilled(x, z) || !tilled(x + c * half, z + s * half) || !tilled(x - c * half, z - s * half) || built.near(x, z, 1.5) || this.hides(x, z) || (!vines && !(inside(x + c * 1.3, z + s * 1.3) && inside(x - c * 1.3, z - s * 1.3)))) continue
        out.push([this.pick(kind, fractional(h * 13)), x, heights.at(x, z) - 0.03, z, vines ? h * 6.28 : -a.row + (h < 0.5 ? PI : 0), 0.85 + fractional(h * 31) * 0.3])
      }
    }
    return out
  }
  undergrowth(ti, tj, T) {
    const { heights, ground, built } = this.world, out = []
    for (let k = 0; k < 150; k++) {
      const x = (ti + hash(ti * 71 + k, tj * 13, 1)) * T, z = (tj + hash(ti * 17, tj * 53 + k, 2)) * T, h = hash(ti + k * 7, tj + k * 3, 3), q = hash(ti - k * 5, tj + k * 11, 4)
      if (built.near(x, z, 1.5) || this.hides(x, z, 5)) continue
      const y = heights.at(x, z)
      if (y < 0.7) continue
      const g = ground?.at(x, z) ?? { kind: 'drygrass', street: -9 }
      if (g.street > -0.9) continue
      // Chances per 15 m²: flowers and weeds, bushes, broom, bramble.
      const c = { scrub: [0.42, 0.2, 0.13, 0.08], drygrass: [0.36, 0.03, 0.05, 0.02], grass: [0.4, 0.012, 0, 0.012], bank: [0.4, 0.1, 0, 0.12], rock: [0.2, 0.1, 0.12, 0.04], garden: [0.12, 0, 0, 0] }[g.kind]
      if (!c) continue
      let kind = null, t = 0
      for (const [i, name] of ['flowers', 'bush', 'broom', 'bramble'].entries()) if (!kind && h < (t += c[i])) kind = name
      if (!kind) continue
      // The whole plant keeps off doorsteps, paths and streets, not only its stem
      const v = this.pick(kind, fractional(q * 17)), s = 0.7 + fractional(q * 41) * 0.6
      if (clear(ground, x, z, v.r * s * 0.8 + 0.1, g.kind === 'garden')) out.push([v, x, y - 0.05, z, q * 6.28, s])
    }
    return out
  }
}
const fractional = (x) => x - Math.floor(x)
/** Kinds of ground where feet, wheels or ploughs leave nothing standing. The layout marks doorsteps and paths with them. */
export const TRODDEN = /^(earth|cobble|slabs|lane|gravel|opus|quay|house|square|sand)/
const TILLED = /^(ploughed|garden)/
/** Is the ground untrodden all the way round x, z, up to r metres away? */
const clear = (ground, x, z, r = 0, tilled = false, street = -0.3) => {
  if (!ground) return true
  for (let k = r ? 0 : 6; k < 7; k++) {
    const g = k < 6 ? ground.at(x + Math.sin(k * 1.047) * r, z + Math.cos(k * 1.047) * r) : ground.at(x, z)
    if (TRODDEN.test(g.kind) || (!tilled && TILLED.test(g.kind)) || g.street > street) return false
  }
  return true
}
const wild = (ground, x, z, r) => clear(ground, x, z, r, false, -0.5)
/** Slope of the ground under a clump as one number: 12 bits each for x and z, −1 … 1. */
const slope = (heights, x, z) => {
  const f = (v) => Math.round((Math.max(-1, Math.min(1, v / 18)) + 1) * 2000)
  return f(heights.at(x + 9, z) - heights.at(x - 9, z)) * 4096 + f(heights.at(x, z + 9) - heights.at(x, z - 9))
}
/** In a wood the neighbours take the light from the lower parts, y metres above the ground. Same factor as in tools/plants/build.mjs. */
const sheltered = (wood, y) => mix(float(1), min(1, max(y, 0).div(7).add(0.25)), wood)
