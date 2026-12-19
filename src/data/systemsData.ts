import { BillingCycle, DoorstepDeliveryTier, KettleNetPlanId, Season, Weather } from '../types/game';

export interface CouponCodeDef {
  code: string;
  title: string;
  description: string;
  apps: ('all' | 'scran' | 'doorstep' | 'kettle_cabs' | 'kettlenet' | 'recharge' | 'bills' | 'phone_store' | 'public_garage')[];
  type: 'percent' | 'flat';
  value: number; // e.g., 20 for 20% or 5 for £5
  maxDiscount?: number;
  minSpend: number;
  minCreditScore?: number;
}

export const COUPON_CODES: CouponCodeDef[] = [
  {
    code: 'WELCOME20',
    title: 'Welcome to Kindlewick 20% Off',
    description: '20% off any order across all apps (up to £25 off).',
    apps: ['all'],
    type: 'percent',
    value: 20,
    maxDiscount: 25,
    minSpend: 3,
  },
  {
    code: 'SCRAN25',
    title: 'Scran Feast Deal',
    description: '25% off hot food & takeaway orders over £8.',
    apps: ['scran'],
    type: 'percent',
    value: 25,
    maxDiscount: 15,
    minSpend: 8,
  },
  {
    code: 'DOOR15',
    title: 'Doorstep Home Decor',
    description: '15% off furniture & luxury home upgrades.',
    apps: ['doorstep'],
    type: 'percent',
    value: 15,
    maxDiscount: 120,
    minSpend: 15,
  },
  {
    code: 'CABFREE',
    title: 'Kindlewick Cabs Saver',
    description: '£2.50 flat off any Kettle Cab ride.',
    apps: ['kettle_cabs'],
    type: 'flat',
    value: 2.5,
    minSpend: 3,
  },
  {
    code: 'NETSAVE',
    title: 'KettleNet Fibre Promo',
    description: '20% off any Monthly, Quarterly, or Yearly broadband plan.',
    apps: ['kettlenet'],
    type: 'percent',
    value: 20,
    maxDiscount: 60,
    minSpend: 10,
  },
  {
    code: 'RECHARGE15',
    title: '5G Prepaid Booster',
    description: '15% off any mobile SIM recharge pack.',
    apps: ['recharge'],
    type: 'percent',
    value: 15,
    maxDiscount: 25,
    minSpend: 3,
  },
  {
    code: 'BILL5',
    title: 'Bill Pay Cashback',
    description: '£5 instant discount on bills over £15.',
    apps: ['bills'],
    type: 'flat',
    value: 5,
    minSpend: 15,
  },
  {
    code: 'TECH10',
    title: 'KettleTech Upgrade',
    description: '10% off flagship smartphones.',
    apps: ['phone_store'],
    type: 'percent',
    value: 10,
    maxDiscount: 150,
    minSpend: 100,
  },
  {
    code: 'PARK20',
    title: 'Garage Park Saver',
    description: '20% off Kindlewick Public Car Garage passes.',
    apps: ['public_garage'],
    type: 'percent',
    value: 20,
    maxDiscount: 20,
    minSpend: 2,
  },
  {
    code: 'KETTLEVIP',
    title: 'High Credit VIP (30% Off)',
    description: '30% off everywhere for citizens with 650+ Credit Score.',
    apps: ['all'],
    type: 'percent',
    value: 30,
    maxDiscount: 200,
    minSpend: 5,
    minCreditScore: 650,
  },
];

export function evaluateCoupon(
  codeRaw: string,
  app: CouponCodeDef['apps'][number],
  subtotal: number,
  creditScore: number
): { valid: boolean; discount: number; reason?: string; coupon?: CouponCodeDef } {
  const code = codeRaw.trim().toUpperCase();
  if (!code) return { valid: false, discount: 0, reason: 'Enter a coupon code' };
  const c = COUPON_CODES.find((x) => x.code === code);
  if (!c) return { valid: false, discount: 0, reason: 'Invalid coupon code' };
  if (!c.apps.includes('all') && !c.apps.includes(app)) {
    return { valid: false, discount: 0, reason: `Not valid in this app (try ${c.apps.join(', ')})` };
  }
  if (subtotal < c.minSpend) {
    return { valid: false, discount: 0, reason: `Minimum spend £${c.minSpend.toFixed(2)} required` };
  }
  if (c.minCreditScore && creditScore < c.minCreditScore) {
    return { valid: false, discount: 0, reason: `Requires ${c.minCreditScore}+ Credit Score` };
  }
  let discount = c.type === 'percent' ? (subtotal * c.value) / 100 : c.value;
  if (c.maxDiscount) discount = Math.min(discount, c.maxDiscount);
  discount = Math.min(subtotal, Math.round(discount * 100) / 100);
  return { valid: true, discount, coupon: c };
}

export interface MobileRechargePlanDef {
  id: string;
  name: string;
  tagline: string;
  price: number;
  validityDays: number;
  dataGbPerDay: number;
  is5G: boolean;
  badge?: string;
  perks: string[];
  accent: string;
}

