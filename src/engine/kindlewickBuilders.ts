import {coastScenery, carriageTrim} from './coast';
import * as THREE from 'three';
import { UsedCarListing } from '../types/game';
import { carLot, PARK_MARKET_STALLS, SAUNDERSBY_BUILDINGS } from '../data/kindlewickSystems';

export interface ScenicTrainSceneRefs {
  root: THREE.Group;
  scrollGroup: THREE.Group;
  oceanMesh: THREE.Mesh;
  crossingGateLeft: THREE.Group;
  crossingGateRight: THREE.Group;
  crossingLightL: THREE.MeshStandardMaterial;
  crossingLightR: THREE.MeshStandardMaterial;
  interiorCabinGroup: THREE.Group;
  exteriorTrainRoot: THREE.Group;
}

export interface SaundersbySceneRefs {
  root: THREE.Group;
  oceanMesh: THREE.Mesh;
  gulls: THREE.Group[];
}

export interface PetrolStationRefs {
  root: THREE.Group;
  priceBoardMat: THREE.MeshStandardMaterial;
  lastPriceStr: string;
}

export function createSimpleSignTexture(
  text: string,
  bgHex: string,
  fgHex: string,
  w = 256,
  h = 72
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.fillStyle = fgHex;
  ctx.font = `900 ${Math.round(h * 0.42)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 1, w - 20);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFuelPriceTexture(pricePerLitre: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 180);

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KINDLEWICK FUEL', 128, 36);

  const unleaded = `${(pricePerLitre * 100).toFixed(1)}p`;
  const diesel = `${((pricePerLitre + 0.08) * 100).toFixed(1)}p`;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(18, 56, 220, 48);
  ctx.fillRect(18, 118, 220, 48);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#4ade80';
  ctx.font = '800 22px monospace';
  ctx.fillText('UNLEADED', 26, 88);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fef08a';
  ctx.fillText(unleaded, 230, 88);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('DIESEL', 26, 150);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(diesel, 230, 150);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStripedAwningTex(colA: string, colB: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? colA : colB;
    ctx.fillRect(i * 16, 0, 16, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hyper-realistic Petrol Forecourt at x = -14, z = -18.6 (facing North onto Church Lane z = -26)
 */
export function buildPetrolStationForecourt(
  initialPrice: number,
  buildChar: () => THREE.Group
): PetrolStationRefs {
  const root = new THREE.Group();
  root.position.set(-14, 0, -18.6);

  // Concrete forecourt pad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(14.5, 0.14, 7.6),
    new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.85 })
  );
  pad.position.set(0, 0.07, -0.3);
  pad.receiveShadow = true;
  root.add(pad);

  // Canopy roof + emerald brand fascia + warm under-canopy LED strips
  const canopyRoof = new THREE.Mesh(
    new THREE.BoxGeometry(13.2, 0.52, 6.2),
    new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.35 })
  );
  canopyRoof.position.set(0, 4.35, -0.6);
  canopyRoof.castShadow = true;
  const canopyTrim = new THREE.Mesh(
    new THREE.BoxGeometry(13.3, 0.14, 6.3),
    new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.45 })
  );
  canopyTrim.position.set(0, 4.1, -0.6);
  const underLed = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 0.06, 4.8),
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fef9c3', emissiveIntensity: 1.25 })
  );
  underLed.position.set(0, 4.05, -0.6);
  root.add(canopyRoof, canopyTrim, underLed);

  // 4 steel support pillars
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.4, metalness: 0.3 });
  [[-5.2, -2.5], [5.2, -2.5], [-5.2, 1.2], [5.2, 1.2]].forEach(([px, pz]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, 4.1, 0.36), pillarMat);
    col.position.set(px, 2.05, pz);
    col.castShadow = true;
    root.add(col);
  });

  // Two twin-sided Fuel Pump Islands with digital displays, nozzles & hoses
  const islandMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.8 });
  const pumpBodyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 });
  const pumpTopMat = new THREE.MeshStandardMaterial({ color: '#047857', roughness: 0.35 });
  const screenMat = new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#38bdf8', emissiveIntensity: 0.55 });
  const hoseMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 });

  [-2.6, 2.6].forEach((ix) => {
    const island = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 1.15), islandMat);
    island.position.set(ix, 0.18, -0.6);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.75, 0.62), pumpBodyMat);
    pump.position.set(ix, 1.15, -0.6);
    pump.castShadow = true;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.3, 0.68), pumpTopMat);
    hood.position.set(ix, 2.05, -0.6);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.65), screenMat);
    screen.position.set(ix, 1.56, -0.6);
    const hoseL = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 6, 12, Math.PI), hoseMat);
    hoseL.position.set(ix - 0.52, 1.25, -0.6);
    hoseL.rotation.z = Math.PI / 2;
    const hoseR = hoseL.clone();
    hoseR.position.x = ix + 0.52;
    hoseR.rotation.z = -Math.PI / 2;
    // Safety bollards
    const bolL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.82, 8), bollardMat);
    bolL.position.set(ix - 1.15, 0.55, -0.6);
    const bolR = bolL.clone();
    bolR.position.x = ix + 1.15;
    root.add(island, pump, hood, screen, hoseL, hoseR, bolL, bolR);
  });

  // Back convenience kiosk booth
  const kiosk = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 2.9, 2.0),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 })
  );
  kiosk.position.set(0, 1.5, 2.3);
  kiosk.castShadow = true;
  const kioskWin = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.4, 0.12),
    new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde68a', emissiveIntensity: 0.55 })
  );
  kioskWin.position.set(0, 1.65, 1.28);
  root.add(kiosk, kioskWin);

  // Tall illuminated Price Totem facing Church Lane
  const totemPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.6, 0.32), new THREE.MeshStandardMaterial({ color: '#1e293b' }));
  totemPost.position.set(-6.3, 2.3, -3.5);
  const priceTex = createFuelPriceTexture(initialPrice);
  const priceBoardMat = new THREE.MeshStandardMaterial({
    map: priceTex,
    emissive: '#ffffff',
    emissiveMap: priceTex,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const totemBoard = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 0.24), priceBoardMat);
  totemBoard.position.set(-6.3, 3.6, -3.5);
  root.add(totemPost, totemBoard);

  // Forecourt attendant NPC
  const attendant = buildChar();
  attendant.position.set(3.5, 0.14, 1.1);
  attendant.rotation.y = Math.PI;
  root.add(attendant);

  return { root, priceBoardMat, lastPriceStr: initialPrice.toFixed(2) };
}

/**
 * Rebuild Tully's Outdoor Used Car Lot physical cars cleanly on the roadside plot at Westbrook Avenue
 */
export function populateUsedCarLotMesh(
  group: THREE.Group,
  listings: UsedCarListing[],
  buildVeh: (type: 'car' | 'van' | 'moped' | 'motorcycle', colorHex: string, modelId?: string) => THREE.Group
) {
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
  group.position.set(carLot.x, 0, carLot.z);

  // Gravel forecourt & festive yellow bunting
  const gravel = new THREE.Mesh(
    new THREE.BoxGeometry(14.5, 0.14, 12.2),
    new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.96 })
  );
  gravel.position.set(0, 0.07, 0);
  gravel.receiveShadow = true;
  group.add(gravel);

  const postMat = new THREE.MeshStandardMaterial({ color: '#1e293b' });
  const flagCols = ['#ef4444', '#facc15', '#3b82f6', '#22c55e'];
  [[-6.5, -5.5], [6.5, -5.5], [6.5, 5.5], [-6.5, 5.5]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 6), postMat);
    p.position.set(px, 1.6, pz);
    group.add(p);
  });
  for (let i = 0; i < 10; i++) {
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.34, 4),
      new THREE.MeshStandardMaterial({ color: flagCols[i % 4] })
    );
    f.rotation.x = Math.PI;
    f.position.set(6.5, 2.95, -4.6 + i * 1.0);
    group.add(f);
  }

  // Sales cabin + USED CARS sign
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.6, 4.2),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 })
  );
  cabin.position.set(-4.6, 1.35, -3.2);
  const signTex = createSimpleSignTexture("TULLY'S USED CARS", '#f59e0b', '#0f172a', 256, 64);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.9, 4.4),
    new THREE.MeshStandardMaterial({ map: signTex, emissive: '#f59e0b', emissiveIntensity: 0.2 })
  );
  sign.position.set(-2.95, 2.85, -3.2);
  group.add(cabin, sign);

  const slotCoords=carLot.slots;
  const paint = new THREE.MeshStandardMaterial({color:'#efdfb9'});
  for(const [x,z] of slotCoords){
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(.065,.015,4.82),paint);
    stripe.position.set(x+1.47,.145,z);
    group.add(stripe);
  }

  listings.forEach((car) => {
    if (car.sold) return;
    const slot = slotCoords[car.slotIndex % slotCoords.length];
    if (!slot) return;
    const mesh = buildVeh(car.category === 'van' ? 'van' : 'car', car.colorHex, car.modelId);
    mesh.position.set(slot[0], 0.14, slot[1]);
    mesh.rotation.y = slot[1]>0?Math.PI:0;
    group.add(mesh);

    // Windshield price tag
    const tagTex = createSimpleSignTexture(`£${car.askingPrice.toLocaleString()}`, '#facc15', '#111827', 128, 44);
    const tag = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.34, 0.95),
      new THREE.MeshStandardMaterial({ map: tagTex, emissive: '#fef08a', emissiveIntensity: 0.25 })
    );
    tag.rotation.y=Math.PI/2;
    tag.position.set(slot[0], car.category==='van'?2.15:1.8, slot[1] - Math.sign(slot[1])*.93);
    group.add(tag);
  });
}

/**
 * 4 Interactive Victoria Park Striped Market Stalls + Illuminated "Kindlewick Christmas Lights" Stage
 */
export function buildParkMarketStallsAndStage(
  outdoorsGroup: THREE.Group,
  buildChar: (coatColor: string, hairColor: string) => THREE.Group
) {
  const woodMat = new THREE.MeshStandardMaterial({ color: '#7c4e2e', roughness: 0.85 });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#44403c', roughness: 0.7 });

  PARK_MARKET_STALLS.forEach((stall, idx) => {
    const g = new THREE.Group();
    g.position.set(stall.x, 0.16, stall.z);

    // Counter table
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 1.15), woodMat);
    counter.position.set(0, 0.46, 0);
    counter.castShadow = true;
    g.add(counter);

    // 4 Canopy posts
    [[-1.2, -0.5], [1.2, -0.5], [-1.2, 0.5], [1.2, 0.5]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.35, 6), poleMat);
      post.position.set(px, 1.18, pz);
      g.add(post);
    });

    // Striped canvas pitched awning
    const awningTex = createStripedAwningTex(stall.stripeColorA, stall.stripeColorB);
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.14, 1.75),
      new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.7 })
    );
    canopy.position.set(0, 2.38, 0.05);
    canopy.rotation.x = 0.16;
    canopy.castShadow = true;
    g.add(canopy);

    // Front stall banner sign
    const signTex = createSimpleSignTexture(stall.shortLabel, stall.stripeColorA, '#ffffff', 220, 48);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.4, 0.08),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })
    );
    sign.position.set(0, 2.15, 0.76);
    g.add(sign);

    // Merchandise props on counter
    if (stall.id === 'stall_furniture') {
      const chair = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.5), new THREE.MeshStandardMaterial({ color: '#b45309' }));
      chair.position.set(-0.6, 1.2, 0);
      const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 8), new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#fbbf24', emissiveIntensity: 0.7 }));
      lamp.position.set(0.5, 1.22, 0);
      g.add(chair, lamp);
    } else if (stall.id === 'stall_cycles') {
      const wheelMat = new THREE.MeshStandardMaterial({ color: '#18181b' });
      [-0.7, 0.7].forEach((wx) => {
        const w = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 6, 12), wheelMat);
        w.position.set(wx, 1.25, 0.1);
        g.add(w);
      });
    } else if (stall.id === 'stall_lamps') {
      const cols = ['#fef08a', '#38bdf8', '#f472b6'];
      cols.forEach((c, ci) => {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 8, 8),
          new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.5 })
        );
        orb.position.set(-0.7 + ci * 0.7, 1.16, 0.1);
        g.add(orb);
      });
    } else {
      // Tea, Boba & Coffee cups
      const cupCols = ['#d97706', '#a855f7', '#78350f', '#f8fafc'];
      cupCols.forEach((c, ci) => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.24, 8), new THREE.MeshStandardMaterial({ color: c }));
        cup.position.set(-0.75 + ci * 0.5, 1.06, 0.12);
        g.add(cup);
      });
    }

    // Friendly Vendor NPC behind counter
    const vendor = buildChar(stall.stripeColorA, idx % 2 === 0 ? '#3b2416' : '#9ca3af');
    vendor.position.set(0, 0, -0.78);
    g.add(vendor);

    outdoorsGroup.add(g);
  });

  // Illuminated "KINDLEWICK CHRISTMAS LIGHTS" Park Bandstand / Stage in Victoria Park South Gardens (x = -7.8, z = 36.2, zero gate/tree overlap!)
  const stage = new THREE.Group();
  stage.position.set(-7.8, 0.16, 36.2);
  stage.rotation.y = -Math.PI / 2;

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.55, 2.8),
    new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.8 })
  );
  deck.position.y = 0.28;
  deck.castShadow = true;
  const backdrop = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 2.8, 0.18),
    new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.6 })
  );
  backdrop.position.set(0, 1.85, -1.32);
  const bannerTex = createSimpleSignTexture('KINDLEWICK CHRISTMAS LIGHTS', '#0f172a', '#fde047', 384, 80);
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(4.1, 0.85, 0.12),
    new THREE.MeshStandardMaterial({
      map: bannerTex,
      emissive: '#fbbf24',
      emissiveMap: bannerTex,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    })
  );
  banner.position.set(0, 2.65, -1.18);

  // Warm fairy bulb arch framing stage
  const stageCols = ['#facc15', '#ef4444', '#38bdf8', '#4ade80'];
  for (let i = 0; i < 9; i++) {
    const bx = -1.9 + i * 0.475;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 8),
      new THREE.MeshStandardMaterial({
        color: stageCols[i % 4],
        emissive: stageCols[i % 4],
        emissiveIntensity: 1.6,
      })
    );
    bulb.position.set(bx, 3.2, -1.16);
    stage.add(bulb);
  }
  stage.add(deck, backdrop, banner);
  outdoorsGroup.add(stage);
}

/**
 * Grand Kindlewick Casino Luxury Interior (16 × 13)
 */
export function buildCasinoInteriorScene(
  interiorGroup: THREE.Group,
  buildChar: (coatColor: string, hairColor: string) => THREE.Group
) {
  const roomW = 16;
  const roomD = 13;

  // Crimson & gold patterned casino carpet texture
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#58111a';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 108, 108);
  ctx.beginPath();
  ctx.moveTo(64, 16);
  ctx.lineTo(112, 64);
  ctx.lineTo(64, 112);
  ctx.lineTo(16, 64);
  ctx.closePath();
  ctx.stroke();
  const carpetTex = new THREE.CanvasTexture(c);
  carpetTex.colorSpace = THREE.SRGBColorSpace;
  carpetTex.wrapS = THREE.RepeatWrapping;
  carpetTex.wrapT = THREE.RepeatWrapping;
  carpetTex.repeat.set(8, 6);

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(roomW, 0.3, roomD),
    new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.85 })
  );
  floor.position.y = -0.15;
  floor.receiveShadow = true;
  interiorGroup.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: '#1e1326', roughness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.75, roughness: 0.25 });
  const feltMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.85 });
  const darkWood = new THREE.MeshStandardMaterial({ color: '#3b1d0f', roughness: 0.6 });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.4, 3.9, 0.32), wallMat);
  backWall.position.set(0, 1.95, -roomD / 2 - 0.12);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.9, roomD + 0.4), wallMat);
  leftWall.position.set(-roomW / 2 - 0.12, 1.95, 0);
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.4, 0.55, 0.25), goldMat);
  frontLip.position.set(0, 0.25, roomD / 2 + 0.1);
  const rightLip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.55, roomD + 0.4), goldMat);
  rightLip.position.set(roomW / 2 + 0.1, 0.25, 0);
  interiorGroup.add(backWall, leftWall, frontLip, rightLip);

  // Illuminated GRAND CASINO marquee on back wall
  const signTex = createSimpleSignTexture('THE GRAND KINDLEWICK CASINO', '#1e1b4b', '#fde047', 420, 72);
  const marquee = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.0, 0.14),
    new THREE.MeshStandardMaterial({ map: signTex, emissive: '#f59e0b', emissiveMap: signTex, emissiveIntensity: 0.7 })
  );
  marquee.position.set(0, 2.95, -roomD / 2 + 0.14);
  interiorGroup.add(marquee);

  // Cashier Cage (back-right)
  const cageDesk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.15, 1.1), darkWood);
  cageDesk.position.set(4.8, 0.58, -4.6);
  const cageSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.5, 0.1),
    new THREE.MeshStandardMaterial({ map: createSimpleSignTexture('CASHIER & CHIPS', '#065f46', '#fef08a', 220, 48) })
  );
  cageSign.position.set(4.8, 2.2, -5.1);
  const cashier = buildChar('#1e293b', '#111827');
  cashier.position.set(4.8, 0, -5.5);
  interiorGroup.add(cageDesk, cageSign, cashier);

  // 4 Glowing Slot Machine Cabinets along Left Wall
  const slotCols = ['#ef4444', '#eab308', '#a855f7', '#38bdf8'];
  for (let i = 0; i < 4; i++) {
    const sz = -3.8 + i * 2.3;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.0, 1.15), new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.4 }));
    cab.position.set(-6.9, 1.0, sz);
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.72, 0.84),
      new THREE.MeshStandardMaterial({ color: slotCols[i], emissive: slotCols[i], emissiveIntensity: 1.45 })
    );
    screen.position.set(-6.4, 1.32, sz);
    const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), goldMat);
    topCap.position.set(-6.9, 2.12, sz);
    interiorGroup.add(cab, screen, topCap);
  }

  // Green-Felt Blackjack Table (centre-left) + Dealer
  const bjBase = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.92, 16, 1, false, 0, Math.PI), darkWood);
  bjBase.position.set(-1.8, 0.46, -1.6);
  const bjFelt = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.06, 16, 1, false, 0, Math.PI), feltMat);
  bjFelt.position.set(-1.8, 0.94, -1.6);
  const bjDealer = buildChar('#0f172a', '#2c1e16');
  bjDealer.position.set(-1.8, 0, -2.85);
  interiorGroup.add(bjBase, bjFelt, bjDealer);

  // Roulette Table (centre-right) + Spinning Gold Wheel + Croupier
  const rTable = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 1.55), darkWood);
  rTable.position.set(2.8, 0.45, 0.8);
  const rFelt = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.06, 1.3), feltMat);
  rFelt.position.set(2.8, 0.92, 0.8);
  const rWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.16, 16), goldMat);
  rWheel.position.set(1.85, 1.0, 0.8);
  const croupier = buildChar('#7f1d1d', '#9ca3af');
  croupier.position.set(2.8, 0, -0.45);
  interiorGroup.add(rTable, rFelt, rWheel, croupier);

  // Stylish Casino Patrons
  const p1 = buildChar('#be185d', '#d97706');
  p1.position.set(-5.2, 0, -1.5);
  p1.rotation.y = -Math.PI / 2;
  const p2 = buildChar('#1d4ed8', '#111827');
  p2.position.set(2.8, 0, 2.35);
  p2.rotation.y = Math.PI;
  interiorGroup.add(p1, p2);
}

/**
 * Scenic Coastway Train Journey Corridor (Beaches & Beach Huts -> Grand Stone Arched Viaduct -> Dark Rock Tunnel -> Level Crossing Gates)
 */
export function buildScenicTrainCorridor(trainMesh: THREE.Group): ScenicTrainSceneRefs {
  const root = new THREE.Group();
  root.visible = false;

  const scrollGroup = new THREE.Group();
  root.add(scrollGroup);
  coastScenery(scrollGroup);

  // Continuous grassy hillside backdrop & railway trackbed
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(540, 114),
    new THREE.MeshStandardMaterial({ color: '#5c8c44', roughness: 0.92 })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(140, -0.02, -40);
  scrollGroup.add(grass);

  const ballast = new THREE.Mesh(
    new THREE.BoxGeometry(540, 0.24, 4.6),
    new THREE.MeshStandardMaterial({ color: '#6b6760', roughness: 0.96 })
  );
  ballast.position.set(140, 0.12, 0);
  scrollGroup.add(ballast);

  const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.24 });
  [-0.86, 0.86].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(540, 0.1, 0.12), railMat);
    rail.position.set(140, 0.28, rz);
    scrollGroup.add(rail);
  });

  // SECTION 1 (x = -40..115): SUNNY SANDY BEACH, COLOURFUL BEACH HUTS & ANIMATED OCEAN WAVES
  const sand = new THREE.Mesh(
    new THREE.BoxGeometry(200, 0.18, 16),
    new THREE.MeshStandardMaterial({ color: '#e5d3a3', roughness: 0.92 })
  );
  sand.position.set(40, -0.05, 13);
  scrollGroup.add(sand);

  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(540, 80),
    new THREE.MeshPhysicalMaterial({
      color: '#1b85a8',
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.95,
    })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(140, -0.22, 54);
  scrollGroup.add(oceanMesh);

  // Row of charming colourful British beach huts along the sea wall!
  const hutPalette = ['#dc2626', '#2563eb', '#16a34a', '#eab308', '#db2777', '#0891b2', '#7c3aed', '#f97316'];
  const roofWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });
  for (let i = 0; i < 24; i++) {
    const hx = -20 + i * 5.2;
    if(i%5===2) continue;
    const hut = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.5, 2.8),
      new THREE.MeshStandardMaterial({ color: hutPalette[i % hutPalette.length], roughness: 0.65 })
    );
    hut.position.set(hx, 1.25, 11.2);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.15, 4), roofWhite);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(hx, 3.05, 11.2);
    scrollGroup.add(hut, roof);
  }

  // SECTION 2 (x = 120..225): GRAND ARCHED STONE VIADUCT OVER RIVER & SHEEP PASTURES
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#8f7e6b', roughness: 0.88 });
  const valleyRiver = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 110),
    new THREE.MeshPhysicalMaterial({ color: '#1d7fa3', roughness: 0.16, clearcoat: 0.9 })
  );
  valleyRiver.rotation.x = -Math.PI / 2;
  valleyRiver.position.set(170, -5.2, 0);
  valleyRiver.rotation.z = 0.28;
  scrollGroup.add(valleyRiver);

  // Viaduct stone piers & side parapets
  for (let vx = 122; vx <= 220; vx += 14) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(4.2, 8.2, 5.4), stoneMat);
    pier.position.set(vx, -4.1, 0);
    scrollGroup.add(pier);
  }
  const viaductDeck = new THREE.Mesh(new THREE.BoxGeometry(108, 1.3, 5.6), stoneMat);
  viaductDeck.position.set(172, -0.55, 0);
  const paraN = new THREE.Mesh(new THREE.BoxGeometry(108, 0.95, 0.45), stoneMat);
  paraN.position.set(172, 0.55, -2.55);
  const paraS = paraN.clone();
  paraS.position.z = 2.55;
  scrollGroup.add(viaductDeck, paraN, paraS);

  // Grazing white & black sheep in valley pastures below viaduct
  const whiteWool = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9 });
  const blackWool = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.9 });
  for (let s = 0; s < 16; s++) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.58), s % 4 === 0 ? blackWool : whiteWool);
    sh.position.set(126 + s * 6.2, 0.32, -13 - (s % 3) * 4.2);
    scrollGroup.add(sh);
  }

  // SECTION 3 (x = 235..295): DARK ROCK TUNNEL
  const rockMat = new THREE.MeshStandardMaterial({ color: '#3b3a36', roughness: 0.96, flatShading: true });
  const tunnelPortal = new THREE.Mesh(new THREE.BoxGeometry(62, 8.5, .5), rockMat);
  tunnelPortal.position.set(265, 4.2, 4.4);
  const farPortal=tunnelPortal.clone(); farPortal.position.z=-4.4;
  const ceiling=new THREE.Mesh(new THREE.BoxGeometry(62,.6,9),rockMat);
  ceiling.position.set(265,6.45,0);
  scrollGroup.add(farPortal,ceiling);
  const tunnelHill = new THREE.Mesh(new THREE.ConeGeometry(34, 18, 8), new THREE.MeshStandardMaterial({ color: '#3f6e34', roughness: 0.92, flatShading: true }));
  tunnelHill.position.set(265, 15.58, -5);
  scrollGroup.add(tunnelPortal, tunnelHill);

  // SECTION 4 (x = 325): ANIMATED STRIPED RAILWAY LEVEL CROSSING WITH WAITING CARS & NPCS
  const roadMat = new THREE.MeshStandardMaterial({ color: '#2d3138', roughness: 0.88 });
  const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 34), roadMat);
  crossRoad.position.set(325, 0.14, 0);
  scrollGroup.add(crossRoad);

  const postMat = new THREE.MeshStandardMaterial({ color: '#1e293b' });
  const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
  const crossingLightL = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 2.0 });
  const crossingLightR = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 0.1 });

  const makeGate = (gx: number, gz: number, dir: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(gx, 1.15, gz);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.14), redMat);
    bar.position.x = dir * 2.8;
    const stripe1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.17, 0.15), whiteMat);
    stripe1.position.x = dir * 1.4;
    const stripe2 = stripe1.clone();
    stripe2.position.x = dir * 3.8;
    pivot.add(bar, stripe1, stripe2);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 0.28), postMat);
    post.position.set(gx, 1.1, gz);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), dir > 0 ? crossingLightL : crossingLightR);
    lamp.position.set(gx, 2.35, gz);
    scrollGroup.add(post, lamp, pivot);
    return pivot;
  };
  const crossingGateLeft = makeGate(321.4, -3.6, 1);
  const crossingGateRight = makeGate(328.6, 3.6, -1);

  // Waiting colourful cars behind the level crossing gates
  const waitCar1 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 3.6), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 }));
  waitCar1.position.set(323.2, 0.72, -7.8);
  const waitCar2 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 3.6), new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.35 }));
  waitCar2.position.set(326.8, 0.72, 8.2);
  scrollGroup.add(waitCar1, waitCar2);

  // Exterior Coastway Train (stationary at x=0 while scrollGroup slides past!)
  const exteriorTrainRoot = new THREE.Group();
  trainMesh.position.set(0, 1.72, 0);
  exteriorTrainRoot.add(trainMesh);
  root.add(exteriorTrainRoot);

  // Cozy Inside-Carriage View Frame (visible ONLY when player toggles "Inside View")
  const interiorCabinGroup = new THREE.Group();
  interiorCabinGroup.visible = false;
  const wallCream = new THREE.MeshStandardMaterial({ color: '#e7e2d4', roughness: 0.75 });
  const seatTeal = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.85 });
  const tableWood = new THREE.MeshStandardMaterial({ color: '#a87c4f', roughness: 0.6 });
  // Lower wall panel beneath panoramic window + overhead luggage rack + opposing seats + wood table
  const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(11, 1.1, 0.16), wallCream);
  lowerPanel.position.set(0, 0.6, 1.45);
  const upperPanel = new THREE.Mesh(new THREE.BoxGeometry(11, 0.65, 0.16), wallCream);
  upperPanel.position.set(0, 3.15, 1.45);
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.2), wallCream);
  pillarL.position.set(-2.15, 1.85, 1.45);
  const pillarR = pillarL.clone();
  pillarR.position.x = 2.15;
  const seatL = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.15, 1.25), seatTeal);
  seatL.position.set(-1.1, 0.85, 0.6);
  const seatR = seatL.clone();
  seatR.position.x = 1.1;
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 1.15), tableWood);
  table.position.set(0, 1.05, 0.75);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.16, 10), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
  mug.position.set(0.25, 1.17, 0.7);
  const cabinLight = new THREE.PointLight('#fde68a', 6, 9);
  cabinLight.position.set(0, 2.8, -0.2);
  interiorCabinGroup.add(lowerPanel, upperPanel, pillarL, pillarR, seatL, seatR, table, cabinLight);
  carriageTrim(interiorCabinGroup);
  root.add(interiorCabinGroup);

  return {
    root,
    scrollGroup,
    oceanMesh,
    crossingGateLeft,
    crossingGateRight,
    crossingLightL,
    crossingLightR,
    interiorCabinGroup,
    exteriorTrainRoot,
  };
}

/**
 * Second Physical Walkable Coastal Town: SAUNDERSBY (Station, Promenade, Sandy Beach, Chippy, Gelato, & Mother's House!)
 */
export function buildSaundersbyTown(
  parkedTrainMesh: THREE.Group,
  buildChar: (coatColor: string, hairColor: string) => THREE.Group
): SaundersbySceneRefs {
  const root = new THREE.Group();
  root.visible = false;

  // Town green & stone esplanade promenade
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(130, 56),
    new THREE.MeshStandardMaterial({ color: '#619349', roughness: 0.92 })
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(4, 0, -24);
  lawn.receiveShadow = true;
  root.add(lawn);

  const promenade = new THREE.Mesh(
    new THREE.BoxGeometry(110, 0.22, 11.5),
    new THREE.MeshStandardMaterial({ color: '#d5cdbd', roughness: 0.86 })
  );
  promenade.position.set(4, 0.05, -2.2);
  promenade.receiveShadow = true;
  root.add(promenade);

  // Sea wall railings along promenade edge (z = 3.5) with steps down to beach
  const railMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.5, metalness: 0.4 });
  [-24, 18].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(34, 0.92, 0.14), railMat);
    rail.position.set(rx, 0.58, 3.4);
    root.add(rail);
  });

  // Golden sandy Saundersby beach & shimmering ocean
  const sand = new THREE.Mesh(
    new THREE.BoxGeometry(140, 0.16, 16),
    new THREE.MeshStandardMaterial({ color: '#ebd7a7', roughness: 0.94 })
  );
  sand.position.set(4, -0.05, 11.2);
  sand.receiveShadow = true;
  root.add(sand);

  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 60),
    new THREE.MeshPhysicalMaterial({
      color: '#1b84a8',
      roughness: 0.15,
      metalness: 0.14,
      clearcoat: 0.95,
    })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(4, -0.18, 46);
  root.add(oceanMesh);

  // Colourful beach huts along the western beach edge
  const hutCols = ['#ef4444', '#3b82f6', '#eab308', '#10b981', '#ec4899'];
  for (let i = 0; i < 5; i++) {
    const h = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.2, 2.4),
      new THREE.MeshStandardMaterial({ color: hutCols[i], roughness: 0.7 })
    );
    h.position.set(-28 + i * 3.8, 1.1, 7.6);
    const r = new THREE.Mesh(new THREE.ConeGeometry(2.0, 0.9, 4), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
    r.rotation.y = Math.PI / 4;
    r.position.set(-28 + i * 3.8, 2.65, 7.6);
    root.add(h, r);
  }

  // Saundersby Coastway Railway Track + Parked Train at Station!
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(120, 0.16, 4.4), new THREE.MeshStandardMaterial({ color: '#6b6760' }));
  ballast.position.set(0, 0.08, -23.5);
  root.add(ballast);
  parkedTrainMesh.position.set(-16, 1.72, -23.5);
  root.add(parkedTrainMesh);

  // Build all 5 Saundersby buildings cleanly (Station, Mum's Cottage, Chippy, Pier Gelato, Harbourmaster Cottage)
  SAUNDERSBY_BUILDINGS.forEach((b) => {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);

    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, b.h, b.d),
      new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.82 })
    );
    wall.position.y = b.h / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.72, 2.5, 4),
      new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.75 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = b.h + 1.2;
    roof.castShadow = true;
    g.add(roof);

    // Front door & glowing windows
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 2.15, 0.14),
      new THREE.MeshStandardMaterial({ color: b.fasciaColor || '#1e3a5f', roughness: 0.5 })
    );
    door.position.set(0, 1.1, b.d / 2 + 0.06);
    g.add(door);

    const winMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde68a', emissiveIntensity: 0.55 });
    [-b.w * 0.28, b.w * 0.28].forEach((wx) => {
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.12), winMat);
      w1.position.set(wx, 2.2, b.d / 2 + 0.05);
      g.add(w1);
    });

    if (b.signText) {
      const tex = createSimpleSignTexture(b.signText, b.fasciaColor || '#0f4c5c', '#ffffff', 256, 56);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(b.w - 0.8, 6.2), 0.72, 0.14),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
      );
      sign.position.set(0, 3.35, b.d / 2 + 0.12);
      g.add(sign);
    }

    if (b.id === 'saundersby_mums_house') {
      // Pretty seaside flower boxes & picket garden outside Mum's cottage!
      const picket = new THREE.Mesh(
        new THREE.BoxGeometry(b.w + 1.4, 0.72, 0.14),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 })
      );
      picket.position.set(0, 0.36, b.d / 2 + 2.1);
      // Mum waving near her front garden!
      const mum = buildChar('#9d174d', '#d1d5db');
      mum.position.set(2.4, 0.14, b.d / 2 + 1.2);
      g.add(picket, mum);
    }

    root.add(g);
  });

  // Promenade seating benches (interactive!)
  const benchMat = new THREE.MeshStandardMaterial({ color: '#7c4e2e', roughness: 0.8 });
  [-10, 4, 20].forEach((bx) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 0.65), benchMat);
    seat.position.set(bx, 0.52, 2.0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.44, 0.12), benchMat);
    back.position.set(bx, 0.82, 1.72);
    root.add(seat, back);
  });

  // Circling coastal seagulls
  const gulls: THREE.Group[] = [];
  const gullMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });
  for (let i = 0; i < 6; i++) {
    const gull = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.46), gullMat);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.18), gullMat);
    wingL.position.x = -0.34;
    const wingR = wingL.clone();
    wingR.position.x = 0.34;
    gull.add(body, wingL, wingR);
    gull.position.set(-15 + i * 9, 8.5 + (i % 3) * 1.4, 14 + (i % 2) * 8);
    root.add(gull);
    gulls.push(gull);
  }

  return { root, oceanMesh, gulls };
}
