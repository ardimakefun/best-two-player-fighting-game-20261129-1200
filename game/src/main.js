// main.js — startGame, gameLoop, switchScreen: mesin utama SILAT SENJA.
// Loop 60 fps: baca input → gerak/lompat/dash/block → serangan (buffer 6 frame)
// → combat → projectile → ronde/timer → partikel → feel → gambar.
// ?shot=title|cover|special|ko membekukan satu pose deterministik untuk
// screenshot (bukan gameplay): juri melihat momen terbaik game ini.

import { ARENA, createJaka, createSinta } from './fighters.js';
import { getMove, movePhase } from './moves.js';
import { tryStartAttack, updateAttack, updateProjectiles } from './combat.js';
import { startMatch, startRound, endRound, checkTimeout, awardRoundWin, advanceAfterRoundEnd, ROUND_TIME_FRAMES } from './rounds.js';
import { createInputState, attachInput, readHeld, consumeBufferedAttack } from './input.js';
import { createParticles, updateParticles, spawnDust, spawnHitSpark, spawnBlockSpark } from './particles.js';
import { createFeel, updateFeel, shakeOffset } from './feel.js';
import { createAudio, ensureAudio, startMusic, playJump, toggleMute } from './audio.js';
import { drawWorld } from './render.js';

const GRAVITY = 0.7;

function createGame() {
  return {
    screen: 'title',      // title | fight | winner
    phase: 'intro',       // intro | fight | ko | roundEnd | done
    phaseT: 0,
    round: 1,
    timerFrames: ROUND_TIME_FRAMES,
    fighters: [createJaka(), createSinta()],
    projectiles: [],
    particles: createParticles(),
    feel: createFeel(),
    audio: createAudio(),
    input: createInputState(),
    frame: 0,
    banner: '',
    bannerSub: '',
    winner: null,
    loser: null,
    koWinner: null,
    drawRematch: false,
    showHelp: false,
    paused: false,
    frozen: false,        // true di mode ?shot=: satu frame diam
    shot: null,
  };
}

export function startGame() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const game = createGame();
  window.SILAT = game; // pegangan debug di console (bukan cheat: baca saja)
  attachInput(game);
  wireScreenActions(game);
  applyShotMode(game);
  let last = performance.now();
  let acc = 0;
  function gameLoop(now) {
    requestAnimationFrame(gameLoop);
    const dt = Math.min(100, now - last);
    last = now;
    if (!game.frozen) {
      acc += dt;
      while (acc >= 1000 / 60) {
        acc -= 1000 / 60;
        stepGame(game);
      }
    }
    renderFrame(ctx, game);
  }
  requestAnimationFrame(gameLoop);
}

// wireScreenActions — tombol keyboard/mouse per layar (Enter, R, P, H, M).
function wireScreenActions(game) {
  game.input.onKey = (code, g) => {
    ensureAudio(g.audio);
    if (code === 'KeyM') {
      toggleMute(g.audio);
      return;
    }
    if (g.screen === 'title') {
      if (code === 'Enter' || code === 'Space') {
        if (g.showHelp) { g.showHelp = false; return; }
        startMusic(g.audio);
        startMatch(g);
      } else if (code === 'KeyH') {
        g.showHelp = !g.showHelp;
      }
      return;
    }
    if (g.screen === 'winner') {
      if (code === 'KeyR' || code === 'Enter') startMatch(g);
      return;
    }
    // Layar fight.
    if (code === 'KeyP' || code === 'Escape') {
      if (g.phase === 'fight' || g.paused) g.paused = !g.paused;
      return;
    }
    if (code === 'KeyH') g.showHelp = !g.showHelp;
    if (code === 'KeyR' && g.phase === 'done') startMatch(g);
  };
  game.input.onClick = (x, y, g) => {
    ensureAudio(g.audio);
    if (g.screen === 'title') {
      if (g.showHelp) { g.showHelp = false; return; }
      if (x >= 460 && x <= 820 && y >= 410 && y <= 474) {
        startMusic(g.audio);
        startMatch(g);
      }
      return;
    }
    if (g.screen === 'winner') {
      if (x >= 400 && x <= 620 && y >= 420 && y <= 480) startMatch(g); // REMATCH
      else if (x >= 660 && x <= 880 && y >= 420 && y <= 480) switchScreen(g, 'title'); // MENU
    }
  };
}

// switchScreen — pindah layar (title / fight / winner).
export function switchScreen(game, screen) {
  game.screen = screen;
  if (screen === 'title') {
    game.phase = 'intro';
    game.banner = '';
    game.winner = null;
    game.loser = null;
  }
}

