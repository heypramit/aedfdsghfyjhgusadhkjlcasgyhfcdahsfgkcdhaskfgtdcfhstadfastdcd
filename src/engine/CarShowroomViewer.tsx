import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildVehicleMesh } from './TownEngine';

interface CarShowroomViewerProps {
  category: 'car' | 'van' | 'moped' | 'motorcycle';
  colorHex: string;
  modelId: string;
  modelName: string;
}

export const CarShowroomViewer: React.FC<CarShowroomViewerProps> = ({
  category,
  colorHex,
  modelId,
  modelName,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const carGroupRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const yawRef = useRef(0.65);
  const targetYawRef = useRef(0.65);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const autoSpinRef = useRef(true);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const w = el.clientWidth || 380;
    const h = el.clientHeight || 220;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#141923');
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 60);
    camera.position.set(0, 2.35, 6.2);
    camera.lookAt(0, 0.72, 0);

    // 3-point automotive studio lighting
    const hemi = new THREE.HemisphereLight('#e2e8f0', '#1e293b', 0.9);
    const key = new THREE.DirectionalLight('#fff8eb', 2.0);
    key.position.set(5, 8, 6);
    const rim = new THREE.DirectionalLight('#93c5fd', 1.1);
    rim.position.set(-6, 5, -5);
    scene.add(hemi, key, rim);

    // Reflective showroom turntable
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(2.85, 3.05, 0.18, 36),
      new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.25, metalness: 0.6 })
    );
    ped.position.y = -0.09;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.72, 2.84, 40),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ped, ring);

    let disposed = false;
    let rafId = 0;

    const tick = () => {
      if (disposed) return;
      if (autoSpinRef.current && !draggingRef.current) {
        targetYawRef.current += 0.008;
      }
      yawRef.current += (targetYawRef.current - yawRef.current) * 0.14;
      if (carGroupRef.current) {
        carGroupRef.current.rotation.y = yawRef.current;
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (carGroupRef.current) {
      scene.remove(carGroupRef.current);
    }
    const mesh = buildVehicleMesh(category, colorHex, modelId);
    const scale = category === 'moped' ? 1.45 : category === 'motorcycle' ? 1.38 : category === 'van' ? 0.96 : 1.08;
    mesh.scale.setScalar(scale);
    mesh.rotation.y = yawRef.current;
    scene.add(mesh);
    carGroupRef.current = mesh;
  }, [category, colorHex, modelId]);

  const handlePointerDown = (e: React.PointerEvent) => {
    draggingRef.current = true;
    autoSpinRef.current = false;
    lastXRef.current = e.clientX;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;
    targetYawRef.current += dx * 0.014;
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-[#141923] shadow-lg select-none">
      <div
        ref={mountRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-[215px] cursor-grab active:cursor-grabbing touch-none"
      />
      <div className="absolute top-2.5 left-3 px-2.5 py-1 rounded-full bg-black/70 text-[10px] font-bold text-amber-300 uppercase tracking-wider">
        360° 3D Showroom · {modelName}
      </div>
      <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between pointer-events-none">
        <span className="px-2.5 py-1 rounded-full bg-black/70 text-[10px] font-semibold text-white/90">
          Drag to inspect paint & trim
        </span>
        <div className="flex gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              autoSpinRef.current = false;
              targetYawRef.current -= Math.PI / 2;
            }}
            className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold"
          >
            ↺ 90°
          </button>
          <button
            type="button"
            onClick={() => {
              autoSpinRef.current = !autoSpinRef.current;
            }}
            className="px-2.5 py-1 rounded-lg bg-amber-500 text-stone-950 text-[11px] font-extrabold"
          >
            Spin
          </button>
        </div>
      </div>
    </div>
  );
};
