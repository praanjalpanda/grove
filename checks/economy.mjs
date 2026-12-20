// node checks/economy.mjs — coins, unlocks and the shop, replayed from a fake history
import assert from 'node:assert/strict'

const store = {}
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v } }
const sessions = []
let t = Date.now() - 40 * 864e5
for (let i = 1; i <= 60; i++) { t += 16 * 36e5; sessions.push({ id: i, start: t - 60 * 6e4, end: t, min: 60, planned: 60, ok: true, cat: 'Math', species: 'oak', coins: 60 }) }
store['grove.history'] = JSON.stringify({ sessions })

const s = await import('../js/store.js')
assert.equal(s.hours(), 60)
assert.ok(s.db.found['b:forest'], 'forest opens at 15h')
assert.ok(!s.db.found['b:desert'], 'desert waits for 70h')

const before = s.coins(), benches = s.owned('bench')
assert.equal(s.buy('structure', 'bench'), '')
assert.equal(s.coins(), before - 220)
assert.equal(s.owned('bench'), benches + 1)
assert.equal(s.buy('tree', 'oak'), 'Owned')
assert.equal(s.buy('animal', 'polar'), 'Needs the tundra')
s.db.purchases.push({ kind: 'item', key: 'drain', price: s.coins(), at: 0 })
assert.equal(s.buy('animal', 'deer'), 'not enough coins')
assert.ok(s.weekAchievements().length <= 10)
console.log('economy ok')
