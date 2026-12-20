import * as T from 'three';
import { townPreview } from './townPreview';
import type { CharacterConfig } from '../../types/game';
import { Avatar, type Motion } from './avatar';
import { disposeCharacter, material, mesh } from './shapes';

export type Focus = 'Full' | 'Face' | 'Outfit' | 'Town';
export class StudioPreview {
  private renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(26, 1, 0.03, 18);
  private platform = new T.Group();
  private avatar?: Avatar;
  private town?: ReturnType<typeof townPreview>;
  private signature = '';
  private resizeObserver: ResizeObserver;
  private frame = 0;
  private last = performance.now();
  private angle = -0.22;
  private zoom = 2.25;
  private centre = 0.92;
  private pending?: CharacterConfig;
  focus: Focus = 'Full';
  motion: Motion = 'idle';
  constructor(host: HTMLDivElement) {
    const { renderer, scene, camera } = this;
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const software =
      info && /SwiftShader|llvmpipe|Software|Mesa OffScreen/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    renderer.setPixelRatio(software ? 1 : Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = !software;
    renderer.shadowMap.type = T.PCFShadowMap;
    host.appendChild(renderer.domElement);
    this.resizeObserver = new ResizeObserver(() => {
      const width = Math.max(1, host.clientWidth),
        height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    });
    this.resizeObserver.observe(host);
    const key = new T.DirectionalLight(0xffefe1, 2.04);
    key.position.set(-2, 4, 3);
    key.castShadow = true;
    key.shadow.mapSize.set(768, 768);
    Object.assign(key.shadow.camera, { left: -1.45, right: 1.45, top: 2.1, bottom: -0.6, near: 0.1, far: 10 });
    key.shadow.normalBias = 0.002;
    key.shadow.bias = -0.00022;
    key.shadow.radius = 3;
    const fill = new T.DirectionalLight(0xe2edff, 0.94);
    fill.position.set(3, 1, 4);
    const rim = new T.DirectionalLight(0xffecc8, 2.55);
    rim.position.set(1, 3, -2);
    scene.add(key, fill, rim, new T.HemisphereLight(0xfff7ed, 0xf6dfd1, 1.44), this.platform);
    const disk = mesh(
      this.platform,
      new T.CylinderGeometry(0.56, 0.57, 0.067, 96),
      material('#e4ded0'),
      0,
      -0.034,
      0,
    );
    disk.castShadow = false;
    mesh(
      this.platform,
      new T.CylinderGeometry(0.57, 0.57, 0.014, 96),
      material('#a4814d', 0.45, 0.2),
      0,
      -0.071,
      0,
    );
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!,
      g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#251b1999');
    g.addColorStop(1, '#251b1900');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const shade = mesh(
      this.platform,
      new T.PlaneGeometry(0.83, 0.55),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false }),
      0,
      0.002,
      0,
    );
    shade.rotation.x = -Math.PI / 2;
    shade.castShadow = false;
    const tick = (now: number) => {
      this.frame = requestAnimationFrame(tick);
      if (now - this.last < (software ? 65 : 20) || document.hidden) return;
      const dt = Math.min((now - this.last) * 0.001, 0.08);
      this.last = now;
      if (this.pending) {
        if (this.avatar) {
          scene.remove(this.avatar);
          this.avatar.dispose();
        }
        this.avatar = new Avatar(this.pending);
        this.pending = undefined;
        scene.add(this.avatar);
      }
      const avatar = this.avatar;
      if (!avatar) return;
      avatar.rotation.y = this.angle;
      avatar.animate(dt, this.motion, this.angle);
      const town = this.focus === 'Town';
      if (town && !this.town) {
        this.town = townPreview();
        scene.add(this.town.root);
      }
      if (this.town) {
        this.town.root.visible = town;
        if (town) this.town.animate(dt, this.motion);
      }
      this.platform.visible = !town;
      const full = this.focus === 'Full',
        portrait = this.focus === 'Face';
      const h = avatar.scale.y;
      const extent = town
        ? Math.max(3.04, 3.99 / camera.aspect)
        : Math.max(
            (full ? 2.32 : portrait ? 0.92 : 1.42) * h,
            (full ? 1.02 : portrait ? 0.68 : 0.85) / camera.aspect,
          );
      this.zoom = T.MathUtils.damp(this.zoom, extent, 17, dt);
      this.centre = T.MathUtils.damp(
        this.centre,
        town ? 0.91 : (full ? 0.98 : portrait ? 1.625 : 1.048) * h,
        17,
        dt,
      );
      const dist = this.zoom / (2 * Math.tan((camera.fov * Math.PI) / 360));
      camera.position.set(0, this.centre + dist * (town ? 0.215 : full ? 0.076 : 0.03), dist);
      camera.lookAt(0, this.centre, 0);
      renderer.render(scene, camera);
    };
    this.frame = requestAnimationFrame(tick);
  }
  setConfig(cfg: CharacterConfig) {
    const signature = JSON.stringify({ ...cfg, name: undefined });
    if (signature !== this.signature) {
      this.signature = signature;
      this.pending = cfg;
    }
  }
  rotate(delta: number) {
    this.angle += delta;
  }
  front() {
    this.angle = 0;
  }
  dispose() {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.avatar?.dispose();
    disposeCharacter(this.platform);
    if (this.town) disposeCharacter(this.town.root);
    this.scene.traverse((o) => {
      if (o instanceof T.DirectionalLight) o.shadow.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
