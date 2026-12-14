import * as T from 'three'
import { length, position, tunnel } from './track'

const sourceCount = 18
const bridgeTint = new T.Color(0.045, 1.65, 3.2)
const rodLength = 12

export function wetRoad(road, fixtures) {
  const sources = [...fixtures]
  for (const side of [-1, 1]) {
    const start = 0.665 * length,
      end = 0.759 * length
    for (let s = start; s < end; s += rodLength) {
      sources.push({
        a: position(s, side * 10.33, 4.13),
        b: position(Math.min(s + rodLength, end), side * 10.33, 4.13),
        color: bridgeTint,
        radius: 0.12,
      })
    }
  }
  const u = {
    wetness: { value: 0 },
    wetTime: { value: 0 },
    lightStart: { value: Array.from({ length: sourceCount }, () => new T.Vector4()) },
    lightEnd: { value: Array.from({ length: sourceCount }, () => new T.Vector3()) },
    lightTint: { value: Array.from({ length: sourceCount }, () => new T.Color(0)) },
  }
  const compile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `
      #include <common>
      varying vec3 asphaltPoint;
    `,
      )
      .replace(
        '#include <worldpos_vertex>',
        `
      #include <worldpos_vertex>
      asphaltPoint = (modelMatrix * vec4(transformed, 1.)).xyz;
    `,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `
      #include <common>
      varying vec3 asphaltPoint;
      uniform float wetness, wetTime;
      uniform vec4 lightStart[${sourceCount}];
      uniform vec3 lightEnd[${sourceCount}], lightTint[${sourceCount}];

      float waterHash(vec2 q) {
        return fract(sin(dot(mod(q, 391.0), vec2(127.1, 311.7))) * 43758.5453);
      }
      float waterNoise(vec2 q) {
        vec2 i = floor(q), f = fract(q);
        f = f*f*(3.-2.*f);
        return mix(mix(waterHash(i), waterHash(i+vec2(1,0)),f.x),
          mix(waterHash(i+vec2(0,1)), waterHash(i+1.), f.x), f.y);
      }
      vec3 reflectedLights(vec3 p, vec3 ray, float puddle) {
        vec3 light = vec3(0.);
        for (int i=0; i<${sourceCount}; ++i) {
          vec4 lamp = lightStart[i];
          if (lamp.w <= 0.) continue;
          vec3 delta = lamp.xyz - p, axis = lightEnd[i] - lamp.xyz;
          // Closest point on the luminous shape to the reflected camera ray.
          vec3 across = axis - ray * dot(ray, axis);
          vec3 offset = delta - ray * dot(ray, delta);
          float t = clamp(-dot(offset, across) / max(.0001,dot(across,across)), 0., 1.);
          vec3 sight = delta + t * axis;
          float d = dot(sight, ray);
          if (d <= 0.) continue;
          vec3 error = sight - ray * d;
          float spread = lamp.w + d * mix(.039, .0031, puddle);
          float mirror = exp(-dot(error,error)/(spread*spread));
          float gloss = exp(-dot(error,error)/(4.0*spread*spread));
          light += lightTint[i] * (mirror * .91 + gloss * .18) / (1. + d*d*.00052);
        }
        return light;
      }
    `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      vec2 asphalt = asphaltPoint.xz;
      float basin = waterNoise(asphalt * vec2(.37,.52)) * .77 +
                    waterNoise(asphalt * 1.03) * .19 + waterNoise(asphalt * 4.5) * .04;
      float water = smoothstep(.47, .67, basin + wetness * .11) * wetness;
      roughnessFactor = mix(max(.21, roughnessFactor), .078, water);
      diffuseColor.rgb *= 1. - .43 * water;
    `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      normal = normalize(mix(normal, nonPerturbedNormal, .90 * water));
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      if (water > .03) {
        vec3 worldN = normalize(transpose(mat3(viewMatrix)) * nonPerturbedNormal);
        vec2 wave = vec2(sin(asphalt.y*5.7 + asphalt.x*1.1 + wetTime*8.),
          cos(asphalt.x*7.4 - asphalt.y*.63 - wetTime*6.));
        float ripple = sin(waterNoise(asphalt*2.7)*31. - wetTime*14.);
        worldN = normalize(worldN + vec3(wave.x, 0., wave.y) * (.004 + .002*ripple));
        vec3 towardEye = normalize(cameraPosition - asphaltPoint);
        float fresnel = .19 + .81 * pow(1. - max(0., dot(worldN,towardEye)), 4.);
        vec3 ray = reflect(-towardEye,worldN);
        outgoingLight += reflectedLights(asphaltPoint,ray,water) * water * fresnel * .86;
      }
      #include <opaque_fragment>
    `,
      )
  }
  const focus = new T.Vector3(1e5, 0, 0)
  const chosen = []
  const nearestLamp = new T.Vector3()
  const illuminant = { value: nearestLamp }
  return {
    illuminant,
    install(csm) {
      const shadowHook = csm ? road.onBeforeCompile : null
      road.onBeforeCompile = function (shader, renderer) {
        shadowHook?.call(this, shader, renderer)
        compile(shader)
      }
      road.customProgramCacheKey = () => 'fuji-wet-road-' + !!csm
      road.needsUpdate = true
    },
    update(g, camera, models) {
      u.wetness.value = T.MathUtils.smoothstep(g.wet, 0.19, 0.96) * (1 - g.snow * 0.77)
      u.wetTime.value = g.elapsed
      const next = position(g.p.s + (g.p.v < -0.2 ? -17 : 23), g.p.x)
      if (focus.distanceToSquared(next) > 16) {
        focus.copy(next)
        chosen.length = 0
        for (const o of sources) {
          const distance = Math.min(o.a.distanceToSquared(focus), o.b.distanceToSquared(focus))
          if (distance < 145 ** 2) chosen.push({ o, distance })
        }
        chosen.sort((a, b) => a.distance - b.distance)
        const lamp = chosen[0]?.o
        if (lamp) nearestLamp.copy(lamp.a).lerp(lamp.b, 0.5)
        else nearestLamp.copy(focus).y += tunnel(g.p.s) ? 7 : 12
      }
      if (u.wetness.value < 0.03) return
      let used = 0
      const add = (a, b, color, radius) => {
        u.lightStart.value[used].set(a.x, a.y, a.z, radius)
        u.lightEnd.value[used].copy(b)
        u.lightTint.value[used++].copy(color)
      }
      const braking = new T.Color()
      for (let i = 0; i < models.length; i++) {
        const car = models[i]
        if (!car.visible || car.position.distanceToSquared(camera.position) > 85 ** 2) continue
        car.body.updateWorldMatrix(true, false)
        braking.setRGB(g.cars[i].brake ? 5.2 : 1.34, 0.009, 0.026)
        const y = g.cars[i].id === 1 ? 0.57 : 0.64
        for (const side of [-1, 1]) {
          const a = car.body.localToWorld(new T.Vector3(side * 0.48, y, -2.36))
          const b = car.body.localToWorld(new T.Vector3(side * 0.775, y, -2.35))
          add(a, b, braking, 0.084)
        }
      }
      for (const { o, distance } of chosen) {
        if (used >= sourceCount || distance > 145 ** 2) break
        add(o.a, o.b, o.color, o.radius)
      }
      for (let i = used; i < sourceCount; i++) u.lightStart.value[i].w = 0
    },
  }
}

