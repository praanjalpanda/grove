import { db, save, redeem, DAY, dayKey, fmt, done, sum, minutesOn, momentum, streak, targetStreak, catStreak, campStreak, goalStreak, goalProgress, addSession, checkProgress, rebuildProgress, sanitize, campMin, npcLine, npcObjective, weekStart, hours, hasSound, newId, isleFor, landOpen, treeOpen, owned, coins, shopItems, buy, weekAchievements, achCoins } from './store.js'
import { questsFor, SPECIES, TREE_GROUPS, BIOMES, QUOTES, SOUNDS, STAGES, stageFor, TREE_MIN, ACHIEVEMENTS, SECRETS, ITEMS, ITEM, PERSONA, petName, RARITY, KIND_NAMES, EVENT_NAMES, WEATHER_NAMES, RECOVERY, unlockText, seasonOf, weatherAt } from './content.js'
import { ABOUT } from './about.js'
import { KEEPER, keeper, ROOM, roomState, skills, PUZZLES, puzzleOpen, solved } from './extras.js'
import * as sound from './sound.js'
import { api, signIn, signOut, sync, extConnected, pushBlocking, browserUsage } from './sync.js'

const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const hexCss = n => '#' + n.toString(16).padStart(6, '0')
const GRACE = 30000

const I = {
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
  tree: '<path d="M12 22v-6"/><path d="M12 3 6 12h3l-3 4h12l-3-4h3z"/>',
  chart: '<path d="M3 3v18h18"/><path d="M8 16v-5M13 16V8M18 16v-9"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  play: '<path d="m7 4 13 8-13 8z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 9.5c0-1 1-1.6 2.5-1.6s2.5.6 2.5 1.6-1 1.5-2.5 1.5-2.5.6-2.5 1.6 1 1.6 2.5 1.6 2.5-.6 2.5-1.6"/>',
  turn: '<rect x="3" y="7" width="18" height="11" rx="2"/><path d="M8 3h5l-2-2M13 3l-2 2"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  paw: '<circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="6.5" r="1.8"/><circle cx="17" cy="9" r="1.8"/><path d="M8 16.5c0-2.5 2-4.5 4-4.5s4 2 4 4.5c0 1.5-1.5 2.5-4 2.5s-4-1-4-2.5z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6 6 0 0 1 3.5 5.5"/>',
}
const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`
const coinTxt = n => `<span class="coin">${icon('coin', 'sm')}${Math.round(n).toLocaleString()}</span>`
const status = (ok, pct) => ok ? `<span class="done-mark" aria-label="done">${icon('check')}</span>` : pct != null ? `<span class="muted pct">${Math.round(pct * 100)}%</span>` : `<span class="locked" aria-label="not yet">${icon('circle')}</span>`

const treesIn = list => list.reduce((n, s) => n + 1 + (s.more?.length || 0), 0)
function toast(msg, ms = 3200) {
  const t = $('#toast')
  t.textContent = msg; t.classList.add('show')
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), ms)
}
function ring(el, r, pct) {
  const c = 2 * Math.PI * r
  el.style.strokeDasharray = c
  el.style.strokeDashoffset = c * (1 - Math.max(0, Math.min(1, pct)))
}
// Android WebView has no Notification API, so the app uses the native plugin there
const LN = window.Capacitor?.Plugins?.LocalNotifications
const canNotify = 'Notification' in window || !!LN
const ALERT_ID = 1
async function notify(kind, title, body) {
  if (!db.prefs.notify[kind]) return
  if (LN) {
    // session and break endings are scheduled ahead by planAlert so they arrive with the app closed
    if (kind !== 'complete' && kind !== 'breaks') LN.schedule({ notifications: [{ id: 100 + Math.floor(Math.random() * 1e6), title, body }] }).catch(() => {})
    return
  }
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const reg = await navigator.serviceWorker?.getRegistration()
  reg ? reg.showNotification(title, { body, icon: 'icon.svg', tag: 'grove-' + kind }) : new Notification(title, { body })
}
const buzz = pattern => {
  if (!db.prefs.haptics) return
  const H = window.Capacitor?.Plugins?.Haptics
  H ? H.vibrate({ duration: [].concat(pattern).reduce((a, b) => a + b, 0) }).catch(() => {}) : navigator.vibrate?.(pattern)
}
function planAlert() {
  if (!LN) return
  LN.cancel({ notifications: [{ id: ALERT_ID }] }).catch(() => {})
  const a = db.active
  if (!a || a.pausedAt || !a.planned) return
  const brk = a.kind === 'break'
  if (!db.prefs.notify[brk ? 'breaks' : 'complete']) return
  const at = new Date(a.start + a.pausedTotal + a.planned * 6e4)
  if (at <= Date.now()) return
  LN.schedule({ notifications: [{ id: ALERT_ID, title: brk ? 'Break over' : 'Session complete', body: brk ? 'Ready for the next one?' : `${a.planned} minutes done. Your tree is planted.`, schedule: { at, allowWhileIdle: true } }] }).catch(() => {})
}
// focus block reminders for the next week, booked with Android so they arrive with Grove closed
function planBlocks() {
  if (!LN) return
  LN.cancel({ notifications: Array.from({ length: 80 }, (_, i) => ({ id: 1000 + i })) }).catch(() => {})
  if (!db.prefs.notify.schedule) return
  const out = []
  for (let d = 0; d < 8; d++) for (const b of db.schedules) {
    const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() + d)
    if (!b.days.includes(day.getDay())) continue
    const at = new Date(day.getTime() + (toMin(b.from) - 10) * 6e4)
    if (at > Date.now() && out.length < 80) out.push({ id: 1000 + out.length, title: `${b.name} starts in 10 minutes`, body: 'Wrap up what you are doing.', schedule: { at, allowWhileIdle: true } })
  }
  if (out.length) LN.schedule({ notifications: out }).catch(() => {})
}
const chime = () => db.prefs.sound && sound.chime()
function confirmDlg(title, body, ok = 'Confirm') {
  const d = $('#dlg')
  d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><p class="muted">${esc(body)}</p><div class="actions"><button class="btn" value="no">Cancel</button><button class="btn primary" value="yes">${esc(ok)}</button></div></form>`
  d.showModal()
  return new Promise(res => d.addEventListener('close', () => res(d.returnValue === 'yes'), { once: true }))
}
// [name, light-mode colour, dark-mode colour]; the page background and lines pick up a tint of it
const THEMES = {
  grove: ['Grove', '#17897c', '#4fd0bf'], teal: ['Lagoon', '#0e7c86', '#48c9d6'], ocean: ['Ocean', '#1f6fb2', '#62adf0'],
  sky: ['Sky', '#2a86c9', '#7cc4f5'], navy: ['Navy', '#2c4a8a', '#8aa6e8'], indigo: ['Indigo', '#4b52c4', '#9aa0ff'],
  lavender: ['Lavender', '#7563d8', '#b3a6ff'], grape: ['Grape', '#7a3fb0', '#c79bf2'], orchid: ['Orchid', '#a43f9e', '#ec9be3'],
  plum: ['Plum', '#8a3366', '#e196c2'], rose: ['Rose', '#c2416e', '#ff94b8'], cherry: ['Cherry', '#b8323f', '#ff8a94'],
  coral: ['Coral', '#c8513a', '#ff9a80'], terracotta: ['Terracotta', '#a8532f', '#eb9a72'], tangerine: ['Tangerine', '#c25f0e', '#ffaa5c'],
  amber: ['Amber', '#a66b00', '#ffc44d'], honey: ['Honey', '#8f6a12', '#e8c260'], olive: ['Olive', '#5f6f1e', '#bccc6a'],
  lime: ['Lime', '#4a7d1a', '#a6e070'], forest: ['Forest', '#2d6e3e', '#7fd68f'], mint: ['Mint', '#1b8a5c', '#6be3ad'],
  mocha: ['Mocha', '#7a5541', '#d1a98f'], slate: ['Slate', '#4a6070', '#9fb6c6'], graphite: ['Graphite', '#454b52', '#b8c0c8'],
}
const applyTheme = () => {
  let el = $('#themeCss')
  if (!el) { el = document.createElement('style'); el.id = 'themeCss'; document.head.append(el) }
  const t = THEMES[db.prefs.theme]
  if (!t || db.prefs.theme === 'grove') { el.textContent = ''; return }
  const vars = (c, dark) => `--moss: ${c}; --c1: ${c}; --moss-deep: color-mix(in srgb, ${c} 75%, ${dark ? 'white' : 'black'}); --on-moss: ${dark ? '#10161a' : '#fbfdfd'};
    --fog: color-mix(in srgb, ${c} ${dark ? 9 : 10}%, ${dark ? '#0d1418' : '#f6f8f8'}); --fog-2: color-mix(in srgb, ${c} ${dark ? 14 : 16}%, ${dark ? '#121a1f' : '#eef1f1'});
    --line: color-mix(in srgb, ${c} ${dark ? 18 : 20}%, ${dark ? '#222a30' : '#dfe4e4'}); --heat0: color-mix(in srgb, ${c} 12%, ${dark ? '#182026' : '#e6eaea'});`
  el.textContent = `:root { ${vars(t[1])} } @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { ${vars(t[2], 1)} } }`
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t[1])
}
const applyPrefs = () => { document.documentElement.style.zoom = db.prefs.textScale; document.documentElement.classList.toggle('reduce-motion', !!db.prefs.calm); applyTheme(); syncBars() }
// color-mix() comes back in odd formats; a 1px canvas turns any CSS colour into rgb
const syncBars = () => {
  const bars = window.Capacitor?.Plugins?.AppBlock; if (!bars) return
  const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  x.fillStyle = getComputedStyle(document.body).backgroundColor; x.fillRect(0, 0, 1, 1)
  const [r, g, b] = x.getImageData(0, 0, 1, 1).data
  bars.setBars({ color: '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''), light: r * .299 + g * .587 + b * .114 > 140 }).catch(() => {})
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncBars)
applyPrefs()

const VIEWS = [['world', 'World', 'tree'], ['insights', 'Insights', 'chart'], ['home', 'Home', 'timer'], ['plan', 'Plan', 'calendar'], ['journey', 'Journey', 'compass']]
let cur = 'home'
$('#nav').innerHTML = '<span class="brand">Grove</span>' + VIEWS.map(([k, l, i]) => `<button data-v="${k}" class="${k === 'home' ? 'home-btn' : ''}">${icon(i)}<span>${l}</span></button>`).join('')
$('#nav').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v) }
$('#openFocusSettings').innerHTML = icon('gear')

function go(v) {
  closeAllSheets()
  if (document.body.classList.contains('photo-mode')) photoMode(false)
  cur = v
  $$('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v))
  $$('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.v === v ? 'page' : 'false'))
  history.replaceState(null, '', '#' + v)
  if (v === 'world') openWorld(); else world?.stop()
  render()
  scrollTo(0, 0)
}
function render() {
  ({ home: renderHome, insights: renderInsights, plan: renderPlan, journey: renderJourney, world: renderWorldHud })[cur]?.()
}

// ---------- sheets: full screens that slide over the app for anything with more than a couple of choices
const sheetStack = []
function openSheet(title, html, mount) {
  sheetStack.push({ title, html, mount })
  showSheet()
}
function showSheet() {
  extraStop?.(); extraStop = null
  const top = sheetStack.at(-1), el = $('#sheet')
  if (!top) { el.hidden = true; document.body.classList.remove('sheet-open'); viewerStop?.(); return }
  el.hidden = false; document.body.classList.add('sheet-open')
  $('#sheetTitle').textContent = top.title
  $('#sheetBody').innerHTML = top.html
  $('#sheetBody').scrollTop = 0
  top.mount?.($('#sheetBody'))
}
const closeSheet = () => { sheetStack.pop(); showSheet() }
const closeAllSheets = () => { sheetStack.length = 0; showSheet() }
$('#sheetBack').innerHTML = icon('back')
$('#sheetBack').onclick = closeSheet
addEventListener('keydown', e => { if (e.key === 'Escape' && sheetStack.length && !$('#dlg').open) closeSheet() })
// Android back button (MainActivity calls this); false means nothing left to close, so the app goes to the background
window.groveBack = () => {
  if (window.groveIsleBack) return window.groveIsleBack()
  if ($('#dlg').open) { $('#dlg').close(); return true }
  if (document.body.classList.contains('photo-mode')) { photoMode(false); return true }
  if (sheetStack.length) { closeSheet(); return true }
  if (db.active) return true
  if (cur !== 'home') { go('home'); return true }
  return false
}

// pictures of trees, items and islands are rendered once by the 3D module and cached
let worldMod = null
const loadWorldMod = () => worldMod ||= import('./world.js')
function fillShots(root) {
  for (const img of $$('img[data-shot]', root)) {
    const [kind, key] = img.dataset.shot.split(':')
    loadWorldMod().then(m => m.itemShot(kind, key)).then(url => { img.src = url; img.classList.add('in') }).catch(() => {})
  }
}
const shot = (kind, key, alt) => `<img data-shot="${kind}:${key}" alt="${esc(alt)}" width="220" height="220">`

// ---------- home
const MODES = {
  timer: { name: 'Timer', desc: 'Pick any length on the dial.' },
  pomodoro: { name: 'Pomodoro', desc: '25 minutes, 5 minute break, and a 15 minute break after every fourth. Breaks and sessions start on their own.' },
  deep: { name: 'Deep work', desc: '90 minutes, strict, phone stays awake. Leaving the app for 30 seconds ends it.' },
  stopwatch: { name: 'Stopwatch', desc: 'No end time. Stop it when you are done.' },
}
const form = { act: '', species: 'oak', isle: '', cat: '', desc: '', tags: [], task: '', chapter: '', camp: '', goal: '', mode: 'timer' }
Object.assign(form, db.prefs.last || {}, { mode: db.prefs.mode || 'timer' })
const allCats = () => [...new Set([...db.camps.flatMap(c => c.subs.map(s => s.name)), ...db.sessions.map(s => s.cat), ...db.cats].filter(Boolean))]
const allTags = () => [...new Set(db.sessions.flatMap(s => s.tags || []))]
const activeCamp = () => db.camps.find(c => c.id === form.camp && !c.doneAt) || db.camps.find(c => !c.doneAt)
const isleName = k => BIOMES.find(b => b.key === k)?.name || 'Home meadow'
const rarityTag = r => `<span class="rarity r-${r}">${RARITY[r].name}</span>`
let peek = null, viewerStop = null

const DIAL_MAX = 180
let dialMin = db.prefs.dial || 25
function setup() {
  if (!treeOpen(form.species)) form.species = 'oak'
  if (form.isle && !landOpen(form.isle)) form.isle = ''
  const mode = form.mode, p = db.prefs
  const mins = mode === 'stopwatch' ? 0 : mode === 'pomodoro' ? 25 : mode === 'deep' ? 90 : dialMin
  return {
    cat: form.cat, desc: form.desc, task: form.task, chapter: form.chapter, tags: form.tags || [], act: form.act, camp: form.camp, goal: form.goal,
    mins, brk: mode === 'pomodoro' ? 5 : p.brk, pomo: mode === 'pomodoro', species: form.species, isle: form.isle || isleFor(form.species),
    sound: p.sound0 || 'none', block: p.blockProfile, strict: mode === 'deep' || p.strict, pause: mode !== 'deep' && !p.strict && p.pause, deep: mode === 'deep' || p.deep,
  }
}
$('#dialTicks').innerHTML = Array.from({ length: 36 }, (_, i) => {
  const a = i / 36 * Math.PI * 2 - Math.PI / 2, major = i % 6 === 0, r1 = major ? 99 : 102
  return `<line x1="${120 + Math.cos(a) * r1}" y1="${120 + Math.sin(a) * r1}" x2="${120 + Math.cos(a) * 106}" y2="${120 + Math.sin(a) * 106}" class="${major ? 'major' : ''}"/>`
}).join('')
function drawDial() {
  const s = setup(), fixed = form.mode !== 'timer', m = s.mins
  const f = fixed ? (m ? m / DIAL_MAX : 1) : dialMin / DIAL_MAX, a = f * Math.PI * 2 - Math.PI / 2
  ring($('#dialArc'), 92, f)
  $('#dialKnob').setAttribute('cx', 120 + Math.cos(a) * 92); $('#dialKnob').setAttribute('cy', 120 + Math.sin(a) * 92)
  $('#dialKnob').style.display = fixed ? 'none' : ''
  $('#dial').classList.toggle('fixed', fixed)
  $('#dialMin').textContent = m ? m : 'No limit'
  $('#dialUnit').textContent = m ? 'minutes' : ''
  $('#dial').setAttribute('aria-valuenow', m)
  $('#dial').setAttribute('aria-valuetext', m ? fmt(m) : 'stopwatch')
}
function setDial(m) {
  m = Math.max(5, Math.min(DIAL_MAX, m))
  if (m === dialMin) return
  dialMin = m; drawDial(); buzz(4)
}
{
  const el = $('#dial')
  const fromPointer = e => {
    const r = el.getBoundingClientRect()
    let ang = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) + Math.PI / 2
    if (ang < 0) ang += Math.PI * 2
    let m = Math.round(ang / (Math.PI * 2) * DIAL_MAX / 5) * 5
    // dragging past the top would jump between 5 and 180; hold at the end instead
    if (dialMin > 150 && m < 30) m = DIAL_MAX
    if (dialMin < 30 && m > 150) m = 5
    setDial(m)
  }
  el.onpointerdown = e => { if (form.mode !== 'timer') return openMode(); el.setPointerCapture(e.pointerId); el.classList.add('turning'); fromPointer(e) }
  el.onpointermove = e => { if (el.hasPointerCapture(e.pointerId)) fromPointer(e) }
  el.onpointerup = el.onpointercancel = () => { el.classList.remove('turning'); db.prefs.dial = dialMin; save() }
  el.onkeydown = e => {
    const d = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 30, PageDown: -30 }[e.key]
    if (!d || form.mode !== 'timer') return
    e.preventDefault(); setDial(dialMin + d); db.prefs.dial = dialMin; save()
  }
}
$('#quickStart').onclick = () => startFocus(setup())

