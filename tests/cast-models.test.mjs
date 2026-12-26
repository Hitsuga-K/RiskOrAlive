import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCastFactory, castProfiles} from '../game/characters.js';
import {faceTextures} from '../game/character-face-textures.js';

const ids = Object.keys(castProfiles);
test('at least seven profiles have distinct embedded PNG faces', () => {
  assert.ok(ids.includes('player'));
  assert.ok(ids.length >= 7, 'profiles present: ' + ids.join(', '));
  const images = new Set();
  for (const id of ids) {
    const src = faceTextures[id];
    assert.match(src, /^data:image\/png;base64,iVBORw0KGgo/, id);
    const png = Buffer.from(src.split(',')[1], 'base64');
    assert.equal(png.toString('ascii', png.length - 8, png.length - 4), 'IEND', id);
    images.add(png.toString('base64'));
  }
  assert.equal(images.size, ids.length);
});

const bounds = node => new THREE.Box3().setFromObject(node, true);
const center = node => bounds(node).getCenter(new THREE.Vector3());

for (const id of ids) test(id + ' indexed model, grounding, stride and grip', t => {
  const geometries = new Map(), materials = new Map(), textures = [];
  t.after(() => {
    for (const resource of [...geometries.values(), ...materials.values(), ...textures]) resource.dispose();
  });
  const factory = createCastFactory({geometries, materials, textures});
  const {group, body, arms, legs} = factory(new THREE.Scene(), id === 'player' ? {player:true} : {id});
  assert.equal(legs.length, 2);
  assert.equal(arms.length, 2);
  const meshes = [];
  group.traverse(o => { if (o.isMesh) meshes.push(o); });
  assert.equal(meshes.length, 6);
  assert.equal(geometries.size, 6);
  let triangles = 0;
  for (const {geometry} of meshes) {
    const {index, attributes} = geometry;
    const {position, uv} = attributes;
    for (const [key, size] of Object.entries({position:3, normal:3, color:3, uv:2})) {
      const attr = attributes[key];
      assert.equal(attr.itemSize, size, key);
      assert.equal(attr.count, position.count, key);
      assert.ok(attr.array.every(Number.isFinite), key);
    }
    assert.ok(uv.array.every(v => v >= 0 && v <= 1), 'UV outside atlas');
    assert.ok(uv.array.some((v,i) => v !== uv.array[i%2]), 'constant UV');
    assert.ok(index && index.count > 0);
    assert.equal(index.count % 3, 0);
    assert.ok(index.array.every(i => Number.isInteger(i) && i >= 0 && i < position.count));
    triangles += index.count / 3;
  }
  t.diagnostic(triangles + ' triangles');
  assert.ok(triangles <= 25000);
  const box = bounds(group);
  assert.ok(box.max.y > 2.3 && box.max.y < 3.25, 'height ' + box.max.y);
  for (const leg of legs) {
    const floor = bounds(leg).min.y;
    assert.ok(Math.abs(floor) < .035, 'sole height ' + floor);
  }

  // Peak stride and tool placement from world.js. Measure the actual limb vertices.
  const neutral = [...legs, ...arms].map(center);
  body.position.y = .052;
  for (const i of [0,1]) {
    const step = i === 0 ? .52 : -.52;
    legs[i].rotation.x = step;
    arms[i].rotation.x = -step * .58;
  }
  group.updateMatrixWorld(true);
  for (const i of [0,1]) {
    const sign = i === 0 ? 1 : -1;
    assert.ok(sign * (neutral[i].z - center(legs[i]).z) > .08);
    assert.ok(sign * (center(arms[i]).z - neutral[i+2].z) > .03);
  }
  const right = arms[1], tool = new THREE.Group();
  right.add(tool);
  tool.position.set(0, -.53, .04);
  right.rotation.x = 0;
  const grip = tool.getWorldPosition(new THREE.Vector3());
  assert.ok(grip.x > 0 && bounds(right).containsPoint(grip), 'right hand grip');
  right.rotation.x = -1.45;
  const raised = tool.getWorldPosition(new THREE.Vector3());
  assert.ok(raised.z > grip.z + .3 && raised.y > grip.y + .3);
  assert.ok(bounds(right).containsPoint(raised));
  group.rotation.y = Math.PI / 2;
  const turned = tool.getWorldPosition(new THREE.Vector3());
  assert.ok(turned.distanceTo(raised.applyAxisAngle(new THREE.Vector3(0,1,0), Math.PI/2)) < 1e-6);
});
