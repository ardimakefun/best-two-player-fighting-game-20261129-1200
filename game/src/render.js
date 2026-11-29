// render.js — menggambar dunia: stage, kedua petarung (prosedural, tanpa aset),
// projectile, partikel, HUD. Petarung digambar dari segmen tubuh (kaki, badan,
// lengan, kepala) dengan pose yang berubah menurut state: idle, jalan, lompat,
// block, serang (tiap jenis gerakan beda pose), kena pukul, KO, menang.

import { drawGelanggangSenja } from './stage.js';
import { drawParticles } from './particles.js';
import { drawHUD, drawTitleScreen, drawHowToPlay, drawWinnerScreen, drawPaused } from './hud.js';
import { movePhase } from './moves.js';

const GROUND_Y = 600;

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// mixWhite — campur warna hex ke arah putih (amt 0..1): flash kena pukul
// tetap terang TAPI identitas warna petarung terjaga (Jaka tetap merah bata,
// Sinta tetap gading/teal) — tidak lagi serba-putih seperti sebelumnya.
function mixWhite(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) + (255 - ((n >> 16) & 255)) * amt);
  const g = Math.round(((n >> 8) & 255) + (255 - ((n >> 8) & 255)) * amt);
  const b = Math.round((n & 255) + (255 - (n & 255)) * amt);
  return `rgb(${r},${g},${b})`;
}

