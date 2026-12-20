import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { SPECIES, SEASONS, NPCS, RESERVED, BIOMES, BIOME_KEEP, ITEMS, PERSONA, NATURES, seasonOf, eventsFor, weatherAt, stageFor, moonPhase, hash } from './content.js'
import { db, save, done, hours, ensurePositions, owned, landOpen, DAY } from './store.js'

// the OS setting or Grove's own "Reduce motion" toggle
const motionQ = matchMedia('(prefers-reduced-motion: reduce)')
const isStill = () => motionQ.matches || document.documentElement.classList.contains('reduce-motion')
// clamped: for tiny negative x, x - floor(x) rounds to exactly 1 and an array pick runs one past the end
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return Math.min(x - Math.floor(x), .9999999) }
const U = { uTime: { value: 0 }, uWind: { value: 1 } }

const GEO = {
  ico: new THREE.IcosahedronGeometry(1, 0),
  ico1: new THREE.IcosahedronGeometry(1, 1),
  cone: new THREE.ConeGeometry(1, 1, 8),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  cyl: new THREE.CylinderGeometry(.5, .7, 1, 7),
  post: new THREE.CylinderGeometry(.5, .5, 1, 7),
  sphere: new THREE.SphereGeometry(1, 14, 10),
  capsule: new THREE.CapsuleGeometry(.5, 1, 4, 10),
  dome: new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2),
  box: new THREE.BoxGeometry(1, 1, 1),
  plane: new THREE.PlaneGeometry(1, 1),
  disc: new THREE.CircleGeometry(1, 32),
  petal: new THREE.CircleGeometry(.5, 10),
  ring: new THREE.RingGeometry(.85, 1, 32),
  octa: new THREE.OctahedronGeometry(1, 0),
}
const mats = new Map()
// sway: wind bends vertices by height; shared uniforms so one number drives every leaf and blade
function mat(color, opts) {
  opts ||= {}
  const k = color + JSON.stringify(opts)
  let m = mats.get(k)
  if (m) return m
  const { sway, glow, ...rest } = opts
  if (glow) Object.assign(rest, { emissive: color, emissiveIntensity: glow })
  m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .88, ...rest })
  m.userData = { sway: sway || 0, glow: rest.emissive ? rest.emissiveIntensity ?? 1 : 0 }
  if (sway) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U)
      sh.vertexShader = 'uniform float uTime;\nuniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.);
        #else
          vec4 wp = modelMatrix * vec4(position, 1.);
        #endif
        float s = sin(uTime * 1.6 + wp.x * .45 + wp.z * .3) + .45 * sin(uTime * 3.1 + wp.x * 1.7 + wp.z);
        transformed.xz += vec2(s, s * .55) * ${sway.toFixed(3)} * uWind * max(position.y + .7, 0.);`)
    }
    m.customProgramCacheKey = () => 'sway' + sway
  }
  mats.set(k, m)
  return m
}
function part(g, color, p = [0, 0, 0], s = [1, 1, 1], opts, rot) {
  const m = new THREE.Mesh(GEO[g], mat(color, opts))
  m.position.set(...p); m.scale.set(...s)
  if (rot) m.rotation.set(...rot)
  m.castShadow = m.receiveShadow = true
  return m
}
// Kenney nature kit and cube pets (CC0), see assets/*/LICENSE-kenney.txt
const loader = new GLTFLoader()
const MODEL_FOR = {
  round: ['tree_oak', 'tree_default', 'tree_detailed', 'tree_fat'],
  fruit: ['tree_fat', 'tree_default'],
  cone: ['tree_pineRoundB', 'tree_pineRoundD', 'tree_pineTallA', 'tree_pineDefaultA'],
  column: ['tree_pineTallB', 'tree_cone'],
  tall: ['tree_tall', 'tree_thin'],
  flat: ['tree_plateau'],
  palm: ['tree_palmTall', 'tree_palmBend', 'tree_palm', 'tree_palmDetailedTall'],
  cactus: ['cactus_tall', 'cactus_short'],
  shrub: ['plant_bushLarge', 'plant_bushDetailed'],
}
const PROPS = ['campfire_stones', 'campfire_logs', 'tent_detailedOpen', 'statue_obelisk', 'log_stack', 'stone_largeA', 'stone_largeC', 'stone_tallB', 'rock_largeA', 'rock_tallA', 'stump_old', 'mushroom_redGroup', 'mushroom_tanGroup', 'flower_redA', 'flower_purpleA', 'flower_yellowA', 'lily_large', 'grass_large', 'plant_bushSmall']
const KIT = {}
export const kitReady = Promise.all([...new Set([...Object.values(MODEL_FOR).flat(), ...PROPS])].map(n => loader.loadAsync(`assets/models/${n}.glb`).then(g => {
  g.scene.updateMatrixWorld(true)
  const parts = []
  g.scene.traverse(o => { if (o.isMesh) parts.push({ geo: o.geometry.clone().applyMatrix4(o.matrixWorld), role: /^leafs/.test(o.material.name) ? 'leaf' : /^wood(Bark)?(Dark)?$/.test(o.material.name) ? 'bark' : o.material.name, hex: o.material.color.getHex() }) })
  const box = new THREE.Box3().setFromObject(g.scene)
  KIT[n] = { parts, h: box.max.y - box.min.y, w: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) }
}))).catch(e => console.warn('models did not load, using built-in shapes', e))
// a kit model as plain meshes, so bake() can fold it into one draw call; leaf and bark take the species colours
function kit(name, colors = {}, leafOpts) {
  const g = new THREE.Group()
  for (const p of KIT[name].parts) {
    const m = new THREE.Mesh(p.geo, mat(colors[p.role] ?? p.hex, p.role === 'leaf' ? leafOpts : null))
    m.userData.role = p.role
    m.castShadow = m.receiveShadow = true
    g.add(m)
  }
  return g
}
const prop = (name, x, z, s = 1, ry = 0, colors) => { const o = kit(name, colors); o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = ry; return o }

const PET_FILE = { rabbit: 'bunny', deer: 'deer', stag: 'deer', fox: 'fox', crab: 'crab', bee: 'bee', penguin: 'penguin', polar: 'polar', beaver: 'beaver', panda: 'panda', monkey: 'monkey', elephant: 'elephant', giraffe: 'giraffe', lion: 'lion', cat: 'cat', dog: 'dog', chick: 'chick' }
const PET_H = { rabbit: .34, deer: 1.05, stag: 1.3, fox: .5, crab: .2, bee: .16, penguin: .5, polar: 1.05, beaver: .42, panda: .85, monkey: .6, elephant: 1.9, giraffe: 2.8, lion: 1, cat: .34, dog: .5, chick: .22 }
const PETS = {}
const loadPet = file => PETS[file] ||= loader.loadAsync(`assets/pets/animal-${file}.glb`).then(g => {
  g.scene.traverse(o => { if (o.isMesh) { o.geometry.userData.keep = true; o.castShadow = true } })
  const box = new THREE.Box3().setFromObject(g.scene)
  return PETS[file] = { scene: g.scene, clips: g.animations, h: box.max.y - box.min.y }
})
let stagMat = null
function pet(key) {
  const p = PETS[PET_FILE[key]]
  if (!p?.scene) return null
  const o = p.scene.clone(true), holder = new THREE.Group()
  o.scale.setScalar(PET_H[key] / p.h)
  if (key === 'stag') o.traverse(m => { if (m.isMesh) m.material = stagMat ||= Object.assign(m.material.clone(), { emissive: new THREE.Color(0xf4f1e6), emissiveIntensity: .55 }) })
  holder.add(o)
  const mixer = new THREE.AnimationMixer(o), acts = {}
  for (const c of p.clips) acts[c.name] = mixer.clipAction(c)
  let cur = null
  holder.userData.pet = {
    mixer,
    set(name) {
      const a = acts[name] || acts.idle
      if (!a || a === cur) return
      a.reset().fadeIn(.35).play(); cur?.fadeOut(.35); cur = a
    },
  }
  holder.userData.pet.set('idle')
  return holder
}

// water: two layers of moving ripples tilt the normal, which drives a sky reflection, sun glints and a shoreline band
const SEA = new THREE.ShaderMaterial({
  fog: true,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, deep: { value: new THREE.Color() }, shallow: { value: new THREE.Color() }, skyC: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() }, isles: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 0, -1)) },
  }]),
  vertexShader: `varying vec3 vW;
    #include <fog_pars_vertex>
    void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    }`,
  fragmentShader: `uniform float uTime; uniform vec3 deep; uniform vec3 shallow; uniform vec3 skyC; uniform vec3 sunDir; uniform vec3 sunC; uniform vec3 isles[8]; varying vec3 vW;
    #include <fog_pars_fragment>
    float wave(vec2 p, vec2 d, float f, float s){ return sin(dot(p, d) * f + uTime * s); }
    void main(){
      vec2 p = vW.xz;
      float hx = wave(p, vec2(.8,.6), .9, 1.1) * .5 + wave(p, vec2(-.3,.95), 1.7, 1.7) * .3 + wave(p, vec2(.95,-.2), 3.1, 2.3) * .15;
      float hz = wave(p, vec2(.6,-.8), 1.1, 1.3) * .5 + wave(p, vec2(.9,.4), 2.3, 1.9) * .3 + wave(p, vec2(-.7,-.7), 3.7, 2.6) * .15;
      vec3 n = normalize(vec3(hx * .16, 1., hz * .16));
      vec3 v = normalize(cameraPosition - vW);
      float shore = 1e3;
      for (int i = 0; i < 8; i++) { if (isles[i].z > 0.) shore = min(shore, length(p - isles[i].xy) - isles[i].z); }
      float near = 1. - smoothstep(0., 6., shore);
      vec3 base = mix(deep, shallow, near * .85);
      float fres = pow(1. - max(dot(n, v), 0.), 5.);
      vec3 col = mix(base, skyC, fres * .32) * (.92 + hx * .05);
      vec3 h = normalize(sunDir + v);
      col += sunC * pow(max(dot(n, h), 0.), 160.) * 1.6;
      float foamLine = smoothstep(.9, 0., abs(shore - .5 - sin(uTime * .9 + p.x * .3) * .25)) * (.55 + .45 * sin(p.x * 3. + p.y * 2. + uTime * 2.));
      col = mix(col, vec3(1.), clamp(foamLine, 0., 1.) * .75);
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
})
// ground gets a fine two-scale noise so grass reads as texture and not as flat paint
function speckle(m) {
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;')
    sh.fragmentShader = `varying vec3 vWp;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float nz = vn(vWp.xz * 1.3) * .6 + vn(vWp.xz * 7.) * .4;
      diffuseColor.rgb *= .86 + nz * .28;`)
  }
  return m
}

const P = (g, ...o) => g.add(...o)
const SKIN = 0xe8c8a8
function figure(coat, hair = 0x5a3a2a, skin = SKIN, legs = 0x3a3a48) {
  const g = new THREE.Group()
  for (const d of [-1, 1]) g.add(part('capsule', legs, [d * .08, .27, 0], [.11, .28, .11]), part('box', shade(legs, -.1), [d * .08, .035, .03], [.1, .07, .17]))
  g.add(part('cyl', coat, [0, .66, 0], [.34, .5, .26]), part('sphere', coat, [0, .88, 0], [.19, .08, .14]))
  for (const d of [-1, 1]) g.add(part('capsule', coat, [d * .22, .67, 0], [.075, .2, .075], null, [0, 0, d * .12]), part('sphere', skin, [d * .245, .46, .01], [.055, .055, .055]))
  g.add(part('post', skin, [0, .95, 0], [.07, .06, .07]), part('sphere', skin, [0, 1.08, 0], [.15, .16, .15]), part('sphere', hair, [0, 1.15, -.025], [.16, .11, .16]))
  if (skin === SKIN) for (const d of [-1, 1]) g.add(part('sphere', 0x2a2420, [d * .05, 1.1, .135], [.02, .026, .012]))
  return g
}
const HAIR = [0x3a2a1e, 0x5a3a2a, 0x2a2a2a, 0x8a6a3a, 0xb08a50]
// builders work in local space around the origin; x, z place lights that live outside the baked mesh
const STRUCT = {
  flowerbed: (g, x, z, e) => {
    P(g, part('box', 0x8a6a48, [0, .1, 0], [1.4, .2, .55]), part('box', 0x4a3424, [0, .205, 0], [1.3, .02, .45]))
    if (e.season !== 'winter' && !e.dormant) for (let k = 0; k < 7; k++) {
      const f = KIT.log_stack ? prop(['flower_redA', 'flower_purpleA', 'flower_yellowA'][k % 3], (k - 3) * .18, (k % 2 - .5) * .2, .9, k) : part('sphere', [0xf28ca5, 0xb59ae6, 0xf4d35e][k % 3], [(k - 3) * .18, .08, 0], [.07, .07, .07])
      f.position.y += .21; P(g, f)
    }
  },
  logs: (g, x, z, e) => KIT.log_stack ? P(g, prop('log_stack', 0, 0, 1.3), prop('stump_old', .9, .3, 1.1)) : P(g, part('post', 0x6a4a2e, [0, .15, 0], [.25, 1.2, .25], null, [Math.PI / 2, 0, 0])),
  bench: (g, x, z, e) => {
    P(g, part('box', 0x8a5e3a, [0, .36, 0], [1.3, .07, .4]), part('box', 0x8a5e3a, [0, .62, -.18], [1.3, .3, .06]))
    for (const d of [-.55, .55]) P(g, part('box', 0x4a3a2e, [d, .17, 0], [.08, .34, .36]))
  },
  cairn: (g, x, z, e) => { for (let i = 0; i < 5; i++) P(g, part('ico', [0x9a9486, 0x8a857a, 0xa8a294][i % 3], [0, .15 + i * .21, 0], [.42 - i * .07, .15, .38 - i * .06], null, [0, i, 0])) },
  lantern: (g, x, z, e) => {
    P(g, part('post', 0x3a3530, [0, .45, 0], [.06, .9, .06]), part('box', 0xffd98a, [0, .95, 0], [.18, .22, .18], { emissive: 0xffc060, emissiveIntensity: e.lit ? 1.8 : .1 }))
    if (e.lit) e.glow(x, z, .95, 0xffc070, 1.6, .8)
  },
  campfire: (g, x, z, e) => {
    KIT.log_stack ? P(g, prop('campfire_stones', 0, 0, 1.4), prop('campfire_logs', 0, 0, 1.4)) : P(g, part('ico', 0x8a857a, [0, .06, 0], [.5, .1, .5]))
    const big = e.lit ? 2.6 : 1.2, fire = e.glow(x, z, .45, 0xff9a3a, big, e.lit ? .95 : .5), core = e.glow(x, z, .3, 0xfff0a0, .9, .9)
    e.anims.push(() => { fire.scale.setScalar(big * (.85 + Math.sin(e.t() * 13 + x) * .08 + Math.sin(e.t() * 23) * .06)); core.material.opacity = .7 + Math.sin(e.t() * 17 + z) * .2 })
    if (!e.wet) { const smoke = points(24, .6, 0xdcdcdc, .18, 3, { opacity: .35 }); smoke.position.set(x, .6, z); e.add(smoke); e.anims.push(dt => drift(smoke, -.5, .004, 3, dt, e.t())) }
  },
  mushroomring: (g, x, z, e) => { for (let k = 0; k < 8; k++) { const b = k / 8 * 6.28; P(g, KIT.log_stack ? prop(k % 2 ? 'mushroom_redGroup' : 'mushroom_tanGroup', Math.cos(b) * .8, Math.sin(b) * .8, 1.6, b) : part('dome', 0xb8422e, [Math.cos(b) * .8, .06, Math.sin(b) * .8], [.08, .06, .08])) } },
  tent: (g, x, z, e) => P(g, KIT.log_stack ? prop('tent_detailedOpen', 0, 0, 1.5, Math.PI) : part('cone4', 0xc8b088, [0, .5, 0], [.8, 1, .8])),
  arch: (g, x, z, e) => { for (const d of [-.75, .75]) P(g, part('box', 0xa8a498, [d, .8, 0], [.3, 1.6, .3])); P(g, part('box', 0xa8a498, [0, 1.7, 0], [1.9, .25, .35])) },
  shrine: (g, x, z, e) => P(g, part('box', 0x8a8478, [0, .3, 0], [.9, .6, .9]), part('cone4', 0x6a6a5e, [0, .85, 0], [.8, .5, .8], null, [0, Math.PI / 4, 0]), part('ico', tint(0x5f8a3a, e.dormant), [0, .62, 0], [.5, .08, .5])),
  statue: (g, x, z, e) => {
    const stone = 0xd8d4c8, f = figure(stone, shade(stone, -.04), shade(stone, .03), shade(stone, -.06))
    f.position.y = .5; f.scale.setScalar(1.25)
    P(g, part('box', 0xb8b4a8, [0, .22, 0], [.8, .44, .8]), part('box', 0xa8a498, [0, .47, 0], [.66, .06, .66]), f)
  },
  blossomarch: (g, x, z, e) => {
    for (const d of [-.8, .8]) P(g, part('post', 0x8a6a4a, [d, .75, 0], [.12, 1.5, .12]))
    P(g, part('box', 0x8a6a4a, [0, 1.52, 0], [1.9, .1, .14]))
    const bloom = e.season === 'winter' ? 0xe8eef0 : e.season === 'autumn' ? 0xd88a5a : 0xf4b6cc
    for (let k = 0; k < 11; k++) P(g, part('ico', tint(bloom, e.dormant), [-1 + k * .2, 1.6 + Math.sin(k * 1.7) * .12, Math.cos(k * 2.3) * .12], [.2, .16, .2], null, [k, k, 0]))
  },
  sunflowers: (g, x, z, e) => {
    const dry = e.season === 'winter' || e.dormant
    for (let k = 0; k < 6; k++) {
      const px = (k % 3 - 1) * .38, pz = (k < 3 ? -.2 : .2), h = .9 + (k * 37 % 5) * .08
      P(g, part('post', dry ? 0x8a7a50 : 0x4f8a3a, [px, h / 2, pz], [.05, h, .05]))
      if (!dry) P(g, part('disc', 0xf2c230, [px, h, pz + .04], [.2, .2, .2], { side: THREE.DoubleSide }), part('disc', 0x6a4a2a, [px, h, pz + .05], [.09, .09, .09], { side: THREE.DoubleSide }))
    }
  },
  pumpkins: (g, x, z, e) => {
    for (let k = 0; k < 4; k++) {
      const px = (k % 2 - .5) * .7, pz = (k < 2 ? -.3 : .35), r = .22 + (k % 3) * .05
      P(g, part('ico1', tint(0xe07a2a, e.dormant), [px, r * .75, pz], [r, r * .78, r]), part('post', 0x4a6a2a, [px, r * 1.5, pz], [.03, .12, .03]))
      if (e.season === 'winter') P(g, part('dome', 0xf4f6f8, [px, r * 1.2, pz], [r * .85, r * .3, r * .85]))
    }
  },
  icelantern: (g, x, z, e) => {
    P(g, part('box', 0x9aa4ac, [0, .05, 0], [.56, .1, .56]), part('sphere', 0xffd9a0, [0, .42, 0], [.1, .14, .1], { emissive: 0xffc070, emissiveIntensity: e.lit ? 2 : .4 }),
      part('box', 0xbfe4f4, [0, .42, 0], [.42, .64, .42], { transparent: true, opacity: .55, emissive: 0x7fc8f0, emissiveIntensity: e.lit ? .6 : .1 }), part('cone4', 0xdff2fa, [0, .86, 0], [.38, .26, .38], null, [0, Math.PI / 4, 0]))
    if (e.lit) e.glow(x, z, .5, 0x9fd8ff, 1.8, .7)
  },
  obelisk: (g, x, z, e) => { P(g, KIT.log_stack ? prop('statue_obelisk', 0, 0, 2.2) : part('cone4', 0xd8d4c8, [0, 1.3, 0], [.4, 2.6, .4])); if (e.lit) e.glow(x, z, 2.4, 0xbfd8ff, 3, .45) },
  signpost: (g, x, z, e) => {
    P(g, part('post', 0x6a4a2e, [0, .7, 0], [.09, 1.4, .09]), part('ico', 0x8a857a, [0, .05, 0], [.2, .08, .2]))
    for (const [y, r, c] of [[1.2, .25, 0xd9c39a], [.95, -.5, 0xc9b088], [.7, 1.9, 0xd9c39a]]) P(g, part('box', c, [Math.cos(r) * .22, y, -Math.sin(r) * .22], [.62, .16, .04], null, [0, r, 0]))
  },
  birdbath: (g, x, z, e) => P(g, part('post', 0xb8b4a8, [0, .06, 0], [.5, .12, .5]), part('cyl', 0xc8c4b8, [0, .42, 0], [.2, .6, .2]), part('cyl', 0xc8c4b8, [0, .78, 0], [.7, .14, .7], null, [Math.PI, 0, 0]),
    part('disc', e.season === 'winter' ? 0xdfeef5 : 0x6fb4d0, [0, .855, 0], [.3, .3, 1], { roughness: .2 }, [-Math.PI / 2, 0, 0]), part('sphere', 0x7a5a3a, [.2, .9, .05], [.05, .045, .07]), part('cone', 0xe8a030, [.2, .9, .12], [.015, .04, .015], null, [Math.PI / 2, 0, 0])),
  beehive: (g, x, z, e) => {
    for (const d of [-.2, .2]) P(g, part('box', 0x6a4a2e, [d, .15, 0], [.06, .3, .4]))
    P(g, part('box', 0x8a6a48, [0, .32, 0], [.6, .05, .5]))
    for (let k = 0; k < 4; k++) P(g, part('post', k % 2 ? 0xe0b040 : 0xd09a30, [0, .43 + k * .15, 0], [.5 - k * .07, .15, .5 - k * .07]))
    P(g, part('dome', 0xc8902a, [0, .95, 0], [.16, .12, .16]), part('sphere', 0x2a2018, [0, .46, .24], [.06, .05, .03]))
    if (e.season !== 'winter' && !e.dormant) for (let k = 0; k < 4; k++) P(g, part('sphere', 0xf2c230, [Math.cos(k * 1.7) * .4, .6 + k * .12, Math.sin(k * 1.7) * .4], [.025, .02, .035]))
  },
  scarecrow: (g, x, z, e) => {
    P(g, part('post', 0x6a4a2e, [0, .7, 0], [.07, 1.4, .07]), part('post', 0x6a4a2e, [0, 1.05, 0], [.06, 1.1, .06], null, [0, 0, Math.PI / 2]))
    P(g, part('box', 0xa84a3a, [0, .95, 0], [.42, .5, .2]), part('box', 0xa84a3a, [0, 1.06, 0], [1, .16, .16]), part('box', 0x4a5a8a, [0, .6, 0], [.4, .22, .18]))
    P(g, part('sphere', 0xe0c890, [0, 1.38, 0], [.17, .18, .17]), part('cyl', 0x8a6a3a, [0, 1.52, 0], [.5, .03, .5]), part('cone', 0x8a6a3a, [0, 1.64, 0], [.17, .26, .17]))
    for (const d of [-1, 1]) P(g, part('sphere', 0x2a2018, [d * .06, 1.4, .16], [.022, .028, .012]), part('cone', 0xe0c060, [d * .56, 1.02, 0], [.07, .16, .07], null, [0, 0, d * Math.PI / 2]))
    P(g, part('cone', 0xe08030, [0, 1.36, .18], [.025, .08, .025], null, [Math.PI / 2, 0, 0]))
  },
  hammock: (g, x, z, e) => {
    for (const d of [-1, 1]) P(g, part('post', 0x6a4a2e, [d * 1.05, .55, 0], [.1, 1.1, .1], null, [0, 0, d * .12]))
    for (let k = 0; k < 9; k++) { const u = (k - 4) / 4, y = .45 + u * u * .42; P(g, part('box', k % 2 ? 0xf4efe4 : 0xd9634a, [u * .9, y, 0], [.24, .04, .55], null, [0, 0, u * .75])) }
    P(g, part('sphere', 0xf4d35e, [.55, .62, 0], [.16, .08, .18]))
  },
  well: (g, x, z, e) => {
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28; P(g, part('box', [0x9a9486, 0x8a857a, 0xa8a294][k % 3], [Math.cos(a) * .5, .3, Math.sin(a) * .5], [.34, .6, .2], null, [0, -a + Math.PI / 2, 0])) }
    P(g, part('disc', 0x2f5f7a, [0, .42, 0], [.42, .42, 1], { roughness: .15 }, [-Math.PI / 2, 0, 0]))
    for (const d of [-.5, .5]) P(g, part('post', 0x6a4a2e, [d, .95, 0], [.08, 1.3, .08]))
    P(g, part('post', 0x5a3e26, [0, 1.35, 0], [.07, 1.1, .07], null, [0, 0, Math.PI / 2]), part('cone4', 0x8a4a36, [0, 1.8, 0], [.85, .5, .65], null, [0, Math.PI / 4, 0]),
      part('post', 0xd9c39a, [.1, 1.05, 0], [.012, .6, .012]), part('cyl', 0x7a5a3a, [.1, .72, 0], [.2, .2, .2], null, [Math.PI, 0, 0]))
  },
  swing: (g, x, z, e) => {
    for (const d of [-1, 1]) for (const s of [-1, 1]) P(g, part('post', 0x6a4a2e, [d * .8, .85, s * .32], [.08, 1.8, .08], null, [s * .36, 0, 0]))
    P(g, part('post', 0x5a3e26, [0, 1.68, 0], [.09, 1.8, .09], null, [0, 0, Math.PI / 2]))
    for (const d of [-.22, .22]) P(g, part('post', 0xd9c39a, [d, 1.05, .12], [.015, 1.25, .015], null, [.19, 0, 0]))
    P(g, part('box', 0x8a5e3a, [0, .44, .24], [.56, .05, .2], null, [.19, 0, 0]))
  },
  treehouse: (g, x, z, e) => {
    for (const [dx, dz] of [[-.55, -.55], [.55, -.55], [-.55, .55], [.55, .55]]) P(g, part('post', 0x6a4a2e, [dx, 1, dz], [.1, 2, .1]))
    P(g, part('box', 0x8a6a48, [0, 2, 0], [1.6, .1, 1.6]), part('box', 0xb89a6a, [0, 2.55, -.1], [1.15, 1, 1.05]), part('cone4', 0x5a7a4a, [0, 3.4, -.1], [1.15, .7, 1.15], null, [0, Math.PI / 4, 0]))
    P(g, part('box', 0x3a2a1e, [0, 2.4, .43], [.34, .68, .02]), part('box', 0xfff0c8, [.4, 2.65, .43], [.22, .22, .02], { emissive: 0xffc870, emissiveIntensity: e.lit ? 1.4 : .05 }))
    for (const d of [-.7, .7]) P(g, part('box', 0x6a4a2e, [d, 2.3, .72], [.05, .5, .05]))
    P(g, part('box', 0x6a4a2e, [0, 2.5, .72], [1.5, .05, .05]))
    for (const d of [-.14, .14]) P(g, part('post', 0x5a3e26, [d, 1, .86], [.04, 2.05, .04], null, [.08, 0, 0]))
    for (let k = 0; k < 7; k++) P(g, part('box', 0x7a5a3a, [0, .25 + k * .27, .94 - k * .022], [.32, .04, .04]))
    if (e.lit) e.glow(x, z, 2.7, 0xffc870, 2.2, .5)
  },
}
// landscape pieces that come as one built object; the world drops each at its RESERVED spot
const LANDX = {
  stonecircle: (g, x, z, e) => {
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * 6.28, hh = 1.1 + rnd(k * 3.3) * .7
      P(g, part('box', [0x9a9486, 0x8a857a, 0xa8a294][k % 3], [Math.cos(a) * 1.7, hh / 2, Math.sin(a) * 1.7], [.42, hh, .3], null, [(rnd(k) - .5) * .12, -a + Math.PI / 2, (rnd(k + 5) - .5) * .12]))
      if (k % 3 === 0) { const b = (k + .5) / 9 * 6.28; P(g, part('box', 0xa8a294, [Math.cos(b) * 1.7, 1.75, Math.sin(b) * 1.7], [1.35, .22, .34], null, [0, -b + Math.PI / 2, 0])) }
    }
    P(g, part('post', 0x8a857a, [0, .09, 0], [.9, .18, .9]), part('ico', tint(0x5f8a3a, e.dormant), [0, .2, 0], [.4, .05, .4]))
  },
  windmill: (g, x, z, e) => {
    P(g, part('cyl', 0xf1ebe0, [0, 1.5, 0], [1.9, 3, 1.9]), part('cone', 0x8a4a36, [0, 3.35, 0], [1.05, .9, 1.05]), part('box', 0x5b3f28, [0, .5, 1.27], [.4, 1, .06]),
      part('box', 0xfff0c8, [0, 1.9, 1.09], [.26, .3, .05], { emissive: 0xffc870, emissiveIntensity: e.lit ? 1.4 : .05 }), part('post', 0x4a3a2a, [0, 2.9, 1.05], [.12, .7, .12], null, [Math.PI / 2, 0, 0]))
    const sails = new THREE.Group()
    for (let k = 0; k < 4; k++) { const b = group(part('box', 0x5a3e26, [0, .85, 0], [.06, 1.7, .04]), part('box', 0xf4efe4, [.17, 1, 0], [.3, 1.3, .02])); b.rotation.z = k * Math.PI / 2; sails.add(b) }
    if (e === NO_ENV) { sails.position.set(0, 2.9, 1.38); return g.add(sails) }
    sails.position.set(x, 2.9, z + 1.38); e.add(sails)
    e.anims.push(dt => { sails.rotation.z -= dt * (e.wet ? .9 : .35) })
  },
}
let zTex
function sleepMark() {
  if (!zTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64
    const x = c.getContext('2d'); x.fillStyle = '#fff'
    for (const [px, tx, ty] of [[30, 6, 58], [22, 30, 38], [15, 46, 22]]) { x.font = `bold ${px}px sans-serif`; x.fillText('z', tx, ty) }
    zTex = new THREE.CanvasTexture(c)
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, opacity: .85, depthWrite: false, fog: false }))
  s.scale.setScalar(.45)
  return s
}
const makeSheep = () => {
  const g = new THREE.Group(), head = group(part('sphere', 0x3a3430, [0, 0, .08], [.09, .1, .12]), part('sphere', 0x3a3430, [.1, .03, .03], [.05, .025, .03]), part('sphere', 0x3a3430, [-.1, .03, .03], [.05, .025, .03]), part('ico1', 0xf6f3ea, [0, .09, 0], [.09, .06, .08]))
  head.position.set(0, .42, .3)
  g.add(part('ico1', 0xf6f3ea, [0, .36, 0], [.24, .21, .32]), part('ico1', 0xefeadf, [0, .43, -.08], [.2, .17, .22]), head)
  g.userData = { legs: legs(g, 0x3a3430, [[.11, .2], [-.11, .2], [.11, -.2], [-.11, -.2]], .2, .05), head }
  return g
}
const makePig = () => {
  const g = new THREE.Group(), pink = 0xf0a8a8, head = group(part('sphere', pink, [0, 0, 0], [.14, .13, .13]), part('post', 0xe08a8a, [0, -.02, .13], [.1, .05, .08], null, [Math.PI / 2, 0, 0]),
    part('cone', pink, [.09, .12, 0], [.05, .09, .03], null, [0, 0, -.5]), part('cone', pink, [-.09, .12, 0], [.05, .09, .03], null, [0, 0, .5]), part('sphere', 0x2a2420, [.06, .04, .11], [.016, .02, .01]), part('sphere', 0x2a2420, [-.06, .04, .11], [.016, .02, .01]))
  head.position.set(0, .3, .3)
  const tail = part('post', 0xe08a8a, [0, .34, -.33], [.025, .1, .025], null, [.9, 0, 0])
  g.add(part('capsule', pink, [0, .28, 0], [.22, .22, .22], null, [Math.PI / 2, 0, 0]), head, tail)
  g.userData = { legs: legs(g, 0xe08a8a, [[.1, .18], [-.1, .18], [.1, -.18], [-.1, -.18]], .16, .06), head, tail }
  return g
}

