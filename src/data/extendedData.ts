import { CabTier, CreditCardId, HomeTier, PhoneModelId } from '../types/game';

export interface CreditCardDef {
  id: CreditCardId;
  name: string;
  tagline: string;
  minScore: number;
  limit: number; // -1 = Unlimited Infinity
  cashbackPct: number;
  apr: number;
  annualFee: number;
  gradient: string;
  accentColor: string;
  textColor: string;
  perks: string[];
  happinessBonus: number;
}

export const CREDIT_CARDS: CreditCardDef[] = [
  {
    id: 'starter',
    name: 'Kettle Starter Card',
    tagline: 'Build your credit score on the High Street',
    minScore: 450,
    limit: 500,
    cashbackPct: 0.5,
    apr: 24.9,
    annualFee: 0,
    gradient: 'linear-gradient(135deg, #22543d 0%, #2f855a 100%)',
    accentColor: '#86efac',
    textColor: '#ffffff',
    perks: ['£500 credit limit', '0.5% cashback on Scran & shops', 'Zero annual fee'],
    happinessBonus: 3,
  },
  {
    id: 'silver',
    name: 'Kindlewick Classic Silver',
    tagline: 'Everyday rewards & flexible PayLater cover',
    minScore: 620,
    limit: 2500,
    cashbackPct: 1.5,
    apr: 18.9,
    annualFee: 0,
    gradient: 'linear-gradient(135deg, #475569 0%, #94a3b8 55%, #cbd5e1 100%)',
    accentColor: '#f8fafc',
    textColor: '#0f172a',
    perks: ['£2,500 credit limit', '1.5% cashback everywhere', 'Free Kindlewick Cabs Comfort upgrade'],
    happinessBonus: 8,
  },
  {
    id: 'gold',
    name: 'High Street Gold Reserve',
    tagline: 'Executive purchasing power for business & property',
    minScore: 760,
    limit: 15000,
    cashbackPct: 3.0,
    apr: 12.9,
    annualFee: 95,
    gradient: 'linear-gradient(135deg, #92400e 0%, #d97706 50%, #fbbf24 100%)',
    accentColor: '#fef3c7',
    textColor: '#1c1917',
    perks: ['£15,000 credit limit', '3.0% instant cashback', 'Complimentary car & travel cover'],
    happinessBonus: 16,
  },
  {
    id: 'obsidian_infinity',
    name: 'Kindlewick Obsidian Infinity',
    tagline: 'By invitation only · 900+ Credit Score · Unlimited Spend',
    minScore: 900,
    limit: -1, // Unlimited / Infinity!
    cashbackPct: 5.0,
    apr: 0,
    annualFee: 0,
    gradient: 'linear-gradient(135deg, #09090b 0%, #1e1b24 45%, #3f3847 75%, #18181b 100%)',
    accentColor: '#facc15',
    textColor: '#fef9c3',
    perks: [
      '∞ UNLIMITED SPEND (Infinity Money)',
      '0% APR forever · 5% diamond cashback',
      'VIP status across Kindlewick · +30 Happiness',
    ],
    happinessBonus: 30,
  },
];

export interface PhoneModelDef {
  id: PhoneModelId;
  name: string;
  brand: string;
  price: number;
  tagline: string;
  notchType: 'classic_bezel' | 'wide_notch' | 'slim_notch' | 'dynamic_island' | 'micro_island_gold';
  frameBg: string;
  frameBorder: string;
  screenRadius: string;
  outerRadius: string;
  hasHomeButton?: boolean;
  defaultWallpaper: string;
  happinessBonus: number;
  specs: string[];
  badge: string;
}

export const PHONE_MODELS: PhoneModelDef[] = [
  {
    id: 'kettle_se',
    name: 'KettlePhone SE',
    brand: 'KettleTech',
    price: 0,
    tagline: 'Reliable starter handset with classic chunky bezels & home button.',
    notchType: 'classic_bezel',
    frameBg: '#272a2e',
    frameBorder: '#4b5563',
    screenRadius: '18px',
    outerRadius: '30px',
    hasHomeButton: true,
    defaultWallpaper: 'linear-gradient(160deg, #355245 0%, #1f3d2d 100%)',
    happinessBonus: 0,
    specs: ['4.7" LCD Display', 'Classic Home Button', '4G LTE · 60Hz'],
    badge: 'Starter',
  },
  {
    id: 'kettle_13',
    name: 'KettlePhone 13',
    brand: 'KettleTech',
    price: 499,
    tagline: 'Flat aluminium edges, edge-to-edge OLED with wide top notch.',
    notchType: 'wide_notch',
    frameBg: '#181c22',
    frameBorder: '#3b4252',
    screenRadius: '30px',
    outerRadius: '38px',
    defaultWallpaper: 'linear-gradient(160deg, #22543d 0%, #173a2b 60%, #11241c 100%)',
    happinessBonus: 6,
    specs: ['6.1" OLED Display', 'Wide Top Notch', '5G Ready · Dual Camera'],
    badge: 'Value',
  },
  {
    id: 'kettle_14',
    name: 'KettlePhone 14',
    brand: 'KettleTech',
    price: 799,
    tagline: 'Midnight aerospace frame, slimmer notch & brighter Super Retina screen.',
    notchType: 'slim_notch',
    frameBg: '#12151a',
    frameBorder: '#475569',
    screenRadius: '32px',
    outerRadius: '40px',
    defaultWallpaper: 'linear-gradient(155deg, #1d4ed8 0%, #1e3a5f 55%, #0f172a 100%)',
    happinessBonus: 12,
    specs: ['6.1" Super Retina', 'Slim Notch (No Dynamic Island)', 'Pro Camera · +12 Happiness'],
    badge: 'Popular',
  },
  {
    id: 'kettle_16_pro',
    name: 'KettlePhone 16 Pro',
    brand: 'KettleTech',
    price: 1299,
    tagline: 'Grade-5 brushed titanium chassis with live interactive Dynamic Island!',
    notchType: 'dynamic_island',
    frameBg: '#16181c',
    frameBorder: '#9ca3af',
    screenRadius: '36px',
    outerRadius: '44px',
    defaultWallpaper: 'linear-gradient(155deg, #245c43 0%, #194230 50%, #0d2118 100%)',
    happinessBonus: 22,
    specs: ['6.3" 120Hz ProMotion', 'Live Dynamic Island Pill', 'Titanium Frame · +22 Happiness'],
    badge: 'Pro Flagship',
  },
  {
    id: 'kettle_17_ultra',
    name: 'KettlePhone 17 Ultra Gold',
    brand: 'KettleTech Atelier',
    price: 2999,
    tagline: '24k brushed gold titanium bezel, ultra-sleek micro-island & aura UI.',
    notchType: 'micro_island_gold',
    frameBg: '#1a150c',
    frameBorder: '#eab308',
    screenRadius: '38px',
    outerRadius: '46px',
    defaultWallpaper: 'linear-gradient(155deg, #3b2a10 0%, #1c1917 50%, #0c0a09 100%)',
    happinessBonus: 35,
    specs: ['6.9" Diamond OLED', 'Gold Dynamic Micro-Island', '24K Gold Bezel · +35 Happiness'],
    badge: 'Ultra Luxury',
  },
];

