// Small things on the ground round the eye: pebbles, stones, clods, straw, twigs, fallen leaves, sherds, dung, and weeds at the foot of walls.
// They lie on squares of 4 m that are laid out as the visitor comes near and forgotten behind him, always the same ones at the same place.
// What lies where follows from the ground (ground.js), from walls, trees and the things that stand about: straw by hay, stalls and coops,
// sherds by jars, wood by the woodpile, dung where animals drink, leaves of the very tree overhead. Nothing on floors under a roof, and on
// marble squares only what the wind leaves at their edges. The same squares give ground.js its map of the walls near by (nearMap).
// Known: streets of the city were swept badly and rarely, animals walked and were kept in them, broken pots lay everywhere (every dig is
// full of them). Amounts and places are conjecture.
import * as THREE from 'three/webgpu'
import {
  Discard, Fn, abs, attribute, atan, cameraPosition, cos, cross, dFdx, dFdy, dot, float, floor, fract, instanceIndex, int, length, max, mix, normalize, positionGeometry, positionWorld,
  sin, smoothstep, step, storage, uint, uniformArray, vec2, vec3, vec4, vertexIndex,
} from 'three/tsl'
import { SHADOW_BIAS, bump, lit, motion, noise, openSky, restlessOut, shared, skyIrradiance, sunAt, u } from '../engine/shading.js'
import { noiseMap, velocityOut } from '../engine/archmat.js'
import { NEAR, nearMap } from './ground.js'
import { MAP } from './ground-kinds.js'
import { bladeColor } from './grass.js'

const CELL = 4, SIDE = NEAR / CELL, SLOTS = SIDE * SIDE, TEXELS = 512 / SIDE, T = CELL / TEXELS // 16 × 16 squares of 32 × 32 texels
const LUMPS = 128, FLAT = 144, WEEDS = 16 // of each in a square at most
// They are drawn in blocks of 16, the largest things of a square first: a block is left out as soon as all in it are too small to be seen.
const BLOCK = 16, MOST = 1024
const END = { lumps: (s) => s * 620 + 2, flat: (s) => s * 330 + 5, weeds: (s) => s * 120 + 9 } // metres at which a thing of this size is gone, 33 at most
const { abs: absolute, floor: down, hypot, min: least, max: most, PI, sin: sine, cos: cosine } = Math

/** What lies on each kind of ground by itself, per square metre: pebbles, stones, clods, straw and dry stalks, weeds (share of the foot of walls). */
const BARE = {
  earth: [9, 0.35, 1.6, 6, 0.55], lane: [9, 0.4, 1.4, 5, 0.55], gravel: [9, 0.45, 0.3, 3, 0.5], house: [9, 0.35, 1.4, 5, 0.55], cobble: [7, 0.16, 0.8, 5, 0.45],
  slabs: [1, 0.02, 0.05, 1.4, 0.14], square: [3, 0.06, 0.2, 2.6, 0.35], quay: [1.4, 0.03, 0.1, 1.6, 0.25], opus: [0.2, 0, 0, 0.3, 0.1],
  drygrass: [1.6, 0.26, 0.3, 3, 0], scrub: [1.6, 0.4, 0.2, 2.4, 0], grass: [0.35, 0.08, 0.05, 0.7, 0], stubble: [0.9, 0.14, 0.9, 5, 0], ploughed: [1.4, 0.1, 5, 0.6, 0],
  garden: [0.8, 0.06, 2.4, 0.6, 0], bank: [1.6, 0.6, 0.2, 0.6, 0], rock: [2, 1.2, 0.1, 0.4, 0], sand: [1.4, 0.1, 0, 0.35, 0],
}
/** Leaves by kind of tree: how many, length (m), colours, lobed (1) or simple (0), needles (2). */
const LEAF = {
  plane: [1, 0.13, [0.27, 0.165, 0.075], [0.33, 0.245, 0.1], 1], fig: [0.6, 0.15, [0.25, 0.19, 0.085], [0.2, 0.2, 0.075], 1], fruit: [0.7, 0.055, [0.27, 0.19, 0.08], [0.3, 0.13, 0.05], 0],
  pomegranate: [0.8, 0.045, [0.34, 0.26, 0.09], [0.28, 0.2, 0.08], 0], orange: [0.4, 0.07, [0.2, 0.17, 0.07], [0.15, 0.16, 0.06], 0], bay: [0.5, 0.075, [0.19, 0.145, 0.08], [0.15, 0.15, 0.065], 0],
  olive: [0.9, 0.05, [0.2, 0.185, 0.12], [0.23, 0.18, 0.1], 0], oak: [1, 0.085, [0.23, 0.15, 0.08], [0.27, 0.19, 0.1], 1], poplar: [0.9, 0.06, [0.36, 0.28, 0.1], [0.25, 0.2, 0.09], 0],
  pine: [1.2, 0.11, [0.23, 0.14, 0.075], [0.27, 0.18, 0.095], 2], stonepine: [1.2, 0.12, [0.23, 0.14, 0.075], [0.27, 0.18, 0.095], 2], cypress: [0.4, 0.05, [0.17, 0.13, 0.085], [0.2, 0.15, 0.09], 2],
}
/** What the things that stand about leave on the ground round them, within `r` metres. */
const NEARBY = [
  [/^p-(well|fountain)/, { r: 1.9, wet: 1 }], [/^p-trough/, { r: 1.7, wet: 0.8, dung: 0.55, straw: 5 }], [/^p-tubs/, { r: 1.3, wet: 0.8 }], [/^p-washing/, { r: 1.2, wet: 0.45 }],
  [/^p-hay/, { r: 4, straw: 26 }], [/^p-(coop|cart)/, { r: 2, straw: 9, dung: 0.2 }], [/^p-dung/, { r: 2.4, straw: 12, dung: 0.8 }], [/^p-(stall|mat|baskets)/, { r: 2.3, straw: 5, green: 3 }],
  [/^p-(sacks|rack|shade)/, { r: 1.5, straw: 3 }], [/^p-(firewood|chopping|timber)/, { r: 1.6, wood: 11 }], [/^p-(amphorae|jars|pots|pithoi)/, { r: 1.6, sherds: 1.6 }], [/^p-(rubbish|tiles)/, { r: 2, sherds: 4, straw: 5, wood: 2 }],
  [/^p-(backdoor|step)/, { r: 0.95, door: 1 }], [/^shop/, { r: 2.6, front: 1.2, straw: 2.5, green: 1.2 }], [/^(barn|shed)/, { r: 3, front: 1, straw: 4 }],
]
const mixed = (h) => { h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return (h ^ (h >>> 15)) >>> 0 }
/** Clusters: 0..1, about s metres wide. */
const cluster = (x, z, s, seed) => {
  const a = down(x / s), b = down(z / s), u = x / s - a, v = z / s - b, g = (i, j) => mixed(Math.imul(a + i, 73856093) ^ Math.imul(b + j, 19349663) ^ seed) / 4294967296, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v)
  return (g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q
}
const PEBBLE = 0, STONE = 1, CLOD = 2, DUNG = 3, SHERD = 4, CONE = 5 // lumps
const STRAW = 0, TWIG = 1, LEAVES = 2, LOBED = 3, NEEDLE = 4 // flat