export const MOBILE_RECHARGE_PLANS: MobileRechargePlanDef[] = [
  {
    id: 'booster_3d',
    name: 'Quick Data Top-Up',
    tagline: 'Emergency 4G/5G bridge pack',
    price: 3.5,
    validityDays: 3,
    dataGbPerDay: 1.5,
    is5G: false,
    perks: ['1.5 GB/day high-speed data', 'Unlimited local calls', 'Instant SIM activation'],
    accent: '#0284c7',
  },
  {
    id: 'weekly_7d',
    name: 'Weekly Essential',
    tagline: 'Great for 7 days around Kindlewick',
    price: 8.0,
    validityDays: 7,
    dataGbPerDay: 2.0,
    is5G: true,
    perks: ['2 GB/day True 5G', 'Unlimited UK calls & SMS', 'Free Kindlewick Cabs data'],
    accent: '#15803d',
  },
  {
    id: 'monthly_5g',
    name: 'Unlimited 5G Monthly',
    tagline: 'Most popular 30-day all-rounder',
    price: 18.0,
    validityDays: 30,
    dataGbPerDay: 5.0,
    is5G: true,
    badge: 'Best Seller',
    perks: ['5 GB/day Ultra 5G', 'Zero-buffering Scran & Maps', '+3% UPI recharge reward'],
    accent: '#2563eb',
  },
  {
    id: 'ott_entertainment',
    name: '5G + OTT Cinema Pack',
    tagline: 'Entertainment + happiness boost',
    price: 26.0,
    validityDays: 30,
    dataGbPerDay: 10.0,
    is5G: true,
    badge: '+10 Happiness',
    perks: ['10 GB/day Priority 5G', 'KettleFlix & Music bundled', '+10 Instant Happiness boost'],
    accent: '#7c3aed',
  },
  {
    id: 'annual_365',
    name: 'Annual Super Saver',
    tagline: 'Pay once, stay connected all year',
    price: 149.0,
    validityDays: 365,
    dataGbPerDay: 15.0,
    is5G: true,
    badge: 'Save 31%',
    perks: ['365 days non-stop True 5G', 'International Roaming Ready', '+15 Credit Score boost'],
    accent: '#b45309',
  },
];

export interface KettleNetPlanDef {
  id: KettleNetPlanId;
  name: string;
  speedMbps: number;
  uploadMbps: number;
  monthlyPrice: number;
  badge?: string;
  router: string;
  perks: string[];
  accent: string;
}

export const KETTLENET_PLANS: KettleNetPlanDef[] = [
  {
    id: 'fibre_36',
    name: 'KettleNet Fibre 36',
    speedMbps: 36,
    uploadMbps: 12,
    monthlyPrice: 22,
    router: 'KettleHub Standard Wi-Fi 5',
    perks: ['Unlimited home data', 'Keeps apps online at home', 'Free installation'],
    accent: '#0369a1',
  },
  {
    id: 'fibre_150',
    name: 'KettleNet Fibre 150',
    speedMbps: 150,
    uploadMbps: 50,
    monthlyPrice: 32,
    badge: 'Popular',
    router: 'KettleHub Dual-Band Wi-Fi 6',
    perks: ['4K streaming & remote work', 'Boosts home comfort +0.3★', '24/7 Kindlewick engineer support'],
    accent: '#15803d',
  },
  {
    id: 'superfast_500',
    name: 'Superfast 500 Full Fibre',
    speedMbps: 500,
    uploadMbps: 150,
    monthlyPrice: 44,
    badge: 'Pro Choice',
    router: 'KettleMesh Wi-Fi 6E Pro',
    perks: ['Boosts Business awareness +15%', 'Zero latency gaming & video calls', 'Boosts home comfort +0.6★'],
    accent: '#4f46e5',
  },
  {
    id: 'gigabit_1000',
    name: 'Gigabit HyperFibre 1000',
    speedMbps: 1000,
    uploadMbps: 500,
    monthlyPrice: 62,
    badge: 'Ultra Luxury',
    router: 'KettleMesh Tri-Band Wi-Fi 7',
    perks: ['1 Gbps symmetrical fibre', 'Boosts Tenant rent appeal +10%', '+12 Happiness · +1.0★ Comfort'],
    accent: '#b45309',
  },
];

export function getKettleNetCyclePrice(monthlyPrice: number, cycle: BillingCycle): { total: number; days: number; savingsPct: number } {
  if (cycle === 'yearly') {
    return { total: Math.round(monthlyPrice * 12 * 0.78 * 100) / 100, days: 365, savingsPct: 22 };
  }
  if (cycle === 'quarterly') {
    return { total: Math.round(monthlyPrice * 3 * 0.9 * 100) / 100, days: 90, savingsPct: 10 };
  }
  return { total: monthlyPrice, days: 30, savingsPct: 0 };
}

export const DOORSTEP_DELIVERY_TIERS: {
  id: DoorstepDeliveryTier;
  name: string;
  etaLabel: string;
  etaHours: number;
  fee: number;
  desc: string;
}[] = [
  {
    id: 'free',
    name: 'Free Economy Delivery',
    etaLabel: '3–9 Days',
    etaHours: 96, // 4 in-game days
    fee: 0,
    desc: 'Zero delivery fee — dispatched via consolidated Kindlewick freight van.',
  },
  {
    id: 'standard',
    name: 'Standard 24-Hour Delivery',
    etaLabel: '24 Hours',
    etaHours: 24,
    fee: 4.99,
    desc: 'Next-day guaranteed drop straight to your Doorstep storage.',
  },
  {
    id: 'express',
    name: 'Express 1-Hour Courier',
    etaLabel: '1 Hour',
    etaHours: 1,
    fee: 12.99,
    desc: 'Priority white-glove courier straight to your flat within the hour!',
  },
];

export interface InternationalDestination {
  id: string;
  country: string;
  city: string;
  flag: string;
  flightCost: number;
  durationHrs: number;
  happinessBoost: number;
  souvenir: string;
  tagline: string;
  bg: string;
}

