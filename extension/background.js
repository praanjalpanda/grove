const RULE = 1000
let state = { active: null, profiles: [], schedules: [] }
let current = null

chrome.storage.local.get('state').then(r => { if (r.state) state = r.state; apply() })

const GROVE = ['http://localhost:8765', 'http://127.0.0.1:8765']
const domains = x => Array.isArray(x) && x.every(d => typeof d === 'string' && /^[a-z0-9.-]{1,253}$/i.test(d))
const validState = st => st && typeof st === 'object' && Array.isArray(st.profiles) && Array.isArray(st.schedules)
  && st.profiles.every(p => p && typeof p.id === 'string' && ['blocklist', 'allowlist'].includes(p.mode) && domains(p.block) && domains(p.allow))
  && st.schedules.every(b => b && Array.isArray(b.days) && /^\d\d?:\d\d$/.test(b.from) && /^\d\d?:\d\d$/.test(b.to))

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // only the Grove page's own tab may change blocking or read browsing time
  if (sender.id !== chrome.runtime.id || !GROVE.includes(new URL(sender.url || sender.tab?.url || 'about:blank').origin)) return
  if (msg.type === 'state') {
    if (!validState(msg.state)) return
    state = msg.state
    chrome.storage.local.set({ state })
    apply()
  }
  if (msg.type === 'usage') {
    track().then(() => chrome.storage.local.get('usage')).then(r => reply(r.usage || {}))
    return true
  }
})

// ponytail: service workers get killed, so the minute alarm re-arms tracking; up to a minute of usage can be lost
chrome.alarms.create('tick', { periodInMinutes: 1 })
chrome.alarms.onAlarm.addListener(() => { track(); apply() })

const toMin = hm => { const [h, m] = hm.split(':'); return +h * 60 + +m }
function inBlock(b, now) {
  const m = now.getHours() * 60 + now.getMinutes(), d = now.getDay(), f = toMin(b.from), t = toMin(b.to)
  if (f < t) return b.days.includes(d) && m >= f && m < t
  return (b.days.includes(d) && m >= f) || (b.days.includes((d + 6) % 7) && m < t)
}
function activeProfile(now = new Date()) {
  const byId = id => state.profiles.find(p => p.id === id)
  if (state.active && state.active.until > Date.now()) return byId(state.active.profile)
  const block = state.schedules.find(b => b.profile && inBlock(b, now))
  return block ? byId(block.profile) : null
}

async function apply() {
  const p = activeProfile()
  const redirect = { type: 'redirect', redirect: { extensionPath: '/blocked.html' } }
  const rules = []
  if (p?.mode === 'allowlist') {
    rules.push({ id: RULE, priority: 1, action: redirect, condition: { resourceTypes: ['main_frame'] } })
    rules.push({ id: RULE + 1, priority: 2, action: { type: 'allow' }, condition: { requestDomains: ['localhost', '127.0.0.1', ...p.allow], resourceTypes: ['main_frame'] } })
  } else if (p?.block.length) {
    rules.push({ id: RULE, priority: 1, action: redirect, condition: { requestDomains: p.block, resourceTypes: ['main_frame'] } })
  }
  const old = await chrome.declarativeNetRequest.getDynamicRules()
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: old.map(r => r.id), addRules: rules })
  chrome.action?.setBadgeText({ text: p ? 'ON' : '' })
}

async function track() {
  if (current) {
    const secs = (Date.now() - current.since) / 1000
    if (secs > 0 && secs < 600) {
      const day = new Date().toLocaleDateString('en-CA')
      const { usage = {} } = await chrome.storage.local.get('usage')
      usage[day] ||= {}
      usage[day][current.domain] = (usage[day][current.domain] || 0) + secs
      for (const k of Object.keys(usage)) if (Date.now() - new Date(k) > 400 * 864e5) delete usage[k]
      await chrome.storage.local.set({ usage })
    }
  }
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
  const idle = await chrome.idle.queryState(60)
  const url = tab?.url || ''
  current = url.startsWith('http') && idle === 'active' ? { domain: new URL(url).hostname.replace(/^www\./, ''), since: Date.now() } : null
}
chrome.tabs.onActivated.addListener(track)
chrome.tabs.onUpdated.addListener((_id, change) => { if (change.url) track() })
chrome.windows.onFocusChanged.addListener(track)
chrome.idle.onStateChanged.addListener(track)
