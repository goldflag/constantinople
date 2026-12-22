import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { pathToFileURL } from 'node:url'
const standalone = process.argv.includes('--standalone')
const base = standalone
  ? pathToFileURL('portable/Hagia Sophia.html').href
  : process.env.URL || 'http://127.0.0.1:4173/'
const out = '.impeccable/review' + (standalone ? '/standalone' : '')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const issues = []
async function openDevice(width, height, mobile = false, path = '') {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    offline: standalone,
    deviceScaleFactor: mobile ? 2 : 1,
  })
  page.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text().slice(0, 640))
  })
  page.on('pageerror', (err) => issues.push(err.message))
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    const app = new URL(base)
    if (url.origin !== app.origin || (standalone && url.pathname !== app.pathname)) {
      issues.push('Unexpected remote request to ' + route.request().url())
      return route.abort()
    }
    return route.continue()
  })
  await page.goto(base + path)
  await page.locator('#loader.ready').waitFor({ state: 'attached' })
  await page.waitForTimeout(650)
  return page
}
async function snapshot(page, name) {
  await page.waitForTimeout(530)
  await page.screenshot({ path: out + '/' + name + '.png', scale: 'css' })
}
// Compare the foreground colours to the brightest background pixel in each
// text box, even if that pixel happens to sit between two letters.
async function checkContrast(page, name) {
  const hidden = await page.addStyleTag({ content: '.identity > * {visibility: hidden !important}' })
  const picture = await loadImage(await page.screenshot({ scale: 'css' }))
  await hidden.evaluate((style) => style.remove())
  const ctx = createCanvas(picture.width, picture.height).getContext('2d')
  ctx.drawImage(picture, 0, 0)
  function luminance(r, g, b) {
    const linear = (v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4)
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
  }
  for (const [selector, minimum] of [
    ['h1', 3],
    ['.date', 4.5],
  ]) {
    const element = page.locator(selector)
    const { x, y, width, height } = await element.boundingBox()
    const color = await element.evaluate((e) => getComputedStyle(e).color.match(/\d+/g).map(Number))
    const { data } = ctx.getImageData(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height))
    let peak = 0
    for (let i = 0; i < data.length; i += 4) {
      peak = Math.max(peak, luminance(data[i], data[i + 1], data[i + 2]))
    }
    const ratio = (luminance(...color) + 0.05) / (peak + 0.05)
    console.log(name, selector, 'contrast', ratio.toFixed(2))
    assert.ok(ratio >= minimum)
  }
}
try {
  const touch = await openDevice(390, 844, true)
  const client = await touch.context().newCDPSession(touch)
  const drag = async (x, y, endX, endY, hold = 0) => {
    function send(type, x, y) {
      const touchPoints = type === 'touchEnd' ? [] : [{ x, y, id: 2 }]
      return client.send('Input.dispatchTouchEvent', { type, touchPoints })
    }
    await send('touchStart', x, y)
    for (let i = 1; i <= 8; i++) {
      await send('touchMove', x + ((endX - x) * i) / 8, y + ((endY - y) * i) / 8)
      await touch.waitForTimeout(17)
    }
    await touch.waitForTimeout(hold)
    await send('touchEnd')
  }
  await snapshot(touch, 'touch')
  await touch.tap('#where')
  await touch.waitForTimeout(390)
  await drag(183, 635, 183, 204)
  await touch.waitForTimeout(700)
  const scroll = await touch.evaluate(() => document.querySelector('#content').scrollTop)
  console.log('touch guide scroll', scroll)
  assert.ok(scroll > 40)
  await touch.tap('button[data-index="9"]')
  await snapshot(touch, 'touch-gallery')
  await checkContrast(touch, 'touch-gallery')
  assert.equal(await touch.locator('#current').innerText(), 'West Gallery')
  for (const [index, direction] of [
    [10, 'North'],
    [11, 'South'],
  ]) {
    await touch.tap('#where')
    await touch.tap('button[data-index="' + index + '"]')
    await snapshot(touch, 'touch-' + direction.toLowerCase())
    assert.equal(await touch.locator('#current').innerText(), direction + ' Gallery')
  }
  await touch.tap('#where')
  await touch.tap('button[data-index="0"]')
  await touch.waitForTimeout(600)
  const stick = await touch.locator('#pad').boundingBox()
  await drag(stick.x + 50, stick.y + 50, stick.x + 50, stick.y + 9, 2190)
  await snapshot(touch, 'touch-fountain')
  console.log('touch forward', await touch.locator('#current').innerText())
  assert.equal(await touch.locator('#current').innerText(), 'The Fountain')
  const initial = await touch.locator('#needle').getAttribute('style')
  await drag(238, 440, 317, 390)
  await touch.waitForTimeout(400)
  assert.notEqual(initial, await touch.locator('#needle').getAttribute('style'))
  await touch.close()
  const page = await openDevice(1366, 768)
  await snapshot(page, 'production')
  await page.click('#help')
  console.log(await page.locator('#content p').last().innerText())
  await page.keyboard.press('Escape')
  if (standalone) {
    await page.keyboard.press('v')
    await page.locator('#sound[aria-pressed="true"]').waitFor()
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await page.locator('#current').filter({ hasText: 'The Nave' }).waitFor({ timeout: 20000 })
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    console.log('Offline entry', await page.locator('#current').innerText())
  }
  await page.click('#fullscreen')
  await page.waitForTimeout(250)
  console.log('fullscreen', await page.evaluate(() => !!document.fullscreenElement))
  assert.ok(await page.evaluate(() => !!document.fullscreenElement))
  await page.keyboard.press('f')
  await page.waitForTimeout(290)
  assert.ok(await page.evaluate(() => !document.fullscreenElement))
  await page.keyboard.press('0')
  await snapshot(page, 'production-gallery')
  await checkContrast(page, 'production-gallery')
  assert.equal(await page.locator('#current').innerText(), 'West Gallery')
  for (const [key, direction] of [
    ['n', 'North'],
    ['p', 'South'],
  ]) {
    await page.keyboard.press(key)
    await snapshot(page, 'production-' + direction.toLowerCase())
    assert.equal(await page.locator('#current').innerText(), direction + ' Gallery')
  }
  await page.close()
  const gl = await openDevice(1240, 760, false, '?gl')
  await gl.keyboard.press('5')
  await snapshot(gl, 'compatibility')
  await checkContrast(gl, 'compatibility')
  await gl.click('#help')
  assert.match(await gl.locator('#content').innerText(), /WebGL 2/)
  await gl.close()
  console.log('Browser issues', issues.length)
  assert.deepEqual(issues, [])
} finally {
  if (issues.length) console.error(issues.slice(0, 6))
  await browser.close()
}
