// render.js — menggambar dunia: stage, kedua petarung (prosedural, tanpa aset),
// projectile, partikel, HUD. Petarung digambar dari segmen tubuh (kaki, badan,
// lengan, kepala) dengan pose yang berubah menurut state: idle, jalan, lompat,
// block, serang (tiap jenis gerakan beda pose), kena pukul, KO, menang.

import { drawGelanggangSenja } from './stage.js';
import { drawParticles } from './particles.js';
import { drawHUD, drawTitleScreen, drawHowToPlay, drawWinnerScreen, drawPaused } from './hud.js';
import { movePhase } from './moves.js';

const GROUND_Y = 600;

// Outline anggota badan (N6): gelap, alpha 0.75.
const LIMB_OUTLINE = 'rgba(20,16,28,0.75)';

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
    ctx.strokeStyle = outline; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1 + nx * h1, y1 + ny * h1);
    ctx.lineTo(x2 + nx * h2, y2 + ny * h2);
    ctx.moveTo(x1 - nx * h1, y1 - ny * h1);
    ctx.lineTo(x2 - nx * h2, y2 - ny * h2);
    ctx.stroke();
  }
}

// filledTorso — torso trapesium terisi (pinggang wHip → bahu wTop), outline gelap.
// Isi gradien silinder (gelap di belakang → warna penuh di depan) + rim light
// hangat di tepi depan.
function filledTorso(ctx, hipX, hipY, topX, topY, wHip, wTop, color, outline) {
  const dx = topX - hipX, dy = topY - hipY;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const midX = (hipX + topX) / 2, midY = (hipY + topY) / 2;
  const w = (wHip + wTop) / 2;
  const grad = ctx.createLinearGradient(midX - nx * w, midY - ny * w, midX + nx * w, midY + ny * w);
  grad.addColorStop(0.00, shade(color, 0.42));
  grad.addColorStop(0.38, shade(color, 0.16));
  grad.addColorStop(0.78, color);
  grad.addColorStop(1.00, color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(hipX + nx * wHip, hipY + ny * wHip);
  ctx.lineTo(topX + nx * wTop, topY + ny * wTop);
  ctx.lineTo(topX - nx * wTop, topY - ny * wTop);
  ctx.lineTo(hipX - nx * wHip, hipY - ny * wHip);
  ctx.closePath();
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.stroke();
  }
  // Rim light hangat di tepi depan torso.
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = '#ffe4b5';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hipX + nx * wHip, hipY + ny * wHip);
  ctx.lineTo(topX + nx * wTop, topY + ny * wTop);
  ctx.stroke();
  ctx.restore();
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
    taperedLimb(ctx, hipX, hipY, hipX + dir * 18, feetY - h * 0.14, 20, 14, pal.cloth, LIMB_OUTLINE);
    taperedLimb(ctx, hipX + dir * 18, feetY - h * 0.14, hipX + dir * 30, feetY - h * 0.05, 15, 11, pal.skin, LIMB_OUTLINE);
    taperedLimb(ctx, hipX, hipY, hipX - dir * 14, feetY - h * 0.16, 20, 14, pal.dark, LIMB_OUTLINE);
    taperedLimb(ctx, hipX - dir * 14, feetY - h * 0.16, hipX - dir * 26, feetY - h * 0.08, 15, 11, pal.skin, LIMB_OUTLINE);
  } else if (f.attack && (f.attack.def.kind === 'kick' || f.attack.def.kind === 'spin')) {
    // Tendangan: kaki depan terentang ke arah lawan (Sinta medium/heavy).
    const ext = attackExtension(f);
    const kickY = feetY - h * 0.55;
    taperedLimb(ctx, hipX, hipY, backKneeX, kneeY, 20, 14, pal.dark, LIMB_OUTLINE);
    taperedLimb(ctx, backKneeX, kneeY, backFootX, feetY, 15, 11, pal.skin, LIMB_OUTLINE);
    taperedLimb(ctx, hipX, hipY, hipX + dir * (30 + ext * 95), kickY - ext * 10, 21, 15, pal.cloth, LIMB_OUTLINE);
    taperedLimb(ctx, hipX + dir * (30 + ext * 95), kickY - ext * 10, hipX + dir * (44 + ext * 118), kickY - ext * 14, 15, 11, pal.skin, LIMB_OUTLINE);
    // Busur gerak: jejak ayunan kaki saat tendangan terentang penuh.
    if (ext > 0.6) {
      const a0 = dir > 0 ? -0.9 : Math.PI - 0.15;
      const a1 = dir > 0 ? 0.15 : Math.PI + 0.9;
      // Busur tengah putih: 60% ujung depan ayunan (ke arah lawan).
      const midA0 = a0 + (a1 - a0) * 0.4;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = pal.accent;
      ctx.shadowColor = pal.accent;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(hipX, hipY, 120, a0, a1);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(hipX, hipY, 150, a0, a1);
      ctx.stroke();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hipX, hipY, 134, midA0, a1);
      ctx.stroke();
      ctx.restore();
    }
    // Selendang Sinta berkibar saat tendangan.
    if (f.key === 'sinta') drawSash(ctx, hipX, hipY, dir, frame, pal);
  } else {
    // Kaki depan terangkat 10px saat kena pukul (recoil, N5).
    const frontFootY = f.state === 'hit' ? feetY - 10 : feetY;
    taperedLimb(ctx, hipX, hipY, frontKneeX, kneeY, 20, 14, pal.cloth, LIMB_OUTLINE);
    taperedLimb(ctx, frontKneeX, kneeY, frontFootX, frontFootY, 15, 11, pal.skin, LIMB_OUTLINE);
    taperedLimb(ctx, hipX, hipY, backKneeX, kneeY, 20, 14, pal.dark, LIMB_OUTLINE);
    taperedLimb(ctx, backKneeX, kneeY, backFootX, feetY, 15, 11, pal.skin, LIMB_OUTLINE);
  }

  // --- BADAN (torso) ---
  const lean = f.state === 'hit' ? -0.48 * dir : f.state === 'attack' && f.attack ? 0.22 * dir : 0;
  const torsoTopX = hipX + lean * 40;
  filledTorso(ctx, hipX, hipY + 4, torsoTopX, shoulderY + crouch,
    lowStance ? 20 : 17, lowStance ? 26 : 22, pal.main, pal.dark);
  // Kerah V silat: dua stroke dari bahu ke tengah dada + trim accent.
  const chestY = shoulderY + crouch + (hipY - (shoulderY + crouch)) * 0.45;
  const wTopHere = lowStance ? 26 : 22;
  ctx.strokeStyle = shade(pal.main, 0.45);
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(torsoTopX - wTopHere * 0.7, shoulderY + crouch);
  ctx.lineTo(torsoTopX, chestY);
  ctx.lineTo(torsoTopX + wTopHere * 0.7, shoulderY + crouch);
  ctx.stroke();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(torsoTopX - wTopHere * 0.7, shoulderY + crouch - 2);
  ctx.lineTo(torsoTopX, chestY - 2);
  ctx.lineTo(torsoTopX + wTopHere * 0.7, shoulderY + crouch - 2);
  ctx.stroke();
  // Lipatan pinggang: 2 garis pendek di atas sabuk.
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = shade(pal.main, 0.3);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(hipX - 12, hipY - 2);
  ctx.lineTo(hipX + 2, hipY + 1);
  ctx.moveTo(hipX - 10, hipY - 10);
  ctx.lineTo(hipX + 4, hipY - 7);
  ctx.stroke();
  ctx.restore();
  // Sabuk / ikat pinggang.
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(hipX - 13, hipY + 2);
  ctx.lineTo(hipX + 13, hipY + 2);
  ctx.stroke();
  // Trim gelap di atas/bawah sabuk + simpul selendang menggantung.
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(hipX - 13, hipY - 3);
  ctx.lineTo(hipX + 13, hipY - 3);
  ctx.moveTo(hipX - 13, hipY + 7);
  ctx.lineTo(hipX + 13, hipY + 7);
  ctx.stroke();
  ctx.fillStyle = pal.dark;
  ctx.beginPath();
  ctx.moveTo(hipX - 6, hipY + 6);
  ctx.lineTo(hipX + 6, hipY + 6);
  ctx.lineTo(hipX + 2, hipY + 24);
  ctx.lineTo(hipX - 2, hipY + 24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (f.key === 'sinta') drawSash(ctx, hipX, hipY, dir, frame, pal);

  // --- LENGAN ---
  drawArms(ctx, f, pal, shoulderY + crouch, torsoTopX, frame, dir);

  // --- KEPALA + ikat kepala ---
  // Saat 'hit': kepala mundur 10px ke belakang + miring -0.25*dir (recoil, N5).
  const headRot = f.state === 'hit' ? -0.25 * dir : 0;
  const headX = torsoTopX + lean * 12 + (f.state === 'hit' ? -dir * 10 : 0);
  const headCY = headY + crouch;
  ctx.save();
  ctx.translate(headX, headCY);
  ctx.rotate(headRot);
  ctx.translate(-headX, -headCY);
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.arc(headX, headCY, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Bayangan sabit di 40% belakang kepala.
  ctx.save();
  ctx.beginPath();
  ctx.arc(headX, headCY, 19, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(20,16,28,0.22)';
  ctx.beginPath();
  ctx.ellipse(headX - dir * 12, headCY, 16, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Ikat kepala: Jaka merah, Sinta teal + sanggul.
  ctx.fillStyle = pal.dark;
  ctx.fillRect(headX - 19, headCY - 15, 38, 8);
  if (f.key === 'jaka') {
    // Ujung ikat kepala berkibar ke belakang.
    ctx.beginPath();
    ctx.moveTo(headX - dir * 18, headCY - 10);
    ctx.lineTo(headX - dir * 38 - Math.sin(frame * 0.15) * 4, headCY - 2);
    ctx.lineTo(headX - dir * 18, headCY - 2);
    ctx.closePath();
    ctx.fillStyle = pal.main;
    ctx.fill();
  } else {
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(headX - dir * 8, headCY - 18, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wajah reaktif menurut state (N4).
  const eyeY = headCY - 4;
  const eye1X = headX + dir * 2;   // mata belakang
  const eye2X = headX + dir * 10;  // mata depan
  const mouthX = headX + dir * 4;
  const mouthY = headCY + 8;
  if (f.state === 'hit' && !f.blocking) {
    // Mata menyipit >< + mulut meringis.
    ctx.strokeStyle = '#14101c';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(eye2X - 3, eyeY - 2);
    ctx.lineTo(eye2X + 2, eyeY);
    ctx.lineTo(eye2X - 3, eyeY + 2);
    ctx.moveTo(eye1X + 3, eyeY - 2);
    ctx.lineTo(eye1X - 2, eyeY);
    ctx.lineTo(eye1X + 3, eyeY + 2);
    ctx.stroke();
    ctx.fillStyle = '#14101c';
    ctx.fillRect(mouthX - 1, mouthY, 9, 4);
  } else if (f.state === 'block') {
    // Alis datar berkerut + mata menyempit 6x2.5.
    ctx.strokeStyle = '#14101c';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(eye1X - 3, eyeY - 2);
    ctx.lineTo(eye1X + 4, eyeY - 2);
    ctx.moveTo(eye2X - 3, eyeY - 2);
    ctx.lineTo(eye2X + 4, eyeY - 2);
    ctx.stroke();
    ctx.fillStyle = '#14101c';
    ctx.fillRect(eye1X - 3, eyeY - 1, 6, 2.5);
    ctx.fillRect(eye2X - 3, eyeY - 1, 6, 2.5);
    ctx.fillRect(mouthX, mouthY, 8, 2);
  } else {
    // Default/attack: sclera + pupil + alis miring.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(eye1X - 3, eyeY, 6, 4);
    ctx.fillRect(eye2X - 3, eyeY, 6, 4);
    ctx.fillStyle = '#14101c';
    ctx.fillRect(eye1X - 1 + dir, eyeY + 0.5, 3, 3);
    ctx.fillRect(eye2X - 1 + dir, eyeY + 0.5, 3, 3);
    // Alis miring (ujung dekat hidung lebih rendah), di celah antara
    // ikat kepala dan mata.
    ctx.strokeStyle = '#14101c';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(eye1X - dir * 3, eyeY - 3);
    ctx.lineTo(eye1X + dir * 4, eyeY - 1);
    ctx.moveTo(eye2X - dir * 3, eyeY - 3);
    ctx.lineTo(eye2X + dir * 4, eyeY - 1);
    ctx.stroke();
    if (f.state === 'attack') {
      // Teriakan terbuka + garis gigi atas.
      ctx.fillStyle = '#14101c';
      ctx.fillRect(mouthX, mouthY - 1, 8, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mouthX + 2, mouthY - 1, 4, 1.5);
    } else {
      ctx.fillStyle = '#14101c';
      ctx.fillRect(mouthX, mouthY, 8, 2);
    }
  }
  ctx.restore();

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
    taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX + dir * 8, shoulderY - 52, 14, 11, pal.main, LIMB_OUTLINE);
    taperedLimb(ctx, torsoTopX + dir * 8, shoulderY - 52, torsoTopX + dir * 14, shoulderY - 78, 11, 8, pal.skin, LIMB_OUTLINE);
    taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX - dir * 16, elbowY + 6, 14, 11, pal.dark, LIMB_OUTLINE);
    return;
  }
  if (f.state === 'block') {
    // Kedua lengan vertikal di depan dada (guard baca jelas).
    taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX + dir * 26, shoulderY + 6, 14, 11, pal.main, LIMB_OUTLINE);
    taperedLimb(ctx, torsoTopX + dir * 26, shoulderY + 6, torsoTopX + dir * 30, shoulderY - 22, 11, 8, pal.skin, LIMB_OUTLINE);
    taperedLimb(ctx, torsoTopX, shoulderY + 4, torsoTopX + dir * 14, shoulderY + 10, 14, 11, pal.dark, LIMB_OUTLINE);
    taperedLimb(ctx, torsoTopX + dir * 14, shoulderY + 10, torsoTopX + dir * 18, shoulderY - 18, 11, 8, pal.skin, LIMB_OUTLINE);
    return;
  }
  if (f.state === 'hit') {
    // Lengan belakang terlempar ke belakang/atas, lengan depan terangkat defensif.
    taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX - dir * 32, shoulderY - 34, 14, 11, pal.main, LIMB_OUTLINE);
    taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX + dir * 10, shoulderY - 28, 14, 11, pal.dark, LIMB_OUTLINE);
    return;
  }
  if (f.attack) {
    const def = f.attack.def;
    const ext = attackExtension(f);
    if (def.kind === 'punch' || def.kind === 'lunge' || def.kind === 'slash') {
      // Lengan depan terentang ke arah lawan; lengan belakang di guard.
      const reach = 26 + ext * (def.kind === 'slash' ? 96 : def.kind === 'lunge' ? 88 : 62);
      const handY = shoulderY + 4 - ext * 6;
      taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX + dir * reach * 0.55, handY + 6, 14, 11, pal.main, LIMB_OUTLINE);
      taperedLimb(ctx, torsoTopX + dir * reach * 0.55, handY + 6, torsoTopX + dir * reach, handY, 11, 8, pal.skin, LIMB_OUTLINE);
      taperedLimb(ctx, torsoTopX, shoulderY + 4, torsoTopX - dir * 10, elbowY, 14, 11, pal.dark, LIMB_OUTLINE);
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
      taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX + dir * 26, shoulderY - 6, 14, 11, pal.main, LIMB_OUTLINE);
      taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX - dir * 26, shoulderY - 10, 14, 11, pal.dark, LIMB_OUTLINE);
      return;
    }
    if (def.kind === 'projectile') {
      // Kedua lengan mendorong ke depan melepas selendang.
      const reach = 30 + ext * 60;
      taperedLimb(ctx, torsoTopX, shoulderY, torsoTopX + dir * reach, shoulderY - 4, 14, 11, pal.main, LIMB_OUTLINE);
      taperedLimb(ctx, torsoTopX, shoulderY + 4, torsoTopX + dir * reach * 0.8, shoulderY + 12, 14, 11, pal.dark, LIMB_OUTLINE);
      return;
    }
  }
  // Guard normal: lengan depan di depan dada, lengan belakang di pinggang.
  const sway = Math.sin(frame * 0.08 + f.side * 2) * 2;
  taperedLimb(ctx, torsoTopX, shoulderY, guardX, elbowY + sway, 14, 11, pal.main, LIMB_OUTLINE);
  taperedLimb(ctx, guardX, elbowY + sway, guardX + dir * 8, elbowY - 8 + sway, 11, 8, pal.skin, LIMB_OUTLINE);
  taperedLimb(ctx, torsoTopX, shoulderY + 4, torsoTopX - dir * 12, elbowY + 10, 14, 11, pal.dark, LIMB_OUTLINE);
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
  // Under-stroke gelap dulu (kontras di atas matahari).
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#3b0d0c';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(x, y, 56, -1.1, 1.1);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = 11;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(x, y, 64, -1.1, 1.1);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, 48, -0.9, 0.9);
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

