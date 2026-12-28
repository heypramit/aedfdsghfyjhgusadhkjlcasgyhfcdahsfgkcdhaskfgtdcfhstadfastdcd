import { PROPERTY_CATALOG, PropertyBlueprintDef } from '../data/extendedData';

export interface WallSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  thickness?: number;
  height?: number;
  isExterior?: boolean;
  /** Optional doorway gap (center along segment length in world units, width in world units) */
  doorway?: { offset: number; width: number };
}

export interface RoomZone {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorType: 'wood' | 'carpet' | 'tile_checker' | 'tile_bath' | 'grass' | 'terracotta' | 'teal_shop';
  color?: number;
}

export interface InteriorLayoutPlan {
  tier: 'studio' | 'flat_1bed' | 'flat_garden' | 'house_2storey' | 'villa_2storey' | 'shop_bubble_tea' | 'shop_pizzeria';
  storeys: 1 | 2;
  floor: 0 | 1;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Walkable bounds including optional garden */
  walkMinX: number;
  walkMaxX: number;
  walkMinZ: number;
  walkMaxZ: number;
  spawnX: number;
  spawnZ: number;
  hasGarden: boolean;
  hasPool: boolean;
  hasBalcony: boolean;
  stairsRect?: { minX: number; maxX: number; minZ: number; maxZ: number };
  rooms: RoomZone[];
  walls: WallSegment[];
  /** Solid built-in fixtures (fireplace hearth/chimney, kitchen units) that the player cannot walk through */
  fixtureBoxes?: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; label: string }>;
}

export function findPropertyBlueprint(propertyId?: string | null): PropertyBlueprintDef | undefined {
  if (propertyId==='clara_loft')return {...PROPERTY_CATALOG.find(p=>p.id==='tolet_church')!,id:'clara_loft',worldBuildingId:'home_13',address:'13 Kindlewick',name:'Clara’s house'};
  if (!propertyId) return PROPERTY_CATALOG[0];
  return PROPERTY_CATALOG.find(p => p.id === propertyId || p.worldBuildingId === propertyId) || PROPERTY_CATALOG[0];
}

export function getPropertyStoreys(propertyId?: string | null): 1 | 2 {
  const bp = findPropertyBlueprint(propertyId);
  return bp?.storeys ?? 1;
}

/**
 * Generates an exact, doorway-aware floorplan for any property (ground floor or upstairs) or player shop.
 * Shared by both TownEngine (3D wall & room construction) and App.tsx (smooth wall collision + stairs trigger).
 */
