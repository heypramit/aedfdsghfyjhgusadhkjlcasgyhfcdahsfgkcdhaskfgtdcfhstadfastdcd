import type { CharacterConfig, StreetNpcProfile } from '../types/game';

// Fixed outfits keep familiar neighbours identifiable across visits.
const neighbours: Record<string, Partial<CharacterConfig>> = {
  npc_arthur: {
    frame: 'Masculine',
    height: 'Shorter',
    bodyBuild: 'Stocky',
    hairStyle: 'Brushed back',
    facialHair: 'Handlebar',
    glasses: 'Round',
    topStyle: 'Cardigan',
    hatStyle: 'Flat cap',
    hatColor: '#675142',
    faceShape: 'Round',
  },
  npc_amara: {
    frame: 'Feminine',
    height: 'Taller',
    bodyBuild: 'Slim',
    hairStyle: 'Afro',
    topStyle: 'Blazer',
    accessories: ['Hoops', 'Satchel'],
    faceShape: 'Heart',
  },
  npc_Callum: {
    frame: 'Masculine',
    height: 'Taller',
    bodyBuild: 'Broad',
    hairStyle: 'Crew cut',
    topStyle: 'Jacket',
    hatStyle: 'Cap',
    facialHair: 'Boxed beard',
    browStyle: 'Full',
    faceShape: 'Square',
  },
  npc_meera: {
    frame: 'Feminine',
    hairStyle: 'Bun',
    topStyle: 'Blouse',
    glasses: 'Square',
    accessories: ['Necklace'],
    faceShape: 'Oval',
  },
  npc_toby: {
    frame: 'Masculine',
    bodyBuild: 'Athletic',
    hairStyle: 'Textured crop',
    topStyle: 'Hoodie',
    accessories: ['Backpack'],
    accessoryColor: '#4b3833',
    shoeColor: '#e5dcce',
    faceShape: 'Angular',
  },
  npc_doris: {
    frame: 'Feminine',
    height: 'Shorter',
    bodyBuild: 'Full',
    hairStyle: 'French bob',
    topStyle: 'Coat',
    accessories: ['Scarf'],
    accessoryColor: '#e1a655',
    glasses: 'Round',
    faceShape: 'Round',
  },
  npc_samir: {
    frame: 'Masculine',
    bodyBuild: 'Average',
    hairStyle: 'Quiff',
    facialHair: 'Full beard',
    topStyle: 'Suit',
    faceShape: 'Long',
  },
  npc_freya: {
    frame: 'Feminine',
    hairStyle: 'Waves',
    bodyBuild: 'Slim',
    freckles: true,
    topStyle: 'Jumper',
    accessories: ['Headphones'],
    shoeColor: '#f7e5c6',
  },
  npc_graham: {
    frame: 'Masculine',
    bodyBuild: 'Full',
    hairStyle: 'Side parting',
    facialHair: 'Moustache',
    glasses: 'Square',
    topStyle: 'Polo',
    faceShape: 'Square',
  },
  npc_chloe: {
    frame: 'Feminine',
    height: 'Taller',
    bodyBuild: 'Athletic',
    hairStyle: 'High pony',
    topStyle: 'Bomber',
    accessories: ['Satchel'],
    faceShape: 'Angular',
  },
};

export function streetLook(p: StreetNpcProfile): CharacterConfig {
  return {
    name: p.name,
    pronouns: 'they/them',
    height: 'Average',
    hairStyle: 'Short',
    hairColor: p.hairColor,
    skinColor: p.skinColor,
    facialHair: 'None',
    glasses: 'None',
    topStyle: 'Jumper',
    topColor: p.coatColor,
    topPattern: 'Plain',
    bottomColor: p.trouserColor,
    shoeColor: '#352d2b',
    hatStyle: 'None',
    hatColor: p.coatColor,
    expression: p.mood === 'Cheerful' ? 'Cheerful' : p.mood === 'Busy' ? 'Focused' : 'Friendly',
    ...neighbours[p.id],
  };
}

const residents: Record<string, Partial<CharacterConfig>> = {
  Dev: { bodyBuild: 'Athletic', hairStyle: 'Undercut', faceShape: 'Angular', accessories: ['Headphones'] },
  'Tariq (Attendant)': { bodyBuild: 'Broad', hairStyle: 'Crew cut', facialHair: 'Boxed beard' },
  'Claire (Hopkins Lettings)': {
    faceShape: 'Heart',
    topStyle: 'Blazer',
    hairStyle: 'Lob',
    accessories: ['Hoops'],
  },
  Sandra: { bodyBuild: 'Stocky', faceShape: 'Round', accessories: ['Hoops'] },
  Ray: { faceShape: 'Long', hairStyle: 'Brushed back', bodyBuild: 'Broad' },
  Priya: { frame: 'Feminine', hairStyle: 'Long layers', accessories: ['Necklace'] },
  Arthur: {
    frame: 'Masculine',
    bodyBuild: 'Stocky',
    hairStyle: 'Brushed back',
    facialHair: 'Handlebar',
    faceShape: 'Round',
  },
};
const styles: Partial<CharacterConfig>[] = [
  { frame: 'Masculine', hairStyle: 'Fade', bodyBuild: 'Athletic', faceShape: 'Angular', facialHair: 'Goatee' },
  { frame: 'Feminine', hairStyle: 'Bob', bodyBuild: 'Slim', accessories: ['Hoops'] },
  { frame: 'Neutral', hairStyle: 'Short coils', faceShape: 'Round', glasses: 'Round' },
  { frame: 'Masculine', hairStyle: 'Side parting', bodyBuild: 'Broad', facialHair: 'Stubble' },
  { frame: 'Feminine', hairStyle: 'Bun', bodyBuild: 'Full', faceShape: 'Heart' },
  { frame: 'Neutral', hairStyle: 'Ponytail', bodyBuild: 'Average', faceShape: 'Long' },
];
export function residentSeed(c: CharacterConfig) {
  const key = c.name + c.topColor + c.hairColor;
  let seed = 0;
  for (const ch of key) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  return seed;
}

export function residentLook(c: CharacterConfig): CharacterConfig {
  if (c.frame) return c;
  const seed = residentSeed(c);
  const identity = residents[c.name] ?? (c.pronouns === 'they/them' ? styles[seed % styles.length] : {});
  return { ...c, ...identity };
}
