import { UsedCarListing } from '../types/game';
import { TownBuilding } from './worldData';

export interface StockDefinition {
  ticker: string;
  name: string;
  sector: string;
  basePrice: number;
  volatility: number; // daily % swing
  dividendYieldPct: number;
  description: string;
}

export const STOCK_CATALOG: StockDefinition[] = [
  {
    ticker: 'CWR',
    name: 'Coastway Rail plc',
    sector: 'Transport',
    basePrice: 142.5,
    volatility: 0.045,
    dividendYieldPct: 2.1,
    description: 'Regional rail operator connecting Kindlewick, Pendlebridge and Saundersby.',
  },
  {
    ticker: 'KNT',
    name: 'KettleNet Fibre Group',
    sector: 'Telecom & Tech',
    basePrice: 286.0,
    volatility: 0.068,
    dividendYieldPct: 1.4,
    description: 'Full-fibre broadband and 5G towers powering northern coastal towns.',
  },
  {
    ticker: 'PEN',
    name: 'Pennyfields Retail',
    sector: 'Consumer',
    basePrice: 68.4,
    volatility: 0.035,
    dividendYieldPct: 3.4,
    description: 'High-street grocer and household essentials chain across Yorkshire.',
  },
  {
    ticker: 'KPC',
    name: 'Kindlewick Power Co.',
    sector: 'Energy',
    basePrice: 118.2,
    volatility: 0.042,
    dividendYieldPct: 4.1,
    description: 'Offshore wind and coastal grid utility provider.',
  },
  {
    ticker: 'HOP',
    name: 'Hopkins Estates REIT',
    sector: 'Property',
    basePrice: 94.8,
    volatility: 0.032,
    dividendYieldPct: 4.8,
    description: 'Residential lettings, seaside cottages, and commercial high-street units.',
  },
  {
    ticker: 'VLT',
    name: 'Voltway Motors UK',
    sector: 'Automotive',
    basePrice: 312.0,
    volatility: 0.085,
    dividendYieldPct: 0.5,
    description: 'Electric city hatchbacks and next-gen solid-state battery R&D.',
  },
];

export const INITIAL_GOLD_PRICE_PER_GRAM = 68.5; // £ per gram (24K)

export interface MutualFundDefinition {
  id: string;
  name: string;
  category: 'Equity' | 'Debt' | 'Balanced';
  risk: 'Low' | 'Moderate' | 'High';
  baseNav: number;
  expectedAnnualPct: number;
  volatility: number;
  expenseRatioPct: number;
  summary: string;
}

export const MUTUAL_FUND_CATALOG: MutualFundDefinition[] = [
  {
    id: 'mf_uk_growth',
    name: 'Kindlewick Blue-Chip Equity',
    category: 'Equity',
    risk: 'High',
    baseNav: 42.5,
    expectedAnnualPct: 13.5,
    volatility: 0.036,
    expenseRatioPct: 0.45,
    summary: 'High-growth UK & tech equities for long-term wealth compounding.',
  },
  {
    id: 'mf_balanced_income',
    name: 'Northern Balanced Advantage',
    category: 'Balanced',
    risk: 'Moderate',
    baseNav: 28.4,
    expectedAnnualPct: 9.2,
    volatility: 0.02,
    expenseRatioPct: 0.35,
    summary: 'Dynamic 60/40 mix of dividend stocks and gilt bonds for steady upside.',
  },
  {
    id: 'mf_gilt_safe',
    name: 'Treasury Gilt & Corporate Debt',
    category: 'Debt',
    risk: 'Low',
    baseNav: 18.2,
    expectedAnnualPct: 6.1,
    volatility: 0.006,
    expenseRatioPct: 0.18,
    summary: 'Capital-preserving fixed-income fund beating standard savings interest.',
  },
];

export const FD_TENURE_OPTIONS = [
  { days: 7, label: '7 Days (Short)', annualRatePct: 5.5 },
  { days: 14, label: '14 Days (Flex)', annualRatePct: 6.8 },
  { days: 28, label: '28 Days (Monthly)', annualRatePct: 8.2 },
  { days: 56, label: '56 Days (High Yield)', annualRatePct: 9.8 },
];

export interface ParkStallItem {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  subtitle: string;
  kind: 'furniture' | 'cycle' | 'lighting' | 'drink';
  itemId?: string;
  energyBoost?: number;
  hungerBoost?: number;
  happinessBoost?: number;
  drinkColor?: string;
  outdoorLightId?: string;
}

