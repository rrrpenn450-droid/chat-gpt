import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { finish } from './finish'
import { mesh, std } from './geometry'
import { bodyRain } from './rainBeads'
import { refineFascia } from './exteriorDetails'

const names = ['street', 'aero', 'track', 'drift']
let models
export function loadCarModels() {
  if (!models) {
    const loader = new GLTFLoader()
    models = Promise.all(
      names.map(async (name) => {
        const file = 'cars/' + name + '.glb'
        const gltf = await loader.loadAsync(globalThis.__fujiCars?.[file] || '/' + file)
        if (name === 'aero') return concept(gltf.scene)
        const mask = await gltf.parser.getDependency('texture', gltf.parser.json.extras.bodyMask)
        mask.colorSpace = T.NoColorSpace
        return { nodes: gltf.scene.children, mask }
      }),
    )
  }
  return models
}

function copyGeometry(node, matrix) {
  const geo = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone()
  return geo.applyMatrix4(matrix)
}

// Fit the concept's axle centers to the game chassis. Leave its wheel
// components separate, with the discs spinning and the calipers fixed.
function concept(root) {
  root.updateMatrixWorld(true)
  const normalize = new T.Matrix4().makeScale(0.949, 0.943, 2.82 / 2.8)
  normalize.setPosition(0, 0, (-0.0855 * 2.82) / 2.8)
  const buckets = new Map()
  const wheels = new Map()
  root.traverse((o) => {
    if (!o.isMesh) return
    let axle = o
    let interior = false
    for (let parent = o; parent; parent = parent.parent) {
      if (/^Interior/.test(parent.name)) interior = true
      if (/^Wheel(Front|Rear)[LR]$/.test(parent.name)) axle = parent
    }
    if (interior || /^(Axles|Engine|License)/.test(o.name)) return
    if (axle !== o) {
      const pieces = wheels.get(axle.name) || []
      const local = axle.matrixWorld.clone().invert().multiply(o.matrixWorld)
      pieces.push({
        geo: copyGeometry(o, local),
        material: o.material,
        caliper: o.name.includes('BrakePad'),
        disc: o.name.includes('BrakeDisc'),
      })
      wheels.set(axle.name, pieces)
      return
    }
    const label = o.material.name || ''
    const transparentPanel =
      label === 'Glass' ||
      /^(BodyWindshield$|BodyRearwindow$|BodyWindowsRearSides$|BodyDoor[LR]Window$)/i.test(o.name)
    const kind = label.startsWith('Paint 1')
      ? 'Shell'
      : transparentPanel
        ? 'Glazing'
        : label === 'Brakelight'
          ? 'TailLights'
          : label === 'Headlight'
            ? 'HeadLights'
            : 'Hardware'
    const key = kind === 'Shell' ? kind : kind + label
    const bucket = buckets.get(key) || { kind, material: o.material, parts: [] }
    bucket.parts.push(copyGeometry(o, normalize.clone().multiply(o.matrixWorld)))
    buckets.set(key, bucket)
  })
  const nodes = []
  for (const { kind, material, parts } of buckets.values()) {
    // All parts of a named material use the same glTF layout; retain any
    // extra UV sets used by the source maps.
    const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts)
    if (geometry) {
      const node = new T.Mesh(geometry, material)
      node.name = kind
      nodes.push(node)
    } else {
      for (const part of parts) {
        const node = new T.Mesh(part, material)
        node.name = kind
        nodes.push(node)
      }
    }
  }
  return { nodes, wheels }
}

const center = new T.Vector3()
const normal = new T.Vector3()
function fitWheel(parts, wheel, brakeMaterials) {
  const { pivot, spin, side } = wheel
  for (const item of spin.children) item.visible = false
  const diameter = new T.Box3()
  for (const part of parts) {
    part.geo.computeBoundingBox()
    diameter.union(part.geo.boundingBox)
  }
  diameter.getCenter(center)
  diameter.getSize(normal)
  const radius = Math.max(normal.y, normal.z) / 2
  for (const part of parts) {
    const geo = part.geo.clone()
    geo.translate(-center.x, -center.y, -center.z)
    geo.scale(0.96, 0.362 / radius, 0.362 / radius)
    if (side < 0)
      geo.applyQuaternion(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI))
    const material = part.material.clone()
    if (part.disc) brakeMaterials.push(material)
    const o = mesh(part.caliper ? pivot : spin, geo, material)
    o.castShadow = o.receiveShadow = true
  }
  // The original strut is still attached to the running gear and follows suspension.
}

