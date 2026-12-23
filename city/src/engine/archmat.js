// The one material for everything built by people. A material id per vertex selects a layer in two texture arrays.
import * as THREE from 'three/webgpu'
import {
  Discard, Fn, If, fwidth, abs, attribute, cameraPosition, dFdx, dFdy, float, floor, fract, int, length, max, mix, modelWorldMatrix, normalGeometry, normalize, positionGeometry, positionWorld,
  property, pow, round, modelViewProjection, sin, smoothstep, texture, uniformArray, uv, vec2, vec3, vec4, dot, vertexColor,
} from 'three/tsl'
import { materials, layerCount, M } from '../../kit/materials.js'
import { SHAFT } from '../../kit/shaft.js'
import { NEAR, STEP } from '../../kit/layer.js'
import { SHADOW_BIAS, bump, lit, motion, u, restlessOut, shared, skyRadiance, sunAt } from './shading.js'
import { instance } from './instances.js'

export const velocityOut = property('vec2', 'VelocityOut')
const placeholder = () => {
  const t = new THREE.DataArrayTexture(new Uint8Array(4 * layerCount).fill(128), 1, 1, layerCount)
  t.needsUpdate = true
  return t
}
export const albedoMap = texture(placeholder())
export const normalMap = texture(placeholder())
export const noiseMap = texture(new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1))
const sizes = shared(uniformArray(materials.map((m) => m.size), 'float'))
const metals = shared(uniformArray(materials.map((m) => m.metal), 'float'))

export async function loadTextures(renderer, base, size = 1024, progress = () => {}) {
  const dir = base + (size === 2048 ? '2k/' : '1k/')
  const make = (srgb) => {
    const rt = new THREE.RenderTarget(size, size, { depth: layerCount, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
    const t = rt.texture
    t.isArrayTexture = true
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
    renderer.initRenderTarget(rt)
    return t
  }
  const maps = [make(true), make(false)]
  const { device } = renderer.backend
  let n = 0
  await Promise.all(
    materials.flatMap(({ id, name }) =>
      ['a', 'n'].map(async (kind, k) => {
        const url = dir + String(id).padStart(2, '0') + '_' + kind + '.webp'
        let source
        try {
          const r = await fetch(url)
          if (!r.ok || !r.headers.get('content-type')?.includes('image')) throw 0
          source = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: size, resizeHeight: size })
        } catch {
          if (name !== 'flame') console.warn('Missing texture', url)
          source = await createImageBitmap(new ImageData(new Uint8ClampedArray(size * size * 4).fill(1).map((_, i) => (k ? [128, 128, 255, 128] : [170, 165, 155, 200])[i % 4]), size), { premultiplyAlpha: 'none' })
        }
        device.queue.copyExternalImageToTexture({ source }, { texture: renderer.backend.get(maps[k]).texture, origin: { x: 0, y: 0, z: id }, premultipliedAlpha: false }, [size, size])
        source.close()
        progress(++n / (materials.length * 2))
      }),
    ),
  )
  for (const m of maps) renderer.backend.textureUtils.generateMipmaps(m)
  albedoMap.value = maps[0]
  normalMap.value = maps[1]
  const noise = await new THREE.TextureLoader().loadAsync(base + 'noise.png').catch(() => null)
  if (noise) {
    noise.wrapS = noise.wrapT = THREE.RepeatWrapping
    noise.colorSpace = THREE.NoColorSpace
    noise.anisotropy = 4
    noiseMap.value = noise
  }
}

/** Sample one layer of the arrays. Returns { rgb, rough, rg, ao, height, uv }. */
export const sampleLayer = (id, coord) => {
  const w = coord.div(sizes.element(id))
  const a = albedoMap.sample(w).depth(id), n = normalMap.sample(w).depth(id)
  return { rgb: a.rgb, rough: a.a, rg: n.rg, ao: n.b, height: n.a, uv: w }
}

