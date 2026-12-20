let ac, out, stops = []

const ctxReady = () => { ac ||= new AudioContext(); ac.resume(); return ac }

function noise(brown, seconds = 4) {
  const len = ac.sampleRate * seconds, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    if (brown) { last = (last + .02 * w) / 1.02; d[i] = last * 3.5 } else d[i] = w
  }
  return buf
}
const filt = (type, freq, q = .7) => { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f }
const gain = v => { const g = ac.createGain(); g.gain.value = v; return g }

function bed(brown, ...chain) {
  const src = ac.createBufferSource()
  src.buffer = noise(brown); src.loop = true
  chain.reduce((node, next) => node.connect(next), src).connect(out)
  src.start()
  stops.push(() => src.stop())
}
function lfo(param, rate, depth) {
  const o = ac.createOscillator(), g = gain(depth)
  o.frequency.value = rate
  o.connect(g).connect(param)
  o.start()
  stops.push(() => o.stop())
}
function every(ms, fn) { const id = setInterval(fn, ms); stops.push(() => clearInterval(id)) }

function chirp() {
  const t = ac.currentTime, base = 2600 + Math.random() * 1600
  for (let i = 0; i < 2 + Math.random() * 3; i++) {
    const o = ac.createOscillator(), g = gain(0), at = t + i * .13
    o.frequency.setValueAtTime(base, at)
    o.frequency.exponentialRampToValueAtTime(base * 1.4, at + .08)
    g.gain.linearRampToValueAtTime(.035, at + .02)
    g.gain.linearRampToValueAtTime(0, at + .1)
    o.connect(g).connect(out); o.start(at); o.stop(at + .12)
  }
}
function crackle() {
  const src = ac.createBufferSource(), g = gain(.1 + Math.random() * .35)
  src.buffer = noise(false, .03)
  src.connect(filt('highpass', 1500)).connect(g).connect(out)
  src.start()
}

const SCENES = {
  rain() { bed(false, filt('highpass', 900), filt('lowpass', 7000), gain(.22)); bed(true, filt('lowpass', 500), gain(.6)) },
  brown() { bed(true, filt('lowpass', 900), gain(.8)) },
  wind() { const g = gain(.4); bed(false, filt('bandpass', 420, .8), g); lfo(g.gain, .09, .3) },
  ocean() { const g = gain(.5); bed(true, filt('lowpass', 700), g); lfo(g.gain, .08, .45) },
  forest() { const g = gain(.18); bed(true, filt('bandpass', 600, .5), g); lfo(g.gain, .07, .12); every(2600, () => Math.random() < .55 && chirp()) },
  fire() { bed(true, filt('lowpass', 320), gain(.7)); every(90, () => Math.random() < .25 && crackle()) },
}

export function play(kind, volume = .5) {
  stop()
  if (!kind || kind === 'none') return
  ctxReady()
  out = gain(volume)
  out.connect(ac.destination)
  SCENES[kind]()
}

export function stop() {
  stops.forEach(f => f())
  stops = []
  out?.disconnect()
  out = null
}

export function chime() {
  ctxReady()
  const t = ac.currentTime
  ;[659.25, 987.77, 1318.5].forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), at = t + i * .18
    o.type = 'sine'; o.frequency.value = f
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(.18, at + .02)
    g.gain.exponentialRampToValueAtTime(.001, at + 1.6)
    o.connect(g).connect(ac.destination); o.start(at); o.stop(at + 1.7)
  })
}
