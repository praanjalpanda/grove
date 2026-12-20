import { SPECIES, SOUNDS, TREE_GROUPS, BIOMES, BIOME_KEEP, RESERVED, ITEMS, ITEM, ACHIEVEMENTS, ACH_COINS, SECRETS, SECRET_COINS, RARITY, DEFAULT_PROFILES, stageFor, treeStages, seasonOf, weatherAt, eventsFor, priceOf, hash, questsFor } from './content.js'

export const DAY = 864e5
// focus history and purchases are authoritative; progress (achievements, unlocks) is derived and stored apart
const HISTORY = 'grove.history', PROGRESS = 'grove.progress', PROGRESS_V = 3
const HISTORY_KEYS = ['sessions', 'camps', 'goals', 'schedules', 'profiles', 'cats', 'acts', 'prefs', 'active', 'breaks', 'cycle', 'account', 'notes', 'purchases']
const PROGRESS_KEYS = ['found', 'sightings', 'seenTree', 'progressV']

const defaults = () => ({
  sessions: [], camps: [], goals: [], schedules: [], profiles: DEFAULT_PROFILES.map(p => ({ ...p })), breaks: {}, cycle: 0, active: null, account: null, notes: {}, purchases: [],
  cats: ['Study', 'Programming', 'Reading', 'Writing', 'Work', 'Exercise', 'Research', 'Creative work', 'Meditation', 'Personal project'],
  acts: ['Problem solving', 'Revision', 'Reading', 'Lecture', 'Assignment', 'Mock test', 'Research', 'Memorization', 'Deep work', 'Meeting'],
  prefs: {
    target: 120, weekTarget: 720, brk: 5, longBrk: 15, every: 4, strict: true, deep: false, pause: true, auto: false, volume: .5,
    sound: true, haptics: true, quotes: true, textScale: 1, blockProfile: 'social', last: null, dial: 25,
    notify: { complete: true, breaks: true, schedule: true, weekly: true },
  },
  found: {}, sightings: {}, seenTree: 0, progressV: 0,
})

const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch { return null } }
const uid = () => crypto.randomUUID?.() || ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c => (c ^ Math.random() * 16 >> c / 4).toString(16))

// a hand-edited or broken backup must not leave the app unable to start
const obj = x => x && typeof x === 'object' && !Array.isArray(x)
export function sanitize(d) {
  for (const k of ['sessions', 'camps', 'goals', 'schedules', 'profiles', 'purchases']) if (!Array.isArray(d[k])) d[k] = []
  d.sessions = d.sessions.filter(s => obj(s) && Number.isFinite(+s.end) && Number.isFinite(+s.start) && Number.isFinite(+s.min))
  // ids seed each tree's shape; a non-numeric one (old imports) would turn every random pick into NaN
  let top = Math.max(0, ...d.sessions.map(s => Number.isInteger(s.id) ? s.id : 0))
  for (const s of d.sessions) if (!Number.isInteger(s.id)) s.id = ++top
  d.camps = d.camps.filter(c => obj(c) && typeof c.name === 'string').map(c => ({ ...c, subs: Array.isArray(c.subs) ? c.subs : [], milestones: Array.isArray(c.milestones) ? c.milestones : [] }))
  d.goals = d.goals.filter(g => obj(g) && typeof g.name === 'string')
  d.schedules = d.schedules.filter(b => obj(b) && Array.isArray(b.days))
  d.profiles = d.profiles.filter(p => obj(p) && Array.isArray(p.block) && Array.isArray(p.allow))
  d.purchases = d.purchases.filter(obj)
  for (const k of ['notes', 'breaks', 'sightings']) if (k in d && !obj(d[k])) d[k] = {}
  return d
}