export interface ParkStallDefinition {
  id: 'stall_furniture' | 'stall_cycles' | 'stall_lamps' | 'stall_drinks';
  title: string;
  shortLabel: string;
  stripeColorA: string;
  stripeColorB: string;
  vendorName: string;
  greeting: string;
  x: number;
  z: number;
  items: ParkStallItem[];
}

export const PARK_MARKET_STALLS: ParkStallDefinition[] = [
  {
    id: 'stall_furniture',
    title: 'Second-Hand Furniture Stall',
    shortLabel: 'PRE-LOVED HOME',
    stripeColorA: '#1d4ed8',
    stripeColorB: '#f8fafc',
    vendorName: 'Arthur',
    greeting: 'Solid oak and cosy sofas at half the high-street price, love!',
    x: -21.2,
    z: 7.4,
    items: [
      { id: 'sh_sofa', name: 'Vintage 2-Seater Sofa', price: 85, originalPrice: 175, subtitle: 'Soft tartan cushions · delivered to storage', kind: 'furniture', itemId: 'sofa_cosy' },
      { id: 'sh_table', name: 'Pre-Owned Oak Coffee Table', price: 32, originalPrice: 70, subtitle: 'Warm polished grain · delivered to storage', kind: 'furniture', itemId: 'coffee_table' },
      { id: 'sh_chair', name: 'Fireside Wingback Armchair', price: 48, originalPrice: 95, subtitle: 'Sit anywhere at home · delivered to storage', kind: 'furniture', itemId: 'armchair' },
      { id: 'sh_rug', name: 'Hand-Woven Wool Rug', price: 24, originalPrice: 55, subtitle: 'Cozy floor accent · delivered to storage', kind: 'furniture', itemId: 'rug_patterned' },
      { id: 'sh_shelf', name: 'Pine Bookcase', price: 38, originalPrice: 80, subtitle: 'Loaded with paperbacks · delivered to storage', kind: 'furniture', itemId: 'bookshelf' },
    ],
  },
  {
    id: 'stall_cycles',
    title: 'Second-Hand Cycles Stall',
    shortLabel: 'USED CYCLES',
    stripeColorA: '#15803d',
    stripeColorB: '#fef9c3',
    vendorName: 'Mick',
    greeting: 'Freshly oiled chains and pumped tyres — ride away right now!',
    x: -17.6,
    z: 7.4,
    items: [
      { id: 'cyc_commuter', name: 'Refurbished Town Roadster', price: 65, originalPrice: 135, subtitle: 'Classic step-through frame with wicker basket & bell', kind: 'cycle' },
      { id: 'cyc_vintage', name: 'Vintage 3-Speed Cruiser', price: 88, originalPrice: 165, subtitle: 'British racing green frame, smooth hub gears', kind: 'cycle' },
      { id: 'cyc_fixie', name: 'Quick-Nip Alloy Commuter', price: 110, originalPrice: 195, subtitle: 'Lightweight commuter — ready on the park path', kind: 'cycle' },
    ],
  },
  {
    id: 'stall_lamps',
    title: 'Lamps & Lighting Stall',
    shortLabel: 'LAMPS & LIGHTS',
    stripeColorA: '#b45309',
    stripeColorB: '#fffbeb',
    vendorName: 'Nadia',
    greeting: 'Warm brass lamps for indoors and twinkling fairy lights for your front windows!',
    x: -10.4,
    z: 7.4,
    items: [
      { id: 'lmp_floor', name: 'Warm Brass Standing Lamp', price: 29, originalPrice: 58, subtitle: 'Soft golden indoor glow · sent to home storage', kind: 'furniture', itemId: 'floor_lamp' },
      { id: 'lmp_desk', name: 'Emerald Banker Desk Lamp', price: 18, originalPrice: 36, subtitle: 'Cosy study lamp · sent to home storage', kind: 'furniture', itemId: 'lamp_desk' },
      { id: 'lmp_fairy', name: 'Warm White Window Fairy Lights', price: 14, subtitle: 'Outdoor window & eaves string · Lights Editor', kind: 'lighting', outdoorLightId: 'xmas_string_warm' },
      { id: 'lmp_icicles', name: 'Frosty Icicle Eaves Curtain', price: 22, subtitle: 'Sparkling roofline icicles · Lights Editor', kind: 'lighting', outdoorLightId: 'xmas_icicles' },
      { id: 'lmp_wreath', name: 'Glowing Holly Door Wreath', price: 19, subtitle: 'Illuminated front-door wreath · Lights Editor', kind: 'lighting', outdoorLightId: 'xmas_wreath' },
    ],
  },
  {
    id: 'stall_drinks',
    title: 'Tea, Boba & Coffee Stand',
    shortLabel: 'TEA · BOBA · COFFEE',
    stripeColorA: '#b91c1c',
    stripeColorB: '#ffffff',
    vendorName: 'Mei & Sam',
    greeting: 'Steaming Yorkshire brews, brown-sugar boba, and artisan flat whites!',
    x: -6.8,
    z: 7.4,
    items: [
      { id: 'drk_tea', name: 'Yorkshire Builder’s Tea', price: 2.5, subtitle: 'Proper piping hot mug · +18 Energy, +12 Happiness', kind: 'drink', energyBoost: 18, hungerBoost: 6, happinessBoost: 12, drinkColor: '#b45309' },
      { id: 'drk_boba_brown', name: 'Brown Sugar Pearl Boba', price: 4.8, subtitle: 'Warm tapioca pearls & oat milk · +26 Energy, +20 Happiness', kind: 'drink', energyBoost: 26, hungerBoost: 14, happinessBoost: 20, drinkColor: '#d97706' },
      { id: 'drk_boba_taro', name: 'Taro Milk Bubble Tea', price: 4.9, subtitle: 'Creamy purple taro & pearls · +24 Energy, +22 Happiness', kind: 'drink', energyBoost: 24, hungerBoost: 14, happinessBoost: 22, drinkColor: '#a855f7' },
      { id: 'drk_flat_white', name: 'Double Oat Flat White', price: 3.6, subtitle: 'Velvety espresso kick · +32 Energy, +14 Happiness', kind: 'drink', energyBoost: 32, hungerBoost: 5, happinessBoost: 14, drinkColor: '#78350f' },
      { id: 'drk_hot_choc', name: 'Spiced Gingerbread Hot Choc', price: 4.2, subtitle: 'Whipped cream & marshmallows · +20 Energy, +25 Happiness', kind: 'drink', energyBoost: 20, hungerBoost: 12, happinessBoost: 25, drinkColor: '#5c2d16' },
    ],
  },
];

