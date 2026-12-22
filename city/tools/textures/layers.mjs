// One recipe per material. Each returns a 2048² Tex that covers exactly `size` metres and tiles.
// Real scans are scaled to life size; where the scan tiles at another width it is re-quilted, never stretched to fit by
// more than a few per cent. Historic constructions that nobody has scanned are assembled in compose*.mjs.
import { load, repeat, quilt, flatten, grade, rough, relief, turn, fbm, addHeight, map, mean, meanRgb, clamp, mix, smooth, tex, resizeTex, blur, occlusion, multiplyAO, over, clone, hex, lum } from './lib.mjs'
import * as built from './compose.mjs'
import * as stone from './compose-stone.mjs'
import * as art from './compose-art.mjs'

const W = 2048
export const layers = {}
const layer = (name, fn) => { layers[name] = fn }

/** The scan stretched so that `n` repeats fill the tile. */
const fit = async (name, m, n = 1) => repeat(await load(name, { size: m.size / n, ppm: W / m.size }), W)
/** The scan at life size (or `scale` times that), quilted onto the tile. */
const patchwork = async (name, m, { scale = 1, size, ...o } = {}) => {
  const s = await load(name, { ppm: W / m.size }) // life size
  const src = scale === 1 ? s : { ...resizeTex(s, Math.round(s.w * scale)), ppm: s.ppm }
  return quilt(src, W, W, o)
}

// ---- masonry ----------------------------------------------------------------------------------------------------------
layer('brick', built.brick)
layer('ashlar', built.ashlar)
layer('bands', built.bands)
layer('rubble', async (m) => {
  const t = await patchwork('old_stone_wall', m, { scale: 0.86, patch: 1.25, overlap: 0.4, seed: 4, tries: 160, heightWeight: 0.8, apart: 0.45 })
  flatten(t, 0.35, 0.45)
  return rough(grade(t, [0.36, 0.315, 0.245], { contrast: 1.12, sat: 0.95 }), 0.88, 0.6)
})
layer('plaster', (m) => built.plaster(m))
layer('plasterWorn', built.plasterWorn)
layer('limestone', async (m) => {
  const t = await fit('Rock054', m, 2), n = fbm(W, W, 4, { oct: 6, seed: 5, gain: 0.6 })
  flatten(t, 0.25, 0.6)
  grade(t, [0.5, 0.445, 0.35], { sat: 0.32, contrast: 1.1 })
  for (let i = 0; i < n.length; i++) for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= 1 + [0.055, 0.065, 0.085][c] * n[i]
  addHeight(t, fbm(W, W, 9, { oct: 5, seed: 6, gain: 0.55 }), 0.0009)
  return rough(t, 0.82, 0.8)
})
layer('wetstone', async (m) => {
  const t = await fit('stone_brick_wall_001', m)
  flatten(t, 0.5, 0.5)
  grade(t, [0.12, 0.112, 0.085], { contrast: 0.95, sat: 0.8, floor: 0.03, ceil: 0.17 })
  // Algae film: greener and wetter in the hollows and below ledges.
  const n = fbm(W, W, 4, { oct: 6, seed: 9 }), zs = quant(t.z)
  for (let i = 0; i < n.length; i++) {
    const k = smooth(-0.5, 1.4, n[i] - zs(i) * 0.5)
    const g = lum(t.a[i * 3], t.a[i * 3 + 1], t.a[i * 3 + 2])
    t.a[i * 3] = mix(t.a[i * 3], g * 0.84, k * 0.6); t.a[i * 3 + 1] = mix(t.a[i * 3 + 1], g * 0.92, k * 0.6); t.a[i * 3 + 2] = mix(t.a[i * 3 + 2], g * 0.5, k * 0.6)
    t.r[i] = mix(t.r[i] * 0.72, 0.24, smooth(0, 1.6, n[i] - zs(i) * 0.7))
  }
  return t
})
const quant = (z) => { const m = mean(z); let v = 0; for (const x of z) v += (x - m) ** 2; const s = Math.sqrt(v / z.length) || 1; return (i) => (z[i] - m) / s }

// ---- roofs ------------------------------------------------------------------------------------------------------------
layer('rooftile', built.rooftile)
layer('lead', built.lead)
layer('reed', async (m) => {
  const t = await fit('ThatchedRoof001A', m)
  flatten(t, 0.3, 0.4)
  return rough(grade(t, [0.25, 0.195, 0.115], { contrast: 1.1, sat: 1 }), 0.93, 0.5)
})

