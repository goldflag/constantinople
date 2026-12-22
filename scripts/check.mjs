import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'],
})
const dir = '.impeccable/review'
mkdirSync(dir, { recursive: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 600))
})
page.on('pageerror', (e) => errors.push(e.message))
async function capture(name) {
  await page.waitForTimeout(560)
  await page.screenshot({ path: dir + '/' + name + '.png' })
}
async function data() {
  return await page.evaluate(() => [
    document.getElementById('current').textContent,
    ...Object.values(window.walk.moveControl.player),
  ])
}
try {
  const time = Date.now()
  await page.goto((process.env.URL || 'http://127.0.0.1:5173/') + '?inspect')
  await page.waitForSelector('#loader.ready', { state: 'attached' })
  console.log(
    'load ms',
    Date.now() - time,
    await page.evaluate(() => [
      window.walk?.webgpu,
      window.walk?.renderer.backend.device?.adapterInfo?.architecture,
    ]),
  )
  await capture('desktop')
  assert.equal(await page.evaluate(() => window.walk.webgpu), true)
  const measure = async () =>
    console.log(
      'frames',
      await page.evaluate(async () => {
        const t = performance.now()
        for (let i = 0; i < 64; i++) await new Promise(requestAnimationFrame)
        return (64000 / (performance.now() - t)).toFixed(1)
      }),
    )
  await measure()
  await page.click('#where')
  await capture('guide')
  await page.click('[data-page=history]')
  await capture('history')
  await page.keyboard.press('Escape')
  await page.click('#help')
  await capture('controls')
  await page.keyboard.press('Escape')
  await page.click('#sound')
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('v')
  await page.keyboard.press('h')
  await page.waitForTimeout(310)
  assert.equal(await page.locator('#where').isVisible(), false)
  await page.keyboard.press('h')
  await page.mouse.click(600, 500)
  await page.waitForTimeout(300)
  console.log('mouse captured', await page.evaluate(() => !!document.pointerLockElement))
  await page.evaluate(() => document.exitPointerLock())
  await page.waitForTimeout(120)
  await page.mouse.move(620, 500)
  await page.mouse.down()
  await page.mouse.move(580, 469, { steps: 4 })
  await page.mouse.up()
  console.log('drag', await data())
  await page.keyboard.press('1')
  await page.waitForTimeout(650)
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.waitForFunction(() => window.walk.moveControl.player.z < 27, null, { timeout: 20000 })
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  console.log('entered', await data())
  await capture('walk-in')
  await measure()

  // Walk the actual ramp with the keyboard. Only the starting position
  // and the heading at each turn are set through the inspector.
  await page.evaluate(() => window.goto(-23, 1.72, 41.48, -Math.PI / 2, 0.13))
  async function walkTo(axis, end, yaw) {
    await page.evaluate((a) => {
      window.walk.moveControl.player.yaw = a
    }, yaw)
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await page.waitForFunction(
      ([axis, end]) => Math.abs(window.walk.moveControl.player[axis] - end) < 0.32,
      [axis, end],
      { timeout: 7000 },
    )
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
  }
  await walkTo('x', -32, -Math.PI / 2)
  assert.equal(await page.locator('#current').innerText(), 'Gallery Ramp')
  await capture('ramp')
  await page.keyboard.press('m')
  assert.match(await page.locator('#content p').innerText(), /slope 1 of 6/)
  assert.equal(await page.locator('.places button').first().getAttribute('data-index'), '9')
  await capture('ramp-guide')
  await page.keyboard.press('Escape')
  for (let i = 0; i < 3; i++) {
    await walkTo('x', -40.16, -Math.PI / 2)
    await walkTo('z', 34.86, 0)
    await walkTo('x', i === 2 ? -20 : -28.41, Math.PI / 2)
    if (i !== 2) await walkTo('z', 41.67, Math.PI)
  }
  assert.equal(await page.locator('#current').innerText(), 'West Gallery')
  console.log('Reached upper floor using ramp', await data())
  await capture('ramp-exit')

  for (let i = 0; i <= 9; i++) {
    await page.keyboard.press('' + i)
    await capture('stop-' + i)
    console.log(i, await data())
    assert.equal(await page.evaluate(() => window.walk.moveControl.zone), (i + 9) % 10)
  }
  for (const [key, name, index] of [
    ['n', 'north-gallery', 10],
    ['p', 'south-gallery', 11],
  ]) {
    await page.keyboard.press(key)
    await capture(name)
    assert.deepEqual(
      await page.evaluate(() => [window.walk.moveControl.zone, window.walk.moveControl.player.level]),
      [index, 'gallery'],
    )
  }
  await page.click('#where')
  assert.equal(await page.locator('.places button').count(), 12)
  await capture('promenade-guide')
  await page.keyboard.press('n')
  await page.waitForFunction(() => window.walk.moveControl.zone === 10)
  assert.equal(await page.locator('#panel').isVisible(), false)
  await page.waitForTimeout(750)
  await page.keyboard.press('h')
  await page.waitForTimeout(2650)
  for (const [name, ...pose] of [
    ['zoe', 20.17, 12.72, -25, 0, 0.255],
    ['capital', 12, 1.72, 2, 1.36, 0.91],
    ['apse', 0, 1.72, -13.6, 0, 0.83],
    ['sea', 57.64, 1.72, 73, 1.58, -0.02],
    ['marble', 4.6, 1.72, 54.3, -0.175, 0.615],
    ['promenade', 22.38, 12.72, 17, -0.13, 0.18],
    ['gallery-window', 0, 12.72, 33.67, Math.PI, 0.22],
  ]) {
    await page.evaluate((coords) => window.goto(...coords), pose)
    await capture(name)
  }
  await page.keyboard.press('h')
  await page.keyboard.press('1')
  await page.waitForTimeout(620)
  await page.setViewportSize({ width: 390, height: 844 })
  await capture('mobile')
  await page.click('#where')
  await capture('mobile-guide')
  await page.click('[data-index="4"]')
  await capture('mobile-nave')
  console.log('errors', errors.length, errors.slice(0, 4))
  assert.equal(errors.length, 0)
} catch (e) {
  console.log(e, errors.slice(0, 4), await data().catch(() => null))
  process.exitCode = 1
} finally {
  await browser.close()
}
