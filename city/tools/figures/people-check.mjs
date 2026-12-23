// Checks the finished files of the people:  node tools/figures/people-check.mjs [id …] [--dir folder] [--all]     (--all prints every clip, not only the bad ones)
// For every figure: triangle budgets, bones, sound weights. For every figure and clip it can play: the lowest point of the feet in every frame (within 1.5 cm of the ground
// wherever the figure stands or walks), and legs that come through a skirt: points of legs and feet with nothing outside them although, at the same
// height, cloth that faces the same way lies less than 9 cm behind them (so feet that look out below a hem do not count).
import { readFileSync } from 'node:fs'
import { unpack } from '../../kit/figure.js'
const args = process.argv.slice(2), all = args.includes('--all'), di = args.indexOf('--dir'), DIR = di < 0 ? new URL('../../public/models/figures', import.meta.url).pathname : args.splice(di, 2)[1], only = args.filter((a) => !a.startsWith('--'))
const load = (f) => { const b = readFileSync(`${DIR}/${f}.bin`); return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }, index = JSON.parse(readFileSync(`${DIR}/index-people.json`)), rigs = new Map(index.rigs.map((r) => [r, load('rig-' + r)])), BUDGET = [9000, 2500, 600, 120]
const FREE = new Set(['sit-ground', 'beg', 'kneel', 'ride', 'row', 'play-child']) // feet not flat on the ground
const { min, max, hypot, abs } = Math; let bad = 0, clips = 0, worst = { low: 0, high: 0, leg: 0 }
const say = (wrong, text) => { if (wrong) bad++; if (wrong || all) console.log((wrong ? "BAD  " : "     ") + text) }
const hit = (o, d, a, b, c) => { // distance along a ray to a triangle, or 1e9
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], q = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (abs(q) < 1e-12) return 1e9
  const t = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], u = (t[0] * p[0] + t[1] * p[1] + t[2] * p[2]) / q; if (u < 0 || u > 1) return 1e9
  const r = [t[1] * e1[2] - t[2] * e1[1], t[2] * e1[0] - t[0] * e1[2], t[0] * e1[1] - t[1] * e1[0]], v = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / q; if (v < 0 || u + v > 1) return 1e9
  const s = (e2[0] * r[0] + e2[1] * r[1] + e2[2] * r[2]) / q; return s > 0 ? s : 1e9
}
for (const m of index.meshes) {
  if (only.length && !only.includes(m.id)) continue
  const f = load(m.id), { head } = f, rig = rigs.get(head.rig), bones = rig.head.bones.map((b) => b.name), B = bones.length, L = head.lods[0].mesh
  head.lods.forEach((l, i) => say(l.mesh.tris > BUDGET[i], `${m.id}: ${l.mesh.tris} triangles up to ${l.far} m (allowed ${BUDGET[i]})`)); say(B > 48, `${m.id}: ${B} bones`)
  for (const c of head.clips ?? []) say(!rig.head.clips.some((q) => q.name === c), `${m.id}: names a clip that is not in the rig: ${c}`)
  if (head.kind !== 'person') continue
  const pos = f.array(Float32Array, L.pos, L.n * 3), nor = f.array(Int8Array, L.nor, L.n * 4), bone = f.array(Uint8Array, L.bone, L.n * 4), w = f.array(Uint8Array, L.weight, L.n * 4), idx = f.array(L.wide ? Uint32Array : Uint16Array, L.idx, L.tris * 3)
  const share = (v, re) => { let s = 0; for (let k = 0; k < 4; k++) if (re.test(bones[bone[v * 4 + k]])) s += w[v * 4 + k]; return s / 255 }, foot = [], leg = [], cloth = [], used = new Set()
  for (let v = 0; v < L.n; v++) { if (share(v, /^(foot|toes)/) > 0.5) { foot.push(v); if (v % 3 === 0) leg.push(v) } else if (share(v, /^(thigh|shin)/) > 0.6 && v % 3 === 0) leg.push(v) }
  for (let t = 0; t < L.tris; t++) if (share(idx[t * 3], /^(skirt|hips)/) > 0.5) cloth.push(t)
  for (const v of [...foot, ...leg]) used.add(v); for (const t of cloth) for (let k = 0; k < 3; k++) used.add(idx[t * 3 + k])
  const P = new Float32Array(L.n * 3), N = new Float32Array(L.n * 3), list = [...used]
  for (const c of rig.head.clips) {
    if (head.clips && !head.clips.includes(c.name)) continue
    clips++
    const M = rig.array(Float32Array, c.at, c.frames * B * 12); let lo = 1e9, hi = -1e9, through = 0, deep = 0, when = 0; const step = max(1, Math.floor(c.frames / 5))
    for (let q = 0; q < c.frames; q++) {
      const legs = q % step === 0, pts = legs ? list : foot; let low = 1e9
      for (const v of pts) {
        let x = 0, y = 0, z = 0, a = 0, b = 0, d = 0
        for (let k = 0; k < 4; k++) { const g = w[v * 4 + k] / 255; if (!g) continue; const o = (q * B + bone[v * 4 + k]) * 12, X = pos[v * 3], Y = pos[v * 3 + 1], Z = pos[v * 3 + 2], i = nor[v * 4], j = nor[v * 4 + 1], l = nor[v * 4 + 2]; x += g * (M[o] * X + M[o + 1] * Y + M[o + 2] * Z + M[o + 3]); y += g * (M[o + 4] * X + M[o + 5] * Y + M[o + 6] * Z + M[o + 7]); z += g * (M[o + 8] * X + M[o + 9] * Y + M[o + 10] * Z + M[o + 11]); if (legs) { a += g * (M[o] * i + M[o + 1] * j + M[o + 2] * l); b += g * (M[o + 4] * i + M[o + 5] * j + M[o + 6] * l); d += g * (M[o + 8] * i + M[o + 9] * j + M[o + 10] * l) } }
        P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; if (legs) { const l = hypot(a, b, d) || 1; N[v * 3] = a / l; N[v * 3 + 1] = b / l; N[v * 3 + 2] = d / l }
      }
      for (const v of foot) low = min(low, P[v * 3 + 1]); lo = min(lo, low); hi = max(hi, low)
      if (!legs || !cloth.length) continue
      let n = 0
      for (const v of leg) {
        const o = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], q0 = hypot(N[v * 3], N[v * 3 + 2]); if (q0 < 0.4) continue; const d = [N[v * 3] / q0, 0, N[v * 3 + 2] / q0], e = [-d[0], 0, -d[2]]; let out = 1e9, inn = 1e9
        for (const t of cloth) { const i = idx[t * 3] * 3; if (abs(P[i] - o[0]) > 0.35 || abs(P[i + 1] - o[1]) > 0.35 || abs(P[i + 2] - o[2]) > 0.35) continue; const [a, b, g] = [0, 1, 2].map((k) => { const j = idx[t * 3 + k] * 3; return [P[j], P[j + 1], P[j + 2]] }); out = min(out, hit(o, d, a, b, g)); if (out < 0.4) break; const h = hit(o, e, a, b, g); if (h < inn) { const u = b.map((x, k) => x - a[k]), s = g.map((x, k) => x - a[k]); if ((u[1] * s[2] - u[2] * s[1]) * d[0] + (u[2] * s[0] - u[0] * s[2]) * d[1] + (u[0] * s[1] - u[1] * s[0]) * d[2] > 0) inn = h } }
        if (out > 0.4 && inn < 0.09) { n++; if (inn > deep) { deep = inn; when = q } }
      }
      through = max(through, n / max(1, leg.length))
    }
    const stands = !FREE.has(c.name), wrong = stands && (lo < -0.015 || (hi > 0.015 && c.name !== 'run-child')), poke = deep > 0.012 && through > 0.02
    if (stands) { worst.low = min(worst.low, lo); worst.high = max(worst.high, hi) } worst.leg = max(worst.leg, deep)
    say(wrong || poke, `${m.id.padEnd(12)} ${c.name.padEnd(20)} lowest foot point ${(lo * 1000).toFixed(0)}…${(hi * 1000).toFixed(0)} mm${stands ? '' : ' (free)'}   legs through cloth: ${(through * 100).toFixed(1)} % of their points, ${(deep * 1000).toFixed(0)} mm deep (frame ${when})`)
  }
}
console.log(`${index.meshes.length} meshes, ${clips} figure clips, ${bad} bad.  Feet ${(worst.low * 1000).toFixed(1)}…${(worst.high * 1000).toFixed(1)} mm, deepest leg ${(worst.leg * 1000).toFixed(0)} mm`)