// ---- marbles ----------------------------------------------------------------------------------------------------------
layer('marble', stone.marble)
layer('proconnesian', stone.proconnesian)
layer('verde', stone.verde)
layer('porphyry', stone.porphyry)
layer('giallo', stone.giallo)
layer('rosso', stone.rosso)
layer('blackmarble', stone.black)
layer('opus', stone.opus)
layer('marblefloor', stone.marblefloor)

// ---- ground -----------------------------------------------------------------------------------------------------------
layer('paving', built.paving)
layer('cobble', async (m) => {
  const t = await fit('cobblestone_floor_08', m)
  flatten(t, 0.5, 0.5)
  return rough(grade(t, [0.265, 0.25, 0.215], { contrast: 1, sat: 0.75 }), 0.72, 0.9)
})
layer('dirt', async (m) => {
  const t = await patchwork('dirt_floor', m, { patch: 1, overlap: 0.35, seed: 2, apart: 0.4 })
  flatten(t, 0.6, 0.4)
  addHeight(t, fbm(W, W, 4, { oct: 3, seed: 31 }), 0.004)
  return rough(grade(t, [0.3, 0.235, 0.16], { contrast: 1.1, sat: 0.8 }), 0.94, 0.4)
})
layer('gravel', async (m) => {
  const t = await patchwork('pebble_cemented_floor', m, { scale: 1.5, patch: 0.8, overlap: 0.3, seed: 7, apart: 0.35 }), earth = await patchwork('dirt_floor', m, { patch: 1, overlap: 0.35, seed: 12, apart: 0.4 })
  flatten(t, 0.35, 0.6); flatten(earth, 0.5, 0.5)
  relief(t, 1.5)
  grade(t, [0.275, 0.24, 0.185], { contrast: 1.15, sat: 0.6 }); grade(earth, [0.235, 0.19, 0.132], { contrast: 1.1, sat: 0.75 })
  // Trodden earth has swallowed the stones in places; the highest of them still show through.
  const n = fbm(W, W, 5, { oct: 6, seed: 33, gain: 0.6 }), low = blur(t.z, W, W, 0.02 * t.ppm), zs = quant(t.z.map((v, i) => v - low[i])) // local relief: patches differ in level
  for (let i = 0; i < n.length; i++) {
    const k = smooth(-0.35, 0.35, n[i] * 0.55 + zs(i) * 0.5 + 0.5)
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(earth.a[i * 3 + c], t.a[i * 3 + c], k)
    for (const c of ['sx', 'sy', 'o', 'r', 'z']) t[c][i] = mix(earth[c][i], t[c][i], k)
  }
  addHeight(t, n, 0.003)
  return rough(t, 0.92, 0.5)
})
layer('grass', async (m) => {
  const t = await patchwork('Grass004', m, { patch: 0.8, overlap: 0.3, seed: 6, apart: 0.3 }), weeds = await patchwork('leafy_grass', m, { patch: 0.9, overlap: 0.35, seed: 14, apart: 0.4 })
  flatten(t, 0.4, 0.5); flatten(weeds, 0.3, 0.5)
  grade(t, [0.1, 0.118, 0.036], { contrast: 1.1, sat: 0.9 }); grade(weeds, [0.096, 0.108, 0.04], { contrast: 1.15, sat: 0.85 })
  // Meadow, not lawn: broad-leaved weeds take half of the ground, with a ragged edge that follows the blades.
  const n = fbm(W, W, 5, { oct: 7, seed: 43, gain: 0.62 })
  for (let i = 0; i < n.length; i++) {
    const k = smooth(-0.12, 0.3, n[i])
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(t.a[i * 3 + c], weeds.a[i * 3 + c], k)
    for (const c of ['sx', 'sy', 'o', 'r', 'z']) t[c][i] = mix(t[c][i], weeds[c][i], k)
  }
  tintNoise(t, 5, 41, [0.19, 0.165, 0.07], 0.45) // dry patches
  return rough(t, 0.86, 0.6, 0.45)
})
layer('drygrass', async (m) => {
  const t = await patchwork('withered_grass', m, { patch: 0.95, overlap: 0.35, seed: 5, apart: 0.4 })
  flatten(t, 0.2, 0.75)
  flatten(t, 0.05, 0.65)
  grade(t, [0.33, 0.255, 0.135], { contrast: 1.15, sat: 0.95, floor: 0.09, ceil: 0.62 })
  tintNoise(t, 5, 47, [0.24, 0.215, 0.1], 0.3) // some stems still green
  return rough(t, 0.93, 0.5)
})
layer('soil', async (m) => {
  const t = await patchwork('farm_soil', m, { patch: 0.95, overlap: 0.35, seed: 8, apart: 0.4 })
  flatten(t, 0.5, 0.5)
  // Shallow hoe ridges, uneven, across v.
  const n = fbm(W, W, 3, { oct: 4, seed: 51 }), z = new Float32Array(W * W)
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) z[y * W + x] = 0.016 * Math.sin((y / W) * 5 * 2 * Math.PI + n[y * W + x] * 0.55) * (1 + 0.25 * n[y * W + ((x + 700) % W)])
  addHeight(t, z)
  multiplyAO(t, occlusion(z, W, W, t.ppm, { radii: [0.05, 0.12], strength: 0.8 }))
  return rough(grade(t, [0.135, 0.093, 0.058], { contrast: 1.05, sat: 0.85 }), 0.95, 0.4)
})
layer('sand', async (m) => {
  const t = await patchwork('dense_sand', m, { patch: 0.95, overlap: 0.4, seed: 7, apart: 0.35 })
  flatten(t, 0.5, 0.5)
  return rough(grade(t, [0.44, 0.365, 0.25], { sat: 0.85 }), 0.93, 0.4)
})
layer('cliff', async (m) => {
  const t = await fit('Rock030', m)
  flatten(t, 0.9, 0.35)
  return rough(grade(t, [0.245, 0.215, 0.17], { contrast: 1.05, sat: 0.9 }), 0.88, 0.7)
})
layer('opusfloor', art.opusfloor)

