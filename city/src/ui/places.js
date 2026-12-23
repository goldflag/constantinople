// What a visitor can go to: the viewpoints of the monuments, the houses with open doors, three suggested walks, and what is known of each.
import { inside } from '../engine/physics.js'

/** How a building is known. The lines are printed under the title of a note. */
export const BASIS = {
  stands: 'Stands today',
  excavated: 'Known from excavation',
  texts: 'Known only from texts; the form is conjecture',
  conjecture: 'Conjecture',
}
// Places people are most likely to look for come first, on the map as well as in the list.
const FAMOUS = ['hagia-sophia', 'hippodrome', 'great-palace', 'holy-apostles', 'golden-gate', 'forum-constantine', 'forum-theodosius', 'augustaion', 'basilica-cistern', 'aqueduct-valens', 'land-walls', 'stoudios', 'boukoleon', 'nea-ekklesia', 'sergius-bacchus', 'hagia-irene']

const FACES = { 'hagia-sophia': 'The dome', 'great-palace': 'The palace of Daphne' }

// Models without a site of their own. The fields are those of data/sites.json; `many` means that each viewpoint belongs to the site it stands on.
const MODELS = {
  mese: { name: 'The Mese', aka: ['main street', 'high street', 'Middle Street', 'Divanyolu', 'Μέση'], basis: 'texts', basisText: 'Known from texts and a few excavations; the design is conjecture', views: { Praetorium: 'texts', 'Gate of the Lausos palace': 'texts', 'Makros Embolos': 'texts' }, names: { 'Mese portico': ['shops', 'market'], 'Makros Embolos': ['Uzunçarşı'] } },
  'small-churches': { name: 'Churches of the city', many: true },
  'open-cisterns': { name: 'Open-air cisterns', many: true },
  'sea-walls': { name: 'Sea walls', aka: ['Marmara Surları', 'Haliç Surları'], basis: 'stands', basisText: 'Parts of the sea walls stand today', views: { 'Gate of Eugenius': 'texts', 'Plateia Gate on the Golden Horn': 'texts' } },
  harbours: { name: 'Harbours', aka: ['port', 'ships'], basis: 'texts', views: { 'Harbour of Theodosius': 'excavated' }, names: { 'Harbour of Theodosius': ['Eleutherios', 'Yenikapı', 'Langa'], 'Harbour of Sophia': ['Harbour of Julian', 'Kadırga'], 'Harbour of Kontoskalion': ['Kumkapı'], 'Shipyard of the Neorion': ['arsenal', 'dromon', 'Bahçekapı'], 'Landing stages at Perama': ['ferry', 'Venetian quarter', 'Eminönü'] } },
  wharf: { name: 'Wharves of the Golden Horn', aka: ['port', 'quay', 'skalai', 'Zindankapı'], basis: 'texts' },
  'constantinian-wall': { name: 'Wall of Constantine', aka: ['Constantinian Wall'], basis: 'texts', names: { 'Old Golden Gate (Exokionion)': ['İsakapı'] } },
  'palace-grounds': { name: 'Palace grounds', aka: ['Great Palace', 'gardens'], basis: 'texts', views: { 'The wall of Nikephoros II': ['excavated', 'Parts of its line are known; the rest is conjecture'] } },
}

// The houses with open doors (public/data/layout.json).
export const OPEN = 'Open houses and workshops'
const ROOMS = {
  tavern: { name: 'Tavern', aka: ['wine', 'inn', 'pub', 'kapeleion'], note: 'Wine was sold from jars set into the counter. The city’s rules made taverns close, and put out their fires, at the second hour of the night.' },
  bakery: { name: 'Bakery', aka: ['bread', 'oven', 'baker'], note: 'Bakers were freed from public duties so that bread never ran short. For fear of fire, their ovens were not allowed under dwellings.' },
  painter: { name: 'Icon painter', aka: ['workshop', 'icons', 'painter'], note: 'Icons were painted on primed wooden panels with colours bound in egg, on grounds of gold leaf.' },
  glass: { name: 'Glass workshop', aka: ['glassblower', 'furnace'], note: 'Glass was melted in a small furnace and blown here. Broken glass was collected and melted again, as the cargo of a ship wrecked about 1025 shows.' },
  home: { name: 'House with a yard', aka: ['home', 'dwelling'], note: 'One furnished room behind a yard, with a low table, a bed, a loom and a corner for icons. No house of ordinary people from this time survives in the city.' },
}
const HOUSE = { basis: 'conjecture', basisText: 'Conjecture, after finds and pictures of the time' }

