import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--disable-background-timer-throttling', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({
  viewport: { width: +process.env.W || 1440, height: +process.env.H || 900 },
  deviceScaleFactor: 1,
})
page.on('console', (m) => {
  if (m.type() != 'debug') console.log(m.text().slice(0, 1900))
})
page.on('pageerror', (e) => console.log(e))
page.on('requestfailed', (req) => console.log(req.url(), req.failure()))
try {
  await page.goto('http://127.0.0.1:5173/?inspect&' + (process.env.Q || '').replace(/^\?/, ''))
  console.log(
    await page.evaluate(async () => {
      const a = await navigator.gpu?.requestAdapter()
      const i = a?.info
      return [i?.vendor, i?.device, i?.architecture, i?.description]
    }),
  )
  await page.waitForFunction(() => window.walk, null, { timeout: 30000 })
  await page.waitForTimeout(1600)
  for (let stop of process.argv.slice(2).length ? process.argv.slice(2) : ['init']) {
    const [name, ...v] = stop.split(',')
    if (v.length) await page.evaluate((args) => window.goto(...args), v.map(Number))
    await page.waitForTimeout(460)
    await page.screenshot({ path: '/tmp/' + name + '.jpg', quality: 94 })
  }
} finally {
  await browser.close()
}
