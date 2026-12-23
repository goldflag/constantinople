// Checks the finished files of the animals:  node tools/figures/animals-check.mjs [mesh …] [--all]     (--all prints every clip, not only the bad ones)
// For every animal and clip: lowest point of the body in every frame, how far feet slide while they are on the ground, joints that come apart;
// for the meshes: open edges of the skin, triangle budgets. Loads and carts: budgets and the lowest point in every clip.
import { readFileSync } from 'node:fs'
import { unpack } from '../../kit/figure.js'
import { figureMaterials } from '../../kit/figures/materials.js'
import { OUT } from './animals-body.mjs'

const all = process.argv.includes('--all'), only = process.argv.slice(2).filter((a) => !a.startsWith('--')), index = JSON.parse(readFileSync(OUT + 'index-animals.json')), BUDGET = [9000, 2500, 600, 120]
const load = (f) => { const b = readFileSync(OUT + f); return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }, rigs = new Map(index.rigs.map((r) => [r, load(`rig-${r}.bin`)]))
let bad = 0, clipsSeen = 0
const say = (wrong, text) => { if (wrong) bad++; if (wrong || all) console.log((wrong ? 'BAD  ' : '     ') + text) }
const HOOF = /^(foot|toes)/, QUIET = /^(lie|sit|fly)/
for (const m of index.meshes) {
  if (only.length && !only.includes(m.id)) continue
  const f = load(m.id + '.bin'), { head } = f, rig = rigs.get(head.rig), B = rig.head.bones.length, L = head.lods[0].mesh, beast = head.kind === 'animal'
  head.lods.forEach((l, i) => say(l.mesh.tris > BUDGET[i], `${m.id}: ${l.mesh.tris} triangles up to ${l.far} m`))
  say(B > 32, `${m.id}: ${B} bones`)
  const pos = f.array(Float32Array, L.pos, L.n * 3), nor = f.array(Int8Array, L.nor, L.n * 4), bone = f.array(Uint8Array, L.bone, L.n * 4), w = f.array(Uint8Array, L.weight, L.n * 4), idx = f.array(L.wide ? Uint32Array : Uint16Array, L.idx, L.tris * 3)
  if (beast) { // open edges of the skin
    const key = new Map(), id = new Int32Array(L.n), mats = figureMaterials, skin = (v) => mats[nor[v * 4 + 3]]?.name === head.skin
    for (let i = 0; i < L.n; i++) { const k = [0, 1, 2].map((q) => Math.round(pos[i * 3 + q] * 2e5)).join(); key.has(k) || key.set(k, key.size); id[i] = key.get(k) }
    const e = new Map()
    for (let t = 0; t < L.tris; t++) { if (!skin(idx[t * 3])) continue; const v = [0, 1, 2].map((q) => id[idx[t * 3 + q]]); if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; for (let q = 0; q < 3; q++) { const a = v[q], b = v[(q + 1) % 3], k = a < b ? a * 1e6 + b : b * 1e6 + a; e.set(k, (e.get(k) ?? 0) + (a < b ? 1 : -1)) } }
    let open = 0
    for (const c of e.values()) if (c) open++
    say(open > 0, `${m.id}: ${open} open edges in the skin`)
  }
  for (const c of rig.head.clips) {
    if (head.clips && !head.clips.includes(c.name)) continue
    clipsSeen++
    const M = rig.array(Float32Array, c.at, c.frames * B * 12), names = rig.head.bones.map((b) => b.name), low = { y: 1e9 }, high = { y: -1e9 }, held = new Map(), step = c.speed / c.fps
    let slide = 0, slideAt = '', gap = 0, gapAt = ''
    for (let q = 0; q < c.frames; q++) {
      const at = q * B * 12, put = (b, x, y, z, r) => { const o = at + b * 12; return M[o + r * 4] * x + M[o + r * 4 + 1] * y + M[o + r * 4 + 2] * z + M[o + r * 4 + 3] }
      rig.head.bones.forEach((b, i) => { if (b.parent < 0) return; const d = Math.hypot(...[0, 1, 2].map((r) => put(i, ...b.head, r) - put(b.parent, ...b.head, r))); if (d > gap) { gap = d; gapAt = `${b.name} frame ${q}` } })
      let least = 1e9, who = 0
      for (let v = 0; v < L.n; v++) {
        let p = [0, 0, 0], top = 0
        for (let k = 0; k < 4; k++) { const a = w[v * 4 + k] / 255; if (!a) continue; if (w[v * 4 + k] > w[v * 4 + top]) top = k; for (let r = 0; r < 3; r++) p[r] += a * put(bone[v * 4 + k], pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], r) }
        if (/^(lie|sit|fly|graze)/.test(c.name) && figureMaterials[nor[v * 4 + 3]]?.name === 'lock') continue // hair may sink into the ground
        if (p[1] < least) { least = p[1]; who = bone[v * 4 + top] }
        if (!beast || QUIET.test(c.name) || !HOOF.test(names[bone[v * 4 + top]])) continue
        // a point of the sole that is on the ground has to stay where it is while the ground passes below the animal
        const down = p[1] < 0.004
        if (!down) { held.delete(v); continue }
        const z = p[2] - q * step, h = held.get(v)
        if (!h) held.set(v, [p[0], z]); else { const d = Math.hypot(p[0] - h[0], z - h[1]); if (d > slide) { slide = d; slideAt = `${names[bone[v * 4 + top]]} frame ${q}` } }
      }
      if (least < low.y) Object.assign(low, { y: least, q, who: names[who] })
      if (least > high.y) Object.assign(high, { y: least, q })
    }
    const mm = (v) => (v * 1000).toFixed(1), limit = QUIET.test(c.name) ? 0.03 : 0.015
    say((c.name === 'fly' ? false : beast ? low.y < -limit || (c.name !== 'fly' && high.y > 0.015) : low.y < -0.02) || slide > 0.02 || gap > 0.002, `${m.id}/${c.name}: lowest ${mm(low.y)} mm (${low.who}, frame ${low.q}) … ${mm(high.y)} mm, slide ${mm(slide)} mm ${slideAt}, joints ${mm(gap)} mm ${gap > 0.002 ? gapAt : ''}`)
  }
}
console.log(`${only.length || index.meshes.length} meshes, ${clipsSeen} clips checked, ${bad} faults`)
process.exitCode = bad ? 1 : 0
