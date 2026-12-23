// Writes public/models/figures/rig-human.bin and rig-child.bin from the skeletons of people_rigs.py.   node people-rig.mjs <folder with rig-*.json> [--only walk,stand] [--out dir]
import fs from 'node:fs'
import { packRig } from '../../kit/figure.js'
import { Rig, build, CLIPS } from './people-clips.mjs'
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args.splice(args.indexOf(n), 2)[1] : d), only = opt('--only')?.split(','), out = opt('--out', new URL('../../public/models/figures', import.meta.url).pathname), which = opt('--rig', 'human,child').split(',')
export const CHILD = ['walk', 'stand', 'stand-2', 'talk', 'listen', 'sit-bench', 'sit-ground', 'run-child', 'play-child', 'look-up']
for (const name of which) {
  const rig = new Rig(JSON.parse(fs.readFileSync(`${args[0]}/rig-${name}.json`))), names = Object.keys(CLIPS).filter((c) => (only ? only.includes(c) : true) && (name === 'child' ? CHILD.includes(c) : true))
  const clips = build(rig, names), bin = packRig({ name, owner: 'people', bones: rig.bones, clips, tall: rig.data.tall })
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(`${out}/rig-${name}.bin`, bin)
  console.log(`rig-${name}.bin ${(bin.length / 1e6).toFixed(2)} MB, ${clips.length} clips`)
}
