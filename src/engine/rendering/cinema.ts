import * as T from 'three';
import type { GameState } from '../../types/game';
import { atmosphere } from './lighting';
import { WaterView, type View } from './water';
import { atmosphereShader, bloomShader, finishShader, vertex } from './shaders';

export function cinematic(quality: string) {
  return quality === 'High' || quality === 'Ultra';
}

// A linear scene buffer feeds the depth effects, reflection and light extraction.
// Only the final pass converts to the canvas colour space and tone-maps highlights.
export class Cinema {
  private water = new WaterView();
  private air: ReturnType<typeof atmosphere>;
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  private frame: T.WebGLRenderTarget;
  private mist: T.WebGLRenderTarget;
  private highlights: T.WebGLRenderTarget;
  private glow: T.WebGLRenderTarget;
  private fogPass: T.ShaderMaterial;
  private lightPass: T.ShaderMaterial;
  private finish: T.ShaderMaterial;
  private u: Record<string, T.IUniform>;
  private focus = new T.Vector3();
  private active = false;

  constructor(
    private renderer: T.WebGLRenderer,
    private scene: T.Scene,
    private sun: T.DirectionalLight,
    waves: T.Texture,
    private software: boolean,
    private ducks: T.Group,
    private lamps: T.PointLight[],
  ) {
    this.air = atmosphere(scene);
    const type = renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType;
    // MAX_SAMPLES can exceed the multisample modes available for HDR.
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const available = (format: number) =>
      Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) as Int32Array);
    const depthSamples = available(gl.DEPTH_COMPONENT24);
    const colorSamples = available(type === T.HalfFloatType ? gl.RGBA16F : gl.RGBA8);
    const samples = software ? 0 : Math.max(0, ...colorSamples.filter((n) => n <= 4 && depthSamples.includes(n)));
    const post = () => new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
    this.mist = post();
    this.highlights = post();
    this.glow = post();
    this.frame = new T.WebGLRenderTarget(1, 1, {
      type,
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
      samples,
    });
    this.u = {
      uDepth: { value: this.frame.depthTexture },
      uImage: { value: this.frame.texture },
      uSource: { value: this.frame.texture },
      uAtmosphere: { value: this.mist.texture },
      uGlow: { value: this.glow.texture },
      uShadow: { value: null },
      uAxis: { value: new T.Vector2() },
      uExtract: { value: false },
      uInvProjection: { value: new T.Matrix4() },
      uCamera: { value: new T.Matrix4() },
      uSunVP: { value: sun.shadow.matrix },
      uSunMap: { value: false },
      uLights: { value: Array.from({ length: 4 }, () => new T.Vector4()) },
      uPixel: { value: new T.Vector2() },
      uSun: { value: new T.Vector3() },
      uClock: { value: 0 },
      uDay: { value: 1 },
      uOrtho: { value: false },
      uUltra: { value: false },
      uFog: { value: 0 },
      uOutdoor: { value: 0 },
      uAO: { value: true },
      uAir: { value: new T.Color() },
      uNoise: { value: this.water.flow },
      uFlow: { value: this.water.flow },
      uMirror: { value: null },
      uWaves: { value: waves },
      uReflectVP: { value: this.water.reflectVP },
      uDucks: { value: Array.from({ length: 5 }, () => new T.Vector2()) },
      uWater: { value: 0 },
      uRain: { value: 0 },
      uLens: { value: 0 },
      uFocus: { value: 10 },
      uBloom: { value: 0.25 },
      uHDR: { value: type === T.HalfFloatType },
      uGrade: { value: 1 },
    };
    const pass = (fragmentShader: string, toneMapped = false) =>
      new T.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader,
        uniforms: this.u,
        depthWrite: false,
        depthTest: false,
        toneMapped,
      });
    this.fogPass = pass(atmosphereShader);
    this.lightPass = pass(bloomShader);
    this.finish = pass(finishShader, true);
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.finish);
    this.quad.frustumCulled = false;
  }
  private draw(pass: T.ShaderMaterial, buffer: T.WebGLRenderTarget | null) {
    this.quad.material = pass;
    pass.uniformsNeedUpdate = true;
    this.renderer.setRenderTarget(buffer);
    this.renderer.render(this.quad, this.camera);
  }
  render(
    cam: View,
    s: GameState,
    time: number,
    target: T.Vector3,
    day: number,
    interior: boolean,
    shower: T.Group | null,
    hob: T.Vector3 | null,
  ) {
    const r = this.renderer,
      scene = this.scene,
      sun = this.sun;
    this.air.update(s, time, target, day, interior, shower, hob);
    const quality = s.settings.graphicsQuality;
    if (!cinematic(quality)) {
      if (this.active) this.release();
      r.render(scene, cam);
      return;
    }
    this.active = true;
    const ultra = quality === 'Ultra',
      outdoor = s.scene === 'outdoors' || s.scene === 'saundersby';
    const limit = this.software ? 1050000 : ultra ? 4200000 : 2400000;
    const { width, height } = r.domElement;
    const scale = Math.min(1, Math.sqrt(limit / Math.max(1, width * height)));
    const w = Math.max(1, Math.round(width * scale)),
      h = Math.max(1, Math.round(height * scale));
    this.frame.setSize(w, h);
    this.mist.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.highlights.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    this.glow.setSize(this.highlights.width, this.highlights.height);
    const old = r.getRenderTarget(),
      u = this.u;
    try {
      r.setRenderTarget(this.frame);
      r.render(scene, cam);
      const level = s.scene === 'outdoors' ? this.water.update(r, scene, cam, ultra, this.software, target.z) : 0;
      u.uWater.value = level;
      if (level)
        for (let i = 0; i < 5; i++) {
          const duck = this.ducks.children[i];
          if (duck) u.uDucks.value[i].set(duck.position.x, duck.position.z);
        }
      u.uMirror.value = level ? this.water.target.texture : null;
      u.uRain.value = s.weather === 'Stormy' ? 1 : s.weather === 'Rainy' ? 0.61 : 0;
      u.uInvProjection.value.copy(cam.projectionMatrixInverse);
      u.uCamera.value.copy(cam.matrixWorld);
      u.uOrtho.value = cam instanceof T.OrthographicCamera;
      u.uPixel.value.set(1 / w, 1 / h);
      u.uClock.value = time;
      u.uDay.value = day;
      u.uUltra.value = ultra;
      u.uAir.value.set(scene.background instanceof T.Color ? scene.background : '#b0c7d3');
      u.uSun.value.subVectors(sun.position, sun.target.position).normalize();
      const raw = r.shadowMap.enabled && r.shadowMap.type === T.BasicShadowMap && sun.castShadow;
      u.uShadow.value = raw ? (sun.shadow.map?.depthTexture ?? null) : null;
      u.uSunMap.value = !!u.uShadow.value;
      u.uOutdoor.value = outdoor ? 1 : 0;
      for (let i = 0; i < 4; i++) {
        const lamp = this.lamps[i];
        const v = u.uLights.value[i];
        if (lamp && lamp.intensity > 0 && s.scene === 'outdoors')
          v.set(lamp.position.x, lamp.position.y, lamp.position.z, lamp.intensity / 28);
        else v.w = 0;
      }
      const lowSun = 1 - Math.abs(day * 2 - 1);
      u.uFog.value =
        s.weather === 'Foggy'
          ? 0.018
          : s.weather === 'Snowy'
            ? 0.008
            : u.uRain.value
              ? 0.006
              : 0.0023 + 0.007 * lowSun + 0.0014 * (1 - day);
      u.uFocus.value = Math.max(1, -this.focus.copy(target).applyMatrix4(cam.matrixWorldInverse).z);
      u.uLens.value =
        (outdoor || interior) && s.settings.depthOfField !== false ? ((ultra ? 4.6 : 3.3) * h) / 800 : 0;
      u.uBloom.value = s.settings.bloom === false ? 0 : interior ? 0.13 : 0.22;
      this.draw(this.fogPass, this.mist);
      if (u.uBloom.value) {
        u.uSource.value = this.frame.texture;
        u.uAxis.value.set(1 / this.highlights.width, 0);
        u.uExtract.value = true;
        this.draw(this.lightPass, this.highlights);
        u.uSource.value = this.highlights.texture;
        u.uAxis.value.set(0, 1 / this.glow.height);
        u.uExtract.value = false;
        this.draw(this.lightPass, this.glow);
      }
      this.draw(this.finish, old);
    } finally {
      r.setRenderTarget(old);
    }
  }
  private release() {
    this.active = false;
    for (const target of [this.frame, this.mist, this.highlights, this.glow, this.water.target]) target.dispose();
  }
  dispose() {
    this.release();
    this.air.dispose();
    this.water.flow.dispose();
    this.quad.geometry.dispose();
    for (const pass of [this.fogPass, this.lightPass, this.finish]) pass.dispose();
  }
}
