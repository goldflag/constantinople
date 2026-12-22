import { lighting } from './lighting'
import { cutStone, stoneCuts, mineralScale, variation, irregularity } from './minerals'
import { masonry } from './masonry'
import { slabs, rampPaving } from './paving'
import * as THREE from 'three/webgpu'
import {
  diffuseColor,
  attribute,
  positionWorld,
  cameraPosition,
  equirectUV,
  normalWorld,
  reflectVector,
  normalMap,
  texture,
  uv,
  vec2,
  vec3,
  sin,
  cos,
  uniform,
  mix,
  float,
  smoothstep,
  positionLocal,
  time,
} from 'three/tsl'

export const stone = ['stone', 0xf5efe5],
  chalk = ['stone', 0xfffdfa],
  relief = ['carve', 0xf2e9d5],
  lime = ['lime', 0xfaf7f1],
  plaster = ['lime', 0xe2b391],
  brick = ['brick', 0xf1e5dd],
  marble = ['marble', 0xf7f5ed],
  marmara = ['marmara', 0xeaf1fa],
  greyStone = ['marmara', 0xc2cbd4],
  verde = ['verde', 0xe2e1d7],
  porphyry = ['porphyry', 0xe8dad4],
  black = ['marble', 0x393741],
  red = ['marble', 0xb58474],
  pearl = ['marble', 0xe5d5bb],
  pavement = ['paving', 0xffffff],
  flooring = ['tiles', 0xffffff],
  lead = ['lead', 0xc3d2da],
  tile = ['tile', 0xf5dccb],
  cedar = ['wood', 0xad8766],
  gold = ['metal', 0xcda05b],
  bronze = ['metal', 0x936945],
  iron = ['metal', 0x51372a],
  mosaic = ['gold', 0xf3ece1],
  braid = ['border', 0xffffff],
  glass = ['window', 0xfff7ef],
  shutter = ['glass', 0x424040],
  fire = ['light', 0xffedac],
  dark = ['stone', 0x38271f],
  tree = ['bark', 0xefe1d5],
  water = ['water', 0x536d6d],
  grass = ['stone', 0x7d8134]
export const indoor = uniform(0)
const loader = new THREE.TextureLoader()
// Project each reflected ray onto the bounds of the room before looking it
// up in the local panorama. This keeps window highlights anchored to the
// arcade as the viewer walks. Mip levels model the spread on worn marble.
function reflections(maps) {
  const p = positionWorld,
    dir = reflectVector
  function sample(map, pos, ray, bounds, origin, lod) {
    const point = pos.clamp(bounds.negate().add(0.03), bounds.sub(0.03))
    const far = bounds.sub(point.mul(ray.sign())).div(ray.abs().max(0.00001))
    const t = far.x.min(far.z).min(far.y)
    const projected = point.add(ray.mul(t)).sub(origin).normalize()
    return texture(map, equirectUV(projected)).level(lod).rgb
  }
  const aisle = smoothstep(15, 21, p.x.abs())
  const inside = smoothstep(32, 47, p.z)
    .oneMinus()
    .mul(smoothstep(32.5, 35, p.x.abs()).oneMinus())
  const vDotN = normalWorld.dot(cameraPosition.sub(p).normalize()).abs().clamp(0, 1)
  const edge = vDotN.oneMinus().pow(4).mul(0.148).add(0.047)
  const upper = smoothstep(10.54, 11.04, p.y).mul(11)
  return (m, lod, polish, tint = vec3(1)) => {
    const nave = sample(maps.nave, p.sub(vec3(0, 20, 0)), dir, vec3(16.8, 20, 31.5), vec3(0, -15.75, -4), lod)
    const local = vec3(p.x.abs().sub(24), p.y.sub(upper).sub(5.5), p.z)
    const side = sample(
      maps.aisle,
      local,
      dir.mul(vec3(p.x.sign(), 1, 1)),
      vec3(9, 5.5, 31.5),
      vec3(-0.5, -1.1, 2.5),
      lod,
    )
    const radiance = mix(nave, side, aisle).mul(4)
    m.emissiveNode = m.emissiveNode.add(radiance.mul(tint).mul(edge).mul(inside).mul(polish))
  }
}

