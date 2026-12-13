// Emberfall Tactics — boot and frame loop. One canvas, scaled to the window while the
// game itself always plays on its fixed 1280x720 logical field.
import { FIELD } from './config.js';
import { createBattle, tickFloats } from './battle.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const buttons = { endTurn: null };

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '1');

function seededRandom(seedValue) {
  let a = seedValue >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let state = createBattle(seededRandom(seed));
if (shot) stageShot(state, shot);

function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.round(FIELD.width * scale);
  canvas.height = Math.round(FIELD.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
}

function toLogical(clientX, clientY) {
  const scale = canvas.width / FIELD.width;
  return { x: clientX / scale, y: clientY / scale };
}

function restart() {
  state = createBattle(seededRandom(seed));
  if (shot) stageShot(state, shot);
}

attachInput(canvas, state, toLogical, restart, buttons);
window.addEventListener('resize', resize);
resize();

// Debug handle (read-only view of the live battle, for testing in the console).
window.__emberfall = { get state() { return state; } };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // Staged screenshot frames hold their floating text still; live play lets it rise.
  if (!shot) tickFloats(state, dt);
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  render(ctx, state, buttons);
  const selected = state.units.find((u) => u.id === state.selectedId);
  status.textContent = selected
    ? `${selected.name}, ${selected.className}, ${selected.hp} of ${selected.maxHp} HP, round ${state.round}`
    : `Round ${state.round}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