export class Litter {
  constructor(world, plants) {
    this.world = world
    this.plants = plants
    this.keys = new Array(SLOTS).fill('')
    this.boxes = Array.from({ length: SLOTS }, () => new THREE.Sphere(new THREE.Vector3(), 3.4))
    this.queue = []
    this.at = [1e9, 1e9]
    this.frustum = new THREE.Frustum()
    this.m4 = new THREE.Matrix4()
    this.ray = new THREE.Ray()
    this.hit = {}
    // Whatever has walls or floors of its own, with its box in the world: most squares have none of them near.
    this.meshes = world.physics.meshes.map((m) => ({ ...m, around: m.box.clone().applyMatrix4(m.world) }))
    this.things()
    const g = new THREE.DataTexture(new Uint8Array(512 * 512 * 4).map((_, i) => (i % 4 ? 0 : 255)), 512, 512)
    g.wrapS = g.wrapT = THREE.RepeatWrapping
    g.minFilter = g.magFilter = THREE.LinearFilter
    g.needsUpdate = true
    world.renderer.initTexture(g)
    this.map = world.renderer.backend.get(g).texture
    nearMap.value = g
    this.tile = new Uint8Array(TEXELS * TEXELS * 4)
    this.wall = new Float32Array(TEXELS * TEXELS)
    const kinds = { lumps: LUMPS, flat: FLAT, weeds: WEEDS }
    this.sets = Object.fromEntries(Object.entries(kinds).map(([name, per]) => {
      const data = new Float32Array(SLOTS * per * 12), attr = new THREE.StorageBufferAttribute(data, 4)
      return [name, { per, data, attr, largest: new Float32Array((SLOTS * per) / BLOCK), items: storage(attr, 'vec4', SLOTS * per * 3).toReadOnly() }]
    }))
    this.draws = [
      this.draw('lumps', lump(2), this.lumps(), { from: 0, to: 6.5, over: 0.026 }), this.draw('lumps', lump(1), this.lumps(), { from: 0, to: 5, under: 0.026 }), this.draw('lumps', lump(0), this.lumps(), { from: 0, to: 34, rest: true }), this.draw('flat', strip(), this.flat(), { from: 0, to: 34 }),
      this.draw('weeds', cards(), this.weeds(), { from: 0, to: 34 }), this.draw('lumps', lump(0), this.lumps(true), { from: 0, to: 19, over: 0.028, shadow: true }),
    ]
    world.shadows.before.push((level) => { for (const d of this.draws) if (d.shadow) d.mesh.visible = level === 0 && d.g.instanceCount > 0 })
  }

  /** Puts everything that leaves traces into squares of 8 m. */
  things() {
    const map = (this.around = new Map()), { fabric } = this.world
    if (!fabric) return
    const { protos, stride } = fabric.layout, d = fabric.data
    for (const p of protos) {
      const what = NEARBY.find(([name]) => name.test(p.name))?.[1]
      if (!what) continue
      for (let k = p.first; k < p.first + p.count; k++) {
        const o = k * stride, yaw = d[o + 3], x = d[o] + sine(yaw) * (what.front ?? 0), z = d[o + 2] + cosine(yaw) * (what.front ?? 0), key = down(x / 8) * 65536 + down(z / 8)
        if (!map.has(key)) map.set(key, [])
        map.get(key).push({ x, z, what })
      }
    }
  }

  // ---------------------------------------------------------------- laying out

