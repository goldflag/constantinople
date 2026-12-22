// The land beyond the walkable map, out to 130 km: the Princes' Islands, the Asian hills, the upper Bosphorus, Thrace, the mountains
// south of the Marmara and the Bithynian Olympus. Heights come from public/data/far.bin (tools/geo/far.mjs).
//
// One draw call: a quadtree of patches like the one in terrain.js, around the square of the inner map. Along that square the two meet
// exactly, because the difference between both height maps is added to the far one and fades out over 700 m. Every patch has a
// skirt, so that neighbours of different size never let the sky through. What grows there is painted: woods, scrub, parcels
// of field, bare capes. That pattern is conjecture; the lie of the land is modern and only cleared of its fills. A second draw
// call puts single crowns on the first two kilometres when the eye is close to the border of the inner map.
import * as THREE from 'three/webgpu'
import {
  Discard, Fn, If, attribute, cameraPosition, clamp, dFdx, dFdy, dot, float, floor, fract, length, log2, max, min, mix, normalize, positionGeometry, positionWorld,
  sin, cos, smoothstep, step, texture, vec2, vec3, vec4,
} from 'three/tsl'
import { lit, motion, u } from '../engine/shading.js'
import { noiseMap, velocityOut } from '../engine/archmat.js'

export const REACH = 131072 // half the width of the far relief, metres
/** The earth's curve: how far things sink below the plane of the eye, with the usual bending of light. Nothing within 8 km. */
const R2 = 14.86e6
export const sink = (xz) => {
  const d = length(xz.sub(cameraPosition.xz))
  return d.mul(d).div(R2).mul(smoothstep(8000, 30000, d))
}
const sinkAt = (d) => { const t = Math.min(1, Math.max(0, (d - 8000) / 22000)); return ((d * d) / R2) * t * t * (3 - 2 * t) }

export async function loadFar(base) {
  const get = async (f) => { const r = await fetch(base + f); if (!r.ok || r.headers.get('content-type')?.includes('html')) throw new Error(f); return r }
  const [info, ring, layers, raw] = await Promise.all([
    get('far.json').then((r) => r.json()),
    get('far.webp').then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).catch(() => null),
    fetch(base + '../tex/index.json').then((r) => r.json()).then((j) => j.layers),
    get('far.bin').then((r) => r.arrayBuffer()),
  ])
  const head = new Uint8Array(raw), b = head[0] === 31 && head[1] === 139 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : head
  let at = 0
  const levels = info.levels.map(({ size: n, cell, x0, z0, unit }) => {
    const h = new Float32Array(n * n), hi = at + n * n
    for (let j = 0, k = 0; j < n; j++)
      for (let i = 0; i < n; i++, k++) {
        const v = b[at + k] | (b[hi + k] << 8), d = v & 1 ? -((v + 1) >> 1) : v >> 1
        h[k] = d + (i && j ? h[k - 1] + h[k - n] - h[k - n - 1] : i ? h[k - 1] : j ? h[k - n] : 0)
      }
    for (let k = 0; k < n * n; k++) h[k] *= unit
    at += 2 * n * n
    return { size: n, cell, x0, z0, h }
  })
  /** Height from one level on the CPU. */
  const read = ({ size: n, cell, x0, z0, h }, x, z) => {
    const a = Math.min(Math.max((x - x0) / cell, 0), n - 1.001), c = Math.min(Math.max((z - z0) / cell, 0), n - 1.001), i = a | 0, j = c | 0, u = a - i, v = c - j, k = j * n + i
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n] * (1 - u) + h[k + n + 1] * u) * v
  }
  const heightAt = (x, z) => {
    const m = Math.max(Math.abs(x), Math.abs(z))
    return read(levels[m < 19000 ? 0 : m < 62000 ? 1 : 2], x, z)
  }
  const albedo = Object.fromEntries(layers.map((l) => [l.name, l.albedo]))
  return { levels, at: heightAt, ring, albedo }
}

