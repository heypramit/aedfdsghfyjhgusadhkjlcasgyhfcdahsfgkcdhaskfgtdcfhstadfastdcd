import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { DOORSTEP_CATALOG } from '../data/worldData';
import { EXTRA_FURNITURE_CATALOG } from '../data/extendedData';

const textureCache = new Map<string, THREE.CanvasTexture>();

export function createWoodGrainTexture(baseHex: string): THREE.CanvasTexture {
  const key = `wood_${baseHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  const c = new THREE.Color(baseHex);
  const dark = `#${c.clone().multiplyScalar(0.76).getHexString()}`;
  const light = `#${c.clone().offsetHSL(0, 0, 0.08).getHexString()}`;

  for (let y = 0; y < 128; y += 3) {
    ctx.strokeStyle = y % 6 === 0 ? dark : light;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 128; x += 16) {
      ctx.lineTo(x, y + Math.sin(x * 0.08 + y * 0.14) * 1.8);
    }
    ctx.stroke();
  }
  // Subtle wood knot
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = dark;
  ctx.beginPath();
  ctx.ellipse(42, 64, 14, 5, 0.1, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}

export function createFabricWeaveTexture(baseHex: string): THREE.CanvasTexture {
  const key = `fabric_${baseHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 64);

  const c = new THREE.Color(baseHex);
  const darker = `#${c.clone().multiplyScalar(0.84).getHexString()}`;
  const lighter = `#${c.clone().offsetHSL(0, 0, 0.09).getHexString()}`;

  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      ctx.fillStyle = (x + y) % 8 === 0 ? darker : lighter;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  textureCache.set(key, tex);
  return tex;
}

