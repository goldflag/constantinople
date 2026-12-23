// The lie of the ground, made by program at the start: soft lumps with their slopes, and trodden earth with footprints, hoof marks, clods
// and pebbles. ground.js lays them over the scanned textures in several sizes, so that light, damp, dust and stones agree about where
// a hollow is. Both maps repeat without a seam. Nobody walks on this relief: it only bends the light (at most 2 cm would be real).
import * as THREE from 'three/webgpu'
import { If, cameraPosition, float, mix, normalize, smoothstep, texture, vec2, vec3 } from 'three/tsl'

/** Metres that one repeat of the trodden earth covers. */
export const CRUMB = 4

const mix32 = (a, b, c) => {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const row = (seed) => { let k = 0; return () => mix32(seed, k++, 77) }

/** Smooth noise that repeats after n cells; put(i, value, slope x, slope y) for every texel of a size × size map. */
function lattice(size, n, seed, put) {
  const gx = new Float32Array(n * n), gy = new Float32Array(n * n)
  for (let k = 0; k < n * n; k++) { const a = mix32(k, seed, 5) * 6.2831853; gx[k] = Math.cos(a), gy[k] = Math.sin(a) }
  for (let j = 0; j < size; j++) {
    const y = (j / size) * n, b = Math.floor(y), v = y - b, b1 = (b + 1) % n, wv = v * v * v * (v * (v * 6 - 15) + 10), dv = 30 * v * v * (v - 1) * (v - 1)
    for (let i = 0; i < size; i++) {
      const x = (i / size) * n, a = Math.floor(x), q = x - a, a1 = (a + 1) % n, wq = q * q * q * (q * (q * 6 - 15) + 10), dq = 30 * q * q * (q - 1) * (q - 1)
      const k0 = b * n + a, k1 = b * n + a1, k2 = b1 * n + a, k3 = b1 * n + a1
      const e = gx[k0] * q + gy[k0] * v, f = gx[k1] * (q - 1) + gy[k1] * v, g = gx[k2] * q + gy[k2] * (v - 1), h = gx[k3] * (q - 1) + gy[k3] * (v - 1)
      const k = e - f - g + h
      put(j * size + i, e + wq * (f - e) + wv * (g - e) + wq * wv * k,
        (gx[k0] + wq * (gx[k1] - gx[k0]) + wv * (gx[k2] - gx[k0]) + wq * wv * (gx[k0] - gx[k1] - gx[k2] + gx[k3]) + dq * (f - e + wv * k)) * n,
        (gy[k0] + wq * (gy[k1] - gy[k0]) + wv * (gy[k2] - gy[k0]) + wq * wv * (gy[k0] - gy[k1] - gy[k2] + gy[k3]) + dv * (g - e + wq * k)) * n)
    }
  }
}

/** Lumps: height 0..1 (mean 0.5), its slope along x and y per repeat, and a second, independent height. */
export function lumps(size = 512) {
  const out = new Float32Array(size * size * 4)
  for (const [n, k] of [[6, 0.5], [13, 0.22], [27, 0.09]]) lattice(size, n, n, (i, v, x, y) => { out[i * 4] += v * k; out[i * 4 + 1] += x * k; out[i * 4 + 2] += y * k })
  for (const [n, k] of [[5, 0.5], [11, 0.3]]) lattice(size, n, n + 40, (i, v) => { out[i * 4 + 3] += v * k })
  for (let i = 0; i < size * size; i++) (out[i * 4] += 0.5), (out[i * 4 + 3] += 0.5)
  return out
}

/** Trodden earth. RGBA8: slope x, slope y (0.5 = level), light that reaches the spot, stones. */
export function trodden(size = 1024) {
  const h = new Float32Array(size * size), stone = new Float32Array(size * size), px = CRUMB / size, r = row(9), m = size - 1
  // Nothing pressed into dry earth keeps a clean outline: every shape is bent by two noises and here and there rubbed out by a third
  const bx = new Float32Array(size * size), by = new Float32Array(size * size), kept = new Float32Array(size * size)
  lattice(size, 53, 1, (i, v) => { bx[i] = v * 0.03; h[i] += v * 0.0024 })
  lattice(size, 47, 2, (i, v) => { by[i] = v * 0.03 })
  lattice(size, 23, 8, (i, v) => { kept[i] = Math.min(1, Math.max(0, 0.55 + v * 1.7)); h[i] += v * 0.004 })
  lattice(size, 9, 3, (i, v) => { h[i] += v * 0.009 })
  /** Presses a shape into the ground or lays it on top. shape(x, y) in its own frame, metres → [weight 0..1, height]. */
  const stamp = (x, y, a, reach, shape) => {
    const c = Math.cos(a), s = Math.sin(a), n = Math.ceil(reach / px), i0 = Math.round(x / px), j0 = Math.round(y / px)
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const k = ((j0 + j) & m) * size + ((i0 + i) & m), u = i * px + bx[k], v = j * px + by[k], t = shape(u * c + v * s, v * c - u * s, k)
      if (t) h[k] += t
    }
  }
  const soft = (e, w) => Math.min(1, Math.max(0, 0.5 - e / w)) // e: metres outside the edge
  // People walk in soft shoes or barefoot, two feet in line; older prints lie under newer ones and are half gone
  for (let k = 0; k < 110; k++) {
    const x = r() * CRUMB, y = r() * CRUMB, a = r() * 6.2831853, deep = (0.15 + 0.85 * r() ** 2) * 0.009, l = 0.125 + r() * 0.02, w = 0.042 + r() * 0.008
    for (let f = 0; f < 3; f++) {
      const side = f % 2 ? 0.07 : -0.07, sx = x + Math.cos(a) * f * 0.62 - Math.sin(a) * side, sy = y + Math.sin(a) * f * 0.62 + Math.cos(a) * side
      stamp((sx + CRUMB) % CRUMB, (sy + CRUMB) % CRUMB, a + side * 1.6, 0.19, (u, v, i) => {
        const waist = w * (1 - 0.24 * Math.exp(-(((u + 0.02) / 0.04) ** 2))) * (u > 0 ? 1.08 : 0.92), e = (Math.hypot(u / l, v / waist) - 1) * waist
        return e > 0.06 ? 0 : kept[i] * (-deep * soft(e, 0.026) * (1 + 0.4 * Math.exp(-(((u - 0.075) / 0.03) ** 2))) + deep * 0.2 * Math.exp(-((((e - 0.017) / 0.014) ** 2))))
      })
    }
  }
  // Horses, donkeys, cattle
  for (let k = 0; k < 80; k++) {
    const R = 0.042 + r() * 0.022, deep = (0.2 + 0.8 * r() ** 2) * 0.012
    stamp(r() * CRUMB, r() * CRUMB, r() * 6.2831853, 0.15, (u, v, i) => {
      const d = Math.hypot(u, v * 1.12), e = d - R, frog = u < 0 ? Math.exp(-((v / 0.012) ** 2)) * 0.5 : 0
      return e > 0.06 ? 0 : kept[i] * (-deep * soft(e, 0.02) * (0.55 + 0.45 * Math.min(1, (d / R) ** 3) - frog) + deep * 0.2 * Math.exp(-(((e - 0.015) / 0.014) ** 2)))
    })
  }
  // Grit and crumbs over everything
  lattice(size, 101, 6, (i, v) => { h[i] += v * 0.0026 })
  lattice(size, 241, 7, (i, v) => { h[i] += v * 0.0011 })
  // Clods, broken and rounded by feet
  for (let k = 0; k < 420; k++) {
    const R = 0.006 + 0.022 * r() ** 2.4, f = r() * 6.28, g = 0.6 + r() * 0.4
    stamp(r() * CRUMB, r() * CRUMB, r() * 6.28, R * 1.6, (u, v) => { const d = Math.hypot(u, v / g) / (R * (1 + 0.18 * Math.sin(3 * Math.atan2(v, u) + f))); return d > 1 ? 0 : R * 0.55 * Math.sqrt(1 - d * d) })
  }
  // Pebbles
  for (let k = 0; k < 1500; k++) {
    const R = 0.0035 + 0.011 * r() ** 3, g = 0.62 + r() * 0.38, light = 0.45 + r() * 0.55
    stamp(r() * CRUMB, r() * CRUMB, r() * 6.28, R * 1.7, (u, v, i) => { const d = Math.hypot(u, v / g) / R; if (d > 1.05) return 0; stone[i] = Math.max(stone[i], light * soft((d - 0.92) * R, 0.004)); return d > 1 ? 0 : R * 0.8 * Math.sqrt(1 - d * d) })
  }
  // How far a spot lies below its surroundings: two passes of a wide mean
  const mean = Float32Array.from(h), W = 12
  for (const [step, line] of [[1, size], [size, 1]]) {
    const from = Float32Array.from(mean)
    for (let l = 0; l < size; l++) {
      let sum = 0
      for (let i = -W; i <= W; i++) sum += from[l * line + (i & m) * step]
      for (let i = 0; i < size; i++) { mean[l * line + i * step] = sum / (2 * W + 1); sum += from[l * line + ((i + W + 1) & m) * step] - from[l * line + ((i - W) & m) * step] }
    }
  }
  const out = new Uint8Array(size * size * 4), byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)))
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const k = j * size + i, sx = (h[j * size + ((i + 1) & m)] - h[j * size + ((i - 1) & m)]) / (2 * px), sy = (h[((j + 1) & m) * size + i] - h[((j - 1) & m) * size + i]) / (2 * px)
    out[k * 4] = byte(0.5 - sx * 0.55); out[k * 4 + 1] = byte(0.5 - sy * 0.55)
    out[k * 4 + 2] = byte(0.78 + (h[k] - mean[k]) * 55)
    out[k * 4 + 3] = byte(stone[k])
  }
  return out
}

