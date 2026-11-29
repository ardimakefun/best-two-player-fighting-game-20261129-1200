// input.js — kontrol 2 pemain di 1 keyboard + mouse untuk menu.
// P1: A/D gerak, W lompat, S block, F/G/H jab/medium/heavy, T special.
// P2: panah gerak/lompat/block, Numpad 1/2/3/0 — fallback koma/titik/
// garis miring/Right Shift untuk laptop tanpa numpad. Buffer input 6 frame:
// serangan yang ditekan sedikit lebih awal tetap keluar.

export const INPUT_BUFFER_FRAMES = 6;
const DASH_TAP_WINDOW = 18; // frame — ketuk arah 2x dalam jendela ini = dash

export const P1_CONTROLS = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  jab: 'KeyF', medium: 'KeyG', heavy: 'KeyH', special: 'KeyT',
};

export const P2_CONTROLS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  jab: ['Numpad1', 'Comma'],
  medium: ['Numpad2', 'Period'],
  heavy: ['Numpad3', 'Slash'],
  special: ['Numpad0', 'ShiftRight'],
};

const ATTACK_KEYS = ['jab', 'medium', 'heavy', 'special'];

function codeMatches(entry, code) {
  return Array.isArray(entry) ? entry.includes(code) : entry === code;
}

function findAttackAction(fighterIndex, code) {
  const table = fighterIndex === 0 ? P1_CONTROLS : P2_CONTROLS;
  for (const action of ATTACK_KEYS) {
    if (codeMatches(table[action], code)) return action;
  }
  return null;
}

function findMoveAction(fighterIndex, code) {
  const table = fighterIndex === 0 ? P1_CONTROLS : P2_CONTROLS;
  if (code === table.left) return 'left';
  if (code === table.right) return 'right';
  if (code === table.up) return 'up';
  if (code === table.down) return 'down';
  return null;
}

export function createInputState() {
  return { keys: new Set(), onKey: null, onClick: null };
}

// attachInput — pasang listener keyboard + klik canvas. onKey/onClick diisi
// main.js dengan aksi layar (start, rematch, pause, how-to-play).
export function attachInput(game) {
  const input = game.input;
  window.addEventListener('keydown', (ev) => {
    const gameKeys = [
      'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH', 'KeyT',
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'Numpad1', 'Numpad2', 'Numpad3', 'Numpad0',
      'Comma', 'Period', 'Slash', 'ShiftRight', 'Space',
      'Enter', 'KeyR', 'KeyP', 'KeyM', 'Escape',
    ];
    if (gameKeys.includes(ev.code)) ev.preventDefault();
    if (ev.repeat) return;
    input.keys.add(ev.code);
    if (input.onKey) input.onKey(ev.code, game);
    // Serangan masuk buffer kedua petarung (dipakai saat idle).
    for (let i = 0; i < 2; i++) {
      const action = findAttackAction(i, ev.code);
      if (action) {
        const f = game.fighters[i];
        f.buffer.push({ move: action, frame: game.frame });
        if (f.buffer.length > 4) f.buffer.shift();
      }
      const move = findMoveAction(i, ev.code);
      if (move === 'left' || move === 'right') noteDirectionTap(game.fighters[i], move, game.frame);
    }
  });
  window.addEventListener('keyup', (ev) => {
    input.keys.delete(ev.code);
  });
  const canvas = document.getElementById('game');
  if (canvas) {
    canvas.addEventListener('click', (ev) => {
      if (input.onClick) input.onClick(ev.offsetX, ev.offsetY, game);
    });
  }
  window.addEventListener('blur', () => input.keys.clear());
}

// readHeld — arah + block yang sedang ditahan untuk satu petarung.
export function readHeld(game, fighterIndex) {
  const keys = game.input.keys;
  const table = fighterIndex === 0 ? P1_CONTROLS : P2_CONTROLS;
  return {
    left: keys.has(table.left),
    right: keys.has(table.right),
    up: keys.has(table.up),
    down: keys.has(table.down),
    block: keys.has(table.down),
  };
}

// consumeBufferedAttack — ambil serangan tertua dari buffer yang masih segar.
export function consumeBufferedAttack(f, nowFrame) {
  while (f.buffer.length > 0) {
    const entry = f.buffer.shift();
    if (nowFrame - entry.frame <= INPUT_BUFFER_FRAMES) return entry.move;
  }
  return null;
}

// noteDirectionTap — ketuk arah 2x cepat = dash ke arah itu.
export function noteDirectionTap(f, dir, frame) {
  if (f.lastTapDir === dir && frame - f.lastTapFrame <= DASH_TAP_WINDOW && f.dashT <= 0) {
    f.dashT = 10;
    f.dashDir = dir === 'left' ? -1 : 1;
    f.lastTapDir = 0;
    f.lastTapFrame = -9999;
    return;
  }
  f.lastTapDir = dir;
  f.lastTapFrame = frame;
}

// isKeyDown — helper untuk tombol sekali tekan (Enter, R, P, M, Esc).
export function isKeyDown(game, code) {
  return game.input.keys.has(code);
}
