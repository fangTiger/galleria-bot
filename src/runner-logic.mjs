const DIRECTION_KEYS = {
  E: 'w',
  W: 's',
  S: 'd',
  N: 'a',
};

const FORWARD_SPEED = 3;
const STRAFE_FACTOR = 0.66;
const SPRINT_FACTOR = 1.7;

export function compileSegment(segment, { sprint = true, strafeFactor = STRAFE_FACTOR } = {}) {
  const key = DIRECTION_KEYS[segment.direction];
  if (!key) throw new Error(`Unsupported direction: ${segment.direction}`);
  if (!Number.isInteger(segment.cells) || segment.cells < 1) {
    throw new Error(`Segment cells must be a positive integer: ${segment.cells}`);
  }

  if (!Number.isFinite(strafeFactor) || strafeFactor <= 0) {
    throw new Error(`Strafe factor must be positive: ${strafeFactor}`);
  }
  const directionFactor = segment.direction === 'E' || segment.direction === 'W'
    ? 1
    : strafeFactor;
  const speed = FORWARD_SPEED * directionFactor * (sprint ? SPRINT_FACTOR : 1);

  return {
    key,
    durationMs: Math.round((segment.cells / speed) * 1000),
    sprint,
  };
}

export function createFrameScheduler({
  frameIntervalMs,
  sprint = true,
  strafeFactor = STRAFE_FACTOR,
}) {
  if (!Number.isFinite(frameIntervalMs) || frameIntervalMs <= 0) {
    throw new Error(`Frame interval must be positive: ${frameIntervalMs}`);
  }
  const carryByDirection = new Map();

  return {
    schedule(segment) {
      const action = compileSegment(segment, { sprint, strafeFactor });
      const exactFrames = action.durationMs / frameIntervalMs
        + (carryByDirection.get(segment.direction) ?? 0);
      const frames = Math.max(1, Math.round(exactFrames));
      carryByDirection.set(segment.direction, exactFrames - frames);
      return {
        key: action.key,
        frames,
        sprint: action.sprint,
      };
    },
  };
}

export function parseFlorinCounter(text) {
  const match = text.match(/\b(\d{1,2})\s*\/\s*33\b/);
  return match ? Number(match[1]) : null;
}

export function isValidEthAddress(address) {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}
