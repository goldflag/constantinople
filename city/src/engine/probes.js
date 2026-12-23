// Baked indirect light (tools/bake). Irradiance is stored as a + b·n per colour, in three small 3D textures.
// All volumes of a model are stacked along z in one shared set, because a shader may read only sixteen textures.
import * as THREE from 'three/webgpu'
import { If, Loop, dot, equirectUV, float, int, max, min, mix, normalize, smoothstep, sqrt, texture, texture3D, uniformArray, vec3, vec4 } from 'three/tsl'
import { shared } from './shading.js'
import { archMaterial } from './archmat.js'
import { read, streamed } from './files.js'
import { headOf, lightHead } from './light-head.js'

const LUMA = vec3(0.2126, 0.7152, 0.0722), half = THREE.DataUtils.fromHalfFloat

/**
 * Irradiance from the coefficients of one spot (three vec4: mean and slope per colour). sharp: more than 1 for reflections.
 * Facing away from a window the sum can fall to zero and below, blue first. Let brightness decide how dark that
 * side gets, about a third at the least because walls throw light back, and give it the average colour of the spot instead of whatever is left.
 */
export const spread = (coefficient) => {
  const mean = vec3(...coefficient.map((t) => t.x)).toVar()
  return (d, sharp = 1) => {
    const raw = vec3(...coefficient.map((t) => t.x.add(dot(t.yzw, d).mul(sharp)))).toVar()
    const f = dot(raw, LUMA).div(max(dot(mean, LUMA), 1e-6)).toVar(), dim = f.add(sqrt(f.mul(f).add(0.36))).mul(0.5)
    return mix(mean.mul(dim), max(raw, vec3(0)), smoothstep(0, 0.9, f))
  }
}

const cube = (data, format, type, [X, Y, Z] = [1, 1, 1]) => {
  const t = new THREE.Data3DTexture(data, X, Y, Z)
  return Object.assign(t, { format, type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1, needsUpdate: true })
}
const wall = (data, w, h, count) => {
  const t = new THREE.DataArrayTexture(data, w, h, count)
  return Object.assign(t, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, generateMipmaps: true, needsUpdate: true })
}

/**
 * head: from lightHead(). The light itself comes with fill(buffer), at once or much later: the shaders are the same,
 * and until then everything counts as standing in the open air.
 */
