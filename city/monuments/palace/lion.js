// The seated lion of monuments/imperial/sculpture, set on its feet whichever way up the casting was saved. 1 m high, facing +Z.
import { PI } from '../../kit/geom.js'
import { drawSculpture, sculpture } from '../imperial/sculpture.js'

let turned
export function lion(g, level = 0) {
  if (turned === undefined) {
    // The plinth is the end with the larger flat face.
    const { pos } = sculpture('lion').lods[0], span = [0, 1].map((end) => { let a = 1e9, b = -1e9; for (let i = 0; i < pos.length; i += 3) if (end ? pos[i + 1] > 0.97 : pos[i + 1] < 0.03) { a = Math.min(a, pos[i + 2]); b = Math.max(b, pos[i + 2]) } return b - a })
    turned = span[1] > span[0]
  }
  return g.at(0, 0, 0, PI / 2, () => (turned ? g.at(0, 1, 0, 0, () => drawSculpture(g, 'lion', level), { roll: PI }) : drawSculpture(g, 'lion', level)))
}
