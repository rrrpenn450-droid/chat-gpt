import * as T from 'three'
import { mesh, std } from './geometry'
import { surface, surfaceDecal } from '../world/textures'

function graphics(model, scheme) {
  return surfaceDecal(
    'wrap' + model + ':' + scheme,
    (c, w, h) => {
      const pale = '#f5ecd4',
        ink = '#10151f',
        gold = '#ffd890',
        scarlet = '#ff3443'
      const accent = [gold, pale, scarlet, '#96fcff'][model]
      const stripe = (color, points) => {
        c.beginPath()
        points.forEach(([x, y]) => c.lineTo(x, y))
        c.closePath()
        c.fillStyle = color
        c.fill()
      }
      c.save()
      c.rect(0, 0, w, h / 2)
      c.clip()
      const band = (y, t, color) => {
        c.fillStyle = color
        c.fillRect(0, y, w, t)
      }
      if (scheme === 1) {
        band(267, 38, ink)
        band(310, 4, accent)
        band(259, 3, accent)
      } else {
        for (let i of [1, -1]) {
          band(i > 0 ? 263 : 199, 50, pale)
          band(i > 0 ? 320 : 187, 5, ink)
        }
      }
      c.restore()
      c.save()
      c.translate(0, h / 2)
      // Coordinates projected from body-space longitudinal and height coordinates.
      if (scheme === 1) {
        stripe(ink, [
          [140, 412],
          [1329, 388],
          [1550, 305],
          [1830, 240],
          [1900, 265],
          [1540, 378],
          [1400, 429],
          [194, 437],
        ])
        stripe(accent, [
          [165, 398],
          [1344, 378],
          [1857, 225],
          [1556, 333],
          [1354, 384],
          [194, 404],
        ])
        stripe(accent, [
          [578, 441],
          [1488, 433],
          [1448, 439],
          [585, 446],
        ])
        c.font = 'italic 900 23px sans-serif'
        c.fillStyle = pale
        c.fillText('F U J I     / /     R A C I N G', 905, 423)
        for (let j = 0; j < 3; j++) {
          let x = 822 + j * 21
          stripe(accent, [
            [x, 424],
            [x + 14, 406],
            [x + 26, 406],
            [x + 12, 424],
          ])
        }
      } else {
        for (let q = 0; q < 7; q++) {
          const x = 952 + q * 61
          stripe(q % 2 ? ink : pale, [
            [x, 392],
            [x + 87, 392],
            [x + 421, 82],
            [x + 286, 134],
          ])
        }
        stripe(ink, [
          [492, 371],
          [1408, 363],
          [1633, 208],
          [1488, 434],
          [546, 437],
        ])
        c.fillStyle = pale
        c.beginPath()
        c.arc(934, 265, 103, 0, Math.PI * 2)
        c.fill()
        c.lineWidth = 7
        c.strokeStyle = ink
        c.stroke()
        c.fillStyle = ink
        c.textAlign = 'center'
        c.font = 'italic 1000 125px sans-serif'
        c.fillText(['23', '01', '77', '86'][model], 934, 316)
        c.fillStyle = pale
        c.font = 'italic 900 31px sans-serif'
        c.fillText('FUJI   //   MOTORSPORT', 987, 417)
      }
      c.restore()
    },
    2048,
    1024,
  )
}

// Duplicate only the outward-facing paint triangles. Use body-space planar
// projection so the printed stripe continues across the sculpted door and hood.
export function finish(car, model, scheme, parent = car.body) {
  const shell = parent.children.find((o) => o.material === car.paint)
  const { position: p, normal: n } = shell.geometry.attributes
  let pos = [],
    norm = [],
    uv = []
  for (let i = 0; i < p.count; i += 3) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const top = Math.abs(x) < 0.57 && y > 0.52 && (Math.abs(z) > 0.92 || y > 1.09)
    const side = Math.abs(x) > 0.885 && y > 0.12 && y < 0.868
    if (!top && !side) continue
    for (let j = i; j < i + 3; j++) {
      const X = p.getX(j),
        Y = p.getY(j),
        Z = p.getZ(j)
      pos.push(X, Y, Z)
      norm.push(n.getX(j), n.getY(j), n.getZ(j))
      uv.push(
        0.5 - (Z * (top ? 1 : Math.sign(x))) / 5,
        top ? 0.75 - X * 0.282 : Math.min(0.499, Y * 0.5),
      )
    }
  }
  const g = new T.BufferGeometry()
  for (const [name, arr, size] of [
    ['position', pos, 3],
    ['normal', norm, 3],
    ['uv', uv, 2],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(arr, size))
  const label = new T.MeshPhysicalMaterial({
    normalMap: surface('paint').normalMap,
    roughnessMap: surface('paint').roughnessMap,
    normalScale: new T.Vector2(0.4, 0.4),
    metalness: 0.43,
    roughness: 0.245,
    clearcoat: 1,
    side: T.DoubleSide,
    alphaTest: 0.49,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  })
  const obj = mesh(parent, g, label)
  obj.receiveShadow = true
  car.setLivery = (mode) => {
    obj.visible = !!mode
    if (mode && label.map !== graphics(model, mode)) {
      label.map = graphics(model, mode)
      label.needsUpdate = true
    }
  }
  car.setLivery(scheme)
}

export function tyrePrint(spin, side) {
  const tex = surfaceDecal(
    'sidewall',
    (c, w, h) => {
      c.translate(w * 0.5, h * 0.5)
      c.strokeStyle = '#514f56'
      c.lineWidth = 1.5
      for (let r of [420, 486, 493]) {
        c.beginPath()
        c.arc(0, 0, r, 0, Math.PI * 2)
        c.stroke()
      }
      for (let i = 0; i < 2; i++) {
        c.rotate(Math.PI)
        for (let j = -1; j < 2; j++) {
          const words = ['285 / 35    R 20', 'KAZE   SPORT', 'FR   •   96Y'][j + 1]
          const a = j === 0 ? 0.077 : 0.052
          c.save()
          c.rotate(1.53 * j - (a * (words.length - 1)) / 2)
          c.font = j === 0 ? 'italic 1000 44px sans-serif' : 'bold 23px sans-serif'
          c.fillStyle = j === 0 ? '#aaa8a1' : '#747474'
          c.textAlign = 'center'
          for (let letter of words) {
            c.fillText(letter, 0, -439)
            c.rotate(a)
          }
          c.restore()
        }
      }
      for (let i = 0; i < 260; i++) {
        c.rotate(Math.PI / 130)
        c.fillStyle = '#484a51'
        c.fillRect(0, 476, 2, 8)
      }
    },
    1024,
    1024,
  )
  const g = new T.RingGeometry(0.278, 0.34, 96)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i)
    const r = Math.hypot(x, y)
    g.attributes.uv.setXY(i, 0.5 + x / 0.684, 0.5 + y / 0.684)
    p.setZ(i, r > 0.31 ? -0.008 : 0.003)
  }
  const rubber = std(0xffffff, 0.07, 0.63)
  rubber.map = tex
  rubber.alphaTest = 0.35
  mesh(spin, g, rubber, side * 0.143, 0, 0, 0, (side * Math.PI) / 2)
}