export interface PropertyBlueprintDef {
  id: string;
  name: string;
  address: string;
  tier: HomeTier;
  tierLabel: string;
  storeys: 1 | 2;
  bedrooms: number;
  bathrooms: number;
  sqFt: number;
  weeklyRent: number;
  deposit: number;
  salePrice: number;
  hasGarden: boolean;
  hasBalcony: boolean;
  hasPool?: boolean;
  minWeeklyIncome?: number;
  requiresReference?: boolean;
  rooms: string[];
  features: string[];
  description: string;
  councilBand: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
  happinessBonus: number;
  floorplanCells: { label: string; colSpan: number; rowSpan: number; bg: string }[];
  worldBuildingId: string;
}

export const PROPERTY_CATALOG: PropertyBlueprintDef[] = [
  {
    id: 'home_13',
    name: '13 Kindlewick',
    address: '13 Kindlewick',
    tier: '1bhk',
    tierLabel: 'Starter Bedsit / Studio',
    storeys: 1,
    bedrooms: 1,
    bathrooms: 1,
    sqFt: 420,
    weeklyRent: 72,
    deposit: 0,
    salePrice: 95000,
    hasGarden: false,
    hasBalcony: false,
    rooms: ['Studio Living & Bed', 'Kitchenette Counter', 'Key Electric Meter'],
    features: ['Coin/key electric meter', 'Heart of Kindlewick', 'Maureen next door'],
    description: 'Compact starter bedsit on Kindlewick. Humble beginnings with a key meter and cosy kitchenette.',
    councilBand: 'A',
    happinessBonus: 0,
    floorplanCells: [
      { label: 'Studio Room', colSpan: 2, rowSpan: 2, bg: '#e6dcc8' },
      { label: 'Kitchenette', colSpan: 1, rowSpan: 2, bg: '#d6e3d8' },
    ],
    worldBuildingId: 'home_13',
  },
  {
    id: 'tolet_high_5',
    name: 'One-bed flat on the High Street',
    address: '5A High Street',
    tier: '1bhk',
    tierLabel: '1BHK Partitioned Flat',
    storeys: 1,
    bedrooms: 1,
    bathrooms: 1,
    sqFt: 610,
    weeklyRent: 105,
    deposit: 420,
    salePrice: 122000,
    hasGarden: false,
    hasBalcony: false,
    minWeeklyIncome: 160,
    requiresReference: true,
    rooms: ['Entrance Hallway', 'Living Room', 'Separate Bedroom', 'Tiled Kitchen', 'Shower Bathroom'],
    features: ['4 separate partitioned rooms', 'Direct-debit electricity (no key meter)', 'Right above the High Street'],
    description: 'Proper 1BHK flat with interior walls, wooden hallway, fireplace lounge, separate bedroom, tiled kitchen & shower room.',
    councilBand: 'A',
    happinessBonus: 6,
    floorplanCells: [
      { label: 'Living Room', colSpan: 1, rowSpan: 1, bg: '#d8d3c8' },
      { label: 'Bedroom', colSpan: 1, rowSpan: 1, bg: '#efe4d0' },
      { label: 'Tiled Kitchen', colSpan: 1, rowSpan: 1, bg: '#e6dfd0' },
      { label: 'Hall & Shower', colSpan: 3, rowSpan: 1, bg: '#d2b48c' },
    ],
    worldBuildingId: 'tolet_high_5',
  },
  {
    id: 'tolet_station_15',
    name: 'Ground-floor flat with a garden',
    address: '15 Station Road',
    tier: '2bhk',
    tierLabel: '1BHK Garden Flat',
    storeys: 1,
    bedrooms: 1,
    bathrooms: 1,
    sqFt: 760,
    weeklyRent: 135,
    deposit: 540,
    salePrice: 148000,
    hasGarden: true,
    hasBalcony: false,
    minWeeklyIncome: 200,
    requiresReference: true,
    rooms: ['Hallway', 'Living Room', 'Separate Bedroom', 'Kitchen-Diner', 'Bathroom', 'Private Fenced Garden'],
    features: ['Private fenced back garden', 'Direct-debit electricity', 'Walkable outdoor yard for garden items'],
    description: 'Spacious ground-floor multi-room flat opening straight into your own fenced back garden.',
    councilBand: 'B',
    happinessBonus: 9,
    floorplanCells: [
      { label: 'Living Room', colSpan: 1, rowSpan: 1, bg: '#dcd6ca' },
      { label: 'Bedroom', colSpan: 1, rowSpan: 1, bg: '#efe4d0' },
      { label: 'Kitchen-Diner', colSpan: 1, rowSpan: 1, bg: '#e6dfd0' },
      { label: 'Private Garden', colSpan: 3, rowSpan: 1, bg: '#bbf7d0' },
    ],
    worldBuildingId: 'tolet_station_15',
  },
  {
    id: 'tolet_church',
    name: 'Two-up two-down terrace (18 Church Lane)',
    address: '18 Church Lane',
    tier: '2bhk',
    tierLabel: '2-Storey Terrace House',
    storeys: 2,
    bedrooms: 2,
    bathrooms: 1,
    sqFt: 920,
    weeklyRent: 155,
    deposit: 620,
    salePrice: 165000,
    hasGarden: true,
    hasBalcony: false,
    minWeeklyIncome: 230,
    requiresReference: true,
    rooms: ['Front room', 'Kitchen-diner', 'Staircase & Landing', 'Two upstairs bedrooms', 'Upstairs bathroom', 'Back yard'],
    features: ['Full 2-storey house with working stairs', 'Fireplace parlour & kitchen-diner', 'Private fenced back yard'],
    description: 'A proper two-storey British terrace with hallway, fireplace front room, kitchen-diner, back yard, and stairs up to two bedrooms & bathroom.',
    councilBand: 'B',
    happinessBonus: 14,
    floorplanCells: [
      { label: 'Downstairs: Hall, Front Room & Kitchen-Diner', colSpan: 2, rowSpan: 1, bg: '#e8dfcd' },
      { label: 'Back Yard', colSpan: 1, rowSpan: 1, bg: '#bbf7d0' },
      { label: 'Upstairs: Master Bed', colSpan: 1, rowSpan: 1, bg: '#f1e4d3' },
      { label: 'Upstairs: Bed 2', colSpan: 1, rowSpan: 1, bg: '#ede4d8' },
      { label: 'Full Bath', colSpan: 1, rowSpan: 1, bg: '#dbeafe' },
    ],
    worldBuildingId: 'tolet_church_18',
  },
  {
    id: 'forsale_meadows',
    name: '4 Kettle Meadows (The Rowan)',
    address: '4 Kettle Meadows',
    tier: '3bhk',
    tierLabel: '2-Storey 3BHK Detached',
    storeys: 2,
    bedrooms: 3,
    bathrooms: 2,
    sqFt: 1360,
    weeklyRent: 240,
    deposit: 960,
    salePrice: 234950,
    hasGarden: true,
    hasBalcony: false,
    minWeeklyIncome: 340,
    requiresReference: true,
    rooms: ['Entrance Hall', 'Lounge', 'Open Kitchen-Diner', 'Downstairs WC', '3 Upstairs Bedrooms', 'Family Bathroom', 'Lawned Garden'],
    features: ['2-storey detached new build', 'Private driveway & lawned garden', '3 upstairs bedrooms + full bath'],
    description: 'Modern 2-storey detached 3BHK home on the prestigious Kettle Meadows development.',
    councilBand: 'D',
    happinessBonus: 20,
    floorplanCells: [
      { label: 'Downstairs: Lounge & Open Kitchen', colSpan: 2, rowSpan: 1, bg: '#e7dec9' },
      { label: 'Garden', colSpan: 1, rowSpan: 1, bg: '#86efac' },
      { label: 'Upstairs: 3 Bedrooms', colSpan: 2, rowSpan: 1, bg: '#f3e5d0' },
      { label: '2 Baths', colSpan: 1, rowSpan: 1, bg: '#dbeafe' },
    ],
    worldBuildingId: 'forsale_meadows',
  },
  {
    id: 'prop_hawthorn_4bhk',
    name: '10 Kettle Meadows (The Hawthorn)',
    address: '10 Kettle Meadows',
    tier: '4bhk',
    tierLabel: '2-Storey 4BHK Executive',
    storeys: 2,
    bedrooms: 4,
    bathrooms: 3,
    sqFt: 1920,
    weeklyRent: 340,
    deposit: 1360,
    salePrice: 309950,
    hasGarden: true,
    hasBalcony: true,
    minWeeklyIncome: 460,
    requiresReference: true,
    rooms: ['Grand Lounge', 'Chef Kitchen-Diner', 'Home Study', '4 Upstairs Bedrooms', '3 Baths', 'Juliet Balcony', 'Garden Patio'],
    features: ['2-storey executive townhouse', 'Double garage & south balcony', '4 spacious upstairs bedrooms'],
    description: 'Flagship Kettle Meadows 2-storey 4BHK townhouse with wrap-around garden and balcony.',
    councilBand: 'E',
    happinessBonus: 28,
    floorplanCells: [
      { label: 'Downstairs: Grand Lounge & Study', colSpan: 2, rowSpan: 1, bg: '#e5dac3' },
      { label: 'Balcony', colSpan: 1, rowSpan: 1, bg: '#bae6fd' },
      { label: 'Upstairs: 4 Beds & 3 Baths', colSpan: 2, rowSpan: 1, bg: '#f3e5d0' },
      { label: 'Garden Patio', colSpan: 1, rowSpan: 1, bg: '#86efac' },
    ],
    worldBuildingId: 'kettle_meadows_flats',
  },
  {
    id: 'prop_villa_5bhk',
    name: 'The Cedar Villa',
    address: '1 Victoria Park Drive',
    tier: '5bhk_villa',
    tierLabel: '2-Storey 5BHK Luxury Villa',
    storeys: 2,
    bedrooms: 5,
    bathrooms: 4,
    sqFt: 3200,
    weeklyRent: 560,
    deposit: 2240,
    salePrice: 585000,
    hasGarden: true,
    hasBalcony: true,
    hasPool: true,
    minWeeklyIncome: 750,
    requiresReference: true,
    rooms: ['Atrium Hall', 'Marble Kitchen', 'Cinema Lounge', '5 Upstairs En-Suite Beds', 'Panoramic Balcony', 'Landscaped Garden & Pool'],
    features: ['2-storey luxury villa + heated pool', 'Wrap-around glass balcony', 'Gated driveway'],
    description: 'Architectural 2-storey 5BHK luxury villa overlooking Victoria Park with heated garden pool.',
    councilBand: 'F',
    happinessBonus: 38,
    floorplanCells: [
      { label: 'Downstairs: Atrium, Cinema & Marble Kitchen', colSpan: 2, rowSpan: 1, bg: '#fef3c7' },
      { label: 'Pool & Garden', colSpan: 1, rowSpan: 1, bg: '#6ee7b7' },
      { label: 'Upstairs: 5 En-Suite Beds', colSpan: 2, rowSpan: 1, bg: '#ede9fe' },
      { label: 'Balcony', colSpan: 1, rowSpan: 1, bg: '#7dd3fc' },
    ],
    worldBuildingId: 'kettleby_villas',
  },
  {
    id: 'prop_estate_7bhk',
    name: 'Kindlewick Manor Hall',
    address: 'Kindlewick Ridge Estate',
    tier: '7bhk_estate',
    tierLabel: '2-Storey 7BHK Grand Manor',
    storeys: 2,
    bedrooms: 7,
    bathrooms: 6,
    sqFt: 5800,
    weeklyRent: 950,
    deposit: 3800,
    salePrice: 1250000,
    hasGarden: true,
    hasBalcony: true,
    hasPool: true,
    minWeeklyIncome: 1100,
    requiresReference: true,
    rooms: ['Grand Ballroom', 'Chef Kitchen & Wine Cellar', '7 Upstairs Suites', 'Private Gym', '2 Terraced Balconies', 'Walled Garden & Pool'],
    features: ['2-storey 7-Bedroom Manor', 'Double panoramic balconies', 'Private landscaped estate & pool'],
    description: 'The ultimate 2-storey residence in Kindlewick. Seven bedroom suites, grand stairs, manicured gardens, and commanding balconies.',
    councilBand: 'G',
    happinessBonus: 50,
    floorplanCells: [
      { label: 'Downstairs: Grand Hall & Wine Cellar', colSpan: 2, rowSpan: 1, bg: '#fde68a' },
      { label: 'Garden & Pool', colSpan: 1, rowSpan: 1, bg: '#4ade80' },
      { label: 'Upstairs: 7 Luxury Suites', colSpan: 2, rowSpan: 1, bg: '#ddd6fe' },
      { label: 'Balconies', colSpan: 1, rowSpan: 1, bg: '#38bdf8' },
    ],
    worldBuildingId: 'kettleby_manor',
  },
];

