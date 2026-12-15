import * as T from 'three'
import { length, position, sample } from './track'
import { decal, surface, surfaceWithColor, surfaceDecal } from './textures'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// New structures use the same local track frames and instancing as the crash barriers.
export function districts(
  root,
  { box, add, plane, roof, cylinder, steel, wood, concrete, lantern, blue, pink, light, graphics },
) {
  const bronze = new T.MeshStandardMaterial({
    ...surface('metal'),
    color: 0xac3925,
    roughness: 0.43,
    metalness: 0.47,
  })
  const ivory = new T.MeshStandardMaterial({ ...surface('concrete'), color: 0xe9d9c2 })
  const tile = new T.MeshStandardMaterial({
    ...surface('detail'),
    color: 0x252f41,
    roughness: 0.53,
    metalness: 0.32,
  })
  const far = length * 0.751,
    near = length * 0.668
  const wireSections = []
  function cable(points, r) {
    wireSections.push(new T.TubeGeometry(new T.CatmullRomCurve3(points), points.length * 2, r, 6))
  }
  // Continuous main cables follow the curved deck, not the chord between towers.
  for (const side of [-1, 1]) {
    const x = side * 11.4
    for (const s of [near, far]) {
      box(bronze, s, x, 6.6, 2.4, 49, 3.8)
      box(steel, s, x, 28.87, 2.71, 1.9, 4.04)
      box(lantern, s, x, 30.23, 0.69, 0.97, 0.68)
      box(ivory, s, x - side * 1.22, 15.3, 0.12, 22, 1.8)
      for (let j of [-1, 1]) box(lantern, s + j * 1.93, x, 14, 0.18, 25, 0.07)
      for (const y of [11.1, 24.5]) {
        box(bronze, s, side * 5.87, y, 12.4, 2.06, 2.83)
        box(steel, s, side * 5.76, y + 1.08, 11.8, 0.24, 2.83)
        box(light, s, side * 5.64, y - 1.08, 11.3, 0.06, 1.36)
      }
    }
    const main = []
    for (let i = 0; i <= 52; i++) {
      const k = i / 52,
        s = near + k * (far - near),
        h = 7.6 + 20.4 * (2 * k - 1) ** 2
      main.push(position(s, x, h))
      box(steel, s, x, (h + 0.5) * 0.5, 0.098, h - 0.5, 0.094)
      box(bronze, s, x, 0.6, 1.87, 1.23, 0.57)
      if (i % 2 === 0) box(lantern, s, x, h, 0.31, 0.32, 0.32)
    }
    cable(main, 0.205)
    cable(
      main.map((v) => v.clone().add(new T.Vector3(0, -0.52, 0))),
      0.065,
    )
    for (const [s, sign] of [
      [near, -1],
      [far, 1],
    ]) {
      cable(
        Array.from({ length: 10 }, (_, i) =>
          position(s + sign * i * 4.25, x, 28 * (1 - i / 9) ** 1.43 + 1.9),
        ),
        0.19,
      )
    }
  }
  // Recessed illuminated portal ribs and alternating maintenance bays.
  for (let i = 0; i < 20; i++) {
    const s = length * (0.375 + i * 0.00484)
    const rib = [
      [-9.75, 0.72],
      [-9.64, 4.42],
      [-7.73, 7.02],
      [-4, 8.48],
      [0, 8.52],
      [4, 8.48],
      [7.73, 7.02],
      [9.64, 4.42],
      [9.75, 0.72],
    ]
    cable(
      rib.map(([x, y]) => position(s, x, y)),
      0.155,
    )
    for (let j of [-1, 1]) {
      box(i % 5 === 0 ? pink : blue, s, j * 9.56, 3.09, 0.075, 2.6, 0.12)
      if (i % 4 === 0) {
        box(steel, s, j * 9.64, 2.18, 0.34, 2.5, 2.3)
        box(light, s, j * 9.44, 3.36, 0.1, 0.11, 1.97)
      }
    }
  }
  const cables = new T.Mesh(mergeGeometries(wireSections), steel)
  root.add(cables)
  cables.castShadow = true
  wireSections.forEach((g) => g.dispose())
  // A lantern-lit row of inns. The facade uses a translucent-looking paper
  // lattice with a separate texture for dark rooms.
  const screens = [0, 1, 2].map((i) => {
    const map = decal(
      'shoji' + i,
      (c, w, h) => {
        c.fillStyle = ['#ffce87', '#eda566', '#536174'][i]
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#271f25'
        for (let k = 0; k <= 24; k++) c.fillRect((k * w) / 24, 0, k % 4 === 0 ? 9 : 2, h)
        for (let k = 0; k <= 7; k++) c.fillRect(0, (k * h) / 7, w, k === 2 ? 6 : 2)
        c.fillRect(0, h - 26, w, 26)
      },
      512,
      192,
    )
    return new T.MeshBasicMaterial({ map, side: T.DoubleSide })
  })
  const shops = ['KAZE', 'FUJI INN', 'SAKURA', 'ONSEN'].map((name, i) =>
    graphics(
      name,
      i === 2 ? '#361418' : '#fff6d5',
      ['#1a2836', '#a32f28', '#ebc096', '#22333b'][i],
      512,
    ),
  )
  for (const side of [-1, 1])
    for (let i = 0; i < (side < 0 ? 14 : 21); i++) {
      const s = 2346 + i * 11.25 + (side < 0 ? 0 : 3.3)
      const x = side * (17.45 + 0.73 * Math.sin(i * 2.7))
      const levels = i % 3 === 0 ? 3 : 2
      box(concrete, s, x, -2.61, 8.9, 6.52, 10.43)
      for (let j = 0; j < levels; j++) {
        const h = 2.15 + j * 3.23
        box(j === 0 ? wood : ivory, s, x, h, 7.29, 3.21, 9.33)
        add(
          plane,
          screens[(i * 3 + j + (side > 0 ? 1 : 0) + (i % 4)) % 3],
          s,
          x - side * 3.68,
          h + 0.04,
          8.7,
          1.98,
          1,
          (side * Math.PI) / 2,
        )
        for (let k = -2; k <= 2; k++) box(steel, s + k * 2.14, x - side * 3.77, h, 0.19, 3.15, 0.135)
        box(tile, s, x - side * 3.87, h - 1.06, 0.48, 0.19, 9.49)
        box(steel, s, x, h + 1.37, 9.57, 0.22, 10)
        box(tile, s, x - side * 4.26, h + 1.66, 1.8, 0.16, 10.26, 0, side * 0.35)
        box(lantern, s, x - side * 4.02, h + 1.21, 0.12, 0.064, 8.8)
        if (j === 0)
          add(plane, shops[i % 4], s, x - side * 4.38, h, 3.43, 0.88, 1, (side * Math.PI) / 2)
      }
      const top = levels * 3.23 + 0.6
      add(roof, tile, s, x, top + 1.12, 10.16, 2.44, 10.43, Math.PI * 0.25)
      box(steel, s, x, top + 2.35, 0.38, 0.32, 4.71)
      add(cylinder, bronze, s + 3, x, top + 1.17, 0.54, 3.39, 0.54)
    }
  // Warning boards count down to the hairpins. Closest board has two chevrons.
  for (const [s, side] of [
    [316, -1],
    [625, 1],
    [917, -1],
    [1672, 1],
    [2125, 1],
    [2458, -1],
    [2841, -1],
  ]) {
    for (const d of [100, 50]) {
      box(steel, s - d, side * 10.83, 1.51, 0.116, 3.05, 0.11)
      add(
        plane,
        graphics('' + d, '#101722', '#fff6db', 256),
        s - d,
        side * 10.46,
        2.32,
        1.53,
        1.04,
        1,
        Math.PI,
      )
      box(d === 50 ? pink : blue, s - d, side * 10.46, 1.74, 1.54, 0.085, 0.14)
    }
  }
  // Timing lines and painted starting boxes.
  const grid = new T.MeshBasicMaterial({ color: 0xe7ddc9 })
  for (let i = 0; i < 6; i++) {
    const s = -26 + Math.floor(i / 2) * 9 + (i % 2) * 2,
      x = i % 2 ? 2.45 : -2.45
    box(grid, s + 2.6, x, 0.014, 2.88, 0.014, 0.134)
    for (let j of [-1, 1]) box(grid, s + 1.81, x + j * 1.388, 0.014, 0.103, 0.015, 1.61)
  }
  // Festival balloons at different depths give clear parallax above the ridge.
  const balloon = new T.LatheGeometry(
    [
      [0.08, 0],
      [0.12, 0.11],
      [0.31, 0.33],
      [0.4, 0.51],
      [0.39, 0.68],
      [0.31, 0.81],
      [0.18, 0.9],
      [0, 0.93],
    ].map(([x, y]) => new T.Vector2(x, y)),
    36,
  )
  for (let i = 0; i < 6; i++) {
    const cloth = new T.MeshStandardMaterial({
      roughness: 0.83,
      normalScale: new T.Vector2(0.35, 0.35),
      ...surfaceWithColor(
        'fabric',
        surfaceDecal(
          'aerostat' + (i % 3),
          (c, w, h) => {
            c.fillStyle = ['#e64432', '#2c668b', '#eeac4f'][i % 3]
            c.fillRect(0, 0, w, h)
            c.fillStyle = '#f8eaca'
            for (let j = 0; j < 12; j++) c.fillRect((j * w) / 12, 0, w / 26, h)
            c.fillStyle = '#172435'
            c.fillRect(0, h * 0.31, w, 59)
            c.fillStyle = '#fff'
            c.font = 'italic 900 39px sans-serif'
            for (let j = 0; j < 4; j++)
              c.fillText('FUJI  //  RUSH', (j * w) / 4 + 9, h * 0.31 + 44, 228)
          },
          1024,
          384,
        ),
      ),
    })
    const s = [436, 480, 1710, 1638, 2542, 756][i],
      x = [-85, -126, 110, 97, 129, -91][i],
      h = [55, 76, 45, 68, 57, 62][i],
      size = 23 + (i % 3) * 3
    add(balloon, cloth, s, x, h, size, size, size)
    box(wood, s, x, h - 1.74, 2.44, 2.69, 2.44)
    box(lantern, s, x, h - 0.18, 1.3, 1.26, 1.26)
  }
}