export function createMarbleTexture(baseHex = '#f1f5f9'): THREE.CanvasTexture {
  const key = `marble_${baseHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#94a3b8';
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 22 + 8);
    ctx.bezierCurveTo(36, i * 22 - 12, 88, i * 22 + 28, 128, i * 22 + 6);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}

export function createPersianRugTexture(baseHex = '#991b1b'): THREE.CanvasTexture {
  const key = `rug_${baseHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  // Ornamental gold & cream border
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 96, 96);

  // Central medallion diamond
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.moveTo(64, 30);
  ctx.lineTo(94, 64);
  ctx.lineTo(64, 98);
  ctx.lineTo(34, 64);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(64, 46);
  ctx.lineTo(78, 64);
  ctx.lineTo(64, 82);
  ctx.lineTo(50, 64);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function buildTexturedFurnitureMesh(itemId: string, customColor?: string): THREE.Group {
  if(itemId==='armchair')itemId='armchair_mustard';
  const g = new THREE.Group();
  const extra = EXTRA_FURNITURE_CATALOG.find((x) => x.id === itemId);
  const std = DOORSTEP_CATALOG.find((d) => d.id === itemId);
  const col = customColor || extra?.color || std?.color || '#8f623d';

  const woodMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: createWoodGrainTexture(col),
    roughness: 0.62,
    metalness: 0.04,
  });
  const oakMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: createWoodGrainTexture('#b07d4f'),
    roughness: 0.65,
  });
  const fabricMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: createFabricWeaveTexture(col),
    roughness: 0.88,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: createMarbleTexture('#f8fafc'),
    roughness: 0.22,
    metalness: 0.08,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.32, metalness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.2, metalness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.25, metalness: 0.85 });

  if(itemId==='garden_bench'||itemId==='desk_chair'){
    const w=itemId==='garden_bench'?1.55:.59;
    for(const s of [-1,1])for(const t of [-1,1]){
      const leg=new THREE.Mesh(new THREE.BoxGeometry(.07,t<0?.93:.42,.07),darkMetalMat);
      leg.position.set(s*(w*.5-.09),t<0?.47:.21,t*.22);g.add(leg)
    }
    for(let k=0;k<6;k++){
      const rail=new THREE.Mesh(new THREE.BoxGeometry(w,k<4?.06:.127,k<4?.135:.05),oakMat);
      rail.position.set(0,k<4?.46:.69+.176*(k-4),k<4?(k-1.5)*.15:-.25);
      g.add(rail)
    }
    return g
  }
  // Sofas & Armchairs
  if (itemId === 'velvet_chesterfield' || itemId === 'cosy_sofa' || itemId === 'armchair_mustard') {
    const isChair = itemId === 'armchair_mustard';
    const w = isChair ? 1.05 : 2.1;
    const base = new THREE.Mesh(new RoundedBoxGeometry(w,.36,.92,2,.065), fabricMat);
    base.position.y = 0.26;
    const cushion = new THREE.Mesh(new RoundedBoxGeometry(w-.32,.16,.78,3,.072), fabricMat);
    cushion.position.set(0, 0.48, 0.04);
    const back = new THREE.Mesh(new RoundedBoxGeometry(w,.58,.22,3,.085), fabricMat);
    back.position.set(0, 0.66, -0.35);
    const armL = new THREE.Mesh(new RoundedBoxGeometry(.22,.52,.92,3,.099), fabricMat);
    armL.position.set(-w / 2 + 0.11, 0.44, 0);
    const armR = armL.clone();
    armR.position.x = w / 2 - 0.11;
    // Wooden tapered legs
    [[-w / 2 + 0.14, -0.34], [w / 2 - 0.14, -0.34], [-w / 2 + 0.14, 0.34], [w / 2 - 0.14, 0.34]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.16, 8), oakMat);
      leg.position.set(lx, 0.08, lz);
      g.add(leg);
    });
    // Accent cushion
    const throwPillow = new THREE.Mesh(
      new RoundedBoxGeometry(.32,.28,.12,3,.058),
      new THREE.MeshStandardMaterial({ map: createFabricWeaveTexture('#f59e0b'), roughness: 0.9 })
    );
    throwPillow.position.set(-w * 0.22, 0.62, -0.16);
    throwPillow.rotation.z = 0.18;
    g.add(base, cushion, back, armL, armR, throwPillow);
    return g;
  }

  // TVs
  if (itemId === 'oled_tv_65' || itemId === 'telly_stand') {
    const big = itemId === 'oled_tv_65';
    const standW = big ? 1.9 : 1.35;
    const stand = new THREE.Mesh(new THREE.BoxGeometry(standW, 0.46, 0.48), oakMat);
    stand.position.y = 0.26;
    const shelfGap = new THREE.Mesh(new THREE.BoxGeometry(standW - 0.2, 0.16, 0.49), darkMetalMat);
    shelfGap.position.y = 0.28;
    const tv = new THREE.Mesh(new THREE.BoxGeometry(big ? 1.75 : 1.12, big ? 1.0 : 0.68, 0.07), darkMetalMat);
    tv.position.set(0, big ? 1.04 : 0.88, -0.06);
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(big ? 1.66 : 1.04, big ? 0.9 : 0.6, 0.08),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.55, roughness: 0.15 })
    );
    screen.position.set(0, big ? 1.04 : 0.88, -0.055);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.12), chromeMat);
    neck.position.set(0, 0.54, -0.06);
    g.add(stand, shelfGap, neck, tv, screen);
    return g;
  }

  // Gaming Setup / Desks
  if (itemId === 'gaming_rig' || itemId === 'work_desk') {
    const isGaming = itemId === 'gaming_rig';
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.78), isGaming ? darkMetalMat : woodMat);
    top.position.y = 0.76;
    [[-0.7, -0.32], [0.7, -0.32], [-0.7, 0.32], [0.7, 0.32]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.74, 0.07), isGaming ? darkMetalMat : oakMat);
      leg.position.set(lx, 0.37, lz);
      g.add(leg);
    });
    const m1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.38, 0.05),
      new THREE.MeshStandardMaterial({ color: isGaming ? '#a855f7' : '#38bdf8', emissive: isGaming ? '#9333ea' : '#0284c7', emissiveIntensity: 0.7 })
    );
    m1.position.set(isGaming ? -0.32 : 0, 1.04, -0.2);
    g.add(top, m1);
    if (isGaming) {
      const m2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.38, 0.05),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.75 })
      );
      m2.position.set(0.35, 1.04, -0.15);
      m2.rotation.y = -0.22;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.45), darkMetalMat);
      tower.position.set(0.58, 0.28, 0.05);
      const rgbStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.4, 0.46),
        new THREE.MeshStandardMaterial({ color: '#ec4899', emissive: '#db2777', emissiveIntensity: 1.2 })
      );
      rgbStrip.position.set(0.46, 0.28, 0.05);
      g.add(m2, tower, rgbStrip);
    }
    return g;
  }

  // Beds
  if (itemId === 'king_canopy_bed' || itemId === 'pine_bed' || itemId === 'double_bed') {
    const isCanopy = itemId === 'king_canopy_bed';
    const w = isCanopy ? 2.05 : 1.65;
    const d = isCanopy ? 2.15 : 2.0;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.34, d), woodMat);
    frame.position.y = 0.24;
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, 0.14), woodMat);
    headboard.position.set(0, 0.65, -d / 2 + 0.07);
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.12, 0.24, d - 0.16),
      new THREE.MeshStandardMaterial({ map: createFabricWeaveTexture('#f8fafc'), roughness: 0.85 })
    );
    mattress.position.set(0, 0.48, 0.02);
    const duvet = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.08, 0.26, d * 0.64),
      new THREE.MeshStandardMaterial({ map: createFabricWeaveTexture(isCanopy ? '#fef3c7' : '#2f6f4e'), roughness: 0.9 })
    );
    duvet.position.set(0, 0.5, d * 0.16);
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, 0.16, 0.4), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }));
    p1.position.set(-w * 0.23, 0.64, -d / 2 + 0.36);
    const p2 = p1.clone();
    p2.position.x = w * 0.23;
    g.add(frame, headboard, mattress, duvet, p1, p2);
    const plaid=new THREE.MeshStandardMaterial({map:createFabricWeaveTexture('#c68145'),roughness:.85});
    const throwRug=new THREE.Mesh(new THREE.BoxGeometry(w-.04,.065,.5),plaid);
    throwRug.position.set(0,.646,d*.295);g.add(throwRug);
    for(const sign of [-1,1]){
      const trim=new THREE.Mesh(new THREE.BoxGeometry(w-.03,.01,.024),oakMat);
      trim.position.set(0,.684,d*.295+.17*sign);g.add(trim)
    }
    if (isCanopy) {
      [[-w / 2 + 0.07, -d / 2 + 0.07], [w / 2 - 0.07, -d / 2 + 0.07], [-w / 2 + 0.07, d / 2 - 0.07], [w / 2 - 0.07, d / 2 - 0.07]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.15, 0.09), woodMat);
        post.position.set(px, 1.08, pz);
        g.add(post);
      });
      const topRail1 = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.07), woodMat);
      topRail1.position.set(0, 2.15, -d / 2 + 0.07);
      const topRail2 = topRail1.clone();
      topRail2.position.z = d / 2 - 0.07;
      g.add(topRail1, topRail2);
    }
    return g;
  }

  // Dining / Coffee Tables & Kitchen Islands
  if (itemId.includes('table') || itemId === 'marble_dining' || itemId === 'kitchen_island' || itemId === 'coffee_table') {
    const isMarble = itemId === 'marble_dining' || itemId === 'kitchen_island';
    const isCoffee = itemId === 'coffee_table';
    const w = isCoffee ? 1.15 : 1.75;
    const h = isCoffee ? 0.44 : 0.78;
    const d = isCoffee ? 0.68 : 1.05;
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, d), isMarble ? marbleMat : woodMat);
    top.position.y = h;
    [[-w / 2 + 0.12, -d / 2 + 0.12], [w / 2 - 0.12, -d / 2 + 0.12], [-w / 2 + 0.12, d / 2 - 0.12], [w / 2 - 0.12, d / 2 - 0.12]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, h, 10), isMarble ? goldMat : oakMat);
      leg.position.set(lx, h / 2, lz);
      g.add(leg);
    });
    g.add(top);
    return g;
  }

  // Bookcase / Wardrobe / Wine Cellar / Espresso Bar
  if (itemId === 'bookcase' || itemId === 'oak_wardrobe' || itemId === 'wine_cellar' || itemId === 'espresso_bar') {
    const w = 1.25;
    const h = itemId === 'espresso_bar' ? 1.05 : 1.95;
    const d = 0.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
    body.position.y = h / 2;
    g.add(body);
    if (itemId === 'bookcase') {
      const bookCols = ['#dc2626', '#2563eb', '#16a34a', '#d97706', '#7c3aed'];
      for (let shelf = 0; shelf < 4; shelf++) {
        for (let b = 0; b < 5; b++) {
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 0.28, 0.3),
            new THREE.MeshStandardMaterial({ color: bookCols[(shelf + b) % bookCols.length], roughness: 0.7 })
          );
          bk.position.set(-0.42 + b * 0.21, 0.32 + shelf * 0.42, 0.14);
          g.add(bk);
        }
      }
    } else if (itemId === 'espresso_bar') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.07, d + 0.06), marbleMat);
      top.position.y = h + 0.03;
      const machine = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.34), chromeMat);
      machine.position.set(-0.22, h + 0.27, 0);
      g.add(top, machine);
    } else {
      // Doors + handles
      const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.05), goldMat);
      handleL.position.set(-0.08, h * 0.54, d / 2 + 0.02);
      const handleR = handleL.clone();
      handleR.position.x = 0.08;
      g.add(handleL, handleR);
    }
    return g;
  }

  // Grand Piano
  if (itemId === 'grand_piano') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.42, 1.85), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12, metalness: 0.25 }));
    body.position.y = 0.92;
    const keys = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 0.32), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 }));
    keys.position.set(0, 0.78, 0.92);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.05, 1.42), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12 }));
    lid.position.set(0, 1.38, -0.1);
    lid.rotation.z = 0.34;
    [[-0.72, -0.75], [0.72, -0.75], [0, 0.65]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.78, 8), darkMetalMat);
      leg.position.set(lx, 0.39, lz);
      g.add(leg);
    });
    g.add(body, keys, lid);
    return g;
  }

  // Hot Tub
  if (itemId === 'hot_tub') {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.84, 20), woodMat);
    rim.position.y = 0.42;
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.06, 0.1, 20),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.55, roughness: 0.1 })
    );
    water.position.y = 0.81;
    g.add(rim, water);
    return g;
  }

  // Freestanding Bath
  if (itemId === 'freestanding_bath') {
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.62, 0.86), marbleMat);
    tub.position.y = 0.36;
    const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.46, 10), goldMat);
    tap.position.set(-0.74, 0.82, 0);
    g.add(tub, tap);
    return g;
  }

  // Crystal Chandelier / Floor Lamp
  if (itemId === 'crystal_chandelier' || itemId === 'floor_lamp') {
    if (itemId === 'crystal_chandelier') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 10, 22), goldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.65;
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 12),
        new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 1.4 })
      );
      glow.position.y = 1.62;
      g.add(ring, glow);
    } else {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.06, 14), goldMat);
      base.position.y = 0.03;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.55, 10), goldMat);
      pole.position.y = 0.8;
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.3, 0.36, 14),
        new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fde68a', emissiveIntensity: 0.7, roughness: 0.8 })
      );
      shade.position.y = 1.58;
      g.add(base, pole, shade);
    }
    return g;
  }

  // Persian & Woven Rugs
  if (itemId === 'persian_rug' || itemId === 'rug_woven') {
    const rugMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: createPersianRugTexture(col),
      roughness: 0.95,
    });
    const rug = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.04, 1.6), rugMat);
    rug.position.y = 0.03;
    g.add(rug);
    return g;
  }

  // Plants
  if (itemId.includes('plant') || itemId === 'monstera' || itemId === 'olive_tree' || itemId === 'garden_planter') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.42, 12), new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.85 }));
    pot.position.y = 0.21;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.55, 8), oakMat);
    stem.position.y = 0.58;
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.75 });
    for (let i = 0; i < 4; i++) {
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), foliageMat);
      const a = (i / 4) * Math.PI * 2;
      leaf.position.set(Math.cos(a) * 0.18, 0.86 + (i % 2) * 0.16, Math.sin(a) * 0.18);
      g.add(leaf);
    }
    g.add(pot, stem);
    return g;
  }

  // Kettlenet Broadband Wi-Fi Router (sleek dark housing with purple accent band, twin antennas & glowing green/purple status LEDs)
  if (itemId === 'kettlenet_router') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.34), darkMetalMat);
    base.position.y = 0.09;
    const purpleBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.04, 0.35),
      new THREE.MeshStandardMaterial({ color: '#7c3aed', emissive: '#6d28d9', emissiveIntensity: 0.75, roughness: 0.3 })
    );
    purpleBand.position.y = 0.16;
    [-0.18, 0.18].forEach((ax) => {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.36, 8), darkMetalMat);
      ant.position.set(ax, 0.32, -0.12);
      ant.rotation.z = ax < 0 ? 0.14 : -0.14;
      g.add(ant);
    });
    [-0.14, -0.05, 0.04, 0.13].forEach((lx, idx) => {
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.03, 0.02),
        new THREE.MeshStandardMaterial({
          color: idx === 0 ? '#a855f7' : '#22c55e',
          emissive: idx === 0 ? '#9333ea' : '#22c55e',
          emissiveIntensity: 1.6,
        })
      );
      led.position.set(lx, 0.1, 0.175);
      g.add(led);
    });
    g.add(base, purpleBand);
    return g;
  }

  // Seasonal Indoor Christmas Trees (Classic Green, Pencil, Snow-Dusted, White Winter)
  if (itemId.startsWith('xmas_tree_')) {
    const isPencil = itemId === 'xmas_tree_pencil';
    const isSnow = itemId === 'xmas_tree_snow';
    const isWhite = itemId === 'xmas_tree_white';
    const treeCol = isWhite ? '#f8fafc' : isSnow ? '#d1fae5' : '#14532d';
    const leafMat = new THREE.MeshStandardMaterial({ color: treeCol, roughness: 0.85, flatShading: true });
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.22, 0.32, 10),
      new THREE.MeshStandardMaterial({ color: isWhite ? '#d97706' : '#991b1b', roughness: 0.6 })
    );
    pot.position.y = 0.16;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.45, 8), oakMat);
    trunk.position.y = 0.45;
    g.add(pot, trunk);

    const rScale = isPencil ? 0.65 : 1.0;
    const tiers = [
      { r: 0.72 * rScale, h: 0.85, y: 0.85 },
      { r: 0.56 * rScale, h: 0.78, y: 1.38 },
      { r: 0.38 * rScale, h: 0.72, y: 1.88 },
    ];
    tiers.forEach((t) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 8), leafMat);
      cone.position.y = t.y;
      cone.castShadow = true;
      g.add(cone);
      if (isSnow) {
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(t.r * 0.82, t.h * 0.42, 8),
          new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true })
        );
        cap.position.y = t.y + t.h * 0.22;
        g.add(cap);
      }
    });

    // Glowing ornaments & golden star topper
    const bulbCols = isWhite ? ['#38bdf8', '#facc15', '#c084fc'] : ['#ef4444', '#facc15', '#38bdf8', '#22c55e'];
    for (let i = 0; i < 12; i++) {
      const tierIdx = i % 3;
      const t = tiers[tierIdx];
      const ang = (i / 12) * Math.PI * 2 + tierIdx * 0.7;
      const rad = t.r * 0.72;
      const bCol = bulbCols[i % bulbCols.length];
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        new THREE.MeshStandardMaterial({ color: bCol, emissive: bCol, emissiveIntensity: 1.25, roughness: 0.2 })
      );
      bulb.position.set(Math.cos(ang) * rad, t.y - 0.14 + (i % 2) * 0.12, Math.sin(ang) * rad);
      g.add(bulb);
    }
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 1.6, metalness: 0.6 })
    );
    star.position.y = 2.34;
    g.add(star);
    return g;
  }

  // Standing Santa Figurine
  if (itemId === 'xmas_santa_figure') {
    const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.75 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#f2c7a0', roughness: 0.8 });
    const boots = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.28), darkMetalMat);
    boots.position.y = 0.11;
    const coat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.68, 10), redMat);
    coat.position.y = 0.52;
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.1, 10), whiteMat);
    trim.position.y = 0.24;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), skinMat);
    head.position.y = 0.96;
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 8), whiteMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 0.82, 0.08);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 8), redMat);
    hat.position.set(0, 1.2, -0.02);
    hat.rotation.x = -0.18;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), whiteMat);
    pom.position.set(0, 1.35, -0.08);
    g.add(boots, coat, trim, head, beard, hat, pom);
    return g;
  }

  // Fair Isle Festive Rug
  if (itemId === 'xmas_fair_isle_rug') {
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.04, 1.65),
      new THREE.MeshStandardMaterial({ color: '#ffffff', map: createPersianRugTexture('#991b1b'), roughness: 0.94 })
    );
    rug.position.y = 0.03;
    const border = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.03, 1.73), new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.95 }));
    border.position.y = 0.02;
    g.add(border, rug);
    return g;
  }

  // Commercial Shop Counter + POS Till + Green 5 Food Hygiene Rating Badge
  if (itemId === 'shop_counter_till') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.96, 0.84), new THREE.MeshStandardMaterial({ color: col || '#0f766e', roughness: 0.65 }));
    base.position.y = 0.48;
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.08, 0.9), marbleMat);
    top.position.y = 0.99;
    const tillBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.38), darkMetalMat);
    tillBase.position.set(0.42, 1.1, 0);
    const tillScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.28, 0.06),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.75 })
    );
    tillScreen.position.set(0.42, 1.28, -0.06);
    tillScreen.rotation.x = -0.25;
    // Green 5 Food Hygiene Rating badge on front panel
    const hygieneBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.24, 0.04),
      new THREE.MeshStandardMaterial({ color: '#16a34a', emissive: '#15803d', emissiveIntensity: 0.35 })
    );
    hygieneBadge.position.set(-0.62, 0.66, 0.43);
    g.add(base, top, tillBase, tillScreen, hygieneBadge);
    return g;
  }

  // Boba Pearl Boiler & Tea Shaker Station
  if (itemId === 'shop_boba_boiler') {
    const unit = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.92, 0.74), chromeMat);
    unit.position.y = 0.46;
    const potL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 14), darkMetalMat);
    potL.position.set(-0.36, 1.1, 0);
    const bobaLiquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.04, 14),
      new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.2 })
    );
    bobaLiquid.position.set(-0.36, 1.28, 0);
    const shaker = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.42, 12), new THREE.MeshStandardMaterial({ color: '#ec4899', roughness: 0.3, metalness: 0.4 }));
    shaker.position.set(0.34, 1.12, 0);
    g.add(unit, potL, bobaLiquid, shaker);
    return g;
  }

  // Glass-Front Commercial Drinks Fridge
  if (itemId === 'shop_drinks_fridge') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.98, 0.78), darkMetalMat);
    body.position.y = 0.99;
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 1.56, 0.06),
      new THREE.MeshStandardMaterial({ color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 0.35, transparent: true, opacity: 0.72 })
    );
    glass.position.set(0, 1.06, 0.38);
    g.add(body, glass);
    return g;
  }

  // Domed Brick Wood-Fired Pizza Oven with Glowing Hearth & Chimney Gauge
  if (itemId === 'shop_pizza_oven') {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.96, 1.7), new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.9 }));
    plinth.position.y = 0.48;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.86, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.85 })
    );
    dome.position.set(0, 0.94, -0.05);
    const hearth = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.48, 0.32),
      new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#f97316', emissiveIntensity: 1.6 })
    );
    hearth.position.set(0, 1.2, 0.68);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.45, 12), darkMetalMat);
    chimney.position.set(0, 2.25, 0.22);
    // Live chimney temperature dial
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.06, 14),
      new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#facc15', emissiveIntensity: 0.6 })
    );
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, 2.02, 0.42);
    g.add(plinth, dome, hearth, chimney, dial);
    return g;
  }

  // Stainless Pizza Prep & Topping Bench
  if (itemId === 'shop_pizza_prep') {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.9, 0.82), chromeMat);
    bench.position.y = 0.45;
    const trayCols = ['#dc2626', '#fef08a', '#16a34a', '#fb923c'];
    trayCols.forEach((tc, i) => {
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.28), new THREE.MeshStandardMaterial({ color: tc, roughness: 0.5 }));
      tray.position.set(-0.62 + i * 0.42, 0.96, -0.18);
      g.add(tray);
    });
    const dough = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 14), new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.85 }));
    dough.position.set(0, 0.92, 0.18);
    g.add(bench, dough);
    return g;
  }

  // Bistro Table & Two Chairs
  if (itemId === 'shop_bistro_table') {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.07, 16), oakMat);
    top.position.y = 0.76;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.24, 0.75, 10), darkMetalMat);
    ped.position.y = 0.38;
    [-0.78, 0.78].forEach((cx) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.42), oakMat);
      seat.position.set(cx, 0.46, 0);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.44, 0.42), darkMetalMat);
      back.position.set(cx + (cx > 0 ? 0.18 : -0.18), 0.7, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), darkMetalMat);
      leg.position.set(cx, 0.22, 0);
      g.add(seat, back, leg);
    });
    g.add(top, ped);
    return g;
  }

  // Chalkboard Menu Board
  if (itemId === 'shop_menu_board') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 0.09), oakMat);
    frame.position.y = 1.45;
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.96, 0.11), new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.92 }));
    board.position.y = 1.45;
    g.add(frame, board);
    return g;
  }

  // Kindlewick Town Bicycle (detailed 3D spoked wheels, diamond frame, mudguards, handlebars, bell, saddle & wicker basket!)
  if (itemId === 'new_bike' || itemId.includes('bike') || itemId.includes('bicycle')) {
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: col,
      roughness: 0.25,
      metalness: 0.35,
      clearcoat: 0.8,
      clearcoatRoughness: 0.18,
    });
    const tyreMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.88 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: '#6b3e26', roughness: 0.72 });
    const wickerMat = new THREE.MeshStandardMaterial({ color: '#c89b5b', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.82, roughness: 0.22 });

    const addWheel = (wx: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.38, 0);
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.042, 10, 24), tyreMat);
      tyre.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.014, 8, 24), chromeMat);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 10), chromeMat);
      hub.rotation.x = Math.PI / 2;
      for (let s = 0; s < 6; s++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.59, 0.012), chromeMat);
        spoke.rotation.z = (s / 6) * Math.PI;
        wg.add(spoke);
      }
      // Curved chrome mudguard over top half of wheel
      const mudguard = new THREE.Mesh(
        new THREE.TorusGeometry(0.39, 0.022, 6, 14, Math.PI * 0.92),
        frameMat
      );
      mudguard.rotation.z = Math.PI * 0.04;
      wg.add(tyre, rim, hub, mudguard);
      g.add(wg);
    };

    // Orient along X axis so it looks iconic in 360° Doorstep preview!
    addWheel(-0.56); // Rear wheel
    addWheel(0.56);  // Front wheel

    const tubeR = 0.028;
    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 0.76, 8), frameMat);
    topTube.rotation.z = Math.PI / 2 - 0.06;
    topTube.position.set(0.02, 0.82, 0);
    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 0.74, 8), frameMat);
    downTube.rotation.z = -0.78;
    downTube.position.set(0.14, 0.58, 0);
    const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 0.64, 8), frameMat);
    seatTube.rotation.z = 0.24;
    seatTube.position.set(-0.22, 0.68, 0);
    const chainStay = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 8), frameMat);
    chainStay.rotation.z = Math.PI / 2;
    chainStay.position.set(-0.34, 0.38, 0);
    const seatStay = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.54, 8), frameMat);
    seatStay.rotation.z = -0.68;
    seatStay.position.set(-0.40, 0.60, 0);
    const headTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.22, 8), frameMat);
    headTube.rotation.z = 0.24;
    headTube.position.set(0.38, 0.82, 0);
    const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.52, 8), chromeMat);
    forkL.rotation.z = 0.24;
    forkL.position.set(0.47, 0.58, 0.055);
    const forkR = forkL.clone();
    forkR.position.z = -0.055;

    // Saddle, handlebars, grips, brass bell, front lamp & wicker basket
    const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), chromeMat);
    seatPost.position.set(-0.30, 0.96, 0);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.16), leatherMat);
    saddle.position.set(-0.32, 1.04, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 8), chromeMat);
    stem.position.set(0.35, 0.98, 0);
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.58, 8), chromeMat);
    handleBar.rotation.x = Math.PI / 2;
    handleBar.position.set(0.33, 1.08, 0);
    [-0.25, 0.25].forEach((gz) => {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 8), leatherMat);
      grip.rotation.x = Math.PI / 2;
      grip.position.set(0.33, 1.08, gz);
      g.add(grip);
    });
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), brassMat);
    bell.position.set(0.33, 1.12, 0.16);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.34), wickerMat);
    basket.position.set(0.55, 0.92, 0);
    const headlamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 0.7 })
    );
    headlamp.rotation.z = Math.PI / 2;
    headlamp.position.set(0.60, 0.74, 0);
    const chainRing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14), chromeMat);
    chainRing.rotation.x = Math.PI / 2;
    chainRing.position.set(-0.10, 0.38, 0.05);
    const pedalL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.08), darkMetalMat);
    pedalL.position.set(-0.10, 0.24, 0.12);
    const pedalR = pedalL.clone();
    pedalR.position.set(-0.10, 0.52, -0.12);
    const rearRack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.18), darkMetalMat);
    rearRack.position.set(-0.56, 0.80, 0);

    g.add(
      topTube, downTube, seatTube, chainStay, seatStay, headTube, forkL, forkR,
      seatPost, saddle, stem, handleBar, bell, basket, headlamp, chainRing, pedalL, pedalR, rearRack
    );
    return g;
  }

  // Textured crafted cabinet/chest fallback for any other item
  const w = std?.w ?? 1.1;
  const h = std?.h ?? 0.92;
  const d = std?.d ?? 0.76;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.1, d), woodMat);
  body.position.y = (h - 0.1) / 2 + 0.1;
  body.castShadow = true;
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.06, d + 0.06), oakMat);
  topTrim.position.y = h + 0.01;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), goldMat);
  knob.position.set(0, h * 0.55, d / 2 + 0.03);
  g.add(body, topTrim, knob);
  return g;
}
