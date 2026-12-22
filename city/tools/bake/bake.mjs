// node tools/bake/bake.mjs [--rays 1024] [--passes 5] <id…>   bakes public/models/<id>.bin into public/models/<id>.light
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { DataUtils, HalfFloatType } from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { materials, M } from '../../kit/materials.js'
import { SUN_COLOR, SUN_DIR, projectSky } from '../../kit/skymath.js'

const root = new URL('../../', import.meta.url), path = (p) => new URL(p, root)
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args.splice(args.indexOf(n), 2)[1] : d)
const rays = +opt('--rays', 1024), passes = +opt('--passes', 5)
const cache = path('node_modules/.cache/bake/').pathname, exe = cache + 'bake', src = path('tools/bake/bake.cpp').pathname
mkdirSync(cache, { recursive: true })
if (!existsSync(exe) || statSync(exe).mtimeMs < statSync(src).mtimeMs) {
  // Under another name first: somebody else may be baking with the old one
  execFileSync('clang++', ['-std=c++17', '-O3', '-ffast-math', '-mcpu=native', '-o', exe + process.pid, src], { stdio: 'inherit' })
  renameSync(exe + process.pid, exe)
}

const json = (p) => (existsSync(path(p)) ? JSON.parse(readFileSync(path(p))) : null)
const sites = json('data/sites.json') ?? [], index = json('public/tex/index.json'), skyInfo = json('public/tex/sky.json')
let image = { width: 4, height: 2, topDown: true, get: (i) => [0.5, 0.65, 0.9, 1][i % 4] }
if (existsSync(path('public/tex/sky.hdr'))) {
  const b = readFileSync(path('public/tex/sky.hdr')), t = new HDRLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
  image = { width: t.width, height: t.height, topDown: true, get: (i) => (t.type === HalfFloatType ? DataUtils.fromHalfFloat(t.data[i]) : t.data[i]) }
}
// Mean linear colour per material: measured from the textures when they exist.
const guess = { brick: [0.3, 0.17, 0.11], ashlar: [0.45, 0.4, 0.32], rubble: [0.35, 0.3, 0.25], plaster: [0.62, 0.57, 0.48], rooftile: [0.33, 0.15, 0.09], lead: [0.25, 0.26, 0.28], marble: [0.68, 0.66, 0.63], proconnesian: [0.6, 0.6, 0.6], verde: [0.08, 0.14, 0.1], porphyry: [0.14, 0.05, 0.06], goldmosaic: [0.55, 0.36, 0.12], marblefloor: [0.5, 0.48, 0.45], timber: [0.08, 0.05, 0.03], bronze: [0.2, 0.14, 0.08] }
const layers = index?.layers ?? index ?? []
const colour = materials.map(({ id, name }) => {
  const l = Array.isArray(layers) ? layers.find((x) => x.id === id || x.name === name) : layers[name]
  const m = l?.albedo ?? l?.meanAlbedo ?? l?.mean ?? l?.meanLinear ?? l?.mean_linear
  return Array.isArray(m) && m.length >= 3 ? m : (guess[name] ?? [0.4, 0.36, 0.3])
})
const lin = (c) => (c / 255) ** 2.2
let work = Promise.resolve()
for (const id of args) {
  const file = readFileSync(path('public/models/' + id + '.bin')), b = file.buffer.slice(file.byteOffset, file.byteOffset + file.length)
  const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), base = 4 + n
  if (!head.volumes.length) { console.log(id + ': no volumes'); continue }
  const site = sites.find((s) => s.id === id) ?? { yaw: 0 }
  // Only geometry near a volume matters for its light.
  const box = head.volumes.reduce((q, v) => [q[0].map((c, k) => Math.min(c, v.min[k] - 60)), q[1].map((c, k) => Math.max(c, v.max[k] + 60))], [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]])
  const out = []
  let tris = 0
  const mesh = (m, t, tint) => {
    const P = new Float32Array(b, base + m.pos, m.n * 3), N = new Int8Array(b, base + m.nor, m.n * 4), C = new Uint8Array(b, base + m.col, m.n * 4)
    const I = m.wide ? new Uint32Array(b, base + m.idx, m.tris * 3) : new Uint16Array(b, base + m.idx, m.tris * 3)
    const data = new Float32Array(m.tris * 13)
    let o = 0
    for (let i = 0; i < I.length; i += 3) {
      const mat = N[I[i] * 4 + 3] & 63
      if (mat === M.flame) continue
      for (let k = 0; k < 3; k++) {
        const j = I[i + k] * 3, x = P[j], y = P[j + 1], z = P[j + 2]
        for (let r = 0; r < 3; r++) data[o++] = t ? t[r * 4] * x + t[r * 4 + 1] * y + t[r * 4 + 2] * z + t[r * 4 + 3] : P[j + r]
      }
      const c = colour[mat], k = I[i] * 4
      for (let r = 0; r < 3; r++) data[o++] = Math.min(0.9, c[r] * lin(C[k + r]) * tint[r])
      data[o++] = mat === M.window ? 0.62 : 0
    }
    out.push(data.subarray(0, o))
    tris += o / 13
  }
  const near = (m) => m.max.every((c, k) => c > box[0][k]) && m.min.every((c, k) => c < box[1][k])
  for (const p of head.parts) if (p.near <= 5 && p.far > 5 && near(p.mesh)) mesh(p.mesh, null, [1, 1, 1])
  for (const p of head.protos) {
    // Mid level of detail is plenty for bounced light.
    const m = p.lods[Math.min(1, p.lods.length - 1)].mesh, src = new Float32Array(b, base + p.instances, p.count * 13)
    for (let k = 0; k < p.count; k++) {
      const t = src.subarray(k * 13, k * 13 + 12), c = src[k * 13 + 12]
      if ([3, 7, 11].some((q, a) => t[q] < box[0][a] || t[q] > box[1][a])) continue
      mesh(m, t, [(c >> 16) & 255, (c >> 8) & 255, c & 255].map(lin))
    }
  }
  // Everything is baked in the model's own frame, so sun and sky are turned the other way.
  const c = Math.cos(-site.yaw), s = Math.sin(-site.yaw)
  const sun = [SUN_DIR[0] * c + SUN_DIR[2] * s, SUN_DIR[1], -SUN_DIR[0] * s + SUN_DIR[2] * c]
  const { small, smallWidth, smallHeight, ground } = projectSky(image, skyInfo?.yaw ?? 0), sky = new Float32Array(small.length)
  for (let j = 0; j < smallHeight; j++)
    for (let i = 0; i < smallWidth; i++) {
      const a = ((i + 0.5) / smallWidth - 0.5) * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a) // local direction → world
      const w = Math.atan2(-x * Math.sin(site.yaw) + z * Math.cos(site.yaw), x * Math.cos(site.yaw) + z * Math.sin(site.yaw))
      const q = Math.min(smallWidth - 1, Math.floor((w / (2 * Math.PI) + 0.5) * smallWidth))
      for (let k = 0; k < 3; k++) sky[(j * smallWidth + i) * 3 + k] = small[(j * smallWidth + q) * 3 + k]
    }
  const vols = head.volumes.map((v) => ({ min: v.min, cell: v.cell, n: v.min.map((m, k) => Math.max(2, Math.ceil((v.max[k] - m) / v.cell) + 1)) }))
  const u32 = (...a) => new Uint8Array(Uint32Array.from(a).buffer), f32 = (a) => new Uint8Array(Float32Array.from(a).buffer)
  const volBytes = vols.map((v) => Buffer.concat([f32([...v.min, v.cell]), new Uint8Array(Int32Array.from(v.n).buffer)]))
  const tmp = tmpdir() + '/bake-' + process.pid + '-' + id
  console.log(`${id}: ${tris} triangles, ${head.lamps.length} lamps, ${vols.map((v) => v.n.join('×')).join(' + ')} probes`)
  writeFileSync(tmp + '.in', Buffer.concat([u32(tris, head.lamps.length, smallWidth, smallHeight, passes, rays), f32([...sun, ...SUN_COLOR, ...ground]), f32(sky), f32(head.lamps.flat()), ...out.map((d) => new Uint8Array(d.buffer, d.byteOffset, d.byteLength)), u32(vols.length), ...volBytes]))
  execFileSync(exe, [tmp + '.in', tmp + '.out'], { stdio: 'inherit' })
  let at = 0
  for (const v of vols) { const n = v.n[0] * v.n[1] * v.n[2]; v.offset = at; v.outside = at + n * 24; at += n * 24 + Math.ceil(n / 4) * 4 }
  // Behind the volumes: small panoramas for reflections, u32 count, count × (x, y, z, volume) as Float32, then half floats r g b distance
  let h = Buffer.from(JSON.stringify({ volumes: vols, mirrors: { offset: at, width: 64, height: 32 } }))
  h = Buffer.concat([h, Buffer.alloc((4 - (h.length % 4)) % 4, 32)])
  writeFileSync(path('public/models/' + id + '.light.tmp'), Buffer.concat([u32(h.length), h, readFileSync(tmp + '.out')]))
  renameSync(path('public/models/' + id + '.light.tmp'), path('public/models/' + id + '.light'))
}