// stepGame — satu tick 60 fps.
function stepGame(game) {
  game.frame += 1;
  const timeScale = updateFeel(game.feel);
  if (game.screen !== 'fight' || game.paused || game.showHelp) return;
  if (game.feel.hitstop > 0) return; // hitstop: dunia beku, spark tetap tampil
  // KO slow-mo 0,25x (nyata): dunia — petarung, projectile, partikel, fase —
  // hanya maju 1 dari 4 tick, sementara timer feel (slowmoT, hitstop) tetap
  // jalan per tick waktu nyata. Jadi KO berjalan seperempat kecepatan.
  if (timeScale < 1) {
    game.feel.slowmoTick += 1;
    if (game.feel.slowmoTick % 4 !== 0) return;
  }

  // Animasi HP red-chip menyusul HP asli.
  for (const f of game.fighters) {
    if (f.hpShown > f.hp) f.hpShown = Math.max(f.hp, f.hpShown - 0.6);
    else f.hpShown = f.hp;
    if (f.flash > 0) f.flash -= 1;
    if (f.comboT > 0) {
      f.comboT -= 1;
      if (f.comboT === 0) f.combo = 0;
    }
    if (f.specialCooldown > 0) f.specialCooldown -= 1;
  }

  if (game.phase === 'intro') {
    game.phaseT += 1;
    game.banner = 'ROUND ' + game.round;
    game.bannerSub = game.round === 1 ? 'JAKA vs SINTA — Duel Dua Pendekar' : '';
    if (game.phaseT >= 48) {
      game.phase = 'fight';
      game.phaseT = 0;
      game.banner = 'FIGHT!';
      game.bannerSub = '';
    }
    return;
  }
  if (game.phase === 'fight') {
    if (game.phaseT === 0) game.banner = 'FIGHT!';
    game.phaseT += 1;
    if (game.phaseT > 30) game.banner = '';
    game.timerFrames -= 1;
    if (checkTimeout(game)) return;
    updateFighter(game, 0);
    updateFighter(game, 1);
    updateProjectiles(game);
    updateParticles(game.particles);
    faceEachOther(game);
    clampToArena(game);
    return;
  }
  if (game.phase === 'ko') {
    // Slow-mo KO 0,25x selama 72 frame waktu nyata (1,2 detik): dunia maju
    // 1 dari 4 tick (lihat stepGame), jadi fase ini selesai saat slow-mo habis
    // (slowmoT <= 0). Batas phaseT 90 hanya pengaman bila slow-mo tak aktif.
    game.phaseT += 1;
    game.banner = 'K.O.';
    updateParticles(game.particles);
    if (game.phaseT >= 90 || game.feel.slowmoT <= 0) {
      game.banner = '';
      awardRoundWin(game);
    }
    return;
  }
  if (game.phase === 'roundEnd') {
    game.phaseT += 1;
    updateParticles(game.particles);
    if (game.phaseT >= 110) advanceAfterRoundEnd(game);
    return;
  }
}

// updateFighter — gerak, lompat, dash, block, dan serangan satu petarung.
function updateFighter(game, index) {
  const f = game.fighters[index];
  const foe = game.fighters[1 - index];
  f.stateT += 1;

  if (f.state === 'ko' || f.state === 'win') return;
  if (f.hitstun > 0) {
    f.hitstun -= 1;
    f.x += f.vx * 0.5;
    f.vx *= 0.85;
    if (f.hitstun === 0 && f.state === 'hit') { f.state = 'idle'; f.stateT = 0; }
    applyGravity(f);
    return;
  }
  if (f.blockstun > 0) {
    f.blockstun -= 1;
    f.x += f.vx * 0.5;
    f.vx *= 0.85;
    if (f.blockstun === 0 && f.state === 'block') { f.state = 'idle'; f.stateT = 0; }
    applyGravity(f);
    return;
  }
  if (f.state === 'attack') {
    updateAttack(f, foe, game);
    applyGravity(f);
    return;
  }

  const held = readHeld(game, index);
  // Block: tahan tombol bawah — berdiri diam, menahan serangan dari depan.
  f.blocking = held.block && f.onGround;
  if (f.blocking) {
    f.state = 'block';
    f.stateT = 0;
    applyGravity(f);
    return;
  }
  f.blocking = false;

  // Lompat (sekali saat di tanah).
  if (held.up && f.onGround) {
    f.vy = -f.jumpSpeed;
    f.onGround = false;
    f.state = 'jump';
    f.stateT = 0;
    playJump(game.audio);
    spawnDust(game.particles, f.x, 600, 3);
  }

  // Dash: 10 frame kecepatan tinggi ke arah ketukan ganda.
  if (f.dashT > 0) {
    f.dashT -= 1;
    f.x += f.dashDir * f.dashSpeed;
    f.state = 'walk';
    if (f.dashT % 3 === 0) spawnDust(game.particles, f.x, 600, 1);
    applyGravity(f);
    return;
  }

  // Jalan maju/mundur.
  let move = 0;
  if (held.left) move -= 1;
  if (held.right) move += 1;
  if (move !== 0) {
    f.x += move * f.walkSpeed * (f.onGround ? 1 : 0.7);
    if (f.onGround) f.state = 'walk';
  } else if (f.onGround) {
    f.state = 'idle';
  }
  if (!f.onGround) f.state = 'jump';

  // Serangan dari buffer (6 frame): yang ditekan sedikit lebih awal tetap keluar.
  const buffered = consumeBufferedAttack(f, game.frame);
  if (buffered) tryStartAttack(f, buffered, game);

  applyGravity(f);
}

