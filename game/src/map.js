// Emberfall Crossing — the one map. A river cuts the field north to south; the only
// crossings are at the top and bottom, so the river shapes every approach. Forests and
// hills give cover, ember fields scorch any unit that ends its turn on them.
import { BOARD, TERRAIN } from './config.js';

const ROWS = [
  '........HH..',
  '..F....~~...',
  '..F...~~..H.',
  '......~~....',
  '..H...~~....',
  '......~~.E..',
  '..F...~~....',
  '....E....F..',
  '..F.........',
];

/** The map's terrain grid, as terrain keys, row-major. */
export const MAP = ROWS.map((row) => row.split(''));

/** Where the Emberguard deploys (bottom-left) and the Ash Horde (top-right). */
export const DEPLOY = {
  player: [
    { cls: 'vanguard', name: 'Kael', x: 2, y: 7 },
    { cls: 'ranger', name: 'Lyra', x: 1, y: 6 },
    { cls: 'embermage', name: 'Sable', x: 2, y: 8 },
    { cls: 'cleric', name: 'Mira', x: 3, y: 7 },
  ],
  enemy: [
    { cls: 'raider', name: 'Ash Raider', x: 9, y: 0 },
    { cls: 'raider', name: 'Ash Raider', x: 10, y: 2 },
    { cls: 'raider', name: 'Ash Raider', x: 8, y: 1 },
    { cls: 'cinderarcher', name: 'Cinder Archer', x: 10, y: 0 },
    { cls: 'cinderarcher', name: 'Cinder Archer', x: 9, y: 3 },
    { cls: 'ashbrute', name: 'Ash Brute', x: 11, y: 1 },
  ],
};

export function inBounds(x, y) {
  return x >= 0 && x < BOARD.cols && y >= 0 && y < BOARD.rows;
}

export function terrainAt(x, y) {
  if (!inBounds(x, y)) return null;
  return TERRAIN[MAP[y][x]];
}

export function terrainKeyAt(x, y) {
  return inBounds(x, y) ? MAP[y][x] : null;
}

/** True when a unit may stand on the tile (river blocks everyone). */
export function passable(x, y) {
  const t = terrainAt(x, y);
  return t !== null && t.moveCost !== Infinity;
}

export function moveCost(x, y) {
  const t = terrainAt(x, y);
  return t ? t.moveCost : Infinity;
}

/** Damage soaked by the defender's terrain. */
export function defenseAt(x, y) {
  const t = terrainAt(x, y);
  return t ? t.defense : 0;
}

/** Hit-chance penalty the defender's terrain imposes on the attacker. */
export function hitPenaltyAt(x, y) {
  const t = terrainAt(x, y);
  return t ? t.hitPenalty : 0;
}