export const INTERNATIONAL_DESTINATIONS: InternationalDestination[] = [
  {
    id: 'paris',
    country: 'France',
    city: 'Paris',
    flag: '🇫🇷',
    flightCost: 145,
    durationHrs: 4,
    happinessBoost: 24,
    souvenir: 'Mini Eiffel Tower & Macarons',
    tagline: 'Eurostar & croissants by the Seine.',
    bg: '#1e3a8a',
  },
  {
    id: 'goa',
    country: 'India',
    city: 'Goa',
    flag: '🇮🇳',
    flightCost: 390,
    durationHrs: 8,
    happinessBoost: 35,
    souvenir: 'Handcrafted Goan Shell Lamp',
    tagline: 'Golden beaches, spice markets & coastal sunsets.',
    bg: '#0f766e',
  },
  {
    id: 'dubai',
    country: 'UAE',
    city: 'Dubai',
    flag: '🇦🇪',
    flightCost: 460,
    durationHrs: 7,
    happinessBoost: 38,
    souvenir: '24K Gold Souk Lantern',
    tagline: 'Skyscrapers, desert dunes & luxury shopping.',
    bg: '#b45309',
  },
  {
    id: 'tokyo',
    country: 'Japan',
    city: 'Tokyo',
    flag: '🇯🇵',
    flightCost: 680,
    durationHrs: 11,
    happinessBoost: 48,
    souvenir: 'Shibuya Ceramic Ramen Set',
    tagline: 'Bullet trains, neon alleys & cherry blossoms.',
    bg: '#9f1239',
  },
  {
    id: 'newyork',
    country: 'USA',
    city: 'New York',
    flag: '🇺🇸',
    flightCost: 590,
    durationHrs: 9,
    happinessBoost: 44,
    souvenir: 'Manhattan Skyline Snowglobe',
    tagline: 'Broadway lights, yellow cabs & Central Park.',
    bg: '#312e81',
  },
];

// =========================================================================
// ROAD-NETWORK TURN-BY-TURN ROUTER (Matches TownEngine 3D Roads!)
// Roads:
//   Vertical: Kindlewick St (x = -28), Market St (x = 0), Station Rd (x = 28)
//   Horizontal: Church Ln (z = -26), High St (z = 0), Mill Rd (z = 28)
//   West High St extends to x = -56, East High St extends to x = 52
//   Station Approach extends north at x = 34..38, z = -37
// =========================================================================

interface RoadNode {
  id: string;
  x: number;
  z: number;
  streetName: string;
}

const ROAD_NODES: RoadNode[] = [
  // West Ring Avenue (x = -70)
  { id: 'w_chu', x: -70, z: -26, streetName: 'West Ring & Church Ln' },
  { id: 'w_high', x: -70, z: 0, streetName: 'West Ring & High St' },
  { id: 'w_mill', x: -70, z: 28, streetName: 'West Ring & Mill Rd' },
  { id: 'w_south', x: -70, z: 56, streetName: 'West Ring & Riverside Blvd' },

  // Kindlewick (x = -28)
  { id: 'ket_chu', x: -28, z: -26, streetName: 'Kindlewick St & Church Ln' },
  { id: 'ket_high', x: -28, z: 0, streetName: 'Kindlewick St & High St' },
  { id: 'ket_mill', x: -28, z: 28, streetName: 'Kindlewick St & Mill Rd' },
  { id: 'ket_south', x: -28, z: 56, streetName: 'Kindlewick St & Riverside Blvd' },

  // Market Street (x = 0)
  { id: 'mkt_chu', x: 0, z: -26, streetName: 'Market St & Church Ln' },
  { id: 'mkt_high', x: 0, z: 0, streetName: 'Market St & High St' },
  { id: 'mkt_mill', x: 0, z: 28, streetName: 'Market St & Mill Rd' },
  { id: 'mkt_south', x: 0, z: 56, streetName: 'Market St & Riverside Blvd' },
  { id: 'river_bridge', x: 0, z: 62, streetName: 'Kindlewick River Bridge' },

  // Station Road (x = 28)
  { id: 'sta_rail', x: 28, z: -37, streetName: 'Station Forecourt' },
  { id: 'sta_chu', x: 28, z: -26, streetName: 'Station Rd & Church Ln' },
  { id: 'sta_high', x: 28, z: 0, streetName: 'Station Rd & High St' },
  { id: 'sta_mill', x: 28, z: 28, streetName: 'Station Rd & Mill Rd' },
  { id: 'sta_south', x: 28, z: 56, streetName: 'Station Rd & Riverside Blvd' },

  // East Ring Avenue (x = 68)
  { id: 'e_chu', x: 68, z: -26, streetName: 'East Ring & Church Ln' },
  { id: 'e_high', x: 68, z: 0, streetName: 'East Ring & High St' },
  { id: 'e_mill', x: 68, z: 28, streetName: 'East Ring & Mill Rd' },
  { id: 'e_south', x: 68, z: 56, streetName: 'East Ring & Riverside Blvd' },
];

