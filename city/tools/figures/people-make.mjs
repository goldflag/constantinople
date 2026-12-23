// Everything about people in one go: sources, tools, surfaces, rigs with clips, dressed figures, things carried.
//   node people-make.mjs [id …]      ids: only these figures (rigs and things are always made anew)
//   PYTHON=…  a Python 3 with numpy (default: the one inside Blender)
// Sources (about 200 MB of downloads, once) go to .cache/figures; all of them are CC0 1.0, see data/credits.md. Only data is taken from them, nothing in them is run.
import fs from 'node:fs'
import { spawn, execFileSync } from 'node:child_process'
const here = new URL('.', import.meta.url).pathname, C = process.env.FIGURE_SRC ?? new URL('../../.cache/figures', import.meta.url).pathname, B = `${C}/build`, ids = process.argv.slice(2)
const PY = process.env.PYTHON ?? fs.globSync('/Applications/Blender.app/Contents/Resources/*/python/bin/python3.*').filter((f) => /python3\.\d+$/.test(f))[0] ?? 'python3', env = { ...process.env, FIGURE_SRC: C, PYTHONDONTWRITEBYTECODE: '1' }
const run = (cmd, args) => new Promise((ok, no) => { const p = spawn(cmd, args, { cwd: here, env, stdio: 'inherit' }); p.on('close', (c) => (c ? no(new Error(`${cmd} ${args[0]} ended with ${c}`)) : ok())) })
const load = async (url, to) => { console.log('fetching ' + url); const r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status); fs.writeFileSync(to, Buffer.from(await r.arrayBuffer())) }
fs.mkdirSync(B, { recursive: true })
if (!fs.existsSync(`${C}/targets`)) {
  await load('https://codeload.github.com/makehumancommunity/makehuman/tar.gz/refs/heads/master', `${C}/makehuman.tgz`)
  execFileSync('tar', ['-xzf', `${C}/makehuman.tgz`, '-C', C, '--strip-components=3', '--include=*/makehuman/data/targets/*', '--include=*/makehuman/data/3dobjs/base.obj', '--include=*/makehuman/data/rigs/default.mhskel', '--include=*/makehuman/data/rigs/default_weights.mhw'])
  for (const [a, b] of [['3dobjs/base.obj', 'base.obj'], ['rigs/default.mhskel', 'default.mhskel'], ['rigs/default_weights.mhw', 'default_weights.mhw']]) fs.renameSync(`${C}/${a}`, `${C}/${b}`)
}
if (!fs.existsSync(`${C}/system/skins`)) {
  await load('https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip', `${C}/system.zip`)
  execFileSync('unzip', ['-q', '-o', `${C}/system.zip`, 'skins/*', '-d', `${C}/system`])
}
for (const t of ['cloth', 'shade']) await run('clang++', ['-O3', '-std=c++17', '-march=native', `people-${t}.cpp`, '-o', `${B}/people-${t}`])
await run(PY, ['people_rigs.py', B])
await Promise.all([run('node', ['people-textures.mjs']), run('node', ['people-rig.mjs', B])])
const list = ids.length ? ids : execFileSync(PY, ['people_build.py', B, '--list'], { cwd: here, env }).toString().trim().split(/\s+/)
let i = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (i < list.length) await run(PY, ['people_build.py', B, list[i++]]) }))
await run('node', ['people.mjs', B, ...list])
await run('node', ['people-props.mjs', new URL('../../public/models/figures/rig-human.bin', import.meta.url).pathname])
