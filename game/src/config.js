// Emberfall Tactics — every tuning number, colour and class stat in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** Board geometry: 12 columns by 9 rows of square tiles. */
export const BOARD = { cols: 12, rows: 9, tile: 62, x: 24, y: 64 };

/** Right-hand panel geometry. */
export const PANEL = { x: 792, width: 464, y: 64 };

export const PALETTE = {
  backdrop: '#141a20',
  topbar: '#1c242e',
  panel: '#1d2632',
  panelEdge: '#334155',
  boardEdge: '#3a4a5c',
  text: '#eef2f6',
  muted: '#93a1b3',
  accent: '#f59e0b',
  player: '#38bdf8',
  playerDark: '#0369a1',
  enemy: '#f87171',
  enemyDark: '#991b1b',
  move: 'rgba(56, 189, 248, 0.35)',
  moveEdge: '#38bdf8',
  attack: 'rgba(248, 113, 113, 0.35)',
  attackEdge: '#f87171',
  heal: 'rgba(74, 222, 128, 0.35)',
  cursor: '#fbbf24',
  plainsA: '#3d5a3a',
  plainsB: '#38523a',
  forest: '#1f4d2e',
  hill: '#6b5433',
  water: '#1d4e6b',
  ember: '#4a2c1e',
  log: '#cbd5e1',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Terrain legend used by map.js: '.' plains, 'F' forest, 'H' hill, '~' water, 'E' ember field. */
export const TERRAIN = {
  '.': { name: 'Plains', moveCost: 1, defense: 0, hitPenalty: 0 },
  F: { name: 'Forest', moveCost: 2, defense: 1, hitPenalty: 10 },
  H: { name: 'Hill', moveCost: 2, defense: 2, hitPenalty: 15 },
  '~': { name: 'River', moveCost: Infinity, defense: 0, hitPenalty: 0 },
  E: { name: 'Ember field', moveCost: 1, defense: 0, hitPenalty: 0, emberDamage: 2 },
};

/** Unit classes. damage is base damage, range is attack range in tiles. */
export const CLASSES = {
  vanguard: { name: 'Vanguard', glyph: 'K', hp: 26, move: 4, range: 1, damage: 8, speed: 6, colour: '#38bdf8' },
  ranger: { name: 'Ranger', glyph: 'L', hp: 18, move: 4, range: 3, damage: 7, speed: 8, colour: '#a78bfa' },
  embermage: { name: 'Embermage', glyph: 'S', hp: 16, move: 3, range: 2, damage: 10, speed: 7, colour: '#fb923c' },
  cleric: { name: 'Cleric', glyph: 'M', hp: 16, move: 3, range: 2, damage: 0, speed: 5, colour: '#4ade80', heals: 10 },
  raider: { name: 'Ash Raider', glyph: 'R', hp: 14, move: 4, range: 1, damage: 3, speed: 6, colour: '#f87171' },
  cinderarcher: { name: 'Cinder Archer', glyph: 'A', hp: 12, move: 3, range: 3, damage: 3, speed: 7, colour: '#f472b6' },
  ashbrute: { name: 'Ash Brute', glyph: 'B', hp: 28, move: 3, range: 1, damage: 6, speed: 4, colour: '#ef4444' },
};

/** How long floating combat text lives, in seconds. */
export const FLOAT_TTL = 1.4;

/** How many log lines the side panel keeps. */
export const LOG_LINES = 7;