// Large bare surfaces would show the texture repeating. These materials have no courses or joints, so two shifted copies can
// take turns; which one is on top follows a slow noise, and the higher one wins along the seam.
const FREE = ['plaster', 'plasterWorn', 'marble', 'proconnesian', 'verde', 'porphyry', 'giallo', 'rosso', 'blackmarble', 'limestone', 'cobble', 'dirt', 'gravel', 'grass', 'drygrass', 'soil', 'sand', 'cliff', 'fresco']
const free = shared(uniformArray(materials.map((m) => (FREE.includes(m.name) ? 1 : 0)), 'float'))
const coursed = shared(uniformArray(materials.map((m) => (['brick', 'ashlar', 'bands'].includes(m.name) ? 1 : 0)), 'float'))
// The steps of 1/256 matter: without them the shader compiler may add a coordinate to the large product before taking the fraction
// (fast maths), which rounds the coordinate itself to 1/256 of the texture – the stone then shows squares of 8 mm.
const hash2 = (n) => fract(sin(vec2(n.mul(127.1), n.mul(311.7)).add(vec2(1.7, 9.2))).mul(43758.5453)).mul(256).floor().div(256)
export const sampleVaried = (id, coord, house, shaft = null) => {
  const size = sizes.element(id), w = coord.div(size).toVar(), dx = dFdx(w).toVar(), dy = dFdy(w).toVar(), at = w.toVar()
  const vary = house ? id.equal(M.plasterWorn).select(float(0), free.element(id)).toVar() : free.element(id).toVar()
  if (shaft) vary.mulAssign(shaft.oneMinus()) // runs round a column and meets itself: nothing may move
  const k = noiseMap.sample(coord.mul(0.061)).level(3).r.mul(11).add(noiseMap.sample(coord.mul(0.17).add(0.4)).level(3).g.mul(7)).toVar(), step = floor(k).toVar()
  at.addAssign(hash2(step).mul(vary))
  If(id.equal(M.marblefloor), () => {
    // Four courses of slabs per tile, each running round without a seam: slide every course by its own amount.
    const v = fract(w.y).mul(4), row = v.greaterThan(0.96).select(float(1), float(0)).add(v.greaterThan(2.08).select(float(1), float(0))).add(v.greaterThan(2.94).select(float(1), float(0)))
    at.x.addAssign(hash2(floor(w.y).mul(4).add(row)).x)
  })
  If(id.equal(M.paving), () => {
    // Street slabs: four courses per tile whose wavy joints repeat every quarter of the width, so a course may slide by quarters.
    const v = fract(w.y).mul(3), row = v.greaterThan(0.78).select(float(1), float(0)).add(v.greaterThan(1.4).select(float(1), float(0))).add(v.greaterThan(2.32).select(float(1), float(0)))
    at.x.addAssign(floor(hash2(floor(w.y).mul(4).add(row).add(31)).x.mul(4)).div(4))
  })
  // Masonry: every repeat ends in a bed joint, so each may start somewhere else.
  at.x.addAssign(hash2(floor(w.y).add(7)).x.mul(coursed.element(id)))
  const a = albedoMap.sample(at).depth(id).grad(dx, dy).toVar(), n = normalMap.sample(at).depth(id).grad(dx, dy).toVar()
  If(vary.greaterThan(0.5), () => {
    const other = w.add(hash2(step.add(1))), a2 = albedoMap.sample(other).depth(id).grad(dx, dy), n2 = normalMap.sample(other).depth(id).grad(dx, dy).toVar()
    // The relief decides only in the middle of the change, so that each copy is fully in place when the next takes over.
    const f = k.sub(step).toVar(), soft = id.equal(M.cobble).select(float(0), float(1)) // cobbles stay whole along the seam
    const t = smoothstep(mix(float(0.48), float(0.35), soft), mix(float(0.54), float(0.8), soft), f.add(n2.a.sub(n.a).mul(f.mul(f.oneMinus())).mul(mix(float(2.4), float(1.2), soft)))).toVar()
    a.assign(mix(a, a2, t))
    n.assign(mix(n, n2, t))
  })
  return { rgb: a.rgb, rough: a.a, rg: n.rg, ao: n.b, height: n.a, uv: w }
}