const ROAD_EDGES: [string, string, string][] = [
  // East-West: Church Lane (z = -26)
  ['w_chu', 'ket_chu', 'Church Lane West'],
  ['ket_chu', 'mkt_chu', 'Church Lane'],
  ['mkt_chu', 'sta_chu', 'Church Lane'],
  ['sta_chu', 'e_chu', 'Church Lane East'],

  // East-West: High Street (z = 0)
  ['w_high', 'ket_high', 'High Street West'],
  ['ket_high', 'mkt_high', 'High Street'],
  ['mkt_high', 'sta_high', 'High Street'],
  ['sta_high', 'e_high', 'High Street East'],

  // East-West: Mill Road (z = 28)
  ['w_mill', 'ket_mill', 'Mill Road West'],
  ['ket_mill', 'mkt_mill', 'Mill Road'],
  ['mkt_mill', 'sta_mill', 'Mill Road'],
  ['sta_mill', 'e_mill', 'Mill Road East'],

  // East-West: Riverside Boulevard (z = 56)
  ['w_south', 'ket_south', 'Riverside Boulevard West'],
  ['ket_south', 'mkt_south', 'Riverside Boulevard'],
  ['mkt_south', 'sta_south', 'Riverside Boulevard'],
  ['sta_south', 'e_south', 'Riverside Boulevard East'],

  // North-South: West Ring Avenue (x = -70)
  ['w_chu', 'w_high', 'West Ring Avenue'],
  ['w_high', 'w_mill', 'West Ring Avenue'],
  ['w_mill', 'w_south', 'West Ring Avenue'],

  // North-South: Kindlewick (x = -28)
  ['ket_chu', 'ket_high', 'Kindlewick'],
  ['ket_high', 'ket_mill', 'Kindlewick'],
  ['ket_mill', 'ket_south', 'Kindlewick South'],

  // North-South: Market Street (x = 0)
  ['mkt_chu', 'mkt_high', 'Market Street'],
  ['mkt_high', 'mkt_mill', 'Market Street'],
  ['mkt_mill', 'mkt_south', 'Kettle Meadows Road'],
  ['mkt_south', 'river_bridge', 'Kindlewick River Bridge'],

  // North-South: Station Road (x = 28)
  ['sta_rail', 'sta_chu', 'Station Approach'],
  ['sta_chu', 'sta_high', 'Station Road'],
  ['sta_high', 'sta_mill', 'Station Road'],
  ['sta_mill', 'sta_south', 'Station Road South'],

  // North-South: East Ring Avenue (x = 68)
  ['e_chu', 'e_high', 'East Ring Avenue'],
  ['e_high', 'e_mill', 'East Ring Avenue'],
  ['e_mill', 'e_south', 'East Ring Avenue'],
];

function projectPointToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.0001) return { x: ax, z: az, dist: Math.hypot(px - ax, pz - az), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const x = ax + t * dx;
  const z = az + t * dz;
  return { x, z, dist: Math.hypot(px - x, pz - z), t };
}

export interface ComputedRoute {
  points: { x: number; z: number }[];
  distanceM: number;
  walkMins: number;
  driveMins: number;
  steps: string[];
}

export function snapPointToRoad(px: number, pz: number): { x: number; z: number; streetName: string; dist: number } {
  const nodeMap = new Map<string, { x: number; z: number }>();
  ROAD_NODES.forEach((n) => nodeMap.set(n.id, { x: n.x, z: n.z }));
  let best = { x: px, z: pz, streetName: 'High Street', dist: Infinity };
  for (const edge of ROAD_EDGES) {
    const na = nodeMap.get(edge[0])!;
    const nb = nodeMap.get(edge[1])!;
    const p = projectPointToSegment(px, pz, na.x, na.z, nb.x, nb.z);
    if (p.dist < best.dist) {
      best = { x: p.x, z: p.z, streetName: edge[2], dist: p.dist };
    }
  }
  return best;
}

export function pickCabSpawnOnRoad(pickupX: number, pickupZ: number): { x: number; z: number; streetName: string } {
  // Choose a real road node 22..52 world units away so the cab approaches visibly along roads
  const candidates = ROAD_NODES.map((n) => ({
    node: n,
    d: Math.hypot(n.x - pickupX, n.z - pickupZ),
  }))
    .filter((c) => c.d >= 20 && c.d <= 56)
    .sort((a, b) => Math.abs(a.d - 34) - Math.abs(b.d - 34));

  const pool = candidates.length > 0 ? candidates.slice(0, Math.min(4, candidates.length)) : [{ node: ROAD_NODES[4], d: 30 }];
  const picked = pool[Math.floor(Math.random() * pool.length)].node;
  return { x: picked.x, z: picked.z, streetName: picked.streetName };
}

