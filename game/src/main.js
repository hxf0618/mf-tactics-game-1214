// Emberfall Tactics — Bridge of Ash: move, preview, strike, survive the reply.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, CLASSES, startingUnits, reachableTiles, targetsFrom, damageForecast, attackRange, unitAt, inBoard } from './board.js';
import { resolveAttack, runEnemyTurn } from './ai.js';
import { drawGame, W, H, END_TURN_RECT } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed') || 11) >>> 0;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

function freshState() {
  return {
    units: startingUnits(), phase: 'player', round: 1, selectedId: null,
    moveTiles: [], targets: [], rangeTiles: [], forecast: null,
    cursor: { x: 1, y: 3 }, log: ['Cross the bridge. Break the ash garrison.'],
    floaters: [], message: 'Select a blue unit — blue tiles move, red rings strike.', messageTimer: 5,
  };
}
const state = freshState();
const selected = () => state.units.find((u) => u.id === state.selectedId);

function say(msg, seconds = 3.2) { state.message = msg; state.messageTimer = seconds; statusEl.textContent = msg; }

function refreshOverlays() {
  const u = selected();
  if (!u || state.phase !== 'player') { state.moveTiles = []; state.targets = []; state.rangeTiles = []; return; }
  state.moveTiles = u.moved ? [] : reachableTiles(u, state.units);
  state.targets = targetsFrom(u, state.units);
  const [lo, hi] = attackRange(u);
  state.rangeTiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - u.x) + Math.abs(y - u.y);
    if (d >= lo && d <= hi) state.rangeTiles.push({ x, y });
  }
  if (state.targets.length) setForecast(state.targets[0]);
}

function setForecast(defender) {
  const u = selected(); if (!u) return;
  const fc = damageForecast(u, defender, state.units);
  state.forecast = { attacker: u.name, defender: defender.name, ...fc };
}

function selectUnit(u) {
  state.selectedId = u ? u.id : null;
  if (u) state.cursor = { x: u.x, y: u.y };
  state.forecast = null;
  refreshOverlays();
  if (u) say(`${u.name} the ${CLASSES[u.cls].name}: ${u.moved ? 'choose a target, or click again to wait' : 'click a blue tile to move'}.`);
}

function checkBattleEnd() {
  if (!state.units.some((u) => u.side === 'enemy' && u.hp > 0)) { state.phase = 'won'; selectUnit(null); return true; }
  if (!state.units.some((u) => u.side === 'player' && u.hp > 0)) { state.phase = 'lost'; selectUnit(null); return true; }
  return false;
}

function finishUnit(u) {
  u.acted = true; u.moved = true;
  selectUnit(null);
  if (checkBattleEnd()) return;
  if (state.units.every((p) => p.side !== 'player' || p.hp <= 0 || p.acted)) endTurn();
  else say('Unit done. Select the next blue unit, or End Turn.');
}

function endTurn() {
  if (state.phase !== 'player') return;
  selectUnit(null);
  state.phase = 'enemy';
  say('Ash garrison moves…', 1.6);
  setTimeout(() => {
    runEnemyTurn(state, rand);
    if (checkBattleEnd()) return;
    state.round += 1;
    for (const u of state.units) { u.acted = false; u.moved = false; }
    state.phase = 'player';
    say(`Round ${state.round} — your move. Hills and forests keep you alive.`);
  }, params.get('shot') ? 0 : 650);
}

function clickTile(x, y) {
  if (state.phase !== 'player' || !inBoard(x, y)) return;
  state.cursor = { x, y };
  const clicked = unitAt(state.units, x, y);
  const u = selected();
  if (u && state.targets.some((t) => t.id === clicked?.id)) {
    resolveAttack(state, u, clicked, rand);
    finishUnit(u);
    return;
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) {
    if (u && u.id === clicked.id && u.moved) { finishUnit(u); return; } // click again = wait
    selectUnit(clicked);
    return;
  }
  if (u && !u.moved && state.moveTiles.some((t) => t.x === x && t.y === y)) {
    u.x = x; u.y = y; u.moved = true;
    refreshOverlays();
    if (!state.targets.length) finishUnit(u);
    else say(`${u.name} moved — strike a red-ringed target, or click ${u.name} to wait.`);
    return;
  }
  if (clicked && clicked.side === 'enemy') {
    say(`${clicked.name}: ${Math.max(0, clicked.hp)} HP. Move a unit into range to strike.`);
  }
}

function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPoint(e);
  if (p.x >= END_TURN_RECT.x && p.x <= END_TURN_RECT.x + END_TURN_RECT.w && p.y >= END_TURN_RECT.y && p.y <= END_TURN_RECT.y + END_TURN_RECT.h) {
    endTurn(); return;
  }
  clickTile(Math.floor((p.x - BOARD_X) / TILE), Math.floor((p.y - BOARD_Y) / TILE));
});
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPoint(e);
  const x = Math.floor((p.x - BOARD_X) / TILE), y = Math.floor((p.y - BOARD_Y) / TILE);
  if (!inBoard(x, y)) return;
  state.cursor = { x, y };
  const hovered = unitAt(state.units, x, y);
  if (hovered && state.targets.some((t) => t.id === hovered.id)) setForecast(hovered);
});