/** Ordinary houses: plaster falls off in different places on every wall, mud splashes the foot of it, roofs gather lichen. */
const houseWear = ({ p, id, albedo, rough, n, geo, coord, vert, wash, ao, seed, floor: ground, wall, broad, mid }) => {
  const dx = dFdx(coord).toVar(), dy = dFdy(coord).toVar(), up = p.y.sub(ground).toVar()
  const spot = noiseMap.sample(coord.mul(0.071).add(vec2(seed.mul(5.3), seed.mul(3.1)))).level(0)
  If(id.equal(M.plasterWorn), () => {
    // Two copies of the scan, one turned upside down, take turns so that no patch comes back every three metres
    const w2 = vec2(coord.x.mul(-0.83).add(seed.mul(9.7)), coord.y.mul(0.83).add(0.37)).div(sizes.element(M.plasterWorn)), k2 = int(M.plasterWorn)
    const a2 = albedoMap.sample(w2).depth(k2).grad(dx.mul(vec2(-0.277, 0.277)), dy.mul(vec2(-0.277, 0.277))), m2 = normalMap.sample(w2).depth(k2).grad(dx.mul(vec2(-0.277, 0.277)), dy.mul(vec2(-0.277, 0.277)))
    const turn = smoothstep(0.47, 0.53, noiseMap.sample(coord.mul(0.105).add(vec2(seed.mul(2.3), seed.mul(7.9)))).level(0).b.add(m2.a.sub(0.5).mul(0.08))).toVar()
    albedo.assign(mix(albedo, a2.rgb.mul(vert).mul(wash), turn))
    rough.assign(mix(rough, a2.a, turn))
    n.assign(normalize(mix(n, bump(geo, p, w2, m2.rg), turn)))
    ao.assign(mix(ao, m2.b, turn))
    // Under every other house's plaster the wall is rubble instead of brick
    If(seed.mul(13.3).fract().greaterThan(0.45), () => {
      const w3 = coord.div(sizes.element(M.rubble)), k3 = int(M.rubble), s3 = float(3 / 2.5), under = smoothstep(0.5, 0.36, mix(normalMap.sample(coord.div(3)).depth(int(M.plasterWorn)).grad(dx.div(3), dy.div(3)).a, m2.a, turn)).toVar()
      const a3 = albedoMap.sample(w3).depth(k3).grad(dx.div(3).mul(s3), dy.div(3).mul(s3)), m3 = normalMap.sample(w3).depth(k3).grad(dx.div(3).mul(s3), dy.div(3).mul(s3))
      albedo.assign(mix(albedo, a3.rgb.mul(vec3(0.95, 0.84, 0.7)), under))
      n.assign(normalize(mix(n, bump(geo, p, w3, m3.rg), under)))
    })
    // The texture shows bare brick everywhere; keep it only in patches and put sound plaster in between.
    const w = coord.add(vec2(seed.mul(4.1), 0.7)).div(sizes.element(M.plaster)), k = int(M.plaster)
    const a = albedoMap.sample(w).depth(k).grad(dx.div(3), dy.div(3)), m = normalMap.sample(w).depth(k).grad(dx.div(3), dy.div(3))
    const bare = spot.r.mul(0.75).add(mid.b.mul(0.35)).add(smoothstep(2.4, 0, up).mul(0.13)).add(seed.mul(3.7).fract().sub(0.5).mul(0.2))
    const sound = smoothstep(0.66, 0.6, bare).toVar()
    albedo.assign(mix(albedo, a.rgb.mul(vert).mul(wash), sound))
    rough.assign(mix(rough, a.a, sound))
    n.assign(normalize(mix(n, bump(geo, p, w, m.rg), sound)))
    ao.assign(mix(ao, m.b, sound))
  })
  If(id.equal(M.rubble).or(id.equal(M.ashlar)), () => { albedo.mulAssign(vec3(0.84, 0.74, 0.61)) })
  If(id.equal(M.rooftile).or(id.equal(M.terracotta)).and(wall.lessThan(0.75)), () => {
    const age = seed.mul(11.7).fract(), lichen = smoothstep(0.5, 0.72, spot.g.mul(0.6).add(broad.b.mul(0.25)).add(mid.r.mul(0.25)).add(age.mul(0.12)))
    albedo.assign(mix(albedo, dot(albedo, vec3(0.3, 0.5, 0.2)).mul(vec3(1.3, 1.16, 0.86)), lichen.mul(0.55).add(age.mul(0.16))))
    albedo.mulAssign(mix(vec3(1.06, 0.98, 0.92), vec3(0.94, 1.02, 1.06), seed.mul(5.9).fract()))
  })
  const splash = smoothstep(1, 0, up.add(spot.b.sub(0.5).mul(0.9)).add(mid.g.sub(0.5).mul(0.5))).mul(smoothstep(0.5, 0.8, wall))
  albedo.assign(mix(albedo, albedo.mul(vec3(0.62, 0.52, 0.4)), splash.mul(0.62)))
}

/**
 * moving: node p → metres from p to where it was in the last frame, for things that move (ships).
 * options: instanced, probe (see shading.lit), sky (node p,n → 0..1 open sky), doubleSided.
 * Returns { material, shadow }.
 */
