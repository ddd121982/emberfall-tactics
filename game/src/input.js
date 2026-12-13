// Input: mouse clicks and keyboard, both driving the same actions. The canvas is scaled
// to the window, so main.js hands us a client-to-logical coordinate mapper.
import { BOARD, PANEL } from './config.js';
import {
  advanceTurn, attackPreview, currentUnit, healPreview, moveUnit,
  resolveAttack, resolveHeal, unitAt, waitUnit,
} from './battle.js';
import { isAlive } from './units.js';

function tileFromLogical(lx, ly) {
  const x = Math.floor((lx - BOARD.x) / BOARD.tile);
  const y = Math.floor((ly - BOARD.y) / BOARD.tile);
  if (x < 0 || x >= BOARD.cols || y < 0 || y >= BOARD.rows) return null;
  return { x, y };
}

/** What a click / Enter on tile (x, y) does. */
export function actOnTile(state, x, y) {
  if (state.phase !== 'play') return;
  const cur = currentUnit(state);
  if (!cur || cur.side !== 'player') return;
  const selected = state.units.find((u) => u.id === state.selectedId && isAlive(u)) ?? cur;
  const target = unitAt(state, x, y);

  // Attack an enemy in range, or heal an ally in range (Cleric).
  if (target && selected.id === cur.id) {
    if (target.side !== selected.side) {
      const preview = attackPreview(state, selected, target);
      if (preview && !selected.hasActed) {
        resolveAttack(state, selected, target);
        advanceTurn(state);
        return;
      }
    } else if (target !== selected && selected.heals > 0) {
      const preview = healPreview(state, selected, target);
      if (preview && preview.amount > 0 && !selected.hasActed) {
        resolveHeal(state, selected, target);
        advanceTurn(state);
        return;
      }
    }
  }

  // Move the acting unit to a reachable tile.
  if (selected.id === cur.id && !selected.hasMoved && !selected.hasActed) {
    if (moveUnit(state, selected, x, y)) {
      state.cursor = { x, y };
      return;
    }
  }

  // Otherwise select whatever unit stands there, or just move the cursor.
  if (target) {
    state.selectedId = target.id;
    state.cursor = { x, y };
  } else {
    state.cursor = { x, y };
  }
}

/** Cycle to the next living player unit that still has its turn. */
export function cycleUnit(state) {
  const mine = state.units.filter((u) => isAlive(u) && u.side === 'player' && !u.hasActed);
  if (mine.length === 0) return;
  const cur = currentUnit(state);
  const idx = mine.findIndex((u) => cur && u.id === cur.id);
  const next = mine[(idx + 1) % mine.length];
  state.selectedId = next.id;
  state.cursor = { x: next.x, y: next.y };
}

export function attachInput(canvas, state, toLogical, onRestart, buttons) {
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const p = toLogical(e.clientX - rect.left, e.clientY - rect.top);
    const tile = tileFromLogical(p.x, p.y);
    state.hover = tile;
    if (tile) state.cursor = tile;
  });

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const p = toLogical(e.clientX - rect.left, e.clientY - rect.top);
    const btn = buttons.endTurn;
    if (btn && p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h) {
      waitUnit(state);
      return;
    }
    const tile = tileFromLogical(p.x, p.y);
    if (tile) actOnTile(state, tile.x, tile.y);
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'r' || k === 'R') { onRestart(); return; }
    if (state.phase !== 'play') return;
    const cur = state.cursor;
    const moves = {
      ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
      W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
    };
    if (moves[k]) {
      e.preventDefault();
      const [dx, dy] = moves[k];
      state.cursor = {
        x: Math.max(0, Math.min(BOARD.cols - 1, cur.x + dx)),
        y: Math.max(0, Math.min(BOARD.rows - 1, cur.y + dy)),
      };
      return;
    }
    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      actOnTile(state, cur.x, cur.y);
      return;
    }
    if (k === 'Tab') {
      e.preventDefault();
      cycleUnit(state);
      return;
    }
    if (k === 'e' || k === 'E') {
      waitUnit(state);
      return;
    }
    if (k === 'Escape') {
      const c = currentUnit(state);
      state.selectedId = c?.id ?? null;
    }
  });
}