const QUADS = 32, ROOT = REACH * 2, DEPTH = 10, KNOWN = 7, K = 9 // K: a patch of size s is used up to s · K metres away
const PLACE = 16, SIDE = 16 // metres between the places for crowns, places along one side of a tile
const LAP = 26 // so far inside the border tools/plants/scatter.mjs plants nothing
const RING = { cell: 4, lap: 16, deep: 288, long: 4640 } // far.webp, see tools/geo/far.mjs
const hash = (p) => fract(sin(vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)))).mul(43758.5453))
const turn = (v, a) => { const c = cos(a), s = sin(a); return vec2(v.x.mul(c).add(v.y.mul(s)), v.y.mul(c).sub(v.x.mul(s))) }

export class Horizon {
  constructor(scene, far, terrain, field) {
    this.far = far
    const inner = (this.inner = { lo: field.x0, hi: field.x0 + field.size * field.cell, last: field.x0 + (field.size - 1) * field.cell })
    const maps = far.levels.map(({ size, h }) => {
      const half = new Uint16Array(h.length), f = THREE.DataUtils.toHalfFloat
      for (let k = 0; k < h.length; k++) half[k] = f(h[k])
      const t = new THREE.DataTexture(half, size, size, THREE.RedFormat, THREE.HalfFloatType)
      t.minFilter = THREE.LinearMipmapLinearFilter
      t.magFilter = THREE.LinearFilter
      t.generateMipmaps = true
      t.needsUpdate = true
      return texture(t)
    })
    /** Height of one level at xz, softened to `wide` metres. */
    const sample = (i, xz, wide) => {
      const { size, cell, x0 } = far.levels[i]
      return maps[i].sample(xz.sub(x0).div(cell).add(0.5).div(size)).level(log2(max(wide.div(cell), 1))).r
    }
    const blended = (xz, wide) => {
      const m = max(xz.x.abs(), xz.y.abs()), h = sample(0, xz, wide).toVar()
      If(m.greaterThan(17500), () => {
        h.assign(mix(h, sample(1, xz, wide), smoothstep(17500, 19800, m)))
        If(m.greaterThan(58000), () => { h.assign(mix(h, sample(2, xz, wide), smoothstep(58000, 64000, m))) })
      })
      return h
    }
    const outside = (xz) => length(max(xz.abs().sub(inner.hi), 0))
    const outer = (xz, wide) => {
      const h = blended(xz, wide), e = outside(xz)
      If(e.lessThan(700), () => {
        const edge = clamp(xz, inner.lo, inner.hi)
        h.addAssign(terrain.heightNode(clamp(xz, inner.lo, inner.last)).sub(sample(0, edge, wide)).mul(smoothstep(700, 0, e)))
      })
      return h
    }
    this.outerNode = outer
    /** Height at xz anywhere: the inner map inside its square, the far relief around it. */
    this.heightNode = (xz) => {
      const h = float(0).toVar()
      If(max(xz.x.abs(), xz.y.abs()).lessThan(inner.last), () => { h.assign(terrain.heightNode(xz)) }).Else(() => { h.assign(outer(xz, float(1))) })
      return h
    }

    // ---- what grows where
    const lerp = (a, b, k, t = [1, 1, 1]) => a.map((v, i) => (v + (b[i] - v) * k) * t[i]), L = far.albedo
    // The same mixtures as in tools/layout/ground.mjs
    const stubble = lerp(L.drygrass, L.dirt, 0.28, [1.12, 1.08, 0.98]), plough = lerp(L.soil, L.dirt, 0.24, [1.55, 1.42, 1.25]), dry = lerp(L.drygrass, L.dirt, 0.24), scrub = lerp(L.drygrass, L.grass, 0.36, [0.92, 0.95, 0.9])
    // For the first kilometre a picture carries the blocks, hedges and woods of the inner map on across the border (far.webp).
    if (far.ring) {
      const t = (this.ring = new THREE.Texture(far.ring))
      t.flipY = false
      t.colorSpace = THREE.SRGBColorSpace
      t.minFilter = THREE.LinearMipmapLinearFilter
      t.generateMipmaps = true
      t.anisotropy = 8
      t.needsUpdate = true
    }
    const ringMap = far.ring && texture(this.ring)
    /** Colour and wood (0…1) from that picture. dx, dy: how xz changes from pixel to pixel; without them the finest level. */
    const ringAt = (xz, dx, dy) => {
      const { cell, lap, deep, long } = RING, a = xz.abs(), side = a.x.greaterThan(a.y), swap = (v) => side.select(v.yx, v)
      const q = swap(xz).toVar(), strip = side.select(float(2), float(0)).add(step(0, q.y)), span = vec2(cell * long, cell * deep * 4)
      const uv = vec2(q.x.div(cell * long).add(0.5), clamp(q.y.abs().sub(inner.hi).div(cell).add(lap), 0.5, deep - 0.5).div(deep).add(strip).div(4))
      const t = dx ? ringMap.sample(uv).grad(swap(dx).div(span), swap(dy).div(span)) : ringMap.sample(uv).level(0)
      return vec4(t.rgb, t.a.mul(2).sub(1).clamp(0, 1))
    }
    /** 0 where the picture holds, 1 where the pattern below has taken over, patch by patch. */
    const beyond = (xz, level) => {
      const e = outside(xz), n = noiseMap.sample(xz.div(900))
      return max(smoothstep(400, 760, e.add((level === undefined ? n : n.level(level)).g.sub(0.5).mul(700))), smoothstep(820, 980, e))
    }
    /** Share of wood, 0…1. `n`: samples of the noise map at four scales. */
    const wooded = (xz, h, slope, n) => {
      const north = smoothstep(-5000, -21000, xz.y).mul(0.13), high = smoothstep(50, 260, h).mul(0.13), steep = smoothstep(0.05, 0.3, slope).mul(0.2)
      const south = smoothstep(33000, 41000, xz.y).mul(0.22), plain = smoothstep(-7000, -15000, xz.x).mul(smoothstep(-16000, -6000, xz.y)).mul(0.1)
      const isle = smoothstep(8600, 9200, xz.y).mul(smoothstep(15000, 13500, xz.x)).mul(smoothstep(20500, 19500, xz.y)).mul(0.16)
      const v = n[0].r.mul(0.5).add(n[1].g.mul(0.34)).add(n[2].b.mul(0.16)).add(n[3].r.sub(0.5).mul(0.13)).add(north).add(high).add(steep).add(south).add(isle).sub(plain).sub(0.06)
      return smoothstep(0.525, 0.575, v).mul(smoothstep(1.2, 4, h)).mul(smoothstep(1950, 1700, h))
    }
    /** The same in the vertex shaders, where the picture counts as well. */
    const woods = (xz, h, slope, level) => {
      const own = wooded(xz, h, slope, patterns(xz, float(level)))
      return ringMap ? mix(ringAt(xz).a.mul(smoothstep(1.2, 3, h)), own, beyond(xz, 0)) : own
    }
    const patterns = (xz, level) => {
      const s = [xz.div(8700), turn(xz, float(0.6)).div(2900), turn(xz, float(1.9)).div(610), xz.div(190)].map((c) => noiseMap.sample(c))
      return level ? s.map((t) => t.level(level)) : s
    }
    /** Chance of a single tree on open ground. */
    const lone = (h) => smoothstep(1.5, 4, h).mul(0.045)
    /** Shade of the crowns below: they are not in the shadow maps. */
    const shade = (xz, h, wood, d) => {
      const dark = float(0).toVar(), away = vec2(u.sunDir.x, u.sunDir.z).div(u.sunDir.y.negate())
      If(d.lessThan(2300), () => {
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const c = floor(xz.sub(away.mul(4)).div(PLACE).sub(0.5)).add(vec2(i, j)), a = hash(c.mul(0.37)), b = hash(c.mul(0.73).add(5.1)), size = b.y.mul(0.5).add(0.72).mul(wood.mul(0.45).add(1))
          const q = xz.sub(c.add(a.xy.mul(0.9)).mul(PLACE)).div(size), along = clamp(dot(q, away).div(dot(away, away)).div(8), 0, 1)
          dark.assign(max(dark, smoothstep(6.4, 4.2, length(q.sub(away.mul(along.mul(8))))).mul(step(b.x, max(wood.mul(0.97), lone(h))))))
        }
      })
      return dark.mul(smoothstep(2300, 1700, d))
    }

