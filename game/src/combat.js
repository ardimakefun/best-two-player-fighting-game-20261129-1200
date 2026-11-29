// combat.js — penyelesaian serangan: hit, block, chip, kombo, KO, projectile.
// Dipakai oleh main.js tiap frame saat fase fight berjalan.

import { getMove, movePhase, moveTotalFrames, moveHitbox, hurtboxOverlap, canUseMove } from './moves.js';
import { spawnHitSpark, spawnBlockSpark, spawnDust, spawnRing } from './particles.js';
import { applyHitstop, applyScreenShake, startKOSlowMo } from './feel.js';
import { playPunch, playBlock, playSpecial, playKO } from './audio.js';

const COMBO_WINDOW = 12; // frame — hit lanjutan dalam jendela ini menaikkan kombo

// tryStartAttack — mulai gerakan bila legal; kembalikan true bila keluar.
export function tryStartAttack(f, moveKey, game) {
  if (!canUseMove(f, moveKey)) return false;
  const def = getMove(f.key, moveKey);
  if (def.meterCost) f.meter -= def.meterCost;
  if (def.cooldown) f.specialCooldown = def.cooldown;
  f.attack = { key: moveKey, def, t: 0, hitDone: false };
  f.state = 'attack';
  f.stateT = 0;
  f.dashT = 0;
  return true;
}

// updateAttack — majukan satu frame serangan; cek hit sekali saat fase active.
export function updateAttack(attacker, defender, game) {
  const atk = attacker.attack;
  if (!atk) return;
  atk.t += 1;
  const phase = movePhase(atk.def, atk.t);
  // Lunge: dorong penyerang maju di awal startup gerakan berat.
  if (atk.def.lunge && atk.t <= atk.def.startup) {
    attacker.x += attacker.facing * (atk.def.lunge / Math.max(1, atk.def.startup));
  }
  if (phase === 'active' && !atk.hitDone) {
    if (atk.def.kind === 'projectile') {
      spawnSpecialProjectile(attacker, game);
      atk.hitDone = true;
    } else {
      const box = moveHitbox(attacker, atk.def);
      if (hurtboxOverlap(box, defender)) {
        atk.hitDone = true;
        resolveHit(attacker, defender, atk.def, box, game);
      }
    }
  }
  if (phase === 'done') {
    attacker.attack = null;
    if (attacker.state === 'attack') {
      attacker.state = 'idle';
      attacker.stateT = 0;
    }
  }
}

// resolveHit — satu pukulan mendarat: block (chip) atau kena (damage + kombo).
export function resolveHit(attacker, defender, def, box, game) {
  const contactX = defender.x - defender.facing * (defender.width / 2);
  const contactY = 600 - defender.y - defender.height * 0.55;
  const blocked = defender.blocking && defender.facing === -attacker.facing && defender.onGround;
  if (blocked) {
    applyBlock(attacker, defender, def, game);
    spawnBlockSpark(game.particles, contactX, contactY);
    playBlock(game.audio);
  } else {
    applyDamage(attacker, defender, def, game);
    spawnHitSpark(game.particles, contactX, contactY, attacker.color, def.dmg);
    if (def.dmg >= 12) spawnRing(game.particles, contactX, contactY, attacker.accent);
    playPunch(game.audio, def.dmg);
  }
  applyHitstop(game.feel, def.hitstop);
  applyScreenShake(game.feel, def.dmg >= 12 ? 7 : 3);
  spawnDust(game.particles, defender.x, 600, 3);
}

// applyDamage — HP berkurang, hitstun + knockback + kombo + meter.
export function applyDamage(attacker, defender, def, game) {
  defender.hp = Math.max(0, defender.hp - def.dmg);
  defender.flash = 3;
  defender.hitstun = 8 + def.dmg;
  defender.state = 'hit';
  defender.stateT = 0;
  defender.attack = null;
  defender.vx = attacker.facing * def.knockback;
  defender.x += attacker.facing * def.knockback * 0.6;
  attacker.hits += 1;
  attacker.damageDealt += def.dmg;
  attacker.combo += 1;
  attacker.comboT = COMBO_WINDOW;
  if (attacker.combo > attacker.maxCombo) attacker.maxCombo = attacker.combo;
  gainMeter(attacker, 8);
  gainMeter(defender, 4);
  if (defender.hp <= 0) checkKO(defender, attacker, game);
}