export function resolveHomeBuildingId(homeId: string): string {
  if(homeId==='clara_loft')return 'home_13';
  const match = PROPERTY_CATALOG.find((p) => p.id === homeId || p.worldBuildingId === homeId);
  return match ? match.worldBuildingId : homeId;
}

export const TENANT_CANDIDATES = [
  { name: 'Marcus Bell', occupation: 'Junior Architect', reliability: 92, bio: 'Quiet professional, pays like clockwork.' },
  { name: 'Chloe Harper', occupation: 'Kindlewick Teacher', reliability: 88, bio: 'Loves gardening, looking for a long-term let.' },
  { name: 'Dev Sharma', occupation: 'Software Engineer', reliability: 95, bio: 'Works remotely on Superfast 500.' },
  { name: 'Liam O\'Connor', occupation: 'Freelance DJ', reliability: 52, bio: 'Pays higher rent, but occasionally forgets due dates!' },
  { name: 'Hannah Reid', occupation: 'NHS Physiotherapist', reliability: 90, bio: 'Clean, friendly, great references.' },
  { name: 'Troy Vance', occupation: 'Crypto Trader', reliability: 38, bio: 'Flashy offer — high risk of falling behind on rent!' },
];

export interface InteractiveFurnitureItem {
  id: string;
  name: string;
  category: 'Living' | 'Bedroom' | 'Kitchen' | 'Luxury' | 'Garden & Balcony' | 'Tech';
  price: number;
  comfort: number;
  color: string;
  actionLabel?: string;
  energyBoost?: number;
  happinessBoost?: number;
  fitnessBoost?: number;
  description: string;
}