export function generateUsedCarLot(day = 1): UsedCarListing[] {
  const templates = [
    { modelId: 'kirkby_rascal', name: 'Kirkby Rascal (2015)', category: 'car' as const, basePrice: 3450, colorName: 'Faded Mustard', colorHex: '#b89428' },
    { modelId: 'bramley_pip', name: 'Bramley Pip (2017)', category: 'car' as const, basePrice: 5950, colorName: 'Sky Blue', colorHex: '#4f86b8' },
    { modelId: 'albion_wren', name: 'Albion Wren (2016)', category: 'car' as const, basePrice: 6950, colorName: 'Moss Green', colorHex: '#3c5e47' },
    { modelId: 'albion_kestrel', name: 'Albion Kestrel (2018)', category: 'car' as const, basePrice: 8950, colorName: 'Silver Grey', colorHex: '#8a94a1' },
    { modelId: 'albion_carrier', name: 'Albion Carrier Van (2014)', category: 'van' as const, basePrice: 7450, colorName: 'Work White', colorHex: '#d5dae0' },
    { modelId: 'brannigan_moorland', name: 'Brannigan Moorland (2016)', category: 'car' as const, basePrice: 15950, colorName: 'Muddy Sand', colorHex: '#a9997c' },
  ];

  return templates.map((t, idx) => {
    const seed = ((day * 37 + idx * 91) % 100) / 100;
    const engineHealth = Math.round(44 + seed * 36); // 44% - 80%
    const bodyWear = Math.round(48 + ((seed * 1.7) % 1) * 38); // 48% - 86%
    const tireWear = Math.round(42 + ((seed * 2.3) % 1) * 44); // 42% - 86%
    const overallHealth = Math.round((engineHealth + bodyWear + tireWear) / 3);
    const discountFactor = 0.42 + (overallHealth / 100) * 0.28; // 54% - 68% of new price
    const askingPrice = Math.round((t.basePrice * discountFactor) / 25) * 25;
    const repairCost = Math.max(95, Math.round((100 - overallHealth) * 9.5));
    const miles = Math.round(28000 + (100 - overallHealth) * 1450);

    return {
      id: `used_${day}_${idx}_${t.modelId}`,
      modelId: t.modelId,
      name: t.name,
      category: t.category,
      colorName: t.colorName,
      colorHex: t.colorHex,
      askingPrice,
      overallHealth,
      engineHealth,
      bodyWear,
      tireWear,
      miles,
      repairCost,
      slotIndex: idx,
      sold: false,
    };
  });
}