addEventListener('keydown', (e) => {
  const c = state.cursor;
  if (e.key === 'ArrowLeft') c.x = Math.max(0, c.x - 1);
  else if (e.key === 'ArrowRight') c.x = Math.min(COLS - 1, c.x + 1);
  else if (e.key === 'ArrowUp') c.y = Math.max(0, c.y - 1);
  else if (e.key === 'ArrowDown') c.y = Math.min(ROWS - 1, c.y + 1);
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); clickTile(c.x, c.y); }
  else if (e.key === 'Tab') {
    e.preventDefault();
    const ready = state.units.filter((u) => u.side === 'player' && u.hp > 0 && !u.acted);
    if (ready.length) { const next = ready[(ready.findIndex((u) => u.id === state.selectedId) + 1) % ready.length]; state.cursor = { x: next.x, y: next.y }; selectUnit(next); }
  }
  else if (e.key === 'e' || e.key === 'E') endTurn();
  else if (e.key === 'Escape') selectUnit(null);
  else if ((e.key === 'r' || e.key === 'R') && (state.phase === 'won' || state.phase === 'lost')) Object.assign(state, freshState());
});

// --- deterministic screenshot scenes (real battle state, posed mid-fight) ---
function place(name, x, y, hp, acted = false) {
  const u = state.units.find((v) => v.name === name && (hp === undefined || true));
  if (u) { u.x = x; u.y = y; if (hp !== undefined) u.hp = hp; u.acted = acted; }
  return u;
}
function applyShot(name) {
  if (name === 'cover' || name === 'play') {
    state.round = 4;
    place('Ser Brann', 6, 3, 24); place('Mira', 6, 4, 19, true);
    const archer = place('Talon', 8, 2, 19); // on the cinder hill: +1 range
    place('Vessa', 4, 2, 14); place('Odile', 3, 4, 20);
    place('Raider', 6, 2, 13); // first raider in archer range
    const raiders = state.units.filter((u) => u.name === 'Raider');
    raiders[1].x = 8; raiders[1].y = 5; raiders[1].hp = 22;
    place('Cinder Brute', 8, 4, 27); place('Hexer', 9, 1, 18);
    place('Ash Archer', 8, 0, 12); place('Keep Warden', 9, 6, 30);
    state.log = ['Talon takes the cinder hill — range 2–4!', 'Ser Brann holds the bridge east end.', 'Mira braces against the brute.', '— Round 4: your move. —'];
    selectUnit(archer);
    say('Talon on high ground: blue = move, red = strike range 2–4.', 99);
  } else if (name === 'battle') {
    state.round = 6;
    place('Ser Brann', 7, 3, 15, true); place('Mira', 7, 4, 11);
    place('Talon', 8, 2, 13, true);
    const mage = place('Vessa', 6, 3, 9);
    place('Odile', 5, 4, 17);
    const raiders = state.units.filter((u) => u.name === 'Raider');
    raiders[0].hp = 0; raiders[1].x = 8; raiders[1].y = 5; raiders[1].hp = 8;
    place('Cinder Brute', 8, 3, 18); place('Hexer', 9, 2, 7);
    place('Ash Archer', 8, 0, 0); place('Keep Warden', 8, 4, 22); // beside the brute: splash bait
    state.floaters = [
      { x: 8, y: 3, text: '-9', color: '#ffd94d', ttl: 1.2 },
      { x: 7, y: 4, text: 'MISS', color: '#cfe3ef', ttl: 1.2 },
    ];
    state.log = ['Vessa readies Emberburst — splash hits neighbours.', 'Hexer bolt misses Mira in the Emberwood.', 'Ser Brann Aegis shields Mira (-2).', 'Brute is bleeding: 18 HP left.'];
    selectUnit(mage);
    say('Emberburst will splash everyone beside the brute.', 99);
  } else if (name === 'end' || name === 'won') {
    state.round = 8; state.phase = 'won';
    place('Ser Brann', 8, 3, 13); place('Mira', 8, 4, 9); place('Talon', 8, 2, 13);
    place('Vessa', 7, 3, 6); place('Odile', 7, 4, 17);
    for (const u of state.units) if (u.side === 'enemy') u.hp = 0;
    state.log = ['Keep Warden falls — the garrison breaks!', 'Bridge of Ash secured in 8 rounds.', 'All five squad members standing.'];
    state.message = ''; state.cursor = null;
  }
}
applyShot(params.get('shot') || '');
if (!params.get('shot')) selectUnit(state.units[2]); // start with the archer's ranges visible

function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = W; canvas.height = H;
  canvas.style.width = `${W * scale}px`; canvas.style.height = `${H * scale}px`;
  canvas.style.left = `${(innerWidth - W * scale) / 2}px`;
  canvas.style.top = `${(innerHeight - H * scale) / 2}px`;
}
addEventListener('resize', fitCanvas); fitCanvas();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state.messageTimer > 0 && !params.get('shot')) {
    state.messageTimer -= dt; if (state.messageTimer <= 0) state.message = '';
  }
  for (const f of state.floaters) f.ttl -= dt * 0.25; // linger for readability
  state.floaters = state.floaters.filter((f) => f.ttl > 0);
  drawGame(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