function renderHome() {
  const now = new Date(), hr = now.getHours(), today = minutesOn(dayKey(now))
  $('#greet').textContent = `${hr < 5 ? 'Up late' : hr < 12 ? 'Morning' : hr < 17 ? 'Afternoon' : 'Evening'} · ${today ? fmt(today) + ' today' : 'nothing yet today'}`
  drawDial()
  const camp = db.camps.find(c => !c.doneAt), tgt = db.prefs.target
  $('#homeStats').innerHTML = `<div><span class="muted small">Today</span><b>${fmt(today)} <span class="muted">/ ${fmt(tgt)}</span></b><span class="bar"><i style="width:${Math.min(100, today / tgt * 100)}%"></i></span></div>
    <div><span class="muted small">Momentum</span><b>${momentum()}%</b><span class="bar"><i style="width:${momentum()}%;background:var(--sky)"></i></span></div>
    ${camp ? `<button data-camp="${camp.id}"><span class="muted small">${esc(camp.name)}</span><b>${(campMin(camp) / 60).toFixed(1)} <span class="muted">/ ${camp.hours} h</span></b><span class="bar"><i style="width:${Math.min(100, campMin(camp) / (camp.hours * 60) * 100)}%;background:var(--lichen)"></i></span></button>` : ''}`
  $('#homeStats').onclick = e => { const id = e.target.closest('[data-camp]')?.dataset.camp; if (id) openCamp(id) }
  const sp = SPECIES[form.species], s = setup()
  $('#setupRow').innerHTML = [
    ['mode', 'timer', MODES[form.mode].name],
    ['tree', 'tree', sp.name],
    ['isle', 'compass', isleName(s.isle).replace('Home ', '')],
    ['what', 'pen', form.cat || 'Subject'],
    ...(window.Capacitor ? [['apps', 'lock', db.prefs.blockApps?.length ? `${db.prefs.blockApps.length} apps blocked` : 'Block apps']] : []),
  ].map(([k, ic, l]) => `<button class="pill" data-setup="${k}">${icon(ic, 'sm')}<span>${esc(l)}</span></button>`).join('')
  if (!peek) loadWorldMod().then(m => { peek = m.createPreview($('#homeTree')); peek.set(form.species, 3) }).catch(() => {})
  else peek.set(form.species, 3)
  renderSchedule()
}
$('#setupRow').onclick = e => {
  const k = e.target.closest('[data-setup]')?.dataset.setup
  ;({ mode: openMode, tree: openTrees, isle: openIsles, what: openWhat, apps: openApps })[k]?.()
}
const pickRows = (rows, cur) => rows.map(([v, title, sub, extra = '']) => `<button class="choice" data-v="${esc(v)}" aria-pressed="${v === cur}"><span class="grow"><b>${esc(title)}</b>${sub ? `<span class="muted">${esc(sub)}</span>` : ''}</span>${extra}</button>`).join('')