    // ---- the relief
    const pos = [], idx = [], n1 = QUADS + 1
    for (let j = 0; j <= QUADS; j++) for (let i = 0; i <= QUADS; i++) pos.push(i / QUADS, 0, j / QUADS)
    for (let j = 0; j < QUADS; j++) for (let i = 0; i < QUADS; i++) {
      const a = j * n1 + i, b = a + 1, c = a + n1, d = c + 1
      ;(i + j) % 2 ? idx.push(a, c, b, b, c, d) : idx.push(a, c, d, a, d, b)
    }
    for (const at of [(i) => [i, 0], (i) => [QUADS, i], (i) => [QUADS - i, QUADS], (i) => [0, QUADS - i]])
      for (let i = 0; i < QUADS; i++) {
        const [a, b] = [at(i), at(i + 1)], o = pos.length / 3
        pos.push(a[0] / QUADS, 1, a[1] / QUADS, b[0] / QUADS, 1, b[1] / QUADS)
        const p = a[1] * n1 + a[0], q = b[1] * n1 + b[0]
        idx.push(p, q, o, q, o + 1, o)
      }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    this.nodes = new Float32Array(1500 * 4)
    this.nodeAttr = new THREE.InstancedBufferAttribute(this.nodes, 4)
    this.nodeAttr.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('node', this.nodeAttr)
    const m = new THREE.NodeMaterial()
    m.lights = m.fog = false
    m.side = THREE.DoubleSide
    const node = attribute('node', 'vec4')
    const placed = Fn(() => {
      const local = positionGeometry.xz, first = local.mul(node.z).add(node.xy)
      const k = smoothstep(node.w.mul(0.7), node.w.mul(0.93), vec3(first.x, 0, first.y).distance(cameraPosition))
      const q = local.sub(fract(local.mul(QUADS / 2)).mul(2 / QUADS).mul(k)).mul(node.z).add(node.xy).toVar()
      const d = vec3(q.x, 0, q.y).distance(cameraPosition), wide = d.div(K * QUADS).mul(1.3).toVar(), h = outer(q, wide).toVar()
      // Woods stand up from the ground, with an uneven top.
      const e = outside(q), slope = outer(q.add(vec2(60, 0)), wide).sub(h).abs().add(outer(q.add(vec2(0, 60)), wide).sub(h).abs()).div(80)
      const top = noiseMap.sample(q.div(310)).level(log2(max(wide.mul(512 / 310), 1))).r
      const wood = woods(q, h, slope, 1).mul(smoothstep(20, 200, e)).mul(smoothstep(1500, 2300, d))
      return vec4(q.x, h.add(wood.mul(top.sub(0.5).mul(14).add(8))).sub(positionGeometry.y.mul(node.z.mul(0.03).add(1))), q.y, h)
    })().toVar()
    const rest = placed.xz.toVarying('vFar')
    m.positionNode = vec3(placed.x, placed.y.sub(sink(placed.xz)), placed.z)