export function computeRoadRoute(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  roadOnly = false
): ComputedRoute {
  const directDist = Math.hypot(toX - fromX, toZ - fromZ);
  if (!roadOnly && directDist < 9) {
    const distanceM = Math.max(5, Math.round(directDist * 3.8));
    return {
      points: [
        { x: fromX, z: fromZ },
        { x: toX, z: toZ },
      ],
      distanceM,
      walkMins: Math.max(1, Math.round(distanceM / 55)),
      driveMins: Math.max(1, Math.round(distanceM / 220)),
      steps: ['Destination is right nearby — follow the blue dots'],
    };
  }

  const nodeMap = new Map<string, { x: number; z: number }>();
  const adj = new Map<string, { to: string; w: number; street: string }[]>();
  const addEdge = (a: string, b: string, street: string) => {
    const na = nodeMap.get(a)!;
    const nb = nodeMap.get(b)!;
    const w = Math.hypot(nb.x - na.x, nb.z - na.z);
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push({ to: b, w, street });
    adj.get(b)!.push({ to: a, w, street });
  };

  ROAD_NODES.forEach((n) => nodeMap.set(n.id, { x: n.x, z: n.z }));
  ROAD_EDGES.forEach(([a, b, st]) => addEdge(a, b, st));

  const attachPoint = (id: string, px: number, pz: number) => {
    let bestEdge = ROAD_EDGES[0];
    let bestProj = { x: 0, z: 0, dist: Infinity, t: 0 };
    for (const edge of ROAD_EDGES) {
      const na = nodeMap.get(edge[0])!;
      const nb = nodeMap.get(edge[1])!;
      const p = projectPointToSegment(px, pz, na.x, na.z, nb.x, nb.z);
      if (p.dist < bestProj.dist) {
        bestProj = p;
        bestEdge = edge;
      }
    }
    nodeMap.set(id, { x: bestProj.x, z: bestProj.z });
    addEdge(id, bestEdge[0], bestEdge[2]);
    addEdge(id, bestEdge[1], bestEdge[2]);
    return { snapX: bestProj.x, snapZ: bestProj.z, street: bestEdge[2], edgeKey: `${bestEdge[0]}_${bestEdge[1]}` };
  };

  const startSnap = attachPoint('__start', fromX, fromZ);
  const endSnap = attachPoint('__end', toX, toZ);

  // Only connect directly if snapped onto the EXACT SAME road segment (prevents cutting corners across blocks!)
  if (startSnap.edgeKey === endSnap.edgeKey) {
    addEdge('__start', '__end', startSnap.street);
  }

  // Dijkstra
  const dist = new Map<string, number>();
  const prev = new Map<string, { node: string; street: string }>();
  const unvisited = new Set<string>(nodeMap.keys());
  nodeMap.forEach((_, k) => dist.set(k, Infinity));
  dist.set('__start', 0);

  while (unvisited.size > 0) {
    let u: string | null = null;
    let best = Infinity;
    unvisited.forEach((k) => {
      const d = dist.get(k)!;
      if (d < best) {
        best = d;
        u = k;
      }
    });
    if (!u || best === Infinity || u === '__end') break;
    unvisited.delete(u);
    for (const e of adj.get(u) || []) {
      if (!unvisited.has(e.to)) continue;
      const alt = best + e.w;
      if (alt < dist.get(e.to)!) {
        dist.set(e.to, alt);
        prev.set(e.to, { node: u, street: e.street });
      }
    }
  }

  const rawPoints: { x: number; z: number }[] = [];
  const streetSeq: string[] = [];
  let cur: string | undefined = '__end';
  while (cur) {
    const p = nodeMap.get(cur);
    if (p) rawPoints.unshift(p);
    const pr = prev.get(cur);
    if (pr) streetSeq.unshift(pr.street);
    cur = pr?.node;
  }

  const points: { x: number; z: number }[] = roadOnly
    ? [{ x: startSnap.snapX, z: startSnap.snapZ }]
    : [{ x: fromX, z: fromZ }];
  for (const pt of rawPoints) {
    const last = points[points.length - 1];
    if (Math.hypot(pt.x - last.x, pt.z - last.z) > 0.4) {
      points.push(pt);
    }
  }
  const finalTarget = roadOnly ? { x: endSnap.snapX, z: endSnap.snapZ } : { x: toX, z: toZ };
  const lastPt = points[points.length - 1];
  if (Math.hypot(finalTarget.x - lastPt.x, finalTarget.z - lastPt.z) > 0.4) {
    points.push(finalTarget);
  }

  let totalWorldUnits = 0;
  for (let i = 1; i < points.length; i++) {
    totalWorldUnits += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  }
  const distanceM = Math.max(10, Math.round(totalWorldUnits * 3.8));

  // Deduplicate consecutive street names into clean turn steps
  const steps: string[] = [];
  for (const st of streetSeq) {
    if (steps.length === 0) {
      steps.push(`Head along ${st}`);
    } else if (!steps[steps.length - 1].endsWith(st)) {
      steps.push(`Turn onto ${st}`);
    }
  }
  steps.push('Arrive at destination');

  return {
    points,
    distanceM,
    walkMins: Math.max(1, Math.round(distanceM / 55)),
    driveMins: Math.max(1, Math.round(distanceM / 220)),
    steps,
  };
}

// =========================================================================
// FUNCTIONAL WEATHER FORECAST GENERATOR
// =========================================================================
export interface WeatherForecastData {
  tempC: number;
  feelsLikeC: number;
  humidity: number;
  windMph: number;
  windDir: string;
  uvIndex: number;
  pressureHpa: number;
  aqi: number;
  sunrise: string;
  sunset: string;
  hourly: { hourLabel: string; weather: Weather; tempC: number; rainPct: number }[];
  daily: { dayLabel: string; weather: Weather; lowC: number; highC: number; rainPct: number }[];
  advisories: string[];
}

