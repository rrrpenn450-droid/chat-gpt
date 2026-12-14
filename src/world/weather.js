import * as T from 'three'
import { CSM } from 'three/addons/csm/CSM.js'
import { tunnel } from './track'
import { reflectionMap } from './env'
const skyVS = `varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const skyFS = `uniform sampler2D pic; uniform float wet,fog;varying vec3 dir;
 void main(){
 vec3 d=normalize(dir);float x=atan(d.x,d.z)*.15915494;
 vec2 uv=vec2(.413+x*3.1,.51+asin(d.y)*1.15);
 uv.x=abs(fract(uv.x*.5)*2.-1.);
 vec3 sky=texture2D(pic,vec2(.085+uv.x*.707,clamp(uv.y,.502,.997))).rgb;
 sky=mix(sky,vec3(.17,.18,.22),(1.-smoothstep(.39,.49,uv.y)));
 sky=mix(sky,vec3(.158,.34,.64),smoothstep(.91,.995,uv.y));
 sky=mix(sky,sky*.033+vec3(.002,.003,.022),wet);
 sky=mix(sky,vec3(.56,.64,.74),fog*.91);
 gl_FragColor=vec4(sky*1.38,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`
export function climate(scene, gl, cam, img, world, models, quality) {
  const hemi = new T.HemisphereLight(0xfffaff, 0xaaa3b6, 1.82),
    sun = new T.DirectionalLight(0xffdfbd, 3.54)
  const spot = new T.SpotLight(0xd0eeff, 0, 85, 0.475, 0.59, 1.54)
  const sky = new T.Mesh(
    new T.SphereGeometry(1600, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { pic: { value: img }, wet: { value: 0 }, fog: { value: 0 } },
      vertexShader: skyVS,
      fragmentShader: skyFS,
    }),
  )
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
    mats.forEach((m) => csm.setupMaterial(m))
  } else scene.add(sun)
  const pm = new T.PMREMGenerator(gl),
    cube = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType }),
    probe = new T.CubeCamera(0.23, 2100, cube)
  // The reflection pass only needs the sky, foliage, petals and luminous signage.
  sky.layers.enable(2)
  probe.layers.set(2)
  world.root.traverse((o) => {
    if (o.isInstancedMesh && (o.material.isMeshBasicMaterial || o.material.isMeshLambertMaterial))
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
    const wet = g.wet,
      fog = g.fog
    const p = models[0]
    sky.position.copy(cam.position)
    sky.material.uniforms.wet.value = wet
    sky.material.uniforms.fog.value = fog
    tunnelDim = T.MathUtils.damp(tunnelDim, +tunnel(g.p.s), 5, dt)
    const k = Math.max(wet, tunnelDim)
    scene.fog.color
      .copy(amber)
      .lerp(night, k)
      .lerp(mist, fog * (1 - tunnelDim))
    scene.fog.density = 0.00184 + wet * 0.0024 + fog * 0.012
    hemi.intensity = 2.12 - 1.42 * k
    hemi.color.set(0xfff6f7).lerp(cold, k)
    sun.intensity = 3.47 * (1 - 0.89 * k - 0.76 * fog * (1 - k))
    sun.color.copy(daylight).lerp(cold, k + fog * (1 - k))
    if (csm) {
      csm.lights.forEach((l) => {
        l.color.copy(sun.color)
        l.intensity = sun.intensity
      })
      csm.update()
    }
    world.road.roughness = 0.985 - wet * 0.65 - fog * 0.27
    world.road.metalness = 0.22 + wet * 0.39
    scene.environmentIntensity = 1.09 - 0.38 * k
    spot.position.copy(p.localToWorld(new T.Vector3(0, 0.762, 2.4)))
    spot.target.position.copy(p.localToWorld(new T.Vector3(0, -0.8, 24)))
    spot.intensity = 460 * k + fog * 140
    if (quality > 0 && ++frames > 12 && time - last > (quality === 2 ? 0.32 : 1.45)) {
      last = time
      frames = 0
      probe.position.copy(p.position)
      probe.position.y += 1.36
      const clear = gl.autoClear
      gl.autoClear = true
      probe.update(gl, scene)
      gl.autoClear = clear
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
      scene.remove(hemi, sun, spot, spot.target, sky)
      sky.geometry.dispose()
      sky.material.dispose()
      env.dispose()
      pm.dispose()
      cube.dispose()
      csm?.lights.forEach((l) => l.shadow.dispose())
      csm?.remove()
      csm?.dispose()
      gl.shadowMap.enabled = false
    },
  }
}