const WALKS = [
  { id: 'church', title: 'The Great Church', text: 'From the square into Hagia Sophia, up the ramp to the galleries, and on to Hagia Irene. About 900 m.', stops: [['augustaion', 'The Augustaion'], ['hagia-sophia', 'South-west vestibule'], ['hagia-sophia', 'Imperial Door'], ['hagia-sophia', 'Nave, under the dome'], ['hagia-sophia', 'North gallery'], ['hagia-sophia', 'South gallery'], ['hagia-sophia', 'Atrium'], ['hagia-irene', 'Hagia Irene, the nave']] },
  { id: 'mese', title: 'Along the main street', text: 'Down into the great cistern, then west along the Mese past the forums. About 2.3 km.', stops: [['milion', 'The Milion'], ['basilica-cistern', 'Basilica cistern'], ['forum-constantine', 'Forum of Constantine'], ['forum-constantine', 'Column of Constantine'], ['mese', 'Mese portico'], ['forum-theodosius', 'Forum Tauri'], ['forum-theodosius', 'Arch of Theodosius'], ['philadelphion', 'Philadelphion']] },
  { id: 'palace', title: 'Through the palace to the sea', text: 'From the race track through the halls and terraces of the Great Palace down to its harbour. About 2.5 km.', stops: [['hippodrome', 'The track'], ['chalke', 'The Chalke Gate'], ['great-palace', 'The Hall of the Nineteen Couches'], ['palace-peristyle', 'The Great Peristyle'], ['chrysotriklinos', 'The Chrysotriklinos'], ['nea-ekklesia', 'Inside the Nea Ekklesia'], ['boukoleon', 'The Boukoleon from its quay'], ['sergius-bacchus', 'Under the pumpkin dome']] },
]

/** { key, line } or null when the data do not say. */
export function basisOf(site, title) {
  const v = site?.views?.[title], [key, text] = v ? [].concat(v) : [site?.basis, site?.basisText]
  return BASIS[key] ? { key, line: text ?? BASIS[key] } : null
}
/** The name in the middle of a sentence. */
export const withThe = (n) => (/^The /.test(n) ? 'the ' + n.slice(4) : /^(St|Sts|Saints?|Hagia|All|Theotokos|Blachernae|Orphanage|Kosmidion)\b/.test(n) ? n : 'the ' + n)

const off = (p, x, z) => {
  // Metres from a point to a place: to its outline where it has one.
  const f = p.footprint
  if (!f || f.length < 3) return Math.hypot(p.x - x, p.z - z)
  if (inside(x, z, f)) return 0
  let d = 1e9
  for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
    const [a, b] = f[j], u = f[i][0] - a, v = f[i][1] - b, t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)))
    d = Math.min(d, Math.hypot(a + u * t - x, b + v * t - z))
  }
  return d
}

