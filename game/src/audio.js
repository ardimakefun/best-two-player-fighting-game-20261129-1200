// audio.js — semua suara disintesis WebAudio, tanpa file audio eksternal.
// Pukulan (thump), block (tak), special (whoosh), KO (boom), dan loop musik
// latar pentatonik pelan ala gamelan. AudioContext dibuat saat gestur pertama
// (klik / tombol) — browser melarang audio sebelum interaksi.

export function createAudio() {
  return { ctx: null, musicTimer: null, musicStep: 0, muted: false };
}

export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return true;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    return true;
  } catch (e) {
    return false;
  }
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol || 0.2, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(audio, dur, vol, lowFreq) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime;
  const len = Math.floor(audio.ctx.sampleRate * dur);
  const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq || 800;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol || 0.3, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.ctx.destination);
  src.start(t0);
}

// playPunch — thump: noise rendah + sine turun. Makin besar damage, makin berat.
export function playPunch(audio, dmg) {
  if (!ensureAudio(audio)) return;
  const heavy = dmg >= 12;
  noiseBurst(audio, heavy ? 0.18 : 0.1, heavy ? 0.5 : 0.3, heavy ? 500 : 900);
  tone(audio, heavy ? 160 : 200, 0.12, 'sine', 0.35, 55);
}

// playBlock — bunyi "tak" kayu: square pendek nada tinggi.
export function playBlock(audio) {
  if (!ensureAudio(audio)) return;
  tone(audio, 950, 0.06, 'square', 0.12);
  tone(audio, 620, 0.05, 'square', 0.08);
}

// playSpecial — whoosh: sawtooth naik + noise.
export function playSpecial(audio) {
  if (!ensureAudio(audio)) return;
  tone(audio, 220, 0.35, 'sawtooth', 0.14, 880);
  noiseBurst(audio, 0.3, 0.18, 2400);
}

// playKO — boom: sine sangat rendah + noise panjang.
export function playKO(audio) {
  if (!ensureAudio(audio)) return;
  tone(audio, 90, 0.7, 'sine', 0.6, 32);
  noiseBurst(audio, 0.5, 0.4, 300);
  tone(audio, 440, 0.4, 'triangle', 0.1, 110);
}

// playJump — desir kecil saat lompat.
export function playJump(audio) {
  if (!ensureAudio(audio)) return;
  tone(audio, 300, 0.12, 'sine', 0.08, 520);
}

// startMusic — loop pentatonik pelan (slendro-ish): satu not tiap 0,45 detik,
// gong rendah tiap 8 not. Berhenti sendiri saat tab tidak aktif.
const SCALE = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3];
const MELODY = [0, 2, 4, 3, 5, 4, 2, 0, 0, 3, 5, 7, 5, 3, 2, 1];

export function startMusic(audio) {
  if (!ensureAudio(audio) || audio.musicTimer) return;
  audio.musicStep = 0;
  audio.musicTimer = window.setInterval(() => {
    if (document.hidden || audio.muted || !audio.ctx) return;
    const idx = MELODY[audio.musicStep % MELODY.length];
    tone(audio, SCALE[idx % SCALE.length], 0.5, 'triangle', 0.05);
    if (audio.musicStep % 8 === 0) tone(audio, 65.4, 1.2, 'sine', 0.12, 49);
    if (audio.musicStep % 4 === 2) tone(audio, 196, 0.3, 'sine', 0.04);
    audio.musicStep += 1;
  }, 450);
}

export function stopMusic(audio) {
  if (audio.musicTimer) {
    window.clearInterval(audio.musicTimer);
    audio.musicTimer = null;
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
