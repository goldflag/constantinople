// Lighting shared by every surface: one sun with cached soft shadows, a measured sky, optional baked probes.
// Materials describe a surface in world space, `lit` turns it into radiance and fills the G-buffer.
import * as THREE from 'three/webgpu'
import {
  Fn, If, Loop, abs, acos, cameraPosition, clamp, cross, dFdx, dFdy, dot, equirectUV, exp, float, int, inverseSqrt, ivec2, length, max, min, mix,
  normalize, positionWorld, pow, property, reflect, screenCoordinate, smoothstep, sqrt, texture, textureLoad, uniform, uniformArray,
  vec2, vec3, vec4, cameraViewMatrix, sin, cos, renderGroup,
} from 'three/tsl'

import { SUN_COLOR, SUN_DIR, projectSky } from '../../kit/skymath.js'
import { clearSky } from '../../kit/air.js'

/** For uniforms that are the same for every object of a picture. Without it three.js uploads them again for each object. */
export const shared = (n) => n.setGroup(renderGroup)

export const SUN = new THREE.Vector3(...SUN_DIR)
export const u = {
  sunDir: shared(uniform(SUN.clone())),
  sunColor: shared(uniform(new THREE.Color(...SUN_COLOR))), // irradiance on a surface facing the sun
  skyGain: shared(uniform(1)),
  frame: shared(uniform(0)),
  time: shared(uniform(0)),
  curVP: shared(uniform(new THREE.Matrix4())),
  prevVP: shared(uniform(new THREE.Matrix4())),
  haze: shared(uniform(1 / 21000)),
  hazeColor: shared(uniform(new THREE.Color(0.4, 0.46, 0.56))), // mean colour of the sky just above the horizon, filled in by loadSky()
  groundLight: shared(uniform(new THREE.Color(0, 0, 0))), // what skyIrradiance() counts as light from the ground, on a face that looks straight down
  indoor: shared(uniform(0)), // metres of haze-free air around the eye when it is under a roof
  cloudDrift: shared(uniform(new THREE.Vector2())), // how far the wind has carried the air with the clouds, metres (src/world/clouds.js)
  cloudShift: shared(uniform(new THREE.Vector3(0, 1, 0))), // what wind and visitor have moved since the picture of the clouds was drawn
  cloudLayer: shared(uniform(0)), // the layer of that picture which is complete
  castDir: shared(uniform(SUN.clone())), // the direction depth is measured along while drawing shadow or height maps
}

// ------------------------------------------------------------------ G-buffer

export const ambientOut = property('vec3', 'AmbientOut')
export const normalOut = property('vec4', 'NormalOut') // view normal 0..1, roughness
/** 0 = steady surface, 1 = picture changes by itself (water): the temporal filter then trusts new frames more. */
export const restlessOut = property('float', 'RestlessOut')
/** 1 where the shadow of a walking figure lies or lay a moment ago: the ground does not move, but its picture does. Filled in by lit(). */
export const shadeOut = property('float', 'ShadeOut')
/** Screen motion of a point that is `before` metres away from where it was last frame (0 for static things). */
export const motion = (p, before = vec3(0)) => {
  const a = u.curVP.mul(vec4(p, 1)), b = u.prevVP.mul(vec4(p.add(before), 1))
  return a.xy.div(a.w).sub(b.xy.div(b.w))
}

// ------------------------------------------------------------------ sky

