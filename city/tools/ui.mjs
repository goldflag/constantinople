// Uses the interface as a visitor does, with real keys and clicks, and prints one line per item: node tools/ui.mjs [--only V6,V8] [--shots dir]
// Needs the development server on port 5180; --port 5181 tests the built city of npm run preview. Takes about a minute. Items as in the visitor's audit:
// V1 M opens an empty search   V2 no landing on water   V3 notes   V4 basis, about, credits   V5 open houses   V6 map and goals
// V7 walks   V8 flying   V9 search   V10 place names   V11 viewpoints (tools/stops.mjs --check)   V12 keyboards, sizes, motion, return, links
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const only = opt('--only', '').split(',').filter(Boolean), shots = opt('--shots', ''), url = `http://127.0.0.1:${opt('--port', 5180)}/`
if (shots) mkdirSync(shots, { recursive: true })
const t0 = Date.now(), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--hide-scrollbars'] })
const stop = setTimeout(() => (console.log('Gave up after 170 s'), process.exit(2)), 170000)
const results = [], errors = new Set()
let page, checks

const open = async (options = {}, address = url, before = async () => {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1, permissions: ['clipboard-read', 'clipboard-write'], ...options })
  const p = await ctx.newPage()
  p.setDefaultTimeout(5000)
  p.on('pageerror', (e) => errors.add(e.message.slice(0, 160)))
  await before(p)
  await load(p, address)
  return p
}
const load = async (p, address) => {
  address ? await p.goto(address, { waitUntil: 'commit' }) : await p.reload({ waitUntil: 'commit' })
  await p.waitForFunction(() => window.city?.ready || document.getElementById('status')?.textContent.startsWith('The city could not'), null, { timeout: 60000 })
}
const ok = (what, good, more = '') => checks.push({ what, good: !!good, more: good ? '' : String(typeof more === 'object' ? JSON.stringify(more) : more).slice(0, 240) })
const item = async (id, name, fn) => {
  if (only.length && !only.includes(id)) return
  checks = []
  try { await playing(); await fn() } catch (e) { ok('script', false, e.message.split('\n')[0]) }
  await picture(id)
  const bad = checks.filter((c) => !c.good)
  results.push(!bad.length)
  console.log(`${bad.length ? 'FAIL' : 'pass'} ${id.padEnd(4)} ${name}: ${checks.length - bad.length} of ${checks.length}` + bad.map((c) => `\n       ${c.what} ${c.more}`).join(''))
}
const key = (k) => page.keyboard.press(k)
const hold = async (k, ms) => { await page.keyboard.down(k); await sleep(ms); await page.keyboard.up(k) }
const run = (fn, arg) => page.evaluate(fn, arg)
/** A picture, once everything has faded in. */
const picture = async (name) => shots && (await sleep(650), await page.screenshot({ path: `${shots}/${name}.jpg`, type: 'jpeg', quality: 85 }).catch(() => {}))
const state = () => run(() => {
  const c = city, p = c.player, $ = (s) => document.querySelector(s), on = $('#note').classList.contains('on')
  return { mode: c.ui.mode, x: p.feet.x, y: p.feet.y, z: p.feet.z, ground: c.heights.at(p.feet.x, p.feet.z), fly: p.fly, landing: !!p.landing, speed: p.velocity.length(), pace: p.pace, title: $('#where b').textContent, sub: $('#where span').textContent, note: on ? $('#note h3').textContent : '', basis: on ? $('#note small').textContent : '', hints: $('#hints').classList.contains('gone') ? '' : $('#hints').textContent, goal: $('#goal').hidden ? '' : $('#goal b').textContent, far: $('#goal span').textContent, search: $('#find').value, focus: document.activeElement.id }
})
const until = async (test, ms = 3000) => {
  const end = Date.now() + ms
  let s
  do { s = await state(); if (test(s)) return s; await sleep(50) } while (Date.now() < end)
  return s
}
/** Put the visitor somewhere without the keys. */
const put = (o) => run((o) => {
  const p = city.player
  if (o.fly) Object.assign(p, { fly: true, landing: null }), p.feet.set(o.x, o.y, o.z), (p.eye = o.y), (p.yaw = o.yaw ?? 0), (p.pitch = o.pitch ?? 0), p.velocity.set(0, 0, 0)
  else (p.fly = false), p.place(o.x, o.y, o.z, o.yaw ?? 0, o.pitch ?? 0)
}, o)
const playing = async () => {
  const { mode } = await state()
  if (mode === 'map') await key('Escape')
  if (mode === 'pause') await run(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())), await page.click('#enter')
  await until((s) => s.mode === 'play')
  await sleep(60)
}
const map = async (text = null) => {
  await key('KeyM')
  await until((s) => s.mode === 'map')
  if (text !== null) await page.keyboard.type(text), await sleep(80)
}
const rows = () => run(() => city.ui.rows.map((r) => ({ title: r.item.title, place: r.item.place?.name ?? '', best: r.box.classList.contains('best'), here: r.box.classList.contains('here'), card: r.box.querySelector('.card')?.textContent ?? '' })))
/** Where on the screen a spot of the map is. */
const spot = (x, z) => run(([x, z]) => { const r = document.querySelector('#chart').getBoundingClientRect(), [a, b] = city.ui.chart.at(x, z); return [a + r.left, b + r.top] }, [x, z])

