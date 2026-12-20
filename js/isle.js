// The Hollow Isle: an optional story, kept apart from everything else. Its currency is "light": one per focused
// hour you have ever done. Spending light restores the island; it never touches your focus history or insights.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildTree, kitReady } from './world.js'

const KEY = 'grove.isle'
const A = (key, name, cost, text) => ({ key, name, cost, text })
export const CHAPTERS = [
  { name: 'The Shore', intro: 'Out past your meadow there is an island that used to look like yours. Something dark settled over it: the trees went grey, the water turned black and the birds left. You can bring it back with the hours you have already put in.',
    outro: 'The beacon burns again. From the shore you can see a wall of thorns further in.',
    acts: [A('wreck', 'Clear the wrecked boats from the beach', 1, 'You haul the broken hulls up the sand and stack the planks for later.'),
      A('crows', 'Drive off the shadow crows', 1.5, 'The black birds lift off together and do not come back.'),
      A('tide', 'Lift the black tide from the shallows', 2, 'The dark water pulls back, and the shallows go clear and blue.'),
      A('beacon', 'Relight the old beacon', 3, 'The beacon catches. Its light reaches the middle of the island for the first time in years.')] },
  { name: 'The Thorns', intro: 'Brambles as tall as a person circle the middle of the island. Between them, black crystals hum quietly.',
    outro: 'The first green shoots in a long time. Past them, a lake that smells of tar.',
    acts: [A('brambles', 'Cut through the bramble wall', 3, 'The thorns come down in armfuls. There is a path behind them.'),
      A('stumps', 'Dig out the rotten stumps', 3, 'The old roots crumble. The soil under them is still good.'),
      A('crystals', 'Break the shadow crystals', 4, 'Each crystal cracks with a sound like ice. The hum stops.'),
      A('seedlings', 'Plant the first seedlings', 4, 'You set young trees where the crystals stood.')] },
  { name: 'The Lake', intro: 'The lake in the middle has gone thick and black, and a grey mist sits on it all day.',
    outro: 'Fish move under the surface again. Across the water, a village with no roofs.',
    acts: [A('tar', 'Drain the tar from the lake', 5, 'The tar sinks away and the water underneath is clean.'),
      A('mist', 'Burn off the grey mist', 5, 'The mist thins and the sky above the island turns blue at the edges.'),
      A('spring', 'Free the spring', 6, 'Fresh water bubbles up and starts to fill the lake.'),
      A('fish', 'Bring the fish back', 5, 'Small orange fish turn circles in the shallows.')] },
  { name: 'The Village', intro: 'The people who lived here left when the dark came. Their houses are still standing, just about.',
    outro: 'The village is lit and warm. Only the old gate and whatever is behind it remain.',
    acts: [A('bridge', 'Rebuild the bridge', 6, 'New planks across the stream. You can cross without getting wet.'),
      A('cottages', 'Mend the cottages', 8, 'Roofs back on, doors on their hinges, smoke from one chimney.'),
      A('well', 'Restore the well', 6, 'The bucket comes up full and clear.'),
      A('lanterns', 'Light the village lanterns', 6, 'A ring of small warm lights around the square.')] },
  { name: 'The Heart', intro: 'Behind a fallen gate, a black crystal the size of a house sits against a great dead tree. Everything dark on the island started here.',
    outro: 'The island is free. Birds are back, the tree is in leaf, and the light reaches the sea on every side. It is yours to visit whenever you like.',
    acts: [A('gate', 'Open the ruined gate', 10, 'The stones go back up into an arch.'),
      A('heart', 'Shatter the obsidian heart', 15, 'The heart splits down the middle and falls apart into dust.'),
      A('tree', 'Wake the great tree', 20, 'Leaves come out along every branch, faintly glowing.'),
      A('free', 'Free the island', 25, 'The last of the shadow lifts. Flowers open across the whole island.')] },
]
const ALL = CHAPTERS.flatMap(c => c.acts)
const read = () => { try { return { done: [], spent: 0, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { done: [], spent: 0 } } }
const write = st => localStorage.setItem(KEY, JSON.stringify(st))
const chapterOpen = (st, i) => i === 0 || CHAPTERS[i - 1].acts.every(a => st.done.includes(a.key))

// builds the island for a given set of finished actions; f is how restored it is overall
function build(done) {
  const has = k => done.includes(k), f = done.length / ALL.length, g = new THREE.Group()
  const M = (geo, color, pos, scale = [1, 1, 1], extra = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .85, ...extra })); m.position.set(...pos); m.scale.set(...scale); m.castShadow = m.receiveShadow = true; g.add(m); return m }
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 24), cone = new THREE.ConeGeometry(1, 1, 6), octa = new THREE.OctahedronGeometry(1), ico = new THREE.IcosahedronGeometry(1, 0)
  const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t)
  M(cyl, mix(0x4a3a52, 0x78a84e, f), [0, -.4, 0], [11, .8, 11])
  M(cyl, mix(0x2e2636, 0x9a8a68, f), [0, -1.6, 0], [10.4, 1.6, 10.4])
  M(new THREE.RingGeometry(11, 26, 48), has('tide') ? 0x2a7aa8 : 0x14101a, [0, -1.1, 0], [1, 1, 1], { side: THREE.DoubleSide }).rotation.x = -Math.PI / 2
  // shore
  if (!has('wreck')) for (let i = 0; i < 3; i++) M(box, 0x3a2e28, [8.6 + i * .3, .1, -3 + i * 2.2], [1.6, .4, .6], {}).rotation.set(.3, i, .2)
  M(cyl, 0x5a5560, [8.4, 1.4, 4], [.6, 2.8, .6])
  M(cyl, has('beacon') ? 0xffd27a : 0x2a2430, [8.4, 3, 4], [.7, .4, .7], has('beacon') ? { emissive: 0xffb040, emissiveIntensity: 2 } : {})
  // thorns, stumps, crystals, seedlings
  if (!has('brambles')) for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28; M(cone, 0x2a1e2e, [Math.cos(a) * 6, .7, Math.sin(a) * 6], [.4, 1.6, .4]).rotation.set(Math.sin(i) * .4, 0, Math.cos(i) * .4) }
  if (!has('stumps')) for (let i = 0; i < 6; i++) M(cyl, 0x3a2e28, [Math.cos(i * 1.7) * 4.5, .25, Math.sin(i * 1.7) * 4.5], [.35, .5, .35])
  if (!has('crystals')) for (let i = 0; i < 5; i++) M(octa, 0x3a1a5a, [Math.cos(i * 2.1 + 1) * 7.4, .9, Math.sin(i * 2.1 + 1) * 7.4], [.45, .9, .45], { emissive: 0x5a2a9a, emissiveIntensity: .8 })
  if (has('seedlings')) for (let i = 0; i < 8; i++) { const t = buildTree(['oak', 'birch', 'cherry', 'maple'][i % 4], Math.min(5, 1 + Math.floor(done.length / 5)), 'summer', false, i + 3); t.position.set(Math.cos(i * .8 + .3) * 7.6, 0, Math.sin(i * .8 + .3) * 7.6); g.add(t) }
  // lake
  M(cyl, has('tar') ? (has('spring') ? 0x3a9ac8 : 0x2a6a88) : 0x0c0a10, [-3.2, .02, 2.6], [2.4, .05, 2.4])
  if (has('spring')) M(cyl, 0xbfe8f8, [-3.2, .4, 2.6], [.15, .8, .15], { transparent: true, opacity: .7 })
  if (has('fish')) for (let i = 0; i < 4; i++) M(new THREE.SphereGeometry(1, 8, 6), 0xf08a4b, [-3.2 + Math.cos(i * 1.6) * 1.2, .1, 2.6 + Math.sin(i * 1.6) * 1.2], [.18, .1, .3])
  // village
  M(box, 0x6a5a48, [-1, .05, -4.8], [3.4, .1, .5])
  if (has('bridge')) M(box, 0x9a7a52, [-1, .25, -4.8], [3.6, .12, 1])
  else for (let i = 0; i < 3; i++) M(box, 0x4a3e32, [-2 + i * .9, .2, -4.8 + (i % 2) * .3], [.5, .08, .9])
  for (let i = 0; i < 3; i++) {
    const x = -5.2 + i * 1.9, z = -6.6 - (i % 2) * .5
    M(box, has('cottages') ? 0xe8dcc0 : 0x6a6470, [x, .5, z], [1.2, 1, 1.1])
    if (has('cottages')) M(cone, 0xb04a32, [x, 1.35, z], [1, .8, 1]).rotation.y = Math.PI / 4
  }
  if (has('well')) { M(cyl, 0x9a948a, [-3.3, .3, -4.6], [.45, .6, .45]); M(cone, 0x8a4a36, [-3.3, 1.2, -4.6], [.6, .4, .6]) }
  else M(ico, 0x55505a, [-3.3, .2, -4.6], [.5, .25, .5])
  for (let i = 0; i < 5; i++) { const a = -2.2 + i * .35; M(cyl, 0x3a3530, [Math.cos(a) * 6.5 - 1, .45, Math.sin(a) * 6.5 - 1], [.05, .9, .05]); M(box, has('lanterns') ? 0xffd98a : 0x3a3530, [Math.cos(a) * 6.5 - 1, .95, Math.sin(a) * 6.5 - 1], [.18, .22, .18], has('lanterns') ? { emissive: 0xffb040, emissiveIntensity: 1.6 } : {}) }
  // heart
  if (has('gate')) { for (const d of [-.8, .8]) M(box, 0xa8a498, [2.6 + d, .9, -1.4], [.35, 1.8, .35]); M(box, 0xa8a498, [2.6, 1.9, -1.4], [2, .3, .4]) }
  else for (let i = 0; i < 4; i++) M(box, 0x6a6470, [2 + i * .4, .2, -1.4 + (i % 2) * .4], [.5, .35, .4]).rotation.y = i
  const big = buildTree(has('tree') ? 'goldenoak' : 'oak', 5, has('tree') ? 'summer' : 'winter', !has('tree'), 9)
  big.scale.multiplyScalar(2.2); big.position.set(3.6, 0, 1.2); g.add(big)
  let heart = null
  if (!has('heart')) heart = M(octa, 0x140a1e, [2.6, 1.6, .6], [1.1, 1.8, 1.1], { emissive: 0x3a0a5a, emissiveIntensity: 1.2 })
  if (has('free')) for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 1.5 + (i % 9) * 1.05; M(new THREE.SphereGeometry(1, 6, 4), [0xf2c230, 0xf08ab0, 0xffffff, 0xa08af0][i % 4], [Math.cos(a) * r, .12, Math.sin(a) * r], [.12, .08, .12]) }
  return { g, heart, f }
}

