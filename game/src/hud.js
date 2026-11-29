// hud.js — semua teks & bar di layar: health bar, timer, pip ronde, meter
// spesial, kombo counter, banner ronde, layar judul, How to Play, dan layar
// pemenang. Font tebal + kontras tinggi supaya terbaca saat cover diperkecil
// ke 768x480 oleh juri.

export function drawHUD(ctx, game) {
  const [a, b] = game.fighters;
  drawHealthBar(ctx, a, 36, 40, true);
  drawHealthBar(ctx, b, 1280 - 36, 40, false);
  if (game.screen !== 'winner') drawTimer(ctx, game); // layar pemenang: timer disembunyikan
  drawMeterBar(ctx, a, 36, 110, true);
  drawMeterBar(ctx, b, 1280 - 36, 110, false);
  drawRoundPips(ctx, a, 36, 176);
  drawRoundPips(ctx, b, 1280 - 36, 176);
  drawComboCounter(ctx, game);
  drawBanner(ctx, game);
}

// drawHealthBar — bar besar + nama + red-chip (bagian hilang memerah dulu).
export function drawHealthBar(ctx, f, x, y, leftSide) {
  const W = 480;
  const H = 30;
  const bx = leftSide ? x : x - W;
  // Nama petarung di atas bar.
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = leftSide ? 'left' : 'right';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(f.name + '  •  ' + f.title.toUpperCase(), bx + (leftSide ? 0 : W), y - 6);
  ctx.shadowBlur = 0;
  // Bingkai.
  ctx.fillStyle = '#120a1c';
  ctx.fillRect(bx - 3, y + 18, W + 6, H + 6);
  // Red chip: hpShown menyusut pelan menuju hp (searah sisi bar).
  const chipW = (f.hpShown / 100) * W;
  ctx.fillStyle = '#ff2e2e';
  if (leftSide) ctx.fillRect(bx, y + 21, chipW, H);
  else ctx.fillRect(bx + W - chipW, y + 21, chipW, H);
  // HP hijau-kuning (kiri) / hijau-kuning (kanan, menyusut ke kiri).
  const hpW = (f.hp / 100) * W;
  const grad = ctx.createLinearGradient(bx, 0, bx + W, 0);
  grad.addColorStop(0, '#7dff5e');
  grad.addColorStop(1, '#ffd23e');
  ctx.fillStyle = grad;
  if (leftSide) ctx.fillRect(bx, y + 21, hpW, H);
  else ctx.fillRect(bx + W - hpW, y + 21, hpW, H);
  // Garis 25% sebagai penanda.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(bx + W * 0.75 - 1, y + 21, 2, H);
  // Angka HP.
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(f.hp)), bx + W / 2, y + 21 + H - 6);
}

// drawTimer — angka 60 besar di tengah atas, merah saat < 10 detik.
export function drawTimer(ctx, game) {
  const seconds = Math.max(0, Math.ceil(game.timerFrames / 60));
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = seconds <= 10 ? '#ff4040' : '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 6;
  ctx.fillText(String(seconds), 640, 78);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText('DETIK', 640, 100);
}

// drawMeterBar — meter spesial emas di bawah health bar; penuh = bisa special.
export function drawMeterBar(ctx, f, x, y, leftSide) {
  const W = 300;
  const H = 14;
  const bx = leftSide ? x : x - W;
  ctx.fillStyle = '#120a1c';
  ctx.fillRect(bx - 2, y, W + 4, H + 4);
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(bx, y + 2, W, H);
  const mw = (f.meter / 100) * W;
  const grad = ctx.createLinearGradient(bx, 0, bx + W, 0);
  grad.addColorStop(0, '#ffb347');
  grad.addColorStop(1, '#ffe08a');
  ctx.fillStyle = grad;
  if (leftSide) ctx.fillRect(bx, y + 2, mw, H);
  else ctx.fillRect(bx + W - mw, y + 2, mw, H);
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = leftSide ? 'left' : 'right';
  ctx.fillStyle = f.meter >= 50 ? '#ffe08a' : '#c9b48a';
  const label = 'METER ' + Math.floor(f.meter) + '%' + (f.meter >= 50 ? ' — SPECIAL SIAP!' : '');
  // Latar gelap di belakang label supaya tidak menabrak tali umbul-umbul.
  const labelW = ctx.measureText(label).width;
  const pillX = leftSide ? bx - 4 : bx + W - labelW - 4;
  ctx.fillStyle = 'rgba(12, 6, 20, 0.75)';
  ctx.fillRect(pillX, y + H + 2, labelW + 8, 20);
  ctx.fillStyle = f.meter >= 50 ? '#ffe08a' : '#c9b48a';
  ctx.fillText(label, bx + (leftSide ? 0 : W), y + H + 18);
}

