// rounds.js — alur pertandingan: best-of-3, timer 60 detik, pip kemenangan,
// intro "ROUND N — FIGHT!", KO, timeout, layar pemenang, rematch.

import { resetFighterForRound, resetFighterForMatch } from './fighters.js';

export const ROUND_TIME_FRAMES = 60 * 60; // 60 detik @ 60 fps
export const WINS_TO_TAKE_MATCH = 2;

export function startMatch(game) {
  for (const f of game.fighters) resetFighterForMatch(f);
  game.round = 1;
  game.winner = null;
  game.koWinner = null;
  game.screen = 'fight';
  startRound(game);
}

export function startRound(game) {
  resetFighterForRound(game.fighters[0], 380, 1);
  resetFighterForRound(game.fighters[1], 900, -1);
  game.projectiles = [];
  game.timerFrames = ROUND_TIME_FRAMES;
  game.phase = 'intro';
  game.phaseT = 0;
  game.banner = 'ROUND ' + game.round;
  game.bannerSub = '';
}

// endRound — pemenang ronde dapat pip; 2 pip = juara pertandingan.
export function endRound(game, winner) {
  if (!winner) return;
  winner.wins += 1;
  game.phase = 'roundEnd';
  game.phaseT = 0;
  if (winner.wins >= WINS_TO_TAKE_MATCH) {
    game.winner = winner;
    game.loser = winner.side === 0 ? game.fighters[1] : game.fighters[0];
    game.loser.state = 'ko';
    winner.state = 'win';
    winner.stateT = 0;
  } else {
    game.banner = winner.name + ' MENANG RONDE ' + game.round;
    game.bannerSub = '';
  }
}

// checkTimeout — timer habis: HP lebih tinggi menang; seri = ronde diulang.
export function checkTimeout(game) {
  if (game.timerFrames > 0 || game.phase !== 'fight') return false;
  const [a, b] = game.fighters;
  if (a.hp === b.hp) {
    game.phase = 'roundEnd';
    game.phaseT = 0;
    game.banner = 'DRAW';
    game.bannerSub = 'Ronde diulang — seri';
    game.drawRematch = true;
    return true;
  }
  const winner = a.hp > b.hp ? a : b;
  game.phase = 'ko';
  game.phaseT = 0;
  game.koWinner = winner;
  game.banner = 'TIME UP';
  game.bannerSub = winner.name + ' unggul HP';
  return true;
}

// awardRoundWin — dipanggil saat animasi KO selesai: lanjut ronde / juara.
export function awardRoundWin(game) {
  if (game.drawRematch) {
    game.drawRematch = false;
    startRound(game);
    return;
  }
  const winner = game.koWinner;
  if (!winner) return;
  endRound(game, winner);
  game.koWinner = null;
}

// advanceRoundPhase — dipanggil dari loop utama saat phase 'roundEnd' habis.
// Seri timeout (drawRematch) MENGULANG ronde yang sama: nomor ronde tidak naik.
export function advanceAfterRoundEnd(game) {
  if (game.winner) {
    game.screen = 'winner';
    game.phase = 'done';
    game.phaseT = 0;
    return;
  }
  if (game.drawRematch) {
    game.drawRematch = false;
    startRound(game); // ronde diulang, game.round tetap
    return;
  }
  game.round += 1;
  startRound(game);
}

// resetPositions — kembalikan kedua petarung ke posisi awal ronde.
export function resetPositions(game) {
  game.fighters[0].x = 380;
  game.fighters[1].x = 900;
  game.fighters[0].facing = 1;
  game.fighters[1].facing = -1;
  for (const f of game.fighters) {
    f.y = 0;
    f.vx = 0;
    f.vy = 0;
    f.state = 'idle';
    f.stateT = 0;
    f.attack = null;
  }
}