  update(eye) {
    const i0 = down(eye.x / CELL + 0.5) - SIDE / 2, j0 = down(eye.z / CELL + 0.5) - SIDE / 2, high = eye.y - this.world.heights.at(eye.x, eye.z) > 45
    if (i0 !== this.at[0] || j0 !== this.at[1]) {
      const far = hypot(i0 - this.at[0], j0 - this.at[1]) > 6
      this.at = [i0, j0]
      this.queue = []
      for (let j = j0; j < j0 + SIDE; j++) for (let i = i0; i < i0 + SIDE; i++) if (this.keys[this.slot(i, j)] !== i + ',' + j) this.queue.push([i, j, hypot((i + 0.5) * CELL - eye.x, (j + 0.5) * CELL - eye.z)])
      this.queue.sort((a, b) => a[2] - b[2])
      this.late ||= far
    }
    if (this.queue.length && !high) {
      const t = performance.now(), time = this.late ? 7 : 1
      do { const [i, j] = this.queue.shift(); this.lay(i, j) } while (this.queue.length && performance.now() - t < time)
      for (const s of Object.values(this.sets)) if (s.attr.updateRanges.length) s.attr.needsUpdate = true
      if (!this.queue.length && this.late) (this.late = false), this.world.shadows.invalidate(1)
    }
    const { camera } = this.world, { frustum, m4 } = this
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    for (const d of this.draws) d.n = 0
    if (!high)
      for (let k = 0; k < SLOTS; k++) {
        const b = this.boxes[k]
        if (!this.keys[k]) continue
        const away = hypot(b.center.x - eye.x, b.center.z - eye.z), seen = frustum.intersectsSphere(b)
        for (const d of this.draws) {
          if (!(seen || d.shadow) || away < d.from || away >= d.to) continue
          const { set } = d, count = set.per / BLOCK
          for (let b = k * count, n = 0; n < count && d.n < MOST; n++, b++) {
            const s = set.largest[b]
            if (!s || (!d.shadow && END[d.name](s) < away - 3)) break // the rest of the square is smaller still
            if (d.rest ? away < (s >= 0.026 ? 6.5 : 5) : s < d.over || s >= d.under) continue
            d.cells[d.n >> 2].setComponent(d.n & 3, b * BLOCK)
            d.n++
          }
        }
      }
    for (const d of this.draws) (d.g.instanceCount = d.n * BLOCK), d.shadow || (d.mesh.visible = d.n > 0)
  }
  slot(i, j) { return (j & (SIDE - 1)) * SIDE + (i & (SIDE - 1)) }