function load() {
  const d = defaults()
  const hist = read(HISTORY) || read('grove.v2')
  if (hist) for (const k of HISTORY_KEYS) if (hist[k] != null) d[k] = k === 'prefs' ? { ...d.prefs, ...hist.prefs, notify: { ...d.prefs.notify, ...hist.prefs?.notify } } : hist[k]
  const prog = read(PROGRESS)
  if (prog) for (const k of PROGRESS_KEYS) if (prog[k] != null) d[k] = prog[k]
  sanitize(d)
  for (const s of d.sessions) {
    s.uid ||= uid(); s.updatedAt ||= s.end; s.planned ??= s.ok ? s.min : 0; s.stage ??= stageFor(s.min); s.species ||= 'oak'
    if (s.coins == null) { s.coins = s.ok ? Math.round((s.xp ?? s.min * 10) / 10) : 0; delete s.xp }
  }
  for (const c of d.camps) { c.type ||= 'Exam'; c.milestones ||= []; c.subs = c.subs.map(x => typeof x === 'string' ? { name: x, pri: 2 } : x) }
  return { db: d, needsRebuild: d.progressV !== PROGRESS_V }
}

const loaded = load()
export const db = loaded.db
const pick = keys => Object.fromEntries(keys.map(k => [k, db[k]]))
export const save = () => {
  localStorage.setItem(HISTORY, JSON.stringify(pick(HISTORY_KEYS)))
  localStorage.setItem(PROGRESS, JSON.stringify(pick(PROGRESS_KEYS)))
}

