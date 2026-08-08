import test from 'node:test';
import assert from 'node:assert/strict';

import { createWorld } from '../src/world.mjs';
import { compressPath, planFlorinRoute, shortestPath } from '../src/planner.mjs';

function assertWalkablePath(map, path) {
  for (let index = 0; index < path.length; index += 1) {
    const cell = path[index];
    assert.equal(map[cell.y][cell.x], 0, `wall at ${cell.x},${cell.y}`);
    if (index === 0) continue;
    const previous = path[index - 1];
    assert.equal(
      Math.abs(cell.x - previous.x) + Math.abs(cell.y - previous.y),
      1,
      `non-adjacent step from ${previous.x},${previous.y} to ${cell.x},${cell.y}`,
    );
  }
}

test('shortestPath returns an adjacent walkable path between two cells', () => {
  const world = createWorld();
  const target = world.florins[0];
  const path = shortestPath(world.map, world.startCell, target);

  assert.deepEqual(path[0], world.startCell);
  assert.deepEqual(path.at(-1), target);
  assertWalkablePath(world.map, path);
});

test('compressPath groups consecutive grid steps without changing the route', () => {
  const path = [
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 3, y: 1 },
    { x: 3, y: 2 },
    { x: 2, y: 2 },
  ];

  assert.deepEqual(compressPath(path), [
    { direction: 'E', cells: 2 },
    { direction: 'S', cells: 1 },
    { direction: 'W', cells: 1 },
  ]);
});

test('planFlorinRoute visits all 33 targets using only walkable adjacent cells', () => {
  const world = createWorld();
  const plan = planFlorinRoute(world.map, world.startCell, world.florins);

  assert.equal(plan.visits.length, 33);
  assert.equal(new Set(plan.visits.map(({ target }) => `${target.x},${target.y}`)).size, 33);
  assert.deepEqual(plan.visits[0].target, { x: 6, y: 4 });

  let cursor = world.startCell;
  for (const visit of plan.visits) {
    assert.deepEqual(visit.path[0], cursor);
    assert.deepEqual(visit.path.at(-1), visit.target);
    assertWalkablePath(world.map, visit.path);
    cursor = visit.target;
  }

  assert.equal(plan.totalSteps, plan.visits.reduce((sum, visit) => sum + visit.path.length - 1, 0));
});
