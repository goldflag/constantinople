// The one material for everything built by people. A material id per vertex selects a layer in two texture arrays.
import * as THREE from 'three/webgpu'
import {
  Discard, Fn, If, fwidth, abs, attribute, cameraPosition, dFdx, dFdy, float, floor, fract, int, length, max, mix, modelWorldMatrix, normalGeometry, normalize, positionGeometry, positionWorld,
  property, pow, round, modelViewProjection, sin, smoothstep, sign, cross, min, texture, uniformArray, uv, vec2, vec3, vec4, dot, vertexColor,
} from 'three/tsl'
import { materials, layerCount, M } from '../../kit/materials.js'
import { SHAFT } from '../../kit/shaft.js'
import { NEAR, STEP } from '../../kit/layer.js'
import { SHADOW_BIAS, SUN, bump, lit, motion, openArea, openMap, u, restlessOut, shared, skyRadiance, sunAt } from './shading.js'
import { instance } from './instances.js'
import { LEISURE, address, known, picture, streamed } from './files.js'
import { Layers } from './layers.js'
import { dressSoil } from '../world/soil.js'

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

const two = (id) => String(id).padStart(2, '0')
/** Sharp pictures for a surface that has come near: sharpen(ids). Only for the streamed city, which begins with pictures of half the size. */
export let sharpen = () => {}
export async function loadTextures(renderer, size = 1024, progress = () => {}) {
  const dir = 'tex/' + (streamed() ? 'half/' : size === 2048 ? '2k/' : '1k/')
  if (streamed()) size = 1024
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
  const { device } = renderer.backend, layers = new Layers(renderer)
  let n = 0
  await Promise.all(
    materials.flatMap(({ id, name }) =>
      ['a', 'n'].map(async (kind, k) => {
        const url = dir + two(id) + '_' + kind + '.webp'
        let source
        try {
          if (streamed() && known(url)) {
            await layers.put(maps[k], id, await picture(url), k === 1)
            return progress(++n / (materials.length * 2))
          }
          source = await createImageBitmap(await picture(url), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: size, resizeHeight: size })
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
  if (!streamed()) for (const m of maps) renderer.backend.textureUtils.generateMipmaps(m)
  else {
    const asked = new Set()
    sharpen = (ids) => {
      for (const id of ids)
        for (const [k, kind] of ['a', 'n'].entries()) {
          const file = 'tex/full/' + two(id) + '_' + kind + '.webp'
          if (asked.has(file) || !known(file)) continue
          asked.add(file)
          picture(file, LEISURE).then((b) => layers.put(maps[k], id, b, k === 1)).catch((e) => { asked.delete(file); console.warn('Later: ' + e.message) })
        }
    }
  }
  albedoMap.value = maps[0]
  normalMap.value = maps[1]
  const noise = await address('tex/noise.png').then((url) => new THREE.TextureLoader().loadAsync(url)).catch(() => null)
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

// ------------------------------------------------------------------ age

// What decades out of doors do to each material.
//   soil: how much of the dirt of the air and the road stays on it      growth: lichen, moss and algae
//   fade: how far sun and rain take its colour                          dry: how much of its shine is gone
const AGE = {
  brick: [0.75, 0.6, 0.35, 0.9], ashlar: [0.85, 0.8, 0.3, 0.9], rubble: [0.7, 0.9, 0.25, 0.9], bands: [0.85, 0.75, 0.3, 0.9], limestone: [1, 0.8, 0.3, 0.9],
  plaster: [1, 0.45, 0.2, 0.9], plasterWorn: [1, 0.45, 0.2, 0.9], fresco: [0.6, 0.1, 0.4, 0.8],
  marble: [1, 0.6, 0.2, 0.7], proconnesian: [1, 0.6, 0.2, 0.7], carved: [1, 0.6, 0.2, 0.7], capitals: [1, 0.5, 0.2, 0.7], capitals2: [1, 0.5, 0.2, 0.7],
  verde: [0.45, 0.15, 0.3, 0.5], porphyry: [0.45, 0.1, 0.3, 0.5], giallo: [0.6, 0.2, 0.3, 0.55], rosso: [0.5, 0.15, 0.35, 0.5], blackmarble: [0.5, 0.15, 0.2, 0.5],
  marblefloor: [0.6, 0.2, 0.1, 0.4], paving: [0.6, 0.3, 0.1, 0.5], opus: [0.6, 0, 0.1, 0.4], opusfloor: [0.6, 0.2, 0.1, 0.6],
  rooftile: [0.5, 1, 0.4, 0.95], terracotta: [0.6, 0.5, 0.25, 0.9], lead: [0.45, 0.2, 0.2, 0.6],
  planks: [0.5, 0.3, 1, 1], timber: [0.4, 0.3, 1, 1], reed: [0.4, 0.1, 0.7, 1], cloth: [0.35, 0, 0.3, 1], iron: [0.2, 0, 0, 0.85], bronze: [0.2, 0, 0, 0], wetstone: [0.3, 0.6, 0, 0],
}
const age = shared(uniformArray(materials.map((m) => new THREE.Vector4(...(AGE[m.name] ?? [0, 0, 0, 0])))))
const LUMA = vec3(0.2126, 0.7152, 0.0722), WEATHER = vec3(SUN.x, SUN.y, SUN.z) // rain comes from where the afternoon sun stands, the south-west
const of = (id, ...names) => names.map((n) => id.equal(M[n])).reduce((a, b) => a.or(b))

/**
 * Plaster has fallen off in other places on every wall, and brick or rubble shows. The break is drawn here, from noise, because a scan with its
 * three holes would come back every three metres and at every house. Finish coat, rough coat under it, wall.
 */
const breakPlaster = ({ p, id, albedo, rough, n, geo, coord, dye, ao, seed, up, open, face }) => {
  If(id.equal(M.plasterWorn).and(open.greaterThan(0.5)), () => {
    const dx = dFdx(coord).toVar(), dy = dFdy(coord).toVar()
    const look = (at, k) => noiseMap.sample(at.mul(k)).grad(dx.mul(k), dy.mul(k))
    const own = coord.add(vec2(seed.mul(53), seed.mul(31))).toVar() // the scans; the outline goes by the place in the city, so that it runs on over the pieces of a long wall
    const field = look(face, 0.075).r.mul(0.56).add(look(face.add(vec2(3.1, 1.7)), 0.27).b.mul(0.28)).add(look(face, 1.1).g.mul(0.13)).add(look(face, 5.3).a.mul(0.03))
    // Splashed and knocked at the foot, wet below the roof: there it goes first
    const lost = field.add(smoothstep(1.8, 0, up).mul(0.07)).add(seed.mul(3.7).fract().sub(0.5).mul(0.1)).sub(0.622).toVar()
    const slope = vec2(dFdx(lost), dFdy(lost)).toVar(), soft = max(length(slope).mul(0.7), 0.0016).toVar()
    const bare = smoothstep(soft.negate(), soft, lost).toVar(), coat = smoothstep(soft.negate(), soft, lost.add(0.012)).toVar()
    const layer = (k, at) => {
      const s = sizes.element(k), w = at.div(s).toVar()
      return { w, a: albedoMap.sample(w).depth(k).grad(dx.div(s), dy.div(s)), m: normalMap.sample(w).depth(k).grad(dx.div(s), dy.div(s)) }
    }
    const over = layer(int(M.plaster), own)
    const color = over.a.rgb.mul(dye).mul(mix(vec3(1), vec3(0.8, 0.75, 0.68), coat)).toVar(), relief = over.m.toVar(), w = over.w.toVar(), r = over.a.a.toVar()
    If(bare.greaterThan(0.001), () => {
      const k = seed.mul(13.3).fract().greaterThan(0.45).select(int(M.rubble), int(M.brick)).toVar(), wall = layer(k, own)
      const lime = smoothstep(0.05, 0, lost).mul(0.3) // some of it still sticks to the stones
      const stone = mix(wall.a.rgb.mul(k.equal(M.rubble).select(vec3(0.95, 0.84, 0.7), vec3(0.96, 0.94, 0.9))), vec3(0.42, 0.375, 0.3), lime)
      color.assign(mix(color, stone, bare))
      relief.assign(mix(relief, wall.m, bare))
      r.assign(mix(r, wall.a.a, bare))
      w.assign(bare.greaterThan(0.5).select(wall.w, w))
    })
    albedo.assign(color)
    rough.assign(r)
    // The broken edge is as thick as the plaster: 2 cm that catch the light below and throw a shadow from above
    const q1 = dFdx(p), q2 = dFdy(p), r1 = cross(q2, geo), r2 = cross(geo, q1), det = dot(q1, r1), h = bare.mul(-0.016).add(coat.mul(-0.004)), tilt = r1.mul(dFdx(h)).add(r2.mul(dFdy(h))).mul(sign(det))
    n.assign(normalize(bump(geo, p, w, relief.rg).mul(abs(det).add(1e-9)).sub(tilt.mul(0.8))))
    ao.assign(relief.b.mul(smoothstep(0.02, 0, lost).mul(bare).mul(-0.3).add(1)))
  })
}

/**
 * Rain, sun, smoke, road dirt and whatever grows on walls. Everything is fixed in the world, so it never moves, and no two walls share it.
 * open: 0 in rooms, which stay as clean as they were when their light was baked. up: metres above the ground in front of the wall.
 */
const weather = ({ p, id, albedo, rough, metal, geo, hollow, open, up, sky, top, broad, mid, fine, run, reach, tile, paint, seed }) => {
  const a = age.element(id).toVar(), soil = a.x.mul(open).toVar(), growth = a.y.mul(open).toVar(), light = dot(albedo, LUMA).toVar()
  const side = smoothstep(0.75, 0.35, geo.y).mul(smoothstep(-0.75, -0.4, geo.y)).toVar(), over = smoothstep(-0.35, -0.8, geo.y), ledge = smoothstep(0.4, 0.8, geo.y).mul(smoothstep(0.7, 1.7, up)).toVar()
  const north = smoothstep(0.1, -0.7, geo.z), damp = north.mul(0.6).add(sky.oneMinus().mul(0.55)).clamp(0, 1).toVar(), beaten = smoothstep(-0.2, 0.75, dot(geo, WEATHER)).toVar()

  // Clay roofs: every tile has a colour of its own from the kiln and its years, some have been replaced
  const roof = id.equal(M.terracotta).and(geo.y.greaterThan(0.25)).and(up.greaterThan(1.7))
  If(roof, () => {
    const h = fract(sin(dot(tile, vec3(12.9898, 78.233, 37.719)).add(round(seed.mul(997)))).mul(43758.5453)).mul(vec3(1, 7.13, 31.7)).fract().toVar()
    const clay = mix(mix(vec3(1.66, 0.85, 0.52), vec3(1.42, 0.93, 0.6), smoothstep(0.15, 0.55, h.x)), vec3(1.2, 0.98, 0.76), smoothstep(0.55, 0.95, h.x))
    light.assign(mix(light, 0.16, 0.5).mul(mix(float(0.68), float(1.3), h.y)).mul(h.z.lessThan(0.08).select(float(0.55), h.z.greaterThan(0.95).select(float(1.4), float(1)))))
    albedo.assign(clay.mul(light))
  }).ElseIf(id.equal(M.terracotta), () => {
    // Pots are the colour of dry earth, not of a new flower pot
    albedo.assign(mix(albedo, mix(vec3(1.5, 0.9, 0.58), vec3(1.28, 0.96, 0.7), mid.a).mul(light), open.mul(0.62)))
  })
  // Wood turns silver grey where the weather reaches it and stays brown in the shelter
  If(of(id, 'planks', 'timber'), () => {
    const grey = open.mul(beaten.mul(0.3).add(mid.r.sub(0.5).mul(0.6)).add(0.5).clamp(0.2, 0.8)).mul(paint.g.greaterThan(paint.r).select(float(0.45), float(1))) // green and blue paint holds longer
    albedo.assign(mix(albedo, vec3(1.21, 0.98, 0.75).mul(light.mul(0.8).add(0.05)), grey))
  })
  If(id.equal(M.iron), () => {
    albedo.assign(mix(albedo, vec3(0.105, 0.072, 0.05).mul(light.mul(2).add(0.7)), open.mul(0.75)))
    metal.assign(mix(metal, 0.2, open))
  })
  // Bright colours (painted plaster, fruit in baskets) are never even: worn, bruised, dusty
  const strong = max(albedo.r, max(albedo.g, albedo.b)), vivid = smoothstep(0.5, 0.85, strong.sub(min(albedo.r, min(albedo.g, albedo.b))).div(max(strong, 0.01))).mul(open).mul(id.equal(M.plaster).select(float(1), id.equal(M.cloth).select(float(0.3), float(0)))).toVar()
  albedo.assign(mix(albedo, light.mul(vec3(1.1, 1, 0.85)), vivid.mul(0.2)).mul(fine.r.sub(0.5).mul(vivid).mul(0.9).add(1)))
  light.assign(dot(albedo, LUMA))
  // Sun and rain: paler, less colour
  albedo.assign(mix(albedo, light.mul(vec3(1.13, 1.08, 1)), a.z.mul(open).mul(beaten).mul(smoothstep(1, 4, up)).mul(0.5)))
  // A film of dust and smoke, thick in some places, thin where rain washes; hollows and joints hold it
  const film = smoothstep(0.38, 0.66, broad.r.mul(0.4).add(mid.g.mul(0.36)).add(fine.b.mul(0.24)))
  albedo.mulAssign(mix(vec3(1), vec3(0.76, 0.715, 0.63), film.mul(0.74).add(0.26).mul(soil).mul(beaten.mul(-0.3).add(0.9))))
  albedo.mulAssign(mix(vec3(1), vec3(0.6, 0.53, 0.43), hollow.mul(soil).mul(0.65)))
  albedo.mulAssign(mix(vec3(1), vec3(0.72, 0.68, 0.62), over.mul(soil).mul(0.7)))
  // Runs below the edge of the roof and wherever water finds its way: narrow, of different length, gathered in some places. Dark, where algae live on it, or white with lime
  const crown = smoothstep(7, 0.5, top).mul(smoothstep(-2.5, -0.5, top)).toVar(), wet = reach.b.add(crown.mul(0.1)).toVar()
  const dark = smoothstep(0.52, 0.68, run.r.add(crown.mul(0.07)).add(fine.a.sub(0.5).mul(0.06))).mul(smoothstep(0.43, 0.62, wet)), pale = smoothstep(0.62, 0.76, run.g).mul(smoothstep(0.5, 0.66, reach.r))
  albedo.mulAssign(mix(vec3(1), vec3(0.42, 0.405, 0.365), dark.mul(side).mul(soil).mul(damp.mul(0.25).add(0.5))))
  albedo.mulAssign(pale.mul(side).mul(soil).mul(0.12).add(1))
  // The foot of the wall: mud thrown up by rain and wheels, above it damp from the ground with a ragged edge
  const e = up.add(mid.g.sub(0.5).mul(1.3)).add(fine.r.sub(0.5).mul(0.5)).toVar()
  const splash = smoothstep(0.75, -0.05, e).mul(side), tide = smoothstep(1.75, 1.2, e.add(broad.g.mul(1.2))).mul(side)
  albedo.mulAssign(mix(vec3(1), vec3(0.6, 0.51, 0.4), splash.mul(soil).mul(0.72)))
  albedo.mulAssign(mix(vec3(1), vec3(0.86, 0.83, 0.77), tide.mul(soil).mul(damp.mul(0.5).add(0.5))))
  // What grows: green at the damp foot, crusts of lichen on ledges, roofs and the shady side
  const moss = smoothstep(0.55, 0, e.add(fine.g.sub(0.5))).mul(damp).mul(side).mul(growth).mul(0.45)
  albedo.assign(mix(albedo, light.mul(vec3(0.72, 0.82, 0.42)).add(vec3(0.008, 0.012, 0.002)), moss))
  albedo.assign(mix(albedo, albedo.mul(vec3(0.62, 0.61, 0.55)), ledge.mul(growth).mul(0.6).mul(roof.or(id.equal(M.rooftile)).select(float(0.25), float(1)))))
  const crust = smoothstep(0.56, 0.7, fine.g.mul(0.62).add(broad.b.mul(0.22)).add(mid.b.mul(0.2)).add(ledge.mul(0.045)).add(damp.mul(0.03))).mul(max(ledge, side.mul(smoothstep(1.5, 4, up)).mul(0.6))).mul(growth)
  const lichen = mix(vec3(0.33, 0.335, 0.26), mix(vec3(0.2, 0.2, 0.17), vec3(0.42, 0.29, 0.1), smoothstep(0.55, 0.62, mid.a)), smoothstep(0.45, 0.6, fine.a))
  albedo.assign(mix(albedo, lichen, crust.mul(0.42)))
  rough.assign(max(rough, a.w.mul(open).mul(0.88)))
  return a.w.mul(open).mul(-0.55).add(1)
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
    const here = probe ? probe.at(p, geo) : null // light of the room, if this is one
    // Hammered sheet is never flat: slow waves break up the glare of the sun
    n.assign(normalize(n.add(noiseMap.sample(vec2(p.x.add(p.z.mul(0.7)), p.y.sub(p.z.mul(0.4))).mul(0.31)).rgb.sub(0.5).mul(metal.mul(0.3)))))
    rough.assign(max(rough, metal.mul(0.34)))
    // Nothing in a real street is one flat colour: broad stains, dust, and out of doors all that weather() adds.
    const q = moving ? positionGeometry : p // stains on a ship go where the ship goes
    const broad = noiseMap.sample(vec2(q.x.add(q.y.mul(0.6)), q.z.sub(q.y.mul(0.45))).mul(0.021)).toVar(), mid = noiseMap.sample(vec2(q.x.sub(q.y.add(q.z).mul(0.5)), q.y.sub(q.z).mul(0.866)).mul(0.13)).toVar()
    const dirt = broad.r.sub(0.5).mul(0.5).add(mid.g.sub(0.5).mul(0.35))
    const metalKeep = metal.oneMinus()
    albedo.mulAssign(dirt.mul(metalKeep.mul(0.75).add(0.25)).add(1).clamp(0.55, 1.3))
    albedo.mulAssign(mix(vec3(1), vec3(1.05, 1, 0.9), broad.b.mul(metalKeep)))
    rough.assign(rough.add(dirt.mul(-0.16)).clamp(0.05, 1))
    // Metres along the wall. The larger of the two axes it could run along, so that it goes smoothly round columns and domes.
    const along = abs(geo.x).greaterThan(abs(geo.z).mul(1.03)).select(q.z.add(q.x.mul(0.31)), q.x.add(q.z.mul(0.31))).toVar()
    const fine = noiseMap.sample(abs(geo.y).greaterThan(0.72).select(q.xz, vec2(along, q.y)).mul(0.83)).toVar()
    const run = noiseMap.sample(vec2(along.mul(0.19), q.y.mul(0.021))), reach = noiseMap.sample(vec2(along.mul(0.083).add(0.3), q.y.mul(0.047)))
    // The map of openness knows the ground in front of the wall and how high the building goes behind it.
    const spot = (d) => openMap.sample(p.xz.add(geo.xz.mul(d)).sub(openArea.xy).div(openArea.z)).level(0), front = spot(2.5).toVar()
    const up = p.y.sub(front.b).toVar(), open = (here ? here.blend.oneMinus() : float(1)).toVar()
    breakPlaster({ p, id, albedo, rough, n, geo, coord, dye: vert.mul(wash), ao, seed: seedV, up, open, face: vec2(along.add(broad.a.mul(0.6)), q.y) })
    if (house) If(id.equal(M.rubble).or(id.equal(M.ashlar)), () => { albedo.mulAssign(vec3(0.9, 0.83, 0.73)) })
    const gloss = weather({ p, id, albedo, rough, metal, geo, hollow: smoothstep(0.08, 0.5, ao.oneMinus()), open, up, sky: front.r, top: spot(-2.5).a.sub(p.y), broad, mid, fine, run, reach, tile: round(color.rgb.mul(255)), paint: color, seed: seedV })
    // Earth that belongs to a model (yards, the bank of the moat) has the same hollows, prints and pebbles as the ground round it.
    if (!moving) If(of(id, 'dirt', 'gravel', 'drygrass', 'soil').and(geo.y.greaterThan(0.75)).and(open.greaterThan(0.5)), () => { dressSoil({ p, albedo, rough, n, ao, mid }) })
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
        emissive.assign(light.mul(mix(vec3(1), glass, 0.55)).mul(vec3(0.93, 1, 0.94)).mul(pane).mul(here.blend))
      }
    })
    If(id.equal(M.flame), () => {
      emissive.assign(vert.mul(30).mul(sin(u.time.mul(9).add(p.x.mul(31)).add(p.z.mul(17))).mul(0.12).add(1)))
      albedo.assign(vec3(0))
    })
    velocityOut.assign(motion(p, moving ? moving(p) : undefined))
    // What moves by itself is resampled from the history every frame: lean more on the new picture, or it blurs.
    if (moving) restlessOut.assign(smoothstep(0, 0.0012, moving(p).length().div(cameraPosition.sub(p).length())).mul(0.6))
    return vec4(lit({ albedo: albedo.clamp(0, 0.95), normal: n, geo, rough, metal, ao: ao.mul(wearV), emissive, gloss, probe: here && { at: () => here }, sky: sky ? sky(p, n) : null }), 1)
  })()
  return { material, shadow }
}
