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
// Draw the decal at its original logical size, preserving paint and lettering at 2K.
export function surfaceDecal(name, draw, width, height) {
  const scale = 2048 / Math.max(width, height)
  return decal(
    name,
    (ctx) => {
      ctx.scale(scale, scale)
      draw(ctx, width, height)
    },
    Math.round(width * scale),
    Math.round(height * scale),
  )
}

const loader = new T.TextureLoader()
const surfaces = new Map()
const carSurfaces = [
  'paint',
  'carbon',
  'metal',
  'detail',
  'rubber',
  'leather',
  'fabric',
  'skin',
  'glass',
]
const worldSurfaces = ['road', 'wood', 'rock', 'concrete', 'gravel', 'curb', 'bark', 'leaf', 'water']
const batches = new Map()

function requestSurface(kind) {
  if (surfaces.has(kind)) return surfaces.get(kind)
  const textures = {}
  const ready = Promise.all(
    Object.entries({ map: 'color', normalMap: 'normal', roughnessMap: 'rough' }).map(
      ([slot, suffix]) =>
        new Promise((resolve, reject) => {
          const key = `pbr/${kind}-${suffix}.webp`
          const texture = loader.load(
            globalThis.__fujiPbr?.[key] || '/' + key,
            resolve,
            undefined,
            reject,
          )
          texture.colorSpace = slot === 'map' ? T.SRGBColorSpace : T.NoColorSpace
          texture.wrapS = texture.wrapT = T.RepeatWrapping
          texture.anisotropy = 4
          textures[slot] = texture
        }),
    ),
  )
  // React reads this promise during scene load. Callers using a map directly
  // can still access the textures before the images have finished decoding.
  const entry = { textures, ready }
  surfaces.set(kind, entry)
  return entry
}

export function preloadSurfaces(race = false) {
  if (!batches.has(race)) {
    const kinds = race ? [...carSurfaces, ...worldSurfaces] : carSurfaces
    batches.set(race, Promise.all(kinds.map((kind) => requestSurface(kind).ready)))
  }
  return batches.get(race)
}

export function surface(kind) {
  return requestSurface(kind).textures
}

export function surfaceWithColor(kind, map) {
  // The cutout/graphics map supplies base color and opacity for this material.
  return { ...surface(kind), map }
}
