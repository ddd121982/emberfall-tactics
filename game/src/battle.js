// The battle: turn order, movement, combat and the enemy AI. No drawing and no browser
// in here — render.js reads this state, input.js drives it.
import { BOARD, FLOAT_TTL, LOG_LINES, TERRAIN } from './config.js';
import { DEPLOY, defenseAt, hitPenaltyAt, inBounds, moveCost, passable, terrainKeyAt } from './map.js';
import { createUnit, isAlive, resetTurn } from './units.js';

export const PHASE_PLAY = 'play';
export const PHASE_VICTORY = 'victory';
export const PHASE_DEFEAT = 'defeat';

function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/** Breadth-first reachable tiles for `unit`, honouring terrain move costs and blocking units. */
export function reachableTiles(state, unit) {
  const startKey = `${unit.x},${unit.y}`;
  const cost = new Map([[startKey, 0]]);
  const queue = [{ x: unit.x, y: unit.y }];
  const occupied = new Set(state.units.filter((u) => isAlive(u) && u !== unit).map((u) => `${u.x},${u.y}`));
  while (queue.length > 0) {
    const cur = queue.shift();
    const curCost = cost.get(`${cur.x},${cur.y}`);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny) || !passable(nx, ny)) continue;
      const key = `${nx},${ny}`;
      const next = curCost + moveCost(nx, ny);
      if (next > unit.move || occupied.has(key)) continue;
      if (!cost.has(key) || next < cost.get(key)) {
        cost.set(key, next);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  cost.delete(startKey);
  return cost; // Map "x,y" -> move points spent
}

/** Shortest path (as tile steps) from a unit to a target tile, ignoring other units. */
export function pathTo(state, unit, tx, ty) {
  const startKey = `${unit.x},${unit.y}`;
  const prev = new Map([[startKey, null]]);
  const cost = new Map([[startKey, 0]]);
  const queue = [{ x: unit.x, y: unit.y }];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) break;
    const curCost = cost.get(`${cur.x},${cur.y}`);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny) || !passable(nx, ny)) continue;
      const key = `${nx},${ny}`;
      const next = curCost + moveCost(nx, ny);
      if (next > unit.move) continue;
      if (!cost.has(key) || next < cost.get(key)) {
        cost.set(key, next);
        prev.set(key, cur);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  const targetKey = `${tx},${ty}`;
  if (!prev.has(targetKey)) return null;
  const path = [];
  let cur = { x: tx, y: ty };
  while (cur && !(cur.x === unit.x && cur.y === unit.y)) {
    path.unshift(cur);
    cur = prev.get(`${cur.x},${cur.y}`);
  }
  return path;
}

export function unitAt(state, x, y) {
  return state.units.find((u) => isAlive(u) && u.x === x && u.y === y) ?? null;
}

export function enemiesOf(state, unit) {
  return state.units.filter((u) => isAlive(u) && u.side !== unit.side);
}

export function alliesOf(state, unit) {
  return state.units.filter((u) => isAlive(u) && u.side === unit.side && u !== unit);
}

/** What a strike would do, before it happens: damage after terrain cover, hit chance, and why. */
export function attackPreview(state, attacker, target) {
  const dist = manhattan(attacker.x, attacker.y, target.x, target.y);
  if (dist > attacker.range) return null;
  const cover = defenseAt(target.x, target.y);
  const hitChance = Math.max(40, 95 - hitPenaltyAt(target.x, target.y));
  const damage = Math.max(1, attacker.damage - cover);
  const why = cover > 0
    ? `${target.name} is on ${TERRAIN[terrainKeyAt(target.x, target.y)].name.toLowerCase()} (−${cover} dmg, −${hitPenaltyAt(target.x, target.y)}% hit)`
    : 'Clean shot — no cover';
  return { damage, hitChance, why, dist };
}

/** What a heal would do. */
export function healPreview(state, healer, target) {
  const dist = manhattan(healer.x, healer.y, target.x, target.y);
  if (healer.heals <= 0 || dist > healer.range) return null;
  return { amount: Math.min(healer.heals, target.maxHp - target.hp), dist };
}

export function createBattle(random) {
  const units = [];
  for (const d of DEPLOY.player) units.push(createUnit(d.cls, 'player', d.name, d.x, d.y));
  for (const d of DEPLOY.enemy) units.push(createUnit(d.cls, 'enemy', d.name, d.x, d.y));
  const state = {
    units,
    round: 1,
    phase: PHASE_PLAY,
    order: [],
    orderIndex: 0,
    selectedId: null,
    cursor: { x: 2, y: 7 },
    hover: null,
    log: [],
    floats: [],
    random: random ?? Math.random,
    kills: 0,
    turnsTaken: 0,
    message: '',
  };
  rebuildOrder(state);
  state.selectedId = currentUnit(state)?.id ?? null;
  log(state, 'The Ash Horde crosses Emberfall. Defeat every raider!');
  return state;
}

/** Initiative order for the round: fastest first, Emberguard wins ties. */
export function rebuildOrder(state) {
  state.order = state.units
    .filter(isAlive)
    .sort((a, b) => b.speed - a.speed || (a.side === 'player' ? -1 : 1) - (b.side === 'player' ? -1 : 1));
  state.orderIndex = 0;
}

export function currentUnit(state) {
  return state.order[state.orderIndex] ?? null;
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > LOG_LINES) state.log.shift();
}

export function floatText(state, x, y, text, colour) {
  state.floats.push({ x, y, text, colour, ttl: FLOAT_TTL });
}

