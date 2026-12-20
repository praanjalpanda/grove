// copies the web app into www/ with three.js and fonts bundled so the APK works offline
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const src = '..', out = 'www', nm = 'node_modules'
rmSync(out, { recursive: true, force: true })
mkdirSync(`${out}/vendor/fonts`, { recursive: true })
for (const p of ['css', 'js', 'assets', 'icon.svg', 'manifest.webmanifest']) cpSync(`${src}/${p}`, `${out}/${p}`, { recursive: true })

cpSync(`${nm}/three/build/three.module.js`, `${out}/vendor/three.module.js`)
cpSync(`${nm}/three/examples/jsm/controls/OrbitControls.js`, `${out}/vendor/addons/controls/OrbitControls.js`)
cpSync(`${nm}/three/examples/jsm/utils/BufferGeometryUtils.js`, `${out}/vendor/addons/utils/BufferGeometryUtils.js`)
cpSync(`${nm}/three/examples/jsm/loaders/GLTFLoader.js`, `${out}/vendor/addons/loaders/GLTFLoader.js`)
cpSync(`${nm}/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2`, `${out}/vendor/fonts/bricolage.woff2`)
cpSync(`${nm}/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2`, `${out}/vendor/fonts/figtree.woff2`)
writeFileSync(`${out}/vendor/fonts.css`, `@font-face { font-family: 'Bricolage Grotesque'; font-style: normal; font-display: swap; font-weight: 200 800; src: url(fonts/bricolage.woff2) format('woff2-variations') }
@font-face { font-family: 'Figtree'; font-style: normal; font-display: swap; font-weight: 300 900; src: url(fonts/figtree.woff2) format('woff2-variations') }
`)

let html = readFileSync(`${src}/index.html`, 'utf8')
const swaps = [
  [/<link rel="preconnect"[^>]*>\r?\n/g, ''],
  [/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="vendor/fonts.css">'],
  [/"three":"https:[^"]+"/, '"three":"./vendor/three.module.js"'],
  [/"three\/addons\/":"https:[^"]+"/, '"three/addons/":"./vendor/addons/"'],
]
for (const [from, to] of swaps) {
  if (!from.test(html)) throw new Error('index.html changed, update build.mjs: ' + from)
  html = html.replace(from, to)
}
writeFileSync(`${out}/index.html`, html)
console.log('www ready')
