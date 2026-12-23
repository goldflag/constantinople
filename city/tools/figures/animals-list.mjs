// Everything animals.mjs can build.
import { donkey, horse } from './animals-equid.mjs'
import { ox, goat, sheep, pig, camel } from './animals-farm.mjs'
import { dog, cat } from './animals-dog.mjs'
import { hen, goose, pigeon } from './animals-bird.mjs'
import { farm, farmClips, equidClips, horseClips, dogClips, catClips, henClips, gooseClips, pigeonClips } from './animals-gaits.mjs'
import { gear, cartRigs } from './animals-gear.mjs'
import * as S from './animals-stock.mjs'

export const species = {
  cat, goose, pigeon,
  ox, goat, sheep, pig, camel,
  donkey, mule: () => donkey({ mule: true }), horse: () => horse(), 'horse-grey': () => horse({ grey: true }), dog: () => dog(), 'dog-pied': () => dog({ id: 'dog-pied', pied: true, lop: true }), hen: () => hen(), cock: () => hen({ id: 'cock', cock: true }) }
export const rigs = {
  ...cartRigs,
  goose: () => { const d = goose(); return { sk: d.sk, clips: gooseClips(d) } }, pigeon: () => { const d = pigeon(); return { sk: d.sk, clips: pigeonClips(d) } },
  cat: () => { const d = cat(); return { sk: d.sk, clips: catClips(d) } },
  ...Object.fromEntries(Object.entries({ ox, goat, sheep, pig, camel }).map(([n, make]) => [n, () => { const d = make(); return { sk: d.sk, clips: farmClips(d, farm[n]) } }])),
  mule: () => { const d = donkey({ mule: true }); return { sk: d.sk, clips: equidClips(d, 1.2) } }, horse: () => { const d = horse(); return { sk: d.sk, clips: horseClips(d) } },
  equid: () => { const d = donkey(); return { sk: d.sk, clips: equidClips(d) } }, dog: () => { const d = dog(); return { sk: d.sk, clips: dogClips(d) } }, hen: () => { const d = hen(); return { sk: d.sk, clips: henClips(d) } } }
export { gear }
export const stock = {
  tack: S.tack, sackcloth: S.sackcloth, blanket: S.blanket, wicker: S.wicker, rope: S.rope, cartwood: S.cartwood, bark: S.bark, endgrain: S.endgrain, clay: S.clay, tyre: S.tyre, hay: S.hay,
  'animal-eye': S.eyeSheet, lock: S.locks, coat: S.coatTile, horn: S.horn, feather: S.feather }