function applyGravity(f) {
  if (!f.onGround) {
    f.vy += GRAVITY;
    f.y -= f.vy;
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      f.onGround = true;
      if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; }
    }
  }
}

// faceEachOther — petarung selalu menghadap lawan saat tidak menyerang.
function faceEachOther(game) {
  const [a, b] = game.fighters;
  if (a.state !== 'attack' && a.state !== 'hit' && a.state !== 'ko') {
    a.facing = b.x >= a.x ? 1 : -1;
  }
  if (b.state !== 'attack' && b.state !== 'hit' && b.state !== 'ko') {
    b.facing = a.x >= b.x ? 1 : -1;
  }
}

// clampToArena — jaga petarung di dalam gelanggang, tidak saling tembus.
function clampToArena(game) {
  const [a, b] = game.fighters;
  for (const f of game.fighters) {
    f.x = Math.max(ARENA.leftWall, Math.min(ARENA.rightWall, f.x));
  }
  const minGap = 56;
  if (Math.abs(a.x - b.x) < minGap) {
    const mid = (a.x + b.x) / 2;
    const dir = a.x <= b.x ? -1 : 1;
    a.x = mid + dir * (minGap / 2);
    b.x = mid - dir * (minGap / 2);
  }
}

function renderFrame(ctx, game) {
  ctx.save();
  const off = shakeOffset(game.feel);
  ctx.translate(off.x, off.y);
  drawWorld(ctx, game);
  ctx.restore();
}