// === SAUNDERSBY COASTAL TOWN BUILDINGS ===
export const SAUNDERSBY_BUILDINGS: TownBuilding[] = [
  {
    id: 'saundersby_station',
    name: 'Saundersby Coastway Station',
    address: '1 Promenade Way, Saundersby',
    category: 'landmark',
    x: -18,
    z: -16,
    w: 14,
    d: 8,
    h: 5.8,
    doorX: -18,
    doorZ: -11,
    facing: 'S',
    wallColor: '#a34f3b',
    roofColor: '#2f3e46',
    fasciaColor: '#0f4c5c',
    signText: 'SAUNDERSBY STATION',
    description: 'Board the Coastway train back along the cliffs and viaduct to Kindlewick.',
    mapColor: '#0f766e',
    subtitle: 'Trains to Kindlewick',
  },
  {
    id: 'saundersby_mums_house',
    name: "Mum's Seaside Cottage",
    address: '4 Sea View Lane, Saundersby',
    category: 'home',
    x: 16,
    z: -10,
    w: 9.5,
    d: 8.5,
    h: 6.2,
    doorX: 16,
    doorZ: -4.8,
    facing: 'S',
    wallColor: '#f3ead8',
    roofColor: '#3f5a6d',
    fasciaColor: '#2c5282',
    signText: 'NO. 4 · SEA VIEW',
    description: "Mum's cosy cottage by the sea. Pop in for a hot roast, a cuppa, and a rest.",
    mapColor: '#e11d48',
    subtitle: "Mum's House",
  },
  {
    id: 'saundersby_chippy',
    name: 'Harbour Plaice Fish & Chips',
    address: '8 Esplanade, Saundersby',
    category: 'shop',
    x: -4,
    z: -14,
    w: 8.5,
    d: 7.5,
    h: 5.4,
    doorX: -4,
    doorZ: -9.5,
    facing: 'S',
    wallColor: '#e2ecf3',
    roofColor: '#1e3a5f',
    fasciaColor: '#1d4ed8',
    signText: 'HARBOUR PLAICE',
    awningColor: '#2563eb',
    description: 'Crispy seaside cod, mushy peas, and vinegar-soaked chips.',
    mapColor: '#2563eb',
    subtitle: 'Seaside Fish & Chips',
  },
  {
    id: 'saundersby_icecream',
    name: 'Pier Head Gelato & Gifts',
    address: '12 Esplanade, Saundersby',
    category: 'shop',
    x: 6,
    z: -14,
    w: 7.5,
    d: 7.2,
    h: 5.2,
    doorX: 6,
    doorZ: -9.6,
    facing: 'S',
    wallColor: '#fde8e8',
    roofColor: '#7f1d1d',
    fasciaColor: '#be185d',
    signText: 'PIER GELATO',
    awningColor: '#db2777',
    description: '99 Flakes, salted caramel gelato, postcards, and buckets & spades.',
    mapColor: '#db2777',
    subtitle: 'Ice Cream & Souvenirs',
  },
  {
    id: 'saundersby_cottage_2',
    name: 'Harbourmaster Cottage',
    address: '2 Sea View Lane, Saundersby',
    category: 'neighbour',
    x: 27,
    z: -10,
    w: 8,
    d: 8,
    h: 5.8,
    doorX: 27,
    doorZ: -5.2,
    facing: 'S',
    wallColor: '#d9e7e5',
    roofColor: '#475569',
    description: 'A quiet whitewashed fisherman cottage overlooking Saundersby Bay.',
    mapColor: '#64748b',
    subtitle: 'Coastal Cottage',
  },
];

// All six bays face the central inspection aisle. Vans need 4.8 m of clearance.
export const carLot = {
 x:-89.5,z:14,
 slots:[[-1.4,-3],[1.55,-3],[4.5,-3],[-1.4,3],[1.55,3],[4.5,3]]
};
