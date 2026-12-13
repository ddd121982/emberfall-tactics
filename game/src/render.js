// The renderer: everything the player sees, drawn on one canvas. Board on the left,
// turn order, unit card, damage preview and log in the right panel, help along the
// bottom. Range overlays are translucent so the board always stays readable.
import { BOARD, FIELD, PALETTE, PANEL } from './config.js';
import { attackPreview, currentUnit, enemiesOf, healPreview, reachableTiles, unitAt } from './battle.js';
import { defenseAt, terrainAt, terrainKeyAt } from './map.js';
import { isAlive } from './units.js';

const TILE = BOARD.tile;

function tileXY(x, y) {
  return { px: BOARD.x + x * TILE, py: BOARD.y + y * TILE };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function terrainColour(key, x, y) {
  const plains = (x + y) % 2 === 0 ? PALETTE.plainsA : PALETTE.plainsB;
  if (key === 'F') return PALETTE.forest;
  if (key === 'H') return PALETTE.hill;
  if (key === '~') return PALETTE.water;
  if (key === 'E') return PALETTE.ember;
  return plains;
}

function drawTerrainGlyph(ctx, key, px, py) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  if (key === 'F') {
    ctx.fillStyle = '#2f7a44';
    for (const [ox, oy, s] of [[-12, 4, 11], [10, 6, 9], [0, -10, 12]]) {
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - s);
      ctx.lineTo(cx + ox - s, cy + oy + s);
      ctx.lineTo(cx + ox + s, cy + oy + s);
      ctx.closePath();
      ctx.fill();
    }
  } else if (key === 'H') {
    ctx.fillStyle = '#8a6d3f';
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy + 12);
    ctx.lineTo(cx, cy - 14);
    ctx.lineTo(cx + 18, cy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d9c49a';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 6);
    ctx.lineTo(cx, cy - 14);
    ctx.lineTo(cx + 6, cy - 6);
    ctx.closePath();
    ctx.fill();
  } else if (key === '~') {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.7)';
    ctx.lineWidth = 2;
    for (const oy of [-8, 2, 12]) {
      ctx.beginPath();
      ctx.moveTo(px + 12, cy + oy);
      ctx.quadraticCurveTo(px + 24, cy + oy - 5, px + 36, cy + oy);
      ctx.quadraticCurveTo(px + 48, cy + oy + 5, px + 50, cy + oy);
      ctx.stroke();
    }
  } else if (key === 'E') {
    ctx.fillStyle = '#fb923c';
    for (const [ox, oy] of [[-10, -6], [8, 4], [0, 12], [12, -10]]) {
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawUnitToken(ctx, unit, px, py, selected) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  const r = 20;
  ctx.save();
  if (unit.side === 'player') {
    ctx.fillStyle = unit.colour;
    ctx.strokeStyle = selected ? '#fde68a' : '#e0f2fe';
    ctx.lineWidth = selected ? 3.5 : 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Enemies are diamonds — a different silhouette from the Emberguard's circles.
    ctx.fillStyle = unit.colour;
    ctx.strokeStyle = selected ? '#fde68a' : '#fecaca';
    ctx.lineWidth = selected ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r - 2);
    ctx.lineTo(cx + r + 2, cy);
    ctx.lineTo(cx, cy + r + 2);
    ctx.lineTo(cx - r - 2, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 17px ' + 'system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit.glyph, cx, cy + 1);
  ctx.restore();
  // HP bar
  const bw = 40;
  const bx = cx - bw / 2;
  const by = py + 4;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
  ctx.fillRect(bx, by, bw, 5);
  ctx.fillStyle = unit.hp / unit.maxHp > 0.5 ? '#4ade80' : unit.hp / unit.maxHp > 0.25 ? '#facc15' : '#ef4444';
  ctx.fillRect(bx, by, bw * (unit.hp / unit.maxHp), 5);
  // Name tag: short on purpose — neighbouring tiles are only 62 px apart, so a
  // long "Ash Raider 14/14" would run into the next unit's tag.
  const tag = unit.side === 'player' ? unit.name : unit.className.replace('Ash ', '').replace('Cinder ', '');
  ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
  ctx.font = '9px system-ui, sans-serif';
  const label = `${tag} ${unit.hp}/${unit.maxHp}`;
  const w = ctx.measureText(label).width + 8;
  ctx.fillRect(cx - w / 2, py + TILE - 13, w, 12);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(label, cx, py + TILE - 7);
}

function drawBoard(ctx, state) {
  const selected = state.units.find((u) => u.id === state.selectedId && isAlive(u)) ?? null;
  const cur = currentUnit(state);
  const acting = selected && cur && selected.id === cur.id && selected.side === 'player' && state.phase === 'play';

  // Tiles
  for (let y = 0; y < BOARD.rows; y++) {
    for (let x = 0; x < BOARD.cols; x++) {
      const { px, py } = tileXY(x, y);
      ctx.fillStyle = terrainColour(terrainKeyAt(x, y), x, y);
      ctx.fillRect(px, py, TILE, TILE);
      drawTerrainGlyph(ctx, terrainKeyAt(x, y), px, py);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }

  // Move + attack overlays for the acting unit (translucent, board stays readable).
  if (acting) {
    const reach = reachableTiles(state, selected);
    for (const key of reach.keys()) {
      const [x, y] = key.split(',').map(Number);
      const { px, py } = tileXY(x, y);
      ctx.fillStyle = PALETTE.move;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
    for (const foe of enemiesOf(state, selected)) {
      const dist = Math.abs(foe.x - selected.x) + Math.abs(foe.y - selected.y);
      if (dist <= selected.range) {
        const { px, py } = tileXY(foe.x, foe.y);
        ctx.fillStyle = PALETTE.attack;
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = PALETTE.attackEdge;
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      }
    }
    // Heal targets for the Cleric.
    if (selected.heals > 0) {
      for (const ally of state.units.filter((u) => isAlive(u) && u.side === 'player' && u !== selected)) {
        const dist = Math.abs(ally.x - selected.x) + Math.abs(ally.y - selected.y);
        if (dist <= selected.range && ally.hp < ally.maxHp) {
          const { px, py } = tileXY(ally.x, ally.y);
          ctx.fillStyle = PALETTE.heal;
          ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
        }
      }
    }
    // Damage preview line to the hovered enemy.
    const hoverUnit = state.hover ? unitAt(state, state.hover.x, state.hover.y) : null;
    if (hoverUnit && hoverUnit.side !== selected.side) {
      const preview = attackPreview(state, selected, hoverUnit);
      if (preview) {
        const a = tileXY(selected.x, selected.y);
        const b = tileXY(hoverUnit.x, hoverUnit.y);
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(a.px + TILE / 2, a.py + TILE / 2);
        ctx.lineTo(b.px + TILE / 2, b.py + TILE / 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  // Cursor, drawn before the units so a name tag never ends up underneath its outline.
  const { px, py } = tileXY(state.cursor.x, state.cursor.y);
  ctx.strokeStyle = PALETTE.cursor;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);

  // Units
  for (const u of state.units) {
    if (!isAlive(u)) continue;
    const { px: ux, py: uy } = tileXY(u.x, u.y);
    drawUnitToken(ctx, u, ux, uy, selected?.id === u.id);
  }

  // Floating combat text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floats) {
    const { px: fx, py: fy } = tileXY(f.x, f.y);
    const lift = (1 - f.ttl / 1.4) * 22;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.globalAlpha = Math.min(1, f.ttl / 0.5);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, fx + TILE / 2, fy + TILE / 2 - 14 - lift);
    ctx.globalAlpha = 1;
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = PALETTE.topbar;
  ctx.fillRect(0, 0, FIELD.width, 52);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('🔥 Emberfall Tactics', 24, 27);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Emberfall Crossing — defeat every Ash raider', 300, 27);
  const foes = state.units.filter((u) => isAlive(u) && u.side === 'enemy').length;
  const friends = state.units.filter((u) => isAlive(u) && u.side === 'player').length;
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`Round ${state.round}    Emberguard ${friends} · Ash Horde ${foes}`, FIELD.width - 24, 27);
}

function drawTurnOrder(ctx, state) {
  const x = PANEL.x;
  let y = PANEL.y;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, PANEL.width, 176, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Turn order', x + 16, y + 20);
  const cur = currentUnit(state);
  const alive = state.order.filter(isAlive);
  // Two columns so all ten units fit: column 0 holds the first half of the order.
  const perCol = Math.ceil(alive.length / 2);
  const colW = (PANEL.width - 24) / 2;
  ctx.font = '12px system-ui, sans-serif';
  alive.forEach((u, i) => {
    const col = Math.floor(i / perCol);
    const row = i % perCol;
    const rowY = y + 44 + row * 24;
    const rx = x + 12 + col * colW;
    const isCur = cur && u.id === cur.id;
    const done = u.hasActed;
    ctx.globalAlpha = done && !isCur ? 0.45 : 1;
    ctx.fillStyle = isCur ? '#334155' : '#252f3d';
    roundRect(ctx, rx, rowY - 10, colW - 8, 21, 6);
    ctx.fill();
    ctx.fillStyle = u.colour;
    ctx.beginPath();
    ctx.arc(rx + 13, rowY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(u.glyph, rx + 13, rowY + 0.5);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const name = u.name === u.className ? u.name : `${u.name} · ${u.className}`;
    ctx.fillText(name, rx + 26, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`${u.hp}/${u.maxHp}${isCur ? ' ▶' : ''}`, rx + colW - 16, rowY);
    ctx.globalAlpha = 1;
  });
  return y + 176;
}

function drawUnitCard(ctx, state, top) {
  const x = PANEL.x;
  const y = top + 12;
  const h = 132;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, PANEL.width, h, 10);
  ctx.fill();
  const selected = state.units.find((u) => u.id === state.selectedId && isAlive(u)) ?? null;
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Selected unit', x + 16, y + 20);
  if (!selected) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Click a unit, or press Tab to cycle your units.', x + 16, y + 56);
    return { y, h, endTurn: null };
  }
  const t = terrainAt(selected.x, selected.y);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${selected.name} — ${selected.className}  (${selected.side === 'player' ? 'Emberguard' : 'Ash Horde'})`, x + 16, y + 46);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(
    `HP ${selected.hp}/${selected.maxHp}   Move ${selected.move}   Range ${selected.range}   ` +
    (selected.heals > 0 ? `Heal ${selected.heals}` : `Damage ${selected.damage}`),
    x + 16, y + 68,
  );
  ctx.fillText(
    `Standing on ${t.name}${defenseAt(selected.x, selected.y) > 0 ? ` — cover −${defenseAt(selected.x, selected.y)} damage taken` : ''}` +
    (terrainKeyAt(selected.x, selected.y) === 'E' ? ' — scorched at round end!' : ''),
    x + 16, y + 90,
  );
  // Damage / heal preview against the hovered tile.
  const hoverUnit = state.hover ? unitAt(state, state.hover.x, state.hover.y) : null;
  const cur = currentUnit(state);
  if (hoverUnit && cur && selected.id === cur.id && selected.side === 'player' && state.phase === 'play') {
    if (hoverUnit.side !== selected.side) {
      const preview = attackPreview(state, selected, hoverUnit);
      if (preview) {
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText(`⚔ ${selected.name} → ${hoverUnit.name}: ${preview.damage} damage · ${preview.hitChance}% hit`, x + 16, y + 112);
      }
    } else if (selected.heals > 0 && hoverUnit !== selected) {
      const preview = healPreview(state, selected, hoverUnit);
      if (preview && preview.amount > 0) {
        ctx.fillStyle = '#86efac';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText(`✚ ${selected.name} → ${hoverUnit.name}: restore ${preview.amount} HP`, x + 16, y + 112);
      }
    }
  }
  return { y, h, endTurn: null };
}

function drawLog(ctx, state, top) {
  const x = PANEL.x;
  const y = top + 12;
  const h = 150;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, PANEL.width, h, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Battle log', x + 16, y + 20);
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.log;
  let ly = y + 44;
  for (const line of state.log.slice(-5)) {
    ctx.fillText(line.length > 62 ? line.slice(0, 59) + '…' : line, x + 16, ly);
    ly += 19;
  }
  return y + h;
}

function drawButtons(ctx, state, top) {
  const x = PANEL.x;
  const y = top + 12;
  const h = 44;
  const cur = currentUnit(state);
  const canEnd = state.phase === 'play' && cur && cur.side === 'player';
  ctx.fillStyle = canEnd ? '#b45309' : '#334155';
  roundRect(ctx, x, y, PANEL.width, h, 8);
  ctx.fill();
  ctx.fillStyle = '#fff7ed';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = canEnd
    ? `End turn — ${cur.name}  (E)`
    : state.phase === 'play' ? 'Enemy turn…' : 'Battle over — press R to play again';
  ctx.fillText(label, x + PANEL.width / 2, y + h / 2 + 1);
  return { x, y, w: PANEL.width, h };
}

function drawHelpBar(ctx) {
  ctx.fillStyle = PALETTE.topbar;
  ctx.fillRect(0, 636, FIELD.width, 84);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Mouse: click a unit to select · click a blue tile to move · click a red enemy to attack · green ally to heal (Cleric)', 24, 656);
  ctx.fillText('Keys: Arrow keys / WASD move cursor · Enter select & confirm · Tab next unit · E end turn · R restart', 24, 680);
  ctx.fillText('Forest −1 dmg & −10% hit · Hill −2 dmg & −15% hit · River blocks movement · Ember field scorches 2 HP at round end', 24, 704);
}

function drawEndOverlay(ctx, state) {
  const win = state.phase === 'victory';
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const w = 560;
  const h = 230;
  // Centred over the board (not the whole window) so the card never slices
  // through the side panel's text.
  const x = BOARD.x + (BOARD.cols * TILE - w) / 2;
  const y = (FIELD.height - h) / 2;
  const cx = x + w / 2;
  ctx.fillStyle = '#1d2632';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = win ? '#f59e0b' : '#64748b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = win ? '#fbbf24' : '#cbd5e1';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(win ? '🏆 Victory!' : 'Defeat', cx, y + 56);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(
    win ? 'Every Ash raider has fallen. Emberfall Crossing is safe.' : 'The Emberguard has fallen. The horde takes the crossing.',
    cx, y + 104,
  );
  const survivors = state.units.filter((u) => isAlive(u) && u.side === 'player').length;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(
    win
      ? `Finished in ${state.round} round${state.round > 1 ? 's' : ''} · ${survivors} of 4 Emberguard still standing · ${state.kills} foes felled`
      : 'Press R to try again — the crossing is worth one more stand.',
    cx, y + 140,
  );
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('Press R to play again', cx, y + 184);
}

/** Draw one frame of the whole game. */
export function render(ctx, state, buttons) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawTopBar(ctx, state);
  drawBoard(ctx, state);
  const orderBottom = drawTurnOrder(ctx, state);
  const card = drawUnitCard(ctx, state, orderBottom);
  const logBottom = drawLog(ctx, state, card.y + card.h);
  const btn = drawButtons(ctx, state, logBottom);
  buttons.endTurn = btn;
  drawHelpBar(ctx);
  if (state.phase !== 'play') drawEndOverlay(ctx, state);
}
