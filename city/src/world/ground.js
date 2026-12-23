// What lies underfoot: street slabs, cobbles, trodden earth, gardens, fields. The map comes from tools/layout.
// `surface` plugs into Terrain. Near the eye real textures are blended by their relief, far away an averaged picture takes over.
// In between, where textures blur into one colour, noise paints what still shows in a photograph: turf and bare gaps, tufts, stones,
// wheel ruts, weeds along the borders of fields, dead leaves under trees. grass.js plants its tufts by the same noise.
// Over all of that lies the relief of soil.js: hollows that keep the damp, rises where stones show, prints of feet and hooves, ways
// trodden across open land. Dirt drifts over the edge of paving and fills its joints first, dust banks up against walls (nearMap).
// Which way a path takes, and where water was spilt, is made up; that streets looked like this is not (see litter.js).
import * as THREE from 'three/webgpu'
import {
  Fn, If, abs, cameraPosition, cos, dFdx, dFdy, dot, float, floor, fract, int, ivec2, max, min, mix, normalize, positionWorld,
  sin, smoothstep, sqrt, step, texture, textureLoad, uniformArray, vec2, vec3, vec4,
} from 'three/tsl'
import { shared } from '../engine/shading.js'
import { M, materials } from '../../kit/materials.js'
import { albedoMap, noiseMap, normalMap } from '../engine/archmat.js'
import { KINDS, MAP } from './ground-kinds.js'
import { address, json, read } from '../engine/files.js'
import { lieOf, makeSoil, printsOf, trail } from './soil.js'

const RELIEF = { paving: 0.03, cobble: 0.034, dirt: 0.02, gravel: 0.018, soil: 0.05, ashlar: 0.02, cliff: 0.2, sand: 0.01, grass: 0.03, drygrass: 0.03, opusfloor: 0.006 }

/**
 * What grows by itself on each kind of ground and how it looks from some way off. Kinds that are not listed are built or paved.
 *   density 0..1, height (m), share of green blades, share of broad-leaved weeds,
 *   side: is it the first (−) or the second (+) material of the kind that carries the plants, stones 0..1, ruts 0..1, tilled 0/1
 */
const GROWTH = {
  grass: [0.95, 0.2, 0.8, 0.13, -0.5, 0.15, 0, 0], drygrass: [0.95, 0.27, 0.22, 0.05, -0.75, 0.45, 0, 0], scrub: [0.95, 0.3, 0.42, 0.09, 0.4, 0.5, 0, 0],
  stubble: [0.97, 0.2, 0.04, 0.02, -0.4, 0.2, 0, 1], garden: [0.26, 0.13, 0.95, 0.5, 1, 0.12, 0, 1], ploughed: [0.08, 0.13, 0.7, 0.45, -1, 0.35, 0, 1],
  bank: [0.85, 0.42, 0.9, 0.16, -0.6, 0.5, 0, 0], rock: [0.32, 0.22, 0.25, 0.08, 1, 0.8, 0, 0], sand: [0.03, 0.26, 0.3, 0, 1, 0.15, 0, 0],
  // Trodden: nothing grows here. tools/layout marks doorsteps, yards and paths with these.
  earth: [0, 0, 0, 0, 1, 0.55, 0.8, 0], lane: [0, 0, 0, 0, 1, 0.8, 1, 0], gravel: [0, 0, 0, 0, 1, 0.5, 0.7, 0], house: [0, 0, 0, 0, 1, 0.4, 0, 0],
}
const row = (k) => GROWTH[k.name] ?? GROWTH[k.name.replace(/\d/, '')] ?? [0, 0, 0, 0, 0, 0, 0, 0]
// One table for all constants, since a shader may only read twelve uniform buffers. Per kind: textures and mix, tint and relief,
// GROWTH in two halves, average colour; then per texture: average colour and roughness, size of a tile.
const COLUMNS = 5, TEXTURES = KINDS.length * COLUMNS
const table = shared(uniformArray([
  ...KINDS.flatMap((k) => [
    new THREE.Vector4(M[k.layers[0]], M[k.layers[1]], k.mix, k.rows ?? -1), new THREE.Vector4(...k.tint, RELIEF[k.layers[0]] ?? 0.02),
    new THREE.Vector4(...row(k).slice(0, 4)), new THREE.Vector4(...row(k).slice(4)), new THREE.Vector4(0.3 * k.tint[0], 0.25 * k.tint[1], 0.15 * k.tint[2]),
  ]),
  ...materials.flatMap((m) => [new THREE.Vector4(0.3, 0.25, 0.15, 0.9), new THREE.Vector4(m.size)]),
]))
const [looks, tints, growth, nature, averages] = Array.from({ length: COLUMNS }, (_, c) => ({ element: (kind) => table.element(int(kind).mul(COLUMNS).add(c)) }))
const means = { element: (id) => table.element(int(id).mul(2).add(TEXTURES)) }, tile = { element: (id) => table.element(int(id).mul(2).add(TEXTURES + 1)).x }
/** How much of the ground lies under trees, 8 m per texel over the whole world; drawn by plants.js. */
export const groveMap = texture(new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat))
groveMap.value.needsUpdate = true
/** The ground within reach of the eye, NEAR metres square, 12.5 cm per texel, written by litter.js; the picture repeats and always lies round the eye.
 *  r: metres to the nearest wall / 1.5, g: dead leaves, b: spilt water, a: 1 where it is filled in. */