const map = (data, size, type) => {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, type)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
const flat = (...v) => map(new Uint8Array(v), 1, THREE.UnsignedByteType)
const lumpMap = texture(flat(128, 0, 0, 128)), crumbMap = texture(flat(128, 128, 200, 0))
let made = false
export function makeSoil() {
  if (made) return
  made = true
  const land = lumps(), half = new Uint16Array(land.length)
  for (let i = 0; i < land.length; i++) half[i] = THREE.DataUtils.toHalfFloat(land[i])
  lumpMap.value = map(half, 512, THREE.HalfFloatType)
  crumbMap.value = map(trodden(), 1024, THREE.UnsignedByteType)
}

// ------------------------------------------------------------------ for shaders

const turn = (v, c, s) => vec2(v.x.mul(c).add(v.y.mul(s)), v.y.mul(c).sub(v.x.mul(s)))
/** Lumps of a few metres and of a stride at a place of the plane: slope to add to a normal (x, z), low: 1 in a hollow, 0 on a rise. */
export const lieOf = (q) => {
  const a = lumpMap.sample(turn(q, 0.8, 0.6).div(31)).toVar(), b = lumpMap.sample(turn(q, 0.34, -0.94).div(7.3)).toVar()
  return { slope: turn(a.gb, 0.8, -0.6).mul(-0.4 / 31).add(turn(b.gb, 0.34, 0.94).mul(-0.12 / 7.3)).toVar(), low: smoothstep(0.64, 0.36, a.r.mul(0.45).add(b.r.mul(0.55))).toVar() }
}
/** Prints, clods and pebbles: slope, light that reaches the spot, stones. pick 0..1 changes between two copies, so that none comes back in sight. */
export const printsOf = (q, pick) => {
  const m = mix(crumbMap.sample(q.div(CRUMB)), crumbMap.sample(turn(q, 0.52, 0.854).div(CRUMB * 1.13)), pick).toVar(), dent = m.rg.sub(0.5).mul(1.9)
  return { slope: mix(dent, turn(dent, 0.52, -0.854), pick), light: m.b, stone: m.a }
}
/**
 * Ways that people, flocks and carts have trodden across open land: they run where a very large copy of the lumps crosses its mean height.
 * d: metres from the middle, trodden: how well, 0..1, cart: 1 for a track with two ruts, 0 for a footpath, across: direction (x, z)
 */