// drawFighter — satu pendekar di posisi (f.x, GROUND_Y - f.y).
export function drawFighter(ctx, f, frame) {
  const flash = f.flash > 0;
  const pal = flash
    ? {
        main: mixWhite(f.color, 0.55), dark: mixWhite(f.dark, 0.55),
        accent: mixWhite(f.accent, 0.45), skin: mixWhite(f.skin, 0.5),
        cloth: mixWhite(f.cloth, 0.55),
      }
    : { main: f.color, dark: f.dark, accent: f.accent, skin: f.skin, cloth: f.cloth };
  const dir = f.facing;
  const feetY = GROUND_Y - f.y;
  const h = f.height;
  const bob = f.state === 'idle' ? Math.sin(frame * 0.08 + f.side * 2) * 2 : 0;
  const hipY = feetY - h * 0.38 + bob;
  const shoulderY = feetY - h * 0.78 + bob;
  const headY = feetY - h * 0.9 + bob;
  const hipX = f.x;
  const crouch = f.state === 'block' ? 8 : 0;

  if (f.state === 'ko') {
    drawKnockedOut(ctx, f, pal, feetY);
    return;
  }

  // --- KAKI ---
  const walkPhase = f.state === 'walk' ? Math.sin(frame * 0.3) * 14 : 0;
  const lowStance = f.stance === 'low';
  const frontFootX = f.x + dir * (lowStance ? 34 : 26) + walkPhase;
  const backFootX = f.x - dir * (lowStance ? 30 : 20) - walkPhase;
  const frontKneeX = f.x + dir * 16;
  const backKneeX = f.x - dir * 12;
  const kneeY = feetY - h * 0.2 + crouch / 2;
  if (f.state === 'jump') {
    // Kaki terlipat saat lompat.
    limb(ctx, hipX, hipY, hipX + dir * 18, feetY - h * 0.14, 11, pal.cloth);
    limb(ctx, hipX + dir * 18, feetY - h * 0.14, hipX + dir * 30, feetY - h * 0.05, 9, pal.skin);
    limb(ctx, hipX, hipY, hipX - dir * 14, feetY - h * 0.16, 11, pal.dark);
    limb(ctx, hipX - dir * 14, feetY - h * 0.16, hipX - dir * 26, feetY - h * 0.08, 9, pal.skin);
  } else if (f.attack && (f.attack.def.kind === 'kick' || f.attack.def.kind === 'spin')) {
    // Tendangan: kaki depan terentang ke arah lawan (Sinta medium/heavy).
    const ext = attackExtension(f);
    const kickY = feetY - h * 0.55;
    limb(ctx, hipX, hipY, backKneeX, kneeY, 11, pal.dark);
    limb(ctx, backKneeX, kneeY, backFootX, feetY, 9, pal.skin);
    limb(ctx, hipX, hipY, hipX + dir * (30 + ext * 95), kickY - ext * 10, 12, pal.cloth);
    limb(ctx, hipX + dir * (30 + ext * 95), kickY - ext * 10, hipX + dir * (44 + ext * 118), kickY - ext * 14, 9, pal.skin);
    // Selendang Sinta berkibar saat tendangan.
    if (f.key === 'sinta') drawSash(ctx, hipX, hipY, dir, frame, pal);
  } else {
    limb(ctx, hipX, hipY, frontKneeX, kneeY, 11, pal.cloth);
    limb(ctx, frontKneeX, kneeY, frontFootX, feetY, 9, pal.skin);
    limb(ctx, hipX, hipY, backKneeX, kneeY, 11, pal.dark);
    limb(ctx, backKneeX, kneeY, backFootX, feetY, 9, pal.skin);
  }

  // --- BADAN (torso) ---
  const lean = f.state === 'hit' ? -0.28 * dir : f.state === 'attack' && f.attack ? 0.22 * dir : 0;
  const torsoTopX = hipX + lean * 40;
  ctx.strokeStyle = pal.main;
  ctx.lineWidth = lowStance ? 30 : 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hipX, hipY + 4);
  ctx.lineTo(torsoTopX, shoulderY + crouch);
  ctx.stroke();
  // Sabuk / ikat pinggang.
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(hipX - 13, hipY + 2);
  ctx.lineTo(hipX + 13, hipY + 2);
  ctx.stroke();
  if (f.key === 'sinta') drawSash(ctx, hipX, hipY, dir, frame, pal);

  // --- LENGAN ---
  drawArms(ctx, f, pal, shoulderY + crouch, torsoTopX, frame, dir);

  // --- KEPALA + ikat kepala ---
  const headX = torsoTopX + lean * 12;
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.arc(headX, headY + crouch, 15, 0, Math.PI * 2);
  ctx.fill();
  // Ikat kepala: Jaka merah, Sinta teal + sanggul.
  ctx.fillStyle = pal.dark;
  ctx.fillRect(headX - 15, headY + crouch - 12, 30, 7);
  if (f.key === 'jaka') {
    // Ujung ikat kepala berkibar ke belakang.
    ctx.beginPath();
    ctx.moveTo(headX - dir * 14, headY + crouch - 8);
    ctx.lineTo(headX - dir * 30 - Math.sin(frame * 0.15) * 4, headY + crouch - 2);
    ctx.lineTo(headX - dir * 14, headY + crouch - 2);
    ctx.closePath();
    ctx.fillStyle = pal.main;
    ctx.fill();
  } else {
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(headX - dir * 6, headY + crouch - 14, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mata (garis tegas ke arah lawan).
  ctx.fillStyle = '#14101c';
  ctx.fillRect(headX + dir * 4 - 2, headY + crouch - 3, 5, 3);

  // Efek special Jaka: busur cakar oranye di depan tangan.
  if (f.attack && f.attack.def.kind === 'slash' && movePhase(f.attack.def, f.attack.t) === 'active') {
    drawSlashArc(ctx, f.x + dir * 110, feetY - h * 0.6, dir, f.accent);
  }
  if (f.attack && f.attack.def.kind === 'projectile' && movePhase(f.attack.def, f.attack.t) === 'active') {
    drawSlashArc(ctx, f.x + dir * 80, feetY - h * 0.55, dir, f.accent);
  }

  // Bayangan di tanah.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 6, 52, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

function attackExtension(f) {
  const def = f.attack.def;
  const t = f.attack.t;
  if (t < def.startup) return 0.15 + (t / def.startup) * 0.15; // ancang-ancang
  if (t < def.startup + def.active) return 1; // penuh saat active
  const r = (t - def.startup - def.active) / def.recovery;
  return Math.max(0.15, 1 - r * 0.85);
}

function drawArms(ctx, f, pal, shoulderY, torsoTopX, frame, dir) {
  const elbowY = shoulderY + 22;
  const guardX = torsoTopX + dir * 18;
  if (f.state === 'win') {
    // Satu lengan terangkat tinggi (pose menang).
    limb(ctx, torsoTopX, shoulderY, torsoTopX + dir * 8, shoulderY - 52, 10, pal.main);
    limb(ctx, torsoTopX + dir * 8, shoulderY - 52, torsoTopX + dir * 14, shoulderY - 78, 8, pal.skin);
    limb(ctx, torsoTopX, shoulderY, torsoTopX - dir * 16, elbowY + 6, 10, pal.dark);
    return;
  }
  if (f.state === 'block') {
    // Kedua lengan vertikal di depan dada (guard baca jelas).
    limb(ctx, torsoTopX, shoulderY, torsoTopX + dir * 26, shoulderY + 6, 10, pal.main);
    limb(ctx, torsoTopX + dir * 26, shoulderY + 6, torsoTopX + dir * 30, shoulderY - 22, 8, pal.skin);
    limb(ctx, torsoTopX, shoulderY + 4, torsoTopX + dir * 14, shoulderY + 10, 10, pal.dark);
    limb(ctx, torsoTopX + dir * 14, shoulderY + 10, torsoTopX + dir * 18, shoulderY - 18, 8, pal.skin);
    return;
  }
  if (f.state === 'hit') {
    limb(ctx, torsoTopX, shoulderY, torsoTopX - dir * 22, shoulderY - 18, 10, pal.main);
    limb(ctx, torsoTopX, shoulderY, torsoTopX - dir * 12, shoulderY + 26, 10, pal.dark);
    return;
  }
  if (f.attack) {
    const def = f.attack.def;
    const ext = attackExtension(f);
    if (def.kind === 'punch' || def.kind === 'lunge' || def.kind === 'slash') {
      // Lengan depan terentang ke arah lawan; lengan belakang di guard.
      const reach = 26 + ext * (def.kind === 'slash' ? 96 : def.kind === 'lunge' ? 88 : 62);
      const handY = shoulderY + 4 - ext * 6;
      limb(ctx, torsoTopX, shoulderY, torsoTopX + dir * reach * 0.55, handY + 6, 10, pal.main);
      limb(ctx, torsoTopX + dir * reach * 0.55, handY + 6, torsoTopX + dir * reach, handY, 8, pal.skin);
      limb(ctx, torsoTopX, shoulderY + 4, torsoTopX - dir * 10, elbowY, 10, pal.dark);
      // Cakar Jaka: tiga garis tajam di ujung tangan saat slash.
      if (def.kind === 'slash' && ext > 0.6) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(torsoTopX + dir * reach, handY + i * 8);
          ctx.lineTo(torsoTopX + dir * (reach + 22), handY + i * 12);
          ctx.stroke();
        }
      }
      return;
    }
    if (def.kind === 'kick' || def.kind === 'spin') {
      // Lengan menjaga keseimbangan: satu ke depan, satu ke belakang.
      limb(ctx, torsoTopX, shoulderY, torsoTopX + dir * 26, shoulderY - 6, 10, pal.main);
      limb(ctx, torsoTopX, shoulderY, torsoTopX - dir * 26, shoulderY - 10, 10, pal.dark);
      return;
    }
    if (def.kind === 'projectile') {
      // Kedua lengan mendorong ke depan melepas selendang.
      const reach = 30 + ext * 60;
      limb(ctx, torsoTopX, shoulderY, torsoTopX + dir * reach, shoulderY - 4, 10, pal.main);
      limb(ctx, torsoTopX, shoulderY + 4, torsoTopX + dir * reach * 0.8, shoulderY + 12, 10, pal.dark);
      return;
    }
  }
  // Guard normal: lengan depan di depan dada, lengan belakang di pinggang.
  const sway = Math.sin(frame * 0.08 + f.side * 2) * 2;
  limb(ctx, torsoTopX, shoulderY, guardX, elbowY + sway, 10, pal.main);
  limb(ctx, guardX, elbowY + sway, guardX + dir * 8, elbowY - 8 + sway, 8, pal.skin);
  limb(ctx, torsoTopX, shoulderY + 4, torsoTopX - dir * 12, elbowY + 10, 10, pal.dark);
}