export const NEAR = 64
export const nearMap = texture(new THREE.DataTexture(new Uint8Array([255, 0, 0, 0]), 1, 1))
nearMap.value.needsUpdate = true

const turn = (v, c, s) => vec2(v.x.mul(c).add(v.y.mul(s)), v.y.mul(c).sub(v.x.mul(s)))
/** Noise from 60 m down to a hand's breadth, each octave group turned against the others so that no repeat shows. */
export const fields = (q, level) => {
  const at = (v) => { const t = noiseMap.sample(v); return (level === undefined ? t : t.level(level)).toVar() }
  return { big: at(q.mul(0.0043)), mid: at(q.mul(0.031)), fine: at(turn(q, 0.8, 0.6).mul(0.11)), grain: at(turn(q, 0.28, -0.96).mul(0.37)) }
}
/** 0..1, mean 0.5: decides between the two materials of a kind, and so between turf and bare earth. */
const patches = (f) => f.mid.r.mul(0.35).add(f.fine.b.mul(0.4)).add(f.grain.b.mul(0.25)).sub(0.5).mul(1.7).add(0.5)
/** What grows at a spot: [turf 0..1, green 0..1]. g, e: rows of the tables above, shade: groveMap. */
const cover = (f, patch, g, e, shade) => {
  const open = smoothstep(-0.1, 0.12, patch.sub(0.5).mul(e.x).add(g.x.sub(0.5).mul(0.42)).sub(shade.mul(0.1))).mul(g.x)
  return vec2(open, f.big.b.mul(0.45).add(f.mid.g.mul(0.55)).sub(0.5).mul(1.5).add(g.z.mul(0.75)).add(shade.mul(0.25)).clamp(0, 1))
}
/** For grass.js, in the vertex shader: what grows on ground of this kind, and its colour. */
export const rowOf = (kind) => growth.element(kind)
export const meadow = (f, kind, shade) => {
  const g = growth.element(kind).toVar(), e = nature.element(kind).toVar()
  return { g, turf: cover(f, patches(f), g, e, shade).toVar(), color: averages.element(kind).rgb.mul(tone(f)).toVar() }
}
/** Metres by which the border between two kinds wanders off the squares of the map. */
export const wander = (f, loose) => f.fine.rg.sub(0.5).mul(3).add(f.grain.gr.sub(0.5).mul(1.1)).mul(loose)
const STRAW = vec3(0.3, 0.25, 0.142), GREEN = vec3(0.112, 0.126, 0.05), LITTER = vec3(0.118, 0.088, 0.054), EARTH = vec3(0.255, 0.212, 0.155), DUST = vec3(0.345, 0.298, 0.228), MUD = vec3(0.335, 0.27, 0.185)
const LUMINANCE = vec3(0.3, 0.55, 0.15)
export const turfColor = (color, turf, shade) => mix(mix(color, mix(STRAW, GREEN, turf.y), turf.x.mul(0.45)), LITTER, smoothstep(0.2, 0.75, shade).mul(0.7))
/** How bare a way is at a spot, for ground and grass alike: ruts and their banks of a cart track, or the hollow of a path. */
export const bareOf = ({ d, trodden, cart }, f) => {
  const a = d.abs().add(f.grain.r.sub(0.5).mul(0.34)).add(f.fine.b.sub(0.5).mul(0.3)), ruts = smoothstep(0.34, 0.12, a.sub(0.68).abs()), path = smoothstep(0.52, 0.18, a)
  return mix(path, ruts.max(smoothstep(1.5, 0.9, a).mul(0.45)), cart).mul(trodden)
}
/** Broad changes of light and dark that all loose ground shares. */
const tone = (f) => f.big.g.sub(0.5).mul(0.5).add(f.mid.r.sub(0.5).mul(0.42)).add(f.fine.g.sub(0.5).mul(0.34)).add(1)

