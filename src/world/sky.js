import * as T from 'three'
import { clouds } from './landscape'
export function firmament() {
  return new T.Mesh(
    new T.SphereGeometry(2900, 40, 22),
    new T.ShaderMaterial({
      uniforms: {
        cloud: { value: clouds() },
        wet: { value: 0 },
        fog: { value: 0 },
        night: { value: 0 },
        clock: { value: 0 },
        flash: { value: 0 },
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform sampler2D cloud;
  uniform float wet,fog,night,clock,flash;
  void main(){
   vec3 d=normalize(dir);float h=max(d.y,0.);
   vec3 sun=normalize(vec3(.48,.16,1.));
   float r=length(d-sun),a=exp(-r*3.1);
   vec3 sky=mix(vec3(1.,.51,.318),vec3(.11,.31,.64),smoothstep(.0,.56,h));
   sky=mix(sky,vec3(.032,.086,.211),smoothstep(.4,.96,h));
   sky+=a*vec3(1.,.62,.26);
   vec3 dusk=mix(vec3(.082,.081,.198),vec3(.003,.005,.028),smoothstep(0.,.44,h));
   sky=mix(sky,dusk,night);
   vec2 st=d.xz/(h+.12)*vec2(.16,.26)+vec2(.002,.0008)*clock;
   float n=texture2D(cloud,st).r*.74+texture2D(cloud,st*2.7-.02).r*.26;
   float c=smoothstep(.417,.64,n+.136*wet)*smoothstep(.0,.11,h);
   vec3 col=mix(vec3(.98,.52,.373),vec3(.19,.235,.355),smoothstep(.426,.65,n));
   col+=vec3(.951,.53,.27)*a;
   sky=mix(sky,mix(col,vec3(.04,.057,.118),night),c);
   sky=mix(sky,vec3(.22,.269,.342),wet*.48*(1.-night));
   sky+=vec3(1.,.69,.325)*(.79*exp(-r*9.)+5.*(1.-smoothstep(.021,.024,r)))*(1.-wet)*(1.-c*.95);
   sky=mix(sky,vec3(.57,.663,.78),fog*.91);
   sky+=vec3(.57,.74,1.)*flash;
   gl_FragColor=vec4(sky,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
    }),
  )
}
