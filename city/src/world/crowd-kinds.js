// Who does what where: shared by the tools that lay out the life of the city (tools/life) and by the runtime.

/** People and animals that stay in one place. Order = number in life.bin, so only add at the end. who: role or animal → weight; clips: what they do, first = most often; must: only figures that know this clip. bare: nobody in a sun hat, these also stand in churches. */
export const STAND = [
  { name: 'seller', who: { seller: 1 }, clips: ['stand', 'sell', 'call', 'haggle', 'stand-2', 'listen'] },
  { name: 'customer', who: { woman: 4, man: 3, 'woman-poor': 2, 'man-poor': 2, 'old-woman': 1, 'woman-rich': 1, 'man-rich': 1, 'old-man': 1, monk: 0.4, sailor: 0.4 }, clips: ['haggle', 'listen', 'stand', 'stand-2', 'talk'], carry: { 'basket-arm': 0.4 } },
  { name: 'talk', who: { man: 4, woman: 3, 'man-poor': 3, 'woman-poor': 2, 'man-rich': 1, 'woman-rich': 0.7, 'old-man': 1.2, 'old-woman': 0.8, craftsman: 1, monk: 0.5, official: 0.4 }, clips: ['listen', 'talk', 'talk-2', 'stand-2', 'stand'] },
  { name: 'idle', who: { man: 4, 'man-poor': 3, woman: 2, 'old-man': 1, porter: 1, craftsman: 1, farmer: 0.5 }, clips: ['stand', 'stand-2', 'look-up'] },
  { name: 'bench', who: { 'old-man': 3, 'old-woman': 2, man: 3, woman: 2, 'man-poor': 2, monk: 0.5 }, clips: ['sit-bench'] },
  { name: 'ground', who: { 'man-poor': 3, porter: 2, 'old-man': 1, sailor: 1, farmer: 1 }, clips: ['sit-ground'] },
  { name: 'beggar', who: { beggar: 1 }, clips: ['beg', 'sit-ground'] },
  { name: 'guard', who: { 'guard-varangian': 1 }, clips: ['guard'], carry: { 'axe-long': 0.7, 'spear-shield': 1 } },
  { name: 'soldier', who: { soldier: 1 }, clips: ['guard'], carry: { 'spear-shield': 1 } },
  { name: 'monk', who: { monk: 1 }, clips: ['stand', 'talk', 'listen', 'pray', 'stand-2'] },
  { name: 'nun', who: { nun: 1 }, clips: ['stand', 'talk', 'listen', 'pray'] },
  { name: 'devout', bare: true, who: { woman: 4, man: 3, 'old-woman': 3, 'old-man': 2, 'woman-rich': 1, 'man-rich': 1, monk: 1, nun: 0.6 }, clips: ['pray', 'stand', 'cross-self', 'kneel', 'stand-2'] },
  { name: 'visitor', bare: true, who: { man: 3, woman: 3, 'man-rich': 2, 'woman-rich': 1.5, monk: 1, official: 1, soldier: 0.3 }, clips: ['look-up', 'stand', 'stand-2', 'talk'] },
  { name: 'priest', who: { priest: 1 }, clips: ['stand', 'pray', 'kneel'], must: 'pray' },
  { name: 'sweeper', who: { woman: 1, 'woman-poor': 2, 'man-poor': 1, monk: 0.3 }, clips: ['sweep'], carry: { broom: 1 } },
  { name: 'smith', who: { craftsman: 1 }, clips: ['hammer'], carry: { hammer: 1 } },
  { name: 'water', who: { woman: 3, 'woman-poor': 3, 'water-carrier': 1 }, clips: ['draw-water'], carry: { bucket: 1 } },
  { name: 'fetcher', who: { woman: 3, 'woman-poor': 3 }, clips: ['stand', 'talk', 'listen', 'stand-2'], carry: { 'jug-hand': 0.6 } },
  { name: 'play', who: { 'child-boy': 1, 'child-girl': 1 }, clips: ['play-child', 'stand', 'play-child'] },
  { name: 'sailor', who: { sailor: 3, porter: 2 }, clips: ['stand', 'talk', 'stand-2', 'listen'] },
  { name: 'reader', who: { monk: 1 }, clips: ['read', 'stand'], must: 'read', carry: { 'book-open': 1, book: 1 } },
  { name: 'official', who: { official: 1 }, clips: ['talk', 'stand', 'listen'] },
  { name: 'mat', who: { 'woman-poor': 2, 'old-woman': 1, farmer: 2 }, clips: ['sit-ground'] },
  // animals
  { name: 'donkey', beast: { donkey: 4, mule: 1.5 }, clips: ['stand', 'graze'], load: 0.6 },
  { name: 'horse', beast: { horse: 1 }, clips: ['stand'], saddle: 1 },
  { name: 'ox', beast: { ox: 1 }, clips: ['stand', 'graze'] },
  { name: 'dog', beast: { dog: 1 }, clips: ['lie', 'sit', 'sniff', 'stand'] },
  { name: 'cat', beast: { cat: 1 }, clips: ['sit', 'lie', 'stand'] },
  { name: 'hen', beast: { hen: 6, cock: 1 }, clips: ['peck', 'stand', 'peck'] },
  { name: 'goose', beast: { goose: 1 }, clips: ['stand', 'peck'] },
  { name: 'goat', beast: { goat: 1, sheep: 1.4 }, clips: ['stand', 'graze'] },
  { name: 'pig', beast: { pig: 1 }, clips: ['stand', 'sniff', 'graze', 'lie'] },
  { name: 'camel', beast: { camel: 1 }, clips: ['stand', 'lie'], load: 0.5 },
]
export const stand = (name) => { const i = STAND.findIndex((s) => s.name === name); if (i < 0) throw new Error('No such kind: ' + name); return i }