/** The clear sky as a panorama (loadSky), and the clouds before it: a round picture with the zenith in the middle and the horizon at its rim, premultiplied, a = share of the sky they hide. */
export const skyMap = texture(new THREE.DataTexture(new Uint8Array([120, 150, 190, 255]), 1, 1))
skyMap.value.needsUpdate = true
export const cloudMap = texture(new THREE.DataArrayTexture(new Uint8Array(8), 1, 1, 2))
cloudMap.value.needsUpdate = true
/** Sky without clouds. level: how blurred, one step doubles the width; 0 is 0.09° sharp. */
export const clearAir = (dir, level) => skyMap.sample(equirectUV(dir)).level(float(level).sub(SKY_STEP).max(0)).rgb.mul(u.skyGain)
export const cloudsAt = (dir, level) => {
  const y = max(dir.y, 0), d = normalize(vec3(dir.x.add(u.cloudShift.x.mul(y)), y.mul(u.cloudShift.y), dir.z.add(u.cloudShift.z.mul(y)))).toVar()
  return cloudMap.sample(d.xz.div(max(length(d.xz), 1e-4)).mul(acos(d.y.min(1)).mul(0.995 / Math.PI)).add(0.5)).depth(int(u.cloudLayer)).level(level)
}
export const skyRadiance = (dir, level) => {
  // What mirrors the sky never shows a cloud quite sharp: small waves would make its edge sparkle.
  const c = cloudsAt(dir, max(level, 0).add(1.6)).toVar()
  return clearAir(dir, level).mul(c.a.oneMinus()).add(c.rgb)
}
// Irradiance of the sky plus sunlit ground, order-2 spherical harmonics, filled in by loadSky().
const sh = shared(uniformArray(Array.from({ length: 9 }, () => new THREE.Vector3(0.3, 0.3, 0.3))))
export const skyIrradiance = (n) => {
  const k = (i) => sh.element(i)
  return max(
    k(0).add(k(1).mul(n.y)).add(k(2).mul(n.z)).add(k(3).mul(n.x))
      .add(k(4).mul(n.x.mul(n.y))).add(k(5).mul(n.y.mul(n.z))).add(k(6).mul(n.z.mul(n.z).mul(3).sub(1)))
      .add(k(7).mul(n.x.mul(n.z))).add(k(8).mul(n.x.mul(n.x).sub(n.y.mul(n.y)))),
    vec3(0),
  )
}
/**
 * Haze between the eye (at height eyeY) and a point: returns [transmittance, in-scattered light], both per colour.
 * It thins out with height, takes more of the blue than of the red, and looking down it has the even colour of the whole horizon
 * instead of the bit of sky that happens to stand above the point. Clouds are left out: src/world/clouds.js fades them into the same clear air.
 */
export const aerial = (dir, dist, eyeY) => {
  const H = 1200, rise = dir.y.mul(dist).div(H).toVar(), steep = rise.abs().greaterThan(0.001)
  const thin = exp(max(eyeY, 0).div(-H)).mul(steep.select(exp(rise.negate().clamp(-20, 20)).oneMinus().div(steep.select(rise, float(1))), float(1)))
  const depth = max(dist.sub(u.indoor), 0).mul(thin).mul(u.haze), t = exp(depth.negate().mul(vec3(0.75, 1, 1.45)))
  const low = normalize(vec3(dir.x, max(dir.y, 0.03), dir.z))
  return [t, mix(clearAir(low, 5), u.hazeColor, smoothstep(0.02, -0.35, dir.y).mul(0.85).add(0.1)).mul(t.oneMinus())]
}