// applyBlock — block menahan semua damage, tapi kena chip + blockstun.
export function applyBlock(attacker, defender, def, game) {
  defender.hp = Math.max(0, defender.hp - def.chip);
  defender.blockstun = 10;
  defender.state = 'block';
  defender.stateT = 0;
  defender.vx = attacker.facing * 2;
  gainMeter(attacker, 3);
  gainMeter(defender, 3);
  if (defender.hp <= 0) checkKO(defender, attacker, game);
}

// applyChipDamage — chip berdiri sendiri (dipakai projectile yang di-block).
export function applyChipDamage(defender, chip, game) {
  defender.hp = Math.max(0, defender.hp - chip);
  defender.blockstun = 10;
  if (defender.hp <= 0) checkKO(defender, null, game);
}

export function gainMeter(f, amount) {
  f.meter = Math.min(100, f.meter + amount);
}

// checkKO — HP habis: slow-mo + shake + bunyi boom, fase ronde jadi 'ko'.
export function checkKO(loser, winner, game) {
  loser.hp = 0;
  loser.state = 'ko';
  loser.stateT = 0;
  loser.attack = null;
  loser.vx = 0;
  game.phase = 'ko';
  game.phaseT = 0;
  game.koWinner = winner;
  startKOSlowMo(game.feel);
  applyScreenShake(game.feel, 10);
  applyHitstop(game.feel, 18);
  playKO(game.audio);
}

// spawnSpecialProjectile — Selendang Senja Sinta: pita teal terbang sejauh
// range (260 px dari titik lepas) lalu hilang — bukan selebar arena.
export function spawnSpecialProjectile(owner, game) {
  const def = getMove(owner.key, 'special');
  const startX = owner.x + owner.facing * 60;
  game.projectiles.push({
    x: startX,
    y: 600 - owner.y - owner.height * 0.55,
    vx: owner.facing * 9,
    owner,
    dmg: 15,
    chip: 2,
    t: 0,
    startX,
    range: def ? def.range : 260,
    trail: [], // jejak posisi sebelumnya, digambar render.js
  });
  playSpecial(game.audio);
}

// updateProjectiles — gerakkan projectile, cek tabrakan dengan lawan.
export function updateProjectiles(game) {
  const foe = (p) => (p.owner.side === 0 ? game.fighters[1] : game.fighters[0]);
  for (const p of game.projectiles) {
    p.t += 1;
    p.x += p.vx;
    if (p.trail) {
      p.trail.unshift({ x: p.x, y: p.y });
      if (p.trail.length > 12) p.trail.pop();
    }
    const target = foe(p);
    const blocked = target.blocking && target.facing === -p.owner.facing && target.onGround;
    const hitX = Math.abs(p.x - target.x) < target.width / 2 + 12;
    const hitY = p.y > 600 - target.y - target.height && p.y < 600 - target.y;
    if (hitX && hitY) {
      p.dead = true;
      if (blocked) {
        applyChipDamage(target, p.chip, game);
        spawnBlockSpark(game.particles, p.x, p.y);
        playBlock(game.audio);
      } else {
        const fakeDef = { dmg: p.dmg, hitstop: 12, knockback: 10 };
        applyDamage(p.owner, target, fakeDef, game);
        spawnHitSpark(game.particles, p.x, p.y, p.owner.color, p.dmg);
        applyHitstop(game.feel, 12);
        applyScreenShake(game.feel, 7);
        playPunch(game.audio, p.dmg);
      }
    }
    // Mati di dinding arena, setelah 300 frame, atau setelah menempuh range.
    if (p.x < -40 || p.x > 1320 || p.t > 300 || Math.abs(p.x - p.startX) >= p.range) p.dead = true;
  }
  game.projectiles = game.projectiles.filter((p) => !p.dead);
}
