import { tunnel } from '../world/track'
export class Engine {
  start() {
    if (this.ctx) {
      this.ctx.resume()
      return
    }
    const c = (this.ctx = new AudioContext()),
      master = (this.out = c.createGain())
    master.gain.value = 0
    master.connect(c.destination)
    const delay = c.createDelay(),
      echo = (this.echo = c.createGain()),
      loop = c.createGain()
    delay.delayTime.value = 0.146
    loop.gain.value = 0.46
    echo.gain.value = 0
    delay.connect(loop).connect(delay)
    delay.connect(echo).connect(master)
    this.filter = c.createBiquadFilter()
    this.filter.frequency.value = 300
    this.filter.connect(master)
    this.filter.connect(delay)
    this.tones = [1, 1.51, 2, 3, 4, 8].map((n, i) => {
      const o = c.createOscillator(),
        gain = c.createGain()
      o.type = i % 2 ? 'triangle' : 'sawtooth'
      gain.gain.value = 0.25 / (1 + i * 0.36)
      o.connect(gain).connect(this.filter)
      o.start()
      return o
    })
    const buf = (this.buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate))
    for (let f = buf.getChannelData(0), i = 0; i < f.length; i++) f[i] = Math.random() * 2 - 1
    this.noise = [1250, 335, 3400, 680].map((f, i) => {
      const n = c.createBufferSource(),
        bp = c.createBiquadFilter(),
        v = c.createGain()
      n.buffer = buf
      n.loop = true
      bp.type = 'bandpass'
      bp.frequency.value = f
      bp.Q.value = i === 0 ? 11 : i === 2 ? 24 : 1
      v.gain.value = 0
      n.connect(bp).connect(v).connect(master)
      n.start()
      return v
    })
  }
  mute() {
    if (this.ctx) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.025)
  }
  burst(type) {
    const c = this.ctx,
      t = c.currentTime,
      v = c.createGain()
    let o
    if (['beep', 'go', 'finish'].includes(type)) {
      o = c.createOscillator()
      o.frequency.value = type === 'beep' ? 520 : 1040
    } else {
      o = c.createBufferSource()
      o.buffer = this.buf
      o.playbackRate.value = type === 'crash' ? 0.24 : type === 'blow' ? 1.5 : 0.49
    }
    o.connect(v).connect(this.out)
    v.gain.setValueAtTime(type === 'crash' ? 1 : 0.37, t)
    v.gain.exponentialRampToValueAtTime(
      0.001,
      t + (type === 'shift' ? 0.106 : type === 'finish' ? 0.98 : 0.45),
    )
    o.start()
    o.stop(t + 1)
  }
  update(g, enabled) {
    const events = g.events.splice(0)
    if (!this.ctx) return
    if (
      !enabled ||
      ['photo', 'pause'].includes(g.phase) ||
      (g.phase === 'finish' && !events.includes('finish'))
    ) {
      this.mute()
      return
    }
    const c = this.ctx,
      t = c.currentTime,
      p = g.p
    const to = (param, v) => param.setTargetAtTime(v, t, 0.038)
    to(this.out.gain, g.rpm > 8500 && Math.sin(t * 90) > 0 ? 0.025 : 0.32)
    to(this.echo.gain, tunnel(p.s) ? 0.91 : 0)
    this.tones.forEach((o, i) =>
      to(
        o.frequency,
        (g.rpm / 60) * [0.5, 1.01, 1.5, 2, 3, 4][i] * [1, 1.5, 1.15, 0.84][g.id] * (g.shift ? 0.81 : 1),
      ),
    )
    to(this.filter.frequency, 160 + g.rpm * (g.gas ? 0.28 : 0.115))
    const levels = [
      p.slip ? 0.68 : 0,
      p.gravel ? 0.76 : 0,
      g.boost ? 0.66 : g.gas ? g.rpm / 46000 : 0,
      g.wet * 0.2 + Math.abs(p.v) * 0.0015,
    ]
    this.noise.forEach((n, i) => to(n.gain, levels[i]))
    if (this.gas && !g.gas && p.v > 21) this.burst('blow')
    this.gas = g.gas
    events.forEach((e) => this.burst(e))
  }
}
export const engine = new Engine()
