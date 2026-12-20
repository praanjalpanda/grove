// optional side content: keeper avatar, study room, focus skills, puzzles. Everything here is read from focus
// history; nothing here feeds back into it.
import { db, done, sum, hours, momentum, dayKey, DAY } from './store.js'

const h = u => hours() >= u
const bestStreak = () => {
  const days = [...new Set(done().map(s => dayKey(s.end)))].sort()
  let best = 0, run = 0, prev = null
  for (const d of days) { run = prev && (new Date(d) - new Date(prev)) / DAY === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d }
  return best
}

// [key, label, unlock test, what the unlock says]
export const KEEPER = {
  form: [['sprout', 'Sproutling', () => true, ''], ['bunny', 'Bunny', () => true, ''], ['cat', 'Cat', () => true, ''], ['bear', 'Bear cub', () => h(5), '5 focused hours'],
    ['fox', 'Fox', () => h(20), '20 focused hours'], ['owl', 'Owl', () => h(50), '50 focused hours']],
  nature: [['calm', 'Calm', () => true, ''], ['curious', 'Curious', () => true, ''], ['playful', 'Playful', () => true, ''], ['sleepy', 'Sleepy', () => true, ''], ['brave', 'Brave', () => true, '']],
  coat: [['moss', 'Moss green', () => true, ''], ['sky', 'Sky blue', () => true, ''], ['clay', 'Clay red', () => true, ''],
    ['sun', 'Sunflower', () => h(10), '10 focused hours'], ['dusk', 'Dusk purple', () => h(30), '30 focused hours'], ['night', 'Midnight', () => h(75), '75 focused hours'], ['gold', 'Gold thread', () => h(200), '200 focused hours']],
  hat: [['none', 'No hat', () => true, ''], ['cap', 'Cap', () => true, ''], ['beanie', 'Beanie', () => h(8), '8 focused hours'], ['straw', 'Straw hat', () => h(25), '25 focused hours'],
    ['explorer', 'Explorer hat', () => h(60), '60 focused hours'], ['leaves', 'Leaf crown', () => h(150), '150 focused hours']],
  acc: [['none', 'Nothing', () => true, ''], ['scarf', 'Scarf', () => new Set(done().map(s => dayKey(s.end))).size >= 5, 'focus on 5 different days'],
    ['glasses', 'Reading glasses', () => h(15), '15 focused hours'], ['backpack', 'Backpack', () => done().length >= 25, '25 finished sessions'], ['lantern', 'Hand lantern', () => bestStreak() >= 7, 'a 7-day streak']],
  title: [['Seedling', 'Seedling', () => true, ''], ['Gardener', 'Gardener', () => h(10), '10 focused hours'], ['Ranger', 'Ranger', () => h(50), '50 focused hours'],
    ['Scholar', 'Scholar', () => h(100), '100 focused hours'], ['Keeper of the Grove', 'Keeper of the Grove', () => h(250), '250 focused hours'], ['Sage', 'Sage', () => h(500), '500 focused hours']],
}
export const COAT_HEX = { moss: 0x4f8a5a, sky: 0x4a86c8, clay: 0xb85a42, sun: 0xe0b030, dusk: 0x7a5ab8, night: 0x2a3550, gold: 0xc8a040 }
export const keeper = () => ({ form: 'sprout', nature: 'calm', coat: 'moss', hat: 'cap', acc: 'none', title: 'Seedling', name: '', ...db.prefs.keeper })

