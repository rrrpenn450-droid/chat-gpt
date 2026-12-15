import { garageWeather } from './garageWeather'
import { rainAmount, seasons } from '../world/seasons'
import React, { use, useMemo, useLayoutEffect } from 'react'
import * as T from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { makeCar, paintCar } from '../cars/car'
import { loadCarModels } from '../cars/imported'
import { autos } from '../cars/specs'
import { preloadSurfaces } from '../world/textures'
import { reflectionMap } from '../world/env'
export function dispose(root) {
  root.dashboard?.dispose()
  const mats = new Set()
  root.traverse((o) => {
    o.geometry?.dispose()
    if (o.material) mats.add(o.material)
  })
  mats.forEach((m) => m.dispose())
}
function lights(scene) {
  let sun = new T.DirectionalLight(0xffefdd, 3.8)
  sun.position.set(6, 7, 3)
  let rim = new T.DirectionalLight(0xffc096, 4)
  rim.position.set(-5, 3, -4)
  scene.add(sun, rim, new T.HemisphereLight(0xfffaff, 0x8990aa, 1.52))
}
export function GarageScene({ id, config, rotation, weatherId }) {
  const downloaded = use(loadCarModels())
  use(preloadSurfaces())
  const { gl, scene, camera, size } = useThree(),
    img = useTexture('/fuji.webp').image
  const cars = useMemo(() => autos.map((a, i) => makeCar(i, config[i], false, downloaded[i])), [])
  const car = cars[id],
    stage = useMemo(() => new T.Group(), [])
  const air = useMemo(garageWeather, [])
  const rt = useMemo(() => new T.WebGLRenderTarget(640, 360), [])
  const mirror = useMemo(
    () =>
      new T.Mesh(
        new T.PlaneGeometry(30, 30),
        new T.ShaderMaterial({
          uniforms: { t: { value: rt.texture }, size: { value: new T.Vector2() } },
          transparent: true,
          depthWrite: false,
          vertexShader:
            'varying vec3 p; void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
          fragmentShader: `varying vec3 p;uniform vec2 size;uniform sampler2D t;
  void main(){vec2 uv=gl_FragCoord.xy/size;float rnd=fract(sin(dot(floor(p.xz*vec2(61.,274.)),vec2(12.99,78.233)))*43758.5);
  vec4 c=texture2D(t,uv+vec2(.002,.021)*(rnd-.5));gl_FragColor=vec4(c.rgb*.45,c.a*(.16+.2*rnd)); 
  #include <colorspace_fragment>
  }`,
        }),
      ),
    [],
  )
  useLayoutEffect(() => {
    let env = reflectionMap(gl, img)
    scene.environment = env.texture
    scene.environmentIntensity = 1.44
    lights(stage)
    stage.add(air.flakes)
    scene.add(stage)
    mirror.rotation.x = -Math.PI / 2
    mirror.position.y = -0.015
    scene.add(mirror)
    const mini = new T.Scene()
    mini.environment = env.texture
    mini.environmentIntensity = 1.56
    lights(mini)
    const cam = new T.PerspectiveCamera(14.2, 2.52, 0.05, 95)
    cam.position.set(9.26, 2.45, 4.7)
    cam.lookAt(0, 0.63, 0)
    const thumb = new T.WebGLRenderTarget(440, 175)
    thumb.texture.colorSpace = T.SRGBColorSpace
    const pixels = new Uint8Array(440 * 175 * 4)
    cars.forEach((car, i) => {
      mini.add(car)
      gl.setRenderTarget(thumb)
      gl.render(mini, cam)
      gl.readRenderTargetPixels(thumb, 0, 0, 440, 175, pixels)
      const out = document.querySelector('#car' + i)
      if (out) {
        const c = out.getContext('2d'),
          im = c.createImageData(440, 175)
        for (let j = 0; j < 175; j++)
          im.data.set(pixels.subarray(j * 1760, (j + 1) * 1760), (174 - j) * 1760)
        c.putImageData(im, 0, 0)
      }
      mini.remove(car)
    })
    gl.setRenderTarget(null)
    thumb.dispose()
    return () => {
      scene.remove(stage, mirror)
      scene.environment = null
      env.dispose()
      rt.dispose()
      dispose(mirror)
      cars.forEach(dispose)
    }
  }, [])
  useLayoutEffect(() => {
    stage.add(car)
    return () => stage.remove(car)
  }, [car])
  useLayoutEffect(() => {
    paintCar(car, config[id])
  }, [car, config])
  useFrame(({ clock }, dt) => {
    const a = size.width / size.height,
      mobile = a < 0.93
    camera.clearViewOffset()
    camera.fov = (2 * Math.atan(Math.max(0.216, (mobile ? 0.286 : 0.361) / a)) * 180) / Math.PI
    camera.position.set(7.41, 2.14, 7.36)
    camera.lookAt(0, 0.666, 0)
    camera.setViewOffset(
      size.width,
      size.height,
      -size.width * (mobile ? 0.015 : 0.144),
      size.height * (mobile ? 0.048 : 0.017),
      size.width,
      size.height,
    )
    gl.getDrawingBufferSize(mirror.material.uniforms.size.value)
    car.rotation.y =
      rotation.current.angle + (rotation.current.drag ? 0 : 0.058 * Math.sin(clock.elapsedTime * 0.28))
    const weather = seasons[weatherId]
    const rain = rainAmount(weather.wet, weather.snow)
    car.wipe(clock.elapsedTime, rain, false)
    car.rain(clock.elapsedTime, rain)
    air.flakes.visible = false
    mirror.visible = false
    car.scale.y = -1
    gl.setRenderTarget(rt)
    gl.render(scene, camera)
    gl.setRenderTarget(null)
    car.scale.y = 1
    mirror.visible = true
    air.flakes.visible = true
    air.update(clock.elapsedTime, weatherId)
  })
  return null
}
