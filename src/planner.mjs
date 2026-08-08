const NEIGHBORS = [
  { dx: 1, dy: 0, direction: 'E' },
  { dx: 0, dy: 1, direction: 'S' },
  { dx: -1, dy: 0, direction: 'W' },
  { dx: 0, dy: -1, direction: 'N' },
];

function cellKey(cell) {
  return `${cell.x},${cell.y}`;
}

function reconstructPath(parent, width, endIndex) {
  const reversed = [];
  let index = endIndex;
  while (index >= 0) {
    reversed.push({ x: index % width, y: Math.floor(index / width) });
    index = parent[index];
  }
  return reversed.reverse();
}

function breadthFirstSearch(map, start, isTarget) {
  const height = map.length;
  const width = map[0].length;
  const startIndex = start.y * width + start.x;
  const parent = new Int32Array(width * height);
  parent.fill(-2);
  parent[startIndex] = -1;

  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  queue[tail++] = startIndex;

  while (head < tail) {
    const currentIndex = queue[head++];
    const current = { x: currentIndex % width, y: Math.floor(currentIndex / width) };
    if (isTarget(current)) return reconstructPath(parent, width, currentIndex);

    for (const { dx, dy } of NEIGHBORS) {
      const x = current.x + dx;
      const y = current.y + dy;
      if (x < 0 || y < 0 || x >= width || y >= height || map[y][x] !== 0) continue;
      const nextIndex = y * width + x;
      if (parent[nextIndex] !== -2) continue;
      parent[nextIndex] = currentIndex;
      queue[tail++] = nextIndex;
    }
  }

  return null;
}

export function shortestPath(map, start, target) {
  const path = breadthFirstSearch(map, start, (cell) => cell.x === target.x && cell.y === target.y);
  if (!path) throw new Error(`No path from ${cellKey(start)} to ${cellKey(target)}`);
  return path;
}

export function compressPath(path) {
  const segments = [];
  for (let index = 1; index < path.length; index += 1) {
    const previous = path[index - 1];
    const current = path[index];
    const dx = current.x - previous.x;
    const dy = current.y - previous.y;
    const neighbor = NEIGHBORS.find((candidate) => candidate.dx === dx && candidate.dy === dy);
    if (!neighbor) throw new Error(`Non-adjacent path step at index ${index}`);

    const last = segments.at(-1);
    if (last?.direction === neighbor.direction) {
      last.cells += 1;
    } else {
      segments.push({ direction: neighbor.direction, cells: 1 });
    }
  }
  return segments;
}

export function planFlorinRoute(map, start, florins) {
  const remaining = new Map(florins.map((florin) => [cellKey(florin), florin]));
  const visits = [];
  let cursor = { ...start };
  let totalSteps = 0;

  while (remaining.size > 0) {
    const path = breadthFirstSearch(map, cursor, (cell) => remaining.has(cellKey(cell)));
    if (!path) throw new Error(`No route reaches the remaining ${remaining.size} Florins`);
    const target = path.at(-1);
    remaining.delete(cellKey(target));
    const segments = compressPath(path);
    totalSteps += path.length - 1;
    visits.push({ target, path, segments });
    cursor = target;
  }

  return { visits, totalSteps };
}