export const EXTRA_FURNITURE_CATALOG: InteractiveFurnitureItem[] = [
  { id: 'velvet_chesterfield', name: 'Emerald Chesterfield Sofa', category: 'Living', price: 680, comfort: 8, color: '#14532d', actionLabel: 'Lounge on Chesterfield', energyBoost: 15, happinessBoost: 8, description: 'Deep buttoned British velvet sofa.' },
  { id: 'oled_tv_65', name: '65" 4K OLED Cinema TV', category: 'Tech', price: 1150, comfort: 7, color: '#0f172a', actionLabel: 'Watch 4K Film', energyBoost: 6, happinessBoost: 14, description: 'Wall-mounted OLED with surround soundbar.' },
  { id: 'gaming_rig', name: 'Pro Gaming & Sim PC Desk', category: 'Tech', price: 1650, comfort: 7, color: '#1e1b4b', actionLabel: 'Play KettleSim Online', energyBoost: -4, happinessBoost: 18, description: 'Dual-monitor RGB setup with ergonomic chair.' },
  { id: 'espresso_bar', name: 'Italian Bean-to-Cup Espresso Bar', category: 'Kitchen', price: 490, comfort: 5, color: '#78350f', actionLabel: 'Pull Double Espresso', energyBoost: 24, happinessBoost: 6, description: 'Barista-grade morning caffeine at home.' },
  { id: 'king_canopy_bed', name: 'Four-Poster King Canopy Bed', category: 'Bedroom', price: 1450, comfort: 12, color: '#451a03', actionLabel: 'Power Nap in Luxury', energyBoost: 35, happinessBoost: 10, description: 'Egyptian cotton sheets for peak sleep recovery.' },
  { id: 'wine_fridge', name: 'Dual-Zone Climate Wine Fridge', category: 'Kitchen', price: 620, comfort: 6, color: '#1f2937', actionLabel: 'Chill Vintage Bottle', energyBoost: 4, happinessBoost: 10, description: 'Holds 36 bottles at cellar temperature.' },
  { id: 'treadmill_pro', name: 'Smart Running Treadmill', category: 'Luxury', price: 890, comfort: 5, color: '#334155', actionLabel: 'Run 5K Workout', energyBoost: -12, happinessBoost: 12, fitnessBoost: 16, description: 'Boosts Fitness & lowers Stress.' },
  { id: 'grand_piano', name: 'Ebony Baby Grand Piano', category: 'Luxury', price: 3800, comfort: 15, color: '#09090b', actionLabel: 'Play Chopin Nocturne', energyBoost: 5, happinessBoost: 24, description: 'Showstopping centrepiece for villas & estates.' },
  { id: 'hot_tub', name: 'Cedar Garden Hot Tub', category: 'Garden & Balcony', price: 2400, comfort: 14, color: '#0284c7', actionLabel: 'Soak in Hot Tub', energyBoost: 28, happinessBoost: 22, description: 'Steaming jets under the Kindlewick night sky.' },
  { id: 'bbq_station', name: 'Stainless Outdoor BBQ Grill', category: 'Garden & Balcony', price: 420, comfort: 6, color: '#52525b', actionLabel: 'Fire Up BBQ', energyBoost: 10, happinessBoost: 12, description: 'Perfect for Sunday garden gatherings.' },
  { id: 'olive_tree', name: 'Potted Mediterranean Olive Tree', category: 'Garden & Balcony', price: 145, comfort: 4, color: '#3f6212', actionLabel: 'Mist Olive Leaves', energyBoost: 3, happinessBoost: 5, description: 'Warm terracotta pot with gnarled trunk.' },
  { id: 'persian_rug', name: 'Hand-Knotted Crimson Persian Rug', category: 'Living', price: 340, comfort: 5, color: '#7f1d1d', actionLabel: 'Admire Craftsmanship', happinessBoost: 6, description: 'Rich heritage pattern that warms any floor.' },
  { id: 'crystal_chandelier', name: 'Gold & Crystal Chandelier', category: 'Luxury', price: 1850, comfort: 11, color: '#eab308', actionLabel: 'Dim Mood Lights', happinessBoost: 14, description: 'Warm luxury sparkle across the room.' },
  { id: 'freestanding_bath', name: 'Roll-Top Clawfoot Bathtub', category: 'Bedroom', price: 960, comfort: 9, color: '#f8fafc', actionLabel: 'Take Bubble Bath', energyBoost: 22, happinessBoost: 16, description: 'Restores Hygiene to 100% and melts stress.' },
  // Kettlenet Router Furniture (delivered by Dev on installation!)
  { id: 'kettlenet_router', name: 'Kettlenet Router', category: 'Tech', price: 0, comfort: 2, color: '#7c3aed', actionLabel: 'Run Speed Test', happinessBoost: 4, description: 'Wooden router stand with white Kettlenet full-fibre hub. Place inside your home to activate Wi-Fi!' },
  // Christmas Indoor Trees & Holiday Decor
  { id: 'xmas_tree_classic', name: 'Classic Artificial Tree', category: 'Living', price: 45, comfort: 6, color: '#15803d', actionLabel: 'Dress Christmas Tree', happinessBoost: 10, description: 'Full green spruce complete with baubles, tinsel, and warm fairy lights.' },
  { id: 'xmas_tree_pencil', name: 'Slim Pencil Pine', category: 'Living', price: 35, comfort: 5, color: '#166534', actionLabel: 'Dress Christmas Tree', happinessBoost: 8, description: 'Space-saving tall pine with baubles, tinsel, and twinkling lights.' },
  { id: 'xmas_tree_snow', name: 'Snow-Tipped Fir', category: 'Living', price: 60, comfort: 7, color: '#1e6b52', actionLabel: 'Dress Christmas Tree', happinessBoost: 12, description: 'Flocked snowy fir branches dressed with festive baubles and warm glow.' },
  { id: 'xmas_tree_white', name: 'White Christmas Tree', category: 'Living', price: 50, comfort: 6, color: '#f8fafc', actionLabel: 'Dress Christmas Tree', happinessBoost: 11, description: 'Crisp winter-white artificial tree ready for colourful baubles and tinsel.' },
  { id: 'xmas_santa_figure', name: 'Father Christmas Figure', category: 'Living', price: 9, comfort: 2, color: '#c9332b', actionLabel: 'Admire Father Christmas', happinessBoost: 4, description: 'Classic mantelpiece Father Christmas ornament in velvet red.' },
  { id: 'xmas_fair_isle_rug', name: 'Fair Isle Christmas Rug', category: 'Living', price: 28, comfort: 4, color: '#991b1b', actionLabel: 'Warm Your Feet', happinessBoost: 5, description: 'Cosy woven Fair Isle snowflake rug for festive evenings.' },
  // Shop Fit-Out Furniture & Commercial Kit
  { id: 'shop_counter_till', name: 'Service Counter & Till', category: 'Tech', price: 180, comfort: 4, color: '#0f766e', actionLabel: 'Open The Till', description: 'Teal front counter with POS till and 5-star Food Hygiene rating sticker.' },
  { id: 'shop_boba_boiler', name: 'Pearl-Boiling Burner Station', category: 'Kitchen', price: 145, comfort: 4, color: '#334155', actionLabel: 'Check Tapioca Pearls', description: 'Twin copper pearl-boiling pots, topping jars & cup sealing station.' },
  { id: 'shop_drinks_fridge', name: 'Chilled Drinks Display Fridge', category: 'Kitchen', price: 165, comfort: 4, color: '#0284c7', actionLabel: 'Restock Chiller', description: 'Glass-front commercial beverage chiller for teas, syrups & sodas.' },
  { id: 'shop_pizza_oven', name: 'Wood-Fired Brick Pizza Oven', category: 'Kitchen', price: 320, comfort: 6, color: '#9a3412', actionLabel: 'Check Oven Dial', description: 'Domed clay & brick wood-fired oven with chimney temperature dial.' },
  { id: 'shop_pizza_prep', name: 'Multi-Tray Pizza Prep Counter', category: 'Kitchen', price: 150, comfort: 4, color: '#d4a373', actionLabel: 'Prep Dough & Toppings', description: 'Chilled topping wells for mozzarella, basil, pepperoni & mushrooms.' },
  { id: 'shop_bistro_table', name: 'Café Bistro Table & Chairs', category: 'Living', price: 85, comfort: 3, color: '#92400e', actionLabel: 'Wipe Bistro Table', description: 'Round timber bistro table with two café chairs for sit-in guests.' },
  { id: 'shop_menu_board', name: 'Wall Chalkboard Menu', category: 'Living', price: 45, comfort: 2, color: '#1e293b', actionLabel: 'Chalk Daily Specials', description: 'Hand-lettered specials board that lifts customer tips & shop rating.' },
  { id: 'shop_potted_plant', name: 'Shop Potted Ficus Plant', category: 'Garden & Balcony', price: 34, comfort: 2, color: '#15803d', actionLabel: 'Water Shop Plant', description: 'Fresh greenery that boosts your shop decorating star rating.' },
];