export function makeLight({ volumes, mirrors }, site) {
  const c = Math.cos(site.yaw), s = Math.sin(site.yaw), origin = vec3(site.x, site.y, site.z)
  const turn = (v) => vec3(v.x.mul(c).sub(v.z.mul(s)), v.y, v.x.mul(s).add(v.z.mul(c))) // world → model frame

  const X = Math.max(...volumes.map((v) => v.n[0])), Y = Math.max(...volumes.map((v) => v.n[1])), Z = volumes.reduce((z, v) => z + v.n[2], 0)
  const place = [], shape = []
  let z0 = 0
  for (const v of volumes) {
    place.push(new THREE.Vector4(...v.min, v.cell))
    shape.push(new THREE.Vector4(...v.n, z0))
    z0 += v.n[2]
  }
  let light = null, open = null
  const maps = [0, 1, 2].map(() => texture3D(cube(new Uint16Array(4), THREE.RGBAFormat, THREE.HalfFloatType))), openMap = texture3D(cube(new Uint8Array([255]), THREE.RedFormat, THREE.UnsignedByteType))
  // Small panoramas for reflections, with the mean light at the place of each, to scale its picture to the light at the reflecting point.
  const count = mirrors?.count ?? 0
  const panoramas = count ? texture(wall(new Uint16Array(4), 1, 1, 1)) : null
  const spots = count ? shared(uniformArray(Array.from({ length: count }, (_, k) => new THREE.Vector4(...mirrors.at.slice(k * 4, k * 4 + 3), mirrors.mean[k])))) : null
  const fill = (b) => {
    const { head, base } = headOf(b)
    light = [0, 1, 2].map(() => new Uint16Array(X * Y * Z * 4))
    open = new Uint8Array(X * Y * Z)
    for (const [i, v] of head.volumes.entries()) {
      const [x, y, z] = v.n, n = x * y * z
      for (let k = 0; k < z; k++)
        for (let j = 0; j < y; j++) {
          const from = (k * y + j) * x, to = ((shape[i].w + k) * Y + j) * X
          for (let q = 0; q < 3; q++) light[q].set(new Uint16Array(b, base + v.offset + (q * n + from) * 8, x * 4), to * 4)
          if (v.outside !== undefined) open.set(new Uint8Array(b, base + v.outside + from, x), to)
        }
    }
    const change = (node, to) => { const old = node.value; node.value = to; old.dispose() }
    maps.forEach((m, q) => change(m, cube(light[q], THREE.RGBAFormat, THREE.HalfFloatType, [X, Y, Z])))
    change(openMap, cube(open, THREE.RedFormat, THREE.UnsignedByteType, [X, Y, Z]))
    if (count) change(panoramas, wall(new Uint16Array(b, base + mirrors.offset + 4 + count * 16, count * mirrors.width * mirrors.height * 4), mirrors.width, mirrors.height, count))
  }
  const places = shared(uniformArray(place)), shapes = shared(uniformArray(shape)), size = vec3(X, Y, Z)

  return {
    fill,
    /** Is this place (THREE.Vector3) in a room? 0..1, from the nearest probes; 0 outside the volumes. */
    indoors(p) {
      if (!open) return 0
      const dx = p.x - site.x, dz = p.z - site.z, m = [dx * c - dz * s, p.y - site.y, dx * s + dz * c]
      for (const [i, v] of place.entries()) {
        const n = shape[i], [x, y, z] = [v.x, v.y, v.z].map((o, k) => Math.round((m[k] - o) / v.w))
        if (x >= 0 && y >= 0 && z >= 0 && x < n.x && y < n.y && z < n.z) return Math.min(1, Math.max(0, 4 - open[((n.w + z) * Y + y) * X + x] / 32)) // 0.5 is the wall itself
      }
      return 0
    },
    /**
     * The same on the processor, for one point in open space, such as somebody who walks through the room (src/world/crowd.js).
     * Writes mean and slope of red, green and blue, in world directions, to out[i…i + 11] and returns how much they count (blend).
     */
    sample(px, py, pz, out, i = 0) {
      if (!open) return 0
      const dx = px - site.x, dz = pz - site.z, qx = dx * c - dz * s, qy = py - site.y, qz = dx * s + dz * c
      let blend = 0, V = null, N = null
      for (let k = 0; k < place.length; k++) {
        const v = place[k], n = shape[k], w = v.w, e = Math.min(qx - v.x, qy - v.y, qz - v.z, v.x + (n.x - 1) * w - qx, v.y + (n.y - 1) * w - qy, v.z + (n.z - 1) * w - qz), t = Math.min(1, Math.max(0, e / (1.5 * w) + 1)), b = t * t * (3 - 2 * t)
        if (b > 0 && b >= blend) (blend = b), (V = v), (N = n)
      }
      if (!V) return 0
      const at = (q, o, n) => Math.min(n - 1, Math.max(0, (q - o) / V.w)), gx = at(qx, V.x, N.x), gy = at(qy, V.y, N.y), gz = at(qz, V.z, N.z), x0 = Math.floor(gx), y0 = Math.floor(gy), z1 = Math.floor(gz)
      let outside = 0
      out.fill(0, i, i + 12)
      for (let k = 0; k < 8; k++) {
        const x = x0 + (k & 1), y = y0 + ((k >> 1) & 1), z = z1 + (k >> 2), w = (k & 1 ? gx - x0 : 1 - gx + x0) * (k & 2 ? gy - y0 : 1 - gy + y0) * (k & 4 ? gz - z1 : 1 - gz + z1)
        if (w <= 0) continue
        const a = ((N.w + z) * Y + y) * X + x
        outside += (open[a] / 255) * w
        for (let q = 0; q < 3; q++) for (let h = 0; h < 4; h++) out[i + q * 4 + h] += half(light[q][a * 4 + h]) * w
      }
      for (let q = i; q < i + 12; q += 4) { const a = out[q + 1], b = out[q + 3]; out[q + 1] = a * c + b * s; out[q + 3] = b * c - a * s }
      const t = Math.min(1, Math.max(0, (outside - 0.5) / 0.14))
      return blend * (1 - t * t * (3 - 2 * t))
    },
    /** Light at a surface point p with unbent normal geo: { blend, irradiance(n), specular(r, rough) }. */
    at(p, geo) {
      const q = turn(p.sub(origin)).toVar(), out = turn(geo).toVar()
      // The box that holds the point best. Where boxes overlap the later one wins.
      const V = places.element(0).toVar(), N = shapes.element(0).toVar(), blend = float(0).toVar()
      const weigh = (a, n) => {
        const e = min(q.sub(a.xyz), a.xyz.add(n.xyz.sub(1).mul(a.w)).sub(q))
        return smoothstep(a.w.mul(-1.5), 0, min(e.x, min(e.y, e.z)))
      }
      if (volumes.length === 1) blend.assign(weigh(V, N))
      else
        Loop({ start: int(0), end: int(volumes.length), type: 'int', condition: '<' }, ({ i }) => {
          const a = places.element(i), n = shapes.element(i), w = weigh(a, n).toVar()
          If(w.greaterThan(0).and(w.greaterThanEqual(blend)), () => {
            blend.assign(w)
            V.assign(a)
            N.assign(n)
          })
        })
      const cell = V.w
      const where = (d) => {
        const g = q.add(d.mul(cell)).sub(V.xyz).div(cell).add(0.5).clamp(vec3(0.5), N.xyz.sub(0.5))
        return vec3(g.xy, g.z.add(N.w)).div(size)
      }
      // Outer walls and roofs inside the box keep the ordinary outdoor light. The map holds the distance to the wall between
      // rooms and open air, 0.5 in its middle, so a few taps close to the surface tell which side it is on.
      const outside = [0.4, 0.8, 1.2].map((d) => openMap.sample(where(out.mul(d))).level(0).r).reduce((a, b) => a.add(b)).div(3)
      blend.mulAssign(smoothstep(0.5, 0.64, outside).oneMinus())
      const spot = where(out.mul(0.6)).toVar(), coefficient = maps.map((m) => m.sample(spot).level(0).toVar())
      const mean = vec3(...coefficient.map((t) => t.x)).toVar()
      const from = spread(coefficient), light = (n, sharp) => from(turn(n), sharp)
      return {
        blend,
        irradiance: (n) => light(n, 1),
        // Light arriving from the mirror direction, sharper than the diffuse lobe.
        specular: (r, rough, metal = float(0)) => {
          const soft = light(r, mix(float(2.1), float(1), rough)).div(Math.PI).toVar()
          if (!count) return soft
          // Metal and polished stone show the room itself: the two nearest panoramas, looked up where the reflected ray meets the walls.
          const share = max(smoothstep(0.3, 0.7, metal), smoothstep(0.5, 0.34, rough)).toVar()
          If(share.greaterThan(0.01), () => {
            const best = vec4(0, 0, 1e6, 1e6).toVar() // two numbers, two squared distances
            Loop({ start: int(0), end: int(count), type: 'int', condition: '<' }, ({ i }) => {
              const o = q.sub(spots.element(i).xyz), d = dot(o, o).toVar()
              If(d.lessThan(best.z), () => { best.assign(vec4(float(i), best.x, d, best.z)) }).ElseIf(d.lessThan(best.w), () => { best.assign(vec4(best.x, float(i), best.z, d)) })
            })
            const d = turn(r).toVar(), level = sqrt(rough).mul(5.4).sub(0.6).clamp(0, 5).toVar(), bright = dot(mean, LUMA)
            const look = (k) => {
              const m = spots.element(int(k)), wall = panoramas.sample(equirectUV(d)).depth(int(k)).level(2).a.max(0.5)
              const s = panoramas.sample(equirectUV(normalize(q.sub(m.xyz).add(d.mul(wall))))).depth(int(k)).level(level).rgb
              return s.mul(bright.div(max(m.w, 1e-4)).clamp(0.2, 1.6))
            }
            const w = best.z.sqrt().div(max(best.z.sqrt().add(best.w.sqrt()), 0.01)) // 0 at the nearest, 0.5 half way
            const seen = mix(look(best.x), look(best.y), count > 1 ? w : float(0))
            soft.assign(mix(soft, seen, share))
          })
          return soft
        },
      }
    },
  }
}
/** Materials for a model with baked light, or null. With a head (streamed models have it) the light itself comes when load(rank) is called. */
export async function litMaterials(id, site, head = null) {
  const path = 'models/' + id + '.light', buffer = head || streamed() ? null : await read(path).catch(() => null)
  if (!head && !buffer) return null
  const probe = makeLight(head ?? lightHead(buffer), site)
  if (buffer) probe.fill(buffer)
  let coming = null
  const load = (rank) => (coming ??= read(path, rank).then(probe.fill, (e) => { coming = null; throw e }))
  return { probe, load, parts: archMaterial({ probe }), instanced: archMaterial({ probe, instanced: true }) }
}