const town = { man: 5, 'man-poor': 4, woman: 4, 'woman-poor': 3, 'old-man': 1.4, 'old-woman': 1.2, 'man-rich': 1.2, 'woman-rich': 0.8, craftsman: 1.6, porter: 1.6, 'water-carrier': 0.7, monk: 0.8, priest: 0.25, soldier: 0.4, official: 0.6, 'child-boy': 0.7, 'child-girl': 0.5, sailor: 0.3, farmer: 0.5, seller: 0.5 }
/**
 * People on the move. Order = number in life.bin. who: roles of single walkers; units: share of what goes along together:
 * pair = two side by side, group = three or four together, family = adult with child, donkey = man leading a loaded animal, rider, handcart = pushed by a porter, cart = ox cart with its driver, flock = animals driven by a herd.
 * Units with animals only go on routes with room (wide). quiet: slow, no carrying.
 */
export const WALK = [
  { name: 'street', who: town, units: { pair: 0.17, group: 0.07, family: 0.05 } },
  { name: 'traffic', who: { man: 2, porter: 3, 'man-poor': 2, farmer: 1 }, units: { donkey: 0.34, rider: 0.2, handcart: 0.08, pair: 0.05 }, wide: true },
  { name: 'carts', who: { porter: 1 }, units: { cart: 1 }, wide: true },
  { name: 'lane', who: { ...town, 'man-rich': 0.4, 'woman-rich': 0.3, official: 0.15, 'child-boy': 1.2, 'child-girl': 1 }, units: { pair: 0.12, family: 0.07 } },
  { name: 'lane-animals', who: { 'man-poor': 1, 'water-carrier': 1, porter: 1 }, units: { donkey: 0.75 }, wide: true },
  { name: 'market', who: { woman: 4, 'woman-poor': 3, man: 4, 'man-poor': 3, farmer: 2, porter: 2, 'old-woman': 1, 'man-rich': 0.6, monk: 0.5, 'child-boy': 0.5, seller: 1 }, units: { pair: 0.14, group: 0.06, family: 0.05 } },
  { name: 'wharf', who: { porter: 6, sailor: 5, 'man-poor': 3, man: 2, 'man-rich': 0.8, official: 0.5, woman: 0.6, seller: 0.6 }, units: { pair: 0.12 } },
  { name: 'porters', who: { porter: 1 }, units: {}, laden: true },
  { name: 'church', bare: true, who: { monk: 2, priest: 1.4, woman: 2, man: 2, 'old-woman': 1.2, 'old-man': 1, 'woman-rich': 0.6, 'man-rich': 0.6, nun: 0.4 }, units: { pair: 0.1 }, quiet: true },
  { name: 'monastery', bare: true, who: { monk: 5, 'man-poor': 0.4, priest: 0.4 }, units: { pair: 0.12 }, quiet: true },
  { name: 'palace', who: { official: 5, 'guard-varangian': 2, 'man-rich': 1, priest: 0.3, soldier: 0.8, monk: 0.2 }, units: { pair: 0.3 }, quiet: true },
  { name: 'gate', who: { farmer: 4, 'man-poor': 3, porter: 2, man: 2, 'woman-poor': 2, soldier: 0.6, monk: 0.4 }, units: { donkey: 0.22, rider: 0.08, pair: 0.1 }, wide: true },
  { name: 'patrol', who: { soldier: 1 }, units: { pair: 0.8 } },
  { name: 'flock', who: { farmer: 1 }, units: { flock: 1 }, wide: true },
  { name: 'kids', who: { 'child-boy': 1.2, 'child-girl': 1 }, units: {}, run: true },
  { name: 'dogs', who: {}, units: { dog: 1 } },
  { name: 'country', who: { farmer: 4, 'man-poor': 2, 'woman-poor': 1.5 }, units: { pair: 0.1 } },
]
export const walk = (name) => { const i = WALK.findIndex((s) => s.name === name); if (i < 0) throw new Error('No such kind: ' + name); return i }

export function random(seed) {
  let a = (seed * 2654435761) >>> 0
  const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  f.pick = (a) => a[Math.floor(f() * a.length) % a.length]
  f.range = (a, b) => a + (b - a) * f()
  f.weighted = (w) => { const k = Object.keys(w); let s = 0; for (const q of k) s += w[q]; s *= f(); for (const q of k) if ((s -= w[q]) <= 0) return q; return k[0] }
  return f
}
/** Bytes per point of a route in life.bin: from the point before in cm (x, z) and mm (y), room to the left and right in cm, cross slope in 1/200. */
export const POINT = 10, SPOT = 8
