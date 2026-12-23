// Repeated pieces whose farther detail levels reach clearly beyond the nearest one: node tools/levels.mjs
import { ids, open } from './scene.mjs'
const box = (m) => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < m.idx.length; i++) for (let k = 0; k < 3; k++) { const v = m.pos[m.idx[i] * 3 + k]; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v } return b }
let n = 0
for (const id of [...ids(), 'houses', 'ships']) {
  const o = open(id)
  for (const p of o.head.protos) {
    const b = p.lods.map((l) => box(o.mesh(l.mesh)))
    for (let l = 1; l < b.length; l++) {
      const out = Math.max(...[0, 1, 2].map((k) => b[0][k] - b[l][k]), ...[3, 4, 5].map((k) => b[l][k] - b[0][k])), size = Math.max(b[0][3] - b[0][0], b[0][4] - b[0][1], b[0][5] - b[0][2])
      if (out > Math.max(0.35, size * 0.08)) { n++; console.log(id, p.name, 'level', l, 'reaches', out.toFixed(2), 'm further;', 'near', b[0].map((v) => v.toFixed(1)).join(' '), '| far', b[l].map((v) => v.toFixed(1)).join(' ')) }
    }
  }
}
console.log(`${n} levels reach further than the nearest`)