// one draw call per tree / per land instead of ~20: parts are merged, colour, wind and glow ride on vertex attributes
const BAKED = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .88 })
BAKED.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, U)
  sh.vertexShader = 'uniform float uTime;\nuniform float uWind;\nattribute float aSway;\nattribute float aGlow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 wp = modelMatrix * vec4(position, 1.);
    float s = sin(uTime * 1.6 + wp.x * .45 + wp.z * .3) + .45 * sin(uTime * 3.1 + wp.x * 1.7 + wp.z);
    transformed.xz += vec2(s, s * .55) * aSway * uWind * 2.;
    vGlow = aGlow;`)
  sh.fragmentShader = 'varying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * vGlow;')
}
const KEEP_ATTRS = ['position', 'normal', 'color', 'aSway', 'aGlow']
export function bake(root) {
  root.updateMatrixWorld(true)
  const parts = []
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld)
    const n = g.attributes.position.count, c = o.material.color, col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('aSway', new THREE.BufferAttribute(new Float32Array(n).fill(o.material.userData.sway || 0), 1))
    g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(o.material.userData.glow || 0), 1))
    for (const k of Object.keys(g.attributes)) if (!KEEP_ATTRS.includes(k)) g.deleteAttribute(k)
    parts.push(g)
  })
  const m = new THREE.Mesh(parts.length ? mergeGeometries(parts) : new THREE.BufferGeometry(), BAKED)
  m.castShadow = m.receiveShadow = true
  return m
}
const group = (...kids) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g }
const GREY = new THREE.Color(0x8d8a6e)
const tint = (hex, dormant) => dormant ? new THREE.Color(hex).lerp(GREY, .4).getHex() : hex
const _hsl = {}
const shade = (hex, f) => { new THREE.Color(hex).getHSL(_hsl, THREE.SRGBColorSpace); return new THREE.Color().setHSL(_hsl.h, THREE.MathUtils.clamp(_hsl.s + f * .3, 0, 1), THREE.MathUtils.clamp(_hsl.l + f, 0, 1), THREE.SRGBColorSpace).getHex() }

let glowTex
function glow() {
  if (glowTex) return glowTex
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  return glowTex = new THREE.CanvasTexture(c)
}
const halo = (color, size, opacity = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
  s.scale.setScalar(size)
  return s
}

// ---------- trees
const LEAF = { sway: .035 }
// lumpy leaf clumps: a few shared jittered icospheres; the jitter is a function of position so face seams stay shut
const BLOBS = Array.from({ length: 6 }, (_, k) => {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + (Math.sin(x * 5.1 + k * 1.7) * Math.cos(z * 4.3 - k) + Math.sin(y * 6.2 + k * 2.9)) * .04
    p.setXYZ(i, x * n, y * n, z * n)
  }
  g.computeVertexNormals()
  return g
})
const _up = new THREE.Vector3(0, 1, 0)
function limb(g, color, from, to, r0, r1) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, from.distanceTo(to), 6, 1), mat(color))
  m.position.copy(from).lerp(to, .5); m.quaternion.setFromUnitVectors(_up, to.clone().sub(from).normalize())
  m.castShadow = m.receiveShadow = true
  g.add(m)
}
// a point on an ellipsoid clump in direction d, pulled in slightly so fruit sits on the leaves rather than above a dent
const onBlob = (b, d) => b.c.clone().addScaledVector(d, .9 / Math.hypot(d.x / b.s.x, d.y / b.s.y, d.z / b.s.z))
const inside = (b, p) => ((p.x - b.c.x) / b.s.x) ** 2 + ((p.y - b.c.y) / b.s.y) ** 2 + ((p.z - b.c.z) / b.s.z) ** 2 < .8
const dirAround = (u, v, lo, hi) => { const y = lo + v * (hi - lo), h = Math.sqrt(1 - y * y), a = u * 6.283; return new THREE.Vector3(Math.cos(a) * h, y, Math.sin(a) * h) }
const FRUIT_SIZE = { Olive: .06, Lemon: .095, Orange: .115 }
// oak, maple, beech, cherry, apple, birch...: bent trunk, forked limbs, a clump at every limb tip
function broadleaf(g, crown, sp, stage, H, W, bark, leafHex, L, season, r, leafOpts) {
  const tall = sp.shape === 'tall', orchard = sp.shape === 'fruit'
  const trunkH = H * (tall ? .62 : orchard ? .48 : .56), R = H * (tall ? .26 : orchard ? .38 : .36)
  const pts = [new THREE.Vector3()]
  const bend = W * (tall ? .45 : 1.4)
  for (let i = 1; i <= 3; i++) pts.push(new THREE.Vector3((r(i + 100) - .5) * bend * i, trunkH * i / 3, (r(i + 110) - .5) * bend * i))
  for (let i = 0; i < 3; i++) limb(g, bark, pts[i], pts[i + 1], W * (1.3 - i * .28), W * (1.02 - i * .28))
  for (let i = 1; i < 3; i++) g.add(part('ico1', bark, pts[i].toArray(), [W * (1.03 - (i - 1) * .28), W * .9, W * (1.03 - (i - 1) * .28)]))
  if (sp.trunk > 0xd0d0d0) for (let i = 0; i < stage * 3; i++) {
    const f = r(i + 500) * .95, seg = Math.min(2, Math.floor(f * 3)), q = pts[seg].clone().lerp(pts[seg + 1], f * 3 - seg), a = r(i + 510) * 6.28, rr = W * (1.25 - seg * .28 - (f * 3 - seg) * .28) * .98
    g.add(part('box', 0x3a3530, [q.x + Math.cos(a) * rr, q.y, q.z + Math.sin(a) * rr], [W * .5, W * .07, W * .12], null, [0, -a - Math.PI / 2, 0]))
  }
  const top = pts[3], blobs = [], bare = leafHex == null
  const clump = (c, sz, i, sy = .82) => {
    const b = { c, s: new THREE.Vector3(sz, sz * sy, sz) }, m = new THREE.Mesh(BLOBS[Math.floor(r(i + 160) * 6)], mat(shade(L(i), THREE.MathUtils.clamp((c.y - top.y) / R, -1, 1) * .05), leafOpts))
    m.position.copy(c); m.scale.copy(b.s); m.rotation.y = r(i + 170) * 6.28
    m.castShadow = m.receiveShadow = true
    crown.add(m); blobs.push(b)
  }
  const n = Math.min(7, stage + 2)
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + r(i + 120) * .6, el = tall ? .95 + r(i + 130) * .35 : .3 + r(i + 130) * .5, len = R * (.55 + r(i + 150) * .35)
    const from = pts[2].clone().lerp(top, .35 + r(i + 140) * .65)
    const tip = from.clone().add(new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)).multiplyScalar(len))
    limb(g, bark, from, tip, W * .55, W * .22)
    if (!bare) { clump(tip, R * (.4 + r(i + 180) * .16), i); continue }
    for (let k = 0; k < 2; k++) {
      const tw = tip.clone().add(new THREE.Vector3(Math.cos(a + (k ? .7 : -.7)) * len * .35, len * .3, Math.sin(a + (k ? .7 : -.7)) * len * .35))
      limb(g, bark, tip, tw, W * .22, W * .08)
    }
    if (season === 'winter') { const up = new THREE.Vector3(0, W * .3, 0); limb(crown, 0xf3f6f8, from.clone().lerp(tip, .25).add(up), tip.clone().add(up.multiplyScalar(.6)), W * .32, W * .14) }
  }
  if (bare) return R
  if (tall) { clump(top.clone().add(new THREE.Vector3(0, R * .45, 0)), R * .55, 20, 1.1); clump(top.clone().add(new THREE.Vector3(0, R * 1.15, 0)), R * .38, 21, 1.15) }
  else { clump(top.clone().add(new THREE.Vector3(0, R * .6, 0)), R * .66, 20); clump(top.clone().add(new THREE.Vector3(0, R * .25, 0)), R * .5, 21, .7) }
  const fruiting = sp.fruit && stage >= 3 && (sp.evergreen || season === 'summer' || season === 'autumn')
  if (fruiting) {
    const f = R * (FRUIT_SIZE[sp.name] ?? .085)
    for (let i = 0; i < 14 + stage * 6; i++) {
      const b = blobs[Math.floor(r(i + 200) * blobs.length)], p = onBlob(b, dirAround(r(i + 210), r(i + 220), -.75, .3))
      if (blobs.some(o => o !== b && inside(o, p))) continue
      crown.add(part('sphere', sp.fruit, [p.x, p.y - f * .4, p.z], [f, f * (sp.name === 'Lemon' ? 1.25 : .95), f], { sway: leafOpts.sway }))
      crown.add(part('post', 0x5a4a2a, [p.x, p.y + f * .6, p.z], [f * .14, f * .7, f * .14], { sway: leafOpts.sway }))
    }
  }
  if (sp.bloom && season === 'spring' && stage >= 2) for (let i = 0; i < 16 + stage * 6; i++) {
    const b = blobs[Math.floor(r(i + 300) * blobs.length)], p = onBlob(b, dirAround(r(i + 310), r(i + 320), -.25, 1))
    if (blobs.some(o => o !== b && inside(o, p))) continue
    crown.add(part('ico', i % 3 ? sp.bloom : 0xffffff, [p.x, p.y, p.z], [R * .06, R * .045, R * .06], { sway: leafOpts.sway }, [r(i) * 3, r(i + 1) * 3, 0]))
  }
  return R
}
// fruit and blossom on a kit tree go on real leaf vertices, pushed out from the crown's middle
function kitSurface(t, n, r) {
  t.updateMatrixWorld(true)
  const vs = [], v = new THREE.Vector3()
  t.traverse(o => { if (o.isMesh && o.userData.role === 'leaf') { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) vs.push(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).clone()) } })
  if (!vs.length) return []
  const c = vs.reduce((a, x) => a.add(x), new THREE.Vector3()).divideScalar(vs.length)
  const low = vs.filter(x => x.y < c.y + (Math.max(...vs.map(q => q.y)) - c.y) * .6)
  return Array.from({ length: n }, (_, i) => low[Math.floor(r(i + 400) * low.length)])
}
export function buildTree(key, stage, season, withered = false, seed = 1, dormant = false) {
  const sp = SPECIES[key] || SPECIES.oak, g = new THREE.Group(), crown = new THREE.Group()
  const r = i => rnd(seed * 7.31 + i)
  g.add(crown); g.userData.crown = crown
  if (stage <= 0) {
    g.add(part('sphere', 0x6f5234, [0, .01, 0], [.24, .04, .24]), part('sphere', 0x5a3d22, [0, .05, 0], [.07, .06, .07]))
    return g
  }
  const bark = withered ? 0x4d4034 : sp.trunk
  const leafHex = withered ? null : sp.leaf[SEASONS.indexOf(season)]
  const L = i => shade(tint(leafHex, dormant), [-.05, 0, .045][i % 3])
  const LEAF = sp.glow && !withered ? { sway: .035, glow: sp.glow } : { sway: .035 }

  if (stage === 1) {
    g.add(part('sphere', 0x6f5234, [0, .01, 0], [.22, .035, .22]))
    const H1 = .45
    g.add(part('post', withered ? 0x6a5a3a : 0x6a8f3e, [0, H1 / 2, 0], [.022, H1, .022]))
    for (let i = 0; i < 3; i++) crown.add(part('sphere', withered ? 0x7a5b3a : tint(sp.leaf[1], dormant), [Math.cos(i * 2.1) * .08, H1 * (.62 + i * .14), Math.sin(i * 2.1) * .08], [.12, .022, .055], withered ? {} : { sway: .06 }, [0, -i * 2.1, withered ? -.9 : .35]))
    return g
  }

  const H = [0, 0, 1, 1.6, 2.3, 3.2][stage] * (sp.tall || 1), W = [0, 0, .06, .1, .15, .24][stage]
  const lean = (r(1) - .5) * .14, models = leafHex != null && MODEL_FOR[sp.shape]?.filter(n => KIT[n])
  const trunked = !['cactus', 'shrub', 'reeds', 'bamboo', 'mushroom', 'crystal', 'palm'].includes(sp.shape)
  if (['round', 'fruit', 'tall'].includes(sp.shape)) {
    const R = broadleaf(g, crown, sp, stage, H, W, bark, leafHex, L, season, r, LEAF)
    if (season === 'autumn' && !sp.evergreen && leafHex != null) for (let i = 0; i < 6; i++) g.add(part('sphere', L(i), [(r(i + 50) - .5) * R * 2.4, .015, (r(i + 60) - .5) * R * 2.4], [.08, .012, .06], null, [0, r(i) * 6, 0]))
    if (stage === 5) {
      g.add(part('ico', tint(0x5f7a45, dormant), [0, .04, 0], [W * 4.5, .1, W * 4.5]))
      for (let i = 0; i < 2; i++) { const a = r(i + 70) * 6.28, x = Math.cos(a) * W * 3, z = Math.sin(a) * W * 3; g.add(part('post', 0xf2ead8, [x, .05, z], [.03, .1, .03]), part('dome', 0xb8422e, [x, .09, z], [.07, .06, .07])) }
    }
    if (withered) g.rotation.z = (r(9) - .5) * .45
    return g
  }
  if (models?.length) {
    const name = models[Math.floor(r(11) * models.length)], k = KIT[name]
    const th = sp.shape === 'shrub' ? .3 + stage * .18 : H, sc = th / k.h, slim = sp.shape === 'column' ? .85 : 1
    const t = kit(name, { leaf: shade(L(1), (r(12) - .5) * .08), bark }, LEAF)
    t.scale.set(sc * slim, sc, sc * slim); t.rotation.y = r(13) * 6.28
    g.add(t)
    const cy = th * (sp.shape === 'shrub' ? .45 : .7), R = k.w * sc * slim * (sp.shape === 'shrub' ? .5 : .42)
    if ((sp.evergreen && season === 'winter') || sp.snowy) for (let i = 0; i < 5; i++) { const a = i * 1.26 + r(i); crown.add(part('sphere', 0xf6f9fb, [Math.cos(a) * R * .55, th * (.55 + r(i + 4) * .4), Math.sin(a) * R * .55], [R * .3, R * .1, R * .3])) }
    if (sp.fruit && stage >= 3 && (sp.evergreen || season === 'summer' || season === 'autumn')) {
      const f = H * .045
      if (sp.shape === 'palm') {
        t.updateMatrixWorld(true)
        let tip = null
        t.traverse(o => { if (o.isMesh && o.userData.role === 'bark') { const p = o.geometry.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (!tip || v.y > tip.y) tip = v.clone() } } })
        if (tip) for (let i = 0; i < 3 + stage; i++) { const a = i * 2.1 + r(i + 80); crown.add(part('sphere', sp.fruit, [tip.x + Math.cos(a) * f * 1.3, tip.y - f * (1.2 + (i % 2) * .9), tip.z + Math.sin(a) * f * 1.3], [f, f * 1.1, f])) }
      } else for (const p of kitSurface(t, 6 + stage * 2, r)) crown.add(part('sphere', sp.fruit, [p.x, p.y - f * .5, p.z], [f, f, f], LEAF))
    }
    if (sp.bloom && (season === 'spring' || (sp.shape === 'shrub' && season !== 'winter')) && stage >= 2)
      for (const [i, p] of kitSurface(t, 10 + stage * 4, r).entries()) crown.add(part('ico', i % 3 ? sp.bloom : 0xffffff, [p.x, p.y, p.z], [R * .08, R * .06, R * .08], LEAF, [i, i, 0]))
    if (season === 'autumn' && !sp.evergreen) for (let i = 0; i < 5; i++) g.add(part('sphere', L(i), [(r(i + 50) - .5) * R * 2.4, .015, (r(i + 60) - .5) * R * 2.4], [.08, .012, .06], null, [0, r(i) * 6, 0]))
    if (stage === 5 && sp.shape !== 'shrub' && sp.shape !== 'cactus') g.add(part('ico', tint(0x5f7a45, dormant), [0, .04, 0], [R * .9, .1, R * .9]))
    return g
  }
  if (trunked) {
    g.add(part('cyl', bark, [0, H * .27, 0], [W * 2, H * .55, W * 2]))
    g.add(part('cyl', bark, [lean * H * .25, H * .66, 0], [W * 1.35, H * .45, W * 1.35], null, [0, 0, -lean]))
  }
  if (trunked && stage >= 3) for (let i = 0; i < 3; i++) {
    const a = i / 3 * 6.28 + r(i)
    g.add(part('cone', bark, [Math.cos(a) * W * 1.1, W * .6, Math.sin(a) * W * 1.1], [W * .7, W * 2.4, W * .7], null, [Math.sin(a) * .9, 0, -Math.cos(a) * .9]))
  }
  if (sp.trunk > 0xd0d0d0) for (let i = 0; i < stage * 2; i++) g.add(part('box', 0x3a3530, [Math.cos(i * 2.4) * W * .72, H * (.12 + r(i + 20) * .7), Math.sin(i * 2.4) * W * .72], [W * .9, .025, W * .4], null, [0, i * 2.4, 0]))

  const cy = H * .82, R = H * .42
  const cluster = (i, x, y, z, s, sx = 1, sy = .82) => crown.add(part('ico1', L(i), [x, y, z], [s * sx, s * sy, s * sx], LEAF, [r(i) * 3, r(i + 1) * 3, 0]))
  const branch = (x, y, z) => {
    const from = new THREE.Vector3(0, H * .55, 0), to = new THREE.Vector3(x, y, z), mid = from.clone().lerp(to, .5)
    const b = part('post', bark, [mid.x, mid.y, mid.z], [W * .55, from.distanceTo(to), W * .55])
    b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())
    g.add(b)
  }

  if (leafHex == null && trunked) {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 6.28 + r(i), x = Math.cos(a) * R * .8, z = Math.sin(a) * R * .8, y = cy + (r(i + 3) - .3) * R
      branch(x, y, z)
      if (season === 'winter' && !withered) crown.add(part('sphere', 0xf3f6f8, [x, y + .03, z], [R * .18, R * .06, R * .18]))
    }
  } else {
    switch (sp.shape) {
      case 'cone': {
        const tiers = stage + 1
        for (let k = 0; k < tiers; k++) {
          const f = k / tiers, rad = R * (1.15 - f * .9), y = H * .28 + f * H * .72
          crown.add(part('cone', L(k), [0, y, 0], [rad, R * .95, rad], LEAF, [0, r(k) * 3, 0]))
          if ((sp.evergreen && season === 'winter') || sp.snowy) crown.add(part('cone', 0xf3f6f8, [0, y + R * .22, 0], [rad * .55, R * .4, rad * .55], null, [0, r(k) * 3, 0]))
        }
        crown.add(part('cone', L(1), [0, H * 1.06, 0], [R * .18, R * .5, R * .18], LEAF))
        break
      }
      case 'column':
        crown.add(part('ico1', L(0), [0, H * .55, 0], [R * .5, H * .38, R * .5], LEAF))
        crown.add(part('ico1', L(1), [0, H * .9, 0], [R * .36, H * .24, R * .36], LEAF))
        break
      case 'tall':
        for (let i = 0; i < 3; i++) cluster(i, (r(i) - .5) * R * .3, cy - R * .45 + i * R * .5, (r(i + 4) - .5) * R * .3, R * (.55 - i * .08), .9, 1)
        for (let i = 0; i < 2; i++) { const x = (i ? 1 : -1) * R * .45; branch(x, cy - R * .2, 0); cluster(i + 5, x, cy - R * .2, 0, R * .32) }
        break
      case 'willow': {
        cluster(0, 0, cy + R * .1, 0, R * 1.05, 1, .55)
        cluster(1, R * .3, cy + R * .35, 0, R * .55, 1, .6)
        const n = 14 + stage * 4, strand = shade(tint(leafHex, dormant), -.07)
        for (let i = 0; i < n; i++) {
          const a = i / n * 6.28 + r(i) * .3, d = R * (.8 + r(i + 9) * .22), len = R * (.7 + r(i) * .5)
          crown.add(part('cone', strand, [Math.cos(a) * d, cy - len * .45, Math.sin(a) * d], [R * .07, len, R * .07], { sway: .09 }, [Math.PI, 0, 0]))
        }
        break
      }
      case 'flat':
        branch(R * .55, H * .92, 0); branch(-R * .5, H * .88, R * .2)
        cluster(0, 0, H * 1.02, 0, R * 1.3, 1, .22)
        cluster(1, R * .6, H * .92, 0, R * .75, 1, .2)
        cluster(2, -R * .55, H * .9, R * .2, R * .7, 1, .2)
        break
      case 'palm': {
        let tx = 0
        for (let i = 0; i < 6; i++) {
          const f = i / 6, w = W * 1.3 * (1 - f * .35)
          tx = Math.sin(f * 1.3) * H * .2
          g.add(part('cyl', bark, [tx, f * H + H / 12, 0], [w, H / 6 * 1.08, w], null, [0, 0, -.14 - f * .1]))
        }
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * 6.28 + r(i) * .3
          crown.add(part('box', L(i), [tx + Math.cos(a) * R * .6, H - R * .1, Math.sin(a) * R * .6], [R * 1.25, .03 + W * .1, R * .3], LEAF, [0, -a, -.4]))
        }
        if (sp.fruit && stage >= 3) for (let i = 0; i < 4; i++) crown.add(part('sphere', sp.fruit, [tx + Math.cos(i * 1.6) * W * 1.2, H - R * .12, Math.sin(i * 1.6) * W * 1.2], [W * .9, W * .9, W * .9]))
        break
      }
      case 'banana':
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * 6.28 + r(i)
          crown.add(part('box', L(i), [Math.cos(a) * R * .35, H * .95, Math.sin(a) * R * .35], [R * .9, .02, R * .42], LEAF, [0, -a, .55]))
        }
        if (sp.fruit && stage >= 3) {
          const sx = W * 1.6, top = H * .86, len = H * .26
          crown.add(part('post', 0x6a7a3a, [sx, top - len / 2, 0], [W * .35, len, W * .35], null, [0, 0, .15]))
          for (let k = 0; k < 3 + stage; k++) {
            const y = top - len * (.25 + (k >> 1) * .22), a = k * 2.4
            crown.add(part('capsule', sp.fruit, [sx + Math.cos(a) * W * .6 - len * .05 * (k >> 1), y, Math.sin(a) * W * .6], [W * .32, W * 1.3, W * .32], null, [Math.sin(a) * .5, 0, -Math.cos(a) * .5]))
          }
        }
        break
      case 'cactus': {
        const c = L(0), w = W * 3.2
        g.add(part('capsule', c, [0, H / 2, 0], [w, H * .8, w]))
        if (stage >= 3) for (const [side, y] of [[1, .45], [-1, .6]]) {
          g.add(part('capsule', c, [side * w * 1.1, H * y, 0], [w * .7, w * 1.4, w * .7], null, [0, 0, side * Math.PI / 2]))
          g.add(part('capsule', c, [side * w * 1.8, H * y + w * 1.2, 0], [w * .7, w * 2.4, w * .7]))
        }
        for (let i = 0; i < 8; i++) g.add(part('box', shade(c, -.12), [Math.cos(i * .785) * w * .48, H / 2, Math.sin(i * .785) * w * .48], [.012, H * .75, .012], null, [0, i * .785, 0]))
        if (sp.bloom && (season === 'spring' || season === 'summer')) for (let i = 0; i < 4; i++) crown.add(part('sphere', sp.bloom, [Math.cos(i * 1.6) * w * .3, H * .98, Math.sin(i * 1.6) * w * .3], [w * .2, w * .15, w * .2]))
        break
      }
      case 'joshua':
        for (let i = 0; i < 3 + (stage > 3); i++) {
          const a = i * 2.2 + r(i), x = Math.cos(a) * R * .5, z = Math.sin(a) * R * .5, y = cy + (r(i + 2) - .4) * R * .5
          branch(x, y, z)
          for (let k = 0; k < 7; k++) crown.add(part('cone', L(k), [x, y, z], [R * .06, R * .45, R * .06], LEAF, [r(k + i * 9) * 6, 0, r(k + i * 7) * 6]))
        }
        break
      case 'baobab':
        g.add(part('cyl', bark, [0, H * .38, 0], [W * 5, H * .76, W * 5]))
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * 6.28 + r(i), x = Math.cos(a) * R * .55, z = Math.sin(a) * R * .55
          branch(x, H * .95, z)
          cluster(i, x, H * .98, z, R * .32, 1, .35)
        }
        break
      case 'mangrove':
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * 6.28 + r(i)
          g.add(part('post', bark, [Math.cos(a) * W * 2.5, H * .1, Math.sin(a) * W * 2.5], [W * .45, H * .3, W * .45], null, [Math.sin(a) * .7, 0, -Math.cos(a) * .7]))
        }
        cluster(0, 0, cy, 0, R * .8, 1, .6)
        for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(i); cluster(i + 1, Math.cos(a) * R * .55, cy - R * .1, Math.sin(a) * R * .55, R * .45, 1, .6) }
        break
      case 'reeds': {
        const n = 8 + stage * 3
        for (let i = 0; i < n; i++) {
          const a = r(i) * 6.28, d = r(i + 9) * W * 6, hh = H * (.55 + r(i + 4) * .5), x = Math.cos(a) * d, z = Math.sin(a) * d
          crown.add(part('post', L(i), [x, hh / 2, z], [.025, hh, .025], { sway: .08 }))
          if (sp.fruit) crown.add(part(sp.name === 'Pampas grass' ? 'cone' : 'capsule', sp.fruit, [x, hh + .05, z], sp.name === 'Pampas grass' ? [.09, .35, .09] : [.045, .14, .045], { sway: .08 }))
        }
        break
      }
      case 'bamboo': {
        const n = 3 + stage * 2
        for (let i = 0; i < n; i++) {
          const a = r(i) * 6.28, d = r(i + 9) * W * 5, hh = H * (.75 + r(i + 4) * .45), x = Math.cos(a) * d, z = Math.sin(a) * d
          crown.add(part('post', bark, [x, hh / 2, z], [.05, hh, .05], { sway: .03 }))
          for (let y = .35; y < hh; y += .4) crown.add(part('post', shade(bark, -.1), [x, y, z], [.065, .025, .065], { sway: .03 }))
          crown.add(part('ico', L(i), [x + .08, hh * .9, z], [.18, .05, .08], LEAF), part('ico', L(i + 1), [x - .07, hh * .75, z + .05], [.16, .05, .07], LEAF))
        }
        break
      }
      case 'shrub': {
        const sz = .22 + stage * .12
        for (let i = 0; i < 3 + (stage > 2) * 2; i++) {
          const a = i * 2.3 + r(i)
          cluster(i, Math.cos(a) * sz * .5, sz * (.7 + r(i + 3) * .3), Math.sin(a) * sz * .5, sz * (.6 + r(i + 6) * .2), 1, .8)
        }
        if (sp.bloom && (season !== 'winter' || sp.evergreen)) for (let i = 0; i < 6 + stage * 4; i++) {
          const a = r(i + 30) * 6.28, e = r(i + 40) * 1.1
          crown.add(part('sphere', sp.bloom, [Math.cos(a) * Math.cos(e) * sz * .95, sz * .75 + Math.sin(e) * sz * .6, Math.sin(a) * Math.cos(e) * sz * .95], [sz * .09, sz * .09, sz * .09], { sway: .035 }))
        }
        break
      }
      case 'mushroom': {
        const cap = sp.glow && !withered ? { glow: sp.glow } : null
        g.add(part('post', bark, [0, H * .3, 0], [W * 2.5, H * .6, W * 2.5]))
        crown.add(part('dome', L(0), [0, H * .58, 0], [R * .95, R * .6, R * .95], cap))
        for (let i = 0; i < 7; i++) { const a = r(i) * 6.28, e = .3 + r(i + 5) * .9; crown.add(part('sphere', 0xf4f0e6, [Math.cos(a) * Math.cos(e) * R * .9, H * .58 + Math.sin(e) * R * .56, Math.sin(a) * Math.cos(e) * R * .9], [R * .08, R * .03, R * .08])) }
        for (let i = 0; i < 2; i++) { const a = r(i + 20) * 6.28, x = Math.cos(a) * R * .8, z = Math.sin(a) * R * .8; g.add(part('post', bark, [x, .08, z], [.05, .16, .05]), part('dome', L(1), [x, .15, z], [.14, .1, .14], cap)) }
        break
      }
      case 'crystal': {
        const glow = sp.glow && !withered ? { glow: sp.glow, roughness: .3, metalness: .2 } : null
        for (let i = 0; i < 4 + stage; i++) {
          const a = i * 2.4 + r(i), tilt = i ? .25 + r(i + 3) * .4 : 0, hh = H * (i ? .45 + r(i + 7) * .35 : 1)
          crown.add(part('octa', L(i), [Math.cos(a) * tilt * H * .35, hh * .5, Math.sin(a) * tilt * H * .35], [W * 2.2, hh * .55, W * 2.2], glow, [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt]))
        }
        break
      }
      case 'fruit':
      default: {
        cluster(0, 0, cy, 0, R * .78)
        const n = stage >= 4 ? 6 : 4
        for (let i = 0; i < n; i++) {
          const a = i / n * 6.28 + r(i), x = Math.cos(a) * R * .62, z = Math.sin(a) * R * .62, y = cy + (r(i + 3) - .45) * R * .55
          if (stage >= 4 && i % 2 === 0) branch(x * .8, y - R * .1, z * .8)
          cluster(i + 1, x, y, z, R * (.42 + r(i + 5) * .2))
        }
        cluster(9, 0, cy + R * .42, 0, R * .5)
        if (sp.fruit && stage >= 3 && (sp.evergreen || season === 'summer' || season === 'autumn'))
          for (let i = 0; i < 6 + stage * 2; i++) {
            const a = r(i + 80) * 6.28, e = -.2 - r(i + 90) * .6
            crown.add(part('sphere', sp.fruit, [Math.cos(a) * Math.cos(e) * R * .9, cy + Math.sin(e) * R * .6, Math.sin(a) * Math.cos(e) * R * .9], [R * .09, R * .09, R * .09]))
          }
      }
    }
    if (sp.bloom && season === 'spring' && stage >= 3)
      for (let i = 0; i < 8 + stage * 3; i++) {
        const a = r(i + 30) * 6.28, e = r(i + 40) * 1.2 - .2
        crown.add(part('sphere', i % 3 ? sp.bloom : 0xffffff, [Math.cos(a) * Math.cos(e) * R * .85, cy + Math.sin(e) * R * .7, Math.sin(a) * Math.cos(e) * R * .85], [R * .07, R * .07, R * .07], { sway: .035 }))
      }
    if (season === 'autumn' && !sp.evergreen && trunked) for (let i = 0; i < 5; i++) g.add(part('sphere', L(i), [(r(i + 50) - .5) * R * 2, .015, (r(i + 60) - .5) * R * 2], [.08, .012, .06], null, [0, r(i) * 6, 0]))
  }
  if (stage === 5 && trunked) {
    g.add(part('ico', tint(0x5f7a45, dormant), [0, .04, 0], [W * 4.5, .1, W * 4.5]))
    for (let i = 0; i < 2; i++) {
      const a = r(i + 70) * 6.28, x = Math.cos(a) * W * 3, z = Math.sin(a) * W * 3
      g.add(part('post', 0xf2ead8, [x, .05, z], [.03, .1, .03]), part('dome', 0xb8422e, [x, .09, z], [.07, .06, .07]))
    }
  }
  if (withered) g.rotation.z = (r(9) - .5) * .45
  return g
}

// ---------- animals
function legs(g, col, pts, len, w) {
  return pts.map(([x, z]) => { const p = group(part('capsule', col, [0, -len / 2, 0], [w, len * .8, w])); p.position.set(x, len, z); g.add(p); return p })
}
function makeBird(body, breast) {
  const b = new THREE.Group(), wings = []
  b.add(part('sphere', body, [0, 0, 0], [.09, .08, .15]), part('sphere', breast, [0, -.02, .05], [.075, .065, .085]),
    part('sphere', body, [0, .05, .12], [.065, .065, .065]), part('cone', 0xd99a35, [0, .045, .19], [.018, .06, .018], null, [Math.PI / 2, 0, 0]),
    part('box', body, [0, .02, -.17], [.07, .012, .11], null, [.25, 0, 0]),
    part('sphere', 0x151515, [.035, .065, .16], [.012, .012, .012]), part('sphere', 0x151515, [-.035, .065, .16], [.012, .012, .012]))
  for (const side of [1, -1]) { const p = group(part('box', body, [side * .12, 0, 0], [.22, .012, .11])); p.position.set(side * .05, .03, 0); b.add(p); wings.push(p) }
  b.userData.wings = wings
  return b
}
function makeButterfly(col) {
  const b = new THREE.Group(), wings = []
  b.add(part('capsule', 0x2a2522, [0, 0, 0], [.012, .07, .012], null, [Math.PI / 2, 0, 0]))
  for (const side of [1, -1]) {
    const p = new THREE.Group()
    p.add(part('petal', col, [side * .06, 0, .02], [.13, .1, 1], { side: THREE.DoubleSide }, [-Math.PI / 2, 0, 0]))
    p.add(part('petal', shade(col, -.08), [side * .05, 0, -.04], [.09, .08, 1], { side: THREE.DoubleSide }, [-Math.PI / 2, 0, 0]))
    b.add(p); wings.push(p)
  }
  b.userData.wings = wings
  return b
}
function makeDeer(col, stag, horns) {
  const d = new THREE.Group(), light = shade(col, .12)
  d.add(part('capsule', col, [0, .82, 0], [.3, .45, .3], null, [Math.PI / 2, 0, 0]), part('sphere', light, [0, .74, .02], [.15, .1, .3]))
  const head = group(part('capsule', col, [0, .15, .05], [.1, .28, .1], null, [-.5, 0, 0]), part('sphere', col, [0, .36, .16], [.1, .09, .15]),
    part('sphere', 0x2a2420, [0, .33, .3], [.035, .03, .03]), part('cone', col, [.07, .45, .12], [.035, .1, .02], null, [0, 0, -.6]), part('cone', col, [-.07, .45, .12], [.035, .1, .02], null, [0, 0, .6]))
  if (stag) for (const s of [1, -1]) {
    head.add(part('post', 0xd8ccb0, [s * .05, .55, .12], [.014, .22, .014], null, [0, 0, -s * .3]))
    head.add(part('post', 0xd8ccb0, [s * .1, .62, .16], [.012, .12, .012], null, [.5, 0, -s * .6]))
  }
  if (horns) for (const s of [1, -1]) head.add(part('cone', 0x4a4038, [s * .05, .5, .06], [.025, .2, .025], null, [-.7, 0, -s * .2]))
  head.position.set(0, .9, .26); d.add(head)
  d.add(part('sphere', 0xf2ede4, [0, .92, -.33], [.05, .06, .04]))
  d.userData.legs = legs(d, shade(col, -.06), [[.09, .22], [-.09, .22], [.09, -.2], [-.09, -.2]], .62, .07)
  d.userData.head = head
  return d
}
function makeFox(col = 0xd06a28) {
  const f = new THREE.Group()
  f.add(part('capsule', col, [0, .32, 0], [.17, .3, .17], null, [Math.PI / 2, 0, 0]), part('sphere', 0xf1ebe0, [0, .28, .1], [.1, .08, .14]))
  const head = group(part('sphere', col, [0, 0, 0], [.1, .09, .1]), part('cone', col, [0, -.01, .12], [.05, .14, .05], null, [Math.PI / 2, 0, 0]),
    part('sphere', 0x1a1612, [0, -.01, .19], [.018, .016, .016]), part('cone', shade(col, -.3), [.05, .1, -.01], [.035, .08, .02]), part('cone', shade(col, -.3), [-.05, .1, -.01], [.035, .08, .02]))
  head.position.set(0, .42, .26); f.add(head)
  const tail = group(part('cone', col, [0, 0, -.16], [.07, .32, .07], null, [-Math.PI / 2, 0, 0]), part('sphere', 0xf4efe6, [0, 0, -.33], [.05, .05, .06]))
  tail.position.set(0, .36, -.2); f.add(tail)
  f.userData.legs = legs(f, shade(col, -.35), [[.06, .12], [-.06, .12], [.06, -.12], [-.06, -.12]], .25, .045)
  f.userData.tail = tail
  return f
}
function makeRabbit(col = 0xb9a28a) {
  return group(part('sphere', col, [0, .13, 0], [.13, .12, .17]), part('sphere', col, [0, .24, .13], [.085, .08, .085]),
    part('capsule', shade(col, .06), [.03, .37, .1], [.028, .12, .02], null, [-.2, 0, -.15]), part('capsule', shade(col, .06), [-.03, .37, .1], [.028, .12, .02], null, [-.2, 0, .15]),
    part('sphere', 0xf6f2ea, [0, .15, -.17], [.045, .045, .045]), part('sphere', 0x1a1612, [.045, .26, .2], [.012, .012, .012]), part('sphere', 0x1a1612, [-.045, .26, .2], [.012, .012, .012]))
}

function makeWader(body, legCol) {
  const w = group(part('sphere', body, [0, .55, 0], [.13, .12, .22]), part('box', shade(body, -.1), [0, .56, -.2], [.1, .04, .12], null, [.3, 0, 0]),
    part('post', legCol, [.05, .25, 0], [.016, .5, .016]), part('post', legCol, [-.05, .25, 0], [.016, .5, .016]))
  const neck = group(part('capsule', body, [0, .15, 0], [.04, .3, .04]), part('sphere', body, [0, .33, .03], [.05, .05, .07]), part('cone', 0xd9a040, [0, .32, .13], [.015, .15, .015], null, [Math.PI / 2, 0, 0]))
  neck.position.set(0, .62, .16); w.add(neck); w.userData.neck = neck
  return w
}
const makeFrog = () => group(part('sphere', 0x5f9a3a, [0, .05, 0], [.07, .045, .08]), part('sphere', 0x5f9a3a, [.035, .09, .04], [.022, .022, .022]), part('sphere', 0x5f9a3a, [-.035, .09, .04], [.022, .022, .022]), part('sphere', 0x151515, [.035, .1, .055], [.01, .01, .01]), part('sphere', 0x151515, [-.035, .1, .055], [.01, .01, .01]))
const makeCrab = () => group(part('sphere', 0xc8452e, [0, .05, 0], [.1, .04, .07]), part('sphere', 0xd8553e, [.1, .05, .06], [.04, .03, .03]), part('sphere', 0xd8553e, [-.1, .05, .06], [.04, .03, .03]), part('post', 0x1a1612, [.03, .1, .05], [.008, .05, .008]), part('post', 0x1a1612, [-.03, .1, .05], [.008, .05, .008]))
const makeTurtle = () => group(part('dome', 0x5a6a3a, [0, .02, 0], [.22, .13, .26]), part('sphere', 0x8a9a6a, [0, .05, .28], [.06, .05, .07]), ...[[.18, .12], [-.18, .12], [.16, -.16], [-.16, -.16]].map(([x, z]) => part('sphere', 0x8a9a6a, [x, .02, z], [.08, .02, .04], null, [0, x * z > 0 ? .6 : -.6, 0])))
const makeLizard = () => group(part('capsule', 0x9a7a4a, [0, .03, 0], [.035, .14, .035], null, [Math.PI / 2, 0, 0]), part('cone', 0x9a7a4a, [0, .03, -.2], [.025, .2, .025], null, [-Math.PI / 2, 0, 0]), part('sphere', 0x8a6a3a, [0, .04, .13], [.03, .025, .04]))
function makeHedgehog() {
  const h = group(part('sphere', 0x6a5a48, [0, .08, 0], [.11, .08, .13]), part('cone', 0xc8a888, [0, .06, .13], [.035, .07, .035], null, [Math.PI / 2, 0, 0]))
  for (let i = 0; i < 14; i++) h.add(part('cone', 0x3a2e24, [Math.cos(i * 1.3) * .07, .1 + (i % 3) * .02, Math.sin(i * 1.3) * .07 - .02], [.012, .06, .012], null, [Math.sin(i * 1.3) * .8, 0, -Math.cos(i * 1.3) * .8]))
  return h
}

export const phaseOf = h => h < 5 || h >= 20.5 ? 'night' : h < 8 ? 'dawn' : h < 17.5 ? 'day' : 'dusk'
const SKY = [
  [0, 0x0a1026, 0x1a2140, 0, .3], [5, 0x0f1733, 0x2a2c4f, 0, .3], [6.5, 0x5a78b0, 0xf2b38a, 1.2, .8],
  [9, 0x3f8fe0, 0xd2ecfa, 2.7, 1.3], [16.5, 0x3f8fe0, 0xdcf0fa, 2.6, 1.3], [18.5, 0x4a5a9a, 0xf09a6a, 1.1, .8],
  [20, 0x1a1f45, 0x4a3a6a, .1, .4], [24, 0x0a1026, 0x1a2140, 0, .3],
]
const cA = new THREE.Color(), cB = new THREE.Color()
function skyAt(h) {
  const i = SKY.findIndex((k, j) => h >= k[0] && h < SKY[j + 1][0])
  const [h0, t0, b0, s0, a0] = SKY[i], [h1, t1, b1, s1, a1] = SKY[i + 1], t = (h - h0) / (h1 - h0)
  return { top: new THREE.Color().lerpColors(cA.setHex(t0), cB.setHex(t1), t), bottom: new THREE.Color().lerpColors(cA.setHex(b0), cB.setHex(b1), t), sun: s0 + (s1 - s0) * t, amb: a0 + (a1 - a0) * t }
}
function points(count, spread, color, size, height = 25, opts = {}) {
  const pos = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) pos.set([(Math.random() - .5) * spread, Math.random() * height, (Math.random() - .5) * spread], i * 3)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, depthWrite: false, ...opts }))
}
function drift(pts, fall, sway, top, dt, t) {
  const p = pts.geometry.attributes.position.array
  for (let i = 0; i < p.length; i += 3) { p[i + 1] -= fall * dt; p[i] += Math.sin(t * .8 + i) * sway; if (p[i + 1] < 0) p[i + 1] += top; if (p[i + 1] > top) p[i + 1] -= top }
  pts.geometry.attributes.position.needsUpdate = true
}

export async function createWorld(canvas, { onPick, onSighting }) {
  await kitReady
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.14
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0xcfe6f3, 60, 220)
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 700)
  const controls = new OrbitControls(camera, canvas)
  Object.assign(controls, { enableDamping: true, dampingFactor: .06, maxPolarAngle: 1.38, minDistance: 3, maxDistance: 110, autoRotateSpeed: .3 })

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+.12,0.,1.); gl_FragColor = vec4(mix(bottom, top, pow(h,.8)), 1.); \n#include <colorspace_fragment>\n }',
  })
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), skyMat))

  const hemi = new THREE.HemisphereLight(0xe8f4ff, 0x6a8a3a, 1)
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.5)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, far: 260 })
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .02
  const moonLight = new THREE.DirectionalLight(0x9fb4e0, .35)
  scene.add(hemi, sun, sun.target, moonLight)

  const starPos = new Float32Array(1400 * 3)
  for (let i = 0; i < 1400; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * .95)
    starPos.set([280 * Math.sin(ph) * Math.cos(th), 280 * Math.cos(ph), 280 * Math.sin(ph) * Math.sin(th)], i * 3)
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }))
  const moon = new THREE.Mesh(GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xf1ecd2, fog: false, toneMapped: false }))
  const moonGlow = halo(0xcfd8ff, 60, .35)
  const sunDisc = new THREE.Mesh(GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xfff0b0, fog: false, toneMapped: false }))
  const sunGlow = halo(0xffe2a0, 90, .5)
  const shadeDisc = new THREE.Mesh(GEO.sphere, new THREE.MeshBasicMaterial({ color: 0x1a1a22, fog: false }))
  scene.add(stars, moon, moonGlow, sunDisc, sunGlow, shadeDisc)

  const world = new THREE.Group()
  scene.add(world)
  const view = {}
  let anims = [], picks = [], growing = [], flash = 0, R = 12, running = false, raf = 0, t = 0, glide = null, freeOn = false, extentR = 60
  const keys = new Set()
  addEventListener('keydown', e => { if (freeOn && !e.target.closest('input, select, textarea')) keys.add(e.key.toLowerCase()) })
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()))
  addEventListener('blur', () => keys.clear())
  controls.enablePan = false; controls.screenSpacePanning = false
  const clock = new THREE.Clock()
  // photo mode can preview another hour or sky; otherwise everything follows the real clock
  let ov = {}
  const live = () => { const n = new Date(); return ov.hour ?? n.getHours() + n.getMinutes() / 60 }

  function rebuild(resetCamera) {
    ensurePositions()
    const shared = new Set(Object.values(GEO))
    world.traverse(o => { if (o.geometry && !shared.has(o.geometry) && !o.geometry.userData.keep) o.geometry.dispose() })
    world.clear()
    anims = []; picks = []; growing = []
    const season = seasonOf(), weather = ov.weather || weatherAt()
    const phase = phaseOf(live())
    const h = hours(), has = k => owned(k) > 0
    const idleDays = done().length ? (Date.now() - done().at(-1).end) / DAY : 0
    const dormant = idleDays > 5
    const events = eventsFor(new Date())
    const all = db.sessions
    const day = phase === 'day' || phase === 'dawn', night = phase === 'night', lit = night || phase === 'dusk'
    const wet = weather === 'rain' || weather === 'storm'
    // how many of each creature live here: what you own times a small flock size, capped so the frame rate holds
    const FLOCK = { butterfly: 5, bird: 3, rabbit: 2, fish: 3, firefly: 14, duck: 2, bee: 4, chick: 3, frog: 3, crab: 3, turtle: 2, parrot: 2, flamingo: 3, lizard: 2, hedgehog: 2, snowhare: 2, penguin: 3, goat: 2, dragonfly: 2, sheep: 3, bat: 3, glowmoth: 5 }
    const count = k => dormant ? 0 : Math.min(owned(k), 4) * (FLOCK[k] || 1)
    const add = (...o) => world.add(...o)
    // static scenery collects here and becomes one mesh at the end
    const S = new THREE.Group(), addS = (...o) => S.add(...o)

    const lands = BIOMES.filter(b => landOpen(b.key))
    const onIsle = key => all.filter(s => (s.isle || 'meadow') === key)
    const reach = list => list.reduce((m, s) => Math.max(m, Math.hypot(...s.pos)), 0)
    R = Math.max(11, reach(onIsle('meadow')) + 4, 9 + .5 * Math.sqrt(h))
    const centers = { meadow: [0, 0, R] }
    for (const b of lands.slice(1)) {
      const list = onIsle(b.key), r = Math.max(8, reach(list) + 3.5, 7 + Math.sqrt(list.length) * .8), d = R + r + 12
      centers[b.key] = [Math.cos(b.angle) * d, Math.sin(b.angle) * d, r]
    }
    const extent = Math.max(...Object.values(centers).map(([x, z, r]) => Math.hypot(x, z) + r))
    extentR = extent

    const GROUND = {
      meadow: { spring: 0x86b35a, summer: 0x74a24a, autumn: 0xa39c4e, winter: 0xe8eef0 }[season],
      forest: { spring: 0x5f8f45, summer: 0x4f7d3a, autumn: 0x8a7a3a, winter: 0xdfe6e8 }[season],
      wetland: season === 'winter' ? 0xd8e2e2 : 0x6f8f50,
      desert: 0xd9b97a, beach: 0xe6d3a0, alpine: season === 'winter' ? 0xeef2f4 : 0x8a9a78, tundra: 0xeef3f5, glade: season === 'winter' ? 0xc8cce0 : 0x56617a,
    }
    const CLIFF = { desert: 0xa8653a, beach: 0xc9b07a, tundra: 0x9aa8b0, alpine: 0x7a7a70, glade: 0x4a4460 }
    const sea = new THREE.Mesh(new THREE.CircleGeometry(600, 64), SEA)
    sea.rotation.x = -Math.PI / 2; sea.position.y = -1.7
    SEA.uniforms.deep.value.setHex(season === 'winter' ? 0x5f8aa0 : 0x1a6f9a); SEA.uniforms.shallow.value.setHex(season === 'winter' ? 0xbfe0ea : 0x59d2cf)
    Object.values(centers).forEach(([x, z, r], i) => i < 8 && SEA.uniforms.isles.value[i].set(x, z, r + .3))
    for (let i = Object.keys(centers).length; i < 8; i++) SEA.uniforms.isles.value[i].set(0, 0, -1)
    add(sea)

    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), e = new THREE.Euler()
    function island(key, cx, cz, r) {
      const baseHex = tint(GROUND[key], dormant), top = new THREE.RingGeometry(.01, r, 96, 30)
      const col = new THREE.Color(), base = new THREE.Color(baseHex), dark = base.clone().multiplyScalar(.82), path = new THREE.Color(0xb7a98a), grassy = new THREE.Color(0x8fbf5a)
      const colors = [], pos = top.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), d = Math.hypot(x, y)
        const n = Math.sin((x + cx) * .7) * Math.cos((y + cz) * .6) + Math.sin(x * 1.9 + y * 1.3) * .5
        col.copy(base).lerp(dark, Math.max(0, n) * .22)
        if (key === 'meadow' && d < 1.4) col.lerp(path, .5)
        if (key === 'beach' && d < r * .55) col.copy(grassy).lerp(dark, Math.max(0, n) * .3)
        colors.push(col.r, col.g, col.b)
        pos.setZ(i, d > 1 ? n * (key === 'desert' ? .12 : .03) : 0)
      }
      top.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      top.computeVertexNormals()
      const ground = new THREE.Mesh(top, speckle(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })))
      ground.rotation.x = -Math.PI / 2; ground.position.set(cx, 0, cz); ground.receiveShadow = true
      add(ground)
      addS(part('post', shade(baseHex, -.12), [cx, -.3, cz], [r * 2, .5, r * 2]), part('cyl', CLIFF[key] || 0x7a5a3e, [cx, -2.1, cz], [r * 1.35, 3.2, r * 1.35], null, [Math.PI, 0, 0]))
      for (let i = 0; i < Math.round(r * 1.2); i++) { const a = rnd(i + cx) * 6.28, d = r * (.96 + rnd(i + 910) * .04); addS(part('ico', 0x8f8a7e, [cx + Math.cos(a) * d, -.35, cz + Math.sin(a) * d], [.5 + rnd(i) * .6, .35, .45])) }

      flora(key, cx, cz, r)
      const blades = { meadow: 500 + h * 18, forest: 900, wetland: 900, alpine: 350, beach: 260, desert: 70, tundra: 0, glade: 500 }[key]
      const count = season === 'winter' && key !== 'beach' && key !== 'desert' ? 0 : Math.min(1600, blades)
      if (count) {
        const grass = new THREE.InstancedMesh(GEO.cone, mat(0xffffff, { sway: .22 }), count)
        const [c1, c2] = { desert: [0xb8a060, 0xd0b878], wetland: [0x5f8a3a, 0x7fa850], forest: [0x4f7a32, 0x6f9a40], glade: [0x4f6f8a, 0x7a86c0] }[key] || (season === 'autumn' ? [0x9a9340, 0xb5a04a] : [0x5f9038, 0x88b54c])
        const g1 = new THREE.Color(tint(c1, dormant)), g2 = new THREE.Color(tint(c2, dormant)), gc = new THREE.Color()
        const span = key === 'beach' ? r * .55 : r - .4, tall = key === 'wetland' ? 1.8 : 1
        for (let i = 0; i < count; i++) {
          const rr = Math.sqrt(rnd(i + 1e4 + cx)) * span, a = rnd(i + 2e4 + cz) * Math.PI * 2
          m4.compose(v.set(cx + rr * Math.cos(a), .09, cz + rr * Math.sin(a)), q.setFromEuler(e.set((rnd(i + 3) - .5) * .4, 0, (rnd(i + 4) - .5) * .4)), sc.set(.035, (.16 + rnd(i) * .16) * tall, .035))
          grass.setMatrixAt(i, m4)
          grass.setColorAt(i, gc.copy(g1).lerp(g2, rnd(i + 5)))
        }
        grass.receiveShadow = true
        add(grass)
      }
      const R_ = (i, k = 0) => rnd(i * 13.7 + k + cx * 3.1)
      if (key === 'forest') {
        for (let i = 0; i < 40; i++) { const a = R_(i) * 6.28, d = Math.sqrt(R_(i, 1)) * r * .92, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; for (let k = 0; k < 4; k++) addS(part('cone', 0x3f6f32, [x, .12, z], [.05, .35, .02], { sway: .15 }, [.7, k * 1.57, 0])) }
        for (let i = 0; i < 18; i++) { const a = R_(i, 2) * 6.28, d = Math.sqrt(R_(i, 3)) * r * .9, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; addS(part('post', 0xf2ead8, [x, .05, z], [.035, .1, .035]), part('dome', [0xb8422e, 0xc9a26a, 0xe8e0d0][i % 3], [x, .09, z], [.08, .06, .08])) }
        for (let i = 0; i < 4; i++) { const a = R_(i, 4) * 6.28, d = r * (.4 + R_(i, 5) * .4); addS(part('post', 0x5a4432, [cx + Math.cos(a) * d, .12, cz + Math.sin(a) * d], [.22, 1.6, .22], null, [Math.PI / 2, a, 0])) }
        for (let i = 0; i < 10; i++) { const a = R_(i, 6) * 6.28, d = r * R_(i, 7) * .9; addS(part('ico', 0x7a8070, [cx + Math.cos(a) * d, .1, cz + Math.sin(a) * d], [.3, .2, .25]), part('ico', 0x5f8a3a, [cx + Math.cos(a) * d, .22, cz + Math.sin(a) * d], [.26, .06, .22])) }
      }
      if (key === 'wetland') for (const [px, pz, pr] of BIOME_KEEP.wetland) {
        const w = new THREE.Mesh(GEO.disc, new THREE.MeshStandardMaterial({ color: season === 'winter' ? 0xcfe3ee : 0x4f7f7a, roughness: .1, metalness: .2 }))
        w.rotation.x = -Math.PI / 2; w.position.set(cx + px, .04, cz + pz); w.scale.setScalar(pr - .3); add(w)
        for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + R_(i, px) * .3; addS(part('post', 0x6f8a3a, [cx + px + Math.cos(a) * pr, .3, cz + pz + Math.sin(a) * pr], [.02, .6, .02], { sway: .12 }), part('capsule', 0x6a4a2a, [cx + px + Math.cos(a) * pr, .62, cz + pz + Math.sin(a) * pr], [.035, .1, .035], { sway: .12 })) }
        for (let i = 0; i < 5; i++) addS(part('disc', 0x4f8a3a, [cx + px + (R_(i, pz) - .5) * pr, .05, cz + pz + (R_(i, px + 1) - .5) * pr], [.24, .24, 1], null, [-Math.PI / 2, 0, 0]))
      }
      if (key === 'desert') {
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + R_(i), d = r * .78; addS(part('sphere', 0xd9b070, [cx + Math.cos(a) * d, -.1, cz + Math.sin(a) * d], [1.6 + R_(i, 1), .45, 1.1])) }
        const [mx, mz] = BIOME_KEEP.desert[0]
        for (let k = 0; k < 3; k++) addS(part('post', [0xb8683a, 0xa85a32, 0xc8784a][k], [cx + mx, .5 + k * .9, cz + mz], [2.6 - k * .5, .9, 2.4 - k * .5]))
        for (let i = 0; i < 14; i++) { const a = R_(i, 2) * 6.28, d = r * R_(i, 3) * .9; addS(part('ico', 0xb89a70, [cx + Math.cos(a) * d, .06, cz + Math.sin(a) * d], [.18, .1, .15])) }
      }
      if (key === 'beach') {
        for (let i = 0; i < 3; i++) { const a = R_(i) * 6.28, d = r * .75; addS(part('post', 0xb8a488, [cx + Math.cos(a) * d, .08, cz + Math.sin(a) * d], [.12, 1.4, .12], null, [Math.PI / 2, a, .2])) }
        for (let i = 0; i < 16; i++) { const a = R_(i, 1) * 6.28, d = r * (.65 + R_(i, 2) * .3); addS(part('sphere', [0xf2c6c0, 0xf4efe4, 0xe8b88a][i % 3], [cx + Math.cos(a) * d, .03, cz + Math.sin(a) * d], [.06, .03, .05])) }
      }
      if (key === 'alpine') {
        for (let i = 0; i < 3; i++) { const a = R_(i) * 6.28, d = r * .7, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; addS(part('cone', 0x8a8a80, [x, 1.2, z], [1.6, 2.6, 1.6]), part('cone', 0xf4f7f8, [x, 2.15, z], [.6, .8, .6])) }
        for (let i = 0; i < 20; i++) { const a = R_(i, 1) * 6.28, d = r * R_(i, 2) * .92; addS(part('ico', 0x9a9a90, [cx + Math.cos(a) * d, .08, cz + Math.sin(a) * d], [.25 + R_(i, 3) * .3, .18, .22])) }
        for (let i = 0; i < 6; i++) { const a = R_(i, 4) * 6.28, d = r * R_(i, 5) * .8; addS(part('disc', 0xf4f7f8, [cx + Math.cos(a) * d, .03, cz + Math.sin(a) * d], [.8 + R_(i, 6), .6, 1], null, [-Math.PI / 2, 0, 0])) }
      }
      if (key === 'glade') {
        const gl = lit ? 1.1 : .35
        for (let i = 0; i < 16; i++) {
          const a = R_(i) * 6.28, d = Math.sqrt(R_(i, 1)) * r * .9, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, hh = .18 + R_(i, 2) * .3, cap = [0x6fb7d9, 0xb48af0, 0x7ae0c0][i % 3]
          addS(part('post', 0xefe6d8, [x, hh / 2, z], [.05, hh, .05]), part('dome', cap, [x, hh, z], [.16, .1, .16], { glow: gl }))
        }
        for (let i = 0; i < 9; i++) { const a = R_(i, 3) * 6.28, d = r * (.25 + R_(i, 4) * .6), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, hh = .5 + R_(i, 5) * .7; addS(part('octa', [0xa8c8f0, 0xc8b0f0][i % 2], [x, hh * .45, z], [.14, hh * .5, .14], { glow: gl * .7, roughness: .3 }, [(R_(i, 6) - .5) * .5, 0, (R_(i, 7) - .5) * .5])) }
        const pool = new THREE.Mesh(GEO.disc, new THREE.MeshStandardMaterial({ color: 0x7fd0e8, roughness: .1, emissive: 0x3f8fb0, emissiveIntensity: lit ? .9 : .2 }))
        pool.rotation.x = -Math.PI / 2; pool.position.set(cx + r * .3, .04, cz - r * .25); pool.scale.setScalar(1.5); add(pool)
        if (lit) for (let i = 0; i < 12; i++) { const m = halo([0x9fe0ff, 0xd0b0ff][i % 2], .35, .7), ox = cx + (R_(i, 8) - .5) * r * 1.5, oz = cz + (R_(i, 9) - .5) * r * 1.5; add(m); anims.push(() => m.position.set(ox + Math.sin(t * .3 + i) * .6, .6 + Math.sin(t * .5 + i * 2) * .35 + (i % 3) * .4, oz + Math.cos(t * .25 + i) * .6)) }
      }
      if (key === 'tundra') {
        for (let i = 0; i < 3; i++) { const a = R_(i) * 6.28, d = r * (.3 + R_(i, 1) * .4); const ice = new THREE.Mesh(GEO.disc, new THREE.MeshStandardMaterial({ color: 0xbfe0ee, roughness: .15, metalness: .3 })); ice.rotation.x = -Math.PI / 2; ice.position.set(cx + Math.cos(a) * d, .03, cz + Math.sin(a) * d); ice.scale.setScalar(1 + R_(i, 2)); add(ice) }
        for (let i = 0; i < 16; i++) { const a = R_(i, 3) * 6.28, d = r * R_(i, 4) * .9, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; addS(part('ico', 0x8a949a, [x, .1, z], [.3, .2, .26]), part('ico', 0xf6f9fa, [x, .22, z], [.26, .07, .22])) }
      }
    }
    function flower(x, z, color, kind, k) {
      const hh = .14 + rnd(k) * .14
      addS(part('post', 0x5f8a3a, [x, hh / 2, z], [.014, hh, .014], { sway: .1 }))
      if (kind === 0) addS(part('cone', color, [x, hh + .04, z], [.05, .1, .05], { sway: .1 }, [Math.PI, 0, 0]))
      else if (kind === 1) addS(part('ico', color, [x, hh, z], [.07, .025, .07], { sway: .1 }), part('ico', 0xf2c230, [x, hh + .015, z], [.025, .02, .025], { sway: .1 }))
      else addS(part('ico', color, [x, hh, z], [.05, .05, .05], { sway: .1 }))
    }
    const FLORA = {
      meadow: [0xf4d35e, 0xf28ca5, 0xffffff, 0xb59ae6, 0xf08a4b, 0x7aa6e0, 0xe0506a],
      forest: [0x7a8ae0, 0xffffff, 0xb59ae6, 0xe06a8a],
      wetland: [0x9a7ad0, 0xf4d35e, 0xffffff, 0x7aa6e0],
      desert: [0xf28ca5, 0xf4d35e, 0xe0506a],
      beach: [0xf28ca5, 0xffffff, 0xf08a4b, 0xe0506a],
      alpine: [0xffffff, 0xb59ae6, 0x7aa6e0, 0xf4d35e],
      tundra: [],
      glade: [0x9ad0f0, 0xc8a8f0, 0xf0f0ff, 0x8af0d0],
    }
    function flora(key, cx, cz, r) {
      const pal = FLORA[key], f = (i, k) => rnd(i * 7.7 + k + cx * 1.3 + cz)
      const bloom = season !== 'winter' && !dormant
      const patches = bloom ? { meadow: 18, forest: 12, wetland: 8, desert: 6, beach: 7, alpine: 12, tundra: 0, glade: 12 }[key] : 0
      for (let p = 0; p < patches; p++) {
        const a = f(p, 1) * 6.28, d = Math.sqrt(f(p, 2)) * r * .9, px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d
        const col = pal[p % pal.length], kind = p % 3, n = 7 + Math.floor(f(p, 3) * 8)
        for (let i = 0; i < n; i++) flower(px + (f(p, i + 10) - .5) * 1.3, pz + (f(p, i + 30) - .5) * 1.3, season === 'autumn' ? [0xd9892e, 0xc9a53a, 0xa0522d][i % 3] : col, kind, p * 50 + i)
      }
      const bushes = { meadow: 12, forest: 18, wetland: 8, desert: 4, beach: 6, alpine: 8, tundra: 5, glade: 8 }[key]
      for (let i = 0; i < bushes; i++) {
        const a = f(i, 60) * 6.28, d = r * (.82 + f(i, 61) * .12), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, sz = .28 + f(i, 62) * .25
        const leaf = tint(key === 'desert' ? 0x8a9a5a : key === 'tundra' ? 0x5a7a6a : key === 'glade' ? [0x5a6a9a, 0x6a5a9a][i % 2] : season === 'autumn' ? [0xb8683a, 0x9a8a3a][i % 2] : [0x4f8a3a, 0x3f7a3a, 0x5f9a45][i % 3], dormant)
        for (let k = 0; k < 3; k++) addS(part('ico1', leaf, [x + (k - 1) * sz * .5, sz * (.55 + (k % 2) * .2), z + (f(i, 63 + k) - .5) * sz * .6], [sz * .6, sz * .5, sz * .6], { sway: .03 }))
        if (bloom && key !== 'tundra') for (let k = 0; k < 7; k++) addS(part('sphere', key === 'forest' ? [0x3a3a8a, 0xb82a3a][i % 2] : pal[(i + k) % pal.length], [x + (f(i, 70 + k) - .5) * sz * 1.4, sz * (.6 + f(i, 80 + k) * .45), z + (f(i, 90 + k) - .5) * sz * 1.1], [.045, .045, .045]))
      }
      if (key !== 'meadow' || h < 1) return
      // garden border around home: raised beds and low hedges on the rim, clear of trees
      const beds = Math.max(6, Math.floor(r * 1.1))
      for (let i = 0; i < beds; i++) {
        const a = i / beds * 6.28 + .15, d = r - 1.4, x = Math.cos(a) * d, z = Math.sin(a) * d
        if (Object.values(RESERVED).some(([rx, rz, rr]) => Math.hypot(x - rx, z - rz) < rr + .8)) continue
        if (i % 2) { addS(part('box', tint(0x3f7a3a, dormant), [x, .22, z], [1.5, .45, .45], { sway: .01 }, [0, -a + Math.PI / 2, 0])); continue }
        addS(part('box', 0x7a5a3e, [x, .1, z], [1.6, .2, .6], null, [0, -a + Math.PI / 2, 0]))
        if (!bloom) continue
        const tx = -Math.sin(a), tz = Math.cos(a)
        for (let k = 0; k < 9; k++) for (const row of [-.14, .14]) flower(x + tx * (k - 4) * .17 + Math.cos(a) * row, z + tz * (k - 4) * .17 + Math.sin(a) * row, FLORA.meadow[(i + (row > 0)) % 7], (i + k) % 3, i * 100 + k)
      }
      const ga = 3.9, gx = Math.cos(ga) * (r - 1.3), gz = Math.sin(ga) * (r - 1.3), px = -Math.sin(ga) * .8, pz = Math.cos(ga) * .8
      addS(part('post', 0xe8e0d0, [gx + px, .8, gz + pz], [.1, 1.6, .1]), part('post', 0xe8e0d0, [gx - px, .8, gz - pz], [.1, 1.6, .1]), part('box', 0xe8e0d0, [gx, 1.62, gz], [.12, .1, 1.9], null, [0, -ga, 0]))
      const vine = []
      for (let k = 0; k <= 5; k++) vine.push([1, k / 5 * 1.6], [-1, k / 5 * 1.6])
      for (let k = -2; k <= 2; k++) vine.push([k / 2.5, 1.66])
      vine.forEach(([side, y], k) => {
        addS(part('ico', tint(0x4f8a3a, dormant), [gx + px * side, y, gz + pz * side], [.14, .12, .14], { sway: .04 }))
        if (bloom && k % 2) addS(part('sphere', k % 4 > 1 ? 0xf28ca5 : 0xb59ae6, [gx + px * side, y + .07, gz + pz * side], [.05, .05, .05]))
      })
    }
    for (const b of lands) island(b.key, ...centers[b.key])

    const flowerCount = season === 'winter' || dormant ? 0 : Math.min(320, Math.floor(h * 3.5) + 12)
    if (flowerCount) {
      const heads = new THREE.InstancedMesh(GEO.ico, mat(0xffffff, { sway: .08, flatShading: false }), flowerCount)
      const stems = new THREE.InstancedMesh(GEO.post, mat(0x5f8a3a, { sway: .1 }), flowerCount)
      const palette = season === 'autumn' ? [0xd9892e, 0xc9a53a, 0xa0522d] : [0xf4d35e, 0xf28ca5, 0xffffff, 0xb59ae6, 0xf08a4b, 0x7aa6e0]
      const fc = new THREE.Color()
      for (let i = 0; i < flowerCount; i++) {
        const cl = Math.floor(rnd(i + 5e4) * 14), ca = cl * 2.4, cr = Math.sqrt(rnd(cl + 6e4)) * (R - 1.5)
        const x = Math.cos(ca) * cr + (rnd(i + 3e4) - .5) * 2.2, z = Math.sin(ca) * cr + (rnd(i + 4e4) - .5) * 2.2, hgt = .14 + rnd(i) * .12
        m4.compose(v.set(x, hgt, z), q.identity(), sc.set(.055, .045, .055)); heads.setMatrixAt(i, m4)
        heads.setColorAt(i, fc.setHex(palette[cl % palette.length]))
        m4.compose(v.set(x, hgt / 2, z), q, sc.set(.012, hgt, .012)); stems.setMatrixAt(i, m4)
      }
      add(heads, stems)
    }

    const treeObjs = []
    for (const s of all) {
      const c = centers[s.isle || 'meadow'] || centers.meadow
      const grow = s.ok || s.revived ? 1 + Math.min((Date.now() - s.end) / DAY / 365, .35) : 1
      const more = Array.isArray(s.more) ? s.more.filter(t => Array.isArray(t?.pos) && t.pos.length === 2) : []
      for (const [i, t] of [{ stage: s.stage ?? stageFor(s.min), pos: s.pos }, ...more].entries()) {
        const st = Math.max(1, Math.min(5, +t.stage || 1)), seed = s.id + i * 7919
        const tree = bake(buildTree(s.species || 'oak', st, season, !s.ok && !s.revived, seed, dormant))
        tree.position.set(c[0] + t.pos[0], 0, c[1] + t.pos[1])
        tree.rotation.y = rnd(seed) * 6.28
        tree.scale.setScalar(grow)
        tree.userData = { pick: { session: s }, base: grow, height: [0, .45, 1, 1.6, 2.3, 3.2][st] * (SPECIES[s.species]?.tall || 1) * grow }
        add(tree); picks.push(tree); treeObjs.push(tree)
        if (s.id > db.seenTree && !isStill()) { tree.scale.setScalar(.001); growing.push({ o: tree, t0: -1, delay: growing.length * .25 }) }
      }
    }
    if (all.length) { db.seenTree = all.at(-1).id; save() }
    const tall = treeObjs.filter(o => o.userData.height > 1.4 && o.userData.pick.session.ok && ['round', 'cone', 'tall', 'willow', 'fruit', 'baobab', 'mangrove', 'column', 'flat'].includes(SPECIES[o.userData.pick.session.species]?.shape))

    if (has('path')) {
      const [lx, lz] = RESERVED.library
      for (let i = 0; i < 26; i++) {
        const f = i / 25, x = lx * f + Math.sin(f * 5) * 1.2, z = lz * f + Math.cos(f * 4)
        addS(part('post', 0xbdb5a4, [x, .02, z], [.5 + rnd(i) * .3, .05, .45 + rnd(i + 1) * .3]))
      }
    }
    if (has('pond')) {
      const [px, pz, pr] = RESERVED.pond
      const water = new THREE.Mesh(GEO.disc, new THREE.MeshStandardMaterial({ color: season === 'winter' ? 0xcfe3ee : 0x3f86ad, roughness: season === 'winter' ? .6 : .08, metalness: .25 }))
      water.rotation.x = -Math.PI / 2; water.position.set(px, .04, pz); water.scale.setScalar(pr - .7)
      add(water)
      addS(part('disc', 0x6d6450, [px, .02, pz], [pr - .4, pr - .4, 1], null, [-Math.PI / 2, 0, 0]))
      for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28; addS(part('ico', [0x9a9486, 0x8a8478, 0xa8a294][i % 3], [px + Math.cos(a) * (pr - .6), .05, pz + Math.sin(a) * (pr - .6)], [.22 + rnd(i) * .1, .13, .2])) }
      if (season !== 'winter') {
        for (let i = 0; i < 6; i++) { const x = px + (rnd(i + 70) - .5) * 3, z = pz + (rnd(i + 80) - .5) * 3; addS(part('disc', 0x4f8a3a, [x, .05, z], [.28, .28, 1], null, [-Math.PI / 2, 0, rnd(i) * 6])); if (i % 2 === 0) addS(part('sphere', 0xf6d6e0, [x, .09, z], [.06, .05, .06])) }
        for (let i = 0; i < 9; i++) { const a = rnd(i + 120) * 6.28; addS(part('post', 0x6f8a3a, [px + Math.cos(a) * (pr - .3), .35, pz + Math.sin(a) * (pr - .3)], [.02, .7, .02], { sway: .12 })) }
        const rings = Array.from({ length: 3 }, (_, i) => { const m = new THREE.Mesh(GEO.ring, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.userData.seed = i; add(m); return m })
        anims.push(() => rings.forEach(m => {
          const k = (t * .35 + m.userData.seed / 3) % 1, cyc = Math.floor(t * .35 + m.userData.seed / 3)
          m.position.set(px + (rnd(cyc * 3 + m.userData.seed) - .5) * 2.5, .05, pz + (rnd(cyc * 5 + m.userData.seed) - .5) * 2.5)
          m.scale.setScalar(.1 + k * .6); m.material.opacity = (1 - k) * .35
        }))
      }
      if (season !== 'winter') for (let i = 0; i < count('fish'); i++) {
        const tail = part('cone', 0xe0783b, [0, 0, -.12], [.05, .1, .02], null, [-Math.PI / 2, 0, 0])
        const fish = group(part('sphere', [0xf08a4b, 0xf4d35e, 0xffffff, 0xe05a3a][i % 4], [0, 0, 0], [.05, .04, .11]), tail)
        add(fish)
        anims.push(() => { const a = t * (.35 + i * .08) + i * 2; fish.position.set(px + Math.cos(a) * (.8 + i * .3), -.01, pz + Math.sin(a) * (.8 + i * .3)); fish.rotation.y = -a; tail.rotation.y = Math.sin(t * 10 + i) * .5 })
      }
      if (day && season !== 'winter') for (let i = 0; i < count('duck'); i++) {
        const body = i ? 0x8a6a4a : 0xf1ede4
        const duck = group(part('sphere', body, [0, .07, 0], [.13, .08, .18]), part('sphere', i ? 0x8a6a4a : 0x2f6b4a, [0, .19, .12], [.07, .07, .07]),
          part('box', 0xe89a2e, [0, .18, .2], [.05, .02, .06]), part('box', shade(body, -.1), [0, .1, -.16], [.06, .03, .06], null, [.5, 0, 0]))
        add(duck)
        anims.push(() => { const a = -t * .12 + i * 1.4, rr = 1.3 + i * .4; duck.position.set(px + Math.cos(a) * rr, .03 + Math.sin(t * 2 + i) * .01, pz + Math.sin(a) * rr); duck.rotation.y = -a + Math.PI; duck.children[1].rotation.x = Math.max(0, Math.sin(t * .7 + i * 3)) * .5 })
      }
      if (day && (season === 'summer' || season === 'spring')) for (let i = 0; i < count('dragonfly'); i++) {
        const df = group(part('capsule', 0x2a8a9a, [0, 0, 0], [.012, .12, .012], null, [Math.PI / 2, 0, 0]))
        for (const [x, z] of [[.06, .02], [-.06, .02], [.05, -.03], [-.05, -.03]]) df.add(part('plane', 0xcfe8f0, [x, .005, z], [.1, .025, 1], { transparent: true, opacity: .5, side: THREE.DoubleSide }, [-Math.PI / 2, 0, 0]))
        add(df)
        anims.push(() => {
          const k = Math.floor(t * .5 + i), f = (t * .5 + i) % 1, a0 = rnd(k * 3 + i) * 6.28, a1 = rnd(k * 3 + i + 3) * 6.28, a = a0 + (a1 - a0) * (f < .8 ? 0 : (f - .8) / .2)
          df.position.set(px + Math.cos(a) * (pr - .5), .35 + Math.sin(t * 9 + i) * .02, pz + Math.sin(a) * (pr - .5)); df.rotation.y = -a
        })
      }
    }
    if (has('river')) {
      const [px, pz] = RESERVED.pond
      for (let i = 0; i < 30; i++) {
        const f = i / 29, x = px + f * (R - px + 1), z = pz - f * 4 + Math.sin(f * 7) * 1.4
        addS(part('box', season === 'winter' ? 0xcfe3ee : 0x3f86ad, [x, .03, z], [1.1, .04, 1.3], null, [0, Math.cos(f * 7) * .5, 0]))
      }
    }
    if (has('hills')) for (let i = 0; i < 16; i++) {
      const a = i / 16 * 6.28 + .2, d = extent + 30 + rnd(i + 90) * 16
      addS(part('ico1', tint(season === 'winter' ? 0xe8eef0 : season === 'autumn' ? 0x9a8a4a : 0x6f9a4a, dormant), [Math.cos(a) * d, -2.2, Math.sin(a) * d], [12 + rnd(i) * 8, 4 + rnd(i + 5) * 5, 12 + rnd(i + 6) * 8]))
    }
    if (has('mountains')) for (let i = 0; i < 13; i++) {
      const a = i / 13 * 6.28, d = extent + 90 + rnd(i + 30) * 40, hgt = 30 + rnd(i + 40) * 35, w = 20 + rnd(i) * 12
      addS(part('cone', 0x7d8a98, [Math.cos(a) * d, hgt / 2 - 3, Math.sin(a) * d], [w, hgt, w]), part('cone', 0xf2f5f7, [Math.cos(a) * d, hgt * .86 - 3, Math.sin(a) * d], [w * .3, hgt * .3, w * .3]))
    }
    if (has('library')) {
      const [x, z] = RESERVED.library, win = { emissive: 0xffc070, emissiveIntensity: lit ? 1.6 : 0 }
      addS(part('box', 0xdccdb0, [x, .9, z], [3, 1.8, 2.2]), part('box', 0x9a8a70, [x, .08, z], [3.3, .16, 2.5]))
      addS(part('cone4', 0x8a4a36, [x, 2.4, z], [2.4, 1.2, 1.8], null, [0, Math.PI / 4, 0]), part('box', 0x5b3f28, [x, .5, z + 1.11], [.5, 1, .05]))
      for (const dx of [-.9, .9]) addS(part('box', 0xfff0c8, [x + dx, 1.1, z + 1.11], [.45, .45, .05], win))
      addS(part('box', 0x8a4a36, [x + .8, 2.6, z - .3], [.25, .7, .25]))
      if (lit) { const hl = halo(0xffc070, 3, .5); hl.position.set(x, 1.1, z + 1.3); add(hl) }
    }
    if (has('garden')) {
      const [x, z] = RESERVED.garden
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.28, lx = x + Math.cos(a) * 2.2, lz = z + Math.sin(a) * 2.2
        addS(part('post', 0x3a3530, [lx, .45, lz], [.06, .9, .06]), part('box', 0xffd98a, [lx, .95, lz], [.18, .22, .18], { emissive: 0xffc060, emissiveIntensity: lit ? 1.8 : .1 }))
        if (lit) { const hl = halo(0xffc070, 1.6, .8); hl.position.set(lx, .95, lz); add(hl) }
      }
      addS(part('box', 0x7a5a3e, [x, .35, z], [1.4, .1, .45]))
      for (const dx of [-.55, .55]) addS(part('box', 0x5b3f28, [x + dx, .15, z], [.1, .3, .4]))
    }
    if (has('observatory')) {
      const [x, z] = RESERVED.observatory
      addS(part('post', 0xe8e2d4, [x, 1.1, z], [2.6, 2.2, 2.6]), part('dome', 0xb8c4cc, [x, 2.2, z], [1.35, 1.35, 1.35]), part('post', 0x4a4f58, [x + .6, 2.9, z], [.25, 1.4, .25], null, [0, 0, -.7]))
    }
    // earned and bought structures: each copy gets a fixed free spot, filling the meadow first and then the other islands
    const taken = all.filter(s => s.pos).flatMap(s => { const c = centers[s.isle || 'meadow'] || centers.meadow; return [s.pos, ...(Array.isArray(s.more) ? s.more.map(t => t?.pos).filter(Array.isArray) : [])].map(p => [c[0] + p[0], c[1] + p[1]]) })
    const blocked = [...Object.values(RESERVED).map(([x, z, r]) => [x, z, r + .6]), ...NPCS.map(n => [n.at[0], n.at[1], 1])]
    const spots = []
    function spot(k) {
      for (const b of lands) {
        const [cx, cz, r] = centers[b.key]
        for (let j = 0; j < 120; j++) {
          const a = rnd(k * 31.7 + j * 7.7 + cx) * 6.28, d = r * (.32 + rnd(k * 17.3 + j * 3.3) * .55), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d
          if (taken.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 1.1) || spots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 2)) continue
          if (b.key === 'meadow' && blocked.some(([bx, bz, br]) => Math.hypot(x - bx, z - bz) < br)) continue
          spots.push([x, z]); return [x, z, a]
        }
      }
      return null
    }
    const env = { lit, season, dormant, wet, add, anims, glow: (x, z, y, color, size, op) => { const hl = halo(color, size, op); hl.position.set(x, y, z); add(hl); return hl }, t: () => t }
    for (const k of Object.keys(LANDX)) if (has(k)) {
      const [x, z] = RESERVED[k], g = new THREE.Group()
      LANDX[k](g, x, z, env)
      g.position.set(x, 0, z)
      const m = bake(g); m.userData.pick = { item: k }
      add(m); picks.push(m)
    }
    for (const x of ITEMS.filter(i => i.kind === 'structure')) for (let n = 0, cnt = Math.min(owned(x.key), 6); n < cnt; n++) {
      const at = spot(hash(x.key) * 1000 + n)
      if (!at) break
      const g = new THREE.Group()
      STRUCT[x.key](g, at[0], at[1], env)
      g.position.set(at[0], 0, at[1]); g.rotation.y = at[2] + Math.PI / 2
      const m = bake(g); m.userData.pick = { item: x.key }
      add(m); picks.push(m)
    }
    ;(db.account?.wins || []).forEach((w, i) => {
      const a = -i * 1.1 - 1.2, g = new THREE.Group()
      for (let k = 0; k < 7; k++) { const b = k / 7 * 6.28; g.add(part('box', 0xb8b0a0, [Math.cos(b) * 1.1, .4, Math.sin(b) * 1.1], [.3, .8, .25])) }
      g.position.set(Math.cos(a) * (R - 2.2), 0, Math.sin(a) * (R - 2.2)); g.userData.pick = { group: w }
      add(g); picks.push(g)
    })
    db.camps.filter(c => c.doneAt).forEach((c, i) => {
      const a = i * 1.3 + .6, g = group(part('box', 0xa8a498, [0, .15, 0], [1, .3, 1]), part('cone4', 0xd4d0c4, [0, 1.3, 0], [.35, 2.2, .35]))
      g.position.set(Math.cos(a) * (R - 1.6), 0, Math.sin(a) * (R - 1.6)); g.userData.pick = { camp: c }
      add(g); picks.push(g)
    })

    let keeperAt = null
    for (const n of NPCS) if (h >= n.from) {
      const g = figure(n.color, HAIR[Math.floor(rnd(n.color) * HAIR.length)])
      g.position.set(n.at[0], 0, n.at[1])
      g.userData.pick = { npc: n }
      add(g); picks.push(g)
      anims.push(() => { g.position.y = Math.abs(Math.sin(t * 1.2 + n.at[0])) * .03; g.rotation.y = rnd(n.color) * 6 + Math.sin(t * .2 + n.at[1]) * .8 })
    }

    // your keeper strolls around the home meadow
    { const cfg = db.prefs.keeper || {}, k = keeperModel(cfg); k.userData.pick = { keeper: true }; critter(k, 'keeper', 0, 'meadow', null, NATURES[cfg.nature] || NATURES.calm); keeperAt = k.position }
    // the shared community tree, once everyone's focus together reached the season's goal
    if (db.account?.globalDone) {
      const a = 2.2, wt = buildTree('goldenoak', 5, season, false, 11)
      wt.scale.multiplyScalar(2.6); wt.position.set(Math.cos(a) * (R - 3), 0, Math.sin(a) * (R - 3)); wt.userData.pick = { world: true }
      add(wt); picks.push(wt)
    }
    // the Hollow Isle sits out at sea; it brightens as you restore it in its own screen
    {
      let st = {}
      try { st = JSON.parse(localStorage.getItem('grove.isle') || '{}') } catch {}
      const f = Math.min(1, (st.done?.length || 0) / 20), a = -2.5, d = extent + 16
      const ground = new THREE.Color(0x4a3a52).lerp(new THREE.Color(0x6f9a4a), f).getHex()
      const hg = group(part('cyl', ground, [0, -.3, 0], [9, .8, 9]), part('cyl', new THREE.Color(0x2e2636).lerp(new THREE.Color(0x8a7a60), f).getHex(), [0, -1.4, 0], [8.4, 1.6, 8.4]))
      for (let i = 0; i < 6; i++) { const tr = buildTree(f > .6 ? 'oak' : 'birch', 3 + (i % 2), f > .6 ? season : 'winter', f < .6, i + 4); tr.position.set(Math.cos(i * 1.1) * 3, 0, Math.sin(i * 1.1) * 3); hg.add(tr) }
      if (f < 1) { const fog = halo(0x6a4a8a, 22, .55 * (1 - f)); fog.position.y = 2; hg.add(fog) }
      hg.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); hg.userData.pick = { hollow: true }
      add(hg); picks.push(hg)
      extentR = Math.max(extentR, d + 10)
    }

    const flap = (o, i, speed = 14) => o.userData.wings.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * Math.sin(t * speed + i) * .8 })
    function circler(b, cx, cz, rad, y, speed, i) {
      add(b)
      anims.push(() => { const a = t * speed + i * 1.3; b.position.set(cx + Math.cos(a) * rad, y + Math.sin(t * .9 + i) * .6, cz + Math.sin(a) * rad); b.rotation.set(0, -a, -.25); flap(b, i, 14 / b.scale.x) })
    }
    // every walking creature runs the same small brain; its PERSONA row says where it keeps to, when it sleeps and how it splits its day
    const DOING = { eat: 'eating', rest: 'having a rest', sleep: 'fast asleep', hop: 'hopping about', spin: 'spinning in circles', zoom: 'racing around', roll: 'rolling on the ground', stretch: 'having a long stretch', follow: 'following your keeper' }
    const tag = (obj, key, i, doing) => { obj.userData.pick ||= { pet: { key, i, doing: () => doing } }; picks.push(obj) }
    function critter(obj, key, i, isle = 'meadow', home, P = PERSONA[key]) {
      if (!centers[isle]) return
      add(obj)
      const [cx, cz, rr] = home || centers[isle], seed = hash(key) % 97 + i * 13.1, base = obj.scale.x, rad = home ? rr : rr - 1.2
      const band = home ? [.3, 1] : P.spot === 'edge' ? [.6, .9] : P.spot === 'core' ? [0, .3] : [.08, P.range]
      const keeps = home ? [] : isle === 'meadow' ? blocked : (BIOME_KEEP[isle] || []).map(([px, pz, pr]) => [centers[isle][0] + px, centers[isle][1] + pz, pr])
      const spotAt = n => {
        for (let k = 0; k < 8; k++) {
          const a = rnd(seed + n * 3.7 + k) * 6.283, d = rad * (band[0] + rnd(seed + n * 5.3 + k * 2) * (band[1] - band[0])), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d
          if (!keeps.some(([bx, bz, br]) => Math.hypot(x - bx, z - bz) < br)) return [x, z]
        }
        return [cx, cz]
      }
      const den = spotAt(0), tall = Math.max(.25, new THREE.Box3().setFromObject(obj).max.y)
      let [x, z] = spotAt(1), n = 2, state = 'rest', until = 0, tx = x, tz = z, face = rnd(seed) * 6.28, homing = false
      const zs = sleepMark(); zs.visible = false; add(zs)
      const sleepy = () => P.sleep === 'day' ? phase === 'day' : night
      const next = () => {
        const far = Math.hypot(x - den[0], z - den[1]) > .4
        if (sleepy()) { homing = far; state = far ? 'walk' : 'sleep'; [tx, tz] = den; until = t + (far ? 60 : 20); return }
        homing = false
        const w = [['walk', P.walk], ['eat', P.eat], ['rest', P.rest], ['play', P.quirk ? P.play : 0], ['sleep', P.sleep === 'nap' ? 2.5 : 0]]
        let pick = rnd(seed + n++ * 1.7) * w.reduce((a, b) => a + b[1], 0)
        state = w.find(([, v]) => (pick -= v) < 0)?.[0] || 'rest'
        const r2 = rnd(seed + n * 2.3)
        if (state === 'walk' || (state === 'play' && (P.quirk === 'zoom' || P.quirk === 'follow'))) [tx, tz] = P.quirk === 'follow' && keeperAt && state === 'play' ? [keeperAt.x + .8, keeperAt.z + .5] : spotAt(n)
        until = t + (state === 'walk' ? 40 : state === 'sleep' ? 14 + r2 * 16 : state === 'play' ? 3 + r2 * 4 : 4 + r2 * 6)
      }
      const label = () => state === 'walk' ? (homing ? 'heading home to sleep' : 'out for a wander') : state === 'play' ? DOING[P.quirk] : state === 'eat' ? `eating ${P.likes}` : DOING[state]
      obj.userData.pick ||= { pet: { key, i, doing: label } }
      picks.push(obj)
      anims.push(dt => {
        if (t >= until || (state === 'sleep' && !sleepy() && P.sleep !== 'nap')) next()
        const dash = state === 'play' && (P.quirk === 'zoom' || P.quirk === 'follow'), moving = state === 'walk' || dash
        if (moving) {
          const dx = tx - x, dz = tz - z, dist = Math.hypot(dx, dz), step = P.speed * dt * (dash ? 2.4 : 1)
          if (dist < Math.max(.12, step)) { if (P.quirk === 'follow' && dash && keeperAt) [tx, tz] = [keeperAt.x + .8, keeperAt.z + .5]; else until = 0 }
          else { x += dx / dist * step; z += dz / dist * step; face = Math.atan2(dx, dz) }
        }
        const play = state === 'play' ? P.quirk : '', asleep = state === 'sleep'
        if (play === 'spin') face += dt * 6
        const y = (moving && P.gait === 'hop') || play === 'hop' ? Math.abs(Math.sin(t * (play ? 7 : 9) + i)) * tall * .45 : 0
        obj.position.set(x, y, z)
        obj.rotation.set(0, face + (P.gait === 'side' ? Math.PI / 2 : 0), play === 'roll' ? Math.sin(t * 5) * 1.1 : 0)
        const breathe = asleep ? .7 + Math.sin(t * 1.4 + i) * .03 : 1
        obj.scale.set(base * (asleep ? 1.08 : 1), base * breathe * (play === 'stretch' ? .82 : 1), base * (asleep ? 1.08 : play === 'stretch' ? 1.25 : 1))
        zs.visible = asleep
        if (asleep) zs.position.set(x + .15, tall * .8 + .25 + Math.sin(t * 1.2 + i) * .06, z)
        const pt = obj.userData.pet, m = obj.userData.mascot
        if (pt) { pt.set(moving ? 'walk' : state === 'eat' ? 'eat' : 'idle'); pt.mixer.update(asleep ? dt * .15 : dt) }
        else if (m) {
          m.feet.forEach((f, k) => { f.position.z = .06 + (moving ? Math.sin(t * 9 + k * Math.PI) * .08 : 0) })
          m.arms.forEach((a, k) => { a.rotation.x = moving ? Math.sin(t * 9 + (k ? 0 : Math.PI)) * .6 : state === 'eat' ? -1.1 : play === 'hop' ? -2.4 : 0 })
          m.eyes.forEach(e => { e.scale.y = asleep || (t + i) % 3.7 < .13 ? .08 : 1 })
          m.head.rotation.set(asleep ? .35 : state === 'eat' ? .25 : 0, state === 'rest' ? Math.sin(t * .6) * .5 : 0, moving ? Math.sin(t * 9) * .04 : 0)
          if (m.tail) m.tail.rotation.z = Math.sin(t * (moving ? 8 : 3)) * .35
        } else {
          obj.userData.legs?.forEach((l, k) => { l.rotation.x = moving ? Math.sin(t * (dash ? 14 : 7) + (k % 2) * Math.PI + (k > 1 ? Math.PI / 2 : 0)) * .45 : 0 })
          if (obj.userData.head) obj.userData.head.rotation.x = state === 'eat' ? .9 : asleep ? .5 : 0
          if (obj.userData.tail) obj.userData.tail.rotation.y = Math.sin(t * (moving ? 6 : 3)) * .3
        }
      })
    }
    function waderAt(obj, x, z, i) {
      obj.position.set(x, 0, z); obj.rotation.y = rnd(i + x) * 6.28; add(obj)
      anims.push(() => { const peck = Math.max(0, Math.sin(t * .6 + i * 2)); obj.userData.neck.rotation.x = peck > .92 ? 1.1 : 0 })
    }
    // how many of each creature live here: what you own times a small flock size, capped so the frame rate holds
    const missing = Object.keys(PET_FILE).filter(k => count(k) && !PETS[PET_FILE[k]]?.scene).map(k => PET_FILE[k])
    if (missing.length) Promise.all([...new Set(missing)].map(loadPet)).then(() => { info = rebuild() }).catch(() => {})
    const pets = (k, make, fn) => { for (let i = 0; i < count(k); i++) { const o = pet(k) || make?.(i); if (o) fn(o, i) } }

    if (count('bird') && !night && weather !== 'storm') {
      const kinds = [[0x6a4a3a, 0xd97a4a], [0x3a4a6a, 0xe8e2d8], [0x4a4a42, 0xc9b890]], n = count('bird')
      for (let i = 0; i < n; i++) { const b = makeBird(...kinds[i % 3]); circler(b, 0, 0, R * .75 + i * 1.3, 6 + i * .6, .16, i); tag(b, 'bird', i, 'circling the meadow') }
      tall.slice(0, Math.min(4, n)).forEach((tr, i) => {
        const b = makeBird(...kinds[(i + 1) % 3]); b.scale.setScalar(.8); add(b); tag(b, 'bird', n + i, 'singing in a treetop')
        const ox = tr.position.x, oz = tr.position.z, hy = tr.userData.height * 1.05
        anims.push(() => {
          const cyc = (t * .12 + i * .31) % 1, away = cyc > .8, f = away ? Math.sin((cyc - .8) / .2 * Math.PI) : 0
          b.position.set(ox + f * 2.5, hy + f * 2 + (away ? 0 : Math.abs(Math.sin(t * 3 + i)) * .03), oz + f * 1.5)
          b.rotation.y = Math.sin(t * .8 + i) * 1.5
          b.userData.wings.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * (away ? Math.sin(t * 16) * .9 : .15) })
        })
      })
    }
    if (day && !wet && season !== 'winter') for (let i = 0; i < count('butterfly'); i++) {
      const b = makeButterfly([0xf0c04a, 0xf6f2ea, 0x6f9ee0, 0xe0785f, 0xb58ae0][i % 5]); tag(b, 'butterfly', i, 'visiting the flowers')
      const cx = (rnd(i + 500) - .5) * R * 1.2, cz = (rnd(i + 600) - .5) * R * 1.2
      add(b)
      anims.push(() => {
        b.position.set(cx + Math.sin(t * .45 + i) * 2.2 + Math.sin(t * 1.3 + i * 2) * .4, .45 + Math.abs(Math.sin(t * 1.9 + i)) * .35, cz + Math.cos(t * .33 + i * 2) * 2.2)
        b.rotation.y = t * .45 + i
        b.userData.wings.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * (Math.sin(t * 18 + i) * .7 + .2) })
      })
    }
    pets('rabbit', () => makeRabbit(), (o, i) => critter(o, 'rabbit', i))
    if (count('squirrel') && !night && tall.length > 1) {
      const sq = group(part('capsule', 0x9a5a2e, [0, .1, 0], [.07, .1, .07], null, [1.1, 0, 0]), part('sphere', 0x9a5a2e, [0, .17, .08], [.05, .05, .05]), part('capsule', 0xa8683a, [0, .2, -.1], [.06, .16, .06], null, [-.4, 0, 0]))
      add(sq); tag(sq, 'squirrel', 0, 'running between its two trees')
      const A = tall[0].position, B = tall[1].position
      anims.push(() => {
        const cyc = (t * .1) % 2, f = cyc < 1 ? cyc : 2 - cyc, run = Math.min(1, Math.max(0, (f - .2) / .6))
        sq.position.set(A.x + (B.x - A.x) * run, run > 0 && run < 1 ? Math.abs(Math.sin(t * 12)) * .04 : 0, A.z + (B.z - A.z) * run)
        sq.rotation.y = Math.atan2(B.x - A.x, B.z - A.z) + (cyc < 1 ? 0 : Math.PI)
      })
    }
    pets('deer', i => makeDeer(i % 2 ? 0x9a6a46 : 0x8a5a36, i % 2 === 0), (o, i) => critter(o, 'deer', i))
    pets('stag', () => makeDeer(0xf2f0ea, true), (o, i) => critter(o, 'stag', i))
    pets('fox', () => makeFox(), (o, i) => critter(o, 'fox', i))
    for (const k of ['cat', 'dog', 'chick']) pets(k, null, (o, i) => critter(o, k, i))
    for (let i = 0; i < count('sheep'); i++) critter(makeSheep(), 'sheep', i)
    for (let i = 0; i < count('pig'); i++) critter(makePig(), 'pig', i)
    for (let i = 0; i < count('tortoise'); i++) { const o = makeTurtle(); o.scale.setScalar(1.25); critter(o, 'tortoise', i) }
    if (night) for (let i = 0; i < count('bat'); i++) { const b = makeBird(0x3a3040, 0x4a4050); b.scale.setScalar(.7); circler(b, 0, 0, R * (.3 + i * .12), 3.2 + i * .5, .5 + i * .07, i); tag(b, 'bat', i, 'hunting moths') }
    const owlOn = (perch, col) => {
      const eye = x => part('sphere', 0xffd54a, [x, .01, .12], [.03, .03, .015], { emissive: 0xffc030, emissiveIntensity: 2 })
      const face = group(part('sphere', shade(col, .15), [0, 0, .08], [.1, .09, .04]), eye(.045), eye(-.045), part('cone', shade(col, -.2), [.07, .12, 0], [.03, .07, .03]), part('cone', shade(col, -.2), [-.07, .12, 0], [.03, .07, .03]))
      face.position.y = .12
      const o = group(part('sphere', col, [0, 0, 0], [.13, .17, .12]), face)
      o.position.set(perch.position.x, perch.userData.height * 1.02, perch.position.z)
      add(o); tag(o, 'owl', 0, 'keeping watch')
      anims.push(() => { face.rotation.y = Math.sin(t * .35) * 1.3; face.children[1].scale.y = face.children[2].scale.y = (t % 4) < .12 ? .005 : .03 })
    }
    if (count('owl') && night && tall.length) owlOn([...tall].sort((a, b) => b.userData.height - a.userData.height)[0], 0x7a6048)
    if (day && !wet && (season === 'spring' || season === 'summer')) pets('bee', () => group(part('sphere', 0xf2c230, [0, 0, 0], [.04, .035, .055]), part('box', 0x2a2420, [0, 0, 0], [.082, .072, .015])), (b, i) => {
      const cx = (rnd(i + 900) - .5) * R * .9, cz = (rnd(i + 950) - .5) * R * .9
      add(b)
      anims.push(dt => { b.position.set(cx + Math.sin(t * 2.3 + i) * .6, .35 + Math.sin(t * 6 + i) * .08, cz + Math.cos(t * 1.9 + i * 3) * .6); b.rotation.y = t * 2 + i; b.userData.pet?.mixer.update(dt) })
    })

    const C = centers
    if (C.forest) {
      if (season !== 'winter') for (let i = 0; i < count('hedgehog'); i++) critter(makeHedgehog(), 'hedgehog', i, 'forest')
      pets('panda', null, (o, i) => critter(o, 'panda', i, 'forest'))
    }
    if (C.wetland) {
      const [cx, cz] = C.wetland, pools = BIOME_KEEP.wetland
      if (season !== 'winter') for (let i = 0; i < count('frog'); i++) { const [px, pz, pr] = pools[i % 2]; critter(makeFrog(), 'frog', i, 'wetland', [cx + px, cz + pz, pr + .3]) }
      if (count('heron') && day) { const w = makeWader(0x9aa4ac, 0x4a4a42); waderAt(w, cx + pools[0][0] + 1.4, cz + pools[0][1], 0); tag(w, 'heron', 0, 'waiting in the shallows') }
      if (day && season !== 'winter') for (let i = 0; i < count('flamingo'); i++) { const w = makeWader(0xf2a0a8, 0xe07a88); waderAt(w, cx + pools[1][0] + (i % 3 - 1) * .5, cz + pools[1][1] + (i % 2) * .4, i); tag(w, 'flamingo', i, 'wading in the pool') }
      pets('beaver', null, (o, i) => critter(o, 'beaver', i, 'wetland', [cx + pools[0][0], cz + pools[0][1], pools[0][2] + .6]))
    }
    if (C.desert) {
      for (let i = 0; i < count('lizard'); i++) critter(makeLizard(), 'lizard', i, 'desert')
      if (count('hawk') && day) { const b = makeBird(0x6a4a30, 0xc8a878); b.scale.setScalar(2); circler(b, C.desert[0], C.desert[1], C.desert[2] * .7, 10, .1, 0); tag(b, 'hawk', 0, 'riding the warm air') }
      for (const k of ['elephant', 'giraffe', 'lion']) pets(k, null, (o, i) => critter(o, k, i, 'desert'))
    }
    if (C.beach) {
      pets('crab', () => makeCrab(), (o, i) => critter(o, 'crab', i, 'beach'))
      for (let i = 0; i < count('turtle'); i++) critter(makeTurtle(), 'turtle', i, 'beach')
      if (day) for (let i = 0; i < count('parrot'); i++) { const b = makeBird([0xd83a2e, 0x2e9a4a, 0x2e6ad8][i % 3], 0xf2d33a); circler(b, C.beach[0], C.beach[1], C.beach[2] * .45, 4 + i, .3, i); tag(b, 'parrot', i, 'lapping the shore') }
      pets('monkey', null, (o, i) => critter(o, 'monkey', i, 'beach'))
    }
    if (C.alpine) {
      for (let i = 0; i < count('goat'); i++) critter(makeDeer(0xe8e4dc, false, true), 'goat', i, 'alpine')
      if (count('eagle')) { const b = makeBird(0x4a3a2a, 0xf2eee6); b.scale.setScalar(2.4); circler(b, C.alpine[0], C.alpine[1], C.alpine[2] * .8, 12, .08, 1); tag(b, 'eagle', 0, 'circling the peaks') }
    }
    if (C.tundra) {
      if (count('arcticfox')) critter(makeFox(0xf2f2f0), 'arcticfox', 0, 'tundra')
      for (let i = 0; i < count('snowhare'); i++) critter(makeRabbit(0xf4f4f4), 'snowhare', i, 'tundra')
      pets('penguin', null, (o, i) => critter(o, 'penguin', i, 'tundra'))
      pets('polar', null, (o, i) => critter(o, 'polar', i, 'tundra'))
    }
    if (C.glade) {
      if (count('spiritfox')) { const f = makeFox(0xcfe4ff); f.add(halo(0x9fd0ff, 1.6, .35)); f.children.at(-1).position.y = .35; critter(f, 'spiritfox', 0, 'glade') }
      if (lit) for (let i = 0; i < count('glowmoth'); i++) {
        const b = makeButterfly(0xbfe8ff), gl = halo(0x9fe0ff, .7, .6), ox = C.glade[0] + (rnd(i + 700) - .5) * C.glade[2], oz = C.glade[1] + (rnd(i + 750) - .5) * C.glade[2]
        b.add(gl); add(b); tag(b, 'glowmoth', i, 'drifting between the caps')
        anims.push(() => { b.position.set(ox + Math.sin(t * .3 + i) * 2, .7 + Math.sin(t * .9 + i * 2) * .4, oz + Math.cos(t * .24 + i * 2) * 2); b.rotation.y = t * .3 + i; b.userData.wings.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * (Math.sin(t * 9 + i) * .6 + .2) }) })
      }
    }

    if ((count('firefly') || events.includes('fireflies')) && lit && season !== 'winter' && !wet) for (let i = 0, n = Math.max(count('firefly'), 14); i < n; i++) {

      const f = halo(0xfff59a, .5), cx = (rnd(i + 1100) - .5) * R * 1.6, cz = (rnd(i + 1200) - .5) * R * 1.6
      add(f)
      anims.push(() => { f.position.set(cx + Math.sin(t * .3 + i) * 1.2, .4 + Math.sin(t * .7 + i) * .4, cz + Math.cos(t * .25 + i) * 1.2); f.material.opacity = Math.max(0, Math.sin(t * 1.7 + i * 1.3)) })
    }
    if (day && !wet && weather !== 'snow') {
      const motes = points(160, R * 1.6, 0xfff4d0, .09, 4, { map: glow(), blending: THREE.AdditiveBlending, opacity: .6 })
      add(motes); anims.push(dt => drift(motes, -.08, .004, 4, dt, t))
    }

    const cloudCount = { clear: 5, wind: 7, mist: 8, fog: 7, rain: 12, storm: 14, snow: 10 }[weather]
    const cloudCol = wet ? 0x8a929c : night ? 0x4a5068 : 0xffffff
    const clouds = new THREE.Group()
    for (let i = 0; i < cloudCount; i++) for (let j = 0; j < 6; j++) clouds.add(part('ico1', cloudCol, [(rnd(i + 60) * 200 - 100) + j * 1.3, 20 + rnd(i + 70) * 8 + rnd(i * 7 + j) * .9, (rnd(i + 80) - .5) * 120 + rnd(i * 5 + j) * 1.3], [1.4 + rnd(j + i) * 1, 1 + rnd(j + i + 1) * .6, 1.3]))
    const cloudMesh = bake(clouds); cloudMesh.castShadow = false; add(cloudMesh)
    const cloudSpeed = weather === 'wind' ? 2.2 : .6
    anims.push(() => { cloudMesh.position.x = ((t * cloudSpeed + 100) % 200) - 100 })
    if (wet) {
      const n = weather === 'storm' ? 2600 : 1600, pp = new Float32Array(n * 6)
      for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 70, y = Math.random() * 30, z = (Math.random() - .5) * 70; pp.set([x, y, z, x - .1, y - .6, z], i * 6) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pp, 3))
      const rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xa9bdd4, transparent: true, opacity: .5 }))
      add(rain)
      anims.push(dt => {
        rain.position.set(controls.target.x, 0, controls.target.z)
        const p = g.attributes.position.array
        for (let i = 0; i < p.length; i += 6) { p[i + 1] -= 26 * dt; p[i + 4] -= 26 * dt; if (p[i + 1] < 0) { p[i + 1] += 30; p[i + 4] += 30 } }
        g.attributes.position.needsUpdate = true
      })
      if (weather === 'storm') anims.push(() => { if (Math.random() < .002) flash = 1 })
    }
    if (weather === 'snow') { const snow = points(1800, 80, 0xffffff, .16); add(snow); anims.push(dt => { snow.position.set(controls.target.x, 0, controls.target.z); drift(snow, 1.6, .01, 25, dt, t) }) }
    if (events.includes('blossom') && season === 'spring' && day) { const pe = points(400, R * 2, 0xf7c9d6, .14, 12); add(pe); anims.push(dt => drift(pe, .9, .015, 12, dt, t)) }
    if (season === 'autumn' && !wet && weather !== 'snow') { const lv = points(260, R * 2, 0xd9892e, .16, 8); add(lv); anims.push(dt => drift(lv, .7, .02, 8, dt, t)) }
    view.eclipse = events.includes('eclipse') && day
    if (view.eclipse) onSighting?.('eclipse')
    if (events.includes('rainbow') && day && !wet) {
      [0xff5a5a, 0xffa94a, 0xfff06a, 0x6ad16a, 0x5aa9ff, 0x9a6aff].forEach((c, i) => {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(70 - i * 1.4, .7, 6, 64, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .25, fog: false, depthWrite: false }))
        arc.position.set(0, -4, -140); add(arc)
      })
      onSighting?.('rainbow')
    }
    if (events.includes('aurora') && night) {
      const am = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
        vertexShader: 'uniform float t; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x*.05+t*.4)*12.; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }',
        fragmentShader: 'uniform float t; varying vec2 vUv; void main(){ float band = smoothstep(0.,.35,vUv.y)*smoothstep(1.,.45,vUv.y); float w = .5+.5*sin(vUv.x*30.+t*1.3); float a = band*(.25+.45*w); vec3 c = mix(vec3(.2,1.,.55), vec3(.55,.3,1.), vUv.y); gl_FragColor = vec4(c*a, a); }',
      })
      const aur = new THREE.Mesh(new THREE.PlaneGeometry(260, 60, 80, 1), am)
      aur.position.set(0, 70, -170); add(aur)
      anims.push(() => { am.uniforms.t.value = t })
      onSighting?.('aurora')
    }
    if (events.includes('meteor') && night) {
      const lines = Array.from({ length: 4 }, () => {
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(6, -2, 0)]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, fog: false }))
        l.userData.life = -Math.random() * 6; add(l); return l
      })
      anims.push(dt => lines.forEach(l => {
        l.userData.life += dt
        if (l.userData.life > 1.2) { l.userData.life = -2 - Math.random() * 6; l.position.set((Math.random() - .5) * 200, 90 + Math.random() * 40, -120 - Math.random() * 60) }
        const on = l.userData.life > 0
        l.material.opacity = on ? 1 - l.userData.life / 1.2 : 0
        if (on) { l.position.x -= 60 * dt; l.position.y -= 20 * dt }
      }))
      onSighting?.('meteor')
    }

    add(bake(S))
    scene.fog.near = { fog: 12, mist: 25, rain: 45, storm: 35, snow: 40 }[weather] ?? 90
    scene.fog.far = { fog: 90, mist: 130, rain: 180, storm: 150, snow: 170 }[weather] ?? 380
    U.uWind.value = weather === 'wind' || weather === 'storm' ? 2.6 : wet ? 1.5 : 1
    view.dark = wet || weather === 'fog' ? .7 : 1
    view.fullmoon = events.includes('fullmoon')

    if (resetCamera) { camera.position.set(R * .95, R * .7, R * 1.05); controls.target.set(0, .5, 0) }
    controls.maxDistance = extent * 3
    return { season, weather, phase, dormant, events }
  }

  function lightFor(hour) {
    const s = skyAt(hour), k = view.dark
    const top = s.top.clone().multiplyScalar(k), bottom = s.bottom.clone().lerp(new THREE.Color(0x9aa4ad), 1 - k)
    skyMat.uniforms.top.value.copy(top); skyMat.uniforms.bottom.value.copy(bottom)
    scene.fog.color.copy(bottom)
    SEA.uniforms.skyC.value.copy(bottom).lerp(top, .35)
    const a = (hour - 6) / 12 * Math.PI
    sun.position.set(-Math.cos(a) * 60, Math.max(Math.sin(a) * 70, 3), 30)
    sun.color.setHSL(.1, .8, .75 + Math.min(1, s.sun / 2.6) * .2)
    sun.intensity = s.sun * k
    sunDisc.position.copy(sun.position).multiplyScalar(4); sunDisc.scale.setScalar(9)
    sunDisc.visible = sunGlow.visible = s.sun > .05 && k === 1
    sunGlow.position.copy(sunDisc.position)
    shadeDisc.visible = !!view.eclipse && sunDisc.visible
    shadeDisc.position.copy(sunDisc.position).add(new THREE.Vector3(2.5, 1, 0)); shadeDisc.scale.setScalar(8.6)
    hemi.intensity = s.amb + flash * 3
    SEA.uniforms.sunDir.value.copy(sun.position).normalize(); SEA.uniforms.sunC.value.copy(sun.color).multiplyScalar(Math.min(1, s.sun / 2) * k)
    if (view.eclipse) { sun.intensity *= .35; hemi.intensity *= .5 }
    const night = Math.max(0, 1 - s.sun / 1.2)
    stars.material.opacity = night * k
    const full = view.fullmoon ? 1 : Math.sin(moonPhase(new Date()) * Math.PI)
    moon.visible = moonGlow.visible = night > .3
    moon.position.set(Math.cos(a) * 180, Math.max(-Math.sin(a) * 200, 40), -120); moon.scale.setScalar(view.fullmoon ? 10 : 7)
    moonGlow.position.copy(moon.position)
    moonLight.position.copy(moon.position); moonLight.intensity = night * (.2 + full * .45)
  }

  function frame() {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(clock.getDelta(), .1)
    t += isStill() ? dt * .2 : dt
    U.uTime.value = t; SEA.uniforms.uTime.value = t
    flash = Math.max(0, flash - dt * 3)
    if (glide) {
      const step = glide.clone().sub(controls.target).multiplyScalar(Math.min(1, dt * 3))
      controls.target.add(step); camera.position.add(step)
      if (step.lengthSq() < 1e-5) glide = null
    }
    if (freeOn && keys.size) {
      const fwd = new THREE.Vector3(), mv = new THREE.Vector3()
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize()
      const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize()
      if (keys.has('w') || keys.has('arrowup')) mv.add(fwd)
      if (keys.has('s') || keys.has('arrowdown')) mv.sub(fwd)
      if (keys.has('d') || keys.has('arrowright')) mv.add(right)
      if (keys.has('a') || keys.has('arrowleft')) mv.sub(right)
      if (keys.has('e')) mv.y += 1
      if (keys.has('q')) mv.y -= 1
      mv.multiplyScalar(dt * Math.max(6, camera.position.distanceTo(controls.target) * .9))
      controls.target.add(mv); camera.position.add(mv)
    }
    if (freeOn) {
      const lim = extentR * 1.4, d = Math.hypot(controls.target.x, controls.target.z)
      if (d > lim) { const k = lim / d, dx = controls.target.x * (k - 1), dz = controls.target.z * (k - 1); controls.target.x += dx; controls.target.z += dz; camera.position.x += dx; camera.position.z += dz }
      controls.target.y = Math.min(Math.max(controls.target.y, -.5), 30)
      camera.position.y = Math.max(camera.position.y, .6)
    }
    lightFor(live())
    for (const f of anims) f(dt)
    for (const g of growing) {
      if (g.t0 < 0) g.t0 = t + g.delay
      const k = Math.min(1, Math.max(0, (t - g.t0) / 1.6)), c1 = 1.70158, e = 1 + (c1 + 1) * (k - 1) ** 3 + c1 * (k - 1) ** 2
      g.o.scale.setScalar(Math.max(.001, e * g.o.userData.base))
    }
    controls.update()
    renderer.render(scene, camera)
  }

  new ResizeObserver(() => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h; camera.updateProjectionMatrix()
    lightFor(live())
    renderer.render(scene, camera)
  }).observe(canvas)

  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2()
  let down = null
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY] })
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return
    const r = canvas.getBoundingClientRect()
    ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1)
    ray.setFromCamera(ptr, camera)
    let o = ray.intersectObjects(picks, true)[0]?.object
    while (o && !o.userData.pick) o = o.parent
    onPick(o?.userData.pick || null)
  })

  // Android drops the GL context after the app sits in the background; main.js swaps in a fresh canvas
  let lost = false
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; running = false; cancelAnimationFrame(raf) })
  let info = rebuild(true)
  free(true)
  function free(on) {
    freeOn = on; glide = null; keys.clear()
    controls.enablePan = on
    controls.screenSpacePanning = false
    controls.maxPolarAngle = 1.5
    controls.minDistance = 1.2
    controls.maxDistance = extentR * 3
  }
  return {
    get info() { return info },
    get lost() { return lost },
    rebuild(reset) { info = rebuild(reset); return info },
    preview(o) { ov = o || {}; info = rebuild(false); return info },
    cinematic(on) { controls.autoRotate = on; controls.autoRotateSpeed = .5 },
    start() { if (!running) { running = true; clock.getDelta(); frame() } },
    stop() { running = false; cancelAnimationFrame(raf) },
    snapshot() { renderer.render(scene, camera); return canvas.toDataURL('image/png') },
  }
}

export function createPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.setSize(canvas.clientWidth || 240, canvas.clientHeight || 240, false)
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 50)
  camera.position.set(0, 2.5, 6.6); camera.lookAt(0, 1.35, 0)
  const key = new THREE.DirectionalLight(0xfff1d6, 2.6); key.position.set(3, 6, 4)
  scene.add(new THREE.HemisphereLight(0xe4f0ff, 0x5a6a3a, 1.5), key)
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.3, .3, 40), mat(0x7fae55))
  ground.position.y = -.15
  scene.add(ground)
  for (let i = 0; i < 40; i++) { const a = rnd(i) * 6.28, d = Math.sqrt(rnd(i + 9)) * 1.35; scene.add(part('cone', 0x5f9038, [Math.cos(a) * d, .08, Math.sin(a) * d], [.03, .16, .03], { sway: .2 })) }
  let tree = null, pop = 1, raf = 0, t = 0, id = ''
  const clock = new THREE.Clock()
  function loop() {
    raf = requestAnimationFrame(loop)
    const dt = clock.getDelta(); t += dt
    U.uTime.value = t
    pop = Math.min(1, pop + dt * 1.4)
    if (tree) {
      tree.rotation.y = isStill() ? .6 : t * .22
      const e = 1 + 2.70158 * (pop - 1) ** 3 + 1.70158 * (pop - 1) ** 2
      tree.scale.setScalar(Math.max(.001, e) * 1.2)
    }
    renderer.render(scene, camera)
  }
  loop()
  let last = null
  kitReady.then(() => { if (last) { id = ''; api.set(...last) } })
  const api = {
    set(species, stage, withered = false) {
      last = [species, stage, withered]
      const k = `${species}${stage}${withered}`
      if (k === id) return
      id = k
      if (tree) scene.remove(tree)
      tree = buildTree(species, stage, seasonOf(), withered, 7)
      scene.add(tree)
      pop = withered ? .7 : 0
    },
    dispose() { cancelAnimationFrame(raf); renderer.dispose() },
  }
  return api
}

const COATS = { moss: 0x4f8a5a, sky: 0x4a86c8, clay: 0xb85a42, sun: 0xe0b030, dusk: 0x7a5ab8, night: 0x2a3550, gold: 0xc8a040 }
// the keeper is a mascot rather than a person: a round creature with a form, a colour and features of its own
export function keeperModel(cfg = {}) {
  const c = COATS[cfg.coat] || COATS.moss, light = shade(c, .24), dark = shade(c, -.2), form = cfg.form || 'sprout'
  const g = new THREE.Group(), head = new THREE.Group(), INK = 0x231f1c
  head.position.y = .74
  const feet = [-1, 1].map(d => part('sphere', dark, [d * .13, .04, .06], [.1, .05, .14]))
  const arms = [-1, 1].map(d => { const a = group(part('capsule', c, [0, -.09, 0], [.085, .1, .085])); a.position.set(d * .29, .46, .02); a.rotation.z = d * .5; return a })
  g.add(part('sphere', c, [0, .33, 0], [.3, .31, .27]), part('sphere', light, [0, .3, .1], [.21, .22, .19]), ...feet, ...arms, head)
  head.add(part('sphere', c, [0, 0, 0], [.31, .28, .28]), part('sphere', light, [0, -.06, .13], [.2, .15, .17]))
  const eyes = [-1, 1].map(d => {
    const e = group(part('sphere', 0xfdfdfb, [0, 0, 0], [.07, .08, .04]), part('sphere', INK, [0, -.005, .025], [.042, .05, .025]), part('sphere', 0xffffff, [.015, .02, .045], [.014, .014, .008]))
    e.position.set(d * .115, .03, .235)
    return e
  })
  head.add(...eyes, part('sphere', 0xf2a0a0, [.2, -.07, .19], [.045, .03, .02]), part('sphere', 0xf2a0a0, [-.2, -.07, .19], [.045, .03, .02]))
  const pair = fn => [-1, 1].forEach(d => head.add(...fn(d)))
  let tail = null
  ;({
    sprout: () => head.add(part('post', 0x6a8f3e, [0, .3, 0], [.03, .12, .03]), part('sphere', 0x7fc24f, [.09, .38, 0], [.11, .025, .06], null, [0, 0, .45]), part('sphere', 0x6aae3f, [-.08, .36, 0], [.09, .025, .055], null, [0, 0, -.5]), part('sphere', INK, [0, -.08, .27], [.03, .012, .01])),
    fox: () => {
      pair(d => [part('cone', c, [d * .19, .29, 0], [.09, .2, .06], null, [0, 0, -d * .25]), part('cone', INK, [d * .19, .37, 0], [.04, .07, .03], null, [0, 0, -d * .25])])
      head.add(part('sphere', 0xfbf6ee, [0, -.07, .25], [.11, .08, .1]), part('sphere', INK, [0, -.04, .35], [.032, .026, .022]))
      tail = group(part('capsule', c, [0, .16, 0], [.13, .16, .13]), part('sphere', 0xfbf6ee, [0, .33, 0], [.1, .1, .1])); tail.position.set(0, .18, -.24); tail.rotation.x = -.9
    },
    owl: () => {
      pair(d => [part('cone', dark, [d * .2, .27, 0], [.05, .13, .04], null, [0, 0, -d * .5]), part('sphere', light, [d * .115, .03, .2], [.11, .12, .04])])
      head.add(part('cone', 0xe8a030, [0, -.06, .3], [.04, .08, .04], null, [Math.PI * .85, 0, 0]))
      arms.forEach(a => a.children[0].scale.set(.06, .16, .13))
    },
    bear: () => {
      pair(d => [part('sphere', c, [d * .23, .23, 0], [.09, .09, .05]), part('sphere', light, [d * .23, .23, .03], [.05, .05, .03])])
      head.add(part('sphere', 0xfbf6ee, [0, -.08, .25], [.1, .075, .07]), part('sphere', INK, [0, -.05, .32], [.035, .026, .02]))
      tail = part('sphere', c, [0, .22, -.27], [.06, .06, .06])
    },
    bunny: () => {
      pair(d => [part('capsule', c, [d * .11, .42, 0], [.08, .17, .05], null, [0, 0, -d * .12]), part('capsule', 0xf2b8b8, [d * .11, .42, .025], [.04, .13, .02], null, [0, 0, -d * .12])])
      head.add(part('sphere', 0xf28ca5, [0, -.05, .29], [.025, .02, .015]), part('box', 0xffffff, [0, -.11, .27], [.045, .04, .01]))
      tail = part('sphere', 0xfbf6ee, [0, .2, -.28], [.09, .09, .09])
    },
    cat: () => {
      pair(d => [part('cone', c, [d * .19, .28, 0], [.1, .16, .06], null, [0, 0, -d * .15]), part('cone', 0xf2b8b8, [d * .19, .27, .02], [.055, .1, .03], null, [0, 0, -d * .15]),
        part('box', INK, [d * .2, -.06, .23], [.14, .006, .006], null, [0, 0, d * .12]), part('box', INK, [d * .2, -.09, .23], [.14, .006, .006], null, [0, 0, -d * .12])])
      head.add(part('sphere', 0xf28ca5, [0, -.05, .29], [.025, .018, .015]))
      tail = group(part('capsule', c, [0, .17, 0], [.06, .2, .06])); tail.position.set(0, .14, -.25); tail.rotation.x = -.5
    },
  }[form] || (() => {}))()
  if (tail) g.add(tail)
  const hat = {
    cap: () => [part('dome', 0xc84a3a, [0, 1.2, 0], [.18, .12, .18]), part('box', 0xc84a3a, [0, 1.2, .14], [.2, .02, .14])],
    beanie: () => [part('dome', 0x3a6ab0, [0, 1.19, 0], [.19, .16, .19]), part('sphere', 0xf2f2f2, [0, 1.36, 0], [.05, .05, .05])],
    straw: () => [part('cyl', 0xe0c878, [0, 1.25, 0], [.42, .02, .42]), part('post', 0xe0c878, [0, 1.32, 0], [.24, .14, .24])],
    explorer: () => [part('cyl', 0x8a6a42, [0, 1.25, 0], [.38, .025, .38]), part('post', 0x8a6a42, [0, 1.33, 0], [.24, .16, .24]), part('post', 0x4a3a2a, [0, 1.28, 0], [.25, .03, .25])],
    leaves: () => Array.from({ length: 8 }, (_, i) => part('ico', 0x5aa04a, [Math.cos(i * .785) * .16, 1.24, Math.sin(i * .785) * .16], [.06, .04, .06], null, [i, i, 0])),
  }[cfg.hat]
  // hats were cut for a smaller head: scale them up and sit them on this one
  if (hat) { const h = group(...hat()); h.scale.setScalar(1.7); h.position.y = .24 - 1.21 * 1.7; head.add(h) }
  const acc = {
    scarf: () => [part('post', 0xd04a4a, [0, .56, 0], [.5, .08, .46]), part('box', 0xd04a4a, [.13, .43, .22], [.09, .22, .04])],
    glasses: () => [part('ring', INK, [.115, .77, .285], [.085, .085, .085]), part('ring', INK, [-.115, .77, .285], [.085, .085, .085]), part('box', INK, [0, .77, .285], [.07, .012, .01])],
    backpack: () => [part('box', 0x8a5a2a, [0, .36, -.27], [.3, .3, .14]), part('box', 0x6a4420, [0, .44, -.345], [.2, .1, .02])],
    lantern: () => [part('box', 0xffd98a, [.37, .3, .1], [.09, .13, .09], { emissive: 0xffc060, emissiveIntensity: 1.4 }), part('post', 0x3a3530, [.37, .39, .1], [.02, .06, .02])],
  }[cfg.acc]
  if (acc) g.add(...acc())
  g.userData = { mascot: { feet, arms, eyes, tail, head } }
  return g
}
// a little room that fills up by itself; see ROOM in extras.js for what appears when
export function roomModel(st) {
  const has = k => st.have.includes(k), g = new THREE.Group()
  g.add(part('box', 0xc8a87a, [0, -.05, 0], [5, .1, 4]), part('box', 0xe8dcc8, [0, 1.5, -2], [5, 3, .1]), part('box', 0xdcd0bc, [-2.5, 1.5, 0], [.1, 3, 4]))
  if (has('rug')) g.add(part('box', 0x8a4a5a, [.3, .01, .4], [2.2, .02, 1.6]))
  g.add(part('box', 0x8a5e3a, [1.2, .75, -1.5], [1.8, .08, .8]), ...[[.4, -1.2], [2, -1.2], [.4, -1.8], [2, -1.8]].map(([x, z]) => part('box', 0x6a4a2e, [x, .37, z], [.08, .74, .08])))
  g.add(part('box', 0x5a6a8a, [1.2, .45, -.8], [.5, .06, .5]), part('box', 0x5a6a8a, [1.2, .75, -.58], [.5, .55, .06]))
  if (has('lamp')) g.add(part('post', 0x333333, [1.9, 1.05, -1.7], [.04, .55, .04]), part('cone', 0xf2d080, [1.9, 1.35, -1.7], [.2, .18, .2], { emissive: 0xffc060, emissiveIntensity: .8 }))
  if (has('computer')) g.add(part('box', 0x222428, [1, 1.1, -1.75], [.7, .45, .05]), part('box', 0x4a8ad0, [1, 1.1, -1.72], [.62, .38, .01], { emissive: 0x2a6ab0, emissiveIntensity: .6 }))
  if (has('bed')) g.add(part('box', 0x6a4a3a, [-1.7, .25, .8], [1.4, .5, 2.4]), part('box', 0xe8e4dc, [-1.7, .55, .9], [1.3, .12, 2.2]), part('box', 0x6a8ab8, [-1.7, .62, 1.3], [1.32, .06, 1.3]), part('box', 0xffffff, [-1.7, .66, -.1], [.8, .14, .4]))
  if (has('shelf')) {
    g.add(part('box', 0x7a5a3a, [-2.3, 1.2, -1.2], [.4, 2.4, 1.2]))
    for (let i = 0; i < st.books; i++) { const row = Math.floor(i / 8), col = i % 8; g.add(part('box', [0xb84a3a, 0x3a6ab0, 0x4a8a4a, 0xd0a030, 0x6a4a8a][i % 5], [-2.12, .4 + row * .45, -1.68 + col * .12], [.18, .32, .09])) }
  }
  if (has('plant')) for (let i = 0; i < st.plants; i++) g.add(part('post', 0xb86a4a, [2.2 - i * .3, .15, 1.6], [.2, .3, .2]), part('ico', 0x4a8a3a, [2.2 - i * .3, .45, 1.6], [.2, .25, .2], null, [i, i, 0]))
  if (has('poster')) g.add(part('box', 0x3a7aa0, [-.9, 2, -1.94], [.7, .9, .02]), part('box', 0xe0a040, [-2.44, 2, .6], [.02, .8, .6]))
  if (has('window')) g.add(part('box', 0x9fd0f0, [.2, 2, -1.94], [1, .8, .02], { emissive: 0x9fd0f0, emissiveIntensity: .4 }), part('box', 0xffffff, [.2, 2, -1.93], [1.06, .05, .02]), part('box', 0xffffff, [.2, 2, -1.93], [.05, .86, .02]))
  if (has('aquarium')) g.add(part('box', 0x6a4a2e, [-1.7, .4, -1.5], [1, .8, .5]), part('box', 0x7fd0e0, [-1.7, 1.05, -1.5], [.9, .5, .45], { transparent: true, opacity: .6 }), part('sphere', 0xf08a4b, [-1.8, 1.05, -1.45], [.06, .04, .1]))
  if (has('lab')) g.add(part('box', 0xe8e8e8, [2.3, .5, .2], [.4, 1, 1.2]), part('post', 0x8ad0a0, [2.3, 1.12, 0], [.08, .25, .08], { transparent: true, opacity: .7 }), part('sphere', 0xd08ad0, [2.3, 1.08, .4], [.1, .1, .1]))
  if (has('telescope')) g.add(part('post', 0x333333, [0, .45, 1.6], [.04, .9, .04]), part('post', 0xd8d4c8, [0, 1, 1.6], [.12, .7, .12], null, [.8, 0, 0]))
  const k = keeperModel(st.keeper || {}); k.position.set(.6, 0, .4); g.add(k)
  return g
}
// a study group's shared island: trees for the hours everyone put in, a monument when the target is reached
export function groupIsleModel(hours, target, completed) {
  const g = group(part('cyl', 0x86b35a, [0, -.3, 0], [4, .6, 4]))
  const n = Math.min(40, Math.floor(hours / Math.max(1, target / 30)))
  for (let i = 0; i < n; i++) { const r = Math.sqrt(i) * .5 + .4, a = i * 2.4, t = buildTree(['oak', 'birch', 'pine', 'maple', 'cherry'][i % 5], 3 + (i % 3 === 0), seasonOf(), false, i + 1); t.scale.multiplyScalar(.6); t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); g.add(t) }
  if (completed) g.add(part('box', 0xa8a498, [0, .15, 0], [.8, .3, .8]), part('cone4', 0xd4d0c4, [0, 1.2, 0], [.3, 2, .3]))
  return g
}
// generic slow turntable for any of the models above
export async function modelViewer(canvas, obj) {
  await kitReady
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(canvas.clientWidth, canvas.clientHeight, false); r.toneMapping = THREE.ACESFilmicToneMapping
  const scene = studio(), cam = new THREE.PerspectiveCamera(30, canvas.clientWidth / canvas.clientHeight, .1, 100), turn = new THREE.Group()
  turn.add(obj); scene.add(turn); fitCamera(cam, obj)
  let raf = 0, last = performance.now()
  const loop = now => { raf = requestAnimationFrame(loop); U.uTime.value += (now - last) / 1000; if (!isStill()) turn.rotation.y += (now - last) / 1000 * .25; last = now; r.render(scene, cam) }
  raf = requestAnimationFrame(loop)
  return () => { cancelAnimationFrame(raf); r.dispose(); r.forceContextLoss() }
}

// stand-alone models of anything the shop sells, for its pictures and the detail popup
const ISLE_LOOK = { meadow: [0x86b35a, 'oak'], forest: [0x5f8f45, 'beech'], wetland: [0x6f8f50, 'willow'], desert: [0xd9b97a, 'saguaro'], beach: [0xe6d3a0, 'palm'], alpine: [0x8a9a78, 'spruce'], tundra: [0xeef3f5, 'frostfir'], glade: [0x56617a, 'glowcap'] }
const NO_ENV = { lit: false, season: 'summer', dormant: false, wet: true, add() {}, anims: [], glow: () => halo(0xffc070, 1, 1), t: () => 0 }
function miniLandscape(key) {
  const g = new THREE.Group()
  if (LANDX[key]) LANDX[key](g, 0, 0, NO_ENV)
  if (key === 'path') for (let i = 0; i < 7; i++) P(g, part('post', 0xbdb5a4, [Math.sin(i) * .3, .03, i * .5 - 1.5], [.45, .06, .4]))
  if (key === 'pond' || key === 'river') {
    P(g, part('disc', 0x3f86ad, [0, .04, 0], key === 'river' ? [.6, 2, 1] : [1.3, 1.3, 1], null, [-Math.PI / 2, 0, 0]))
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; P(g, part('ico', 0x9a9486, [Math.cos(a) * (key === 'river' ? .7 : 1.4), .05, Math.sin(a) * (key === 'river' ? 2 : 1.4)], [.16, .1, .14])) }
    if (key === 'pond') P(g, part('disc', 0x4f8a3a, [.4, .06, .3], [.22, .22, 1], null, [-Math.PI / 2, 0, 0]))
  }
  if (key === 'hills') for (let i = 0; i < 3; i++) P(g, part('ico1', 0x6f9a4a, [i - 1, 0, (i % 2) * .4], [1, .6 + i * .2, 1]))
  if (key === 'mountains') for (let i = 0; i < 3; i++) P(g, part('cone', 0x7d8a98, [i - 1, .9, 0], [1, 1.8 + (i % 2) * .6, 1]), part('cone', 0xf2f5f7, [i - 1, 1.6 + (i % 2) * .3, 0], [.35, .5, .35]))
  if (key === 'library') P(g, part('box', 0xdccdb0, [0, .9, 0], [3, 1.8, 2.2]), part('cone4', 0x8a4a36, [0, 2.4, 0], [2.4, 1.2, 1.8], null, [0, Math.PI / 4, 0]), part('box', 0x5b3f28, [0, .5, 1.11], [.5, 1, .05]), part('box', 0xfff0c8, [-.9, 1.1, 1.11], [.45, .45, .05]), part('box', 0xfff0c8, [.9, 1.1, 1.11], [.45, .45, .05]))
  if (key === 'garden') { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; P(g, part('post', 0x3a3530, [Math.cos(a) * 1.4, .45, Math.sin(a) * 1.4], [.06, .9, .06]), part('box', 0xffd98a, [Math.cos(a) * 1.4, .95, Math.sin(a) * 1.4], [.18, .22, .18])) } STRUCT.bench(g, 0, 0, NO_ENV) }
  if (key === 'observatory') P(g, part('post', 0xe8e2d4, [0, 1.1, 0], [2.6, 2.2, 2.6]), part('dome', 0xb8c4cc, [0, 2.2, 0], [1.35, 1.35, 1.35]), part('post', 0x4a4f58, [.6, 2.9, 0], [.25, 1.4, .25], null, [0, 0, -.7]))
  return g
}
function miniAnimal(key) {
  const owlBody = () => group(part('sphere', 0x7a6048, [0, .2, 0], [.13, .17, .12]), part('sphere', 0x9a8068, [0, .32, .08], [.1, .09, .04]), part('sphere', 0xffd54a, [.045, .33, .12], [.03, .03, .015]), part('sphere', 0xffd54a, [-.045, .33, .12], [.03, .03, .015]))
  return ({
    bird: () => makeBird(0x6a4a3a, 0xd97a4a), hawk: () => makeBird(0x6a4a30, 0xc8a878), eagle: () => makeBird(0x4a3a2a, 0xf2eee6), parrot: () => makeBird(0xd83a2e, 0xf2d33a),
    butterfly: () => makeButterfly(0xf0c04a), rabbit: () => makeRabbit(), snowhare: () => makeRabbit(0xf4f4f4), goat: () => makeDeer(0xe8e4dc, false, true), arcticfox: () => makeFox(0xf2f2f0),
    hedgehog: makeHedgehog, frog: makeFrog, crab: makeCrab, turtle: makeTurtle, lizard: makeLizard, heron: () => makeWader(0x9aa4ac, 0x4a4a42), flamingo: () => makeWader(0xf2a0a8, 0xe07a88),
    owl: owlBody, firefly: () => halo(0xfff59a, .6), sheep: makeSheep, pig: makePig, tortoise: makeTurtle, bat: () => makeBird(0x3a3040, 0x4a4050), glowmoth: () => makeButterfly(0xbfe8ff), spiritfox: () => makeFox(0xcfe4ff),
    duck: () => group(part('sphere', 0xf1ede4, [0, .07, 0], [.13, .08, .18]), part('sphere', 0x2f6b4a, [0, .19, .12], [.07, .07, .07]), part('box', 0xe89a2e, [0, .18, .2], [.05, .02, .06])),
    fish: () => group(part('sphere', 0xf08a4b, [0, 0, 0], [.05, .04, .11]), part('cone', 0xe0783b, [0, 0, -.12], [.05, .1, .02], null, [-Math.PI / 2, 0, 0])),
    squirrel: () => group(part('capsule', 0x9a5a2e, [0, .1, 0], [.07, .1, .07], null, [1.1, 0, 0]), part('sphere', 0x9a5a2e, [0, .17, .08], [.05, .05, .05]), part('capsule', 0xa8683a, [0, .2, -.1], [.06, .16, .06], null, [-.4, 0, 0])),
    dragonfly: () => group(part('capsule', 0x2a8a9a, [0, 0, 0], [.012, .12, .012], null, [Math.PI / 2, 0, 0]), part('plane', 0xcfe8f0, [.06, .005, .02], [.1, .025, 1], { side: THREE.DoubleSide }, [-Math.PI / 2, 0, 0]), part('plane', 0xcfe8f0, [-.06, .005, .02], [.1, .025, 1], { side: THREE.DoubleSide }, [-Math.PI / 2, 0, 0])),
  }[key] || (() => makeDeer(0x8a5a36, true)))()
}
function itemModel(kind, key) {
  if (kind === 'tree') return buildTree(key, 4, seasonOf(), false, 3)
  if (kind === 'structure') { const g = new THREE.Group(); STRUCT[key](g, 0, 0, NO_ENV); return g }
  if (kind === 'landscape') return miniLandscape(key)
  if (kind === 'island') {
    const [col, sp] = ISLE_LOOK[key], g = group(part('cyl', col, [0, -.3, 0], [3.2, .6, 3.2]))
    for (let i = 0; i < 3; i++) { const t = buildTree(sp, 3 + (i === 0), seasonOf(), false, i + 2); t.position.set([0, .9, -.8][i], 0, [-.2, .6, .7][i]); g.add(t) }
    return g
  }
  return pet(key) || miniAnimal(key)
}
const fitCamera = (cam, obj) => {
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3())
  const d = Math.max(size.x, size.y, size.z, .3) * 1.9
  cam.position.set(c.x + d * .55, c.y + d * .38, c.z + d * .9); cam.near = d / 50; cam.far = d * 10; cam.updateProjectionMatrix(); cam.lookAt(c)
}
const studio = () => {
  const scene = new THREE.Scene(), key = new THREE.DirectionalLight(0xfff1d6, 2.4)
  key.position.set(3, 6, 4)
  scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x6a8a3a, 1.6), key)
  return scene
}
let shotR = null
const shots = new Map()
export async function itemShot(kind, key) {
  const id = kind + ':' + key
  if (shots.has(id)) return shots.get(id)
  await kitReady
  if (PET_FILE[key]) await loadPet(PET_FILE[key]).catch(() => {})
  shotR ||= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  shotR.setSize(220, 220, false); shotR.toneMapping = THREE.ACESFilmicToneMapping
  const scene = studio(), cam = new THREE.PerspectiveCamera(30, 1, .1, 100), obj = itemModel(kind, key)
  scene.add(obj); fitCamera(cam, obj)
  obj.userData.pet?.mixer.update(.3)
  shotR.render(scene, cam)
  const url = shotR.domElement.toDataURL('image/png')
  shots.set(id, url)
  return url
}
// live, slowly turning version of the same model for the detail popup
export async function itemViewer(canvas, kind, key) {
  await kitReady
  if (PET_FILE[key]) await loadPet(PET_FILE[key]).catch(() => {})
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(canvas.clientWidth, canvas.clientHeight, false); r.toneMapping = THREE.ACESFilmicToneMapping
  const scene = studio(), cam = new THREE.PerspectiveCamera(30, canvas.clientWidth / canvas.clientHeight, .1, 100), obj = itemModel(kind, key), turn = new THREE.Group()
  turn.add(obj); scene.add(turn); fitCamera(cam, obj)
  const pt = obj.userData.pet, clock = new THREE.Clock()
  pt?.set('walk')
  let raf = 0
  const loop = () => { raf = requestAnimationFrame(loop); const dt = clock.getDelta(); U.uTime.value += dt; if (!isStill()) turn.rotation.y += dt * .35; pt?.mixer.update(dt); r.render(scene, cam) }
  loop()
  return () => { cancelAnimationFrame(raf); r.dispose(); r.forceContextLoss() }
}