export function archMaterial({ instanced = false, probe = null, sky = null, doubleSided = false, house = false, moving = null } = {}) {
  const inst = instanced ? instance() : null
  const material = new THREE.NodeMaterial(), shadow = new THREE.NodeMaterial()
  if (inst) material.positionNode = shadow.positionNode = inst.position
  const normalV = (inst ? inst.normal : modelWorldMatrix.mul(vec4(normalGeometry.xyz, 0)).xyz).toVarying('vN')
  const idV = attribute('normal', 'vec4').w.mul(127).toVarying('vId')
  const tintV = inst ? inst.tint.toVarying('vTint') : vec3(1)
  const seedV = inst ? inst.seed.toVarying('vSeed') : float(0)
  material.lights = shadow.lights = false
  material.fog = false
  material.side = doubleSided ? THREE.DoubleSide : THREE.FrontSide
  shadow.side = THREE.DoubleSide
  shadow.colorNode = Fn(() => {
    // Sun comes through the panes of a window and is stopped by its grille. Flames cast nothing.
    const id = int(round(idV)).bitAnd(SHAFT - 1)
    If(id.equal(M.window), () => {
      Discard(normalMap.sample(uv().div(sizes.element(M.window))).depth(int(M.window)).level(1).a.lessThan(0.5))
    })
    Discard(id.equal(M.flame))
    return vec4(dot(positionWorld, u.castDir).add(SHADOW_BIAS), 0, 0, 1)
  })()
  const color = attribute('color', 'vec4'), byte = round(color.a.mul(255)), layer = byte.mod(16)
  const wearV = byte.sub(layer).div(240).toVarying('vWear')
  // Surfaces that share a plane are kept apart in depth (kit/layer.js). Neighbouring houses are the same few models: each has a level of its own.
  material.vertexNode = Fn(() => {
    const c = modelViewProjection.toVar()
    c.z.mulAssign((house ? layer.add(inst.seed.mul(4)) : layer).mul(float(NEAR).div(max(c.w, 0.05)).add(STEP)).add(1))
    return c
  })()
  material.colorNode = Fn(() => {
    const p = positionWorld, whole = int(round(idV)).toVar(), id = whole.bitAnd(SHAFT - 1).toVar(), geo = normalize(normalV).toVar()
    const shaft = whole.greaterThanEqual(SHAFT).select(float(1), float(0))
    // Yard walls are one piece stretched to length: stretch the texture coordinate with it, not the stones.
    const coord = (house ? uv().mul(vec2(inst.stretch.toVarying('vStretch'), 1)) : uv()).add(vec2(floor(seedV.mul(17)), floor(seedV.mul(29))).mul(0.37)).toVar()
    const s = sampleVaried(id, coord, house, shaft)
    const vert = color.rgb.pow(2.2) // tints are authored in sRGB
    // house: the instance tint is a lime wash, so it only colours plaster; other parts just get a little lighter or darker
    const wash = house ? id.equal(M.plaster).or(id.equal(M.plasterWorn)).select(tintV, vec3(seedV.mul(7.31).fract().mul(0.26).add(0.84))) : tintV
    const albedo = s.rgb.mul(vert).mul(wash).toVar()
    const rough = s.rough.toVar(), metal = metals.element(id).toVar()
    const n = bump(geo, p, s.uv, s.rg).toVar(), ao = s.ao.toVar()
    // Hammered sheet is never flat: slow waves break up the glare of the sun
    n.assign(normalize(n.add(noiseMap.sample(vec2(p.x.add(p.z.mul(0.7)), p.y.sub(p.z.mul(0.4))).mul(0.31)).rgb.sub(0.5).mul(metal.mul(0.3)))))
    rough.assign(max(rough, metal.mul(0.34)))
    // Nothing in a real street is one flat colour: broad stains, rain streaks on walls, dust on ledges.
    const wall = float(1).sub(abs(geo.y))
    const broad = noiseMap.sample(vec2(p.x.add(p.y.mul(0.6)), p.z.sub(p.y.mul(0.45))).mul(0.021)), mid = noiseMap.sample(vec2(p.x.sub(p.y.add(p.z).mul(0.5)), p.y.sub(p.z).mul(0.866)).mul(0.13))
    const along = p.x.mul(geo.z).sub(p.z.mul(geo.x))
    // Rain streaks: narrow, of different length, gathered in a few places instead of evenly spaced.
    const run = noiseMap.sample(vec2(along.mul(0.19), p.y.mul(0.021))).r, reach = noiseMap.sample(vec2(along.mul(0.083).add(0.3), p.y.mul(0.047))).b
    // On columns and domes `along` races round with the normal and would draw a comb of thin lines: no streaks there.
    const flat = smoothstep(2.4, 1.5, fwidth(along).div(length(fwidth(p)).add(1e-6)))
    const streak = smoothstep(0.54, 0.7, run).mul(smoothstep(0.48, 0.66, reach)).mul(flat)
    const dirt = broad.r.sub(0.5).mul(0.5).add(mid.g.sub(0.5).mul(0.35)).add(streak.mul(wall).mul(-0.26))
    const metalKeep = metal.oneMinus()
    albedo.mulAssign(dirt.mul(metalKeep.mul(0.75).add(0.25)).add(1).clamp(0.55, 1.3))
    albedo.mulAssign(mix(vec3(1), vec3(1.05, 1, 0.9), broad.b.mul(metalKeep)))
    rough.assign(rough.add(dirt.mul(-0.16)).clamp(0.05, 1))
    if (house) houseWear({ p, id, albedo, rough, n, geo, coord, vert, wash, ao, seed: seedV, floor: inst.origin.y.toVarying('vFloor'), wall, broad, mid })
    const emissive = vec3(0).toVar()
    If(id.equal(M.goldmosaic).or(id.equal(M.mosaic)), () => {
      // Tesserae are set by hand at slightly different angles, so each catches the light on its own.
      // From afar single stones are finer than a pixel; then small groups of them take over, so that a vault still glitters.
      const px = max(length(fwidth(coord)).mul(1.1).div(0.01), 1).log2().toVar(), step = floor(px)
      const tilt = (l) => {
        const cell = floor(coord.div(l.exp2().mul(0.01))), h = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3))).add(l)).mul(43758.5453))
        return vec3(h.x.sub(0.5), h.y.sub(0.5), h.x.sub(h.y))
      }
      n.assign(normalize(n.add(mix(tilt(step), tilt(step.add(1)), px.fract()).mul(mix(0.17, 0.12, smoothstep(0, 3, px))))))
      rough.assign(mix(rough, max(rough, 0.34), smoothstep(0, 3, px)))
    })
    If(id.equal(M.window), () => {
      const pane = smoothstep(0.35, 0.6, s.height).oneMinus()
      rough.assign(mix(rough, 0.12, pane))
      const glass = albedo.div(max(dot(albedo, vec3(0.333)), 0.05))
      albedo.assign(mix(albedo, albedo.mul(0.35), pane))
      // Seen from a room the panes glow with the sky behind them, blurred by the uneven glass, and flare where the sun stands behind.
      if (probe) {
        const away = normalize(p.sub(cameraPosition)), out = normalize(away.add(geo.mul(-0.6)))
        const behind = smoothstep(0, 0.25, dot(geo, u.sunDir).negate()).mul(sunAt(p.sub(geo.mul(0.25))))
        const flare = max(dot(away, u.sunDir), 0).pow(10).mul(0.35).add(0.05)
        const light = skyRadiance(vec3(out.x, max(out.y, 0.04), out.z), 6).mul(0.62).add(u.sunColor.mul(behind.mul(flare)))
        emissive.assign(light.mul(mix(vec3(1), glass, 0.55)).mul(vec3(0.93, 1, 0.94)).mul(pane).mul(probe.at(p, geo).blend))
      }
    })
    If(id.equal(M.flame), () => {
      emissive.assign(vert.mul(30).mul(sin(u.time.mul(9).add(p.x.mul(31)).add(p.z.mul(17))).mul(0.12).add(1)))
      albedo.assign(vec3(0))
    })
    velocityOut.assign(motion(p, moving ? moving(p) : undefined))
    // What moves by itself is resampled from the history every frame: lean more on the new picture, or it blurs.
    if (moving) restlessOut.assign(smoothstep(0, 0.0012, moving(p).length().div(cameraPosition.sub(p).length())).mul(0.6))
    const probeHere = probe ? probe : null
    return vec4(lit({ albedo: albedo.clamp(0, 0.95), normal: n, geo, rough, metal, ao: ao.mul(wearV), emissive, probe: probeHere, sky: sky ? sky(p, n) : null }), 1)
  })()
  return { material, shadow }
}
