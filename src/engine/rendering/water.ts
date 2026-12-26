import * as T from 'three';
import { field, texture } from './surface';

export type View = T.PerspectiveCamera | T.OrthographicCamera;

// Reflect position, forward and up independently. Clip against the surface
// in the reflected camera's near plane for both isometric and perspective views.
export function mirrorView(camera: View, mirror: View, level: number) {
  camera.updateMatrixWorld();
  const d = camera.getWorldDirection(new T.Vector3());
  mirror.position.copy(camera.position);
  mirror.position.y = 2 * level - camera.position.y;
  mirror.up.setFromMatrixColumn(camera.matrixWorld, 1);
  mirror.up.y *= -1;
  d.y *= -1;
  mirror.lookAt(d.add(mirror.position));
  mirror.updateMatrixWorld();
  const clip = new T.Plane(new T.Vector3(0, 1, 0), -level - 0.012).applyMatrix4(mirror.matrixWorldInverse);
  const c = new T.Vector4(clip.normal.x, clip.normal.y, clip.normal.z, clip.constant);
  const opposite = new T.Vector4(Math.sign(c.x) || 1, Math.sign(c.y) || 1, 1, 1).applyMatrix4(
    camera.projectionMatrixInverse,
  );
  const denom = c.dot(opposite);
  if (denom < 1e-5) return false;
  c.multiplyScalar(2 / denom);
  const projection = mirror.projectionMatrix.copy(camera.projectionMatrix),
    m = projection.elements;
  for (let i = 0; i < 4; i++) m[i * 4 + 2] = c.getComponent(i) - m[i * 4 + 3];
  mirror.projectionMatrixInverse.copy(projection).invert();
  return true;
}

export function flowMap() {
  const size = 128,
    data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const u = (i % size) / size,
      v = Math.floor(i / size) / size;
    const curl = field(u, v, 4) * 4.2;
    data.set(
      [128 + 108 * Math.cos(curl), 128 + 102 * Math.sin(curl), 255 * field(u, v, 23), 255 * field(u, v, 7)],
      i * 4,
    );
  }
  return texture(data, size);
}

export class WaterView {
  private frustum = new T.Frustum();
  private view = new T.PerspectiveCamera();
  private classic = new T.OrthographicCamera();
  private pond = new T.Sphere(new T.Vector3(-19.2, 0.29, 18.8), 3.06);
  private canal = new T.Box3(new T.Vector3(-160, 0.05, 60.57), new T.Vector3(160, 0.19, 67.43));
  private proj = new T.Matrix4();
  readonly reflectVP = new T.Matrix4();
  readonly target = new T.WebGLRenderTarget(1, 1);
  readonly flow = flowMap();
  update(r: T.WebGLRenderer, scene: T.Scene, cam: View, ultra: boolean, software: boolean, focusZ: number) {
    cam.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.proj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    // A very wide view may include both planes. Centre the clipped pass
    // on the one in focus, so nearby reflections stay attached to the bank.
    const pond = this.frustum.intersectsSphere(this.pond);
    const canal = this.frustum.intersectsBox(this.canal);
    const level = pond && (!canal || focusZ < 41.4) ? 0.29 : canal ? 0.122 : 0;
    if (!level || cam.position.y < level) return 0;
    const mirrored = cam instanceof T.OrthographicCamera ? this.classic : this.view;
    if (!mirrorView(cam, mirrored, level)) return 0;
    this.reflectVP.multiplyMatrices(mirrored.projectionMatrix, mirrored.matrixWorldInverse);
    const ratio = r.domElement.width / Math.max(1, r.domElement.height);
    const width = Math.max(96, Math.min(software ? 320 : ultra ? 928 : 580, Math.ceil(r.domElement.width * 0.56)));
    this.target.setSize(width, Math.max(64, Math.min(768, Math.round(width / ratio))));
    const prev = r.getRenderTarget(),
      auto = r.shadowMap.autoUpdate,
      needs = r.shadowMap.needsUpdate;
    try {
      r.shadowMap.autoUpdate = false;
      r.shadowMap.needsUpdate = false;
      r.setRenderTarget(this.target);
      r.render(scene, mirrored);
    } finally {
      r.setRenderTarget(prev);
      r.shadowMap.autoUpdate = auto;
      r.shadowMap.needsUpdate = needs;
    }
    return level;
  }
}