export function buildWeatherForecast(season: Season, weather: Weather, day: number, hour: number): WeatherForecastData {
  const baseBySeason: Record<Season, number> = {
    Spring: 13,
    Summer: 22,
    Autumn: 11,
    Winter: 3,
  };
  const weatherMod: Record<Weather, number> = {
    Sunny: 3,
    Heatwave: 9,
    Cloudy: 0,
    Foggy: -1,
    Rainy: -2,
    Stormy: -3,
    Snowy: -5,
  };
  const diurnal = Math.round(Math.sin(((hour - 8) / 24) * Math.PI * 2) * 3);
  const tempC = baseBySeason[season] + weatherMod[weather] + diurnal;
  const windMph =
    weather === 'Stormy' ? 32 : weather === 'Rainy' ? 16 : weather === 'Snowy' ? 14 : weather === 'Foggy' ? 4 : weather === 'Cloudy' ? 9 : 6;
  const feelsLikeC = tempC - Math.round(windMph / 6);
  const humidity =
    weather === 'Stormy' ? 94 : weather === 'Foggy' ? 96 : weather === 'Rainy' ? 88 : weather === 'Snowy' ? 80 : weather === 'Cloudy' ? 68 : weather === 'Heatwave' ? 42 : 54;
  const uvIndex = hour < 8 || hour > 18 ? 0 : weather === 'Heatwave' ? 8 : weather === 'Sunny' ? 6 : weather === 'Cloudy' ? 3 : 1;

  const cyclePool: Weather[] =
    season === 'Winter'
      ? ['Snowy', 'Foggy', 'Cloudy', 'Rainy', 'Stormy', 'Cloudy']
      : season === 'Summer'
      ? ['Sunny', 'Heatwave', 'Sunny', 'Cloudy', 'Stormy', 'Rainy']
      : season === 'Autumn'
      ? ['Foggy', 'Rainy', 'Stormy', 'Cloudy', 'Sunny', 'Cloudy']
      : ['Cloudy', 'Rainy', 'Sunny', 'Foggy', 'Sunny', 'Cloudy'];

  const hourly = Array.from({ length: 10 }, (_, i) => {
    const h = (Math.floor(hour) + i) % 24;
    const w = i === 0 ? weather : cyclePool[(day + h + i) % cyclePool.length];
    const t = baseBySeason[season] + weatherMod[w] + Math.round(Math.sin(((h - 8) / 24) * Math.PI * 2) * 3);
    const rainPct = w === 'Stormy' ? 95 : w === 'Rainy' ? 85 : w === 'Snowy' ? 75 : w === 'Foggy' ? 35 : w === 'Cloudy' ? 30 : 5;
    return {
      hourLabel: i === 0 ? 'Now' : `${String(h).padStart(2, '0')}:00`,
      weather: w,
      tempC: t,
      rainPct,
    };
  });

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const daily = Array.from({ length: 7 }, (_, i) => {
    const idx = (day - 1 + i) % 7;
    const w = i === 0 ? weather : cyclePool[(day + i * 2) % cyclePool.length];
    const hi = baseBySeason[season] + weatherMod[w] + 3;
    const lo = hi - 6;
    const rainPct = w === 'Stormy' ? 90 : w === 'Rainy' ? 80 : w === 'Snowy' ? 70 : w === 'Foggy' ? 30 : w === 'Cloudy' ? 25 : 10;
    return {
      dayLabel: i === 0 ? 'Today' : dayNames[idx],
      weather: w,
      lowC: lo,
      highC: hi,
      rainPct,
    };
  });

  const advisories: string[] = [];
  if (weather === 'Stormy') {
    advisories.push('⚠️ Thunderstorm Warning over Kindlewick Hills — strong gusts & slick roads!');
    advisories.push('Take Kindlewick Bus or Coastway Rail to stay dry and keep Car HP safe.');
  } else if (weather === 'Foggy') {
    advisories.push('🌫️ Thick valley mist over Kindlewick River Bridge — drive slowly in low visibility.');
  } else if (weather === 'Rainy') {
    advisories.push("Café Rosa's Rainy-Day Tomato Soup special is live on the counter!");
    advisories.push('Wet roads around High Street — brake earlier to protect Car HP.');
  } else if (weather === 'Snowy') {
    advisories.push('Snow settled on Kindlewick roofs — Festive Victoria Park Market is open.');
    advisories.push('Park your car in Kindlewick Public Car Garage or your home bay.');
  } else if (weather === 'Heatwave') {
    advisories.push('High UV Index — hydrate and grab an iced drink at Victoria Park.');
  } else {
    advisories.push('Clear visibility on Coastway Rail & High Street bus routes.');
  }

  return {
    tempC,
    feelsLikeC,
    humidity,
    windMph,
    windDir: ['SW', 'W', 'NW', 'S'][day % 4],
    uvIndex,
    pressureHpa: weather === 'Stormy' ? 989 : weather === 'Rainy' ? 1004 : weather === 'Foggy' ? 1011 : weather === 'Sunny' ? 1022 : 1014,
    aqi: weather === 'Rainy' || weather === 'Stormy' ? 14 : weather === 'Foggy' ? 38 : 24,
    sunrise: season === 'Winter' ? '08:05' : season === 'Summer' ? '05:12' : '06:44',
    sunset: season === 'Winter' ? '16:08' : season === 'Summer' ? '21:18' : '18:52',
    hourly,
    daily,
    advisories,
  };
}

// =========================================================================
// CLOTHING BOUTIQUE CATALOG, CINEMA SCHEDULE, MALL SHOPS & TRAIN MODELS
// =========================================================================

export interface ClothingCatalogItem {
  id: string;
  name: string;
  category: 'Casual' | 'Smart' | 'Outerwear' | 'Luxury';
  price: number;
  happinessBoost: number;
  topStyle: string;
  topColor: string;
  topPattern: 'Plain' | 'Stripes';
  bottomColor: string;
  shoeColor: string;
  hatStyle: 'None' | 'Beanie' | 'Cap' | 'Flat cap' | 'Santa hat';
  hatColor: string;
  glasses?: 'None' | 'Square' | 'Round' | 'Sunglasses';
  accessory?: 'None' | 'Scarf' | 'Backpack' | 'Headphones' | 'Watch';
  tagline: string;
}