  /** One square: how far each spot is from a wall, then what lies there. */
  lay(i, j) {
    const { world, wall, tile, sets } = this, { heights, physics, ground } = world, x0 = i * CELL, z0 = j * CELL, mx = x0 + CELL / 2, mz = z0 + CELL / 2, slot = this.slot(i, j), y0 = heights.at(mx, mz)
    let seed = mixed(Math.imul(i, 73856093) ^ Math.imul(j, 19349663))
    const r = () => (seed = mixed(seed + 0x6d2b79f5)) / 4294967296
    this.keys[slot] = i + ',' + j
    this.boxes[slot].center.set(mx, y0, mz)
    const solids = new Set()
    for (const a of [-1.6, 1.6]) for (const b of [-1.6, 1.6]) for (const o of physics.near(mx + a + Math.sign(a) * 2, mz + b + Math.sign(b) * 2)) {
      if (o.y0 > y0 + 0.5 || o.y1 < y0 + 0.3) continue
      if (hypot(o.x - mx, o.z - mz) < (o.r ?? hypot(o.a, o.b)) + 4.4) solids.add(o)
    }
    const meshes = this.meshes.filter(({ around: b }) => b.max.x > x0 - 1 && b.min.x < x0 + CELL + 1 && b.max.z > z0 - 1 && b.min.z < z0 + CELL + 1 && b.max.y > y0 - 1 && b.min.y < y0 + 4)
    // Metres to the nearest wall at every texel; walls of monuments are measured on a coarser grid
    wall.fill(9)
    const things = [], leaves = []
    for (let b = down((z0 - 3) / 8); b <= down((z0 + CELL + 3) / 8); b++) for (let a = down((x0 - 3) / 8); a <= down((x0 + CELL + 3) / 8); a++) for (const t of this.around.get(a * 65536 + b) ?? []) if (hypot(t.x - mx, t.z - mz) < t.what.r + 2.9) things.push(t)
    for (const o of solids)
      for (let q = 0, k = 0; q < TEXELS; q++) for (let p = 0; p < TEXELS; p++, k++) {
        const x = x0 + (p + 0.5) * T - o.x, z = z0 + (q + 0.5) * T - o.z
        let d
        if (o.r !== undefined) d = hypot(x, z) - o.r
        else {
          const u = x * o.c - z * o.s, v = x * o.s + z * o.c, a = absolute(u) - o.a, b = absolute(v) - o.b
          // The box of a jar or a basket is larger than its foot: an oval comes closer to the truth.
          d = o.a < 1.5 && o.b < 1.5 && least(o.a, o.b) > 0.25 ? (hypot(u / o.a, v / o.b) - 0.86) * least(o.a, o.b) : a > 0 && b > 0 ? hypot(a, b) : most(a, b)
        }
        if (d < wall[k]) wall[k] = d
      }
    if (meshes.length) this.monuments(meshes, x0, z0, y0)
    this.trees(mx, mz, leaves)
    const under = (x, z) => { let s = 0; for (const t of leaves) s += t.many * most(0, 1 - (hypot(x - t.x, z - t.z) / t.r) ** 2); return least(1.6, s) }
    for (let q = 0, k = 0; q < TEXELS; q++) for (let p = 0; p < TEXELS; p++, k++) {
      const x = x0 + (p + 0.5) * T, z = z0 + (q + 0.5) * T
      let wet = 0
      for (const t of things) if (t.what.wet) wet = most(wet, t.what.wet * least(1, 1.6 * most(0, 1 - hypot(x - t.x, z - t.z) / t.what.r)))
      tile[k * 4] = 255 * least(1, most(0, wall[k]) / 1.5)
      tile[k * 4 + 1] = 160 * least(1, under(x, z))
      tile[k * 4 + 2] = 255 * wet
      tile[k * 4 + 3] = 255
    }
    world.renderer.backend.device.queue.writeTexture({ texture: this.map, origin: [(i & (SIDE - 1)) * TEXELS, (j & (SIDE - 1)) * TEXELS] }, tile, { bytesPerRow: TEXELS * 4 }, [TEXELS, TEXELS])

    // ------------------------------------------------ things
    const put = {}, lists = {}
    for (const [name, s] of Object.entries(sets)) {
      const list = (lists[name] = [])
      put[name] = (x, y, z, size, yaw, kind, nx, nz, color, extra = 0) => { if (list.length < s.per && size > 0) list.push([x, y, z, size, yaw, kind + r() * 0.98, nx, nz, ...color, extra]) }
    }
    const rim = []
    for (let k = 0; k < TEXELS * TEXELS; k++) if (wall[k] > 0.03 && wall[k] < 0.42) rim.push(k)
    const dist = (x, z) => wall[least(TEXELS - 1, down((z - z0) / T)) * TEXELS + least(TEXELS - 1, down((x - x0) / T))]
    /** Where something may lie: height and slope, or null under a roof, inside walls, in water and on steps. built: on a floor made by people. */
    const spot = (x, z) => {
      if (dist(x, z) < 0.015) return null
      const y = heights.at(x, z), e = 0.5, nx = (heights.at(x - e, z) - heights.at(x + e, z)) / (2 * e), nz = (heights.at(x, z - e) - heights.at(x, z + e)) / (2 * e)
      if (y < 0.35) return null
      if (meshes.length) {
        const f = this.floor(meshes, x, z, y + 1.3)
        if (this.roof(meshes, x, z, most(f, y) + 0.25)) return null
        if (f > y - 0.02) {
          for (const [a, b] of [[0.16, 0], [-0.16, 0], [0, 0.16], [0, -0.16]]) if (absolute(this.floor(meshes, x + a, z + b, y + 1.3) - f) > 0.012) return null
          return { x, z, y: f, nx: 0, nz: 0, built: true }
        }
        if (physics.inHole(x, z)) return null
      }
      return { x, z, y, nx, nz, built: false }
    }
    const any = () => [x0 + r() * CELL, z0 + r() * CELL], foot = () => { const k = rim[down(r() * rim.length)]; return [x0 + ((k % TEXELS) + r()) * T, z0 + (down(k / TEXELS) + r()) * T] }
    const nameOf = (g) => g.kind.replace(/\d$/, ''), shade = (c, k) => c.map((v) => v * k)
    const area = CELL * CELL, edge = rim.length / (TEXELS * TEXELS) // share of the square that lies at the foot of a wall
    // Along walls three times as much lies as in the open; the middle of a street is kept clean by feet and wheels.
    const scatter = (column, many, fn) => {
      const tries = many * area
      for (let k = 0; k < tries; k++) {
        const low = rim.length && r() < 0.35 + edge, [x, z] = low ? foot() : any(), g = ground?.at(x, z) ?? { kind: 'drygrass', street: -9 }, bare = BARE[nameOf(g)] ?? BARE.earth
        const share = bare[column] / many, middle = g.street > 0 ? 1 - 0.8 * least(1, g.street / 1.4) : 1, heaps = cluster(x, z, 1.9, 7 + column) * 1.5
        if (r() > share * middle * heaps * (low ? 1.5 : 1)) continue
        const s = spot(x, z)
        if (!s || (s.built && column !== 3) || (s.built && dist(x, z) > 0.5 && r() < 0.85)) continue
        fn(s, g)
      }
    }
    const tones = [[0.34, 0.29, 0.22], [0.25, 0.22, 0.18], [0.38, 0.33, 0.25], [0.3, 0.225, 0.155], [0.2, 0.18, 0.155], [0.41, 0.375, 0.31]]
    scatter(0, 9, (s) => put.lumps(s.x, s.y, s.z, 0.006 + 0.017 * r() ** 3, r() * 6.28, PEBBLE, s.nx, s.nz, shade(tones[down(r() * 6)], 0.75 + r() * 0.4)))
    scatter(1, 1.2, (s) => put.lumps(s.x, s.y, s.z, 0.026 + 0.075 * r() ** 3, r() * 6.28, STONE, s.nx, s.nz, shade(tones[down(r() * 5)], 0.62 + r() * 0.35)))
    scatter(2, 5, (s, g) => put.lumps(s.x, s.y, s.z, (0.012 + 0.04 * r() ** 2.8) * (g.kind.startsWith('ploughed') ? 1.4 : 1), r() * 6.28, CLOD, s.nx, s.nz, shade(g.kind.startsWith('ploughed') || g.kind === 'garden' ? [0.28, 0.192, 0.126] : [0.3, 0.24, 0.17], 0.8 + r() * 0.4)))
    const straws = [[0.42, 0.34, 0.18], [0.36, 0.29, 0.165], [0.47, 0.4, 0.24], [0.27, 0.215, 0.135]]
    const straw = (s) => put.flat(s.x, s.y, s.z, 0.05 + 0.17 * r() ** 1.6, r() * 6.28, STRAW, s.nx, s.nz, shade(straws[down(r() * 4)], 0.8 + r() * 0.35))
    const twig = (s, k = 1) => put.flat(s.x, s.y, s.z, (0.06 + 0.2 * r() ** 2) * k, r() * 6.28, TWIG, s.nx, s.nz, shade([0.15, 0.115, 0.08], 0.7 + r() * 0.8))
    const heap = (s) => {
      const n = 3 + down(r() * 6), c = shade([0.135, 0.1, 0.055], 0.8 + r() * 0.7)
      for (let k = 0; k < n; k++) { const q = r() * 6.28, d = 0.07 * r() ** 0.5 * (n / 6); put.lumps(s.x + cosine(q) * d, s.y + (k > 4 ? 0.022 : 0), s.z + sine(q) * d, 0.021 + r() * 0.009, r() * 6.28, DUNG, s.nx, s.nz, shade(c, 0.85 + r() * 0.3)) }
    }
    // First what comes from trees and things near by, for that is what tells a story
    for (const t of leaves) {
      const [many, size, a, b, form] = t.leaf, n = many * 44 * least(1, (t.r / 3) ** 2) * t.near
      for (let k = 0; k < n; k++) {
        const low = rim.length && r() < 0.3, [x, z] = low ? foot() : any(), d = hypot(x - t.x, z - t.z) / t.r
        if (d > 1.35 || r() < d * d * 0.6 || cluster(x, z, 0.9, 3) < 0.34) continue
        const s = spot(x, z), q = r(), c = [0, 1, 2].map((v) => (a[v] + (b[v] - a[v]) * q) * (0.75 + r() * 0.12 + q * 0.3))
        if (!s || (ground?.at(x, z).street > 1.2 && r() < 0.6)) continue
        if (form === 2 && r() < 0.05 && size > 0.1) put.lumps(s.x, s.y, s.z, 0.036 + r() * 0.02, r() * 6.28, CONE, s.nx, s.nz, [0.2, 0.135, 0.085])
        else put.flat(s.x, s.y, s.z, size * (0.65 + r() * 0.55), r() * 6.28, form === 2 ? NEEDLE : form ? LOBED : LEAVES, s.nx, s.nz, c, r())
        if (k % 9 === 0) twig(s)
      }
    }
    for (const t of things) {
      const { r: reach, straw: a = 0, green = 0, wood = 0, sherds = 0, dung = 0 } = t.what
      const round = (n, fn) => { for (let k = 0; k < n; k++) { const q = r() * 6.28, d = reach * (0.35 + 0.65 * r()), x = t.x + cosine(q) * d, z = t.z + sine(q) * d; if (x < x0 || z < z0 || x >= x0 + CELL || z >= z0 + CELL) { r(); continue } const s = spot(x, z); if (s) fn(s) } }
      round(a, straw)
      round(wood, (s) => twig(s, 1.2))
      round(green, (s) => put.flat(s.x, s.y, s.z, 0.05 + r() * 0.08, r() * 6.28, LEAVES, s.nx, s.nz, shade([0.115, 0.14, 0.05], 0.7 + r() * 0.7), r()))
      round(sherds, (s) => put.lumps(s.x, s.y, s.z, 0.018 + 0.035 * r() ** 1.5, r() * 6.28, SHERD, s.nx, s.nz, shade([0.36, 0.17, 0.095], 0.75 + r() * 0.5)))
      if (r() < dung) round(1.4, (s) => heap(s))
    }
    // Beasts of burden on their way: one heap to about fifty square metres of road
    if (r() < 0.3) { const [x, z] = any(), g = ground?.at(x, z), s = g && g.street > 0.5 && g.kind !== 'square' && dist(x, z) > 0.8 ? spot(x, z) : null; if (s && !s.built) heap(s) }
    if (r() < 0.5) { const [x, z] = rim.length ? foot() : any(), g = ground?.at(x, z), s = g && /^(earth|lane|gravel|cobble|house|garden)/.test(g.kind) ? spot(x, z) : null; if (s && !s.built) put.lumps(s.x, s.y, s.z, 0.02 + 0.03 * r() ** 1.5, r() * 6.28, SHERD, s.nx, s.nz, shade([0.36, 0.17, 0.095], 0.7 + r() * 0.5)) }
    scatter(3, 7, (s, g) => { if (/^(slabs|opus|quay|square)/.test(g.kind) && r() < 0.35) return twig(s, 0.5); return r() < 0.86 ? straw(s) : twig(s) })

    // Weeds: they root where nobody treads, in the joint between wall and ground
    const joint = rim.filter((k) => wall[k] < 0.2)
    if (joint.length)
      for (let k = 0; k < 44; k++) {
        const q = joint[down(r() * joint.length)], x = x0 + ((q % TEXELS) + r()) * T, z = z0 + (down(q / TEXELS) + r()) * T, g = ground?.at(x, z)
        if (!g || r() > (BARE[nameOf(g)] ?? BARE.earth)[4] * 1.5 * most(0, cluster(x, z, 2.6, 21) - 0.36) * 2.2 || things.some((t) => t.what.door && hypot(t.x - x, t.z - z) < t.what.r)) continue
        const s = spot(x, z), b = r()
        if (s && !s.built) put.weeds(s.x, s.y, s.z, 0.05 + 0.2 * r() ** 2.2, r() * 6.28, down(b * b * 8), s.nx, s.nz, shade([0.84, 0.9, 0.78], 0.75 + r() * 0.4), r())
      }
    for (const [name, s] of Object.entries(sets)) {
      const list = lists[name].sort((a, b) => b[3] - a[3]), from = slot * s.per * 12
      s.data.fill(0, from, from + s.per * 12)
      list.forEach((item, k) => s.data.set(item, from + k * 12))
      for (let b = 0; b < s.per / BLOCK; b++) s.largest[(slot * s.per) / BLOCK + b] = list[b * BLOCK]?.[3] ?? 0
      s.attr.addUpdateRange(from, s.per * 12)
    }
  }
  /** Lowers wall[] to the distance from the walls of monuments, half a metre above their floor. */
  monuments(meshes, x0, z0, y0) {
    const { wall, hit } = this, n = 9, grid = new Float32Array(n * n), p = new THREE.Vector3()
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const x = x0 + (a * CELL) / (n - 1), z = z0 + (b * CELL) / (n - 1), y = most(y0, this.floor(meshes, x, z, y0 + 1.3)) + 0.5
      let d = 0.75
      for (const m of meshes) {
        p.set(x, y, z).applyMatrix4(m.inverse)
        const h = m.bvh.closestPointToPoint(p, hit, 0, d)
        // Half a metre straight down is the floor itself
        if (h && h.distance < d && absolute(h.point.y - p.y) < 0.4) d = h.distance
      }
      grid[b * n + a] = d
    }
    for (let q = 0, k = 0; q < TEXELS; q++) for (let c = 0; c < TEXELS; c++, k++) {
      const u = ((c + 0.5) * (n - 1)) / TEXELS, v = ((q + 0.5) * (n - 1)) / TEXELS, a = down(u), b = down(v), f = u - a, g = v - b, i = b * n + a
      const d = (grid[i] * (1 - f) + grid[i + 1] * f) * (1 - g) + (grid[i + n] * (1 - f) + grid[i + n + 1] * f) * g
      if (d < 0.7 && d < wall[k]) wall[k] = d
    }
  }
  cast(meshes, x, y, z, up, reach) {
    const { ray } = this
    let best = Infinity
    for (const m of meshes) {
      ray.origin.set(x, y, z).applyMatrix4(m.inverse)
      ray.direction.set(0, up, 0)
      const h = m.bvh.raycastFirst(ray, THREE.DoubleSide, 0, reach)
      if (h) best = least(best, h.distance)
    }
    return best
  }
  floor(meshes, x, z, from) { return from - this.cast(meshes, x, from, z, -1, 6) }
  roof(meshes, x, z, y) { return this.cast(meshes, x, y, z, 1, 40) < Infinity }
  /** Trees whose leaves reach this square. */
  trees(mx, mz, out) {
    const { plants } = this
    if (!plants?.cells) return
    const G = 256, i = down((mx + 8192) / 64), j = down((mz + 8192) / 64)
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
      if (a < 0 || b < 0 || a >= G || b >= G) continue
      for (let k = plants.cells[b * G + a]; k < plants.cells[b * G + a + 1]; k++) {
        const o = k * 8, x = plants.data[o], z = plants.data[o + 2], v = plants.variants[plants.kind[k]], leaf = LEAF[v.name]
        if (!leaf) continue
        const r = v.r * plants.data[o + 4] * 1.1, d = hypot(x - mx, z - mz)
        if (d < r * 1.35 + 2.9) out.push({ x, z, r, leaf, many: leaf[0], near: least(1, 1.5 - (0.8 * d) / (r + 2)) })
      }
    }
  }

  // ---------------------------------------------------------------- drawing

  /** from, to: metres to the square; over, under: size of the largest thing in a block; rest: whatever the finer shapes near by leave. */
  draw(set, geometry, material, { from, to, over = 0, under = Infinity, rest = false, shadow = false }) {
    const g = new THREE.InstancedBufferGeometry()
    for (const [k, a] of Object.entries(geometry.attributes)) g.setAttribute(k, a)
    g.setIndex(geometry.index)
    g.instanceCount = 0
    const m = material(shared(uniformArray(Array.from({ length: MOST / 4 }, () => new THREE.Vector4()), 'vec4'))), mesh = new THREE.Mesh(g, m.material)
    mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.visible = false
    mesh.renderOrder = 3
    mesh.name = 'litter'
    ;(shadow ? this.world.shadows.scene : this.world.scene).add(mesh)
    return { g, mesh, name: set, set: this.sets[set], from, to, over, under, rest, shadow, cells: m.cells.array, n: 0 }
  }
  /** One thing: where it lies, how large, which way, what. far(size): metres at which it is gone. */
  item(set, cells, far) {
    const { items } = this.sets[set], block = instanceIndex.div(uint(BLOCK)), k = uint(cells.element(int(block.div(uint(4)))).element(block.mod(uint(4)))).add(instanceIndex.mod(uint(BLOCK))).mul(uint(3))
    const a = items.element(k).toVar(), b = items.element(k.add(uint(1))).toVar(), c = items.element(k.add(uint(2))).toVar(), end = far(a.w)
    return { pos: a.xyz, size: a.w.mul(smoothstep(end, end.mul(0.72), a.xyz.distance(cameraPosition))).toVar(), full: a.w, kind: floor(b.y), seed: fract(b.y), turn: vec2(cos(b.x), sin(b.x)).toVar(), up: normalize(vec3(b.z, 1, b.w)), color: c.rgb, extra: c.w }
  }
  lumps(shadow = false) {
    return (cells) => {
      const m = new THREE.NodeMaterial(), q = this.item('lumps', cells, (s) => (shadow ? s.mul(1e4) : s.mul(620).add(2).min(33))), is = (k) => step(abs(q.kind.sub(k)), 0.5)
      m.lights = m.fog = false
      // Every corner goes in or out by its own amount: no two stones are alike. Pebbles and dung stay round.
      const own = fract(sin(float(vertexIndex).mul(12.9898).add(q.seed.mul(78.233))).mul(437.58)), rough = is(PEBBLE).mul(0.3).add(is(STONE).mul(0.2)).add(is(CLOD).mul(0.34)).add(is(DUNG).mul(0.18)).add(is(SHERD).mul(0.12)).add(is(CONE).mul(0.1))
      const flat = is(PEBBLE).mul(0.58).add(is(STONE).mul(0.6)).add(is(CLOD).mul(0.62)).add(is(DUNG).mul(0.8)).add(is(SHERD).mul(0.13)).add(is(CONE).mul(0.72)), chips = is(STONE).add(is(SHERD)).add(is(CLOD).mul(0.4))
      let v = positionGeometry.mul(own.sub(0.6).mul(rough).add(1))
      // Stones and sherds have broken faces: what lies beyond seven planes is cut off.
      for (let k = 0; k < 7; k++) {
        const a = q.seed.mul(41 + k * 17).add(k * 2.4), h = sin(q.seed.mul(97 + k * 31)).mul(0.7).add(k > 3 ? 0.8 : 0), side = normalize(vec3(cos(a), h, sin(a)))
        v = v.sub(side.mul(dot(v, side).sub(0.4 + (k % 4) * 0.07).max(0)).mul(chips)).toVar()
      }
      const long = q.seed.mul(0.5).add(is(CONE).mul(0.5)).add(1), l = vec3(v.x.mul(long), v.y.mul(flat), v.z)
      const place = vec3(l.x.mul(q.turn.x).add(l.z.mul(q.turn.y)), l.y, l.z.mul(q.turn.x).sub(l.x.mul(q.turn.y))).toVar()
      const lift = flat.mul(is(STONE).mul(-0.26).add(0.5)).toVar(), up = place.y.add(lift)
      const world = q.pos.add(vec3(place.x, up.sub(place.x.mul(q.up.x).add(place.z.mul(q.up.z))), place.z).mul(q.size))
      m.positionNode = shadow ? mix(q.pos, world, step(0.028, q.full)) : world
      if (shadow) {
        m.side = THREE.DoubleSide
        m.colorNode = vec4(dot(positionWorld, u.castDir).add(SHADOW_BIAS), 0, 0, 1)
        return { material: m, cells }
      }
      const colorV = q.color.toVarying('lC'), roundV = normalize(vec3(place.x, place.y.div(flat.max(0.2)), place.z)).toVarying('lN'), infoV = vec3(up.div(flat.mul(1.4)), is(PEBBLE).mul(0.62).add(is(DUNG).add(is(CONE)).mul(0.8)).add(is(CLOD).mul(0.4)).add(0.08), q.seed).toVarying('lI')
      m.colorNode = Fn(() => {
        const p = positionWorld, face = normalize(cross(dFdx(p), dFdy(p))).toVar(), v = cameraPosition.sub(p)
        face.mulAssign(dot(face, v).lessThan(0).select(float(-1), float(1)))
        const grain = noiseMap.sample(p.xz.add(p.y).mul(2.9).add(infoV.z)), n = normalize(mix(face, normalize(roundV), infoV.y).add(grain.rgb.sub(0.5).mul(0.5)))
        velocityOut.assign(motion(p))
        const albedo = mix(vec3(0.3, 0.245, 0.18), colorV, smoothstep(0.02, 0.5, infoV.x.add(grain.r.sub(0.5).mul(0.5)))).mul(grain.g.mul(0.9).add(0.55)).toVar()
        // Half sunk in, with dust on the lower side
        return vec4(lit({ albedo, normal: n, geo: n, rough: float(0.9), ao: smoothstep(-0.15, 0.75, infoV.x).mul(0.72).add(0.28) }), 1)
      })()
      return { material: m, cells }
    }
  }
  flat() {
    return (cells) => {
      const m = new THREE.NodeMaterial(), q = this.item('flat', cells, (s) => s.mul(330).add(5).min(33)), is = (k) => step(abs(q.kind.sub(k)), 0.5), leaf = is(LEAVES).add(is(LOBED)).toVar()
      m.lights = m.fog = false
      m.side = THREE.DoubleSide
      const t = positionGeometry.x, s = positionGeometry.z, d = q.pos.distance(cameraPosition)
      // Stalks are thinner than a pixel after a few steps: they get wider and fewer instead of flickering.
      const wide = mix(max(is(TWIG).mul(0.005).add(is(NEEDLE).mul(0.0022)).add(0.0035), d.mul(0.00115)), q.size.mul(is(LOBED).mul(0.46).add(0.3)), leaf), curl = q.extra.sub(0.25).mul(0.42).mul(leaf)
      const arch = t.mul(t.oneMinus()).mul(4), bend = arch.mul(q.seed.sub(0.5)).mul(q.size).mul(mix(float(0.16), float(0.1), leaf))
      const l = vec2(t.sub(0.5).mul(q.size), s.mul(wide).mul(step(1e-5, q.size)).add(bend))
      const y = arch.mul(curl.abs().mul(0.7).add(is(TWIG).mul(0.05)).add(0.03)).add(s.mul(s).mul(curl.max(0)).mul(0.6)).add(t.sub(0.5).mul(q.seed.sub(0.5)).mul(mix(float(0.05), float(0.25), leaf)).abs()).mul(q.size).add(0.0035)
      const at = vec2(l.x.mul(q.turn.x).add(l.y.mul(q.turn.y)), l.y.mul(q.turn.x).sub(l.x.mul(q.turn.y)))
      m.positionNode = q.pos.add(vec3(at.x, y.sub(at.x.mul(q.up.x).add(at.y.mul(q.up.z))), at.y))
      const colorV = q.color.toVarying('fC'), uvV = vec4(t, s, q.kind, q.seed).toVarying('fU')
      m.colorNode = Fn(() => {
        const p = positionWorld, x = uvV.x.mul(2).sub(1), z = uvV.y, lobed = step(2.5, uvV.z).mul(step(uvV.z, 3.5)), simple = step(1.5, uvV.z).mul(step(uvV.z, 2.5))
        // Outline: a pointed oval, or five lobes round the end of the stalk
        const a = atan(z, x.add(0.35)), five = length(vec2(x.add(0.35).div(1.35), z)).sub(cos(a.mul(5)).mul(0.19).add(0.72))
        const oval = abs(z).sub(sin(uvV.x.mul(PI)).pow(0.8).mul(0.95))
        Discard(max(oval.mul(simple), five.mul(lobed)).greaterThan(noise(5).sub(0.5).mul(0.16)))
        const v = cameraPosition.sub(p), face = normalize(cross(dFdx(p), dFdy(p))).toVar()
        face.mulAssign(dot(face, v).lessThan(0).select(float(-1), float(1)))
        velocityOut.assign(motion(p))
        const rib = smoothstep(0.12, 0.03, abs(z)).mul(max(simple, lobed)), spots = noiseMap.sample(uvV.xy.mul(0.21).add(uvV.w.mul(7.3)))
        const albedo = colorV.mul(rib.mul(0.22).add(1)).mul(spots.g.mul(0.8).add(0.6)).mul(face.y.lessThan(0).select(float(0.8), float(1)))
        const n = normalize(face.add(vec3(0, 0.35, 0)))
        return vec4(lit({ albedo, normal: n, geo: n, rough: float(0.82), gloss: float(0.5), ao: float(0.8), sss: vec3(0.35, 0.3, 0.15).mul(max(simple, lobed)) }), 1)
      })()
      return { material: m, cells }
    }
  }
  weeds() {
    return (cells) => {
      const { maps, head } = this.plants ?? {}, m = new THREE.NodeMaterial()
      m.lights = m.fog = false
      m.side = THREE.DoubleSide
      if (!maps) return { material: m, cells }
      const names = shared(uniformArray(['weeds', 'grass0', 'weeds', 'grass1', 'fern', 'thistle', 'wisp', 'yellow'].map((n) => head.layers[n]), 'float'))
      const q = this.item('weeds', cells, (s) => s.mul(120).add(9).min(33)), corner = attribute('corner', 'vec2'), look = names.element(int(q.kind)), broad = step(abs(q.kind.sub(1)), 1.5).mul(step(0.5, abs(q.kind.sub(1)))).toVar()
      const v = positionGeometry, h = q.size, wide = h.mul(broad.mul(0.7).add(1.1)), lean = vec2(q.up.x, q.up.z).add(q.extra.sub(0.5).mul(0.3)).mul(h).mul(corner.y.mul(corner.y))
      const x = v.x.mul(q.turn.x).add(v.z.mul(q.turn.y)).mul(wide).add(lean.x), z = v.z.mul(q.turn.x).sub(v.x.mul(q.turn.y)).mul(wide).add(lean.y)
      const place = q.pos.add(vec3(x, v.y.mul(h).sub(h.mul(0.06)), z)).toVar()
      m.positionNode = place
      m.colorNode = bladeColor(maps, { corner, look, place, foot: q.pos, tint: q.color, root: vec3(0.17, 0.14, 0.095), name: 'w' })
      return { material: m, cells }
    }
  }
}

