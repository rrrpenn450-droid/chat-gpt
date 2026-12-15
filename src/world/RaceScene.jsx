import { makeRainLens } from './rainLens'
import { rainAmount } from './seasons'
import { EffectPass, ToneMappingMode } from 'postprocessing'
import { skidmarks } from './skidmarks'
import { lineGuide } from './navigation'
import { rearView } from './mirror'
import React, { use, useMemo, useRef, useLayoutEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import {
  BrightnessContrast,
  FXAA,
  Bloom,
  ToneMapping,
  ChromaticAberration,
  Vignette,
  EffectComposer,
  DepthOfField,
} from '@react-three/postprocessing'
import * as T from 'three'
import { preloadSurfaces } from './textures'
import { makeWorld } from './scenery'
import { climate } from './weather'
import { makeCar } from '../cars/car'
import { loadCarModels } from '../cars/imported'
import { sample, position, length, orientation, ramp, tunnel } from './track'
import { tick } from '../sim/physics'
import { engine } from '../sim/audio'
import { cameraView } from './cameras'
import { particles } from './effects'
import { dispose } from '../ui/GarageScene'
function gamepadInput(g, x = 0, gas = 0, brake = 0) {
  const u = Math.max(0, (Math.abs(x) - 0.105) / 0.895)
  g.axis = Math.sign(x) * u * (1.35 - 0.35 * u)
  g.throttle = gas
  g.pedal = brake
}
function displayCar(o, a, g, i, rain, sheltered) {
  o.visible =
    !i || (i && Math.abs(a.s - g.p.s) % length < 210) || Math.abs(a.s - g.p.s) % length > length - 210
  if (!o.visible) return
  o.position.copy(position(a.s, a.x, a.y + 0.001))
  const height = Math.max(0, a.y - ramp(a.s))
  o.contact.position.y = 0.018 - height
  o.contact.material.opacity = 0.84 / (1 + height * 4.4)
  o.contact.scale.setScalar(1 + Math.min(height, 3) * 0.28)
  const floorPitch = ramp(a.s) ? 0.078 : 0
  o.contact.rotation.x = -Math.PI * 0.5 - floorPitch
  o.tyreShadows.forEach((v, j) => {
    v.visible = !a.airborne
    v.position.y = a.wheels[j] + 0.02
    v.rotation.x = -Math.PI * 0.5 - floorPitch
  })
  o.setCabin?.(!i && g.cam === 2 && g.phase !== 'photo' && a.v >= -0.2)
  if (o.importedTail) o.importedTail.emissiveIntensity = a.brake ? 2.8 : 0.65
  if (o.importedHead) o.importedHead.emissiveIntensity = 0.4 + g.night * 1.05 + g.fog * 0.3
  o.reverseLight.color.setRGB(a.v < 0 ? 3 : 0.1, a.v < 0 ? 3 : 0.1, a.v < 0 ? 4 : 0.1)
  orientation(a.s, o.quaternion)
  o.rotateY(-a.yaw)
  const w = a.wheels
  o.body.position.y = a.heave
  o.body.rotation.z = a.bank + a.roll
  o.body.rotation.x = a.pitch + a.slope
  o.pose?.(
    Math.max(-1.32, Math.min(1.32, a.turn * 3 + g.steer * 0.68)),
    g.cam === 2 && g.phase !== 'photo' && a.v >= -0.2,
    g.gloves,
    g.elapsed,
    -a.ax,
  )
  if (o.wing && a.id === 1) o.wing.rotation.x = a.brake ? -1.27 : -a.v * 0.0037
  o.disc.emissive.set(0xff2303).multiplyScalar(i ? +a.brake : 2 * g.heat)
  if (o.importedDiscs) for (const disc of o.importedDiscs) disc.emissive.copy(o.disc.emissive)
  o.stop.color.setRGB(a.brake ? 6 : 1.55, 0.007, 0.021)
  o.wheels.forEach(({ pivot, spin, front, strut }, j) => {
    pivot.rotation.y = front > 0 ? -a.turn : 0
    pivot.position.y = 0.362 + w[j]
    spin.rotation.x = a.spin
    strut.position.y = 0.385 + w[j]
    strut.scale.y = T.MathUtils.clamp(1 + (a.heave - w[j]) * 2.4, 0.55, 1.43)
  })
  o.flames.forEach((f) => {
    f.visible = !i && (g.boost || g.shift > 0.052)
    f.scale.y = 0.68 + 0.33 * Math.sin(g.elapsed * 80)
  })
  o.rain(g.elapsed, rain)
  if (!i) {
    o.wipe(g.elapsed, rain * sheltered, g.cam === 2 && g.phase !== 'photo' && a.v >= -0.2)
    if (g.cam === 2 && o.dashboard) {
      const ctx = o.dashboard.image.getContext('2d')
      ctx.fillStyle = '#060b11'
      ctx.fillRect(0, 0, 384, 144)
      for (let j = 0; j < 24; j++) {
        ctx.fillStyle = j > g.rpm / 365 ? '#163044' : j > 18 ? '#ff365a' : '#46e7ff'
        ctx.fillRect(14 + j * 15, 14, 12, 24)
      }
      ctx.fillStyle = '#243246'
      ctx.fillRect(22, 44, 340, 2)
      ctx.font = 'bold 65px monospace'
      ctx.fillStyle = 'white'
      ctx.fillText(String(Math.round(Math.abs(a.v) * 3.6)).padStart(3, '0'), 40, 100)
      ctx.fillStyle = '#42deff'
      ctx.font = 'bold 26px sans-serif'
      ctx.fillText('KM/H', 160, 98)
      ctx.fillStyle = '#ff3860'
      ctx.font = 'bold 72px sans-serif'
      ctx.fillText(g.gear, 282, 102)
      ctx.font = 'bold 17px monospace'
      ctx.fillStyle = g.assistBrake ? '#ffbf43' : '#c3d8e6'
      ctx.fillText(g.assistBrake ? 'ABS' : Math.round(g.rpm) + ' RPM', 44, 128)
      ctx.fillStyle = '#55c4f7'
      ctx.fillRect(250, 119, 89 * g.nitro, 6)
      o.dashboard.needsUpdate = true
    }
    o.glass.opacity = g.cam === 2 && g.phase !== 'photo' ? 0.12 : 0.864
  }
}
export function RaceScene({ game: g, quality, sound, refresh, blur }) {
  const downloaded = use(loadCarModels())
  use(preloadSurfaces(true))
  const { scene, gl, camera } = useThree(),
    [img, tree] = useTexture(['/fuji.webp', '/sakura.webp'])
  img.colorSpace = tree.colorSpace = T.SRGBColorSpace
  const world = useMemo(() => makeWorld(tree), [])
  const models = useMemo(
    () =>
      g.cars.map((a, i) =>
        makeCar(
          a.id,
          i
            ? {
                color: ['', '#21b4fe', '#ffb518', '#5afdc6', '#cc36ff', '#f4f3fc'][i],
                paint: 0,
                livery: i % 2 ? 2 : 1,
              }
            : g.options,
          i !== 0,
          downloaded[a.id],
        ),
      ),
    [],
  )
  const guide = useMemo(() => lineGuide(world.root), [])
  const fx = useMemo(() => particles(world.root), [])
  const skids = useMemo(() => skidmarks(world.root, world.wet.illuminant), [])
  const rainLens = useMemo(makeRainLens, [])
  const rainPass = useMemo(() => new EffectPass(camera, rainLens), [camera, rainLens])
  const exposure = useRef(1)
  const composer = useRef(),
    sky = useRef(),
    mirror = useRef(),
    last = useRef(0),
    start = useRef(true),
    chrom = useRef(),
    dof = useRef()
  useLayoutEffect(() => {
    g.topography = world.root.userData.topography
    camera.clearViewOffset()
    camera.fov = 55
    camera.updateProjectionMatrix()
    scene.add(world.root, ...models)
    mirror.current = rearView(models[0], gl, scene, g.id)
    return () => {
      mirror.current.dispose()
      rainPass.dispose()
      scene.remove(world.root, ...models)
      ;[world.root, ...models].forEach(dispose)
      engine.mute()
    }
  }, [])
  useLayoutEffect(() => {
    sky.current = climate(scene, gl, camera, img, world, models, quality)
    return () => sky.current.dispose()
  }, [quality])
  useFrame(({ clock }, delta) => {
    const raw = Math.min(0.18, delta),
      time = clock.elapsedTime
    const paused = ['pause', 'photo'].includes(g.phase)
    const dt = paused || !g.ready ? 0 : raw
    if (!g.ready && (!quality || composer.current)) {
      if (start.current) start.current = false
      else g.ready = true
    }
    if (dt > 0) {
      let pad
      try {
        pad = navigator.getGamepads?.()?.[0]
      } catch {}
      const standard = pad?.mapping === 'standard'
      const x = standard ? pad.axes[0] : 0
      gamepadInput(g, x, standard ? pad.buttons[7]?.value : 0, standard ? pad.buttons[6]?.value : 0)
    }
    if (dt > 0) for (let n = Math.ceil(dt * 100), j = 0; j < n; j++) tick(g, dt / n)
    const rain = rainAmount(g.wet, g.snow)
    exposure.current = T.MathUtils.damp(exposure.current, Number(!tunnel(g.p.s)), 1.4, dt)
    models.forEach((car, i) => displayCar(car, g.cars[i], g, i, rain, exposure.current))
    const exterior = g.cam !== 2 || g.p.v < -0.2
    rainLens.uniforms.get('seconds').value = g.elapsed
    rainLens.uniforms.get('airflow').value = Math.min(1, Math.abs(g.p.v) / 55)
    rainLens.uniforms.get('rainfall').value =
      exterior && g.phase !== 'photo' && g.phase !== 'finish' ? rain * exposure.current : 0
    cameraView(camera, g, models[0], paused ? 0 : raw)
    world.cull(camera.position, quality)
    fx(g, camera, dt, time)
    guide(g)
    world.bulbs.forEach((o, i) =>
      o.material.color.set(g.phase !== 'count' ? 0x22ff99 : g.count < 3 - i ? 0xff172c : 0x1d1525),
    )
    world.cones.forEach((o, i) => {
      const c = g.cones[i],
        t = g.time - c.hit
      if (t > 10 && !o.userData.hit) return
      const age = t > 10 ? 0 : Math.min(t, 1.4)
      o.userData.hit = !!age
      o.position.copy(
        position(
          c.s + age * c.speed * 0.29,
          c.x + age * Math.sign(c.x),
          Math.max(0.32, 0.43 + age * 6 - age * 5),
        ),
      )
      o.quaternion.copy(sample(c.s).q)
      o.rotateX(age * 10)
    })
    sky.current.update(g, time, raw)
    skids(g, dt, scene.fog)
    world.halos(g, camera, models)
    mirror.current.update(g, quality)
    if (chrom.current) chrom.current.offset.set(0.00001 + Math.max(0, g.p.v - 60) * 0.000036, 0.00001)
    if (dof.current?.target) dof.current.target.copy(models[0].position)
    engine.update(g, sound)
    if (time - last.current > 0.05 && g.phase !== 'photo' && g.phase !== 'pause') {
      refresh()
      last.current = time
    }
  })
  const exterior = g.cam !== 2 || g.p.v < -0.2
  const wetLens =
    exterior && g.phase !== 'photo' && g.phase !== 'finish' && rainAmount(g.wet, g.snow) > 0.01
  const postprocess = quality > 0 || blur > 0
  return postprocess || wetLens ? (
    <EffectComposer
      ref={composer}
      frameBufferType={
        gl.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
      }
      multisampling={quality === 2 ? 2 : 0}
    >
      {postprocess ? (
        <>
          <Bloom luminanceThreshold={1.04} luminanceSmoothing={0.35} intensity={0.24} mipmapBlur />
          <ToneMapping />
          <BrightnessContrast contrast={0.09} brightness={0.005} />
          <Vignette offset={0.26} darkness={0.36} />
          <FXAA />
          <ChromaticAberration ref={chrom} offset={new T.Vector2(0.0001, 0.0001)} />
        </>
      ) : (
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      )}
      {blur > 0 ? (
        <DepthOfField
          ref={dof}
          target={[0, 0, 0]}
          focusRange={6.7}
          bokehScale={blur * 0.06}
          height={440}
        />
      ) : (
        <></>
      )}
      {wetLens && <primitive object={rainPass} />}
    </EffectComposer>
  ) : null
}