export class Places {
  constructor(world) {
    this.world = world
    this.sites = world.sites.map((s) => ({ ...s, record: s.name, name: s.title ?? s.name }))
    this.list = this.monuments()
    this.houses = this.open()
    this.list.push(...this.houses)
    this.list.sort((a, b) => a.shelf - b.shelf || a.order - b.order || a.name.localeCompare(b.name))
    this.stops = this.list.flatMap((p) => p.stops)
    this.walks = WALKS.map((w) => ({ ...w, stops: w.stops.map(([id, t]) => this.find(id, t)).filter(Boolean) })).filter((w) => w.stops.length > 2)
  }
  /** A viewpoint by model and title, or the first one of the model. */
  find(id, title) {
    const all = this.stops.filter((s) => s.model === id)
    return all.find((s) => s.title === title) ?? all[0] ?? null
  }
  monuments() {
    const { world, sites } = this, out = []
    for (const [id, m] of world.models.loaded) {
      const extra = MODELS[id], own = sites.find((q) => q.id === id)
      const s = own ?? { id, name: id.replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase()), x: m.site.x, z: m.site.z, ...extra }
      const at = (x, z) => (extra?.many ? sites.filter((q) => !q.world && off(q, x, z) < 60).sort((a, b) => off(a, x, z) - off(b, x, z))[0] : null) ?? s
      const stops = m.stops.map((q) => {
        const site = at(q.at.x, q.at.z)
        return { model: id, title: q.title, note: q.note, x: q.at.x, y: q.at.y, z: q.at.z, yaw: q.heading, pitch: q.pitch, site, basis: basisOf(site, q.title) }
      })
      if (!stops.length && s.footprint?.length && !s.world) {
        const r = Math.max(...s.footprint.map(([x, z]) => Math.hypot(x - s.x, z - s.z))) + 8, yaw = s.yaw ?? 0
        stops.push({ model: id, title: s.name, note: s.about ?? '', x: s.x + Math.sin(yaw) * r, z: s.z + Math.cos(yaw) * r, yaw: -yaw, pitch: 0, site: s, basis: basisOf(s, '') })
      }
      if (!stops.length) continue
      // Collections such as the small churches or the forums are many places, not one.
      const many = stops.length > 1 && Math.max(...stops.map((q) => Math.hypot(q.x - stops[0].x, q.z - stops[0].z))) > 450
      const rank = FAMOUS.indexOf(id)
      if (many) for (const q of stops) out.push({ id, name: q.title, call: /^On /.test(q.title) ? s.name : q.title, x: q.x, z: q.z, footprint: extra?.many ? q.site.footprint : null, stops: [q], rank: 3, shelf: 3, order: 99, group: s.name })
      else out.push({ id, name: s.name, call: s.name, x: s.label?.[0] ?? (s.footprint ? s.x : stops[0].x), z: s.label?.[1] ?? (s.footprint ? s.z : stops[0].z), footprint: s.world ? null : s.footprint, stops, rank: rank < 0 ? 2 : rank < 9 ? 0 : 1, shelf: rank < 0 ? 2 : 0, order: rank < 0 ? 99 : rank })
    }
    for (const p of out) {
      for (const s of p.stops) s.place = p
      p.face = p.stops.find((s) => s.title === FACES[p.id]) // what to say about the whole when it is seen from the air
    }
    return out
  }
  /** Houses to go into. The list changes with every build of the layout, so it is read from the file the world has loaded. */
  open() {
    const { physics } = this.world, list = this.world.fabric?.layout?.open
    if (!Array.isArray(list)) return []
    const near = this.list, p = this.world.player.feet.clone(), out = []
    for (const o of list) {
      const room = ROOMS[o.room] ?? { name: 'Open house', note: '' }, dx = Math.sin(o.yaw), dz = Math.cos(o.yaw)
      if (![o.x, o.z, o.yaw].every(Number.isFinite)) continue
      // In front of the door, where there is room to stand.
      let spot = null
      for (const d of [3, 2.5, 2, 3.6, 1.5]) {
        p.set(o.x + dx * d, 0, o.z + dz * d)
        p.y = physics.floor(p.x, p.z, (o.y ?? physics.heightAt(p.x, p.z)) + 0.9)
        const at = p.clone()
        physics.resolve(p)
        if (Number.isFinite(at.y) && p.distanceTo(at) < 0.05) { spot = at; break }
      }
      spot ??= p.set(o.x + dx * 1.6, o.y ?? 0, o.z + dz * 1.6).clone()
      const by = near.map((q) => [off(q, o.x, o.z), q]).sort((a, b) => a[0] - b[0])[0]
      const sub = by && by[0] < 400 ? 'Near ' + withThe(by[1].call) : ''
      const site = { name: OPEN, aka: room.aka, ...HOUSE }
      const stop = { model: 'open', title: room.name, sub, note: room.note, x: spot.x, y: spot.y, z: spot.z, yaw: -o.yaw, pitch: 0, site, basis: basisOf(site, '') }
      const place = { id: 'open', name: room.name, x: o.x, z: o.z, stops: [stop], rank: 6, shelf: 1, order: Object.keys(ROOMS).indexOf(o.room), group: OPEN, house: true }
      stop.place = place
      // The walls of the house, to tell when somebody is inside.
      place.mesh = physics.meshes.find((m) => m.id.startsWith(o.name + '-') && m.box.distanceToPoint(p.set(o.x, (o.y ?? 0) + 1, o.z).applyMatrix4(m.inverse)) < 0.8)
      out.push(place)
    }
    return out
  }
  /** What the search looks at. */
  entries() {
    return this.stops.map((s) => ({ stop: s, text: s.note, fields: [[s.title, 4.2], [s.place.name, 4], [s.site?.names?.[s.title]?.join(' '), 3.6], [s.site?.aka?.join(' '), 3], [s.site?.record, 2], [s.sub, 1.4], [s.place.group, 1]] }))
  }
  /** Metres from a point to a place, 0 on its ground. */
  distance(p, x, z) {
    return off(p, x, z)
  }
  /** The open house around a point. */
  room({ x, y, z }) {
    const p = this.at ??= this.world.player.feet.clone()
    return this.houses.find((h) => Math.hypot(h.x - x, h.z - z) < 30 && h.mesh?.box.containsPoint(p.set(x, y + 0.8, z).applyMatrix4(h.mesh.inverse)))
  }
  /** The closest place that has a name of its own, within `far` metres. */
  nearest(x, z, far, y = null) {
    let best = null, d = far
    for (const p of this.list) {
      if (p.house) continue
      let e = off(p, x, z)
      for (const s of p.stops) if (y === null || Math.abs((s.y ?? y) - y) < 12) e = Math.min(e, Math.hypot(s.x - x, s.z - z))
      if (e < d) (d = e), (best = p)
    }
    return best && { place: best, d }
  }
  /** Zone of a monument around a point: the smallest one wins. */
  zone({ x, y, z }) {
    let best = null, size = 1e12
    for (const m of this.world.models.loaded.values())
      for (const q of m.zones) {
        if (y < q.y0 || y > q.y1 || q.title.includes(':')) continue // "water:…" marks a pool
        const xs = q.poly.map((p) => p[0]), zs = q.poly.map((p) => p[1]), a = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs))
        if (a < size && inside(x, z, q.poly)) (size = a), (best = { title: q.title, id: m.id, site: this.sites.find((s) => s.id === m.id)?.name ?? MODELS[m.id]?.name })
      }
    return best
  }
  /** Would one stand in a pool here? */
  wet(x, y, z) {
    for (const m of this.world.models.loaded.values()) for (const q of m.zones) if (q.title.startsWith('water:') && y < q.y1 - 0.2 && y > q.y0 - 2 && inside(x, z, q.poly)) return true
    return false
  }
  /** The viewpoint itself, or a spot beside it when something has been built there since. */
  clear(s) {
    if (s.fly || !Number.isFinite(s.y)) return s
    const { physics } = this.world, p = this.world.player.feet.clone().set(s.x, s.y, s.z), y = physics.floor(s.x, s.z, s.y + 0.6)
    if (Number.isFinite(y)) p.y = y
    physics.resolve(p)
    if (Math.hypot(p.x - s.x, p.z - s.z) < 0.1) return s
    const spot = this.spot(s.x, s.z, 9, s.y)
    return spot?.x === undefined ? s : { ...s, ...spot }
  }
  /** A spot where a person can stand near x, z: { x, y, z }, 'water' or null. `level`: on this floor, not on the ground. */
  spot(x, z, reach = 24, level = null) {
    const { physics, heights } = this.world, p = this.world.player.feet.clone(), q = p.clone()
    const h0 = heights.at(x, z)
    if (level === null && h0 < 0.15 && !physics.inHole(x, z) && physics.floor(x, z, 4) < 0.15) return 'water'
    for (let r = 0; r <= reach; r += 1.5)
      for (let k = 0, n = r ? Math.ceil(r * 3) : 1; k < n; k++) {
        const X = x + Math.cos((k / n) * 6.2832) * r, Z = z + Math.sin((k / n) * 6.2832) * r, ground = heights.at(X, Z), hole = physics.inHole(X, Z)
        const y = physics.floor(X, Z, level === null ? ground + (hole ? 3 : 1.1) : level + 0.6)
        if (!Number.isFinite(y) || (level !== null && Math.abs(y - level) > 1.2) || y < 0.15 || physics.underWater(X, Z, y) || this.wet(X, y, Z)) continue
        p.set(X, y, Z)
        physics.resolve(p)
        if (Math.hypot(p.x - X, p.z - Z) > 0.02) continue
        // Not in a closet: three metres of free way in some direction.
        for (let a = 0; a < 8; a++) {
          q.set(X, y, Z)
          let ok = true
          for (let i = 0; i < 12 && ok; i++) {
            const u = Math.cos(a * 0.7854) * 0.25, v = Math.sin(a * 0.7854) * 0.25, ux = q.x + u, vz = q.z + v
            q.x = ux
            q.z = vz
            physics.resolve(q)
            const f = physics.floor(q.x, q.z, q.y + 0.55)
            ok = Math.hypot(q.x - ux, q.z - vz) < 0.05 && Number.isFinite(f) && Math.abs(f - q.y) < 0.55 && !physics.underWater(q.x, q.z, f)
            q.y = f
          }
          if (ok) return { x: X, y, z: Z }
        }
      }
    return null
  }
}
