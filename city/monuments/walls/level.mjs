// Levels the ground at the inner foot of the land walls in a finished height.bin, without running the whole geography again
// (tools/geo runs shape() in ground.js, which now does the same). node monuments/walls/level.mjs [output, default public/data/height.bin]
import { writeFileSync } from 'node:fs'
import { levelFoot } from './ground.js'
import { field, geo, wallRun } from './place.js'
const f = field(), n = levelFoot(wallRun(), f, geo().rivers ?? [])
writeFileSync(process.argv[2] ?? new URL('../../public/data/height.bin', import.meta.url), Buffer.from(f.h.buffer, f.h.byteOffset, f.h.byteLength))
console.log(n, 'grid nodes levelled')
