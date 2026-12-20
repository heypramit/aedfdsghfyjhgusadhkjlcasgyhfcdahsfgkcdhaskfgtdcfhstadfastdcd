import type { Accessory, CharacterConfig, SavedOutfit } from '../types/game';
import type { ClothingCatalogItem } from './systemsData';

export const hairCuts = [
  'Side parting',
  'Short',
  'Fade',
  'Crop',
  'Pompadour',
  'Pixie',
  'Curtains',
  'Bob',
  'French bob',
  'Lob',
  'Long',
  'Long layers',
  'Waves',
  'Ringlets',
  'Curly',
  'Afro',
  'Bun',
  'Double buns',
  'Ponytail',
  'High pony',
  'Braided pony',
  'Twin braids',
  'Bald',
] as const;
export const tops = [
  'Jumper',
  'T-Shirt',
  'Hoodie',
  'Shirt',
  'Jacket',
  'Coat',
  'Suit',
  'Blazer',
  'Cardigan',
  'Blouse',
  'Polo',
  'Turtleneck',
  'Puffer',
  'Vest',
  'Wrap top',
  'Dress',
] as const;
export const bottoms = ['Jeans', 'Chinos', 'Cargos', 'Wide leg', 'Shorts', 'Pleated skirt', 'Midi skirt'] as const;
export const fabrics = [
  'Plain',
  'Stripes',
  'Rib knit',
  'Tartan',
  'Herringbone',
  'Polka dots',
  'Denim',
  'Floral',
] as const;
export const shoes = ['Trainers', 'Boots', 'Loafers', 'High tops', 'Ballet flats'] as const;
export const hats = ['None', 'Beanie', 'Cap', 'Flat cap', 'Santa hat', 'Beret', 'Sun hat'] as const;
export const extras = [
  'Headphones',
  'Watch',
  'Backpack',
  'Scarf',
  'Necklace',
  'Hoops',
  'Bracelet',
  'Satchel',
  'Hair clips',
  'Rings',
] as const;

// Old saves stored a single item. An explicitly empty list means "take everything off".
export function worn(c: Pick<CharacterConfig, 'accessories' | 'accessory'>): Accessory[] {
  const list = c.accessories ?? (c.accessory && c.accessory !== 'None' ? [c.accessory] : []);
  return [...new Set(list.filter((a) => extras.includes(a)))];
}

export function saveOutfit(c: CharacterConfig, label: string): SavedOutfit {
  const {
    topStyle,
    topColor,
    topPattern,
    bottomColor,
    shoeColor,
    hatStyle,
    hatColor,
    bottomStyle,
    shoeStyle,
    accentColor,
    accessoryColor,
    metalColor,
    glasses,
    fit,
  } = c;
  return {
    label,
    topStyle,
    topColor,
    topPattern,
    bottomColor,
    shoeColor,
    hatStyle,
    hatColor,
    bottomStyle,
    shoeStyle,
    accentColor,
    accessoryColor,
    metalColor,
    glasses,
    fit,
    accessories: worn(c),
  };
}

export function wearOutfit(c: CharacterConfig, saved: SavedOutfit): CharacterConfig {
  const { label, ...look } = saved;
  return { ...c, ...look, accessories: saved.accessories?.slice() ?? worn(c), accessory: 'None' };
}

export function shopLook(c: CharacterConfig, outfit: ClothingCatalogItem): CharacterConfig {
  const { topStyle, topColor, topPattern, bottomColor, shoeColor, hatStyle, hatColor } = outfit;
  const accessories = worn(c);
  if (outfit.accessory && outfit.accessory !== 'None' && !accessories.includes(outfit.accessory)) {
    accessories.push(outfit.accessory);
  }
  return {
    ...c,
    topStyle,
    topColor,
    topPattern,
    bottomColor,
    shoeColor,
    hatStyle,
    hatColor,
    accessories,
    accessory: 'None',
    glasses: outfit.glasses ?? c.glasses,
  };
}

export const looks: Record<string, Partial<CharacterConfig>> = {
  'Sunday stroll': {
    frame: 'Feminine',
    hairStyle: 'Waves',
    hairColor: '#49271f',
    highlights: 28,
    topStyle: 'Cardigan',
    topColor: '#446556',
    topPattern: 'Rib knit',
    bottomStyle: 'Wide leg',
    bottomColor: '#354a64',
    shoeStyle: 'Trainers',
    shoeColor: '#eee8d8',
    accessories: ['Hoops', 'Necklace', 'Watch'],
  },
  'City edit': {
    frame: 'Feminine',
    hairStyle: 'French bob',
    hairColor: '#291d20',
    highlights: 12,
    topStyle: 'Coat',
    topColor: '#b68155',
    topPattern: 'Herringbone',
    bottomStyle: 'Chinos',
    bottomColor: '#382b2a',
    shoeStyle: 'Boots',
    shoeColor: '#352525',
    accessories: ['Satchel', 'Hoops', 'Scarf'],
  },
  'Garden party': {
    frame: 'Feminine',
    hairStyle: 'Twin braids',
    hairColor: '#713e2b',
    highlights: 20,
    topStyle: 'Dress',
    topColor: '#74324c',
    topPattern: 'Floral',
    bottomStyle: 'Midi skirt',
    bottomColor: '#74324c',
    shoeStyle: 'Ballet flats',
    shoeColor: '#612438',
    accessories: ['Necklace', 'Bracelet', 'Hair clips'],
  },
  'Off duty': {
    frame: 'Masculine',
    hairStyle: 'Fade',
    hairColor: '#281f19',
    highlights: 14,
    topStyle: 'Hoodie',
    topColor: '#2a4c64',
    topPattern: 'Plain',
    bottomStyle: 'Cargos',
    bottomColor: '#515543',
    shoeStyle: 'High tops',
    shoeColor: '#efeae0',
    accessories: ['Backpack', 'Watch', 'Headphones'],
  },
  'After hours': {
    frame: 'Masculine',
    hairStyle: 'Pompadour',
    hairColor: '#452b24',
    highlights: 12,
    topStyle: 'Suit',
    topColor: '#29313c',
    topPattern: 'Plain',
    bottomStyle: 'Chinos',
    bottomColor: '#29313c',
    shoeStyle: 'Loafers',
    shoeColor: '#38251e',
    accessories: ['Watch', 'Rings'],
  },
  'Studio day': {
    frame: 'Neutral',
    hairStyle: 'Curly',
    hairColor: '#3e261c',
    highlights: 22,
    topStyle: 'Jacket',
    topColor: '#295273',
    topPattern: 'Denim',
    bottomStyle: 'Jeans',
    bottomColor: '#333846',
    shoeStyle: 'Trainers',
    shoeColor: '#f3ece3',
    accessories: ['Headphones', 'Bracelet'],
  },
};

export function applyLook(c: CharacterConfig, name: string): CharacterConfig {
  return {
    ...c,
    hatStyle: 'None',
    glasses: 'None',
    facialHair: 'None',
    fit: 'Regular',
    accessory: 'None',
    accentColor: '#f1dfbd',
    accessoryColor: '#493838',
    ...looks[name],
  };
}
