import { chromium } from 'playwright-core'
import { writeFileSync } from 'node:fs'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 840, height: 525 } })
  page.on('pageerror', (e) => console.log(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 500))
  })
  await page.goto((process.env.URL || 'http://127.0.0.1:5173/') + '?inspect&basic&bake')
  await page.waitForFunction(() => window.walk)
  await page.evaluate(() => window.walk.moveControl.jump(4))
  await page.waitForTimeout(450)
  for (const [name, center] of [
    ['nave', [0, 4.25, -4]],
    ['aisle', [23.5, 4.4, 2.5]],
    ['atrium', [0, 3.1, 72.5]],
  ]) {
    const url = await page.evaluate(async (pos) => {
      const { capture } = await import('/scripts/probe.mjs')
      return capture(pos)
    }, center)
    const buffer = Buffer.from(url.split(',')[1], 'base64')
    if (buffer.length < 4096) throw Error('Empty reflection panorama')
    writeFileSync('public/art/' + name + '.webp', buffer)
    console.log('Captured', name, buffer.length)
  }
} finally {
  await browser.close()
}