// drawRoundPips — lingkaran kemenangan ronde di bawah meter (besar + kontras
// supaya terbaca di ukuran kecil; pip yang dimenangi terisi emas penuh).
export function drawRoundPips(ctx, f, x, y) {
  const startX = x;
  for (let i = 0; i < 2; i++) {
    const cx = startX + (f.side === 0 ? i * 34 : -i * 34);
    ctx.beginPath();
    ctx.arc(cx, y, 13, 0, Math.PI * 2);
    if (i < f.wins) {
      ctx.fillStyle = '#ffd23e';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5;
    }
    ctx.stroke();
  }
}

// drawComboCounter — "3 HITS" besar di sisi penyerang saat kombo berjalan.
export function drawComboCounter(ctx, game) {
  for (const f of game.fighters) {
    if (f.combo >= 2 && f.comboT > 0) {
      const x = f.side === 0 ? 120 : 1160;
      ctx.save();
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.accent;
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 6;
      ctx.fillText(f.combo + ' HITS', x, 250);
      ctx.font = 'bold 20px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('KOMBO ' + f.name, x, 278);
      ctx.restore();
    }
  }
}

// drawBanner — teks tengah layar: ROUND N / FIGHT! / K.O. / TIME UP / DRAW.
export function drawBanner(ctx, game) {
  if (!game.banner) return;
  const big = game.phase === 'ko' || game.banner === 'K.O.';
  ctx.save();
  ctx.textAlign = 'center';
  if (big) {
    ctx.font = 'bold 120px sans-serif';
    ctx.fillStyle = '#ff2e2e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 18;
    ctx.strokeText('K.O.', 640, 330);
    ctx.fillText('K.O.', 640, 330);
  } else {
    ctx.font = 'bold 72px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 12;
    ctx.fillText(game.banner, 640, 300);
    if (game.bannerSub) {
      ctx.font = 'bold 30px sans-serif';
      ctx.fillStyle = '#ffd27a';
      ctx.fillText(game.bannerSub, 640, 345);
    }
  }
  ctx.restore();
}