const SKY = [512, 256], SKY_STEP = 3 // its first level is as coarse as level 3 of clouds and callers
/** Eyes and films see a paler blue than a meter does. The light of the sky is toned down in the same way, see NEUTRAL in skymath.js. */
const PALE = 0.74
/** Works out the clear sky and projects its light. */
export function loadSky() {
  const [width, height] = SKY, air = clearSky(SUN_DIR), raw = new Float32Array(width * height * 4), half = new Uint16Array(raw.length), f = THREE.DataUtils.toHalfFloat
  const around = Math.atan2(SUN_DIR[2], SUN_DIR[0]), same = new Map()
  // Both sides of the sun are alike, so each row is worked out for half of the horizon and looked up. Below the horizon, where far land and sea end, the haze goes on and fades.
  for (let j = 0; j < height; j++) {
    const v = 0.5 - (j + 0.5) / height, el = v * Math.PI, y = Math.max(Math.sin(el), 0.002), r = Math.sqrt(1 - y * y), n = width / 2, row = []
    if (el < -0.21) continue
    const key = Math.max(j, height / 2) > height / 2 ? 'low' : j
    if (!same.has(key)) {
      for (let i = 0; i <= n; i++) { const a = around + (i / n) * Math.PI; row.push(air(r * Math.cos(a), y, r * Math.sin(a))) }
      same.set(key, row)
    }
    const line = same.get(key), fade = el < 0 ? (1 + el / 0.21) ** 0.7 : 1
    for (let i = 0; i < width; i++) {
      const a = Math.abs(((((i + 0.5) / width - 0.5) * 2 * Math.PI - around) / Math.PI + 3) % 2 - 1) * n, k = Math.min(n - 1, Math.floor(a)), o = ((height - 1 - j) * width + i) * 4
      for (let q = 0; q < 3; q++) raw[o + q] = (line[k][q] + (line[k + 1][q] - line[k][q]) * (a - k)) * fade
      raw[o + 3] = 1
    }
  }
  const { gain, coefficients, ground } = projectSky({ width, height, get: (i) => raw[i], topDown: false }, 0)
  u.skyGain.value = gain
  // In the open the eye takes still more of the blue of the shade for white than in a room (NEUTRAL holds for both).
  const toned = ([r, g, b]) => { const l = r * 0.2126 + g * 0.7152 + b * 0.0722; return [r, g, b].map((v) => l + (v - l) * 0.72) }
  sh.array.forEach((q, k) => q.fromArray(toned(coefficients[k])))
  u.groundLight.value.setRGB(...toned(ground).map((g) => g * Math.PI))
  // Mean of the lowest eight degrees; the glow round the sun counts no more than its share.
  const sum = [0, 0, 0]
  let count = 0
  for (let i = 0; i < raw.length; i += 4) {
    const l = raw[i] * 0.2126 + raw[i + 1] * 0.7152 + raw[i + 2] * 0.0722, up = ((Math.floor(i / 4 / width) + 0.5) / height - 0.5) * 180
    for (let q = 0; q < 3; q++) raw[i + q] = l + (raw[i + q] - l) * PALE
    if (up > 0 && up < 8) { count++; for (let q = 0; q < 3; q++) sum[q] += Math.min(raw[i + q] * gain, 1.9) }
  }
  for (let i = 0; i < raw.length; i++) half[i] = f(raw[i])
  u.hazeColor.value.setRGB(...sum.map((s) => s / count))
  const map = new THREE.DataTexture(half, width, height, THREE.RGBAFormat, THREE.HalfFloatType)
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.wrapS = THREE.RepeatWrapping
  map.generateMipmaps = true
  map.needsUpdate = true
  skyMap.value = map
}

// ------------------------------------------------------------------ shadows (maps are drawn by shadows.js)

export const LEVELS = [22, 80, 300, 1200, 5200] // half-widths in metres
export const MOVING = [15, 110] // the same for people and animals: two more layers behind the cached ones, drawn anew every frame (src/world/crowd-draw.js)
export const SHADOW_SIZE = 2048
export const SHADOW_BIAS = 20000
export const shadowMap = new THREE.RenderTarget(SHADOW_SIZE, SHADOW_SIZE, { depth: LEVELS.length + MOVING.length, type: THREE.FloatType, format: THREE.RedFormat })
shadowMap.texture.minFilter = shadowMap.texture.magFilter = THREE.NearestFilter
shadowMap.texture.isArrayTexture = true
shadowMap.texture.generateMipmaps = false
export const right = new THREE.Vector3(0, 1, 0).cross(SUN).normalize()
export const up = SUN.clone().cross(right).normalize()
export const levels = shared(uniformArray([...LEVELS, ...MOVING].map((r) => new THREE.Vector4(1e9, 1e9, r, 0))))
const uRight = shared(uniform(right)), uUp = shared(uniform(up))

