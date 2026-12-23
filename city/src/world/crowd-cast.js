// Gives every inhabitant a body, clothes and colours: meshes, size, dyes. Deterministic: the same seed gives the same person. No three.js here, tools/life uses it too.
import { DYE } from '../../kit/figure.js'
import { random } from './crowd-kinds.js'

/** Who stands in while the right mesh is missing. */
const INSTEAD = {
  'man-poor': 'man', 'man-rich': 'man', official: 'man-rich', 'woman-poor': 'woman', 'woman-rich': 'woman', 'old-man': 'man', 'old-woman': 'woman', 'child-boy': 'man', 'child-girl': 'woman', monk: 'man', nun: 'woman',
  priest: 'monk', soldier: 'man', 'guard-varangian': 'soldier', porter: 'man-poor', 'water-carrier': 'porter', seller: 'man', craftsman: 'man', beggar: 'man-poor', sailor: 'man-poor', farmer: 'man-poor',
  mule: 'donkey', horse: 'mule', sheep: 'goat', cock: 'hen', goose: 'hen',
}
/** Tint of the painted skins, from indoors to tanned by a life outdoors; a few came from the south of the empire and beyond. */
const SKIN = ['#fff3e8', '#f8e9db', '#f1e0d0', '#e8d5c3', '#ddc8b5'], TANNED = ['#efdccb', '#e3cebb', '#d6bfaa', '#c8b09b', '#bba48f'], DARK = ['#9a8374', '#84705f'], HAIR = ['#3a2a1e', '#2a201a', '#4a3524', '#1e1815', '#5c4630', '#332822'], GREY = ['#a8a29a', '#c9c4bc', '#8c857c', '#e4e0d8']
/**
 * What clothes are coloured with. Most wool was worn as the sheep had it, linen as it was bleached; madder, weld, woad and walnut gave the cheap colours, which sun and washing soon dulled.
 * Deep, even colours cost many baths of dye. Purple was the emperor's. Shares are an estimate; the painted books show the rich more often than the poor.
 */
const RAW = ['#b3a58b', '#c9bfa8', '#96866e', '#7b6b57', '#5b4c3f', '#8a8378', '#6a645c', '#a4967e', '#8d7a62'], CHEAP = ['#8d5545', '#98614e', '#764638', '#a3875a', '#ad9668', '#6d5642', '#71808b', '#5a6a78', '#87939b', '#757a5e', '#616a52', '#9a7255'],
  GOOD = ['#7c3c32', '#43576b', '#526045', '#9c7b42', '#6a4844', '#86673f', '#c8bca0', '#4b3a30'], DEAR = ['#852c27', '#29425e', '#33564a', '#a88436', '#6d2f36', '#d6cbb4', '#8f4630'], BLACK = ['#3a3531', '#2f2b28', '#463d35', '#3d3937', '#50463b', '#33302f'], VEIL = ['#c9bfa8', '#b3a58b', '#8d5545', '#98614e', '#764638', '#a3875a', '#71808b', '#5a6a78', '#757a5e', '#6d5642', '#5b4c3f'], LINEN = ['#dccfb4', '#cdbfa2', '#c6b89d', '#e3d8c2', '#b5a588']