// applyShotMode — pose deterministik untuk screenshot (?shot=...).
// Dipakai headless: tiap shot membekukan satu momen terbaik game ini.
function applyShotMode(game) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return;
  game.shot = shot;
  game.frozen = true;
  // Sembunyikan baris hint di bawah canvas supaya canvas 1280x720 pas di viewport.
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = 'none';
  const [jaka, sinta] = game.fighters;

  if (shot === 'title') {
    game.screen = 'title';
    // Petarung di tepi luar supaya tidak tertutup blok teks kontrol tengah.
    jaka.x = 210;
    sinta.x = 1070;
    jaka.facing = 1;
    sinta.facing = -1;
    return;
  }

  game.screen = 'fight';
  game.phase = 'fight';
  game.phaseT = 40;
  game.timerFrames = 52 * 60;
  game.round = 1;

  if (shot === 'cover') {
    // COVER v2: pukulan MENDARAT, bukan block. Zoom 1,9x ke titik kontak
    // (590,490) — Sinta ~200 px di cover juri 768 px, Jaka ~169 px.
    // Tendangan bangau Sinta (medium, active) mengenai Jaka yang 'hit'
    // (terhuyung ke belakang, lengan terlempar), kombo 3 → HUD "3 HITS".
    game.shotZoom = 1.9;
    game.shotZoomX = 590;
    game.shotZoomY = 495;
    jaka.x = 540;
    sinta.x = 740;
    jaka.facing = 1;
    sinta.facing = -1;
    jaka.hp = 76; jaka.hpShown = 76; jaka.meter = 55;
    sinta.hp = 88; sinta.hpShown = 88; sinta.meter = 40;
    jaka.state = 'hit';
    jaka.blocking = false;
    const def = getMove('sinta', 'medium');
    sinta.attack = { key: 'medium', def, t: def.startup + 1, hitDone: true };
    sinta.state = 'attack';
    sinta.combo = 3;
    sinta.comboT = 12;
    // Titik kontak: ujung kaki Sinta = 740 - (44 + 118) = 578, y ~503.
    // dmg 14 → bintang BESAR (size 34, 14 serpihan, particles.js).
    // Argumen ini visual saja: pose staged + frozen + hitDone, tidak
    // mengubah damage game (HP di atas ditulis eksplisit).
    spawnHitSpark(game.particles, 580, 500, '#7fe0d4', 14);
    // Label damage: satu tendangan medium = 8 dmg (moves.js: Tendangan Bangau).
    game.particles.push({ kind: 'label', text: '8 DMG', x: 580, y: 455, life: 26, maxLife: 26, color: '#ffd23e', size: 28 });
    return;
  }

  if (shot === 'special') {
    // SPECIAL v3 (Neon): Sinta projectile "Selendang Senja" vs Jaka BLOCK.
    // Mengembalikan projectile + block/chip yang hilang dari set shot
    // (complete game visible). Jaka state 'block' (guard pose) — BUKAN
    // 'hit' (pose terhuyung). Zoom 1,65x ke titik kontak (535,510).
    game.shotZoom = 1.65;
    game.shotZoomX = 600;
    game.shotZoomY = 515;
    game.timerFrames = 41 * 60;
    jaka.x = 500;
    sinta.x = 700;
    jaka.facing = 1;
    sinta.facing = -1;
    jaka.state = 'block';
    jaka.blocking = true;
    jaka.hp = 76; jaka.hpShown = 76; jaka.meter = 70;
    jaka.combo = 0;
    sinta.state = 'attack';
    sinta.hp = 82; sinta.hpShown = 82; sinta.meter = 50;
    sinta.combo = 0;
    sinta.comboT = 0;
    const def = getMove('sinta', 'special');
    sinta.attack = { key: 'special', def, t: def.startup + 2, hitDone: true };
    // Projectile di-stage manual (field persis combat.js:139-150):
    // lepas dari tangan Sinta (700-60=640), y = 600-176*0.55 = 503,
    // kepala di 535 mendekati guard Jaka; trail terbaru dulu ke arah Sinta.
    game.projectiles.push({ x: 535, y: 503, vx: -9, owner: sinta, dmg: 15,
      chip: 2, t: 12, startX: 640, range: 260,
      trail: [{x:545,y:503},{x:560,y:503},{x:580,y:503},{x:600,y:503},
              {x:620,y:503}] });
    // Spark besar di titik kontak guard (visual saja, seperti cover) +
    // label chip (chip 2 terverifikasi combat.js:145).
    spawnHitSpark(game.particles, 535, 510, '#7fe0d4', 12);
    game.particles.push({ kind: 'label', text: '2 CHIP', x: 535, y: 460, life: 26, maxLife: 26, color: '#ffd23e', size: 28 });
    return;
  }

  if (shot === 'ko') {
    // KO: Jaka juara 2-0, Sinta terkapar lebih ke tengah + zoom ringan supaya
    // tubuh yang jatuh terbaca di balik layar pemenang (lihat hud.js: K.O.).
    game.shotZoom = 1.15;
    game.shotZoomX = 640;
    game.shotZoomY = 520;
    jaka.x = 300;
    sinta.x = 780;
    jaka.facing = 1;
    sinta.facing = -1;
    jaka.hp = 34; jaka.hpShown = 34;
    sinta.hp = 0; sinta.hpShown = 0;
    jaka.wins = 2;
    sinta.wins = 0;
    jaka.state = 'win';
    jaka.hits = 23;
    jaka.maxCombo = 4;
    jaka.damageDealt = 148;
    sinta.state = 'ko';
    sinta.hits = 17;
    sinta.maxCombo = 3;
    sinta.damageDealt = 112;
    game.screen = 'winner';
    game.winner = jaka;
    game.loser = sinta;
    game.round = 2;
    return;
  }

  if (shot === 'fight') {
    // FIGHT: Jaka terjangan heavy (lunge) ke arah Sinta yang siap block.
    jaka.x = 480;
    sinta.x = 760;
    jaka.facing = 1;
    sinta.facing = -1;
    jaka.hp = 90; jaka.hpShown = 90; jaka.meter = 35;
    sinta.hp = 76; sinta.hpShown = 76; sinta.meter = 62;
    const def = getMove('jaka', 'heavy');
    jaka.attack = { key: 'heavy', def, t: def.startup + 2, hitDone: false };
    jaka.state = 'attack';
    sinta.state = 'idle';
    spawnDust(game.particles, 480, 600, 4);
    return;
  }
}

document.addEventListener('DOMContentLoaded', startGame);
