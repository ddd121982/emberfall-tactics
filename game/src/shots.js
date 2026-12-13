// Screenshot staging: ?shot=start | play | end sets the battle to a fixed, readable
// state so the maker's screenshots show the game at its best. Normal play ignores it.
// Seeded randomness keeps every staged frame identical between runs.
import { PHASE_VICTORY } from './battle.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Apply a staged state. Returns the seed used, for reproducibility. */
export function stageShot(state, shot) {
  const random = mulberry32(20261214);
  state.random = random;
  const byName = (name) => state.units.find((u) => u.name === name);
  const kael = byName('Kael');
  const lyra = byName('Lyra');
  const sable = byName('Sable');
  const mira = byName('Mira');
  const raiders = state.units.filter((u) => u.cls === 'raider');
  const archers = state.units.filter((u) => u.cls === 'cinderarcher');
  const brute = byName('Ash Brute');

  if (shot === 'start') {
    // Opening deployment: Lyra acts first (fastest), so she is selected and her
    // blue move range is on show; the turn order lists all ten units and the
    // objective is in the top bar.
    state.selectedId = lyra.id;
    state.cursor = { x: lyra.x, y: lyra.y };
    return;
  }

  if (shot === 'play') {
    // Mid-battle, round 2: the Emberguard has crossed the river. Kael stands wounded
    // on a hill, Lyra is selected with her bow range on a raider, one archer is down
    // and a floating damage number is still in the air.
    state.round = 2;
    state.log.length = 0;
    state.log.push(
      'Kael hit Ash Raider for 7. Clean shot — no cover.',
      'Ash Raider hit Kael for 5. Clean shot — no cover.',
      'Lyra hit Cinder Archer for 6. Clean shot — no cover.',
      'Cinder Archer falls!',
      '— Round 2 —',
    );
    // Staged positions are set directly (a real move could never cross the map in
    // one turn). All tiles below are dry land: the river runs down columns 6-7.
    kael.x = 8; kael.y = 4; kael.hp = 18; kael.hasMoved = true; // on a hill: cover
    lyra.x = 5; lyra.y = 3; lyra.hasMoved = true;
    sable.x = 4; sable.y = 4; sable.hasMoved = true;
    mira.x = 3; mira.y = 5; mira.hasMoved = true;
    raiders[0].x = 8; raiders[0].y = 3; raiders[0].hp = 5; // in Lyra's range: 3 tiles
    raiders[1].x = 9; raiders[1].y = 2;
    raiders[2].x = 10; raiders[2].y = 4;
    archers[0].hp = 0; archers[0].alive = false;
    archers[1].x = 10; archers[1].y = 3;
    brute.x = 11; brute.y = 1;
    state.order = state.units.filter((u) => u.alive);
    state.order.sort((a, b) => b.speed - a.speed);
    state.orderIndex = state.order.findIndex((u) => u.id === lyra.id);
    state.selectedId = lyra.id;
    state.cursor = { x: raiders[0].x, y: raiders[0].y };
    state.hover = { x: raiders[0].x, y: raiders[0].y };
    state.floats.push({ x: raiders[0].x, y: raiders[0].y, text: '−6', colour: '#fca5a5', ttl: 1.2 });
    return;
  }

  if (shot === 'end') {
    // Victory: every Ash raider is down, the victory panel is up with the tally.
    state.round = 6;
    state.turnsTaken = 34;
    state.kills = 6;
    for (const u of state.units) {
      if (u.side === 'enemy') { u.hp = 0; u.alive = false; }
    }
    kael.hp = 11; lyra.hp = 16; sable.hp = 9; mira.hp = 14;
    state.log.length = 0;
    state.log.push(
      'Sable hit Ash Brute for 9. Clean shot — no cover.',
      'Ash Brute falls!',
      'Victory! Emberfall Crossing is safe.',
    );
    state.phase = PHASE_VICTORY;
    state.selectedId = kael.id;
    state.cursor = { x: kael.x, y: kael.y };
  }
}