export interface ChristmasShopItemDef {
  id: string;
  name: string;
  price: number;
  section: 'trees' | 'indoor' | 'outdoor';
  color: string;
  placementInfo: string;
  seasonInfo: string;
  lightingInfo?: string;
  hangingInfo?: string;
  motif?: 'star' | 'snowflake' | 'noel';
  description: string;
}

export const CHRISTMAS_SHOP_ITEMS: ChristmasShopItemDef[] = [
  {
    id: 'xmas_tree_classic',
    name: 'Classic artificial tree',
    price: 45,
    section: 'trees',
    color: '#15803d',
    placementInfo: 'Inside your home',
    seasonInfo: 'Keep all year · dress in December',
    lightingInfo: 'Comes with baubles, tinsel & warm lights',
    description: 'Traditional lush green spruce you can dress with baubles, tinsel, and twinkling lights at home.',
  },
  {
    id: 'xmas_tree_pencil',
    name: 'Slim pencil pine',
    price: 35,
    section: 'trees',
    color: '#166534',
    placementInfo: 'Inside your home',
    seasonInfo: 'Keep all year · dress in December',
    lightingInfo: 'Comes with baubles, tinsel & lights',
    description: 'Tall narrow pine ideal for starter flats and cosy corners.',
  },
  {
    id: 'xmas_tree_snow',
    name: 'Snow-tipped fir',
    price: 60,
    section: 'trees',
    color: '#2c7a7b',
    placementInfo: 'Inside your home',
    seasonInfo: 'Keep all year · dress in December',
    lightingInfo: 'Frosted tips with baubles, tinsel & lights',
    description: 'Premium frosted alpine fir dusted with winter snow.',
  },
  {
    id: 'xmas_tree_white',
    name: 'White Christmas tree',
    price: 50,
    section: 'trees',
    color: '#e2e8f0',
    placementInfo: 'Inside your home',
    seasonInfo: 'Keep all year · dress in December',
    lightingInfo: 'Bright snow-white branches with baubles & lights',
    description: 'Statement snow-white tree that makes rainbow or gold baubles pop.',
  },
  {
    id: 'xmas_santa_figure',
    name: 'Father Christmas figure',
    price: 9,
    section: 'indoor',
    color: '#c9332b',
    placementInfo: 'Inside your home',
    seasonInfo: 'Festive ornament',
    description: 'Cheerful Father Christmas figurine for your sideboard or mantelpiece.',
  },
  {
    id: 'xmas_fair_isle_rug',
    name: 'Fair Isle Christmas rug',
    price: 28,
    section: 'indoor',
    color: '#991b1b',
    placementInfo: 'Inside your home',
    seasonInfo: 'Festive woven rug',
    description: 'Warm Nordic Fair Isle patterned rug in crimson, cream, and spruce.',
  },
  {
    id: 'xmas_out_door',
    name: 'Lights round the front door',
    price: 24,
    section: 'outdoor',
    color: '#f59e0b',
    placementInfo: 'On the front of your house',
    seasonInfo: 'From the 1st of December till Twelfth Night, every year',
    lightingInfo: 'Any colour, and how they light up',
    hangingInfo: 'Round it, an arch over the top, or a curtain of lights',
    description: 'Weatherproof outdoor string lights tailored to frame your front doorstep.',
  },
  {
    id: 'xmas_out_window',
    name: 'Lights round the front window',
    price: 24,
    section: 'outdoor',
    color: '#38bdf8',
    placementInfo: 'On the front of your house',
    seasonInfo: 'From the 1st of December till Twelfth Night, every year',
    lightingInfo: 'Any colour, and how they light up',
    hangingInfo: 'Fits standard & bay windows · round it, across the top, or a curtain of lights',
    description: 'Bright exterior bulbs made to dress downstairs bay windows or upstairs frames.',
  },
  {
    id: 'xmas_out_gutter',
    name: 'Lights along the gutter',
    price: 28,
    section: 'outdoor',
    color: '#facc15',
    placementInfo: 'On the front of your house',
    seasonInfo: 'From the 1st of December till Twelfth Night, every year',
    lightingInfo: 'Any colour, and how they light up',
    hangingInfo: 'Icicles, a straight run, or festive swags along the eaves & floor band',
    description: 'Roofline icicle & swag LED run spanning the whole front eaves of your home.',
  },
  {
    id: 'xmas_out_motif_star',
    name: 'Wall motif light · Star',
    price: 26,
    section: 'outdoor',
    color: '#fbbf24',
    placementInfo: 'On the front of your house (+ wall slots)',
    seasonInfo: 'From the 1st of December till Twelfth Night, every year',
    lightingInfo: 'Any colour · steady, twinkling, glowing, or sparkling',
    hangingInfo: 'Mounts on any + wall spot on your house front',
    motif: 'star',
    description: 'Illuminated LED Bethlehem star silhouette for your brick facade.',
  },
  {
    id: 'xmas_out_motif_snowflake',
    name: 'Wall motif light · Snowflake',
    price: 26,
    section: 'outdoor',
    color: '#7dd3fc',
    placementInfo: 'On the front of your house (+ wall slots)',
    seasonInfo: 'From the 1st of December till Twelfth Night, every year',
    lightingInfo: 'Any colour · steady, twinkling, glowing, or sparkling',
    hangingInfo: 'Mounts on any + wall spot on your house front',
    motif: 'snowflake',
    description: 'Crisp illuminated winter snowflake wall motif.',
  },
  {
    id: 'xmas_out_motif_noel',
    name: 'Wall motif light · "NOEL" sign',
    price: 32,
    section: 'outdoor',
    color: '#f43f5e',
    placementInfo: 'On the front of your house (+ wall slots)',
    seasonInfo: 'From the 1st of December till Twelfth Night, every year',
    lightingInfo: 'Any colour · steady, chasing, blinking, or sparkling',
    hangingInfo: 'Mounts on any + wall spot on your house front',
    motif: 'noel',
    description: 'Classic glowing "NOEL" rope-light lettering for the front of your house.',
  },
];