// Reconstruct the visible water footprint from scene depth. This keeps ducks,
// bridges, banks and the island in front of the ripples, without a second
// refraction render or a recursive reflection pass.
export const waterGLSL = `
uniform sampler2D uMirror,uFlow,uWaves;
uniform mat4 uReflectVP;
uniform float uWater,uRain;
uniform vec2 uDucks[5];
vec2 waves(vec2 p,vec2 flow,float t){
 float a=fract(t),b=fract(t+.5);
 vec2 w1=texture2D(uWaves,p-flow*a).xy;
 vec2 w2=texture2D(uWaves,p-flow*b+vec2(.37,.18)).xy;
 return mix(w1,w2,abs(2.*a-1.))*2.-1.;
}
vec3 waterSurface(vec3 base,vec3 world,vec3 ray){
 if(uWater==0.||ray.y>=-.003)return base;
 bool pond=world.z<39.;
 float level=pond?.29:.122;
 if(world.y>=level)return base;
 vec3 p=world+ray*((level-world.y)/ray.y);
 vec2 delta=p.xz-vec2(-19.2,18.8);
 float edge=pond?3.035-length(delta):3.42-abs(p.z-64.);
 if(edge<0.||abs(p.x)>160.)return base;
 vec2 uv=p.xz;
 vec4 noise=texture2D(uFlow,uv*.105);
 vec2 flow=(noise.rg*2.-1.)*.12+(pond?vec2(.021):vec2(.38,.015));
 float t=uClock*.39;
 vec2 bendFlow=(noise.ba-.5)*.095;
 vec2 n=waves(uv*.23+bendFlow,flow,t)+waves(mat2(.6,.8,-.8,.6)*uv*.54+vec2(.2,.4),flow.yx*.57,t*.79)*.47;
 n*=.64+.82*uRain;
 // Each paddling duck emits expanding rings that displace both the
 // reflected image and the refracted stream bed.
 float wake=0.;
 if(pond)for(int i=0;i<5;i++){
   vec2 radial=uv-uDucks[i];
   float d=length(radial);
   float wave=sin(24.*d-uClock*4.-float(i));
   float falloff=smoothstep(.12,.25,d)*(1.-smoothstep(.32,1.08,d));
   n+=.12*wave*falloff*radial/max(.001,d);
   wake+=pow(max(0.,wave),5.)*falloff;
 }
 vec3 N=normalize(vec3(n.x*.36,1.,n.y*.36));
 float facing=clamp(dot(-ray,N),0.,1.);
 float fresnel=.32+.59*pow(1.-facing,2.5);
 vec4 q=uReflectVP*vec4(p,1.);
 vec2 reflected=q.xy/max(.0001,q.w)*.5+.5+n*.031;
 vec3 reflectedColour=texture2D(uMirror,clamp(reflected,.001,.999)).rgb;
 vec2 bend=clamp(vUv+.022*n*smoothstep(.0,.27,edge),.001,.999);
 vec3 bent=(uCamera*vec4(viewAt(bend),1.)).xyz;
 if(bent.y>level+.01)bend=vUv;
 vec3 below=texture2D(uImage,bend).rgb;
 vec3 lagoon=mix(vec3(.004,.071,.086),vec3(.011,.276,.32),.14+.75*uDay);
 float sparkle=smoothstep(.957,1.,dot(reflect(ray,N),uSun));
 float caustic=pow(max(0.,1.-abs(sin(uv.x*6.+t+n.y*6.)+sin(uv.y*5.-2.*t+n.x*6.))),6.);
 float foam=1.-smoothstep(.006,.025+.145*noise.b,edge+.054*n.x);
 vec3 water=mix(lagoon,below,.21+.075*noise.a);
 water+=vec3(.063,.136,.107)*caustic*uDay;
 water=mix(water,reflectedColour*vec3(.73,.94,1.),fresnel);
 water+=uDay*(vec3(1.,.88,.68)*pow(sparkle,7.)*(.16+.62*noise.b)+vec3(.16,.27,.28)*pow(max(n.y,0.),2.));
 return water+vec3(.48,.69,.64)*(foam+.35*wake)*(.14+.66*uDay);
}
`;
