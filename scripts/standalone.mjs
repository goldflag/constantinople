// A second Vite build for a single, double-clickable file. Keep the normal
// server build split into cacheable assets for repeat visits.
import { build, normalizePath } from 'vite'
import { resolve } from 'node:path'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'

const dataUri = (file, type) => 'data:' + type + ';base64,' + readFileSync(file).toString('base64')
const art = {}
for (const name of readdirSync('public/art')) {
  if (!/\.(webp|jpg)$/.test(name)) continue
  art[name] = dataUri('public/art/' + name, name.endsWith('.jpg') ? 'image/jpeg' : 'image/webp')
}
const licences = readdirSync('public/licenses')
  .filter((name) => name.endsWith('.txt'))
  .map((name) => name + '\n' + readFileSync('public/licenses/' + name, 'utf8'))
  .join('\n\n')

const { output } = await build({
  configFile: false,
  base: './',
  build: {
    write: false,
    assetsInlineLimit: 200000,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
  plugins: [
    {
      name: 'standalone-artwork',
      transform(code, id) {
        if (id !== normalizePath(resolve('src/main.js'))) return
        // All TextureLoader requests go through this Three.js hook.
        return `import { DefaultLoadingManager } from 'three/webgpu'
        const artwork = JSON.parse(document.getElementById('artwork').textContent)
        DefaultLoadingManager.setURLModifier(url => artwork[url.split('/').at(-1)] ?? url)
        ${code}`
      },
    },
  ],
})

const html = output.find((file) => file.fileName === 'index.html').source
const js = output.find((file) => file.type === 'chunk' && file.isEntry).code
const css = output.find((file) => file.fileName.endsWith('.css')).source
const escapeEnd = (s) => s.replace(/<\/script/gi, '<\\/script')
const packed = html
  .replaceAll('./mark.svg', dataUri('public/mark.svg', 'image/svg+xml'))
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () =>
      '<script id="artwork" type="application/json">' +
      JSON.stringify(art) +
      '</script>\n' +
      '<script type="text/plain" id="licenses">' +
      escapeEnd(licences) +
      '</script>\n' +
      '<script type="module">' +
      escapeEnd(js) +
      '</script>',
  )
  .replace('href="./">reload', 'href="?">reload')

if (!packed.includes('id="artwork"') || !packed.includes('<style>') || /(?:src|href)="\.\//.test(packed)) {
  throw new Error('Could not inline all app resources')
}
mkdirSync('portable', { recursive: true })
writeFileSync('portable/Hagia Sophia.html', packed)
console.log('Wrote portable/Hagia Sophia.html (' + (Buffer.byteLength(packed) / 1e6).toFixed(1) + ' MB)')
