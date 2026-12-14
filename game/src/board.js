// Board, terrain, unit classes and the combat maths both sides share.
export const COLS = 10, ROWS = 8, TILE = 76, BOARD_X = 18, BOARD_Y = 100;

export const TERRAIN = {
  '.': { name: 'Ash Plain', moveCost: 1, def: 0, evade: 0, color: '#8a7a5c', dark: '#77684e' },
  'F': { name: 'Emberwood', moveCost: 2, def: 1, evade: 20, color: '#3f6b4a', dark: '#33573c' },
  'H': { name: 'Cinder Hill', moveCost: 2, def: 1, evade: 10, color: '#a8895a', dark: '#8f724a', high: true },
  '~': { name: 'Meltwater River', moveCost: 99, def: 0, evade: 0, color: '#2e6f8e', dark: '#265c76' },
  '=': { name: 'Bridge of Ash', moveCost: 1, def: 0, evade: 0, color: '#9c7a52', dark: '#826444' },
  'K': { name: 'Old Keep', moveCost: 2, def: 2, evade: 15, color: '#7d8494', dark: '#666e7e' },
};

// One map that ends: cross the river, break the ash garrison, hold the keep.
export const MAP = [
  '..F..~~.FK',
  '.H...~~..F',
  '..F..==.H.',
  '.....==...',
  '.F...~~.F.',
  '...H.~~...',
  '..F..~~H.F',
  '.H...~~..K',
];

export const CLASSES = {
  knight: { name: 'Knight', hp: 30, atk: 11, def: 5, move: 4, range: [1, 1], speed: 5, ability: 'Aegis: adjacent allies take -2 damage' },
  spear: { name: 'Spearman', hp: 24, atk: 10, def: 3, move: 5, range: [1, 1], speed: 7, ability: 'Brace: counters melee attackers' },
  archer: { name: 'Archer', hp: 19, atk: 10, def: 2, move: 4, range: [2, 3], speed: 8, ability: 'High ground: +1 range and +2 damage on hills' },
  mage: { name: 'Pyromancer', hp: 17, atk: 13, def: 1, move: 4, range: [1, 2], speed: 6, ability: 'Emberburst: splashes enemies beside the target' },
  healer: { name: 'Field Medic', hp: 20, atk: 6, def: 2, move: 5, range: [1, 2], speed: 9, ability: 'Mend: heals an ally for 10 instead of attacking' },
  raider: { name: 'Ash Raider', hp: 22, atk: 10, def: 3, move: 5, range: [1, 1], speed: 7, ability: 'Fast melee raider' },
  brute: { name: 'Cinder Brute', hp: 36, atk: 13, def: 4, move: 3, range: [1, 1], speed: 3, ability: 'Slow, huge, hits like a gate' },
  hexer: { name: 'Hexer', hp: 18, atk: 12, def: 1, move: 4, range: [1, 2], speed: 6, ability: 'Hex bolts ignore forest evasion' },
};

let nextId = 1;
export function makeUnit(cls, side, x, y, name) {
  const c = CLASSES[cls];
  return { id: nextId++, cls, side, x, y, name, hp: c.hp, maxHp: c.hp, acted: false, moved: false };
}

export function startingUnits() {
  nextId = 1;
  return [
    makeUnit('knight', 'player', 1, 3, 'Ser Brann'),
    makeUnit('spear', 'player', 2, 4, 'Mira'),
    makeUnit('archer', 'player', 1, 1, 'Talon'),
    makeUnit('mage', 'player', 0, 5, 'Vessa'),
    makeUnit('healer', 'player', 0, 3, 'Odile'),
    makeUnit('raider', 'enemy', 7, 2, 'Raider'),
    makeUnit('raider', 'enemy', 8, 5, 'Raider'),
    makeUnit('brute', 'enemy', 8, 3, 'Cinder Brute'),
    makeUnit('hexer', 'enemy', 9, 1, 'Hexer'),
    makeUnit('archer', 'enemy', 8, 0, 'Ash Archer'),
    makeUnit('knight', 'enemy', 9, 6, 'Keep Warden'),
  ];
}

export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const unitAt = (units, x, y) => units.find((u) => u.hp > 0 && u.x === x && u.y === y);

export function attackRange(unit) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const hillBonus = unit.cls === 'archer' && terrainAt(unit.x, unit.y).high ? 1 : 0;
  return [lo, hi + hillBonus];
}

// Dijkstra over terrain costs; enemies block, allies can be passed through.
export function reachableTiles(unit, units) {
  const budget = CLASSES[unit.cls].move;
  const dist = new Map([[`${unit.x},${unit.y}`, 0]]);
  const queue = [{ x: unit.x, y: unit.y, d: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const occ = unitAt(units, x, y);
      if (occ && occ.side !== unit.side) continue;
      const nd = cur.d + terrainAt(x, y).moveCost;
      if (nd > budget) continue;
      const key = `${x},${y}`;
      if (dist.has(key) && dist.get(key) <= nd) continue;
      dist.set(key, nd); queue.push({ x, y, d: nd });
    }
  }
  return [...dist.entries()]
    .map(([key, cost]) => { const [x, y] = key.split(',').map(Number); return { x, y, cost }; })
    .filter((t) => !unitAt(units, t.x, t.y) || (t.x === unit.x && t.y === unit.y));
}

export function targetsFrom(unit, units, from = unit) {
  const [lo, hi] = attackRange({ ...unit, x: from.x, y: from.y });
  const wantAlly = unit.cls === 'healer';
  return units.filter((u) => {
    if (u.hp <= 0 || u.id === unit.id) return false;
    if (wantAlly ? u.side !== unit.side : u.side === unit.side) return false;
    const d = Math.abs(u.x - from.x) + Math.abs(u.y - from.y);
    return d >= lo && d <= hi && (!wantAlly || u.hp < u.maxHp);
  });
}

export function damageForecast(attacker, defender, units) {
  if (attacker.cls === 'healer') return { heal: 10, hit: 100, damage: 0, notes: ['Mend restores 10 HP'] };
  const notes = [];
  let atk = CLASSES[attacker.cls].atk;
  if (attacker.cls === 'archer' && terrainAt(attacker.x, attacker.y).high) { atk += 2; notes.push('high ground +2'); }
  const ground = terrainAt(defender.x, defender.y);
  let guard = 0;
  const aegis = units.some((u) => u.hp > 0 && u.cls === 'knight' && u.side === defender.side && u.id !== defender.id && manhattan(u, defender) === 1);
  if (aegis) { guard = 2; notes.push('knight Aegis -2'); }
  if (ground.def) notes.push(`${ground.name} +${ground.def} def`);
  const damage = Math.max(1, atk - CLASSES[defender.cls].def - ground.def - guard);
  const evade = attacker.cls === 'hexer' ? 0 : ground.evade;
  if (evade) notes.push(`${ground.name} ${evade}% evade`);
  return { damage, hit: 100 - evade, heal: 0, notes };
}