export const dayKey = t => new Date(t).toLocaleDateString('en-CA')
export const fmt = m => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ' ' + m % 60 + 'm' : ''}` : `${m}m` }
export const done = () => db.sessions.filter(s => s.ok)
export const sum = list => list.reduce((a, s) => a + s.min, 0)
export const since = ms => done().filter(s => s.end > Date.now() - ms)
export const minutesOn = day => sum(done().filter(s => dayKey(s.end) === day))
export const hours = () => sum(done()) / 60
export const campMin = (c, cat, topic) => sum(done().filter(s => s.camp === c.id && (!cat || s.cat === cat) && (!topic || s.topic === topic)))

export function weekStart(t = Date.now()) {
  const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7)
  return d.getTime()
}
const dayStart = t => new Date(t).setHours(0, 0, 0, 0)

// recency-weighted daily score (target reached, sessions finished) plus this week's pace; one missed day costs ~15%
export function momentum(at = Date.now()) {
  let score = 0, max = 0
  for (let i = 0; i < 14; i++) {
    const day = dayKey(at - i * DAY), w = .85 ** i
    const all = db.sessions.filter(s => s.end <= at && dayKey(s.end) === day), ok = all.filter(s => s.ok)
    const target = Math.min(sum(ok) / db.prefs.target, 1), completion = all.length ? ok.length / all.length : 0
    score += w * (target * .8 + completion * .2 * Math.min(1, target * 2))
    max += w
  }
  const ws = weekStart(at), elapsed = Math.min(7, (at - ws) / DAY + 1) / 7
  const pace = Math.min(1, sum(done().filter(s => s.end >= ws && s.end <= at)) / (db.prefs.weekTarget * elapsed))
  return Math.round((score / max * .85 + pace * .15) * 100)
}

function run(pred, at = Date.now()) {
  let n = 0
  for (let i = pred(dayKey(at)) ? 0 : 1; pred(dayKey(at - i * DAY)); i++) n++
  return n
}
const onDay = (d, f) => done().some(s => dayKey(s.end) === d && f(s))
export const streak = (at = Date.now()) => run(d => done().some(s => s.end <= at && dayKey(s.end) === d), at)
export const targetStreak = () => run(d => minutesOn(d) >= db.prefs.target)
export const catStreak = cat => run(d => onDay(d, s => s.cat === cat))
export const campStreak = id => run(d => onDay(d, s => s.camp === id))
export const goalStreak = () => {
  const daily = db.goals.filter(g => g.period === 'day')
  return run(d => daily.length ? daily.every(g => goalProgress(g, new Date(d + 'T23:59:59').getTime()).pct >= 1) : minutesOn(d) >= db.prefs.target)
}

export function goalProgress(g, at = Date.now()) {
  const from = g.period === 'day' ? dayStart(at) : g.period === 'week' ? weekStart(at) : 0
  const m = sum(done().filter(s => s.end >= from && s.end <= at && (s.goal === g.id || (g.cat && s.cat === g.cat))))
  return { m, pct: Math.min(1, m / g.target) }
}

export const hasSound = k => hours() >= SOUNDS[k].hours

export function topSubject() {
  const c = db.camps.find(c => !c.doneAt && c.subs.length)
  if (!c) return null
  return [...c.subs].sort((a, b) => b.pri - a.pri || campMin(c, a.name) - campMin(c, b.name))[0].name
}

export function ctx(at = Date.now()) {
  const all = db.sessions.filter(s => s.end <= at), d = all.filter(s => s.ok), day = dayKey(at), month = day.slice(0, 7), ws = weekStart(at)
  const monthDone = d.filter(s => dayKey(s.end).startsWith(month)), weekDone = d.filter(s => s.end >= ws)
  const catDays = {}, catMin = {}, perDay = {}
  for (const s of d) {
    const k = dayKey(s.end)
    if (s.cat) (catDays[s.cat] ||= new Set()).add(k)
    catMin[s.cat || 'Other'] = (catMin[s.cat || 'Other'] || 0) + s.min
    const p = perDay[k] ||= { n: 0, min: 0 }
    p.n++; p.min += s.min
  }
  const weekDays = new Set(weekDone.map(s => new Date(s.end).getDay()))
  const seasonMin = {}
  for (const s of d) { const k = seasonOf(new Date(s.end)); seasonMin[k] = (seasonMin[k] || 0) + s.min }
  return {
    all, done: d, day, month, today: d.filter(s => dayKey(s.end) === day), todayAll: all.filter(s => dayKey(s.end) === day), target: db.prefs.target, seasonMin, week: sum(d.filter(s => s.end > at - 7 * DAY)), hours: sum(d) / 60, streak: streak(at), catDays, catMin, camps: db.camps, sightings: db.sightings,
    days: Object.keys(perDay).length, maxDay: Math.max(0, ...Object.values(perDay).map(p => p.n)), targetDays: Object.values(perDay).filter(p => p.min >= db.prefs.target).length,
    breaks: Object.values(db.breaks).reduce((a, b) => a + b, 0), mom: momentum(at), secrets: SECRETS.filter(x => db.found['s:' + x.key]).length,
    weekCtx: { done: weekDone, min: sum(weekDone), days: weekDays.size, key: dayKey(ws), sat: weekDays.has(6), sun: weekDays.has(0) },
    monthCtx: { done: monthDone, min: sum(monthDone), days: new Set(monthDone.map(s => dayKey(s.end))).size },
  }
}

export function meets(u, c) {
  if (!u) return false
  if (u === 'start') return true
  if (u.season) return (c.seasonMin[u.season] || 0) / 60 >= u.hours
  return (u.hours != null && c.hours >= u.hours) || (u.days != null && c.days >= u.days) || (u.streak != null && c.streak >= u.streak)
    || (u.mom != null && c.mom >= u.mom) || (u.secrets != null && c.secrets >= u.secrets) || (u.ach != null && !!db.found['a:' + u.ach])
}

// four from the easiest tiers left, six drawn by the week's seed; earned before this week means it's retired
export function weekAchievements(at = Date.now()) {
  const ws = weekStart(at), seed = dayKey(ws)
  const pool = ACHIEVEMENTS.filter(a => !(db.found['a:' + a.key] < ws)).sort((a, b) => hash(seed + a.key) - hash(seed + b.key))
  const easy = [...pool].sort((a, b) => RARITY[a.rarity].i - RARITY[b.rarity].i).slice(0, 4)
  return [...easy, ...pool.filter(a => !easy.includes(a)).slice(0, 6)].sort((a, b) => RARITY[a.rarity].i - RARITY[b.rarity].i)
}
export const achCoins = a => ACH_COINS[RARITY[a.rarity].i]

const bought = (kind, key) => db.purchases.filter(p => p.kind === kind && p.key === key).length
export const treeOpen = k => SPECIES[k]?.unlock === 'start' || !!db.found['sp:' + k] || bought('tree', k) > 0
// an island that already holds trees stays open even if the thresholds moved after they were planted
export const landOpen = k => k === 'meadow' || !!db.found['b:' + k] || bought('island', k) > 0 || db.sessions.some(s => s.isle === k)
export function owned(key) {
  return (db.found['i:' + key] ? 1 : 0) + ACHIEVEMENTS.filter(a => a.reward?.item === key && db.found['a:' + a.key]).length + bought('item', key)
}

export function coins() {
  let n = done().reduce((a, s) => a + (s.coins || 0), 0)
  for (const a of ACHIEVEMENTS) if (db.found['a:' + a.key]) n += achCoins(a)
  for (const x of SECRETS) if (db.found['s:' + x.key]) n += SECRET_COINS
  for (const k of Object.keys(db.found)) if (k.startsWith('g:') || k.startsWith('q:')) n += +k.split(':').at(-1) || 0
  return n - db.purchases.reduce((a, p) => a + p.price, 0)
}

// everything the shop can sell; trees, islands and landscape are one-off, structures and animals stack
export function shopItems() {
  const list = [
    ...Object.entries(SPECIES).map(([key, sp]) => ({ kind: 'tree', key, name: sp.name, rarity: sp.rarity, unlock: sp.unlock, have: treeOpen(key) ? 1 : 0, unique: true })),
    ...BIOMES.filter(b => b.key !== 'meadow').map(b => ({ kind: 'island', key: b.key, name: b.name, rarity: b.rarity, unlock: b.unlock, have: landOpen(b.key) ? 1 : 0, unique: true })),
    ...ITEMS.map(x => ({ kind: x.kind, key: x.key, name: x.name, rarity: x.rarity, unlock: x.unlock, have: owned(x.key), unique: x.kind === 'landscape', biome: x.biome, needs: x.needs })),
  ]
  for (const x of list) {
    x.price = priceOf(x.kind, x.rarity)
    x.blocked = x.unique && x.have ? 'Owned' : x.biome && !landOpen(x.biome) ? `Needs the ${BIOMES.find(b => b.key === x.biome).name.toLowerCase()}` : x.needs && !owned(x.needs) ? `Needs the ${ITEM[x.needs].name.toLowerCase()}` : ''
  }
  return list
}
export function buy(kind, key) {
  const x = shopItems().find(i => i.kind === kind && i.key === key)
  if (!x || x.blocked) return x?.blocked || 'not for sale'
  if (coins() < x.price) return 'not enough coins'
  db.purchases.push({ kind: kind === 'tree' || kind === 'island' ? kind : 'item', key, price: x.price, at: Date.now() })
  save()
  return ''
}

// cheat codes: coins ride on the g: keys that coins() already counts and progress recounts keep
export function redeem(code) {
  const c = String(code).trim().toUpperCase()
  const pay = { GROVEGOLD: 1000, DEEPROOTS: 10000, MOTHERLODE: 100000 }[c]
  if (pay) { db.found[`g:cheat:${Date.now()}-${Object.keys(db.found).length}:${pay}`] = Date.now(); save(); return `+${pay.toLocaleString()} coins` }
  const kind = { EVERYSEED: 'tree', WIDEWORLD: 'island' }[c]
  if (!kind) return ''
  const fresh = shopItems().filter(x => x.kind === kind && !x.have)
  for (const x of fresh) db.purchases.push({ kind, key: x.key, price: 0, at: Date.now() })
  save()
  return fresh.length ? `${fresh.length} ${kind === 'tree' ? 'tree species' : 'islands'} unlocked` : `You already have every ${kind === 'tree' ? 'tree' : 'island'}`
}

export function checkProgress(at = Date.now(), { dated = true } = {}) {
  const c = ctx(at), out = []
  const grant = (key, label) => {
    if (db.found[key]) return false
    db.found[key] = at
    out.push(label)
    return true
  }
  for (const a of weekAchievements(at)) if (a.test(c)) grant('a:' + a.key, `Achievement: ${a.name} · +${achCoins(a)} coins${a.reward ? ` · ${ITEM[a.reward.item].name}` : ''}`)
  for (const x of SECRETS) if (x.test(c)) grant('s:' + x.key, `Secret discovery|${x.desc}`)
  c.secrets = SECRETS.filter(x => db.found['s:' + x.key]).length
  for (const [k, sp] of Object.entries(SPECIES)) if (sp.unlock !== 'start' && meets(sp.unlock, c)) grant('sp:' + k, `New tree: ${sp.name}`)
  for (const b of BIOMES) if (b.unlock !== 'start' && meets(b.unlock, c)) grant('b:' + b.key, `A new island appeared: ${b.name}`)
  for (const x of ITEMS) if (meets(x.unlock, c) && (!x.biome || landOpen(x.biome)) && (!x.needs || owned(x.needs))) grant('i:' + x.key, `New in your world: ${x.name}`)
  if (dated) for (const g of db.goals) if (g.target >= 60 && goalProgress(g, at).pct >= 1) {
    const pk = g.period === 'day' ? c.day : g.period === 'week' ? c.weekCtx.key : 'all', pay = Math.round(g.target / 10)
    if (!Object.keys(db.found).some(k => k.startsWith(`g:${g.id}:${pk}:`))) grant(`g:${g.id}:${pk}:${pay}`, `Goal reached: ${g.name} · +${pay} coins`)
  }
  for (const q of questsFor(c.day)) if (q.test(c)) grant(`q:${c.day}:${q.key}:${q.coins}`, `Daily: ${q.text} · +${q.coins} coins`)
  for (const cp of db.camps) if (!cp.doneAt && campMin(cp) >= cp.hours * 60) {
    cp.doneAt = at
    out.push(`Campaign complete: ${cp.name}. A monument now stands in your world.`)
  }
  return out
}

// ponytail: replays history prefix by prefix, O(n²); fine for thousands of sessions, add checkpoints beyond that
export function rebuildProgress() {
  db.found = Object.fromEntries(Object.entries(db.found).filter(([k]) => k.startsWith('g:')))
  const all = db.sessions
  db.sessions = []
  for (const s of all) { db.sessions.push(s); checkProgress(s.end, { dated: false }) }
  db.sessions = all
  db.seenTree = all.at(-1)?.id || 0
  db.progressV = PROGRESS_V
  save()
}
if (loaded.needsRebuild) rebuildProgress()

export const isleFor = species => {
  const b = TREE_GROUPS[SPECIES[species]?.group]?.biome || 'meadow'
  return landOpen(b) ? b : 'meadow'
}

function nextSpot(isle = 'meadow') {
  const taken = db.sessions.filter(s => s.pos && (s.isle || 'meadow') === isle).flatMap(s => [s.pos, ...(s.more || []).map(t => t.pos).filter(Boolean)])
  const keep = isle === 'meadow' ? Object.values(RESERVED) : BIOME_KEEP[isle] || []
  for (let k = taken.length; ; k++) {
    const r = .95 * Math.sqrt(k) + 1.2, a = k * 2.39996
    const x = r * Math.cos(a), z = r * Math.sin(a)
    if (keep.some(([rx, rz, rr]) => Math.hypot(x - rx, z - rz) < rr)) continue
    if (taken.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < .8)) continue
    return [+x.toFixed(2), +z.toFixed(2)]
  }
}

export function ensurePositions() {
  let changed = false
  for (const s of db.sessions) {
    if (!s.pos) { s.pos = nextSpot(s.isle || 'meadow'); changed = true }
    for (const t of s.more || []) if (!t.pos) { t.pos = nextSpot(s.isle || 'meadow'); changed = true }
  }
  if (changed) save()
}

export function addSession(a, ok, end = Date.now()) {
  const min = a.planned && ok ? a.planned : (end - a.start - a.pausedTotal) / 6e4
  const mom = momentum()
  const stages = ok ? treeStages(min, mom) : [Math.max(1, stageFor(min) - 1)], stage = stages[0]
  const isle = a.isle && landOpen(a.isle) ? a.isle : isleFor(a.species)
  const s = {
    uid: uid(), id: Math.max(0, ...db.sessions.map(x => x.id)) + 1, start: a.start, end, updatedAt: Date.now(), min: +min.toFixed(1), planned: a.planned, ok,
    cat: a.cat, desc: a.desc, task: a.task, chapter: a.chapter, tags: a.tags, act: a.act, camp: a.camp, goal: a.goal, species: a.species, stage,
    away: Math.round(a.away / 1000), streak: streak(), coins: ok ? Math.floor(min * (mom >= 70 ? 1.2 : 1)) : 0, isle, pos: nextSpot(isle),
    weather: weatherAt(end), events: eventsFor(new Date(end)),
  }
  let revived = null
  if (ok) {
    revived = [...db.sessions].reverse().find(x => !x.ok && !x.revived)
    if (revived) { revived.revived = true; revived.updatedAt = Date.now() }
  }
  db.sessions.push(s)
  if (stages.length > 1) { s.more = []; for (const st of stages.slice(1)) s.more.push({ stage: st, pos: nextSpot(isle) }) }
  const unlocks = checkProgress()
  save()
  return { s, unlocks, revived, prevMom: mom, mom: momentum() }
}

export function npcLine(key) {
  const c = ctx(), trees = c.done.length, h = c.hours
  const next = ITEMS.filter(x => x.kind === 'landscape').find(f => f.unlock.hours > h)
  const topCat = Object.entries(c.catMin).sort((a, b) => b[1] - a[1])[0]
  const idle = c.done.length ? (Date.now() - c.done.at(-1).end) / DAY : 0
  const lines = {
    botanist: trees ? [`${trees} trees now. One for each session you finished.`, `The ${seasonOf()} light suits the grove.`, momentum() >= 60 ? 'You\'ve been out here a lot lately. The saplings like it.' : 'Saplings could use a session today.'] : ['Plant your first tree by finishing one session.'],
    ranger: [idle > 3 ? 'Oh, you\'re back. Good.' : `The forest has grown a lot since you started: ${fmt(h * 60)} of focus.`, 'Saw deer tracks near the pond this morning.'],
    scholar: [`You've spent ${fmt(c.week)} focused this week.`, topCat ? `Most of your time goes to ${topCat[0]}. Is that where you want it?` : 'The hall is quiet. Good for thinking.'],
    architect: [next ? `Next I'm building the ${next.name.toLowerCase()}, at ${next.unlock.hours} hours. You're at ${h.toFixed(1)}.` : 'I\'ve built everything I had plans for.', 'The study hall roof leaks a bit. Don\'t tell anyone.'],
    astronomer: ['If it\'s clear tonight, look up.', `${Object.keys(db.sightings).length} sky events recorded in your log.`],
  }[key]
  return lines[Math.floor(Date.now() / 36e5) % lines.length]
}

export function npcObjective(key) {
  const c = ctx(), top = Object.entries(c.catMin).filter(([k]) => k !== 'Other').sort((a, b) => a[1] - b[1])[0]?.[0]
  return {
    scholar: top && { text: `Try one 45-minute session on ${top} today.`, cat: top, mins: 45 },
    botanist: { text: 'A 30-minute session grows a young tree.', mins: 30 },
    ranger: { text: 'Do 15 minutes. That\'s enough to get going again.', mins: 15 },
    architect: { text: 'An hour of focus and I can keep building.', mins: 60 },
    astronomer: { text: 'A calm 25-minute session before bed.', mins: 25 },
  }[key] || null
}

export const newId = uid
