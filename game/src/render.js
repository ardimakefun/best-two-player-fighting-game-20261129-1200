// render.js — menggambar dunia: stage, kedua petarung (prosedural, tanpa aset),
// projectile, partikel, HUD. Petarung digambar dari segmen tubuh (kaki, badan,
// lengan, kepala) dengan pose yang berubah menurut state: idle, jalan, lompat,
// block, serang (tiap jenis gerakan beda pose), kena pukul, KO, menang.

import { drawGelanggangSenja } from './stage.js';
import { drawParticles } from './particles.js';
import { drawHUD, drawTitleScreen, drawHowToPlay, drawWinnerScreen, drawPaused } from './hud.js';
import { movePhase } from './moves.js';

const GROUND_Y = 600;

// taperedLimb — anggota badan terisi meruncing (pangkal w1 → ujung w2),
// ujung membulat, tanpa random. outline opsional: hanya garis di 2 sisi panjang.
function taperedLimb(ctx, x1, y1, x2, y2, w1, w2, color, outline) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const h1 = w1 / 2, h2 = w2 / 2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * h1, y1 + ny * h1);
  ctx.lineTo(x2 + nx * h2, y2 + ny * h2);
  ctx.lineTo(x2 - nx * h2, y2 - ny * h2);
  ctx.lineTo(x1 - nx * h1, y1 - ny * h1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); ctx.arc(x1, y1, h1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x2, y2, h2, 0, Math.PI * 2); ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1 + nx * h1, y1 + ny * h1);
    ctx.lineTo(x2 + nx * h2, y2 + ny * h2);
    ctx.moveTo(x1 - nx * h1, y1 - ny * h1);
    ctx.lineTo(x2 - nx * h2, y2 - ny * h2);
    ctx.stroke();
  }
}

