import { db, save, ensurePositions } from './store.js'

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (db.account?.token) headers.Authorization = 'Token ' + db.account.token
  // inside the Android app the page is served from the device, so the server address comes from settings
  const base = window.Capacitor ? (db.prefs.server || '').replace(/\/$/, '') : ''
  if (window.Capacitor && !base) throw new Error('add your server address first')
  // plain http sends the password and token readable to anyone on the network; only allow it on a home/LAN address
  if (base.startsWith('http://') && !/^http:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(base)) throw new Error('use https:// for a server outside your Wi-Fi')
  let r
  try { r = await fetch(base + '/api' + path, { method, headers, body: body && JSON.stringify(body) }) } catch { throw new Error(`can't reach ${base || 'the server'}`) }
  const data = r.status === 204 ? null : await r.json().catch(() => null)
  if (!r.ok) throw new Error(data?.error || data?.detail || `server said ${r.status}`)
  if (r.status !== 204 && data == null) throw new Error("that address isn't a Grove server")
  return data
}

export async function signIn(mode, login, password, email) {
  const { token, username } = await api('/auth/' + mode, { method: 'POST', body: { username: login, password, email } })
  db.account = { username, token, cursor: null, pushedAt: 0, lastSync: 0 }
  save()
  return sync()
}

export function signOut() {
  if (db.account?.token) api('/auth/logout', { method: 'POST' }).catch(() => {})
  db.account = null; save()
}

let running = null
// push everything edited since the last successful push, pull everything the server saw since our cursor
export function sync() {
  if (!db.account?.token || !navigator.onLine) return Promise.resolve(null)
  return running ||= (async () => {
    try {
      const started = Date.now()
      const pending = db.sessions.filter(s => (s.updatedAt || s.end) > db.account.pushedAt)
      const res = await api('/sync', { method: 'POST', body: { since: db.account.cursor, sessions: pending } })
      merge(res.sessions)
      Object.assign(db.account, { cursor: res.cursor, pushedAt: started, lastSync: Date.now() })
      save()
      return res
    } finally { running = null }
  })()
}

function merge(remote) {
  const mine = new Map(db.sessions.map(s => [s.uid, s]))
  let added = false
  for (const r of remote) {
    const l = mine.get(r.uid)
    if (!l) {
      const clash = db.sessions.some(s => s.pos && r.pos && Math.hypot(s.pos[0] - r.pos[0], s.pos[1] - r.pos[1]) < .8)
      db.sessions.push({ ...r, pos: clash ? null : r.pos, more: Array.isArray(r.more) ? r.more.map(t => ({ stage: t?.stage, pos: null })) : undefined, id: null })
      added = true
    } else if (r.updatedAt > (l.updatedAt || 0)) Object.assign(l, r, { id: l.id, pos: l.pos, more: l.more })
  }
  if (!added) return
  db.sessions.sort((a, b) => a.end - b.end)
  let max = Math.max(0, ...db.sessions.map(s => s.id || 0))
  for (const s of db.sessions) if (!s.id) s.id = ++max
  ensurePositions()
}

addEventListener('online', () => sync().catch(() => {}))

let extOk = false, usageWaiter = null
addEventListener('message', e => {
  if (e.source !== window || e.data?.from !== 'grove-ext') return
  if (e.data.type === 'hello') extOk = true
  if (e.data.type === 'usage') usageWaiter?.(e.data.usage)
})
const toExt = msg => postMessage({ from: 'grove-app', ...msg }, location.origin)
toExt({ type: 'ping' })

export const extConnected = () => extOk
export function pushBlocking() {
  const a = db.active
  const active = a?.kind === 'focus' && a.block ? { profile: a.block, until: a.planned ? a.start + a.pausedTotal + a.planned * 6e4 : a.start + 12 * 36e5 } : null
  toExt({ type: 'state', state: { active, profiles: db.profiles, schedules: db.schedules } })
}
export function browserUsage() {
  if (!extOk) return Promise.resolve(null)
  return new Promise(res => { usageWaiter = res; toExt({ type: 'usage' }); setTimeout(() => res(null), 1500) })
}
