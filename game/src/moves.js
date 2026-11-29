// moves.js — tabel gerakan kedua pendekar (60 fps).
// Setiap gerakan: startup / active / recovery (frame), range (px dari pusat),
// damage (HP dari 100), chip (damage saat di-block), hitstop, knockback.
// Whiff heavy = hukuman: recovery 22-28 frame lawan bebas menghukum.

export const MOVE_LIST = {
  jaka: {
    jab: {
      key: 'jab', name: 'Cakar Cepat', startup: 5, active: 3, recovery: 7,
      range: 70, dmg: 4, chip: 1, hitstop: 4, knockback: 2, lunge: 6, kind: 'punch',
    },
    medium: {
      key: 'medium', name: 'Pukulan Harimau', startup: 9, active: 4, recovery: 12,
      range: 95, dmg: 7, chip: 1, hitstop: 6, knockback: 5, lunge: 10, kind: 'punch',
    },
    heavy: {
      key: 'heavy', name: 'Terjangan Harimau', startup: 16, active: 5, recovery: 22,
      range: 130, dmg: 12, chip: 2, hitstop: 9, knockback: 11, lunge: 26, kind: 'lunge',
    },
    special: {
      key: 'special', name: 'Cakar Senja', startup: 12, active: 6, recovery: 18,
      range: 190, dmg: 16, chip: 2, hitstop: 12, knockback: 14, lunge: 34,
      kind: 'slash', meterCost: 50,
    },
  },
  sinta: {
    jab: {
      key: 'jab', name: 'Tusuk Bangau', startup: 7, active: 3, recovery: 10,
      range: 85, dmg: 4, chip: 1, hitstop: 4, knockback: 2, lunge: 6, kind: 'punch',
    },
    medium: {
      key: 'medium', name: 'Tendangan Bangau', startup: 12, active: 4, recovery: 16,
      range: 150, dmg: 8, chip: 1, hitstop: 6, knockback: 6, lunge: 12, kind: 'kick',
    },
    heavy: {
      key: 'heavy', name: 'Putaran Selendang', startup: 20, active: 6, recovery: 28,
      range: 170, dmg: 13, chip: 2, hitstop: 9, knockback: 12, lunge: 8, kind: 'spin',
    },
    special: {
      key: 'special', name: 'Selendang Senja', startup: 14, active: 8, recovery: 20,
      range: 260, // projectile: jarak tempuh maksimum dari titik lepas (ditegakkan di combat.js)
      dmg: 15, chip: 2, hitstop: 12, knockback: 10, lunge: 0,
      kind: 'projectile', meterCost: 50, cooldown: 240,
    },
  },
};

export function getMove(fighterKey, moveKey) {
  const table = MOVE_LIST[fighterKey];
  return table ? table[moveKey] || null : null;
}

// movePhase — fase gerakan dari frame ke-t sejak serangan dimulai.
export function movePhase(def, t) {
  if (t < def.startup) return 'startup';
  if (t < def.startup + def.active) return 'active';
  if (t < def.startup + def.active + def.recovery) return 'recovery';
  return 'done';
}

export function moveTotalFrames(def) {
  return def.startup + def.active + def.recovery;
}

// canUseMove — bolehkah gerakan ini dimulai sekarang?
// Special butuh meter 50 dan (untuk Sinta) cooldown projectile habis.
export function canUseMove(f, moveKey) {
  const def = getMove(f.key, moveKey);
  if (!def) return false;
  if (f.state === 'attack' || f.state === 'hit' || f.state === 'ko' || f.state === 'win') return false;
  if (!f.onGround) return false;
  if (f.hitstun > 0 || f.blockstun > 0) return false;
  if (def.meterCost && f.meter < def.meterCost) return false;
  if (def.cooldown && f.specialCooldown > 0) return false;
  return true;
}

// moveHitbox — kotak serangan di depan penyerang saat fase active.
// Mengembalikan { x0, x1, top, bottom } dalam koordinat arena.
export function moveHitbox(attacker, def) {
  const feetY = 600 - attacker.y;
  const front = attacker.x + attacker.facing * (attacker.width / 2);
  const x0 = Math.min(front, front + attacker.facing * def.range);
  const x1 = Math.max(front, front + attacker.facing * def.range);
  const top = feetY - attacker.height * 0.85;
  const bottom = feetY - attacker.height * 0.15;
  return { x0, x1, top, bottom };
}

// hurtboxOverlap — apakah kotak serangan menyentuh badan lawan?
export function hurtboxOverlap(box, defender) {
  const feetY = 600 - defender.y;
  const crouch = defender.blocking ? 0.82 : 1;
  const halfW = defender.width / 2;
  const top = feetY - defender.height * crouch;
  const bottom = feetY;
  const overlapX = box.x1 > defender.x - halfW && box.x0 < defender.x + halfW;
  const overlapY = box.bottom > top && box.top < bottom;
  return overlapX && overlapY;
}