export const CLOTHING_CATALOG: ClothingCatalogItem[] = [
  {
    id: 'outfit_kettle_parka',
    name: 'Kindlewick Heritage Parka',
    category: 'Outerwear',
    price: 48,
    happinessBoost: 6,
    topStyle: 'Coat',
    topColor: '#22543d',
    topPattern: 'Plain',
    bottomColor: '#1f2937',
    shoeColor: '#78350f',
    hatStyle: 'Beanie',
    hatColor: '#d97706',
    accessory: 'Scarf',
    tagline: 'Weatherproof British parka with warm mustard knit beanie.',
  },
  {
    id: 'outfit_savile_navy',
    name: 'Savile Tailored Navy Suit',
    category: 'Smart',
    price: 145,
    happinessBoost: 12,
    topStyle: 'Blazer',
    topColor: '#1e3a5f',
    topPattern: 'Plain',
    bottomColor: '#172554',
    shoeColor: '#292524',
    hatStyle: 'None',
    hatColor: '#1e3a5f',
    accessory: 'Watch',
    tagline: 'Sharp bespoke blazer & pressed trousers for business owners.',
  },
  {
    id: 'outfit_street_hoodie',
    name: 'High Street Fleece Hoodie',
    category: 'Casual',
    price: 38,
    happinessBoost: 5,
    topStyle: 'Hoodie',
    topColor: '#7c3aed',
    topPattern: 'Stripes',
    bottomColor: '#111827',
    shoeColor: '#f8fafc',
    hatStyle: 'Cap',
    hatColor: '#111827',
    accessory: 'Headphones',
    tagline: 'Relaxed striped hoodie, crisp trainers & wireless headphones.',
  },
  {
    id: 'outfit_tweed_flatcap',
    name: 'Yorkshire Tweed & Flat Cap',
    category: 'Outerwear',
    price: 78,
    happinessBoost: 8,
    topStyle: 'Cardigan',
    topColor: '#78350f',
    topPattern: 'Plain',
    bottomColor: '#3f3f46',
    shoeColor: '#451a03',
    hatStyle: 'Flat cap',
    hatColor: '#57534e',
    tagline: 'Classic countryside heritage wool with authentic flat cap.',
  },
  {
    id: 'outfit_crimson_evening',
    name: 'Crimson Gala Jacket',
    category: 'Luxury',
    price: 220,
    happinessBoost: 16,
    topStyle: 'Blazer',
    topColor: '#991b1b',
    topPattern: 'Plain',
    bottomColor: '#0f172a',
    shoeColor: '#18181b',
    hatStyle: 'None',
    hatColor: '#991b1b',
    glasses: 'Sunglasses',
    accessory: 'Watch',
    tagline: 'Showstopper velvet evening jacket for cinema premieres & Bistro nights.',
  },
  {
    id: 'outfit_coastal_stripe',
    name: 'Saundersby Coastal Knit',
    category: 'Casual',
    price: 44,
    happinessBoost: 6,
    topStyle: 'Jumper',
    topColor: '#0284c7',
    topPattern: 'Stripes',
    bottomColor: '#d6d3d1',
    shoeColor: '#e2e8f0',
    hatStyle: 'None',
    hatColor: '#0284c7',
    accessory: 'Backpack',
    tagline: 'Breezy Breton-striped coastal jumper & canvas daypack.',
  },
  {
    id: 'outfit_gold_executive',
    name: 'Mayfair Cashmere Overcoat',
    category: 'Luxury',
    price: 340,
    happinessBoost: 22,
    topStyle: 'Coat',
    topColor: '#b45309',
    topPattern: 'Plain',
    bottomColor: '#1e293b',
    shoeColor: '#3f2305',
    hatStyle: 'None',
    hatColor: '#b45309',
    glasses: 'Square',
    accessory: 'Watch',
    tagline: 'Camel cashmere tailoring for Kindlewick Manor & high-end landlords.',
  },
];

export interface CinemaMovie {
  id: string;
  title: string;
  genre: string;
  rating: string;
  durationHrs: number;
  ticketPrice: number;
  happinessBoost: number;
  stressRelief: number;
  screen: string;
  accent: string;
  synopsis: string;
}

export const CINEMA_MOVIES: CinemaMovie[] = [
  {
    id: 'movie_coastway_express',
    title: 'Midnight on the Coastway',
    genre: 'Thriller',
    rating: '12A',
    durationHrs: 2,
    ticketPrice: 12.5,
    happinessBoost: 22,
    stressRelief: 18,
    screen: 'Screen 1 · IMAX',
    accent: '#0f766e',
    synopsis: 'A runaway sleeper train races across the Saundersby viaduct in a howling gale.',
  },
  {
    id: 'movie_kettle_love',
    title: 'Four Brews & a Bakery',
    genre: 'Rom-Com',
    rating: 'PG',
    durationHrs: 2,
    ticketPrice: 10.5,
    happinessBoost: 26,
    stressRelief: 24,
    screen: 'Screen 2 · Classic',
    accent: '#db2777',
    synopsis: 'Two rival high-street bakers accidentally enter the same Yorkshire pastry contest.',
  },
  {
    id: 'movie_nebula_nine',
    title: 'Starlight Over Pendlebridge',
    genre: 'Sci-Fi Epic',
    rating: '12A',
    durationHrs: 2.5,
    ticketPrice: 14.0,
    happinessBoost: 30,
    stressRelief: 22,
    screen: 'Screen 3 · Dolby Atmos',
    accent: '#4f46e5',
    synopsis: 'A cosmic observatory opens above the northern hills with breathtaking visuals.',
  },
  {
    id: 'movie_vintage_comedy',
    title: 'The Great Wheelie Bin Caper',
    genre: 'British Comedy',
    rating: 'U',
    durationHrs: 1.5,
    ticketPrice: 9.0,
    happinessBoost: 20,
    stressRelief: 28,
    screen: 'Screen 4 · Boutique',
    accent: '#d97706',
    synopsis: 'A neighbourhood committee turns Thursday bin collection into an Olympic event.',
  },
];