/** Where people and animals touch the ground, seen from above: darkness (red), the part of it that walks (green) and height of the floor (alpha). Drawn by src/world/crowd-draw.js; x, z, half width of the square. */
export const CONTACT = 40, CONTACT_SIZE = 1024
export const contactMap = new THREE.RenderTarget(CONTACT_SIZE, CONTACT_SIZE, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false })
export const contactSquare = shared(uniform(new THREE.Vector3(1e9, 1e9, CONTACT)))
/** x: how much of the light of the sky reaches the floor between their feet. The sun does not need it, it has real shadows. y: see shadeOut. */
const footing = /*@__PURE__*/ Fn(([p, n]) => {
  const free = vec2(1, 0).toVar(), q = p.xz.sub(contactSquare.xy).div(contactSquare.z).toVar(), e = max(abs(q.x), abs(q.y))
  If(e.lessThan(0.99).and(n.y.greaterThan(0.5)), () => {
    const c = q.mul(0.5).add(0.5).mul(CONTACT_SIZE).sub(0.5).toVar(), i = ivec2(c.floor()).toVar(), f = c.fract().toVar()
    const at = (x, y) => { const t = textureLoad(contactMap.texture, clamp(i.add(ivec2(x, y)), ivec2(0), ivec2(CONTACT_SIZE - 1))); return abs(t.a.sub(p.y)).lessThan(0.35).select(t.rg, vec2(0)) }
    const dark = mix(mix(at(0, 0), at(1, 0), f.x), mix(at(0, 1), at(1, 1), f.x), f.y).mul(smoothstep(0.99, 0.8, e)).toVar()
    free.assign(vec2(dark.x.oneMinus(), smoothstep(0.02, 0.2, dark.y).mul(0.6)))
  })
  return free
}).setLayout({ name: 'footing', type: 'vec2', inputs: [{ name: 'p', type: 'vec3' }, { name: 'n', type: 'vec3' }] })

// Shade of the clouds. They stand too high for the shadow maps, and those stay as they are while the clouds move on: their share is multiplied in.
export const CLOUD_BASE = 1200, CLOUD_TILE = 24576 // metres: height of their floor, and after how many the sky of cumulus repeats
export const shadeMap = texture(new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1))
shadeMap.value.needsUpdate = true
/** Share of the sunlight that the clouds let through to p. level: how blurred; 0 is 24 m, one step doubles it. */
export const cloudShade = (p, level = 0) => shadeMap.sample(p.xz.add(vec2(SUN.x / SUN.y, SUN.z / SUN.y).mul(p.y.mul(-1).add(CLOUD_BASE))).sub(u.cloudDrift).div(CLOUD_TILE)).level(level).r.mul(0.93).add(0.07)