// ---- wood, metal, cloth -------------------------------------------------------------------------------------------------
layer('planks', async (m) => {
  const t = await fit('old_planks_02', m)
  flatten(t, 0.6, 0.3)
  return rough(grade(t, [0.2, 0.158, 0.115], { contrast: 1.1, sat: 1 }), 0.82, 0.8)
})
layer('timber', async (m) => {
  const t = await fit('wood_trunk_wall', m)
  flatten(t, 0.5, 0.35)
  return rough(grade(t, [0.092, 0.063, 0.042], { contrast: 1, sat: 0.85 }), 0.8, 0.8)
})
layer('bronze', built.bronze)
layer('gilt', built.gilt)
layer('silver', built.silver)
layer('iron', async (m) => {
  const t = await fit('Metal024', m)
  flatten(t, 0.25, 0.5)
  addHeight(t, map(fbm(W, W, 22, { oct: 3, seed: 61 }), (v) => -(Math.max(0, v) ** 1.5)), 0.0006) // hammer dimples
  return rough(grade(t, [0.17, 0.145, 0.125], { contrast: 0.9, sat: 0.8 }), 0.55, 0.9, 0.3)
})
layer('terracotta', built.terracotta)
layer('cloth', async (m) => {
  const t = await fit('rough_linen', m, 3)
  flatten(t, 0.08, 0.6)
  addHeight(t, fbm(W, W, 3, { oct: 2, seed: 71 }), 0.0008) // slack in the weave
  return rough(grade(t, [0.6, 0.575, 0.52], { contrast: 0.8, sat: 0.15 }), 0.9, 0.4)
})

// ---- made by hand -------------------------------------------------------------------------------------------------------
layer('goldmosaic', art.goldmosaic)
layer('mosaic', art.palemosaic)
layer('window', art.window)
layer('carved', art.carved)
layer('fresco', built.fresco)

layer('flame', async (m) => tex(W, W, W / m.size, { a: [0.8, 0.8, 0.8], r: 1 }))

function tintNoise(t, cells, seed, to, k) {
  const n = fbm(t.w, t.h, cells, { oct: 5, seed }), m = meanRgb(t)
  for (let i = 0; i < n.length; i++) { const q = smooth(-0.3, 1.8, n[i]) * k; for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= mix(1, to[c] / m[c], q) }
}