export interface ScranMenuItem {
  id: string;
  name: string;
  price: number;
  hunger: number;
  energy: number;
  happiness: number;
  isAlcohol?: boolean;
  abv?: string;
  desc: string;
}

export interface ScranRestaurant {
  id: string;
  name: string;
  category: 'Chippy' | 'Indian' | 'Chinese' | 'Pizza' | 'Café' | 'Bakery' | 'Pub Grub' | 'Wine & Spirits' | 'Shop';
  rating: number;
  reviews: number;
  eta: string;
  deliveryFee: number;
  badgeColor: string;
  emoji: string;
  tagline: string;
  is18Plus?: boolean;
  items: ScranMenuItem[];
}

export const SCRAN_RESTAURANTS: ScranRestaurant[] = [
  {
    id: 'tandoori_scran',
    name: 'Kindlewick Tandoori',
    category: 'Indian',
    rating: 4.9,
    reviews: 412,
    eta: '20–30 min',
    deliveryFee: 1.99,
    badgeColor: '#9f1239',
    emoji: '🍛',
    tagline: 'Authentic curries, tandoori grills & garlic naan',
    items: [
      { id: 'tikka_masala', name: 'Chicken Tikka Masala & Pilau Rice', price: 12.5, hunger: 68, energy: 22, happiness: 14, desc: 'Rich creamy tomato masala with fragrant basmati.' },
      { id: 'lamb_rogan', name: 'Lamb Rogan Josh + Garlic Naan', price: 13.9, hunger: 74, energy: 24, happiness: 16, desc: 'Slow-braised Kashmiri lamb with blistered naan.' },
      { id: 'paneer_biryani', name: 'Shahi Paneer Biryani & Raita', price: 11.5, hunger: 65, energy: 20, happiness: 14, desc: 'Saffron-infused rice with spiced paneer & mint yoghurt.' },
      { id: 'samosa_box', name: 'Punjabi Samosa & Onion Bhaji Box', price: 5.5, hunger: 32, energy: 10, happiness: 8, desc: 'Crisp pastries with tamarind chutney.' },
    ],
  },
  {
    id: 'dragon_wok',
    name: 'Dragon Wok Kindlewick',
    category: 'Chinese',
    rating: 4.8,
    reviews: 329,
    eta: '18–28 min',
    deliveryFee: 1.79,
    badgeColor: '#b91c1c',
    emoji: '🥡',
    tagline: 'Wok-fired noodles, crispy duck & dim sum',
    items: [
      { id: 'crispy_duck', name: 'Half Crispy Aromatic Duck & Pancakes', price: 16.5, hunger: 75, energy: 25, happiness: 18, desc: 'Served with hoisin sauce, spring onion & cucumber.' },
      { id: 'chow_mein', name: 'Special House Chow Mein', price: 9.8, hunger: 58, energy: 18, happiness: 11, desc: 'Wok-tossed egg noodles with prawns, chicken & char siu.' },
      { id: 'sweet_sour', name: 'Sweet & Sour Chicken + Egg Fried Rice', price: 10.9, hunger: 64, energy: 20, happiness: 13, desc: 'Classic British-Chinese takeaway favourite.' },
      { id: 'dim_sum', name: 'Steamed Dim Sum Dumpling Platter', price: 7.5, hunger: 36, energy: 12, happiness: 10, desc: '8 handmade pork & prawn dumplings with chilli oil.' },
    ],
  },
  {
    id: 'bella_napoli',
    name: 'Bella Napoli Wood-Fired',
    category: 'Pizza',
    rating: 4.7,
    reviews: 274,
    eta: '15–25 min',
    deliveryFee: 1.49,
    badgeColor: '#15803d',
    emoji: '🍕',
    tagline: '48-hour sourdough pizzas & tiramisu',
    items: [
      { id: 'diavola', name: '12" Pepperoni Diavola Sourdough', price: 13.0, hunger: 66, energy: 20, happiness: 14, desc: 'San Marzano tomato, fior di latte, hot honey.' },
      { id: 'truffle_shroom', name: 'Truffle Mushroom & Burrata Pizza', price: 14.5, hunger: 64, energy: 19, happiness: 16, desc: 'Wild woodland mushrooms & creamy burrata.' },
      { id: 'tiramisu', name: 'Homemade Espresso Tiramisu', price: 5.9, hunger: 25, energy: 16, happiness: 12, desc: 'Mascarpone cream soaked in Italian espresso.' },
    ],
  },
  {
    id: 'golden_plaice_scran',
    name: 'The Golden Plaice',
    category: 'Chippy',
    rating: 4.8,
    reviews: 518,
    eta: '12–20 min',
    deliveryFee: 1.49,
    badgeColor: '#0369a1',
    emoji: '🍟',
    tagline: 'Proper battered cod, chippy chips & mushy peas',
    items: [
      { id: 'cod_chips', name: 'Large Cod, Chips & Mushy Peas', price: 10.5, hunger: 72, energy: 24, happiness: 15, desc: 'Crispy golden batter with salt & vinegar.' },
      { id: 'pie_chips', name: 'Steak & Ale Pie, Chips & Gravy', price: 8.9, hunger: 66, energy: 22, happiness: 12, desc: 'Rich northern chippy gravy.' },
    ],
  },
  {
    id: 'cafe_rosa_scran',
    name: 'Café Rosa',
    category: 'Café',
    rating: 4.9,
    reviews: 351,
    eta: '15–25 min',
    deliveryFee: 1.49,
    badgeColor: '#c2410c',
    emoji: '🥓',
    tagline: 'Full English breakfasts, bacon butties & flat whites',
    items: [
      { id: 'full_english', name: 'Rosa’s Full English Breakfast', price: 9.5, hunger: 70, energy: 30, happiness: 14, desc: '2 sausages, bacon, eggs, beans, hash browns & toast.' },
      { id: 'bacon_butty', name: 'Double Bacon Butty & Builder’s Tea', price: 5.2, hunger: 42, energy: 20, happiness: 9, desc: 'Thick white bloomer with brown or red sauce.' },
    ],
  },
  {
    id: 'rosies_scran',
    name: "Rosie's Bakery",
    category: 'Bakery',
    rating: 4.8,
    reviews: 187,
    eta: '10–20 min',
    deliveryFee: 1.49,
    badgeColor: '#a16207',
    emoji: '🥐',
    tagline: 'Warm sausage rolls, Cornish pasties & Yule logs',
    items: [
      { id: 'pasty_bundle', name: 'Warm Steak Pasty & Custard Tart', price: 5.8, hunger: 46, energy: 16, happiness: 11, desc: 'Fresh out of Rosie’s morning oven.' },
      { id: 'yule_log', name: 'Bake of the Day: Chocolate Yule Log', price: 4.5, hunger: 30, energy: 14, happiness: 14, desc: 'Seasonal bakery treat.' },
    ],
  },
  {
    id: 'cork_barrel_wine',
    name: 'Cork & Barrel Wine Cellar',
    category: 'Wine & Spirits',
    rating: 4.9,
    reviews: 164,
    eta: '15–25 min',
    deliveryFee: 2.49,
    badgeColor: '#581c87',
    emoji: '🍷',
    tagline: 'Fine wines, Champagne & craft ales · 18+ ID Required',
    is18Plus: true,
    items: [
      { id: 'malbec_red', name: 'Mendoza Reserve Malbec (750ml)', price: 16.5, hunger: 10, energy: 8, happiness: 18, isAlcohol: true, abv: '14.0% ABV', desc: 'Velvety Argentine red wine. 18+ ID check at checkout.' },
      { id: 'prosecco_doc', name: 'Veneto Prosecco DOC Brut (750ml)', price: 14.0, hunger: 8, energy: 8, happiness: 16, isAlcohol: true, abv: '11.5% ABV', desc: 'Crisp celebratory Italian fizz. 18+ ID required.' },
      { id: 'vintage_champagne', name: 'Grand Cru Vintage Champagne', price: 58.0, hunger: 10, energy: 14, happiness: 32, isAlcohol: true, abv: '12.5% ABV', desc: 'Pure celebration in a bottle. 18+ ID required.' },
      { id: 'yorkshire_ipa', name: 'Kindlewick Craft IPA 6-Pack', price: 15.0, hunger: 12, energy: 10, happiness: 15, isAlcohol: true, abv: '5.4% ABV', desc: 'Brewed locally in Yorkshire. 18+ ID required.' },
    ],
  },
  {
    id: 'corner_shop_scran',
    name: 'The Corner Shop',
    category: 'Shop',
    rating: 3.9,
    reviews: 640,
    eta: '10–20 min',
    deliveryFee: 1.99,
    badgeColor: '#334155',
    emoji: '🛒',
    tagline: 'Open late · Snacks, meal deals & essentials',
    items: [
      { id: 'meal_deal', name: 'Kindlewick Meal Deal (Wrap + Crisps + Drink)', price: 4.5, hunger: 40, energy: 18, happiness: 7, desc: 'Quick, reliable snack combo.' },
      { id: 'ben_jerry', name: 'Cookie Dough Ice Cream Tub', price: 5.5, hunger: 26, energy: 12, happiness: 14, desc: 'Late night sofa comfort.' },
    ],
  },
];