function openMode() {
  openSheet('How do you want to focus?', `<div class="choices">${pickRows(Object.entries(MODES).map(([k, m]) => [k, m.name, m.desc]), form.mode)}</div>`, body => {
    body.onclick = e => { const b = e.target.closest('.choice'); if (!b) return; form.mode = db.prefs.mode = b.dataset.v; save(); closeSheet(); renderHome() }
  })
}
let spGroup = null
function openTrees() {
  const grp = spGroup || SPECIES[form.species].group
  const html = `<div class="seg scroll-x">${Object.entries(TREE_GROUPS).map(([k, g]) => `<button data-g="${k}" aria-pressed="${k === grp}">${g.name}</button>`).join('')}</div>
    <div class="cards">${Object.keys(SPECIES).filter(k => SPECIES[k].group === grp).map(k => {
      const sp = SPECIES[k], open = treeOpen(k)
      return `<button class="card-pick ${open ? '' : 'is-locked'}" data-sp="${k}" aria-pressed="${k === form.species}">${shot('tree', k, sp.name)}<b>${esc(sp.name)}</b><span class="muted small">${open ? RARITY[sp.rarity].name : 'Locked'}</span></button>`
    }).join('')}</div>`
  openSheet('Choose a tree', html, body => {
    fillShots(body)
    body.onclick = e => {
      const g = e.target.closest('[data-g]')?.dataset.g
      if (g) { spGroup = g; sheetStack.pop(); return openTrees() }
      const k = e.target.closest('[data-sp]')?.dataset.sp
      if (!k) return
      if (!treeOpen(k)) return itemDetail('tree', k)
      form.species = k; closeSheet(); renderHome()
    }
  })
}
function openIsles() {
  const cur = form.isle || isleFor(form.species)
  openSheet('Where should it grow?', `<p class="lead">Grove picks the exact spot on the island.</p><div class="cards">${BIOMES.map(b => `<button class="card-pick ${landOpen(b.key) ? '' : 'is-locked'}" data-i="${b.key}" aria-pressed="${b.key === cur}">${shot('island', b.key, b.name)}<b>${esc(b.name)}</b><span class="muted small">${landOpen(b.key) ? RARITY[b.rarity].name : 'Locked'}</span></button>`).join('')}</div>`, body => {
    fillShots(body)
    body.onclick = e => {
      const k = e.target.closest('[data-i]')?.dataset.i
      if (!k) return
      if (!landOpen(k)) return itemDetail('island', k)
      form.isle = k; closeSheet(); renderHome()
    }
  })
}
function openWhat() {
  const camps = db.camps.filter(c => !c.doneAt)
  openSheet('What are you working on?', `<form id="whatForm" class="stack" autocomplete="off">
      <label>Subject<input name="cat" list="catList" value="${esc(form.cat)}" placeholder="Maths, Physics, Reading…"></label>
      <datalist id="catList">${allCats().map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <label>Description<textarea name="desc" rows="3" maxlength="400" placeholder="Integration by parts, exercises 4 to 12">${esc(form.desc)}</textarea></label>
      <label>Tags <span class="opt">comma separated</span><input name="tags" value="${esc((form.tags || []).join(', '))}" placeholder="exam, revision"></label>
      <details class="more"><summary>More</summary>
        <div class="grid2"><label>Chapter<input name="chapter" value="${esc(form.chapter)}"></label><label>Task<input name="task" value="${esc(form.task)}"></label></div>
        ${camps.length ? `<label>Campaign<select name="camp"><option value="">None</option>${camps.map(c => `<option value="${c.id}" ${c.id === form.camp ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : ''}
        ${db.goals.length ? `<label>Goal<select name="goal"><option value="">None</option>${db.goals.map(g => `<option value="${g.id}" ${g.id === form.goal ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>` : ''}
        <label>Activity<select name="act"><option value="">None</option>${db.acts.map(a => `<option ${a === form.act ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
      </details>
      <button class="btn primary">Save</button></form>`, body => {
    $('#whatForm', body).onsubmit = e => {
      e.preventDefault()
      const f = new FormData(e.target)
      Object.assign(form, { cat: f.get('cat').trim(), desc: f.get('desc').trim(), chapter: f.get('chapter').trim(), task: f.get('task').trim(), camp: f.get('camp') || '', goal: f.get('goal') || '', act: f.get('act') || '',
        tags: f.get('tags').split(',').map(t => t.trim().toLowerCase()).filter(Boolean) })
      closeSheet(); renderHome()
    }
  })
}
const AppBlock = window.Capacitor?.Plugins?.AppBlock
async function openApps() {
  const { enabled } = await AppBlock.status()
  const { apps } = await AppBlock.apps()
  const chosen = new Set(db.prefs.blockApps || [])
  openSheet('Block apps while you focus', `${enabled ? '' : `<div class="note-card"><p>Grove needs the accessibility permission to see which app you open. It never reads what is on the screen.</p><button class="btn primary" id="grantA11y">Open settings</button><p class="muted small">Find Grove app blocker and turn it on, then come back.</p></div>`}
    <p class="lead">Opening any of these during a session sends you straight back to the timer.</p>
    <div class="app-list">${apps.map(a => `<label class="check app"><input type="checkbox" value="${esc(a.pkg)}" ${chosen.has(a.pkg) ? 'checked' : ''}><span>${esc(a.name)}</span></label>`).join('')}</div>`, body => {
    $('#grantA11y', body)?.addEventListener('click', () => AppBlock.openSettings())
    body.onchange = () => { db.prefs.blockApps = $$('input:checked', body).map(i => i.value); save(); renderHome() }
  })
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && sheetStack.at(-1)?.title === 'Block apps while you focus') { sheetStack.pop(); openApps() } })
document.addEventListener('visibilitychange', () => { if (!document.hidden && cur === 'insights' && itab === 'history') renderInsights() })
$('#openFocusSettings').onclick = () => focusSettings()

const toMin = hm => { const [h, m] = hm.split(':'); return +h * 60 + +m }
function inBlock(b, now) {
  const m = now.getHours() * 60 + now.getMinutes(), d = now.getDay(), f = toMin(b.from), t = toMin(b.to)
  if (f < t) return b.days.includes(d) && m >= f && m < t
  return (b.days.includes(d) && m >= f) || (b.days.includes((d + 6) % 7) && m < t)
}
const activeBlock = (now = new Date()) => db.schedules.find(b => inBlock(b, now))
function renderSchedule() {
  const b = activeBlock(), el = $('#schedBanner')
  el.hidden = !b || !!db.active
  if (!b || db.active) return
  el.innerHTML = `<div><b>${esc(b.name)}</b> <span class="muted">until ${b.to}</span><div class="muted">Scheduled focus block${b.cat ? ' · ' + esc(b.cat) : ''}${b.profile ? ' · sites blocked' : ''}</div></div><button class="btn sm primary" type="button">${icon('play', 'sm')} Start</button>`
  $('button', el).onclick = () => {
    const now = new Date(), left = (toMin(b.to) - (now.getHours() * 60 + now.getMinutes()) + 1440) % 1440, q = setup()
    startFocus({ ...q, cat: b.cat || q.cat, mins: Math.max(5, Math.min(left, q.mins || left)), block: b.profile || q.block })
  }
}
setInterval(() => {
  const soon = new Date(Date.now() + 10 * 6e4), day = dayKey(Date.now())
  for (const b of db.schedules) {
    if (!LN && inBlock(b, soon) && !inBlock(b, new Date()) && db.notes['pre' + day + b.id] == null) { db.notes['pre' + day + b.id] = 1; save(); notify('schedule', `${b.name} starts in 10 minutes`, 'Wrap up what you are doing.') }
    if (inBlock(b, new Date()) && !db.active && db.notes['on' + day + b.id] == null) { db.notes['on' + day + b.id] = 1; save(); notify('schedule', `${b.name} has started`, 'Open Grove to begin.') }
  }
  pushBlocking()
  if (cur === 'home') renderSchedule()
}, 30000)

// ---------- session engine: absolute timestamps so locked screens, sleep and reloads don't lose time
let quoteTimer = 0, lastTree = 0, lastRings = -1, timer = 0, preview = null, lastStage = -1, wakeLock = null, autoNext = 0, breathTimer = 0
const loadPreview = async () => preview ||= await import('./world.js').then(m => m.createPreview($('#sTree'))).catch(() => null)
const elapsed = a => (a.pausedAt || Date.now()) - a.start - a.pausedTotal
const clockTxt = ms => { const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? h + ':' : ''}${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }
const label = a => { const d = a.desc || a.topic; return [a.cat, d?.length > 60 ? d.slice(0, 59) + '…' : d, a.chapter, a.task].filter(Boolean).join(' · ') || 'Focus' }

function startFocus(s) {
  db.prefs.last = s; Object.assign(form, s, { mins: s.mins || form.mins })
  db.active = { kind: 'focus', start: Date.now(), planned: s.mins, ...s, pausedAt: null, pausedTotal: 0, away: 0, beat: Date.now() }
  save()
  if (LN) LN.requestPermissions().catch(() => {})
  else if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission()
  if (AppBlock && db.prefs.blockApps?.length) AppBlock.start({ packages: db.prefs.blockApps, until: Date.now() + ((s.mins || 720) + 1) * 6e4 }).catch(() => {})
  if (s.deep) document.documentElement.requestFullscreen?.().catch(() => {})
  pushBlocking(); planAlert()
  enterSession()
}
function startBreak(mins) {
  clearTimeout(autoNext)
  const long = db.cycle > 0 && db.cycle % db.prefs.every === 0
  db.active = { kind: 'break', start: Date.now(), planned: mins ?? (long ? db.prefs.longBrk : db.prefs.brk), long, pausedAt: null, pausedTotal: 0, away: 0, sound: db.prefs.last?.sound }
  save(); pushBlocking(); planAlert(); enterSession()
}
async function wake(on) {
  try {
    if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen')
    else { await wakeLock?.release(); wakeLock = null }
  } catch { wakeLock = null }
}

async function enterSession() {
  const a = db.active, brk = a.kind === 'break'
  document.body.classList.add('in-session')
  $('#session').hidden = false
  $('#sResult').hidden = true
  $('#sClock').hidden = false
  $('#breath').hidden = !brk
  $('#sStage').hidden = brk
  $('#sLabel').textContent = brk ? (a.long ? 'Long break' : 'Break') : label(a)
  $('#sMeta').textContent = brk ? 'Get up, stretch, drink some water.'
    : [a.act, a.planned ? `${fmt(a.planned)} session` : 'Stopwatch', `round ${db.cycle % db.prefs.every + 1} of ${db.prefs.every}`, a.strict && 'strict', a.block && 'sites blocked', a.room && 'group session'].filter(Boolean).join(' · ')
  sessionActions()
  if (brk && musicUrl) { $('#music').src = musicUrl; $('#music').volume = db.prefs.volume; $('#music').play().catch(() => {}) }
  else sound.play(a.sound, db.prefs.volume)
  if (a.deep) wake(true)
  lastStage = -1; lastRings = -1; lastTree = 0
  clearInterval(timer); timer = setInterval(tick, 250)
  clearInterval(quoteTimer)
  $('#sQuote').hidden = brk || !db.prefs.quotes
  if (!brk && db.prefs.quotes) { const order = QUOTES.map((_, i) => i).sort(() => Math.random() - .5); let q = 0; showQuote(order[0]); quoteTimer = setInterval(() => showQuote(order[q = (q + 1) % order.length]), 5 * 60000) }
  if (brk) recover()
  else { await loadPreview(); preview?.set(a.species, 0) }
  tick()
}
function showQuote(i) {
  const el = $('#sQuote'), [text, who] = QUOTES[i]
  el.classList.remove('in')
  setTimeout(() => { $('blockquote', el).textContent = text; $('figcaption', el).textContent = who; el.classList.add('in') }, 400)
}
function sessionActions() {
  const a = db.active, el = $('#sActions'), btns = []
  if (a.kind === 'break') btns.push(['skip', 'Skip break'])
  else {
    if (a.pause) btns.push(['pause', a.pausedAt ? 'Resume' : 'Pause'])
    if (!a.planned) btns.push(['finish', 'Finish session', true])
    btns.push(['quit', a.planned ? 'End early' : 'Discard'])
  }
  el.innerHTML = btns.map(([k, l, p]) => `<button class="btn ${p ? 'primary' : ''}" data-k="${k}">${l}</button>`).join('')
  el.onclick = async e => {
    const k = e.target.closest('button')?.dataset.k
    if (k === 'skip') endBreak(false)
    if (k === 'pause') { if (a.pausedAt) { a.pausedTotal += Date.now() - a.pausedAt; a.pausedAt = null } else a.pausedAt = Date.now(); save(); pushBlocking(); planAlert(); sessionActions() }
    if (k === 'finish') finishStopwatch()
    if (k === 'quit') {
      if (!a.planned) { if (await confirmDlg('Discard this stopwatch session?', 'It will not be recorded.', 'Discard')) { db.active = null; save(); leaveSession() } return }
      if (await confirmDlg('End this session early?', 'Grove logs the time you did, and this tree stops growing until you finish a session.', 'End early')) abandon('You ended the session early.')
    }
  }
}
function tick() {
  const a = db.active
  if (!a) return
  const e = elapsed(a), total = a.planned * 6e4
  if (a.planned && e >= total) return a.kind === 'focus' ? complete() : endBreak(true)
  const shown = a.planned ? total - e : e
  $('#sClock').textContent = clockTxt(shown)
  document.title = `${clockTxt(shown)} · Grove`
  ring($('#sRing'), 44, a.planned ? e / total : (e % 36e5) / 36e5)
  // one growth ring per 5 focused minutes, like a tree's rings
  const rings = a.kind === 'focus' ? Math.min(Math.floor(e / 3e5), 24) : 0
  if (rings !== lastRings) { lastRings = rings; $('#sGrowth').innerHTML = Array.from({ length: rings }, (_, i) => `<circle cx="50" cy="50" r="${46.5 + i * 1.6}"/>`).join('') }
  if (a.kind === 'focus') {
    const tree = Math.min(8, Math.floor(e / (TREE_MIN * 6e4)) + 1), inTree = e - (tree - 1) * TREE_MIN * 6e4
    const st = inTree < 6e4 ? 0 : stageFor(inTree / 6e4)
    if (tree !== lastTree) { if (lastTree > 0) toast(`Tree ${tree - 1} is fully grown. Tree ${tree} is starting.`, 4000); lastTree = tree }
    if (st !== lastStage) { lastStage = st; preview?.set(a.species, st) }
    if (Date.now() - a.beat > 5000) { a.beat = Date.now(); save() }
  }
}

function leaveSession() {
  AppBlock?.stop().catch(() => {})
  clearInterval(timer); clearTimeout(autoNext); clearTimeout(breathTimer); clearInterval(quoteTimer)
  sound.stop(); $('#music').pause(); wake(false)
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  document.body.classList.remove('in-session')
  $('#session').hidden = true
  document.title = 'Grove'
  pushBlocking(); planAlert()
  render()
}
function showResult(html, actions, onLeave) {
  AppBlock?.stop().catch(() => {})
  if (!db.active) LN?.cancel({ notifications: [{ id: ALERT_ID }] }).catch(() => {})
  clearInterval(timer); clearTimeout(breathTimer); clearInterval(quoteTimer); sound.stop(); $('#music').pause()
  $('#sQuote').hidden = true
  document.body.classList.add('in-session')
  $('#session').hidden = false
  $('#sClock').hidden = true; $('#breath').hidden = true
  $('#sMeta').textContent = ''
  const res = $('#sResult')
  res.hidden = false; res.innerHTML = html
  $('#sActions').innerHTML = actions.map(([k, l, p]) => `<button class="btn ${p ? 'primary' : ''}" data-k="${k}">${l}</button>`).join('')
  $('#sActions').onclick = e => {
    const k = e.target.closest('button')?.dataset.k
    if (!k) return
    clearTimeout(autoNext)
    onLeave?.()
    if (k === 'break') startBreak(db.prefs.last?.brk || undefined)
    if (k === 'again') startFocus(db.prefs.last)
    if (k === 'done') leaveSession()
    if (k === 'world') { leaveSession(); go('world') }
  }
}

function roomStatus(a, st) { if (a.room) api(`/rooms/${a.room}/status`, { method: 'POST', body: { status: st } }).catch(() => {}) }

function complete(end) {
  const a = db.active
  db.active = null
  const r = addSession(a, true, end)
  db.cycle++; save()
  chime(); buzz([60, 80, 60])
  roomStatus(a, 'done')
  notify('complete', 'Session complete', `${fmt(r.s.min)}${a.cat ? ' of ' + a.cat : ''} recorded.`)
  const wk = sum(done().filter(s => s.end >= weekStart())), key = 'wk' + dayKey(weekStart())
  if (wk >= db.prefs.weekTarget && db.notes[key] == null) { db.notes[key] = 1; save(); notify('weekly', 'Weekly goal reached', `${fmt(wk)} focused this week.`) }
  sync().catch(() => {})
  results(r)
}
function finishStopwatch() {
  const a = db.active
  if (elapsed(a) < 6e4) { db.active = null; save(); leaveSession(); return toast('Under a minute, so not recorded') }
  if (a.pausedAt) { a.pausedTotal += Date.now() - a.pausedAt; a.pausedAt = null }
  complete()
}
function results(r) {
  const s = r.s, today = minutesOn(dayKey(Date.now())), camp = db.camps.find(c => c.id === s.camp), goal = db.goals.find(g => g.id === s.goal)
  $('#sStage').hidden = false
  loadPreview().then(p => p?.set(s.species, s.stage))
  $('#sLabel').textContent = 'Focus complete'
  const brk = db.prefs.last?.brk ?? db.prefs.brk, auto = db.prefs.auto || db.prefs.last?.pomo
  const d = r.mom - r.prevMom
  const secrets = r.unlocks.filter(u => u.startsWith('Secret discovery|')), rest = r.unlocks.filter(u => !u.startsWith('Secret discovery|'))
  const lines = [
    s.cat && [`${esc(s.cat)}: ${fmt(sum(done().filter(x => x.cat === s.cat)))} total`],
    [`Daily target: ${fmt(today)} / ${fmt(db.prefs.target)}`],
    [`+${s.coins} coins${r.prevMom >= 70 ? ' with the momentum bonus' : ''} · ${coins().toLocaleString()} in total`],
    [`Momentum ${d > 0 ? `up ${d}` : d < 0 ? `down ${-d}` : 'steady'} · ${r.mom}%`],
    s.more ? [`${s.more.length + 1} ${SPECIES[s.species].name.toLowerCase()} trees planted: ${[s.stage, ...s.more.map(t => t.stage)].map(st => STAGES[st].toLowerCase()).join(', ')}`] : [`${SPECIES[s.species].name} reached ${STAGES[s.stage]}`],
    camp && [`${esc(camp.name)}: ${(campMin(camp) / 60).toFixed(1)} / ${camp.hours} h`],
    goal && [`${esc(goal.name)}: ${fmt(goalProgress(goal).m)} / ${fmt(goal.target)}`],
    r.revived && ['A dormant tree is growing again'],
  ].filter(Boolean)
  showResult(`
    <h2 class="display">+${fmt(s.min)} focused</h2>
    <p class="muted">${esc(label(s) === 'Focus' ? 'No subject' : label(s))}</p>
    <ul class="list">${lines.map(([t]) => `<li><span class="grow">${t}</span></li>`).join('')}</ul>
    ${secrets.map(u => `<div class="secret"><p class="eyebrow">Secret discovery</p><p>${esc(u.split('|')[1])}.</p></div>`).join('')}
    ${rest.length ? `<p class="muted small">${rest.map(esc).join(' · ')}</p>` : ''}
    <label class="note">Note <span class="opt">optional</span><textarea id="sNote" rows="2" placeholder="What did you get done?"></textarea></label>
    ${auto && brk ? '<p class="muted">Your break starts in a few seconds.</p>' : ''}`,
    [['done', 'Done', true], ['again', 'Start another session'], ...(brk ? [['break', `Take a ${fmt(brk)} break`]] : [])],
    () => { const n = $('#sNote')?.value.trim(); if (n) { s.notes = n; s.updatedAt = Date.now(); save(); sync().catch(() => {}) } })
  if (auto && brk) autoNext = setTimeout(() => { const n = $('#sNote')?.value.trim(); if (n) { s.notes = n; s.updatedAt = Date.now(); save() } startBreak(brk) }, 6000)
}
function abandon(reason, end = Date.now()) {
  const a = db.active
  db.active = null
  const got = (end - a.start - a.pausedTotal) / 6e4
  if (got >= 1) addSession(a, false, end)
  save()
  buzz(200)
  roomStatus(a, 'left')
  sync().catch(() => {})
  $('#sStage').hidden = false
  loadPreview().then(p => p?.set(a.species, Math.max(1, lastStage), true))
  $('#sLabel').textContent = 'Session ended early'
  showResult(`<h2 class="display">${fmt(got)} of ${fmt(a.planned)} completed</h2><p class="muted">${esc(reason)}</p>
    <p>${got >= 1 ? 'This tree stops growing until you finish your next session.' : 'Nothing was recorded.'}</p>`,
    [['again', 'Try again', true], ['done', 'Done']])
}
function endBreak(full) {
  db.active = null
  if (full) { const k = dayKey(Date.now()); db.breaks[k] = (db.breaks[k] || 0) + 1; checkProgress().forEach(x => toast(x.replace('|', ': '))) }
  save()
  chime()
  if (full) notify('breaks', 'Break over', 'Ready for the next session?')
  if ((db.prefs.auto || db.prefs.last?.pomo) && full && db.prefs.last) return startFocus(db.prefs.last)
  $('#sStage').hidden = true
  $('#sLabel').textContent = full ? 'Break over' : 'Break skipped'
  showResult(`<h2 class="display">Break's over</h2><p class="muted">${esc(db.prefs.last ? label(db.prefs.last) : '')}</p>`, [['again', 'Start next session', true], ['done', 'Done']])
}
function recover() {
  const act = RECOVERY[Math.floor(Math.random() * RECOVERY.length)]
  $('#breathName').textContent = act.name
  $('#orb').hidden = !act.orb
  let i = 0
  const step = () => { if (db.active?.kind !== 'break') return; $('#breathTxt').textContent = act.steps[i++ % act.steps.length]; breathTimer = setTimeout(step, act.every) }
  step()
}

document.addEventListener('visibilitychange', () => {
  const a = db.active
  if (document.visibilityState === 'visible' && a?.deep) wake(true)
  if (!a || a.kind !== 'focus' || a.pausedAt) return
  if (document.hidden) { a.hiddenAt = Date.now(); save(); return }
  if (!a.hiddenAt) return
  const gone = Date.now() - a.hiddenAt, endAt = a.start + a.pausedTotal + a.planned * 6e4, hiddenAt = a.hiddenAt
  a.hiddenAt = null
  if (a.planned && endAt <= hiddenAt + GRACE) { a.away += Math.max(0, endAt - hiddenAt); return complete(Math.min(endAt, Date.now())) }
  a.away += gone; save()
  if (a.strict && gone > GRACE) abandon(`You left the app for ${fmt(gone / 6e4)}.`)
  else if (gone > 5000) toast(`You were away for ${Math.round(gone / 1000)}s`)
})

// ---------- world: time of day, weather and season all come from the real clock
let world = null, worldLoading = null, hintShown = false
function openWorld() {
  if (world?.lost) {
    const c = $('#worldCanvas'); c.replaceWith(c.cloneNode())
    world = worldLoading = null; $('#wLoading').hidden = false
  }
  if (world) { world.rebuild(); world.start(); renderWorldHud(); return }
  worldLoading ||= import('./world.js').then(async m => {
    world = await m.createWorld($('#worldCanvas'), { onPick: inspect, onSighting: k => { if (!db.sightings[k]) { db.sightings[k] = Date.now(); checkProgress().forEach(u => toast(u.replace('|', ': '))); save() } } })
    $('#wLoading').hidden = true
    if (cur === 'world') { world.start(); renderWorldHud() }
  }).catch(e => { console.error(e); worldLoading = null; $('#wLoading').textContent = navigator.onLine ? 'The 3D world could not load. Reload to try again.' : 'The 3D world needs an internet connection the first time it loads.' })
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && cur === 'world' && world?.lost) openWorld() })
setInterval(() => { if (cur === 'world' && world && (world.info.weather !== weatherAt() || world.info.season !== seasonOf())) { world.rebuild(); renderWorldHud() } }, 60000)
function renderWorldHud() {
  if (!world) return
  const { season, weather, dormant, events } = world.info
  const h = hours(), nxt = ITEMS.filter(x => x.unlock?.hours > h && !owned(x.key)).sort((a, b) => a.unlock.hours - b.unlock.hours)[0]
  $('#wWhen').textContent = [season, WEATHER_NAMES[weather], ...events.map(e => EVENT_NAMES[e])].join(' · ')
  $('#wLine').textContent = dormant ? 'Nothing planted for a few days, so the grove has gone a bit grey.'
    : !db.sessions.length ? 'Nothing here yet. Finish a session to plant your first tree.'
    : `${treesIn(done())} healthy tree${treesIn(done()) === 1 ? '' : 's'}, ${fmt(h * 60)} of focus`
  $('#wNext').textContent = nxt && !dormant ? `Next: ${nxt.name.toLowerCase()} at ${nxt.unlock.hours} hours` : ''
  if (!hintShown) { hintShown = true; $('#freeHint').hidden = false; setTimeout(() => { $('#freeHint').hidden = true }, 7000) }
}
const when = t => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
let petId = ''
function inspect(p) {
  const el = $('#inspect')
  if (!p) { el.hidden = true; return }
  el.hidden = false
  let body = ''
  if (p.session) {
    const s = p.session, sp = SPECIES[s.species] || SPECIES.oak, age = Math.floor((Date.now() - s.end) / DAY)
    const what = s.desc || s.topic
    body = `<div class="ins-head" style="--leafc:${hexCss(sp.leaf[1])}"><p class="eyebrow">${s.ok ? STAGES[s.stage] : s.revived ? 'Revived' : 'Dormant'} · ${rarityTag(sp.rarity)}</p><h3>${esc(sp.name)}</h3>
      <p class="muted">${esc(s.cat || 'No subject')} · tree no. ${s.id}</p></div>
      ${what ? `<p class="ins-desc">${esc(what)}</p>` : ''}
      <dl>
      <dt>Planted</dt><dd>${when(s.end)}${age ? ` <span class="muted">· ${age} day${age === 1 ? '' : 's'} ago</span>` : ' <span class="muted">· today</span>'}</dd>
      <dt>Focused</dt><dd>${fmt(s.min)}${s.ok ? '' : ` of ${fmt(s.planned)} (ended early)`} <span class="muted">· ${new Date(s.start).toLocaleTimeString([], { timeStyle: 'short' })}-${new Date(s.end).toLocaleTimeString([], { timeStyle: 'short' })}</span></dd>
      <dt>Island</dt><dd>${esc(isleName(s.isle))}</dd>
      ${[['Chapter', s.chapter], ['Task', s.task], ['Activity', s.act], ['Campaign', db.camps.find(c => c.id === s.camp)?.name], ['Tags', (s.tags || []).map(t => '#' + t).join(' ')], ['Note', s.notes]].filter(x => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}
      ${s.weather ? `<dt>Sky</dt><dd>${WEATHER_NAMES[s.weather]}${s.events?.length ? ' · ' + s.events.map(e => EVENT_NAMES[e]).join(', ') : ''}</dd>` : ''}
      <dt>Streak then</dt><dd>${s.streak ?? 0} days</dd>
      ${s.coins ? `<dt>Earned</dt><dd>${coinTxt(s.coins)}</dd>` : ''}
      ${s.away ? `<dt>Time away</dt><dd>${Math.round(s.away / 60)}m</dd>` : ''}</dl>
      <button class="btn sm" id="insEdit">Edit subject and notes</button>`
  } else if (p.npc) {
    const o = npcObjective(p.npc.key)
    body = `<p class="eyebrow">${esc(p.npc.name)}</p><p class="display-sm">“${esc(npcLine(p.npc.key))}”</p>${o ? `<p class="muted">${esc(o.text)}</p><button class="btn sm" id="npcGo">Set it up</button>` : ''}`
  } else if (p.item) {
    const x = ITEM[p.item]
    body = `<p class="eyebrow">${rarityTag(x.rarity)}</p><h3>${esc(x.name)}</h3><p class="muted">You have ${owned(x.key)}. ${x.unlock ? `Earned at ${esc(unlockText(x.unlock).toLowerCase())}.` : 'From an achievement or the shop.'}</p>`
  } else if (p.camp) body = `<p class="eyebrow">Monument</p><h3>${esc(p.camp.name)}</h3><p class="muted">${p.camp.hours} hours completed · finished ${new Date(p.camp.doneAt).toLocaleDateString()}</p>`
  else if (p.group) body = `<p class="eyebrow">Shared monument</p><h3>${esc(p.group.name)}</h3><p class="muted">Your group reached its target together.</p>`
  else if (p.keeper) body = `<p class="eyebrow">Your keeper · ${esc(keeper().nature)}</p><h3>${esc(keeper().name || keeper().title)}</h3><p class="muted">${esc(keeper().name ? keeper().title + '. ' : '')}Lives in your meadow while you work.</p><button class="btn sm" id="insKeeper">Change its look</button>`
  else if (p.pet) {
    const { key, i, doing } = p.pet, a = PERSONA[key], id = `${key}:${i}`
    body = `<p class="eyebrow">${esc(ITEM[key].name)} · ${esc(a.trait)}</p>
      <label class="pet-name">Name<input id="petName" maxlength="24" value="${esc(petName(db.prefs.petNames, key, i))}"></label>
      <p class="ins-desc">${esc(a.about)}</p>
      <dl><dt>Right now</dt><dd>${esc(doing())}</dd><dt>Likes</dt><dd>${esc(a.likes)}</dd><dt>Sleeps</dt><dd>${{ night: 'at night', day: 'through the day', nap: 'at night, with naps' }[a.sleep]}</dd></dl>`
    petId = id
  }
  else if (p.world) body = `<p class="eyebrow">Community</p><h3>The world tree</h3><p class="muted">Everyone's focus together reached this season's goal, so this tree grew in every grove.</p>`
  else if (p.hollow) { el.hidden = true; return openIsle() }
  el.innerHTML = `<button class="icon-btn close" aria-label="Close">${icon('x', 'sm')}</button>${body}`
  $('#insKeeper')?.addEventListener('click', () => { el.hidden = true; openKeeper() })
  $('#insEdit')?.addEventListener('click', () => editTree(p.session))
  $('#petName')?.addEventListener('change', e => { db.prefs.petNames = { ...db.prefs.petNames, [petId]: e.target.value.trim() || undefined }; save(); toast('Renamed') })
  $('#npcGo')?.addEventListener('click', () => { const o = npcObjective(p.npc.key); dialMin = o.mins; form.mode = 'timer'; if (o.cat) form.cat = o.cat; go('home') })
  $('.close', el).onclick = () => { el.hidden = true }
}
// what a tree stands for can be filled in or changed any time after planting; time, species and coins stay as recorded
function editTree(s) {
  const sp = SPECIES[s.species] || SPECIES.oak
  openSheet(`${sp.name}, tree no. ${s.id}`, `<form id="treeEdit" class="stack">
      <p class="muted">${fmt(s.min)} on ${when(s.end)}. Change what this tree was for whenever you like.</p>
      <label>Subject<input name="cat" list="treeCats" value="${esc(s.cat || '')}" placeholder="No subject"><datalist id="treeCats">${allCats().map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
      <label>Description<input name="desc" value="${esc(s.desc || '')}" maxlength="120" placeholder="What this session was"></label>
      <div class="grid2"><label>Chapter<input name="chapter" value="${esc(s.chapter || '')}" maxlength="120"></label><label>Task<input name="task" value="${esc(s.task || '')}" maxlength="120"></label></div>
      <label>Tags<input name="tags" value="${esc((s.tags || []).join(', '))}" placeholder="revision, lab"></label>
      <label>Note<textarea name="notes" rows="4" maxlength="2000" placeholder="What you got done">${esc(s.notes || '')}</textarea></label>
      <button class="btn primary">Save</button></form>`, body => {
    $('#treeEdit', body).onsubmit = e => {
      e.preventDefault()
      const f = new FormData(e.target), txt = k => f.get(k).trim()
      Object.assign(s, { cat: txt('cat'), desc: txt('desc'), chapter: txt('chapter'), task: txt('task'), notes: txt('notes'), tags: txt('tags').split(',').map(t => t.trim().replace(/^#/, '')).filter(Boolean).slice(0, 20), updatedAt: Date.now() })
      save(); sync().catch(() => {})
      closeSheet(); toast('Tree updated'); inspect({ session: s }); render()
    }
  })
}
async function shareShot() {
  if (!world) return
  const url = world.snapshot(), name = `grove-${dayKey(Date.now())}.png`
  if (window.Capacitor) return saveFile(name, url.split(',')[1], 'image/png').catch(e => toast(e.message))
  const file = new File([await (await fetch(url)).blob()], name, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], title: 'My grove' }).catch(() => {})
  const a = document.createElement('a'); a.download = name; a.href = url; a.click()
}
$('#wShot').innerHTML = icon('camera')
$('#wShot').onclick = () => photoMode(true)
$('#wTurn').innerHTML = icon('turn')
$('#wTurn').onclick = () => { if (!world) return; photoMode(true); sideways(true) }
// the WebView ignores screen.orientation.lock, so Android goes through the native plugin
function sideways(on) {
  const native = window.Capacitor?.Plugins?.AppBlock
  if (native) return native.orient({ landscape: on }).catch(() => {})
  if (!on) { screen.orientation?.unlock?.(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); return }
  document.documentElement.requestFullscreen?.().then(() => screen.orientation.lock('landscape')).catch(() => toast('Turn your phone sideways'))
}
// photo mode: full screen, no UI, optional other hour or sky; leaving it puts the real clock back
$('#pSky').innerHTML = `<option value="">Today's sky</option>${Object.entries(WEATHER_NAMES).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}`
function photoMode(on) {
  if (!world) return
  document.body.classList.toggle('photo-mode', on)
  $('#photoBar').hidden = !on; inspect(null)
  if (!on) { sideways(false); world.preview({}); world.cinematic(false); $('#v-world').classList.remove('cine', 'bare'); $('#pCine').setAttribute('aria-pressed', 'false'); renderWorldHud(); return }
  const n = new Date(); $('#pTime').value = n.getHours() + n.getMinutes() / 60; $('#pTimeTxt').textContent = 'now'; $('#pSky').value = ''
}
const photoPreview = () => world.preview({ hour: $('#pTimeTxt').textContent === 'now' ? undefined : +$('#pTime').value, weather: $('#pSky').value || undefined })
$('#pTime').oninput = e => { const h = +e.target.value; $('#pTimeTxt').textContent = `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`; photoPreview() }
$('#pSky').onchange = photoPreview
$('#pNow').onclick = () => { photoMode(true); world.preview({}) }
$('#pCine').onclick = e => { const on = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', on); world.cinematic(on); $('#v-world').classList.toggle('cine', on) }
$('#pHide').onclick = () => { $('#v-world').classList.add('bare'); toast('Tap the picture to bring the controls back', 2000) }
$('#worldCanvas').addEventListener('click', () => $('#v-world').classList.remove('bare'))
$('#pSnap').onclick = shareShot
$('#pClose').onclick = () => photoMode(false)
$('#wIsle').innerHTML = icon('compass')
$('#wIsle').onclick = () => openIsle()
$('#wReport').innerHTML = icon('chart')
$('#wReport').onclick = () => openReport()

// the world's report: what the trees on screen add up to, by day or by week
let rtab = 'week'
function openReport() {
  const now = Date.now(), start = rtab === 'week' ? weekStart(now) : new Date(now).setHours(0, 0, 0, 0)
  const prevStart = rtab === 'week' ? start - 7 * DAY : start - DAY
  const inRange = db.sessions.filter(s => s.end >= start), ok = inRange.filter(s => s.ok), prev = done().filter(s => s.end >= prevStart && s.end < prevStart + (now - start))
  const tot = sum(ok), prevTot = sum(prev)
  const tree = s => `<span class="tree-dot" style="background:${s.ok || s.revived ? hexCss(SPECIES[s.species]?.leaf[1] ?? 0x6c9a45) : 'var(--line)'}" title="${esc(SPECIES[s.species]?.name)}"></span>`
  const days = rtab === 'week' ? Array.from({ length: 7 }, (_, i) => { const d = start + i * DAY, list = inRange.filter(s => s.end >= d && s.end < d + DAY); return { d, list, min: sum(list.filter(s => s.ok)) } }) : []
  const best = days.length ? days.reduce((a, b) => b.min > a.min ? b : a) : null
  const healthy = treesIn(done()) + db.sessions.filter(s => !s.ok && s.revived).length, dormantN = db.sessions.filter(s => !s.ok && !s.revived).length
  const html = `<div class="seg"><button data-r="day" aria-pressed="${rtab === 'day'}">Today</button><button data-r="week" aria-pressed="${rtab === 'week'}">This week</button></div>
    <div class="hero-stat"><span class="big">${fmt(tot)}</span><span class="muted">${prevTot ? `${fmt(prevTot)} by this point ${rtab === 'week' ? 'last week' : 'yesterday'}` : 'focused'}</span></div>
    <div class="stats3"><div><b>${ok.length}</b><span>trees planted</span></div><div><b>${inRange.length - ok.length}</b><span>ended early</span></div><div><b>${rtab === 'week' ? Math.round(tot / Math.max(1, (now - start) / DAY)) + 'm' : fmt(db.prefs.target - tot > 0 ? db.prefs.target - tot : 0)}</b><span>${rtab === 'week' ? 'a day on average' : 'left to target'}</span></div></div>
    ${rtab === 'week' ? `<section class="block"><h3>Day by day</h3>${days.map(x => `<div class="day-row ${x === best && x.min ? 'best' : ''}"><span class="muted">${new Date(x.d).toLocaleDateString([], { weekday: 'short' })}</span><div class="bar"><i style="width:${x.min / Math.max(db.prefs.target, best.min) * 100}%"></i></div><span>${x.min ? fmt(x.min) : ''}</span><span class="trees">${x.list.map(tree).join('')}</span></div>`).join('')}
      ${best?.min ? `<p class="muted small">Best day: ${new Date(best.d).toLocaleDateString([], { weekday: 'long' })}, ${fmt(best.min)}.</p>` : ''}</section>`
    : `<section class="block"><h3>Sessions</h3><ul class="list">${inRange.map(s => `<li>${tree(s)}<span class="grow"><b>${esc(label(s))}</b><span class="muted small">${new Date(s.start).toLocaleTimeString([], { timeStyle: 'short' })} to ${new Date(s.end).toLocaleTimeString([], { timeStyle: 'short' })} · ${esc(SPECIES[s.species]?.name)}</span></span><span>${fmt(s.min)}</span></li>`).join('') || '<li class="muted">No sessions yet today.</li>'}</ul></section>`}
    <section class="block"><h3>Your forest</h3><div class="stats3"><div><b>${healthy}</b><span>healthy trees</span></div><div><b>${dormantN}</b><span>not growing</span></div><div><b>${fmt(hours() * 60)}</b><span>in total</span></div></div>
      <p class="muted small">Every finished session plants a healthy tree. Long sessions plant more: a new tree starts growing every hour. A session you end early leaves one that stops growing until your next finished session.</p></section>`
  if (sheetStack.at(-1)?.title === 'Report') sheetStack.pop()
  openSheet('Report', html, body => { body.onclick = e => { const r = e.target.closest('[data-r]')?.dataset.r; if (r) { rtab = r; openReport() } } })
}



// ---------- insights
let period = 'week', itab = 'overview'
const PERIODS = { day: 'Today', week: 'Week', month: 'Month', year: 'Year', all: 'All', custom: 'Custom' }
let customFrom = dayKey(Date.now() - 13 * DAY), customTo = dayKey(Date.now())
const ITABS = { overview: 'Overview', patterns: 'Patterns', history: 'History' }
const catColor = (() => { const m = {}; let i = 0; return c => m[c] ||= `var(--c${(i++ % 8) + 1})` })()
const WK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function range(p, now = Date.now()) {
  const d = new Date(now)
  if (p === 'day') { const f = new Date(now).setHours(0, 0, 0, 0); return [f, now, f - DAY, f] }
  if (p === 'week') { const f = weekStart(now); return [f, now, f - 7 * DAY, f] }
  if (p === 'month') { const f = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); return [f, now, new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), f] }
  if (p === 'year') { const f = new Date(d.getFullYear(), 0, 1).getTime(); return [f, now, new Date(d.getFullYear() - 1, 0, 1).getTime(), f] }
  if (p === 'custom') { const f = new Date(customFrom + 'T00:00').getTime(), t = Math.min(now, new Date(customTo + 'T23:59:59').getTime()), len = t - f; return [f, t, f - len, f] }
  return [0, now, 0, 0]
}
function group(list, key) { const m = {}; for (const s of list) m[key(s)] = (m[key(s)] || 0) + s.min; return m }
const card = (title, body, note = '') => `<section class="block"><h3>${title}</h3>${body}${note ? `<p class="muted small">${note}</p>` : ''}</section>`
const vbars = (rows, max, color, h = 100) => rows.map(([lbl, v, tip], i) => { const bw = 300 / rows.length, hh = v / max * (h - 10); return `<rect x="${i * bw + bw * .18}" y="${h - hh}" width="${bw * .64}" height="${hh}" rx="4" fill="${color(i)}"><title>${tip || `${lbl}: ${fmt(v)}`}</title></rect>${rows.length <= 12 || i % Math.ceil(rows.length / 8) === 0 ? `<text x="${i * bw + bw / 2}" y="${h + 12}" text-anchor="middle">${lbl}</text>` : ''}` }).join('')

function insightsOverview(ok, inP, from, to, tot, prevTot) {
  const days = Math.ceil((to - from) / DAY)
  const parts = key => { const m = {}; for (const s of ok) { const k = key(s), c = s.cat || 'No subject'; (m[k] ||= {})[c] = (m[k][c] || 0) + s.min } return m }
  const tot3 = p => Object.values(p || {}).reduce((a, b) => a + b, 0)
  let buckets
  if (period === 'day') { const g = parts(s => new Date(s.end).getHours()); buckets = Array.from({ length: 24 }, (_, h) => [h, tot3(g[h]), g[h]]) }
  else if (period !== 'all' && days <= 62 && days > 0) { const g = parts(s => dayKey(s.end)); buckets = Array.from({ length: Math.max(1, days) }, (_, i) => { const d = new Date(from + i * DAY); return [days <= 7 ? d.toLocaleDateString([], { weekday: 'short' }) : d.getDate(), tot3(g[dayKey(d)]), g[dayKey(d)]] }) }
  else { const g = parts(s => dayKey(s.end).slice(0, 7)), start = new Date(from || db.sessions[0]?.end || Date.now()); start.setDate(1); const n = Math.max(1, (new Date(to).getFullYear() - start.getFullYear()) * 12 + new Date(to).getMonth() - start.getMonth() + 1); buckets = Array.from({ length: n }, (_, i) => { const d = new Date(start.getFullYear(), start.getMonth() + i, 1), k = dayKey(d).slice(0, 7); return [d.toLocaleDateString([], { month: 'short' }), tot3(g[k]), g[k]] }) }
  const peak = Math.max(period === 'day' ? 30 : 60, ...buckets.map(b => b[1])), bw = 300 / buckets.length
  const bars = buckets.map(([lbl, m, ps], i) => {
    let y = 100
    const segs = Object.entries(ps || {}).sort((a, b) => b[1] - a[1]).map(([c, v]) => { const hh = v / peak * 90; y -= hh; return `<rect x="${i * bw + bw * .18}" y="${y}" width="${bw * .64}" height="${hh}" fill="${catColor(c)}"><title>${esc(c)}: ${fmt(v)}</title></rect>` }).join('')
    return segs + (buckets.length <= 14 || i % Math.ceil(buckets.length / 8) === 0 ? `<text x="${i * bw + bw / 2}" y="112" text-anchor="middle">${lbl}</text>` : '')
  }).join('')
  const cats = [...new Set(ok.map(s => s.cat || 'No subject'))].slice(0, 6)
  const weeks = Array.from({ length: 12 }, (_, i) => { const f = weekStart(Date.now() - (11 - i) * 7 * DAY); return [new Date(f).toLocaleDateString([], { day: 'numeric', month: 'short' }), sum(done().filter(s => s.end >= f && s.end < f + 7 * DAY))] })
  const wMax = Math.max(60, ...weeks.map(w => w[1]))
  const line = weeks.map(([, v], i) => `${i ? 'L' : 'M'}${(i / 11 * 290 + 5).toFixed(1)} ${(95 - v / wMax * 85).toFixed(1)}`).join(' ')
  const delta = period === 'all' || !prevTot ? '' : `${tot >= prevTot ? 'up' : 'down'} ${Math.abs(Math.round((tot - prevTot) / prevTot * 100))}% on ${period === 'custom' ? 'the stretch before' : 'last ' + (period === 'day' ? 'day' : period)}`
  const today = minutesOn(dayKey(Date.now()))
  return `<div class="hero-stat"><span class="big">${fmt(tot)}</span><span class="muted">${delta || 'focused'}</span></div>
    <div class="stats3"><div><b>${ok.length}</b><span>sessions</span></div><div><b>${fmt(ok.length ? tot / ok.length : 0)}</b><span>average</span></div><div><b>${inP.length ? Math.round(ok.length / inP.length * 100) + '%' : '-'}</b><span>finished</span></div></div>
    ${card('Focused time', `<svg class="chart" viewBox="0 -4 300 122" role="img" aria-label="Focused minutes, coloured by subject">${bars}<line x1="0" x2="300" y1="100" y2="100" stroke="var(--line)"/></svg><div class="legend">${cats.map(c => `<span><i style="background:${catColor(c)}"></i>${esc(c)}</span>`).join('')}</div>`)}
    ${card('Last 12 weeks', `<svg class="chart" viewBox="0 -4 300 112" role="img" aria-label="Weekly focus trend"><path d="${line} L295 95 L5 95 Z" fill="var(--sky)" opacity=".14"/><path d="${line}" fill="none" stroke="var(--sky)" stroke-width="2.5" stroke-linejoin="round"/>${weeks.map(([l, v], i) => i % 3 === 0 ? `<text x="${i / 11 * 290 + 5}" y="108" text-anchor="middle">${l}</text>` : '').join('')}</svg>`, `${fmt(weeks.at(-1)[1])} this week, ${fmt(weeks.at(-2)[1])} last week.`)}
    ${card('Today', `<div class="stats3"><div><b>${fmt(today)}</b><span>of ${fmt(db.prefs.target)}</span></div><div><b>${momentum()}%</b><span>momentum</span></div><div><b>${streak()}</b><span>day streak</span></div></div>`)}`
}

function insightsPatterns(ok, tot) {
  if (!ok.length) return '<p class="lead">Nothing to show for this period yet.</p>'
  const byCat = Object.entries(group(ok, s => s.cat || 'No subject')).sort((a, b) => b[1] - a[1])
  let acc = 0
  const C = 2 * Math.PI * 40
  const donut = byCat.map(([c, m]) => { const len = m / tot * C, seg = `<circle cx="60" cy="60" r="40" fill="none" stroke="${catColor(c)}" stroke-width="16" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-acc}"><title>${esc(c)}: ${fmt(m)}</title></circle>`; acc += len; return seg }).join('')
  const BINS = [[0, 15, '<15'], [15, 30, '15-30'], [30, 45, '30-45'], [45, 60, '45-60'], [60, 90, '60-90'], [90, 1e9, '90+']]
  const hist = BINS.map(([a, b, l]) => [l, ok.filter(s => s.min >= a && s.min < b).length])
  const PARTS = [['Morning', 5, 12], ['Afternoon', 12, 17], ['Evening', 17, 22], ['Night', 22, 29]]
  const byPart = PARTS.map(([n, a, b]) => [n, sum(ok.filter(s => { const h = new Date(s.start).getHours(); return (h < 5 ? h + 24 : h) >= a && (h < 5 ? h + 24 : h) < b }))])
  const topPart = [...byPart].sort((a, b) => b[1] - a[1])[0]
  const byWd = Array(7).fill(0)
  for (const s of ok) byWd[(new Date(s.end).getDay() + 6) % 7] += s.min
  const bestWd = byWd.indexOf(Math.max(...byWd))
  const byHour = Array(24).fill(0)
  for (const s of ok) byHour[new Date(s.start).getHours()] += s.min
  const trees = Object.entries(ok.reduce((m, s) => (m[s.species] = (m[s.species] || 0) + 1 + (s.more?.length || 0), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 4)
  return `${card('By subject', `<div class="donut-wrap"><svg class="donut" viewBox="0 0 120 120" role="img" aria-label="Share of time per subject"><circle cx="60" cy="60" r="40" fill="none" stroke="var(--heat0)" stroke-width="16"/><g transform="rotate(-90 60 60)">${donut}</g></svg>
      <ul class="legend-list">${byCat.slice(0, 5).map(([c, m]) => `<li><i style="background:${catColor(c)}"></i><span class="grow">${esc(c)}</span><span class="muted">${fmt(m)}</span></li>`).join('')}</ul></div>`)}
    ${card('Time of day', `<div class="part-row">${byPart.map(([n, m]) => `<div class="${n === topPart[0] ? 'on' : ''}"><b>${fmt(m)}</b><span>${n}</span></div>`).join('')}</div>`, `You get most done in the ${topPart[0].toLowerCase()}.`)}
    ${card('Hour by hour', `<svg class="chart" viewBox="0 -4 300 118" role="img" aria-label="Minutes by starting hour">${vbars(byHour.map((m, h) => [h % 3 ? '' : h, m, `${h}:00, ${fmt(m)}`]), Math.max(1, ...byHour), i => `hsl(${(i * 12 + 190) % 360} 55% 58%)`)}</svg>`)}
    ${card('Days of the week', `<svg class="chart" viewBox="0 -4 300 118" role="img" aria-label="Minutes per weekday">${vbars(WK.map((d, i) => [d, byWd[i]]), Math.max(1, ...byWd), i => i === bestWd ? 'var(--moss)' : 'var(--c4)')}</svg>`, `${WK[bestWd]}s are your best day.`)}
    ${card('Session length', `<svg class="chart" viewBox="0 -4 300 118" role="img" aria-label="Number of sessions by length">${vbars(hist.map(([l, n]) => [l, n, `${l} min: ${n}`]), Math.max(1, ...hist.map(h => h[1])), i => `var(--c${i + 1})`)}</svg>`, 'Minutes per finished session.')}
    ${card('Most planted', `<div class="tree-rank">${trees.map(([k, n]) => `<div>${shot('tree', k, SPECIES[k]?.name || k)}<b>${esc(SPECIES[k]?.name || k)}</b><span class="muted small">${n} tree${n === 1 ? '' : 's'}</span></div>`).join('')}</div>`)}`
}

function insightsHistory(inP) {
  const cells = [], start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 364 - (start.getDay() + 6) % 7)
  const byDay = group(done(), s => dayKey(s.end))
  for (let i = 0; i < 371; i++) {
    const d = new Date(start.getTime() + i * DAY); if (d > new Date()) break
    const m = byDay[dayKey(d)] || 0, lvl = m ? Math.min(4, Math.ceil(m / db.prefs.target * 4)) : 0
    cells.push(`<i title="${dayKey(d)}: ${fmt(m)}" style="${lvl ? `background:color-mix(in srgb, var(--moss) ${lvl * 25}%, var(--heat0))` : ''}"></i>`)
  }
  const subjects = [...new Set(done().map(s => s.cat).filter(Boolean))].map(c => [c, catStreak(c)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4)
  const intended = db.camps.filter(c => !c.doneAt).map(c => {
    const w = c.subs.reduce((a, s) => a + s.pri, 0) || 1, total = campMin(c) || 1
    return `<p class="sub">${esc(c.name)}</p>` + c.subs.map(s => `<div class="alloc"><span>${esc(s.name)}</span><span><div class="bar"><i style="width:${s.pri / w * 100}%;background:var(--lichen)"></i></div><div class="bar"><i style="width:${campMin(c, s.name) / total * 100}%"></i></div></span><span class="muted">${Math.round(campMin(c, s.name) / total * 100)}%</span></div>`).join('')
  }).join('')
  return `${card('Past year', `<div class="heat year">${cells.join('')}</div>`, 'Darker days got closer to your daily target.')}
    ${card('Streaks', `<div class="stats3"><div><b>${streak()}</b><span>days in a row</span></div><div><b>${targetStreak()}</b><span>on target</span></div><div><b>${goalStreak()}</b><span>goals met</span></div></div>${subjects.length ? `<ul class="list">${subjects.map(([c, n]) => `<li><span class="grow">${esc(c)}</span><span class="muted">${n} day${n === 1 ? '' : 's'}</span></li>`).join('')}</ul>` : ''}`, 'Missing a day resets a streak. It only knocks momentum down a bit.')}
    ${db.goals.length ? card('Goals', `<ul class="list">${db.goals.map(g => { const p = goalProgress(g); return `<li>${status(p.pct >= 1)}<span class="grow">${esc(g.name)}<div class="bar"><i style="width:${p.pct * 100}%"></i></div></span><span class="muted">${fmt(p.m)} / ${fmt(g.target)}</span></li>` }).join('')}</ul>`) : ''}
    ${allocCard()}
    ${intended ? card('Plan vs what happened', intended, 'Orange is the priority you set, green is the time you spent.') : ''}
    <section class="block" id="screenTime"></section>
    ${card('Sessions', `<ul class="list">${[...inP].reverse().slice(0, 40).map(s => `<li><span class="dot" style="background:${s.ok ? catColor(s.cat || 'No subject') : 'var(--ember)'}"></span><span class="grow"><b>${esc(label(s))}</b><span class="muted small">${new Date(s.start).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}${s.ok ? '' : ' · ended early'}</span></span><span>${fmt(s.min)}</span></li>`).join('') || '<li class="muted">Nothing in this period.</li>'}</ul>`)}`
}

function renderInsights() {
  const [from, to, pFrom, pTo] = range(period)
  const inP = db.sessions.filter(s => s.end >= from && s.end <= to), ok = inP.filter(s => s.ok)
  // compare against the same stretch of the previous period, not all of it
  const tot = sum(ok), prevTot = sum(done().filter(s => s.end >= pFrom && s.end < Math.min(pTo, pFrom + (to - from))))
  const body = itab === 'overview' ? insightsOverview(ok, inP, from, to, tot, prevTot) : itab === 'patterns' ? insightsPatterns(ok, tot) : insightsHistory(inP)
  $('#v-insights').innerHTML = `
    <header class="top"><div><p class="eyebrow">Insights</p><h1 class="display" id="h-ins">Your focus</h1></div></header>
    <div class="seg">${Object.entries(ITABS).map(([k, l]) => `<button data-t="${k}" aria-pressed="${k === itab}">${l}</button>`).join('')}</div>
    ${itab === 'history' ? '' : `<div class="seg small-seg">${Object.entries(PERIODS).map(([k, l]) => `<button data-p="${k}" aria-pressed="${k === period}">${l}</button>`).join('')}</div>`}
    ${itab !== 'history' && period === 'custom' ? `<div class="grid2 range-row"><label>From<input type="date" id="rFrom" value="${customFrom}" max="${customTo}"></label><label>To<input type="date" id="rTo" value="${customTo}" min="${customFrom}" max="${dayKey(Date.now())}"></label></div>` : ''}
    ${body}`
  fillShots($('#v-insights'))
  $('#v-insights').onchange = e => {
    if (e.target.id === 'rFrom' && e.target.value) customFrom = e.target.value
    if (e.target.id === 'rTo' && e.target.value) customTo = e.target.value
    if (customFrom > customTo) [customFrom, customTo] = [customTo, customFrom]
    if (e.target.id === 'rFrom' || e.target.id === 'rTo') renderInsights()
  }
  $('#v-insights').onclick = e => {
    if (e.target.closest('#editAlloc')) return editAlloc()
    const b = e.target.closest('button'); if (!b) return
    if (b.dataset.t) { itab = b.dataset.t; renderInsights() }
    if (b.dataset.p) { period = b.dataset.p; renderInsights() }
  }
  if (itab === 'history') screenTime(from, to, tot)
}
// what share of your time you want each subject to get, against the last 30 days
function allocCard() {
  const want = Object.entries(db.prefs.alloc || {}).filter(([, v]) => v > 0)
  const recent = done().filter(s => s.end >= Date.now() - 30 * DAY), tot = sum(recent) || 1
  const rows = want.map(([c, pct]) => { const got = Math.round(sum(recent.filter(s => (s.cat || 'No subject') === c)) / tot * 100); return `<div class="alloc"><span>${esc(c)}</span><span><div class="bar"><i style="width:${pct}%;background:var(--lichen)"></i></div><div class="bar"><i style="width:${got}%"></i></div></span><span class="muted">${got}% of ${pct}%</span></div>` }).join('')
  return card('Your targets', `${rows || '<p class="muted">Set how you want your time split across subjects, and see how the last 30 days compare.</p>'}<button class="btn sm" id="editAlloc">${want.length ? 'Change targets' : 'Set targets'}</button>`, want.length ? 'Orange is your target share, green is what the last 30 days looked like.' : '')
}
function editAlloc() {
  const a = db.prefs.alloc || {}, cats = [...new Set([...Object.keys(a), ...allCats()])]
  openSheet('Time targets', `<form id="allocForm" class="stack"><p class="lead">Roughly what share of your focus should each subject get? Leave anything at 0 to skip it.</p>
    ${cats.map(c => `<label class="alloc-in"><span>${esc(c)}</span><input type="number" min="0" max="100" step="5" name="${esc(c)}" value="${a[c] || 0}"> %</label>`).join('')}
    <p class="muted small" id="allocSum"></p><button class="btn primary">Save</button></form>`, body => {
    const f = $('#allocForm', body), total = () => $$('input', f).reduce((n, i) => n + (+i.value || 0), 0)
    const show = () => { $('#allocSum', body).textContent = `Adds up to ${total()}%${total() !== 100 ? '. It doesn\'t have to be exactly 100.' : '.'}` }
    f.oninput = show; show()
    f.onsubmit = e => { e.preventDefault(); db.prefs.alloc = Object.fromEntries($$('input', f).filter(i => +i.value > 0).map(i => [i.name, Math.min(100, +i.value)])); save(); closeSheet(); renderInsights() }
  })
}
const Usage = window.Capacitor?.Plugins?.Usage
async function screenTime(from, to, focusMin) {
  const el = $('#screenTime')
  if (!el) return
  if (Usage) {
    const { granted } = await Usage.access()
    if (!$('#screenTime')) return
    if (!granted) {
      el.innerHTML = `<h3>Phone time</h3><p class="muted">See how much of your phone time was focus. Grove needs usage access for this; it only reads how long each app was open.</p><button class="btn sm" id="usageBtn">Allow usage access</button>`
      $('#usageBtn').onclick = () => Usage.openSettings()
      return
    }
    // the history tab covers the whole year, so phone time is shown for the last 7 days
    const since = Date.now() - 7 * DAY, { apps, total } = await Usage.usage({ from: since, to: Date.now() })
    const focus = sum(done().filter(s => s.end >= since)), phone = total / 6e4
    el.innerHTML = `<h3>Phone time, last 7 days</h3>
      <div class="stats3"><div><b>${fmt(focus)}</b><span>focused</span></div><div><b>${fmt(phone)}</b><span>on your phone</span></div><div><b>${fmt(phone / 7)}</b><span>a day</span></div></div>
      <ul class="list">${apps.sort((a, b) => b.ms - a.ms).slice(0, 6).map(a => `<li><span class="grow">${esc(a.name)}</span><span class="muted">${fmt(a.ms / 6e4)}</span></li>`).join('')}</ul>`
    return
  }
  const usage = await browserUsage()
  if (!usage) { el.remove(); return }
  const sites = {}
  for (const [day, m] of Object.entries(usage)) { const t = new Date(day + 'T12:00').getTime(); if (t >= from - DAY / 2 && t <= to) for (const [d, sec] of Object.entries(m)) sites[d] = (sites[d] || 0) + sec / 60 }
  const browse = Object.values(sites).reduce((a, b) => a + b, 0)
  el.innerHTML = `<h3>Browsing</h3><p>${fmt(focusMin)} focused, ${fmt(browse)} browsing in this browser.</p>
    <ul class="list">${Object.entries(sites).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([d, m]) => `<li><span class="grow">${esc(d)}</span><span class="muted">${fmt(m)}</span></li>`).join('')}</ul>`
}

// ---------- plan: campaigns, goals, focus blocks, website blocking, groups
const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const TYPES = ['Exam', 'Course', 'Semester', 'Project', 'Skill', 'Reading', 'Certification', 'Other']
const daysLeft = c => c.date ? Math.ceil((new Date(c.date + 'T23:59') - Date.now()) / DAY) : null

function openCamp(id) {
  const c = db.camps.find(x => x.id === id), m = campMin(c), left = daysLeft(c)
  const need = left > 0 && !c.doneAt ? Math.max(0, c.hours * 60 - m) / left : 0
  const mine = done().filter(s => s.camp === c.id)
  const todayC = sum(mine.filter(s => dayKey(s.end) === dayKey(Date.now()))), weekC = sum(mine.filter(s => s.end >= weekStart()))
  openSheet(c.name, `<p class="lead">${esc(c.type)} · ${c.doneAt ? `finished ${new Date(c.doneAt).toLocaleDateString()}` : left !== null ? (left >= 0 ? `${left} days left` : 'deadline passed') : 'no deadline'}</p>
    <div class="hero-stat"><span class="big">${(m / 60).toFixed(1)} h</span><span class="muted">of ${c.hours} h${need ? `, about ${fmt(need)} a day to finish on time` : ''}</span></div>
    <div class="bar big-bar"><i style="width:${Math.min(100, m / (c.hours * 60) * 100)}%"></i></div>
    <div class="stats3" style="margin-top:24px"><div><b>${fmt(todayC)}</b><span>today, of ${fmt(c.daily)}</span></div><div><b>${fmt(weekC)}</b><span>this week, of ${fmt(c.weekly)}</span></div><div><b>${campStreak(c.id)}</b><span>day streak</span></div></div>
    ${c.subs.length ? `<section class="block"><h3>Subjects</h3><ul class="list">${c.subs.map((s, i) => `<li><span class="grow"><b>${esc(s.name)}</b> <span class="muted small">${fmt(campMin(c, s.name))}</span></span>
      <select data-i="${i}" class="pri" aria-label="Priority for ${esc(s.name)}">${['Low', 'Medium', 'High'].map((p, j) => `<option value="${j + 1}" ${s.pri === j + 1 ? 'selected' : ''}>${p}</option>`).join('')}</select>
      ${c.doneAt ? '' : `<button class="btn sm" data-sub="${esc(s.name)}">Focus</button>`}</li>`).join('')}</ul></section>` : ''}
    ${c.milestones.length ? `<section class="block"><h3>Milestones</h3><ul class="list">${c.milestones.map(ms => `<li>${status(m / 60 >= ms.hours, m / 60 < ms.hours ? m / 60 / ms.hours : null)}<span class="grow">${esc(ms.name)}</span><span class="muted">${ms.hours} h</span></li>`).join('')}</ul></section>` : ''}
    <button class="link" id="delCamp">Delete campaign</button>`, body => {
    body.onchange = e => { if (e.target.classList.contains('pri')) { c.subs[+e.target.dataset.i].pri = +e.target.value; save() } }
    body.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return
      if (b.dataset.sub) { form.camp = c.id; form.cat = b.dataset.sub; go('home') }
      if (b.id === 'delCamp' && await confirmDlg('Delete this campaign?', 'Its sessions stay in your history and your world.', 'Delete')) { db.camps = db.camps.filter(x => x.id !== c.id); save(); closeSheet(); renderPlan() }
    }
  })
}
function newCamp() {
  openSheet('New campaign', `<form id="campForm" class="stack">
      <p class="lead">Something bigger than one session: an exam, a course, a book, a project.</p>
      <label>Name<input name="name" required placeholder="Semester finals"></label>
      <div class="grid2"><label>Type<select name="type">${TYPES.map(t => `<option>${t}</option>`).join('')}</select></label><label>Hours you want to put in<input name="hours" type="number" min="1" value="50" required></label></div>
      <label>Deadline <span class="opt">optional</span><input name="date" type="date"></label>
      <label>Subjects <span class="opt">comma separated</span><input name="subs" placeholder="Maths, Physics, Chemistry"></label>
      <details class="more"><summary>More</summary>
        <div class="grid2"><label>Daily target (min)<input name="daily" type="number" min="0" value="120"></label><label>Weekly target (min)<input name="weekly" type="number" min="0" value="720"></label></div>
        <label>Milestones <span class="opt">one per line, like "Mechanics: 40"</span><textarea name="ms"></textarea></label>
      </details>
      <button class="btn primary">Create</button></form>`, body => {
    $('#campForm', body).onsubmit = e => {
      e.preventDefault()
      const f = new FormData(e.target)
      const milestones = f.get('ms').split('\n').map(l => l.split(':')).filter(p => p.length === 2 && +p[1] > 0).map(([name, h]) => ({ name: name.trim(), hours: +h }))
      db.camps.push({ id: String(Date.now()), name: f.get('name').trim(), type: f.get('type'), hours: +f.get('hours'), date: f.get('date'), daily: +f.get('daily'), weekly: +f.get('weekly'), created: Date.now(), milestones,
        subs: f.get('subs').split(',').map(s => s.trim()).filter(Boolean).map(name => ({ name, pri: 2 })) })
      save(); closeSheet(); renderPlan()
    }
  })
}
function newGoal() {
  openSheet('New goal', `<form id="goalForm" class="stack">
      <label>Goal<input name="name" required placeholder="Read 5 hours a week"></label>
      <div class="grid2"><label>Minutes<input name="target" type="number" min="5" value="300" required></label><label>Every<select name="period"><option value="day">Day</option><option value="week" selected>Week</option><option value="total">Just once</option></select></label></div>
      <div class="grid2"><label>Priority<select name="pri"><option value="1">Low</option><option value="2" selected>Medium</option><option value="3">High</option></select></label><label>Deadline <span class="opt">optional</span><input name="due" type="date"></label></div>
      <label>Only count this subject <span class="opt">optional</span><input name="cat" list="planCats"></label>
      <datalist id="planCats">${allCats().map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <p class="muted small">Goals of an hour or more pay coins when you reach them.</p>
      <button class="btn primary">Add goal</button></form>`, body => {
    $('#goalForm', body).onsubmit = e => {
      e.preventDefault()
      const f = new FormData(e.target)
      db.goals.push({ id: newId(), name: f.get('name').trim(), cat: f.get('cat').trim(), target: +f.get('target'), period: f.get('period'), pri: +f.get('pri'), due: f.get('due') })
      save(); closeSheet(); renderPlan()
    }
  })
}
function newBlock() {
  openSheet('New focus block', `<form id="blockForm" class="stack">
      <p class="lead">A time you plan to study, like 8 to 10 on weekdays. Grove reminds you 10 minutes before.</p>
      <label>Name<input name="name" required placeholder="Morning study"></label>
      <div class="grid2"><label>From<input name="from" type="time" value="08:00" required></label><label>To<input name="to" type="time" value="10:00" required></label></div>
      <fieldset><legend>Days</legend><div class="chips">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="chip"><input type="checkbox" name="d" value="${d}" ${d > 0 && d < 6 ? 'checked' : ''}>${DN[d]}</label>`).join('')}</div></fieldset>
      <label>Subject <span class="opt">optional</span><input name="cat" list="planCats2"></label><datalist id="planCats2">${allCats().map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <label>Block websites during it <span class="opt">needs the extension</span><select name="profile"><option value="">No</option>${db.profiles.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
      <button class="btn primary">Add block</button></form>`, body => {
    $('#blockForm', body).onsubmit = e => {
      e.preventDefault()
      const f = new FormData(e.target), days = f.getAll('d').map(Number)
      if (!days.length) return toast('pick at least one day')
      if (f.get('to') === f.get('from')) return toast('start and end are the same')
      db.schedules.push({ id: String(Date.now()), name: f.get('name').trim(), cat: f.get('cat').trim(), from: f.get('from'), to: f.get('to'), days, profile: f.get('profile') })
      save(); pushBlocking(); planBlocks(); closeSheet(); renderPlan()
    }
  })
}
function openSites() {
  openSheet('Website blocking', `<p class="lead">The Grove Focus Guard browser extension does the blocking. Load the <code>extension/</code> folder in Chrome or Edge as an unpacked extension. ${extConnected() ? 'It is connected.' : 'Grove can\'t see it right now.'}</p>
    ${db.profiles.map(p => `<details class="profile"><summary><b>${esc(p.name)}</b> <span class="muted small">${p.mode === 'allowlist' ? `only ${p.allow.length} sites allowed` : `${p.block.length} sites blocked`}${db.prefs.blockProfile === p.id ? ', used by default' : ''}</span></summary>
      <form class="stack profForm" data-id="${p.id}">
        <label>Name<input name="name" value="${esc(p.name)}" required></label>
        <label>Mode<select name="mode"><option value="blocklist" ${p.mode === 'blocklist' ? 'selected' : ''}>Block these sites</option><option value="allowlist" ${p.mode === 'allowlist' ? 'selected' : ''}>Allow only these sites</option></select></label>
        <label>Sites to block <span class="opt">one per line</span><textarea name="block">${esc(p.block.join('\n'))}</textarea></label>
        <label>Sites always allowed<textarea name="allow">${esc(p.allow.join('\n'))}</textarea></label>
        <div class="row"><button class="btn sm">Save</button><button type="button" class="btn sm" data-def="${p.id}">Use by default</button><button type="button" class="link" data-delp="${p.id}">Delete</button></div>
      </form></details>`).join('')}
    <button class="btn sm" id="addProfile">New list</button>`, body => {
    $$('.profForm', body).forEach(fm => fm.onsubmit = e => {
      e.preventDefault()
      const f = new FormData(fm), p = db.profiles.find(x => x.id === fm.dataset.id)
      const hosts = k => f.get(k).split(/\s+/).map(h => h.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]).filter(h => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(h))
      Object.assign(p, { name: f.get('name').trim(), mode: f.get('mode'), block: hosts('block'), allow: hosts('allow') })
      save(); pushBlocking(); toast('Saved')
    })
    body.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return
      const again = () => { sheetStack.pop(); openSites() }
      if (b.id === 'addProfile') { db.profiles.push({ id: newId(), name: 'New list', mode: 'blocklist', block: [], allow: [] }); save(); again() }
      if (b.dataset.def) { db.prefs.blockProfile = b.dataset.def; save(); again() }
      if (b.dataset.delp && await confirmDlg('Delete this list?', 'Focus blocks using it stop blocking sites.', 'Delete')) { db.profiles = db.profiles.filter(p => p.id !== b.dataset.delp); for (const s of db.schedules) if (s.profile === b.dataset.delp) s.profile = ''; save(); pushBlocking(); again() }
    }
  })
}

function renderPlan() {
  const acct = db.account
  const camps = db.camps.map(c => { const m = campMin(c), left = daysLeft(c); return `<button class="row-btn" data-camp="${c.id}"><span class="grow"><b>${esc(c.name)}</b><span class="muted small">${(m / 60).toFixed(1)} of ${c.hours} h${c.doneAt ? ', done' : left !== null && left >= 0 ? `, ${left} days left` : ''}</span><span class="bar"><i style="width:${Math.min(100, m / (c.hours * 60) * 100)}%"></i></span></span>${icon('back', 'sm flip')}</button>` }).join('')
  $('#v-plan').innerHTML = `
    <header class="top"><div><p class="eyebrow">Plan</p><h1 class="display" id="h-plan">Plan</h1></div></header>
    <section class="block"><div class="row between"><h3>Campaigns</h3><button class="btn sm" id="newCamp">New</button></div>${camps || '<p class="muted">None yet. A campaign tracks hours toward something like an exam.</p>'}</section>
    <section class="block"><div class="row between"><h3>Goals</h3><button class="btn sm" id="newGoal">New</button></div>
      ${db.goals.length ? `<ul class="list">${[...db.goals].sort((a, b) => (b.pri || 2) - (a.pri || 2) || (a.due || '9').localeCompare(b.due || '9')).map(g => { const p = goalProgress(g), left = g.due ? Math.ceil((new Date(g.due + 'T23:59') - Date.now()) / DAY) : null; return `<li>${status(p.pct >= 1, p.pct < 1 ? p.pct : null)}<span class="grow"><b>${esc(g.name)}</b>${g.pri === 3 ? ' <span class="badge on">High</span>' : g.pri === 1 ? ' <span class="badge">Low</span>' : ''}<span class="muted small"> ${fmt(p.m)} of ${fmt(g.target)} ${{ day: 'today', week: 'this week', total: 'so far' }[g.period]}${left === null ? '' : left >= 0 ? `, due in ${left} day${left === 1 ? '' : 's'}` : ', past its deadline'}</span></span><button class="link" data-delg="${g.id}">Remove</button></li>` }).join('')}</ul>` : '<p class="muted">None yet.</p>'}</section>
    <section class="block"><div class="row between"><h3>Focus blocks</h3><button class="btn sm" id="newBlock">New</button></div>
      ${db.schedules.length ? `<ul class="list">${db.schedules.map(b => `<li><span class="grow"><b>${esc(b.name)}</b><span class="muted small"> ${b.days.map(d => DN[d]).join(', ')}, ${b.from} to ${b.to}</span></span><button class="link" data-delb="${b.id}">Remove</button></li>`).join('')}</ul>` : '<p class="muted">None yet.</p>'}</section>
    <section class="block"><button class="row-btn" id="openSites"><span class="grow"><b>Website blocking</b><span class="muted small">${extConnected() ? 'Extension connected' : 'Needs the browser extension'}</span></span>${icon('back', 'sm flip')}</button></section>
    <section class="block"><h3>Study together</h3>
      ${acct ? '<div id="groups"><p class="muted">Loading…</p></div>' : '<p class="muted">Study groups need an account. Sign in from Journey, then the profile button.</p>'}</section>`
  $('#v-plan').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return
    if (b.dataset.camp) openCamp(b.dataset.camp)
    if (b.id === 'newCamp') newCamp()
    if (b.id === 'newGoal') newGoal()
    if (b.id === 'newBlock') newBlock()
    if (b.id === 'openSites') openSites()
    if (b.dataset.delb) { db.schedules = db.schedules.filter(x => x.id !== b.dataset.delb); save(); pushBlocking(); planBlocks(); renderPlan() }
    if (b.dataset.delg) { db.goals = db.goals.filter(x => x.id !== b.dataset.delg); save(); renderPlan() }
  }
  if (acct) renderGroups()
}

let groupPoll = 0, openBoard = {}, groupStops = []
async function renderGroups() {
  clearTimeout(groupPoll)
  const el = $('#groups')
  if (!el) return
  let list
  try { list = await Promise.all((await api('/groups')).map(g => api('/groups/' + g.id))) } catch (e) { el.innerHTML = `<p class="muted">Can't reach the Grove server (${esc(e.message)}). Groups need a connection; your own sessions keep working offline.</p>`; return }
  if (!el.isConnected) return
  db.account.wins = list.filter(g => g.completed_at).map(g => ({ name: g.name })); save()
  const now = Date.now()
  el.innerHTML = list.map(g => {
    const r = g.room, mine = db.active?.room === r?.id
    const roomTxt = !r ? '' : { waiting: `Group session starts in ${Math.ceil((r.start_at - now) / 1000)}s`, running: `Group session running: ${r.minutes} min, started ${new Date(r.start_at).toLocaleTimeString([], { timeStyle: 'short' })}`, finishing: 'Group session wrapping up', success: 'Everyone finished the last group session', broken: 'Someone left the last group session early' }[r.outcome]
    const canJoin = r && !mine && !db.active && (r.outcome === 'waiting' || r.outcome === 'running')
    return `<article class="group">
      <div class="row between"><div><b>${esc(g.name)}</b> <span class="muted">· code <code>${g.code}</code> · ${g.members} member${g.members === 1 ? '' : 's'}</span></div>${g.completed_at ? '<span class="badge on">Target reached</span>' : ''}</div>
      <canvas class="group-isle" data-gi="${g.id}" data-h="${g.hours}" data-t="${g.target_hours}" data-done="${g.completed_at ? 1 : ''}" aria-label="Your group's shared island, with a tree for every bit of focus"></canvas>
      <div class="bar big-bar"><i style="width:${Math.min(100, g.hours / g.target_hours * 100)}%"></i></div>
      <p class="muted">${g.hours.toFixed(1)} of ${g.target_hours} collective hours. Reaching it raises a shared monument in every member's world.</p>
      <ul class="list">${g.people.map(p => `<li><span class="grow">${esc(p.name)}</span><span class="muted">${fmt(p.week_min)} this week</span></li>`).join('')}</ul>
      ${r ? `<div class="room"><p><b>${roomTxt}</b></p><p class="muted">${r.people.map(p => `${esc(p.name)}: ${p.status}`).join(' · ')}</p>${canJoin ? `<button class="btn sm primary" data-join="${r.id}" data-start="${r.start_at}" data-min="${r.minutes}">Join</button>` : ''}</div>` : ''}
      <div class="row"><select class="roomMin" aria-label="Group session length">${[25, 45, 50, 60, 90].map(m => `<option value="${m}">${m} min</option>`).join('')}</select><button class="btn sm" data-room="${g.id}">Start a group session in 1 min</button>
        <select class="boardMetric" data-g="${g.id}" aria-label="Leaderboard metric"><option value="">Leaderboard…</option>${['consistency', 'improvement', 'time', 'sessions'].map(m => `<option ${openBoard[g.id] === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
        <button class="link" data-leave="${g.id}">Leave</button></div>
      <div class="board" id="board${g.id}"></div>
    </article>`
  }).join('') + `<form id="newGroup" class="row"><input name="name" placeholder="New group name" required aria-label="New group name"><input name="target" type="number" min="1" value="100" aria-label="Target hours" style="max-width:110px"><button class="btn sm">Create</button></form>
    <form id="joinGroup" class="row"><input name="code" placeholder="Invite code" required aria-label="Invite code"><button class="btn sm">Join</button></form>`
  $('#newGroup').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); try { await api('/groups', { method: 'POST', body: { name: f.get('name'), target_hours: +f.get('target') } }); renderGroups() } catch (x) { toast(x.message) } }
  $('#joinGroup').onsubmit = async e => { e.preventDefault(); try { await api('/groups/join', { method: 'POST', body: { code: new FormData(e.target).get('code') } }); renderGroups() } catch (x) { toast(x.message) } }
  el.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return
    try {
      if (b.dataset.room) { await api(`/groups/${b.dataset.room}/room`, { method: 'POST', body: { minutes: +b.previousElementSibling.value, delay: 60 } }); renderGroups() }
      if (b.dataset.leave && await confirmDlg('Leave this group?', 'Your sessions stop counting toward its target.', 'Leave')) { await api(`/groups/${b.dataset.leave}/leave`, { method: 'POST' }); renderGroups() }
      if (b.dataset.join) {
        const startAt = +b.dataset.start, mins = +b.dataset.min
        if (Date.now() < startAt) return toast(`Starts in ${Math.ceil((startAt - Date.now()) / 1000)}s. Join then.`)
        const left = Math.max(1, Math.round(mins - (Date.now() - startAt) / 6e4))
        await api(`/rooms/${b.dataset.join}/status`, { method: 'POST', body: { status: 'focusing' } })
        startFocus({ ...setup(false), mins: left, room: +b.dataset.join })
      }
    } catch (x) { toast(x.message) }
  }
  groupStops.forEach(f => f()); groupStops = []
  loadWorldMod().then(m => $$('.group-isle', el).forEach(c => m.modelViewer(c, m.groupIsleModel(+c.dataset.h, +c.dataset.t, !!c.dataset.done)).then(stop => groupStops.push(stop)))).catch(() => {})
  api('/global').then(gl => {
    if (!el.isConnected) return
    if (gl.reached && !db.account.globalDone) { db.account.globalDone = true; save(); world?.rebuild() }
    el.insertAdjacentHTML('afterbegin', `<article class="group"><b>Community goal: ${gl.goal_hours.toLocaleString()} hours this ${gl.season}</b><div class="bar big-bar"><i style="width:${Math.min(100, gl.hours / gl.goal_hours * 100)}%"></i></div><p class="muted">${Math.round(gl.hours).toLocaleString()} hours so far from everyone with an account. ${gl.reached ? 'Reached: the world tree now grows in every grove.' : 'When it is reached, a world tree grows in every grove.'}</p></article>`)
  }).catch(() => {})
  $$('.boardMetric', el).forEach(s => { s.onchange = () => { openBoard[s.dataset.g] = s.value; showBoard(s.dataset.g, s.value) }; if (s.value) showBoard(s.dataset.g, s.value) })
  if (cur === 'plan') groupPoll = setTimeout(renderGroups, 15000)
}
async function showBoard(gid, metric) {
  const el = $('#board' + gid)
  if (!metric) { el.innerHTML = ''; return }
  const rows = await api(`/groups/${gid}/leaderboard?metric=${metric}`).catch(() => [])
  const unit = { time: v => fmt(v), sessions: v => v, consistency: v => `${v} of 14 days`, improvement: v => `${v >= 0 ? '+' : '−'}${fmt(Math.abs(v))} vs last week` }[metric]
  el.innerHTML = `<ol class="list">${rows.map(r => `<li><span class="grow">${esc(r.name)}</span><span class="muted">${unit(r.value)}</span></li>`).join('')}</ol>`
}

// ---------- journey: achievements, shop, collection, showcase and timeline (all optional)
let jtab = 'daily', shopKind = 'tree', shopRarity = ''
const JTABS = { daily: 'Today', week: 'This week', shop: 'Shop', collection: 'Collection' }
const rewardTxt = a => `${coinTxt(achCoins(a))}${a.reward ? ` + ${esc(ITEM[a.reward.item].name)}` : ''}${Object.entries(SPECIES).filter(([, sp]) => sp.unlock?.ach === a.key).map(([, sp]) => ` + ${esc(sp.name)}`).join('')}`
const itemName = (kind, key) => kind === 'tree' ? SPECIES[key].name : kind === 'island' ? isleName(key) : ITEM[key].name

function itemDetail(kind, key) {
  const x = shopItems().find(i => i.kind === kind && i.key === key) || { kind, key, name: isleName(key), rarity: 'common', unlock: 'start', have: 1, unique: true }
  const can = !x.blocked && coins() >= x.price
  const how = x.unlock === 'start' ? 'Yours from the start.' : x.unlock ? `Unlocks for free with ${esc(unlockText(x.unlock))}.` : 'Comes from an achievement, or buy it here.'
  const d = $('#dlg')
  d.className = 'pop'
  d.innerHTML = `<div class="pop-view"><canvas id="popView" aria-label="3D view of ${esc(x.name)}"></canvas></div>
    <div class="pop-body"><div class="row tight">${rarityTag(x.rarity)}<span class="muted small">${KIND_NAMES[x.kind]}</span></div>
      <h2>${esc(x.name)}</h2><p>${esc(ABOUT[key] || '')}</p>
      <p class="muted">${how}${x.have && !x.unique ? ` You have ${x.have}.` : ''}</p>
      <div class="actions">${x.blocked ? `<span class="muted">${esc(x.blocked)}</span>` : `<button class="btn primary" id="popBuy" ${can ? '' : 'disabled'}>Buy for ${coinTxt(x.price)}</button>`}<button class="btn" id="popClose">Close</button></div></div>`
  d.showModal()
  let stop = null
  loadWorldMod().then(m => m.itemViewer($('#popView'), kind, key)).then(s => { stop = s; if (!d.open) s() }).catch(() => {})
  d.addEventListener('close', () => { stop?.(); d.className = '' }, { once: true })
  $('#popClose').onclick = () => d.close()
  $('#popBuy')?.addEventListener('click', () => {
    const err = buy(kind, key)
    if (err) return toast(err)
    chime(); toast(`${x.name} is yours`); d.close(); render(); if (sheetStack.length) showSheet()
  })
}

function journeyWeek() {
  const week = weekAchievements(), next = new Date(weekStart() + 7 * DAY)
  const earned = ACHIEVEMENTS.filter(a => db.found['a:' + a.key]).length, secretsFound = SECRETS.filter(s => db.found['s:' + s.key])
  return `<p class="lead">Ten achievements a week. Unfinished ones come back later. New set on ${next.toLocaleDateString([], { weekday: 'long' })}.</p>
    <div class="ach-grid">${week.map(a => { const ok = db.found['a:' + a.key]; return `<article class="ach r-${a.rarity} ${ok ? 'got' : ''}"><div class="row between">${rarityTag(a.rarity)}${status(ok)}</div><b>${esc(a.name)}</b><p class="muted small">${esc(a.desc)}</p><p class="small reward">${rewardTxt(a)}</p></article>` }).join('')}</div>
    <p class="muted center">${earned} of ${ACHIEVEMENTS.length} earned · ${secretsFound.length} of ${SECRETS.length} secrets found</p>`
}
function journeyDaily() {
  const day = dayKey(Date.now())
  return `<p class="lead">Three small things for today. Skip them if you like; they only add a few coins.</p>
    <div class="ach-grid">${questsFor(day).map(q => { const ok = Object.keys(db.found).some(k => k.startsWith(`q:${day}:${q.key}:`)); return `<article class="ach ${ok ? 'got' : ''}"><div class="row between"><span class="small reward">${coinTxt(q.coins)}</span>${status(ok)}</div><b>${esc(q.text)}</b></article>` }).join('')}</div>
    <p class="muted center">New ones tomorrow.</p>`
}
function journeyShop() {
  const bal = coins()
  const list = shopItems().filter(x => x.kind === shopKind && (!shopRarity || x.rarity === shopRarity))
    .sort((a, b) => !!a.blocked - !!b.blocked || RARITY[a.rarity].i - RARITY[b.rarity].i || a.price - b.price)
  return `<p class="lead">You earn one coin per focused minute. Anything you unlock through focus arrives once; extras cost coins.</p>
    <div class="seg scroll-x">${['tree', 'animal', 'structure', 'island', 'landscape'].map(k => `<button data-kind="${k}" aria-pressed="${k === shopKind}">${KIND_NAMES[k]}</button>`).join('')}</div>
    <div class="seg small-seg">${['', ...Object.keys(RARITY)].map(r => `<button data-rar="${r}" aria-pressed="${r === shopRarity}">${r ? RARITY[r].name : 'Any'}</button>`).join('')}</div>
    <div class="cards">${list.map(x => `<button class="card-pick shop-card r-${x.rarity}" data-item="${x.kind}:${x.key}">${shot(x.kind, x.key, x.name)}<b>${esc(x.name)}</b>
      <span class="small">${x.blocked ? `<span class="muted">${esc(x.blocked)}</span>` : `<span class="${bal >= x.price ? '' : 'muted'}">${coinTxt(x.price)}</span>`}</span></button>`).join('') || '<p class="muted">Nothing here.</p>'}</div>`
}
function journeyCollection() {
  const h = hours(), items = shopItems()
  const grown = k => done().filter(s => s.species === k).length
  const group = (kind, title) => {
    const list = items.filter(x => x.kind === kind).sort((a, b) => !b.have - !a.have || RARITY[a.rarity].i - RARITY[b.rarity].i)
    return `<section class="block"><h3>${title} <span class="muted small">${list.filter(x => x.have).length} of ${list.length}</span></h3><ul class="list">${list.map(x => `<li data-item="${x.kind}:${x.key}">${status(x.have > 0, x.have ? null : x.unlock?.hours ? Math.min(.99, h / x.unlock.hours) : null)}<span class="grow ${x.have ? '' : 'locked'}"><b>${esc(x.name)}</b><span class="muted small"> · ${x.have ? kind === 'tree' ? `${grown(x.key)} planted` : x.unique ? 'in your world' : `${x.have} in your world` : esc(unlockText(x.unlock))}</span></span></li>`).join('')}</ul></section>`
  }
  return `<p class="lead">Everything you can grow, and how to get it. Tap anything for a closer look.</p>${group('island', 'Islands')}${group('tree', 'Trees')}${group('animal', 'Animals')}${group('structure', 'Structures')}${group('landscape', 'Landscape')}`
}

function showcase() {
  const mine = shopItems().filter(x => x.have)
  const by = k => mine.filter(x => x.kind === k)
  openSheet('Showcase', `<p class="lead">Everything you own, ${mine.length} things in all.</p>${['tree', 'island', 'animal', 'structure', 'landscape'].filter(k => by(k).length).map(k => `<h3 class="sub">${KIND_NAMES[k]}</h3><div class="cards">${by(k).map(x => `<button class="card-pick" data-item="${x.kind}:${x.key}">${shot(x.kind, x.key, x.name)}<b>${esc(x.name)}</b><span class="muted small">${x.unique ? RARITY[x.rarity].name : `× ${x.have}`}</span></button>`).join('')}</div>`).join('')}`, body => {
    fillShots(body)
    body.onclick = e => { const it = e.target.closest('[data-item]')?.dataset.item; if (it) itemDetail(...it.split(':')) }
  })
}

function timelineEvents() {
  const ev = []
  const first = done()[0]
  if (first) ev.push([first.end, 'tree', 'First tree planted', `${SPECIES[first.species]?.name}, ${fmt(first.min)}${first.cat ? ' of ' + first.cat : ''}`])
  let run = 0
  for (const s of done()) { const before = run; run += s.min; for (const mk of [600, 1500, 3000, 6000, 15000, 30000, 60000]) if (before < mk && run >= mk) ev.push([s.end, 'timer', `${mk / 60} hours of focus`, `Passed it with ${fmt(s.min)}${s.cat ? ' of ' + s.cat : ''}`]) }
  for (const [k, t] of Object.entries(db.found)) {
    const [p, key] = k.split(':')
    if (p === 'a') { const a = ACHIEVEMENTS.find(x => x.key === key); a && ev.push([t, 'sparkle', a.name, a.desc]) }
    if (p === 's') { const a = SECRETS.find(x => x.key === key); a && ev.push([t, 'sparkle', a.name, `Secret: ${a.desc.toLowerCase()}`]) }
    if (p === 'i') ev.push([t, 'paw', `${ITEM[key]?.name} arrived`, ABOUT[key] || ''])
    if (p === 'b') ev.push([t, 'compass', `${isleName(key)} appeared`, ABOUT[key] || ''])
    if (p === 'sp') ev.push([t, 'tree', `${SPECIES[key]?.name} unlocked`, ABOUT[key] || ''])
  }
  for (const p of db.purchases) ev.push([p.at, 'coin', `Bought ${itemName(p.kind === 'item' ? ITEM[p.key]?.kind : p.kind, p.key)}`, `${p.price.toLocaleString()} coins`])
  for (const c of db.camps) { ev.push([c.created, 'calendar', `Started ${c.name}`, `${c.hours} hour target`]); if (c.doneAt) ev.push([c.doneAt, 'check', `Finished ${c.name}`, 'A monument went up in your world']) }
  for (const [k, t] of Object.entries(db.sightings)) ev.push([t, 'sparkle', `Saw: ${EVENT_NAMES[k]}`, ''])
  return ev.sort((a, b) => b[0] - a[0])
}
function openTimeline() {
  const ev = timelineEvents()
  const months = {}
  for (const e of ev) (months[new Date(e[0]).toLocaleDateString([], { month: 'long', year: 'numeric' })] ||= []).push(e)
  const monthStats = m => { const list = done().filter(s => new Date(s.end).toLocaleDateString([], { month: 'long', year: 'numeric' }) === m); return `${list.length} sessions · ${fmt(sum(list))}` }
  openSheet('Timeline', ev.length ? Object.entries(months).map(([m, list]) => `<section class="tl-month"><div class="tl-head"><h3>${m}</h3><span class="muted small">${monthStats(m)}</span></div>
      ${list.map(([t, ic, title, sub]) => `<div class="tl-item"><span class="tl-ic">${icon(ic, 'sm')}</span><div><b>${esc(title)}</b>${sub ? `<p class="muted small">${esc(sub)}</p>` : ''}<p class="tl-date">${new Date(t).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}, ${new Date(t).toLocaleTimeString([], { timeStyle: 'short' })}</p></div></div>`).join('')}</section>`).join('')
    : '<p class="lead">Nothing here yet. Your first finished session starts it.</p>')
}

function renderJourney() {
  const body = { daily: journeyDaily, week: journeyWeek, shop: journeyShop, collection: journeyCollection }[jtab]()
  const mom = momentum()
  $('#v-journey').innerHTML = `
    <header class="top"><div><p class="eyebrow">${coinTxt(coins())} coins</p><h1 class="display" id="h-jour">Journey</h1></div><button class="icon-btn" id="openProfile" aria-label="Profile and app settings">${icon('user')}</button></header>
    <div class="duo"><button class="tile-btn" id="openShowcase">${icon('tree')}<b>Showcase</b><span class="muted small">What you own</span></button><button class="tile-btn" id="openTimeline">${icon('calendar')}<b>Timeline</b><span class="muted small">How you got here</span></button>
      <button class="tile-btn" id="openKeeper">${icon('user')}<b>Keeper</b><span class="muted small">${esc(keeper().title)}</span></button><button class="tile-btn" id="openRoom">${icon('pen')}<b>Study room</b><span class="muted small">${roomState().have.length} of ${ROOM.length} things</span></button>
      <button class="tile-btn" id="openSkills">${icon('chart')}<b>Focus skills</b><span class="muted small">What your habits add up to</span></button><button class="tile-btn" id="openPuzzles">${icon('sparkle')}<b>Puzzles</b><span class="muted small">${PUZZLES.filter(puzzleOpen).length} of ${PUZZLES.length} open</span></button></div>
    <p class="muted">Momentum ${mom}% · ${streak()} day streak</p>
    <div class="seg" role="tablist">${Object.entries(JTABS).map(([k, l]) => `<button role="tab" data-j="${k}" aria-selected="${k === jtab}" aria-pressed="${k === jtab}">${l}</button>`).join('')}</div>
    ${body}`
  fillShots($('#v-journey'))
  $('#v-journey').onclick = e => {
    const b = e.target.closest('button, li[data-item]'); if (!b) return
    if (b.id === 'openProfile') return profileSettings()
    if (b.id === 'openShowcase') return showcase()
    if (b.id === 'openTimeline') return openTimeline()
    if (b.id === 'openKeeper') return openKeeper()
    if (b.id === 'openRoom') return openRoom()
    if (b.id === 'openSkills') return openSkills()
    if (b.id === 'openPuzzles') return openPuzzles()
    if (b.dataset.j) { jtab = b.dataset.j; renderJourney() }
    if (b.dataset.kind) { shopKind = b.dataset.kind; renderJourney() }
    if (b.dataset.rar != null) { shopRarity = b.dataset.rar; renderJourney() }
    if (b.dataset.item) itemDetail(...b.dataset.item.split(':'))
  }
}

// ---------- optional extras: keeper, study room, focus skills, puzzles, the Hollow Isle
let extraStop = null
const viewIn = (canvas, build) => { extraStop?.(); extraStop = null; loadWorldMod().then(m => m.modelViewer(canvas, build(m))).then(f => { if (canvas.isConnected) extraStop = f; else f() }).catch(() => {}) }
const NAMES = { form: 'Kind', nature: 'Nature', coat: 'Colour', hat: 'Hat', acc: 'Carrying', title: 'Title' }
function openKeeper() {
  const k = keeper()
  if (sheetStack.at(-1)?.title === 'Keeper') sheetStack.pop()
  openSheet('Keeper', `<div class="model-view"><canvas id="keeperView" aria-label="Your keeper"></canvas></div>
    <p class="lead center">${esc(k.title)}</p>
    <label>Name<input id="keeperName" maxlength="24" value="${esc(k.name)}" placeholder="Give your keeper a name"></label>
    ${Object.entries(KEEPER).map(([slot, opts]) => `<h3 class="sub">${NAMES[slot]}</h3><div class="chips">${opts.map(([v, label, test, need]) => { const open = test(); return `<button class="chip-btn" data-slot="${slot}" data-v="${esc(v)}" aria-pressed="${k[slot] === v}" ${open ? '' : 'disabled'} title="${open ? '' : 'Unlocks with ' + esc(need)}">${esc(label)}${open ? '' : ` <span class="muted small">· ${esc(need)}</span>`}</button>` }).join('')}</div>`).join('')}
    <p class="muted small">New pieces unlock as your focus adds up. Your keeper lives in your meadow, and its nature decides how it spends the day there.</p>`, body => {
    $('#keeperName', body).onchange = e => { db.prefs.keeper = { ...keeper(), name: e.target.value.trim() }; save() }
    viewIn($('#keeperView', body), m => m.keeperModel(k))
    body.onclick = e => {
      const b = e.target.closest('[data-slot]'); if (!b || b.disabled) return
      db.prefs.keeper = { ...keeper(), [b.dataset.slot]: b.dataset.v }; save(); world?.rebuild(); openKeeper()
    }
  })
}
function openRoom() {
  const st = roomState()
  openSheet('Study room', `<div class="model-view tall"><canvas id="roomView" aria-label="Your study room"></canvas></div>
    <p class="lead">Your room fills up on its own as you focus. Nothing to buy or arrange.</p>
    <ul class="list">${ROOM.map(r => { const ok = st.have.includes(r.key); return `<li>${status(ok)}<span class="grow ${ok ? '' : 'locked'}"><b>${esc(r.name)}</b><span class="muted small"> · ${ok ? r.key === 'shelf' ? `${st.books} books` : r.key === 'plant' ? `${st.plants} plants` : 'in your room' : esc(r.need)}</span></span></li>` }).join('')}</ul>`, body => {
    viewIn($('#roomView', body), m => m.roomModel({ ...st, keeper: keeper() }))
  })
}
function openSkills() {
  openSheet('Focus skills', `<p class="lead">These grow from what you already do. There is nothing to spend or choose: each bar is a habit, and its level shows how far it has come.</p>
    ${skills().map(br => `<section class="block"><h3>${br.name}</h3>${br.nodes.map(([n, what, val, l]) => `<div class="skill"><div class="row between"><b>${n}</b><span class="muted small">Level ${l} of 5</span></div><div class="pips" role="img" aria-label="Level ${l} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= l ? 'on' : ''}"></i>`).join('')}</div><p class="muted small">${what}: ${esc(String(val))}</p></div>`).join('')}</section>`).join('')}`)
}
function openPuzzles() {
  const h = hours()
  openSheet('Puzzles', `<p class="lead">Something for a break. They open as your focus adds up and don't affect anything else.</p>
    <div class="choices">${PUZZLES.map(p => { const open = puzzleOpen(p); return `<button class="choice" data-pz="${p.key}" ${open ? '' : 'disabled'}><span class="grow"><b>${esc(p.name)}</b><span class="muted">${open ? esc(p.desc) + (solved(p.key) ? ` Solved ${solved(p.key)} time${solved(p.key) === 1 ? '' : 's'}.` : '') : `Opens at ${p.hours} focused hours. You're at ${h.toFixed(1)}.`}</span></span></button>` }).join('')}</div>`, body => {
    body.onclick = e => { const b = e.target.closest('[data-pz]'); if (b && !b.disabled) playPuzzle(PUZZLES.find(p => p.key === b.dataset.pz)) }
  })
}
const win = key => { db.prefs.puzzles = { ...db.prefs.puzzles, [key]: solved(key) + 1 }; save(); chime(); toast('Solved') }
const shuffleBy = (n, step) => { for (let i = 0; i < n; i++) step() }
function playPuzzle(p) {
  const again = () => { sheetStack.pop(); playPuzzle(p) }
  if (p.key === 'slide') {
    let t = [1, 2, 3, 4, 5, 6, 7, 8, 0], moves = 0
    const nb = i => [i - 3, i + 3, i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1].filter(j => j >= 0 && j < 9)
    shuffleBy(120, () => { const z = t.indexOf(0), o = nb(z), j = o[Math.floor(Math.random() * o.length)];[t[z], t[j]] = [t[j], t[z]] })
    const draw = body => { $('#pz', body).innerHTML = t.map((v, i) => `<button class="tile ${v ? '' : 'blank'}" data-i="${i}" aria-label="${v || 'empty'}">${v || ''}</button>`).join(''); $('#pzInfo', body).textContent = `${moves} moves` }
    return openSheet(p.name, `<p class="muted">${esc(p.desc)}</p><div class="pz grid3" id="pz"></div><p class="muted center" id="pzInfo"></p><button class="btn sm" id="pzNew">New puzzle</button>`, body => {
      draw(body)
      body.onclick = e => {
        if (e.target.id === 'pzNew') return again()
        const i = +e.target.closest('[data-i]')?.dataset.i, z = t.indexOf(0)
        if (isNaN(i) || !nb(z).includes(i)) return
        ;[t[z], t[i]] = [t[i], t[z]]; moves++; draw(body)
        if (t.join() === '1,2,3,4,5,6,7,8,0') win(p.key)
      }
    })
  }
  if (p.key === 'lights') {
    const L = Array(25).fill(false), flip = i => [i, i - 5, i + 5, i % 5 ? i - 1 : -1, i % 5 < 4 ? i + 1 : -1].forEach(j => { if (j >= 0 && j < 25) L[j] = !L[j] })
    shuffleBy(10, () => flip(Math.floor(Math.random() * 25)))
    if (!L.some(Boolean)) flip(12)
    let moves = 0
    const draw = body => { $('#pz', body).innerHTML = L.map((on, i) => `<button class="lamp ${on ? 'on' : ''}" data-i="${i}" aria-label="Lantern ${i + 1}, ${on ? 'on' : 'off'}"></button>`).join(''); $('#pzInfo', body).textContent = `${L.filter(Boolean).length} still lit · ${moves} taps` }
    return openSheet(p.name, `<p class="muted">${esc(p.desc)}</p><div class="pz grid5" id="pz"></div><p class="muted center" id="pzInfo"></p><button class="btn sm" id="pzNew">New puzzle</button>`, body => {
      draw(body)
      body.onclick = e => {
        if (e.target.id === 'pzNew') return again()
        const i = +e.target.closest('[data-i]')?.dataset.i; if (isNaN(i)) return
        flip(i); moves++; draw(body)
        if (!L.some(Boolean)) win(p.key)
      }
    })
  }
  if (p.key === 'hanoi') {
    const N = 4, pegs = [[4, 3, 2, 1], [], []]; let held = null, moves = 0
    const draw = body => {
      $('#pz', body).innerHTML = pegs.map((pg, i) => `<button class="peg ${held === i ? 'held' : ''}" data-i="${i}" aria-label="Stack ${i + 1}: ${pg.length} stones">${pg.map(d => `<i style="width:${20 + d * 18}%"></i>`).reverse().join('')}</button>`).join('')
      $('#pzInfo', body).textContent = `${moves} moves · the best is ${2 ** N - 1}`
    }
    return openSheet(p.name, `<p class="muted">${esc(p.desc)}</p><div class="pz hanoi" id="pz"></div><p class="muted center" id="pzInfo"></p><button class="btn sm" id="pzNew">Start over</button>`, body => {
      draw(body)
      body.onclick = e => {
        if (e.target.id === 'pzNew') return again()
        const i = +e.target.closest('[data-i]')?.dataset.i; if (isNaN(i)) return
        if (held === null) { if (pegs[i].length) held = i }
        else { const d = pegs[held].at(-1); if (i !== held && (!pegs[i].length || pegs[i].at(-1) > d)) { pegs[i].push(pegs[held].pop()); moves++ } held = null }
        draw(body)
        if (pegs[2].length === N) win(p.key)
      }
    })
  }
  if (p.key === 'pattern') {
    const PICS = ['0010001110111110010000100', '0111011111111110010000100', '0101011111111110111000100', '0010000100111110010001010', '1000101010001000101010001']
    const pic = PICS[Math.floor(Math.random() * PICS.length)].split('').map(Number), fill = Array(25).fill(0)
    const runs = a => { const r = []; let n = 0; for (const v of a) { if (v) n++; else if (n) { r.push(n); n = 0 } } if (n) r.push(n); return r.length ? r.join(' ') : '0' }
    const rows = [0, 1, 2, 3, 4].map(r => runs(pic.slice(r * 5, r * 5 + 5))), cols = [0, 1, 2, 3, 4].map(c => runs([0, 1, 2, 3, 4].map(r => pic[r * 5 + c])))
    const draw = body => { $('#pz', body).innerHTML = `<span></span>${cols.map(c => `<span class="clue col">${c}</span>`).join('')}${[0, 1, 2, 3, 4].map(r => `<span class="clue">${rows[r]}</span>${[0, 1, 2, 3, 4].map(c => `<button class="cell ${fill[r * 5 + c] ? 'on' : ''}" data-i="${r * 5 + c}" aria-label="Row ${r + 1}, column ${c + 1}${fill[r * 5 + c] ? ', filled' : ''}"></button>`).join('')}`).join('')}` }
    return openSheet(p.name, `<p class="muted">${esc(p.desc)} The numbers are runs of filled squares, in order.</p><div class="pz nono" id="pz"></div><button class="btn sm" id="pzNew">Another picture</button>`, body => {
      draw(body)
      body.onclick = e => {
        if (e.target.id === 'pzNew') return again()
        const i = +e.target.closest('[data-i]')?.dataset.i; if (isNaN(i)) return
        fill[i] ^= 1; draw(body)
        if (fill.join() === pic.join()) win(p.key)
      }
    })
  }
}
// the restoration story lives in its own module and its own screen; it only reads your total hours
let isleMod = null
const openIsle = () => (isleMod ||= import('./isle.js')).then(m => m.openIsle({ hours: hours(), onClose: () => world?.rebuild() })).catch(e => toast(e.message))

// ---------- settings: focus settings live on Home, everything about you and the app lives in Journey
let musicUrl = null
const chk = (name, on, text) => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}> <span>${text}</span></label>`
function focusSettings() {
  const p = db.prefs
  openSheet('Focus settings', `<form id="fset" class="stack">
      <h3 class="sub">Targets</h3>
      <div class="grid2"><label>Daily target (min)<input name="target" type="number" min="5" value="${p.target}"></label><label>Weekly target (min)<input name="weekTarget" type="number" min="5" value="${p.weekTarget}"></label></div>
      <h3 class="sub">Breaks</h3>
      <div class="grid2"><label>Short break (min)<input name="brk" type="number" min="0" value="${p.brk}"></label><label>Long break (min)<input name="longBrk" type="number" min="0" value="${p.longBrk}"></label></div>
      <label>Long break after this many sessions<input name="every" type="number" min="1" value="${p.every}"></label>
      ${chk('auto', p.auto, 'Start breaks and the next session on their own')}
      <h3 class="sub">During a session</h3>
      ${chk('pause', p.pause, 'Allow pausing')}${chk('strict', p.strict, 'Strict: leaving Grove for 30 seconds ends the session')}${chk('deep', p.deep, 'Keep the screen on and go full screen')}
      <label>Background sound<select name="sound0">${Object.entries(SOUNDS).filter(([k]) => hasSound(k)).map(([k, s]) => `<option value="${k}" ${k === (p.sound0 || 'none') ? 'selected' : ''}>${s.name}</option>`).join('')}</select></label>
      <label>Block websites <span class="opt">needs the browser extension</span><select name="blockProfile"><option value="">Don't block</option>${db.profiles.map(x => `<option value="${x.id}" ${x.id === p.blockProfile ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <h3 class="sub">Lists</h3>
      <label>Subjects<textarea name="cats">${esc(db.cats.join(', '))}</textarea></label>
      <label>Activities<textarea name="acts">${esc(db.acts.join(', '))}</textarea></label>
      <button class="btn primary">Save</button></form>`, body => {
    $('#fset', body).onchange = e => { if (e.target.name === 'strict' && e.target.checked) e.target.form.pause.checked = false; if (e.target.name === 'pause' && e.target.checked) e.target.form.strict.checked = false }
    $('#fset', body).onsubmit = e => {
      e.preventDefault()
      const f = new FormData(e.target)
      for (const k of ['target', 'weekTarget', 'brk', 'longBrk', 'every']) p[k] = Math.max(+e.target[k].min || 0, +f.get(k) || 0)
      for (const k of ['auto', 'strict', 'deep', 'pause']) p[k] = f.get(k) === 'on'
      p.sound0 = f.get('sound0'); p.blockProfile = f.get('blockProfile')
      db.cats = f.get('cats').split(',').map(s => s.trim()).filter(Boolean)
      db.acts = f.get('acts').split(',').map(s => s.trim()).filter(Boolean)
      save(); pushBlocking(); closeSheet(); render(); toast('Saved')
    }
  })
}

const csvCell = v => `"${String(v ?? '').replace(/"/g, '""')}"`
async function saveFile(name, text, type) {
  if (window.Capacitor) {
    const { Filesystem, Share } = Capacitor.Plugins
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: 'CACHE', ...(type === 'image/png' ? {} : { encoding: 'utf8' }) })
    return Share.share({ title: name, url: uri }).catch(e => { if (!/cancel/i.test(e.message)) throw e })
  }
  const a = document.createElement('a'); a.download = name; a.href = URL.createObjectURL(new Blob([text], { type })); a.click()
}
function profileSettings() {
  const p = db.prefs, acct = db.account
  openSheet('Profile and app', `<form id="pset" class="stack">
      <h3 class="sub">Account</h3>
      ${acct ? `<p>Signed in as <b>${esc(acct.username)}</b>. ${acct.lastSync ? 'Last synced ' + new Date(acct.lastSync).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Not synced yet'}.</p>
        <div id="privacy" class="muted">Loading…</div>
        <div id="impact"></div>
        <div class="row"><button type="button" class="btn sm" id="syncNow">Sync now</button><button type="button" class="btn sm" id="signOut">Sign out</button><button type="button" class="btn sm danger" id="delAcct">Delete account</button></div>`
      : `<p class="muted">An account lets you sync between devices and join study groups. You don't need one for anything else.</p>
        ${window.Capacitor ? `<label>Server address<input id="acServer" type="url" placeholder="https://your-grove-server.example" value="${esc(p.server || '')}"></label>` : ''}
        <label>Email<input id="acEmail" type="email" autocomplete="email" inputmode="email"></label>
        <div class="grid2"><label>Username <span class="muted small">(new accounts)</span><input id="acUser" autocomplete="username"></label><label>Password<input id="acPass" type="password" autocomplete="current-password"></label></div>
        <p class="muted small">Sign in with your email or username. A new account needs all three.</p>
        <div class="row"><button type="button" class="btn sm" id="doLogin">Sign in</button><button type="button" class="btn sm" id="doRegister">Create account</button></div>`}
      <h3 class="sub">Redeem a code</h3>
      <div class="row"><input id="cheat" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Code" placeholder="Code"><button type="button" class="btn sm" id="cheatGo">Redeem</button></div>
      <h3 class="sub">Theme colour</h3>
      <div class="swatches" id="swatches">${Object.entries(THEMES).map(([k, [n, c]]) => `<button type="button" class="swatch ${(p.theme || 'grove') === k ? 'on' : ''}" data-k="${k}" style="--sw:${c}" aria-label="${n}" aria-pressed="${(p.theme || 'grove') === k}"><i></i><span>${n}</span></button>`).join('')}</div>
      ${canNotify ? `<h3 class="sub">Notifications</h3>
      ${chk('n_complete', p.notify.complete, 'When a session ends')}${chk('n_breaks', p.notify.breaks, 'When a break ends')}${chk('n_schedule', p.notify.schedule, 'Before a focus block starts')}${chk('n_weekly', p.notify.weekly, 'When you hit your weekly target')}
      ${LN || ('Notification' in window && Notification.permission !== 'granted') ? '<button type="button" class="btn sm" id="notifBtn">Allow notifications</button>' : ''}` : ''}
      <h3 class="sub">Look and sound</h3>
      <label>Text size<select name="textScale">${[[1, 'Normal'], [1.15, 'Large'], [1.3, 'Larger']].map(([v, l]) => `<option value="${v}" ${p.textScale == v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${chk('calm', p.calm, 'Reduce motion')}${chk('quotes', p.quotes, 'Show quotes during sessions')}${chk('sound', p.sound, 'Chime when a session or break ends')}${chk('haptics', p.haptics, 'Vibrate when a session ends')}
      <label>Volume<input name="volume" type="range" min="0" max="1" step=".05" value="${p.volume}"></label>
      <label>Music for breaks <span class="opt">a file on this device, until you close Grove</span><input type="file" id="musicFile" accept="audio/*"></label>
      <h3 class="sub">Your data</h3>
      <p class="muted">Everything lives on this device: ${db.sessions.length} sessions, ${fmt(hours() * 60)} of focus. Export a copy whenever you like and import it on another phone.</p>
      <div class="row"><button type="button" class="btn sm" id="expBtn">Export backup</button><button type="button" class="btn sm" id="csvBtn">Export sessions as CSV</button><button type="button" class="btn sm" id="impBtn">Import backup</button></div>
      <div class="row"><button type="button" class="btn sm" id="rebuildBtn">Recount achievements</button><button type="button" class="btn sm danger" id="wipeBtn">Delete everything</button></div>
      <button class="btn primary">Save</button></form>`, body => {
    $('#cheatGo', body).onclick = () => { const msg = redeem($('#cheat').value); $('#cheat').value = ''; toast(msg || 'That code does nothing'); if (msg) { world?.rebuild(); render() } }
    const act = async fn => { try { await fn() } catch (e) { toast(e.message) } }
    $('#swatches', body).onclick = e => {
      const b = e.target.closest('.swatch'); if (!b) return
      p.theme = b.dataset.k; save(); applyTheme(); syncBars()
      $$('.swatch', body).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b) })
    }
    $('#notifBtn', body)?.addEventListener('click', async () => {
      const on = LN ? (await LN.requestPermissions()).display === 'granted' : await Notification.requestPermission() === 'granted'
      toast(on ? 'Notifications on' : LN ? 'Turned off in Android settings for Grove' : 'Blocked in your browser settings')
    })
    $('#musicFile', body).onchange = e => { const f = e.target.files[0]; if (f) { if (musicUrl) URL.revokeObjectURL(musicUrl); musicUrl = URL.createObjectURL(f); toast('Break music set') } }
    $('#expBtn', body).onclick = () => act(() => saveFile(`grove-backup-${dayKey(Date.now())}.json`, JSON.stringify({ ...db, account: null }), 'application/json'))
    $('#csvBtn', body).onclick = () => act(() => saveFile(`grove-sessions-${dayKey(Date.now())}.csv`, [['date', 'start', 'end', 'minutes', 'finished', 'subject', 'description', 'tree', 'island', 'tags', 'note'].join(','),
      ...db.sessions.map(s => [dayKey(s.end), new Date(s.start).toLocaleTimeString(), new Date(s.end).toLocaleTimeString(), s.min, s.ok ? 'yes' : 'no', s.cat, s.desc || s.topic, SPECIES[s.species]?.name, isleName(s.isle), (s.tags || []).join(' '), s.notes].map(csvCell).join(','))].join('\n'), 'text/csv'))
    $('#impBtn', body).onclick = () => {
      const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'
      f.onchange = async () => {
        let data
        try { data = JSON.parse(await f.files[0].text()) } catch { return toast('not a valid backup file') }
        if (!Array.isArray(data.sessions)) return toast('not a Grove backup')
        if (!await confirmDlg('Replace your data?', `The backup has ${data.sessions.length} sessions. It replaces what's on this device now.`, 'Replace')) return
        // never take the server address or account from a file: a crafted backup could redirect the login token
        const keep = ['sessions', 'camps', 'goals', 'schedules', 'profiles', 'purchases', 'notes', 'breaks', 'sightings', 'cycle']
        const incoming = sanitize(Object.fromEntries(keep.filter(k => k in data).map(k => [k, data[k]])))
        Object.assign(db, incoming, { prefs: { ...db.prefs, ...(data.prefs && typeof data.prefs === 'object' ? data.prefs : {}), server: db.prefs.server } }); rebuildProgress(); location.reload()
      }
      f.click()
    }
    $('#rebuildBtn', body).onclick = () => { rebuildProgress(); toast('Achievements recounted') }
    $('#wipeBtn', body).onclick = async () => {
      if (!await confirmDlg('Delete everything on this device?', 'This deletes every session, campaign, goal and tree on this device, for good. Export first if you want a copy. Your server account stays.', 'Delete everything')) return
      localStorage.clear(); location.reload()
    }
    if (acct) {
      api('/me').then(me => {
        $('#privacy').innerHTML = `${chk('lb', me.leaderboard, 'Show me on the public leaderboard')}<label>Display name<input id="dispName" value="${esc(me.display_name)}"></label><label>Email<input id="accEmail" type="email" autocomplete="email" value="${esc(me.email || '')}" placeholder="Add one to sign in with it"></label>`
        $('#privacy').onchange = e => act(() => api('/me', { method: 'PATCH', body: e.target.id === 'dispName' ? { display_name: e.target.value } : e.target.id === 'accEmail' ? { email: e.target.value } : { leaderboard: e.target.checked } }))
      }).catch(() => { $('#privacy').textContent = "Can't reach the server." })
      api('/impact').then(im => {
        $('#impact').innerHTML = `<h3 class="sub">Real trees</h3><p>Every ${im.minutes_per_tree / 60} focused hours pledges one real tree. You have pledged <b>${im.your_pledged_trees}</b>.</p>
          <p class="muted small">${im.verified_trees ? `${im.verified_trees} trees planted so far with ${im.partners.map(esc).join(', ')}.` : 'No planting partner has confirmed trees yet, so pledges are counted but not planted.'}</p>`
      }).catch(() => {})
      $('#syncNow', body).onclick = () => act(async () => { const r = await sync(); toast(`Synced: ${r?.saved ?? 0} sent, ${r?.sessions.length ?? 0} received`) })
      $('#signOut', body).onclick = () => { signOut(); closeSheet(); toast('Signed out') }
      $('#delAcct', body).onclick = async () => { if (await confirmDlg('Delete your account?', 'This deletes your account and everything synced to the server, for good. This device keeps its data.', 'Delete account')) act(async () => { await api('/me', { method: 'DELETE' }); signOut(); closeSheet(); toast('Account deleted') }) }
    } else {
      const auth = mode => act(async () => { if ($('#acServer')) { p.server = $('#acServer').value.trim(); save() } const email = $('#acEmail').value.trim(); await signIn(mode, mode === 'login' ? email || $('#acUser').value.trim() : $('#acUser').value.trim(), $('#acPass').value, email); closeSheet(); toast('Signed in'); render() })
      $('#doLogin', body).onclick = () => auth('login')
      $('#doRegister', body).onclick = () => auth('register')
    }
    $('#pset', body).onsubmit = e => {
      e.preventDefault()
      const f = new FormData(e.target)
      for (const k of ['volume', 'textScale']) p[k] = +f.get(k)
      for (const k of ['sound', 'haptics', 'quotes', 'calm']) p[k] = f.get(k) === 'on'
      if (canNotify) for (const k of ['complete', 'breaks', 'schedule', 'weekly']) p.notify[k] = f.get('n_' + k) === 'on'
      save(); applyPrefs(); planBlocks(); closeSheet(); toast('Saved')
    }
  })
}

// ---------- boot
if (db.active) {
  const a = db.active, endAt = a.start + a.pausedTotal + a.planned * 6e4
  const endedWhileAway = a.planned && endAt <= (a.beat || a.start) + GRACE
  if (a.kind === 'focus' && a.strict && !a.pausedAt && Date.now() - (a.beat || a.start) > GRACE && !endedWhileAway) abandon('Grove was closed during a strict session.', a.beat)
  else if (a.kind === 'focus' && a.planned && Date.now() >= endAt) complete(endAt)
  else enterSession()
}
if (checkProgress().length) save()
pushBlocking(); planBlocks()
sync().then(r => r?.sessions.length && render()).catch(() => {})
go(VIEWS.some(v => v[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'home')
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !window.Capacitor) navigator.serviceWorker.register('sw.js')