export function buildInteriorLayout(
  scene: 'home' | 'business_interior',
  propertyId: string | null | undefined,
  floor: 0 | 1,
  businessType?: string | null,
): InteriorLayoutPlan {
  if (scene === 'business_interior') {
    const isPizzeria = businessType === 'pizzeria';
    return {
      tier: isPizzeria ? 'shop_pizzeria' : 'shop_bubble_tea',
      storeys: 1,
      floor: 0,
      minX: -6.5,
      maxX: 6.5,
      minZ: -5.5,
      maxZ: 5.5,
      walkMinX: -6.1,
      walkMaxX: 6.1,
      walkMinZ: -5.1,
      walkMaxZ: 5.1,
      spawnX: 0,
      spawnZ: 4.1,
      hasGarden: false,
      hasPool: false,
      hasBalcony: false,
      rooms: [
        {
          id: 'main_shop',
          label: isPizzeria ? 'Dining & Wood-Fired Kitchen' : 'Bubble Tea Counter & Lounge',
          minX: -6.5,
          maxX: 6.5,
          minZ: -5.5,
          maxZ: 5.5,
          floorType: isPizzeria ? 'terracotta' : 'teal_shop',
        },
        {
          id: 'back_prep',
          label: 'Prep Area',
          minX: -6.5,
          maxX: 6.5,
          minZ: -5.5,
          maxZ: -2.0,
          floorType: 'tile_checker',
        },
      ],
      walls: [
        // Partial service partition behind counter on left side
        { x1: -6.5, z1: -2.0, x2: -1.8, z2: -2.0, thickness: 0.22, height: 1.25 },
      ],
    };
  }

  const bp = findPropertyBlueprint(propertyId);
  const storeys = bp?.storeys ?? 1;
  const activeFloor: 0 | 1 = storeys === 2 && floor === 1 ? 1 : 0;

  // Tier 0: Studio (13 Kindlewick starter flat)
  if (!bp || bp.id === 'home_13') {
    return {
      tier: 'studio',
      storeys: 1,
      floor: 0,
      minX: -5.0,
      maxX: 5.0,
      minZ: -4.2,
      maxZ: 4.2,
      walkMinX: -4.6,
      walkMaxX: 4.6,
      walkMinZ: -3.8,
      walkMaxZ: 3.8,
      spawnX: 0,
      spawnZ: 3.1,
      hasGarden: false,
      hasPool: false,
      hasBalcony: false,
      rooms: [
        { id: 'studio_main', label: 'Studio Living & Bed', minX: -5.0, maxX: 2.0, minZ: -4.2, maxZ: 4.2, floorType: 'carpet' },
        { id: 'studio_kitchen', label: 'Kitchenette', minX: 2.0, maxX: 5.0, minZ: -4.2, maxZ: 0.4, floorType: 'tile_checker' },
        { id: 'studio_bath', label: 'Shower Room', minX: 2.0, maxX: 5.0, minZ: 0.4, maxZ: 4.2, floorType: 'tile_bath' },
      ],
      walls: [
        // Partial bathroom privacy wall with doorway gap
        { x1: 2.0, z1: 0.4, x2: 2.0, z2: 4.2, thickness: 0.22, doorway: { offset: 1.1, width: 1.25 } },
        { x1: 2.0, z1: 0.4, x2: 5.0, z2: 0.4, thickness: 0.22 },
      ],
      fixtureBoxes: [
        // Solid Living Room Fireplace & Chimney Breast (left wall z = 0.35..2.45)
        { minX: -5.0, maxX: -3.88, minZ: 0.35, maxZ: 2.45, label: 'Fireplace' },
      ],
    };
  }

  // Tier 1 & 2: Partitioned 1-Bed Flat (matching Kindlewick reference: hallway, lounge w/ fireplace, bedroom, checkered kitchen, bath, optional back garden)
  if (storeys === 1) {
    const hasGarden = !!bp.hasGarden;
    return {
      tier: hasGarden ? 'flat_garden' : 'flat_1bed',
      storeys: 1,
      floor: 0,
      minX: -6.2,
      maxX: 6.2,
      minZ: -5.0,
      maxZ: 5.0,
      walkMinX: -5.8,
      walkMaxX: 5.8,
      walkMinZ: hasGarden ? -9.6 : -4.6,
      walkMaxZ: 4.6,
      spawnX: 0.2,
      spawnZ: 3.8,
      hasGarden,
      hasPool: false,
      hasBalcony: !!bp.hasBalcony,
      rooms: [
        { id: 'hallway', label: 'Hallway', minX: -1.4, maxX: 2.4, minZ: 1.6, maxZ: 5.0, floorType: 'wood' },
        { id: 'living', label: 'Living Room', minX: -6.2, maxX: -1.4, minZ: -0.4, maxZ: 5.0, floorType: 'carpet' },
        { id: 'bedroom', label: 'Bedroom', minX: -6.2, maxX: 1.2, minZ: -5.0, maxZ: -0.4, floorType: 'carpet', color: 0xd6c3a5 },
        { id: 'kitchen', label: 'Kitchen', minX: 1.2, maxX: 6.2, minZ: -5.0, maxZ: 1.6, floorType: 'tile_checker' },
        { id: 'bathroom', label: 'Shower & WC', minX: 2.4, maxX: 6.2, minZ: 1.6, maxZ: 5.0, floorType: 'tile_bath' },
        ...(hasGarden
          ? [{ id: 'garden', label: 'Private Back Garden', minX: -6.2, maxX: 6.2, minZ: -10.0, maxZ: -5.0, floorType: 'grass' as const }]
          : []),
      ],
      walls: [
        // Hallway <-> Living Room wall (vertical at x = -1.4, z from -0.4 to 5.0, doorway near z=3.2)
        { x1: -1.4, z1: -0.4, x2: -1.4, z2: 5.0, thickness: 0.22, doorway: { offset: 3.4, width: 1.45 } },
        // Living Room <-> Bedroom wall (horizontal at z = -0.4, x from -6.2 to 1.2, doorway near x=-2.4)
        { x1: -6.2, z1: -0.4, x2: 1.2, z2: -0.4, thickness: 0.22, doorway: { offset: 3.8, width: 1.45 } },
        // Bedroom <-> Kitchen wall (vertical at x = 1.2, z from -5.0 to -0.4)
        { x1: 1.2, z1: -5.0, x2: 1.2, z2: -0.4, thickness: 0.22 },
        // Hallway <-> Kitchen wall (horizontal at z = 1.6, x from -1.4 to 2.4, doorway into kitchen)
        { x1: -1.4, z1: 1.6, x2: 2.4, z2: 1.6, thickness: 0.22, doorway: { offset: 2.3, width: 1.45 } },
        // Hallway <-> Bathroom wall (vertical at x = 2.4, z from 1.6 to 5.0, doorway into bath)
        { x1: 2.4, z1: 1.6, x2: 2.4, z2: 5.0, thickness: 0.22, doorway: { offset: 1.6, width: 1.3 } },
        // Kitchen <-> Bathroom wall (horizontal at z = 1.6, x from 2.4 to 6.2)
        { x1: 2.4, z1: 1.6, x2: 6.2, z2: 1.6, thickness: 0.22 },
        // Back wall with garden patio door if hasGarden
        ...(hasGarden
          ? [{ x1: -6.2, z1: -5.0, x2: 6.2, z2: -5.0, thickness: 0.24, doorway: { offset: 9.8, width: 1.8 } }]
          : []),
      ],
      fixtureBoxes: [
        // Solid Living Room Fireplace & Chimney Breast (left wall z = 0.35..2.45)
        { minX: -6.2, maxX: -5.08, minZ: 0.35, maxZ: 2.45, label: 'Fireplace' },
      ],
    };
  }

  // Tier 3+: Two-Storey House / Villa / Manor
  const isVilla = bp.bedrooms >= 4 || bp.sqFt >= 1400;
  const hw = isVilla ? 8.0 : 6.8;
  const hd = isVilla ? 6.0 : 5.4;
  const hasGarden = !!bp.hasGarden;
  const hasPool = !!bp.hasPool || bp.bedrooms >= 5;

  if (activeFloor === 0) {
    // DOWNSTAIRS: Grand hallway with stairs, fireplace lounge, kitchen-diner, WC, & back garden
    return {
      tier: isVilla ? 'villa_2storey' : 'house_2storey',
      storeys: 2,
      floor: 0,
      minX: -hw,
      maxX: hw,
      minZ: -hd,
      maxZ: hd,
      walkMinX: -hw + 0.4,
      walkMaxX: hw - 0.4,
      walkMinZ: hasGarden ? -hd - 5.2 : -hd + 0.4,
      walkMaxZ: hd - 0.4,
      spawnX: 0,
      spawnZ: hd - 1.1,
      hasGarden,
      hasPool,
      hasBalcony: !!bp.hasBalcony,
      stairsRect: { minX: -1.4, maxX: 1.4, minZ: -1.6, maxZ: 1.4 },
      rooms: [
        { id: 'hallway', label: 'Entrance Hall & Stairs', minX: -1.8, maxX: 1.8, minZ: -1.8, maxZ: hd, floorType: 'wood' },
        { id: 'lounge', label: 'Living Room', minX: -hw, maxX: -1.8, minZ: -1.0, maxZ: hd, floorType: 'carpet' },
        { id: 'dining', label: 'Dining & Study', minX: -hw, maxX: -0.4, minZ: -hd, maxZ: -1.0, floorType: 'wood' },
        { id: 'kitchen', label: 'Kitchen-Diner', minX: -0.4, maxX: hw, minZ: -hd, maxZ: 1.2, floorType: 'tile_checker' },
        { id: 'wc', label: 'Downstairs WC', minX: 1.8, maxX: hw, minZ: 1.2, maxZ: hd, floorType: 'tile_bath' },
        ...(hasGarden
          ? [{ id: 'garden', label: hasPool ? 'Private Garden & Pool' : 'Private Back Garden', minX: -hw, maxX: hw, minZ: -hd - 5.6, maxZ: -hd, floorType: 'grass' as const }]
          : []),
      ],
      walls: [
        // Hallway <-> Lounge wall
        { x1: -1.8, z1: -1.0, x2: -1.8, z2: hd, thickness: 0.22, doorway: { offset: 3.4, width: 1.5 } },
        // Lounge <-> Dining wall (wide archway)
        { x1: -hw, z1: -1.0, x2: -1.8, z2: -1.0, thickness: 0.22, doorway: { offset: (hw - 1.8) * 0.5, width: 2.0 } },
        // Hallway <-> WC wall
        { x1: 1.8, z1: 1.2, x2: 1.8, z2: hd, thickness: 0.22, doorway: { offset: 1.9, width: 1.35 } },
        // Kitchen <-> WC wall
        { x1: 1.8, z1: 1.2, x2: hw, z2: 1.2, thickness: 0.22 },
        // Back wall with garden patio doorway
        ...(hasGarden
          ? [{ x1: -hw, z1: -hd, x2: hw, z2: -hd, thickness: 0.24, doorway: { offset: hw + 2.8, width: 2.0 } }]
          : []),
      ],
      fixtureBoxes: [
        // Solid Living Room Fireplace & Chimney Breast (left wall z = 0.35..2.45)
        { minX: -hw, maxX: -hw + 1.12, minZ: 0.35, maxZ: 2.45, label: 'Fireplace' },
      ],
    };
  }

  // UPSTAIRS (Floor 1): Landing with stairs down, Master Bedroom, Second/Guest Bedroom(s), Family Bathroom, optional Balcony
  const hasBalcony = !!bp.hasBalcony;
  return {
    tier: isVilla ? 'villa_2storey' : 'house_2storey',
    storeys: 2,
    floor: 1,
    minX: -hw,
    maxX: hw,
    minZ: -hd,
    maxZ: hd,
    walkMinX: -hw + 0.4,
    walkMaxX: hw - 0.4,
    walkMinZ: -hd + 0.4,
    walkMaxZ: hasBalcony ? hd + 2.2 : hd - 0.4,
    spawnX: 0,
    spawnZ: 1.9,
    hasGarden: false,
    hasPool: false,
    hasBalcony,
    stairsRect: { minX: -1.4, maxX: 1.4, minZ: -1.6, maxZ: 1.4 },
    rooms: [
      { id: 'landing', label: 'Upstairs Landing', minX: -1.8, maxX: 1.8, minZ: -1.8, maxZ: hd, floorType: 'wood' },
      { id: 'master_bed', label: 'Master Bedroom', minX: -hw, maxX: -1.8, minZ: -hd, maxZ: hd, floorType: 'carpet', color: 0xc9beae },
      { id: 'second_bed', label: 'Second Bedroom', minX: 1.8, maxX: hw, minZ: -hd, maxZ: 1.0, floorType: 'carpet', color: 0xd6c7b2 },
      { id: 'family_bath', label: 'Upstairs Bathroom', minX: 1.8, maxX: hw, minZ: 1.0, maxZ: hd, floorType: 'tile_bath' },
      ...(hasBalcony
        ? [{ id: 'balcony', label: 'Upper Balcony', minX: -3.2, maxX: 3.2, minZ: hd, maxZ: hd + 2.6, floorType: 'wood' as const }]
        : []),
    ],
    walls: [
      // Landing <-> Master Bedroom wall
      { x1: -1.8, z1: -hd, x2: -1.8, z2: hd, thickness: 0.22, doorway: { offset: hd + 1.8, width: 1.5 } },
      // Landing <-> Second Bedroom wall
      { x1: 1.8, z1: -hd, x2: 1.8, z2: 1.0, thickness: 0.22, doorway: { offset: hd - 0.3, width: 1.5 } },
      // Landing <-> Upstairs Bathroom wall
      { x1: 1.8, z1: 1.0, x2: 1.8, z2: hd, thickness: 0.22, doorway: { offset: 1.9, width: 1.35 } },
      // Second Bedroom <-> Upstairs Bathroom wall
      { x1: 1.8, z1: 1.0, x2: hw, z2: 1.0, thickness: 0.22 },
      // Front balcony door wall
      ...(hasBalcony
        ? [{ x1: -hw, z1: hd, x2: hw, z2: hd, thickness: 0.22, doorway: { offset: hw, width: 1.9 } }]
        : []),
    ],
  };
}