export interface CabTierDef {
  id: CabTier;
  name: string;
  subtitle: string;
  seats: number;
  multiplier: number;
  etaBonus: number;
  color: string;
  carModels: string[];
  happinessBonus: number;
}

export const CAB_TIERS: CabTierDef[] = [
  { id: 'go', name: 'Kettle Go', subtitle: 'Affordable everyday hatchbacks', seats: 4, multiplier: 1.0, etaBonus: 0, color: '#22c55e', carModels: ['Vauxhall Corsa', 'Ford Fiesta', 'Toyota Yaris'], happinessBonus: 2 },
  { id: 'comfort', name: 'Kettle Comfort', subtitle: 'Newer saloons · Extra legroom', seats: 4, multiplier: 1.35, etaBonus: -1, color: '#3b82f6', carModels: ['Skoda Octavia', 'VW Passat', 'Toyota Prius'], happinessBonus: 5 },
  { id: 'xl', name: 'Kettle XL', subtitle: 'Spacious 6-seater MPVs & vans', seats: 6, multiplier: 1.65, etaBonus: 0, color: '#f59e0b', carModels: ['Ford Tourneo', 'Mercedes Vito', 'VW Caddy Maxi'], happinessBonus: 6 },
  { id: 'black', name: 'Kettle Black', subtitle: 'Chauffeur luxury · Quiet cabin', seats: 4, multiplier: 2.3, etaBonus: -2, color: '#eab308', carModels: ['Jaguar XF Black', 'Mercedes E-Class', 'Range Rover Velar'], happinessBonus: 14 },
];

export const CAB_DRIVERS = [
  { name: 'Tariq Mahmood', rating: 4.96, rides: 3412, since: 2019, bio: 'Knows every shortcut past High Street roadworks.' },
  { name: 'Linda Briggs', rating: 4.92, rides: 2180, since: 2020, bio: 'Always has mints on the dash and Radio 2 playing.' },
  { name: 'Kieran Doyle', rating: 4.89, rides: 1640, since: 2021, bio: 'Former bus driver — smooth braking guaranteed.' },
  { name: 'Amina Hassan', rating: 4.98, rides: 4050, since: 2018, bio: 'Top-rated Kettle Black & Comfort specialist.' },
];

