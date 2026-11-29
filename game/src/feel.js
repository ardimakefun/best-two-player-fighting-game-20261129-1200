// feel.js — hitstop, screen shake, KO slow-mo, flash.
// Hitstop: kedua petarung beku beberapa frame saat pukulan mendarat —
// pukulan terasa "nempel". KO slow-mo 0,25x selama 1,2 detik.

export function createFeel() {
  return {
    hitstop: 0,        // frame tersisa beku
    shakeMag: 0,       // kekuatan shake saat ini
    shakeT: 0,         // frame shake tersisa
    slowmo: 1,         // pengali kecepatan (1 normal, 0.25 saat KO)
    slowmoT: 0,        // frame slow-mo tersisa (dihitung waktu nyata, 60/detik)
    slowmoTick: 0,     // penghitung tick untuk skip 3 dari 4 tick saat slow-mo
  };
}

// applyHitstop — beku N frame (dipakai resolveHit: jab 4, heavy 9, special 12).
export function applyHitstop(feel, frames) {
  if (frames > feel.hitstop) feel.hitstop = frames;
}

// applyScreenShake — goyang layar, decay cepat (heavy 4px, special 7px, KO 10px).
export function applyScreenShake(feel, magnitude) {
  if (magnitude > feel.shakeMag) feel.shakeMag = magnitude;
  feel.shakeT = 12;
}

// startKOSlowMo — 0,25x selama 72 frame waktu nyata (1,2 detik) + "K.O." + shake.
// slowmoT dihitung per tick waktu nyata (updateFeel dipanggil tiap tick 60 fps
// di stepGame), sementara dunia hanya maju 1 dari 4 tick — jadi 72 frame di sini
// benar-benar 1,2 detik, bukan 72 tick dunia.
export function startKOSlowMo(feel) {
  feel.slowmo = 0.25;
  feel.slowmoT = 72;
  feel.slowmoTick = 0;
}

// updateFeel — majukan timer feel; kembalikan pengali waktu frame ini.
export function updateFeel(feel) {
  if (feel.hitstop > 0) feel.hitstop -= 1;
  if (feel.shakeT > 0) {
    feel.shakeT -= 1;
    if (feel.shakeT === 0) feel.shakeMag = 0;
  }
  if (feel.slowmoT > 0) {
    feel.slowmoT -= 1;
    if (feel.slowmoT === 0) feel.slowmo = 1;
  }
  return feel.slowmo;
}

// shakeOffset — pergeseran acak frame ini (0 bila tidak shake).
export function shakeOffset(feel) {
  if (feel.shakeMag <= 0) return { x: 0, y: 0 };
  const m = feel.shakeMag * (feel.shakeT / 12);
  return {
    x: (Math.random() - 0.5) * 2 * m,
    y: (Math.random() - 0.5) * 2 * m,
  };
}

// flashFighter — petarung kena pukul flash putih 3 frame.
export function flashFighter(f) {
  f.flash = 3;
}