const mixed = (...parts) => (rnd) => { let p = rnd(); for (const [share, list] of parts) if ((p -= share) < 0) return rnd.pick(list); return rnd.pick(parts[0][1]) }
const POOR = { main: mixed([0.8, RAW], [0.2, CHEAP]), cloak: mixed([0.85, RAW], [0.15, CHEAP]), second: mixed([0.85, RAW], [0.15, CHEAP]) }, PLAIN = { main: mixed([0.44, RAW], [0.43, CHEAP], [0.13, GOOD]), cloak: mixed([0.5, RAW], [0.36, CHEAP], [0.14, GOOD]), second: mixed([0.5, RAW], [0.3, LINEN], [0.2, CHEAP]) }
const RICH = { main: mixed([0.5, GOOD], [0.5, DEAR]), cloak: mixed([0.62, GOOD], [0.38, DEAR]), second: mixed([0.6, LINEN], [0.4, GOOD]) }, HABIT = { main: mixed([1, BLACK]), cloak: mixed([1, BLACK]) }
/** Women cover their heads with undyed or bleached linen more often than with anything else. No grey wool: from afar it would be taken for hair. */
const veiled = (rank) => ({ ...rank, cloak: rank === RICH ? mixed([0.45, LINEN], [0.3, GOOD], [0.25, DEAR]) : mixed([0.45, LINEN], [0.55, VEIL]) })
const RANK = { 'man-poor': POOR, 'woman-poor': veiled(POOR), beggar: POOR, farmer: POOR, porter: POOR, 'water-carrier': POOR, sailor: POOR, woman: veiled(PLAIN), 'old-woman': veiled(PLAIN), nun: HABIT, monk: HABIT, 'man-rich': RICH, 'woman-rich': veiled(RICH) }
/** These come with colours of their own (vestments, the dress of the court and of the guard). */
const OWN = /^(priest|official|varangian|soldier|monk|nun)/
/** Bits of the highest byte of a colour: what is woven into the cloth. Two bands from the shoulders down, bands along the hem, stripes, rows of bands at the end of a shawl. */
export const PATTERN = { clavi: 1, hem: 2, stripes: 4, rows: 8 }
const BANDS = ['#5f2c27', '#2f3f52', '#382b25', '#c8bca0', '#8f7038', '#4d2f3a', '#46513c']
/** Meshes with a broad straw hat. */
const HATS = new Set(['farmer'])
const rgb = (h) => parseInt(h.slice(1), 16)