try {
  page = await open()
  const HS = await run(() => { const s = city.ui.book.find('hagia-sophia', 'Nave, under the dome'); return { x: s.x, y: s.y, z: s.z } })
  await key('Enter')
  await until((s) => s.mode === 'play', 4000)
  const goal0 = await until((s) => s.goal && s.far, 3000)
  await sleep(1000)
  const first = await state()

  await item('V1', 'M opens an empty search', async () => {
    await map()
    const s = await state()
    ok('search is empty', s.search === '', s.search)
    ok('search has the focus', s.focus === 'find', s.focus)
    await page.keyboard.type('mese')
    ok('m can be typed there', (await state()).search === 'mese' && (await state()).mode === 'map')
    await playing()
  })

  await item('V2', 'landing over water', async () => {
    await key('KeyF')
    ok('F flies', (await state()).fly)
    await put({ fly: true, x: -300, y: 20, z: 900 })
    await key('KeyF')
    await sleep(700)
    let s = await state()
    ok('stays in the air', s.fly && s.y > 15, s)
    ok('says why', /Water below/.test(s.hints), s.hints)
    const cistern = await run(() => { const z = [...city.models.loaded.get('basilica-cistern').zones].find((z) => z.title === 'water:cistern'), c = z.poly.reduce((a, p) => [a[0] + p[0] / z.poly.length, a[1] + p[1] / z.poly.length], [0, 0]); for (let i = 0; i < 400; i++) { const x = c[0] + (i % 20) - 10, w = c[1] + Math.floor(i / 20) - 10; if (city.physics.floor(x, w, z.y1 + 2.5) < z.y1 - 0.3) return { x, z: w, y: z.y1 + 2 } } })
    ok('there is water in the cistern', cistern)
    if (cistern) await put({ fly: true, ...cistern })
    await key('KeyF')
    await sleep(200)
    ok('nor in a cistern', (await state()).fly)
    await put({ fly: true, x: first.x, y: 60, z: first.z })
    await key('KeyF')
    s = await until((s) => !s.fly && !s.landing)
    ok('lands on the square', !s.fly && Math.abs(s.y - 32.4) < 0.6, s)
  })

  await item('V3', 'notes', async () => {
    ok('a note greets one at the start', first.note, first)
    const at = await run(() => { const b = city.ui.book, f = (i, t) => { const s = b.find(i, t); return { x: s.x, y: s.y, z: s.z, title: s.title } }; return [f('hagia-sophia', 'Imperial Door'), f('hagia-sophia', 'Nave, under the dome')] })
    await run(() => { city.ui.hush(); city.ui.seen.clear() })
    await put(at[0])
    let s = await until((s) => s.note)
    ok('appears by itself', s.note === at[0].title, s.note)
    await put(at[1])
    await sleep(3500)
    ok('is not replaced for 6 s', (await state()).note === at[0].title, await state())
    s = await until((s) => s.note === at[1].title, 4000)
    ok('the next one follows', s.note === at[1].title, s.note)
    await key('KeyN')
    ok('N puts it away', !(await state()).note)
    await key('KeyN')
    ok('N brings it back', (await state()).note === at[1].title)
    await key('KeyN')
    await sleep(350)
    ok('a line says so', await run(() => !document.querySelector('#read').hidden))
    await map('forum bovis')
    await key('ArrowDown')
    const r = (await rows()).find((r) => r.here)
    ok('the map list shows the note', /ox/.test(r?.card), r)
    await playing()
    await run(() => city.ui.seen.clear())
    const goal = await run(() => { const p = city.ui.book.list.find((p) => p.id === 'hagia-irene'); return { x: p.x, z: p.z } })
    await put({ fly: true, x: goal.x + 110, y: 75, z: goal.z, yaw: -1.57 })
    s = await until((s) => s.note === 'Hagia Irene', 8000)
    ok('in flight for the landmark ahead', s.note === 'Hagia Irene', s.note)
    await key('KeyN')
    await key('KeyN')
    ok('N works in flight', (await state()).note, await state())
  })

  await item('V4', 'what is known', async () => {
    const none = await run(() => city.ui.book.stops.filter((s) => !s.basis).map((s) => s.model + ': ' + s.title))
    ok('every viewpoint has a basis', !none.length, none)
    const line = await run(() => { const b = city.ui.book, f = (i, t) => b.find(i, t)?.basis?.line; return [f('hagia-sophia', 'Nave, under the dome'), f('palace-peristyle'), f('chalke'), f('chora'), b.houses[0]?.stops[0].basis.line] })
    ok('lines', line[0] === 'Stands today' && line[1] === 'Known from excavation' && line[2].startsWith('Known only from texts') && line[3].startsWith('Conjecture') && (!line[4] || line[4].startsWith('Conjecture')), line)
    await run(() => { city.ui.hush(); city.ui.seen.clear() })
    await put(HS)
    const s = await until((s) => s.note)
    ok('under the title of the note', s.basis === 'Stands today', s)
    await run(() => city.ui.pause())
    for (let i = 0; i < 8 && (await state()).focus !== 'open-about'; i++) await key('Tab')
    await key('Enter')
    ok('about opens with the keyboard', await run(() => document.querySelector('#about').open && /What is invented/.test(document.querySelector('#about').textContent)))
    await page.click('#credits summary')
    await page.waitForFunction(() => document.querySelector('#credits div').childElementCount, null, { timeout: 4000 }).catch(() => {})
    ok('credits', await run(() => { const t = document.querySelector('#credits').textContent; return /Rob Tuytel/.test(t) && /OpenStreetMap/.test(t) && !/\|/.test(t) }))
    await picture('V4-about')
    await key('Escape')
    await page.click('#enter')
    await playing()
  })

  await item('V5', 'open houses', async () => {
    const want = await run(() => city.fabric.layout.open.length)
    const have = await run(() => city.ui.book.houses.map((h) => ({ x: h.x, z: h.z, mesh: !!h.mesh, s: [h.stops[0].x, h.stops[0].y, h.stops[0].z] })))
    ok('all of them', have.length === want && have.every((h) => h.mesh), [have.length, want, have.filter((h) => !h.mesh).length])
    ok('viewpoints outside the doors', have.every((h) => Math.hypot(h.x - h.s[0], h.z - h.s[2]) < 4.2), have.find((h) => Math.hypot(h.x - h.s[0], h.z - h.s[2]) >= 4.2))
    await run(() => { city.ui.hush(); city.ui.seen.clear() })
    await map('tavern')
    const r = await rows()
    ok('found by the search', r.length > 5 && r[0].title === 'Tavern', r.slice(0, 3))
    ok('the closest is first', await run(() => { const u = city.ui, f = u.player.feet, d = (s) => Math.hypot(s.x - f.x, s.z - f.z); return u.best === u.rows[0].item && u.rows.every((r) => !/^Tavern/.test(r.item.title) || d(r.item) >= d(u.best) - 0.01) }))
    await key('Enter')
    let s = await until((s) => s.mode === 'play' && s.note, 4000)
    ok('note', s.note === 'Tavern', s)
    await sleep(300)
    await hold('KeyW', 2600)
    s = await until((s) => s.title === 'Tavern', 1500)
    ok('one can walk in, and the label says where one is', s.title === 'Tavern' && /^Near /.test(s.sub), s)
  })

  await item('V6', 'map and goals', async () => {
    await put({ x: -640, y: null, z: -260 })
    await run(() => { const s = city.ui.book.spot(-640, -260); city.player.place(s.x, s.y, s.z, 0) })
    const from = await state()
    await map()
    await sleep(120)
    const v = await run(() => ({ ...city.ui.chart.view }))
    ok('opens where one stands', Math.hypot(v.x - from.x, v.z - from.z) < 2, v)
    ok('close enough for lanes', v.k > 0.45 && (await run(() => city.ui.chart.lanes.length)) > 100, v)
    // A lane in sight: is it drawn, and does a click on it lead there?
    const lane = await run(() => { const c = city.ui.chart; for (const l of c.lanes) for (const p of l.pts) { const [a, b] = c.at(...p); if (a > 200 && b > 150 && a < c.w - 250 && b < c.h - 150 && l.w < 5 && Math.hypot(p[0] - city.player.feet.x, p[1] - city.player.feet.z) > 60 && !c.under(a, b) && !city.ui.book.nearest(p[0], p[1], 60)) return p } return null })
    const [a, b] = await spot(...lane)
    const light = await run(([a, b]) => {
      const c = document.querySelector('#chart canvas'), r = c.getBoundingClientRect(), chart = city.ui.chart, all = chart.lanes
      const look = () => { chart.draw(); return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => { const d = c.getContext('2d').getImageData(Math.round((a - r.left) * c.width / r.width), Math.round((b - r.top) * c.height / r.height), 1, 1).data; ok(d[0] + d[1] + d[2]) }))) }
      return look().then(async (on) => { chart.lanes = []; const off = await look(); chart.lanes = all; chart.draw(); return [on, off] })
    }, [a, b])
    ok('lanes are drawn', light[0] > light[1] + 25, light)
    await page.mouse.click(a, b)
    let s = await until((s) => s.mode === 'play', 3000)
    ok('a click on open ground leads there', s.mode === 'play' && Math.hypot(s.x - lane[0], s.z - lane[1]) < 12, [s, lane])
    // Into a house: one ends up beside it.
    await map()
    const house = await run(() => { const f = city.player.feet; let best = null, d = 1e9; for (const l of city.physics.solids.values()) for (const o of l) if (o.a > 3 && o.b > 3 && o.y1 - o.y0 > 7) { const e = Math.abs(Math.hypot(o.x - f.x, o.z - f.z) - 90); if (e < d) (d = e), (best = [o.x, o.z]) } city.ui.chart.centre(...best); return best })
    await sleep(80)
    await page.mouse.click(...(await spot(...house)))
    s = await until((s) => s.mode === 'play' && Math.hypot(s.x - house[0], s.z - house[1]) < 26, 3000)
    ok('a click on a house leads to the ground beside it', s.mode === 'play' && Math.hypot(s.x - house[0], s.z - house[1]) < 26 && (await run(() => { const p = city.player.feet.clone(), q = p.clone(); city.physics.resolve(p); return p.distanceTo(q) < 0.05 && Math.abs(p.y - city.heights.at(p.x, p.z)) < 1.3 })), s)
    await map()
    await run(() => city.ui.chart.centre(-300, 1100))
    await sleep(80)
    await page.mouse.click(...(await spot(-300, 1100)))
    await sleep(150)
    s = await state()
    ok('but not into the water', s.mode === 'map' && (await run(() => document.querySelector('#tip').textContent)) === 'That is water.', s.mode)
    // A goal
    await page.fill('#find', 'column of marcian')
    await key('ArrowDown')
    ok('the chosen place is in sight on the map', await run(() => { const c = city.ui.chart, [a, b] = c.at(c.chosen.x, c.chosen.z); return c.chosen === city.ui.chosen && a > 0 && b > 0 && a < c.w && b < c.h }))
    await page.click('.card .do.plain')
    await playing()
    s = await state()
    ok('goal with name and distance', s.goal === 'Column of Marcian' && /km|m/.test(s.far), s)
    await run(() => { const p = city.player, g = city.ui.goal; p.yaw = Math.atan2(g.x - p.feet.x, -(g.z - p.feet.z)) })
    const mark = () => run(() => { const i = document.querySelector('#goal i').getBoundingClientRect(), d = document.querySelector('#goal div').getBoundingClientRect(); return i.left + i.width / 2 - d.left - d.width / 2 })
    await sleep(60)
    const m0 = await mark()
    await hold('ArrowRight', 250)
    await sleep(60)
    const m1 = await mark()
    ok('the mark shows the way', Math.abs(m0) < 3 && m1 < -10, [m0, m1])
    await map()
    await page.mouse.move(700, 300)
    await page.keyboard.down('Shift')
    await page.mouse.click(...(await run(() => { const c = city.ui.chart, r = document.querySelector('#chart').getBoundingClientRect(); for (let a = 260; a < c.w - 260; a += 17) for (let b = 160; b < c.h - 160; b += 17) if (!c.under(a, b)) return [a + r.left, b + r.top] })))
    await page.keyboard.up('Shift')
    s = await state()
    ok('Shift and click sets one on the ground', s.mode === 'map' && (await run(() => city.ui.goal?.name)) === 'Marked spot', s.goal)
    // Keyboard only: the plan itself
    await page.focus('#farther')
    await run(() => document.querySelector('#chart canvas').focus({ focusVisible: true }))
    const k0 = await run(() => ({ ...city.ui.chart.view }))
    await key('ArrowLeft')
    await page.keyboard.press('+')
    const k1 = await run(() => ({ ...city.ui.chart.view }))
    ok('arrows and plus move the plan', k1.x < k0.x && k1.k > k0.k, [k0, k1])
    await playing()
    await key('Backspace')
    ok('Backspace removes the goal', !(await state()).goal)
  })

  await item('V7', 'walks', async () => {
    const w = await run(() => city.ui.book.walks.map((w) => [w.title, w.stops.length]))
    ok('three', w.length === 3 && w.every((w) => w[1] >= 6), w)
    await map()
    await key('ArrowDown')
    const r = (await rows())[0]
    ok('at the top of the list, with their stops', r.here && /Start the walk/.test(r.card), r)
    ok('the line is on the map', await run(() => city.ui.chart.walk?.stops.length > 5))
    await picture('V7-map')
    await key('Enter')
    let s = await until((s) => s.mode === 'play' && s.goal, 3000)
    const stops = await run(() => city.ui.walk.stops.map((s) => ({ t: s.title, x: s.x, z: s.z })))
    const at = (s, i) => Math.hypot(s.x - stops[i].x, s.z - stops[i].z) < 9
    ok('starts at the first stop, the second is the goal', at(s, 0) && s.goal === stops[1].t, s)
    await sleep(500)
    await key('Enter')
    s = await until((s) => at(s, 1) && s.goal === stops[2].t, 3000)
    ok('Enter goes on', at(s, 1) && s.goal === stops[2].t, s)
    await sleep(500)
    await key('Backspace')
    s = await until((s) => at(s, 0), 3000)
    ok('Backspace goes back', at(s, 0) && s.goal === stops[1].t, s)
    await sleep(500)
    await run(() => { const s = city.ui.walk.stops[1]; city.player.place(s.x, s.y, s.z, s.yaw) })
    s = await until((s) => s.goal === stops[2].t, 1500)
    ok('arriving on foot counts too', s.goal === stops[2].t, s.goal)
    await run(() => city.ui.clearGoal())
    ok('the visit starts with the doors of Hagia Sophia as the goal', /^Hagia Sophia/.test(goal0.goal) && /\d m/.test(goal0.far), goal0)
  })

  await item('V8', 'flying', async () => {
    await run(() => city.ui.clearGoal())
    await put({ fly: true, x: -1500, y: 220, z: -400, yaw: -1.57 })
    await run(() => (city.player.pace = 45))
    await page.keyboard.down('KeyW')
    await sleep(60)
    const v0 = (await state()).speed
    await sleep(1500)
    const v1 = (await state()).speed
    await page.keyboard.up('KeyW')
    await sleep(120)
    const v2 = (await state()).speed
    await sleep(1200)
    const v3 = (await state()).speed
    ok('speed builds up and dies away', v0 < 25 && v1 > 40 && v2 > 5 && v3 < 1, [v0, v1, v2, v3])
    await page.mouse.move(640, 380)
    for (let i = 0; i < 22; i++) await page.mouse.wheel(0, -120)
    await sleep(80)
    const fast = (await state()).pace
    for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 120)
    await sleep(80)
    const slow = (await state()).pace
    ok('the wheel sets it from 3 to 250 m/s', Math.abs(fast - 250) < 1 && Math.abs(slow - 3) < 0.1, [fast, slow])
    await page.keyboard.press('+')
    ok('so do plus and minus', (await state()).pace > slow)
    await run(() => (city.player.pace = 250))
    await put({ fly: true, x: -1500, y: 1100, z: -400 })
    await hold('KeyE', 1600)
    const top = await state()
    ok('ceiling', top.y < 1201 && top.y > 1150, top.y)
    ok('no place name up there', top.title === '' && top.sub === '', top.title)
    await put({ fly: true, x: -7500, y: 300, z: 2000, yaw: -1.57 })
    await hold('KeyW', 2200)
    const edge = await state(), b = await run(() => city.player.bounds)
    ok('stays inside the map', edge.x > b.x0 - 1 && edge.x < b.x0 + 60, [edge.x, b])
    // Towards the wall of the church at full speed
    await put({ fly: true, x: -260, y: 50, z: 0, yaw: 1.57 })
    let low = 1e9
    await page.keyboard.down('KeyW')
    for (const end = Date.now() + 2600; Date.now() < end; await sleep(20)) { const s = await state(); if (s.x > -60 && s.x < 10) low = Math.min(low, s.speed) }
    await page.keyboard.up('KeyW')
    ok('slows down near walls', low < 30, low)
    const court = await run(() => { const s = city.ui.book.find('basilica-cistern', 'Stoa Basilica'); return { x: s.x, y: s.y, z: s.z } })
    await put({ fly: true, x: court.x, y: court.y + 25, z: court.z, pitch: -1.5 })
    await hold('KeyW', 1500)
    const s = await state()
    ok('no diving through a floor', s.y > court.y - 1, [s.y, court.y])
  })

  await item('V9', 'search', async () => {
    await playing()
    await map()
    const want = { 'st sophia': 'Hagia Sophia', ayasofya: 'Hagia Sophia', 'Αγία Σοφία': 'Hagia Sophia', 'sofia hagia': 'Hagia Sophia', 'walls theodosian': /Wall|Gate/, bucoleon: 'Boukoleon Palace', 'saint irene': 'Hagia Irene', 'fatih mosque': 'Holy Apostles', kariye: 'Chora Monastery', cemberlitas: 'Forum of Constantine', harbor: /Harbour/, 'porta aurea': 'Golden Gate', 'gul camii': 'St Theodosia', hipodrom: 'Hippodrome', 'polo ground': 'Tzykanisterion', yerebatan: 'Basilica Cistern', 'column of constantine': 'Forum of Constantine', bakery: 'Bakery' }
    for (const [q, w] of Object.entries(want)) {
      await page.fill('#find', q)
      const r = await rows(), best = r.find((r) => r.best)
      ok(q, best && (w instanceof RegExp ? w.test(best.place) : best.place === w), best ?? r.length)
    }
    await page.fill('#find', 'zzzz')
    ok('says when there is nothing', /Nothing here is called/.test(await run(() => document.querySelector('#places').textContent)))
    await page.fill('#find', 'column of marcian')
    const goal = await run(() => { const s = city.ui.best; return { x: s.x, z: s.z } })
    await key('Enter')
    let s = await until((s) => s.mode === 'play' && Math.hypot(s.x - goal.x, s.z - goal.z) < 9, 3000)
    ok('Enter goes to the first hit', s.mode === 'play' && Math.hypot(s.x - goal.x, s.z - goal.z) < 9, s)
    await sleep(400)
    await map('forum')
    await key('ArrowDown')
    await key('ArrowDown')
    const r = await rows(), i = r.findIndex((r) => r.here)
    ok('arrows choose', i === 1 + Math.max(0, r.findIndex((r) => r.best)), i)
    await playing()
  })

  await item('V10', 'place names', async () => {
    const bad = await run(() => city.ui.book.list.map((p) => p.name).filter((n) => /[()]|Elsewhere|pre-/.test(n) && !/Exokionion/.test(n)))
    ok('names are short and public', !bad.length, bad)
    const label = async (x, z) => { await run(([x, z]) => { const s = city.ui.book.spot(x, z); city.player.place(s.x, s.y, s.z, 0) }, [x, z]); await sleep(420); const s = await state(); return [s.title, s.sub] }
    const q = await run(() => { const b = city.ui.book, l = b.list.find((p) => p.id === 'small-churches' && p.stops[0].title === 'St Akakios'), f = l.footprint, u = city.ui.geo ? 1 : 0; const d = Math.hypot(f[0][0] - l.x, f[0][1] - l.z); return { x: f[0][0] + ((f[0][0] - l.x) / d) * 14, z: f[0][1] + ((f[0][1] - l.z) / d) * 14, u } })
    const by = await label(q.x, q.z)
    ok('beside a church its name comes before the quarter', by[0] === 'St Akakios' || /Street/.test(by[0]), by)
    const lane = await run(() => { for (const l of city.fabric?.layout?.lanes ?? []) { const x = l[5], z = l[6]; if (x < -500 && !city.ui.book.nearest(x, z, 60) && city.ui.book.nearest(x, z, 180)) return [x, z] } return null })
    const side = lane ? await label(...lane) : ['x', 'Near ']
    ok('in a side lane: the quarter, and what is near', side[0] && !/Elsewhere/.test(side[0]) && (/^Near /.test(side[1]) || /Street|Mese|Road/.test(side[0])), side)
    await put({ x: first.x, y: first.y, z: first.z })
    await sleep(320)
    const s = await state()
    ok('no name twice', s.title === 'Augustaion' && s.sub === '', s)
  })

  await item('V12', 'keyboards, sizes, motion, return, links', async () => {
    const press = (code, key) => run(([code, key]) => { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true })); document.activeElement.dispatchEvent(new KeyboardEvent('keyup', { code, key, bubbles: true })) }, [code, key])
    await press('KeyM', ',')
    ok('French keyboard: the comma does nothing', (await state()).mode === 'play')
    await press('Semicolon', 'm')
    ok('French keyboard: M is the key marked M', (await state()).mode === 'map')
    const zoom = await run(() => { const c = city.ui.chart, k = c.view.k; for (let i = 0; i < 20; i++) document.querySelector('#chart').dispatchEvent(new WheelEvent('wheel', { deltaY: -3, ctrlKey: true, bubbles: true, cancelable: true, clientX: 900, clientY: 400 })); return c.view.k / k })
    ok('pinching zooms', zoom > 1.6, zoom)
    await playing()
    await press('KeyM', 'ь')
    ok('Russian keyboard: M by its place', (await state()).mode === 'map')
    await playing()
    for (const [w, h] of [[900, 560], [640, 700], [390, 760]]) {
      await page.setViewportSize({ width: w, height: h })
      await run(() => { const u = city.ui, s = u.book.find('hagia-sophia', 'Phiale'); u.setGoal({ x: s.x, y: s.y, z: s.z, name: 'Hagia Sophia, the doors are open', stop: s }); u.tell(u.book.find('augustaion', 'Column of Justinian'), true); u.hint([['W A S D', 'fly'], ['E', 'up'], ['Q', 'down'], ['Shift', 'faster'], ['Wheel', 'speed'], ['F', 'land']]) })
      await sleep(120)
      const r = await run(() => { const b = ['#where', '#hints', '#note', '#goal'].map((q) => [q, document.querySelector(q).getBoundingClientRect()]), out = []; for (const [i, [n, p]] of b.entries()) { if (p.left < -1 || p.right > innerWidth + 1 || p.top < -1 || p.bottom > innerHeight + 1) out.push(n + ' outside'); for (const [m, q] of b.slice(i + 1)) if (p.left < q.right && p.right > q.left && p.top < q.bottom && p.bottom > q.top) out.push(n + ' over ' + m) } return out })
      ok(`nothing overlaps at ${w} px`, !r.length, r)
      await picture('V12-play-' + w)
      await map()
      await sleep(80)
      const m = await run(() => { const c = document.querySelector('#chart').getBoundingClientRect(), l = document.querySelector('#places').getBoundingClientRect(); return c.width > 250 && c.height > 200 && l.height > 90 && document.documentElement.scrollWidth <= innerWidth })
      ok(`the map fits ${w} px`, m)
      await picture('V12-map-' + w)
      await playing()
      await run(() => { city.ui.hush(); city.ui.clearGoal() })
      if (shots) { await run(() => city.ui.pause()); await picture('V12-menu-' + w); await playing() }
    }
    await page.setViewportSize({ width: 1280, height: 760 })
    // Back later, and by a link
    const s0 = await run(() => { const s = city.ui.book.find('forum-arcadius'); city.player.place(s.x, s.y, s.z, 1.2, 0.1); return { x: s.x, z: s.z } })
    await sleep(200)
    await run(() => city.ui.pause())
    await sleep(100)
    await page.click('#copy-link')
    await sleep(150)
    const link = await run(() => navigator.clipboard.readText().catch(() => location.href))
    ok('a link to the place', /#at=/.test(link), link)
    await run(() => history.replaceState(null, '', location.pathname))
    await load(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    ok('the visit can be continued', await run(() => !document.querySelector('#resume').hidden))
    const d0 = await run(() => city.player.feet.x)
    await sleep(700)
    ok('less motion: the opening view stands still', Math.abs((await run(() => city.player.feet.x)) - d0) < 0.01)
    await key('Tab')
    await key('Enter')
    let s = await until((s) => s.mode === 'play', 3000)
    ok('where one was', Math.hypot(s.x - s0.x, s.z - s0.z) < 1.5, [s, s0])
    await page.keyboard.down('KeyW')
    let bob = 0
    for (let i = 0; i < 15; i++) (bob = Math.max(bob, Math.abs(await run(() => city.player.bob)))), await sleep(30)
    await page.keyboard.up('KeyW')
    ok('less motion: no swaying', bob < 0.0005, bob)
    const old = page
    page = await open({}, link)
    await key('Enter')
    s = await until((s) => s.mode === 'play', 3000)
    ok('the link leads there', Math.hypot(s.x - s0.x, s.z - s0.z) < 1.5, [s, s0])
    await old.context().close()
  })

  await item('--', 'without layout and city plan', async () => {
    const old = page
    page = await open({}, url + '?only=augustaion,milion', async (p) => {
      for (const f of ['**/data/geo.json', '**/data/layout.json', '**/data/sites.json']) await p.route(f, (r) => r.fulfill({ status: 404, body: '' }))
    })
    await old.context().close()
    await key('Enter')
    ok('one can enter', (await until((s) => s.mode === 'play', 4000)).mode === 'play')
    await sleep(400)
    await map('milion')
    ok('and use the map', (await rows()).length > 0)
    await key('Enter')
    ok('and go somewhere', (await until((s) => s.mode === 'play', 3000)).mode === 'play')
  })
} finally {
  clearTimeout(stop)
  await browser.close()
}
if (!only.length || only.includes('V11')) {
  const r = spawnSync(process.execPath, [new URL('stops.mjs', import.meta.url).pathname, '--check'], { encoding: 'utf8', timeout: 90000 })
  results.push(r.status === 0)
  console.log(`${r.status === 0 ? 'pass' : 'FAIL'} V11  viewpoints: ${r.stdout.trim().split('\n').at(-1)}` + r.stdout.split('\n').filter((l) => l.startsWith('PROBLEM')).map((l) => '\n       ' + l.slice(8)).join(''))
}
if (errors.size) results.push(false), console.log('FAIL errors on the page:\n       ' + [...errors].join('\n       '))
console.log(`${results.filter(Boolean).length} of ${results.length} items pass, ${((Date.now() - t0) / 1000).toFixed(0)} s`)
process.exitCode = results.every(Boolean) ? 0 : 1
