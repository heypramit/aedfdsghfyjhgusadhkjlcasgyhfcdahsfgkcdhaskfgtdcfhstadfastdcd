import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Avatar } from '../src/engine/character/avatar';
import {
  applyLook,
  bottoms,
  extras,
  fabrics,
  hairCuts,
  hats,
  looks,
  saveOutfit,
  shoes,
  shopLook,
  tops,
  wearOutfit,
  worn,
} from '../src/data/character';
import { CLOTHING_CATALOG } from '../src/data/systemsData';
import { createInitialState } from '../src/state/useGameStore';

const base = createInitialState().character;

test('Legacy accessories survive shopping and outfit changes until explicitly removed', () => {
  const c = { ...base, accessory: 'Watch' as const };
  assert.deepEqual(worn(c), ['Watch']);
  const look = shopLook(
    c,
    CLOTHING_CATALOG.find((item) => item.accessory === 'Backpack')!,
  );
  assert.deepEqual(worn(look), ['Watch', 'Backpack']);
  assert.deepEqual(worn({ ...c, accessories: [] }), []);
  const { accessories, ...legacy } = saveOutfit(c, 'Old');
  assert.deepEqual(worn(wearOutfit(look, legacy)), ['Watch', 'Backpack']);
  assert.deepEqual(
    worn(
      shopLook(
        look,
        CLOTHING_CATALOG.find((item) => item.accessory === 'Watch')!,
      ),
    ),
    ['Watch', 'Backpack'],
  );
});

test('Saved outfits round-trip every accessory, pattern, shoe, glasses and trim without changing identity', () => {
  const source = {
    ...applyLook(base, 'City edit'),
    accessories: [...extras],
    glasses: 'Round' as const,
    metalColor: '#cfc6bd',
  };
  const saved = saveOutfit(source, 'Evening');
  source.accessories.pop();
  const cfg = wearOutfit({ ...base, name: 'Jess', hairStyle: 'Afro' }, JSON.parse(JSON.stringify(saved)));
  assert.equal(cfg.hairStyle, 'Afro');
  assert.equal(cfg.name, 'Jess');
  assert.deepEqual(worn(cfg), extras);
  assert.deepEqual(saveOutfit(cfg, 'Evening'), saved);
});

test('All cuts, outfits, accessories and poses have finite coordinates and stay human scale', () => {
  const presets = Object.keys(looks);
  hairCuts.forEach((hairStyle, i) => {
    const avatar = new Avatar(
      {
        ...applyLook(base, presets[i % presets.length]),
        hairStyle,
        hatStyle: hats[i % hats.length],
        topStyle: tops[i % tops.length],
        topPattern: fabrics[i % fabrics.length],
        bottomStyle: bottoms[i % bottoms.length],
        shoeStyle: shoes[i % shoes.length],
        accessories: i === 0 ? [...extras] : [extras[i % extras.length]],
      },
      i % 2 === 1,
    );
    for (const pose of ['idle', 'walk', 'run', 'ride', 'sit'] as const) {
      avatar.animate(0.04, pose, i);
      const bounds = new T.Box3().setFromObject(avatar, true);
      assert.ok(
        bounds.max.y > 1.25 && bounds.max.y < 2.25 && bounds.min.y > -0.29 && bounds.min.y < 0.3,
        hairStyle + ' ' + pose,
      );
      assert.ok(bounds.max.x < 0.9 && bounds.min.x > -0.9 && bounds.max.z < 1.1 && bounds.min.z > -1);
    }
    avatar.dispose();
  });
});

test('Fabric springs respond to turns and motion and return to idle without stretching the waistband', () => {
  const avatar = new Avatar(applyLook(base, 'Garden party'));
  const panel = avatar.getObjectByName('Skirt') as T.Mesh;
  assert.ok(panel);
  const pos = panel.geometry.getAttribute('position'),
    hem = pos.getX(0),
    top = pos.getX(pos.count - 1);
  for (let i = 0; i < 16; i++) avatar.animate(1 / 60, 'run', i * 0.09);
  assert.ok(Math.abs(pos.getX(0) - hem) > 0.01);
  assert.equal(pos.getX(pos.count - 1), top);
  for (let i = 0; i < 60; i++) avatar.animate(1 / 30, 'idle', 1.35);
  assert.ok(Math.abs(pos.getX(0) - hem) < 0.004);
  avatar.dispose();
});

test('Walking plants a shoe on the ground through both halves of the stride', () => {
  const avatar = new Avatar(base, true);
  for (let i = 0; i < 36; i++) {
    avatar.animate(1 / 30, 'walk', 0);
    const ground = new T.Box3().setFromObject(avatar, true).min.y;
    assert.ok(Math.abs(ground) < 0.012, 'ground error ' + ground);
  }
  avatar.dispose();
});

test('A running midi dress stays close to the legs on turns and keeps its seam closed', () => {
  const avatar = new Avatar(applyLook(base, 'Garden party'));
  const skirt = avatar.getObjectByName('Skirt') as T.Mesh;
  const p = skirt.geometry.getAttribute('position');
  for (let i = 0; i < 45; i++) {
    avatar.animate(1 / 30, 'run', i * 0.11);
    for (let j = 0; j < p.count; j++) {
      assert.ok(Math.abs(p.getZ(j)) < 0.64, 'excessive flare');
      if (j % 97 === 0) assert.ok(Math.abs(p.getZ(j) - p.getZ(j + 96)) < 0.001);
    }
  }
  avatar.dispose();
});