export async function materials(scene) {
  const maps = {}
  const bake = import.meta.env.DEV && new URLSearchParams(location.search).has('bake')
  await Promise.all(
    [
      'ambient',
      ...(bake ? [] : ['nave', 'aisle', 'atrium']),
      'sky',
      'stone_pavers',
      'byzantine',
      'white_plaster_02',
      'marble_01',
      'stone_floor',
      'bark',
      'fir',
      'olive',
      'seam',
      'clay',
      'linen',
      'cedar',
      'braid',
      'tesserae',
      'carve',
      'vein',
      'porphyry',
      'verde',
      'marmara',
      'glass',
      'leo.jpg',
      'virgin.jpg',
      'daphni.jpg',
      'zoe.jpg',
      'seraph',
    ].map(async (name) => {
      const photo = ['stone_pavers', 'white_plaster_02', 'marble_01', 'stone_floor'].includes(name)
      async function load(normal) {
        const path = name.includes('.') ? name : name + (normal ? '_nor_gl' : photo ? '_diff' : '') + '.webp'
        const t = await loader.loadAsync(import.meta.env.BASE_URL + 'art/' + path)
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.anisotropy = normal ? 2 : 4
        if (!normal) t.colorSpace = THREE.SRGBColorSpace
        maps[name + (normal ? 'N' : '')] = t
      }
      await Promise.all([
        load(false),
        photo ||
        ['byzantine', 'seam', 'clay', 'linen', 'braid', 'tesserae', 'cedar', 'bark', 'carve'].includes(name)
          ? load(true)
          : null,
      ])
    }),
  )
  maps.sky.mapping = THREE.EquirectangularReflectionMapping
  scene.background = maps.sky
  scene.backgroundIntensity = 1.37
  scene.backgroundRotation.y = -0.75
  const list = {}
  const reflectRoom = bake ? () => {} : reflections(maps)
  // Use the same lighting model for all stonework. The top gallery and dome
  // receive a wash of sky light, the enclosed aisles much less.
  const p = positionWorld
  const energy = lighting(maps.ambient.image)
  const edge = smoothstep(58, 61, p.x)
  const indirect = mix(energy.sky.add(energy.sun.mul(0.39)), float(0.83), edge)
  const bounce = vec3(1, 0.83, 0.65)
    .mul(energy.sun)
    .add(vec3(1, 0.49, 0.201).mul(energy.lamp))
    .add(
      vec3(0.87, 0.91, 1)
        .mul(indirect)
        .mul(0.168)
        .mul(smoothstep(43, 54, p.z)),
    )
  function surface(name, file, scale, brightness = 1, roughness = 0.8, metalness = 0, strength = 0.7) {
    const m = new THREE.MeshStandardNodeMaterial({
      side: THREE.DoubleSide,
      roughness,
      metalness,
      vertexColors: true,
    })
    const coord = uv().mul(Array.isArray(scale) ? vec2(...scale) : scale)
    if (file) {
      const col = texture(maps[file], coord)
      m.colorNode = col.mul(brightness)
      if (maps[file + 'N'])
        m.normalNode = normalMap(texture(maps[file + 'N'], coord), vec2(strength, strength))
    }
    m.aoNode = indirect
    m.emissiveNode = diffuseColor.rgb.mul(bounce)
    list[name] = m
    return m
  }
  const wearUV = vec2(p.x.add(p.z.mul(0.6)), p.y.add(p.x.mul(0.78)).sub(p.z.mul(0.25)))
  const surfaceWear = texture(maps.white_plaster_02, wearUV.mul(0.34))
    .mul(0.57)
    .add(texture(maps.white_plaster_02, wearUV.yx.mul(0.135)).mul(0.43))
  // Pick a fired face per brick, with staggered joints. The UV derivatives
  // are continuous across the atlas cuts, even at grazing angles.
  const pitch = vec2(masonry.length, masonry.course)
  const count = vec2(masonry.columns, masonry.rows)
  const settle = irregularity(uv().mul(vec2(0.83, 1.41)))
  const hand = irregularity(uv().mul(vec2(3.75, 6.1)))
  const deviation = settle.xy.mul(vec2(0.039, 0.017)).add(hand.xy.mul(vec2(0.011, 0.004)))
  const lattice = uv().add(deviation).div(pitch)
  const row = lattice.y.floor()
  const step = row
    .mod(2)
    .mul(0.5)
    .add(variation(vec2(27, row)).r.sub(0.5).mul(0.11))
  const cell = lattice.add(vec2(step, 0))
  const pick = variation(cell.floor().add(vec2(row.div(256).floor().mul(47), 0))).rg
  const address = pick.mul(count.sub(0.001)).floor().add(cell.fract()).div(count)
  const dx = lattice.dFdx().div(count),
    dy = lattice.dFdy().div(count)
  const terracotta = texture(maps.byzantine, address).grad(dx, dy).rgb
  const relief = texture(maps.byzantineN, address).grad(dx, dy)
  const weathering = texture(maps.white_plaster_02, wearUV.mul(0.073)).r
  const brickwork = surface('brick', null, 1, 1, 0.89)
  const stains = weathering
    .mul(2.4)
    .add(surfaceWear.r.mul(1.71))
    .sub(0.16)
    .add(settle.z.mul(0.26))
    .add(hand.z.mul(0.11))
    .clamp(0.49, 1.39)
  const patina = settle.w.mul(0.72).add(hand.w.mul(0.34)).add(surfaceWear.r.mul(2.68))
  const salts = vec3(0.4, 0.32, 0.247).mul(smoothstep(0.73, 1.21, patina).mul(0.215))
  brickwork.colorNode = terracotta
    .add(salts)
    .mul(stains)
    .mul(vec3(1, 1.07, 1.12))
  brickwork.normalNode = normalMap(relief, vec2(0.91))
  // Some of the gallery ramp's joints and brick faces are veiled in lime.
  const ramp = surface('rampBrick', null, 1, 1, 0.9)
  const wash = surfaceWear.r.add(patina.sub(0.72).mul(0.25))
  const faded = terracotta.r.mul(0.69).add(terracotta.g.mul(0.4)).add(wash.mul(0.41))
  ramp.colorNode = mix(
    terracotta,
    vec3(1, 0.855, 0.735).mul(faded),
    smoothstep(0.15, 0.43, wash).mul(0.66).add(0.29),
  )
    .mul(1.26)
    .mul(stains.mul(0.44).add(0.6))
  ramp.normalNode = normalMap(relief, vec2(0.86))
  const finial = surface('finial', null, 1, 1, 0.22, 0.37)
  finial.emissiveNode = vec3(0.51, 0.24, 0.035)
  for (const [name, scale, lum, rough, strength] of [
    ['lime', 0.15, 1.43, 0.85, 0.23],
    ['stone', 0.43, 1.4, 0.81, 0.29],
  ]) {
    const finish = surface(name, null, 1, 1, rough)
    const face = stoneCuts(uv().mul(scale), name)
    finish.colorNode = face(maps.white_plaster_02).mul(lum)
    finish.normalNode = normalMap(face(maps.white_plaster_02N, true), vec2(strength))
  }
  const tiles = surface('tiles', null, 1, 1, 0.32)
  slabs(tiles, maps, true, surfaceWear.r)
  slabs(surface('paving', null, 1, 1, 0.69), maps, false, surfaceWear.r)
  rampPaving(surface('pavers', null, 1, 1, 0.9), maps)
  reflectRoom(tiles, surfaceWear.r.mul(2.1).add(3.41), 0.86)
  for (const [name, file, scale, lum] of [
    ['marble', 'vein', mineralScale.marble, 1.19],
    ['granite', 'porphyry', 0.81, 1.24],
    ['breccia', 'vein', 0.53, 1],
    ['verde', 'verde', mineralScale.verde, 1.05],
    ['porphyry', 'porphyry', mineralScale.porphyry, 1.03],
  ]) {
    const stone = surface(name, null, 1, 1, 0.29)
    stone.colorNode = cutStone(maps[file], uv().mul(scale), name).mul(lum)
    stone.normalNode = normalMap(texture(maps.white_plaster_02N, uv().mul(0.41)), vec2(0.069))
    stone.roughnessNode = surfaceWear.r.mul(0.38).add(0.123)
    if (name === 'granite') {
      const crystals = stone.colorNode.r.mul(0.39).add(stone.colorNode.g.mul(0.414))
      stone.colorNode = vec3(crystals.add(0.174))
    }
    if (name === 'breccia') {
      const veins = smoothstep(0.39, 0.542, stone.colorNode.r).oneMinus()
      const wine = cutStone(maps.porphyry, uv().mul(0.32), name)
      stone.colorNode = mix(wine.mul(0.45).add(vec3(0.085, 0.046, 0.037)), vec3(0.64, 0.58, 0.48), veins)
    }
    if (name === 'verde') stone.colorNode = mix(vec3(0.103, 0.148, 0.124), stone.colorNode, 0.52)
    stone.colorNode = stone.colorNode.mul(surfaceWear.r.mul(0.39).add(0.82))
    reflectRoom(stone, surfaceWear.r.mul(2.35).add(3.18), name === 'marble' ? 0.55 : 0.93)
  }
  // Saw-cut grey layers follow each slab's UVs. Faint surface erosion and
  // vertical rain tracks are continuous over the joints of the west front.
  const facing = surface('marmara', null, 1, 1, 0.48)
  facing.colorNode = cutStone(maps.marmara, uv().mul(0.2), 'marmara').mul(1.21)
  const tracks = texture(maps.white_plaster_02, p.xy.add(p.zy.mul(0.32)).mul(vec2(0.28, 0.047)))
  const weather = smoothstep(0.16, 0.66, tracks.r).mul(0.22).add(0.79)
  facing.colorNode = facing.colorNode.mul(weather).mul(weathering.mul(0.36).add(0.86))
  facing.normalNode = normalMap(texture(maps.white_plaster_02N, uv().mul(0.36)), vec2(0.08))
  surface('bark', 'bark', 0.795, 1.03, 0.89, 0, 0.68)
  surface('wood', 'cedar', 0.28, 1, 0.79, 0, 0.7)
  surface('lead', 'seam', 0.23, 1.05, 0.53, 0.16)
  surface('tile', 'clay', [0.328, 0.287], 1.21, 0.81, 0, 0.89)
  const fabric = surface('linen', 'linen', 1.17, 1.45, 0.91, 0, 0.41)
  list.canopy = fabric
  // The sun also lights the underside of the thin woven fabric.
  fabric.emissiveNode = diffuseColor.rgb.mul(bounce.add(indirect.mul(0.37)))
  surface('border', 'braid', [0.51, 0.51], 1.24, 0.47, 0.07)
  surface('carve', 'carve', [0.36, 0.32], 1.3, 0.74, 0, 0.47)
  const g = surface('gold', 'tesserae', 0.34, 0.98, 0.39, 0.42)
  g.emissiveNode = diffuseColor.rgb.mul(bounce.add(energy.sky.mul(0.24)))
  reflectRoom(g, 5.64, 0.83, vec3(1, 0.74, 0.37))
  const metal = surface('metal', null, 1, 1, 0.37, 0.7)
  metal.emissiveNode = diffuseColor.rgb.mul(bounce.mul(0.49).add(energy.sky.mul(0.24)))
  reflectRoom(metal, 3.63, 3.25, diffuseColor.rgb)
  surface('glass', 'glass', 0.445, 0.82, 0.28, 0.32)
  for (const name of ['virgin', 'leo', 'daphni', 'zoe']) {
    const icon = surface(name, name + '.jpg', 1, 1.26, 0.57)
    icon.emissiveNode = texture(maps[name + '.jpg']).rgb.mul(0.28)
  }
  const seraph = surface('seraph', 'seraph', 1, 1, 0.46, 0.22)
  const wing = texture(maps.seraph)
    .rgb.pow(vec3(0.81))
    .mul(vec3(8.69, 10.78, 12.67))
  seraph.colorNode = wing
  seraph.emissiveNode = wing.mul(bounce.add(energy.sky.mul(0.325)))
  for (const leaf of ['olive', 'fir']) {
    const m = surface(leaf, leaf, 1, 1.11, 0.85)
    m.alphaTest = 0.36
    m.emissiveNode = diffuseColor.rgb.mul(0.16)
    const wind = sin(time.mul(1.7).add(positionLocal.z.mul(0.84)).add(positionLocal.y.mul(0.75)))
    m.positionNode = positionLocal.add(vec3(wind.mul(uv().y).mul(0.022), 0, 0))
  }
  const win = surface('window', 'glass', 0.445, 0.39, 0.49)
  const viewDir = p.sub(cameraPosition).normalize()
  const transmitted = texture(maps.sky, equirectUV(viewDir)).level(3).rgb
  const daylight = transmitted.mul(vec3(1.08, 1.05, 1)).add(vec3(1.25, 1.26, 1.25))
  win.emissiveNode = texture(maps.glass, uv().mul(0.445)).rgb.mul(daylight)
  const flame = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, vertexColors: true })
  const oil = surface('oil', null, 1, 1, 0.19, 0.12)
  oil.emissiveNode = vec3(0.3, 0.119, 0.026).mul(smoothstep(0, 0.29, uv().y).mul(0.78).add(0.22))
  flame.colorNode = mix(vec3(7.4, 4.15, 1.84), vec3(2.85, 0.95, 0.19), uv().y).mul(
    sin(time.mul(4).add(p.x.mul(14)))
      .mul(0.12)
      .add(1),
  )
  list.light = flame
  const stream = surface('stream', null, 1, 1, 0.12, 0.32)
  stream.transparent = true
  stream.depthWrite = false
  stream.opacityNode = sin(uv().y.mul(57).sub(time.mul(35)))
    .mul(0.118)
    .add(0.286)
  const streamMap = texture(
    maps.white_plaster_02N,
    uv()
      .mul(vec2(1, 0.34))
      .sub(vec2(0, time.mul(0.78))),
  )
  stream.normalNode = normalMap(streamMap, vec2(1.1))
  const court = maps.atrium ?? maps.sky
  stream.emissiveNode = texture(court, equirectUV(reflectVector)).level(3.3).rgb.mul(2.2)
  // The lower pool receives eight jets. Project the wave from the nearest
  // impact and mix it with smaller travelling ripples across the basin.
  const pool = surface('water', null, 1, 1, 0.146, 0.14)
  const local = p.xz.sub(vec2(0, 72.5))
  const angle = local.x
    .atan(local.y)
    .mul(4 / Math.PI)
    .round()
    .mul(Math.PI / 4)
  const source = vec2(sin(angle), cos(angle)).mul(2.113)
  const offset = local.sub(source),
    distance = offset.length()
  const perturb = texture(maps.white_plaster_02N, local.mul(0.73).add(vec2(time.mul(0.063), 0))).xy.sub(0.5)
  const wake = sin(distance.mul(46).sub(time.mul(11)).add(perturb.x.mul(6))).mul(distance.mul(-2.96).exp())
  const tilt = perturb.mul(0.239).add(offset.normalize().mul(wake).mul(0.109))
  const normal = vec3(tilt.x, 1, tilt.y).normalize()
  const reflected = viewDir.reflect(normal)
  const direction = reflected.add(p.sub(vec3(0, 3.1, 72.5)).mul(0.046)).normalize()
  const fresnel = viewDir.dot(normal).abs().oneMinus().pow(3).mul(0.72).add(0.135)
  const foam = distance.mul(-14).exp().mul(perturb.y.add(0.35))
  pool.emissiveNode = texture(court, equirectUV(direction)).level(1.9).rgb.mul(fresnel).mul(3.5).add(foam)
  pool.normalNode = normalMap(vec3(tilt.add(0.5), 1), vec2(0.57))
  // Layer wind ripples in world space. A low bank of mist obscures the
  // distant shoreline. The nearer water retains its blue-green body colour.
  const sea = (list.sea = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }))
  const hills = (list.hills = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }))
  const haze = smoothstep(130, 274, p.x)
  const air = vec3(0.386, 0.484, 0.565)
  const brush = texture(maps.white_plaster_02, uv().mul(0.104)).r
  const bankFog = smoothstep(0, 7, p.y.negate()).mul(0.096)
  hills.colorNode = mix(
    attribute('color', 'vec3').mul(brush.mul(1.32).add(0.182)),
    air,
    haze.mul(0.62).add(0.081).add(bankFog),
  )
  const longWind = p.xz.mul(vec2(0.054, 0.016)).add(vec2(time.mul(0.013), time.mul(-0.009)))
  const shortWind = p.xz.mul(vec2(0.216, 0.14)).add(vec2(time.mul(-0.034), time.mul(0.029)))
  const swell = texture(maps.white_plaster_02N, longWind).xy.sub(0.5)
  const ripple = texture(maps.white_plaster_02N, shortWind).xy.sub(0.5)
  const bend = swell.mul(0.83).add(ripple.mul(0.92))
  const surf = vec3(bend.x, 1, bend.y).normalize()
  const seaRay = viewDir.reflect(surf)
  const skyLight = texture(maps.sky, equirectUV(seaRay)).level(3.3).rgb
  const gloss = smoothstep(-0.03, 0.26, seaRay.y).mul(0.191)
  const shine = smoothstep(0.903, 1, seaRay.dot(vec3(0.91, 0.379, 0.16))).pow(7)
  const deep = vec3(0.041, 0.124, 0.166).mul(swell.x.add(1))
  const shallow = deep.add(skyLight.mul(gloss)).add(vec3(1, 0.93, 0.77).mul(shine))
  sea.colorNode = mix(shallow, air, haze.mul(0.56).add(0.038))
  scene.environment = maps.sky
  scene.environmentIntensity = 0.31
  scene.environmentRotation.y = scene.backgroundRotation.y
  return list
}
