import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { seeded } from '../src/engine/townSurfaces';
import { field, rollingGround, Surfaces } from '../src/engine/rendering/surface';
import { flowerGarden, forks, grove } from '../src/engine/rendering/grove';
import { lightMaterials } from '../src/engine/rendering/lighting';
import { mirrorView, flowMap } from '../src/engine/rendering/water';

test('Terrain rolls outside the grid and noise tiles across negative coordinates', () => {
  for (const x of [-3.53, -0.67, 0, 0.29, 1.7]) {
    const a = field(x, -0.87, 7);
    assert.ok(a >= 0 && a <= 1);
    assert.ok(Math.abs(a - field(x + 1, 0.13, 7)) < 1e-12);
  }
  const ground = rollingGround();
  const p = ground.attributes.position;
  let rise = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = -p.getY(i),
      y = p.getZ(i);
    if (Math.abs(x) <= 119 && z >= -70 && z <= 105) assert.ok(y < 0 && y >= -0.019);
    rise = Math.max(rise, y);
  }
  assert.ok(rise > 4);
  ground.dispose();
});

test('Materials reuse and release normal and packed cavity / roughness maps', () => {
  const cache = new Surfaces(),
    a = new T.MeshStandardMaterial(),
    b = a.clone(),
    c = a.clone();
  cache.apply(a, 'road', 1, 1);
  cache.apply(b, 'road', 1, 1);
  cache.apply(c, 'turf', 1.8, 1.8);
  assert.equal(a.normalMap, b.normalMap);
  assert.equal(a.aoMap, a.roughnessMap);
  assert.notEqual(c.normalMap, a.normalMap);
  assert.equal(c.displacementMap, c.roughnessMap);
  const old = a.normalMap!;
  let released = 0;
  old.addEventListener('dispose', () => released++);
  cache.dispose();
  cache.dispose();
  assert.equal(released, 1);
  a.dispose();
  b.dispose();
  c.dispose();
});

test('A single grove has deterministic tapered forks and batched seasonal foliage', () => {
  const limbs = forks(0, 1, false, seeded(1));
  assert.deepEqual(limbs, forks(0, 1, false, seeded(1)));
  assert.equal(limbs.length, 35);
  assert.ok(limbs[0].end.equals(limbs[1].start) && limbs[1].radius < limbs[0].radius);
  const root = new T.Group(),
    material = new T.MeshStandardMaterial();
  const g = grove(
    root,
    [
      [0, 1],
      [8, 9],
    ],
    material,
  );
  assert.equal(root.children.length, 3);
  const [wood, leaves, grass] = root.children as T.InstancedMesh[];
  assert.equal(wood.count, 70);
  assert.equal(leaves.count, 224);
  assert.ok(grass.count > 6000);
  const count = grass.count;
  g.animate(1, 'Winter', 'Snowy', 'Low');
  assert.equal(leaves.visible, false);
  g.animate(2, 'Spring', 'Rainy', 'Medium');
  assert.ok(grass.count < count);
  g.animate(3, 'Summer', 'Sunny', 'High');
  assert.equal(grass.count, count);
  assert.ok(leaves.visible && grass.visible);
  g.dispose();
  material.dispose();
});

test('Contact shadows and diffuse scattering preserve preexisting shader hooks', () => {
  const m = new T.MeshStandardMaterial();
  m.userData.skin = true;
  let calls = 0;
  m.onBeforeCompile = () => {
    calls++;
  };
  const obj = new T.Mesh(new T.BoxGeometry(), m);
  obj.receiveShadow = true;
  lightMaterials(obj);
  lightMaterials(obj);
  const shader = { fragmentShader: T.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(shader as Parameters<typeof m.onBeforeCompile>[0], {} as T.WebGLRenderer);
  assert.equal(calls, 1);
  assert.match(shader.fragmentShader, /sumBlocker/);
  assert.match(shader.fragmentShader, /backLit/);
  assert.doesNotMatch(T.ShaderChunk.shadowmap_pars_fragment, /sumBlocker/);
  m.dispose();
  obj.geometry.dispose();
});

for (const camera of [
  new T.OrthographicCamera(-15, 15, 10, -10, -80, 260),
  new T.PerspectiveCamera(46, 1.5, 0.1, 250),
]) {
  test(camera.type + ' reflections agree on the waterline and clip submerged objects', () => {
    const level = 0.29;
    camera.position.set(5, 10, 12);
    camera.lookAt(-2, level, 1);
    const mirror = camera.clone();
    assert.equal(mirrorView(camera, mirror, level), true);
    for (const pos of [new T.Vector3(1, level, -1), new T.Vector3(-3, level, 2)]) {
      const a = pos.clone().project(camera),
        b = pos.clone().project(mirror);
      assert.ok(Math.abs(a.x + b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6);
      assert.ok(pos.clone().setY(-0.4).project(mirror).z < -1);
      assert.ok(pos.clone().setY(0.8).project(mirror).z > -1);
    }
  });
}
test('Current texture contains variable flow, wave and fog fields', () => {
  const tex = flowMap();
  const data = tex.image.data as Uint8Array;
  for (let channel = 0; channel < 4; channel++) {
    const values = data.filter((_, index) => index % 4 === channel);
    assert.ok(new Set(values).size > 90);
  }
  tex.dispose();
});

test('The pond planting fits a single batch with finite instance transforms', () => {
  const root = new T.Group();
  const g = flowerGarden(root);
  assert.equal(root.children.length, 1);
  assert.ok(g.count > 1000 && g.count <= g.instanceMatrix.count);
  assert.ok(g.instanceMatrix.array.every(Number.isFinite));
  g.material.dispose();
  g.geometry.dispose();
  g.dispose();
});