export const noise = (salt = 0) => {
  // Interleaved gradient noise, moved every frame so that the temporal filter averages it.
  const p = screenCoordinate.xy.add(u.frame.add(salt).mul(5.588238))
  return p.x.mul(0.06711056).add(p.y.mul(0.00583715)).fract().mul(52.9829189).fract()
}
/** x: 1 in sunlight, 0 in shadow, with a penumbra that widens with distance from the caster. y: see shadeOut. */
const shadowAt = /*@__PURE__*/ Fn(([p, n, jitter]) => {
  const xy = vec2(dot(p, uRight), dot(p, uUp)).toVar()
  const level = int(-1).toVar()
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    const e = abs(xy.sub(levels.element(i).xy)).div(levels.element(i).z)
    If(max(e.x, e.y).lessThan(jitter.mul(-0.08).add(0.97)), () => {
      level.assign(i)
    })
  }
  const light = float(1).toVar(), moved = float(0).toVar()
  If(level.greaterThanEqual(0), () => {
    const L = levels.element(level).toVar()
    const texel = L.z.mul(2 / SHADOW_SIZE)
    const slope = dot(n, u.sunDir).clamp(0, 1).oneMinus()
    const q = p.add(n.mul(texel.mul(slope.mul(1.6).add(0.7)))).toVar()
    const depth = dot(q, u.sunDir).add(SHADOW_BIAS + 0.012).add(texel.mul(0.6)).toVar()
    const uvw = vec2(dot(q, uRight).sub(L.x).div(L.z), dot(q, uUp).sub(L.y).div(L.z).negate()).mul(0.5).add(0.5).mul(SHADOW_SIZE).toVar()
    const fetch = (o) => textureLoad(shadowMap.texture, ivec2(clamp(uvw.add(o), 0, SHADOW_SIZE - 1))).depth(level).r
    const angle = jitter.mul(6.2831853)
    const disc = (i, count, r) => {
      const a = float(i).mul(2.3999632).add(angle), d = sqrt(float(i).add(0.5).div(count)).mul(r)
      return vec2(cos(a), sin(a)).mul(d)
    }
    const search = max(float(0.28).div(texel), 2.5).min(26)
    const sum = float(0).toVar(), hits = float(0).toVar()
    Loop({ start: 0, end: 8 }, ({ i }) => {
      const z = fetch(disc(i, 8, search))
      const hit = z.greaterThan(depth).select(float(1), float(0))
      sum.addAssign(z.mul(hit))
      hits.addAssign(hit)
    })
    If(hits.greaterThan(0), () => {
      const penumbra = sum.div(hits).sub(depth).mul(0.0052).div(texel).clamp(1.1, 30)
      const lit = float(0).toVar()
      Loop({ start: 0, end: 12 }, ({ i }) => {
        lit.addAssign(fetch(disc(i, 12, penumbra)).greaterThan(depth).select(float(0), float(1)))
      })
      light.assign(lit.div(12))
    })
  })
  If(light.greaterThan(0), () => { light.mulAssign(cloudShade(p)) })
  // People and animals. Only they are in these layers, so the ground needs no margin against its own shadow.
  If(light.greaterThan(0), () => {
    const layer = int(-1).toVar()
    for (let i = LEVELS.length + MOVING.length - 1; i >= LEVELS.length; i--) {
      const e = abs(xy.sub(levels.element(i).xy)).div(levels.element(i).z)
      If(max(e.x, e.y).lessThan(jitter.mul(-0.1).add(0.98)), () => {
        layer.assign(i)
      })
    }
    If(layer.greaterThanEqual(0), () => {
      const L = levels.element(layer).toVar(), depth = dot(p, u.sunDir).add(SHADOW_BIAS + 0.012).toVar(), hidden = float(0).toVar()
      const c = vec2(xy.x.sub(L.x).div(L.z), xy.y.sub(L.y).div(L.z).negate()).mul(0.5).add(0.5).mul(SHADOW_SIZE).toVar()
      Loop({ start: 0, end: 7 }, ({ i }) => {
        const a = float(i).mul(2.3999632).add(jitter.mul(6.2831853)), d = sqrt(float(i).add(0.5).div(7)).mul(1.5)
        hidden.addAssign(abs(textureLoad(shadowMap.texture, ivec2(clamp(c.add(vec2(cos(a), sin(a)).mul(d)), 0, SHADOW_SIZE - 1))).depth(layer).r).greaterThan(depth).select(float(1), float(0)))
      })
      // Walking figures write their depth with a minus. Looked for in 15 cm around, which is what they walk in seven frames.
      const reach = float(0.15 * SHADOW_SIZE / 2).div(L.z).clamp(2, 10)
      Loop({ start: 0, end: 8 }, ({ i }) => {
        const a = float(i).mul(2.3999632).add(jitter.mul(6.2831853)), d = sqrt(float(i).add(0.5).div(8)).mul(reach)
        If(textureLoad(shadowMap.texture, ivec2(clamp(c.add(vec2(cos(a), sin(a)).mul(d)), 0, SHADOW_SIZE - 1))).depth(layer).r.negate().greaterThan(depth), () => { moved.assign(1) })
      })
      light.mulAssign(hidden.div(7).oneMinus())
    })
  })
  return vec2(light, moved)
}).setLayout({ name: 'shadowAt', type: 'vec2', inputs: [{ name: 'p', type: 'vec3' }, { name: 'n', type: 'vec3' }, { name: 'jitter', type: 'float' }] })
export const sunShadow = (p, n) => shadowAt(p, n, noise()).x