    const palette = { stubble, plough, dry, scrub }
    /** Colour of the open country and the woods. Returns { albedo, wood, bend }. */
    const country = (xz, h, grade, dist, view) => {
      const slope = length(grade), n = patterns(xz)
      const wood = wooded(xz, h, slope, n).toVar()
      const big = noiseMap.sample(xz.mul(0.0043)).toVar(), mid = noiseMap.sample(xz.mul(0.031)).toVar()
      // Parcels: strips of 60–200 m with crooked borders, in blocks of some 600 m that lie in different directions.
      const wander = noiseMap.sample(xz.div(2100)).rg.sub(0.5).mul(1.7), bent = xz.add(vec2(n[2].r, n[2].a).sub(0.5).mul(150)).add(vec2(n[3].g, n[3].b).sub(0.5).mul(22))
      const block = floor(xz.div(640).add(wander)).toVar(), b = hash(block), q = turn(bent, b.x.mul(3.1416)).div(vec2(b.y.mul(90).add(130), b.z.mul(40).add(60))).toVar()
      q.x.addAssign(hash(vec2(floor(q.y), b.x.mul(50))).x.mul(7))
      const id = hash(floor(q).add(block.mul(13.7))), f = fract(q), border = min(min(f.x, f.x.oneMinus()).mul(150), min(f.y, f.y.oneMinus()).mul(80))
      const crop = mix(mix(vec3(...palette.stubble), vec3(...palette.dry), step(0.36, id.x)), mix(vec3(...palette.plough), vec3(...palette.scrub), step(0.72, id.x)), step(0.52, id.x)).mul(id.y.mul(0.24).add(0.88))
      const hedge = smoothstep(8, 2, border).mul(step(0.4, id.z)).mul(smoothstep(0.42, 0.56, mid.r))
      const mean = vec3(...palette.stubble).mul(0.36).add(vec3(...palette.dry).mul(0.16)).add(vec3(...palette.plough).mul(0.2)).add(vec3(...palette.scrub).mul(0.28))
      // A parcel narrower than two pixels is only its mean.
      const foot = dist.mul(0.0012).div(max(view.y, 0.004)), sharp = smoothstep(420, 90, foot)
      const field = mix(mean, mix(crop, vec3(0.115, 0.12, 0.055), hedge), sharp)
      // Rough grazing and scrub where it is too steep or too high for the plough.
      const wild = smoothstep(0.42, 0.56, n[1].r.mul(0.6).add(n[2].g.mul(0.4)).add(smoothstep(0.03, 0.14, slope).mul(0.3)).add(smoothstep(60, 200, h).mul(0.12)).add(n[3].a.sub(0.5).mul(0.12)))
      const heath = mix(vec3(...palette.dry), vec3(...palette.scrub), smoothstep(0.35, 0.65, mid.g.mul(0.3).add(n[2].r.mul(0.35)).add(n[1].a.mul(0.35)))).mul(0.92).toVar()
      heath.assign(mix(heath, vec3(0.175, 0.165, 0.075), smoothstep(0.5, 0.7, n[1].b.mul(0.5).add(n[3].b.mul(0.5))).mul(0.55)))
      const open = mix(field, heath, wild).toVar()
      open.mulAssign(big.r.sub(0.5).mul(0.35).add(mid.g.sub(0.5).mul(0.3)).add(1))
      // Bushes and lone trees stand thick on the edge of the woods and thinly everywhere.
      const loose = smoothstep(0.6, 0.7, mid.b.add(wild.mul(0.07)).add(big.g.sub(0.5).mul(0.35)).add(n[3].r.sub(0.5).mul(0.25)))
      open.assign(mix(open, vec3(0.105, 0.112, 0.05), loose.mul(0.7)))
      const bare = smoothstep(0.24, 0.5, slope).mul(smoothstep(45, 12, h)).mul(smoothstep(0.35, 0.6, big.b)).add(smoothstep(1500, 2000, h).mul(0.8)).min(1)
      open.assign(mix(open, vec3(0.27, 0.235, 0.18), bare))
      // Oak and chestnut on most hills, darker pine on dry and stony ground.
      const pine = smoothstep(0.45, 0.6, n[0].b.mul(0.5).add(n[2].a.mul(0.5)))
      const leaf = mix(vec3(0.112, 0.122, 0.047), vec3(0.07, 0.086, 0.041), pine).mul(big.g.sub(0.5).mul(0.6).add(mid.r.sub(0.5).mul(1.1)).add(n[3].g.sub(0.5).mul(1.3)).add(1).max(0.3))
      const sand = smoothstep(2, 0.8, h.add(mid.g.sub(0.5).mul(1.2))).toVar()
      if (ringMap) {
        const near = ringAt(xz, dFdx(xz), dFdy(xz)).toVar(), k = beyond(xz).toVar(), fine = noiseMap.sample(turn(xz, float(0.6435)).mul(0.11)).g
        // tone() in ground.js
        open.assign(mix(near.rgb.mul(big.g.sub(0.5).mul(0.5).add(mid.r.sub(0.5).mul(0.42)).add(fine.sub(0.5).mul(0.34)).add(1)), open, k))
        wood.assign(mix(near.a.mul(smoothstep(1.2, 3, h)), wood, k))
        sand.mulAssign(k)
      }
      // Close enough to see single crowns, there is a floor between them: leaves and moss, as in ground.js.
      const under = smoothstep(2300, 1700, length(xz.sub(cameraPosition.xz))).mul(wood).toVar()
      const floorOf = mix(vec3(0.118, 0.084, 0.046), vec3(0.07, 0.078, 0.03), smoothstep(0.42, 0.62, mid.g))
      const albedo = mix(open, mix(leaf, floorOf, under.mul(0.85)), wood).toVar()
      albedo.assign(mix(albedo, vec3(...L.sand).mul(0.92), sand))
      return { albedo, wood, under, bend: vec2(mid.r.add(big.r), mid.g.add(big.b)).sub(1).mul(wood.mul(0.9).add(0.1)) }
    }
    /** Slope of the ground, softened to what a pixel covers. */
    const gradeAt = (xz, h, wide) => {
      const s = max(wide, 16)
      return vec2(outer(xz.add(vec2(s, 0)), wide).sub(outer(xz.sub(vec2(s, 0)), wide)), outer(xz.add(vec2(0, s)), wide).sub(outer(xz.sub(vec2(0, s)), wide))).div(s.mul(2))
    }
    m.colorNode = Fn(() => {
      const xz = rest, p = positionWorld, eye = cameraPosition.sub(p), dist = length(eye).toVar(), view = eye.div(dist)
      const wide = dist.mul(0.004).toVar(), h = outer(xz, wide).toVar(), grade = gradeAt(xz, h, wide).toVar()
      const { albedo, wood, under, bend } = country(xz, h, grade, dist, view)
      const e = outside(xz)
      velocityOut.assign(motion(p))
      albedo.mulAssign(shade(xz, h, wood, length(xz.sub(cameraPosition.xz))).mul(-0.55).mul(step(6, e)).add(1))
      const flat = normalize(vec3(grade.x.negate(), 1, grade.y.negate())).toVar()
      const n = normalize(vec3(bend.x.sub(grade.x), 1, bend.y.sub(grade.y)))
      return vec4(lit({ albedo, normal: n, geo: flat, rough: float(0.95), ao: wood.mul(-0.2).sub(under.mul(0.3)).add(1), sky: float(1), gloss: wood.mul(-0.7).add(1) }), 1)
    })()
    this.mesh = new THREE.Mesh(g, m)
    this.mesh.frustumCulled = false
    this.mesh.name = 'far relief'
    scene.add(this.mesh)
    this.crowns(scene, { outer, woods, lone, edge: inner.hi })