// ------------------------------------------------------------------ shapes

/** A ball of 20 or 80 faces, radius 1, corners shared so that they can be moved. */
function lump(detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, seen = new Map(), pos = [], idx = []
  for (let k = 0; k < p.count; k++) {
    const key = [p.getX(k), p.getY(k), p.getZ(k)].map((v) => Math.round(v * 1000)).join()
    if (!seen.has(key)) { seen.set(key, pos.length / 3); pos.push(p.getX(k), p.getY(k), p.getZ(k)) }
    idx.push(seen.get(key))
  }
  return shape(pos, idx)
}
/** A strip along x (0..1) and z (−1..1) of four pieces. */
function strip() {
  const pos = [], idx = []
  for (let k = 0; k <= 4; k++) for (const z of [-1, 1]) pos.push(k / 4, 0, z)
  for (let k = 0; k < 4; k++) { const o = k * 2; idx.push(o, o + 1, o + 3, o, o + 3, o + 2) }
  return shape(pos, idx)
}
/** Three crossed cards that lean outwards. */
function cards() {
  const pos = [], corner = [], idx = []
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * PI + 0.3, c = cosine(a), s = sine(a), o = pos.length / 3, off = (k - 1) * 0.12, tilt = [0.24, -0.2, 0.15][k]
    for (const [x, y] of [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]]) { const z = off + tilt * y; pos.push(x * c - z * s, y, x * s + z * c); corner.push(x + 0.5, y) }
    idx.push(o, o + 1, o + 3, o, o + 3, o + 2)
  }
  const g = shape(pos, idx)
  g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2))
  return g
}
function shape(pos, idx) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  return g
}