/** Cheap yes/no sun test for points in the air. sunAt() counts the shade of clouds, sunBelow() leaves it out for those who ask many times. */
export const sunBelow = /*@__PURE__*/ Fn(([p]) => {
  const xy = vec2(dot(p, uRight), dot(p, uUp)).toVar(), level = int(-1).toVar()
  for (let i = 2; i >= 0; i--) {
    const e = abs(xy.sub(levels.element(i).xy)).div(levels.element(i).z)
    If(max(e.x, e.y).lessThan(0.98), () => {
      level.assign(i)
    })
  }
  const lit = float(1).toVar()
  If(level.greaterThanEqual(0), () => {
    const L = levels.element(level).toVar()
    const c = vec2(xy.x.sub(L.x).div(L.z), xy.y.sub(L.y).div(L.z).negate()).mul(0.5).add(0.5).mul(SHADOW_SIZE)
    lit.assign(textureLoad(shadowMap.texture, ivec2(c)).depth(level).r.greaterThan(dot(p, u.sunDir).add(SHADOW_BIAS + 0.03)).select(float(0), float(1)))
  })
  return lit
}).setLayout({ name: 'sunBelow', type: 'float', inputs: [{ name: 'p', type: 'vec3' }] })
export const sunAt = (p) => sunBelow(p).mul(cloudShade(p))

// How much sky is left between the houses: r = share seen from the ground, g = height at which the view opens up.
// Drawn once from above by openness.js.
export const openMap = texture(new THREE.DataTexture(new Float32Array([1, 0, 0, 0]), 1, 1, THREE.RGBAFormat, THREE.FloatType))
openMap.value.needsUpdate = true
export const openArea = shared(uniform(new THREE.Vector4(0, 0, 1, 0))) // x0, z0, size, ready
/** 1 where p lies under a roof (or under the ground), 0 below the open sky. */
export const underRoof = (p) => {
  const w = p.xz.sub(openArea.xy).div(openArea.z)
  return smoothstep(0.3, 1.3, openMap.sample(w).level(0).a.sub(p.y)).mul(openArea.w)
}
// Light thrown back by the city itself, from bounce.js: r = share of the ground around that is sunlit, g = how much of the view is filled by sunlit walls, b, a = where they stand.
export const bounceMap = texture(new THREE.DataTexture(new Float32Array([1, 0, 0, 0]), 1, 1, THREE.RGBAFormat, THREE.FloatType))
bounceMap.value.needsUpdate = true
const PAVING = [0.275, 0.225, 0.175], WALLS = [0.46, 0.355, 0.268] // mean colours of paving with earth, and of plaster, stone, brick and roof tiles
/**
 * Irradiance at p on a face looking along n from sunlit ground and walls, and from the sky by way of both. open: share of the sky seen from p, above: 0 on the ground, 1 at the
 * height of the roofs around. In a lane this light comes down from the upper walls: little of it reaches the foot, and less the underside of a sill or a beam.
 */
