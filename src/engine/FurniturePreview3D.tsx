import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildTexturedFurnitureMesh } from './furnitureFactory';

interface Props {
  itemId: string;
  customColor?: string;
  height?: number;
}

export const FurniturePreview3D: React.FC<Props> = ({ itemId, customColor, height = 180 }) => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const width = el.clientWidth || 300;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f4efe6');

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(2.4, 1.85, 2.9);
    camera.lookAt(0, 0.6, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const gl = renderer.getContext();
    let isSoft = false;
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        isSoft = /SwiftShader|llvmpipe|Software/i.test(String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || ''));
      }
    } catch {
      // ignore
    }

    let envRT: THREE.WebGLRenderTarget | null = null;
    if (!isSoft) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      pmrem.dispose();
    }

    const hemi = new THREE.HemisphereLight('#fffbf0', '#b7a68e', 0.95);
    const key = new THREE.DirectionalLight('#fff8eb', 1.35);
    key.position.set(4, 6, 4);
    const fill = new THREE.DirectionalLight('#dbeafe', 0.45);
    fill.position.set(-4, 3, -3);
    scene.add(hemi, key, fill);

    // Subtle oak showroom plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.55, 0.1, 32),
      new THREE.MeshStandardMaterial({ color: '#e5ddd0', roughness: 0.72 })
    );
    plinth.position.y = -0.05;
    scene.add(plinth);

    const model = buildTexturedFurnitureMesh(itemId, customColor);
    // Auto-frame bounding box
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.8);
    const scale = 1.75 / maxDim;
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    scene.add(model);

    let dragging = false;
    let lastX = 0;
    let rotY = 0.45;
    let animId = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (!dragging) rotY += 0.009;
      model.rotation.y = rotY;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (envRT) envRT.dispose();
      renderer.dispose();
    };
  }, [itemId, customColor, height]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-[#e3dccf] bg-[#f4efe6]">
      <div ref={mountRef} style={{ height }} className="w-full" />
      <div className="absolute bottom-2 right-2.5 text-[10px] font-semibold text-[#5a5042] bg-white/85 px-2 py-0.5 rounded-md border border-[#e3dccf] pointer-events-none">
        Drag to rotate 360°
      </div>
    </div>
  );
};