/**
 * Splits a wall segment with an optional doorway into 1 or 2 solid AABB boxes for both rendering and collision.
 */
export function splitWallIntoBoxes(seg: WallSegment): Array<{ cx: number; cz: number; w: number; d: number; len: number }> {
  const dx = seg.x2 - seg.x1;
  const dz = seg.z2 - seg.z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.01) return [];
  const t = seg.thickness ?? 0.22;
  const isHoriz = Math.abs(dx) >= Math.abs(dz);

  const makeBox = (startDist: number, endDist: number) => {
    const s = Math.max(0, startDist);
    const e = Math.min(len, endDist);
    if (e - s < 0.08) return null;
    const mid = (s + e) * 0.5 / len;
    const cx = seg.x1 + dx * mid;
    const cz = seg.z1 + dz * mid;
    const segLen = e - s;
    return {
      cx,
      cz,
      w: isHoriz ? segLen : t,
      d: isHoriz ? t : segLen,
      len: segLen,
    };
  };

  if (!seg.doorway) {
    const b = makeBox(0, len);
    return b ? [b] : [];
  }

  const dStart = seg.doorway.offset - seg.doorway.width * 0.5;
  const dEnd = seg.doorway.offset + seg.doorway.width * 0.5;
  const out: Array<{ cx: number; cz: number; w: number; d: number; len: number }> = [];
  const b1 = makeBox(0, dStart);
  const b2 = makeBox(dEnd, len);
  if (b1) out.push(b1);
  if (b2) out.push(b2);
  return out;
}

