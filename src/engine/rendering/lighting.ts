import * as T from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { seeded } from '../townSurfaces';
import type { GameState } from '../../types/game';

// Directional maps are orthographic. Find the mean occluder depth, then grow
// the penumbra with separation in light space. No global ShaderChunk mutation.
const contactFilter = `
float diskAngle=6.2831853*fract(dot(floor(shadowCoord.xy*shadowMapSize),vec2(.75487766,.56984029)));
vec2 disk=vec2(cos(diskAngle),sin(diskAngle));
mat2 rot=mat2(-.737369,.67549,-.67549,-.737369);
vec2 texel=1.0/shadowMapSize;
float sumBlocker=0.,countBlocker=0.;
for(int j=0;j<7;j++){
  float r=sqrt(float(j)/7.)*2.65;
  float zBlock=texture2D(shadowMap,shadowCoord.xy+texel*disk*r).r;
  float hit=step(zBlock+.00005,shadowCoord.z);
  sumBlocker+=hit*zBlock;
  countBlocker+=hit;
  disk=rot*disk;
}
if(countBlocker>0.){
  float penumbra=clamp((shadowCoord.z-sumBlocker/countBlocker)*shadowMapSize.x*.039,.91,4.6);
  float lit=0.;
  for(int j=0;j<12;j++){
    vec2 offset=disk*sqrt((float(j)+.5)/12.)*penumbra*texel;
    float blocker=texture2D(shadowMap,shadowCoord.xy+offset).r;
    lit+=smoothstep(-.000095,.000095,blocker-shadowCoord.z);
    disk=rot*disk;
  }
  shadow=lit/12.;
}
`;
const shadows = T.ShaderChunk.shadowmap_pars_fragment.replace(
  'shadow = step( shadowCoord.z, depth );',
  contactFilter,
);
const installed = new WeakSet<T.Material>();
export function lightMaterials(root: T.Object3D) {
  root.traverse((node) => {
    if (!(node instanceof T.Mesh) || !node.material) return;
    for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
      if (!(m instanceof T.MeshStandardMaterial) || installed.has(m)) continue;
      const kind = m.userData.translucentLeaf ? 'leaf' : m.userData.skin ? 'skin' : 'opaque';
      if (!node.receiveShadow && kind === 'opaque') continue;
      installed.add(m);
      const previous = m.onBeforeCompile,
        key = m.customProgramCacheKey();
      m.customProgramCacheKey = () => key + '|town-light-' + kind;
      m.onBeforeCompile = (shader, renderer) => {
        previous.call(m, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', shadows);
        if (kind === 'opaque') return;
        // Thin-surface scattering approximation, tinted forward scattering for
        // translucent leaf edges and much shorter red diffusion for skin.
        const scattering = kind === 'leaf' ? 'vec3(.34,.48,.15)' : 'vec3(.155,.067,.045)';
        const light = T.ShaderChunk.lights_physical_pars_fragment.replace(
          'vec3 irradiance = dotNL * directLight.color;',
          `
         vec3 irradiance = dotNL * directLight.color;
         float backLit=max(0.,dot(-geometryNormal,directLight.direction));
         float forwardLight=pow(max(0.,dot(-directLight.direction,geometryViewDir)),4.);
         reflectedLight.directDiffuse+=BRDF_Lambert(material.diffuseContribution)*directLight.color*${scattering}*(.13+.87*backLit)*(.48+forwardLight);
       `,
        );
        shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>', light);
      };
      m.needsUpdate = true;
    }
  });
}

