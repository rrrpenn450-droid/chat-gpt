import * as T from 'three'
const cache = {}
export function canvas(w, h, draw, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  if (srgb) t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 2
  return t
}
export function decal(name, draw, w = 512, h = 256) {
  return (cache[name] ??= canvas(w, h, draw))
}
export function glow() {
  return decal(
    'glow',
    (c, w) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, 'white')
      g.addColorStop(0.24, '#ffffff70')
      g.addColorStop(1, '#ffffff00')
      c.fillStyle = g
      c.fillRect(0, 0, w, w)
    },
    128,
    128,
  )
}
export function surface(kind) {
  if (cache[kind]) return cache[kind]
  const N = kind === 'road' ? 1024 : 512,
    R = Math.random
  const base = {
    road: [66, 69, 76],
    wood: [173, 46, 23],
    carbon: [32, 34, 40],
    rock: [78, 75, 79],
    concrete: [140, 143, 147],
    gravel: [126, 112, 101],
    curb: [204, 34, 42],
  }[kind]
  const noise = new Float32Array(N * N)
  for (let n = 4; n <= N; n *= 2) {
    let grid = Float32Array.from({ length: n * n }, () => R() - 0.5)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const u = (x * n) / N,
          v = (y * n) / N,
          i = Math.floor(u),
          j = Math.floor(v),
          a = u - i,
          b = v - j
        const get = (x, y) => grid[(y % n) * n + (x % n)]
        noise[y * N + x] +=
          ((get(i, j) * (1 - a) + get(i + 1, j) * a) * (1 - b) +
            (get(i, j + 1) * (1 - a) + get(i + 1, j + 1) * a) * b) *
          Math.pow(4 / n, 0.48)
      }
  }
  const map = canvas(N, N, (c) => {
    const data = c.createImageData(N, N)
    for (let i = 0; i < N * N; i++) {
      let x = i % N,
        y = (i / N) | 0,
        k = noise[i],
        q = (R() - 0.5) * (kind === 'road' ? 60 : 32) + k * (kind === 'rock' ? 107 : 36)
      if (kind === 'carbon') q = (((x >> 3) + (y >> 3)) % 2 ? x % 8 : y % 8) * 4 - 16
      if (kind === 'wood') q += Math.sin(x * 0.5 + k * 8) * 14
      if (kind === 'road') q -= Math.max(0, 1 - Math.abs(Math.abs(x - N / 2) - 104) / 33) * 16
      for (let j = 0; j < 3; j++)
        data.data[4 * i + j] = (kind === 'curb' && y > N / 2 ? 230 : base[j]) + q
      data.data[4 * i + 3] = 255
    }
    c.putImageData(data, 0, 0)
    if (kind === 'road') {
      c.fillStyle = '#fffae7ce'
      for (const x of [30, N - 40, N / 2 - 5]) c.fillRect(x, 0, 10, x === 507 ? 423 : N)
      for (let i = 0; i < 30000; i++) {
        c.fillStyle = '#34323370'
        c.fillRect(R() * N, R() * N, R() * 4, R() * 3)
      }
      for (let i = 0; i < 12; i++) {
        let x = R() * N
        c.strokeStyle = '#10121543'
        c.lineWidth = 7 + R() * 11
        c.beginPath()
        c.moveTo(x, 0)
        c.quadraticCurveTo(x + 65, N * 0.5, x, N)
        c.stroke()
      }
    }
    if (kind === 'concrete')
      for (let i = 0; i < 50; i++) {
        c.fillStyle = '#211d192b'
        c.fillRect(R() * N, R() * N, R() * 200, R() * 5)
      }
  })
  const dataMap = (fn) =>
    canvas(
      N,
      N,
      (c) => {
        let im = c.createImageData(N, N)
        for (let i = 0; i < N * N; i++) im.data.set([...fn(i), 255], 4 * i)
        c.putImageData(im, 0, 0)
      },
      false,
    )
  const normalMap = dataMap((i) => {
    let amp = kind === 'rock' ? 410 : 102
    return [
      128 + amp * (noise[i] - noise[(i + 1) % noise.length]) + 18 * (R() - 0.5),
      128 + amp * (noise[i] - noise[(i + N) % noise.length]) + 18 * (R() - 0.5),
      249,
    ]
  })
  const roughnessMap = dataMap((i) => {
    let v =
      kind === 'road'
        ? Math.min(255, Math.max(26, 140 + noise[i] * 370 + R() * 30))
        : 193 + noise[i] * 63
    return [v, v, v]
  })
  return (cache[kind] = { map, normalMap, roughnessMap })
}