export class Cast {
  /** meshes: [{ index, id, head, rig }] with rig = { id, name, clips: Map(name → { first, frames, fps, speed, loop, seat? }) } */
  constructor(meshes) {
    this.byRole = new Map()
    this.props = new Map()
    this.loads = []
    for (const m of meshes) {
      const { kind, roles, id } = m.head
      if (kind === 'prop') this.props.set(id, m)
      else if (kind === 'load') this.loads.push(m)
      else for (const r of new Set([...(roles ?? []), ...(kind === 'cart' || m.rig.name === 'cart' ? ['cart'] : [])])) this.byRole.has(r) ? this.byRole.get(r).push(m) : this.byRole.set(r, [m])
    }
    this.last = null
    this.recent = [] // the last few people: mesh, colours, size
  }
  bodies(role) {
    let r = role
    for (let i = 0; r && i < 4; i++, r = INSTEAD[r]) if (this.byRole.has(r)) return [this.byRole.get(r), r]
    return [null, r]
  }
  has(role) { return !!this.bodies(role)[0] }
  /**
   * One person or animal. wants: clips it has to know; the first known one is `clip`. carry: ids of props to try, in order; a prop only sits right in the
   * clips it lists, so it may change the clip to another of `wants`. bound: the first clip makes no sense with empty hands, without a prop take the last one.
   * → { rig, meshes, clip, size, girth, dyes, role, child } or null
   */
  make(role, seed, wants, { carry = [], load = 0, saddle = false, bound = false, must = null, bare = false } = {}) {
    const rnd = random(seed * 7 + 3), [list, found] = this.bodies(role)
    if (!list) return null
    // Neighbours are cast one after the other: never the same mesh twice in a row if there is a choice
    const knows = (m, c) => m.rig.clips.has(c) && (!m.head.clips || m.head.clips.includes(c)), able = list.filter((m) => (!must || knows(m, must)) && !(bare && HATS.has(m.id ?? m.head.id)) && wants.some((c) => knows(m, c))), pool = able.length ? able : list, fresh = pool.filter((m) => m.index !== this.last)
    const m = rnd.pick(fresh.length ? fresh : pool), known = wants.filter((c) => knows(m, c))
    let clip = known[0] ?? (m.rig.clips.has('stand') ? 'stand' : m.rig.clips.keys().next().value)
    this.last = m.index
    const child = /^child/.test(role), beast = !/^(human|child|cart)$/.test(m.rig.name), smaller = child && m.rig.name !== 'child' && !/^child/.test(found), [a, b] = m.head.scale ?? (beast ? [0.93, 1.06] : child ? [0.86, 1.12] : /woman|nun/.test(found) ? [0.9, 0.96] : [0.95, 1.05])
    // Two throws added: most people are of middling height
    const size = (a + ((b - a) * (rnd() + rnd())) / 2) * (smaller ? 0.68 : 1), girth = beast ? rnd.range(0.96, 1.06) : rnd.range(0.91, 1.07)
    let fits = null
    const meshes = [m.index], dyes = new Uint32Array(8).fill(0xffffff)
    for (const id of carry) {
      const p = this.props.get(id)
      if (!p || p.rig !== m.rig || (p.head.roles?.length && !p.head.roles.includes(role) && !p.head.roles.includes(found))) continue
      const c = p.head.clips ? known.find((c) => p.head.clips.includes(c)) : clip
      if (!c || (bound && c !== known[0])) continue
      clip = c
      fits = p.head.clips
      meshes.push(p.index)
      this.colour(dyes, p.head.dyes, rnd)
      break
    }
    if (bound && !fits) clip = known.at(-1) ?? clip
    if (beast && (load || saddle)) {
      // Riding saddles only under riders, yokes and harness only before carts
      const fit = this.loads.filter((l) => l.rig === m.rig && (!l.head.roles?.length || l.head.roles.includes(found)) && !/yoke|harness/.test(l.id) && /rid/.test(l.id) === saddle)
      const l = fit.length && (saddle || rnd() < load) ? rnd.pick(fit) : null
      if (l) { meshes.push(l.index); this.colour(dyes, l.head.dyes, rnd) }
    }
    const old = /^old/.test(role), rank = RANK[role] ?? PLAIN, own = OWN.test(m.id ?? m.head.id), tint = random(seed * 13 + 5), habit = rank === HABIT
    if (!beast) {
      dyes[DYE.skin] = rgb(rnd.pick(SKIN))
      dyes[DYE.hair] = rgb(rnd.pick(old ? GREY : HAIR))
      dyes[DYE.leather] = rgb(rnd.pick(['#6b4a32', '#4a3526', '#7d5c3e', '#3a2c22']))
    }
    this.colour(dyes, m.head.dyes, rnd)
    // Cast one after the other means near each other: no two alike among the last few
    let body = size
    const form = [0, 0, 0]
    if (!beast) {
      if (!own) dyes[DYE.skin] = rgb(tint() < 0.045 ? tint.pick(DARK) : tint.pick(rank === POOR ? TANNED : SKIN))
      const { recent } = this, before = recent.findLast((o) => o.mesh === m.index), less = smaller ? 0.68 : 1, span = (b - a) * less
      for (const part of ['main', 'cloak', 'second']) {
        const pick = own && !(habit && rank[part]) ? () => rnd.pick(m.head.dyes?.[part] ?? RAW) : () => (rank[part] ?? PLAIN[part])(tint)
        for (let t = 0; t < 7 && (t === 0 || (part !== 'second' && recent.some((o) => o[part] === dyes[DYE[part]]))); t++) dyes[DYE[part]] = rgb(pick())
      }
      if (before && Math.abs(before.size - size) < span * 0.2) body = size + span * (size > ((a + b) / 2) * less ? -0.3 : 0.3)
      recent.push({ mesh: m.index, main: dyes[DYE.main], cloak: dyes[DYE.cloak], size: body })
      if (recent.length > 6) recent.shift()
      // Every cloth is dyed and washed a little differently
      for (const part of ['main', 'second', 'cloak']) { const c = dyes[DYE[part]], k = tint.range(0.8, 1.12), w = tint.range(-0.06, 0.06), light = Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255), soft = light > 178 ? (178 + (light - 178) * 0.7) / light : 1, ch = (s, f) => Math.max(0, Math.min(222, Math.round(((c >> s) & 255) * soft * k * f))); dyes[DYE[part]] = (ch(16, 1 + w) << 16) | (ch(8, 1) << 8) | ch(0, 1 - w) }
      this.weave(dyes, rank, own || habit, child, m, tint)
      // Belly, stoop, breadth of the shoulders (metres)
      const woman = /woman|nun|girl/.test(role), work = /porter|carrier|craftsman|farmer|sailor/.test(role)
      // One man in eight has a belly, few of those who carry and dig
      const fat = tint(), thick = tint.range(0.45, 1)
      form[0] = child ? 0 : fat < (work ? 0.03 : woman ? 0.08 : 0.13) ? thick * (woman ? 0.6 : 1) : (thick - 0.75) * 0.3
      form[1] = old ? tint.range(0.12, 0.4) : child ? 0 : work ? tint.range(0, 0.22) : tint() ** 2 * 0.2
      form[2] = tint.range(-0.022, 0.008) * (child ? 0.4 : 1)
      // Years, 0–15 in the highest byte of the skin: how much of the old skin shows; grey hairs in that of the hair. Children have none, the old have a skin of their own
      const years = child || /^child/.test(m.id ?? m.head.id) ? 0 : /young/.test(m.id ?? m.head.id) ? tint() * 0.35 : 0.08 + tint() ** 1.25 * 0.82
      dyes[DYE.skin] = ((Math.round(years * 15) << 24) | (dyes[DYE.skin] & 0xffffff)) >>> 0
      dyes[DYE.hair] = ((Math.round(Math.max(0, years - 0.5) * tint() * 15) << 24) | (dyes[DYE.hair] & 0xffffff)) >>> 0
    }
    return { rig: m.rig, meshes, clip, fits, knows: m.head.clips ?? null, size: body, girth, form, dyes, role, child, beast, height: (m.head.height ?? 1.7) * body, radius: beast ? Math.min(m.head.radius ?? 0.5, 1.2) * 0.4 * size : child ? 0.2 : 0.27 }
  }
  /** Patterns of main cloth and cloak, colour of the bands (slot `coat`, unless a coat is worn), and how worn it all is. */
  weave(dyes, rank, own, child, m, rnd) {
    const p = rnd(), q = rnd(), poor = rank.main === POOR.main, rich = rank.main === RICH.main, light = (c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.55 + (c & 255) * 0.15
    const main = own || rich ? 0 : poor ? (p < 0.05 ? PATTERN.stripes : 0) : p < 0.12 ? PATTERN.clavi : p < 0.27 ? PATTERN.hem : p < 0.33 ? PATTERN.clavi | PATTERN.hem : p < 0.365 ? PATTERN.stripes : 0
    const cloak = own ? 0 : q < (poor ? 0.08 : 0.2) ? PATTERN.rows : q < (poor ? 0.12 : 0.36) ? PATTERN.hem : q < (poor ? 0.2 : 0.42) ? PATTERN.stripes : 0
    const worn = own ? rnd.range(1, 7) : rich ? rnd.range(0, 3) : poor ? rnd.range(8, 15.9) : child ? rnd.range(5, 12) : rnd.range(3, 11)
    if (!m.head.dyes?.coat && !own) { const all = BANDS.map(rgb).filter((c) => Math.abs(light(c) - light(dyes[DYE.main])) > 34); dyes[DYE.coat] = rnd.pick(all.length ? all : BANDS.map(rgb)) }
    dyes[DYE.main] = ((Math.floor(worn) << 28) | (main << 24) | (dyes[DYE.main] & 0xffffff)) >>> 0
    dyes[DYE.cloak] = ((cloak << 24) | (dyes[DYE.cloak] & 0xffffff)) >>> 0
  }
  colour(dyes, wanted, rnd) { for (const [k, list] of Object.entries(wanted ?? {})) if (k in DYE && DYE[k] && list?.length) dyes[DYE[k]] = rgb(rnd.pick(list)) }
}