    // Height bounds of the quadtree down to patches of 2 km.
    this.bounds = []
    const n = 1 << KNOWN, s = ROOT / n
    let lo = new Float32Array(n * n), hi = new Float32Array(n * n)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * s - REACH, z = j * s - REACH, l = far.levels[Math.max(Math.abs(x + s / 2), Math.abs(z + s / 2)) < 64000 ? 1 : 2]
      let a = 1e9, b = -1e9
      for (let v = 0; v <= s; v += l.cell) for (let u = 0; u <= s; u += l.cell) {
        const c = Math.min(l.size - 1, (x + u - l.x0) / l.cell), r = Math.min(l.size - 1, (z + v - l.z0) / l.cell), y = l.h[r * l.size + c]
        if (y < a) a = y
        if (y > b) b = y
      }
      lo[j * n + i] = a - 25
      hi[j * n + i] = b + (b > -3 ? 40 : 3)
    }
    this.bounds.unshift([lo, hi])
    for (let c = n / 2; c >= 1; c /= 2) {
      const a = new Float32Array(c * c), b = new Float32Array(c * c)
      for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) {
        const k = [0, 1].flatMap((q) => [0, 1].map((r) => (j * 2 + q) * c * 2 + i * 2 + r))
        a[j * c + i] = Math.min(...k.map((x) => lo[x]))
        b[j * c + i] = Math.max(...k.map((x) => hi[x]))
      }
      this.bounds.unshift([a, b])
      lo = a
      hi = b
    }
    this.frustum = new THREE.Frustum()
    this.m4 = new THREE.Matrix4()
    this.box = new THREE.Box3()
  }

  /** Single crowns beyond the border, for an eye near it: tiles of 256 m with 256 places each. The shader decides which are taken. */
  crowns(scene, { outer, woods, lone, edge }) {
    const SIZE = PLACE * SIDE, ball = new THREE.IcosahedronGeometry(1, 0), unique = [], faces = []
    const p = ball.attributes.position
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i)
      let k = unique.findIndex((w) => w.distanceTo(v) < 1e-3)
      if (k < 0) k = unique.push(v) - 1
      faces.push(k)
    }
    const pos = [], seat = [], idx = []
    for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
      const o = pos.length / 3
      for (const v of unique) (pos.push(v.x, v.y, v.z), seat.push(i, j))
      for (const f of faces) idx.push(o + f)
    }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('seat', new THREE.Float32BufferAttribute(seat, 2))
    g.setIndex(idx)
    this.tiles = new Float32Array(260 * 2)
    this.tileAttr = new THREE.InstancedBufferAttribute(this.tiles, 2)
    this.tileAttr.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('tile', this.tileAttr)
    const m = new THREE.NodeMaterial()
    m.lights = m.fog = false
    const cell = attribute('tile', 'vec2').add(attribute('seat', 'vec2')), luck = hash(cell.mul(0.37)).toVar(), more = hash(cell.mul(0.73).add(5.1)).toVar()
    const at = cell.add(luck.xy.mul(0.9)).mul(PLACE).toVar()
    const crown = Fn(() => {
      const one = float(20), h = outer(at, one).toVar(), slope = outer(at.add(vec2(60, 0)), one).sub(h).abs().add(outer(at.add(vec2(0, 60)), one).sub(h).abs()).div(80)
      const wood = woods(at, h, slope, 0), d = length(at.sub(cameraPosition.xz))
      const on = step(more.x, max(wood.mul(0.97), lone(h))).mul(step(-LAP, max(at.x.abs(), at.y.abs()).sub(edge))).mul(smoothstep(2300, 1700, d))
      return vec4(h, on.mul(more.y.mul(0.5).add(0.72)).mul(wood.mul(0.45).add(1)), wood, 0)
    })().toVar()
    const size = crown.y.mul(vec3(5.4, 4.4, 5.4)), b = positionGeometry, lump = sin(b.x.mul(9).add(luck.x.mul(40))).add(sin(b.z.mul(11).add(luck.y.mul(40)))).mul(0.17).add(1)
    const a = luck.z.mul(6.283), shape = vec3(turn(b.xz, a), b.y).xzy.mul(lump).mul(size)
    m.positionNode = vec3(at.x, crown.x.add(crown.y.mul(4.6)), at.y).add(shape)
    const out = shape.div(size.max(0.01)).toVarying('vCrown'), tone = vec3(luck.z, more.z, more.y).toVarying('vTone')
    m.colorNode = Fn(() => {
      const p = positionWorld, v = normalize(cameraPosition.sub(p)), n0 = normalize(out).toVar()
      // Clumps of leaves about 2 m wide: they fray the outline, and their upper sides catch the sun.
      const leaf = noiseMap.sample(vec2(p.x.add(p.z.mul(0.7)), p.y.add(p.z.mul(0.4))).mul(0.06)).toVar(), fine = noiseMap.sample(vec2(p.x.sub(p.z), p.y).mul(0.13)).toVar()
      Discard(dot(n0, v).add(leaf.b.sub(0.5).mul(1.5)).add(fine.g.sub(0.5).mul(0.7)).lessThan(0.2))
      const n = normalize(n0.add(vec3(leaf.r.sub(0.5), fine.r.sub(0.5).add(0.12), leaf.g.sub(0.5)).mul(2.6)))
      velocityOut.assign(motion(p))
      const color = mix(mix(vec3(0.105, 0.126, 0.043), vec3(0.066, 0.088, 0.038), step(0.62, tone.x)), vec3(0.17, 0.142, 0.045), step(0.96, tone.y)).mul(tone.z.mul(0.5).add(0.75)).mul(fine.b.mul(0.9).add(0.55))
      return vec4(lit({ albedo: color, normal: n, geo: n0, rough: float(0.9), ao: n0.y.mul(0.35).add(0.6).add(leaf.b.sub(0.5)).clamp(0.2, 1), sky: float(1), gloss: float(0.25), sss: vec3(0.2, 0.24, 0.08) }), 1)
    })()
    this.trees = new THREE.Mesh(g, m)
    this.trees.frustumCulled = false
    this.trees.visible = false
    this.trees.name = 'far crowns'
    this.tileSize = SIZE
    scene.add(this.trees)
  }

  /** True if the square is well above the sea. Squares that touch the inner map are not judged here. */
  dry(x, z, size) {
    if (x < -REACH || z < -REACH || x + size > REACH || z + size > REACH) return false
    const s = ROOT >> KNOWN, n = 1 << KNOWN, lo = this.bounds[KNOWN][0]
    for (let j = Math.floor((z + REACH) / s); j < (z + size + REACH) / s; j++) for (let i = Math.floor((x + REACH) / s); i < (x + size + REACH) / s; i++) if (lo[j * n + i] < 1) return false
    return true
  }

  update(camera) {
    const { frustum, m4, box, nodes, bounds, inner } = this, eye = camera.position
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    let n = 0
    const visit = (level, i, j) => {
      const s = ROOT / (1 << level), x = i * s - REACH, z = j * s - REACH, d = level > KNOWN ? level - KNOWN : 0, k = (j >> d) * (1 << (level - d)) + (i >> d), [lo, hi] = bounds[level - d]
      if (x >= inner.lo && z >= inner.lo && x + s <= inner.hi && z + s <= inner.hi) return
      // The floor of the open sea is out of sight.
      if (hi[k] < -20) return
      box.min.set(x, 0, z)
      box.max.set(x + s, 0, z + s)
      const near = box.distanceToPoint(eye), reach = near + s * 1.5
      box.min.y = lo[k] - sinkAt(reach)
      box.max.y = hi[k]
      if (!frustum.intersectsBox(box)) return
      const overlaps = x < inner.hi && z < inner.hi && x + s > inner.lo && z + s > inner.lo
      if (overlaps || (level < DEPTH && box.distanceToPoint(eye) < (s / 2) * K)) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) visit(level + 1, i * 2 + a, j * 2 + b)
      else if (n < 1500) nodes.set([x, z, s, s * K], n++ * 4)
    }
    visit(0, 0, 0)
    this.mesh.geometry.instanceCount = n
    this.mesh.visible = n > 0
    if (n) {
      this.nodeAttr.clearUpdateRanges()
      this.nodeAttr.addUpdateRange(0, n * 4)
      this.nodeAttr.needsUpdate = true
    }
    // Crowns
    const SIZE = this.tileSize, R = 2300, tiles = this.tiles
    let t = 0
    if (Math.max(Math.abs(eye.x), Math.abs(eye.z)) > inner.hi - R)
      for (let j = Math.floor((eye.z - R) / SIZE); j * SIZE < eye.z + R; j++) for (let i = Math.floor((eye.x - R) / SIZE); i * SIZE < eye.x + R; i++) {
        const x = i * SIZE, z = j * SIZE
        if (x >= inner.lo + LAP && z >= inner.lo + LAP && x + SIZE <= inner.hi - LAP && z + SIZE <= inner.hi - LAP) continue
        const y = this.far.at(x + SIZE / 2, z + SIZE / 2)
        if (y < -12) continue
        box.min.set(x, y - 60, z)
        box.max.set(x + SIZE, y + 70, z + SIZE)
        if (t < 260 && box.distanceToPoint(eye) < R && frustum.intersectsBox(box)) tiles.set([i * SIDE, j * SIDE], t++ * 2)
      }
    this.trees.geometry.instanceCount = t
    this.trees.visible = t > 0
    if (t) {
      this.tileAttr.clearUpdateRanges()
      this.tileAttr.addUpdateRange(0, t * 2)
      this.tileAttr.needsUpdate = true
    }
    this.triangles = n * (QUADS * QUADS * 2 + QUADS * 8) + t * SIDE * SIDE * 20
  }
}
