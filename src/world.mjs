export function mulberry32(seed) {
  let state = seed >>> 0;
  return function random() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = value + Math.imul(value ^ (value >>> 7), 61 | value) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMaze({ rooms = 12, roomSize = 7, seed = 20240724 } = {}) {
  const random = mulberry32(seed);
  const step = roomSize + 1;
  const size = rooms * step + 1;
  const map = Array.from({ length: size }, () => Array(size).fill(1));
  const roomOrigin = (index) => index * step + 1;

  for (let roomY = 0; roomY < rooms; roomY += 1) {
    for (let roomX = 0; roomX < rooms; roomX += 1) {
      const originX = roomOrigin(roomX);
      const originY = roomOrigin(roomY);
      for (let y = 0; y < roomSize; y += 1) {
        for (let x = 0; x < roomSize; x += 1) {
          map[originY + y][originX + x] = 0;
        }
      }
    }
  }

  const connectRooms = (a0, a1, b0, b1) => {
    if (a0 === b0) {
      const boundary = roomOrigin(Math.min(a1, b1)) + roomSize;
      const center = roomOrigin(a0) + Math.floor(roomSize / 2) - 1;
      map[center][boundary] = 0;
      map[center + 1][boundary] = 0;
    } else {
      const boundary = roomOrigin(Math.min(a0, b0)) + roomSize;
      const center = roomOrigin(a1) + Math.floor(roomSize / 2) - 1;
      map[boundary][center] = 0;
      map[boundary][center + 1] = 0;
    }
  };

  const visited = Array.from({ length: rooms }, () => Array(rooms).fill(false));
  const stack = [[0, 0]];
  visited[0][0] = true;

  while (stack.length > 0) {
    const [first, second] = stack[stack.length - 1];
    const candidates = [];
    if (first > 0 && !visited[first - 1][second]) candidates.push([first - 1, second]);
    if (first < rooms - 1 && !visited[first + 1][second]) candidates.push([first + 1, second]);
    if (second > 0 && !visited[first][second - 1]) candidates.push([first, second - 1]);
    if (second < rooms - 1 && !visited[first][second + 1]) candidates.push([first, second + 1]);

    if (candidates.length === 0) {
      stack.pop();
      continue;
    }

    const [nextFirst, nextSecond] = candidates[Math.floor(random() * candidates.length)];
    connectRooms(first, second, nextFirst, nextSecond);
    visited[nextFirst][nextSecond] = true;
    stack.push([nextFirst, nextSecond]);
  }

  for (let index = 0; index < rooms * 2; index += 1) {
    const first = Math.floor(random() * rooms);
    const second = Math.floor(random() * rooms);
    if (random() < 0.5 && second < rooms - 1) {
      connectRooms(first, second, first, second + 1);
    } else if (first < rooms - 1) {
      connectRooms(first, second, first + 1, second);
    }
  }

  return {
    map,
    rooms,
    roomSize,
    size,
    start: {
      x: roomOrigin(0) + roomSize / 2,
      y: roomOrigin(0) + roomSize / 2,
    },
    step,
  };
}

export function placeFlorins(map, count = 33, seed = 20250725, start = { x: 4.5, y: 4.5 }) {
  const random = mulberry32(seed);
  const cells = [];

  for (let y = 1; y < map.length - 1; y += 1) {
    for (let x = 1; x < map[y].length - 1; x += 1) {
      if (map[y][x] === 0) cells.push({ x, y });
    }
  }

  for (let index = cells.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [cells[index], cells[swapIndex]] = [cells[swapIndex], cells[index]];
  }

  const florins = cells.slice(0, Math.min(count, cells.length));
  const startX = Math.floor(start.x);
  const startY = Math.floor(start.y);

  for (const offset of [2, 3, 1]) {
    const x = startX + offset;
    const occupied = florins.some((florin) => florin.x === x && florin.y === startY);
    if (map[startY]?.[x] === 0 && !occupied) {
      florins[0] = { x, y: startY };
      break;
    }
  }

  return florins;
}

export function createWorld() {
  const maze = generateMaze();
  const florins = placeFlorins(maze.map, 33, 20250725, maze.start);
  return {
    ...maze,
    florins,
    startCell: {
      x: Math.floor(maze.start.x),
      y: Math.floor(maze.start.y),
    },
  };
}
