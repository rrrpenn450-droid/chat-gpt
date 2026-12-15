import * as T from 'three'
import { CSM } from 'three/addons/csm/CSM.js'
import { tunnel, position, wrap, length } from './track'
import { reflectionMap } from './env'
import { firmament } from './sky'
export function climate(scene, gl, cam, img, world, models, quality) {
  const hemi = new T.HemisphereLight(0xfffaff, 0xaaa3b6, 1.82),
    sun = new T.DirectionalLight(0xffdfbd, 3.54)
  const spot = new T.SpotLight(0xd0eeff, 0, 85, 0.475, 0.59, 1.54)
  const sky = firmament()
  const lightPool = new T.PointLight(0xff7094, 0, 25, 1.65)
  const pool2 = new T.PointLight(0x62beff, 0, 25, 1.65)
  scene.add(lightPool, pool2)
  scene.add(hemi, sky, spot, spot.target)
  scene.fog = new T.FogExp2(0xf6c8ae, 0.003)
  let csm
  sun.position.set(-54, 56, -61)
  if (quality === 2) {
    gl.shadowMap.enabled = true
    gl.shadowMap.type = T.PCFSoftShadowMap
    csm = new CSM({
      camera: cam,
      parent: scene,
      cascades: 3,
      maxFar: 146,
      shadowMapSize: 1024,
      lightDirection: sun.position.clone().negate().normalize(),
      shadowBias: -0.00032,
      mode: 'practical',
    })
    let mats = new Set()
    scene.traverse((o) => {
      if (o.material?.isMeshStandardMaterial || o.material?.isMeshLambertMaterial) mats.add(o.material)
    })
    mats.forEach((m) => {
      csm.setupMaterial(m)
      if (m.userData.compileSurface) {
        const csmCompile = m.onBeforeCompile
        m.onBeforeCompile = (shader, renderer) => {
          csmCompile(shader, renderer)
          m.userData.compileSurface(shader)
        }
      }
    })
  } else {
    scene.add(sun)
    if (quality === 1) {
      gl.shadowMap.enabled = true
      gl.shadowMap.type = T.PCFSoftShadowMap
      sun.castShadow = true
      sun.shadow.mapSize.set(1024, 1024)
      Object.assign(sun.shadow.camera, {
        left: -42,
        right: 42,
        top: 42,
        bottom: -42,
        near: 1,
        far: 240,
      })
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.bias = -0.00032
      sun.shadow.normalBias = 0.018
      scene.add(sun.target)
    }
  }
  world.wet.install(csm)
  const solar = sun.position.clone()
  const pm = new T.PMREMGenerator(gl),
    cube = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType }),
    probe = new T.CubeCamera(0.23, 3350, cube)
  // The reflection pass only needs the sky, foliage, petals and luminous signage.
  sky.layers.enable(2)
  probe.layers.set(2)
  hemi.layers.enable(2)
  sun.layers.enable(2)
  csm?.lights.forEach((light) => light.layers.enable(2))
  world.root.traverse((o) => {
    if (
      o.isInstancedMesh &&
      !o.userData.background &&
      (o.material.isMeshBasicMaterial || o.material === world.sakura)
    )
      o.layers.enable(2)
  })
  let env = reflectionMap(gl, img.image),
    last = 0,
    frames = 0
  scene.environment = env.texture
  const amber = new T.Color(0xf2cbb7),
    night = new T.Color(0x12162f),
    mist = new T.Color(0xc8d7e3)
  const daylight = new T.Color(0xffdfbd),
    cold = new T.Color(0xa6c8ff)
  let tunnelDim = 0
  function update(g, time, dt) {
    const wet = g.night,
      fog = g.fog
    const p = models[0]
    sky.position.copy(cam.position)
    const u = sky.material.uniforms
    u.wet.value = g.wet
    u.night.value = g.night
    u.clock.value = g.elapsed
    const t = g.elapsed % 13
    const flash =
      g.weather === 3 ? Math.exp(-16 * Math.abs(t - 6)) + 0.35 * Math.exp(-14 * Math.abs(t - 6.46)) : 0
    u.flash.value = flash
    const arch = Math.round(g.p.s / (length / 12))
    const s = (arch * length) / 12
    lightPool.position.copy(position(s, -6, 3))
    pool2.position.copy(position(s, 6, 3))
    lightPool.intensity = pool2.intensity = wet * 82

    world.grass.color.set(0x51583f).lerp(new T.Color(0xe4f0ff), g.snow)
    world.trees.blossom.color.setRGB(1, 1 + g.snow * 0.58, 1 + g.snow * 0.52)
    world.leaf.color.set(0x45685d).lerp(new T.Color(0x93afba), g.snow)
    world.road.color.set(0xffffff).lerp(new T.Color(0xb0c3e3), g.wet)
    world.road.emissive.set(0x5d7396).multiplyScalar(g.snow * 0.49)
    sky.material.uniforms.fog.value = fog
    tunnelDim = T.MathUtils.damp(tunnelDim, +tunnel(g.p.s), 5, dt)
    const k = Math.max(wet, tunnelDim)
    scene.fog.color
      .copy(amber)
      .lerp(night, k)
      .lerp(mist, fog * (1 - tunnelDim))
    scene.fog.density = 0.00196 + wet * 0.0011 + fog * 0.0114
    world.hills(g, cam, scene.fog.color)
    world.wet.update(g, cam, models)
    hemi.intensity = 1.65 - 0.8 * k + flash * 3.5
    hemi.color.set(0xfff6f7).lerp(cold, k)
    sun.intensity = 3.65 * (1 - 0.78 * k - 0.76 * fog * (1 - k))
    sun.color.copy(daylight).lerp(cold, k + fog * (1 - k))
    if (csm) {
      csm.lights.forEach((l) => {
        l.color.copy(sun.color)
        l.intensity = sun.intensity
      })
      csm.update()
    }
    world.road.roughness = 0.95 - g.wet * 0.59 - fog * 0.27
    world.road.metalness = 0.18 + g.wet * 0.26
    if (sun.castShadow) {
      sun.target.position.copy(position(g.p.s + 19))
      sun.position.copy(sun.target.position).add(solar)
    }
    scene.environmentIntensity = 1.09 - 0.16 * k
    spot.position.copy(p.localToWorld(new T.Vector3(0, 0.762, 2.4)))
    spot.target.position.copy(p.localToWorld(new T.Vector3(0, -0.8, 24)))
    spot.intensity = 460 * k + fog * 140
    if (quality > 0 && ++frames > 12 && time - last > (quality === 2 ? 0.62 : 1.65)) {
      last = time
      frames = 0
      probe.position.copy(p.position)
      probe.position.y += 1.36
      const clear = gl.autoClear,
        shadows = gl.shadowMap.autoUpdate
      try {
        gl.shadowMap.autoUpdate = false
        gl.autoClear = true
        probe.update(gl, scene)
      } finally {
        gl.autoClear = clear
        gl.shadowMap.autoUpdate = shadows
      }
      let next = pm.fromCubemap(cube.texture)
      scene.environment = next.texture
      env.dispose()
      env = next
    }
  }
  return {
    update,
    dispose() {
      scene.environment = null
      scene.fog = null
      scene.remove(hemi, sun, spot, spot.target, sky, lightPool, pool2)
      scene.remove(sun.target)
      sun.shadow.dispose()
      sky.geometry.dispose()
      sky.material.dispose()
      env.dispose()
      pm.dispose()
      cube.dispose()
      csm?.lights.forEach((l) => l.shadow.dispose())
      csm?.remove()
      csm?.dispose()
      if (csm)
        scene.traverse((o) => {
          if (o.material?.userData.compileSurface) {
            o.material.onBeforeCompile = o.material.userData.compileSurface
            o.material.needsUpdate = true
          }
        })
      gl.shadowMap.enabled = false
    },
  }
}
