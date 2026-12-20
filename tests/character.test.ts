import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Avatar } from '../src/engine/character/avatar';
import {
  applyLook,
  beardStyles,
  builds,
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
import { STREET_NPC_ROSTER } from '../src/data/worldData';
import { streetLook, residentLook, residentSeed } from '../src/data/residents';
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
        facialHair: beardStyles[i % beardStyles.length],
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

test("Men's starting looks cover distinct builds without changing identity", () => {
  const c = {
    ...base,
    name: 'Jo',
    pronouns: 'they/them' as const,
    beardColor: '#b4b0ae',
    shoulderWidth: 114,
    waistWidth: 95,
  };
  const men = Object.keys(looks)
    .filter((name) => looks[name].frame === 'Masculine')
    .map((name) => applyLook(c, name));
  assert.deepEqual(new Set(men.map((c) => c.bodyBuild)), new Set(builds));
  assert.ok(new Set(men.map((c) => c.hairStyle)).size >= 6);
  for (const look of men) {
    assert.equal(look.pronouns, c.pronouns);
    assert.equal(look.name, c.name);
    assert.equal(look.skinColor, c.skinColor);
    assert.equal(look.beardColor, undefined);
    assert.equal(look.shoulderWidth, 100);
    assert.equal(look.waistWidth, 100);
  }
});

test('Shoulder and waist adjustments change their own part of the silhouette', () => {
  const measure = (shoulderWidth: number, waistWidth: number) => {
    const model = new Avatar({ ...applyLook(base, 'Skate park'), shoulderWidth, waistWidth }, true);
    const shoulder = model.getObjectByName('rightArm')!.position.x;
    const torso = model.getObjectByName('Torso') as T.Mesh;
    const p = torso.geometry.getAttribute('position');
    let waist = 0;
    // Only the waist band. Above 1.091 the shirt blends toward the shoulders.
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 1.063 && p.getY(i) < 1.0911) waist = Math.max(waist, p.getX(i));
    model.dispose();
    return { shoulder, waist };
  };
  const normal = measure(100, 100),
    broad = measure(115, 100),
    slim = measure(100, 88);
  assert.ok(slim.waist > 0 && slim.waist < normal.waist * 0.94);
  assert.equal(slim.shoulder, normal.shoulder);
  assert.ok(broad.shoulder > normal.shoulder * 1.1);
  assert.equal(broad.waist, normal.waist);
});

test('Town residents retain their colours, unique looks and the player’s joint animation at a lower draw count', () => {
  const identities = new Set<string>();
  for (const p of STREET_NPC_ROSTER) {
    const look = streetLook(p);
    assert.equal(look.name, p.name);
    assert.equal(look.skinColor, p.skinColor);
    assert.equal(look.topColor, p.coatColor);
    assert.equal(look.hairColor, p.hairColor);
    assert.equal(residentLook(look), look);
    assert.ok(look.frame);
    identities.add([look.frame, look.bodyBuild, look.hairStyle, look.topStyle].join('/'));
    const npc = new Avatar(look, true, true),
      player = new Avatar(look, true);
    let calls = 0;
    npc.traverse((o) => {
      if (o instanceof T.Mesh) calls++;
    });
    assert.ok(calls > 0 && calls <= 20, p.name + ' uses ' + calls + ' draws');
    for (const avatar of [player, npc]) {
      avatar.startAt((residentSeed(look) % 4096) / 512);
      for (let i = 0; i < 10; i++) avatar.animate(1 / 30, 'walk', 0);
    }
    for (const part of ['leftArm', 'rightArm', 'leftLeg', 'rightLeg']) {
      const playerJoint = player.getObjectByName(part)!,
        joint = npc.getObjectByName(part)!;
      assert.deepEqual(joint.position, playerJoint.position);
      assert.equal(joint.rotation.x, playerJoint.rotation.x);
    }
    const bounds = new T.Box3().setFromObject(npc, true);
    assert.ok(Math.abs(bounds.min.y) < 0.04 && bounds.max.y > 1.5 && bounds.max.y < 2.3, p.name);
    npc.animate(1 / 30, 'sit', 0);
    assert.ok(npc.getObjectByName('leftLeg')!.rotation.x < -1);
    npc.dispose();
    player.dispose();
  }
  assert.equal(identities.size, STREET_NPC_ROSTER.length);
});
