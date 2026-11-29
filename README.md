# SILAT SENJA — Duel Dua Pendekar

[![make.fun rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ardimakefun/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_campaign=best-two-player-fighting-game-20261129-1200)
[![make.fun reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ardimakefun/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_campaign=best-two-player-fighting-game-20261129-1200)
[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_campaign=best-two-player-fighting-game-20261129-1200)

Game fighting 2 pemain di satu keyboard, bertema pencak silat Indonesia — dibuat untuk bounty [Make the best two-player fighting game](https://make.fun/c/best-two-player-fighting-game-20261129-1200) ($100, top 50).

## Cara main

Buka `game/index.html` lewat server statis apa pun (mis. `node serve.ts` lalu http://localhost:8080), atau `python3 -m http.server` di folder `game/`. Tanpa network, tanpa build step, vanilla canvas 2D.

| Aksi | P1 — JAKA (Pendekar Harimau) | P2 — SINTA (Pendekar Bangau) |
|---|---|---|
| Gerak / lompat / block | A / D, W, S | Panah ←/→, ↑, ↓ |
| Jab / medium / heavy | F / G / H | Numpad 1 / 2 / 3 |
| Special (meter 50%) | T | Numpad 0 |
| Dash | ketuk A/D 2× | ketuk ←/→ 2× |

Tanpa numpad: `,` `.` `/` = serang P2, Right Shift = special P2. Enter: mulai. H: cara main. P: jeda. M: bisu. R: rematch. Klik mouse untuk tombol menu.

## Match-up yang bisa dipelajari

- **JAKA** — cepat, jangkauan pendek, recovery cepat. Menang di dekat: jab 5 frame startup, kombo jab→jab→medium.
- **SINTA** — lambat, jangkauan panjang, satu-satunya pemilik projectile (Selendang Senja). Menang di jarak menengah: tendangan bangau 150 px, heavy 170 px — tapi whiff heavy (28 frame recovery) = hukuman berat.

## Sistem

- **Best-of-3**, timer 60 detik, pip kemenangan, KO slow-mo 0,25× + "K.O." + shake, layar pemenang + statistik + rematch instan.
- **Meter spesial** (emas, di bawah health bar): terisi saat menyerang (+8/hit), kena pukul (+4), block (+3). 50% = jurus special — Jaka: Cakar Senja 3-hit 16 dmg; Sinta: projectile selendang 15 dmg, terbang 260 px lalu hilang, cooldown 4 detik.
- **Kombo counter** (jendela 12 frame), **chip damage** saat block (1–2 HP), **block spark biru + label "BLOCK"**, **hitstop** 4–12 frame, **hit spark** warna karakter di titik kontak, **screen shake**, **flash terang** (warna petarung tetap terjaga), **debu** dash/mendarat.
- **Audio synth WebAudio** (tanpa file): thump, tak block, whoosh special, boom KO, loop pentatonik pelan.

## Struktur source

Satu tugas per file, nama = tugasnya (vanilla JS, tanpa library):

```
game/
  index.html        — canvas 1280×720, load script, tanpa network
  src/main.js       — startGame, gameLoop, switchScreen, mode ?shot=
  src/fighters.js   — createJaka, createSinta, FIGHTER_STATS
  src/moves.js      — MOVE_LIST, canUseMove, moveHitbox
  src/combat.js     — resolveHit, applyDamage, applyBlock, applyChipDamage, checkKO
  src/rounds.js     — startRound, endRound, checkTimeout, awardRoundWin
  src/input.js      — readKeys, P1_CONTROLS, P2_CONTROLS, inputBuffer, isDash
  src/render.js     — drawFighter, drawStage, drawHUD, drawHealthBar, drawTimer
  src/particles.js  — spawnHitSpark, spawnBlockSpark, spawnDust, updateParticles
  src/feel.js       — applyHitstop, applyScreenShake, startKOSlowMo, flashFighter
  src/audio.js      — playPunch, playBlock, playSpecial, playKO, startMusic
  src/stage.js      — drawGelanggangSenja (langit senja, umbul-umbul, penonton)
  src/hud.js        — updateHealthBars, updateMeter, showComboCounter, showRoundBanner
```

Screenshot deterministik: `?shot=title|cover|special|ko` membekukan satu pose untuk screenshot.

## Lisensi

MIT — lihat `LICENSE`.