// drawSkyExtras — pita awan senja + ridge jauh (dunia y 340-432).
// Digambar di render.js setelah stage, sebelum fighter; ikut zoom kamera.
// Koordinat TETAP (deterministik). Bunting dilewati (drawFlagLine di stage.js).
function drawSkyExtras(ctx) {
  // Ridge jauh: siluet gelap dangkal di belakang matahari.
  ctx.fillStyle = 'rgba(42,22,48,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 432);
  ctx.lineTo(0, 420);
  ctx.quadraticCurveTo(200, 396, 420, 415);
  ctx.quadraticCurveTo(640, 398, 860, 417);
  ctx.quadraticCurveTo(1080, 400, 1280, 421);
  ctx.lineTo(1280, 432);
  ctx.closePath();
  ctx.fill();
  // 3 pita awan senja.
  const clouds = [
    { x: 300, y: 340, rx: 180, ry: 14 },
    { x: 750, y: 375, rx: 220, ry: 16 },
    { x: 1050, y: 405, rx: 160, ry: 13 },
  ];
  for (const c of clouds) {
    ctx.fillStyle = 'rgba(74,37,64,0.32)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Rim bawah hangat.
    ctx.strokeStyle = 'rgba(245,155,66,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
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
  // Langit terisi (awan + ridge) — di belakang fighter, ikut zoom.
  drawSkyExtras(ctx);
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