export interface StoryChapterDef {
  chapter: number;
  title: string;
  subtitle: string;
  characters: string[];
  summary: string;
  objectives: { id: string; label: string; rewardCash: number; rewardHappiness: number }[];
}

export const STORY_CHAPTERS: StoryChapterDef[] = [
  {
    chapter: 1,
    title: 'Chapter 1 · Fresh Start on Kindlewick',
    subtitle: 'Mum, Dad & Maureen help you settle into No. 13',
    characters: ['Mum', 'Dad', 'Maureen', 'Mrs Hopkins'],
    summary: 'Collect your keys from Hopkins Lettings, settle into 13 Kindlewick, say hello to Maureen next door, and earn your first pay packet.',
    objectives: [
      { id: 'st_keys', label: 'Collect flat keys from Hopkins Lettings', rewardCash: 25, rewardHappiness: 6 },
      { id: 'st_maureen', label: 'Have a doorstep natter with Maureen (No. 11)', rewardCash: 15, rewardHappiness: 8 },
      { id: 'st_first_shift', label: 'Complete your first interactive job shift', rewardCash: 40, rewardHappiness: 10 },
    ],
  },
  {
    chapter: 2,
    title: 'Chapter 2 · Finding Your Feet',
    subtitle: 'Friends, Sunday Roast & Neighbourhood Ties',
    characters: ['Mum', 'Gary', 'Mrs Patel', 'Stan', 'Bev'],
    summary: 'Build friendships across Kindlewick, join Gary & Stan at The Red Lion Quiz Night, order a takeaway on Scran and give the flat a personal touch with your first piece of furniture.',
    objectives: [
      { id: 'st_quiz', label: 'Play Wednesday Quiz Night or have a pint at The Red Lion', rewardCash: 50, rewardHappiness: 10 },
      { id: 'st_scran', label: 'Order your first meal (or 18+ wine) on Scran', rewardCash: 30, rewardHappiness: 8 },
      { id: 'st_furnish', label: 'Place your first piece of furniture at home', rewardCash: 24, rewardHappiness: 10 },
    ],
  },
  {
    chapter: 3,
    title: 'Chapter 3 · Wheels, Rails & Ambition',
    subtitle: 'Dad’s car advice, Sandra’s trains & upgrading your phone',
    characters: ['Dad', 'Ray Tully', 'Sandra', 'Mr Okafor'],
    summary: 'Inspect a 3D car at Tully’s Motors, try a Coastway Rail turn from Kindlewick Station, and upgrade your handset at KettleTech Phone Store.',
    objectives: [
      { id: 'st_car', label: 'Buy a vehicle from Tully’s Motors 3D Showroom', rewardCash: 150, rewardHappiness: 14 },
      { id: 'st_phone', label: 'Upgrade your handset in the Phone Store', rewardCash: 100, rewardHappiness: 12 },
      { id: 'st_train', label: 'Sign on with Sandra & drive a Coastway Rail train', rewardCash: 120, rewardHappiness: 12 },
    ],
  },
  {
    chapter: 4,
    title: 'Chapter 4 · High Street Boss',
    subtitle: 'Priya, Bev & your own Kindlewick business empire',
    characters: ['Priya', 'Bev', 'Mrs Hopkins', 'Council'],
    summary: 'Lease a shop unit, serve live customer orders at the till, hire staff, and become a Verified Pet Owner at Hutch & Hay.',
    objectives: [
      { id: 'st_business', label: 'Open your own Kindlewick High Street business', rewardCash: 300, rewardHappiness: 16 },
      { id: 'st_pet', label: 'Complete Pet Verification & adopt a pet', rewardCash: 100, rewardHappiness: 14 },
      { id: 'st_council', label: 'Vote in a Kindlewick Council poll or obtain a licence', rewardCash: 80, rewardHappiness: 8 },
    ],
  },
  {
    chapter: 5,
    title: 'Chapter 5 · Kindlewick Landlord & Legend',
    subtitle: 'Villas, Tenants & the 900-Score Obsidian Infinity Card',
    characters: ['Mum', 'Dad', 'Liam', 'All Neighbours'],
    summary: 'Move into a luxury home, rent out an owned apartment to tenants, reach 900 Credit Score for the Obsidian Infinity Card, and reach peak happiness!',
    objectives: [
      { id: 'st_landlord', label: 'Own a property & rent it out to a tenant', rewardCash: 500, rewardHappiness: 20 },
      { id: 'st_infinity', label: 'Reach 900 Credit Score & unlock Obsidian Infinity Card', rewardCash: 1000, rewardHappiness: 30 },
      { id: 'st_villa', label: 'Move into a 5BHK Villa or 7BHK Grand Manor', rewardCash: 1500, rewardHappiness: 30 },
    ],
  },
];

export const PET_QUIZ_QUESTIONS = [
  {
    q: 'How often should you refresh your pet’s drinking water?',
    options: ['Once a week', 'Every single day', 'Only in summer'],
    correct: 1,
  },
  {
    q: 'What does a UK microchip registration ensure?',
    options: ['Free food forever', 'Your pet can be reunited with you if lost', 'Automatic vet insurance'],
    correct: 1,
  },
  {
    q: 'If your home is a small 1BHK flat, which pet is happiest?',
    options: ['A giant farm horse', 'A well-cared-for hamster, guinea pig or budgie', 'A pack of 8 huskies'],
    correct: 1,
  },
];

export const COUNCIL_POLLS = [
  {
    id: 'poll_park',
    title: 'Victoria Park Spring Upgrade',
    options: ['New Duck Pond Footbridge', 'Outdoor Bandstand', 'Floodlit Dog Agility Ring'],
  },
  {
    id: 'poll_highst',
    title: 'High Street Traffic Scheme',
    options: ['Fix Kindlewick St Potholes First', 'More Free 2-Hour Parking', 'Pedestrianise Market Square'],
  },
];

export const INSURANCE_PLANS = [
  { id: 'car' as const, name: 'Comprehensive Motor Cover', weeklyCost: 14, desc: 'Cuts Tully’s Motors crash repair bills by 80% & includes free breakdown tow.' },
  { id: 'home' as const, name: 'Home & Contents Shield', weeklyCost: 9, desc: 'Protects furniture, covers accidental damage & adds +10 Credit Score.' },
  { id: 'health' as const, name: 'Kindlewick Health & Income Cover', weeklyCost: 11, desc: 'Prevents energy crash penalties & boosts daily wellbeing recovery.' },
  { id: 'pet' as const, name: 'PawCare Vet Insurance', weeklyCost: 6, desc: 'Covers annual vaccinations, microchipping & emergency vet fees.' },
];