let open = null
export async function openIsle({ hours, onClose }) {
  if (open) return
  await kitReady
  const el = document.createElement('section')
  el.className = 'isle'
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'The Hollow Isle')
  el.innerHTML = `<canvas aria-label="The Hollow Isle in 3D. Drag to look around."></canvas>
    <header class="isle-top"><button class="icon-btn" data-close aria-label="Back to your world">←</button><div><p class="eyebrow">The Hollow Isle</p><p class="isle-light"></p></div></header>
    <div class="isle-panel"><button class="isle-toggle" aria-expanded="true">Hide story</button><div class="isle-body"></div></div>`
  document.body.append(el)
  document.body.classList.add('isle-open')
  const canvas = el.querySelector('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .1, 400), controls = new OrbitControls(camera, canvas)
  Object.assign(controls, { enableDamping: true, maxPolarAngle: 1.35, minDistance: 10, maxDistance: 60, enablePan: false })
  camera.position.set(22, 17, 27)
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1), sun = new THREE.DirectionalLight(0xffffff, 2)
  sun.position.set(-10, 20, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15 })
  scene.add(hemi, sun)
  scene.fog = new THREE.Fog(0x2a2036, 20, 80)
  let st = read(), cur = null, raf = 0, t = 0, pop = 1
  const fresh = () => {
    if (cur) scene.remove(cur.g)
    cur = build(st.done); scene.add(cur.g)
    const f = cur.f, mist = st.done.includes('mist') ? 1 : 0
    scene.background = new THREE.Color(0x2a2036).lerp(new THREE.Color(0x8ec6ee), f * .7 + mist * .3)
    scene.fog.color.copy(scene.background); scene.fog.near = 12 + f * 40 + mist * 30; scene.fog.far = 60 + f * 120
    hemi.intensity = .5 + f * .9; sun.intensity = .6 + f * 2
  }
  fresh()
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
  resize(); addEventListener('resize', resize)
  const clock = new THREE.Clock()
  const loop = () => {
    raf = requestAnimationFrame(loop)
    const dt = Math.min(clock.getDelta(), .1); t += dt
    if (cur.heart) { cur.heart.rotation.y += dt * .3; cur.heart.material.emissiveIntensity = 1 + Math.sin(t * 2) * .4 }
    if (pop < 1) { pop = Math.min(1, pop + dt * 1.5); cur.g.scale.setScalar(.96 + pop * .04) }
    controls.update(); renderer.render(scene, camera)
  }
  loop()

  const light = () => Math.max(0, Math.floor((hours - st.spent) * 10) / 10)
  const panel = el.querySelector('.isle-body')
  const draw = (note = '') => {
    el.querySelector('.isle-light').textContent = `${light()} light to spend · ${st.done.length} of ${ALL.length} restored`
    const ci = CHAPTERS.findIndex(c => !c.acts.every(a => st.done.includes(a.key)))
    const all = ci === -1, ch = CHAPTERS[all ? CHAPTERS.length - 1 : ci]
    panel.innerHTML = `${note ? `<p class="isle-note">${note}</p>` : ''}
      <h2>${all ? 'Restored' : `Chapter ${ci + 1}: ${ch.name}`}</h2>
      <p class="muted">${all ? ch.outro : ch.intro}</p>
      ${all ? '' : `<ul class="isle-acts">${ch.acts.map(a => { const ok = st.done.includes(a.key), can = !ok && light() >= a.cost; return `<li class="${ok ? 'done' : ''}"><span class="grow"><b>${a.name}</b><span class="muted small">${ok ? 'Done' : `${a.cost} light`}</span></span>${ok ? '<span aria-hidden="true">✓</span>' : `<button class="btn sm ${can ? 'primary' : ''}" data-act="${a.key}" ${can ? '' : 'disabled'}>Restore</button>`}</li>` }).join('')}</ul>`}
      <p class="muted small">Light comes from your focus: one for every hour, counting all your past sessions. Spending it here doesn't change your hours anywhere else in Grove.</p>
      ${CHAPTERS.map((c, i) => chapterOpen(st, i) && i < (all ? CHAPTERS.length : ci) ? `<details><summary>${c.name}</summary><p class="muted small">${c.intro}</p><p class="muted small">${c.outro}</p></details>` : '').join('')}`
  }
  draw()
  const close = () => {
    cancelAnimationFrame(raf); removeEventListener('resize', resize); controls.dispose(); renderer.dispose(); renderer.forceContextLoss()
    el.remove(); document.body.classList.remove('isle-open'); window.groveIsleBack = null; open = null; onClose?.()
  }
  // the Android back button closes the isle first
  window.groveIsleBack = () => { close(); return true }
  el.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return close()
    const tg = e.target.closest('.isle-toggle')
    if (tg) { const hid = el.classList.toggle('panel-hidden'); tg.setAttribute('aria-expanded', !hid); tg.textContent = hid ? 'Show story' : 'Hide story'; return }
    const k = e.target.closest('[data-act]')?.dataset.act, a = ALL.find(x => x.key === k)
    if (!a || light() < a.cost) return
    st = { ...st, done: [...st.done, a.key], spent: st.spent + a.cost }
    write(st); pop = 0; fresh()
    const ch = CHAPTERS.find(c => c.acts.includes(a)), finished = ch.acts.every(x => st.done.includes(x.key))
    draw(`${a.text}${finished ? ` <br><br>${ch.outro}` : ''}`)
  })
  open = el
}
