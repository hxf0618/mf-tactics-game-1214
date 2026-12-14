// Enemy turn: each ash unit advances on the best target it can reach and hit.
import { CLASSES, reachableTiles, targetsFrom, damageForecast, manhattan } from './board.js';

export function resolveAttack(state, attacker, defender, rand) {
  const fc = damageForecast(attacker, defender, state.units);
  if (fc.heal) {
    defender.hp = Math.min(defender.maxHp, defender.hp + fc.heal);
    state.log.unshift(`${attacker.name} mends ${defender.name} for ${fc.heal} HP.`);
    state.floaters.push({ x: defender.x, y: defender.y, text: `+${fc.heal}`, color: '#7fe3a8', ttl: 1.4 });
    return;
  }
  if (rand() * 100 >= fc.hit) {
    state.log.unshift(`${attacker.name} attacks ${defender.name} — MISS (${fc.notes.join(', ') || 'evaded'}).`);
    state.floaters.push({ x: defender.x, y: defender.y, text: 'MISS', color: '#cfe3ef', ttl: 1.4 });
    return;
  }
  defender.hp -= fc.damage;
  state.floaters.push({ x: defender.x, y: defender.y, text: `-${fc.damage}`, color: defender.side === 'player' ? '#ff8a7a' : '#ffd94d', ttl: 1.4 });
  state.log.unshift(`${attacker.name} hits ${defender.name} for ${fc.damage}${defender.hp <= 0 ? ' — DOWN!' : ` (${Math.max(0, defender.hp)} HP left)`}.`);
  if (attacker.cls === 'mage') {
    for (const u of state.units) {
      if (u.hp > 0 && u.side === defender.side && u.id !== defender.id && manhattan(u, defender) === 1) {
        u.hp -= 4;
        state.floaters.push({ x: u.x, y: u.y, text: '-4 splash', color: '#ffb84d', ttl: 1.4 });
        state.log.unshift(`Emberburst splashes ${u.name} for 4.`);
      }
    }
  }
  // Spearmen brace and counter melee attackers who survive.
  if (defender.hp > 0 && defender.cls === 'spear' && manhattan(attacker, defender) === 1) {
    const counter = Math.max(1, Math.floor(damageForecast(defender, attacker, state.units).damage / 2));
    attacker.hp -= counter;
    state.floaters.push({ x: attacker.x, y: attacker.y, text: `-${counter} counter`, color: '#a8e6ff', ttl: 1.4 });
    state.log.unshift(`${defender.name} braces and counters for ${counter}.`);
  }
}

export function runEnemyTurn(state, rand) {
  const enemies = state.units.filter((u) => u.side === 'enemy' && u.hp > 0)
    .sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed);
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    const players = state.units.filter((u) => u.side === 'player' && u.hp > 0);
    if (!players.length) break;
    // Score every reachable tile by the best attack it enables, then by approach.
    let best = null;
    for (const tile of reachableTiles(enemy, state.units)) {
      const targets = targetsFrom(enemy, state.units, tile);
      for (const target of targets) {
        const fc = damageForecast({ ...enemy, x: tile.x, y: tile.y }, target, state.units);
        const killBonus = fc.damage >= target.hp ? 60 : 0;
        const score = fc.damage * (fc.hit / 100) + killBonus - tile.cost * 0.4;
        if (!best || score > best.score) best = { tile, target, score };
      }
      const nearest = Math.min(...players.map((p) => Math.abs(p.x - tile.x) + Math.abs(p.y - tile.y)));
      const approach = -nearest * 2 - tile.cost * 0.3;
      if (!best || approach > best.score) best = { tile, target: null, score: approach };
    }
    if (best) {
      enemy.x = best.tile.x; enemy.y = best.tile.y;
      if (best.target && best.target.hp > 0) resolveAttack(state, enemy, best.target, rand);
    }
    enemy.acted = true;
  }
  state.log.unshift('— Ash garrison has moved. Your turn. —');
}