export async function loadGround(field) {
  const [data, index, near, wide] = await Promise.all([
    read('data/ground.bin').then((b) => new Uint8Array(b)),
    json('tex/index.json').catch(() => null),
    ...['ground-city.webp', 'ground-wide.webp'].map(async (f) => {
      const t = await new THREE.TextureLoader().loadAsync(await address('data/' + f))
      t.flipY = false
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      return t
    }),
  ])
  makeSoil()
  const { x0, z0, size } = MAP, mean = Object.fromEntries((index?.layers ?? []).map((l) => [l.name, l.albedo]))
  KINDS.forEach((k, i) => { const [a, b] = k.layers.map((n) => mean[n]); if (a && b) table.array[i * COLUMNS + 4].set(...a.map((v, c) => (v + (b[c] - v) * k.mix * 0.8) * k.tint[c]), 0) })
  for (const l of index?.layers ?? []) if (M[l.name] !== undefined) table.array[TEXTURES + M[l.name] * 2].set(...l.albedo, l.roughness)
  const map = new THREE.DataTexture(data, size, size, THREE.RGFormat, THREE.UnsignedByteType)
  map.minFilter = map.magFilter = THREE.NearestFilter
  map.unpackAlignment = 1
  map.needsUpdate = true
  /** For footsteps, plants and the like: which kind of ground is at (x, z), and how far inside a street. */
  const at = (x, z) => {
    const i = Math.floor(x - x0), j = Math.floor(z - z0)
    if (i < 0 || j < 0 || i >= size || j >= size) return { kind: 'drygrass', street: -10 }
    const k = (j * size + i) * 2
    return { kind: KINDS[data[k] & 31].name, street: (data[k + 1] - 128) / 12 }
  }
  return { at, map, surface: surface(map, near, wide, field) }
}

