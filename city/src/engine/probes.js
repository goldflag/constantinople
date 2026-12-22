// Baked indirect light (tools/bake). Irradiance is stored as a + b·n per colour, in three small 3D textures.
// All volumes of a model are stacked along z in one shared set, because a shader may read only sixteen textures.
import * as THREE from 'three/webgpu'
import { If, Loop, dot, equirectUV, float, int, max, min, mix, normalize, smoothstep, sqrt, texture, texture3D, uniformArray, vec3, vec4 } from 'three/tsl'
import { shared } from './shading.js'
import { archMaterial } from './archmat.js'

const LUMA = vec3(0.2126, 0.7152, 0.0722)

export async function loadLight(url, site) {
  const r = await fetch(url).catch(() => null)
  if (!r?.ok || r.headers.get('content-type')?.includes('html')) return null
  const b = await r.arrayBuffer(), head = new DataView(b).getUint32(0, true), base = 4 + head
  const { volumes, mirrors } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, head)))
  const c = Math.cos(site.yaw), s = Math.sin(site.yaw), origin = vec3(site.x, site.y, site.z)
  const turn = (v) => vec3(v.x.mul(c).sub(v.z.mul(s)), v.y, v.x.mul(s).add(v.z.mul(c))) // world → model frame

  const X = Math.max(...volumes.map((v) => v.n[0])), Y = Math.max(...volumes.map((v) => v.n[1])), Z = volumes.reduce((z, v) => z + v.n[2], 0)
  const light = [0, 1, 2].map(() => new Uint16Array(X * Y * Z * 4)), open = new Uint8Array(X * Y * Z)
  const place = [], shape = []
  let z0 = 0
  for (const v of volumes) {
    const [x, y, z] = v.n, count = x * y * z
    for (let k = 0; k < z; k++)
      for (let j = 0; j < y; j++) {
        const from = (k * y + j) * x, to = ((z0 + k) * Y + j) * X
        for (let q = 0; q < 3; q++) light[q].set(new Uint16Array(b, base + v.offset + (q * count + from) * 8, x * 4), to * 4)
        if (v.outside !== undefined) open.set(new Uint8Array(b, base + v.outside + from, x), to)
      }
    place.push(new THREE.Vector4(...v.min, v.cell))
    shape.push(new THREE.Vector4(x, y, z, z0))
    z0 += z
  }
  const map = (data, format, type) => {
    const t = new THREE.Data3DTexture(data, X, Y, Z)
    Object.assign(t, { format, type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1, needsUpdate: true })
    return t
  }
  const maps = light.map((d) => map(d, THREE.RGBAFormat, THREE.HalfFloatType)), openMap = map(open, THREE.RedFormat, THREE.UnsignedByteType)
  // Small panoramas for reflections. Mean light at the place of each, to scale its picture to the light at the reflecting point.
  let panoramas = null, spots, count = 0
  if (mirrors) {
    const from = base + mirrors.offset, { width: w, height: h } = mirrors
    count = new DataView(b).getUint32(from, true)
    if (count) {
      const at = new Float32Array(b, from + 4, count * 4), t = new THREE.DataArrayTexture(new Uint16Array(b, from + 4 + count * 16, count * w * h * 4), w, h, count)
      Object.assign(t, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, generateMipmaps: true, needsUpdate: true })
      panoramas = texture(t)
      const mean = (k) => {
        const v = place[at[k * 4 + 3]], n = shape[at[k * 4 + 3]], [x, y, z] = [v.x, v.y, v.z].map((o, q) => Math.round((at[k * 4 + q] - o) / v.w)), i = (((n.w + z) * Y + y) * X + x) * 4
        return [0.2126, 0.7152, 0.0722].reduce((s, l, q) => s + l * THREE.DataUtils.fromHalfFloat(light[q][i]), 0)
      }
      spots = shared(uniformArray(Array.from({ length: count }, (_, k) => new THREE.Vector4(at[k * 4], at[k * 4 + 1], at[k * 4 + 2], mean(k)))))
    }
  }
  const places = shared(uniformArray(place)), shapes = shared(uniformArray(shape)), size = vec3(X, Y, Z)

  return {
    /** Is this place (THREE.Vector3) in a room? 0..1, from the nearest probes; 0 outside the volumes. */
    indoors(p) {
      const dx = p.x - site.x, dz = p.z - site.z, m = [dx * c - dz * s, p.y - site.y, dx * s + dz * c]
      for (const [i, v] of place.entries()) {
        const n = shape[i], [x, y, z] = [v.x, v.y, v.z].map((o, k) => Math.round((m[k] - o) / v.w))
        if (x >= 0 && y >= 0 && z >= 0 && x < n.x && y < n.y && z < n.z) return Math.min(1, Math.max(0, 4 - open[((n.w + z) * Y + y) * X + x] / 32)) // 0.5 is the wall itself
      }
      return 0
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
      const outside = [0.4, 0.8, 1.2].map((d) => texture3D(openMap, where(out.mul(d))).level(0).r).reduce((a, b) => a.add(b)).div(3)
      blend.mulAssign(smoothstep(0.5, 0.64, outside).oneMinus())
      const spot = where(out.mul(0.6)).toVar(), coefficient = maps.map((m) => texture3D(m, spot).level(0).toVar())
      const mean = vec3(...coefficient.map((t) => t.x)).toVar()
      const light = (n, sharp) => {
        const d = turn(n), raw = vec3(...coefficient.map((t) => t.x.add(dot(t.yzw, d).mul(sharp)))).toVar()
        // Facing away from a window the sum can fall to zero and below, blue first. Let brightness decide how dark that
        // side gets, about a third at the least because walls throw light back, and give it the average colour of the spot instead of whatever is left.
        const f = dot(raw, LUMA).div(max(dot(mean, LUMA), 1e-6)).toVar(), dim = f.add(sqrt(f.mul(f).add(0.36))).mul(0.5)
        return mix(mean.mul(dim), max(raw, vec3(0)), smoothstep(0, 0.9, f))
      }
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
export async function litMaterials(url, site) {
  const probe = await loadLight(url, site)
  return probe && { probe, parts: archMaterial({ probe }), instanced: archMaterial({ probe, instanced: true }) }
}
