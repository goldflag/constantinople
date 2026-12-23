// Terrain: a quadtree of grid patches displaced on the GPU by the height map, with smooth morphing between levels.
import * as THREE from 'three/webgpu'
import { Discard, Fn, If, attribute, cameraPosition, clamp, dot, float, floor, fract, int, ivec2, max, mix, normalize, positionGeometry, positionWorld, smoothstep, texture, textureLoad, uniform, uniformArray, vec2, vec3, vec4, modelViewProjection } from 'three/tsl'
import { M } from '../../kit/materials.js'
import { bump, lit, motion, shared } from './shading.js'
import { noiseMap, sampleLayer, velocityOut } from './archmat.js'
import { sink } from '../world/horizon.js'

const QUADS = 32, LEAF = 64

export async function loadHeights(base) {
  const info = await fetch(base + 'height.json').then((r) => r.json())
  const h = new Float32Array(await fetch(base + 'height.bin').then((r) => r.arrayBuffer()))
  const { size, cell, x0, z0 } = info
  const at = (x, z) => {
    const a = Math.min(Math.max((x - x0) / cell, 0), size - 1.001), b = Math.min(Math.max((z - z0) / cell, 0), size - 1.001)
    const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * size + i
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + size] * (1 - u) + h[k + size + 1] * u) * v
  }
  return { ...info, h, at }
}