export function lightHalos(root, fixtures) {
  const mat = new T.ShaderMaterial({
    uniforms: { haze: { value: 0.12 } },
    vertexShader: `
      varying vec2 uvHalo;
      varying vec3 tintHalo;
      varying float range;
      void main() {
        vec4 v = viewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
        range = -v.z;
        v.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        v.z += .16;
        gl_Position = projectionMatrix * v;
        uvHalo = uv - .5;
        tintHalo = instanceColor;
      }
    `,
    fragmentShader: `
      uniform float haze;
      varying vec2 uvHalo;
      varying vec3 tintHalo;
      varying float range;
      void main() {
        float r = length(uvHalo) * 2.;
        float halo = (exp(-r*r*5.5) + .21 * exp(-r*r*1.8)) * (1. - smoothstep(.38,1.,r));
        float fog = exp(-range * mix(.008,.015,haze));
        gl_FragColor = vec4(tintHalo,halo*haze*fog);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  })
  const halos = new T.InstancedMesh(new T.PlaneGeometry(), mat, 192)
  halos.setColorAt(0, new T.Color())
  halos.frustumCulled = false
  halos.renderOrder = 6
  root.add(halos)
  const tmp = new T.Object3D(),
    tint = new T.Color(),
    pos = new T.Vector3(),
    face = new T.Vector3()
  function emit(p, color, size, stretch = 1) {
    if (halos.count >= halos.instanceMatrix.count) return
    tmp.position.copy(p)
    tmp.scale.set(size * stretch, size, 1)
    tmp.updateMatrix()
    halos.setMatrixAt(halos.count, tmp.matrix)
    halos.setColorAt(halos.count++, color)
  }
  return (g, cam, models) => {
    halos.count = 0
    mat.uniforms.haze.value = 0.115 + 0.25 * g.wet + 0.24 * g.night + 0.22 * g.fog
    models.forEach((car, i) => {
      if (!car.visible || car.position.distanceToSquared(cam.position) > 100 ** 2) return
      for (const sign of [-1, 1]) {
        for (const direction of [-1, 1]) {
          if (i === 0 && direction === 1 && g.cam === 2 && !['finish', 'photo'].includes(g.phase))
            continue
          car.body.localToWorld(
            pos.set(
              sign * 0.69,
              direction === 1 ? (g.cars[i].id === 1 ? 0.54 : 0.69) : 0.642,
              direction * 2.34,
            ),
          )
          face.copy(cam.position).sub(pos).normalize()
          const dot = face.dot(tmp.position.set(0, 0, direction).applyQuaternion(car.quaternion))
          if (dot < 0.13) continue
          const tail = direction < 0
          if (tail) tint.setRGB(g.cars[i].brake ? 1.53 : 0.46, 0.013, 0.043)
          else
            tint.setRGB(0.63, 1.18, 1.73).multiplyScalar(0.42 + 0.58 * Math.max(g.night, g.fog, g.wet))
          tint.multiplyScalar(Math.min(1, dot * 1.5))
          emit(pos, tint, tail ? 0.97 : 1.56, tail ? 1.5 : 1.18)
        }
      }
    })
    for (const o of fixtures) {
      if (o.a.distanceToSquared(cam.position) > 145 ** 2) continue
      pos.copy(o.a).lerp(o.b, 0.5)
      const span = o.a.distanceTo(o.b)
      emit(pos, o.color, span > 2.5 ? 2.3 : 1.72, 1.15)
    }
    halos.instanceMatrix.needsUpdate = true
    halos.instanceColor.needsUpdate = true
  }
}