// filledTorso — torso trapesium terisi (pinggang wHip → bahu wTop), outline gelap.
function filledTorso(ctx, hipX, hipY, topX, topY, wHip, wTop, color, outline) {
  const dx = topX - hipX, dy = topY - hipY;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(hipX + nx * wHip, hipY + ny * wHip);
  ctx.lineTo(topX + nx * wTop, topY + ny * wTop);
  ctx.lineTo(topX - nx * wTop, topY - ny * wTop);
  ctx.lineTo(hipX - nx * wHip, hipY - ny * wHip);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = shade(color, 0.35);
  ctx.beginPath();
  ctx.moveTo(hipX - nx * wHip * 0.5, hipY - ny * wHip * 0.5);
  ctx.lineTo(topX - nx * wTop * 0.5, topY - ny * wTop * 0.5);
  ctx.lineTo(topX - nx * wTop, topY - ny * wTop);
  ctx.lineTo(hipX - nx * wHip, hipY - ny * wHip);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (outline) {
    ctx.strokeStyle = outline; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.stroke();
  }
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

// shade — campur warna ke arah hitam (amt 0..1): bayangan dua-tone.
function shade(color, amt) {
  let r, g, b;
  if (color[0] === '#') {
    const n = parseInt(color.slice(1), 16);
    r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255;
  } else {
    [r, g, b] = color.match(/\d+/g).map(Number);
  }
  r = Math.round(r * (1 - amt)); g = Math.round(g * (1 - amt)); b = Math.round(b * (1 - amt));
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
    taperedLimb(ctx, hipX, hipY, hipX + dir * 18, feetY - h * 0.14, 18, 12, pal.cloth);
    taperedLimb(ctx, hipX + dir * 18, feetY - h * 0.14, hipX + dir * 30, feetY - h * 0.05, 12, 9, pal.skin);
    taperedLimb(ctx, hipX, hipY, hipX - dir * 14, feetY - h * 0.16, 18, 12, pal.dark);
    taperedLimb(ctx, hipX - dir * 14, feetY - h * 0.16, hipX - dir * 26, feetY - h * 0.08, 12, 9, pal.skin);
  } else if (f.attack && (f.attack.def.kind === 'kick' || f.attack.def.kind === 'spin')) {
    // Tendangan: kaki depan terentang ke arah lawan (Sinta medium/heavy).
    const ext = attackExtension(f);
    const kickY = feetY - h * 0.55;
    taperedLimb(ctx, hipX, hipY, backKneeX, kneeY, 18, 12, pal.dark);
    taperedLimb(ctx, backKneeX, kneeY, backFootX, feetY, 12, 9, pal.skin);
    taperedLimb(ctx, hipX, hipY, hipX + dir * (30 + ext * 95), kickY - ext * 10, 19, 13, pal.cloth);
    taperedLimb(ctx, hipX + dir * (30 + ext * 95), kickY - ext * 10, hipX + dir * (44 + ext * 118), kickY - ext * 14, 13, 9, pal.skin);
    // Busur gerak: jejak ayunan kaki saat tendangan terentang penuh.
    if (ext > 0.6) {
      const a0 = dir > 0 ? -0.9 : Math.PI - 0.15;
      const a1 = dir > 0 ? 0.15 : Math.PI + 0.9;
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = pal.accent;
      ctx.lineCap = 'round';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(hipX, hipY, 120, a0, a1);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hipX, hipY, 150, a0, a1);
      ctx.stroke();
      ctx.restore();
    }
    // Selendang Sinta berkibar saat tendangan.
    if (f.key === 'sinta') drawSash(ctx, hipX, hipY, dir, frame, pal);
  } else {
    taperedLimb(ctx, hipX, hipY, frontKneeX, kneeY, 18, 12, pal.cloth);
    taperedLimb(ctx, frontKneeX, kneeY, frontFootX, feetY, 12, 9, pal.skin);
    taperedLimb(ctx, hipX, hipY, backKneeX, kneeY, 18, 12, pal.dark);
    taperedLimb(ctx, backKneeX, kneeY, backFootX, feetY, 12, 9, pal.skin);
  }

  // --- BADAN (torso) ---
  const lean = f.state === 'hit' ? -0.28 * dir : f.state === 'attack' && f.attack ? 0.22 * dir : 0;
  const torsoTopX = hipX + lean * 40;
  filledTorso(ctx, hipX, hipY + 4, torsoTopX, shoulderY + crouch,
    lowStance ? 20 : 17, lowStance ? 26 : 22, pal.main, pal.dark);
  // Sabuk / ikat pinggang.
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 8;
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
  ctx.arc(headX, headY + crouch, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Ikat kepala: Jaka merah, Sinta teal + sanggul.
  ctx.fillStyle = pal.dark;
  ctx.fillRect(headX - 19, headY + crouch - 15, 38, 8);
  if (f.key === 'jaka') {
    // Ujung ikat kepala berkibar ke belakang.
    ctx.beginPath();
    ctx.moveTo(headX - dir * 18, headY + crouch - 10);
    ctx.lineTo(headX - dir * 38 - Math.sin(frame * 0.15) * 4, headY + crouch - 2);
    ctx.lineTo(headX - dir * 18, headY + crouch - 2);
    ctx.closePath();
    ctx.fillStyle = pal.main;
    ctx.fill();
  } else {
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(headX - dir * 8, headY + crouch - 18, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mata (dua, tegas ke arah lawan) + mulut.
  ctx.fillStyle = '#14101c';
  ctx.fillRect(headX + dir * 2 - 2, headY + crouch - 4, 5, 4);
  ctx.fillRect(headX + dir * 10 - 2, headY + crouch - 4, 5, 4);
  ctx.fillRect(headX + dir * 4, headY + crouch + 8, 8, 2);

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
    taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX + dir * 8, shoulderY - 52, 13, 10, pal.main);
    taperedLimb(ctx, torsoTopX + dir * 8, shoulderY - 52, torsoTopX + dir * 14, shoulderY - 78, 10, 7, pal.skin);
    taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX - dir * 16, elbowY + 6, 13, 10, pal.dark);
    return;
  }
  if (f.state === 'block') {
    // Kedua lengan vertikal di depan dada (guard baca jelas).
    taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX + dir * 26, shoulderY + 6, 13, 10, pal.main);
    taperedLimb(ctx, torsoTopX + dir * 26, shoulderY + 6, torsoTopX + dir * 30, shoulderY - 22, 10, 7, pal.skin);
    taperedLimb(ctx, torsoTopX, shoulderY + 4, torsoTopX + dir * 14, shoulderY + 10, 13, 10, pal.dark);
    taperedLimb(ctx, torsoTopX + dir * 14, shoulderY + 10, torsoTopX + dir * 18, shoulderY - 18, 10, 7, pal.skin);
    return;
  }
  if (f.state === 'hit') {
    taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX - dir * 22, shoulderY - 18, 13, 10, pal.main);
    taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX - dir * 12, shoulderY + 26, 13, 10, pal.dark);
    return;
  }
  if (f.attack) {
    const def = f.attack.def;
    const ext = attackExtension(f);
    if (def.kind === 'punch' || def.kind === 'lunge' || def.kind === 'slash') {
      // Lengan depan terentang ke arah lawan; lengan belakang di guard.
      const reach = 26 + ext * (def.kind === 'slash' ? 96 : def.kind === 'lunge' ? 88 : 62);
      const handY = shoulderY + 4 - ext * 6;
      taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX + dir * reach * 0.55, handY + 6, 13, 10, pal.main);
      taperedLimb(ctx, torsoTopX + dir * reach * 0.55, handY + 6, torsoTopX + dir * reach, handY, 10, 7, pal.skin);
      taperedLimb(ctx, torsoTopX, shoulderY + 4, torsoTopX - dir * 10, elbowY, 13, 10, pal.dark);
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
      taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX + dir * 26, shoulderY - 6, 13, 10, pal.main);
      taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX - dir * 26, shoulderY - 10, 13, 10, pal.dark);
      return;
    }
    if (def.kind === 'projectile') {
      // Kedua lengan mendorong ke depan melepas selendang.
      const reach = 30 + ext * 60;
      taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX + dir * reach, shoulderY - 4, 13, 10, pal.main);
      taperedLimb(ctx, torsoTopX, shoulderY + 4, torsoTopX + dir * reach * 0.8, shoulderY + 12, 13, 10, pal.dark);
      return;
    }
  }
  // Guard normal: lengan depan di depan dada, lengan belakang di pinggang.
  const sway = Math.sin(frame * 0.08 + f.side * 2) * 2;
  taperedLimb(ctx, torsoTopX, shoulderY, guardX, elbowY + sway, 13, 10, pal.main);
  taperedLimb(ctx, guardX, elbowY + sway, guardX + dir * 8, elbowY - 8 + sway, 10, 7, pal.skin);
  taperedLimb(ctx, torsoTopX, shoulderY + 4, torsoTopX - dir * 12, elbowY + 10, 13, 10, pal.dark);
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
  // Badan horizontal (terisi, outline gelap).
  taperedLimb(ctx, x - dir * 10, GROUND_Y - 16, x + dir * 46, GROUND_Y - 14, 30, 30, pal.main, pal.dark);
  // Kepala.
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.arc(x + dir * 62, GROUND_Y - 16, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = pal.dark;
  ctx.fillRect(x + dir * 48, GROUND_Y - 32, 30, 7);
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
  taperedLimb(ctx, x - dir * 10, GROUND_Y - 16, x - dir * 44, GROUND_Y - 30, 13, 9, pal.cloth);
  taperedLimb(ctx, x - dir * 44, GROUND_Y - 30, x - dir * 58, GROUND_Y - 8, 11, 8, pal.skin);
  taperedLimb(ctx, x - dir * 10, GROUND_Y - 16, x - dir * 30, GROUND_Y - 2, 13, 9, pal.dark);
  taperedLimb(ctx, x + dir * 20, GROUND_Y - 14, x + dir * 30, GROUND_Y - 34, 13, 9, pal.main);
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
