import test from 'node:test';
import assert from 'node:assert/strict';

import { createWorld } from '../src/world.mjs';

test('createWorld reproduces the 97x97 seeded maze and start cell', () => {
  const world = createWorld();

  assert.equal(world.size, 97);
  assert.equal(world.map.length, 97);
  assert.ok(world.map.every((row) => row.length === 97));
  assert.deepEqual(world.startCell, { x: 4, y: 4 });
  assert.equal(world.map[world.startCell.y][world.startCell.x], 0);
});

test('createWorld places 33 unique Florins on walkable cells', () => {
  const world = createWorld();
  const keys = world.florins.map(({ x, y }) => `${x},${y}`);

  assert.equal(world.florins.length, 33);
  assert.equal(new Set(keys).size, 33);
  for (const florin of world.florins) {
    assert.equal(world.map[florin.y][florin.x], 0);
  }
});

test('the first Florin is guaranteed two cells east of the start', () => {
  const world = createWorld();

  assert.deepEqual(world.florins[0], { x: 6, y: 4 });
});

test('world generation is deterministic', () => {
  const first = createWorld();
  const second = createWorld();

  assert.deepEqual(second.map, first.map);
  assert.deepEqual(second.florins, first.florins);
});