const TRAIL = 640
export const trail = (q, level) => {
  const s = lumpMap.sample(q.div(TRAIL)), m = (level === undefined ? s : s.level(level)).toVar(), k = m.gb.length().max(1.2).toVar()
  return { d: m.r.sub(0.5).div(k).mul(TRAIL).toVar(), trodden: smoothstep(0.4, 0.5, m.a).toVar(), cart: smoothstep(0.55, 0.57, m.a).toVar(), across: m.gb.div(k) }
}
/** Earth, gravel and turf that belong to a model (yards, the quay, the bank of the moat) get the same relief, for archmat.js. Changes albedo, rough, n and ao. */
export const dressSoil = ({ p, albedo, rough, n, ao, mid }) => {
  const dist = cameraPosition.distance(p).toVar(), { slope, low } = lieOf(p.xz), tread = smoothstep(30, 12, dist).mul(0.85).toVar()
  albedo.mulAssign(mix(vec3(1.1, 1.1, 1.12), vec3(0.8, 0.79, 0.78), low))
  If(tread.greaterThan(0.01), () => {
    const { slope: dent, light, stone } = printsOf(p.xz, smoothstep(0.46, 0.54, mid.g))
    slope.addAssign(dent.mul(tread))
    ao.mulAssign(mix(float(1), light.mul(1.25), tread))
    albedo.mulAssign(mix(float(1), light.mul(0.9).add(0.3), tread))
    albedo.assign(mix(albedo, vec3(0.36, 0.33, 0.28), stone.mul(tread).mul(0.6)))
  })
  n.assign(normalize(n.add(vec3(slope.x, 0, slope.y))))
  rough.assign(rough.max(0.86))
}
