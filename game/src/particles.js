// particles.js — spark pukulan, spark block, debu, cincin kejut.
// Semua partikel procedural (canvas shapes), tanpa aset gambar.

export function createParticles() {
  return [];
}

// spawnHitSpark — bintang 8-sisi + serpihan warna penyerang di titik kontak.
// Ukuran ∝ damage: pukulan berat = spark besar.
export function spawnHitSpark(list, x, y, color, dmg) {
  const big = dmg >= 12;
  const count = big ? 14 : 9;
  list.push({ kind: 'star', x, y, life: big ? 16 : 12, maxLife: big ? 16 : 12, color, size: big ? 34 : 22 });
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const speed = 2 + Math.random() * (big ? 7 : 4.5);
    list.push({
      kind: 'shard', x, y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 1,
      life: 14 + Math.floor(Math.random() * 8), maxLife: 22,
      color: i % 3 === 0 ? '#ffffff' : color, size: 3 + Math.random() * 3,
    });
  }
}

// spawnBlockSpark — spark block biru-putih, kecil, + label "BLOCK" yang naik
// dan memudar supaya block terbaca sebagai block di screenshot statis.
export function spawnBlockSpark(list, x, y) {
  list.push({ kind: 'star', x, y, life: 10, maxLife: 10, color: '#7fd4ff', size: 16 });
  list.push({
    kind: 'label', text: 'BLOCK', x, y: y - 34,
    life: 26, maxLife: 26, color: '#bfe9ff', size: 24,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    list.push({
      kind: 'shard', x, y, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3,
      life: 10, maxLife: 10, color: '#bfe9ff', size: 2.5,
    });
  }
}

// spawnDust — debu kecil di kaki saat dash, mendarat, dan heavy whiff.
export function spawnDust(list, x, groundY, n) {
  for (let i = 0; i < (n || 4); i++) {
    list.push({
      kind: 'dust', x: x + (Math.random() - 0.5) * 40, y: groundY - 4 - Math.random() * 6,
      vx: (Math.random() - 0.5) * 1.6, vy: -0.4 - Math.random() * 0.8,
      life: 18 + Math.floor(Math.random() * 10), maxLife: 28,
      color: '#cbb89a', size: 5 + Math.random() * 5,
    });
  }
}

// spawnRing — cincin kejut mengembang untuk pukulan berat / special.
export function spawnRing(list, x, y, color) {
  list.push({ kind: 'ring', x, y, life: 14, maxLife: 14, color, size: 10 });
}

export function updateParticles(list) {
  for (const p of list) {
    p.life -= 1;
    if (p.kind === 'shard' || p.kind === 'dust') {
      p.x += p.vx || 0;
      p.y += p.vy || 0;
      if (p.kind === 'shard') p.vy += 0.25;
      if (p.kind === 'dust') { p.vx *= 0.96; p.size += 0.3; }
    }
    if (p.kind === 'label') p.y -= 0.6; // label BLOCK naik pelan
    if (p.kind === 'ring') p.size += 7;
  }
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].life <= 0) list.splice(i, 1);
  }
}

export function drawParticles(ctx, list) {
  for (const p of list) {
    const alpha = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'star') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate((p.maxLife - p.life) * 0.12);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      drawStarShape(ctx, p.size);
      ctx.restore();
    } else if (p.kind === 'shard') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.restore();
    } else if (p.kind === 'dust') {
      ctx.save();
      ctx.globalAlpha = alpha * 0.55;
      ctx.fillStyle = '#cbb89a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.kind === 'ring') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'label') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha * 1.5);
      ctx.font = 'bold ' + p.size + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(6, 20, 40, 0.9)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }
}

function drawStarShape(ctx, r) {
  ctx.beginPath();
  const spikes = 8;
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.38;
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
