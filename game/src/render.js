// Canvas rendering: ash battlefield, distinct unit silhouettes, ranges and panels.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, MAP, TERRAIN, CLASSES, terrainAt, attackRange } from './board.js';

export const W = 1280, H = 720, PANEL_X = 928;
export const END_TURN_RECT = { x: PANEL_X + 18, y: 640, w: 316, h: 52 };
export const tileCenter = (x, y) => ({ x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 });

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function panel(ctx, x, y, w, h, fill = 'rgba(16,24,36,0.88)') {
  rr(ctx, x, y, w, h, 13); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,110,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, s, x, y, size = 16, color = '#f5ecdc', bold = false, align = 'left') {
  ctx.font = `${bold ? '700 ' : ''}${size}px system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function drawTerrainTile(ctx, x, y, t) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const ground = TERRAIN[MAP[y][x]];
  ctx.fillStyle = (x + y) % 2 ? ground.color : ground.dark;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.save(); ctx.beginPath(); ctx.rect(px, py, TILE, TILE); ctx.clip();
  const ch = MAP[y][x];
  if (ch === 'F') { // emberwood pines
    for (const [ox, oy, s] of [[20, 46, 1], [48, 38, 1.25], [34, 60, 0.85]]) {
      ctx.fillStyle = '#5a3d26'; ctx.fillRect(px + ox - 3, py + oy, 6, 14);
      ctx.fillStyle = '#2c5236';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(px + ox, py + oy - 34 * s + i * 11);
        ctx.lineTo(px + ox - 15 * s + i * 3, py + oy - 8 * s + i * 11);
        ctx.lineTo(px + ox + 15 * s - i * 3, py + oy - 8 * s + i * 11); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,150,70,0.85)';
      ctx.beginPath(); ctx.arc(px + ox + 6, py + oy - 16, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ch === 'H') { // cinder hill
    ctx.fillStyle = 'rgba(90,66,40,0.55)';
    ctx.beginPath(); ctx.moveTo(px + 8, py + 62); ctx.lineTo(px + 38, py + 18); ctx.lineTo(px + 68, py + 62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9c49a';
    ctx.beginPath(); ctx.moveTo(px + 30, py + 30); ctx.lineTo(px + 38, py + 18); ctx.lineTo(px + 46, py + 30); ctx.lineTo(px + 38, py + 36); ctx.closePath(); ctx.fill();
  } else if (ch === '~') { // meltwater
    ctx.strokeStyle = 'rgba(190,235,255,0.55)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 38 + Math.sin(t * 2 + x + i * 2) * 7, py + 20 + i * 19, 22, 5, 0, 0.2, Math.PI - 0.2); ctx.stroke();
    }
  } else if (ch === '=') { // bridge planks
    ctx.fillStyle = '#7d5c3a';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 6 + i * 18, TILE - 6, 12);
    ctx.strokeStyle = '#5f452a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px + 4, py); ctx.lineTo(px + 4, py + TILE); ctx.moveTo(px + TILE - 4, py); ctx.lineTo(px + TILE - 4, py + TILE); ctx.stroke();
  } else if (ch === 'K') { // keep stones + banner
    ctx.fillStyle = '#98a0ae'; ctx.fillRect(px + 16, py + 26, 44, 40);
    ctx.fillStyle = '#7d8494';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 16 + i * 12, py + 16, 9, 12);
    ctx.fillStyle = '#3a4356'; rr(ctx, px + 31, py + 44, 14, 22, 6); ctx.fill();
    ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px + 38, py + 16); ctx.lineTo(px + 38, py + 2); ctx.stroke();
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(px + 38, py + 2); ctx.lineTo(px + 56, py + 7); ctx.lineTo(px + 38, py + 13); ctx.closePath(); ctx.fill();
  } else { // ash plain speckles
    ctx.fillStyle = 'rgba(60,48,32,0.35)';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + ((x * 31 + i * 17) % 64) + 5, py + ((y * 23 + i * 13) % 64) + 5, 5, 3);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,16,10,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

export function drawUnitFigure(ctx, unit, cx, cy, scale = 1) {
  const player = unit.side === 'player';
  const armor = player ? '#3d6fb4' : '#a03d31';
  const trim = player ? '#ffd94d' : '#ffb84d';
  const skin = '#e8b88a';
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 26, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  // legs + body
  ctx.strokeStyle = '#2c3444'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(-9, 25); ctx.moveTo(5, 8); ctx.lineTo(11, 25); ctx.stroke();
  ctx.fillStyle = armor;
  ctx.beginPath(); ctx.moveTo(-13, 12); ctx.quadraticCurveTo(-15, -12, 0, -15);
  ctx.quadraticCurveTo(15, -12, 13, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = trim; ctx.fillRect(-13, 6, 26, 4);
  // head
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, -22, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = armor; ctx.lineWidth = 6; // arms
  ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(-19, 5); ctx.moveTo(11, -8); ctx.lineTo(19, -2); ctx.stroke();
  // class silhouette gear
  ctx.lineCap = 'round';
  if (unit.cls === 'knight') {
    ctx.fillStyle = '#c7d2de'; ctx.beginPath(); ctx.moveTo(-24, -12); ctx.lineTo(-10, -12); ctx.lineTo(-11, 8); ctx.lineTo(-17, 16); ctx.lineTo(-23, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = trim; ctx.fillRect(-19, -9, 4, 16);
    ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(19, -2); ctx.lineTo(30, -22); ctx.stroke();
    ctx.fillStyle = armor; ctx.beginPath(); ctx.arc(0, -25, 10, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = trim; ctx.fillRect(-2, -38, 4, 9);
  } else if (unit.cls === 'spear' || unit.cls === 'raider') {
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(18, 16); ctx.lineTo(26, -34); ctx.stroke();
    ctx.fillStyle = '#dfe7ee'; ctx.beginPath(); ctx.moveTo(26, -44); ctx.lineTo(21, -32); ctx.lineTo(31, -32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = armor; ctx.beginPath(); ctx.arc(0, -25, 10, Math.PI, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'archer') {
    ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(20, -8, 21, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#f5ecdc'; ctx.lineWidth = 1.6;
    const bx = 20 + Math.cos(1.25) * 21, by = Math.sin(1.25) * 21;
    ctx.beginPath(); ctx.moveTo(bx, -8 - by); ctx.lineTo(bx, -8 + by); ctx.stroke();
    ctx.fillStyle = '#3f6b4a'; ctx.beginPath(); ctx.moveTo(-11, -26); ctx.lineTo(0, -40); ctx.lineTo(11, -26); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(19, 18); ctx.lineTo(24, -30); ctx.stroke();
    const orb = ctx.createRadialGradient(24, -36, 2, 24, -36, 13);
    orb.addColorStop(0, '#fff3c4'); orb.addColorStop(0.5, '#ff9a3d'); orb.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(24, -36, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = player ? '#5d4fb0' : '#4a2c50';
    ctx.beginPath(); ctx.moveTo(-15, -27); ctx.lineTo(2, -48); ctx.lineTo(13, -27); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -27, 16, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'healer') {
    ctx.fillStyle = '#f5f2e8'; rr(ctx, 12, -16, 17, 17, 4); ctx.fill();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(18.5, -13, 4, 11); ctx.fillRect(15, -9.5, 11, 4);
    ctx.fillStyle = '#e8e2d2'; ctx.beginPath(); ctx.arc(0, -25, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  } else if (unit.cls === 'brute') {
    ctx.fillStyle = '#5c4a3a'; ctx.beginPath(); ctx.ellipse(0, -2, 19, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(31, -26); ctx.stroke();
    ctx.fillStyle = '#8a8f96'; ctx.beginPath(); ctx.arc(33, -29, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2c20'; ctx.beginPath(); ctx.arc(0, -26, 11, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(-4, -22, 2, 0, Math.PI * 2); ctx.arc(4, -22, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, state, unit, t) {
  const { x: cx, y: cy } = tileCenter(unit.x, unit.y);
  const selected = state.selectedId === unit.id;
  if (selected) {
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(cx, cy + 27, 30 + Math.sin(t * 5) * 3, 10, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = unit.acted && unit.side === 'player' ? 0.55 : 1;
  drawUnitFigure(ctx, unit, cx, cy + 2, unit.cls === 'brute' ? 1.18 : 1);
  ctx.globalAlpha = 1;
  // side banner + HP bar (banner clamped so the top row stays on the board)
  const bannerY = Math.max(cy - 44, BOARD_Y + 3);
  ctx.fillStyle = unit.side === 'player' ? '#3d6fb4' : '#c0392b';
  rr(ctx, cx - 26, bannerY, 52, 13, 6); ctx.fill();
  text(ctx, CLASSES[unit.cls].name.split(' ').pop().toUpperCase(), cx, bannerY + 7, 9.5, '#ffffff', true, 'center');
  rr(ctx, cx - 27, cy + 31, 54, 8, 4); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  rr(ctx, cx - 26, cy + 32, 52 * frac, 6, 3);
  ctx.fillStyle = frac > 0.5 ? '#58c97e' : frac > 0.25 ? '#ffb84d' : '#e8452c'; ctx.fill();
  text(ctx, `${Math.max(0, unit.hp)}`, cx + 33, cy + 35, 12, '#ffffff', true);
}

function drawHeader(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 92);
  grad.addColorStop(0, '#2a2438'); grad.addColorStop(1, '#4a3040');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, PANEL_X, 92);
  // ember particles in the sky strip
  ctx.fillStyle = 'rgba(255,170,90,0.8)';
  for (let i = 0; i < 26; i++) ctx.fillRect((i * 173) % PANEL_X, 12 + (i * 29) % 66, 3, 3);
  text(ctx, 'EMBERFALL TACTICS', 20, 30, 27, '#ffe9bd', true);
  const phaseLabel = { player: 'YOUR TURN', enemy: 'ENEMY TURN', won: 'VICTORY', lost: 'DEFEAT' }[state.phase];
  text(ctx, `Bridge of Ash · Round ${state.round} · ${phaseLabel} — defeat the ash garrison`, 20, 60, 15, '#e8cdb0');
  // turn-order strip: fastest first, acted units dimmed
  const order = [...state.units].filter((u) => u.hp > 0).sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed);
  text(ctx, 'TURN ORDER →', 560, 24, 12, '#ffd9a0', true);
  order.slice(0, 11).forEach((u, i) => {
    const x = 560 + i * 33, y = 52;
    ctx.globalAlpha = u.acted ? 0.35 : 1;
    rr(ctx, x - 15, y - 17, 30, 34, 7);
    ctx.fillStyle = u.side === 'player' ? 'rgba(61,111,180,0.9)' : 'rgba(160,61,49,0.9)'; ctx.fill();
    if (state.selectedId === u.id) { ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.5; ctx.stroke(); }
    drawUnitFigure(ctx, u, x, y + 4, 0.42);
    ctx.globalAlpha = 1;
  });
}

function drawSidePanel(ctx, state) {
  ctx.fillStyle = '#101826'; ctx.fillRect(PANEL_X, 0, W - PANEL_X, H);
  ctx.fillStyle = 'rgba(255,190,110,0.5)'; ctx.fillRect(PANEL_X, 0, 3, H);
  const alive = (side) => state.units.filter((u) => u.side === side && u.hp > 0).length;
  text(ctx, `⚔ Your squad ${alive('player')}/5`, PANEL_X + 20, 32, 18, '#a8c8ff', true);
  text(ctx, `Ash garrison ${alive('enemy')}/6`, PANEL_X + 332, 32, 18, '#ff9a8a', true, 'right');
  const sel = state.units.find((u) => u.id === state.selectedId);
  panel(ctx, PANEL_X + 16, 52, 320, 150);
  if (sel) {
    drawUnitFigure(ctx, sel, PANEL_X + 62, 118, 1.25);
    text(ctx, sel.name, PANEL_X + 112, 78, 21, '#ffffff', true);
    text(ctx, `${CLASSES[sel.cls].name} · ${terrainAt(sel.x, sel.y).name}`, PANEL_X + 112, 102, 14, '#ffd9a0');
    text(ctx, `HP ${Math.max(0, sel.hp)}/${sel.maxHp}   ATK ${CLASSES[sel.cls].atk}   DEF ${CLASSES[sel.cls].def}`, PANEL_X + 112, 126, 15, '#dff0ff', true);
    const [lo, hi] = attackRange(sel);
    text(ctx, `Move ${CLASSES[sel.cls].move} · Range ${lo}–${hi} · Speed ${CLASSES[sel.cls].speed}`, PANEL_X + 112, 148, 14, '#cfe3ef');
    text(ctx, CLASSES[sel.cls].ability, PANEL_X + 176, 182, 13, '#ffe1a8', false, 'center');
  } else {
    text(ctx, 'Select a blue unit to move and attack.', PANEL_X + 176, 112, 16, '#cfe3ef', false, 'center');
    text(ctx, 'Blue tiles = move · red rings = targets', PANEL_X + 176, 140, 14, '#a8c8d8', false, 'center');
  }
  // damage forecast
  panel(ctx, PANEL_X + 16, 214, 320, 104, 'rgba(52,34,24,0.9)');
  text(ctx, '⚔ DAMAGE FORECAST', PANEL_X + 32, 236, 15, '#ffd9a0', true);
  if (state.forecast) {
    const f = state.forecast;
    text(ctx, f.heal ? `${f.attacker} mends ${f.defender}` : `${f.attacker} → ${f.defender}`,
      PANEL_X + 32, 260, 16.5, '#ffffff', true);
    text(ctx, f.heal ? `+${f.heal} HP restored` : `${f.damage} damage · ${f.hit}% hit chance`,
      PANEL_X + 32, 282, 15.5, '#ffd94d', true);
    text(ctx, f.notes.length ? f.notes.join(' · ') : 'no terrain modifiers', PANEL_X + 32, 302, 13, '#e8cdb0');
  } else {
    text(ctx, 'Hover or select a target in range to preview', PANEL_X + 32, 264, 14.5, '#e8cdb0');
    text(ctx, 'damage, hit chance and terrain effects.', PANEL_X + 32, 288, 14.5, '#e8cdb0');
  }
  // terrain legend
  text(ctx, 'TERRAIN', PANEL_X + 20, 340, 13, '#ffd9a0', true);
  [['F', 'Emberwood +1def 20% evade'], ['H', 'Hill +1def, archer +range'], ['K', 'Keep +2def 15% evade'], ['~', 'River impassable — use bridge']]
    .forEach(([ch, label], i) => {
      const y = 366 + i * 26;
      ctx.fillStyle = TERRAIN[ch].color; rr(ctx, PANEL_X + 20, y - 10, 22, 20, 5); ctx.fill();
      text(ctx, label, PANEL_X + 52, y, 14, '#dff0ff');
    });
  // battle log
  text(ctx, 'BATTLE LOG', PANEL_X + 20, 480, 13, '#ffd9a0', true);
  panel(ctx, PANEL_X + 16, 494, 320, 132);
  state.log.slice(0, 5).forEach((line, i) => {
    text(ctx, line.length > 44 ? line.slice(0, 44) + '…' : line, PANEL_X + 30, 516 + i * 23, 13.5, i === 0 ? '#ffffff' : '#b8cddd');
  });
  const r = END_TURN_RECT;
  rr(ctx, r.x, r.y, r.w, r.h, 13);
  ctx.fillStyle = state.phase === 'player' ? '#c96a2e' : '#4a4a52'; ctx.fill();
  ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 2; ctx.stroke();
  const buttonLabel = { player: 'END TURN  (E)', enemy: 'ENEMY MOVING…', won: '🏆 BRIDGE SECURED', lost: '💀 SQUAD FALLEN' }[state.phase];
  text(ctx, buttonLabel, r.x + r.w / 2, r.y + 26, 20, '#ffffff', true, 'center');
}

export function drawGame(ctx, state, t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#1c1626'; ctx.fillRect(0, 0, PANEL_X, H);
  drawHeader(ctx, state);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, x, y, t);
  // movement overlay
  for (const tile of state.moveTiles) {
    const px = BOARD_X + tile.x * TILE, py = BOARD_Y + tile.y * TILE;
    ctx.fillStyle = 'rgba(64,224,208,0.42)'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(160,255,240,0.9)'; ctx.lineWidth = 2.5; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
  }
  // attack-range overlay: every tile the selected unit could strike from here
  for (const tile of state.rangeTiles) {
    const { x: cx, y: cy } = tileCenter(tile.x, tile.y);
    ctx.strokeStyle = 'rgba(255,90,70,0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.stroke();
  }
  // cursor
  if (state.cursor) {
    const px = BOARD_X + state.cursor.x * TILE, py = BOARD_Y + state.cursor.y * TILE;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  for (const u of state.units) if (u.hp > 0) drawUnitOnBoard(ctx, state, u, t);
  // target rings on legal targets
  for (const u of state.targets) {
    const { x: cx, y: cy } = tileCenter(u.x, u.y);
    ctx.strokeStyle = u.side === 'enemy' ? '#ff5040' : '#58c97e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, 33 + Math.sin(t * 6) * 3, 0, Math.PI * 2); ctx.stroke();
    text(ctx, u.side === 'enemy' ? '⚔' : '✚', cx + 30, cy - 30, 20, u.side === 'enemy' ? '#ff5040' : '#58c97e', true, 'center');
  }
  for (const f of state.floaters) {
    const { x: cx, y: cy } = tileCenter(f.x, f.y);
    text(ctx, f.text, cx, cy - 58 - (1.4 - f.ttl) * 22, 21, f.color, true, 'center');
  }
  if (state.message) {
    panel(ctx, 214, 656, 500, 44);
    text(ctx, state.message, 464, 678, 17, '#fff7e6', true, 'center');
  }
  if (state.phase === 'won' || state.phase === 'lost') {
    ctx.fillStyle = 'rgba(10,12,20,0.72)'; ctx.fillRect(0, 92, PANEL_X, H - 92);
    panel(ctx, 194, 196, 540, 330, 'rgba(22,28,42,0.97)');
    text(ctx, state.phase === 'won' ? '🏆 VICTORY — THE BRIDGE IS YOURS' : '💀 THE SQUAD HAS FALLEN', 464, 248, 26, state.phase === 'won' ? '#ffd94d' : '#ff8a7a', true, 'center');
    const survivors = state.units.filter((u) => u.side === 'player' && u.hp > 0);
    text(ctx, `Finished in ${state.round} rounds · ${survivors.length}/5 squad members standing`, 464, 290, 17, '#ffffff', false, 'center');
    survivors.forEach((u, i) => {
      drawUnitFigure(ctx, u, 304 + i * 82, 366, 1.1);
      text(ctx, u.name, 304 + i * 82, 412, 13, '#dff0ff', true, 'center');
      text(ctx, `${u.hp} HP`, 304 + i * 82, 432, 12, '#a8c8d8', false, 'center');
    });
    text(ctx, 'Positioning, hills and the bridge decided it.', 464, 470, 15, '#e8cdb0', false, 'center');
    text(ctx, 'Press R to fight the Bridge of Ash again', 464, 500, 16, '#ffd94d', true, 'center');
  }
  drawSidePanel(ctx, state);
}