const bounced = (p, n, open, above) => {
  const m = bounceMap.sample(p.xz.add(n.xz.mul(2.5)).sub(openArea.xy).div(openArea.z)).level(0).toVar(), sun = u.sunColor.mul(cloudShade(p, 3)).toVar(), closed = open.oneMinus()
  const down = n.y.mul(-0.5).add(0.5), ground = vec3(...PAVING).mul(sun.mul(SUN.y).mul(m.r).add(open.mul(0.85).add(0.1)))
  const walls = vec3(...WALLS).mul(sun.mul(m.g.mul(0.25).add(dot(m.ba, n.xz).mul(0.5)).max(0)).div(Math.PI))
  const deep = mix(float(0.62), float(1), smoothstep(0, 0.8, above)), under = mix(float(1), float(0.45), down.mul(down))
  // What is seen of walls and ground in the shade: lit by the sky, and once more by the light above.
  return ground.mul(down).add(walls.mul(smoothstep(0, 0.25, closed)).mul(deep)).add(sun.mul(0.027).add(vec3(0.25, 0.198, 0.168)).mul(closed).mul(deep).mul(under).mul(1.12))
}
const surroundings = (p) => {
  const w = p.xz.sub(openArea.xy).div(openArea.z), m = openMap.sample(w).level(0)
  const above = p.y.sub(m.b).div(max(m.g.sub(m.b), 1)).clamp(0, 1)
  const seen = mix(m.r, float(1), above.mul(above.mul(-1).add(2)))
  const on = openArea.w.mul(smoothstep(0, 0.01, min(min(w.x, w.y), min(w.x.oneMinus(), w.y.oneMinus()))))
  return { open: mix(float(1), seen, on), above }
}
/** Share of the sky that is seen from p between the buildings. */
export const openSky = (p) => surroundings(p).open

// ------------------------------------------------------------------ surfaces

/** Tangent-space normal from an array texture's rg → world normal, no vertex tangents needed. */
export const bump = (n, p, uv, rg, strength = 1) => {
  const m = rg.mul(2).sub(1).mul(strength)
  const z = sqrt(max(float(1).sub(dot(m, m)), 0.04))
  const p1 = dFdx(p), p2 = dFdy(p), t1 = dFdx(uv), t2 = dFdy(uv)
  const a = cross(p2, n), b = cross(n, p1)
  const T = a.mul(t1.x).add(b.mul(t2.x)), B = a.mul(t1.y).add(b.mul(t2.y))
  const k = inverseSqrt(max(max(dot(T, T), dot(B, B)), 1e-20))
  return normalize(T.mul(k).mul(m.x).add(B.mul(k).mul(m.y)).add(n.mul(z)))
}

/**
 * Radiance of an opaque surface. s = { albedo, normal, geo (unbent normal), rough, metal, ao, emissive, sss, probe, wet }.
 * probe: optional, at(p, geo) → { blend, irradiance(n), specular(dir, rough, metal) } from baked volumes.
 * at: where to look up the shadow if not at the surface itself (flat stand-ins for trees).
 * gloss: factor on all reflections, for foliage: leaves hide each other, a crown does not shine like a ball. Default 1.
 */
