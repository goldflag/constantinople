// Reading the shared data.
import { readFileSync } from 'node:fs'
import { heightAt, load } from './ground.js'
import { Run } from './path.js'

const root = new URL('../../', import.meta.url)
const once = (fn) => { let v; return () => (v ??= fn()) }
export const geo = once(() => JSON.parse(readFileSync(new URL('data/geo.json', root))))
export const wallRun = once(() => load(JSON.parse(readFileSync(new URL('data/wall-levels.json', root)))))
export const field = once(() => {
  const b = readFileSync(new URL('public/data/height.bin', root))
  return { ...JSON.parse(readFileSync(new URL('public/data/height.json', root))), h: new Float32Array(b.buffer, b.byteOffset, b.length / 4) }
})
export const ground = once(() => heightAt(field()))
/** Heading for stops: 0 = north, clockwise, looking from a to b. */
export const heading = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1]))
/** A Run along a sea wall; the source lines have the sea on their right, so they are walked backwards. */
export const seaRun = (line, o = {}) => new Run(line, { reverse: true, ...o })