const vapourFragment = `
varying vec3 local;
uniform float clock;
uniform vec3 tint;
uniform mat4 modelMatrix;
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+31.32);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec2 a=vec2(0.,1.);
 return mix(mix(mix(hash3(i),hash3(i+a.yxx),f.x),mix(hash3(i+a.xyx),hash3(i+a.yyx),f.x),f.y),
 mix(mix(hash3(i+a.xxy),hash3(i+a.yxy),f.x),mix(hash3(i+a.xyy),hash3(i+a.yyy),f.x),f.y),f.z);
}
void main(){
 vec3 ray=normalize(local-(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz);
 if(isOrthographic)ray=normalize(mat3(inverse(modelMatrix))*(-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z)));
 float opacity=0.;
 for(int i=0;i<11;i++){
   vec3 p=local-ray*((float(i)+.45)*.107);
   float h=p.y+.5;
   if(h<=0.||h>=1.||abs(p.x)>.5||abs(p.z)>.5)continue;
   p.xz+=vec2(.075*sin(6.*h-clock*1.4),.059*cos(8.*h-clock*1.2));
   float plume=1.-smoothstep(.012,.074+.36*h,length(p.xz));
   float mist=noise3(p*vec3(8.,5.,8.)-vec3(0.,clock*1.7,0.));
   opacity+=plume*mist*smoothstep(0.,.12,h)*(1.-h);
 }
 gl_FragColor=vec4(tint,1.-exp(-opacity*.31));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

export function atmosphere(scene: T.Scene) {
  RectAreaLightUniformsLib.init();
  const key = new T.RectAreaLight('#ffe5c1', 1.6, 6.5, 4.7);
  const steam = new T.Mesh(
    new T.BoxGeometry(1, 1, 1),
    new T.ShaderMaterial({
      uniforms: { clock: { value: 0 }, tint: { value: new T.Color('#fff8e9') } },
      transparent: true,
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 local;void main(){local=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: vapourFragment,
    }),
  );
  const points = new T.BufferGeometry(),
    rng = seeded(93);
  points.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 360 * 3 }, () => rng()),
      3,
    ),
  );
  const dust = new T.Points(
    points,
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { time: { value: 0 }, span: { value: 0 }, light: { value: 0 }, height: { value: 0 } },
      vertexShader: `
   uniform float time,span,light,height;
   varying float bright;
   void main(){
    vec3 p=position;
    float phase=position.z*84.+time*.74;
    p.xz=fract(p.xz+vec2(time*.012,0.))-.5;
    p.y=fract(p.y+time*.038);
    vec3 offset=p*vec3(span,height,span)+vec3(.35*cos(phase),.15*sin(phase),.27*sin(phase));
    vec4 v=modelViewMatrix*vec4(offset,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=(1.7+position.x*1.9)*clamp(23./max(1.,-v.z),.7,1.5);
    bright=(.48+.43*cos(phase))*light*smoothstep(0.,.21,p.y)*(1.-smoothstep(.62,1.,p.y))*(1.-smoothstep(.27,.5,length(p.xz)));
   }`,
      fragmentShader: `varying float bright;void main(){
    gl_FragColor=vec4(1.,.81,.41,bright*(1.-smoothstep(.025,.5,length(gl_PointCoord-.5))));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
    }),
  );
  dust.frustumCulled = false;
  const steamLight = new T.PointLight('#ffb962', 0, 5);
  scene.add(key, steam, dust, steamLight);
  return {
    update(
      s: GameState,
      time: number,
      target: T.Vector3,
      sun: number,
      interior: boolean,
      shower: T.Group | null,
      hob: T.Vector3 | null,
    ) {
      const quality = s.settings.graphicsQuality,
        high = quality === 'Ultra' || quality === 'High';
      const outdoors = s.scene === 'outdoors';
      const cafe = ['cafe_rosa', 'red_lion', 'tandoori', 'shop'].includes(s.scene);
      const home = s.scene === 'home';
      const powered = !home || s.electricMeter > 0 || s.hasDirectDebitElectric;

      key.visible = high;
      key.position.set(-3, 6, 4).add(target);
      key.lookAt(target);
      key.intensity = interior ? (powered && (!home || s.lightsOn) ? 1.52 : 0.32) : 0.22 * sun;
      key.color.set(interior ? '#ffdfb5' : '#ebf6ff');
      steamLight.position.set(0, 2.05, s.scene === 'shop' ? -1.6 : -2.65);
      steamLight.intensity = cafe ? 1.84 : 0;
      steamLight.visible = high && interior;
      const showering = home && shower?.visible;
      const cooking = home && hob && Date.now() - (s.lastCookedAt ?? 0) < 8400;
      steam.visible = quality !== 'Low' && !!(showering || cooking || cafe);
      if (steam.visible) {
        steam.scale.setScalar(cafe ? 1.07 : 1.45);
        if (showering && shower) {
          steam.position.copy(shower.position);
          steam.position.y = 1.84;
        } else if (cooking && hob) steam.position.set(0, 0.72, 0).add(hob);
        else steam.position.set(1.45, 1.97, cafe && s.scene === 'shop' ? -1.6 : -2.42);
        steam.material.uniforms.clock.value = time;
      }
      dust.visible = high && (interior || outdoors) && s.weather !== 'Stormy';
      if (dust.visible) {
        const u = dust.material.uniforms;
        u.time.value = time;
        u.span.value = interior ? 12 : 32;
        u.height.value = interior ? 3.2 : 5;
        u.light.value = interior ? 0.32 : sun < 0.3 ? 1.22 : 0.61;
        dust.position.set(target.x, 0, target.z);
      }
    },
    dispose() {
      scene.remove(key, steam, dust, steamLight);
      for (const m of [dust, steam]) {
        m.material.dispose();
        m.geometry.dispose();
      }
      key.dispose();
      steamLight.dispose();
    },
  };
}
