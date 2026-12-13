// Units: one factory, one shape. A unit is a class stat block plus its live state —
// position, hit points, and what it has already spent this turn. Nothing here draws.
import { CLASSES } from './config.js';

let nextId = 1;

/** Build a unit of `cls` (a CLASSES key) on `side` ('player' | 'enemy') at (x, y). */
export function createUnit(cls, side, name, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++,
    cls,
    side,
    name: name ?? c.name,
    className: c.name,
    glyph: c.glyph,
    colour: c.colour,
    maxHp: c.hp,
    hp: c.hp,
    move: c.move,
    range: c.range,
    damage: c.damage,
    speed: c.speed,
    heals: c.heals ?? 0,
    x,
    y,
    hasMoved: false,
    hasActed: false,
    alive: true,
  };
}

export function isAlive(unit) {
  return unit.alive && unit.hp > 0;
}

/** A unit is done for the round once it has acted (acting ends its turn). */
export function isDone(unit) {
  return unit.hasActed;
}

export function resetTurn(unit) {
  unit.hasMoved = false;
  unit.hasActed = false;
}