/** surface(p, n, slope) → { albedo, rough, normal, ao }: replaceable ground shading. */
export class Terrain {
  constructor(scene, field, { surface = null, sky = null } = {}) {
    this.field = field
    const { size, cell, x0, z0, h } = field
    const map = new THREE.DataTexture(h, size, size, THREE.RedFormat, THREE.FloatType)
    map.minFilter = map.magFilter = THREE.NearestFilter
    map.needsUpdate = true
    // Slopes, filtered and mip-mapped so that distant hills shade smoothly.
    const s = new Uint8Array(size * size * 4)
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const k = j * size + i
        const dx = (h[k + (i < size - 1 ? 1 : 0)] - h[k - (i ? 1 : 0)]) / (2 * cell), dz = (h[k + (j < size - 1 ? size : 0)] - h[k - (j ? size : 0)]) / (2 * cell)
        const l = 1 / Math.hypot(dx, 1, dz)
        s[k * 4] = (-dx * l * 0.5 + 0.5) * 255
        s[k * 4 + 1] = (-dz * l * 0.5 + 0.5) * 255
        s[k * 4 + 3] = 255
      }
    const slopes = new THREE.DataTexture(s, size, size)
    slopes.minFilter = THREE.LinearMipmapLinearFilter
    slopes.magFilter = THREE.LinearFilter
    slopes.generateMipmaps = true
    slopes.needsUpdate = true
    const height = (p) => {
      const q = clamp(p.sub(vec2(x0, z0)).div(cell), 0, size - 1.001), i = floor(q), f = fract(q)
      const g = (a, b) => textureLoad(map, ivec2(i).add(ivec2(a, b))).r
      return mix(mix(g(0, 0), g(1, 0), f.x), mix(g(0, 1), g(1, 1), f.x), f.y)
    }
    this.heightNode = height
    this.holes = shared(uniformArray(Array.from({ length: 16 }, () => new THREE.Vector4(1e9, 1e9, 0, 0))))
    this.holeTurn = shared(uniformArray(Array.from({ length: 16 }, () => new THREE.Vector2(1, 0))))
    this.holeCount = shared(uniform(0, 'int'))
    const g = new THREE.InstancedBufferGeometry()
    const pos = [], idx = []
    for (let j = 0; j <= QUADS; j++) for (let i = 0; i <= QUADS; i++) pos.push(i / QUADS, 0, j / QUADS)
    for (let j = 0; j < QUADS; j++)
      for (let i = 0; i < QUADS; i++) {
        const a = j * (QUADS + 1) + i, b = a + 1, c = a + QUADS + 1, d = c + 1
        ;(i + j) % 2 ? idx.push(a, c, b, b, c, d) : idx.push(a, c, d, a, d, b)
      }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    this.nodes = new Float32Array(1200 * 4)
    this.nodeAttr = new THREE.InstancedBufferAttribute(this.nodes, 4)
    this.nodeAttr.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('node', this.nodeAttr)
    const m = new THREE.NodeMaterial()
    m.lights = m.fog = false
    const node = attribute('node', 'vec4')
    m.positionNode = Fn(() => {
      const local = positionGeometry.xz, base = local.mul(node.z).add(node.xy)
      const d = vec3(base.x, cameraPosition.y, base.y).distance(cameraPosition)
      const k = smoothstep(node.w.mul(0.72), node.w.mul(0.97), d)
      const odd = fract(local.mul(QUADS / 2)).mul(2 / QUADS)
      const q = local.sub(odd.mul(k)).mul(node.z).add(node.xy)
      return vec3(q.x, height(q).sub(sink(q)), q.y)
    })()
    // A hair behind everything built on it, in depth only (see kit/layer.js): floors that lie on the soil do not flicker with it.
    m.vertexNode = Fn(() => {
      const c = modelViewProjection.toVar()
      c.z.mulAssign(float(0.006).div(max(c.w, 0.05)).add(0.0009).oneMinus())
      return c
    })()
    const plain = (p, n) => {
      const t = noiseMap.sample(p.xz.mul(0.011)).r, grass = sampleLayer(int(M.drygrass), p.xz), dirt = sampleLayer(int(M.dirt), p.xz)
      const k = smoothstep(0.35, 0.65, t.add(grass.height.mul(0.25)))
      return { albedo: mix(dirt.rgb, grass.rgb, k), rough: mix(dirt.rough, grass.rough, k), rg: mix(dirt.rg, grass.rg, k), ao: mix(dirt.ao, grass.ao, k), uv: p.xz.div(3) }
    }
    m.colorNode = Fn(() => {
      const p = positionWorld
      for (let i = 0; i < 16; i++)
        If(int(i).lessThan(this.holeCount), () => {
          const a = this.holes.element(i), t = this.holeTurn.element(i), q = p.xz.sub(a.xy)
          const e = vec2(q.x.mul(t.x).sub(q.y.mul(t.y)), q.x.mul(t.y).add(q.y.mul(t.x))).abs()
          Discard(e.x.lessThan(a.z).and(e.y.lessThan(a.w)))
        })
      const c = texture(slopes, p.xz.sub(vec2(x0, z0)).div(cell).add(0.5).div(size)).rg.mul(2).sub(1)
      const n = normalize(vec3(c.x, float(1).sub(dot(c, c)).max(0.02).sqrt(), c.y)).toVar()
      const s = (surface ?? plain)(p, n)
      velocityOut.assign(motion(p))
      const level = p.y.add(sink(p.xz))
      // The strip that waves keep wet: darker and smoother, with an uneven upper edge.
      const damp = smoothstep(0.62, 0.12, level.add(noiseMap.sample(p.xz.mul(0.043)).r.sub(0.5).mul(0.5))).mul(smoothstep(-3, -0.4, level)).toVar()
      return vec4(lit({ albedo: s.albedo.mul(damp.mul(-0.42).add(1)), normal: s.normal ?? bump(n, p, s.uv, s.rg), geo: n, rough: mix(s.rough, s.rough.mul(0.45), damp), ao: s.ao, sky: sky ? sky(p, n) : null }), 1)
    })()
    this.mesh = new THREE.Mesh(g, m)
    this.mesh.frustumCulled = false
    this.mesh.name = 'terrain'
    scene.add(this.mesh)
    this.frustum = new THREE.Frustum()
    this.m4 = new THREE.Matrix4()
    // Height bounds per quadtree node, coarse to fine.
    this.span = size * cell
    this.depth = Math.round(Math.log2(this.span / LEAF))
    const leaves = 1 << this.depth
    let lo = new Float32Array(leaves * leaves).fill(1e9), hi = new Float32Array(leaves * leaves).fill(-1e9)
    const per = LEAF / cell
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const v = h[j * size + i]
        for (const a of i % per === 0 && i ? [i / per - 1, i / per] : [(i / per) | 0])
          for (const b of j % per === 0 && j ? [j / per - 1, j / per] : [(j / per) | 0]) {
            const k = b * leaves + a
            if (v < lo[k]) lo[k] = v
            if (v > hi[k]) hi[k] = v
          }
      }
    this.bounds = [[lo, hi]]
    for (let n = leaves / 2; n >= 1; n /= 2) {
      const a = new Float32Array(n * n), b = new Float32Array(n * n)
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const k = [0, 1].flatMap((q) => [0, 1].map((r) => (j * 2 + q) * n * 2 + i * 2 + r))
          a[j * n + i] = Math.min(...k.map((x) => lo[x]))
          b[j * n + i] = Math.max(...k.map((x) => hi[x]))
        }
      this.bounds.unshift([a, b])
      lo = a
      hi = b
    }
  }
  /** Rectangular cut-outs: { x, z, a, b, yaw } half-sizes. */
  addHole({ x, z, a, b, yaw }) {
    const i = this.holeCount.value++
    this.holes.array[i].set(x, z, a, b)
    this.holeTurn.array[i].set(Math.cos(yaw), Math.sin(yaw))
  }
  update(camera) {
    const { frustum, m4, span, depth, bounds, nodes, field } = this, eye = camera.position
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    const box = new THREE.Box3()
    let n = 0
    const visit = (level, i, j) => {
      const s = span / (1 << level), x = field.x0 + i * s, z = field.z0 + j * s, k = j * (1 << level) + i
      box.min.set(x, bounds[level][0][k], z)
      box.max.set(x + s, bounds[level][1][k], z + s)
      if (!frustum.intersectsBox(box)) return
      const reach = s * 2.9
      const split = level < depth && box.distanceToPoint(eye) < (s / 2) * 2.9
      if (split) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) visit(level + 1, i * 2 + a, j * 2 + b)
      else if (n < 1200) nodes.set([x, z, s, reach], n++ * 4)
    }
    visit(0, 0, 0)
    this.mesh.geometry.instanceCount = n
    this.nodeAttr.clearUpdateRanges()
    this.nodeAttr.addUpdateRange(0, n * 4)
    this.nodeAttr.needsUpdate = true
    return n * QUADS * QUADS * 2
  }
}
