// Builds the animals, their loads and the carts.
//   node tools/figures/animals.mjs [id or rig …] [--draft] [--no-tex] [--jobs 6]     without names: everything
//   node tools/figures/animals.mjs --index                                          only rewrites index-animals.json
// Writes public/models/figures/rig-<rig>.bin, <id>.bin, index-animals.json and public/tex/figures/32–63.
import { writeFileSync, readFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { packRig, unpack } from '../../kit/figure.js'
import { figureMaterials, F } from '../../kit/figures/materials.js'
import { makeBody, writeMesh, OUT, Geo, FAR } from './animals-body.mjs'
import { save, TEX } from './animals-paint.mjs'
import { species, rigs, gear, stock } from './animals-list.mjs'

const args = process.argv.slice(2), flag = (n) => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1) }, opt = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args.splice(i, 2)[1] }
const draft = flag('--draft'), noTex = flag('--no-tex'), indexOnly = flag('--index'), child = flag('--child'), jobs = +opt('--jobs', 7)
mkdirSync(OUT, { recursive: true })

async function one(name) {
  if (name.startsWith('rig-')) {
    const id = name.slice(4), { sk, clips, ...more } = rigs[id]()
    const data = packRig({ name: id, bones: sk.list, clips: clips.map(({ fn, ...c }) => c), ...more })
    writeFileSync(OUT + name + '.bin', data)
    console.log(`${name}: ${sk.list.length} bones, ${clips.map((c) => `${c.name} ${c.frames}`).join(', ')}, ${(data.length / 1e3).toFixed(0)} kB`)
  } else if (species[name]) {
    const def = species[name](), r = makeBody({ ...def, material: F[def.material] }, def.sk, { texture: !noTex && !def.sharesCoat, draft })
    const h = writeMesh({ ...def, skinName: def.material }, r.lods), t = r.tex ? await save(F[def.material], r.tex) : [0, 0]
    console.log(`${name}: ${h.tris.join(' / ')} triangles, ${(h.bytes / 1e3).toFixed(0)} kB, coat ${t.map((b) => (b / 1e3).toFixed(0)).join(' + ')} kB`)
  } else if (gear[name]) {
    const def = gear[name](), lods = [0, 1, 2, 3].map((l) => { const g = new Geo(def.sk.index); def.build(g, l); if (def.grow) g.pos = g.pos.map((v) => v * def.grow); return { ...g, far: FAR[l] } }).filter((l) => l.idx.length)
    const h = writeMesh({ kind: 'load', ...def }, lods)
    console.log(`${name}: ${h.tris.join(' / ')} triangles, ${(h.bytes / 1e3).toFixed(0)} kB`)
  } else if (stock[name]) console.log(`texture ${name}: ${(await stock[name](F[name])).map((b) => (b / 1e3).toFixed(0)).join(' + ')} kB`)
  else throw new Error('Unknown: ' + name)
}
function index() {
  const read = (f) => { const b = readFileSync(OUT + f); return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)).head }
  const meshes = [...Object.keys(species), ...Object.keys(gear)].filter((n) => existsSync(OUT + n + '.bin')).map((n) => { const { format, type, lods, ...h } = read(n + '.bin'); return { ...h, lods: lods.map((l) => ({ far: l.far, tris: l.mesh.tris })) } })
  const list = Object.keys(rigs).filter((n) => existsSync(OUT + `rig-${n}.bin`))
  const clips = Object.fromEntries(list.map((n) => [n, read(`rig-${n}.bin`).clips.map(({ at, ...c }) => c)]))
  writeFileSync(OUT + 'index-animals.json', JSON.stringify({ rigs: list, clips, meshes }, null, 1))
  console.log(`index-animals.json: ${list.length} rigs, ${meshes.length} meshes`)
}
const everything = [...Object.keys(rigs).map((r) => 'rig-' + r), ...Object.keys(species), ...Object.keys(gear), ...Object.keys(stock)]
const todo = args.length ? [...new Set(args.flatMap((a) => { const l = everything.filter((n) => n === a || n === 'rig-' + a); if (!l.length) throw new Error('Unknown: ' + a); return l }))] : everything
if (child) await one(args[0])
else if (!indexOnly) {
  const run = () => new Promise((ok) => {
    const n = todo.shift()
    if (!n) return ok()
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), n, '--child', ...(draft ? ['--draft'] : []), ...(noTex ? ['--no-tex'] : [])], { stdio: ['ignore', 'inherit', 'inherit'] })
    p.on('exit', (c) => { if (c) { console.log(`${n} failed`); process.exitCode = 1 } ok(run()) })
  })
  await Promise.all(Array.from({ length: jobs }, run))
}
if (!child) index()
