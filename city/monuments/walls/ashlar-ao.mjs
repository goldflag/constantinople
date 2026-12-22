// The occlusion channel (blue) of the ashlar texture 01_n.webp is about 0.45 all over the stones taken from
// large_sandstone_blocks_01: the scan itself is that dark. On every ashlar wall this shows as rows of black blocks.
// Divides the channel by its own level on each stone, so that joints and pits stay dark and the stones come out alike.
//   node monuments/walls/ashlar-ao.mjs [folder with 1k/ and 2k/, default public/tex] [output folder, default the same]
import { renameSync } from 'node:fs'
import sharp from 'sharp'
const [from = new URL('../../public/tex', import.meta.url).pathname, to = from] = process.argv.slice(2)
/** Running extreme over ±r pixels, first along rows, then along columns; the texture repeats. */
const spread = (v, w, h, r, f) => {
  const pass = (v, n, m, at) => { const o = new Uint8Array(v.length); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { let b = v[at(i, j)]; for (let k = -r; k <= r; k++) b = f(b, v[at((i + k + n) % n, j)]); o[at(i, j)] = b } return o }
  return pass(pass(v, w, h, (i, j) => j * w + i), h, w, (i, j) => i * w + j)
}
for (const res of ['1k', '2k']) {
  const { data, info: { width: w, height: h } } = await sharp(`${from}/${res}/01_n.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), ao = Uint8Array.from({ length: w * h }, (_, i) => data[i * 4 + 2]), r = Math.round(w / 128)
  const level = spread(spread(ao, w, h, r, Math.max), w, h, r, Math.min)
  let low = 0
  for (let i = 0; i < ao.length; i++) { low += level[i] < 200; data[i * 4 + 2] = Math.min(255, Math.round((ao[i] / Math.max(level[i], 60)) * 250)) }
  await sharp(data, { raw: { width: w, height: h, channels: 4 } }).webp({ exact: true, nearLossless: true, quality: 40, effort: 3 }).toFile(`${to}/${res}/01_n.tmp`)
  renameSync(`${to}/${res}/01_n.tmp`, `${to}/${res}/01_n.webp`)
  console.log(res, `${((100 * low) / ao.length).toFixed(1)} % of the surface was too dark`)
}
