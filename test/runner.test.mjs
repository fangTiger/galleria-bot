import test from 'node:test';
import assert from 'node:assert/strict';

import {
  compileSegment,
  createFrameScheduler,
  isValidEthAddress,
  parseFlorinCounter,
} from '../src/runner-logic.mjs';

test('compileSegment maps fixed east-facing movement to keyboard controls', () => {
  assert.deepEqual(compileSegment({ direction: 'E', cells: 2 }), {
    key: 'w',
    durationMs: 392,
    sprint: true,
  });
  assert.deepEqual(compileSegment({ direction: 'W', cells: 1 }), {
    key: 's',
    durationMs: 196,
    sprint: true,
  });
  assert.deepEqual(compileSegment({ direction: 'S', cells: 1 }), {
    key: 'd',
    durationMs: 297,
    sprint: true,
  });
  assert.deepEqual(compileSegment({ direction: 'N', cells: 2 }), {
    key: 'a',
    durationMs: 594,
    sprint: true,
  });
});

test('compileSegment uses the resized camera plane for north-south movement', () => {
  assert.deepEqual(
    compileSegment({ direction: 'S', cells: 1 }, { strafeFactor: 0.8 }),
    {
      key: 'd',
      durationMs: 245,
      sprint: true,
    },
  );
});

test('frame scheduler bounds cumulative rounding error per direction', () => {
  const scheduler = createFrameScheduler({
    frameIntervalMs: 1000 / 60,
    strafeFactor: 0.8,
  });

  const eastFrames = Array.from({ length: 5 }, () => (
    scheduler.schedule({ direction: 'E', cells: 1 }).frames
  ));
  const southFrames = Array.from({ length: 5 }, () => (
    scheduler.schedule({ direction: 'S', cells: 1 }).frames
  ));

  assert.deepEqual(eastFrames, [12, 12, 11, 12, 12]);
  assert.deepEqual(southFrames, [15, 14, 15, 15, 14]);
  assert.ok(Math.abs(eastFrames.reduce((sum, value) => sum + value, 0) - 5 * 11.7647) < 1);
  assert.ok(Math.abs(southFrames.reduce((sum, value) => sum + value, 0) - 5 * 14.7059) < 1);
});

test('parseFlorinCounter extracts progress from the HUD text', () => {
  assert.equal(parseFlorinCounter('WING I\n12 / 33\nVIEWED 4'), 12);
  assert.equal(parseFlorinCounter('33/33'), 33);
  assert.equal(parseFlorinCounter('no counter here'), null);
});

test('isValidEthAddress accepts only a 40-hex-character 0x address', () => {
  assert.equal(isValidEthAddress('0x000000000000000000000000000000000000dEaD'), true);
  assert.equal(isValidEthAddress('000000000000000000000000000000000000dEaD'), false);
  assert.equal(isValidEthAddress('0x1234'), false);
  assert.equal(isValidEthAddress(`0x${'g'.repeat(40)}`), false);
});