function surface(map, near, wide, field) {
  const { x0, z0, size } = MAP, span = field.size * field.cell
  /** One texture layer over the plane, without visible repeats: two shifted copies meet along the high spots of the relief. */
  const layer = (id, q, dx, dy, spread) => {
    const w = q.div(tile.element(id)), gx = dx.div(tile.element(id)), gy = dy.div(tile.element(id))
    const v = noiseMap.sample(q.mul(0.0137).add(vec2(float(id).mul(0.137)))).level(0).b.mul(8), i = floor(v), f = fract(v)
    const shift = (k) => fract(sin(vec2(k.mul(127.1), k.mul(311.7)).add(1.3)).mul(437.585))
    const a = w.add(shift(i)), b = w.add(shift(i.add(1)))
    const na = normalMap.sample(a).depth(id).grad(gx, gy).toVar(), nb = normalMap.sample(b).depth(id).grad(gx, gy).toVar()
    const k = smoothstep(0.42, 0.58, f.add(nb.a.sub(na.a).mul(0.45))).toVar()
    const ca = albedoMap.sample(a).depth(id).grad(gx, gy), cb = albedoMap.sample(b).depth(id).grad(gx, gy)
    return { color: mix(ca, cb, k), relief: mix(na, nb, k) }
  }

  /** 1 for stones set by hand, 0 for loose ground */
  const paved = (kind) => step(nature.element(kind).y.add(growth.element(kind).x), 0.001)
  /** 1 for ploughed soil */
  const crustOf = (kind) => nature.element(kind).w.mul(nature.element(kind).x.lessThan(-0.9).select(float(1), float(0)))
  const small = (q) => noiseMap.sample(q.mul(0.19)).level(0).g.mul(0.9).add(0.5)

  /** Everything about one kind of ground: [albedo + rough], [normal xy, ao, height]. */
  const kindOf = (kind, q, dx, dy, view, dist, patch, sd, colorOut, reliefOut) => {
    const l = looks.element(kind).toVar(), t = tints.element(kind).toVar()
    const id = int(l.x), id2 = int(l.y)
    const rows = l.w.greaterThanEqual(0), angle = max(l.w, 0).mul(Math.PI / 8), c = cos(angle).toVar(), s = sin(angle).toVar()
    const uv = q.toVar()
    // Relief seen from the side: shift the picture towards the eye where stones stand up
    If(dist.lessThan(14).and(t.w.greaterThan(0.017)), () => {
      const step = view.xz.div(max(view.y, 0.28)).mul(t.w).mul(smoothstep(14, 7, dist))
      for (let i = 0; i < 2; i++) uv.assign(q.add(step.mul(layer(id, uv, dx, dy).relief.a.sub(0.75))))
    })
    const a = layer(id, uv, dx, dy)
    a.color = a.color.toVar()
    const w2 = turn(q, 0.83, 0.557).div(tile.element(id2)).mul(0.83)
    const g2x = turn(dx, 0.83, 0.557).div(tile.element(id2)).mul(0.83), g2y = turn(dy, 0.83, 0.557).div(tile.element(id2)).mul(0.83)
    const c2 = albedoMap.sample(w2).depth(id2).grad(g2x, g2y).toVar(), n2 = normalMap.sample(w2).depth(id2).grad(g2x, g2y)
    // The second material fills the low places first; in ploughed soil it is only a drier crust here and there.
    const crust = crustOf(kind).toVar()
    c2.rgb.mulAssign(crust.mul(-0.45).add(1))
    // Gravel lies in dust, which takes the glitter out of it.
    const dusty = (id, v) => v.assign(mix(v, vec4(DUST.mul(v.g.div(means.element(id).g).mul(0.4).add(0.6)), 0.95), step(abs(float(id).sub(M.gravel)), 0.5).mul(0.78)))
    dusty(id, a.color)
    dusty(id2, c2)
    // Between paving stones it lies in the joints and creeps over the edges of the stones, which keep a film of dust.
    const stones = paved(kind).toVar(), lead = patch.sub(crust.mul(0.08)).sub(0.5).mul(1.5).add(l.z).sub(0.5).toVar()
    const k = smoothstep(stones.mul(0.07).sub(0.16), stones.mul(-0.07).add(0.16), lead.add(mix(n2.a.sub(a.relief.a).mul(0.55), float(0.5).sub(a.relief.a).mul(1.1), stones))).toVar()
    const turned = turn(n2.rg.mul(2).sub(1), 0.83, -0.557)
    a.color.assign(mix(a.color, vec4(DUST.mul(a.color.g.div(means.element(id).g).clamp(0.5, 1.6)), 0.95), stones.mul(smoothstep(-0.62, 0.1, lead)).mul(0.42)))
    const color = mix(a.color, c2, k).toVar(), n = mix(a.relief.rg.mul(2).sub(1), turned, k).toVar(), ao = mix(a.relief.b, n2.b, k).toVar(), h = mix(a.relief.a, n2.a, k)
    color.rgb.mulAssign(t.rgb)
    // Furrows, crop rows
    If(rows, () => {
      const across = turn(q, c, s).y.add(noiseMap.sample(q.mul(0.021)).level(1).g.sub(0.5).mul(0.9)).mul(6.2831853 / 0.72)
      const fade = smoothstep(0.9, 0.12, max(abs(dx).add(abs(dy)).x, abs(dx).add(abs(dy)).y).mul(2.4)), wave = sin(across)
      // Deep furrows in ploughed soil, only a faint combing in stubble
      const deep = kind.lessThan(24).select(float(1), float(0.24)), rough = small(q)
      n.addAssign(vec2(s.negate(), c).mul(cos(across).negate()).mul(fade.mul(0.36).mul(deep).mul(rough)))
      ao.mulAssign(mix(float(1), mix(float(0.8), wave.mul(0.21).add(0.79), fade), deep))
      color.rgb.mulAssign(wave.mul(0.12).mul(fade).mul(deep.mul(0.6).add(0.4)).add(1))
    })
    colorOut.assign(color)
    reliefOut.assign(vec4(n, ao, h))
  }

  /** The same from so far away that no texture is left: a patchwork of two average colours. */
  const plain = (kind, patch) => {
    const l = looks.element(kind), t = tints.element(kind), crust = crustOf(kind), c = mix(means.element(int(l.x)), means.element(int(l.y)).mul(vec4(vec3(crust.mul(-0.45).add(1)), 1)), smoothstep(-0.16, 0.16, patch.sub(crust.mul(0.08)).sub(0.5).mul(1.5).add(l.z).sub(0.5)))
    return vec4(c.rgb.mul(t.rgb), c.a)
  }

  return (p, n) => {
    const albedo = vec3(0).toVar(), rough = float(0.92).toVar(), bend = vec2(0).toVar(), ao = float(1).toVar()
    const q = p.xz, dx = dFdx(q).toVar(), dy = dFdy(q).toVar()
    const eye = cameraPosition.sub(positionWorld), dist = eye.length().toVar(), view = eye.div(dist)
    const cell = q.sub(vec2(x0, z0)).toVar()
    const edge = min(min(cell.x, cell.y), min(float(size).sub(cell.x), float(size).sub(cell.y)))
    const inMap = smoothstep(30, 140, edge).toVar()
    // The far picture
    const cityColor = texture(near, cell.div(size)).rgb, wideColor = texture(wide, q.sub(vec2(field.x0, field.z0)).div(span)).rgb
    const far = mix(wideColor, cityColor, inMap).toVar()
    const f = fields(q), { big, mid, fine, grain } = f
    const shade = groveMap.sample(q.sub(vec2(field.x0, field.z0)).div(span)).level(0).r.toVar()
    const litter = smoothstep(0.2, 0.75, shade.add(fine.r.sub(0.5).mul(0.7)).add(mid.b.sub(0.5).mul(0.4))).mul(step(0.004, shade)).toVar()
    // Dead leaves and moss
    const floorOf = mix(LITTER, vec3(0.07, 0.078, 0.03), smoothstep(0.42, 0.62, mid.g)).mul(grain.r.mul(1.1).add(0.45)).toVar()
    far.mulAssign(tone(f))
    far.assign(mix(vec3(far.dot(LUMINANCE)), far, 0.86))
    far.assign(mix(far, floorOf, litter.mul(0.72)))
    const detail = smoothstep(420, 140, dist).toVar()
    albedo.assign(far)
    If(detail.greaterThan(0), () => {
      const color = vec4(0).toVar(), relief = vec4(0, 0, 1, 0.5).toVar()
      const kindA = int(7).toVar(), kindB = int(7).toVar(), share = float(0).toVar(), sd = float(-10).toVar(), wall = float(3).toVar(), across = vec2(0).toVar()
      // The lie of the land: lumps of a few metres and of a stride. low: 1 in a hollow, 0 on a rise
      const { slope: lie, low } = lieOf(q)
      // What lies close by, see nearMap
      const by = nearMap.sample(q.div(NEAR)).level(0).toVar(), reach = max(abs(q.x.sub(cameraPosition.x)), abs(q.y.sub(cameraPosition.z)))
      by.assign(mix(vec4(1, 0, 0, 0), by, by.a.mul(smoothstep(NEAR * 0.48, NEAR * 0.38, reach))))
      If(edge.greaterThan(3), () => {
        const g = cell.sub(0.5), i = ivec2(floor(g)), t = fract(g)
        const load = (at, a, b) => textureLoad(map, at.add(ivec2(a, b))).rg.mul(255).add(0.5).floor()
        const s = [load(i, 0, 0), load(i, 1, 0), load(i, 0, 1), load(i, 1, 1)].map((v) => v.toVar())
        const bil = (get) => mix(mix(get(s[0]), get(s[1]), t.x), mix(get(s[2]), get(s[3]), t.x), t.y)
        sd.assign(bil((v) => float(v.g)).sub(128).div(12))
        wall.assign(bil((v) => float(int(v.r).shiftRight(int(5)))).mul(MAP.near))
        // Unit vector from the edge of the street to its middle
        const s4 = s.map((v) => float(v.g)), slope = vec2(mix(s4[1].sub(s4[0]), s4[3].sub(s4[2]), t.y), mix(s4[2].sub(s4[0]), s4[3].sub(s4[1]), t.x))
        across.assign(slope.div(max(slope.length(), 1)))
        // Ragged edges: the border between two kinds wanders by up to a metre, that of a street by a hand's breadth
        const inside = sd.add(grain.r.sub(0.5).mul(0.42)).greaterThan(0).toVar()
        const loose = smoothstep(0.7, 1.9, abs(sd))
        const g2 = cell.add(wander(f, loose)).toVar(), i2 = ivec2(floor(g2))
        If(dist.lessThan(170), () => {
          // A soft brush 3 m wide: the squares of the map leave no steps in the borders.
          const f2 = fract(g2).sub(0.5).toVar(), lo = f2.sub(0.5).pow2().mul(0.5).toVar(), hi = f2.add(0.5).pow2().mul(0.5).toVar(), mids = f2.pow2().negate().add(0.75).toVar()
          const best = float(0).toVar(), wx = [lo.x, mids.x, hi.x], wy = [lo.y, mids.y, hi.y]
          const near9 = [-1, 0, 1].flatMap((b) => [-1, 0, 1].map((a) => {
            const v = load(i2, a, b).toVar()
            return { kind: int(v.r).bitAnd(int(31)).toVar(), w: wx[a + 1].mul(wy[b + 1]).mul(float(v.g).greaterThan(128).equal(inside).select(float(1), float(0.004))).add(1e-5).toVar() }
          }))
          // The kind with the most weight, then the runner-up
          const sumOf = (kind) => near9.reduce((sum, o) => sum.add(o.kind.equal(kind).select(o.w, float(0))), float(0))
          for (const o of near9) If(o.w.greaterThan(best), () => { best.assign(o.w); kindA.assign(o.kind) })
          best.assign(0)
          for (const o of near9) If(o.kind.notEqual(kindA).and(o.w.greaterThan(best)), () => { best.assign(o.w); kindB.assign(o.kind) })
          If(best.greaterThan(0), () => {
            const wa = sumOf(kindA).toVar(), wb = sumOf(kindB).toVar()
            share.assign(wb.div(wa.add(wb)))
          })
        }).Else(() => { kindA.assign(int(load(i2, 0, 0).r).bitAnd(int(31))) })
      })
      const patch = patches(f).toVar()
      // Feet keep the middle of a street clean, dust and small stones gather at its edges
      const worn = smoothstep(0.15, 1.5, sd.add(grain.g.sub(0.5).mul(0.7))), street = smoothstep(-0.05, 0.05, sd)
      patch.addAssign(street.mul(mix(float(0.36), float(-0.1), worn)))
      // The second material of paving is dirt, that of dirt gravel: near walls both turn to dirt.
      const toDirt = paved(kindA).mul(2).sub(1).toVar()
      patch.addAssign(smoothstep(1.4, 0, wall).mul(0.2).mul(toDirt).add(low.sub(0.5).mul(0.12)))
      // Wind and brooms bank up dust along the foot of walls.
      const foot = by.r.mul(1.5).add(grain.r.sub(0.5).mul(0.3)).add(fine.b.sub(0.5).mul(0.36)).toVar(), bank = smoothstep(0.42, 0.06, foot).mul(by.a.max(step(by.r, 0.999)))
      patch.addAssign(bank.mul(0.6).mul(toDirt))
      const near = smoothstep(165, 120, dist).toVar()
      color.assign(plain(kindA, patch))
      If(near.greaterThan(0), () => {
        const c1 = vec4(0).toVar(), r1 = vec4(0).toVar()
        kindOf(kindA, q, dx, dy, view, dist, patch, sd, c1, r1)
        color.assign(mix(color, c1, near))
        relief.assign(mix(relief, r1, near))
      })
      const g = growth.element(kindA).toVar(), e = nature.element(kindA).toVar(), margin = float(0).toVar()
      If(share.greaterThan(0.02), () => {
        const c2 = plain(kindB, patch).toVar(), r2 = vec4(0, 0, 1, 0.5).toVar(), g2 = growth.element(kindB), e2 = nature.element(kindB).toVar()
        If(near.greaterThan(0), () => {
          const c1 = vec4(0).toVar(), r1 = vec4(0).toVar()
          kindOf(kindB, q, dx, dy, view, float(100), patch, sd, c1, r1)
          c2.assign(mix(c2, c1, near))
          r2.assign(mix(r2, r1, near))
        })
        // Two pavings meet in a line, loose ground and plants interlock.
        const pa = paved(kindA).toVar(), pb = paved(kindB).toVar(), soft = max(min(e.y.add(g.x), e2.y.add(g2.x)).mul(4).min(1), pa.add(pb).oneMinus().mul(0.75)).toVar()
        const m = share.add(r2.a.sub(relief.a).mul(0.35)).add(grain.b.sub(0.5).mul(soft).mul(0.8)).add(fine.r.sub(0.5).mul(soft).mul(0.5)), k = smoothstep(soft.mul(-0.34).add(0.4), soft.mul(0.34).add(0.6), m).toVar()
        // Loose ground drifts over the edge of paving: first a film of dust, then full joints, at last only the highest stones look out.
        If(pa.notEqual(pb), () => {
          const loose = mix(share, share.oneMinus(), pb), stone = mix(relief.a, r2.a, pb)
          const drift = loose.mul(1.9).sub(0.62).add(float(0.5).sub(stone).mul(0.9)).add(grain.b.sub(0.5).mul(0.5)).add(fine.r.sub(0.5).mul(0.7)).toVar(), film = smoothstep(-0.75, 0.05, drift).mul(0.55)
          const over = smoothstep(-0.09, 0.09, drift)
          k.assign(mix(over.oneMinus(), over, pa))
          If(pa.greaterThan(0.5), () => { color.assign(mix(color, vec4(DUST, 0.95), film)) }).Else(() => { c2.assign(mix(c2, vec4(DUST, 0.95), film)) })
        })
        color.assign(mix(color, c2, k))
        relief.assign(mix(relief, r2, k))
        // The plough leaves a strip of weeds between two fields.
        margin.assign(share.mul(2).min(1).mul(max(e.w, e2.w)).mul(step(0.01, g.x)).mul(step(0.01, g2.x)).mul(smoothstep(0.3, 0.6, fine.a.add(0.12))))
        g.assign(mix(g, g2, k))
        e.assign(mix(e, e2, k))
      })
      // Worn stones are smoother and lighter, wall feet damp and dirty, with weeds
      const c = color.rgb.toVar(), r = color.a.toVar()
      // Light and dark of the texture itself, for the paint that goes over it
      const lum = LUMINANCE, fleck = c.dot(lum).div(averages.element(kindA).rgb.dot(lum)).clamp(0.35, 2).pow(1.5).toVar()
      c.mulAssign(mix(float(1), mix(float(0.86), float(1.07), worn), street))
      r.subAssign(worn.mul(street).mul(0.07))
      const wet = smoothstep(0.75, 0.05, wall.add(grain.r.sub(0.5).mul(0.8)))
      // Close by the walls bring their own damp and mud down to the ground (weather() in archmat.js), a dark line here would be a second one.
      c.mulAssign(wet.mul(mix(float(-0.26), float(0), by.a)).add(1))
      c.assign(mix(c, vec3(0.085, 0.1, 0.035), wet.mul(smoothstep(0.6, 0.72, mid.b)).mul(0.5).mul(step(0.01, g.x))))
      const open = min(e.y.add(g.x).add(e.z).mul(6), 1).toVar() // 1 on loose ground, 0 on paving
      // Stone underfoot is dull with dust: only where many feet pass has it a little polish. Dust lies on it in broad, soft patches.
      const film = smoothstep(0.42, 0.68, mid.g.mul(0.5).add(fine.g.mul(0.3)).add(low.mul(0.2))).mul(open.oneMinus()).mul(mix(float(0.42), float(0.3), worn)).toVar()
      c.assign(mix(c, DUST.mul(fleck.mul(0.6).add(0.4)), film))
      r.assign(mix(max(r, mix(float(0.78), float(0.66), worn.mul(street))).add(film.mul(0.3)).min(0.97), r, open))
      c.assign(mix(c, mix(DUST, MUD, smoothstep(0.4, 0.05, foot)).mul(fleck.mul(0.35).add(0.65)), bank.mul(0.62)))
      r.assign(mix(r, 0.95, bank.mul(0.6)))
      c.mulAssign(mix(big.g.sub(0.5).mul(0.42).add(mid.r.sub(0.5).mul(0.34)).add(grain.g.sub(0.5).mul(0.2)).add(1), tone(f), open.mul(e.z.mul(-0.5).add(1))))
      If(open.greaterThan(0), () => {
        // From here on the paint replaces what is too small for the textures at this distance.
        const away = smoothstep(4, 34, dist).toVar(), turf = cover(f, patch, g, e, shade).toVar()
        // Trodden ways, only where nobody ploughs
        const way = trail(q), bare = bareOf(way, f).mul(smoothstep(0.5, -0.5, sd)).mul(e.w.oneMinus()).mul(max(step(0.01, g.x), 0.5)).toVar()
        turf.x.assign(max(turf.x, margin).mul(bare.mul(-0.95).add(1)))
        c.assign(mix(c, mix(EARTH, DUST, low.oneMinus().mul(0.7)).mul(fleck.mul(0.4).add(0.6)), bare.mul(0.8)))
        const blades = mix(STRAW, GREEN, turf.y).mul(grain.r.mul(1.1).add(0.45)).mul(fleck)
        c.assign(mix(c.mul(turf.x.oneMinus().mul(0.1).add(1)), blades, turf.x.mul(away.mul(0.42).add(0.3))))
        // Tufts: dark at the foot, seen from afar as dots that thicken into swathes
        const tuft = smoothstep(0.5, 0.72, grain.g.mul(0.42).add(fine.r.mul(0.42)).add(mid.a.mul(0.36)).sub(0.1)).mul(turf.x.mul(1.2).min(1))
        c.mulAssign(tuft.mul(away.mul(0.34).add(0.18)).oneMinus())
        If(litter.greaterThan(0.05).and(dist.lessThan(26)), () => {
          // Single leaves close by: dark gaps, and light ones lying on top
          const leaf = noiseMap.sample(turn(q, 0.5, 0.866).mul(1.37)).add(noiseMap.sample(turn(q, 0.94, -0.34).mul(2.3)).sub(0.5)).toVar(), fade = smoothstep(26, 8, dist)
          const many = fine.a.sub(0.5).mul(0.3).add(grain.b.sub(0.5).mul(0.25))
          floorOf.mulAssign(mix(vec3(1), mix(vec3(0.5), vec3(1.12), smoothstep(0.3, 0.62, leaf.g)).add(vec3(1.25, 0.88, 0.48).mul(smoothstep(0.7, 0.8, leaf.r.add(many)))), fade))
        })
        c.assign(mix(c, floorOf.mul(fleck), litter.mul(min(g.x.add(e.w).mul(3), 1)).mul(0.82)))
        // Stones too small for the map
        const lump = grain.a.add(fine.a.sub(0.5).mul(0.55)), stone = smoothstep(0.75, 0.81, lump).mul(e.y).mul(away).mul(turf.x.mul(0.6).oneMinus()).toVar()
        c.mulAssign(smoothstep(0.66, 0.74, lump).mul(e.y).mul(away).mul(-0.24).add(1))
        c.assign(mix(c, vec3(0.4, 0.365, 0.3).mul(fine.g.add(0.5)), stone.mul(0.8)))
        // Wheels keep to the same two lines along each side of a road.
        const line = sd.add(mid.a.sub(0.5).mul(0.9)).add(fine.a.sub(0.5).mul(0.24)).toVar(), rut = (at, w) => line.sub(at).div(w).pow2().negate().exp()
        const wheels = e.z.mul(street).mul(smoothstep(0.32, 0.56, mid.b.mul(0.5).add(big.a.mul(0.5)))).toVar()
        const ruts = rut(1, 0.17).add(rut(2.5, 0.17)).mul(wheels).toVar(), banks = rut(1, 0.42).add(rut(2.5, 0.42)).mul(wheels)
        c.mulAssign(ruts.mul(-0.55).add(banks.mul(0.17)).add(1))
        r.addAssign(fine.a.sub(0.5).mul(0.22).sub(ruts.mul(0.1)).mul(e.z.add(0.3)))
        // Their sides face the sun or turn away from it.
        const side = (at, w) => line.sub(at).div(w).mul(rut(at, w))
        relief.rg.addAssign(across.mul(side(1, 0.19).add(side(2.5, 0.19)).mul(wheels).mul(-0.62)))
        relief.rg.addAssign(way.across.mul(way.d.mul(bare).mul(smoothstep(1.2, 0.5, way.d.abs())).mul(-0.32)))
        // Rises dry out and turn pale, hollows stay dark.
        c.mulAssign(mix(vec3(1.1, 1.1, 1.12), vec3(0.8, 0.79, 0.78), low))
        // Prints, clods and pebbles close by, where feet and hooves keep the ground bare
        const tread = max(e.z.sub(0.5).mul(2), bare).max(0.3).mul(turf.x.mul(-0.75).add(1)).mul(smoothstep(30, 12, dist)).toVar()
        If(tread.greaterThan(0.01), () => {
          const { slope, light, stone } = printsOf(q, smoothstep(0.46, 0.54, mid.g))
          relief.rg.addAssign(slope.mul(tread))
          relief.b.mulAssign(mix(float(1), light.mul(1.25), tread))
          c.mulAssign(mix(float(1), light.mul(0.9).add(0.3), tread))
          c.assign(mix(c, vec3(0.36, 0.335, 0.29).mul(fine.g.add(0.5)), stone.mul(tread).mul(0.7)))
        })
        relief.b.mulAssign(tuft.mul(0.25).oneMinus())
        // Among standing blades little light comes to the ground.
        c.mulAssign(turf.x.mul(smoothstep(70, 25, dist)).mul(-0.24).add(1))
      })
      relief.rg.addAssign(lie.mul(open.mul(0.75).add(0.25)))
      // The dirt that leans on a wall slopes down from it; where it meets the wall little light arrives.
      If(foot.lessThan(0.5).and(by.a.greaterThan(0.01)), () => {
        const h = 0.2, w = (x, z) => nearMap.sample(q.add(vec2(x, z)).div(NEAR)).level(0).r
        const from = vec2(w(h, 0).sub(w(-h, 0)), w(0, h).sub(w(0, -h)))
        relief.rg.addAssign(from.div(max(from.length(), 0.05)).mul(bank).mul(by.a).mul(0.4))
        relief.b.mulAssign(mix(float(1), smoothstep(-0.06, 0.24, by.r.mul(1.5)).mul(0.28).add(0.72), by.a))
      })
      // Water spilt at doors and fountains, and what runs together in the middle of a lane
      const damp = by.b.mul(smoothstep(0.35, 0.6, fine.r.mul(0.5).add(low.mul(0.4)).add(grain.b.mul(0.2)))).toVar()
      c.mulAssign(damp.mul(-0.45).add(1))
      r.assign(mix(r, r.mul(0.5), damp))
      c.assign(mix(vec3(c.dot(LUMINANCE)), c, 0.86))
      // Outside the map the wide picture gives the colour
      c.assign(mix(c.mul(wideColor.div(vec3(0.33, 0.255, 0.135))), c, inMap))
      albedo.assign(mix(far, c, detail))
      rough.assign(mix(float(0.92), r, detail))
      bend.assign(relief.rg.mul(detail).mul(smoothstep(420, 60, dist)))
      ao.assign(mix(float(1), relief.b, detail))
    })
    // Tangent frame of the plane: +u is +x, +v is +z
    const T = normalize(vec3(1, 0, 0).sub(n.mul(n.x))), B = normalize(vec3(0, 0, 1).sub(n.mul(n.z)))
    const normal = normalize(T.mul(bend.x).add(B.mul(bend.y)).add(n.mul(sqrt(max(float(1).sub(dot(bend, bend)), 0.08))))).toVar()
    // Banks too steep for grass or paving: bare earth, then rock, projected from the side
    const steep = smoothstep(0.86, 0.72, n.y.add(mid.g.sub(0.5).mul(0.14))).toVar()
    If(steep.greaterThan(0), () => {
      const side = smoothstep(0.35, 0.65, abs(n.x).div(abs(n.x).add(abs(n.z)).add(1e-4))), sum = vec4(0).toVar(), rel = vec4(0).toVar()
      for (const [w, uv] of [[side, vec2(p.z, p.y)], [side.oneMinus(), vec2(p.x, p.y)]]) {
        const id = int(M.cliff), v = uv.div(5), gx = (w === side ? vec2(dy.y, 0) : vec2(0)), a = v
        const d1 = dFdx(uv).div(5), d2 = dFdy(uv).div(5)
        sum.addAssign(albedoMap.sample(a).depth(id).grad(d1, d2).mul(w))
        rel.addAssign(normalMap.sample(a).depth(id).grad(d1, d2).mul(w))
      }
      const earth = vec3(0.27, 0.205, 0.135).mul(mid.r.mul(0.5).add(0.75))
      const stone = smoothstep(0.62, 0.45, n.y)
      const face = mix(earth.mul(sum.g.mul(2.2).add(0.45)), sum.rgb, stone)
      const m = rel.rg.mul(2).sub(1), along = normalize(vec3(n.z.negate(), 0, n.x).add(1e-5))
      const k = steep.mul(smoothstep(-0.3, 0.3, rel.a.sub(0.5).add(steep.mul(1.6).sub(0.8)))).toVar()
      albedo.assign(mix(albedo, face, k))
      rough.assign(mix(rough, 0.93, k))
      ao.assign(mix(ao, rel.b, k))
      normal.assign(normalize(mix(normal, normalize(n.add(along.mul(m.x)).add(vec3(0, m.y, 0))), k)))
    })
    // Crowns hide most of the sky.
    ao.mulAssign(shade.mul(-0.58).add(1))
    return { albedo: albedo.clamp(0.01, 0.9), rough, normal, ao }
  }
}
