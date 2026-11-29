// stage.js — Gelanggang Senja: arena tanah desa saat matahari terbenam.
// Prinsip: stage GELAP & redup, sprite TERANG — stage tidak pernah melawan
// sprite. Langit gradasi jingga-ungu gelap, matahari rendah, rumah siluet,
// umbul-umbul, penonton siluet di tepi, lantai tanah + garis gelanggang.

export function drawGelanggangSenja(ctx, t) {
  const W = 1280;
  const H = 720;
  const groundY = 600;

  // Langit senja: ungu gelap di atas, jingga redup di cakrawala.
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#1d1230');
  sky.addColorStop(0.45, '#4a2340');
  sky.addColorStop(0.75, '#8a3b2e');
  sky.addColorStop(1, '#c96a2e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, groundY);

  // Matahari terbenam: cakram jingga besar, setengah tenggelam.
  ctx.save();
  ctx.fillStyle = '#ff9a3c';
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(640, 520, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(640, 520, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Awan tipis.
  ctx.fillStyle = 'rgba(40, 20, 50, 0.55)';
  drawCloud(ctx, 180, 150, 150);
  drawCloud(ctx, 980, 110, 190);
  drawCloud(ctx, 520, 90, 120);

  // Siluet rumah desa + atap joglo di cakrawala.
  ctx.fillStyle = '#241430';
  drawHouse(ctx, 40, groundY, 210, 110);
  drawHouse(ctx, 280, groundY, 170, 88);
  drawHouse(ctx, 1010, groundY, 190, 96);
  drawHouse(ctx, 830, groundY, 150, 78);
  // Atap joglo tengah (di belakang matahari, rendah).
  ctx.beginPath();
  ctx.moveTo(560, groundY - 70);
  ctx.lineTo(640, groundY - 128);
  ctx.lineTo(720, groundY - 70);
  ctx.closePath();
  ctx.fill();

  // Pohon kelapa siluet di kiri-kanan.
  drawPalm(ctx, 130, groundY, 1);
  drawPalm(ctx, 1160, groundY, -1);

  // Umbul-umbul: tali + bendera panjang warna-warni redup, bergoyang pelan.
  drawFlagLine(ctx, 0, 120, 1280, 150, t);
  drawFlagLine(ctx, 0, 210, 1280, 235, t + 40);

  // Lantai tanah.
  const ground = ctx.createLinearGradient(0, groundY, 0, H);
  ground.addColorStop(0, '#6b4a2f');
  ground.addColorStop(1, '#3d2716');
  ctx.fillStyle = ground;
  ctx.fillRect(0, groundY, W, H - groundY);
  // Garis gelanggang putih tipis.
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(640, 668, 470, 34, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(170, 668);
  ctx.lineTo(1110, 668);
  ctx.stroke();
  // Noda tanah + rumput liar di tepi.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let i = 0; i < 26; i++) {
    const x = ((i * 137) % 1240) + 20;
    ctx.beginPath();
    ctx.ellipse(x, 640 + ((i * 53) % 60), 18 + (i % 3) * 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Penonton siluet gelap di tepi kiri-kanan (duduk, menonton).
  ctx.fillStyle = '#1a0f24';
  for (let i = 0; i < 5; i++) drawSpectator(ctx, 36 + i * 30, groundY + 4, 0.8 + (i % 2) * 0.15);
  for (let i = 0; i < 5; i++) drawSpectator(ctx, 1214 - i * 30, groundY + 4, 0.8 + (i % 2) * 0.15);

  // Vignette: tepi gelap supaya mata ke tengah arena.
  const vg = ctx.createRadialGradient(640, 360, 320, 640, 360, 760);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(10,4,18,0.5)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function drawCloud(ctx, x, y, w) {
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, 14, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.22, y + 8, w / 3, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.22, y + 8, w / 3, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHouse(ctx, x, groundY, w, h) {
  ctx.fillRect(x, groundY - h, w, h);
  ctx.beginPath();
  ctx.moveTo(x - 12, groundY - h);
  ctx.lineTo(x + w / 2, groundY - h - 46);
  ctx.lineTo(x + w + 12, groundY - h);
  ctx.closePath();
  ctx.fill();
  // Jendela hangat satu-dua.
  ctx.fillStyle = '#ffb347';
  ctx.globalAlpha = 0.85;
  ctx.fillRect(x + w * 0.2, groundY - h + 26, 16, 20);
  ctx.fillRect(x + w * 0.6, groundY - h + 26, 16, 20);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#241430';
}

function drawPalm(ctx, x, groundY, dir) {
  ctx.strokeStyle = '#1c1026';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.quadraticCurveTo(x + dir * 22, groundY - 90, x + dir * 44, groundY - 150);
  ctx.stroke();
  ctx.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    const a = -0.4 - i * 0.45;
    ctx.beginPath();
    ctx.moveTo(x + dir * 44, groundY - 150);
    ctx.quadraticCurveTo(
      x + dir * 44 + Math.cos(a + dir * 0.6) * 60,
      groundY - 150 + Math.sin(a) * 44,
      x + dir * 44 + Math.cos(a) * 92,
      groundY - 150 + Math.sin(a) * 78 + 26
    );
    ctx.stroke();
  }
}

function drawFlagLine(ctx, x0, y0, x1, y1, t) {
  ctx.strokeStyle = 'rgba(20, 10, 26, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(640, Math.max(y0, y1) + 46, x1, y1);
  ctx.stroke();
  const colors = ['#d84a2f', '#f2c14e', '#1f8a8a', '#e8e0c8', '#b03a5b'];
  const n = 16;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const x = x0 + (x1 - x0) * u;
    const y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 44;
    const sway = Math.sin(t * 0.05 + i * 0.9) * 4;
    ctx.fillStyle = colors[i % colors.length];
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - 7, y);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x + sway, y + 34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSpectator(ctx, x, groundY, s) {
  ctx.beginPath();
  ctx.arc(x, groundY - 26 * s, 9 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 13 * s, groundY);
  ctx.quadraticCurveTo(x, groundY - 24 * s, x + 13 * s, groundY);
  ctx.closePath();
  ctx.fill();
}
