// Gives every inhabitant a body, clothes and colours: meshes, size, dyes. Deterministic: the same seed gives the same person. No three.js here, tools/life uses it too.
import { DYE } from '../../kit/figure.js'
import { random } from './crowd-kinds.js'

/** Who stands in while the right mesh is missing. */
const INSTEAD = {
  'man-poor': 'man', 'man-rich': 'man', official: 'man-rich', 'woman-poor': 'woman', 'woman-rich': 'woman', 'old-man': 'man', 'old-woman': 'woman', 'child-boy': 'man', 'child-girl': 'woman', monk: 'man', nun: 'woman',
  priest: 'monk', soldier: 'man', 'guard-varangian': 'soldier', porter: 'man-poor', 'water-carrier': 'porter', seller: 'man', craftsman: 'man', beggar: 'man-poor', sailor: 'man-poor', farmer: 'man-poor',
  mule: 'donkey', horse: 'mule', sheep: 'goat', cock: 'hen', goose: 'hen',
}
const SKIN = ['#ffffff', '#f6e6da', '#ecd6c6', '#e2c4ae', '#d2ac92', '#fff2ea'], HAIR = ['#3a2a1e', '#2a201a', '#4a3524', '#1e1815', '#5c4630', '#332822'], GREY = ['#a8a29a', '#c9c4bc', '#8c857c', '#e4e0d8']
const POOR = ['#a8957a', '#8c7a62', '#bcae96', '#7a6a55', '#9a8a70', '#75685a', '#a5947e', '#8f6f52'], PLAIN = ['#9c4a36', '#8a6a3a', '#5d6f7e', '#b08a48', '#6f7450', '#7c5240', '#a8957a', '#56616a', '#c2b08c', '#84503c', '#48607a', '#7a3b34', '#8f8a5a', '#d0c4a6', '#5a4a3e', '#a86a4a', '#4f6353', '#96806a'], RICH = ['#8c2f2a', '#2f4a6e', '#b58a34', '#3f5f48', '#a34a34', '#6b3a52', '#c9a35a', '#38566a']
const CLOTH = { 'man-poor': POOR, 'woman-poor': POOR, beggar: POOR, farmer: POOR, porter: POOR, 'water-carrier': POOR, sailor: POOR, 'man-rich': RICH, 'woman-rich': RICH, official: RICH, monk: ['#2e2a27', '#3a332d', '#26231f'], nun: ['#2e2a27', '#3a332d'], priest: ['#4a3a34', '#d8cdb8', '#3a332d'] }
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
    const size = (a + ((b - a) * (rnd() + rnd())) / 2) * (smaller ? 0.68 : 1), girth = beast ? rnd.range(0.96, 1.06) : rnd.range(0.95, 1.08)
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
    const old = /^old/.test(role), cloth = CLOTH[role] ?? PLAIN
    if (!beast) {
      dyes[DYE.skin] = rgb(rnd.pick(SKIN))
      dyes[DYE.hair] = rgb(rnd.pick(old ? GREY : HAIR))
      dyes[DYE.main] = rgb(rnd.pick(cloth))
      dyes[DYE.second] = rgb(rnd.pick(cloth === RICH ? PLAIN : POOR))
      dyes[DYE.cloak] = rgb(rnd.pick(cloth === POOR ? POOR : PLAIN))
      dyes[DYE.leather] = rgb(rnd.pick(['#6b4a32', '#4a3526', '#7d5c3e', '#3a2c22']))
    }
    this.colour(dyes, m.head.dyes, rnd)
    // Cast one after the other means near each other: no two alike among the last few
    let body = size
    if (!beast) {
      const { recent } = this, before = recent.findLast((o) => o.mesh === m.index), own = m.head.dyes ?? {}, less = smaller ? 0.68 : 1, span = (b - a) * less
      for (const [part, list] of [['main', own.main?.length ? own.main : cloth], ['cloak', own.cloak]]) if (list?.length) for (let t = 0; t < 6 && recent.some((o) => o[part] === dyes[DYE[part]]); t++) dyes[DYE[part]] = rgb(rnd.pick(list))
      if (before && Math.abs(before.size - size) < span * 0.2) body = size + span * (size > ((a + b) / 2) * less ? -0.3 : 0.3)
      recent.push({ mesh: m.index, main: dyes[DYE.main], cloak: dyes[DYE.cloak], size: body })
      if (recent.length > 6) recent.shift()
      // Every cloth is dyed and washed a little differently
      for (const part of ['main', 'second', 'cloak']) { const c = dyes[DYE[part]], k = rnd.range(0.84, 1.1), w = rnd.range(-0.05, 0.05), light = Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255), soft = light > 178 ? (178 + (light - 178) * 0.45) / light : 1, ch = (s, f) => Math.max(0, Math.min(222, Math.round(((c >> s) & 255) * soft * k * f))); dyes[DYE[part]] = (ch(16, 1 + w) << 16) | (ch(8, 1) << 8) | ch(0, 1 - w) }
    }
    return { rig: m.rig, meshes, clip, fits, knows: m.head.clips ?? null, size: body, girth, dyes, role, child, beast, height: (m.head.height ?? 1.7) * body, radius: beast ? Math.min(m.head.radius ?? 0.5, 1.2) * 0.4 * size : child ? 0.2 : 0.27 }
  }
  colour(dyes, wanted, rnd) { for (const [k, list] of Object.entries(wanted ?? {})) if (k in DYE && DYE[k] && list?.length) dyes[DYE[k]] = rgb(rnd.pick(list)) }
}
