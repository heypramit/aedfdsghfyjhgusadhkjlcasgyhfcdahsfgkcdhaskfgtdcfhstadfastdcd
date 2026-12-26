import { waterGLSL } from './water';

export const vertex = `
varying vec2 vUv;
void main(){ vUv=uv;gl_Position=vec4(position.xy,0.,1.); }
`;

const depth = `
varying vec2 vUv;
uniform sampler2D uDepth;
uniform mat4 uInvProjection,uCamera;
uniform vec2 uPixel;
uniform vec3 uSun;
uniform float uClock,uDay;
uniform bool uOrtho,uUltra;
vec3 unproject(vec2 uv,float d){
 vec4 v=uInvProjection*vec4(uv*2.-1.,d*2.-1.,1.);
 return v.xyz/v.w;
}
vec3 viewAt(vec2 uv){return unproject(uv,texture2D(uDepth,uv).r);}
vec3 worldRay(vec3 view){return normalize(mat3(uCamera)*(uOrtho?vec3(0.,0.,-1.):view));}
`;

// Half-resolution depth-based GTAO. Reconstruct normals using the shorter
// depth difference at edges. Integrate the visible arc in each slice around
// the projected normal, fading out samples beyond the world-space radius.
export const atmosphereShader =
  depth +
  `
uniform sampler2D uShadow,uNoise;
uniform mat4 uSunVP;
uniform vec4 uLights[4];
uniform float uFog,uOutdoor;
uniform bool uSunMap,uAO;
const float PI=3.14159265;
vec3 shortSide(vec3 p,vec2 uv,vec2 d){
 vec3 a=p-viewAt(uv-d),b=viewAt(uv+d)-p;
 return abs(a.z)<abs(b.z)?a:b;
}
float horizons(vec3 p,vec2 uv,float randomAngle){
 vec3 dx=shortSide(p,uv,vec2(uPixel.x,0.)),dy=shortSide(p,uv,vec2(0.,uPixel.y));
 vec3 n=normalize(cross(dx,dy));
 vec3 eye=uOrtho?vec3(0.,0.,1.):normalize(-p);
 float nv=clamp(dot(n,eye),0.,1.);
 float radius=.86;
 float stride=clamp(radius/max(.0001,length(dx)),3.,62.);
 float ao=0.;
 int slices=uUltra?4:3;
 for(int k=0;k<4;k++){
   if(k>=slices)break;
   float angle=PI*(float(k)+.82*randomAngle)/float(slices);
   vec2 d=vec2(cos(angle),sin(angle));
   vec3 binormal=normalize(cross(eye,vec3(d,0.)));
   vec3 tangent=cross(binormal,eye);
   float nx=dot(n,tangent),weight=length(vec2(nx,nv));
   float normalAngle=atan(nx,nv+.00001);
   for(int side=-1;side<=1;side+=2){
     float signDir=float(side);
     float horizon=-1.;
     for(int j=1;j<=4;j++){
       float stepSize=float(j)*.25;
       vec2 stepUv=uPixel*round(d*signDir*max(1.,stepSize*stepSize*stride));
       vec3 delta=viewAt(uv+stepUv)-p;
       float len=length(delta);
       float cosH=dot(delta,eye)/max(.0001,len);
       horizon=max(horizon,mix(cosH-.035,-1.,smoothstep(.12,radius,len)));
     }
     float a=normalAngle*signDir;
     float h=min(acos(clamp(horizon,-1.,1.)),a+PI*.5);
     ao+=weight*.25*(cos(a)+2.*h*sin(a)-cos(2.*h-a));
   }
 }
 return clamp(ao/float(slices),.2,1.);
}
void main(){
 vec2 uv=(floor(vUv/uPixel)+.5)*uPixel;
 float z=texture2D(uDepth,uv).x;
 vec3 p=unproject(uv,z);
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 float visibility=1.;
 if(z<.99999&&uAO)visibility=horizons(p,uv,jitter);
 float shaft=0.,haze=0.;
 if(uOutdoor>.5){
   vec3 ray=worldRay(p);
   vec3 world=(uCamera*vec4(p,1.)).xyz;
   float lengthRay=min(72.,uOrtho?max(.001,-p.z):length(p));
   vec3 start=uOrtho?world-ray*(-p.z):uCamera[3].xyz;
   int count=uUltra?13:8;
   float stepLength=lengthRay/float(count);
   float transmission=1.;
   for(int i=0;i<13;i++){
     if(i>=count)break;
     vec3 w=start+ray*(float(i)+jitter)*stepLength;
     float weather=texture2D(uNoise,w.xz*.017+vec2(uClock*.002,w.y*.021)).a;
     float density=(.42+.94*weather)*exp(-max(0.,w.y)*.108)*uFog;
     float extinction=1.-exp(-density*stepLength);
     vec3 sp=(uSunVP*vec4(w,1.)).xyz;
     float lit=1.;
     if(uSunMap&&all(greaterThan(sp,vec3(0.)))&&all(lessThan(sp,vec3(1.)))){
       lit=step(sp.z-.0007,texture2D(uShadow,sp.xy).r);
     }
     shaft+=lit*transmission*extinction;
     haze+=transmission*extinction;
     transmission*=1.-extinction;
   }
   shaft*=uDay*(.42+1.88*pow(max(0.,dot(ray,uSun)),3.));
   // Integrate the nearby lantern cones over the short portion of the
   // view ray between the bulb and the street. Stop at the first surface.
   for(int l=0;l<4;l++){
     vec4 lamp=uLights[l];
     if(lamp.w<=0.||ray.y>=-.01)continue;
     float a=clamp((lamp.y-start.y)/ray.y,0.,lengthRay);
     float b=clamp((.15-start.y)/ray.y,0.,lengthRay);
     vec3 toSource=start+ray*a-lamp.xyz;
     if(b<=a||dot(toSource.xz,toSource.xz)>200.)continue;
     float stride=(b-a)/9.;
     for(int j=0;j<9;j++){
       vec3 v=toSource+ray*((float(j)+jitter)*stride);
       float radius=.18-.59*v.y;
       float cone=1.-smoothstep(.13,1.,dot(v.xz,v.xz)/(radius*radius));
       shaft+=lamp.w*stride*cone*min(.21,6.8*uFog)/(.37+dot(v,v));
     }
   }
 }
 gl_FragColor=vec4(visibility,shaft,haze,clamp(-p.z/180.,0.,1.));
}
`;

