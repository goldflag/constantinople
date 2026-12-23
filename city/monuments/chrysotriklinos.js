// The lower palace of the emperors: the throne room (palace/chrysotriklinos.js) and the halls, terrace and gardens round it (palace/lower.js).
import { pools } from './palace/garden.js'
import { Local, reach } from './palace/lib.js'
import { chrysotriklinos } from './palace/chrysotriklinos.js'
import { lowerPalace } from './palace/lower.js'
import { weld } from './palace/weld.js'
export default function build(m) {
  const L = new Local(m, 'ct')
  chrysotriklinos(L, { doors: [0, 3] })
  lowerPalace(L)
  reach(m, /col|porch|atrium|railing|niche/, 1000)
  pools(m)
  weld(m)
}
