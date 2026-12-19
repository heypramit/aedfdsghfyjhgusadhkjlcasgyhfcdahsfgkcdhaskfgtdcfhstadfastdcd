import * as THREE from 'three';
import { asphalt, contactPatch, foundationShadows, grain, growCanopies, ripples, streetSlab, windowGlass } from './townSurfaces';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CharacterConfig, GameState, OwnedVehicle, PlacedFurniture, SceneMode, SeatTarget, StreetNpcProfile, TrainModelId } from '../types/game';
import { DOORSTEP_CATALOG, STREET_NPC_ROSTER, TOWN_BUILDINGS, TownBuilding } from '../data/worldData';
import { EXTRA_FURNITURE_CATALOG, PROPERTY_CATALOG, resolveHomeBuildingId } from '../data/extendedData';
import { TRAIN_MODELS, computeRoadRoute } from '../data/systemsData';
import { PARK_MARKET_STALLS, SAUNDERSBY_BUILDINGS } from '../data/kindlewickSystems';
import {
  buildCasinoInteriorScene,
  buildParkMarketStallsAndStage,
  buildPetrolStationForecourt,
  buildSaundersbyTown,
  buildScenicTrainCorridor,
  createFuelPriceTexture,
  createSimpleSignTexture,
  PetrolStationRefs,
  populateUsedCarLotMesh,
  SaundersbySceneRefs,
  ScenicTrainSceneRefs,
} from './kindlewickBuilders';
import { buildTexturedFurnitureMesh } from './furnitureFactory';
import { buildInteriorLayout, splitWallIntoBoxes } from './interiorLayout';
import { isBonfireNight } from '../state/useGameStore';

// Reusable scratch vectors (never allocate inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();

function detectSoftwareGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|Mesa OffScreen/i.test(renderer);
  } catch {
    return false;
  }
}

// === HIGH-CLARITY PROCEDURAL PBR TEXTURES ===
function createBrickTexture(baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#978979'; // crisp lime mortar
  ctx.fillRect(0, 0, 256, 256);

  const base = new THREE.Color(baseHex);
  const rows = 16;
  const cols = 8;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw / 2);
    for (let c = -1; c <= cols; c++) {
      const shade = 0.86 + (((r * 17 + c * 11) & 15) / 15) * 0.24;
      const col = base.clone().multiplyScalar(shade);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(c * cw + offset + 1, r * rh + 1, cw - 2, rh - 2);
      // Crisp top highlight bevel
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, 2);
    }
  }
  grain(ctx, 24);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.6, 2.1);
  tex.anisotropy = 8;
  return tex;
}

function createRoofTileTexture(baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const base = new THREE.Color(baseHex);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  const rows = 14;
  const cols = 10;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw / 2);
    for (let c = -1; c <= cols; c++) {
      const shade = 0.9 + (((r * 13 + c * 9) & 7) / 7) * 0.18;
      const col = base.clone().multiplyScalar(shade);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 3);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, (r + 1) * rh - 2.5, 256, 2.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = 8;
  return tex;
}

function createPavementTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#c8c0b1';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle paving slab shade variation
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.fillStyle = ((x + y) / 64) % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(40,35,25,0.04)';
      ctx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  ctx.strokeStyle = 'rgba(72,66,58,0.34)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  grain(ctx, 22);
  tex.anisotropy = 8;
  return tex;
}

function createGrassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  // Rich natural British meadow base with gentle mown-lawn tonal striping
  ctx.fillStyle = '#5f8f45';
  ctx.fillRect(0, 0, 512, 512);
  for (let stripe = 0; stripe < 8; stripe++) {
    ctx.fillStyle = stripe % 2 === 0 ? 'rgba(130, 185, 82, 0.14)' : 'rgba(42, 78, 32, 0.10)';
    ctx.fillRect(stripe * 64, 0, 64, 512);
  }
  // Organic clover & sunlit moss patches
  for (let i = 0; i < 120; i++) {
    const px = (i * 89 + 17) % 512;
    const py = (i * 137 + 41) % 512;
    const r = 10 + (i % 18);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(122, 174, 76, 0.16)' : 'rgba(46, 86, 36, 0.14)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine individual grass blade strokes
  for (let i = 0; i < 3600; i++) {
    const x = (i * 73 + (i % 7) * 19) % 512;
    const y = (i * 131 + (i % 11) * 13) % 512;
    const h = 4 + (i % 6);
    ctx.fillStyle =
      i % 5 === 0
        ? 'rgba(164, 208, 102, 0.42)'
        : i % 3 === 0
        ? 'rgba(38, 76, 28, 0.34)'
        : 'rgba(92, 146, 62, 0.32)';
    ctx.fillRect(x, y, 1.5, h);
  }
  // Tiny scattered meadow daisies & buttercup wildflowers
  for (let i = 0; i < 54; i++) {
    const x = (i * 193 + 29) % 512;
    const y = (i * 251 + 73) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.58)' : 'rgba(255, 255, 255, 0.48)';
    ctx.fillRect(x, y, 2.5, 2.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  grain(ctx, 20);
  tex.repeat.set(35, 34);
  tex.anisotropy = 8;
  return tex;
}

function createBusStopDecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 96);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.setLineDash([14, 8]);
  ctx.strokeRect(6, 6, 244, 84);
  ctx.setLineDash([]);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 36px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BUS STOP', 128, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMiniRoundaboutTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.arc(64, 64, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 6;
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(64, 64, 46, a, a + 1.25);
    ctx.stroke();
    // Arrowhead
    const tipA = a + 1.32;
    const tx = 64 + Math.cos(tipA) * 46;
    const ty = 64 + Math.sin(tipA) * 46;
    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSolarPanelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f2342';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 128; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 64);
    ctx.stroke();
  }
  for (let y = 0; y <= 64; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTexture(
  text: string,
  bgColor: string,
  textColor: string,
  italic = false,
  width = 256,
  height = 64
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, width - 8, height - 8);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = text.length > 16 ? 21 : text.length > 12 ? 25 : 29;
  ctx.font = `${italic ? 'italic ' : ''}800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(text, width / 2, height / 2 + 1, width - 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAwningTexture(stripeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const stripes = 8;
  const sw = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeHex : '#f8f5ee';
    ctx.fillRect(i * sw, 0, sw, canvas.height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createCheckerTexture(c1: string, c2: string, squares = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const s = 256 / squares;
  for (let y = 0; y < squares; y++) {
    for (let x = 0; x < squares; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
      ctx.fillRect(x * s, y * s, s, s);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  return tex;
}

let cachedGlowPoolTex: THREE.CanvasTexture | null = null;
function createGlowPoolTexture(): THREE.CanvasTexture {
  if (cachedGlowPoolTex) return cachedGlowPoolTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 224, 150, 0.85)');
  grad.addColorStop(0.45, 'rgba(248, 198, 102, 0.42)');
  grad.addColorStop(0.8, 'rgba(245, 188, 92, 0.10)');
  grad.addColorStop(1, 'rgba(245, 188, 92, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedGlowPoolTex = tex;
  return tex;
}

let cachedHeadlightBeamTex: THREE.CanvasTexture | null = null;
function createHeadlightBeamTexture(): THREE.CanvasTexture {
  if (cachedHeadlightBeamTex) return cachedHeadlightBeamTex;
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Canvas TOP (y=0) maps to car front bumper (-Z); Canvas BOTTOM (y=512) maps far down road (+Z) after rotation.x = -PI/2.
  const drawLampBeam = (originX: number, spreadShift: number) => {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 42 ultra-fine overlapping soft discs create a seamless, silky conical projector wash with ZERO banding or sharp lines
    const steps = 42;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const cy = 20 + t * 425;
      const cx = originX + spreadShift * Math.pow(t, 0.92);
      const rx = 14 + t * 56;
      const ry = 22 + t * 64;
      const alpha = Math.pow(1 - t, 1.4) * 0.135;
      const maxR = Math.max(rx, ry);
      const g = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, maxR);
      g.addColorStop(0, `rgba(255, 253, 238, ${alpha.toFixed(4)})`);
      g.addColorStop(0.42, `rgba(255, 240, 186, ${(alpha * 0.65).toFixed(4)})`);
      g.addColorStop(0.75, `rgba(254, 224, 138, ${(alpha * 0.22).toFixed(4)})`);
      g.addColorStop(1, 'rgba(254, 215, 115, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx / maxR, ry / maxR);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, maxR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Crisp, soft-feathered xenon hot-spot right in front of each headlight lens
    const coreG = ctx.createRadialGradient(originX, 26, 2, originX + spreadShift * 0.2, 128, 138);
    coreG.addColorStop(0, 'rgba(255, 255, 250, 0.92)');
    coreG.addColorStop(0.28, 'rgba(255, 248, 214, 0.52)');
    coreG.addColorStop(0.65, 'rgba(254, 232, 162, 0.16)');
    coreG.addColorStop(1, 'rgba(254, 220, 130, 0)');
    ctx.fillStyle = coreG;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  };

  drawLampBeam(98, -30);
  drawLampBeam(158, 30);

  // Soft vertical fade mask (smooth start at bumper, completely invisible before far edge)
  ctx.globalCompositeOperation = 'destination-in';
  const maskY = ctx.createLinearGradient(0, 0, 0, h);
  maskY.addColorStop(0, 'rgba(255,255,255,0)');
  maskY.addColorStop(0.035, 'rgba(255,255,255,1)');
  maskY.addColorStop(0.68, 'rgba(255,255,255,0.88)');
  maskY.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = maskY;
  ctx.fillRect(0, 0, w, h);

  // Soft horizontal vignette mask so side edges of the beam plane are 100% invisible
  const maskX = ctx.createLinearGradient(0, 0, w, 0);
  maskX.addColorStop(0, 'rgba(255,255,255,0)');
  maskX.addColorStop(0.14, 'rgba(255,255,255,1)');
  maskX.addColorStop(0.86, 'rgba(255,255,255,1)');
  maskX.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = maskX;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedHeadlightBeamTex = tex;
  return tex;
}

// === SOLID WORLD COLLISION RESOLVER (Buildings + Parked Vehicles + Station) ===
export interface CollisionResult {
  x: number;
  z: number;
  hit: boolean;
  hitType: 'building' | 'vehicle' | 'boundary' | null;
  hitName?: string;
}

interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  name: string;
}

interface CircleCollider {
  x: number;
  z: number;
  r: number;
  name: string;
}

const STATIC_BUILDING_BOXES: AABB[] = TOWN_BUILDINGS.filter(
  (b) =>
    b.id !== 'victoria_park' &&
    b.id !== 'kettle_dog_park' &&
    b.id !== 'market_pitch' &&
    b.id !== 'river_bridge_overlook' &&
    b.id !== 'petrol_station' &&
    b.id !== 'used_car_lot' &&
    b.category !== 'bus_stop' &&
    b.id !== 'kettleby_station'
).map((b) => ({
  minX: b.x - b.w / 2 - 0.15,
  maxX: b.x + b.w / 2 + 0.15,
  minZ: b.z - b.d / 2 - 0.15,
  maxZ: b.z + b.d / 2 + 0.15,
  name: b.name,
}));

// Precise Petrol Station back kiosk + Used Car Lot sales cabin colliders (so forecourts remain open & drive/walkable!)
STATIC_BUILDING_BOXES.push(
  { minX: -17.0, maxX: -11.0, minZ: -17.3, maxZ: -15.2, name: 'Petrol Station Kiosk' },
  { minX: -88.8, maxX: -85.4, minZ: -4.8, maxZ: -0.5, name: "Tully's Used Car Cabin" }
);

// Kindlewick Station main building (x=43, w=18 -> 34..52, z=-42, d=8 -> -46..-38) split cleanly into West & East Wings
// leaving a 4.3m open central ticket-hall archway (x = 40.85..45.15) leading straight through the Ticket Gates onto Platform 1!
STATIC_BUILDING_BOXES.push(
  { minX: 33.85, maxX: 40.85, minZ: -46.15, maxZ: -37.85, name: 'Kindlewick Station West Hall' },
  { minX: 45.15, maxX: 52.15, minZ: -46.15, maxZ: -37.85, name: 'Kindlewick Station East Hall' }
);

// Railway track trenches (solid so you cannot fall onto live rails, while Platforms 1, 2, 3 remain 100% walkable!)
// Platform 1: z = -48.6 .. -45.4 | Track 1: z = -51.7 .. -48.7
// Platform 2: z = -55.4 .. -52.2 | Track 2 & 3: z = -62.0 .. -55.6
// Platform 3: z = -65.4 .. -62.2
STATIC_BUILDING_BOXES.push(
  { minX: -90, maxX: 90, minZ: -51.6, maxZ: -48.8, name: 'Track 1 Live Rails' },
  { minX: -90, maxX: 90, minZ: -61.9, maxZ: -55.7, name: 'Tracks 2 & 3 Live Rails' },
  // Left & Right platform end-guards (keep pedestrians on the 38m station platforms)
  { minX: -90, maxX: 18.2, minZ: -66.5, maxZ: -45.5, name: 'Railway Embankment Fence' },
  { minX: 57.8, maxX: 90, minZ: -66.5, maxZ: -45.5, name: 'Railway Embankment Fence' }
);

// Solid Bus Stop Shelters (back & posts — you walk right up to the front kerb!)
TOWN_BUILDINGS.filter((b) => b.category === 'bus_stop').forEach((b) => {
  STATIC_BUILDING_BOXES.push({
    minX: b.x - b.w * 0.44,
    maxX: b.x + b.w * 0.44,
    minZ: b.z - b.d * 0.44,
    maxZ: b.z + b.d * 0.44,
    name: b.name,
  });
});

// Victoria Park North & South Gardens Perimeter Iron Fence Segments (4 WIDE 3.6m open walk-through gates per block!)
const STATIC_PROP_BOXES: AABB[] = [
  // === VICTORIA PARK NORTH (x = -24..-4, z = 5.2..22.8) ===
  // North fence (open gate at x = -15.8..-12.2)
  { minX: -24.0, maxX: -15.8, minZ: 4.95, maxZ: 5.45, name: 'Victoria Park Fence' },
  { minX: -12.2, maxX: -4.0, minZ: 4.95, maxZ: 5.45, name: 'Victoria Park Fence' },
  // South fence (open gate at x = -15.8..-12.2)
  { minX: -24.0, maxX: -15.8, minZ: 22.55, maxZ: 23.05, name: 'Victoria Park Fence' },
  { minX: -12.2, maxX: -4.0, minZ: 22.55, maxZ: 23.05, name: 'Victoria Park Fence' },
  // West fence (open gate at z = 12.2..15.8)
  { minX: -24.05, maxX: -23.55, minZ: 5.0, maxZ: 12.2, name: 'Victoria Park Fence' },
  { minX: -24.05, maxX: -23.55, minZ: 15.8, maxZ: 23.0, name: 'Victoria Park Fence' },
  // East fence (open gate at z = 12.2..15.8)
  { minX: -4.45, maxX: -3.95, minZ: 5.0, maxZ: 12.2, name: 'Victoria Park Fence' },
  { minX: -4.45, maxX: -3.95, minZ: 15.8, maxZ: 23.0, name: 'Victoria Park Fence' },

  // === VICTORIA PARK SOUTH GARDENS (x = -24..-4, z = 32.0..51.2) ===
  // North fence (open gate at x = -15.8..-12.2 across from Mill Rd Zebra Crossing!)
  { minX: -24.0, maxX: -15.8, minZ: 31.75, maxZ: 32.25, name: 'Victoria Park South Fence' },
  { minX: -12.2, maxX: -4.0, minZ: 31.75, maxZ: 32.25, name: 'Victoria Park South Fence' },
  // South fence (open gate at x = -15.8..-12.2 onto Riverside Blvd!)
  { minX: -24.0, maxX: -15.8, minZ: 50.95, maxZ: 51.45, name: 'Victoria Park South Fence' },
  { minX: -12.2, maxX: -4.0, minZ: 50.95, maxZ: 51.45, name: 'Victoria Park South Fence' },
  // West fence (open gate at z = 39.8..43.4)
  { minX: -24.05, maxX: -23.55, minZ: 32.0, maxZ: 39.8, name: 'Victoria Park South Fence' },
  { minX: -24.05, maxX: -23.55, minZ: 43.4, maxZ: 51.2, name: 'Victoria Park South Fence' },
  // East fence (open gate at z = 39.8..43.4)
  { minX: -4.45, maxX: -3.95, minZ: 32.0, maxZ: 39.8, name: 'Victoria Park South Fence' },
  { minX: -4.45, maxX: -3.95, minZ: 43.4, maxZ: 51.2, name: 'Victoria Park South Fence' },

  // North & South Park flowerbeds & benches (strictly aligned with visual meshes!)
  { minX: -19.5, maxX: -16.9, minZ: 10.45, maxZ: 11.75, name: 'Park Flowerbed' },
  { minX: -11.1, maxX: -8.5, minZ: 10.45, maxZ: 11.75, name: 'Park Flowerbed' },
  { minX: -11.1, maxX: -8.5, minZ: 16.15, maxZ: 17.45, name: 'Park Flowerbed' },
  { minX: -19.2, maxX: -17.2, minZ: 12.1, maxZ: 12.8, name: 'Park Bench' },
  { minX: -10.8, maxX: -8.8, minZ: 12.1, maxZ: 12.8, name: 'Park Bench' },
  { minX: -10.8, maxX: -8.8, minZ: 18.1, maxZ: 18.8, name: 'Park Bench' },
  { minX: -18.8, maxX: -16.8, minZ: 39.65, maxZ: 40.35, name: 'South Park Bench' },
  { minX: -11.2, maxX: -9.2, minZ: 39.65, maxZ: 40.35, name: 'South Park Bench' },
  // Illuminated Christmas Lights Bandstand Stage collider in South Gardens
  { minX: -9.3, maxX: -6.3, minZ: 33.9, maxZ: 38.5, name: 'Kindlewick Park Bandstand' },
  // Telephone box & Station kiosk
  { minX: -24.3, maxX: -23.1, minZ: -5.0, maxZ: -3.8, name: 'Red Telephone Box' },
  { minX: 51.7, maxX: 55.3, minZ: -41.0, maxZ: -38.0, name: 'Station Coffee Kiosk' },
];

// Dynamic runtime circle colliders for all Trees, Traffic Signal Poles, Streetlights, Park Memorial & Pond!
const RUNTIME_CIRCLE_COLLIDERS: CircleCollider[] = [];

function registerCircleCollider(x: number, z: number, r: number, name: string) {
  for (let i = 0; i < RUNTIME_CIRCLE_COLLIDERS.length; i++) {
    const c = RUNTIME_CIRCLE_COLLIDERS[i];
    if (Math.abs(c.x - x) < 0.25 && Math.abs(c.z - z) < 0.25) return;
  }
  RUNTIME_CIRCLE_COLLIDERS.push({ x, z, r, name });
}

function resolveSingleBox(x: number, z: number, radius: number, box: AABB): { x: number; z: number; collided: boolean } {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) {
    return { x, z, collided: false };
  }
  if (distSq < 0.00001) {
    const penL = Math.abs(x - box.minX);
    const penR = Math.abs(box.maxX - x);
    const penT = Math.abs(z - box.minZ);
    const penB = Math.abs(box.maxZ - z);
    const minP = Math.min(penL, penR, penT, penB);
    if (minP === penL) return { x: box.minX - radius, z, collided: true };
    if (minP === penR) return { x: box.maxX + radius, z, collided: true };
    if (minP === penT) return { x, z: box.minZ - radius, collided: true };
    return { x, z: box.maxZ + radius, collided: true };
  }
  const dist = Math.sqrt(distSq);
  const push = radius - dist;
  return {
    x: x + (dx / dist) * push,
    z: z + (dz / dist) * push,
    collided: true,
  };
}

// Exact Ground/Platform/Bridge Deck Elevation Heightmap (prevents sinking on station platforms or clipping canal bridges!)
export function getGroundElevation(x: number, z: number, scene: SceneMode | string = 'outdoors'): number {
  if (scene === 'saundersby') {
    if (z > 3.6) return 0.04;
    return 0.14;
  }
  if (scene !== 'outdoors') return 0.0;

  // Kindlewick Station Platforms 1, 2, 3 (slab top sits cleanly at y = 0.88)
  if (x >= 17.8 && x <= 58.2) {
    // Platform 1, 2, 3 tops
    if ((z >= -48.75 && z <= -45.25) || (z >= -55.75 && z <= -51.85) || (z >= -65.55 && z <= -62.05)) {
      return 0.88;
    }
    // Smooth entry steps/ramp from Ticket Hall concourse (x=40.6..45.4, z=-43.5..-45.25) up onto Platform 1!
    if (x >= 40.6 && x <= 45.4 && z < -43.5 && z > -45.25) {
      const t = (-43.5 - z) / 1.75;
      return 0.14 + Math.max(0, Math.min(1, t)) * (0.88 - 0.14);
    }
  }

  // Arched Stone River Bridges at x = -28 (Kindlewick Bridge), x = 0 (Market St Road Bridge), and x = 28 (Station Rd Bridge)
  const onWestBridgeX = Math.abs(x + 28) <= 2.65;
  const onMainBridgeX = Math.abs(x) <= 4.35;
  const onEastBridgeX = Math.abs(x - 28) <= 2.65;
  if (onWestBridgeX || onMainBridgeX || onEastBridgeX) {
    if (z >= 60.2 && z <= 67.8) return 0.78;
    // Smooth north ramp (58.2..60.2)
    if (z >= 58.2 && z < 60.2) {
      const t = (z - 58.2) / 2.0;
      return 0.14 + t * (0.78 - 0.14);
    }
    // Smooth south ramp (67.8..69.8)
    if (z > 67.8 && z <= 69.8) {
      const t = (69.8 - z) / 2.0;
      return 0.14 + t * (0.78 - 0.14);
    }
  }

  return 0.14;
}

// Centralized City-Wide Smart Parking Bay Registry (prevents overlapping/stacking cars at Station, High St, Tully's, or Homes!)
const CITY_PARKING_BAYS: { x: number; z: number; heading: number; label: string }[] = [
  // Station Car Park (7 clean bays!)
  { x: 28.5, z: -29.2, heading: Math.PI, label: 'Station Bay 1' },
  { x: 31.5, z: -29.2, heading: Math.PI, label: 'Station Bay 2' },
  { x: 34.5, z: -29.2, heading: Math.PI, label: 'Station Bay 3' },
  { x: 37.5, z: -29.2, heading: Math.PI, label: 'Station Bay 4' },
  { x: 40.5, z: -29.2, heading: Math.PI, label: 'Station Bay 5' },
  { x: 43.5, z: -29.2, heading: Math.PI, label: 'Station Bay 6' },
  { x: 46.5, z: -29.2, heading: Math.PI, label: 'Station Bay 7' },
  // Home & Kindlewick Street kerbside bays
  { x: -31.8, z: 17.5, heading: 0, label: 'Kindlewick St Bay 1' },
  { x: -31.8, z: 11.5, heading: 0, label: 'Kindlewick St Bay 2' },
  { x: -31.8, z: 23.0, heading: 0, label: 'Kindlewick St Bay 3' },
  // Tully's Motors & West High St bays
  { x: -55.0, z: -4.6, heading: Math.PI / 2, label: "Tully's Bay 1" },
  { x: -49.0, z: -4.6, heading: Math.PI / 2, label: "Tully's Bay 2" },
  { x: -61.0, z: -4.6, heading: Math.PI / 2, label: "Tully's Bay 3" },
  // High Street & Market Bays
  { x: -12.0, z: -4.6, heading: Math.PI / 2, label: 'High St West' },
  { x: 14.0, z: -4.6, heading: Math.PI / 2, label: 'High St Central' },
  { x: 44.0, z: -4.6, heading: Math.PI / 2, label: 'High St East' },
  // Mill Road & Park Bays
  { x: -16.0, z: 31.6, heading: Math.PI / 2, label: 'Mill Rd West' },
  { x: 16.0, z: 31.6, heading: Math.PI / 2, label: 'Mill Rd East' },
  // Grand Casino Valet & East Ring
  { x: 71.8, z: 23.0, heading: 0, label: 'Casino Valet 1' },
  { x: 71.8, z: 31.8, heading: 0, label: 'Casino Valet 2' },
  // South River Lane
  { x: -14.0, z: 70.2, heading: Math.PI / 2, label: 'South River West' },
  { x: 14.0, z: 70.2, heading: Math.PI / 2, label: 'South River East' },
];

export function findFreeParkingBay(
  nearX: number,
  nearZ: number,
  occupied: { id?: string; x: number; z: number }[],
  ignoreId?: string | null
): { x: number; z: number; heading: number } {
  const sorted = [...CITY_PARKING_BAYS].sort(
    (a, b) => Math.hypot(a.x - nearX, a.z - nearZ) - Math.hypot(b.x - nearX, b.z - nearZ)
  );
  for (const bay of sorted) {
    const blocked = occupied.some((o) => (!ignoreId || o.id !== ignoreId) && Math.hypot(o.x - bay.x, o.z - bay.z) < 4.0);
    if (!blocked) return { x: bay.x, z: bay.z, heading: bay.heading };
  }
  return { x: sorted[0].x, z: sorted[0].z, heading: sorted[0].heading };
}

// Physical Seating Discovery (Park Benches, Home Sofas/Chairs, Pub/Café/Shop Seating & Saundersby Benches!)
export function getNearestSeat(x: number, z: number, scene: SceneMode | string, state: GameState): SeatTarget | null {
  const candidates: SeatTarget[] = [];

  if (scene === 'outdoors') {
    candidates.push(
      { id: 'park_bench_1', label: 'Park Bench', x: -18.2, y: 0.44, z: 12.45, heading: 0, scene: 'outdoors' },
      { id: 'park_bench_2', label: 'Park Bench', x: -9.8, y: 0.44, z: 12.45, heading: 0, scene: 'outdoors' },
      { id: 'park_bench_3', label: 'Park Bench', x: -9.8, y: 0.44, z: 18.45, heading: 0, scene: 'outdoors' },
      { id: 'park_south_bench_1', label: 'South Gardens Bench', x: -17.8, y: 0.44, z: 40.0, heading: 0, scene: 'outdoors' },
      { id: 'park_south_bench_2', label: 'South Gardens Bench', x: -10.2, y: 0.44, z: 40.0, heading: 0, scene: 'outdoors' },
      { id: 'plat_1_bench', label: 'Platform 1 Bench', x: 30.0, y: 1.05, z: -47.0, heading: Math.PI, scene: 'outdoors' },
      { id: 'plat_2_bench', label: 'Platform 2 Bench', x: 30.0, y: 1.05, z: -53.8, heading: 0, scene: 'outdoors' }
    );
  } else if (scene === 'saundersby') {
    candidates.push(
      { id: 'sb_bench_1', label: 'Seafront Bench', x: -10, y: 0.44, z: 2.05, heading: 0, scene: 'saundersby' },
      { id: 'sb_bench_2', label: 'Seafront Bench', x: 4, y: 0.44, z: 2.05, heading: 0, scene: 'saundersby' },
      { id: 'sb_bench_3', label: 'Seafront Bench', x: 20, y: 0.44, z: 2.05, heading: 0, scene: 'saundersby' }
    );
  } else if (scene === 'home') {
    const activeFloor = state.currentFloor === 1 ? 1 : 0;
    state.furniturePlaced
      .filter(
        (f) =>
          f.zone === 'home' &&
          (f.floor ?? 0) === activeFloor &&
          (f.itemId.includes('sofa') || f.itemId.includes('chair') || f.itemId.includes('bench') || f.itemId.includes('stool'))
      )
      .forEach((pf) => {
        candidates.push({
          id: `home_seat_${pf.uid}`,
          label: pf.itemId.includes('sofa') ? 'Sofa' : 'Chair',
          x: pf.x,
          y: 0.36,
          z: pf.z,
          heading: (pf.rotation * Math.PI) / 2,
          scene: 'home',
        });
      });
  } else if (scene === 'cafe_rosa' || scene === 'red_lion' || scene === 'tandoori' || scene === 'shop') {
    candidates.push(
      { id: `${scene}_seat_1`, label: scene === 'red_lion' ? 'Pub Booth' : 'Café Chair', x: -3.2, y: 0.36, z: 2.2, heading: 0, scene },
      { id: `${scene}_seat_2`, label: scene === 'red_lion' ? 'Bar Stool' : 'Bistro Chair', x: 3.2, y: 0.36, z: 2.2, heading: 0, scene }
    );
  } else if (scene === 'casino') {
    candidates.push(
      { id: 'casino_bj_seat', label: 'Blackjack Stool', x: -1.8, y: 0.42, z: -0.1, heading: Math.PI, scene: 'casino' },
      { id: 'casino_slot_seat', label: 'Slot Machine Stool', x: -5.4, y: 0.42, z: -3.8, heading: -Math.PI / 2, scene: 'casino' }
    );
  }

  let best: SeatTarget | null = null;
  let bestD = 2.85;
  for (const s of candidates) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function resolveSaundersbyCollision(nextX: number, nextZ: number, radius = 0.48): { x: number; z: number; hit: boolean } {
  let x = Math.max(-36, Math.min(38, nextX));
  let z = Math.max(-20, Math.min(16.2, nextZ));
  let hit = x !== nextX || z !== nextZ;
  for (const b of SAUNDERSBY_BUILDINGS) {
    const res = resolveSingleBox(x, z, radius, {
      minX: b.x - b.w / 2 - 0.15,
      maxX: b.x + b.w / 2 + 0.15,
      minZ: b.z - b.d / 2 - 0.15,
      maxZ: b.z + b.d / 2 + 0.15,
      name: b.name,
    });
    if (res.collided) {
      x = res.x;
      z = res.z;
      hit = true;
    }
  }
  return { x, z, hit };
}

export function resolveWorldCollision(
  nextX: number,
  nextZ: number,
  radius: number,
  ownedVehicles: OwnedVehicle[],
  activeVehicleId: string | null,
  stationGateOpen = true
): CollisionResult {
  let x = nextX;
  let z = nextZ;
  let hit = false;
  let hitType: CollisionResult['hitType'] = null;
  let hitName: string | undefined;

  // Expanded Kindlewick World Borders (Westbrook Ave -> Eastgate Blvd & South River Estates + all 3 Station Platforms!)
  if (x < -116) { x = -116; hit = true; hitType = 'boundary'; }
  if (x > 116) { x = 116; hit = true; hitType = 'boundary'; }
  const minZLimit = x >= 18 && x <= 58 ? -65.2 : -46.2;
  if (z < minZLimit) { z = minZLimit; hit = true; hitType = 'boundary'; }
  if (z > 88) { z = 88; hit = true; hitType = 'boundary'; }

  // Station Ticket Barrier Gate inside the open Station Archway (x = 40.8..45.2, z = -41.5)
  if (!stationGateOpen && x >= 40.5 && x <= 45.5 && z >= -42.6 && z <= -40.4) {
    const res = resolveSingleBox(x, z, radius, {
      minX: 40.6,
      maxX: 45.4,
      minZ: -41.85,
      maxZ: -41.15,
      name: 'Station Ticket Gate (Tap to Validate Ticket)',
    });
    if (res.collided) {
      x = res.x;
      z = res.z;
      hit = true;
      hitType = 'building';
      hitName = 'Station Ticket Gate';
    }
  }

  // Kindlewick Canal Channel (z = 59.9..68.1) is solid water EXCEPT on the three stone bridges (x = -28, 0, +28)!
  if (z > 59.5 && z < 68.5) {
    const onBridgeWest = x > -30.35 && x < -25.65;
    const onBridge1 = x > -3.95 && x < 3.95;
    const onBridge2 = x > 25.65 && x < 30.35;
    if (!onBridgeWest && !onBridge1 && !onBridge2) {
      const riverBoxes: AABB[] = [
        { minX: -120, maxX: -30.65, minZ: 59.85, maxZ: 68.15, name: 'Kindlewick Canal' },
        { minX: -25.35, maxX: -4.25, minZ: 59.85, maxZ: 68.15, name: 'Kindlewick Canal' },
        { minX: 4.25, maxX: 25.35, minZ: 59.85, maxZ: 68.15, name: 'Kindlewick Canal' },
        { minX: 30.65, maxX: 120, minZ: 59.85, maxZ: 68.15, name: 'Kindlewick Canal' },
      ];
      for (const rb of riverBoxes) {
        const res = resolveSingleBox(x, z, radius, rb);
        if (res.collided) {
          x = res.x;
          z = res.z;
          hit = true;
          hitType = 'building';
          hitName = rb.name;
        }
      }
    }
  }

  // Solid buildings & station track fences
  for (let i = 0; i < STATIC_BUILDING_BOXES.length; i++) {
    const b = STATIC_BUILDING_BOXES[i];
    if (x + radius < b.minX || x - radius > b.maxX || z + radius < b.minZ || z - radius > b.maxZ) continue;
    const res = resolveSingleBox(x, z, radius, b);
    if (res.collided) {
      x = res.x;
      z = res.z;
      hit = true;
      hitType = 'building';
      hitName = b.name;
    }
  }

  // Solid Park Fences, Benches, Flowerbeds & Street Furniture
  for (let i = 0; i < STATIC_PROP_BOXES.length; i++) {
    const b = STATIC_PROP_BOXES[i];
    if (x + radius < b.minX || x - radius > b.maxX || z + radius < b.minZ || z - radius > b.maxZ) continue;
    const res = resolveSingleBox(x, z, radius, b);
    if (res.collided) {
      x = res.x;
      z = res.z;
      hit = true;
      hitType = 'building';
      hitName = b.name;
    }
  }

  // Solid Circle Colliders (Trees, Traffic Signal Poles, Streetlights, Park Memorial & Duck Pond!)
  for (let i = 0; i < RUNTIME_CIRCLE_COLLIDERS.length; i++) {
    const c = RUNTIME_CIRCLE_COLLIDERS[i];
    const minDist = radius + c.r;
    const dx = x - c.x;
    const dz = z - c.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq);
      if (dist < 0.001) {
        x = c.x + minDist;
      } else {
        const push = minDist - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      }
      hit = true;
      hitType = 'building';
      hitName = c.name;
    }
  }

  // Parked owned cars (other than the currently driven one) — solid oriented hitboxes
  for (let i = 0; i < ownedVehicles.length; i++) {
    const v = ownedVehicles[i];
    if (!v.delivered || v.id === activeVehicleId) continue;
    const isTwoWheeler = v.category === 'moped' || v.category === 'motorcycle';
    const halfW = isTwoWheeler ? 0.55 : 1.18;
    const halfD = v.category === 'van' ? 2.25 : isTwoWheeler ? 1.05 : 1.92;
    const res = resolveOrientedRect(x, z, radius, v.x, v.z, v.heading || 0, halfW, halfD);
    if (res.collided) {
      x = res.x;
      z = res.z;
      hit = true;
      hitType = 'vehicle';
      hitName = v.name;
    }
  }

  // Station taxi rank cabs
  const staticCabs: [number, number][] = [[28, -36], [33, -36]];
  for (let i = 0; i < staticCabs.length; i++) {
    const [cx, cz] = staticCabs[i];
    const res = resolveSingleBox(x, z, radius, {
      minX: cx - 1.7,
      maxX: cx + 1.7,
      minZ: cz - 1.0,
      maxZ: cz + 1.0,
      name: 'Station Black Cab',
    });
    if (res.collided) {
      x = res.x;
      z = res.z;
      hit = true;
      hitType = 'vehicle';
      hitName = 'Station Black Cab';
    }
  }

  return { x, z, hit, hitType, hitName };
}

function resolveOrientedRect(
  px: number,
  pz: number,
  radius: number,
  cx: number,
  cz: number,
  heading: number,
  halfW: number,
  halfD: number
): { x: number; z: number; collided: boolean } {
  const cosH = Math.cos(heading);
  const sinH = Math.sin(heading);
  const dx = px - cx;
  const dz = pz - cz;
  const localX = dx * cosH - dz * sinH;
  const localZ = dx * sinH + dz * cosH;

  if (Math.abs(localX) > halfW + radius || Math.abs(localZ) > halfD + radius) {
    return { x: px, z: pz, collided: false };
  }

  const clampedX = Math.max(-halfW, Math.min(halfW, localX));
  const clampedZ = Math.max(-halfD, Math.min(halfD, localZ));
  const diffX = localX - clampedX;
  const diffZ = localZ - clampedZ;
  const distSq = diffX * diffX + diffZ * diffZ;

  if (distSq >= radius * radius) {
    return { x: px, z: pz, collided: false };
  }

  let outLocalX = localX;
  let outLocalZ = localZ;
  if (distSq < 1e-6) {
    const penX = halfW + radius - Math.abs(localX);
    const penZ = halfD + radius - Math.abs(localZ);
    if (penX < penZ) {
      outLocalX = localX >= 0 ? halfW + radius : -(halfW + radius);
    } else {
      outLocalZ = localZ >= 0 ? halfD + radius : -(halfD + radius);
    }
  } else {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    outLocalX = localX + (diffX / dist) * push;
    outLocalZ = localZ + (diffZ / dist) * push;
  }

  return {
    x: cx + outLocalX * cosH + outLocalZ * sinH,
    z: cz - outLocalX * sinH + outLocalZ * cosH,
    collided: true,
  };
}

export function getInteriorRoomDimensions(sceneMode: string, currentHomeId?: string): { roomW: number; roomD: number } {
  let roomW =
    sceneMode === 'casino'
      ? 16
      : sceneMode === 'tullys' || sceneMode === 'pennyfields' || sceneMode === 'shop'
      ? 14
      : sceneMode === 'cafe_rosa' || sceneMode === 'red_lion' || sceneMode === 'tandoori' || sceneMode === 'hutch_hay'
      ? 13
      : sceneMode === 'crew_room'
      ? 12
      : 10.5;
  let roomD =
    sceneMode === 'casino'
      ? 13
      : sceneMode === 'tullys' || sceneMode === 'pennyfields' || sceneMode === 'shop'
      ? 11.5
      : sceneMode === 'cafe_rosa' || sceneMode === 'red_lion' || sceneMode === 'tandoori' || sceneMode === 'hutch_hay'
      ? 10.5
      : sceneMode === 'crew_room'
      ? 10
      : 8.8;
  if (sceneMode === 'home' && currentHomeId) {
    const homeSpec = PROPERTY_CATALOG.find(
      (p) => p.id === currentHomeId || p.worldBuildingId === currentHomeId
    );
    const tier = homeSpec?.tier || '1bhk';
    if (tier === '2bhk') { roomW = 12; roomD = 10; }
    else if (tier === '3bhk') { roomW = 14; roomD = 11.5; }
    else if (tier === '4bhk') { roomW = 16; roomD = 13; }
    else if (tier === '5bhk_villa') { roomW = 18; roomD = 14.5; }
    else if (tier === '7bhk_estate') { roomW = 21; roomD = 16.5; }
  }
  return { roomW, roomD };
}

export function resolveInteriorCollision(
  sceneMode: string,
  nextX: number,
  nextZ: number,
  radius = 0.48,
  currentHomeId?: string,
  furniturePlaced?: PlacedFurniture[],
  decoratingMode = false
): { x: number; z: number; hit: boolean } {
  const { roomW, roomD } = getInteriorRoomDimensions(sceneMode, currentHomeId);
  const wallMargin = radius + 0.14;
  let x = Math.max(-roomW / 2 + wallMargin, Math.min(roomW / 2 - wallMargin, nextX));
  let z = Math.max(-roomD / 2 + wallMargin, Math.min(roomD / 2 - wallMargin, nextZ));
  let hit = x !== nextX || z !== nextZ;

  if (sceneMode === 'home') {
    const homeSpec = PROPERTY_CATALOG.find(
      (p) => p.id === currentHomeId || p.worldBuildingId === currentHomeId
    );
    const tier = homeSpec?.tier || '1bhk';
    const isLuxury = tier === '4bhk' || tier === '5bhk_villa' || tier === '7bhk_estate';
    // Solid Fridge & Kitchen Counter along back-right wall
    const fixedHomeBoxes: { cx: number; cz: number; hw: number; hd: number }[] = [
      { cx: roomW / 2 - 1.2, cz: -roomD / 2 + 0.65, hw: 0.56, hd: 0.52 }, // Fridge
      { cx: roomW / 2 - (isLuxury ? 4.0 : 3.2), cz: -roomD / 2 + 0.65, hw: isLuxury ? 2.15 : 1.3, hd: 0.52 }, // Counter
    ];
    for (const b of fixedHomeBoxes) {
      const res = resolveOrientedRect(x, z, radius, b.cx, b.cz, 0, b.hw, b.hd);
      if (res.collided) { x = res.x; z = res.z; hit = true; }
    }
    // Collide with placed home furniture when not actively re-arranging
    if (!decoratingMode && furniturePlaced && furniturePlaced.length > 0) {
      for (const pf of furniturePlaced) {
        if (pf.zone !== 'home') continue;
        // Skip rugs so player walks over rugs naturally
        if (pf.itemId.includes('rug')) continue;
        const rotRad = (pf.rotation * Math.PI) / 2;
        const isLarge = pf.itemId.includes('bed') || pf.itemId.includes('sofa') || pf.itemId.includes('table') || pf.itemId.includes('piano');
        const res = resolveOrientedRect(x, z, radius * 0.85, pf.x, pf.z, rotRad, isLarge ? 0.82 : 0.48, isLarge ? 0.68 : 0.45);
        if (res.collided) { x = res.x; z = res.z; hit = true; }
      }
    }
  } else if (sceneMode === 'tullys') {
    const showroomBoxes: { cx: number; cz: number; heading: number; halfW: number; halfD: number }[] = [
      { cx: -3.8, cz: -2.0, heading: 0.35, halfW: 1.18, halfD: 1.98 },
      { cx: 0.4, cz: -2.2, heading: -0.2, halfW: 1.2, halfD: 2.08 },
      { cx: 4.2, cz: -1.6, heading: 0, halfW: 0.58, halfD: 1.05 },
      { cx: 3.5, cz: 2.4, heading: 0, halfW: 1.25, halfD: 0.55 },
    ];
    for (const box of showroomBoxes) {
      const res = resolveOrientedRect(x, z, radius, box.cx, box.cz, box.heading, box.halfW, box.halfD);
      if (res.collided) {
        x = res.x;
        z = res.z;
        hit = true;
      }
    }
  } else if (sceneMode === 'crew_room') {
    const res1 = resolveOrientedRect(x, z, radius, 3.4, -0.6, 0, 0.65, 1.85);
    if (res1.collided) { x = res1.x; z = res1.z; hit = true; }
    const res2 = resolveOrientedRect(x, z, radius, -2.2, 0.4, 0, 1.15, 0.7);
    if (res2.collided) { x = res2.x; z = res2.z; hit = true; }
  } else if (sceneMode !== 'outdoors' && sceneMode !== 'train_cab') {
    const resCounter = resolveOrientedRect(x, z, radius, 0, -2.1, 0, 2.85, 0.62);
    if (resCounter.collided) { x = resCounter.x; z = resCounter.z; hit = true; }
  }

  return { x, z, hit };
}

const wardrobeShapes = new Map<string, THREE.BufferGeometry>();
function tailored(w: number, h: number, d: number, bevel = Math.min(w,h,d) * 0.41) {
  const key = [w,h,d,bevel].join('/');
  if (!wardrobeShapes.has(key)) wardrobeShapes.set(key, new RoundedBoxGeometry(w, h, d, 1, bevel));
  return wardrobeShapes.get(key)!;
}

export function buildCharacterMesh(cfg: CharacterConfig): THREE.Group {
  const root = new THREE.Group();
  const hScale = cfg.height === 'Shorter' ? 0.91 : cfg.height === 'Taller' ? 1.09 : 1.0;
  const wScale = cfg.bodyBuild === 'Slim' ? 0.88 : cfg.bodyBuild === 'Athletic' ? 1.12 : 1.0;

  const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.72 });
  const topMat = new THREE.MeshStandardMaterial({ color: cfg.topColor, roughness: 0.75 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: cfg.bottomColor, roughness: 0.8 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: cfg.shoeColor, roughness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.5 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: cfg.eyeColor || '#1b1d20', roughness: 0.3 });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.107 * wScale, 0.76, 0);
  const lLegMesh = new THREE.Mesh(tailored(0.18 * wScale, 0.69, 0.205), bottomMat);
  lLegMesh.position.y = -0.33;
  lLegMesh.castShadow = true;
  leftLeg.add(lLegMesh);
  const lShoe = new THREE.Mesh(tailored(0.2 * wScale, 0.12, 0.28), shoeMat);
  lShoe.position.set(0, -0.70, 0.047);
  leftLeg.add(lShoe);
  leftLeg.name = 'leftLeg';
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.107 * wScale, 0.76, 0);
  const rLegMesh = new THREE.Mesh(tailored(0.18 * wScale, 0.69, 0.205), bottomMat);
  rLegMesh.position.y = -0.33;
  rLegMesh.castShadow = true;
  rightLeg.add(rLegMesh);
  const rShoe = new THREE.Mesh(tailored(0.2 * wScale, 0.12, 0.28), shoeMat);
  rShoe.position.set(0, -0.70, 0.047);
  rightLeg.add(rShoe);
  rightLeg.name = 'rightLeg';
  root.add(rightLeg);

  const torso = new THREE.Mesh(tailored(0.486 * wScale, 0.65, 0.31), topMat);
  torso.position.y = 1.03;
  torso.castShadow = true;
  root.add(torso);

  if (cfg.topPattern === 'Stripes') {
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#f6f3eb', roughness: 0.7 });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(tailored(0.49 * wScale, 0.052, 0.319), stripeMat);
      s.position.y = 0.85 + i * 0.16;
      root.add(s);
    }
  }
  if (cfg.topStyle === 'Coat' || cfg.topStyle === 'Jacket') {
    const lapel = new THREE.Mesh(tailored(0.12, 0.56, 0.3), darkMat);
    lapel.position.y = 1.01;
    root.add(lapel);
  } else if (cfg.topStyle === 'Suit') {
    const shirtV = new THREE.Mesh(tailored(0.16, 0.38, 0.295), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
    shirtV.position.set(0, 1.12, 0.01);
    const tie = new THREE.Mesh(tailored(0.05, 0.34, 0.31), new THREE.MeshStandardMaterial({ color: '#b91c1c' }));
    tie.position.set(0, 1.06, 0.015);
    root.add(shirtV, tie);
  } else if (cfg.topStyle === 'Hoodie') {
    const hood = new THREE.Mesh(tailored(0.42 * wScale, 0.18, 0.22), topMat);
    hood.position.set(0, 1.32, -0.14);
    const pocket = new THREE.Mesh(tailored(0.32 * wScale, 0.18, 0.04), topMat);
    pocket.position.set(0, 0.84, 0.15);
    root.add(hood, pocket);
  }

  // Accessories on torso/neck/back
  if (cfg.accessory === 'Scarf') {
    const scarfMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.85 });
    const collar = new THREE.Mesh(tailored(0.46 * wScale, 0.12, 0.36), scarfMat);
    collar.position.set(0, 1.33, 0);
    const tail = new THREE.Mesh(tailored(0.13, 0.34, 0.06), scarfMat);
    tail.position.set(0.12, 1.14, 0.16);
    root.add(collar, tail);
  } else if (cfg.accessory === 'Backpack') {
    const packMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.75 });
    const pack = new THREE.Mesh(tailored(0.4, 0.48, 0.22), packMat);
    pack.position.set(0, 1.04, -0.22);
    pack.castShadow = true;
    root.add(pack);
  }

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.291 * wScale, 1.255, 0);
  const lArmMesh = new THREE.Mesh(tailored(0.15 * wScale, 0.52, 0.16), topMat);
  lArmMesh.position.y = -0.24;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);
  const lHand = new THREE.Mesh(tailored(0.12, 0.12, 0.12), skinMat);
  lHand.position.y = -0.52;
  leftArm.add(lHand);
  if (cfg.accessory === 'Watch') {
    const watch = new THREE.Mesh(tailored(0.17, 0.06, 0.18), new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.7, roughness: 0.3 }));
    watch.position.y = -0.44;
    leftArm.add(watch);
  }
  leftArm.name = 'leftArm';
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.291 * wScale, 1.255, 0);
  const rArmMesh = new THREE.Mesh(tailored(0.15 * wScale, 0.52, 0.16), topMat);
  rArmMesh.position.y = -0.24;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);
  const rHand = new THREE.Mesh(tailored(0.12, 0.12, 0.12), skinMat);
  rHand.position.y = -0.52;
  rightArm.add(rHand);
  rightArm.name = 'rightArm';
  root.add(rightArm);

  const head = new THREE.Group();
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.102,0.115,0.16,10), skinMat);
  neck.position.y = 1.36;
  root.add(neck);
  head.position.y = 1.56;
  head.scale.set(0.84, 0.88, 0.86);
  for (const sign of [-1, 1]) {
    const ear = new THREE.Mesh(tailored(0.063,0.107,0.062),skinMat);
    ear.position.set(sign*0.193, -0.003, -0.003);
    head.add(ear);
  }
  const nose = new THREE.Mesh(tailored(0.052, 0.063, 0.058), skinMat);
  nose.position.set(0, -0.021, 0.203);
  head.add(nose);
  const headMesh = new THREE.Mesh(tailored(0.4, 0.42, 0.4), skinMat);
  headMesh.castShadow = true;
  head.add(headMesh);

  const lEye = new THREE.Mesh(tailored(0.042, 0.052, 0.039), eyeMat);
  lEye.position.set(-0.09, 0.03, 0.2);
  head.add(lEye);
  const rEye = new THREE.Mesh(tailored(0.042, 0.052, 0.039), eyeMat);
  rEye.position.set(0.09, 0.03, 0.2);
  head.add(rEye);

  // Subtle expression mouth/brows
  if (cfg.expression === 'Cheerful' || cfg.expression === 'Friendly') {
    const smile = new THREE.Mesh(tailored(0.12, 0.025, 0.03), new THREE.MeshStandardMaterial({ color: '#7c2d12' }));
    smile.position.set(0, -0.09, 0.2);
    head.add(smile);
  } else if (cfg.expression === 'Focused' || cfg.expression === 'Cool') {
    const browL = new THREE.Mesh(tailored(0.08, 0.02, 0.03), hairMat);
    browL.position.set(-0.09, 0.09, 0.205);
    const browR = browL.clone();
    browR.position.x = 0.09;
    head.add(browL, browR);
  }

  if (cfg.accessory === 'Headphones') {
    const hpMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.4, roughness: 0.35 });
    const band = new THREE.Mesh(tailored(0.46, 0.06, 0.08), hpMat);
    band.position.set(0, 0.24, 0);
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), hpMat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.23, 0.02, 0);
    const earR = earL.clone();
    earR.position.x = 0.23;
    head.add(band, earL, earR);
  }

  if (cfg.glasses !== 'None') {
    const gMat = new THREE.MeshStandardMaterial({
      color: cfg.glasses === 'Sunglasses' ? '#111827' : '#334155',
      metalness: 0.4,
      roughness: 0.25,
    });
    const lLens = new THREE.Mesh(tailored(0.13, 0.09, 0.04), gMat);
    lLens.position.set(-0.095, 0.03, 0.215);
    const rLens = new THREE.Mesh(tailored(0.13, 0.09, 0.04), gMat);
    rLens.position.set(0.095, 0.03, 0.215);
    const bridge = new THREE.Mesh(tailored(0.08, 0.025, 0.04), gMat);
    bridge.position.set(0, 0.04, 0.215);
    head.add(lLens, rLens, bridge);
  }

  if (cfg.facialHair !== 'None') {
    const beardH = cfg.facialHair === 'Full beard' ? 0.16 : cfg.facialHair === 'Stubble' ? 0.1 : 0.05;
    const beard = new THREE.Mesh(tailored(0.36, beardH, 0.08), hairMat);
    beard.position.set(0, cfg.facialHair === 'Moustache' ? -0.05 : -0.13, 0.19);
    head.add(beard);
  }

  if (cfg.hairStyle !== 'Bald') {
    const topCap = new THREE.Mesh(tailored(0.432, 0.196, 0.438), hairMat);
    topCap.position.y = 0.177;
    if (cfg.hairStyle === 'Side parting') topCap.rotation.z = -0.115;
    head.add(topCap);
    const backHair = new THREE.Mesh(
      tailored(0.44, cfg.hairStyle === 'Long' || cfg.hairStyle === 'Bob' ? 0.46 : 0.26, 0.12),
      hairMat
    );
    backHair.position.set(0, cfg.hairStyle === 'Long' ? -0.04 : 0.04, -0.19);
    head.add(backHair);

    if (cfg.hairStyle === 'Curly' || cfg.hairStyle === 'Afro') {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), hairMat);
      puff.position.set(0, 0.18, -0.02);
      head.add(puff);
    } else if (cfg.hairStyle === 'Bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), hairMat);
      bun.position.set(0, 0.26, -0.22);
      head.add(bun);
    } else if (cfg.hairStyle === 'Pompadour') {
      const pomp = new THREE.Mesh(tailored(0.34, 0.16, 0.36), hairMat);
      pomp.position.set(0, 0.27, 0.07);
      head.add(pomp);
    } else if (cfg.hairStyle === 'Ponytail') {
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.36, 8), hairMat);
      tail.position.set(0, 0.04, -0.26);
      head.add(tail);
    }
  }

  if (cfg.hatStyle !== 'None') {
    const hatMat = new THREE.MeshStandardMaterial({ color: cfg.hatColor, roughness: 0.8 });
    if (cfg.hatStyle === 'Beanie') {
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.22, 10), hatMat);
      dome.position.y = 0.28;
      head.add(dome);
    } else if (cfg.hatStyle === 'Cap' || cfg.hatStyle === 'Flat cap') {
      const crown = new THREE.Mesh(tailored(0.45, 0.14, 0.45), hatMat);
      crown.position.y = 0.25;
      const brim = new THREE.Mesh(tailored(0.42, 0.04, 0.22), hatMat);
      brim.position.set(0, 0.19, 0.26);
      head.add(crown, brim);
    } else if (cfg.hatStyle === 'Santa hat') {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.4, 10), new THREE.MeshStandardMaterial({ color: '#c9332b' }));
      cone.position.y = 0.36;
      const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 10), new THREE.MeshStandardMaterial({ color: '#ffffff' }));
      trim.position.y = 0.2;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshStandardMaterial({ color: '#ffffff' }));
      pom.position.y = 0.56;
      head.add(cone, trim, pom);
    }
  }

  root.add(head);
  root.scale.set(0.94, hScale, 1);
  return root;
}

// === HIGH-CRAFT EXPORTED VEHICLE MESH BUILDER (reused in Tully's 3D Showroom!) ===
export function buildVehicleMesh(
  type: 'car' | 'van' | 'bus' | 'moped' | 'taxi' | 'bike' | 'motorcycle' | 'police',
  colorHex: string,
  modelId?: string
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.28,
    metalness: 0.25,
    clearcoat: 0.75,
    clearcoatRoughness: 0.2,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.65, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#d4dce6', roughness: 0.22, metalness: 0.85 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#172233',
    roughness: 0.1,
    metalness: 0.55,
    clearcoat: 1.0,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.9 });
  const lightMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 0.9 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#b91c1c', emissiveIntensity: 0.75 });
  const plateMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 });
  const frontPlateMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });

  const addAlloyWheel = (x: number, y: number, z: number, radius = 0.34, width = 0.24) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), wheelMat);
    tyre.rotation.z = Math.PI / 2;
    tyre.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 12), chromeMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tyre, rim);
    g.add(wg);
  };

  const addSpokedWheel = (z: number, radius = 0.34, tubeR = 0.045) => {
    const wg = new THREE.Group();
    wg.position.set(0, radius, z);
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(radius - tubeR, tubeR, 8, 18), wheelMat);
    tyre.rotation.y = Math.PI / 2;
    tyre.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10), chromeMat);
    hub.rotation.z = Math.PI / 2;
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.015, (radius - tubeR) * 1.9, 0.018), chromeMat);
      spoke.rotation.x = (s / 4) * Math.PI;
      wg.add(spoke);
    }
    wg.add(tyre, hub);
    g.add(wg);
  };

  const addTwoWheelerHeadlightBeams = (lensY: number, lensZ: number) => {
    const beamsGroup = new THREE.Group();
    beamsGroup.name = 'headlightBeams';
    const beamTex = createHeadlightBeamTexture();
    const glowTex = createGlowPoolTexture();
    const roadMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: '#fffef5',
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const roadPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 11.5), roadMat);
    roadPlane.rotation.x = -Math.PI / 2;
    roadPlane.position.set(0, 0.12, lensZ + 5.6);
    const flare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#fffef5',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    flare.scale.set(0.95, 0.95, 1);
    flare.position.set(0, lensY, lensZ + 0.14);
    beamsGroup.add(roadPlane, flare);
    beamsGroup.visible = false;
    g.add(beamsGroup);
  };

  if (type === 'bike') {
    // Detailed Town Bicycle: tubular diamond frame, spoked wheels, fork, handlebars, wicker front basket, pedals & bell!
    const tubeR = 0.032;
    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 0.88, 8), bodyMat);
    topTube.rotation.x = Math.PI / 2;
    topTube.position.set(0, 0.82, 0.02);
    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 0.82, 8), bodyMat);
    downTube.rotation.x = 0.72;
    downTube.position.set(0, 0.6, 0.18);
    const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 0.68, 8), bodyMat);
    seatTube.rotation.x = -0.22;
    seatTube.position.set(0, 0.68, -0.26);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 0.74, 8), chromeMat);
    fork.rotation.x = -0.24;
    fork.position.set(0, 0.68, 0.48);
    const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 8), bodyMat);
    stay.rotation.x = 0.88;
    stay.position.set(0, 0.56, -0.44);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.34), new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.75 }));
    saddle.position.set(0, 1.0, -0.34);
    const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8), chromeMat);
    bars.rotation.z = Math.PI / 2;
    bars.position.set(0, 1.02, 0.43);
    const wickerMat = new THREE.MeshStandardMaterial({ color: '#c89b5b', roughness: 0.9 });
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.28), wickerMat);
    basket.position.set(0, 0.9, 0.64);
    const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10), chromeMat);
    crank.rotation.z = Math.PI / 2;
    crank.position.set(0, 0.36, -0.14);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), chromeMat);
    bell.position.set(0.2, 1.06, 0.43);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 8), lightMat.clone());
    lamp.name = 'vehHeadlightLens';
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0, 0.74, 0.68);
    g.add(topTube, downTube, seatTube, fork, stay, saddle, bars, basket, crank, bell, lamp);
    addSpokedWheel(0.58, 0.35, 0.04);
    addSpokedWheel(-0.58, 0.35, 0.04);
    return g;
  }

  if (type === 'moped') {
    // Detailed Italian/British commuter moped with leg shield, mirrors, footrest deck, top-box & night beam!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 1.2), trimMat);
    deck.position.set(0, 0.34, 0.05);
    const rearHull = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 1.08), bodyMat);
    rearHull.position.set(0, 0.6, -0.34);
    rearHull.castShadow = true;
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.74, 0.18), bodyMat);
    shield.position.set(0, 0.84, 0.66);
    shield.rotation.x = -0.18;
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.28), bodyMat);
    cowl.position.set(0, 1.18, 0.58);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.78), trimMat);
    seat.position.set(0, 0.9, -0.14);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 0.5), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 }));
    box.position.set(0, 1.12, -0.74);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12), lightMat.clone());
    hl.name = 'vehHeadlightLens';
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 1.16, 0.74);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.06), tailMat.clone());
    tl.name = 'vehTaillightLens';
    tl.position.set(0, 0.76, -0.9);
    const bars = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.08), chromeMat);
    bars.position.set(0, 1.18, 0.56);
    [-0.28, 0.28].forEach((mx) => {
      const mStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 6), chromeMat);
      mStem.position.set(mx, 1.3, 0.56);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), trimMat);
      mir.position.set(mx, 1.4, 0.56);
      g.add(mStem, mir);
    });
    g.add(deck, rearHull, shield, cowl, seat, box, hl, tl, bars);
    addAlloyWheel(0, 0.28, 0.68, 0.28, 0.18);
    addAlloyWheel(0, 0.28, -0.64, 0.28, 0.18);
    addTwoWheelerHeadlightBeams(1.16, 0.78);
    return g;
  }

  if (type === 'motorcycle') {
    const isEnfield = modelId === 'enfield_classic_350';
    if (isEnfield) {
      // === ROYAL ENFIELD CLASSIC 350 (Vintage British Cruiser) ===
      const engineMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.78, roughness: 0.35 });
      const leatherMat = new THREE.MeshStandardMaterial({ color: '#6b3e26', roughness: 0.75 });
      const goldTrim = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.7, roughness: 0.25 });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.36, 1.35), trimMat);
      chassis.position.set(0, 0.54, 0);
      const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.48), engineMat);
      engineBlock.position.set(0, 0.52, 0.04);
      engineBlock.castShadow = true;
      // Sculpted teardrop fuel tank with gold heritage pinstripe
      const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.68), bodyMat);
      tank.position.set(0, 0.92, 0.22);
      tank.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.58), goldTrim);
      stripe.position.set(0, 0.93, 0.22);
      // Ribbed leather cruiser saddle + pillion pad
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.52), leatherMat);
      saddle.position.set(0, 0.84, -0.3);
      const pillion = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.34), leatherMat);
      pillion.position.set(0, 0.88, -0.74);
      // Long chrome pea-shooter exhaust pipe on right side
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1.25, 10), chromeMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(0.26, 0.42, -0.34);
      // Chrome twin front forks + wide upright cruiser handlebars
      [-0.12, 0.12].forEach((fx) => {
        const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.88, 8), chromeMat);
        fork.rotation.x = -0.36;
        fork.position.set(fx, 0.78, 0.68);
        g.add(fork);
      });
      const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 8), chromeMat);
      bars.rotation.z = Math.PI / 2;
      bars.position.set(0, 1.15, 0.52);
      // Classic Chrome Round Headlamp
      const hlBucket = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.22, 12), chromeMat);
      hlBucket.rotation.x = Math.PI / 2;
      hlBucket.position.set(0, 1.0, 0.78);
      const hlLens = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 12), lightMat.clone());
      hlLens.name = 'vehHeadlightLens';
      hlLens.rotation.x = Math.PI / 2;
      hlLens.position.set(0, 1.0, 0.88);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.08), tailMat.clone());
      tl.name = 'vehTaillightLens';
      tl.position.set(0, 0.76, -0.96);
      // Retro mudguards
      const fGuard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.56), bodyMat);
      fGuard.position.set(0, 0.72, 0.82);
      const rGuard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.58), bodyMat);
      rGuard.position.set(0, 0.72, -0.82);
      g.add(chassis, engineBlock, tank, stripe, saddle, pillion, exhaust, bars, hlBucket, hlLens, tl, fGuard, rGuard);
      addSpokedWheel(0.84, 0.36, 0.07);
      addSpokedWheel(-0.78, 0.36, 0.08);
      addTwoWheelerHeadlightBeams(1.0, 0.92);
      return g;
    } else {
      // === KAWASAKI NINJA 650 (Aerodynamic Sportbike) ===
      const accentMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.45 });
      const limeGlow = new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.18, roughness: 0.2 });

      // Full angular aerodynamic side fairings & sharp nose cowling
      const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 1.32), bodyMat);
      fairing.position.set(0, 0.68, 0.18);
      fairing.castShadow = true;
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.58), bodyMat);
      nose.position.set(0, 0.94, 0.76);
      nose.rotation.x = 0.28;
      const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.08), glassMat);
      windscreen.position.set(0, 1.2, 0.66);
      windscreen.rotation.x = -0.68;
      // Sculpted sport fuel tank + stepped split racing saddle + sharp upswept tail
      const tank = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.64), bodyMat);
      tank.position.set(0, 0.98, 0.12);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.48), accentMat);
      seat.position.set(0, 0.86, -0.34);
      const tailCowling = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.64), bodyMat);
      tailCowling.position.set(0, 0.98, -0.78);
      tailCowling.rotation.x = 0.24;
      // Upswept carbon racing exhaust
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.75, 8), accentMat);
      exhaust.rotation.x = Math.PI / 2 - 0.35;
      exhaust.position.set(0.3, 0.54, -0.56);
      // Clip-on sport bars + aggressive twin slanted LED headlights
      const bars = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.08), accentMat);
      bars.position.set(0, 1.06, 0.54);
      [-0.14, 0.14].forEach((lx) => {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.08), lightMat.clone());
        led.name = 'vehHeadlightLens';
        led.position.set(lx, 0.92, 1.02);
        g.add(led);
      });
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.08), tailMat.clone());
      tl.name = 'vehTaillightLens';
      tl.position.set(0, 1.02, -1.08);
      const rimStripeF = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 6, 16), limeGlow);
      rimStripeF.rotation.y = Math.PI / 2;
      rimStripeF.position.set(0, 0.34, 0.82);
      const rimStripeR = rimStripeF.clone();
      rimStripeR.position.z = -0.78;
      g.add(fairing, nose, windscreen, tank, seat, tailCowling, exhaust, bars, tl, rimStripeF, rimStripeR);
      addAlloyWheel(0, 0.34, 0.82, 0.34, 0.18);
      addAlloyWheel(0, 0.34, -0.78, 0.34, 0.24);
      addTwoWheelerHeadlightBeams(0.92, 1.04);
      return g;
    }
  }

  if (type === 'bus') {
    // Iconic Sharp British Double-Decker Bus (Route 12 style with cream waist stripe & individual window bays!)
    const busRed = new THREE.MeshPhysicalMaterial({
      color: colorHex || '#b91c1c',
      roughness: 0.28,
      metalness: 0.16,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
    });
    const creamStripeMat = new THREE.MeshStandardMaterial({ color: '#f3ede0', roughness: 0.4 });
    const mullionMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.5 });

    const busW = 2.38;
    const busL = 6.7;
    // Lower deck hull + upper deck hull + clean roof cap
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(busW, 1.48, busL), busRed);
    lowerHull.position.y = 1.06;
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;

    const creamBelt = new THREE.Mesh(new THREE.BoxGeometry(busW + 0.04, 0.22, busL + 0.04), creamStripeMat);
    creamBelt.position.y = 1.82;

    const upperHull = new THREE.Mesh(new THREE.BoxGeometry(busW - 0.02, 1.44, busL - 0.04), busRed);
    upperHull.position.y = 2.58;
    upperHull.castShadow = true;

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(busW - 0.16, 0.16, busL - 0.18), busRed);
    roofCap.position.y = 3.36;
    roofCap.castShadow = true;

    // Dark side window bands + individual vertical window pillars (mullions)
    const lowerSideWin = new THREE.Mesh(new THREE.BoxGeometry(busW + 0.05, 0.66, busL - 0.72), glassMat);
    lowerSideWin.position.set(0, 1.28, -0.05);
    const upperSideWin = new THREE.Mesh(new THREE.BoxGeometry(busW + 0.03, 0.68, busL - 0.55), glassMat);
    upperSideWin.position.set(0, 2.58, 0);

    for (let pz = -2.6; pz <= 2.6; pz += 0.86) {
      const pLow = new THREE.Mesh(new THREE.BoxGeometry(busW + 0.08, 0.68, 0.09), mullionMat);
      pLow.position.set(0, 1.28, pz);
      const pUp = new THREE.Mesh(new THREE.BoxGeometry(busW + 0.06, 0.7, 0.09), mullionMat);
      pUp.position.set(0, 2.58, pz);
      g.add(pLow, pUp);
    }

    // Front recessed windscreen + upper deck panoramic window + glowing Route 12 destination blind
    const frontLowerWin = new THREE.Mesh(new THREE.BoxGeometry(busW - 0.34, 0.88, 0.08), glassMat);
    frontLowerWin.position.set(0, 1.26, busL / 2 + 0.01);
    const frontUpperWin = new THREE.Mesh(new THREE.BoxGeometry(busW - 0.34, 0.66, 0.08), glassMat);
    frontUpperWin.position.set(0, 2.66, busL / 2 - 0.01);
    const destHousing = new THREE.Mesh(new THREE.BoxGeometry(busW - 0.56, 0.32, 0.1), mullionMat);
    destHousing.position.set(0, 2.1, busL / 2 + 0.02);
    const destLed = new THREE.Mesh(
      new THREE.BoxGeometry(busW - 0.72, 0.2, 0.12),
      new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 1.1 })
    );
    destLed.position.set(0, 2.1, busL / 2 + 0.03);

    // Rear deck window + engine grille + bumpers
    const rearWin = new THREE.Mesh(new THREE.BoxGeometry(busW - 0.44, 0.62, 0.08), glassMat);
    rearWin.position.set(0, 2.58, -busL / 2 - 0.01);
    const rearGrille = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.08), trimMat);
    rearGrille.position.set(0, 0.82, -busL / 2 - 0.01);
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(busW + 0.06, 0.24, 0.18), trimMat);
    fBumper.position.set(0, 0.44, busL / 2 + 0.06);
    const rBumper = fBumper.clone();
    rBumper.position.z = -busL / 2 - 0.06;

    // Wing mirrors
    [-1.28, 1.28].forEach((mx) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.18), mullionMat);
      arm.position.set(mx, 1.48, busL / 2 - 0.05);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.08), mullionMat);
      mir.position.set(mx + (mx > 0 ? 0.06 : -0.06), 1.44, busL / 2 + 0.05);
      g.add(arm, mir);
    });

    // Headlights & Taillights
    [-0.84, 0.84].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), lightMat.clone());
      hl.name = 'vehHeadlightLens';
      hl.position.set(lx, 0.72, busL / 2 + 0.02);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), tailMat.clone());
      tl.name = 'vehTaillightLens';
      tl.position.set(lx, 0.78, -busL / 2 - 0.02);
      g.add(hl, tl);
    });

    // Headlight beams group for dusk/night (silky warm wash + crisp additive projection + camera-facing LED halos)
    const busBeams = new THREE.Group();
    busBeams.name = 'headlightBeams';
    const busBeamTex = createHeadlightBeamTexture();
    const busGlowTex = createGlowPoolTexture();
    const busWashMat = new THREE.MeshBasicMaterial({
      map: busBeamTex,
      color: '#fef08a',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const busRoadMat = new THREE.MeshBasicMaterial({
      map: busBeamTex,
      color: '#fffef5',
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const busAirMat = new THREE.MeshBasicMaterial({
      map: busBeamTex,
      color: '#fef3c7',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const busLensMat = new THREE.SpriteMaterial({
      map: busGlowTex,
      color: '#fffef5',
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const busWashPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 15.0), busWashMat);
    busWashPlane.rotation.x = -Math.PI / 2;
    busWashPlane.position.set(0, 0.1, busL / 2 + 7.2);
    const busRoadPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 14.8), busRoadMat);
    busRoadPlane.rotation.x = -Math.PI / 2;
    busRoadPlane.position.set(0, 0.12, busL / 2 + 7.1);
    const busAirPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 10.0), busAirMat);
    busAirPlane.rotation.x = -Math.PI / 2 + 0.06;
    busAirPlane.position.set(0, 0.48, busL / 2 + 4.8);
    [-0.86, 0.86].forEach((lx) => {
      const sp = new THREE.Sprite(busLensMat);
      sp.scale.set(1.25, 1.25, 1);
      sp.position.set(lx, 0.72, busL / 2 + 0.12);
      busBeams.add(sp);
    });
    const busTailMat = new THREE.MeshBasicMaterial({
      map: busGlowTex,
      color: '#ef4444',
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const busRearGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), busTailMat);
    busRearGlow.rotation.x = -Math.PI / 2;
    busRearGlow.position.set(0, 0.1, -busL / 2 - 1.5);
    busBeams.add(busWashPlane, busRoadPlane, busAirPlane, busRearGlow);
    busBeams.visible = false;

    // Dark wheel arches + detailed alloy tyres
    [[-1.12, 0.46, 2.05], [1.12, 0.46, 2.05], [-1.12, 0.46, -2.05], [1.12, 0.46, -2.05]].forEach(([x, y, z]) => {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 1.08), mullionMat);
      arch.position.set(x > 0 ? busW / 2 - 0.02 : -busW / 2 + 0.02, 0.56, z);
      g.add(arch);
      addAlloyWheel(x, y, z, 0.46, 0.3);
    });

    g.add(lowerHull, creamBelt, upperHull, roofCap, lowerSideWin, upperSideWin, frontLowerWin, frontUpperWin, destHousing, destLed, rearWin, rearGrille, fBumper, rBumper, busBeams);
    return g;
  }

  const isVan = type === 'van';
  const is4x4 = modelId === 'brannigan_moorland';
  const isEstate = modelId === 'albion_heron';
  const len = isVan ? 4.45 : is4x4 ? 3.92 : isEstate ? 3.98 : 3.65;
  const bodyH = isVan ? 1.52 : is4x4 ? 0.94 : 0.74;
  const bodyW = isVan ? 1.94 : 1.9;

  // Lower sculpted chassis + side skirt + wheel arch flares
  const body = new THREE.Mesh(new RoundedBoxGeometry(bodyW, bodyH, len, 2, 0.18), bodyMat);
  body.position.y = isVan ? 1.08 : is4x4 ? 0.84 : 0.68;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const skirt = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.04, 0.16, len - 0.25), trimMat);
  skirt.position.y = 0.36;
  g.add(skirt);

  // Sculpted hood bulge & front/rear bumpers
  if (!isVan) {
    const hood = new THREE.Mesh(new RoundedBoxGeometry(bodyW - 0.14, 0.14, 1.15, 2, 0.064), bodyMat);
    hood.position.set(0, body.position.y + bodyH / 2 + 0.03, len / 2 - 0.68);
    hood.rotation.x = 0.08;
    g.add(hood);
  }

  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.06, 0.24, 0.22), trimMat);
  fBumper.position.set(0, 0.44, len / 2 + 0.04);
  const rBumper = fBumper.clone();
  rBumper.position.z = -len / 2 - 0.04;
  const grilleHousing = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.28, 0.08), trimMat);
  grilleHousing.position.set(0, is4x4 ? 0.86 : 0.7, len / 2 + 0.03);
  const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 0.11), chromeMat);
  grilleBar.position.set(0, is4x4 ? 0.88 : 0.72, len / 2 + 0.05);
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.04), frontPlateMat);
  fPlate.position.set(0, 0.44, len / 2 + 0.16);
  const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.04), plateMat);
  rPlate.position.set(0, 0.46, -len / 2 - 0.16);
  g.add(fBumper, rBumper, grilleHousing, grilleBar, fPlate, rPlate);

  if (!isVan) {
    const cabLen = is4x4 ? 2.15 : isEstate ? 2.25 : 1.78;
    const cabH = is4x4 ? 0.8 : 0.64;
    const cabY = is4x4 ? 1.66 : 1.35;
    const cabZ = is4x4 || isEstate ? -0.32 : -0.18;
    // Roof & glass cabin with crisp B-pillars and sloped front/rear windscreens
    const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.62, cabH, cabLen, 2, 0.145), bodyMat);
    cabin.position.set(0, cabY, cabZ);
    cabin.castShadow = true;
    const sideGlass = new THREE.Mesh(new RoundedBoxGeometry(1.67, cabH * 0.68, cabLen - 0.22, 2, 0.085), glassMat);
    sideGlass.position.set(0, cabY + 0.01, cabZ);
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(1.7, cabH * 0.72, 0.1), trimMat);
    bPillar.position.set(0, cabY + 0.01, cabZ - 0.04);
    const windFront = new THREE.Mesh(new THREE.BoxGeometry(1.54, cabH * 0.82, 0.1), glassMat);
    windFront.position.set(0, cabY - 0.02, cabZ + cabLen / 2 + 0.12);
    windFront.rotation.x = -0.44;
    const windRear = new THREE.Mesh(new THREE.BoxGeometry(1.52, cabH * 0.74, 0.1), glassMat);
    windRear.position.set(0, cabY - 0.02, cabZ - cabLen / 2 - 0.08);
    windRear.rotation.x = is4x4 ? 0.15 : 0.38;
    g.add(cabin, sideGlass, bPillar, windFront, windRear);

    // Wing mirrors
    [-0.98, 0.98].forEach((mx) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.11, 0.12, 2, 0.046), bodyMat);
      m.position.set(mx, cabY - 0.22, cabZ + cabLen * 0.36);
      g.add(m);
    });

    // 4x4 Roof Rack & Rear Spare Tyre (Brannigan Moorland)
    if (is4x4) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 1.85), trimMat);
      rack.position.set(0, cabY + cabH / 2 + 0.08, cabZ);
      const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 14), wheelMat);
      spare.rotation.x = Math.PI / 2;
      spare.position.set(0, 1.02, -len / 2 - 0.14);
      g.add(rack, spare);
    }
  } else {
    const cabWin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.58, 1.0), glassMat);
    cabWin.position.set(0, 1.46, 1.4);
    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.04, 0.18, len - 0.3), chromeMat);
    sideStripe.position.set(0, 0.96, -0.15);
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 2.4), chromeMat);
    roofRack.position.set(0, 1.9, -0.45);
    g.add(cabWin, sideStripe, roofRack);
  }

  if (type === 'taxi') {
    const signBase = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.28), trimMat);
    signBase.position.set(0, 1.72, 0.12);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 0.24), lightMat);
    sign.position.set(0, 1.84, 0.12);
    g.add(signBase, sign);
  }

  if (type === 'police') {
    // UK Police Battenburg Blue & Fluorescent Yellow Side Chequers + Animated Red/Blue Roof Lightbar!
    const hiVisYellow = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.28, roughness: 0.35 });
    const policeBlue = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.35 });
    for (let i = 0; i < 6; i++) {
      const zOff = -1.25 + i * 0.5;
      const matA = i % 2 === 0 ? policeBlue : hiVisYellow;
      const matB = i % 2 === 0 ? hiVisYellow : policeBlue;
      const blkTop = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.05, 0.16, 0.46), matA);
      blkTop.position.set(0, 0.88, zOff);
      const blkBot = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.05, 0.16, 0.46), matB);
      blkBot.position.set(0, 0.7, zOff);
      g.add(blkTop, blkBot);
    }
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 0.26), trimMat);
    barBase.position.set(0, 1.74, -0.14);
    const podL = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#2563eb', emissiveIntensity: 2.2 })
    );
    podL.name = 'policeLightBlue';
    podL.position.set(-0.34, 1.82, -0.14);
    const podR = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 2.2 })
    );
    podR.name = 'policeLightRed';
    podR.position.set(0.34, 1.82, -0.14);
    g.add(barBase, podL, podR);
  }

  [-0.66, 0.66].forEach((x) => {
    const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.08), trimMat);
    hlHousing.position.set(x, is4x4 ? 0.9 : 0.72, len / 2 + 0.01);
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.16, 0.09),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', emissive: '#fef08a', emissiveIntensity: 0.05, roughness: 0.12 })
    );
    hl.name = 'vehHeadlightLens';
    hl.position.set(x, is4x4 ? 0.9 : 0.72, len / 2 + 0.03);
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.18, 0.09),
      new THREE.MeshStandardMaterial({ color: '#991b1b', emissive: '#dc2626', emissiveIntensity: 0.06, roughness: 0.22 })
    );
    tl.name = 'vehTaillightLens';
    tl.position.set(x, is4x4 ? 0.9 : 0.72, -len / 2 - 0.02);
    g.add(hlHousing, hl, tl);
  });

  // Silky Feathered Dual-Projector LED Headlight Wash + Soft Downward Air Sheen + Camera-Facing Lens Blooms + Tail Glow
  const beamsGroup = new THREE.Group();
  beamsGroup.name = 'headlightBeams';
  const beamTex = createHeadlightBeamTexture();
  const headlightPoolTex = createGlowPoolTexture();

  const warmWashMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: '#fef08a',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const roadBeamMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: '#fffef5',
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const airSheenMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: '#fef3c7',
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const lensSpriteMat = new THREE.SpriteMaterial({
    map: headlightPoolTex,
    color: '#fffef5',
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const tailGlowMat = new THREE.MeshBasicMaterial({
    map: headlightPoolTex,
    color: '#ef4444',
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Warm road illumination base wash + bright xenon feathered projector beam stretching 14m ahead
  const warmWash = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 14.4), warmWashMat);
  warmWash.rotation.x = -Math.PI / 2;
  warmWash.position.set(0, 0.1, len / 2 + 6.9);

  const roadBeam = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 14.2), roadBeamMat);
  roadBeam.rotation.x = -Math.PI / 2;
  roadBeam.position.set(0, 0.12, len / 2 + 6.8);

  // Subtle atmospheric beam gently sloping DOWN from the headlight lenses toward the asphalt
  const airSheen = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 9.6), airSheenMat);
  airSheen.rotation.x = -Math.PI / 2 + 0.065;
  airSheen.position.set(0, is4x4 ? 0.56 : 0.44, len / 2 + 4.5);

  // Camera-facing smooth LED lens blooms directly over left & right headlights (never edge-on!)
  [-0.66, 0.66].forEach((lx) => {
    const flare = new THREE.Sprite(lensSpriteMat);
    flare.scale.set(1.15, 1.15, 1);
    flare.position.set(lx, is4x4 ? 0.9 : 0.72, len / 2 + 0.12);
    beamsGroup.add(flare);
  });

  // Smooth red rear taillight glow on the road behind the car
  const rearGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.8), tailGlowMat);
  rearGlow.rotation.x = -Math.PI / 2;
  rearGlow.position.set(0, 0.1, -len / 2 - 1.5);

  beamsGroup.add(warmWash, roadBeam, airSheen, rearGlow);
  beamsGroup.visible = false;
  g.add(beamsGroup);

  const wz = len * 0.32;
  const wr = is4x4 ? 0.4 : 0.34;
  [[-0.95, wr, wz], [0.95, wr, wz], [-0.95, wr, -wz], [0.95, wr, -wz]].forEach(([x, y, z]) => {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.86), trimMat);
    arch.position.set(x > 0 ? bodyW / 2 - 0.02 : -bodyW / 2 + 0.02, wr + 0.08, z);
    g.add(arch);
    addAlloyWheel(x, y, z, wr, 0.24);
  });

  return g;
}

export class KettleTownEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private perspective = new THREE.PerspectiveCamera(47, 1, 0.25, 205);
  private activeCamera: THREE.Camera;
  private glass = windowGlass();
  private waterNormals = ripples();
  private roadMat!: THREE.MeshStandardMaterial;
  private pavement!: THREE.MeshStandardMaterial;
  private parkGrass!: THREE.MeshStandardMaterial;
  private playerShadow = contactPatch();
  private sunlightOffset = new THREE.Vector3(28, 48, 24);
  private lastPhase = '';
  private baseSunIntensity = 1;
  private flash = 0;
  private rain!: THREE.LineSegments;
  private isPaused = false;

  public pause(value: boolean) { this.isPaused = value; }
  public get heading() { return this.currentYaw; }

  private pmremGenerator: THREE.PMREMGenerator;
  private isSoftwareGl: boolean;
  private disposed = false;
  private rafId = 0;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;

  private outdoorsGroup = new THREE.Group();
  private interiorGroup = new THREE.Group();
  private trainGroup = new THREE.Group();

  private playerRoot = new THREE.Group();
  private playerCharMesh: THREE.Group | null = null;
  private playerVehicleMesh: THREE.Group | null = null;
  private damageSmokeGroup = new THREE.Group();
  private lastCharSignature = '';
  private lastVehicleSignature = '';

  private lampPools: THREE.Mesh[] = [];
  private lampBulbMats: THREE.MeshStandardMaterial[] = [];
  private lampCoordsList: [number, number][] = [];
  private streetPointLights: THREE.PointLight[] = [];
  private playerHeadlightPoint: THREE.PointLight | null = null;
  private windowMats: THREE.MeshStandardMaterial[] = [];
  private foliageMats: THREE.MeshStandardMaterial[] = [];
  private groundMesh!: THREE.Mesh;
  private snowCapMeshes: THREE.Mesh[] = [];
  private xmasGroup = new THREE.Group();
  private autumnGroup = new THREE.Group();
  private summerGroup = new THREE.Group();
  private springGroup = new THREE.Group();
  private weatherParticles!: THREE.Points;
  private weatherMode = '';

  private wheelieBinMesh!: THREE.Group;
  private abraMesh!: THREE.Group;
  private movingVanMesh!: THREE.Group;
  private taxiMesh!: THREE.Group;
  private taxiPickupBeacon!: THREE.Mesh;
  private stationBoardBeacon!: THREE.Mesh;
  private parkedBikeMesh!: THREE.Group;
  private parkedCarsGroup = new THREE.Group();
  private glintsGroup = new THREE.Group();
  private gpsDotsGroup = new THREE.Group();
  private gpsDots: THREE.Mesh[] = [];
  private trafficGroup = new THREE.Group();
  private pedestriansGroup = new THREE.Group();
  private ducksGroup = new THREE.Group();

  private billboardSigns: Record<string, THREE.Mesh> = {};
  private propertySignBoards = new Map<string, THREE.Group>();
  private playerShopSignMesh: THREE.Mesh | null = null;
  private playerShopAwningMesh: THREE.Mesh | null = null;
  private playerShopWallMesh: THREE.Mesh | null = null;
  private lastShopSignature = '';
  private lastInteriorSignature = '';
  private lastParkedCarsSignature = '';
  private lastGlintsSignature = '';
  private lastTaxiColor = '';
  private sharedGlintGeo = new THREE.OctahedronGeometry(0.32);
  private sharedGlintMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 1.5 });

  // Shared procedural textures
  private solarTex!: THREE.CanvasTexture;

  private trainUnitMesh!: THREE.Group;
  private trainWorldOffsetGroup = new THREE.Group();
  private lastTrainCabModel: TrainModelId = 'coastway_170';

  public camAngleIndex = 0;
  private currentYaw = Math.PI / 4;
  public zoomLevel = 1.0;
  private currentZoom = 1.0;
  private camTarget = new THREE.Vector3(-30, 0, 14);
  private lastTime = performance.now();
  private walkAnimTime = 0;
  private isMovingFlag = false;
  private decoratingMode = false;
  private selectedFurnitureUid: string | null = null;

  private stateSnapshot: GameState;
  private trafficCars: {
    mesh: THREE.Group;
    lane: 'high' | 'kettle' | 'station' | 'mill' | 'west_ring' | 'east_ring' | 'church' | 'riverside';
    pos: number;
    maxSpeed: number;
    curSpeed: number;
    dir: number;
    driverName: string;
    carName: string;
    stoppedForPlayer: boolean;
    kind?: 'civilian' | 'police';
  }[] = [];
  private walkers: {
    mesh: THREE.Group;
    profile: StreetNpcProfile;
    axis: 'x' | 'z';
    fixed: number;
    min: number;
    max: number;
    pos: number;
    x: number;
    z: number;
    dir: number;
    speed: number;
    walkPhase: number;
    stuckTimer: number;
    sidestepDir: number;
    sidestepTimer: number;
  }[] = [];
  // Functional Indoor Fireplace & Shower Spray Live Animation Refs
  private homeFireplaceFlames: THREE.Mesh[] = [];
  private homeFireplaceSparks: THREE.Mesh[] = [];
  private homeFireplaceLight: THREE.PointLight | null = null;
  private homeFireplaceEmberMat: THREE.MeshStandardMaterial | null = null;
  private homeShowerSprayGroup: THREE.Group | null = null;
  private platformTrains: {
    modelId: TrainModelId;
    name: string;
    platform: 1 | 2 | 3;
    trackZ: number;
    mesh: THREE.Group;
    doorPairs: { left: THREE.Mesh; right: THREE.Mesh; baseLeftX: number; baseRightX: number }[];
    x: number;
    dir: 1 | -1;
    phase: 'arriving' | 'docked' | 'departing';
    dockTimer: number;
    doorOpenAmount: number; // 0..1 smooth sliding doors!
    speed: number;
    stopX: number;
  }[] = [];
  private riverWaterMesh: THREE.Mesh | null = null;
  private lightningCooldown = 0;

  // Working 3D British Traffic Signals + Live Controller
  private signalCycleTime = 0;
  private trafficSignals: {
    name: string;
    x: number;
    z: number;
    ewReds: THREE.MeshStandardMaterial[];
    ewAmbers: THREE.MeshStandardMaterial[];
    ewGreens: THREE.MeshStandardMaterial[];
    nsReds: THREE.MeshStandardMaterial[];
    nsAmbers: THREE.MeshStandardMaterial[];
    nsGreens: THREE.MeshStandardMaterial[];
  }[] = [];

  // Live Scran Delivery 3D Customer NPC & Beacon Ring
  private scranBeaconRing!: THREE.Mesh;
  private scranCustomerGroup = new THREE.Group();
  private lastScranCustomerSig = '';

  // Live Graphics Quality & Smooth 30/60 FPS Pacing
  private lastGraphicsSig = '';
  private lastRenderTimeMs = 0;

  // Dynamic Circular Occlusion Cutaway Uniforms (onBeforeCompile on exterior buildings & trees)
  private cutawayUniforms = {
    uCutPlayer: { value: new THREE.Vector3(-31.5, 1.2, 17.5) },
    uCutCam: { value: new THREE.Vector3(0, 34, 48) },
    uCutRadius: { value: 0.0 },
    uCutMinY: { value: 0.85 },
  };
  private lastDaylight = 1.0;

  // Decoupled 60 FPS Live Player & Smooth Taxi Interpolation + Automatic Car-Centric Camera
  private livePlayerX = -31.5;
  private livePlayerZ = 17.5;
  private livePlayerHeading = Math.PI / 2;
  private liveSpeedMph = 0;
  private lastLivePushMs = 0;
  private taxiVisualX = 0;
  private taxiVisualZ = 0;
  private taxiVisualHeading = 0;
  private taxiVisualInitialized = false;
  private driveCamBlend = 0;
  private driveYaw = Math.PI / 4;
  private driveLookAheadX = 0;
  private driveLookAheadZ = 0;

  // Kettlenet Engineer Visit (Van + Dev NPC), Outdoor House Christmas Lights, Player Snowmen & 5 Nov Bonfire Night
  private kettlenetVisitGroup = new THREE.Group();
  private outdoorXmasLightsGroup = new THREE.Group();
  private outdoorXmasBulbs: { mat: THREE.MeshStandardMaterial; baseColor: THREE.Color; anim: string; idx: number }[] = [];
  private lastOutdoorXmasSig = '';
  private playerSnowmenGroup = new THREE.Group();
  private lastSnowmenSig = '';
  private bonfireGroup = new THREE.Group();
  private bonfireFlames: THREE.Mesh[] = [];
  private bonfireLight: THREE.PointLight | null = null;
  private fireworks: {
    group: THREE.Group;
    burst: THREE.Group;
    rocket: THREE.Mesh;
    phase: number;
    cycle: number;
    originX: number;
    originZ: number;
    peakY: number;
  }[] = [];

  // Kindlewick Expansion Systems: Petrol Forecourt, Used Car Lot, Station Ticket Gates, Pigeons, Scenic Train & Saundersby!
  private petrolRefs: PetrolStationRefs | null = null;
  private usedCarLotGroup = new THREE.Group();
  private lastUsedCarSig = '';
  private stationGateLeft: THREE.Group | null = null;
  private stationGateRight: THREE.Group | null = null;
  private stationGateOpenAmt = 0;
  private parkPondMesh: THREE.Mesh | null = null;
  private pigeonsGroup = new THREE.Group();
  private pigeons: {
    group: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    homeX: number;
    homeZ: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    state: 'pecking' | 'flying';
    timer: number;
    phase: number;
  }[] = [];
  private scenicTrainRefs: ScenicTrainSceneRefs | null = null;
  private saundersbyRefs: SaundersbySceneRefs | null = null;

  constructor(container: HTMLElement, initialState: GameState) {
    this.container = container;
    this.stateSnapshot = initialState;

    const testCanvas = document.createElement('canvas');
    const glCtx = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    this.isSoftwareGl = glCtx ? detectSoftwareGL(glCtx) : false;

    this.renderer = new THREE.WebGLRenderer({
      antialias: initialState.settings.graphicsQuality !== 'Low',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = initialState.settings.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#c8d8e6');
    this.scene.fog = new THREE.FogExp2('#c8d8e6', 0.0036);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envTex = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    const frustum = 19;
    this.camera = new THREE.OrthographicCamera(
      -frustum * aspect,
      frustum * aspect,
      frustum,
      -frustum,
      -80,
      260
    );

    this.activeCamera = this.camera;
    this.perspective.aspect = aspect;
    this.perspective.updateProjectionMatrix();
    this.hemiLight = new THREE.HemisphereLight('#e6f2ff', '#5d6b4c', 0.9);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6e2', 1.5);
    this.sunLight.position.set(35, 55, 28);
    this.sunLight.shadow.camera.left = this.sunLight.shadow.camera.bottom = -40;
    this.sunLight.shadow.camera.right = this.sunLight.shadow.camera.top = 40;
    this.sunLight.shadow.camera.far = 142;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.sunLight.shadow.normalBias = 0.032;
    this.sunLight.shadow.bias = -0.00023;
    this.sunLight.shadow.radius = 1.45;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.solarTex = createSolarPanelTexture();

    this.scene.add(this.outdoorsGroup);
    this.scene.add(this.interiorGroup);
    this.scene.add(this.trainGroup);
    this.outdoorsGroup.add(this.playerRoot);
    this.playerRoot.add(this.playerShadow);

    // Build vehicle damage smoke puffs (hidden unless car hp < 40)
    const smokeMat = new THREE.MeshStandardMaterial({ color: '#4b5563', transparent: true, opacity: 0.7, roughness: 1 });
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.28 + i * 0.08, 8, 8), smokeMat);
      puff.position.set(0, 1.3 + i * 0.45, 1.4);
      this.damageSmokeGroup.add(puff);
    }
    this.damageSmokeGroup.visible = false;
    this.playerRoot.add(this.damageSmokeGroup);

    this.buildOutdoorsWorld();
    this.buildTrainWorld();

    // Build Scenic Coastway Train Corridor & Walkable Coastal Saundersby Town!
    this.scenicTrainRefs = buildScenicTrainCorridor(this.buildRealisticTrainSet('coastway_170').mesh);
    this.scene.add(this.scenicTrainRefs.root);
    this.saundersbyRefs = buildSaundersbyTown(
      this.buildRealisticTrainSet('coastway_170').mesh,
      (coatColor, hairColor) =>
        buildCharacterMesh({
          name: 'Local',
          pronouns: 'they/them',
          skinColor: '#f2c7a0',
          height: 'Average',
          hairColor,
          hairStyle: 'Bob',
          facialHair: 'None',
          glasses: 'None',
          topStyle: 'Coat',
          topColor: coatColor,
          topPattern: 'Plain',
          bottomColor: '#1f2937',
          shoeColor: '#111827',
          hatStyle: 'None',
          hatColor: '#111827',
        })
    );
    this.scene.add(this.saundersbyRefs.root);

    this.syncState(initialState, false, false);

    window.addEventListener('resize', this.handleResize);
    this.startLoop();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    const aspect = w / h;
    const frustum = 19;
    this.perspective.aspect = aspect;
    this.perspective.updateProjectionMatrix();
    this.camera.left = -frustum * aspect;
    this.camera.right = frustum * aspect;
    this.camera.top = frustum;
    this.camera.bottom = -frustum;
    this.camera.updateProjectionMatrix();
  };

  public rotateCamera(dir: 1 | -1 = 1) {
    this.camAngleIndex += dir;
  }

  public adjustZoom(delta: number) {
    this.zoomLevel = Math.max(0.62, Math.min(1.85, this.zoomLevel + delta));
  }

  public captureScreenshot(): string {
    this.renderer.render(this.scene, this.activeCamera);
    return this.renderer.domElement.toDataURL('image/jpeg', 0.85);
  }

  /**
   * 60 FPS zero-re-render player transform hook called directly from App's movement loop.
   */
  public setLivePlayerTransform(x: number, z: number, heading: number, speedMph: number, isMoving: boolean) {
    this.livePlayerX = x;
    this.livePlayerZ = z;
    this.livePlayerHeading = heading;
    this.liveSpeedMph = speedMph;
    this.isMovingFlag = isMoving;
    this.lastLivePushMs = performance.now();
    const elev = this.stateSnapshot.seatedAt
      ? this.stateSnapshot.seatedAt.y
      : getGroundElevation(x, z, this.stateSnapshot.scene);
    this.playerRoot.position.set(x, elev, z);
    this.playerRoot.rotation.y = heading;
  }

  /**
   * Injects a smooth circular occlusion cutaway peephole into any exterior building/overbridge/tree material
   * via onBeforeCompile so PBR lighting and shadows stay 100% intact.
   */
  private applyCutawayShader(mat: THREE.Material) {
    if (!(mat instanceof THREE.MeshStandardMaterial) && !(mat instanceof THREE.MeshPhysicalMaterial)) return;
    if ((mat.userData as Record<string, unknown>).__cutawayPatched) return;
    (mat.userData as Record<string, unknown>).__cutawayPatched = true;
    const uniforms = this.cutawayUniforms;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCutPlayer = uniforms.uCutPlayer;
      shader.uniforms.uCutCam = uniforms.uCutCam;
      shader.uniforms.uCutRadius = uniforms.uCutRadius;
      shader.uniforms.uCutMinY = uniforms.uCutMinY;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vCutWorldPos;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vCutWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uCutPlayer;
          uniform vec3 uCutCam;
          uniform float uCutRadius;
          uniform float uCutMinY;
          varying vec3 vCutWorldPos;`
        )
        .replace(
          '#include <dithering_fragment>',
          `if (uCutRadius > 0.05 && vCutWorldPos.y > uCutMinY) {
            vec3 ab = uCutPlayer - uCutCam;
            float abLenSq = max(0.001, dot(ab, ab));
            float t = dot(vCutWorldPos - uCutCam, ab) / abLenSq;
            if (t > 0.06 && t < 0.96) {
              vec3 closest = uCutCam + ab * t;
              float distToRay = length(vCutWorldPos - closest);
              if (distToRay < uCutRadius) {
                discard;
              }
            }
          }
          #include <dithering_fragment>`
        );
    };
    mat.customProgramCacheKey = () => 'kettle_cutaway_v1';
    mat.needsUpdate = true;
  }

  private applyCutawayToGroup(obj: THREE.Object3D) {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => this.applyCutawayShader(m));
        } else if (child.material) {
          this.applyCutawayShader(child.material);
        }
      }
    });
  }

  private buildKettlenetVisitProp() {
    // Detailed white KETTLENET fibre broadband van with purple + teal brand stripes + roof ladder
    const van = buildVehicleMesh('van', '#f8fafc');
    const purpleStripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.28, 3.8),
      new THREE.MeshStandardMaterial({ color: '#6d28d9', roughness: 0.45 })
    );
    purpleStripe.position.set(0, 1.02, -0.2);
    const tealStripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.02, 0.12, 3.6),
      new THREE.MeshStandardMaterial({ color: '#14b8a6', roughness: 0.45 })
    );
    tealStripe.position.set(0, 0.82, -0.2);
    const brandTex = createSignTexture('KETTLENET FIBRE', '#6d28d9', '#ffffff', false, 256, 64);
    const sideSignL = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.44, 2.2),
      new THREE.MeshStandardMaterial({ map: brandTex, roughness: 0.35 })
    );
    sideSignL.position.set(-1.0, 1.35, -0.35);
    const sideSignR = sideSignL.clone();
    sideSignR.position.x = 1.0;
    van.add(purpleStripe, tealStripe, sideSignL, sideSignR);
    van.position.set(0, 0.14, 0);

    // Engineer Dev standing by the van / front door in Kettlenet purple uniform + yellow patch
    const dev = buildCharacterMesh({
      name: 'Dev',
      pronouns: 'he/him',
      skinColor: '#8d5524',
      height: 'Average',
      hairColor: '#111827',
      hairStyle: 'Short',
      facialHair: 'Stubble',
      glasses: 'None',
      topStyle: 'Hoodie',
      topColor: '#6d28d9',
      topPattern: 'Plain',
      bottomColor: '#1f2937',
      shoeColor: '#111827',
      hatStyle: 'None',
      hatColor: '#6d28d9',
    });
    const backPatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.05),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.6 })
    );
    backPatch.position.set(0, 1.08, -0.17);
    const routerBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.22, 0.24),
      new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.4 })
    );
    routerBox.position.set(0.28, 0.96, 0.26);
    dev.add(backPatch, routerBox);
    dev.position.set(-2.2, 0.14, 0.8);
    dev.rotation.y = Math.PI / 2;

    this.kettlenetVisitGroup.add(van, dev);
    this.kettlenetVisitGroup.visible = false;
    this.outdoorsGroup.add(this.kettlenetVisitGroup);
  }

  private buildBonfireNightScene() {
    // 5 November Community Bonfire & Fireworks in Victoria Park South Gardens SW Meadow (zero overlap!)
    const bx = -19.0;
    const bz = 46.2;
    this.bonfireGroup.position.set(bx, 0.16, bz);

    // Wooden safety barrier posts & rope around bonfire
    const postMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.88 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.7 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = Math.cos(a) * 2.55;
      const pz = Math.sin(a) * 2.55;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), postMat);
      post.position.set(px, 0.48, pz);
      this.bonfireGroup.add(post);

      const na = ((i + 1) / 8) * Math.PI * 2;
      const nx = Math.cos(na) * 2.55;
      const nz = Math.sin(na) * 2.55;
      const len = Math.hypot(nx - px, nz - pz);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, len), ropeMat);
      rail.position.set((px + nx) * 0.5, 0.78, (pz + nz) * 0.5);
      rail.rotation.y = Math.atan2(nx - px, nz - pz);
      this.bonfireGroup.add(rail);
    }

    // Charred timber pyramid + glowing ember bed
    const ashBed = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.65, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: '#292524', emissive: '#9a3412', emissiveIntensity: 0.65, roughness: 0.95 })
    );
    ashBed.position.y = 0.08;
    this.bonfireGroup.add(ashBed);

    const logMat = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.92 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.9, 7), logMat);
      log.position.set(Math.cos(a) * 0.46, 0.72, Math.sin(a) * 0.46);
      log.rotation.z = Math.cos(a) * 0.48;
      log.rotation.x = -Math.sin(a) * 0.48;
      this.bonfireGroup.add(log);
    }

    // Flickering multi-layered roaring flames
    this.bonfireFlames = [];
    const flameColors = ['#ef4444', '#f97316', '#facc15', '#fb923c', '#fef08a'];
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(
        new THREE.ConeGeometry(0.68 - i * 0.09, 2.1 - i * 0.16, 7),
        new THREE.MeshStandardMaterial({
          color: flameColors[i],
          emissive: flameColors[i],
          emissiveIntensity: 2.2,
          transparent: true,
          opacity: 0.9,
          roughness: 0.2,
        })
      );
      f.position.set(Math.cos(i * 1.4) * 0.22, 1.45 + i * 0.14, Math.sin(i * 1.4) * 0.22);
      this.bonfireFlames.push(f);
      this.bonfireGroup.add(f);
    }

    // Warm roaring bonfire PointLight
    this.bonfireLight = new THREE.PointLight('#fb923c', 26, 26, 1.6);
    this.bonfireLight.position.set(0, 2.4, 0);
    this.bonfireGroup.add(this.bonfireLight);

    // Gathered Kindlewick neighbours watching the bonfire & fireworks
    const crowdCoats = ['#b91c1c', '#1d4ed8', '#047857', '#7c3aed', '#b45309', '#be185d'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.35;
      const r = 3.25 + (i % 2) * 0.4;
      const spec = buildCharacterMesh({
        name: `Spectator ${i}`,
        pronouns: 'they/them',
        skinColor: i % 2 === 0 ? '#f2c7a0' : '#8d5524',
        height: 'Average',
        hairColor: i % 3 === 0 ? '#9ca3af' : '#2c1e16',
        hairStyle: i % 2 === 0 ? 'Short' : 'Curly',
        facialHair: 'None',
        glasses: 'None',
        topStyle: 'Jacket',
        topColor: crowdCoats[i],
        topPattern: 'Plain',
        bottomColor: '#1f2937',
        shoeColor: '#111827',
        hatStyle: 'Beanie',
        hatColor: crowdCoats[(i + 2) % crowdCoats.length],
      });
      spec.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      spec.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
      this.bonfireGroup.add(spec);
    }

    // Animated launching & bursting 3D fireworks above Victoria Park
    const fwColors = ['#f43f5e', '#38bdf8', '#facc15', '#a855f7', '#4ade80', '#fb923c'];
    this.fireworks = [];
    for (let i = 0; i < 6; i++) {
      const fwGroup = new THREE.Group();
      const col = fwColors[i % fwColors.length];
      const rocket = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.55, 6),
        new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: col, emissiveIntensity: 2.4 })
      );
      const burst = new THREE.Group();
      const sparkMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.5, roughness: 0.1 });
      for (let s = 0; s < 14; s++) {
        const theta = (s / 14) * Math.PI * 2;
        const phi = ((s % 3) - 1) * 0.58;
        const spark = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), sparkMat);
        spark.position.set(Math.cos(theta) * Math.cos(phi), Math.sin(phi), Math.sin(theta) * Math.cos(phi));
        burst.add(spark);
      }
      burst.visible = false;
      fwGroup.add(rocket, burst);
      this.bonfireGroup.add(fwGroup);
      this.fireworks.push({
        group: fwGroup,
        burst,
        rocket,
        phase: i * 0.72,
        cycle: 3.4 + (i % 3) * 0.65,
        originX: (i - 2.5) * 2.2,
        originZ: ((i % 2) * 2 - 1) * 1.8,
        peakY: 11.5 + (i % 3) * 2.4,
      });
    }

    this.bonfireGroup.visible = false;
    this.outdoorsGroup.add(this.bonfireGroup);
  }

  private rebuildOutdoorChristmasLights(state: GameState) {
    while (this.outdoorXmasLightsGroup.children.length > 0) {
      this.outdoorXmasLightsGroup.remove(this.outdoorXmasLightsGroup.children[0]);
    }
    this.outdoorXmasBulbs = [];

    const mounted = state.christmasLights?.mounted || [];
    if (mounted.length === 0) return;

    const homeBuildingId = resolveHomeBuildingId(state.currentHomeId);
    const homeB = TOWN_BUILDINGS.find((b) => b.id === homeBuildingId || b.id === state.currentHomeId) || TOWN_BUILDINGS[0];

    const root = new THREE.Group();
    root.position.set(homeB.x, 0, homeB.z);

    const frontGroup = new THREE.Group();
    if (homeB.facing === 'N') {
      frontGroup.position.set(0, 0, -homeB.d / 2 - 0.16);
      frontGroup.rotation.y = Math.PI;
    } else if (homeB.facing === 'S') {
      frontGroup.position.set(0, 0, homeB.d / 2 + 0.16);
    } else if (homeB.facing === 'E') {
      frontGroup.position.set(homeB.w / 2 + 0.16, 0, 0);
      frontGroup.rotation.y = Math.PI / 2;
    } else {
      frontGroup.position.set(-homeB.w / 2 - 0.16, 0, 0);
      frontGroup.rotation.y = -Math.PI / 2;
    }

    const faceWidth = homeB.facing === 'N' || homeB.facing === 'S' ? homeB.w : homeB.d;
    const bulbGeo = new THREE.SphereGeometry(0.085, 8, 8);
    const wireMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.9 });

    const colorPalette = (preset: string): string[] => {
      if (preset === 'warm_white') return ['#fef3c7', '#fde68a'];
      if (preset === 'ice_blue') return ['#bae6fd', '#38bdf8', '#ffffff'];
      if (preset === 'gold') return ['#facc15', '#f59e0b'];
      if (preset === 'candy') return ['#ef4444', '#ffffff'];
      return ['#ef4444', '#22c55e', '#3b82f6', '#facc15', '#ec4899'];
    };

    const addBulb = (x: number, y: number, z: number, hex: string, anim: string, idx: number, scale = 1.0) => {
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.5,
        roughness: 0.18,
      });
      const m = new THREE.Mesh(bulbGeo, mat);
      m.position.set(x, y, z);
      m.scale.setScalar(scale);
      frontGroup.add(m);
      this.outdoorXmasBulbs.push({ mat, baseColor: new THREE.Color(hex), anim, idx });
    };

    mounted.forEach((entry, entryIdx) => {
      const cols = entry.color === 'multi'
        ? ['#ef4444', '#22c55e', '#38bdf8', '#fbbf24']
        : [entry.color || '#fde68a'];
      const anim = entry.animation || entry.anim || 'twinkling';
      const yBase =
        entry.zone === 'gutter'
          ? homeB.h - 0.12
          : entry.zone === 'upstairs_left' || entry.zone === 'upstairs_right'
          ? Math.min(homeB.h - 0.9, 4.35)
          : entry.zone === 'floor_band'
          ? Math.min(homeB.h * 0.54, 3.1)
          : entry.zone === 'front_window'
          ? 2.28
          : 2.45;
      const xOffset =
        entry.zone === 'upstairs_left' || entry.zone === 'front_window'
          ? -faceWidth * 0.22
          : entry.zone === 'upstairs_right' || entry.zone === 'front_door'
          ? faceWidth * 0.22
          : 0;
      const span =
        entry.zone === 'gutter' || entry.zone === 'floor_band'
          ? faceWidth - 0.4
          : entry.zone === 'front_door'
          ? 1.55
          : faceWidth * 0.36;

      // Motif silhouettes (Star, Snowflake, NOEL, Glowing Door Wreath & Custom Holiday Text Sign!)
      if (entry.motif || entry.zone === 'wall_1' || entry.zone === 'wall_2') {
        const mx =
          entry.motif === 'wreath'
            ? faceWidth * 0.22
            : entry.zone === 'wall_1'
            ? -faceWidth * 0.08
            : entry.zone === 'wall_2'
            ? faceWidth * 0.36
            : 0;
        const my =
          entry.motif === 'wreath'
            ? 1.55
            : entry.zone === 'wall_1'
            ? Math.min(homeB.h - 1.1, 3.6)
            : 2.35;
        const hex = cols[0];
        const motifKind = entry.motif || (entry.zone === 'wall_2' ? 'noel' : 'star');
        if (motifKind === 'wreath') {
          const holly = new THREE.Mesh(
            new THREE.TorusGeometry(0.36, 0.1, 8, 16),
            new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.7 })
          );
          holly.position.set(mx, my, 0.08);
          const bow = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.14, 0.08),
            new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 })
          );
          bow.position.set(mx, my + 0.34, 0.14);
          frontGroup.add(holly, bow);
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            addBulb(mx + Math.cos(a) * 0.36, my + Math.sin(a) * 0.36, 0.15, k % 2 === 0 ? hex : '#ef4444', anim, k, 0.85);
          }
        } else if (motifKind === 'star') {
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2 + Math.PI / 2;
            addBulb(mx + Math.cos(a) * 0.38, my + Math.sin(a) * 0.38, 0.08, hex, anim, k, 1.35);
          }
          addBulb(mx, my, 0.1, '#ffffff', anim, 5, 1.6);
        } else if (motifKind === 'snowflake') {
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            addBulb(mx + Math.cos(a) * 0.36, my + Math.sin(a) * 0.36, 0.08, hex, anim, k, 1.25);
            addBulb(mx + Math.cos(a) * 0.18, my + Math.sin(a) * 0.18, 0.08, '#ffffff', anim, k + 6, 0.95);
          }
        } else {
          // NOEL or Custom Player-Typed Glowing Holiday Sign!
          const label =
            motifKind === 'custom_sign' && entry.customSignText?.trim()
              ? entry.customSignText.trim().slice(0, 14).toUpperCase()
              : 'NOEL ★';
          const tex = createSignTexture(label, '#0f172a', hex, false, 256, 64);
          const signMat = new THREE.MeshStandardMaterial({
            map: tex,
            emissive: hex,
            emissiveIntensity: 1.35,
            roughness: 0.2,
          });
          const sign = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.48, 0.1), signMat);
          sign.position.set(mx, my, 0.09);
          frontGroup.add(sign);
          this.outdoorXmasBulbs.push({ mat: signMat, baseColor: new THREE.Color(hex), anim, idx: entryIdx });
        }
        return;
      }

      // Wire line along facade
      const wire = new THREE.Mesh(new THREE.BoxGeometry(span, 0.03, 0.03), wireMat);
      wire.position.set(xOffset, yBase, 0.04);
      frontGroup.add(wire);

      const hs = entry.hangStyle;
      const isSwag = hs === 'swags' || hs === 'Swags';
      const isArch = hs === 'arch_top' || hs === 'An arch over the top';
      const isIcicles = hs === 'icicles' || hs === 'Icicles';
      const isCurtain = hs === 'curtain' || hs === 'A curtain of lights';
      const isRound = hs === 'round_it' || hs === 'Round it';

      const count = Math.max(8, Math.min(20, Math.round(span * 2.5)));
      for (let i = 0; i < count; i++) {
        const f = i / Math.max(1, count - 1);
        const bx = xOffset + (f - 0.5) * span;
        const yOff = isSwag ? -Math.sin(f * Math.PI) * 0.34 : isArch ? Math.sin(f * Math.PI) * 0.34 : 0;
        const hex = cols[i % cols.length];
        addBulb(bx, yBase + yOff, 0.07, hex, anim, i, isSwag ? 1.2 : 0.95);

        if (isIcicles) {
          const dropCount = (i % 3) + 1;
          for (let d = 1; d <= dropCount; d++) {
            addBulb(bx, yBase - d * 0.22, 0.07, cols[(i + d) % cols.length], anim, i + d * 3, 0.72);
          }
        } else if (isCurtain) {
          addBulb(bx, yBase - 0.36, 0.07, cols[(i + 1) % cols.length], anim, i + 7, 0.78);
          addBulb(bx, yBase - 0.72, 0.07, cols[(i + 2) % cols.length], anim, i + 13, 0.78);
        }
      }

      // Frame down left & right edges for front_door or round_it styles
      if (entry.zone === 'front_door' || isRound) {
        const hDrop = entry.zone === 'front_door' ? 2.1 : 1.15;
        for (let s = 1; s <= 5; s++) {
          const py = yBase - (s / 5) * hDrop;
          addBulb(xOffset - span / 2, py, 0.07, cols[s % cols.length], anim, s, 0.85);
          addBulb(xOffset + span / 2, py, 0.07, cols[(s + 2) % cols.length], anim, s + 5, 0.85);
        }
      }
    });

    root.add(frontGroup);
    this.outdoorXmasLightsGroup.add(root);
  }

  private rebuildPlayerSnowmen(state: GameState) {
    while (this.playerSnowmenGroup.children.length > 0) {
      this.playerSnowmenGroup.remove(this.playerSnowmenGroup.children[0]);
    }
    const list = state.snowmenBuilt || [];
    const snowMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.75 });
    const coalMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });
    const stickMat = new THREE.MeshStandardMaterial({ color: '#5c3c24', roughness: 0.9 });
    const carrotMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.65 });

    list.forEach((sm, idx) => {
      const g = new THREE.Group();
      g.position.set(sm.x, 0.16, sm.z);
      const base = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 12), snowMat);
      base.position.y = 0.52;
      base.castShadow = true;
      const mid = new THREE.Mesh(new THREE.SphereGeometry(0.41, 12, 12), snowMat);
      mid.position.y = 1.18;
      mid.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), snowMat);
      head.position.y = 1.7;
      const scarf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.31, 0.33, 0.11, 12),
        new THREE.MeshStandardMaterial({ color: sm.scarfColor || '#dc2626', roughness: 0.85 })
      );
      scarf.position.y = 1.48;
      const hat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.27, 0.25, 12),
        new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? '#0f766e' : '#1d4ed8', roughness: 0.85 })
      );
      hat.position.y = 1.98;
      const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.25, 6), carrotMat);
      carrot.rotation.x = Math.PI / 2;
      carrot.position.set(0, 1.7, 0.34);
      [-0.09, 0.09].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), coalMat);
        eye.position.set(ex, 1.77, 0.24);
        g.add(eye);
      });
      [-1, 1].forEach((side) => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.75, 6), stickMat);
        arm.position.set(side * 0.56, 1.24, 0);
        arm.rotation.z = side * -1.05;
        g.add(arm);
      });
      g.add(base, mid, head, scarf, hat, carrot);
      this.playerSnowmenGroup.add(g);
    });
  }

  private applyVehicleLampState(root: THREE.Object3D | null | undefined, headlightsOn: boolean, allowBeams: boolean) {
    if (!root) return;
    const beams = root.getObjectByName('headlightBeams');
    if (beams) {
      beams.visible = headlightsOn && allowBeams;
      const dim = this.lastDaylight > 0.55;
      beams.traverse(child => {
        if (child instanceof THREE.Mesh || child instanceof THREE.Sprite) {
          const mat = child.material;
          mat.userData.fullBeam ??= mat.opacity;
          mat.opacity = mat.userData.fullBeam * (dim ? 0.16 : 0.72);
        }
      });
    }
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        if (obj.name === 'vehHeadlightLens') {
          obj.material.emissiveIntensity = headlightsOn && allowBeams ? 1.85 : 0.04;
          obj.material.color.set(headlightsOn && allowBeams ? '#ffffff' : '#cbd5e1');
        } else if (obj.name === 'vehTaillightLens') {
          obj.material.emissiveIntensity = headlightsOn && allowBeams ? 1.45 : 0.06;
          obj.material.color.set(headlightsOn && allowBeams ? '#ef4444' : '#7f1d1d');
        }
      }
    });
  }

  private buildOutdoorsWorld() {
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const grassTex = createGrassTexture();
    grassTex.anisotropy = maxAniso;
    const asphaltTex = asphalt();
    asphaltTex.anisotropy = maxAniso;
    const paveTex = createPavementTexture();
    paveTex.anisotropy = maxAniso;

    // 1. Lush British speckled grass ground (expanded for bigger Kindlewick town, outer boulevards & hills!)
    const groundGeo = new THREE.PlaneGeometry(430, 410);
    const groundMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: grassTex, roughness: 0.94 });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.receiveShadow = true;
    this.outdoorsGroup.add(this.groundMesh);

    // 2. Road Network (Textured tarmac + paved stone sidewalks + crisp road markings)
    const roadMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: asphaltTex, roughness: 0.86 });
    const paveMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: paveTex, roughness: 0.9 });
    this.roadMat = roadMat;
    this.pavement = paveMat;
    roadMat.bumpMap = asphaltTex;
    roadMat.bumpScale = 0.045;
    paveMat.bumpMap = paveTex;
    paveMat.bumpScale = 0.052;
    this.outdoorsGroup.add(foundationShadows(TOWN_BUILDINGS.filter(b =>
      b.category !== 'bus_stop' && !['victoria_park', 'kettle_dog_park', 'river_bridge_overlook'].includes(b.id))));
    const kerbMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.85 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.65 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 });

    const addRoad = (x: number, z: number, w: number, d: number, pavePad = 3.4) => {
      const p = new THREE.Mesh(streetSlab(w + pavePad, 0.14, d + pavePad, 3.25), paveMat);
      p.position.set(x, 0.04, z);
      p.receiveShadow = true;
      this.outdoorsGroup.add(p);

      const kerb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.13, d + 0.3), kerbMat);
      kerb.position.set(x, 0.06, z);
      this.outdoorsGroup.add(kerb);

      const r = new THREE.Mesh(streetSlab(w, 0.12, d, 7.8), roadMat);
      r.position.set(x, 0.09, z);
      r.receiveShadow = true;
      this.outdoorsGroup.add(r);
    };

    // East-West Connected Avenues (Zero Dead Ends! Expanded x = -100..+100 loop + clean canal-separated South River Lane!)
    addRoad(0, 0, 206, 7.6);           // High Street (z = 0)
    addRoad(0, -26, 206, 6.4);         // Church Lane (z = -26)
    addRoad(0, 28, 206, 6.4);          // Mill Road (z = 28)
    addRoad(0, 55.2, 206, 5.4, 2.8);   // Riverside Boulevard (z = 55.2, south kerb cleanly north of canal at z = 59.8!)
    addRoad(-4, 71.8, 152, 5.0, 2.2);  // South River Lane (z = 71.8, north pavement starts at z = 68.2 cleanly south of canal!)

    // North-South Connected Avenues (Flush with Riverside Blvd at z = 58.2 + Outer Westbrook & Eastgate Boulevards!)
    addRoad(-100, 14.6, 6.4, 87);     // Westbrook Outer Avenue (x = -100)
    addRoad(-70, 14.6, 6.4, 87);      // West Ring Avenue (x = -70)
    addRoad(-28, 14.6, 6.4, 87);      // Kindlewick St -> meets West Stone Canal Bridge cleanly!
    addRoad(0, 14.6, 6.4, 87);        // Market Street -> meets Central Canal Bridge cleanly!
    addRoad(28, 8.2, 6.4, 95);        // Station Road -> meets East Canal Bridge cleanly!
    addRoad(68, 14.6, 6.4, 87);       // East Ring Avenue (x = 68)
    addRoad(100, 14.6, 6.4, 87);      // Eastgate Outer Boulevard (x = +100)

    // Station Car Park apron + bay lines + red-white barrier arm
    const carPark = new THREE.Mesh(streetSlab(30, 0.12, 12, 7.8), roadMat);
    carPark.position.set(39, 0.09, -32.2);
    carPark.receiveShadow = true;
    this.outdoorsGroup.add(carPark);

    for (let i = 0; i < 9; i++) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 3.4), whiteMat);
      bay.position.set(27 + i * 3, 0.16, -29.2);
      this.outdoorsGroup.add(bay);
    }
    for (let i = 0; i < 2; i++) {
      const tBay = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.02, 2.5), new THREE.MeshBasicMaterial({ color: '#facc15', wireframe: true }));
      tBay.position.set(28 + i * 5, 0.17, -36);
      this.outdoorsGroup.add(tBay);
    }
    const barPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 0.32), new THREE.MeshStandardMaterial({ color: '#cbd5e1' }));
    barPost.position.set(25.2, 0.65, -33.5);
    const barArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 3.2), new THREE.MeshStandardMaterial({ color: '#dc2626' }));
    barArm.position.set(25.2, 1.08, -31.8);
    this.outdoorsGroup.add(barPost, barArm);

    // Dashed white centrelines along all 4 East-West Avenues
    [-26, 0, 28, 56].forEach((rz) => {
      for (let x = -66; x <= 64; x += 5.0) {
        if (Math.abs(x + 70) < 4.5 || Math.abs(x + 28) < 4.5 || Math.abs(x) < 4.5 || Math.abs(x - 28) < 4.5 || Math.abs(x - 68) < 4.5) continue;
        const dash = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.02, 0.18), whiteMat);
        dash.position.set(x, 0.16, rz);
        this.outdoorsGroup.add(dash);
      }
    });
    [-3.3, 3.3].forEach((zOff) => {
      const dy1 = new THREE.Mesh(new THREE.BoxGeometry(138, 0.02, 0.11), yellowMat);
      dy1.position.set(-1, 0.16, zOff);
      const dy2 = new THREE.Mesh(new THREE.BoxGeometry(138, 0.02, 0.11), yellowMat);
      dy2.position.set(-1, 0.16, zOff + (zOff > 0 ? -0.22 : 0.22));
      this.outdoorsGroup.add(dy1, dy2);
    });

    // North-South dashed centrelines along all 5 North-South Avenues
    [-70, -28, 0, 28, 68].forEach((rx) => {
      for (let z = -22; z <= 52; z += 5.0) {
        if (Math.abs(z) < 4.5 || Math.abs(z + 26) < 4.5 || Math.abs(z - 28) < 4.5 || Math.abs(z - 56) < 4.5) continue;
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 2.3), whiteMat);
        dash.position.set(rx, 0.16, z);
        this.outdoorsGroup.add(dash);
      }
    });

    // Mini-roundabout at Kindlewick St × High St (-28, 0) & Full Circular Roundabout at Market St × Mill Rd (0, 28)
    const rbTex = createMiniRoundaboutTexture();
    const rbMat = new THREE.MeshBasicMaterial({ map: rbTex, transparent: true, depthWrite: false });
    const miniRb = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), rbMat);
    miniRb.rotation.x = -Math.PI / 2;
    miniRb.position.set(-28, 0.17, 0);
    this.outdoorsGroup.add(miniRb);

    const rbX = 0;
    const rbZ = 28;
    const rbAsphalt = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 0.13, 32), roadMat);
    rbAsphalt.position.set(rbX, 0.085, rbZ);
    rbAsphalt.receiveShadow = true;
    const rbKerb = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.55, 0.24, 28), new THREE.MeshStandardMaterial({ color: '#d6d1c4', roughness: 0.85 }));
    rbKerb.position.set(rbX, 0.15, rbZ);
    const rbGrass = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.15, 0.28, 28), new THREE.MeshStandardMaterial({ color: '#589042', roughness: 0.9 }));
    rbGrass.position.set(rbX, 0.16, rbZ);
    const rbSoil = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.34, 20), new THREE.MeshStandardMaterial({ color: '#5c3c24', roughness: 0.95 }));
    rbSoil.position.set(rbX, 0.18, rbZ);
    this.outdoorsGroup.add(rbAsphalt, rbKerb, rbGrass, rbSoil);
    registerCircleCollider(rbX, rbZ, 3.35, 'Mill Road Roundabout');
    const rbFlowerCols = ['#ef4444', '#facc15', '#a855f7', '#fb923c', '#ec4899'];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const fl = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({ color: rbFlowerCols[i % rbFlowerCols.length], roughness: 0.7, flatShading: true })
      );
      fl.position.set(rbX + Math.cos(ang) * 0.92, 0.42, rbZ + Math.sin(ang) * 0.92);
      this.outdoorsGroup.add(fl);
    }

    // Working 3D British Traffic Lights at 6 Major Intersections across Kindlewick!
    this.buildTrafficLightJunction('Market St & High St', 0, 0);
    this.buildTrafficLightJunction('Kindlewick St & Mill Rd', -28, 28);
    this.buildTrafficLightJunction('Station Rd & High St', 28, 0);
    this.buildTrafficLightJunction('Station Rd & Mill Rd', 28, 28);
    this.buildTrafficLightJunction('West Ring & High St', -70, 0);
    this.buildTrafficLightJunction('East Ring & High St', 68, 0);

    // Double yellow kerb lines along Market Street, Kindlewick & Mill Road around Victoria Park
    [-3.15, 3.15].forEach((xOff) => {
      const mLine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 56), yellowMat);
      mLine.position.set(xOff, 0.16, 14);
      const kLine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 56), yellowMat);
      kLine.position.set(-28 + xOff, 0.16, 14);
      this.outdoorsGroup.add(mLine, kLine);
    });
    [24.9, 31.1].forEach((zOff) => {
      const millLine = new THREE.Mesh(new THREE.BoxGeometry(132, 0.02, 0.11), yellowMat);
      millLine.position.set(-1, 0.16, zOff);
      this.outdoorsGroup.add(millLine);
    });

    // Yellow BUS STOP road markings (shifted cleanly to the outer corners so ALL 4 Victoria Park gates stay 100% open!)
    const busTex = createBusStopDecalTexture();
    const busDecalMat = new THREE.MeshBasicMaterial({ map: busTex, transparent: true, depthWrite: false });
    const busBay1 = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.1), busDecalMat);
    busBay1.rotation.x = -Math.PI / 2;
    busBay1.rotation.z = Math.PI / 2;
    busBay1.position.set(-26.2, 0.17, 8.2);
    const busBay2 = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.1), busDecalMat);
    busBay2.rotation.x = -Math.PI / 2;
    busBay2.position.set(-20.5, 0.17, 26.2);
    const busBay3 = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.1), busDecalMat);
    busBay3.rotation.x = -Math.PI / 2;
    busBay3.position.set(-7.5, 0.17, 2.2);
    const busBay4 = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.1), busDecalMat);
    busBay4.rotation.x = -Math.PI / 2;
    busBay4.position.set(-53, 0.17, 29.8);
    const busBay5 = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.1), busDecalMat);
    busBay5.rotation.x = -Math.PI / 2;
    busBay5.position.set(56, 0.17, 26.2);
    this.outdoorsGroup.add(busBay1, busBay2, busBay3, busBay4, busBay5);

    // Zebra crossing right outside Hopkins Lettings & Victoria Park NE corner with Belisha beacons!
    const zebraX = -5.4;
    for (let i = -3; i <= 3; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.03, 0.52), whiteMat);
      stripe.position.set(zebraX, 0.165, i * 0.92);
      this.outdoorsGroup.add(stripe);
    }
    [-4.2, 4.2].forEach((zPos) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.5, 8), new THREE.MeshStandardMaterial({ color: '#1f2937' }));
      pole.position.set(zebraX, 1.25, zPos);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.5, 8), whiteMat);
      band.position.set(zebraX, 1.4, zPos);
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 12),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 1.15 })
      );
      globe.position.set(zebraX, 2.6, zPos);
      this.outdoorsGroup.add(pole, band, globe);
      registerCircleCollider(zebraX, zPos, 0.24, 'Belisha Beacon');
    });

    // Mill Road Park-to-Park Zebra Crossing linking Victoria Park North straight to Victoria Park South Gardens!
    for (let i = -2; i <= 2; i++) {
      const pStripe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 2.6), whiteMat);
      pStripe.position.set(-14 + i * 0.95, 0.165, 28);
      this.outdoorsGroup.add(pStripe);
    }

    // 3. Realistic Bright Streetlamps (swan-neck poles + glowing LED lanterns + warm halos + dynamic night PointLights!)
    const poolTex = createGlowPoolTexture();
    const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42, metalness: 0.65 });
    const lampCoords: [number, number][] = [
      // High Street (including expanded Westbrook & Eastgate boulevards)
      [-94, -4.6], [-78, -4.6], [-64, -4.6], [-48, -4.6], [-34, -4.6], [-18, -4.6], [-7.6, -4.6], [10, -4.6], [22, -4.6], [38, -4.6], [52, -4.6], [62, -4.6], [78, -4.6], [94, -4.6],
      [-94, 4.6], [-78, 4.6], [-64, 4.6], [-44, 4.6], [-23, 4.6], [-9, 4.6], [8, 4.6], [22, 4.6], [38, 4.6], [52, 4.6], [78, 4.6], [94, 4.6],
      // Kindlewick & Market Street (positioned clear of all 8 Victoria Park North & South Gardens gates!)
      [-23.6, 10.6], [-23.6, 20.5], [-23.6, 35.8], [-23.6, 48.2], [-4.2, 10.6], [-4.2, 20.5], [-4.2, 35.8], [-4.2, 48.2],
      // Station Road & Forecourt (lamps flank the open x=41..45 Station Archway cleanly!)
      [23.6, -20], [23.6, -34], [32, -36.5], [37.5, -36.5], [48.5, -36.5], [34, -29.5], [48.5, -29.5], [32, 18], [32, 34], [32, 46],
      // Church Lane, Mill Road, West Ring, East Ring, Outer Boulevards & Riverside Blvd
      [-84, -22.2], [-50, -22.2], [-14, -22.2], [14, -22.2], [46, -22.2], [84, -22.2],
      [-86, 24.4], [-56, 24.4], [-40, 31.6], [14, 31.6], [48, 24.4], [60, 31.6], [86, 24.4],
      [-96, -14], [-96, 14], [-96, 40], [-65.8, -14], [-65.8, 14], [-65.8, 40],
      [63.8, -14], [63.8, 14], [63.8, 40], [96, -14], [96, 14], [96, 40],
      [-82, 52.5], [-52, 52.5], [-22, 52.5], [16, 52.5], [48, 52.5], [82, 52.5],
      // South River Estate Lane
      [-58, 70.4], [-34, 70.4], [-10, 70.4], [14, 70.4], [42, 70.4],
    ];
    this.lampCoordsList = lampCoords;

    const bulbMat = new THREE.MeshStandardMaterial({ color: '#fffbeb', emissive: '#fbbf24', emissiveIntensity: 1.0, roughness: 0.15 });
    this.lampBulbMats.push(bulbMat);
    const haloMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      color: '#fde68a',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    lampCoords.forEach(([lx, lz]) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.75, 8), poleMat);
      base.position.set(lx, 0.38, lz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 4.4, 8), poleMat);
      post.position.set(lx, 2.35, lz);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.11, 0.11), poleMat);
      neck.position.set(lx + 0.32, 4.55, lz);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.32), poleMat);
      housing.position.set(lx + 0.65, 4.56, lz);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.26), bulbMat);
      head.position.set(lx + 0.65, 4.46, lz);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), haloMat.clone());
      halo.position.set(lx + 0.65, 4.35, lz);
      halo.rotation.x = -Math.PI / 2;
      this.lampPools.push(halo);
      post.castShadow = housing.castShadow = true;
      this.outdoorsGroup.add(base, post, neck, housing, head, halo);

      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(10.5, 10.5),
        new THREE.MeshBasicMaterial({
          map: poolTex,
          color: '#fde68a',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(lx + 0.55, 0.19, lz);
      this.lampPools.push(pool);
      this.outdoorsGroup.add(pool);

      registerCircleCollider(lx, lz, 0.26, 'Streetlight Post');
    });

    // Keep a small pool of local lights even on software renderers.
    const poolSize = this.isSoftwareGl ? 2 : 4;
    for (let i = 0; i < poolSize; i++) {
      const pl = new THREE.PointLight('#ffcf90', 0, 15, 1.65);
      pl.position.set(0, 4.2, 0);
      this.outdoorsGroup.add(pl);
      this.streetPointLights.push(pl);
    }
    if (!this.isSoftwareGl) {
      this.playerHeadlightPoint = new THREE.PointLight('#fff6d6', 0, 18, 1.5);
      this.outdoorsGroup.add(this.playerHeadlightPoint);
    }

    // Classic British Red Telephone Box (outside The Red Lion!) & Red Royal Mail Postbox (outside Post Office!)
    const phoneMat = new THREE.MeshStandardMaterial({ color: '#c81e1e', roughness: 0.32 });
    const phoneGlass = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.55 });
    const phoneGroup = new THREE.Group();
    const pbBody = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.35, 1.05), phoneMat);
    pbBody.position.y = 1.25;
    pbBody.castShadow = true;
    const pbGlass = new THREE.Mesh(new THREE.BoxGeometry(1.09, 1.45, 0.72), phoneGlass);
    pbGlass.position.y = 1.4;
    const pbDome = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 1.12), phoneMat);
    pbDome.position.y = 2.5;
    phoneGroup.add(pbBody, pbGlass, pbDome);
    phoneGroup.position.set(-23.7, 0.1, -4.4);
    const postBox = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 1.45, 10), phoneMat);
    postBox.position.set(-12.7, 0.82, -4.4);
    postBox.castShadow = true;
    this.outdoorsGroup.add(phoneGroup, postBox);
    registerCircleCollider(-12.7, -4.4, 0.4, 'Royal Mail Postbox');

    // 4. Build all TOWN_BUILDINGS with procedural brick, tiled roofs, solar panels & sash windows
    TOWN_BUILDINGS.forEach((b, idx) => this.buildTownBuilding(b, idx));

    // 5. Upgraded Kindlewick Station, Tracks, Lifts, Ticket Machine & Train
    this.buildStationTracks();

    // 6. Victoria Park (duck pond, lily pads, war memorial, benches)
    this.buildVictoriaPark();

    // 6b. Scenic Mountains, Rolling Hills, Kindlewick River & Arched Stone Bridges
    this.buildMountainsAndRiver();

    // 7. Trees, hedges & seasonal props
    this.buildTownFoliageAndFestive();

    // 8. 3 Live Rentable 3D Billboards
    this.buildBillboard('high_street', -42, 6, 0);
    this.buildBillboard('station', 17, -36, 0);
    this.buildBillboard('mill_road', 20, 22, 0);

    // 9. Wheelie bin outside 13 Kindlewick
    this.wheelieBinMesh = new THREE.Group();
    const binBody = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.05, 0.65), new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.7 }));
    binBody.position.y = 0.55;
    const binLid = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.7), new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.6 }));
    binLid.position.y = 1.1;
    this.wheelieBinMesh.add(binBody, binLid);
    this.wheelieBinMesh.position.set(-32.2, 0.1, 16.5);
    this.outdoorsGroup.add(this.wheelieBinMesh);

    // 10. Abra the cat
    this.abraMesh = new THREE.Group();
    const catBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.52), new THREE.MeshStandardMaterial({ color: '#1e1e22' }));
    catBody.position.y = 0.18;
    const catHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
    catHead.position.set(0, 0.3, 0.28);
    this.abraMesh.add(catBody, catHead);
    this.abraMesh.position.set(-32.0, 0.12, 12.6);
    this.abraMesh.visible = false;
    this.outdoorsGroup.add(this.abraMesh);

    // 11. Dougie's Moving Van
    this.movingVanMesh = buildVehicleMesh('van', '#f8fafc');
    this.movingVanMesh.position.set(-28, 0.14, 14);
    this.movingVanMesh.visible = false;
    this.outdoorsGroup.add(this.movingVanMesh);

    // 12. Live Active Kindlewick Cabs Taxi + Pulsing Pickup Pin Ring
    this.taxiMesh = buildVehicleMesh('taxi', '#18181b');
    this.taxiMesh.visible = false;
    this.outdoorsGroup.add(this.taxiMesh);

    this.taxiPickupBeacon = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.5, 24),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.taxiPickupBeacon.rotation.x = -Math.PI / 2;
    this.taxiPickupBeacon.position.y = 0.22;
    this.taxiPickupBeacon.visible = false;
    this.outdoorsGroup.add(this.taxiPickupBeacon);

    // 12b. Live Scran Delivery Beacon Ring + Waiting 3D Customer NPC
    this.scranBeaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.4, 24),
      new THREE.MeshBasicMaterial({ color: '#f97316', side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    this.scranBeaconRing.rotation.x = -Math.PI / 2;
    this.scranBeaconRing.position.y = 0.23;
    this.scranBeaconRing.visible = false;
    this.outdoorsGroup.add(this.scranBeaconRing);
    this.scranCustomerGroup.visible = false;
    this.outdoorsGroup.add(this.scranCustomerGroup);

    // 13. Parked player bike
    this.parkedBikeMesh = buildVehicleMesh('bike', '#2563eb');
    this.parkedBikeMesh.visible = false;
    this.outdoorsGroup.add(this.parkedBikeMesh);

    this.outdoorsGroup.add(this.parkedCarsGroup);
    this.outdoorsGroup.add(this.glintsGroup);

    // 14. Animated Blue Dotted Turn-by-Turn GPS Path
    const dotGeo = new THREE.RingGeometry(0.105, 0.207, 20);
    const dotMat = new THREE.MeshBasicMaterial({ color: '#0ea5e9', transparent: true, opacity: 0.94, depthWrite: false });
    for (let i = 0; i < 48; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.rotation.x = -Math.PI / 2;
      dot.position.y = 0.24;
      dot.visible = false;
      this.gpsDots.push(dot);
      this.gpsDotsGroup.add(dot);
    }
    this.outdoorsGroup.add(this.gpsDotsGroup);

    // 15. Ambient British Traffic & Pedestrians
    this.buildAmbientTrafficAndWalkers();
    this.outdoorsGroup.add(this.trafficGroup);

    // 16. Kettlenet Broadband Visit Van + Dev, Outdoor House Christmas Lights, Player Snowmen & 5 Nov Bonfire Night
    this.buildKettlenetVisitProp();
    this.buildBonfireNightScene();
    this.outdoorsGroup.add(this.outdoorXmasLightsGroup);
    this.outdoorsGroup.add(this.playerSnowmenGroup);
    this.outdoorsGroup.add(this.pedestriansGroup);

    // 17. Hyper-Realistic Petrol Station Forecourt, Tully's Outdoor Used Car Lot & City-Wide Flying Pigeons!
    this.petrolRefs = buildPetrolStationForecourt(
      this.stateSnapshot.fuelPricePerLitre || 1.46,
      () =>
        buildCharacterMesh({
          name: 'Tariq (Attendant)',
          pronouns: 'he/him',
          skinColor: '#8d5524',
          height: 'Average',
          hairColor: '#111827',
          hairStyle: 'Short',
          facialHair: 'Stubble',
          glasses: 'None',
          topStyle: 'Jacket',
          topColor: '#059669',
          topPattern: 'Plain',
          bottomColor: '#1f2937',
          shoeColor: '#111827',
          hatStyle: 'Cap',
          hatColor: '#047857',
        })
    );
    this.outdoorsGroup.add(this.petrolRefs.root);
    this.outdoorsGroup.add(this.usedCarLotGroup);
    this.buildCityPigeons();
    this.outdoorsGroup.add(this.pigeonsGroup);

    // 16. Weather particle field
    const count = this.isSoftwareGl ? 440 : 950;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = Math.random() * 26;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({ color: '#ffffff', size: 0.35, transparent: true, opacity: 0.85 });
    this.weatherParticles = new THREE.Points(pGeo, pMat);
    this.weatherParticles.visible = false;
    this.weatherParticles.frustumCulled = false;
    this.outdoorsGroup.add(this.weatherParticles);
    const streaks = new THREE.BufferGeometry();
    streaks.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 6), 3).setUsage(THREE.DynamicDrawUsage));
    this.rain = new THREE.LineSegments(streaks, new THREE.LineBasicMaterial({
      color: '#d9efff', transparent: true, opacity: 0.39, depthWrite: false,
    }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.outdoorsGroup.add(this.rain);
  }

  private buildTownBuilding(b: TownBuilding, idx: number) {
    if (b.id === 'victoria_park' || b.id === 'river_bridge_overlook' || b.id === 'petrol_station' || b.id === 'used_car_lot') return;

    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);

    // Kettle Bottoms Dog Park: fenced grass enclosure with agility hoops & trees
    if (b.id === 'kettle_dog_park') {
      const lawn = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, 0.08, b.d),
        new THREE.MeshStandardMaterial({ color: '#4d7c43', roughness: 0.95 })
      );
      lawn.position.y = 0.04;
      lawn.receiveShadow = true;
      g.add(lawn);
      const fenceMat = new THREE.MeshStandardMaterial({ color: '#8f623d', roughness: 0.85 });
      const northF = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.9, 0.14), fenceMat);
      northF.position.set(0, 0.45, -b.d / 2);
      const southF = northF.clone();
      southF.position.z = b.d / 2;
      const westF = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, b.d), fenceMat);
      westF.position.set(-b.w / 2, 0.45, 0);
      const eastF = westF.clone();
      eastF.position.x = b.w / 2;
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.65, 0.08, 8, 16),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5 })
      );
      hoop.position.set(-2, 1.0, 0);
      g.add(northF, southF, westF, eastF, hoop);
      this.outdoorsGroup.add(g);
      return;
    }

    // Market Pitch stall
    if (b.id === 'market_pitch') {
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, 1.0, b.d * 0.7),
        new THREE.MeshStandardMaterial({ color: '#8f623d', roughness: 0.85 })
      );
      counter.position.y = 0.5;
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(b.w + 0.5, 0.16, b.d + 0.4),
        new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.75 })
      );
      canopy.position.y = 2.6;
      [[-b.w / 2 + 0.1, -b.d / 2 + 0.2], [b.w / 2 - 0.1, -b.d / 2 + 0.2], [-b.w / 2 + 0.1, b.d / 2 - 0.2], [b.w / 2 - 0.1, b.d / 2 - 0.2]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.55, 8), new THREE.MeshStandardMaterial({ color: '#78350f' }));
        post.position.set(px, 1.28, pz);
        g.add(post);
      });
      g.add(counter, canopy);
      this.outdoorsGroup.add(g);
      return;
    }

    // Multi-Storey Public Car Garage (24/7 covered parking bays + illuminated blue P sign + barrier)
    if (b.id === 'public_garage') {
      const concreteMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.86 });
      const deckDarkMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.92 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
      const levels = 3;
      const levelH = 2.6;
      for (let lv = 0; lv < levels; lv++) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.34, b.d), deckDarkMat);
        slab.position.y = lv * levelH + 0.18;
        slab.receiveShadow = true;
        slab.castShadow = true;
        g.add(slab);
        // Parapet safety walls on 3 sides (open decks)
        const parapetN = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.9, 0.28), concreteMat);
        parapetN.position.set(0, lv * levelH + 0.7, -b.d / 2 + 0.14);
        const parapetS = parapetN.clone();
        parapetS.position.z = b.d / 2 - 0.14;
        const parapetW = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, b.d), concreteMat);
        parapetW.position.set(-b.w / 2 + 0.14, lv * levelH + 0.7, 0);
        g.add(parapetN, parapetS, parapetW);
      }
      // Corner structural concrete pillars
      [[-b.w / 2 + 0.4, -b.d / 2 + 0.4], [b.w / 2 - 0.4, -b.d / 2 + 0.4], [-b.w / 2 + 0.4, b.d / 2 - 0.4], [b.w / 2 - 0.4, b.d / 2 - 0.4]].forEach(([px, pz]) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, levels * levelH + 0.8, 0.65), concreteMat);
        col.position.set(px, (levels * levelH) / 2, pz);
        col.castShadow = true;
        g.add(col);
      });
      // Painted parking bay lines on roof deck
      for (let s = -2; s <= 2; s++) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 3.2), stripeMat);
        line.position.set(s * 2.2, (levels - 1) * levelH + 0.38, -1.6);
        g.add(line);
      }
      // Illuminated Blue "P" Parking Sign Tower
      const signBox = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 1.9, 0.32),
        new THREE.MeshStandardMaterial({ color: '#1d4ed8', emissive: '#1e40af', emissiveIntensity: 0.45, roughness: 0.3 })
      );
      signBox.position.set(b.w / 2 + 0.05, levels * levelH + 0.8, 0);
      signBox.rotation.y = Math.PI / 2;
      const pStem = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.05, 0.38), stripeMat);
      pStem.position.set(b.w / 2 + 0.08, levels * levelH + 0.8, -0.2);
      const pLoop = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.48, 0.52), stripeMat);
      pLoop.position.set(b.w / 2 + 0.08, levels * levelH + 1.04, 0.06);
      // Entry ticket booth + red/white barrier arm
      const booth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 1.4), new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 }));
      booth.position.set(b.w / 2 + 1.1, 1.1, 3.6);
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.2), new THREE.MeshStandardMaterial({ color: '#ef4444' }));
      barrier.position.set(b.w / 2 + 1.1, 1.05, 1.4);
      g.add(signBox, pStem, pLoop, booth, barrier);
      this.outdoorsGroup.add(g);
      return;
    }

    if (b.category === 'bus_stop') {
      // Realistic Modern UK Bus Shelter (cantilevered steel frame, smoked glass panels, slatted bench, glowing timetable lightbox & BUS STOP flag!)
      const frameMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.38, metalness: 0.65 });
      const glassMat = new THREE.MeshPhysicalMaterial({ color: '#93c5fd', transparent: true, opacity: 0.38, roughness: 0.12, clearcoat: 0.8 });
      const benchMat = new THREE.MeshStandardMaterial({ color: '#8f5d38', roughness: 0.75 });
      const basePad = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.35, 0.12, b.d + 0.35), new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 }));
      basePad.position.y = 0.08;
      // Curved-feel cantilevered canopy roof + glowing ceiling strip
      const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.2, 0.14, b.d + 0.15), frameMat);
      roof.position.y = b.h;
      roof.castShadow = true;
      const roofGlass = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.2, 0.08, b.d - 0.2), glassMat);
      roofGlass.position.y = b.h + 0.06;
      const roofLed = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.72, 0.05, 0.18),
        new THREE.MeshStandardMaterial({ color: '#fffbeb', emissive: '#fef08a', emissiveIntensity: 1.25 })
      );
      roofLed.position.y = b.h - 0.08;
      // Support columns
      const back = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.92, b.h - 0.25, 0.09), glassMat);
      back.position.set(0, b.h / 2, -b.d / 2 + 0.18);
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.09, b.h - 0.25, b.d * 0.76), glassMat);
      sideGlass.position.set(-b.w / 2 + 0.14, b.h / 2, 0);
      [[-b.w / 2 + 0.14, -b.d / 2 + 0.18], [b.w / 2 - 0.14, -b.d / 2 + 0.18], [0, -b.d / 2 + 0.18]].forEach(([px, pz]) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, b.h, 8), frameMat);
        col.position.set(px, b.h / 2, pz);
        g.add(col);
      });
      // Illuminated Route Advertising & Timetable Lightbox on right side
      const adBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, b.h - 0.35, b.d * 0.78), frameMat);
      adBox.position.set(b.w / 2 - 0.14, b.h / 2, 0);
      const adGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, b.h - 0.68, b.d * 0.62),
        new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde68a', emissiveIntensity: 0.85, roughness: 0.2 })
      );
      adGlow.position.set(b.w / 2 - 0.14, b.h / 2 + 0.05, 0);
      // Bench + Litter bin
      const bench = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.56, 0.12, 0.44), benchMat);
      bench.position.set(-0.2, 0.58, -b.d / 2 + 0.48);
      // Iconic Tall British Bus Stop Flag Pole + Glowing Red/White Roundel Flag
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 3.35, 8), frameMat);
      post.position.set(b.w / 2 + 0.22, 1.68, b.d / 2);
      const flagTex = createSignTexture('BUS STOP', '#b91c1c', '#ffffff', false, 128, 64);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.5, 0.1), new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.3 }));
      flag.position.set(b.w / 2 + 0.22, 3.08, b.d / 2);
      const ttCase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.14), new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#e2e8f0', emissiveIntensity: 0.4 }));
      ttCase.position.set(b.w / 2 + 0.22, 1.55, b.d / 2);
      g.add(basePad, roof, roofGlass, roofLed, back, sideGlass, adBox, adGlow, bench, post, flag, ttCase);
      this.outdoorsGroup.add(g);
      return;
    }

    // Private Residential Parking Bay next to every apartment & home!
    if (b.category === 'home' || b.id.startsWith('tolet_') || b.id.startsWith('forsale_')) {
      const bayPad = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 0.06, 4.4),
        new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.92 })
      );
      const sideOffset = b.w / 2 + 1.65;
      bayPad.position.set(sideOffset, 0.03, 0);
      bayPad.receiveShadow = true;
      const lineMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
      const borderL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 4.3), lineMat);
      borderL.position.set(sideOffset - 1.28, 0.04, 0);
      const borderR = borderL.clone();
      borderR.position.x = sideOffset + 1.28;
      const wheelStop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.22), new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.6 }));
      wheelStop.position.set(sideOffset, 0.09, -1.75);
      g.add(bayPad, borderL, borderR, wheelStop);
    }

    // Use textured brick for red/brown walls, crisp architectural render for cream/stone/glass landmarks
    const isBrick = /#8|#9|#a|#b|#c8/i.test(b.wallColor) && b.id !== 'st_marys';
    const wallMat = isBrick
      ? new THREE.MeshStandardMaterial({ color: '#ffffff', map: createBrickTexture(b.wallColor), roughness: 0.84 })
      : new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.78 });

    if (wallMat.map) {
      wallMat.bumpMap = wallMat.map;
      wallMat.bumpScale = -0.055;
    }
    // Kindlewick Station has a real open walk-through ticket concourse archway in the center (x=40.9..45.1) leading straight onto Platform 1!
    if (b.id === 'kettleby_station') {
      const wingW = (b.w - 4.2) / 2;
      const westWing = new THREE.Mesh(new THREE.BoxGeometry(wingW, b.h, b.d), wallMat);
      westWing.position.set(-(wingW / 2 + 2.1), b.h / 2 + 0.1, 0);
      westWing.castShadow = true;
      westWing.receiveShadow = true;
      const eastWing = new THREE.Mesh(new THREE.BoxGeometry(wingW, b.h, b.d), wallMat);
      eastWing.position.set(wingW / 2 + 2.1, b.h / 2 + 0.1, 0);
      eastWing.castShadow = true;
      eastWing.receiveShadow = true;
      const header = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.0, b.d), wallMat);
      header.position.set(0, b.h - 0.9, 0);
      header.castShadow = true;
      // Full tiled concourse floor spanning front forecourt through the archway back to Platform 1 ramp (no grass!)
      const passageFloor = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 0.22, b.d + 3.4),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72 })
      );
      passageFloor.position.set(0, 0.11, -0.3);
      passageFloor.receiveShadow = true;
      // Warm interior concourse guide strip + glowing overhead entrance signs on BOTH street & platform sides
      const guideStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.02, b.d + 2.2),
        new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.35 })
      );
      guideStrip.position.set(0, 0.23, -0.2);
      const gateSignTex = createSignTexture('PLATFORMS 1–3 · TICKET GATES', '#0f172a', '#facc15', false, 320, 64);
      const frontGateSign = new THREE.Mesh(
        new THREE.BoxGeometry(4.1, 0.52, 0.14),
        new THREE.MeshStandardMaterial({ map: gateSignTex, emissive: '#1e293b', emissiveIntensity: 0.45 })
      );
      frontGateSign.position.set(0, 3.35, b.d / 2 + 0.08);
      const backGateSign = frontGateSign.clone();
      backGateSign.position.set(0, 3.35, -b.d / 2 - 0.08);
      // Interior archway ticket booth window on west inner wall
      const boothWin = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 1.25, 2.2),
        new THREE.MeshStandardMaterial({ color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 0.4, roughness: 0.18 })
      );
      boothWin.position.set(-2.06, 1.55, 1.2);
      const boothCounter = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.12, 2.4),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.6 })
      );
      boothCounter.position.set(-1.92, 0.92, 1.2);
      const flatRoof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.5, 0.4, b.d + 0.5), new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.72 }));
      flatRoof.position.y = b.h + 0.28;
      flatRoof.castShadow = true;
      g.add(westWing, eastWing, header, passageFloor, guideStrip, frontGateSign, backGateSign, boothWin, boothCounter, flatRoof);
    } else {
      const walls = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
      walls.position.y = b.h / 2 + 0.1;
      walls.castShadow = true;
      walls.receiveShadow = true;
      g.add(walls);

      if (b.id === 'shop_high_street') {
        this.playerShopWallMesh = walls;
      }
    }

    // Stone plinth / foundation trim
    if (b.id !== 'kettleby_station') {
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(b.w + 0.16, 0.42, b.d + 0.16),
        new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.9 })
      );
      plinth.position.y = 0.26;
      g.add(plinth);
    }

    // Special Architectural Landmarks: Kindlewick Grand Mall, Grand Cinema Hall & Town Hall Clock Tower!
    if (b.id === 'grand_mall') {
      const atriumGlass = new THREE.MeshPhysicalMaterial({ color: '#7dd3fc', roughness: 0.08, metalness: 0.35, clearcoat: 1.0, transparent: true, opacity: 0.72 });
      const steelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.7 });
      const vault = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, b.w - 2.4, 16, 1, false, 0, Math.PI), atriumGlass);
      vault.rotation.z = Math.PI / 2;
      vault.position.set(0, b.h + 0.1, 0);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.24, 2.6), steelMat);
      canopy.position.set(0, 3.6, -b.d / 2 - 1.2);
      const ledStrip = new THREE.Mesh(
        new THREE.BoxGeometry(b.w + 0.2, 0.18, b.d + 0.2),
        new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 1.3 })
      );
      ledStrip.position.set(0, b.h - 0.25, 0);
      const flatRoof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.4, 0.36, b.d + 0.4), steelMat);
      flatRoof.position.y = b.h + 0.18;
      g.add(flatRoof, vault, canopy, ledStrip);
    } else if (b.id === 'odeon_cinema') {
      const goldBulbMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 1.8 });
      const marquee = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.35, 2.2), new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.35 }));
      marquee.position.set(0, 3.9, b.d / 2 + 1.0);
      for (let mx = -3.8; mx <= 3.8; mx += 0.76) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), goldBulbMat);
        bulb.position.set(mx, 4.55, b.d / 2 + 2.1);
        const bulb2 = bulb.clone();
        bulb2.position.y = 3.25;
        g.add(bulb, bulb2);
      }
      const carpet = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.05, 2.4), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.8 }));
      carpet.position.set(0, 0.06, b.d / 2 + 1.2);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.4, 0.55, b.d + 0.4), new THREE.MeshStandardMaterial({ color: '#312e81', roughness: 0.5 }));
      crown.position.y = b.h + 0.3;
      g.add(marquee, carpet, crown);
    } else if (b.id === 'kettleby_town_hall') {
      const clockTower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 3.2), wallMat);
      clockTower.position.set(0, b.h + 2.6, 0);
      clockTower.castShadow = true;
      const clockFace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.88, 0.88, 0.14, 16),
        new THREE.MeshStandardMaterial({ color: '#fffbeb', emissive: '#fef3c7', emissiveIntensity: 0.9 })
      );
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(0, b.h + 3.4, 1.62);
      const dome = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.6, 8), new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.45, metalness: 0.3 }));
      dome.position.set(0, b.h + 6.4, 0);
      g.add(clockTower, clockFace, dome);
    }

    // Textured roof
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: createRoofTileTexture(b.roofColor),
      roughness: 0.76,
    });

    if (b.id === 'st_marys') {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(4.2, 8.5, 4.2), wallMat);
      tower.position.set(-3.2, 9.5, 0);
      tower.castShadow = true;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 6.5, 4), roofMat);
      spire.position.set(-3.2, 16.5, 0);
      spire.rotation.y = Math.PI / 4;
      g.add(tower, spire);
    } else if (
      b.id === 'kettleby_station' ||
      b.id === 'grand_mall' ||
      b.id === 'odeon_cinema' ||
      b.id === 'pennyfields' ||
      b.id === 'swift_parcels' ||
      b.id === 'bus_garage' ||
      b.id === 'kettleby_gym' ||
      b.id === 'east_tech_hub'
    ) {
      if (b.id !== 'kettleby_station' && b.id !== 'grand_mall' && b.id !== 'odeon_cinema') {
        const flatRoof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.5, 0.38, b.d + 0.5), roofMat);
        flatRoof.position.y = b.h + 0.26;
        flatRoof.castShadow = true;
        g.add(flatRoof);
      }
    } else {
      // Sharp Low-Poly British Pitched Gable Roof (clean extruded triangular prism along ridge!)
      const isEastWestRidge = b.facing === 'N' || b.facing === 'S';
      const span = isEastWestRidge ? b.d : b.w;
      const ridgeLen = isEastWestRidge ? b.w : b.d;
      const roofH = Math.min(2.6, Math.max(1.65, span * 0.32));

      const triShape = new THREE.Shape();
      triShape.moveTo(-span / 2 - 0.16, 0);
      triShape.lineTo(span / 2 + 0.16, 0);
      triShape.lineTo(0, roofH);
      triShape.closePath();

      const roofGeo = new THREE.ExtrudeGeometry(triShape, {
        depth: ridgeLen + 0.22,
        bevelEnabled: false,
      });
      roofGeo.translate(0, 0, -(ridgeLen + 0.22) / 2);
      // ExtrudeGeometry's side UVs follow each edge. Lay actual rows of
      // slate parallel to the ridge, keeping a fixed tile size at every address.
      const { position, uv, normal } = roofGeo.attributes;
      for (let i = 0; i < position.count; i++) {
        const u = Math.abs(normal.getZ(i)) > 0.9 ? position.getX(i) : position.getZ(i);
        uv.setXY(i, u / 3.6, position.getY(i) / 2.4);
      }
      roofMat.bumpMap = roofMat.map;
      roofMat.bumpScale = 0.09;
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.y = b.h + 0.08;
      roof.rotation.y = isEastWestRidge ? Math.PI / 2 : 0;
      roof.castShadow = true;
      roof.receiveShadow = true;
      g.add(roof);

      // Crisp Ridge Cap & Dark Gutters along Eaves
      const ridgeMat = new THREE.MeshStandardMaterial({ color: '#333840', roughness: 0.72 });
      const ridgeBeam = new THREE.Mesh(
        new THREE.BoxGeometry(isEastWestRidge ? ridgeLen + 0.24 : 0.26, 0.2, isEastWestRidge ? 0.26 : ridgeLen + 0.24),
        ridgeMat
      );
      ridgeBeam.position.y = b.h + roofH + 0.12;
      g.add(ridgeBeam);

      // Stepped Brick Chimney Stack + Twin Terracotta Pots + TV Aerial
      const chimX = b.w * 0.24;
      const chimZ = -b.d * 0.12;
      const chimney = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 1.65, 0.72),
        new THREE.MeshStandardMaterial({ color: '#8f4733', map: createBrickTexture('#8f4733'), roughness: 0.88 })
      );
      chimney.position.set(chimX, b.h + roofH * 0.72, chimZ);
      chimney.castShadow = true;
      const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 0.84), new THREE.MeshStandardMaterial({ color: '#783c2b', roughness: 0.9 }));
      chimCap.position.set(chimX, b.h + roofH * 0.72 + 0.86, chimZ);
      const potMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.82 });
      [-0.18, 0.18].forEach((px) => {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.42, 8), potMat);
        pot.position.set(chimX + px, b.h + roofH * 0.72 + 1.12, chimZ);
        g.add(pot);
      });
      g.add(chimney, chimCap);

      // Sharp Rooftop Solar Panel Array (on Rosie's Bakery & select British terraces matching screenshot!)
      if (idx % 3 === 1 || b.id === 'rosies_bakery' || b.id === 'forsale_church_26' || b.id === 'forsale_meadows') {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(2.3, 0.08, 1.45),
          new THREE.MeshStandardMaterial({ map: this.solarTex, roughness: 0.18, metalness: 0.65 })
        );
        if (isEastWestRidge) {
          panel.position.set(-b.w * 0.12, b.h + roofH * 0.56, b.d * 0.22);
          panel.rotation.x = Math.atan2(roofH, span / 2);
        } else {
          panel.position.set(b.w * 0.22, b.h + roofH * 0.56, -b.d * 0.12);
          panel.rotation.y = Math.PI / 2;
          panel.rotation.x = Math.atan2(roofH, span / 2);
        }
        g.add(panel);
      }

      // Two pitched snow surfaces, with the chimney and ridge still visible.
      const run = span / 2 + 0.16;
      const slope = Math.atan2(roofH, run);
      const capGeo = new THREE.PlaneGeometry(ridgeLen + 0.18, Math.hypot(roofH, run) - 0.09);
      const snow = new THREE.MeshStandardMaterial({
        color: '#e0e8ee', roughness: 0.94, bumpMap: roofMat.map, bumpScale: 0.038,
      });
      for (const side of [-1, 1]) {
        const cap = new THREE.Mesh(capGeo, snow);
        cap.rotation.order = 'YXZ';
        cap.rotation.x = -Math.PI / 2 + slope;
        cap.rotation.y = (isEastWestRidge ? 0 : Math.PI/2) + (side < 0 ? Math.PI : 0);
        const offset = side * run * 0.5;
        cap.position.set(isEastWestRidge ? 0 : offset, b.h + roofH/2 + 0.115, isEastWestRidge ? offset : 0);
        cap.receiveShadow = true;
        this.snowCapMeshes.push(cap);
        g.add(cap);
        const gutter = new THREE.Mesh(new THREE.CylinderGeometry(0.066,0.066,ridgeLen+0.24,8), ridgeMat);
        gutter.rotation[isEastWestRidge ? 'z' : 'x'] = Math.PI / 2;
        gutter.position.set(isEastWestRidge ? 0 : side*run, b.h+0.06, isEastWestRidge ? side*run : 0);
        g.add(gutter);
      }
    }

    // Front face details: Recessed 4-Pane Sash Windows + Stone Lintels + Flower Boxes + Door + Fascia
    const frontGroup = new THREE.Group();
    if (b.facing === 'N') {
      frontGroup.position.set(0, 0, -b.d / 2 - 0.05);
      frontGroup.rotation.y = Math.PI;
    } else if (b.facing === 'S') {
      frontGroup.position.set(0, 0, b.d / 2 + 0.05);
    } else if (b.facing === 'E') {
      frontGroup.position.set(b.w / 2 + 0.05, 0, 0);
      frontGroup.rotation.y = Math.PI / 2;
    } else {
      frontGroup.position.set(-b.w / 2 - 0.05, 0, 0);
      frontGroup.rotation.y = -Math.PI / 2;
    }

    const faceWidth = b.facing === 'N' || b.facing === 'S' ? b.w : b.d;
    const frameWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
    const stoneTrim = new THREE.MeshStandardMaterial({ color: '#dbd5c8', roughness: 0.85 });

    // Front Door with frame, brass knob & stone step (skipped on Kindlewick Station which has an open walk-through entrance archway!)
    if (b.id === 'kettleby_station') {
      // Crisp stone archway pilasters & wide-open glass entrance sidelights framing the 4.2m station concourse!
      [-2.18, 2.18].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.25, 0.34), stoneTrim);
        pillar.position.set(px, 1.68, 0.04);
        frontGroup.add(pillar);
      });
      const lintelArch = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.26, 0.38), stoneTrim);
      lintelArch.position.set(0, 3.25, 0.05);
      frontGroup.add(lintelArch);
    } else {
      const doorPalette = ['#1f4d36', '#7f1d1d', '#1e3a5f', '#334155', '#3f6212'];
      const doorColor = b.category === 'home' ? '#1f4d36' : b.category === 'neighbour' ? doorPalette[idx % doorPalette.length] : '#1e293b';
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.34, 2.34, 0.1), frameWhite);
      doorFrame.position.set(0, 1.24, 0.01);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.14, 2.18, 0.14), new THREE.MeshStandardMaterial({ color: doorColor, roughness: 0.45 }));
      door.position.set(0, 1.2, 0.03);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.8, roughness: 0.2 }));
      knob.position.set(0.38, 1.12, 0.12);
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.52), stoneTrim);
      step.position.set(0, 0.12, 0.25);
      frontGroup.add(doorFrame, door, knob, step);
    }

    // Crisp 4-Pane Sash Windows with dark blue-slate glass, white mullions, lintels & sills
    const winMat = new THREE.MeshStandardMaterial({
      color: '#849db6',
      map: this.glass,
      emissiveMap: this.glass,
      emissive: idx % 3 === 0 ? '#ffdca5' : '#ffb466',
      emissiveIntensity: 0.08,
      roughness: 0.18,
      metalness: 0.35,
    });
    this.windowMats.push(winMat);
    const boxWoodMat = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.85 });
    const flowerCols = ['#ef4444', '#facc15', '#ec4899', '#a855f7'];

    const addSashWindow = (wx: number, wy: number, ww: number, wh: number, withFlowerBox = false) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.18, wh + 0.18, 0.08), frameWhite);
      f.position.set(wx, wy, 0.01);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, 0.11), winMat);
      pane.position.set(wx, wy, 0.03);
      const barH = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.04, 0.06, 0.13), frameWhite);
      barH.position.set(wx, wy, 0.04);
      const barV = new THREE.Mesh(new THREE.BoxGeometry(0.06, wh + 0.04, 0.13), frameWhite);
      barV.position.set(wx, wy, 0.04);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.28, 0.14, 0.16), stoneTrim);
      lintel.position.set(wx, wy + wh / 2 + 0.11, 0.05);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.28, 0.11, 0.22), stoneTrim);
      sill.position.set(wx, wy - wh / 2 - 0.09, 0.08);
      frontGroup.add(f, pane, barH, barV, lintel, sill);

      if (withFlowerBox) {
        const fbox = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.06, 0.2, 0.24), boxWoodMat);
        fbox.position.set(wx, wy - wh / 2 - 0.02, 0.14);
        frontGroup.add(fbox);
        for (let fi = -1; fi <= 1; fi++) {
          const bloom = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.11, 0),
            new THREE.MeshStandardMaterial({ color: flowerCols[(idx + fi + 4) % flowerCols.length], flatShading: true })
          );
          bloom.position.set(wx + fi * 0.28, wy - wh / 2 + 0.1, 0.16);
          frontGroup.add(bloom);
        }
      }
    };

    const winCount = faceWidth >= 12 ? 5 : faceWidth >= 8.5 ? 4 : faceWidth >= 5.2 ? 2 : 2;
    for (let i = 0; i < winCount; i++) {
      const wx = ((i + 0.5) / winCount - 0.5) * (faceWidth - 1.3);
      // Slim retail frontages need narrower windows to clear the doorway.
      if (faceWidth < 5.2 && faceWidth >= 3.3 && b.category === 'shop') {
        const outer = faceWidth / 2 - 0.22;
        addSashWindow(Math.sign(wx)*(outer+0.80)/2, 1.45, outer-0.86, 1.46);
      }
      const minDoorClearance = b.id === 'kettleby_station' ? 2.8 : 0.9;
      if (Math.abs(wx) > minDoorClearance && !(b.category === 'shop' && faceWidth < 5.2)) {
        addSashWindow(wx, 1.5, Math.min(1.22, faceWidth * 0.24), 1.3, false);
      }
      if (b.h > 4.6 && !(b.id === 'kettleby_station' && Math.abs(wx) < 2.6)) {
        addSashWindow(wx, 3.85, Math.min(1.08, faceWidth * 0.22), 1.18, isBrick && i % 2 === 0);
      }
    }

    // Shop Fascia Signboard (lifted above the open concourse archway on Kindlewick Station)
    if (b.signText) {
      const tex = createSignTexture(b.signText, b.fasciaColor || '#1e3a5f', '#ffffff');
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(faceWidth - 0.4, 7.6), 0.88, 0.16),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 })
      );
      sign.position.set(0, b.id === 'kettleby_station' ? 4.65 : 2.86, 0.09);
      frontGroup.add(sign);
      if (b.id === 'shop_high_street') {
        this.playerShopSignMesh = sign;
      }
    }

    // Striped Awning
    if (b.awningColor || b.id === 'shop_high_street') {
      const awnTex = createAwningTexture(b.awningColor || '#22543d');
      const awn = new THREE.Mesh(
        new THREE.BoxGeometry(faceWidth - 0.5, 0.18, 1.32),
        new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.72 })
      );
      awn.position.set(0, 2.38, 0.62);
      awn.rotation.x = 0.28;
      awn.visible = !!b.awningColor;
      frontGroup.add(awn);
      if (b.id === 'shop_high_street') {
        this.playerShopAwningMesh = awn;
      }
    }

    // Estate agent TO LET / FOR SALE board (stored so it disappears once rented or bought!)
    if (b.category === 'to_let' || b.category === 'for_sale') {
      const signGroup = new THREE.Group();
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), frameWhite);
      post.position.set(faceWidth / 2 - 0.4, 1.1, 0.9);
      const boardTex = createSignTexture(
        b.category === 'for_sale' ? 'FOR SALE' : 'TO LET',
        b.category === 'for_sale' ? '#c81e1e' : '#1d4ed8',
        '#ffffff',
        false,
        128,
        64
      );
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.08), new THREE.MeshStandardMaterial({ map: boardTex }));
      board.position.set(faceWidth / 2 - 0.4, 2.15, 0.9);
      signGroup.add(post, board);
      frontGroup.add(signGroup);
      this.propertySignBoards.set(b.id, signGroup);
    }

    // Low front garden hedges on residential homes
    if (b.category === 'home' || b.category === 'neighbour' || b.hasGarden) {
      const hedgeMat = new THREE.MeshStandardMaterial({ color: '#3b6e32', roughness: 0.9 });
      this.foliageMats.push(hedgeMat);
      [-faceWidth * 0.34, faceWidth * 0.34].forEach((hx) => {
        const hedge = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.62, 0.55), hedgeMat);
        hedge.position.set(hx, 0.35, 0.72);
        frontGroup.add(hedge);
      });
    }

    g.add(frontGroup);
    this.applyCutawayToGroup(g);
    this.outdoorsGroup.add(g);
  }

  private buildRealisticTrainSet(modelId: TrainModelId) {
    const spec = TRAIN_MODELS.find((m) => m.id === modelId) || TRAIN_MODELS[0];
    const set = new THREE.Group();
    const doorPairs: { left: THREE.Mesh; right: THREE.Mesh; baseLeftX: number; baseRightX: number }[] = [];

    const trainBodyMat = new THREE.MeshPhysicalMaterial({ color: spec.bodyColor, roughness: 0.24, metalness: 0.22, clearcoat: 0.65 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: spec.stripeColor, roughness: 0.32 });
    const cabMat = new THREE.MeshStandardMaterial({ color: spec.cabColor, roughness: 0.3 });
    const doorMat = new THREE.MeshStandardMaterial({ color: spec.doorColor, roughness: 0.32 });
    const winMat = new THREE.MeshPhysicalMaterial({ color: '#0b1220', roughness: 0.08, metalness: 0.75, clearcoat: 1.0 });
    const interiorMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fde68a', emissiveIntensity: 0.65 });
    const roofMat = new THREE.MeshStandardMaterial({ color: spec.roofColor, roughness: 0.5 });
    const bogieMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.68 });
    const wheelSteel = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 });
    const lampMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fef08a', emissiveIntensity: 1.8 });
    const tailMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 1.5 });
    const couplerMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.7 });

    const carCount = spec.cars;
    const carLen = 10.2;
    const spacing = 10.65;
    const startOffset = -((carCount - 1) * spacing) / 2;

    for (let i = 0; i < carCount; i++) {
      const car = new THREE.Group();
      car.position.set(startOffset + i * spacing, 0, 0);

      // Lower chassis skirt + Main sculpted body + chamfered roof crown
      const body = new THREE.Mesh(new THREE.BoxGeometry(carLen, 2.38, 2.58), trainBodyMat);
      body.castShadow = true;
      body.receiveShadow = true;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.15, 0.28, 2.26), roofMat);
      roof.position.y = 1.32;
      // Roof HVAC pods + pantograph on InterCity 225
      [-2.4, 2.4].forEach((hx) => {
        const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.22, 1.35), couplerMat);
        hvac.position.set(hx, 1.54, 0);
        car.add(hvac);
      });
      if (modelId === 'intercity_225' && (i === 0 || i === carCount - 1)) {
        const pantoBase = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 1.1), couplerMat);
        pantoBase.position.set(0, 1.56, 0);
        const pantoArm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.08), wheelSteel);
        pantoArm.position.set(0, 1.84, 0);
        pantoArm.rotation.z = 0.25;
        const pantoBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 1.45), wheelSteel);
        pantoBar.position.set(0.15, 2.12, 0);
        car.add(pantoBase, pantoArm, pantoBar);
      }

      // Livery band + dark passenger window strip + warm interior doorway vestibule
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(carLen + 0.04, 0.66, 2.61), stripeMat);
      stripe.position.y = -0.58;
      const wins = new THREE.Mesh(new THREE.BoxGeometry(carLen - 1.3, 0.72, 2.63), winMat);
      wins.position.y = 0.28;

      // Working Sliding Double Doors (2 sets per carriage, left & right sliding leaves revealing glowing interior!)
      [-2.65, 2.65].forEach((dx) => {
        const vestibule = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.76, 2.54), interiorMat);
        vestibule.position.set(dx, -0.22, 0);
        car.add(vestibule);

        const leafL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.78, 2.66), doorMat);
        leafL.position.set(dx - 0.3, -0.22, 0);
        const leafR = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.78, 2.66), doorMat);
        leafR.position.set(dx + 0.3, -0.22, 0);
        const glassL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.65, 2.69), winMat);
        glassL.position.set(0, 0.4, 0);
        leafL.add(glassL);
        const glassR = glassL.clone();
        leafR.add(glassR);
        car.add(leafL, leafR);
        doorPairs.push({ left: leafL, right: leafR, baseLeftX: dx - 0.3, baseRightX: dx + 0.3 });
      });

      // Detailed Twin-Axle Bogies & Steel Wheelsets
      [-3.3, 3.3].forEach((bx) => {
        const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.44, 2.14), bogieMat);
        bogie.position.set(bx, -1.32, 0);
        car.add(bogie);
        [-0.72, 0.72].forEach((wx) => {
          const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 2.28, 12), wheelSteel);
          axle.rotation.x = Math.PI / 2;
          axle.position.set(bx + wx, -1.42, 0);
          car.add(axle);
        });
      });

      // Flexible gangway bellows between carriages
      if (i < carCount - 1) {
        const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.05, 1.85), couplerMat);
        bellows.position.set(carLen / 2 + 0.22, -0.05, 0);
        car.add(bellows);
      }

      // Sculpted Aerodynamic Driving Cab Noses + Dual Headlights + Destination LED
      if (i === 0 || i === carCount - 1) {
        const side = i === 0 ? -1 : 1;
        const endX = side * (carLen / 2 + 0.14);
        const nose = new THREE.Mesh(new THREE.BoxGeometry(modelId === 'intercity_225' ? 0.65 : 0.34, 2.24, 2.48), cabMat);
        nose.position.set(endX + side * (modelId === 'intercity_225' ? 0.16 : 0), -0.06, 0);
        const cabWind = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 2.15), winMat);
        cabWind.position.set(endX + side * (modelId === 'intercity_225' ? 0.48 : 0.18), 0.38, 0);
        cabWind.rotation.z = side * -0.18;
        const destLed = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.24, 1.35),
          new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 1.4 })
        );
        destLed.position.set(endX + side * (modelId === 'intercity_225' ? 0.44 : 0.19), 0.96, 0);
        const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.24), side > 0 ? lampMat : tailMat);
        hlL.position.set(endX + side * (modelId === 'intercity_225' ? 0.48 : 0.2), -0.64, -0.74);
        const hlR = hlL.clone();
        hlR.position.z = 0.74;
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 2.25), couplerMat);
        skirt.position.set(endX + side * 0.16, -1.25, 0);
        car.add(nose, cabWind, destLed, hlL, hlR, skirt);
      }

      car.add(body, roof, stripe, wins);
      set.add(car);
    }
    return { mesh: set, doorPairs };
  }

  private buildStationTracks() {
    // 3-Track Ballast Bed + Stone Viaduct Retaining Walls (Platform 1: z=-47, Track 1: z=-50.2, Platform 2: z=-53.8, Track 2: z=-57.2, Track 3: z=-60.6, Platform 3: z=-63.8)
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(196, 0.18, 22.0), new THREE.MeshStandardMaterial({ color: '#6b6760', roughness: 0.96 }));
    ballast.position.set(16, 0.08, -55.4);
    this.outdoorsGroup.add(ballast);

    const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.22 });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: '#44362c', roughness: 0.92 });
    const trackCenters = [-50.2, -57.2, -60.6];
    trackCenters.forEach((tc) => {
      [-0.78, 0.78].forEach((off) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(196, 0.09, 0.12), railMat);
        rail.position.set(16, 0.25, tc + off);
        this.outdoorsGroup.add(rail);
      });
      for (let x = -78; x <= 108; x += 2.2) {
        const sl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 2.25), sleeperMat);
        sl.position.set(x, 0.18, tc);
        this.outdoorsGroup.add(sl);
      }
    });

    // 3 Detailed Platforms with Yellow Tactile Safety Strips, Platform Number Signs & Dark-Slate Canopies!
    const platMat = new THREE.MeshStandardMaterial({ color: '#8f9399', roughness: 0.82 });
    const yellowEdge = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.55 });
    const canopySteel = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.6 });
    const canopyRoofMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55 });
    const shelterGlass = new THREE.MeshPhysicalMaterial({ color: '#93c5fd', transparent: true, opacity: 0.38, roughness: 0.12 });
    const benchMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.75 });

    const platformsSpec: { num: 1 | 2 | 3; z: number; depth: number; lines: number[]; label: string }[] = [
      { num: 1, z: -47.0, depth: 3.4, lines: [-48.45], label: 'PLATFORM 1 · LOCAL' },
      { num: 2, z: -53.8, depth: 3.8, lines: [-52.1, -55.5], label: 'PLATFORM 2 · EXPRESS' },
      { num: 3, z: -63.8, depth: 3.4, lines: [-62.35], label: 'PLATFORM 3 · VALLEY' },
    ];

    platformsSpec.forEach((p) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(40, 0.88, p.depth), platMat);
      slab.position.set(38, 0.44, p.z);
      slab.receiveShadow = true;
      this.outdoorsGroup.add(slab);

      p.lines.forEach((lz) => {
        const yLine = new THREE.Mesh(new THREE.BoxGeometry(40, 0.03, 0.24), yellowEdge);
        yLine.position.set(38, 0.9, lz);
        this.outdoorsGroup.add(yLine);
      });

      // Sleek Dark-Slate Station Canopy + Support Pillars + Illuminated LED Departures Board
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(30, 0.22, p.depth + 0.2), canopyRoofMat);
      canopy.position.set(36, 4.18, p.z);
      canopy.castShadow = true;
      const canopyLed = new THREE.Mesh(
        new THREE.BoxGeometry(28, 0.06, 0.24),
        new THREE.MeshStandardMaterial({ color: '#fffbeb', emissive: '#fde68a', emissiveIntensity: 1.25 })
      );
      canopyLed.position.set(36, 4.04, p.z);
      this.outdoorsGroup.add(canopy, canopyLed);

      for (let px = 24; px <= 46; px += 7.2) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.3, 8), canopySteel);
        col.position.set(px, 2.52, p.z);
        this.outdoorsGroup.add(col);
      }

      // LED Departure Board + Benches
      const depTex = createSignTexture(p.label, '#0f172a', '#facc15');
      const depBoard = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.66, 0.16), new THREE.MeshStandardMaterial({ map: depTex, emissive: '#1e293b', emissiveIntensity: 0.35 }));
      depBoard.position.set(34, 3.45, p.z + 0.95);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.62), benchMat);
      bench.position.set(30, 1.12, p.z);
      this.outdoorsGroup.add(depBoard, bench);
    });

    // Steel & Glass Overbridge spanning ALL 3 Platforms (z = -47.0 -> -53.8 -> -63.8) + 3 Glowing Lift Towers!
    const liftGlow = new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fde047', emissiveIntensity: 0.85, roughness: 0.2 });
    const bridgeMat = new THREE.MeshStandardMaterial({ color: '#273240', roughness: 0.45, metalness: 0.55 });
    [-47.0, -53.8, -63.8].forEach((lz) => {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.7, 6.6, 2.7), liftGlow);
      shaft.position.set(49, 3.3, lz);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.34, 2.86), bridgeMat);
      frame.position.set(49, 6.65, lz);
      const liftSignTex = createSignTexture('LIFT', '#0f172a', '#facc15', false, 96, 48);
      const liftSign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.1), new THREE.MeshStandardMaterial({ map: liftSignTex }));
      liftSign.position.set(49, 3.15, lz + 1.42);
      this.outdoorsGroup.add(shaft, frame, liftSign);
    });
    const overbridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.55, 20.0), bridgeMat);
    overbridge.position.set(49, 5.85, -55.4);
    overbridge.castShadow = true;
    this.applyCutawayShader(bridgeMat);
    const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.78, 16.5), shelterGlass);
    bridgeGlass.position.set(49, 5.9, -55.4);
    this.outdoorsGroup.add(overbridge, bridgeGlass);

    // Ticket Machine + Coffee Kiosk outside Station Forecourt + Animated Ticket Barrier Gates centered in Station Archway (x = 41..45, z = -41.5)!
    const gatePostMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.35 });
    const gatePaddleMat = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#991b1b', emissiveIntensity: 0.42, roughness: 0.3 });
    const readerMat = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.45 });
    [41.05, 44.95].forEach((gx) => {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.18, 1.1), gatePostMat);
      housing.position.set(gx, 0.78, -41.5);
      const reader = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), readerMat);
      reader.position.set(gx, 1.4, -41.12);
      this.outdoorsGroup.add(housing, reader);
    });
    const gateLeftPivot = new THREE.Group();
    gateLeftPivot.position.set(41.26, 0.96, -41.5);
    const paddleL = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.72, 0.09), gatePaddleMat);
    paddleL.position.x = 0.86;
    gateLeftPivot.add(paddleL);
    const gateRightPivot = new THREE.Group();
    gateRightPivot.position.set(44.74, 0.96, -41.5);
    const paddleR = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.72, 0.09), gatePaddleMat);
    paddleR.position.x = -0.86;
    gateRightPivot.add(paddleR);
    this.stationGateLeft = gateLeftPivot;
    this.stationGateRight = gateRightPivot;
    this.outdoorsGroup.add(gateLeftPivot, gateRightPivot);

    // Smooth platform entry ramp mesh from concourse archway (x=43.0, z=-43.5) smoothly up to Platform 1 top (y=0.88, z=-45.3)
    const platRamp = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.78, 2.0), platMat);
    platRamp.position.set(43.0, 0.48, -44.45);
    platRamp.rotation.x = 0.38;
    this.outdoorsGroup.add(platRamp);

    const tMach = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 0.75), new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.4 }));
    tMach.position.set(34.8, 1.0, -37.2);
    const tScreen = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.45, 0.08), new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#fde047', emissiveIntensity: 1.05 }));
    tScreen.position.set(34.8, 1.35, -36.8);
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.5, 2.6), new THREE.MeshStandardMaterial({ color: '#164e3f', roughness: 0.7 }));
    kiosk.position.set(53.5, 1.35, -39.5);
    const kioskRoof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.25, 3.1), new THREE.MeshStandardMaterial({ color: '#64748b' }));
    kioskRoof.position.set(53.5, 2.68, -39.5);
    this.outdoorsGroup.add(tMach, tScreen, kiosk, kioskRoof);

    // Pulsing yellow platform lift beacon ring on Platform 1
    this.stationBoardBeacon = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.25, 24),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.stationBoardBeacon.rotation.x = -Math.PI / 2;
    this.stationBoardBeacon.position.set(46.2, 0.94, -47.0);
    this.outdoorsGroup.add(this.stationBoardBeacon);

    // Spawn ALL 3 Distinct Realistic Train Models with Real Animated Sliding Doors!
    const trainSchedules: { modelId: TrainModelId; platform: 1 | 2 | 3; trackZ: number; startX: number; dir: 1 | -1; stopX: number }[] = [
      { modelId: 'coastway_170', platform: 1, trackZ: -50.2, startX: 36, dir: 1, stopX: 36 },
      { modelId: 'intercity_225', platform: 2, trackZ: -57.2, startX: -72, dir: 1, stopX: 36 },
      { modelId: 'heritage_dmu', platform: 3, trackZ: -60.6, startX: 88, dir: -1, stopX: 36 },
    ];
    this.platformTrains = [];
    trainSchedules.forEach((ts) => {
      const def = TRAIN_MODELS.find((m) => m.id === ts.modelId)!;
      const built = this.buildRealisticTrainSet(ts.modelId);
      built.mesh.position.set(ts.startX, 1.84, ts.trackZ);
      this.outdoorsGroup.add(built.mesh);
      this.platformTrains.push({
        modelId: ts.modelId,
        name: def.name,
        platform: ts.platform,
        trackZ: ts.trackZ,
        mesh: built.mesh,
        doorPairs: built.doorPairs,
        x: ts.startX,
        dir: ts.dir,
        phase: Math.abs(ts.startX - ts.stopX) < 2 ? 'docked' : 'arriving',
        dockTimer: Math.abs(ts.startX - ts.stopX) < 2 ? 12 : 0,
        doorOpenAmount: Math.abs(ts.startX - ts.stopX) < 2 ? 1 : 0,
        speed: Math.abs(ts.startX - ts.stopX) < 2 ? 0 : 12,
        stopX: ts.stopX,
      });
    });

    // 2 Black Cabs queued at station taxi rank
    const cab1 = buildVehicleMesh('taxi', '#18181b');
    cab1.position.set(28, 0.14, -36);
    cab1.rotation.y = Math.PI / 2;
    const cab2 = buildVehicleMesh('taxi', '#18181b');
    cab2.position.set(33, 0.14, -36);
    cab2.rotation.y = Math.PI / 2;
    this.outdoorsGroup.add(cab1, cab2);
  }

  public getStationLiftNear(px: number, pz: number): { platform: 1 | 2 | 3; dist: number } | null {
    if (this.stateSnapshot.scene !== 'outdoors') return null;
    const lifts: { platform: 1 | 2 | 3; x: number; z: number }[] = [
      { platform: 1, x: 47.4, z: -47.0 },
      { platform: 2, x: 47.4, z: -53.8 },
      { platform: 3, x: 47.4, z: -63.8 },
    ];
    for (const l of lifts) {
      const d = Math.hypot(px - l.x, pz - l.z);
      if (d < 3.4) return { platform: l.platform, dist: d };
    }
    return null;
  }

  public getBoardableTrainNear(px: number, pz: number): { modelId: TrainModelId; name: string; platform: 1 | 2 | 3; doorsOpen: boolean } | null {
    if (this.stateSnapshot.scene !== 'outdoors') return null;
    for (const pt of this.platformTrains) {
      if (pt.phase !== 'docked' || pt.doorOpenAmount < 0.35) continue;
      const platZ = pt.platform === 1 ? -47.0 : pt.platform === 2 ? -53.8 : -63.8;
      if (Math.abs(pz - platZ) < 2.6 && Math.abs(px - pt.x) < 17.5) {
        return { modelId: pt.modelId, name: pt.name, platform: pt.platform, doorsOpen: true };
      }
    }
    return null;
  }

  private buildMountainsAndRiver() {
    // 1. Kindlewick Canal Channel strictly south of Riverside Blvd (z = 59.8..68.2) with segmented stone quay walls & ZERO road overlap!
    const quayStoneMat = new THREE.MeshStandardMaterial({ color: '#7c828a', roughness: 0.88 });
    const quayCopingMat = new THREE.MeshStandardMaterial({ color: '#b4bcc4', roughness: 0.78 });
    const canalBedMat = new THREE.MeshStandardMaterial({ color: '#0d3b52', roughness: 0.96 });

    // Recessed dark canal bed beneath water so ground never shows or flickers through!
    const canalBed = new THREE.Mesh(new THREE.BoxGeometry(320, 0.14, 7.4), canalBedMat);
    canalBed.position.set(0, -0.14, 64.0);
    this.outdoorsGroup.add(canalBed);

    // 4 clean canal quay segments between the 3 stone bridges (x = -28, 0, +28) — zero walls cutting through bridges or roads!
    const canalSpans: [number, number][] = [
      [-155, -30.75],
      [-25.25, -4.45],
      [4.45, 25.25],
      [30.75, 155],
    ];
    canalSpans.forEach(([xStart, xEnd]) => {
      const segW = xEnd - xStart;
      const segCx = (xStart + xEnd) * 0.5;
      // North Quay Wall (z = 59.8..60.6, strictly south of Riverside Blvd!)
      const wallN = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.34, 0.78), quayStoneMat);
      wallN.position.set(segCx, 0.09, 60.2);
      const copeN = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.08, 0.86), quayCopingMat);
      copeN.position.set(segCx, 0.28, 60.2);
      // South Quay Wall (z = 67.4..68.2, strictly north of South River Lane!)
      const wallS = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.34, 0.78), quayStoneMat);
      wallS.position.set(segCx, 0.09, 67.8);
      const copeS = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.08, 0.86), quayCopingMat);
      copeS.position.set(segCx, 0.28, 67.8);
      this.outdoorsGroup.add(wallN, copeN, wallS, copeS);
    });

    const waterMat = new THREE.MeshPhysicalMaterial({
      color: '#22596a',
      normalMap: this.waterNormals,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.14,
      metalness: 0.16,
      clearcoat: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.riverWaterMesh = new THREE.Mesh(new THREE.BoxGeometry(320, 0.12, 6.85), waterMat);
    this.riverWaterMesh.position.set(0, 0.06, 64.0);
    this.riverWaterMesh.receiveShadow = true;
    this.outdoorsGroup.add(this.riverWaterMesh);

    // 2. Precision-Aligned Stone Canal Bridges at x = -28, x = 0 & x = 28 (Flush with roads, zero overlap or z-fighting!)
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.86 });
    const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.86 });
    [
      { bx: -28, width: 5.4 },
      { bx: 0, width: 8.8 },
      { bx: 28, width: 5.4 },
    ].forEach(({ bx, width }) => {
      // Main elevated horizontal span (z = 60.2..67.8, top surface y = 0.78)
      const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.32, 7.65), bridgeDeckMat);
      deck.position.set(bx, 0.62, 64.0);
      deck.castShadow = true;
      deck.receiveShadow = true;
      // Flush North & South sloped approach ramps (z = 58.2..60.2 and 67.8..69.8)
      const rampN = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.22, 2.15), bridgeDeckMat);
      rampN.position.set(bx, 0.39, 59.22);
      rampN.rotation.x = -0.31;
      rampN.receiveShadow = true;
      const rampS = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.22, 2.15), bridgeDeckMat);
      rampS.position.set(bx, 0.39, 68.78);
      rampS.rotation.x = 0.31;
      rampS.receiveShadow = true;

      // Raised stone bridge parapets strictly framing the edges
      const paraL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 11.2), stoneMat);
      paraL.position.set(bx - width / 2 + 0.21, 1.12, 64.0);
      const paraR = paraL.clone();
      paraR.position.x = bx + width / 2 - 0.21;
      // Stone bridge piers cleanly underneath the deck (top y = 0.42 < deck bottom 0.46 -> zero clipping!)
      [-2.8, 2.8].forEach((pz) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 0.56, 0.95), stoneMat);
        pier.position.set(bx, 0.14, 64.0 + pz);
        this.outdoorsGroup.add(pier);
      });
      this.outdoorsGroup.add(deck, rampN, rampS, paraL, paraR);
    });

    // 3. Sculpted 3D Kindlewick Hills & Distant Peaks framing the expanded town valley cleanly
    const hillMat = new THREE.MeshStandardMaterial({ color: '#4d7c43', roughness: 0.92 });
    const peakMat = new THREE.MeshStandardMaterial({ color: '#5c7264', roughness: 0.88 });
    const snowPeakMat = new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.72 });
    this.foliageMats.push(hillMat);

    const peaks: [number, number, number, number, boolean][] = [
      // North mountain range behind railway
      [-98, -90, 28, 26, true],
      [-46, -96, 32, 34, true],
      [8, -98, 36, 38, true],
      [58, -92, 30, 30, true],
      [108, -86, 28, 26, true],
      // South rolling hills beyond South River Estates
      [-82, 114, 28, 20, false],
      [-22, 118, 32, 24, false],
      [42, 116, 28, 22, false],
      [96, 108, 26, 20, false],
      // East & West flank hills framing outer Westbrook & Eastgate Boulevards
      [-142, -24, 28, 22, false],
      [-144, 34, 30, 21, false],
      [144, -18, 28, 24, false],
      [142, 38, 28, 20, false],
    ];
    peaks.forEach(([mx, mz, rad, h, snowCap]) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), snowCap ? peakMat : hillMat);
      m.position.set(mx, h / 2 - 1, mz);
      m.rotation.y = (mx + mz) * 0.1;
      this.outdoorsGroup.add(m);
      if (snowCap) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.34, h * 0.34, 7), snowPeakMat);
        cap.position.set(mx, h * 0.83 - 1, mz);
        cap.rotation.y = m.rotation.y;
        this.outdoorsGroup.add(cap);
      }
    });
  }

  private buildTrafficLightJunction(name: string, jx: number, jz: number) {
    const poleMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.45, metalness: 0.45 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.4 });
    const btnBoxMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.7 });

    const ewReds: THREE.MeshStandardMaterial[] = [];
    const ewAmbers: THREE.MeshStandardMaterial[] = [];
    const ewGreens: THREE.MeshStandardMaterial[] = [];
    const nsReds: THREE.MeshStandardMaterial[] = [];
    const nsAmbers: THREE.MeshStandardMaterial[] = [];
    const nsGreens: THREE.MeshStandardMaterial[] = [];

    const makeLens = (hex: string) =>
      new THREE.MeshStandardMaterial({
        color: '#1f2937',
        emissive: hex,
        emissiveIntensity: 0.05,
        roughness: 0.2,
      });

    const addPole = (px: number, pz: number, rotY: number, axis: 'ew' | 'ns') => {
      const g = new THREE.Group();
      g.position.set(px, 0, pz);
      g.rotation.y = rotY;

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.5, 8), poleMat);
      pole.position.y = 1.75;
      pole.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.18, 0.34), headMat);
      head.position.set(0, 3.35, 0.05);
      const border = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.26, 0.06), whiteMat);
      border.position.set(0, 3.35, -0.09);

      const rMat = makeLens('#ef4444');
      const aMat = makeLens('#f59e0b');
      const gMat = makeLens('#22c55e');
      if (axis === 'ew') {
        ewReds.push(rMat);
        ewAmbers.push(aMat);
        ewGreens.push(gMat);
      } else {
        nsReds.push(rMat);
        nsAmbers.push(aMat);
        nsGreens.push(gMat);
      }

      const lGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12);
      const lRed = new THREE.Mesh(lGeo, rMat);
      lRed.rotation.x = Math.PI / 2;
      lRed.position.set(0, 3.68, 0.22);
      const lAmb = new THREE.Mesh(lGeo, aMat);
      lAmb.rotation.x = Math.PI / 2;
      lAmb.position.set(0, 3.35, 0.22);
      const lGrn = new THREE.Mesh(lGeo, gMat);
      lGrn.rotation.x = Math.PI / 2;
      lGrn.position.set(0, 3.02, 0.22);

      const pedBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.14), btnBoxMat);
      pedBox.position.set(0, 1.15, 0.1);

      g.add(pole, head, border, lRed, lAmb, lGrn, pedBox);
      this.outdoorsGroup.add(g);
      registerCircleCollider(px, pz, 0.28, 'Traffic Signal Pole');
    };

    // 4 Corner Traffic Light Poles facing approaching drivers on all 4 arms
    addPole(jx - 3.9, jz + 3.9, -Math.PI / 2, 'ew'); // Eastbound traffic
    addPole(jx + 3.9, jz - 3.9, Math.PI / 2, 'ew'); // Westbound traffic
    addPole(jx + 3.9, jz + 3.9, 0, 'ns'); // Northbound traffic
    addPole(jx - 3.9, jz - 3.9, Math.PI, 'ns'); // Southbound traffic

    // Solid white stop lines across all 4 approach lanes
    const sLineW = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 3.0), whiteMat);
    sLineW.position.set(jx - 4.4, 0.165, jz + 1.6);
    const sLineE = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 3.0), whiteMat);
    sLineE.position.set(jx + 4.4, 0.165, jz - 1.6);
    const sLineN = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.025, 0.32), whiteMat);
    sLineN.position.set(jx + 1.6, 0.165, jz + 4.4);
    const sLineS = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.025, 0.32), whiteMat);
    sLineS.position.set(jx - 1.6, 0.165, jz - 4.4);
    this.outdoorsGroup.add(sLineW, sLineE, sLineN, sLineS);

    this.trafficSignals.push({ name, x: jx, z: jz, ewReds, ewAmbers, ewGreens, nsReds, nsAmbers, nsGreens });
  }

  private getSignalAspect(axis: 'ew' | 'ns'): 'green' | 'amber' | 'red' | 'red_amber' {
    if (this.stateSnapshot.settings.trafficSignalsEnabled === false) return 'green';
    const t = this.signalCycleTime % 24;
    if (axis === 'ew') {
      if (t < 9.0) return 'green';
      if (t < 11.0) return 'amber';
      if (t < 23.0) return 'red';
      return 'red_amber';
    } else {
      if (t < 12.0) return 'red';
      if (t < 13.0) return 'red_amber';
      if (t < 21.0) return 'green';
      if (t < 23.0) return 'amber';
      return 'red';
    }
  }

  private updateTrafficSignals(dt: number) {
    this.signalCycleTime = (this.signalCycleTime + dt) % 24;
    const ew = this.getSignalAspect('ew');
    const ns = this.getSignalAspect('ns');

    const applyAspect = (
      aspect: 'green' | 'amber' | 'red' | 'red_amber',
      reds: THREE.MeshStandardMaterial[],
      ambers: THREE.MeshStandardMaterial[],
      greens: THREE.MeshStandardMaterial[]
    ) => {
      const rOn = aspect === 'red' || aspect === 'red_amber';
      const aOn = aspect === 'amber' || aspect === 'red_amber';
      const gOn = aspect === 'green';
      reds.forEach((m) => {
        m.emissiveIntensity = rOn ? 2.2 : 0.04;
        m.color.set(rOn ? '#ef4444' : '#261414');
      });
      ambers.forEach((m) => {
        m.emissiveIntensity = aOn ? 2.2 : 0.04;
        m.color.set(aOn ? '#f59e0b' : '#262014');
      });
      greens.forEach((m) => {
        m.emissiveIntensity = gOn ? 2.2 : 0.04;
        m.color.set(gOn ? '#22c55e' : '#122619');
      });
    };

    for (const sig of this.trafficSignals) {
      applyAspect(ew, sig.ewReds, sig.ewAmbers, sig.ewGreens);
      applyAspect(ns, sig.nsReds, sig.nsAmbers, sig.nsGreens);
    }
  }

  public getTrafficSignalAhead(
    px: number,
    pz: number,
    heading: number
  ): { intersectionName: string; color: 'red' | 'amber' | 'green'; dist: number } | null {
    if (this.stateSnapshot.scene !== 'outdoors' || this.stateSnapshot.settings.trafficSignalsEnabled === false) {
      return null;
    }
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const isEW = Math.abs(fx) >= Math.abs(fz);
    let best: { intersectionName: string; color: 'red' | 'amber' | 'green'; dist: number } | null = null;
    for (const sig of this.trafficSignals) {
      const dx = sig.x - px;
      const dz = sig.z - pz;
      const ahead = dx * fx + dz * fz;
      const lateral = Math.abs(dx * -fz + dz * fx);
      if (ahead > 2.2 && ahead < 18 && lateral < 5.5) {
        const aspect = this.getSignalAspect(isEW ? 'ew' : 'ns');
        const color: 'red' | 'amber' | 'green' = aspect === 'green' ? 'green' : aspect === 'red' ? 'red' : 'amber';
        if (!best || ahead < best.dist) {
          best = { intersectionName: sig.name, color, dist: Math.round(ahead) };
        }
      }
    }
    return best;
  }

  public checkRedLightViolation(
    prevX: number,
    prevZ: number,
    nextX: number,
    nextZ: number
  ): { intersectionName: string } | null {
    if (this.stateSnapshot.scene !== 'outdoors' || this.stateSnapshot.settings.trafficSignalsEnabled === false) {
      return null;
    }
    const dx = nextX - prevX;
    const dz = nextZ - prevZ;
    if (Math.hypot(dx, dz) < 0.02) return null;
    const isEW = Math.abs(dx) >= Math.abs(dz);

    for (const sig of this.trafficSignals) {
      if (isEW) {
        if (Math.abs(nextZ - sig.z) > 3.6) continue;
        const aspect = this.getSignalAspect('ew');
        if (aspect !== 'red') continue;
        const stopW = sig.x - 4.4;
        const stopE = sig.x + 4.4;
        if ((dx > 0 && prevX <= stopW && nextX > stopW) || (dx < 0 && prevX >= stopE && nextX < stopE)) {
          return { intersectionName: sig.name };
        }
      } else {
        if (Math.abs(nextX - sig.x) > 3.6) continue;
        const aspect = this.getSignalAspect('ns');
        if (aspect !== 'red') continue;
        const stopN = sig.z - 4.4;
        const stopS = sig.z + 4.4;
        if ((dz > 0 && prevZ <= stopN && nextZ > stopN) || (dz < 0 && prevZ >= stopS && nextZ < stopS)) {
          return { intersectionName: sig.name };
        }
      }
    }
    return null;
  }

  private buildVictoriaPark() {
    // === GRAND TWO-BLOCK VICTORIA PARK: NORTH LAWN (z=5.2..22.8) + SOUTH FESTIVAL GARDENS (z=32.0..51.2) ===
    const lawn = (this.groundMesh.material as THREE.MeshStandardMaterial).map!.clone();
    lawn.repeat.set(1.8, 1.8);
    const parkGrassMat = new THREE.MeshStandardMaterial({ map: lawn, roughness: 0.93 });
    this.parkGrass = parkGrassMat;
    const parkGrassNorth = new THREE.Mesh(new THREE.BoxGeometry(20, 0.14, 18), parkGrassMat);
    parkGrassNorth.position.set(-14, 0.07, 14);
    parkGrassNorth.receiveShadow = true;
    const parkGrassSouth = new THREE.Mesh(new THREE.BoxGeometry(20, 0.14, 19.6), parkGrassMat);
    parkGrassSouth.position.set(-14, 0.07, 41.6);
    parkGrassSouth.receiveShadow = true;
    this.outdoorsGroup.add(parkGrassNorth, parkGrassSouth);

    // Crisp black wrought-iron perimeter fence & trimmed green boxwood hedge with WIDE 3.6m open gateways!
    const ironMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.5, metalness: 0.5 });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: '#39682e', roughness: 0.88, flatShading: true });
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#d6d1c4', roughness: 0.8 });
    this.foliageMats.push(hedgeMat);

    const addFenceRun = (x1: number, z1: number, x2: number, z2: number) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const ang = Math.atan2(x2 - x1, z2 - z1);
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), ironMat);
      railTop.position.set(cx, 0.92, cz);
      railTop.rotation.y = ang;
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, len), hedgeMat);
      hedge.position.set(cx, 0.34, cz);
      hedge.rotation.y = ang;
      hedge.castShadow = hedge.receiveShadow = true;
      this.outdoorsGroup.add(railTop, hedge);
      const posts = Math.max(2, Math.floor(len / 1.4));
      for (let i = 0; i <= posts; i++) {
        const f = i / posts;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.96, 0.07), ironMat);
        post.position.set(x1 + (x2 - x1) * f, 0.52, z1 + (z2 - z1) * f);
        this.outdoorsGroup.add(post);
      }
    };
    const addGatePillars = (x1: number, z1: number, x2: number, z2: number) => {
      [[x1, z1], [x2, z2]].forEach(([px, pz]) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.35, 0.44), pillarMat);
        col.position.set(px, 0.72, pz);
        col.castShadow = true;
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), pillarMat);
        cap.position.set(px, 1.48, pz);
        this.outdoorsGroup.add(col, cap);
      });
    };

    // North Park Perimeter (WIDE 3.6m open gates at N/S/W/E!)
    addFenceRun(-23.8, 5.2, -15.8, 5.2);
    addFenceRun(-12.2, 5.2, -4.2, 5.2);
    addGatePillars(-15.8, 5.2, -12.2, 5.2);

    addFenceRun(-23.8, 22.8, -15.8, 22.8);
    addFenceRun(-12.2, 22.8, -4.2, 22.8);
    addGatePillars(-15.8, 22.8, -12.2, 22.8);

    addFenceRun(-23.8, 5.2, -23.8, 12.2);
    addFenceRun(-23.8, 15.8, -23.8, 22.8);
    addGatePillars(-23.8, 12.2, -23.8, 15.8);

    addFenceRun(-4.2, 5.2, -4.2, 12.2);
    addFenceRun(-4.2, 15.8, -4.2, 22.8);
    addGatePillars(-4.2, 12.2, -4.2, 15.8);

    // South Gardens Perimeter (WIDE 3.6m open gates at N/S/W/E!)
    addFenceRun(-23.8, 32.0, -15.8, 32.0);
    addFenceRun(-12.2, 32.0, -4.2, 32.0);
    addGatePillars(-15.8, 32.0, -12.2, 32.0);

    addFenceRun(-23.8, 51.2, -15.8, 51.2);
    addFenceRun(-12.2, 51.2, -4.2, 51.2);
    addGatePillars(-15.8, 51.2, -12.2, 51.2);

    addFenceRun(-23.8, 32.0, -23.8, 39.8);
    addFenceRun(-23.8, 43.4, -23.8, 51.2);
    addGatePillars(-23.8, 39.8, -23.8, 43.4);

    addFenceRun(-4.2, 32.0, -4.2, 39.8);
    addFenceRun(-4.2, 43.4, -4.2, 51.2);
    addGatePillars(-4.2, 39.8, -4.2, 43.4);

    // Street name signs at park corners
    const addStreetSign = (label: string, sx: number, sz: number, rotY: number) => {
      const tex = createSignTexture(label, '#f8fafc', '#18181b', false, 192, 48);
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.42, 0.08), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }));
      board.position.set(sx, 0.88, sz);
      board.rotation.y = rotY;
      const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.08), ironMat);
      leg1.position.set(sx, 0.45, sz);
      this.outdoorsGroup.add(board, leg1);
    };
    addStreetSign('HIGH STREET', -10.4, 4.7, 0);
    addStreetSign('MARKET STREET', -3.7, 19.6, Math.PI / 2);
    addStreetSign('VICTORIA GARDENS', -10.4, 31.4, 0);

    // Sandy gravel cross paths meeting at clean circular stone plazas (North & South Parks)
    const pathMat = new THREE.MeshStandardMaterial({ color: '#d4c9ad', roughness: 0.92 });
    const pH = new THREE.Mesh(new THREE.BoxGeometry(19.8, 0.16, 2.5), pathMat);
    pH.position.set(-14, 0.085, 14);
    const pV = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 17.8), pathMat);
    pV.position.set(-14, 0.085, 14);
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.17, 24), pathMat);
    plaza.position.set(-14, 0.088, 14);

    const spH = new THREE.Mesh(new THREE.BoxGeometry(19.8, 0.16, 2.5), pathMat);
    spH.position.set(-14, 0.085, 41.6);
    const spV = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 19.4), pathMat);
    spV.position.set(-14, 0.085, 41.6);
    const sPlaza = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.17, 28), pathMat);
    sPlaza.position.set(-14, 0.088, 41.6);
    for (const path of [pH, pV, plaza, spH, spV, sPlaza]) path.receiveShadow = true;
    this.outdoorsGroup.add(pH, pV, plaza, spH, spV, sPlaza);

    // Central War Memorial / Monument ringed by vibrant low-poly flowers (North Park Center -14, 14 — zero tree overlap!)
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#cfc9bc', roughness: 0.82 });
    const ringSoil = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.0, 0.22, 20), new THREE.MeshStandardMaterial({ color: '#5c3c24', roughness: 0.95 }));
    ringSoil.position.set(-14, 0.16, 14);
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.28, 1.9), stoneMat);
    step1.position.set(-14, 0.34, 14);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.28, 1.35), stoneMat);
    step2.position.set(-14, 0.6, 14);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.85, 0.82), stoneMat);
    pillar.position.set(-14, 1.62, 14);
    pillar.castShadow = true;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.22), stoneMat);
    cross.position.set(-14, 2.8, 14);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.7, 0.22), stoneMat);
    crossV.position.set(-14, 2.83, 14);
    this.outdoorsGroup.add(ringSoil, step1, step2, pillar, cross, crossV);

    const flowerPalette = ['#ef4444', '#facc15', '#a855f7', '#fb923c', '#ec4899'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const fl = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.18, 0),
        new THREE.MeshStandardMaterial({ color: flowerPalette[i % flowerPalette.length], flatShading: true })
      );
      fl.position.set(-14 + Math.cos(a) * 1.6, 0.33, 14 + Math.sin(a) * 1.6);
      this.outdoorsGroup.add(fl);
    }

    // Rectangular hedged flowerbeds cleanly positioned away from stalls & paths
    const soilMat = new THREE.MeshStandardMaterial({ color: '#5c3c24', roughness: 0.95 });
    [[-18.2, 11.1], [-9.8, 11.1], [-9.8, 16.8]].forEach(([fx, fz]) => {
      const border = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.34, 1.25), hedgeMat);
      border.position.set(fx, 0.24, fz);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.38, 0.85), soilMat);
      bed.position.set(fx, 0.25, fz);
      this.outdoorsGroup.add(border, bed);
      for (let c = -2; c <= 2; c++) {
        const fl = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.17, 0),
          new THREE.MeshStandardMaterial({ color: flowerPalette[Math.abs(c + Math.round(fx)) % flowerPalette.length], flatShading: true })
        );
        fl.position.set(fx + c * 0.38, 0.48, fz + (c % 2 === 0 ? 0.14 : -0.14));
        this.outdoorsGroup.add(fl);
      }
    });

    // CRYSTAL-CLEAR, ZERO-GLITCH Reflective Duck Pond in SW quadrant (hollow stone coping rim so water NEVER z-fights or disappears!)
    const pondX = -19.2;
    const pondZ = 18.8;
    // Recessed dark-teal basin bed strictly BELOW water surface (top at y = 0.17)
    const pondBasin = new THREE.Mesh(
      new THREE.CylinderGeometry(3.02, 3.02, 0.06, 32),
      new THREE.MeshStandardMaterial({ color: '#0e4a63', roughness: 0.9 })
    );
    pondBasin.position.set(pondX, 0.14, pondZ);
    // Hollow stone coping ring around perimeter ONLY (zero solid center disc poking through the water!)
    const pondRim = new THREE.Mesh(
      new THREE.TorusGeometry(3.12, 0.19, 10, 36),
      new THREE.MeshStandardMaterial({ color: '#a8a29e', roughness: 0.88 })
    );
    pondRim.rotation.x = Math.PI / 2;
    pondRim.position.set(pondX, 0.25, pondZ);
    // Vibrant reflective blue water disc cleanly elevated at y = 0.25 with polygonOffset (100% glitch-free!)
    const pond = new THREE.Mesh(
      new THREE.CylinderGeometry(3.04, 3.04, 0.08, 36),
      new THREE.MeshPhysicalMaterial({
        color: '#1f8ec4',
        emissive: '#07405c',
        emissiveIntensity: 0.25,
        roughness: 0.08,
        metalness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    pond.position.set(pondX, 0.25, pondZ);
    this.parkPondMesh = pond;
    const miniIsland = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.0, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: '#568d41', roughness: 0.9 })
    );
    miniIsland.position.set(pondX - 0.45, 0.31, pondZ - 0.25);
    this.outdoorsGroup.add(pondBasin, pondRim, pond, miniIsland);
    registerCircleCollider(-14, 14, 2.05, 'Victoria Park War Memorial');
    registerCircleCollider(pondX, pondZ, 3.3, 'Victoria Park Duck Pond');

    // Shoreline reeds & cattails around pond rim
    const reedMat = new THREE.MeshStandardMaterial({ color: '#3f6212', roughness: 0.85 });
    for (let r = 0; r < 10; r++) {
      const ang = r * 0.62;
      const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.72, 5), reedMat);
      reed.position.set(pondX + Math.cos(ang) * 2.94, 0.52, pondZ + Math.sin(ang) * 2.94);
      this.outdoorsGroup.add(reed);
    }

    const padMat = new THREE.MeshStandardMaterial({ color: '#228b22', roughness: 0.7 });
    [[pondX + 1.4, pondZ - 0.75], [pondX + 0.85, pondZ + 1.35], [pondX - 1.5, pondZ + 1.05]].forEach(([lx, lz]) => {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 10), padMat);
      pad.position.set(lx, 0.31, lz);
      this.outdoorsGroup.add(pad);
    });

    // Detailed 3D Mallard & White Pond Ducks floating cleanly above the water surface
    for (let i = 0; i < 5; i++) {
      const duck = new THREE.Group();
      const isMallard = i % 2 === 0;
      const bodyMat = new THREE.MeshStandardMaterial({ color: isMallard ? '#78716c' : '#f8fafc', roughness: 0.7 });
      const headMat = new THREE.MeshStandardMaterial({ color: isMallard ? '#14532d' : '#f8fafc', roughness: 0.5 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bodyMat);
      body.scale.set(0.85, 0.68, 1.25);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), bodyMat);
      tail.rotation.x = -1.1;
      tail.position.set(0, 0.1, -0.28);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.18, 8), headMat);
      neck.position.set(0, 0.16, 0.2);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), headMat);
      head.position.set(0, 0.26, 0.24);
      const beak = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.14), new THREE.MeshStandardMaterial({ color: '#f59e0b' }));
      beak.position.set(0, 0.24, 0.35);
      duck.add(body, tail, neck, head, beak);
      duck.position.set(pondX + Math.cos(i * 1.25) * 1.85, 0.33, pondZ + Math.sin(i * 1.25) * 1.85);
      this.ducksGroup.add(duck);
    }
    this.outdoorsGroup.add(this.ducksGroup);

    // 4 Interactive Striped Market Stalls (North Terrace) + Illuminated "Kindlewick Christmas Lights" Bandstand (South Gardens)!
    buildParkMarketStallsAndStage(this.outdoorsGroup, (coatColor, hairColor) =>
      buildCharacterMesh({
        name: 'Vendor',
        pronouns: 'they/them',
        skinColor: '#e6b89c',
        height: 'Average',
        hairColor,
        hairStyle: 'Short',
        facialHair: 'None',
        glasses: 'None',
        topStyle: 'Coat',
        topColor: coatColor,
        topPattern: 'Plain',
        bottomColor: '#1f2937',
        shoeColor: '#111827',
        hatStyle: 'Beanie',
        hatColor: coatColor,
      })
    );

    // South Gardens Off-Lead Dog Agility Hoops in SE Lawn (x = -9.5..-7.2, z = 46.8)
    const hoopMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45 });
    [-10.2, -7.8].forEach((hx) => {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 18), hoopMat);
      hoop.position.set(hx, 0.72, 46.8);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.35), pillarMat);
      base.position.set(hx, 0.14, 46.8);
      this.outdoorsGroup.add(hoop, base);
    });

    // Park benches across BOTH North Park & South Gardens (interactive physical seating!)
    const woodMat = new THREE.MeshStandardMaterial({ color: '#7c4e2e', roughness: 0.8 });
    [
      [-18.2, 12.45],
      [-9.8, 12.45],
      [-9.8, 18.45],
      [-17.8, 40.0],
      [-10.2, 40.0],
    ].forEach(([bx, bz]) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.62), woodMat);
      seat.position.set(bx, 0.52, bz);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.44, 0.12), woodMat);
      back.position.set(bx, 0.82, bz - 0.26);
      this.outdoorsGroup.add(seat, back);
    });

    // Winter Snowman with red scarf & blue beanie cleanly placed in SE sunlit lawn (zero overlap!)
    const snowMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.75 });
    const smBase = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 12), snowMat);
    smBase.position.set(-6.8, 0.56, 19.6);
    const smMid = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), snowMat);
    smMid.position.set(-6.8, 1.24, 19.6);
    const smHead = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), snowMat);
    smHead.position.set(-6.8, 1.78, 19.6);
    const scarf = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.34, 0.12, 12), new THREE.MeshStandardMaterial({ color: '#dc2626' }));
    scarf.position.set(-6.8, 1.54, 19.6);
    const beanie = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.26, 12), new THREE.MeshStandardMaterial({ color: '#1d4ed8' }));
    beanie.position.set(-6.8, 2.06, 19.6);
    const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 6), new THREE.MeshStandardMaterial({ color: '#f97316' }));
    carrot.rotation.x = Math.PI / 2;
    carrot.position.set(-6.8, 1.78, 19.94);
    this.xmasGroup.add(smBase, smMid, smHead, scarf, beanie, carrot);
  }

  private buildCityPigeons() {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.75 });
    const neckMat = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.45 });
    const wingMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 });
    const spots: [number, number][] = [
      [-15, 16], [-12, 14.5], [-18, 13], [-6, 17],
      [-24, 3.8], [4, 4.2], [18, -4.4], [-34, 15],
      [34, -33], [42, -32], [10, 24], [-40, 24],
      [62, 18], [0, 52],
    ];
    this.pigeons = [];
    spots.forEach(([px, pz], idx) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.26), bodyMat);
      body.position.y = 0.14;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), neckMat);
      head.position.set(0, 0.24, 0.13);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.18), wingMat);
      wingL.position.set(-0.14, 0.17, 0);
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.18), wingMat);
      wingR.position.set(0.14, 0.17, 0);
      g.add(body, head, wingL, wingR);
      g.position.set(px, 0.14, pz);
      g.rotation.y = idx * 1.1;
      this.pigeonsGroup.add(g);
      this.pigeons.push({
        group: g,
        wingL,
        wingR,
        homeX: px,
        homeZ: pz,
        x: px,
        y: 0.14,
        z: pz,
        vx: 0,
        vy: 0,
        vz: 0,
        state: 'pecking',
        timer: 2 + (idx % 4),
        phase: idx * 0.9,
      });
    });
  }

  private buildTownFoliageAndFestive() {
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c3f28', roughness: 0.9, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#458038', roughness: 0.82, flatShading: true });
    const pineMat = new THREE.MeshStandardMaterial({ color: '#2b5e2e', roughness: 0.82, flatShading: true });
    this.foliageMats.push(leafMat);

    const treeSpots: [number, number][] = [
      // Victoria Park North & South Gardens outer lawn corners ONLY (100% clear of stalls, pond, paths & stage!)
      [-22.4, 10.6], [-5.6, 10.6], [-5.8, 21.4],
      [-22.2, 33.8], [-5.8, 33.8], [-22.2, 49.4], [-5.8, 49.4],
      // Town, expanded Westbrook, Eastgate & South River boulevards trees
      [-44, 10], [-44, 22], [-44, -20],
      [-10, -21], [12, -21], [46, 16], [56, 22], [10, 34],
      [-52, 6], [62, -18], [58, 6],
      [-94, -4], [-94, 18], [-94, 50],
      [94, -4], [94, 20], [94, 50],
      [-48, 76], [-26, 76], [28, 76], [58, 76],
    ];
    treeSpots.forEach(([tx, tz]) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.0, 6), trunkMat);
      trunk.position.set(tx, 1.0, tz);
      trunk.castShadow = true;
      this.outdoorsGroup.add(trunk);
      registerCircleCollider(tx, tz, 0.55, 'Kindlewick Tree');

    });
    this.outdoorsGroup.add(growCanopies(treeSpots, leafMat, pineMat));

    // Grand Illuminated Christmas Tree on the dedicated Victoria Park South Gardens Central Festival Plaza (-14, 41.6)!
    const treeCone1 = new THREE.Mesh(new THREE.ConeGeometry(3.0, 5.2, 10), new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.8 }));
    treeCone1.position.set(-14.0, 3.0, 41.6);
    const treeCone2 = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.2, 10), new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.8 }));
    treeCone2.position.set(-14.0, 5.6, 41.6);
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65),
      new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#facc15', emissiveIntensity: 1.4 })
    );
    star.position.set(-14.0, 8.1, 41.6);
    this.xmasGroup.add(treeCone1, treeCone2, star);

    const baubleColors = ['#ef4444', '#facc15', '#38bdf8', '#f472b6'];
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 4;
      const y = 1.6 + i * 0.36;
      const r = Math.max(0.5, 2.75 - i * 0.14);
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 8, 8),
        new THREE.MeshStandardMaterial({ color: baubleColors[i % 4], emissive: baubleColors[i % 4], emissiveIntensity: 0.9 })
      );
      b.position.set(-14.0 + Math.cos(ang) * r, y, 41.6 + Math.sin(ang) * r);
      this.xmasGroup.add(b);
    }

    for (let x = -22; x <= 34; x += 7) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#fbbf24', emissiveIntensity: 1.4 })
      );
      bulb.position.set(x, 5.8, 0);
      this.xmasGroup.add(bulb);
    }

    this.xmasGroup.visible = false;
    this.outdoorsGroup.add(this.xmasGroup);

    // Summer Ice Cream Cart cleanly placed on SE lawn (zero overlap with benches or flowerbeds!)
    const icCart = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 1.1), new THREE.MeshStandardMaterial({ color: '#f472b6' }));
    icCart.position.set(-6.8, 0.65, 17.2);
    const icUmbrella = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.6, 8), new THREE.MeshStandardMaterial({ color: '#fef08a' }));
    icUmbrella.position.set(-6.8, 2.2, 17.2);
    this.summerGroup.add(icCart, icUmbrella);
    this.summerGroup.visible = false;
    this.outdoorsGroup.add(this.summerGroup);

    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.14, 8, 14), new THREE.MeshStandardMaterial({ color: '#dc2626' }));
    wreath.position.set(-14.0, 1.1, 12.2);
    const pumpkin = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshStandardMaterial({ color: '#ea580c' }));
    pumpkin.position.set(-32.2, 0.35, 12.5);
    this.autumnGroup.add(wreath, pumpkin);
    this.autumnGroup.visible = false;
    this.outdoorsGroup.add(this.autumnGroup);

    const daffMat = new THREE.MeshStandardMaterial({ color: '#facc15' });
    [[-12, 8], [-16, 10], [-19, 14]].forEach(([dx, dz]) => {
      const tuft = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 1.0), daffMat);
      tuft.position.set(dx, 0.25, dz);
      this.springGroup.add(tuft);
    });
    this.springGroup.visible = false;
    this.outdoorsGroup.add(this.springGroup);
  }

  private buildBillboard(key: string, x: number, z: number, rotY: number) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const legMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.4 });
    const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.2, 6), legMat);
    l1.position.set(-2.0, 2.1, 0);
    const l2 = l1.clone();
    l2.position.x = 2.0;
    const tex = createSignTexture('VISIT KINDLEWICK MARKET', '#1e3a5f', '#fef08a');
    const board = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 0.22), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }));
    board.position.set(0, 4.2, 0);
    g.add(l1, l2, board);
    this.billboardSigns[key] = board;
    this.outdoorsGroup.add(g);
  }

  private buildAmbientTrafficAndWalkers() {
    const trafficSpecs: {
      kind: 'bus' | 'car' | 'taxi' | 'van' | 'police';
      color: string;
      modelId?: string;
      lane: 'high' | 'kettle' | 'station' | 'mill' | 'west_ring' | 'east_ring' | 'church' | 'riverside';
      pos: number;
      speed: number;
      dir: number;
      driverName: string;
      carName: string;
    }[] = [
      { kind: 'bus', color: '#c81e1e', lane: 'high', pos: -52, speed: 5.4, dir: 1, driverName: 'Keith (Kindlewick Bus)', carName: 'Route 12 Double-Decker' },
      { kind: 'car', color: '#2d6a4f', modelId: 'brannigan_moorland', lane: 'high', pos: 44, speed: 6.4, dir: -1, driverName: 'Diane Brooks', carName: 'Brannigan Moorland 4x4' },
      { kind: 'taxi', color: '#18181b', lane: 'station', pos: -12, speed: 5.8, dir: 1, driverName: 'Baz (Kindlewick Cabs)', carName: 'Black Cab TX4' },
      { kind: 'van', color: '#ea580c', lane: 'mill', pos: -26, speed: 5.7, dir: 1, driverName: 'Marek (Swift Parcels)', carName: 'Swift Delivery Van' },
      { kind: 'car', color: '#b91c1c', modelId: 'albion_wren', lane: 'church', pos: 20, speed: 6.0, dir: -1, driverName: 'Hannah Evans', carName: 'Albion Wren Hatchback' },
      { kind: 'car', color: '#475569', modelId: 'cotswold_estate', lane: 'riverside', pos: -35, speed: 6.1, dir: 1, driverName: 'Arthur Pendelton', carName: 'Cotswold Touring Estate' },
      { kind: 'police', color: '#f8fafc', lane: 'high', pos: -8, speed: 6.6, dir: -1, driverName: 'PC Lewis (Kindlewick Police)', carName: 'Kindlewick Police Patrol' },
      { kind: 'police', color: '#f8fafc', lane: 'east_ring', pos: 8, speed: 6.2, dir: -1, driverName: 'Sgt. Khan (Night Patrol)', carName: 'Kindlewick Police Response' },
    ];
    trafficSpecs.forEach((ts) => {
      const mesh = buildVehicleMesh(ts.kind, ts.color, ts.modelId);
      this.trafficGroup.add(mesh);
      this.trafficCars.push({
        mesh,
        lane: ts.lane,
        pos: ts.pos,
        maxSpeed: ts.speed,
        curSpeed: ts.speed,
        dir: ts.dir,
        driverName: ts.driverName,
        carName: ts.carName,
        stoppedForPlayer: false,
      });
    });

    // Spawn all 10 named Kindlewick street citizens walking strictly on wide, unobstructed pavements & park paths!
    const routes: { axis: 'x' | 'z'; fixed: number; min: number; max: number; start: number; dir: number }[] = [
      { axis: 'x', fixed: -4.75, min: -64, max: 62, start: -16, dir: 1 },
      { axis: 'x', fixed: 4.55, min: -64, max: 62, start: 18, dir: -1 },
      { axis: 'x', fixed: -4.75, min: -64, max: 62, start: 34, dir: -1 },
      { axis: 'x', fixed: 4.55, min: -64, max: 62, start: -42, dir: 1 },
      { axis: 'z', fixed: -32.1, min: -20, max: 50, start: 12, dir: 1 },
      { axis: 'z', fixed: -32.1, min: -20, max: 50, start: -8, dir: -1 },
      { axis: 'z', fixed: 32.1, min: -22, max: 50, start: -14, dir: 1 },
      { axis: 'z', fixed: -14.0, min: 7, max: 49, start: 18, dir: 1 }, // Walks through Victoria Park North & South Gardens gates!
      { axis: 'x', fixed: 31.45, min: -62, max: 60, start: 8, dir: 1 },
      { axis: 'x', fixed: -22.5, min: -62, max: 60, start: -10, dir: -1 },
    ];
    STREET_NPC_ROSTER.forEach((profile, i) => {
      const rt = routes[i % routes.length];
      const npc = buildCharacterMesh({
        name: profile.name,
        pronouns: 'they/them',
        skinColor: profile.skinColor,
        height: i % 3 === 0 ? 'Taller' : i % 3 === 1 ? 'Shorter' : 'Average',
        hairColor: profile.hairColor,
        hairStyle: ['Side parting', 'Short', 'Bob', 'Curly', 'Bun'][i % 5],
        facialHair: i % 4 === 0 ? 'Stubble' : 'None',
        glasses: i % 5 === 0 ? 'Round' : 'None',
        topStyle: i % 2 === 0 ? 'Coat' : 'Jumper',
        topColor: profile.coatColor,
        topPattern: 'Plain',
        bottomColor: profile.trouserColor,
        shoeColor: '#27272a',
        hatStyle: 'None',
        hatColor: '#1f2937',
      });
      const initX = rt.axis === 'x' ? rt.start : rt.fixed;
      const initZ = rt.axis === 'x' ? rt.fixed : rt.start;
      const safeInit = resolveWorldCollision(initX, initZ, 0.52, [], null);
      npc.position.set(safeInit.x, 0.14, safeInit.z);
      this.pedestriansGroup.add(npc);
      this.walkers.push({
        mesh: npc,
        profile,
        axis: rt.axis,
        fixed: rt.fixed,
        min: rt.min,
        max: rt.max,
        pos: rt.start,
        x: safeInit.x,
        z: safeInit.z,
        dir: rt.dir,
        speed: 1.6 + (i % 3) * 0.25,
        walkPhase: i * 1.1,
        stuckTimer: 0,
        sidestepDir: 0,
        sidestepTimer: 0,
      });
    });
  }

  public getNearestStreetNpc(px: number, pz: number): { profile: StreetNpcProfile; dist: number; x: number; z: number } | null {
    if (!this.stateSnapshot.settings.showPeople || this.stateSnapshot.scene !== 'outdoors') return null;
    let best: { profile: StreetNpcProfile; dist: number; x: number; z: number } | null = null;
    for (const w of this.walkers) {
      const wx = w.mesh.position.x;
      const wz = w.mesh.position.z;
      const d = Math.hypot(px - wx, pz - wz);
      if (d < 3.6 && (!best || d < best.dist)) {
        best = { profile: w.profile, dist: d, x: wx, z: wz };
      }
    }
    return best;
  }

  public checkTrafficCollision(px: number, pz: number): { driverName: string; carName: string; speed: number } | null {
    if (this.stateSnapshot.scene !== 'outdoors') return null;
    for (const tc of this.trafficCars) {
      const cx = tc.mesh.position.x;
      const cz = tc.mesh.position.z;
      const d = Math.hypot(px - cx, pz - cz);
      if (d < 2.55) {
        return { driverName: tc.driverName, carName: tc.carName, speed: tc.curSpeed };
      }
    }
    return null;
  }

  public resolveDynamicVehiclesCollision(
    px: number,
    pz: number,
    radius: number,
    ignoreActiveCab = false
  ): {
    x: number;
    z: number;
    hit: boolean;
    movingHit: boolean;
    driverName?: string;
    carName?: string;
    speed: number;
  } {
    if (this.stateSnapshot.scene !== 'outdoors') {
      return { x: px, z: pz, hit: false, movingHit: false, speed: 0 };
    }
    let x = px;
    let z = pz;
    let hit = false;
    let movingHit = false;
    let driverName: string | undefined;
    let carName: string | undefined;
    let hitSpeed = 0;

    for (const tc of this.trafficCars) {
      const cx = tc.mesh.position.x;
      const cz = tc.mesh.position.z;
      const isBus = tc.carName.toLowerCase().includes('bus');
      const halfW = isBus ? 1.3 : 1.08;
      const halfD = isBus ? 3.2 : 1.92;
      const res = resolveOrientedRect(x, z, radius, cx, cz, tc.mesh.rotation.y, halfW, halfD);
      if (res.collided) {
        x = res.x;
        z = res.z;
        hit = true;
        if (tc.curSpeed > 1.8) {
          movingHit = true;
          driverName = tc.driverName;
          carName = tc.carName;
          hitSpeed = tc.curSpeed;
        }
      }
    }

    // Solid collision against active Kettle Cab when player is outside the cab
    if (!ignoreActiveCab && this.taxiMesh && this.taxiMesh.visible) {
      const res = resolveOrientedRect(
        x,
        z,
        radius,
        this.taxiMesh.position.x,
        this.taxiMesh.position.z,
        this.taxiMesh.rotation.y,
        1.08,
        1.92
      );
      if (res.collided) {
        x = res.x;
        z = res.z;
        hit = true;
      }
    }

    return { x, z, hit, movingHit, driverName, carName, speed: hitSpeed };
  }

  private buildTrainWorld() {
    this.trainGroup.visible = false;

    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 130),
      new THREE.MeshStandardMaterial({ color: '#5c8a47', roughness: 0.92 })
    );
    grass.rotation.x = -Math.PI / 2;
    this.trainGroup.add(grass);

    const ballast = new THREE.Mesh(new THREE.BoxGeometry(200, 0.16, 4.8), new THREE.MeshStandardMaterial({ color: '#6b6760' }));
    ballast.position.y = 0.08;
    const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.75, roughness: 0.28 });
    [-0.9, 0.9].forEach((z) => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(200, 0.1, 0.12), railMat);
      r.position.set(0, 0.22, z);
      this.trainGroup.add(r);
    });
    this.trainGroup.add(ballast);

    const treeMat = new THREE.MeshStandardMaterial({ color: '#3b7036', roughness: 0.85 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c3f28' });
    const sheepMat = new THREE.MeshStandardMaterial({ color: '#f8fafc' });
    const cowMat = new THREE.MeshStandardMaterial({ color: '#292524' });
    const bridgeBrick = new THREE.MeshStandardMaterial({ color: '#8f4734', roughness: 0.9 });
    const hutColors = ['#ef4444', '#3b82f6', '#eab308', '#10b981'];

    for (let i = -8; i <= 24; i++) {
      const x = i * 14;
      [-10, 10].forEach((zSide) => {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6), trunkMat);
        t.position.set(x + 3, 1.1, zSide);
        const c = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), treeMat);
        c.position.set(x + 3, 3.2, zSide);
        this.trainWorldOffsetGroup.add(t, c);
      });

      // Sheep & Cows in fields
      if (i % 2 === 0) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 0.55), sheepMat);
        sh.position.set(x - 2, 0.35, -16);
        const cow = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.85, 0.72), cowMat);
        cow.position.set(x + 4, 0.45, -18);
        this.trainWorldOffsetGroup.add(sh, cow);
      }

      // 3-aspect glowing rail signal posts
      if (i % 4 === 0) {
        const sigPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.2, 6), new THREE.MeshStandardMaterial({ color: '#334155' }));
        sigPost.position.set(x + 6, 2.1, 3.3);
        const sigHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 0.3), new THREE.MeshStandardMaterial({ color: '#0f172a' }));
        sigHead.position.set(x + 6, 3.9, 3.3);
        const sigLamp = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 8, 8),
          new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.5 })
        );
        sigLamp.position.set(x + 5.75, 4.05, 3.3);
        this.trainWorldOffsetGroup.add(sigPost, sigHead, sigLamp);
      }

      // Brick arched footbridge every 8 segments
      if (i % 8 === 0 && i !== 0) {
        const pL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 5.2, 2.2), bridgeBrick);
        pL.position.set(x, 2.6, -5.8);
        const pR = pL.clone();
        pR.position.z = 5.8;
        const span = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 13.8), bridgeBrick);
        span.position.set(x, 5.1, 0);
        this.trainWorldOffsetGroup.add(pL, pR, span);
      }

      if (i % 3 === 0) {
        const hut = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.2), new THREE.MeshStandardMaterial({ color: hutColors[Math.abs(i) % 4] }));
        hut.position.set(x, 1.1, 15);
        this.trainWorldOffsetGroup.add(hut);
      }

      if (i % 5 === 0) {
        const plat = new THREE.Mesh(new THREE.BoxGeometry(12, 0.9, 3.2), new THREE.MeshStandardMaterial({ color: '#94a3b8' }));
        plat.position.set(x, 0.45, -4.1);
        this.trainWorldOffsetGroup.add(plat);
      }
    }
    this.trainGroup.add(this.trainWorldOffsetGroup);

    this.lastTrainCabModel = 'coastway_170';
    this.trainUnitMesh = this.buildRealisticTrainSet('coastway_170').mesh;
    this.trainGroup.add(this.trainUnitMesh);
  }

  private buildDetailedFurnitureMesh(itemId: string, customColor?: string): THREE.Group {
    return buildTexturedFurnitureMesh(itemId, customColor);
  }

  private rebuildInteriorScene(state: GameState) {
    while (this.interiorGroup.children.length > 0) {
      this.interiorGroup.remove(this.interiorGroup.children[0]);
    }

    const mode = state.scene;
    const isViewing = mode === 'home' && !!state.viewingPropertyId;
    const activePropId = isViewing ? state.viewingPropertyId : state.currentHomeId;
    const activeFloor: 0 | 1 = state.currentFloor === 1 ? 1 : 0;

    // 0. GRAND KINDLEWICK CASINO INTERIOR
    if (mode === 'casino') {
      buildCasinoInteriorScene(this.interiorGroup, (coatColor, hairColor) =>
        buildCharacterMesh({
          name: 'Patron',
          pronouns: 'they/them',
          skinColor: '#e6b89c',
          height: 'Average',
          hairColor,
          hairStyle: 'Short',
          facialHair: 'None',
          glasses: 'None',
          topStyle: 'Jacket',
          topColor: coatColor,
          topPattern: 'Plain',
          bottomColor: '#111827',
          shoeColor: '#111827',
          hatStyle: 'None',
          hatColor: '#111827',
        })
      );
      this.interiorGroup.add(this.playerRoot);
      return;
    }

    // 1. TRUE MULTI-ROOM & MULTI-STOREY HOME INTERIORS (including Hopkins property viewings)
    if (mode === 'home') {
      const layout = buildInteriorLayout('home', activePropId, activeFloor);
      const roomW = layout.maxX - layout.minX;
      const roomD = layout.maxZ - layout.minZ;
      const wallH = 3.35;

      const wallMat = new THREE.MeshStandardMaterial({ color: isViewing ? '#dfd2bc' : state.wallPaint || '#e4dccb', roughness: 0.86 });
      const innerWallMat = new THREE.MeshStandardMaterial({ color: isViewing ? '#d8cab2' : state.wallPaint || '#ddd4c3', roughness: 0.86 });
      const trimMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.72 });
      const brickLipMat = new THREE.MeshStandardMaterial({ color: '#8f4733', roughness: 0.88 });
      const frameWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
      const woodFloorMat = new THREE.MeshStandardMaterial({ color: '#b0804d', roughness: 0.72 });
      const checkerTex = createCheckerTexture('#ede6d6', '#d8ceba', 8);
      const checkerMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: checkerTex, roughness: 0.65 });
      const bathTileTex = createCheckerTexture('#e2e8f0', '#cbd5e1', 6);
      const bathTileMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: bathTileTex, roughness: 0.45 });
      const grassMat = new THREE.MeshStandardMaterial({ color: '#588c43', roughness: 0.94 });

      // Sub-slab dark plinth under entire floorplan
      const basePlinth = new THREE.Mesh(
        new THREE.BoxGeometry(roomW + 0.6, 0.28, roomD + 0.6),
        new THREE.MeshStandardMaterial({ color: '#3b2d22', roughness: 0.9 })
      );
      basePlinth.position.set(0, -0.18, 0);
      this.interiorGroup.add(basePlinth);

      // Distinct room floor zones (wood hallway, carpet lounge/bedrooms, checkered kitchen, bath tiles, garden grass!)
      layout.rooms.forEach((rm) => {
        const rw = rm.maxX - rm.minX;
        const rd = rm.maxZ - rm.minZ;
        const rcx = (rm.minX + rm.maxX) * 0.5;
        const rcz = (rm.minZ + rm.maxZ) * 0.5;
        let mat: THREE.Material = woodFloorMat;
        if (rm.floorType === 'tile_checker') mat = checkerMat;
        else if (rm.floorType === 'tile_bath') mat = bathTileMat;
        else if (rm.floorType === 'grass') mat = grassMat;
        else if (rm.floorType === 'carpet') {
          const carpetHex = rm.color ? `#${rm.color.toString(16).padStart(6, '0')}` : state.floorStyle === 'floor_oak' ? '#b0804d' : '#a8a29e';
          mat = new THREE.MeshStandardMaterial({ color: carpetHex, roughness: 0.92 });
        }
        const slab = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.12, rd), mat);
        slab.position.set(rcx, -0.04, rcz);
        slab.receiveShadow = true;
        this.interiorGroup.add(slab);

        // Subtle plank grooves in wood hallway
        if (rm.floorType === 'wood') {
          const lineMat = new THREE.MeshStandardMaterial({ color: '#8f6237', roughness: 0.85 });
          for (let px = rm.minX + 0.45; px < rm.maxX - 0.2; px += 0.45) {
            const groove = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, rd - 0.1), lineMat);
            groove.position.set(px, 0.025, rcz);
            this.interiorGroup.add(groove);
          }
        }
      });

      // Outer perimeter cutaway walls (tall back & left walls, low brick cutaway front & right walls so camera sees right in!)
      const backWallY = wallH * 0.5;
      if (!layout.hasGarden) {
        const backW = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.45, wallH, 0.3), wallMat);
        backW.position.set(0, backWallY, layout.minZ - 0.12);
        backW.receiveShadow = true;
        this.interiorGroup.add(backW);
      } else {
        // Private fenced back garden (walkable straight out the kitchen/patio door!)
        const fenceMat = new THREE.MeshStandardMaterial({ color: '#7c5333', roughness: 0.88 });
        const gMinZ = layout.walkMinZ - 0.35;
        const gLen = layout.minZ - gMinZ;
        const backFence = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.4, 1.55, 0.18), fenceMat);
        backFence.position.set(0, 0.78, gMinZ);
        const leftFence = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.55, gLen), fenceMat);
        leftFence.position.set(layout.minX - 0.08, 0.78, (layout.minZ + gMinZ) * 0.5);
        const rightFence = leftFence.clone();
        rightFence.position.x = layout.maxX + 0.08;
        this.interiorGroup.add(backFence, leftFence, rightFence);

        // Garden stepping stones & flower border
        const stoneMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.85 });
        for (let s = 0; s < 4; s++) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.05, 0.75), stoneMat);
          st.position.set(2.8, 0.04, layout.minZ - 0.9 - s * 1.1);
          this.interiorGroup.add(st);
        }
        const fCols = ['#ef4444', '#facc15', '#ec4899', '#a855f7'];
        for (let i = 0; i < 8; i++) {
          const fl = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.22, 0),
            new THREE.MeshStandardMaterial({ color: fCols[i % fCols.length], flatShading: true })
          );
          fl.position.set(layout.minX + 0.9 + i * 1.35, 0.22, gMinZ + 0.55);
          this.interiorGroup.add(fl);
        }
        if (layout.hasPool) {
          const poolRim = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 3.0), stoneMat);
          poolRim.position.set(-2.4, 0.06, layout.minZ - 2.7);
          const poolWater = new THREE.Mesh(
            new THREE.BoxGeometry(4.6, 0.16, 2.4),
            new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.25, roughness: 0.12, clearcoat: 1 })
          );
          poolWater.position.set(-2.4, 0.08, layout.minZ - 2.7);
          this.interiorGroup.add(poolRim, poolWater);
        }
      }

      const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.3, wallH, roomD + 0.45), wallMat);
      leftW.position.set(layout.minX - 0.12, backWallY, 0);
      leftW.receiveShadow = true;
      const frontLip = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.45, 0.62, 0.28), brickLipMat);
      frontLip.position.set(0, 0.31, layout.maxZ + 0.12);
      const rightLip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, roomD + 0.45), brickLipMat);
      rightLip.position.set(layout.maxX + 0.12, 0.31, 0);
      this.interiorGroup.add(leftW, frontLip, rightLip);

      // Upstairs balcony deck & glass balustrade
      if (layout.hasBalcony && layout.floor === 1) {
        const railMat = new THREE.MeshPhysicalMaterial({ color: '#93c5fd', transparent: true, opacity: 0.42, roughness: 0.12 });
        const railF = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.95, 0.09), railMat);
        railF.position.set(0, 0.48, layout.maxZ + 2.55);
        const railL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.95, 2.6), railMat);
        railL.position.set(-3.16, 0.48, layout.maxZ + 1.3);
        const railR = railL.clone();
        railR.position.x = 3.16;
        this.interiorGroup.add(railF, railL, railR);
      }

      // Render every doorway-split interior partition wall with crisp white doorframe trim & lintel headers!
      layout.walls.forEach((seg) => {
        const boxes = splitWallIntoBoxes(seg);
        const h = seg.height ?? 2.75;
        boxes.forEach((b) => {
          const wMesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.d), innerWallMat);
          wMesh.position.set(b.cx, h * 0.5, b.cz);
          wMesh.castShadow = true;
          wMesh.receiveShadow = true;
          this.interiorGroup.add(wMesh);
        });
        // Add doorframe lintel above doorway openings
        if (seg.doorway) {
          const dx = seg.x2 - seg.x1;
          const dz = seg.z2 - seg.z1;
          const len = Math.hypot(dx, dz);
          const frac = seg.doorway.offset / Math.max(0.01, len);
          const dcx = seg.x1 + dx * frac;
          const dcz = seg.z1 + dz * frac;
          const isHoriz = Math.abs(dx) >= Math.abs(dz);
          const lintelH = Math.max(0.45, h - 2.15);
          const lintel = new THREE.Mesh(
            new THREE.BoxGeometry(isHoriz ? seg.doorway.width + 0.14 : (seg.thickness ?? 0.22) + 0.04, lintelH, isHoriz ? (seg.thickness ?? 0.22) + 0.04 : seg.doorway.width + 0.14),
            innerWallMat
          );
          lintel.position.set(dcx, 2.15 + lintelH * 0.5, dcz);
          const topTrim = new THREE.Mesh(
            new THREE.BoxGeometry(isHoriz ? seg.doorway.width + 0.16 : 0.28, 0.08, isHoriz ? 0.28 : seg.doorway.width + 0.16),
            frameWhite
          );
          topTrim.position.set(dcx, 2.15, dcz);
          this.interiorGroup.add(lintel, topTrim);
        }
      });

      // Bright back-wall windows (every home has a back-wall window at x = -2.6 so the electric meter sits neatly beside it!)
      const winGlassMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde68a', emissiveIntensity: 0.65, roughness: 0.15 });
      const addInteriorWindow = (wx: number, wz: number) => {
        const frm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 0.12), frameWhite);
        frm.position.set(wx, 1.95, wz);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, 0.15), winGlassMat);
        pane.position.set(wx, 1.95, wz);
        const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.18, 0.18), frameWhite);
        mullV.position.set(wx, 1.95, wz);
        this.interiorGroup.add(frm, pane, mullV);
      };
      addInteriorWindow(-2.6, layout.minZ + 0.04);
      if (!layout.hasGarden) {
        addInteriorWindow(3.2, layout.minZ + 0.04);
      }

      // Reset live indoor fireplace & shower animation handles before rebuilding
      this.homeFireplaceFlames = [];
      this.homeFireplaceSparks = [];
      this.homeFireplaceLight = null;
      this.homeFireplaceEmberMat = null;
      this.homeShowerSprayGroup = null;

      // Ground-floor built-in architectural fixtures
      if (layout.floor === 0) {
        // Front doormat (+ unread letters on doormat!)
        const doormat = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.82), new THREE.MeshStandardMaterial({ color: '#7c4e2e', roughness: 0.95 }));
        doormat.position.set(layout.spawnX, 0.04, layout.maxZ - 0.55);
        this.interiorGroup.add(doormat);

        if (!isViewing && state.postLetters.some((l) => !l.read)) {
          const env = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.28), new THREE.MeshStandardMaterial({ color: '#ffffff' }));
          env.position.set(layout.spawnX + 0.22, 0.09, layout.maxZ - 0.55);
          this.interiorGroup.add(env);
        }

        // Electric Key Meter cleanly mounted BESIDE THE WINDOW (x = -1.15, z = layout.minZ + 0.16) in EVERY apartment!
        const meterBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.52, 0.72, 0.22),
          new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45 })
        );
        meterBox.position.set(-1.15, 1.68, layout.minZ + 0.16);
        const meterScreen = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.16, 0.04),
          new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2 })
        );
        meterScreen.position.set(-1.15, 1.80, layout.minZ + 0.27);
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.09, 0.04),
          new THREE.MeshStandardMaterial({
            color: state.electricMeter > 0 || state.hasDirectDebitElectric ? '#22c55e' : '#ef4444',
            emissive: state.electricMeter > 0 || state.hasDirectDebitElectric ? '#22c55e' : '#ef4444',
            emissiveIntensity: 1.25,
          })
        );
        led.position.set(-1.15, 1.80, layout.minZ + 0.29);
        const keySlot = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.06, 0.04),
          new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35 })
        );
        keySlot.position.set(-1.15, 1.54, layout.minZ + 0.27);
        this.interiorGroup.add(meterBox, meterScreen, led, keySlot);

        // Functional Living Room Fireplace with Solid Mantelpiece, Logs, Animated 3D Flames & Warm PointLight!
        const chimneyBreast = new THREE.Mesh(new THREE.BoxGeometry(0.6, wallH, 2.1), wallMat);
        chimneyBreast.position.set(layout.minX + 0.3, backWallY, 1.4);
        const mantel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 1.92), trimMat);
        mantel.position.set(layout.minX + 0.62, 1.38, 1.4);
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.32, 0.22), trimMat);
        legL.position.set(layout.minX + 0.6, 0.66, 0.6);
        const legR = legL.clone();
        legR.position.z = 2.2;
        const hearth = new THREE.Mesh(
          new THREE.BoxGeometry(0.3, 0.9, 1.18),
          new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78 })
        );
        hearth.position.set(layout.minX + 0.56, 0.48, 1.4);
        const hearthStone = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.09, 2.02), frameWhite);
        hearthStone.position.set(layout.minX + 0.72, 0.06, 1.4);

        // Split Oak Logs + Ember Bed inside Hearth
        const logMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.95 });
        const emberMat = new THREE.MeshStandardMaterial({
          color: '#7c2d12',
          emissive: '#f97316',
          emissiveIntensity: state.fireplaceOn ? 1.8 : 0.0,
          roughness: 0.85,
        });
        this.homeFireplaceEmberMat = emberMat;
        const emberBed = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.86), emberMat);
        emberBed.position.set(layout.minX + 0.72, 0.15, 1.4);
        const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.74, 7), logMat);
        log1.rotation.x = Math.PI / 2 + 0.15;
        log1.position.set(layout.minX + 0.73, 0.23, 1.4);
        const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.62, 7), logMat);
        log2.rotation.x = Math.PI / 2 - 0.24;
        log2.position.set(layout.minX + 0.76, 0.27, 1.42);
        this.interiorGroup.add(chimneyBreast, mantel, legL, legR, hearth, hearthStone, emberBed, log1, log2);

        // 5 Multi-Layered Animated 3D Flames (outer orange + inner golden-yellow tongues) + 4 Rising Sparks
        const flameSpecs: [number, number, number, string][] = [
          [0.0, 0.18, 0.58, '#ea580c'],
          [-0.22, 0.14, 0.44, '#f97316'],
          [0.22, 0.14, 0.46, '#f97316'],
          [-0.08, 0.11, 0.36, '#facc15'],
          [0.10, 0.10, 0.34, '#fef08a'],
        ];
        flameSpecs.forEach(([zOff, r, fh, col]) => {
          const fMesh = new THREE.Mesh(
            new THREE.ConeGeometry(r, fh, 6),
            new THREE.MeshBasicMaterial({ color: col })
          );
          fMesh.position.set(layout.minX + 0.74, 0.26 + fh * 0.45, 1.4 + zOff);
          fMesh.visible = !!state.fireplaceOn;
          this.interiorGroup.add(fMesh);
          this.homeFireplaceFlames.push(fMesh);
        });
        for (let si = 0; si < 4; si++) {
          const sp = new THREE.Mesh(
            new THREE.BoxGeometry(0.04, 0.04, 0.04),
            new THREE.MeshBasicMaterial({ color: si % 2 === 0 ? '#fde047' : '#fb923c' })
          );
          sp.position.set(layout.minX + 0.76, 0.45 + si * 0.12, 1.2 + si * 0.14);
          sp.visible = !!state.fireplaceOn;
          this.interiorGroup.add(sp);
          this.homeFireplaceSparks.push(sp);
        }
        const fpLight = new THREE.PointLight('#ff8428', state.fireplaceOn ? 14 : 0, 11, 1.6);
        fpLight.position.set(layout.minX + 1.25, 0.72, 1.4);
        this.interiorGroup.add(fpLight);
        this.homeFireplaceLight = fpLight;

        // Fitted British Kitchen (Navy Cabinets, Oak Worktop, Sink, Washing Machine, Hob Stove, Fridge & Upper Cupboards)
        const kRoom = layout.rooms.find((r) => r.id.includes('kitchen'));
        if (kRoom) {
          const navyMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.55 });
          const oakTopMat = new THREE.MeshStandardMaterial({ color: '#b4834c', roughness: 0.62 });
          const kz = kRoom.minZ + 0.58;
          const kxCenter = (kRoom.minX + kRoom.maxX) * 0.5;
          const kSpan = Math.min(4.0, kRoom.maxX - kRoom.minX - 1.5);
          const cabBase = new THREE.Mesh(new THREE.BoxGeometry(kSpan, 0.88, 0.82), navyMat);
          cabBase.position.set(kxCenter - 0.45, 0.44, kz);
          const worktop = new THREE.Mesh(new THREE.BoxGeometry(kSpan + 0.08, 0.08, 0.88), oakTopMat);
          worktop.position.set(kxCenter - 0.45, 0.91, kz);
          const sink = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.52), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.75, roughness: 0.22 }));
          sink.position.set(kxCenter - 0.45, 0.95, kz);
          const washer = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.84), frameWhite);
          washer.position.set(kxCenter - kSpan * 0.5 - 0.1, 0.41, kz + 0.02);
          const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 14), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.2, metalness: 0.5 }));
          drum.rotation.x = Math.PI / 2;
          drum.position.set(kxCenter - kSpan * 0.5 - 0.1, 0.44, kz + 0.44);
          const hob = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.05, 0.64), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.25 }));
          hob.position.set(kxCenter + kSpan * 0.28 - 0.3, 0.95, kz);
          const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.05, 0.84), new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.25, metalness: 0.15 }));
          fridge.position.set(kRoom.maxX - 0.62, 1.02, kz);
          const upperCab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.44), navyMat);
          upperCab.position.set(kxCenter - kSpan * 0.35, 2.08, kRoom.minZ + 0.28);
          this.interiorGroup.add(cabBase, worktop, sink, washer, drum, hob, fridge, upperCab);
        }

        // Functional Tiled Shower Cubicle (chrome riser + showerhead + live water spray!) + Detailed Ceramic Commode!
        const bRoom = layout.rooms.find((r) => r.id.includes('bath') || r.id === 'wc' || r.floorType === 'tile_bath');
        if (bRoom) {
          const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.82, roughness: 0.2 });
          const bx = bRoom.minX + 0.76;
          const bz = bRoom.minZ + 0.76;
          const tray = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 1.1), frameWhite);
          tray.position.set(bx, 0.08, bz);
          const glass = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 2.0, 0.06),
            new THREE.MeshPhysicalMaterial({ color: '#bae6fd', transparent: true, opacity: 0.42, roughness: 0.1 })
          );
          glass.position.set(bx, 1.08, bz + 0.54);
          const riserPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.85, 8), chromeMat);
          riserPipe.position.set(bx, 1.1, bz - 0.44);
          const showerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.38, 8), chromeMat);
          showerArm.rotation.x = Math.PI / 2;
          showerArm.position.set(bx, 2.0, bz - 0.25);
          const showerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 0.07, 12), chromeMat);
          showerHead.position.set(bx, 1.96, bz - 0.06);

          // Live animated falling water droplets inside shower cubicle when showering!
          const sprayGrp = new THREE.Group();
          sprayGrp.position.set(bx, 0.15, bz - 0.06);
          const dropMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.85 });
          for (let di = 0; di < 14; di++) {
            const drop = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.22, 0.025), dropMat);
            const ang = (di / 14) * Math.PI * 2;
            const rad = (di % 3) * 0.09;
            drop.position.set(Math.cos(ang) * rad, (di / 14) * 1.72, Math.sin(ang) * rad);
            sprayGrp.add(drop);
          }
          sprayGrp.visible = !!state.showerActive;
          this.homeShowerSprayGroup = sprayGrp;

          // Detailed Ceramic Commode (Pedestal, Bowl, Dark Basin, White Seat Ring, Cistern & Chrome Flush Button!)
          const tx = bRoom.maxX - 0.68;
          const tz = bRoom.minZ + 0.72;
          const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.34, 12), frameWhite);
          pedestal.position.set(tx, 0.18, tz);
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.18, 14), frameWhite);
          bowl.position.set(tx, 0.38, tz + 0.03);
          const basin = new THREE.Mesh(
            new THREE.CylinderGeometry(0.16, 0.12, 0.04, 12),
            new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.18 })
          );
          basin.position.set(tx, 0.46, tz + 0.03);
          const seatRing = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.042, 8, 16), frameWhite);
          seatRing.rotation.x = Math.PI / 2;
          seatRing.position.set(tx, 0.48, tz + 0.03);
          const cistern = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.22), frameWhite);
          cistern.position.set(tx, 0.68, tz - 0.26);
          const flushBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), chromeMat);
          flushBtn.position.set(tx, 0.98, tz - 0.26);
          this.interiorGroup.add(
            tray, glass, riserPipe, showerArm, showerHead, sprayGrp,
            pedestal, bowl, basin, seatRing, cistern, flushBtn
          );
        }
      } else {
        // Upstairs Family Bathroom fixtures (Freestanding bath + shower + detailed ceramic commode!)
        const bRoom = layout.rooms.find((r) => r.id === 'family_bath' || r.floorType === 'tile_bath');
        if (bRoom) {
          const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.82, roughness: 0.2 });
          const tub = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.58, 0.84), frameWhite);
          tub.position.set(bRoom.maxX - 1.15, 0.3, bRoom.maxZ - 0.85);
          const water = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.66), new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.15 }));
          water.position.set(bRoom.maxX - 1.15, 0.56, bRoom.maxZ - 0.85);

          const tx = bRoom.minX + 0.68;
          const tz = bRoom.minZ + 0.72;
          const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.34, 12), frameWhite);
          pedestal.position.set(tx, 0.18, tz);
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.18, 14), frameWhite);
          bowl.position.set(tx, 0.38, tz + 0.03);
          const seatRing = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.042, 8, 16), frameWhite);
          seatRing.rotation.x = Math.PI / 2;
          seatRing.position.set(tx, 0.48, tz + 0.03);
          const cistern = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.22), frameWhite);
          cistern.position.set(tx, 0.68, tz - 0.26);
          const flushBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), chromeMat);
          flushBtn.position.set(tx, 0.98, tz - 0.26);
          this.interiorGroup.add(tub, water, pedestal, bowl, seatRing, cistern, flushBtn);
        }
      }

      // 3D Wooden Staircase with Handrail for 2-Storey Homes (walk onto stairs or tap Floor Toggle!)
      if (layout.stairsRect) {
        const sr = layout.stairsRect;
        const scx = (sr.minX + sr.maxX) * 0.5;
        const stepsCount = 8;
        const stepDepth = (sr.maxZ - sr.minZ) / stepsCount;
        const stairWood = new THREE.MeshStandardMaterial({ color: '#8f5d38', roughness: 0.72 });
        const stairCarpet = new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.9 });
        for (let s = 0; s < stepsCount; s++) {
          const stepH = layout.floor === 0 ? 0.24 + s * 0.24 : 0.24 + (stepsCount - 1 - s) * 0.12;
          const zPos = sr.maxZ - (s + 0.5) * stepDepth;
          const step = new THREE.Mesh(new THREE.BoxGeometry(1.45, stepH, stepDepth + 0.02), stairWood);
          step.position.set(scx, stepH * 0.5, zPos);
          const runner = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, stepDepth + 0.03), stairCarpet);
          runner.position.set(scx, stepH + 0.015, zPos);
          this.interiorGroup.add(step, runner);
        }
        // Subtle glowing stair direction marker
        const stairTagTex = createSignTexture(layout.floor === 0 ? '▲ UPSTAIRS' : '▼ DOWNSTAIRS', '#14532d', '#fef08a', false, 160, 44);
        const stairSign = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.32, 0.06), new THREE.MeshStandardMaterial({ map: stairTagTex, roughness: 0.4 }));
        stairSign.position.set(scx, 0.2, sr.maxZ + 0.28);
        stairSign.rotation.x = -Math.PI / 3;
        this.interiorGroup.add(stairSign);
      }

      // Estate Agent NPC when viewing a property from Hopkins Lettings!
      if (isViewing) {
        const agent = buildCharacterMesh({
          name: 'Claire (Hopkins Lettings)',
          pronouns: 'she/her',
          skinColor: '#f2c7a0',
          height: 'Average',
          hairColor: '#d97706',
          hairStyle: 'Bob',
          facialHair: 'None',
          glasses: 'Round',
          topStyle: 'Jacket',
          topColor: '#1e3a5f',
          topPattern: 'Plain',
          bottomColor: '#1e3a5f',
          shoeColor: '#111827',
          hatStyle: 'None',
          hatColor: '#111827',
        });
        agent.position.set(-3.4, 0, 1.4);
        agent.rotation.y = Math.PI / 2;
        this.interiorGroup.add(agent);
      } else {
        // Starter mattress only on ground floor of studio if player owns no bed yet
        const hasProperBed = state.furniturePlaced.some((f) => f.itemId === 'pine_bed' || f.itemId === 'king_canopy_bed' || f.itemId === 'double_bed');
        if (!hasProperBed && layout.floor === 0) {
          const bx = layout.tier === 'studio' ? -3.1 : -3.8;
          const bz = layout.tier === 'studio' ? -2.2 : -2.6;
          const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 2.1), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.9 }));
          mattress.position.set(bx, 0.18, bz);
          const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.25, 1.5), new THREE.MeshStandardMaterial({ color: '#3b6d8c', roughness: 0.9 }));
          duvet.position.set(bx, 0.26, bz + 0.3);
          const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.45), new THREE.MeshStandardMaterial({ color: '#ffffff' }));
          pillow.position.set(bx, 0.4, bz - 0.7);
          this.interiorGroup.add(mattress, duvet, pillow);
        }

        // Player's placed furniture for the active floor (ground floor = 0, upstairs = 1)
        state.furniturePlaced
          .filter((f) => f.zone === 'home' && (f.floor ?? 0) === layout.floor)
          .forEach((pf) => {
            const mesh = this.buildDetailedFurnitureMesh(pf.itemId, pf.customColor);
            mesh.position.set(pf.x, 0, pf.z);
            mesh.rotation.y = (pf.rotation * Math.PI) / 2;
            this.interiorGroup.add(mesh);

            if (this.decoratingMode && this.selectedFurnitureUid === pf.uid) {
              const selRing = new THREE.Mesh(
                new THREE.RingGeometry(0.92, 1.18, 28),
                new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide })
              );
              selRing.rotation.x = -Math.PI / 2;
              selRing.position.set(pf.x, 0.06, pf.z);
              const selHalo = new THREE.Mesh(
                new THREE.CircleGeometry(0.92, 24),
                new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.28, side: THREE.DoubleSide })
              );
              selHalo.rotation.x = -Math.PI / 2;
              selHalo.position.set(pf.x, 0.05, pf.z);
              this.interiorGroup.add(selRing, selHalo);
            }
          });

        // Pets on ground floor
        if (layout.floor === 0) {
          state.pets.forEach((pet, idx) => {
            const isPlaypen = pet.enclosure !== 'Starter cage';
            const pen = new THREE.Mesh(
              new THREE.BoxGeometry(isPlaypen ? 1.8 : 1.0, 0.55, isPlaypen ? 1.4 : 0.75),
              new THREE.MeshStandardMaterial({ color: '#8f653e', roughness: 0.8 })
            );
            pen.position.set(-2.5 + idx * 2.2, 0.28, 2.2);
            const petMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshStandardMaterial({ color: pet.color }));
            petMesh.position.set(-2.5 + idx * 2.2, 0.65, 2.2);
            this.interiorGroup.add(pen, petMesh);
          });
        }

        if (this.decoratingMode) {
          const grid = new THREE.GridHelper(Math.max(roomW, roomD), Math.round(Math.max(roomW, roomD)), '#facc15', '#ffffff');
          grid.position.y = 0.04;
          this.interiorGroup.add(grid);
        }
      }

      this.interiorGroup.add(this.playerRoot);
      return;
    }

    // 2. NON-HOME INTERIORS (Player-Run Bubble Tea / Pizzeria Shop, Crew Room, Tully's, Café Rosa, Red Lion, etc.)
    const dims = getInteriorRoomDimensions(mode, state.currentHomeId);
    const roomW = mode === 'shop' ? 13 : dims.roomW;
    const roomD = mode === 'shop' ? 11 : dims.roomD;

    const isPlayerPizzeria = mode === 'shop' && state.business?.trade === 'pizzeria';
    const isPlayerBubbleTea = mode === 'shop' && state.business?.trade === 'bubble_tea';

    let floorTex: THREE.CanvasTexture | null = null;
    let floorColor = '#c8c3b8';
    if (mode === 'shop') {
      floorTex = isPlayerPizzeria
        ? createCheckerTexture('#c26745', '#a95134', 8)
        : isPlayerBubbleTea
        ? createCheckerTexture('#e6f4f1', '#cceae4', 8)
        : createCheckerTexture('#f5f1e8', '#e5ded0', 8);
    } else if (mode === 'cafe_rosa') {
      floorTex = createCheckerTexture('#efe9dc', '#c9332b', 8);
    } else if (mode === 'crew_room') {
      floorTex = createCheckerTexture('#94a3b8', '#7d8a9c', 10);
    } else if (mode === 'red_lion') {
      floorColor = '#6b3e26';
    } else if (mode === 'tullys') {
      floorColor = '#d1d5db';
    }

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(roomW, 0.3, roomD),
      new THREE.MeshStandardMaterial({ color: floorTex ? '#ffffff' : floorColor, map: floorTex, roughness: 0.75 })
    );
    floor.position.y = -0.15;
    floor.receiveShadow = true;
    this.interiorGroup.add(floor);

    const wallColor =
      mode === 'shop'
        ? isPlayerPizzeria
          ? '#f3e5d0'
          : isPlayerBubbleTea
          ? '#d8f3ec'
          : state.business?.shopfront.paintColor || '#e7e2d8'
        : mode === 'crew_room'
        ? '#cbd5e1'
        : mode === 'red_lion'
        ? '#5c2d23'
        : mode === 'cafe_rosa'
        ? '#f5ead6'
        : '#e7e2d8';
    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.4, 3.6, 0.32), wallMat);
    backWall.position.set(0, 1.8, -roomD / 2 - 0.12);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.6, roomD + 0.4), wallMat);
    leftWall.position.set(-roomW / 2 - 0.12, 1.8, 0);
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.4, 0.55, 0.25), trimMat);
    frontLip.position.set(0, 0.25, roomD / 2 + 0.1);
    const rightLip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.55, roomD + 0.4), trimMat);
    rightLip.position.set(roomW / 2 + 0.1, 0.25, 0);
    this.interiorGroup.add(backWall, leftWall, frontLip, rightLip);

    const doormat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.9), new THREE.MeshStandardMaterial({ color: '#8f5d38', roughness: 0.95 }));
    doormat.position.set(0, 0.03, roomD / 2 - 0.7);
    this.interiorGroup.add(doormat);

    if (mode === 'shop') {
      // Custom Player-Run Shop Interior (Bubble Tea Shop OR Wood-Fired Pizzeria!)
      const counterColor = state.business?.shopfront.paintColor || (isPlayerPizzeria ? '#b45309' : '#0f766e');
      const mainCounter = this.buildDetailedFurnitureMesh('shop_counter_till', counterColor);
      mainCounter.position.set(-0.6, 0, -1.6);
      this.interiorGroup.add(mainCounter);

      const menuBoard = this.buildDetailedFurnitureMesh('shop_menu_board');
      menuBoard.position.set(0, 0.3, -roomD / 2 + 0.16);
      this.interiorGroup.add(menuBoard);

      if (isPlayerPizzeria) {
        const oven = this.buildDetailedFurnitureMesh('shop_pizza_oven');
        oven.position.set(-4.4, 0, -3.5);
        const prep = this.buildDetailedFurnitureMesh('shop_pizza_prep');
        prep.position.set(-1.2, 0, -3.9);
        const fridge = this.buildDetailedFurnitureMesh('shop_drinks_fridge');
        fridge.position.set(4.5, 0, -4.1);
        this.interiorGroup.add(oven, prep, fridge);
      } else {
        const boba = this.buildDetailedFurnitureMesh('shop_boba_boiler');
        boba.position.set(-3.2, 0, -3.8);
        const fridge = this.buildDetailedFurnitureMesh('shop_drinks_fridge');
        fridge.position.set(4.4, 0, -4.1);
        this.interiorGroup.add(boba, fridge);
      }

      // Default bistro seating + any player-placed business furniture
      [-3.4, 3.4].forEach((tx) => {
        const tbl = this.buildDetailedFurnitureMesh('shop_bistro_table');
        tbl.position.set(tx, 0, 2.0);
        this.interiorGroup.add(tbl);
      });

      state.furniturePlaced
        .filter((f) => f.zone === 'shop')
        .forEach((pf) => {
          const mesh = this.buildDetailedFurnitureMesh(pf.itemId, pf.customColor);
          mesh.position.set(pf.x, 0, pf.z);
          mesh.rotation.y = (pf.rotation * Math.PI) / 2;
          this.interiorGroup.add(mesh);
          if (this.decoratingMode && this.selectedFurnitureUid === pf.uid) {
            const selRing = new THREE.Mesh(
              new THREE.RingGeometry(0.92, 1.18, 28),
              new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide })
            );
            selRing.rotation.x = -Math.PI / 2;
            selRing.position.set(pf.x, 0.06, pf.z);
            this.interiorGroup.add(selRing);
          }
        });

      // Show hired staff NPCs working inside your shop!
      (state.business?.staff || []).slice(0, 3).forEach((st, idx) => {
        const staffNpc = buildCharacterMesh({
          name: st.name,
          pronouns: 'they/them',
          skinColor: idx % 2 === 0 ? '#e6b89c' : '#8d5524',
          height: 'Average',
          hairColor: idx === 1 ? '#d97706' : '#1f2937',
          hairStyle: idx % 2 === 0 ? 'Short' : 'Bun',
          facialHair: 'None',
          glasses: 'None',
          topStyle: 'Hoodie',
          topColor: counterColor,
          topPattern: 'Plain',
          bottomColor: '#1e293b',
          shoeColor: '#111827',
          hatStyle: 'None',
          hatColor: '#111827',
        });
        staffNpc.position.set(-1.6 + idx * 2.1, 0, -2.7);
        this.interiorGroup.add(staffNpc);
      });

      if (this.decoratingMode) {
        const grid = new THREE.GridHelper(roomW, Math.round(roomW), '#facc15', '#ffffff');
        grid.position.y = 0.04;
        this.interiorGroup.add(grid);
      }
    } else if (mode === 'crew_room') {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.05, 3.6), new THREE.MeshStandardMaterial({ color: '#cbd5e1' }));
      desk.position.set(3.4, 0.52, -0.6);
      const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.65), new THREE.MeshStandardMaterial({ color: '#1e293b' }));
      monitor.position.set(3.3, 1.25, -1.2);
      const signTex = createSignTexture('Duty manager', '#0284c7', '#ffffff');
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.75, 2.4), new THREE.MeshStandardMaterial({ map: signTex }));
      sign.position.set(5.6, 2.2, -0.8);
      const rosterTex = createSignTexture('DUTY ROSTER · COASTWAY RAIL', '#f8fafc', '#0f172a');
      const roster = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.1), new THREE.MeshStandardMaterial({ map: rosterTex }));
      roster.position.set(1.5, 2.2, -roomD / 2 + 0.12);
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 1.3), new THREE.MeshStandardMaterial({ color: '#d4a373' }));
      table.position.set(-2.2, 0.4, 0.4);
      const sandra = buildCharacterMesh({
        name: 'Sandra', pronouns: 'she/her', skinColor: '#6d442b', height: 'Average',
        hairColor: '#1a1a1a', hairStyle: 'Bun', facialHair: 'None', glasses: 'None',
        topStyle: 'Jacket', topColor: '#bef264', topPattern: 'Plain', bottomColor: '#1f2937',
        shoeColor: '#111827', hatStyle: 'None', hatColor: '#111827',
      });
      sandra.position.set(4.5, 0, -0.5);
      sandra.rotation.y = -Math.PI / 2;
      this.interiorGroup.add(desk, monitor, sign, roster, table, sandra);
    } else if (mode === 'tullys') {
      const c1 = buildVehicleMesh('car', '#e9ecef', 'albion_wren');
      c1.position.set(-4.2, 0, -2.0);
      c1.rotation.y = 0.35;
      const c2 = buildVehicleMesh('car', '#3a5738', 'brannigan_moorland');
      c2.position.set(-0.2, 0, -2.2);
      c2.rotation.y = -0.15;
      const c3 = buildVehicleMesh('motorcycle', '#14532d', 'enfield_classic_350');
      c3.position.set(3.2, 0, -2.1);
      c3.rotation.y = -0.45;
      const c4 = buildVehicleMesh('motorcycle', '#16a34a', 'ninja_650');
      c4.position.set(5.2, 0, -1.6);
      c4.rotation.y = -0.55;
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 1.0), new THREE.MeshStandardMaterial({ color: '#78350f' }));
      desk.position.set(3.5, 0.5, 2.6);
      const bannerTex = createSimpleSignTexture("TULLY'S MOTORS · CARS & MOTORCYCLES", '#1e3a5f', '#fde047', 384, 64);
      const banner = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.85, 0.12), new THREE.MeshStandardMaterial({ map: bannerTex }));
      banner.position.set(0, 2.75, -roomD / 2 + 0.16);
      const ray = buildCharacterMesh({
        name: 'Ray', pronouns: 'he/him', skinColor: '#e6b89c', height: 'Average',
        hairColor: '#9ca3af', hairStyle: 'Short', facialHair: 'Moustache', glasses: 'None',
        topStyle: 'Jacket', topColor: '#1e3a5f', topPattern: 'Plain', bottomColor: '#374151',
        shoeColor: '#1f2937', hatStyle: 'None', hatColor: '#1f2937',
      });
      ray.position.set(3.5, 0, 1.5);
      this.interiorGroup.add(c1, c2, c3, c4, desk, banner, ray);
    } else {
      const counterColor = mode === 'red_lion' ? '#5c3317' : mode === 'tandoori' ? '#7c2d12' : '#8f5d38';
      const counter = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.05, 1.15), new THREE.MeshStandardMaterial({ color: counterColor }));
      counter.position.set(0, 0.52, -2.6);
      counter.castShadow = true;
      this.interiorGroup.add(counter);

      // Wall-mounted readable shop/café Menu Board banner!
      const menuTitle =
        mode === 'cafe_rosa'
          ? 'CAFÉ ROSA · ESPRESSO £2.80 · PASTRY £3.20 · FULL BREAKFAST £7.50'
          : mode === 'red_lion'
          ? 'THE RED LION · ALES £4.50 · SUNDAY ROAST £11 · PUB QUIZ 7PM'
          : mode === 'tandoori'
          ? 'THE TANDOORI · TIKKA MASALA £9.50 · GARLIC NAAN £2.80 · BIRYANI £10'
          : mode === 'pennyfields'
          ? 'PENNYFIELDS MARKET · FRESH PRODUCE · BAKERY · HOUSEHOLD'
          : mode === 'hutch_hay'
          ? 'HUTCH & HAY · GUINEA PIGS · RABBITS · PET SUPPLIES'
          : 'KINDLEWICK SERVICE COUNTER · WELCOME';
      const menuBg = mode === 'red_lion' ? '#3f1d14' : mode === 'tandoori' ? '#7f1d1d' : mode === 'pennyfields' ? '#14532d' : '#1e293b';
      const menuTex = createSimpleSignTexture(menuTitle, menuBg, '#fef08a', 512, 72);
      const menuBoard = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(roomW - 2.4, 7.2), 0.92, 0.12),
        new THREE.MeshStandardMaterial({ map: menuTex, emissive: '#fef08a', emissiveMap: menuTex, emissiveIntensity: 0.22 })
      );
      menuBoard.position.set(0, 2.65, -roomD / 2 + 0.16);
      this.interiorGroup.add(menuBoard);

      // Dining / browsing tables with chairs, plates & cups
      const tableXs = [-3.4, 0, 3.4];
      tableXs.forEach((tx, ti) => {
        const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.78, 1.2), new THREE.MeshStandardMaterial({ color: '#c89b6e' }));
        tbl.position.set(tx, 0.39, 1.55);
        tbl.castShadow = true;
        this.interiorGroup.add(tbl);
        // Plate & mug on table
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.05, 10), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
        plate.position.set(tx - 0.3, 0.81, 1.55);
        const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.18, 8), new THREE.MeshStandardMaterial({ color: ti % 2 === 0 ? '#dc2626' : '#0284c7' }));
        mug.position.set(tx + 0.32, 0.87, 1.55);
        this.interiorGroup.add(plate, mug);

        // Seated eating/chatting NPC customers at left & right tables
        if (ti === 0 || ti === 2) {
          const diner = buildCharacterMesh({
            name: ti === 0 ? 'Arthur' : 'Priya',
            pronouns: 'they/them',
            skinColor: ti === 0 ? '#f2c7a0' : '#a87049',
            height: 'Average',
            hairColor: ti === 0 ? '#9ca3af' : '#1f2937',
            hairStyle: ti === 0 ? 'Short' : 'Long',
            facialHair: 'None',
            glasses: ti === 0 ? 'Round' : 'None',
            topStyle: 'Jumper',
            topColor: ti === 0 ? '#2563eb' : '#9d174d',
            topPattern: 'Plain',
            bottomColor: '#1e293b',
            shoeColor: '#111827',
            hatStyle: 'None',
            hatColor: '#111827',
          });
          diner.position.set(tx, -0.14, 0.75);
          const ll = diner.getObjectByName('leftLeg');
          const rl = diner.getObjectByName('rightLeg');
          if (ll) ll.rotation.x = -1.45;
          if (rl) rl.rotation.x = -1.45;
          this.interiorGroup.add(diner);
        }
      });

      // Queuing customer at counter with floating white order-bubble indicator
      if (mode === 'cafe_rosa' || mode === 'red_lion' || mode === 'tandoori' || mode === 'pennyfields') {
        const queuer = buildCharacterMesh({
          name: 'Customer',
          pronouns: 'they/them',
          skinColor: '#e6b89c',
          height: 'Average',
          hairColor: '#5c3a21',
          hairStyle: 'Curly',
          facialHair: 'None',
          glasses: 'None',
          topStyle: 'Hoodie',
          topColor: '#0d9488',
          topPattern: 'Plain',
          bottomColor: '#334155',
          shoeColor: '#111827',
          hatStyle: 'None',
          hatColor: '#111827',
        });
        queuer.position.set(-1.6, 0, -1.45);
        queuer.rotation.y = Math.PI;
        const bubble = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 10, 10),
          new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fef9c3', emissiveIntensity: 0.45 })
        );
        bubble.scale.set(1.3, 0.85, 0.5);
        bubble.position.set(-1.6, 2.25, -1.45);
        this.interiorGroup.add(queuer, bubble);
      }

      const npcColor = mode === 'cafe_rosa' ? '#b91c1c' : mode === 'pennyfields' ? '#166534' : mode === 'hutch_hay' ? '#4d7c0f' : '#1e3a5f';
      const npc = buildCharacterMesh({
        name: 'Host', pronouns: 'they/them', skinColor: '#e6b89c', height: 'Average',
        hairColor: '#4a3121', hairStyle: 'Short', facialHair: 'None', glasses: 'None',
        topStyle: 'Jumper', topColor: npcColor, topPattern: 'Plain', bottomColor: '#1f2937',
        shoeColor: '#111827', hatStyle: 'None', hatColor: '#111827',
      });
      npc.position.set(0, 0, -3.55);
      this.interiorGroup.add(npc);
    }

    this.interiorGroup.add(this.playerRoot);
  }

  public setSelectedFurnitureUid(uid: string | null) {
    if (this.selectedFurnitureUid !== uid) {
      this.selectedFurnitureUid = uid;
      this.lastInteriorSignature = '';
    }
  }

  public syncState(state: GameState, isMoving: boolean, decoratingMode: boolean) {
    this.stateSnapshot = state;
    this.isMovingFlag = isMoving;
    const prevDec = this.decoratingMode;
    this.decoratingMode = decoratingMode;

    const isOutdoors = state.scene === 'outdoors';
    const isTrain = state.scene === 'train_cab';
    const isScenicTrain = state.scene === 'scenic_train';
    const isSaundersby = state.scene === 'saundersby';
    const isInterior = !isOutdoors && !isTrain && !isScenicTrain && !isSaundersby;

    this.outdoorsGroup.visible = isOutdoors;
    this.interiorGroup.visible = isInterior;
    this.trainGroup.visible = isTrain;
    if (this.scenicTrainRefs) {
      this.scenicTrainRefs.root.visible = isScenicTrain;
      const insideView = state.scenicTrain?.viewMode === 'inside';
      this.scenicTrainRefs.interiorCabinGroup.visible = insideView;
      this.scenicTrainRefs.exteriorTrainRoot.visible = !insideView;
    }
    if (this.saundersbyRefs) {
      this.saundersbyRefs.root.visible = isSaundersby;
    }

    // Swap live train_cab 3D rolling stock model whenever player picks another model!
    const desiredTrainModel: TrainModelId = state.selectedTrainModel || 'coastway_170';
    if (desiredTrainModel !== this.lastTrainCabModel && this.trainUnitMesh) {
      this.lastTrainCabModel = desiredTrainModel;
      this.trainGroup.remove(this.trainUnitMesh);
      this.trainUnitMesh = this.buildRealisticTrainSet(desiredTrainModel).mesh;
      this.trainGroup.add(this.trainUnitMesh);
    }

    if (isOutdoors && this.playerRoot.parent !== this.outdoorsGroup) {
      this.outdoorsGroup.add(this.playerRoot);
    } else if (isSaundersby && this.saundersbyRefs && this.playerRoot.parent !== this.saundersbyRefs.root) {
      this.saundersbyRefs.root.add(this.playerRoot);
    }

    if (isInterior) {
      const furnSig = state.furniturePlaced.map((f) => `${f.uid}:${f.x.toFixed(1)},${f.z.toFixed(1)},${f.rotation},${f.floor ?? 0}`).join(';');
      const intSig = `${state.scene}|${state.currentHomeId}|${state.viewingPropertyId || ''}|${state.currentFloor}|${state.wallPaint}|${state.floorStyle}|${state.electricMeter > 0}|${furnSig}|${state.pets.length}|${state.postLetters.filter((l) => !l.read).length}|${decoratingMode}|${this.selectedFurnitureUid || ''}|${state.business?.trade || ''}|${state.business?.shopfront.paintColor || ''}|${state.business?.staff?.length || 0}`;
      if (intSig !== this.lastInteriorSignature || prevDec !== decoratingMode) {
        this.lastInteriorSignature = intSig;
        this.rebuildInteriorScene(state);
      }
    }

    const charSig = JSON.stringify(state.character);
    if (charSig !== this.lastCharSignature) {
      this.lastCharSignature = charSig;
      if (this.playerCharMesh) this.playerRoot.remove(this.playerCharMesh);
      this.playerCharMesh = buildCharacterMesh(state.character);
      this.playerRoot.add(this.playerCharMesh);
    }

    const activeVeh = state.ownedVehicles.find((v) => v.id === state.activeVehicleId);
    const vehColor =
      state.vehicleMode === 'bus'
        ? '#c81e1e'
        : state.vehicleMode === 'van'
        ? '#ea580c'
        : activeVeh?.colorHex || '#2563eb';
    const vehSig = `${state.vehicleMode}|${vehColor}|${activeVeh?.modelId || ''}`;
    if (vehSig !== this.lastVehicleSignature) {
      this.lastVehicleSignature = vehSig;
      if (this.playerVehicleMesh) this.playerRoot.remove(this.playerVehicleMesh);
      this.playerVehicleMesh = null;
      if (state.vehicleMode !== 'foot' && state.vehicleMode !== 'train') {
        this.playerVehicleMesh = buildVehicleMesh(state.vehicleMode, vehColor, activeVeh?.modelId);
        this.playerRoot.add(this.playerVehicleMesh);
      }
    }

    // Hide player character while riding inside Kindlewick Cabs taxi or closed cars/vans/buses; stay visible on bike/moped/motorcycle!
    const inActiveTaxiRide = state.activeTaxi?.phase === 'in_ride';
    const isOpenTwoWheeler = state.vehicleMode === 'bike' || state.vehicleMode === 'moped' || state.vehicleMode === 'motorcycle';
    if (this.playerCharMesh) {
      this.playerCharMesh.visible = !inActiveTaxiRide && (state.vehicleMode === 'foot' || isOpenTwoWheeler);
      let seatOffsetY = 0;
      if (state.seatedAt) {
        if (state.seatedAt.id.includes('toilet')) {
          seatOffsetY = 0.06; // Seated cleanly ON top of the ceramic commode seat ring!
        } else if (state.seatedAt.scene === 'outdoors' || state.seatedAt.scene === 'saundersby') {
          seatOffsetY = 0.15; // Seated cleanly ON top of the wooden park bench slats!
        } else {
          seatOffsetY = 0.04; // Seated cleanly on home sofa/chair
        }
      } else if (isOpenTwoWheeler) {
        seatOffsetY = 0.28;
      }
      this.playerCharMesh.position.y = seatOffsetY;
    }

    // Damage smoke when driving damaged car (hp < 40)
    const showSmoke =
      isOutdoors &&
      state.vehicleMode !== 'foot' &&
      state.vehicleMode !== 'bike' &&
      !!activeVeh &&
      (activeVeh.hp ?? 100) < 40;
    this.damageSmokeGroup.visible = showSmoke;
    this.playerShadow.visible = isOutdoors && !state.seatedAt && state.activeTaxi?.phase !== 'in_ride';
    this.playerShadow.scale.set(state.vehicleMode === 'foot' ? 1.42 : 2.9, 1, state.vehicleMode === 'foot' ? 1.12 : 4.7);

    // Only overwrite live 60 FPS transform if the live loop isn't actively driving/walking or on scene jump/teleport
    const distFromLive = Math.hypot(state.playerPos.x - this.livePlayerX, state.playerPos.z - this.livePlayerZ);
    if (performance.now() - this.lastLivePushMs > 180 || distFromLive > 4.0) {
      this.livePlayerX = state.playerPos.x;
      this.livePlayerZ = state.playerPos.z;
      this.livePlayerHeading = state.playerPos.heading;
      const elevY = getGroundElevation(state.playerPos.x, state.playerPos.z, state.scene);
      this.playerRoot.position.set(state.playerPos.x, elevY, state.playerPos.z);
      this.playerRoot.rotation.y = state.playerPos.heading;
    }

    this.updateAtmosphere(state);

    if (isOutdoors) {
      // Sync live Petrol Forecourt Price Totem Board
      const liveFuelPrice = state.fuelPricePerLitre ?? 1.44;
      const priceKey = liveFuelPrice.toFixed(2);
      if (this.petrolRefs && this.petrolRefs.lastPriceStr !== priceKey) {
        this.petrolRefs.lastPriceStr = priceKey;
        const newTex = createFuelPriceTexture(liveFuelPrice);
        if (this.petrolRefs.priceBoardMat.map) this.petrolRefs.priceBoardMat.map.dispose();
        this.petrolRefs.priceBoardMat.map = newTex;
        this.petrolRefs.priceBoardMat.emissiveMap = newTex;
        this.petrolRefs.priceBoardMat.needsUpdate = true;
      }

      // Sync Tully's Outdoor Used Car Lot physical vehicles
      const usedCars = state.usedCarLot || [];
      const usedSig = usedCars.map((c) => `${c.id}:${c.sold ? 1 : 0}:${c.askingPrice}`).join('|');
      if (usedSig !== this.lastUsedCarSig) {
        this.lastUsedCarSig = usedSig;
        populateUsedCarLotMesh(this.usedCarLotGroup, usedCars, (t, col, mid) => buildVehicleMesh(t, col, mid));
      }
      const homeBuildingId = resolveHomeBuildingId(state.currentHomeId);
      const homeB =
        TOWN_BUILDINGS.find((b) => b.id === homeBuildingId || b.id === state.currentHomeId) || TOWN_BUILDINGS[0];

      // Hide TO LET / FOR SALE signs once the player rents, buys, or leases that property!
      this.propertySignBoards.forEach((signGroup, bId) => {
        const isCurrentHome = homeBuildingId === bId || state.currentHomeId === bId;
        const isOwnedProp = state.ownedProperties.some(
          (p) => p.propertyId === bId || resolveHomeBuildingId(p.propertyId) === bId
        );
        const isLeasedShop =
          (state.business?.premises === 'high_street' && bId === 'shop_high_street') ||
          (state.business?.premises === 'station' && bId === 'shop_station_road') ||
          (state.business?.premises === 'market' && bId === 'market_pitch');
        signGroup.visible = !(isCurrentHome || isOwnedProp || isLeasedShop);
      });

      this.wheelieBinMesh.position.set(
        homeB.doorX + (state.wheelieBinOut ? 2.4 : 0.4),
        0.1,
        homeB.doorZ + 2.2
      );
      this.abraMesh.visible = state.abraRescued && state.hour >= 8 && state.hour <= 20;
      this.abraMesh.position.set(homeB.doorX + 0.3, 0.12, homeB.doorZ - 1.4);

      this.movingVanMesh.visible = state.phase === 'cutscene' || (!!state.movingBooking && state.day === state.movingBooking.movingDay);

      // Kettlenet Broadband Engineer Visit Van + Dev NPC parked outside current home
      this.kettlenetVisitGroup.visible = !!state.kettleNet?.engineerVisitActive;
      if (this.kettlenetVisitGroup.visible) {
        const curbOffsetX = homeB.facing === 'E' ? 3.1 : homeB.facing === 'W' ? -3.1 : 0;
        const curbOffsetZ = homeB.facing === 'S' ? 3.1 : homeB.facing === 'N' ? -3.1 : 0;
        this.kettlenetVisitGroup.position.set(homeB.doorX + curbOffsetX, 0, homeB.doorZ + curbOffsetZ);
        this.kettlenetVisitGroup.rotation.y = homeB.facing === 'E' || homeB.facing === 'W' ? 0 : Math.PI / 2;
      }

      // Outdoor House Christmas Lights synced to player's home facade
      const xmasSig = `${homeBuildingId}|${JSON.stringify(state.christmasLights?.mounted || [])}`;
      if (xmasSig !== this.lastOutdoorXmasSig) {
        this.lastOutdoorXmasSig = xmasSig;
        this.rebuildOutdoorChristmasLights(state);
      }

      // Player-built Winter Snowmen in Victoria Park
      const snowSig = (state.snowmenBuilt || []).map((s) => s.id).join('|');
      if (snowSig !== this.lastSnowmenSig) {
        this.lastSnowmenSig = snowSig;
        this.rebuildPlayerSnowmen(state);
      }
      this.playerSnowmenGroup.visible = state.season === 'Winter' || state.weather === 'Snowy' || (state.snowmenBuilt?.length ?? 0) > 0;

      // 5 November Community Bonfire Night & Fireworks in Victoria Park
      this.bonfireGroup.visible = isBonfireNight(state);

      // Apply Graphics Quality, Shadow Quality & Smooth 30/60 FPS settings live!
      const shadowMode = state.settings.shadowQuality || (state.settings.shadowsEnabled ? 'High' : 'Off');
      const gfxSig = `${state.settings.graphicsQuality}|${shadowMode}|${state.settings.shadowsEnabled}`;
      if (gfxSig !== this.lastGraphicsSig) {
        this.lastGraphicsSig = gfxSig;
        const dpr = window.devicePixelRatio || 1;
        const targetRatio = this.isSoftwareGl
          ? 1
          : state.settings.graphicsQuality === 'Low'
          ? 0.85
          : state.settings.graphicsQuality === 'Medium'
          ? Math.min(dpr, 1.15)
          : state.settings.graphicsQuality === 'High'
          ? Math.min(dpr, 1.55)
          : Math.min(dpr, 2.0);
        this.renderer.setPixelRatio(targetRatio);

        const wantShadows = state.settings.shadowsEnabled && shadowMode !== 'Off';
        this.renderer.shadowMap.enabled = wantShadows;
        this.sunLight.castShadow = wantShadows;
        if (wantShadows) {
          const mapRes = !this.isSoftwareGl && shadowMode === 'High' && (state.settings.graphicsQuality === 'High' || state.settings.graphicsQuality === 'Ultra') ? 2048 : 1024;
          if (this.sunLight.shadow.mapSize.x !== mapRes) {
            this.sunLight.shadow.mapSize.set(mapRes, mapRes);
            if (this.sunLight.shadow.map) {
              this.sunLight.shadow.map.dispose();
              this.sunLight.shadow.map = null;
            }
          }
        }
        this.renderer.shadowMap.needsUpdate = true;
      }

      // Live Scran Delivery 3D Beacon & Waiting Real NPC Customer!
      const gig = state.activeScranGig;
      if (gig) {
        this.scranBeaconRing.visible = true;
        const bx = gig.phase === 'pickup' ? gig.pickupX : gig.dropX;
        const bz = gig.phase === 'pickup' ? gig.pickupZ : gig.dropZ;
        this.scranBeaconRing.position.set(bx, 0.23, bz);
        (this.scranBeaconRing.material as THREE.MeshBasicMaterial).color.set(
          gig.phase === 'pickup' ? '#f97316' : '#22c55e'
        );

        if (gig.phase === 'deliver') {
          const custSig = `${gig.id}|${gig.customerCoatColor || '#2563eb'}`;
          if (custSig !== this.lastScranCustomerSig) {
            this.lastScranCustomerSig = custSig;
            while (this.scranCustomerGroup.children.length > 0) {
              this.scranCustomerGroup.remove(this.scranCustomerGroup.children[0]);
            }
            const npcMesh = buildCharacterMesh({
              name: gig.customerName,
              pronouns: 'they/them',
              skinColor: gig.customerSkinColor || '#f2c7a0',
              height: 'Average',
              hairColor: gig.customerHairColor || '#3b2416',
              hairStyle: 'Curly',
              facialHair: 'None',
              glasses: 'None',
              topStyle: 'Hoodie',
              topColor: gig.customerCoatColor || '#2563eb',
              topPattern: 'Plain',
              bottomColor: '#1e293b',
              shoeColor: '#f8fafc',
              hatStyle: 'None',
              hatColor: '#1e293b',
            });
            this.scranCustomerGroup.add(npcMesh);
          }
          this.scranCustomerGroup.visible = true;
          this.scranCustomerGroup.position.set(gig.dropX, 0.14, gig.dropZ);
          this.scranCustomerGroup.rotation.y = Math.atan2(
            state.playerPos.x - gig.dropX,
            state.playerPos.z - gig.dropZ
          );
        } else {
          this.scranCustomerGroup.visible = false;
        }
      } else {
        this.scranBeaconRing.visible = false;
        this.scranCustomerGroup.visible = false;
      }

      // Live Moving Kindlewick Cabs Taxi Mesh + Pickup Waypoint Ring (smoothly interpolated in updateAnimations!)
      if (state.activeTaxi && state.activeTaxi.phase !== 'rating' && state.activeTaxi.phase !== 'searching') {
        const cabCol = state.activeTaxi.driverColor || '#18181b';
        if (cabCol !== this.lastTaxiColor) {
          this.lastTaxiColor = cabCol;
          this.outdoorsGroup.remove(this.taxiMesh);
          this.taxiMesh = buildVehicleMesh('taxi', cabCol);
          this.outdoorsGroup.add(this.taxiMesh);
        }
        this.taxiMesh.visible = true;
        if (!this.taxiVisualInitialized || Math.hypot(state.activeTaxi.cabX - this.taxiVisualX, state.activeTaxi.cabZ - this.taxiVisualZ) > 12) {
          this.taxiVisualX = state.activeTaxi.cabX;
          this.taxiVisualZ = state.activeTaxi.cabZ;
          this.taxiVisualHeading = state.activeTaxi.cabHeading;
          this.taxiVisualInitialized = true;
          this.taxiMesh.position.set(this.taxiVisualX, 0.14, this.taxiVisualZ);
          this.taxiMesh.rotation.y = this.taxiVisualHeading;
        }

        this.taxiPickupBeacon.visible =
          state.activeTaxi.phase === 'en_route_pickup' || state.activeTaxi.phase === 'arrived_pickup';
        this.taxiPickupBeacon.position.set(state.activeTaxi.pickupX, 0.22, state.activeTaxi.pickupZ);
      } else {
        this.taxiMesh.visible = false;
        this.taxiPickupBeacon.visible = false;
        this.taxiVisualInitialized = false;
      }

      this.parkedBikeMesh.visible = state.hasBike && state.vehicleMode !== 'bike';
      this.parkedBikeMesh.position.set(state.bikePos.x, 0.14, state.bikePos.z);

      const parkedList = state.ownedVehicles.filter((v) => v.delivered && v.id !== state.activeVehicleId);
      const parkedSig = parkedList.map((v) => `${v.id}:${v.x.toFixed(1)},${v.z.toFixed(1)}`).join('|');
      if (parkedSig !== this.lastParkedCarsSignature) {
        this.lastParkedCarsSignature = parkedSig;
        while (this.parkedCarsGroup.children.length > 0) {
          this.parkedCarsGroup.remove(this.parkedCarsGroup.children[0]);
        }
        parkedList.forEach((v) => {
          const m = buildVehicleMesh(v.category, v.colorHex, v.modelId);
          m.position.set(v.x, 0.14, v.z);
          m.rotation.y = v.heading;
          this.parkedCarsGroup.add(m);
        });
      }

      const activeGlints = state.dailyGlints.filter((g) => !g.collected);
      const glintsSig = activeGlints.map((g) => g.id).join('|');
      if (glintsSig !== this.lastGlintsSignature) {
        this.lastGlintsSignature = glintsSig;
        while (this.glintsGroup.children.length > 0) {
          this.glintsGroup.remove(this.glintsGroup.children[0]);
        }
        activeGlints.forEach((gl) => {
          const star = new THREE.Mesh(this.sharedGlintGeo, this.sharedGlintMat);
          star.position.set(gl.x, 0.55, gl.z);
          this.glintsGroup.add(star);
        });
      }

      // Road-Snapped Blue Turn-by-Turn GPS Breadcrumb Trail
      if (state.gpsTargetId) {
        const targetB = TOWN_BUILDINGS.find((b) => b.id === state.gpsTargetId);
        if (targetB) {
          const route = computeRoadRoute(state.playerPos.x, state.playerPos.z, targetB.doorX, targetB.doorZ);
          const pts = route.points;
          // Compute cumulative segment lengths to place dots evenly along actual streets
          const segLens: number[] = [];
          let totalLen = 0;
          for (let s = 0; s < pts.length - 1; s++) {
            const len = Math.hypot(pts[s + 1].x - pts[s].x, pts[s + 1].z - pts[s].z);
            segLens.push(len);
            totalLen += len;
          }
          const count = Math.min(this.gpsDots.length, Math.max(2, Math.floor(totalLen / 2.4)));
          for (let i = 0; i < this.gpsDots.length; i++) {
            const dot = this.gpsDots[i];
            if (i < count && totalLen > 0.5) {
              let targetDist = ((i + 0.5) / count) * totalLen;
              let placedX = pts[0].x;
              let placedZ = pts[0].z;
              for (let s = 0; s < segLens.length; s++) {
                if (targetDist <= segLens[s] || s === segLens.length - 1) {
                  const frac = segLens[s] > 0.001 ? Math.min(1, targetDist / segLens[s]) : 0;
                  placedX = pts[s].x + (pts[s + 1].x - pts[s].x) * frac;
                  placedZ = pts[s].z + (pts[s + 1].z - pts[s].z) * frac;
                  break;
                }
                targetDist -= segLens[s];
              }
              dot.position.set(placedX, getGroundElevation(placedX, placedZ) + 0.095, placedZ);
              dot.visible = true;
            } else {
              dot.visible = false;
            }
          }
        }
      } else {
        for (let i = 0; i < this.gpsDots.length; i++) {
          this.gpsDots[i].visible = false;
        }
      }

      this.pedestriansGroup.visible = state.settings.showPeople;

      if (state.business) {
        const shopSig = JSON.stringify(state.business.shopfront) + JSON.stringify(state.business.marketing.billboards);
        if (shopSig !== this.lastShopSignature) {
          this.lastShopSignature = shopSig;
          const sf = state.business.shopfront;
          if (this.playerShopSignMesh) {
            const bg =
              sf.signStyle.startsWith('Cream') ? '#f5efe0'
                : sf.signStyle.startsWith('White') ? '#ffffff'
                : sf.signStyle.startsWith('Dark') ? '#1e293b'
                : sf.signStyle.startsWith('Navy') ? '#1e3a5f'
                : '#db2777';
            const fg =
              sf.signStyle.includes('gold') ? '#facc15'
                : sf.signStyle.includes('teal') ? '#0f766e'
                : sf.signStyle.includes('dark') || sf.signStyle === 'Cream, script' ? '#1e293b'
                : '#ffffff';
            const tex = createSignTexture(sf.name.toUpperCase(), bg, fg, sf.signStyle.includes('script'));
            (this.playerShopSignMesh.material as THREE.MeshStandardMaterial).map = tex;
            (this.playerShopSignMesh.material as THREE.MeshStandardMaterial).needsUpdate = true;
          }
          if (this.playerShopWallMesh) {
            (this.playerShopWallMesh.material as THREE.MeshStandardMaterial).color.set(sf.paintColor);
          }
          if (this.playerShopAwningMesh) {
            this.playerShopAwningMesh.visible = sf.awningStyle !== 'No awning';
            const stripeColor =
              sf.awningStyle.startsWith('Red') ? '#c9332b'
                : sf.awningStyle.startsWith('Green') ? '#22543d'
                : sf.awningStyle.startsWith('Blue') ? '#2563eb'
                : sf.awningStyle.startsWith('Pink') ? '#ec4899'
                : '#eab308';
            (this.playerShopAwningMesh.material as THREE.MeshStandardMaterial).map = createAwningTexture(stripeColor);
            (this.playerShopAwningMesh.material as THREE.MeshStandardMaterial).needsUpdate = true;
          }

          (['high_street', 'station', 'mill_road'] as const).forEach((key) => {
            const mesh = this.billboardSigns[key];
            if (!mesh) return;
            const active = state.business?.marketing.billboards[key];
            const tex = active
              ? createSignTexture(sf.name.toUpperCase(), sf.paintColor, '#fef08a')
              : createSignTexture('VISIT KINDLEWICK MARKET', '#1e3a5f', '#fef08a');
            (mesh.material as THREE.MeshStandardMaterial).map = tex;
            (mesh.material as THREE.MeshStandardMaterial).needsUpdate = true;
          });
        }
      }
    }
  }

  private updateAtmosphere(state: GameState) {
    const isOutdoorsLike =
      state.scene === 'outdoors' ||
      state.scene === 'train_cab' ||
      state.scene === 'scenic_train' ||
      state.scene === 'saundersby';
    const isInterior = !isOutdoorsLike;
    if (isInterior) {
      (this.scene.background as THREE.Color).set(state.scene === 'casino' ? '#160b1f' : '#322922');
      (this.scene.fog as THREE.FogExp2).color.set(state.scene === 'casino' ? '#160b1f' : '#322922');
      (this.scene.fog as THREE.FogExp2).density = 0.0005;
      const powerOn = state.scene !== 'home' || state.hasDirectDebitElectric || state.electricMeter > 0;
      const lightsMul = state.scene === 'home' && !state.lightsOn ? 0.45 : 1.0;
      this.scene.environmentIntensity = powerOn ? 0.72 * lightsMul : 0.18;
      this.renderer.toneMappingExposure = 1.05;
      this.hemiLight.intensity = powerOn ? 1.1 * lightsMul : 0.2;
      this.sunLight.intensity = powerOn ? 0.85 * lightsMul : 0.12;
      this.sunLight.color.set('#fff3db');
      this.sunlightOffset.set(28, 48, 24);
      this.hemiLight.color.set('#fff6ec');
      this.hemiLight.groundColor.set('#918272');
      return;
    }

    const h = state.hour + state.minute / 60;
    // Smooth continuous Day / Dawn / Golden Dusk / Deep Pitch-Dark Atmospheric Night interpolation
    const nightCol = new THREE.Color('#010308');
    const dawnCol = new THREE.Color('#e08a5f');
    const dayCol = new THREE.Color(
      state.weather === 'Sunny' || state.weather === 'Heatwave'
        ? '#b2d8f8'
        : state.weather === 'Cloudy'
        ? '#96a5b5'
        : state.weather === 'Rainy'
        ? '#64748b'
        : state.weather === 'Stormy'
        ? '#2d3748'
        : state.weather === 'Foggy'
        ? '#cbd5e1'
        : '#c5d3e0'
    );
    const duskCol = new THREE.Color('#c86b3f');

    let skyCol = dayCol.clone();
    let daylight = 1.0; // 0 = deep dark night, 1 = full bright day
    let duskFactor = 0.0;
    if (h < 5.0 || h >= 21.0) {
      skyCol.copy(nightCol);
      daylight = 0.0;
    } else if (h >= 5.0 && h < 7.5) {
      const t = (h - 5.0) / 2.5;
      if (t < 0.5) {
        skyCol.copy(nightCol).lerp(dawnCol, t * 2);
        duskFactor = t * 2;
      } else {
        skyCol.copy(dawnCol).lerp(dayCol, (t - 0.5) * 2);
        duskFactor = 1 - (t - 0.5) * 2;
      }
      daylight = t;
    } else if (h >= 17.5 && h < 21.0) {
      const t = (h - 17.5) / 3.5;
      if (t < 0.48) {
        skyCol.copy(dayCol).lerp(duskCol, t / 0.48);
        duskFactor = t / 0.48;
      } else {
        skyCol.copy(duskCol).lerp(nightCol, (t - 0.48) / 0.52);
        duskFactor = 1 - (t - 0.48) / 0.52;
      }
      daylight = 1 - t;
    }

    if (daylight > 0.25 && state.weather === 'Stormy') skyCol.lerp(new THREE.Color('#273142'), 0.6);
    if (daylight > 0.25 && state.weather === 'Rainy') skyCol.lerp(new THREE.Color('#526375'), 0.45);
    if (daylight > 0.25 && state.weather === 'Cloudy') skyCol.lerp(new THREE.Color('#909fae'), 0.35);

    (this.scene.background as THREE.Color).copy(skyCol);
    (this.scene.fog as THREE.FogExp2).color.copy(skyCol);
    const isNight = daylight < 0.30;
    const isDusk = duskFactor > 0.22;
    (this.scene.fog as THREE.FogExp2).density =
      state.weather === 'Foggy'
        ? 0.011
        : state.weather === 'Stormy'
        ? 0.0068
        : state.weather === 'Rainy'
        ? 0.0046
        : isNight
        ? 0.0052
        : state.weather === 'Cloudy'
        ? 0.0028
        : 0.0013;

    const weatherSunMul =
      state.weather === 'Stormy'
        ? 0.42
        : state.weather === 'Rainy'
        ? 0.58
        : state.weather === 'Cloudy' || state.weather === 'Foggy'
        ? 0.72
        : state.weather === 'Heatwave'
        ? 1.15
        : 1.0;

    // Oblique morning light crosses the street, rises, then falls to the west.
    const arc = THREE.MathUtils.clamp((h - 5.5) / 15, 0, 1) * Math.PI;
    this.sunlightOffset.set(55*Math.cos(arc), 16 + Math.sin(arc)*34, 30);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.12, 0.27, daylight);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.88, 1.0, daylight);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.38, 1.13, daylight);
    this.hemiLight.color.set('#86abeb').lerp(new THREE.Color('#d2e6ff'), daylight);
    this.hemiLight.groundColor.set('#504962').lerp(new THREE.Color('#a68e77'), daylight);
    this.baseSunIntensity = THREE.MathUtils.lerp(0.29, 2.35 * weatherSunMul, daylight);
    this.sunLight.intensity = this.baseSunIntensity;
    this.sunLight.color.set('#86acff').lerp(new THREE.Color('#fff3dc'), Math.min(1, daylight*3));
    this.sunLight.color.lerp(new THREE.Color('#ff9948'), duskFactor * 0.8);
    const wet = state.weather === 'Rainy' || state.weather === 'Stormy';
    if (wet) this.sunLight.color.lerp(new THREE.Color('#b5cfef'), daylight*0.72);
    this.roadMat.color.set(wet ? '#a0b1c0' : '#ffffff');
    this.roadMat.roughness = wet ? 0.25 : 0.86;
    this.roadMat.metalness = wet ? 0.21 : 0.015;
    this.pavement.color.set(wet ? '#9eacb6' : '#f0ece7');
    this.pavement.roughness = wet ? 0.42 : 0.88;
    this.waterNormals.repeat.y = wet ? 1.8 : 1;
    const lampStrength = isNight
      ? 1.0
      : state.weather === 'Stormy'
      ? 0.85
      : isDusk
      ? Math.max(0.42, duskFactor * 0.9)
      : state.weather === 'Rainy'
      ? 0.32
      : 0;
    this.lampPools.forEach((p) => {
      (p.material as THREE.MeshBasicMaterial).opacity = 0.72 * lampStrength;
    });
    const bulbGlow = lampStrength > 0 ? 1.85 + lampStrength * 2.2 : 0.15;
    this.lampBulbMats.forEach((m) => {
      m.emissiveIntensity = bulbGlow;
    });

    // Dynamic pooled real PointLights positioned on the 4 closest streetlights to the camera!
    if (this.streetPointLights.length > 0 && this.lampCoordsList.length > 0) {
      if (lampStrength > 0.15 && state.scene === 'outdoors') {
        const cx = this.camTarget.x;
        const cz = this.camTarget.z;
        const nearest = this.lampCoordsList
          .map(([lx, lz]) => ({ lx, lz, d: (lx - cx) * (lx - cx) + (lz - cz) * (lz - cz) }))
          .sort((a, b) => a.d - b.d);
        for (let i = 0; i < this.streetPointLights.length; i++) {
          const pl = this.streetPointLights[i];
          const item = nearest[i];
          if (item) {
            pl.position.set(item.lx, 4.9, item.lz);
            pl.intensity = 28 * lampStrength;
          } else {
            pl.intensity = 0;
          }
        }
      } else {
        for (let i = 0; i < this.streetPointLights.length; i++) {
          this.streetPointLights[i].intensity = 0;
        }
      }
    }

    const winEmissive = isNight ? 1.82 : isDusk ? 0.88 : state.weather === 'Stormy' || state.weather === 'Rainy' ? 0.48 : 0.06;
    this.windowMats.forEach((m, i) => {
      m.emissiveIntensity = winEmissive * (i % 5 === 2 ? 0.24 : 2.2);
    });

    this.lastDaylight = daylight;

    // Daytime headlights & taillights stay subtle/dim; full bright xenon beams & red glow ramp on at dusk/night/rain/fog/snow!
    const headlightsOn =
      daylight < 0.54 ||
      state.weather === 'Rainy' ||
      state.weather === 'Stormy' ||
      state.weather === 'Foggy';
    this.trafficCars.forEach((tc) => {
      this.applyVehicleLampState(tc.mesh, headlightsOn, true);
    });
    this.applyVehicleLampState(this.taxiMesh, headlightsOn, this.taxiMesh.visible);
    this.applyVehicleLampState(this.playerVehicleMesh, headlightsOn, state.vehicleMode !== 'foot');
    this.parkedCarsGroup.children.forEach((pc) => {
      this.applyVehicleLampState(pc, false, false);
    });
    if (this.playerHeadlightPoint) {
      const drivingAtNight =
        headlightsOn &&
        state.scene === 'outdoors' &&
        (state.vehicleMode !== 'foot' || state.activeTaxi?.phase === 'in_ride');
      if (drivingAtNight) {
        const vx = state.activeTaxi?.phase === 'in_ride' ? this.taxiVisualX : this.livePlayerX;
        const vz = state.activeTaxi?.phase === 'in_ride' ? this.taxiVisualZ : this.livePlayerZ;
        const vh = state.activeTaxi?.phase === 'in_ride' ? this.taxiVisualHeading : this.livePlayerHeading;
        this.playerHeadlightPoint.position.set(vx + Math.sin(vh) * 6.5, 1.5, vz + Math.cos(vh) * 6.5);
        this.playerHeadlightPoint.distance = 30;
        this.playerHeadlightPoint.intensity = isNight ? 28 : 15;
      } else {
        this.playerHeadlightPoint.intensity = 0;
      }
    }

    const groundTint =
      state.season === 'Winter'
        ? '#e8eff7'
        : state.season === 'Autumn'
        ? '#c2b98a'
        : state.season === 'Summer' && state.weather === 'Heatwave'
        ? '#e8de9e'
        : '#ffffff';
    const turf = (this.groundMesh.material as THREE.MeshStandardMaterial);
    turf.color.set(groundTint);
    turf.emissive.set(state.weather === 'Snowy' ? '#7e8992' : '#000000');
    this.parkGrass.color.copy(turf.color);
    this.parkGrass.emissive.copy(turf.emissive);

    const leafColor =
      state.season === 'Autumn'
        ? '#c96228'
        : state.season === 'Spring'
        ? '#f4a4b8'
        : state.season === 'Winter'
        ? '#2d573d'
        : '#3c7a35';
    this.foliageMats.forEach((m) => m.color.set(leafColor));

    const showSnow = state.weather === 'Snowy';
    this.snowCapMeshes.forEach((s) => (s.visible = showSnow));

    this.xmasGroup.visible = state.season === 'Winter' || state.festiveOverride === 'christmas';
    this.summerGroup.visible = state.season === 'Summer';
    this.autumnGroup.visible = state.season === 'Autumn' || state.festiveOverride === 'halloween' || state.festiveOverride === 'bonfire';
    this.springGroup.visible = state.season === 'Spring' || state.festiveOverride === 'easter';

    const wantMode =
      state.weather === 'Snowy'
        ? 'snow'
        : state.weather === 'Rainy' || state.weather === 'Stormy'
        ? 'rain'
        : state.season === 'Spring' && state.weather === 'Sunny'
        ? 'blossom'
        : state.season === 'Autumn' && state.weather !== 'Foggy'
        ? 'leaves'
        : 'none';
    if (wantMode !== this.weatherMode) {
      this.weatherMode = wantMode;
      this.rain.visible = wantMode === 'rain';
      this.weatherParticles.visible = wantMode !== 'none' && !this.rain.visible;
      const pMat = this.weatherParticles.material as THREE.PointsMaterial;
      if (wantMode === 'snow') { pMat.color.set('#ffffff'); pMat.size = 0.44; pMat.opacity = 0.9; }
      else if (wantMode === 'rain') { pMat.color.set('#bfdbfe'); pMat.size = 0.34; pMat.opacity = 0.88; }
      else if (wantMode === 'blossom') { pMat.color.set('#fbcfe8'); pMat.size = 0.36; pMat.opacity = 0.85; }
      else if (wantMode === 'leaves') { pMat.color.set('#ea580c'); pMat.size = 0.38; pMat.opacity = 0.88; }
    }
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();

      // Smooth 30 FPS vs 60 FPS pacing from user Graphics Settings!
      const targetFps = this.stateSnapshot.settings.frameRate === 30 ? 30 : 60;
      const minFrameMs = targetFps === 30 ? 32 : 0;
      if (!this.isSoftwareGl && minFrameMs > 0 && now - this.lastRenderTimeMs < minFrameMs) {
        this.rafId = requestAnimationFrame(tick);
        return;
      }
      this.lastRenderTimeMs = now;

      const dt = Math.min(0.08, (now - this.lastTime) / 1000);
      this.lastTime = now;

      if (this.isPaused || document.hidden) {
        this.rafId = requestAnimationFrame(tick);
        return;
      }
      this.updateAnimations(dt);
      this.renderer.render(this.scene, this.activeCamera);

      if (this.isSoftwareGl) {
        const gl = this.renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const check = () => {
            if (this.disposed) return;
            if (!sync || gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED) {
              if (sync) gl.deleteSync(sync);
              window.setTimeout(() => {
                this.rafId = requestAnimationFrame(tick);
              }, 70);
            } else {
              window.setTimeout(check, 16);
            }
          };
          check();
          return;
        }
        window.setTimeout(() => {
          this.rafId = requestAnimationFrame(tick);
        }, 80);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private updateAnimations(dt: number) {
    const state = this.stateSnapshot;
    const nowSec = performance.now() * 0.001;

    // 1. Smooth 60 FPS Kindlewick Cabs interpolation (eliminates 500ms tick stutter!)
    if (state.activeTaxi && this.taxiMesh.visible) {
      this.taxiVisualX = THREE.MathUtils.damp(this.taxiVisualX, state.activeTaxi.cabX, 7.5, dt);
      this.taxiVisualZ = THREE.MathUtils.damp(this.taxiVisualZ, state.activeTaxi.cabZ, 7.5, dt);
      let hDiff = state.activeTaxi.cabHeading - this.taxiVisualHeading;
      while (hDiff > Math.PI) hDiff -= Math.PI * 2;
      while (hDiff < -Math.PI) hDiff += Math.PI * 2;
      this.taxiVisualHeading += hDiff * Math.min(1, dt * 8.5);
      this.taxiMesh.position.set(this.taxiVisualX, 0.14, this.taxiVisualZ);
      this.taxiMesh.rotation.y = this.taxiVisualHeading;
    }

    // 2. Car-Centric Automatic Driving Camera (smooth behind-vehicle follow, speed look-ahead & dynamic zoom)
    const isoTargetYaw = Math.PI / 4 + this.camAngleIndex * (Math.PI / 2);
    this.currentYaw = THREE.MathUtils.damp(this.currentYaw, isoTargetYaw, 6, dt);
    this.currentZoom = THREE.MathUtils.damp(this.currentZoom, this.zoomLevel, 7, dt);

    const isDrivingVehicle =
      state.scene === 'outdoors' &&
      (state.vehicleMode === 'car' ||
        state.vehicleMode === 'moped' ||
        state.vehicleMode === 'motorcycle' ||
        state.vehicleMode === 'van' ||
        state.vehicleMode === 'bus' ||
        state.activeTaxi?.phase === 'in_ride');

    this.driveCamBlend = THREE.MathUtils.damp(this.driveCamBlend, isDrivingVehicle ? 1.0 : 0.0, 3.6, dt);

    let effectiveYaw = this.currentYaw;
    let effectiveElev = state.scene === 'train_cab' ? 24 : 34;
    let customCamApplied = false;

    if (state.phase === 'title' || state.phase === 'loading') {
      const t = nowSec * 0.18;
      _v1.set(Math.sin(t) * 14, 0, Math.cos(t) * 8);
      this.camTarget.lerp(_v1, 0.05);
      this.camera.zoom = 0.85;
    } else if (state.scene === 'train_cab') {
      _v1.set(2, 1.5, 0);
      this.camTarget.lerp(_v1, 0.1);
      this.camera.zoom = 1.15;
      const scroll = -(state.trainCab.distanceAlongTrack % 70);
      this.trainWorldOffsetGroup.position.x = scroll;
      effectiveYaw = -Math.PI / 5;
    } else if (state.scene === 'scenic_train' && this.scenicTrainRefs) {
      const prog = Math.max(0, Math.min(1, state.scenicTrain?.progress ?? 0));
      const travelDir = state.scenicTrain?.to === 'kindlewick' ? 1 - prog : prog;
      this.scenicTrainRefs.scrollGroup.position.x = -travelDir * 365;
      this.scenicTrainRefs.oceanMesh.position.y = -0.22 + Math.sin(nowSec * 1.9) * 0.07;

      // Lower & flash level-crossing barriers as train passes x = 325 (travelDir ~ 0.78..0.96)
      const nearCrossing = travelDir > 0.72 && travelDir < 0.96;
      const gateTargetZ = nearCrossing ? 0 : 1.15;
      this.scenicTrainRefs.crossingGateLeft.rotation.z = THREE.MathUtils.damp(
        this.scenicTrainRefs.crossingGateLeft.rotation.z,
        gateTargetZ,
        4.5,
        dt
      );
      this.scenicTrainRefs.crossingGateRight.rotation.z = THREE.MathUtils.damp(
        this.scenicTrainRefs.crossingGateRight.rotation.z,
        -gateTargetZ,
        4.5,
        dt
      );
      const flashA = nearCrossing && Math.floor(nowSec * 5) % 2 === 0;
      this.scenicTrainRefs.crossingLightL.emissiveIntensity = flashA ? 2.6 : 0.12;
      this.scenicTrainRefs.crossingLightR.emissiveIntensity = nearCrossing && !flashA ? 2.6 : 0.12;

      if (state.scenicTrain?.viewMode === 'inside') {
        // Warm cozy Inside-Carriage Panoramic Window View!
        this.camTarget.set(0, 1.62, 10);
        this.camera.position.set(0, 2.02, -4.6);
        this.camera.zoom = 3.1;
        this.camera.lookAt(this.camTarget);
        this.camera.updateProjectionMatrix();
        customCamApplied = true;
      } else {
        // Sweeping Outside Scenic Coastway Camera (Beach -> Viaduct -> Tunnel -> Crossing)
        this.camTarget.set(0, 1.25, 2.5);
        effectiveYaw = 0.24;
        effectiveElev = 23.5;
        this.camera.zoom = 0.92;
      }
    } else if (state.scene === 'saundersby' && this.saundersbyRefs) {
      // Walkable Coastal Town Saundersby Isometric Camera + Ocean Waves + Circling Gulls!
      this.saundersbyRefs.oceanMesh.position.y = -0.18 + Math.sin(nowSec * 1.7) * 0.06;
      for (let gi = 0; gi < this.saundersbyRefs.gulls.length; gi++) {
        const gull = this.saundersbyRefs.gulls[gi];
        const ang = nowSec * (0.45 + gi * 0.06) + gi * 1.1;
        gull.position.x = Math.cos(ang) * (18 + gi * 3);
        gull.position.z = 12 + Math.sin(ang) * 10;
        gull.position.y = 8.4 + Math.sin(nowSec * 2.4 + gi) * 0.8;
        gull.rotation.y = -ang;
      }
      _v1.set(this.livePlayerX, 0.85, this.livePlayerZ);
      this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, _v1.x, 8, dt);
      this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, _v1.y, 8, dt);
      this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, _v1.z, 8, dt);
      this.camera.zoom = THREE.MathUtils.damp(this.camera.zoom, 1.16 * this.currentZoom, 5, dt);
    } else if (state.scene !== 'outdoors') {
      _v1.set(this.livePlayerX * 0.35, 0.8, this.livePlayerZ * 0.35);
      this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, _v1.x, 6, dt);
      this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, _v1.y, 6, dt);
      this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, _v1.z, 6, dt);
      this.camera.zoom = 1.44 * this.currentZoom;
    } else {
      const inTaxi = state.activeTaxi?.phase === 'in_ride';
      const followX = inTaxi ? this.taxiVisualX : this.livePlayerX;
      const followZ = inTaxi ? this.taxiVisualZ : this.livePlayerZ;
      const vehHeading = inTaxi ? this.taxiVisualHeading : this.livePlayerHeading;

      // Gently damp behind-the-vehicle yaw when driving (shortest-angle so turns never whip!)
      const desiredDriveYaw = vehHeading + Math.PI;
      if (this.driveCamBlend < 0.02) {
        this.driveYaw = this.currentYaw;
      } else {
        let dDiff = desiredDriveYaw - this.driveYaw;
        while (dDiff > Math.PI) dDiff -= Math.PI * 2;
        while (dDiff < -Math.PI) dDiff += Math.PI * 2;
        this.driveYaw += dDiff * Math.min(1, dt * 3.1);
      }

      // Blend smoothly between isometric yaw and car-centric driving yaw
      let blendDiff = this.driveYaw - this.currentYaw;
      while (blendDiff > Math.PI) blendDiff -= Math.PI * 2;
      while (blendDiff < -Math.PI) blendDiff += Math.PI * 2;
      effectiveYaw = this.currentYaw + blendDiff * this.driveCamBlend;
      effectiveElev = THREE.MathUtils.lerp(34, 24.5, this.driveCamBlend);

      // Speed-based forward look-ahead ahead of vehicle bumper
      const speedNorm = inTaxi ? 0.55 : Math.min(1.0, Math.abs(this.liveSpeedMph) / 36);
      const targetLookAhead = isDrivingVehicle ? 2.4 + speedNorm * 4.8 : 0;
      this.driveLookAheadX = THREE.MathUtils.damp(this.driveLookAheadX, Math.sin(vehHeading) * targetLookAhead, 4.2, dt);
      this.driveLookAheadZ = THREE.MathUtils.damp(this.driveLookAheadZ, Math.cos(vehHeading) * targetLookAhead, 4.2, dt);

      _v1.set(followX + this.driveLookAheadX, 0.85, followZ + this.driveLookAheadZ);
      this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, _v1.x, 9, dt);
      this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, _v1.y, 9, dt);
      this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, _v1.z, 9, dt);

      // Dynamic zoom: pull back smoothly for buses/vans & high speed, zoom closer on foot or when slowing/parking
      const baseFootZoom = 1.18;
      const vehSizeScale = state.vehicleMode === 'bus' ? 0.82 : state.vehicleMode === 'van' ? 0.9 : 0.98;
      const speedZoomOut = speedNorm * 0.14;
      const targetDriveZoom = Math.max(0.74, vehSizeScale - speedZoomOut);
      const desiredZoom = THREE.MathUtils.lerp(baseFootZoom, targetDriveZoom, this.driveCamBlend) * this.currentZoom;
      this.camera.zoom = THREE.MathUtils.damp(this.camera.zoom, desiredZoom, 4.8, dt);

      // Keep live driving headlight point light synced smoothly at 60 FPS
      if (this.playerHeadlightPoint && this.playerHeadlightPoint.intensity > 0) {
        this.playerHeadlightPoint.position.set(followX + Math.sin(vehHeading) * 6.5, 1.5, followZ + Math.cos(vehHeading) * 6.5);
      }
    }

    if (!customCamApplied) {
      const dist = 42;
      this.camera.position.set(
        this.camTarget.x + Math.sin(effectiveYaw) * dist,
        this.camTarget.y + effectiveElev,
        this.camTarget.z + Math.cos(effectiveYaw) * dist
      );
      this.camera.lookAt(this.camTarget);
      this.camera.updateProjectionMatrix();
    }

    if (state.phase === 'playing' && this.lastPhase !== 'playing' && state.scene === 'outdoors') {
      this.camTarget.set(this.livePlayerX, 0.85, this.livePlayerZ);
    }
    this.lastPhase = state.phase;

    // Keep the orthographic camera for interiors, trains and the classic view.
    const usePerspective = state.settings.perspective !== false &&
      (state.scene === 'outdoors' || state.scene === 'saundersby');
    this.activeCamera = this.camera;
    if (usePerspective) {
      const driving = this.driveCamBlend;
      const title = state.phase === 'title' || state.phase === 'loading';
      const zoom = this.currentZoom * THREE.MathUtils.clamp(Math.sqrt(this.perspective.aspect), 0.78, 1.16);
      const range = (title ? 29 : 21 + driving*5) / zoom;
      const rise = title ? 19 : (14.6 - driving*4.35) / zoom;
      this.perspective.position.set(
        this.camTarget.x + Math.sin(effectiveYaw)*range,
        this.camTarget.y + rise,
        this.camTarget.z + Math.cos(effectiveYaw)*range
      );
      this.perspective.lookAt(this.camTarget);
      this.activeCamera = this.perspective;
    }

    // 3. Dynamic Circular Occlusion Cutaway Peephole (detect if any building/overbridge blocks camera->player ray)
    if (state.scene === 'outdoors') {
      const px = state.activeTaxi?.phase === 'in_ride' ? this.taxiVisualX : this.livePlayerX;
      const pz = state.activeTaxi?.phase === 'in_ride' ? this.taxiVisualZ : this.livePlayerZ;
      this.cutawayUniforms.uCutPlayer.value.set(px, 1.25, pz);
      this.cutawayUniforms.uCutCam.value.copy(this.activeCamera.position);

      _v2.set(px - this.activeCamera.position.x, 1.25 - this.activeCamera.position.y, pz - this.activeCamera.position.z);
      let occluded = false;
      // Sample 10 points along camera-to-player segment against buildings & station overbridge
      for (let s = 1; s <= 9 && !occluded; s++) {
        const frac = s * 0.095;
        const sx = this.activeCamera.position.x + _v2.x * frac;
        const sy = this.activeCamera.position.y + _v2.y * frac;
        const sz = this.activeCamera.position.z + _v2.z * frac;
        if (sy > 11.5) continue;
        // Station overbridge check
        if (sx >= 47.0 && sx <= 51.0 && sz >= -65.5 && sz <= -45.0 && sy >= 4.2 && sy <= 7.2) {
          occluded = true;
          break;
        }
        for (let bi = 0; bi < TOWN_BUILDINGS.length; bi++) {
          const b = TOWN_BUILDINGS[bi];
          if (b.id === 'victoria_park' || b.id === 'river_bridge_overlook' || b.id === 'kettle_dog_park' || b.category === 'bus_stop') continue;
          const pad = 0.6;
          if (
            sx >= b.x - b.w * 0.5 - pad &&
            sx <= b.x + b.w * 0.5 + pad &&
            sz >= b.z - b.d * 0.5 - pad &&
            sz <= b.z + b.d * 0.5 + pad &&
            sy <= b.h + 2.4
          ) {
            occluded = true;
            break;
          }
        }
      }
      const targetRadius = occluded ? 3.8 : 0.0;
      this.cutawayUniforms.uCutRadius.value = THREE.MathUtils.damp(this.cutawayUniforms.uCutRadius.value, targetRadius, occluded ? 9.0 : 6.5, dt);
    } else {
      this.cutawayUniforms.uCutRadius.value = 0.0;
    }

    // 4. Animate Outdoor House Christmas Lights (auto-lit at dusk/night when enabled!)
    if (this.outdoorXmasBulbs.length > 0 && state.scene === 'outdoors') {
      const enabled = state.christmasLights?.lightsEnabled !== false;
      const lightsLit = enabled && (this.lastDaylight < 0.72 || !!state.christmasLights?.alwaysOn);
      for (let i = 0; i < this.outdoorXmasBulbs.length; i++) {
        const b = this.outdoorXmasBulbs[i];
        if (!lightsLit) {
          b.mat.emissiveIntensity = 0.06;
          continue;
        }
        let intensity = 1.65;
        if (b.anim === 'twinkling') {
          intensity = 0.45 + 1.55 * (0.5 + 0.5 * Math.sin(nowSec * 5.2 + b.idx * 1.7));
        } else if (b.anim === 'chasing') {
          const wave = ((nowSec * 4.5 - b.idx * 0.35) % 1 + 1) % 1;
          intensity = wave < 0.35 ? 2.2 : 0.22;
        } else if (b.anim === 'glowing') {
          intensity = 0.65 + 1.35 * (0.5 + 0.5 * Math.sin(nowSec * 1.8));
        } else if (b.anim === 'blinking') {
          intensity = Math.floor(nowSec * 2.2 + (b.idx % 2)) % 2 === 0 ? 2.0 : 0.15;
        } else if (b.anim === 'sparkling') {
          const sp = Math.sin(nowSec * 9.5 + b.idx * 2.9) * Math.cos(nowSec * 4.1 + b.idx);
          intensity = sp > 0.45 ? 2.5 : 0.55;
        }
        b.mat.emissiveIntensity = intensity;
      }
    }

    // 5. Animate 5 November Bonfire Flames & Launching/Bursting Fireworks in Victoria Park!
    if (this.bonfireGroup.visible && state.scene === 'outdoors') {
      for (let i = 0; i < this.bonfireFlames.length; i++) {
        const fl = this.bonfireFlames[i];
        const flicker = 0.82 + Math.sin(nowSec * (9.5 + i * 2.1) + i * 1.3) * 0.24;
        fl.scale.set(0.9 + Math.sin(nowSec * 7 + i) * 0.14, flicker, 0.9 + Math.cos(nowSec * 6.5 + i) * 0.14);
      }
      if (this.bonfireLight) {
        this.bonfireLight.intensity = 22 + Math.sin(nowSec * 14) * 5 + Math.cos(nowSec * 8.3) * 3;
      }
      for (let i = 0; i < this.fireworks.length; i++) {
        const fw = this.fireworks[i];
        const t = ((nowSec + fw.phase) % fw.cycle) / fw.cycle;
        if (t < 0.34) {
          // Launching upward
          const p = t / 0.34;
          fw.rocket.visible = true;
          fw.burst.visible = false;
          fw.group.position.set(fw.originX, 1.4 + p * fw.peakY, fw.originZ);
        } else if (t < 0.82) {
          // Starburst expansion in the night sky
          const p = (t - 0.34) / 0.48;
          fw.rocket.visible = false;
          fw.burst.visible = true;
          fw.group.position.set(fw.originX, 1.4 + fw.peakY - p * p * 1.8, fw.originZ);
          const s = 0.25 + p * 3.1;
          fw.burst.scale.setScalar(s);
          fw.burst.rotation.y = p * 1.2;
        } else {
          fw.rocket.visible = false;
          fw.burst.visible = false;
        }
      }
    }

    this.sunLight.position.copy(this.camTarget).add(this.sunlightOffset);
    this.sunLight.target.position.copy(this.camTarget);
    _v3.set(0, 0, 0);

    // Limb swing OR seated bench/sofa pose!
    if (this.playerCharMesh) {
      const ll = this.playerCharMesh.getObjectByName('leftLeg');
      const rl = this.playerCharMesh.getObjectByName('rightLeg');
      const la = this.playerCharMesh.getObjectByName('leftArm');
      const ra = this.playerCharMesh.getObjectByName('rightArm');
      if (!state.seatedAt && state.vehicleMode === 'foot') {
        const walking = this.isMovingFlag;
        this.playerCharMesh.position.y = walking ? 0.036 * (1 - Math.cos(2*this.walkAnimTime)) : 0;
        this.playerCharMesh.rotation.z = walking ? Math.sin(this.walkAnimTime) * 0.029 : 0;
      } else {
        this.playerCharMesh.rotation.z = 0;
      }
      if (state.seatedAt) {
        if (ll) ll.rotation.x = -1.45;
        if (rl) rl.rotation.x = -1.45;
        if (la) la.rotation.x = -0.35;
        if (ra) ra.rotation.x = -0.35;
      } else {
        if (this.isMovingFlag && state.vehicleMode === 'foot') {
          this.walkAnimTime += dt * 11;
        } else {
          this.walkAnimTime = THREE.MathUtils.damp(this.walkAnimTime, 0, 10, dt);
        }
        const swing = this.isMovingFlag && state.vehicleMode === 'foot' ? Math.sin(this.walkAnimTime) * 0.65 : 0;
        if (ll) ll.rotation.x = swing;
        if (rl) rl.rotation.x = -swing;
        if (la) la.rotation.x = -swing * 0.7;
        if (ra) ra.rotation.x = swing * 0.7;
      }
    }

    // 6. Animate Functional Home Fireplace Flames, Sparks & Warm Glow + Live Shower Spray!
    if (state.scene === 'home') {
      const fireOn = !!state.fireplaceOn;
      for (let fi = 0; fi < this.homeFireplaceFlames.length; fi++) {
        const fl = this.homeFireplaceFlames[fi];
        fl.visible = fireOn;
        if (fireOn) {
          const sy = 0.78 + Math.sin(nowSec * (11.5 + fi * 2.4) + fi * 1.7) * 0.34;
          const sx = 0.85 + Math.cos(nowSec * (8.2 + fi * 1.9) + fi) * 0.18;
          fl.scale.set(sx, sy, sx);
          fl.rotation.y = nowSec * 1.4 + fi;
        }
      }
      for (let si = 0; si < this.homeFireplaceSparks.length; si++) {
        const sp = this.homeFireplaceSparks[si];
        sp.visible = fireOn;
        if (fireOn) {
          const phase = (nowSec * 1.35 + si * 0.27) % 1;
          sp.position.y = 0.32 + phase * 0.68;
          sp.scale.setScalar(1.0 - phase * 0.75);
        }
      }
      if (this.homeFireplaceEmberMat) {
        this.homeFireplaceEmberMat.emissiveIntensity = fireOn ? 1.5 + Math.sin(nowSec * 6.5) * 0.35 : 0.0;
      }
      if (this.homeFireplaceLight) {
        this.homeFireplaceLight.intensity = fireOn ? 13.5 + Math.sin(nowSec * 13.5) * 3.2 + Math.cos(nowSec * 7.8) * 1.8 : 0;
      }
      if (this.homeShowerSprayGroup) {
        const spraying = !!state.showerActive;
        this.homeShowerSprayGroup.visible = spraying;
        if (spraying) {
          const drops = this.homeShowerSprayGroup.children;
          for (let di = 0; di < drops.length; di++) {
            const drop = drops[di];
            drop.position.y -= dt * 3.6;
            if (drop.position.y < 0.05) {
              drop.position.y = 1.72;
            }
          }
        }
      }
    }

    // Animate vehicle damage smoke puffs
    if (this.damageSmokeGroup.visible) {
      this.damageSmokeGroup.children.forEach((p, idx) => {
        const phase = (nowSec * 1.4 + idx * 0.25) % 1;
        p.position.y = 1.15 + phase * 1.8;
        p.scale.setScalar(0.7 + phase * 0.9);
      });
    }

    // Pulse beacons & GPS breadcrumb dots
    const pulse = 0.85 + Math.sin(nowSec * 5) * 0.18;
    if (this.taxiPickupBeacon.visible) this.taxiPickupBeacon.scale.setScalar(pulse);
    if (this.scranBeaconRing.visible) this.scranBeaconRing.scale.setScalar(pulse);
    this.stationBoardBeacon.scale.setScalar(pulse);

    for (let i = 0; i < this.gpsDots.length; i++) {
      const d = this.gpsDots[i];
      if (d.visible) {
        const s = 0.82 + Math.sin(nowSec * 6 - i * 0.45) * 0.25;
        d.scale.setScalar(s);
      }
    }

    this.glintsGroup.children.forEach((c, idx) => {
      c.rotation.y += dt * 2.4;
      c.position.y = 0.52 + Math.sin(nowSec * 4 + idx) * 0.14;
    });

    if (state.scene === 'outdoors') {
      // Update 3D British Traffic Signals cycle!
      this.updateTrafficSignals(dt);

      // Animate all 3 Kindlewick Station Platform Trains with smooth arrival braking, REAL sliding double doors & departure!
      for (const pt of this.platformTrains) {
        if (pt.phase === 'arriving') {
          const distToStop = (pt.stopX - pt.x) * pt.dir;
          const desiredSpd = distToStop > 18 ? 13.5 : Math.max(1.2, distToStop * 0.72);
          pt.speed = THREE.MathUtils.damp(pt.speed, desiredSpd, 4.5, dt);
          pt.x += pt.speed * pt.dir * dt;
          pt.doorOpenAmount = THREE.MathUtils.damp(pt.doorOpenAmount, 0, 6, dt);
          if (distToStop <= 0.35) {
            pt.x = pt.stopX;
            pt.speed = 0;
            pt.phase = 'docked';
            pt.dockTimer = 14.0;
          }
        } else if (pt.phase === 'docked') {
          pt.dockTimer -= dt;
          // Slide doors wide open while docked, then smoothly slide shut in the final 2.2 seconds before departure!
          const targetOpen = pt.dockTimer > 2.2 ? 1.0 : 0.0;
          pt.doorOpenAmount = THREE.MathUtils.damp(pt.doorOpenAmount, targetOpen, 4.2, dt);
          if (pt.dockTimer <= 0 && pt.doorOpenAmount < 0.04) {
            pt.doorOpenAmount = 0;
            pt.phase = 'departing';
          }
        } else {
          pt.doorOpenAmount = 0;
          pt.speed = THREE.MathUtils.damp(pt.speed, 14.5, 1.4, dt);
          pt.x += pt.speed * pt.dir * dt;
          if (pt.dir > 0 && pt.x > 132) {
            pt.x = -128;
            pt.phase = 'arriving';
          } else if (pt.dir < 0 && pt.x < -128) {
            pt.x = 132;
            pt.phase = 'arriving';
          }
        }
        pt.mesh.position.x = pt.x;
        // Apply physical sliding offset to every double-leaf door pair along the train!
        const slideOffset = pt.doorOpenAmount * 0.42;
        for (const dp of pt.doorPairs) {
          dp.left.position.x = dp.baseLeftX - slideOffset;
          dp.right.position.x = dp.baseRightX + slideOffset;
        }
      }

      // Animate Station Platform Ticket Gates smoothly!
      if (this.stationGateLeft && this.stationGateRight) {
        this.stationGateOpenAmt = THREE.MathUtils.damp(this.stationGateOpenAmt, state.stationGateOpen ? 1 : 0, 6.5, dt);
        this.stationGateLeft.rotation.y = -this.stationGateOpenAmt * 1.45;
        this.stationGateRight.rotation.y = this.stationGateOpenAmt * 1.45;
      }

      // Gentle river & Victoria Park pond shimmer (water cleanly elevated at y=0.25 above basin — zero z-fighting!)
      if (this.riverWaterMesh) {
        this.waterNormals.offset.y = nowSec * 0.041;
        this.waterNormals.offset.x = nowSec * 0.017;
        this.riverWaterMesh.position.y = 0.04 + Math.sin(nowSec * 1.8) * 0.025;
      }
      if (this.parkPondMesh) {
        this.parkPondMesh.position.y = 0.25 + Math.sin(nowSec * 2.1) * 0.006;
      }
      this.ducksGroup.children.forEach((d, idx) => {
        d.position.y = 0.33 + Math.sin(nowSec * 2.8 + idx * 1.3) * 0.025;
        d.rotation.y += dt * 0.25;
      });

      // 14 Animated City-Wide Pigeons: pecking on paths, scattering into flight when player approaches!
      for (let pi = 0; pi < this.pigeons.length; pi++) {
        const pg = this.pigeons[pi];
        const dPlayer = Math.hypot(this.livePlayerX - pg.x, this.livePlayerZ - pg.z);
        if (pg.state === 'pecking') {
          pg.group.rotation.x = Math.sin(nowSec * 5.2 + pg.phase) > 0.72 ? 0.42 : 0.0;
          pg.wingL.rotation.z = 0;
          pg.wingR.rotation.z = 0;
          if (dPlayer < 4.5) {
            pg.state = 'flying';
            pg.timer = 4.2 + (pi % 3) * 1.1;
            const awayAng = Math.atan2(pg.x - this.livePlayerX, pg.z - this.livePlayerZ) + ((pi % 2) * 0.6 - 0.3);
            pg.vx = Math.sin(awayAng) * 5.4;
            pg.vz = Math.cos(awayAng) * 5.4;
            pg.vy = 4.4;
          }
        } else {
          pg.timer -= dt;
          const flap = Math.sin(nowSec * 24 + pg.phase) * 0.85;
          pg.wingL.rotation.z = flap;
          pg.wingR.rotation.z = -flap;
          pg.group.rotation.x = 0.1;
          if (pg.timer > 1.8) {
            pg.x += pg.vx * dt;
            pg.z += pg.vz * dt;
            pg.y = Math.min(7.5, pg.y + pg.vy * dt);
            pg.vy = THREE.MathUtils.damp(pg.vy, 0.2, 1.8, dt);
          } else {
            pg.x = THREE.MathUtils.damp(pg.x, pg.homeX, 1.9, dt);
            pg.z = THREE.MathUtils.damp(pg.z, pg.homeZ, 1.9, dt);
            pg.y = THREE.MathUtils.damp(pg.y, 0.16, 2.2, dt);
            if (pg.timer <= 0 && pg.y < 0.24) {
              pg.y = 0.16;
              pg.state = 'pecking';
            }
          }
          pg.group.rotation.y = Math.atan2(pg.vx, pg.vz);
        }
        pg.group.position.set(pg.x, pg.y, pg.z);
      }

      // Occasional thunderstorm lightning flash
      if (state.weather === 'Stormy') {
        this.lightningCooldown -= dt;
        if (this.lightningCooldown <= 0) {
          this.flash = 2.5;
          this.lightningCooldown = 5 + Math.random() * 8;
        }
        this.sunLight.intensity = this.baseSunIntensity + this.flash;
        this.flash *= Math.exp(-dt*10);
      }

      // Smart Multi-Lane NPC Traffic AI: obeys Red/Amber Signals + full 2D cross-intersection car-to-car avoidance + Night Police Patrols!
      const px = this.livePlayerX;
      const pz = this.livePlayerZ;
      const lateNight = state.hour >= 23 || state.hour < 5;
      const policePulse = Math.floor(nowSec * 6.5) % 2 === 0;
      const getLaneCoords = (lane: typeof this.trafficCars[0]['lane'], pos: number, dir: number) => {
        if (lane === 'high') return { x: pos, z: dir > 0 ? 1.8 : -1.8, fwdX: dir, fwdZ: 0, axis: 'ew' as const, min: -100, max: 100 };
        if (lane === 'mill') return { x: pos, z: dir > 0 ? 29.6 : 26.4, fwdX: dir, fwdZ: 0, axis: 'ew' as const, min: -100, max: 100 };
        if (lane === 'church') return { x: pos, z: dir > 0 ? -24.4 : -27.6, fwdX: dir, fwdZ: 0, axis: 'ew' as const, min: -100, max: 100 };
        if (lane === 'riverside') return { x: pos, z: dir > 0 ? 57.6 : 54.4, fwdX: dir, fwdZ: 0, axis: 'ew' as const, min: -100, max: 100 };
        if (lane === 'station') return { x: dir > 0 ? 29.7 : 26.3, z: pos, fwdX: 0, fwdZ: dir, axis: 'ns' as const, min: -30, max: 58 };
        if (lane === 'kettle') return { x: dir > 0 ? -26.4 : -29.6, z: pos, fwdX: 0, fwdZ: dir, axis: 'ns' as const, min: -28, max: 58 };
        if (lane === 'west_ring') return { x: dir > 0 ? -68.4 : -71.6, z: pos, fwdX: 0, fwdZ: dir, axis: 'ns' as const, min: -28, max: 58 };
        return { x: dir > 0 ? 69.6 : 66.4, z: pos, fwdX: 0, fwdZ: dir, axis: 'ns' as const, min: -28, max: 58 };
      };

      this.trafficCars.forEach((tc, tcIdx) => {
        // Thin out civilian traffic late at night while keeping Kindlewick Police Patrols visibly cruising with flashing lightbars!
        if (tc.kind === 'police') {
          tc.mesh.visible = true;
          const bLamp = tc.mesh.getObjectByName('policeLightBlue') as THREE.Mesh | undefined;
          const rLamp = tc.mesh.getObjectByName('policeLightRed') as THREE.Mesh | undefined;
          const nightActive = state.hour >= 20 || state.hour < 6;
          if (bLamp) (bLamp.material as THREE.MeshStandardMaterial).emissiveIntensity = nightActive ? (policePulse ? 3.2 : 0.25) : 0.35;
          if (rLamp) (rLamp.material as THREE.MeshStandardMaterial).emissiveIntensity = nightActive ? (!policePulse ? 3.2 : 0.25) : 0.35;
        } else if (lateNight && tcIdx % 2 === 1) {
          tc.mesh.visible = false;
          return;
        } else {
          tc.mesh.visible = true;
        }

        const cur = getLaneCoords(tc.lane, tc.pos, tc.dir);
        const { x: curX, z: curZ, fwdX, fwdZ, axis, min, max } = cur;

        // Check if player or player's car is right in front of this NPC vehicle
        const dxP = px - curX;
        const dzP = pz - curZ;
        const aheadDist = dxP * fwdX + dzP * fwdZ;
        const sideDist = Math.abs(dxP * -fwdZ + dzP * fwdX);
        let blocked = aheadDist > 1.6 && aheadDist < 7.8 && sideDist < 2.4;

        // Obey Traffic Signals! Stop cleanly behind the white stop line when Red or Amber!
        if (!blocked && state.settings.trafficSignalsEnabled !== false) {
          const aspect = this.getSignalAspect(axis);
          if (aspect === 'red' || aspect === 'amber' || aspect === 'red_amber') {
            for (const sig of this.trafficSignals) {
              const sdx = sig.x - curX;
              const sdz = sig.z - curZ;
              const aheadS = sdx * fwdX + sdz * fwdZ;
              const latS = Math.abs(sdx * -fwdZ + sdz * fwdX);
              if (latS < 3.8 && aheadS > 4.6 && aheadS < 11.4) {
                blocked = true;
                break;
              }
            }
          }
        }

        // Full 2D car-to-car separation against ALL other traffic cars (same lane AND cross-intersections!)
        if (!blocked) {
          for (const other of this.trafficCars) {
            if (other === tc) continue;
            const ox = other.mesh.position.x;
            const oz = other.mesh.position.z;
            const dxO = ox - curX;
            const dzO = oz - curZ;
            const aheadO = dxO * fwdX + dzO * fwdZ;
            const sideO = Math.abs(dxO * -fwdZ + dzO * fwdX);
            if (aheadO > 0.8 && aheadO < 9.2 && sideO < 2.9) {
              blocked = true;
              break;
            }
          }
        }

        // Also yield to active Kettle Cab if right ahead
        if (!blocked && this.taxiMesh && this.taxiMesh.visible) {
          const dxT = this.taxiMesh.position.x - curX;
          const dzT = this.taxiMesh.position.z - curZ;
          const aheadT = dxT * fwdX + dzT * fwdZ;
          const sideT = Math.abs(dxT * -fwdZ + dzT * fwdX);
          if (aheadT > 1.2 && aheadT < 8.2 && sideT < 2.6) {
            blocked = true;
          }
        }

        tc.stoppedForPlayer = blocked;
        const targetSpd = blocked ? 0 : tc.maxSpeed;
        tc.curSpeed = THREE.MathUtils.damp(tc.curSpeed, targetSpd, blocked ? 5.6 : 3.2, dt);
        tc.pos += tc.curSpeed * tc.dir * dt;

        if (tc.pos > max) tc.pos = min;
        if (tc.pos < min) tc.pos = max;

        const nextPos = getLaneCoords(tc.lane, tc.pos, tc.dir);
        tc.mesh.position.set(nextPos.x, 0.14, nextPos.z);
        tc.mesh.rotation.y =
          nextPos.axis === 'ew'
            ? tc.dir > 0
              ? Math.PI / 2
              : -Math.PI / 2
            : tc.dir > 0
            ? 0
            : Math.PI;
      });

      // Named Street Citizens: smart collision-aware walking (strictly obey red/amber traffic lights, smoothly sidestep obstacles, never stuck!)
      const crossLinesX = [-100, -70, -28, 0, 28, 68, 100];
      const crossLinesZ = [-26, 0, 28, 55.2];
      if (state.settings.showPeople) {
        this.walkers.forEach((w) => {
          const distToPlayer = Math.hypot(px - w.x, pz - w.z);
          let waitingForPlayer = distToPlayer < 2.2;
          let waitingAtSignal = false;
          let waitingForCar = false;

          // Strictly obey traffic lights at road crossings: wait calmly on kerb whenever cross-traffic is green, amber, or red-amber!
          if (!waitingForPlayer && state.settings.trafficSignalsEnabled !== false) {
            if (w.axis === 'x') {
              const nsAspect = this.getSignalAspect('ns');
              if (nsAspect !== 'red') {
                for (const rx of crossLinesX) {
                  const distToKerb = (rx - w.x) * w.dir;
                  if (distToKerb > 3.55 && distToKerb < 5.25) {
                    waitingAtSignal = true;
                    break;
                  }
                }
              }
            } else {
              const ewAspect = this.getSignalAspect('ew');
              if (ewAspect !== 'red') {
                for (const rz of crossLinesZ) {
                  const distToKerb = (rz - w.z) * w.dir;
                  if (distToKerb > 3.55 && distToKerb < 5.25) {
                    waitingAtSignal = true;
                    break;
                  }
                }
              }
            }
          }

          // Check if a moving traffic car or active cab is right in their path — wait politely!
          if (!waitingForPlayer && !waitingAtSignal) {
            const lookAheadX = w.x + (w.axis === 'x' ? w.dir * 1.55 : 0);
            const lookAheadZ = w.z + (w.axis === 'z' ? w.dir * 1.55 : 0);
            const carAhead = this.resolveDynamicVehiclesCollision(lookAheadX, lookAheadZ, 0.72, false);
            if (carAhead.hit) {
              waitingForCar = true;
            }
          }

          const paused = waitingForPlayer || waitingAtSignal || waitingForCar;
          let nx = w.x;
          let nz = w.z;

          if (!paused) {
            if (w.sidestepTimer > 0) w.sidestepTimer = Math.max(0, w.sidestepTimer - dt);
            const step = w.speed * w.dir * dt;
            const targetAxisPos = w.pos + step;
            const targetLane = w.fixed + (w.sidestepTimer > 0 ? w.sidestepDir * 1.05 : 0);
            const candX = w.axis === 'x' ? targetAxisPos : THREE.MathUtils.damp(w.x, targetLane, 4.5, dt);
            const candZ = w.axis === 'z' ? targetAxisPos : THREE.MathUtils.damp(w.z, targetLane, 4.5, dt);

            const col = resolveWorldCollision(candX, candZ, 0.48, state.ownedVehicles, state.activeVehicleId);
            const dyn = this.resolveDynamicVehiclesCollision(col.x, col.z, 0.48, false);

            nx = dyn.x;
            nz = dyn.z;
            const movedDist = Math.hypot(nx - w.x, nz - w.z);

            if ((col.hit || dyn.hit) && movedDist < Math.abs(step) * 0.38) {
              w.stuckTimer += dt;
              if (w.sidestepTimer <= 0 && w.stuckTimer > 0.14) {
                // First try smoothly sidestepping around the lamppost/bus stop/parked car!
                w.sidestepDir = w.sidestepDir === 0 ? 1 : -w.sidestepDir;
                w.sidestepTimer = 1.35;
              } else if (w.stuckTimer > 0.65) {
                // If still genuinely boxed in, turn smoothly around and clear sidestep!
                w.dir *= -1;
                w.sidestepDir = 0;
                w.sidestepTimer = 0;
                w.stuckTimer = 0;
              }
            } else {
              w.stuckTimer = 0;
              w.pos = w.axis === 'x' ? nx : nz;
              if (w.pos > w.max) w.dir = -1;
              if (w.pos < w.min) w.dir = 1;
              w.walkPhase += dt * (w.speed * 5.2);
            }
          } else {
            // Even while paused, ensure a car never pushes through an NPC
            const dyn = this.resolveDynamicVehiclesCollision(w.x, w.z, 0.48, false);
            nx = dyn.x;
            nz = dyn.z;
          }

          w.x = nx;
          w.z = nz;
          w.mesh.position.set(nx, 0.14, nz);

          // Face the crossing calmly when waiting at red traffic lights; face player when greeting them!
          const walkHeading =
            w.axis === 'x' ? (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : w.dir > 0 ? 0 : Math.PI;
          const targetRot = waitingForPlayer ? Math.atan2(px - nx, pz - nz) : walkHeading;
          let diff = targetRot - w.mesh.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          w.mesh.rotation.y += diff * Math.min(1, dt * 8);

          const swing = paused ? 0 : Math.sin(w.walkPhase) * 0.58;
          const ll = w.mesh.getObjectByName('leftLeg');
          const rl = w.mesh.getObjectByName('rightLeg');
          const la = w.mesh.getObjectByName('leftArm');
          const ra = w.mesh.getObjectByName('rightArm');
          if (ll) ll.rotation.x = swing;
          if (rl) rl.rotation.x = -swing;
          if (la) la.rotation.x = -swing * 0.65;
          if (ra) ra.rotation.x = swing * 0.65;
        });
      }
    }

    if ((this.weatherParticles.visible || this.rain.visible) && state.scene === 'outdoors') {
      const drops = this.weatherParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const streaks = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute;
      const a = drops.array;
      const storm = state.weather === 'Stormy';
      const speed = this.rain.visible ? (storm ? 30 : 22) : this.weatherMode === 'snow' ? 3.2 : 2.2;
      const wind = storm ? 8 : this.rain.visible ? 3.1 : 1.3;
      // Wrap around the player even after instant travel or a camera change.
      for (let j = 0; j < drops.count; j++) {
        const i = 3*j;
        a[i] += (wind + Math.sin(nowSec + j)*0.65)*dt;
        a[i+1] -= speed*dt;
        if (a[i+1] < 0 || Math.abs(a[i]-this.camTarget.x)>26 || Math.abs(a[i+2]-this.camTarget.z)>26) {
          a[i] = this.camTarget.x + (Math.random()-0.5)*48;
          a[i+1] = a[i+1]<0 ? 15 : Math.random()*15;
          a[i+2] = this.camTarget.z + (Math.random()-0.5)*48;
        }
        if (this.rain.visible) {
          streaks.setXYZ(2*j, a[i], a[i+1], a[i+2]);
          streaks.setXYZ(2*j+1, a[i]-wind*0.025, a[i+1]+speed*0.025, a[i+2]);
        }
      }
      if (this.rain.visible) streaks.needsUpdate = true;
      else {
        drops.needsUpdate = true;
        (this.weatherParticles.material as THREE.PointsMaterial).size = usePerspective ? 0.105 : 2.2;
      }
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.glass.dispose();
    this.waterNormals.dispose();
    this.rain.geometry.dispose();
    (this.rain.material as THREE.Material).dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    _v2.set(0, 0, 0);
  }
}

export class CharacterPreviewRenderer {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmrem: THREE.PMREMGenerator;
  private charGroup: THREE.Group | null = null;
  private yaw = 0.3;
  private targetYaw = 0.3;
  private disposed = false;
  private rafId = 0;
  private isSoftwareGl: boolean;

  constructor(container: HTMLElement, cfg: CharacterConfig) {
    this.container = container;
    const testCanvas = document.createElement('canvas');
    const glCtx = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    this.isSoftwareGl = glCtx ? detectSoftwareGL(glCtx) : false;

    this.renderer = new THREE.WebGLRenderer({ antialias: !this.isSoftwareGl, alpha: true });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || 300, container.clientHeight || 360);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const w = container.clientWidth || 300;
    const h = Math.max(1, container.clientHeight || 360);
    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    this.camera.position.set(0, 1.45, 4.1);
    this.camera.lookAt(0, 1.0, 0);

    const hemi = new THREE.HemisphereLight('#ffffff', '#8c7a6b', 1.1);
    const dir = new THREE.DirectionalLight('#fff8eb', 1.2);
    dir.position.set(3, 6, 4);
    this.scene.add(hemi, dir);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: '#d8d0c0', roughness: 0.8 })
    );
    ped.position.y = -0.07;
    this.scene.add(ped);

    this.updateCharacter(cfg);
    this.startLoop();
  }

  public updateCharacter(cfg: CharacterConfig) {
    if (this.charGroup) this.scene.remove(this.charGroup);
    this.charGroup = buildCharacterMesh(cfg);
    this.charGroup.rotation.y = this.yaw;
    this.scene.add(this.charGroup);
  }

  public spinBy(deltaRad: number) {
    this.targetYaw += deltaRad;
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      this.yaw += (this.targetYaw - this.yaw) * 0.14;
      if (this.charGroup) {
        this.charGroup.rotation.y = this.yaw;
      }
      this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) {
        window.setTimeout(() => {
          this.rafId = requestAnimationFrame(tick);
        }, 80);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