// Two separable Gaussian passes over a quarter-size highlight buffer.
export const bloomShader = `
varying vec2 vUv;
uniform sampler2D uSource;
uniform vec2 uAxis;
uniform bool uExtract,uHDR;
vec3 sampleGlow(vec2 uv){
 vec3 c=min(texture2D(uSource,uv).rgb,vec3(9.));
 if(!uExtract)return c;
 float l=max(c.r,max(c.g,c.b));
 return c*(uHDR?smoothstep(1.12,2.04,l):.65*smoothstep(.84,.99,l));
}
void main(){
 vec3 sum=sampleGlow(vUv)*.19648;
 for(int i=-1;i<=1;i+=2){
  vec2 d=uAxis*float(i);
  sum+=sampleGlow(vUv+d*1.41176)*.29691;
  sum+=sampleGlow(vUv+d*3.29412)*.09447;
  sum+=sampleGlow(vUv+d*5.17647)*.01038;
 }
 gl_FragColor=vec4(sum,1.);
}
`;

export const finishShader =
  depth +
  `
uniform sampler2D uImage,uGlow,uAtmosphere;
uniform float uFocus,uLens,uBloom,uGrade;
uniform vec3 uAir;
` +
  waterGLSL +
  `
vec3 focusColour(vec3 c,float distanceFromEye){
 float blur=smoothstep(.09,.68,abs(distanceFromEye-uFocus)/max(1.,uFocus));
 float radius=blur*uLens;
 if(radius<.36)return c;
 vec2 dir=vec2(.73,.68);
 vec3 sum=c;
 float total=1.;
 for(int i=0;i<10;i++){
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
   vec2 uv=vUv+dir*sqrt((float(i)+.5)*.1)*radius*uPixel;
   float neighbour=-viewAt(uv).z;
   float w=smoothstep(.025,.17,abs(neighbour-uFocus)/max(1.,uFocus));
   sum+=texture2D(uImage,uv).rgb*w;
   total+=w;
 }
 return sum/total;
}
void main(){
 vec3 view=viewAt(vUv);
 vec3 colour=focusColour(texture2D(uImage,vUv).rgb,-view.z);
 vec3 world=(uCamera*vec4(view,1.)).xyz;
 colour=waterSurface(colour,world,worldRay(view));
 vec3 air=vec3(0.);
 float weights=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 offset=vec2(float(i),float(j));
   vec4 a=texture2D(uAtmosphere,vUv+offset*1.55*uPixel);
   float w=exp(-.54*dot(offset,offset)-min(12.,abs(a.a*180.+view.z)*2.8));
   air+=w*a.rgb; weights+=w;
 }
 air/=max(.0000001,weights);
 colour*=mix(.31,1.,air.x);
 colour=mix(colour,uAir,min(.57,air.z*.61));
 colour+=air.y*mix(vec3(1.,.59,.22),vec3(1.,.84,.60),uDay);
 if(uBloom>0.)colour+=texture2D(uGlow,vUv).rgb*uBloom;
 float luma=dot(colour,vec3(.2126,.7152,.0722));
 float mid=smoothstep(.06,1.12,luma);
 vec3 grade=mix(vec3(.945,1.01,1.08),vec3(1.074,1.017,.942),mid);
 colour=mix(colour,mix(vec3(luma),colour,1.064)*grade,uGrade);
 float falloff=dot(vUv-.5,vUv-.5);
 gl_FragColor=vec4(max(vec3(0.),colour*(1.-.26*falloff)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>

}
`;