/**
 * Resolves interior player movement cleanly against room outer bounds and all partitioned wall boxes,
 * allowing smooth sliding along walls and passing cleanly through doorways and out into gardens.
 */
export function resolveInteriorMovement(
  prevX: number,
  prevZ: number,
  targetX: number,
  targetZ: number,
  layout: InteriorLayoutPlan,
  playerRadius = 0.36,
): { x: number; z: number; hitStairs: boolean } {
  let x = Math.max(layout.walkMinX, Math.min(layout.walkMaxX, targetX));
  let z = Math.max(layout.walkMinZ, Math.min(layout.walkMaxZ, targetZ));

  // If balcony exists, clamp X when stepping out onto balcony
  if (layout.hasBalcony && z > layout.maxZ - 0.1) {
    x = Math.max(-2.85, Math.min(2.85, x));
  }

  // Test against each solid wall box AND solid built-in fixtures (fireplace, chimney breast) with independent axis sliding
  const collidesAt = (tx: number, tz: number) => {
    for (const seg of layout.walls) {
      const boxes = splitWallIntoBoxes(seg);
      for (const b of boxes) {
        const hw = b.w * 0.5 + playerRadius;
        const hd = b.d * 0.5 + playerRadius;
        if (Math.abs(tx - b.cx) < hw && Math.abs(tz - b.cz) < hd) {
          return true;
        }
      }
    }
    if (layout.fixtureBoxes) {
      for (const fb of layout.fixtureBoxes) {
        if (
          tx + playerRadius > fb.minX &&
          tx - playerRadius < fb.maxX &&
          tz + playerRadius > fb.minZ &&
          tz - playerRadius < fb.maxZ
        ) {
          return true;
        }
      }
    }
    return false;
  };

  if (collidesAt(x, z)) {
    // Try sliding on X only or Z only
    if (!collidesAt(x, prevZ)) {
      z = prevZ;
    } else if (!collidesAt(prevX, z)) {
      x = prevX;
    } else {
      x = prevX;
      z = prevZ;
    }
  }

  let hitStairs = false;
  if (layout.stairsRect) {
    const sr = layout.stairsRect;
    if (x >= sr.minX && x <= sr.maxX && z >= sr.minZ && z <= sr.maxZ) {
      hitStairs = true;
    }
  }

  return { x, z, hitStairs };
}