export interface MallShopItem {
  id: string;
  shop: 'tech' | 'food_court' | 'jewellery' | 'homeware';
  name: string;
  price: number;
  desc: string;
  effect: 'happiness' | 'hunger' | 'energy' | 'stress' | 'furniture';
  effectVal: number;
  furnitureId?: string;
}

export const MALL_SHOP_ITEMS: MallShopItem[] = [
  { id: 'mall_earbuds', shop: 'tech', name: 'KettlePods Pro ANC', price: 119, desc: 'Active noise cancelling earbuds · Cuts stress & boosts mood.', effect: 'stress', effectVal: 30 },
  { id: 'mall_espresso_pod', shop: 'tech', name: 'Smart Barista Hub', price: 165, desc: 'Wi-Fi connected coffee brewer · Instant Energy + Happiness.', effect: 'energy', effectVal: 35 },
  { id: 'mall_console', shop: 'tech', name: 'KettleStation 5 Console', price: 399, desc: 'Next-gen gaming console delivered to Home Storage!', effect: 'furniture', effectVal: 25, furnitureId: 'smart_tv_65' },
  { id: 'mall_ramen', shop: 'food_court', name: 'Tonkotsu Ramen Bowl', price: 11.5, desc: 'Rich slow-simmered broth + soft egg (+45 Hunger, +12 Happy).', effect: 'hunger', effectVal: 45 },
  { id: 'mall_burger', shop: 'food_court', name: 'Smash Burger & Loaded Fries', price: 13.0, desc: 'Double seared beef patty & truffle fries (+55 Hunger).', effect: 'hunger', effectVal: 55 },
  { id: 'mall_boba', shop: 'food_court', name: 'Brown Sugar Matcha Boba', price: 5.5, desc: 'Chilled artisanal bubble tea (+22 Energy, +10 Happy).', effect: 'energy', effectVal: 22 },
  { id: 'mall_watch', shop: 'jewellery', name: 'Chronograph Dress Watch', price: 285, desc: 'Brushed steel British timepiece · Major Confidence & Happiness.', effect: 'happiness', effectVal: 28 },
  { id: 'mall_gold_chain', shop: 'jewellery', name: '18ct Gold Signet & Chain', price: 640, desc: 'Heirloom luxury jewellery · +40 Happiness & status.', effect: 'happiness', effectVal: 40 },
  { id: 'mall_lamp', shop: 'homeware', name: 'Designer Arc Floor Lamp', price: 85, desc: 'Added straight to your Home Decorating Storage!', effect: 'furniture', effectVal: 12, furnitureId: 'floor_lamp' },
  { id: 'mall_sofa', shop: 'homeware', name: 'Velvet Boutique Armchair', price: 195, desc: 'Added straight to your Home Decorating Storage!', effect: 'furniture', effectVal: 18, furnitureId: 'armchair_velvet' },
];

export interface TrainModelDef {
  id: 'coastway_170' | 'intercity_225' | 'heritage_dmu';
  name: string;
  livery: string;
  bodyColor: string;
  stripeColor: string;
  cabColor: string;
  roofColor: string;
  doorColor: string;
  topSpeedMph: number;
  cars: number;
  platform: 1 | 2 | 3;
  routeLabel: string;
  desc: string;
}

export const TRAIN_MODELS: TrainModelDef[] = [
  {
    id: 'coastway_170',
    name: 'Coastway Class 170 Turbostar',
    livery: 'Teal, Cream & Warning Yellow',
    bodyColor: '#f3efe6',
    stripeColor: '#0f766e',
    cabColor: '#facc15',
    roofColor: '#9ca3af',
    doorColor: '#0d9488',
    topSpeedMph: 80,
    cars: 3,
    platform: 1,
    routeLabel: 'Platform 1 · Local Stopping to Saundersby',
    desc: 'Classic 3-car Coastway regional unit with bright teal doors and panoramic cab.',
  },
  {
    id: 'intercity_225',
    name: 'InterCity 225 Express',
    livery: 'Crimson Red, Silver & Charcoal',
    bodyColor: '#e2e8f0',
    stripeColor: '#b91c1c',
    cabColor: '#dc2626',
    roofColor: '#334155',
    doorColor: '#991b1b',
    topSpeedMph: 110,
    cars: 4,
    platform: 2,
    routeLabel: 'Platform 2 · Fast Express to London / Saundersby',
    desc: 'Sleek aerodynamic high-speed express train with crimson livery & twin roof pantographs.',
  },
  {
    id: 'heritage_dmu',
    name: 'Kettle Valley Class 101 Heritage',
    livery: 'BR Brunswick Green & Cream',
    bodyColor: '#14532d',
    stripeColor: '#fef3c7',
    cabColor: '#eab308',
    roofColor: '#475569',
    doorColor: '#166534',
    topSpeedMph: 65,
    cars: 2,
    platform: 3,
    routeLabel: 'Platform 3 · Scenic Valley Line & Pendlebridge',
    desc: 'Beloved vintage green commuter DMU serving the scenic Kindlewick viaduct.',
  },
];