function drawSash(ctx, hipX, hipY, dir, frame, pal) {
  // Selendang teal Sinta berkibar di belakang pinggang.
  const wave = Math.sin(frame * 0.12) * 8;
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hipX - dir * 8, hipY - 4);
  ctx.quadraticCurveTo(hipX - dir * 34, hipY + 6 + wave, hipX - dir * 52, hipY + 18 - wave);
  ctx.stroke();
}

function drawSlashArc(ctx, x, y, dir, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(x, y, 52, -1.1, 1.1);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 38, -0.9, 0.9);
  ctx.stroke();
  ctx.restore();
}

// drawKnockedOut — petarung terkapar telentang di tanah.
function drawKnockedOut(ctx, f, pal, feetY) {
  const dir = f.facing;
  const x = f.x;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 6, 70, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Badan horizontal.
  ctx.strokeStyle = pal.main;
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - dir * 10, GROUND_Y - 16);
  ctx.lineTo(x + dir * 46, GROUND_Y - 14);
  ctx.stroke();
  // Kepala.
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.arc(x + dir * 62, GROUND_Y - 16, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.dark;
  ctx.fillRect(x + dir * 50, GROUND_Y - 30, 26, 6);
  // Mata X (pingsan).
  ctx.strokeStyle = '#14101c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + dir * 56, GROUND_Y - 22);
  ctx.lineTo(x + dir * 64, GROUND_Y - 14);
  ctx.moveTo(x + dir * 64, GROUND_Y - 22);
  ctx.lineTo(x + dir * 56, GROUND_Y - 14);
  ctx.stroke();
  // Kaki menekuk, lengan tergeletak.
  limb(ctx, x - dir * 10, GROUND_Y - 16, x - dir * 44, GROUND_Y - 30, 10, pal.cloth);
  limb(ctx, x - dir * 44, GROUND_Y - 30, x - dir * 58, GROUND_Y - 8, 8, pal.skin);
  limb(ctx, x - dir * 10, GROUND_Y - 16, x - dir * 30, GROUND_Y - 2, 10, pal.dark);
  limb(ctx, x + dir * 20, GROUND_Y - 14, x + dir * 30, GROUND_Y - 34, 9, pal.main);
  // Bintang pusing di atas kepala.
  ctx.fillStyle = '#ffd23e';
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.6;
    ctx.beginPath();
    ctx.arc(x + dir * 62 + Math.cos(a) * 26, GROUND_Y - 44 + Math.sin(a) * 8, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// drawProjectile — pita selendang teal terbang dengan jejak cahaya.
export function drawProjectile(ctx, p) {
  // Jejak: segmen pita yang memudar di belakang kepala (dari p.trail).
  if (p.trail && p.trail.length > 2) {
    for (let i = 2; i < p.trail.length; i++) {
      const a = 1 - i / p.trail.length;
      const tp = p.trail[i];
      const prev = p.trail[i - 1];
      ctx.save();
      ctx.globalAlpha = a * 0.55;
      ctx.strokeStyle = '#7fe0d4';
      ctx.lineWidth = 2 + 8 * a;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(tp.x, tp.y);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  const dir = p.vx > 0 ? 1 : -1;
  ctx.strokeStyle = '#7fe0d4';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.shadowColor = '#1f8a8a';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(-dir * 46, Math.sin(p.t * 0.4) * 8);
  ctx.quadraticCurveTo(-dir * 10, -14, 0, 0);
  ctx.quadraticCurveTo(dir * 16, 12, dir * 34, -4);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-dir * 30, Math.sin(p.t * 0.4) * 6);
  ctx.quadraticCurveTo(0, -8, dir * 24, -2);
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(dir * 38, -4, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// drawWorld — satu frame penuh: stage, petarung, projectile, partikel, HUD,
// lalu layar judul / how-to / pemenang / jeda bila aktif.
// Mode ?shot= boleh memakai zoom kamera (game.shotZoom, pusat shotZoomX/Y):
// hanya dunia (stage + petarung + projectile + partikel) yang di-zoom, HUD
// dan layar judul/pemenang tetap ukuran penuh.
export function drawWorld(ctx, game) {
  ctx.save();
  if (game.shotZoom) {
    const z = game.shotZoom;
    const cx = game.shotZoomX ?? 640;
    const cy = game.shotZoomY ?? 500;
    ctx.translate(cx, cy);
    ctx.scale(z, z);
    ctx.translate(-cx, -cy);
  }
  drawGelanggangSenja(ctx, game.frame);
  // Petarung belakang dulu (yang kalah / lebih jauh) supaya overlap benar.
  const [a, b] = game.fighters;
  const order = a.x < b.x ? [a, b] : [b, a];
  // Gambar yang di belakang (kiri) dulu, lalu yang kanan — overlap natural.
  drawFighter(ctx, order[0], game.frame);
  drawFighter(ctx, order[1], game.frame);
  for (const p of game.projectiles) drawProjectile(ctx, p);
  drawParticles(ctx, game.particles);
  ctx.restore();

  if (game.screen === 'title') {
    drawTitleScreen(ctx, game);
    if (game.showHelp) drawHowToPlay(ctx);
    return;
  }
  drawHUD(ctx, game);
  if (game.showHelp) drawHowToPlay(ctx);
  if (game.paused) drawPaused(ctx);
  if (game.screen === 'winner') drawWinnerScreen(ctx, game);
}