export function tickFloats(state, dt) {
  for (const f of state.floats) f.ttl -= dt;
  state.floats = state.floats.filter((f) => f.ttl > 0);
}

/** Resolve one strike. Returns 'hit' | 'miss'. */
export function resolveAttack(state, attacker, target) {
  const preview = attackPreview(state, attacker, target);
  if (!preview) return null;
  attacker.hasActed = true;
  const roll = state.random() * 100;
  if (roll >= preview.hitChance) {
    floatText(state, target.x, target.y, 'MISS', '#e2e8f0');
    log(state, `${attacker.name} missed ${target.name} (${preview.why}).`);
    return 'miss';
  }
  target.hp -= preview.damage;
  floatText(state, target.x, target.y, `−${preview.damage}`, '#fca5a5');
  log(state, `${attacker.name} hit ${target.name} for ${preview.damage}. ${preview.why}.`);
  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    if (target.side === 'enemy') state.kills += 1;
    log(state, `${target.name} falls!`);
  }
  checkEnd(state);
  return 'hit';
}

export function resolveHeal(state, healer, target) {
  const preview = healPreview(state, healer, target);
  if (!preview || preview.amount <= 0) return null;
  healer.hasActed = true;
  target.hp += preview.amount;
  floatText(state, target.x, target.y, `+${preview.amount}`, '#4ade80');
  log(state, `${healer.name} mended ${target.name} for ${preview.amount} HP.`);
  return 'heal';
}

export function moveUnit(state, unit, x, y) {
  const reach = reachableTiles(state, unit);
  if (!reach.has(`${x},${y}`)) return false;
  unit.x = x;
  unit.y = y;
  unit.hasMoved = true;
  return true;
}

/** Ember fields scorch whoever ends a round standing on them. */
export function applyEmberDamage(state) {
  for (const u of state.units.filter(isAlive)) {
    const t = TERRAIN[terrainKeyAt(u.x, u.y)];
    if (t?.emberDamage) {
      u.hp -= t.emberDamage;
      floatText(state, u.x, u.y, `−${t.emberDamage} ember`, '#fb923c');
      log(state, `${u.name} is scorched by the ember field (−${t.emberDamage}).`);
      if (u.hp <= 0) {
        u.hp = 0;
        u.alive = false;
        if (u.side === 'enemy') state.kills += 1;
        log(state, `${u.name} falls to the embers!`);
      }
    }
  }
  checkEnd(state);
}

export function checkEnd(state) {
  const players = state.units.filter((u) => isAlive(u) && u.side === 'player');
  const enemies = state.units.filter((u) => isAlive(u) && u.side === 'enemy');
  if (enemies.length === 0 && state.phase === PHASE_PLAY) {
    state.phase = PHASE_VICTORY;
    log(state, 'Victory! Emberfall Crossing is safe.');
  } else if (players.length === 0 && state.phase === PHASE_PLAY) {
    state.phase = PHASE_DEFEAT;
    log(state, 'The Emberguard has fallen…');
  }
}

/** Advance to the next unit; start a new round when the order runs out. */
export function advanceTurn(state) {
  if (state.phase !== PHASE_PLAY) return;
  state.turnsTaken += 1;
  state.orderIndex += 1;
  while (state.orderIndex < state.order.length && !isAlive(state.order[state.orderIndex])) {
    state.orderIndex += 1;
  }
  if (state.orderIndex >= state.order.length) {
    applyEmberDamage(state);
    if (state.phase !== PHASE_PLAY) return;
    state.round += 1;
    for (const u of state.units) if (isAlive(u)) resetTurn(u);
    rebuildOrder(state);
    log(state, `— Round ${state.round} —`);
  }
  const cur = currentUnit(state);
  state.selectedId = cur?.id ?? null;
  if (cur) state.cursor = { x: cur.x, y: cur.y };
  if (cur && cur.side === 'enemy') runEnemyTurn(state, cur);
}

/** The Ash Horde's brain: close in, then strike the weakest target in range. */
export function runEnemyTurn(state, unit) {
  if (!isAlive(unit) || state.phase !== PHASE_PLAY) return;
  const foes = enemiesOf(state, unit);
  if (foes.length === 0) return;
  const inRange = foes.filter((f) => manhattan(unit.x, unit.y, f.x, f.y) <= unit.range);
  if (inRange.length === 0) {
    // Walk toward the nearest foe, stopping on the closest tile we can reach.
    const target = foes.reduce((best, f) =>
      manhattan(unit.x, unit.y, f.x, f.y) < manhattan(unit.x, unit.y, best.x, best.y) ? f : best, foes[0]);
    const reach = reachableTiles(state, unit);
    let bestTile = null;
    let bestDist = Infinity;
    for (const key of reach.keys()) {
      const [x, y] = key.split(',').map(Number);
      const d = manhattan(x, y, target.x, target.y);
      if (d < bestDist) { bestDist = d; bestTile = { x, y }; }
    }
    if (bestTile) moveUnit(state, unit, bestTile.x, bestTile.y);
  }
  const afterMove = foes.filter((f) => manhattan(unit.x, unit.y, f.x, f.y) <= unit.range);
  if (afterMove.length > 0) {
    afterMove.sort((a, b) => a.hp - b.hp);
    resolveAttack(state, unit, afterMove[0]);
  }
  advanceTurn(state);
}

/** End the current unit's turn early (Wait). */
export function waitUnit(state) {
  const cur = currentUnit(state);
  if (!cur || cur.side !== 'player') return;
  cur.hasActed = true;
  cur.hasMoved = true;
  log(state, `${cur.name} holds position.`);
  advanceTurn(state);
}
