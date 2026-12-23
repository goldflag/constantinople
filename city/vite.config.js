import { copyFileSync, cpSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vite'

const here = (p) => new URL(p, import.meta.url).pathname
// The built page reads the packed files of tools/stream.mjs. They lie next to it in dist/city/, or anywhere else:
//   CITY_DATA=https://files.example.org/city/ npm run build     builds only the page; upload stream/ to that address (it must allow other origins to read, CORS)
const DATA = process.env.CITY_DATA

const packed = {
  name: 'packed-city',
  buildStart() {
    if (!existsSync(here('stream/city.json'))) this.error('stream/ is missing. Run: node tools/stream.mjs')
  },
  writeBundle({ dir }) {
    cpSync(here('public/fonts'), dir + '/fonts', { recursive: true })
    if (DATA) return
    mkdirSync(dir + '/city', { recursive: true })
    // Hard links where possible: a third of a gigabyte need not lie on the disk twice
    for (const f of readdirSync(here('stream'))) if (/^[A-Za-z0-9]{14}\.\w+$/.test(f)) try { linkSync(here('stream/' + f), `${dir}/city/${f}`) } catch { copyFileSync(here('stream/' + f), `${dir}/city/${f}`) }
  },
}
export default defineConfig(({ command }) => {
  const build = command === 'build', list = build && existsSync(here('stream/city.json')) ? JSON.parse(readFileSync(here('stream/city.json'))).list : null
  return {
    plugins: build ? [packed] : [],
    base: './',
    define: { __CITY__: JSON.stringify(build ? { dir: DATA ? DATA.replace(/\/?$/, '/') : './city/', list } : null) },
    // Several people and tools share this server: never reload a page under someone's feet.
    server: { hmr: false, watch: { ignored: [here('data') + '/**', here('stream') + '/**', '**/monuments/**', '**/tools/**'] } },
    build: { target: 'esnext', chunkSizeWarningLimit: 2500, copyPublicDir: false },
    worker: { format: 'es' },
    optimizeDeps: { include: ['three/webgpu', 'three/tsl', 'three-mesh-bvh'], entries: ['index.html'] },
  }
})