// Paint and tinted windows share the original baked UV layout. Using a
// texture mask preserves fine silhouette edges independently of triangulation.
function bakedShell(source, mask, car) {
  const material = new T.MeshPhysicalMaterial({
    map: source.map,
    normalMap: source.normalMap,
    normalScale: new T.Vector2(0.22, 0.22),
    roughnessMap: source.roughnessMap,
    metalnessMap: source.metalnessMap,
    roughness: 0.75,
    metalness: 0.54,
    clearcoat: 0.58,
    clearcoatRoughness: 0.13,
  })
  const uniforms = {
    skinMask: { value: mask },
    bodyColor: { value: car.paint.color },
    bodyRoughness: { value: car.paint.roughness },
    bodyMetalness: { value: car.paint.metalness },
    bodyCarbon: { value: car.paint.map },
    bodyMode: { value: 0 },
  }
  car.setBodyFinish = (mode) => {
    uniforms.bodyMode.value = mode
    uniforms.bodyRoughness.value = car.paint.roughness
    uniforms.bodyMetalness.value = car.paint.metalness
    uniforms.bodyCarbon.value = car.paint.map
    material.iridescence = car.paint.iridescence
    material.clearcoat = mode === 3 ? 0.22 : 0.75
    material.needsUpdate = true
  }
  material.userData.compileSurface = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_pars_fragment>',
        `
        #include <map_pars_fragment>
        uniform sampler2D skinMask, bodyCarbon;
        uniform vec3 bodyColor;
        uniform float bodyRoughness, bodyMetalness, bodyMode;
      `,
      )
      .replace(
        '#include <map_fragment>',
        `
        vec3 factory = texture2D(map, vMapUv).rgb;
        vec2 regions = texture2D(skinMask, vMapUv).rg;
        float glassAmount = regions.g;
        float painted = regions.r * (1.0 - glassAmount);
        vec3 repaint = bodyColor * (0.72 + 0.27 * sqrt(dot(factory, vec3(0.2126, 0.7152, 0.0722))));
        if (bodyMode > 2.5) repaint *= texture2D(bodyCarbon, vMapUv * 2.5).rgb * 2.6;
        diffuseColor.rgb *= mix(mix(factory, repaint, painted),
          vec3(0.025, 0.037, 0.051), glassAmount * 0.92);
      `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(mix(roughnessFactor, bodyRoughness, painted), 0.32, glassAmount);
      `,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `
        #include <metalnessmap_fragment>
        metalnessFactor = mix(mix(metalnessFactor, bodyMetalness, painted), 0.05, glassAmount);
      `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
        #include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, max(painted * 0.66, glassAmount * 0.99)));
        `,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `
        #include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= mix(0.28, 1.0, painted) * (1.0 - glassAmount * 0.82);
          material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.29, glassAmount);
        #endif
        `,
      )
  }
  material.onBeforeCompile = material.userData.compileSurface
  material.customProgramCacheKey = () => 'fuji-baked-car-paint'
  return material
}

export function attachImported(car, template, model, livery, cheap) {
  const body = car.body
  const original = new T.Group()
  original.name = 'Cockpit camera model'
  original.add(...body.children.filter((o) => !car.flames.includes(o)))
  body.add(original)

  const exterior = new T.Group()
  exterior.name = 'Downloaded bodywork'
  body.add(exterior)
  const window = new T.MeshPhysicalMaterial({
    color: 0x131f2d,
    metalness: 0,
    roughness: 0.27,
    clearcoat: 0.075,
    clearcoatRoughness: 0.3,
    specularIntensity: 0.28,
    envMapIntensity: 0.24,
    side: T.DoubleSide,
  })
  let paintShell, glassShell
  for (const node of template.nodes) {
    const geo = copyGeometry(node, new T.Matrix4())
    let material
    if (node.name === 'BakedSkin') {
      material = bakedShell(node.material, template.mask, car)
    } else if (node.name === 'Shell') {
      material = car.paint
    } else if (node.name === 'Glazing') {
      material = window
    } else {
      material = node.material.clone()
      if (!template.wheels) {
        material.roughness *= 0.86
        material.metalness *= 0.47
        material.normalScale.setScalar(0.67)
      }
      if (node.name === 'TailLights') {
        material.emissive.set(0xae0310)
        if (!template.wheels) material.emissiveMap = material.map
        car.importedTail = material
      }
      if (node.name === 'HeadLights') {
        material.emissive.set(0x8db8da)
        if (!template.wheels) material.emissiveMap = material.map
        car.importedHead = material
      }
    }
    const object = mesh(exterior, geo, material)
    object.name = node.name
    object.castShadow = node.name !== 'Glazing'
    object.receiveShadow = true
    if (template.mask && (node.name === 'Shell' || node.name === 'Glazing')) object.visible = false
    if (node.name === 'Shell') paintShell = object
    if (node.name === 'Glazing') glassShell = object
  }
  if (template.mask) refineFascia(car, exterior, model, cheap)
  const oldLivery = car.setLivery
  // Apply the same livery controls to the fitted surface of the downloaded shell.
  if (paintShell) finish(car, model, livery, exterior)
  const newLivery = car.setLivery
  car.setLivery = (mode) => {
    oldLivery(mode)
    if (newLivery !== oldLivery) newLivery(mode)
  }
  if (template.wheels) {
    car.importedDiscs = []
    for (const wheel of car.wheels) {
      const id = 'Wheel' + (wheel.front === 1 ? 'Front' : 'Rear') + (wheel.side > 0 ? 'L' : 'R')
      const parts = template.wheels.get(id)
      if (parts?.length) fitWheel(parts, wheel, car.importedDiscs)
    }
  }
  const originalRain = car.rain
  const importedRain = paintShell && bodyRain(car, cheap, exterior, paintShell, glassShell)
  let inside = false
  car.setCabin = (visible) => {
    inside = visible
    original.visible = visible
    exterior.visible = !visible
  }
  car.setCabin(false)
  if (car.setBodyFinish) car.setBodyFinish(car.finishMode ?? 0)
  car.rain = (time, amount) => {
    if (inside) originalRain(time, amount)
    else importedRain?.(time, amount)
  }
}