export const lit = (s) => {
  const p = positionWorld
  const n = normalize(s.normal).toVar(), geo = s.geo ?? n
  const v = normalize(cameraPosition.sub(p)).toVar(), l = u.sunDir
  const rough = clamp(s.rough, 0.045, 1).toVar(), metal = s.metal ?? float(0), foot = footing(p, geo).toVar(), ao = (s.ao ?? float(1)).mul(foot.x).toVar()
  const albedo = s.albedo.toVar()
  const nv = abs(dot(n, v)).add(1e-4).min(1).toVar(), nl = dot(n, l).toVar()
  const f0 = mix(vec3(0.04), albedo, metal), diffuse = albedo.mul(float(1).sub(metal))
  const shadow = float(0).toVar()
  shadeOut.assign(foot.y)
  const side = dot(geo, l)
  If(max(side, s.sss ? side.negate() : side).greaterThan(0), () => {
    const both = shadowAt(s.at ?? p, s.sss ? geo.mul(side.sign()) : geo, noise()).toVar()
    shadow.assign(both.x)
    shadeOut.assign(max(foot.y, both.y))
  })
  const direct = vec3(0).toVar()
  If(shadow.greaterThan(0).and(nl.greaterThan(0)), () => {
    const h = normalize(v.add(l)), nh = dot(n, h).clamp(0, 1), vh = dot(v, h).clamp(0, 1)
    const a = rough.mul(rough), a2 = a.mul(a)
    const d = nh.mul(nh).mul(a2.sub(1)).add(1)
    const D = a2.div(d.mul(d).mul(Math.PI))
    const V = float(0.5).div(nl.mul(sqrt(nv.mul(nv).mul(a2.oneMinus()).add(a2))).add(nv.mul(sqrt(nl.mul(nl).mul(a2.oneMinus()).add(a2)))))
    const F = f0.add(f0.oneMinus().mul(pow(vh.oneMinus(), 5)))
    const shine = F.mul(D.mul(V).min(40))
    direct.assign(diffuse.div(Math.PI).add(s.gloss ? shine.mul(s.gloss) : shine).mul(nl))
  })
  let sun = direct
  if (s.sss) sun = sun.add(s.sss.mul(albedo).mul(max(nl.negate(), 0).mul(0.8).add(0.15)).div(Math.PI))
  sun = sun.mul(shadow).mul(u.sunColor)
  // Ambient: diffuse from the sky or the probes, specular from the blurred panorama.
  const r = reflect(v.negate(), n)
  // Between buildings part of the sky is replaced by walls, themselves lit by sun and sky.
  // A wall that looks across a lane sees less of the sky than the ground does: the houses opposite hide it.
  const around = surroundings(p), open = pow(s.sky ?? around.open, n.y.abs().oneMinus().mul(0.5).add(1)).toVar()
  let E = max(skyIrradiance(n).sub(u.groundLight.mul(n.y.mul(-0.5).add(0.5))), 0).mul(open).add(bounced(p, n, open, around.above))
  let spec = skyRadiance(normalize(vec3(r.x, max(r.y, -0.02), r.z)), sqrt(rough).mul(8.5)).mul(smoothstep(-0.35, 0.25, r.y).mul(0.85).add(0.15)).mul(open)
  // As with the light of the sky (NEUTRAL in skymath.js): an eye standing in the shade takes most of the blue for white
  spec = mix(vec3(dot(spec, vec3(0.2126, 0.7152, 0.0722))), spec, 0.8)
  if (s.probe) {
    const here = s.probe.at(p, geo)
    E = mix(E, here.irradiance(n), here.blend)
    spec = mix(spec, here.specular(r, rough, metal), here.blend)
  }
  // Environment BRDF fit by Karis.
  const c0 = rough.mul(vec4(-1, -0.0275, -0.572, 0.022).x).add(1), c1 = rough.mul(-0.0275).add(0.0425), c2 = rough.mul(-0.572).add(1.04), c3 = rough.mul(0.022).add(-0.04)
  const a004 = min(c0.mul(c0), exp(nv.mul(-9.28 * 0.6931472))).mul(c0).add(c1)
  let env = f0.mul(a004.mul(-1.04).add(c2)).add(a004.mul(1.04).add(c3))
  if (s.gloss) env = env.mul(s.gloss)
  const occ = clamp(pow(nv.add(ao), exp(rough.mul(-16).sub(1).mul(0.6931472))).sub(1).add(ao), 0, 1)
  const ambient = diffuse.div(Math.PI).mul(E).mul(ao).add(spec.mul(env).mul(occ)).toVar()
  ambientOut.assign(ambient)
  normalOut.assign(vec4(cameraViewMatrix.mul(vec4(n, 0)).xyz.mul(0.5).add(0.5), rough))
  return s.emissive ? sun.add(ambient).add(s.emissive) : sun.add(ambient)
}