// the study room fills up on its own as focus adds up
const R = (key, name, test, need) => ({ key, name, test, need })
export const ROOM = [
  R('desk', 'Desk and chair', () => true, 'from the start'),
  R('lamp', 'Desk lamp', () => done().length >= 3, '3 finished sessions'),
  R('bed', 'Bed', () => h(2), '2 focused hours'),
  R('shelf', 'Bookshelf', () => h(5), '5 focused hours, with a book for every 5 hours after'),
  R('plant', 'Potted plants', () => h(10), '10 focused hours, one more for every 20 after'),
  R('rug', 'Rug', () => new Set(done().map(s => dayKey(s.end))).size >= 7, 'focus on 7 different days'),
  R('poster', 'Posters', () => db.camps.length > 0, 'start a campaign'),
  R('computer', 'Computer', () => done().some(s => /program|code|cod/i.test(s.cat || '')) || h(40), 'a programming session, or 40 focused hours'),
  R('window', 'Window with a view', () => h(20), '20 focused hours'),
  R('aquarium', 'Aquarium', () => h(80), '80 focused hours'),
  R('lab', 'Lab bench', () => h(150), '150 focused hours'),
  R('telescope', 'Telescope', () => h(300), '300 focused hours'),
]
export const roomState = () => ({ have: ROOM.filter(r => r.test()).map(r => r.key), books: Math.min(40, Math.floor(hours() / 5)), plants: Math.min(6, 1 + Math.floor(Math.max(0, hours() - 10) / 20)) })

// skill trees describe behaviour that already happened; there is nothing to spend or allocate
const lvl = (v, steps) => steps.filter(x => v >= x).length
export function skills() {
  const ok = done(), longest = Math.max(0, ...ok.map(s => s.min))
  const breaks = Object.values(db.breaks).reduce((a, b) => a + b, 0)
  const actMin = re => sum(ok.filter(s => re.test(`${s.act || ''} ${s.cat || ''}`)))
  return [
    { name: 'Deep work', nodes: [
      ['Endurance', 'Your longest session', fmtM(longest), lvl(longest, [30, 45, 60, 90, 120])],
      ['Recovery', 'Breaks you actually took', breaks, lvl(breaks, [3, 10, 30, 75, 150])],
      ['Marathon', 'Sessions of 90 minutes or more', ok.filter(s => s.min >= 90).length, lvl(ok.filter(s => s.min >= 90).length, [1, 3, 10, 25, 50])]] },
    { name: 'Scholar', nodes: [
      ['Memory', 'Sessions you described', ok.filter(s => s.desc).length, lvl(ok.filter(s => s.desc).length, [3, 10, 30, 75, 150])],
      ['Reading', 'Time on reading', fmtM(actMin(/read/i)), lvl(actMin(/read/i) / 60, [1, 5, 15, 40, 100])],
      ['Revision', 'Time on revision', fmtM(actMin(/revis/i)), lvl(actMin(/revis/i) / 60, [1, 5, 15, 40, 100])]] },
    { name: 'Discipline', nodes: [
      ['Streak', 'Your best streak', `${bestStreak()} days`, lvl(bestStreak(), [3, 7, 14, 30, 60])],
      ['Routine', 'Days you focused', new Set(ok.map(s => dayKey(s.end))).size, lvl(new Set(ok.map(s => dayKey(s.end))).size, [5, 15, 40, 100, 200])],
      ['Momentum', 'Momentum right now', `${momentum()}%`, lvl(momentum(), [20, 40, 60, 75, 90])]] },
  ]
}
const fmtM = m => m >= 60 ? `${Math.floor(m / 60)}h ${Math.round(m % 60)}m` : `${Math.round(m)}m`

// puzzles open with focus time and are there for a break, not instead of one
export const PUZZLES = [
  { key: 'slide', name: 'Sliding tiles', desc: 'Put the numbers back in order.', hours: 3 },
  { key: 'lights', name: 'Lights out', desc: 'Turn every lantern off. Each tap flips its neighbours too.', hours: 10 },
  { key: 'hanoi', name: 'Stone stacks', desc: 'Move the whole stack to the right, one stone at a time, never a big one on a small one.', hours: 25 },
  { key: 'pattern', name: 'Leaf pattern', desc: 'Fill in the grid so each row and column matches its clues.', hours: 50 },
]
export const puzzleOpen = p => hours() >= p.hours
export const solved = k => (db.prefs.puzzles || {})[k] || 0