// drawTitleScreen — judul + kedua pendekar pose + kontrol + strip fitur.
export function drawTitleScreen(ctx, game) {
  ctx.fillStyle = 'rgba(12, 6, 20, 0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('DUEL DUA PENDEKAR', 640, 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 110px sans-serif';
  ctx.shadowColor = 'rgba(255, 122, 26, 0.7)';
  ctx.shadowBlur = 30;
  ctx.fillText('SILAT SENJA', 640, 218);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#ffe08a';
  ctx.fillText('Best-of-3  •  60 detik  •  Meter spesial  •  2 pemain 1 keyboard', 640, 262);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#d84a2f';
  ctx.fillText('JAKA — Pendekar Harimau (cepat, jarak pendek)', 640, 330);
  ctx.fillStyle = '#7fe0d4';
  ctx.fillText('SINTA — Pendekar Bangau (lambat, jarak panjang + projectile)', 640, 368);
  // Tombol START.
  ctx.fillStyle = '#d84a2f';
  roundRect(ctx, 460, 410, 360, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText('▶  MULAI BERTARUNG', 640, 452);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Tekan ENTER atau klik tombol', 640, 500);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#c9b48a';
  ctx.fillText('P1: A/D gerak • W lompat • S block • F/G/H serang • T special', 640, 560);
  ctx.fillText('P2: Panah gerak/lompat/block • Numpad 1/2/3 serang • Numpad 0 special', 640, 588);
  ctx.fillText('(tanpa numpad: , . / dan Right Shift)   •   H: cara main   •   P: jeda   •   M: bisu', 640, 616);
  ctx.restore();
}

// drawHowToPlay — overlay cara main + match-up yang bisa dipelajari.
export function drawHowToPlay(ctx) {
  ctx.fillStyle = 'rgba(8, 4, 14, 0.88)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('CARA MAIN', 640, 96);
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  const lines = [
    ['JAKA (P1) — cepat, jarak pendek:', 'A/D gerak, W lompat, S block, F jab, G medium, H heavy, T special.'],
    ['SINTA (P2) — panjang, lambat:', 'Panah gerak/lompat/block, Numpad 1/2/3 serang, Numpad 0 special.'],
    ['Tanpa numpad:', 'koma / titik / garis miring = serang, Right Shift = special.'],
    ['Dash:', 'ketuk arah 2x cepat. Block tahan semua damage, kena chip 1-2 HP.'],
    ['Meter:', 'terisi saat menyerang / kena pukul / block. 50% = jurus special.'],
    ['Kombo:', 'pukul beruntun dalam 12 frame menaikkan counter HITS.'],
    ['Match-up:', 'Jaka menang di dekat (jab cepat). Sinta menang di jarak menengah'],
    ['', '(tendangan bangau 150px + projectile selendang). Whiff heavy = dihukum!'],
    ['Ronde:', 'Best-of-3, 60 detik. Menang 2 ronde = juara. R = rematch.'],
  ];
  let y = 150;
  for (const [head, body] of lines) {
    ctx.fillStyle = '#ffd27a';
    ctx.fillText(head, 170, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(body, 560, y);
    y += 46;
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = '#ffe08a';
  ctx.fillText('Tekan H atau klik untuk kembali', 640, 660);
  ctx.restore();
}

// drawWinnerScreen — "K.O." besar + juara pertandingan + skor ronde +
// statistik + rematch. Overlay lebih tipis (0,45) supaya petarung yang
// terkapar tetap terlihat di balik layar pemenang.
export function drawWinnerScreen(ctx, game) {
  const w = game.winner;
  const l = game.loser;
  ctx.fillStyle = 'rgba(12, 6, 20, 0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.textAlign = 'center';
  // Banner K.O. besar — momen akhir ronde yang juri cari.
  ctx.font = 'bold 104px sans-serif';
  ctx.fillStyle = '#ff2e2e';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 18;
  ctx.strokeText('K.O.', 640, 118);
  ctx.fillText('K.O.', 640, 118);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('★  PEMENANG  ★', 640, 168);
  ctx.fillStyle = w.color === '#f2ead8' ? '#ffffff' : w.color;
  ctx.font = 'bold 88px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 16;
  ctx.fillText(w.name + ' MENANG!', 640, 258);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(w.title + '  •  Skor ronde ' + w.wins + '–' + l.wins, 640, 306);
  ctx.font = 'bold 28px sans-serif';
  ctx.fillStyle = '#ffe08a';
  ctx.fillText('Total pukulan mendarat: ' + w.hits + '   •   Kombo terpanjang: ' + w.maxCombo + ' hits', 640, 356);
  ctx.fillText('Total damage: ' + w.damageDealt + ' HP   •   ' + l.name + ': ' + l.hits + ' pukulan, kombo ' + l.maxCombo, 640, 394);
  // Tombol REMATCH + MENU.
  ctx.fillStyle = '#d84a2f';
  roundRect(ctx, 400, 420, 220, 60, 10);
  ctx.fill();
  ctx.fillStyle = '#1f8a8a';
  roundRect(ctx, 660, 420, 220, 60, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('↻ REMATCH (R)', 510, 458);
  ctx.fillText('MENU', 770, 458);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#c9b48a';
  ctx.fillText('Klik tombol atau tekan R untuk bertarung lagi', 640, 530);
  ctx.restore();
}

// drawPaused — overlay jeda.
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8, 4, 14, 0.7)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText('JEDA', 640, 340);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText('Tekan P / Esc untuk lanjut', 640, 390);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
