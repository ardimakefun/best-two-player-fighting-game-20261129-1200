// fighters.js — data + factory kedua pendekar SILAT SENJA.
// JAKA (P1, Pendekar Harimau): pendek, kekar, cepat, jangkauan pendek.
// SINTA (P2, Pendekar Bangau): tinggi, langsing, lambat, jangkauan panjang,
// satu-satunya pemilik projectile. Semua angka di sini adalah identitas
// match-up: Jaka menang di dekat, Sinta menang di jarak menengah.

export const ARENA = { width: 1280, height: 720, groundY: 600, leftWall: 60, rightWall: 1220 };

export const FIGHTER_STATS = {
  jaka: {
    key: 'jaka',
    name: 'JAKA',
    title: 'Pendekar Harimau',
    color: '#d84a2f',      // merah bata
    dark: '#6e2013',
    accent: '#ffb347',     // oranye senja
    skin: '#c98a5e',
    cloth: '#2b2b2b',
    height: 148,
    width: 76,
    walkSpeed: 3.4,
    dashSpeed: 16,
    jumpSpeed: 13.5,
    stance: 'low',         // kuda-kuda rendah merunduk
  },
  sinta: {
    key: 'sinta',
    name: 'SINTA',
    title: 'Pendekar Bangau',
    color: '#f2ead8',      // putih gading
    dark: '#1f8a8a',       // teal
    accent: '#7fe0d4',
    skin: '#d9a06f',
    cloth: '#0f5f5f',
    height: 176,
    width: 70,
    walkSpeed: 2.8,
    dashSpeed: 13,
    jumpSpeed: 12.5,
    stance: 'high',        // kuda-kuda tegak satu kaki
  },
};

export function createJaka() {
  return makeFighter(FIGHTER_STATS.jaka, 0);
}

export function createSinta() {
  return makeFighter(FIGHTER_STATS.sinta, 1);
}

function makeFighter(stats, side) {
  return {
    key: stats.key,
    side,
    name: stats.name,
    title: stats.title,
    color: stats.color,
    dark: stats.dark,
    accent: stats.accent,
    skin: stats.skin,
    cloth: stats.cloth,
    height: stats.height,
    width: stats.width,
    walkSpeed: stats.walkSpeed,
    dashSpeed: stats.dashSpeed,
    jumpSpeed: stats.jumpSpeed,
    stance: stats.stance,
    x: side === 0 ? 380 : 900,
    y: 0,                 // tinggi di atas tanah (0 = berdiri di tanah)
    vx: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    hp: 100,
    hpShown: 100,         // animasi red-chip di health bar
    meter: 0,             // 0..100, special butuh 50
    wins: 0,
    state: 'idle',        // idle | walk | jump | block | attack | hit | ko | win
    stateT: 0,
    attack: null,         // { key, def, t, hitDone }
    blocking: false,
    onGround: true,
    hitstun: 0,
    blockstun: 0,
    dashT: 0,
    dashDir: 0,
    combo: 0,             // kombo yang sedang berjalan (sebagai penyerang)
    comboT: 0,
    hits: 0,              // total hit yang mendarat
    maxCombo: 0,
    damageDealt: 0,
    flash: 0,             // frame flash putih saat kena pukul
    buffer: [],           // input buffer: [{ move, frame }]
    lastTapDir: 0,
    lastTapFrame: -9999,
    specialCooldown: 0,   // frame tersisa sebelum special bisa dipakai lagi
  };
}

// resetFighterForRound — kembalikan posisi + HP + status untuk ronde baru.
// Meter dipertahankan setengah dari ronde sebelumnya (reward konsistensi).
export function resetFighterForRound(f, x, facing) {
  const keptMeter = Math.floor(f.meter / 2);
  f.x = x;
  f.y = 0;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.hp = 100;
  f.hpShown = 100;
  f.meter = keptMeter;
  f.state = 'idle';
  f.stateT = 0;
  f.attack = null;
  f.blocking = false;
  f.onGround = true;
  f.hitstun = 0;
  f.blockstun = 0;
  f.dashT = 0;
  f.dashDir = 0;
  f.combo = 0;
  f.comboT = 0;
  f.flash = 0;
  f.buffer = [];
  f.specialCooldown = 0;
}

export function resetFighterForMatch(f) {
  f.wins = 0;
  f.hits = 0;
  f.maxCombo = 0;
  f.damageDealt = 0;
  f.meter = 0;
}
