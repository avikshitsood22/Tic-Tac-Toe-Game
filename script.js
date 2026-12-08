/**
 * Tic Tac Toe Arena — Complete Vanilla JavaScript Game Engine
 * Features:
 * - Player vs Player (same device) & Player vs Computer (Easy, Medium, Hard Minimax)
 * - Web Audio API synthesized sound effects with ON/OFF toggle
 * - Canvas confetti celebration & SVG animated winning line
 * - Dark / Light theme switching & full localStorage persistence
 * - Live Scoreboard, Statistics Dashboard, Match History & Keyboard Controls
 */

'use strict';

/* ==========================================================================
   Constants & Configuration
   ========================================================================== */

const STORAGE_KEY = 'tic_tac_toe_arena_state_v1';

const WINNING_COMBOS = [
  { cells: [0, 1, 2], coords: [24, 47, 276, 47] },   // Top row
  { cells: [3, 4, 5], coords: [24, 150, 276, 150] }, // Middle row
  { cells: [6, 7, 8], coords: [24, 253, 276, 253] }, // Bottom row
  { cells: [0, 3, 6], coords: [47, 24, 47, 276] },   // Left col
  { cells: [1, 4, 7], coords: [150, 24, 150, 276] }, // Middle col
  { cells: [2, 5, 8], coords: [253, 24, 253, 276] }, // Right col
  { cells: [0, 4, 8], coords: [28, 28, 272, 272] },  // Main diagonal
  { cells: [2, 4, 6], coords: [272, 28, 28, 272] },  // Anti-diagonal
];

const WIN_MESSAGES = {
  pvpX: [
    'Brilliant strategy! Player X claims the board.',
    'Sharp tactics! Player X takes this round.',
    'Three in a row! Player X dominates the grid.',
  ],
  pvpO: [
    'Unstoppable! Player O seals the victory.',
    'Masterful play! Player O claims the round.',
    'Clean finish! Player O takes control of the board.',
  ],
  pvcWin: [
    'Flawless tactics! You outsmarted the Computer.',
    'Victory is yours! You beat the AI fair and square.',
    'Well played! Human strategy triumphs over silicon.',
  ],
  pvcLoss: [
    'The Computer prevails this round — ready for a rematch?',
    'Calculated precision! The AI found the winning line.',
    'Tough battle! Shake it off and launch a rematch.',
  ],
  draw: [
    'Deadlock! Two sharp minds meet in a balanced draw.',
    'Stalemate! Not a single mistake slipped through.',
    'Evenly matched! Ready to break the tie?',
  ],
};

/* ==========================================================================
   Default Persisted Data & Application State
   ========================================================================== */

function createDefaultPersistedData() {
  return {
    theme: 'dark',
    soundEnabled: true,
    mode: 'pvp',
    difficulty: 'medium',
    scores: {
      x: 0,
      o: 0,
      draws: 0,
    },
    stats: {
      totalGames: 0,
      currentStreak: 0,
      bestStreak: 0,
      streakHolder: null,
      pvp: { games: 0, xWins: 0, oWins: 0, draws: 0 },
      pvc: {
        games: 0,
        xWins: 0,
        oWins: 0,
        draws: 0,
        easyWins: 0,
        mediumWins: 0,
        hardResults: 0,
      },
      history: [],
    },
  };
}

function loadPersistedData() {
  const defaults = createDefaultPersistedData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      mode: parsed.mode === 'pvc' ? 'pvc' : 'pvp',
      difficulty: ['easy', 'medium', 'hard'].includes(parsed.difficulty)
        ? parsed.difficulty
        : 'medium',
      scores: {
        x: Number(parsed.scores?.x) || 0,
        o: Number(parsed.scores?.o) || 0,
        draws: Number(parsed.scores?.draws) || 0,
      },
      stats: {
        totalGames: Number(parsed.stats?.totalGames) || 0,
        currentStreak: Number(parsed.stats?.currentStreak) || 0,
        bestStreak: Number(parsed.stats?.bestStreak) || 0,
        streakHolder: parsed.stats?.streakHolder || null,
        pvp: {
          games: Number(parsed.stats?.pvp?.games) || 0,
          xWins: Number(parsed.stats?.pvp?.xWins) || 0,
          oWins: Number(parsed.stats?.pvp?.oWins) || 0,
          draws: Number(parsed.stats?.pvp?.draws) || 0,
        },
        pvc: {
          games: Number(parsed.stats?.pvc?.games) || 0,
          xWins: Number(parsed.stats?.pvc?.xWins) || 0,
          oWins: Number(parsed.stats?.pvc?.oWins) || 0,
          draws: Number(parsed.stats?.pvc?.draws) || 0,
          easyWins: Number(parsed.stats?.pvc?.easyWins) || 0,
          mediumWins: Number(parsed.stats?.pvc?.mediumWins) || 0,
          hardResults: Number(parsed.stats?.pvc?.hardResults) || 0,
        },
        history: Array.isArray(parsed.stats?.history) ? parsed.stats.history.slice(0, 10) : [],
      },
    };
  } catch {
    return defaults;
  }
}

const persisted = loadPersistedData();

const state = {
  view: 'home',
  board: Array(9).fill(null),
  startingPlayer: 'X',
  currentPlayer: 'X',
  gameOver: false,
  winner: null,
  winningCombo: null,
  aiThinking: false,
  aiTimerId: null,
  toastTimerId: null,
  previewTimerId: null,
  previewStep: 0,
};

function savePersistedData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
  } catch {
    // Gracefully ignore storage quota / privacy mode restrictions
  }
}

/* ==========================================================================
   Web Audio API Synthesized Sound Effects
   ========================================================================== */

const SoundEngine = (() => {
  let ctx = null;

  function ensureContext() {
    if (!persisted.soundEnabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = 'sine', volume = 0.08, delay = 0) {
    const audioCtx = ensureContext();
    if (!audioCtx) return;

    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    playMove(symbol) {
      if (symbol === 'X') {
        playTone(540, 0.13, 'triangle', 0.09, 0);
        playTone(810, 0.09, 'sine', 0.04, 0.025);
      } else {
        playTone(415, 0.14, 'triangle', 0.09, 0);
        playTone(622, 0.09, 'sine', 0.04, 0.025);
      }
    },
    playWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        playTone(freq, 0.28, 'triangle', 0.09, i * 0.085);
      });
    },
    playDraw() {
      playTone(392, 0.18, 'sine', 0.075, 0);
      playTone(329.63, 0.24, 'sine', 0.07, 0.13);
    },
    playClick() {
      playTone(660, 0.055, 'sine', 0.04, 0);
    },
  };
})();

/* ==========================================================================
   DOM References
   ========================================================================== */

const dom = {
  html: document.documentElement,
  floatingSymbols: document.getElementById('floating-symbols'),
  confettiCanvas: document.getElementById('confetti-canvas'),

  // Navigation
  navLinks: document.querySelectorAll('[data-nav]'),
  soundToggle: document.getElementById('sound-toggle'),
  soundToggleText: document.getElementById('sound-toggle-text'),
  themeToggle: document.getElementById('theme-toggle'),
  themeToggleText: document.getElementById('theme-toggle-text'),
  mobileMenuBtn: document.getElementById('mobile-menu-btn'),
  mobileNav: document.getElementById('mobile-nav'),

  // Views
  views: {
    home: document.getElementById('view-home'),
    play: document.getElementById('view-play'),
    stats: document.getElementById('view-stats'),
    rules: document.getElementById('view-rules'),
  },

  // Home View
  btnHomePlay: document.getElementById('btn-home-play'),
  btnHomePvc: document.getElementById('btn-home-pvc'),
  btnHomePvp: document.getElementById('btn-home-pvp'),
  btnHomeRules: document.getElementById('btn-home-rules'),
  homeDiffBtns: document.querySelectorAll('[data-home-diff]'),
  homeTotalGames: document.getElementById('home-total-games'),
  homeXWins: document.getElementById('home-x-wins'),
  homeOWins: document.getElementById('home-o-wins'),
  homeWinRate: document.getElementById('home-win-rate'),
  previewCells: document.querySelectorAll('.preview-cell'),
  previewWinSvg: document.getElementById('preview-win-svg'),
  previewWinLine: document.getElementById('preview-win-line'),
  showcaseCaption: document.getElementById('showcase-caption'),

  // Play Arena View
  modeBtns: document.querySelectorAll('[data-mode]'),
  difficultyPicker: document.getElementById('difficulty-picker'),
  diffBtns: document.querySelectorAll('[data-difficulty]'),
  statusBar: document.getElementById('status-bar'),
  statusSymbol: document.getElementById('status-symbol'),
  statusKicker: document.getElementById('status-kicker'),
  statusMessage: document.getElementById('status-message'),
  statusModeMeta: document.getElementById('status-mode-meta'),
  boardFrame: document.getElementById('board-frame'),
  gameBoard: document.getElementById('game-board'),
  cells: document.querySelectorAll('#game-board .cell'),
  winLineSvg: document.getElementById('win-line-svg'),
  winLineGlow: document.getElementById('win-line-glow'),
  winLineCore: document.getElementById('win-line-core'),
  resultBanner: document.getElementById('result-banner'),
  resultHeadline: document.getElementById('result-headline'),
  resultSubtext: document.getElementById('result-subtext'),
  btnRematch: document.getElementById('btn-rematch'),

  // Sidebar Scoreboard & Controls
  scoreboardStatus: document.getElementById('scoreboard-status'),
  scoreCardX: document.getElementById('score-card-x'),
  scoreCardDraw: document.getElementById('score-card-draw'),
  scoreCardO: document.getElementById('score-card-o'),
  labelPlayerX: document.getElementById('label-player-x'),
  labelPlayerO: document.getElementById('label-player-o'),
  scoreX: document.getElementById('score-x'),
  scoreDraws: document.getElementById('score-draws'),
  scoreO: document.getElementById('score-o'),
  sidebarTotalGames: document.getElementById('sidebar-total-games'),
  sidebarWinRate: document.getElementById('sidebar-win-rate'),
  sidebarStreak: document.getElementById('sidebar-streak'),
  btnRestart: document.getElementById('btn-restart'),
  btnNewGame: document.getElementById('btn-new-game'),
  btnResetScore: document.getElementById('btn-reset-score'),
  btnBackHome: document.getElementById('btn-back-home'),

  // Statistics View
  btnStatsReset: document.getElementById('btn-stats-reset'),
  statTotalGames: document.getElementById('stat-total-games'),
  statTotalNote: document.getElementById('stat-total-note'),
  statXRate: document.getElementById('stat-x-rate'),
  statXCount: document.getElementById('stat-x-count'),
  statORate: document.getElementById('stat-o-rate'),
  statOCount: document.getElementById('stat-o-count'),
  statBestStreak: document.getElementById('stat-best-streak'),
  statCurrentStreak: document.getElementById('stat-current-streak'),
  statDrawRateText: document.getElementById('stat-draw-rate-text'),
  distBarX: document.getElementById('dist-bar-x'),
  distBarDraw: document.getElementById('dist-bar-draw'),
  distBarO: document.getElementById('dist-bar-o'),
  legendXPct: document.getElementById('legend-x-pct'),
  legendDrawPct: document.getElementById('legend-draw-pct'),
  legendOPct: document.getElementById('legend-o-pct'),
  statPvcGames: document.getElementById('stat-pvc-games'),
  statPvcX: document.getElementById('stat-pvc-x'),
  statPvcO: document.getElementById('stat-pvc-o'),
  statPvcDraws: document.getElementById('stat-pvc-draws'),
  statDiffEasy: document.getElementById('stat-diff-easy'),
  statDiffMedium: document.getElementById('stat-diff-medium'),
  statDiffHard: document.getElementById('stat-diff-hard'),
  statPvpGames: document.getElementById('stat-pvp-games'),
  statPvpX: document.getElementById('stat-pvp-x'),
  statPvpO: document.getElementById('stat-pvp-o'),
  statPvpDraws: document.getElementById('stat-pvp-draws'),
  matchHistoryList: document.getElementById('match-history-list'),

  // How to Play quick buttons
  quickAiBtns: document.querySelectorAll('[data-quick-ai]'),

  // Modal & Toast
  confirmModal: document.getElementById('confirm-modal'),
  btnModalCancel: document.getElementById('btn-modal-cancel'),
  btnModalConfirm: document.getElementById('btn-modal-confirm'),
  toast: document.getElementById('toast'),
};

/* ==========================================================================
   SVG Mark Generators
   ========================================================================== */

function createMarkSvg(symbol) {
  if (symbol === 'X') {
    return `
      <svg class="mark-svg mark-x" viewBox="0 0 100 100" aria-hidden="true">
        <line x1="20" y1="20" x2="80" y2="80" />
        <line x1="80" y1="20" x2="20" y2="80" />
      </svg>
    `;
  }
  return `
    <svg class="mark-svg mark-o" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="32" />
    </svg>
  `;
}

/* ==========================================================================
   Game Logic & Computer AI (Easy, Medium, Hard Minimax)
   ========================================================================== */

function evaluateBoard(board) {
  for (const combo of WINNING_COMBOS) {
    const [a, b, c] = combo.cells;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], combo };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'DRAW', combo: null };
  }
  return null;
}

function getAvailableMoves(board) {
  const moves = [];
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) moves.push(i);
  }
  return moves;
}

/**
 * Checks if a symbol has an immediate one-move winning cell.
 */
function findImmediateWinningMove(board, symbol) {
  for (const combo of WINNING_COMBOS) {
    const [a, b, c] = combo.cells;
    const vals = [board[a], board[b], board[c]];
    const symbolCount = vals.filter((v) => v === symbol).length;
    const emptyIdx = vals.indexOf(null);
    if (symbolCount === 2 && emptyIdx !== -1) {
      return combo.cells[emptyIdx];
    }
  }
  return -1;
}

/**
 * Minimax algorithm with alpha-beta pruning for optimal Hard AI.
 * Computer plays as 'O' (maximizing), Human plays as 'X' (minimizing).
 */
function minimax(board, depth, isMaximizing, alpha, beta) {
  const result = evaluateBoard(board);
  if (result) {
    if (result.winner === 'O') return 10 - depth;
    if (result.winner === 'X') return depth - 10;
    return 0;
  }

  if (isMaximizing) {
    let bestScore = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = 'O';
        const score = minimax(board, depth + 1, false, alpha, beta);
        board[i] = null;
        if (score > bestScore) bestScore = score;
        if (bestScore > alpha) alpha = bestScore;
        if (beta <= alpha) break;
      }
    }
    return bestScore;
  } else {
    let bestScore = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = 'X';
        const score = minimax(board, depth + 1, true, alpha, beta);
        board[i] = null;
        if (score < bestScore) bestScore = score;
        if (bestScore < beta) beta = bestScore;
        if (beta <= alpha) break;
      }
    }
    return bestScore;
  }
}

function getBestMinimaxMove(board) {
  // Fast opening optimization: if board is completely empty, pick center or a corner
  const available = getAvailableMoves(board);
  if (available.length === 9) {
    const openings = [4, 0, 2, 6, 8];
    return openings[Math.floor(Math.random() * openings.length)];
  }

  let bestScore = -Infinity;
  let bestMoves = [];

  for (const move of available) {
    board[move] = 'O';
    const score = minimax(board, 0, false, -Infinity, Infinity);
    board[move] = null;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  // Slight strategic preference among equal optimal moves (center, then corners)
  if (bestMoves.includes(4)) return 4;
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function chooseComputerMove(board, difficulty) {
  const available = getAvailableMoves(board);
  if (available.length === 0) return -1;

  if (difficulty === 'easy') {
    return available[Math.floor(Math.random() * available.length)];
  }

  if (difficulty === 'medium') {
    // 1. Take an immediate win if available
    const winMove = findImmediateWinningMove(board, 'O');
    if (winMove !== -1) return winMove;

    // 2. Block player's immediate winning threat
    const blockMove = findImmediateWinningMove(board, 'X');
    if (blockMove !== -1) return blockMove;

    // 3. Favor center or corners 65% of the time, else random open square
    if (Math.random() < 0.65) {
      if (board[4] === null) return 4;
      const openCorners = [0, 2, 6, 8].filter((i) => board[i] === null);
      if (openCorners.length > 0) {
        return openCorners[Math.floor(Math.random() * openCorners.length)];
      }
    }
    return available[Math.floor(Math.random() * available.length)];
  }

  // Hard difficulty: Unbeatable Minimax algorithm
  return getBestMinimaxMove(board.slice());
}

/* ==========================================================================
   Core Match Lifecycle
   ========================================================================== */

function clearAiTimer() {
  if (state.aiTimerId !== null) {
    clearTimeout(state.aiTimerId);
    state.aiTimerId = null;
  }
  state.aiThinking = false;
  dom.boardFrame.classList.remove('ai-thinking');
}

function resetBoard({ alternateStarter = false } = {}) {
  clearAiTimer();

  if (alternateStarter && persisted.mode === 'pvp') {
    state.startingPlayer = state.startingPlayer === 'X' ? 'O' : 'X';
  } else if (persisted.mode === 'pvc') {
    state.startingPlayer = 'X';
  }

  state.board = Array(9).fill(null);
  state.currentPlayer = state.startingPlayer;
  state.gameOver = false;
  state.winner = null;
  state.winningCombo = null;

  // Reset board cell visuals
  dom.cells.forEach((cell, idx) => {
    cell.innerHTML = '';
    cell.disabled = false;
    cell.classList.remove('is-occupied', 'is-winner-x', 'is-winner-o', 'is-dimmed');
    const row = Math.floor(idx / 3) + 1;
    const col = (idx % 3) + 1;
    cell.setAttribute('aria-label', `Row ${row}, Column ${col}, empty`);
  });

  // Hide winning strike-through & result banner
  dom.winLineSvg.classList.remove('is-active', 'win-x', 'win-o');
  dom.resultBanner.hidden = true;

  updateArenaUI();
}

function handleCellClick(index) {
  if (state.gameOver || state.aiThinking) return;
  if (state.board[index] !== null) return;
  if (persisted.mode === 'pvc' && state.currentPlayer === 'O') return;

  placeMark(index, state.currentPlayer);
}

function placeMark(index, symbol) {
  state.board[index] = symbol;
  SoundEngine.playMove(symbol);

  const cell = dom.cells[index];
  cell.innerHTML = createMarkSvg(symbol);
  cell.classList.add('is-occupied');
  cell.disabled = true;

  const row = Math.floor(index / 3) + 1;
  const col = (index % 3) + 1;
  cell.setAttribute('aria-label', `Row ${row}, Column ${col}, occupied by ${symbol}`);

  const outcome = evaluateBoard(state.board);
  if (outcome) {
    finishMatch(outcome);
    return;
  }

  state.currentPlayer = symbol === 'X' ? 'O' : 'X';
  updateArenaUI();

  if (persisted.mode === 'pvc' && state.currentPlayer === 'O' && !state.gameOver) {
    scheduleComputerMove();
  }
}

function scheduleComputerMove() {
  state.aiThinking = true;
  dom.boardFrame.classList.add('ai-thinking');
  updateArenaUI();

  const delay = persisted.difficulty === 'hard' ? 460 : 380;
  state.aiTimerId = window.setTimeout(() => {
    state.aiTimerId = null;
    state.aiThinking = false;
    dom.boardFrame.classList.remove('ai-thinking');

    if (state.gameOver || persisted.mode !== 'pvc') return;

    const move = chooseComputerMove(state.board, persisted.difficulty);
    if (move !== -1) {
      placeMark(move, 'O');
    }
  }, delay);
}

function finishMatch(outcome) {
  state.gameOver = true;
  state.winner = outcome.winner;
  state.winningCombo = outcome.combo;

  // Disable all remaining squares
  dom.cells.forEach((cell) => {
    cell.disabled = true;
  });

  // Highlight winning combination and draw animated strike-through beam
  if (outcome.combo) {
    const winClass = outcome.winner === 'X' ? 'is-winner-x' : 'is-winner-o';
    dom.cells.forEach((cell, idx) => {
      if (outcome.combo.cells.includes(idx)) {
        cell.classList.add(winClass);
      } else {
        cell.classList.add('is-dimmed');
      }
    });
    drawWinningBeam(outcome.combo.coords, outcome.winner);
    SoundEngine.playWin();

    // Launch confetti on any win (except when AI beats human? Celebrate all player wins, and soft burst on PvP wins!)
    if (persisted.mode === 'pvp' || outcome.winner === 'X') {
      launchConfetti(outcome.winner);
    }
  } else {
    SoundEngine.playDraw();
  }

  recordMatchStats(outcome.winner);
  updateArenaUI();
  updateAllStatsViews();
  showResultBanner(outcome.winner);
}

function drawWinningBeam(coords, winner) {
  const [x1, y1, x2, y2] = coords;
  const length = Math.hypot(x2 - x1, y2 - y1);

  [dom.winLineGlow, dom.winLineCore].forEach((line) => {
    line.setAttribute('x1', String(x1));
    line.setAttribute('y1', String(y1));
    line.setAttribute('x2', String(x2));
    line.setAttribute('y2', String(y2));
    line.style.strokeDasharray = String(length);
    line.style.setProperty('--beam-len', String(length));
  });

  dom.winLineSvg.classList.remove('is-active', 'win-x', 'win-o');
  // Force reflow so animation replays cleanly every match
  void dom.winLineSvg.getBoundingClientRect();
  dom.winLineSvg.classList.add('is-active', winner === 'X' ? 'win-x' : 'win-o');
}

function pickRandomMessage(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function showResultBanner(winner) {
  let headline = '';
  let subtext = '';

  if (winner === 'DRAW') {
    headline = "It's a Draw!";
    subtext = pickRandomMessage(WIN_MESSAGES.draw);
  } else if (persisted.mode === 'pvc') {
    if (winner === 'X') {
      headline = 'You Win!';
      subtext = pickRandomMessage(WIN_MESSAGES.pvcWin);
    } else {
      headline = 'Computer Wins!';
      subtext = pickRandomMessage(WIN_MESSAGES.pvcLoss);
    }
  } else {
    headline = winner === 'X' ? 'Player X Wins!' : 'Player O Wins!';
    subtext = pickRandomMessage(winner === 'X' ? WIN_MESSAGES.pvpX : WIN_MESSAGES.pvpO);
  }

  dom.resultHeadline.textContent = headline;
  dom.resultSubtext.textContent = subtext;
  dom.resultBanner.hidden = false;
}

/* ==========================================================================
   Scoreboard & Statistics Tracking
   ========================================================================== */

function recordMatchStats(winner) {
  const movesPlayed = state.board.filter((c) => c !== null).length;

  persisted.stats.totalGames += 1;

  if (winner === 'X') {
    persisted.scores.x += 1;
    if (persisted.stats.streakHolder === 'X') {
      persisted.stats.currentStreak += 1;
    } else {
      persisted.stats.streakHolder = 'X';
      persisted.stats.currentStreak = 1;
    }
    if (persisted.stats.currentStreak > persisted.stats.bestStreak) {
      persisted.stats.bestStreak = persisted.stats.currentStreak;
    }
  } else if (winner === 'O') {
    persisted.scores.o += 1;
    if (persisted.mode === 'pvp') {
      if (persisted.stats.streakHolder === 'O') {
        persisted.stats.currentStreak += 1;
      } else {
        persisted.stats.streakHolder = 'O';
        persisted.stats.currentStreak = 1;
      }
      if (persisted.stats.currentStreak > persisted.stats.bestStreak) {
        persisted.stats.bestStreak = persisted.stats.currentStreak;
      }
    } else {
      persisted.stats.streakHolder = null;
      persisted.stats.currentStreak = 0;
    }
  } else {
    persisted.scores.draws += 1;
    persisted.stats.streakHolder = null;
    persisted.stats.currentStreak = 0;
  }

  // Mode-specific breakdown
  if (persisted.mode === 'pvp') {
    persisted.stats.pvp.games += 1;
    if (winner === 'X') persisted.stats.pvp.xWins += 1;
    else if (winner === 'O') persisted.stats.pvp.oWins += 1;
    else persisted.stats.pvp.draws += 1;
  } else {
    persisted.stats.pvc.games += 1;
    if (winner === 'X') {
      persisted.stats.pvc.xWins += 1;
      if (persisted.difficulty === 'easy') persisted.stats.pvc.easyWins += 1;
      if (persisted.difficulty === 'medium') persisted.stats.pvc.mediumWins += 1;
      if (persisted.difficulty === 'hard') persisted.stats.pvc.hardResults += 1;
    } else if (winner === 'O') {
      persisted.stats.pvc.oWins += 1;
    } else {
      persisted.stats.pvc.draws += 1;
      if (persisted.difficulty === 'hard') persisted.stats.pvc.hardResults += 1;
    }
  }

  // Add to recent match history (keep latest 10)
  persisted.stats.history.unshift({
    mode: persisted.mode,
    difficulty: persisted.mode === 'pvc' ? persisted.difficulty : null,
    winner,
    moves: movesPlayed,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });
  persisted.stats.history = persisted.stats.history.slice(0, 10);

  savePersistedData();
}

function clearAllScoresAndStats() {
  const defaults = createDefaultPersistedData();
  persisted.scores = defaults.scores;
  persisted.stats = defaults.stats;
  savePersistedData();
  updateArenaUI();
  updateAllStatsViews();
  showToast('All scores and statistics have been reset.');
}

/* ==========================================================================
   UI Synchronizers
   ========================================================================== */

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function updateArenaUI() {
  const isPvc = persisted.mode === 'pvc';

  // Mode & Difficulty controls
  dom.modeBtns.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.mode === persisted.mode);
  });
  dom.difficultyPicker.hidden = !isPvc;
  dom.diffBtns.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.difficulty === persisted.difficulty);
  });
  dom.homeDiffBtns.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.homeDiff === persisted.difficulty);
  });

  // Scoreboard labels
  dom.labelPlayerX.textContent = isPvc ? 'You (X)' : 'Player X';
  dom.labelPlayerO.textContent = isPvc ? 'Computer (O)' : 'Player O';
  dom.statusModeMeta.textContent = isPvc
    ? `vs Computer (${capitalize(persisted.difficulty)})`
    : 'Two Player Mode';

  // Hover ghost preview class on board
  dom.gameBoard.classList.remove('preview-x', 'preview-o');
  if (!state.gameOver && !state.aiThinking) {
    dom.gameBoard.classList.add(state.currentPlayer === 'X' ? 'preview-x' : 'preview-o');
  }

  // Board frame & status banner styling
  dom.statusBar.classList.remove('turn-x', 'turn-o', 'is-draw');
  dom.boardFrame.classList.remove('turn-x', 'turn-o');
  dom.scoreCardX.classList.remove('is-active-turn');
  dom.scoreCardO.classList.remove('is-active-turn');

  if (state.gameOver) {
    if (state.winner === 'DRAW') {
      dom.statusBar.classList.add('is-draw');
      dom.statusSymbol.textContent = '=';
      dom.statusKicker.textContent = 'Match Complete';
      dom.statusMessage.textContent = "It's a Draw!";
      dom.scoreboardStatus.textContent = 'Ended in a draw';
    } else if (state.winner === 'X') {
      dom.statusBar.classList.add('turn-x');
      dom.boardFrame.classList.add('turn-x');
      dom.statusSymbol.textContent = 'X';
      dom.statusKicker.textContent = 'Match Complete';
      dom.statusMessage.textContent = isPvc ? 'You Win!' : 'Player X Wins!';
      dom.scoreboardStatus.textContent = isPvc ? 'You won last round' : 'Player X won';
    } else {
      dom.statusBar.classList.add('turn-o');
      dom.boardFrame.classList.add('turn-o');
      dom.statusSymbol.textContent = 'O';
      dom.statusKicker.textContent = 'Match Complete';
      dom.statusMessage.textContent = isPvc ? 'Computer Wins!' : 'Player O Wins!';
      dom.scoreboardStatus.textContent = isPvc ? 'Computer won' : 'Player O won';
    }
  } else {
    const isX = state.currentPlayer === 'X';
    dom.statusBar.classList.add(isX ? 'turn-x' : 'turn-o');
    dom.boardFrame.classList.add(isX ? 'turn-x' : 'turn-o');
    dom.statusSymbol.textContent = state.currentPlayer;

    if (state.aiThinking) {
      dom.statusKicker.textContent = 'Computer Turn';
      dom.statusMessage.textContent = 'Computer is thinking...';
      dom.scoreboardStatus.textContent = 'AI calculating move';
      dom.scoreCardO.classList.add('is-active-turn');
    } else if (isX) {
      dom.statusKicker.textContent = 'Current Turn';
      dom.statusMessage.textContent = isPvc ? 'Your Turn (X)' : "Player X's Turn";
      dom.scoreboardStatus.textContent = isPvc ? 'Your move' : 'Player X to move';
      dom.scoreCardX.classList.add('is-active-turn');
    } else {
      dom.statusKicker.textContent = 'Current Turn';
      dom.statusMessage.textContent = "Player O's Turn";
      dom.scoreboardStatus.textContent = 'Player O to move';
      dom.scoreCardO.classList.add('is-active-turn');
    }
  }

  // Scoreboard values
  dom.scoreX.textContent = String(persisted.scores.x);
  dom.scoreDraws.textContent = String(persisted.scores.draws);
  dom.scoreO.textContent = String(persisted.scores.o);
}

function updateAllStatsViews() {
  const total = persisted.stats.totalGames;
  const xWins = persisted.scores.x;
  const oWins = persisted.scores.o;
  const draws = persisted.scores.draws;

  const xPct = total > 0 ? Math.round((xWins / total) * 100) : 0;
  const oPct = total > 0 ? Math.round((oWins / total) * 100) : 0;
  const drawPct = total > 0 ? Math.max(0, 100 - xPct - oPct) : 0;

  // Home summary strip
  dom.homeTotalGames.textContent = String(total);
  dom.homeXWins.textContent = String(xWins);
  dom.homeOWins.textContent = String(oWins);
  dom.homeWinRate.textContent = `${xPct}%`;

  // Arena sidebar summary
  dom.sidebarTotalGames.textContent = String(total);
  dom.sidebarWinRate.textContent = `${xPct}%`;
  const streakLabel =
    persisted.stats.currentStreak > 0 && persisted.stats.streakHolder
      ? `${persisted.stats.currentStreak} (${persisted.stats.streakHolder})`
      : '0';
  dom.sidebarStreak.textContent = streakLabel;

  // Statistics Dashboard KPIs
  dom.statTotalGames.textContent = String(total);
  dom.statTotalNote.textContent =
    total === 0
      ? 'No matches completed yet'
      : `${persisted.stats.pvc.games} vs AI · ${persisted.stats.pvp.games} PvP`;

  dom.statXRate.textContent = `${xPct}%`;
  dom.statXCount.textContent = String(xWins);
  dom.statORate.textContent = `${oPct}%`;
  dom.statOCount.textContent = String(oWins);
  dom.statBestStreak.textContent = String(persisted.stats.bestStreak);
  dom.statCurrentStreak.textContent = String(persisted.stats.currentStreak);

  // Outcome distribution bar
  dom.statDrawRateText.textContent = `Draws: ${draws} (${drawPct}%)`;
  dom.distBarX.style.width = `${xPct}%`;
  dom.distBarDraw.style.width = `${drawPct}%`;
  dom.distBarO.style.width = `${oPct}%`;
  dom.legendXPct.textContent = `${xPct}%`;
  dom.legendDrawPct.textContent = `${drawPct}%`;
  dom.legendOPct.textContent = `${oPct}%`;

  // Mode breakdowns
  dom.statPvcGames.textContent = `${persisted.stats.pvc.games} games`;
  dom.statPvcX.textContent = String(persisted.stats.pvc.xWins);
  dom.statPvcO.textContent = String(persisted.stats.pvc.oWins);
  dom.statPvcDraws.textContent = String(persisted.stats.pvc.draws);
  dom.statDiffEasy.textContent = String(persisted.stats.pvc.easyWins);
  dom.statDiffMedium.textContent = String(persisted.stats.pvc.mediumWins);
  dom.statDiffHard.textContent = String(persisted.stats.pvc.hardResults);

  dom.statPvpGames.textContent = `${persisted.stats.pvp.games} games`;
  dom.statPvpX.textContent = String(persisted.stats.pvp.xWins);
  dom.statPvpO.textContent = String(persisted.stats.pvp.oWins);
  dom.statPvpDraws.textContent = String(persisted.stats.pvp.draws);

  // Recent match history list
  renderMatchHistory();
}

function renderMatchHistory() {
  const history = persisted.stats.history;
  if (!history.length) {
    dom.matchHistoryList.innerHTML =
      '<p class="empty-state">No matches played yet. Finish a game to see your history here.</p>';
    return;
  }

  dom.matchHistoryList.innerHTML = history
    .map((entry) => {
      const isPvc = entry.mode === 'pvc';
      const modeLabel = isPvc
        ? `vs Computer (${capitalize(entry.difficulty || 'medium')})`
        : 'Two Player Mode';

      let outcomeText = 'Draw';
      let outcomeClass = 'draw';
      if (entry.winner === 'X') {
        outcomeText = isPvc ? 'You Won (X)' : 'Player X Won';
        outcomeClass = 'win-x';
      } else if (entry.winner === 'O') {
        outcomeText = isPvc ? 'Computer Won (O)' : 'Player O Won';
        outcomeClass = 'win-o';
      }

      return `
        <div class="history-item">
          <div>
            <span class="history-outcome ${outcomeClass}">${outcomeText}</span>
            <div class="history-meta">${modeLabel} &middot; ${entry.moves} moves</div>
          </div>
          <span class="history-meta tabular">${entry.timestamp}</span>
        </div>
      `;
    })
    .join('');
}

/* ==========================================================================
   Navigation, Theme, Sound, Modal & Toast
   ========================================================================== */

function navigateTo(viewName) {
  if (!dom.views[viewName]) return;

  if (state.view === 'play' && viewName !== 'play') {
    clearAiTimer();
  }

  state.view = viewName;

  Object.entries(dom.views).forEach(([key, section]) => {
    const active = key === viewName;
    section.hidden = !active;
    section.classList.toggle('is-active', active);
  });

  dom.navLinks.forEach((link) => {
    const isCurrent = link.dataset.nav === viewName;
    if (link.classList.contains('nav-link') || link.classList.contains('mobile-nav-link')) {
      link.classList.toggle('is-active', isCurrent);
    }
  });

  closeMobileMenu();
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (viewName === 'home') {
    startHomePreview();
  } else {
    stopHomePreview();
  }
}

function applyTheme(theme) {
  persisted.theme = theme;
  dom.html.setAttribute('data-theme', theme);
  const isLight = theme === 'light';
  dom.themeToggle.setAttribute('aria-pressed', String(isLight));
  dom.themeToggle.title = isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode';
  dom.themeToggleText.textContent = isLight ? 'Dark' : 'Light';
  savePersistedData();
}

function applySoundSetting(enabled) {
  persisted.soundEnabled = enabled;
  dom.soundToggle.setAttribute('aria-pressed', String(enabled));
  dom.soundToggle.title = enabled ? 'Sound Effects: On' : 'Sound Effects: Off';
  dom.soundToggleText.textContent = enabled ? 'Sound' : 'Muted';
  savePersistedData();
}

function closeMobileMenu() {
  dom.mobileNav.hidden = true;
  dom.mobileMenuBtn.setAttribute('aria-expanded', 'false');
}

function openResetModal() {
  SoundEngine.playClick();
  dom.confirmModal.hidden = false;
  dom.btnModalCancel.focus();
}

function closeResetModal() {
  dom.confirmModal.hidden = true;
}

function showToast(message) {
  if (state.toastTimerId !== null) {
    clearTimeout(state.toastTimerId);
  }
  dom.toast.textContent = message;
  dom.toast.hidden = false;

  state.toastTimerId = window.setTimeout(() => {
    dom.toast.hidden = true;
    state.toastTimerId = null;
  }, 2600);
}

/* ==========================================================================
   Animated Floating X & O Background
   ========================================================================== */

function initFloatingBackground() {
  const glyphs = [
    { type: 'X', top: '8%', left: '6%', size: 68, dur: 22, dx: 24, dy: -28, rot: 22 },
    { type: 'O', top: '14%', left: '84%', size: 84, dur: 26, dx: -26, dy: 24, rot: -18 },
    { type: 'X', top: '34%', left: '92%', size: 54, dur: 20, dx: -18, dy: -32, rot: 28 },
    { type: 'O', top: '52%', left: '4%', size: 78, dur: 25, dx: 30, dy: 20, rot: -24 },
    { type: 'X', top: '76%', left: '12%', size: 60, dur: 23, dx: 22, dy: -26, rot: 16 },
    { type: 'O', top: '82%', left: '88%', size: 72, dur: 28, dx: -24, dy: -22, rot: -20 },
    { type: 'X', top: '22%', left: '46%', size: 46, dur: 29, dx: 16, dy: 26, rot: 25 },
    { type: 'O', top: '68%', left: '54%', size: 56, dur: 24, dx: -20, dy: -20, rot: -15 },
    { type: 'X', top: '88%', left: '38%', size: 64, dur: 27, dx: 24, dy: -18, rot: 19 },
    { type: 'O', top: '6%', left: '28%', size: 50, dur: 21, dx: -16, dy: 22, rot: -22 },
  ];

  const fragment = document.createDocumentFragment();

  glyphs.forEach((g) => {
    const el = document.createElement('div');
    el.className = `float-glyph ${g.type === 'X' ? 'is-x' : 'is-o'}`;
    el.style.top = g.top;
    el.style.left = g.left;
    el.style.width = `${g.size}px`;
    el.style.height = `${g.size}px`;
    el.style.setProperty('--dur', `${g.dur}s`);
    el.style.setProperty('--dx', `${g.dx}px`);
    el.style.setProperty('--dy', `${g.dy}px`);
    el.style.setProperty('--rot', `${g.rot}deg`);

    el.innerHTML =
      g.type === 'X'
        ? `<svg viewBox="0 0 64 64" fill="none"><path d="M12 12L52 52M52 12L12 52" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg>`
        : `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="21" stroke="currentColor" stroke-width="6"/></svg>`;

    fragment.appendChild(el);
  });

  dom.floatingSymbols.appendChild(fragment);
}

/* ==========================================================================
   Home Screen Live Showcase Animation
   ========================================================================== */

const PREVIEW_SCENES = [
  {
    caption: 'Diagonal Victory',
    winner: 'X',
    winCells: [0, 4, 8],
    line: [28, 28, 272, 272],
    moves: [
      { idx: 4, sym: 'X' },
      { idx: 1, sym: 'O' },
      { idx: 0, sym: 'X' },
      { idx: 2, sym: 'O' },
      { idx: 8, sym: 'X' },
    ],
  },
  {
    caption: 'Column Lock',
    winner: 'O',
    winCells: [2, 5, 8],
    line: [253, 24, 253, 276],
    moves: [
      { idx: 0, sym: 'X' },
      { idx: 2, sym: 'O' },
      { idx: 4, sym: 'X' },
      { idx: 5, sym: 'O' },
      { idx: 6, sym: 'X' },
      { idx: 8, sym: 'O' },
    ],
  },
  {
    caption: 'Center Row Sweep',
    winner: 'X',
    winCells: [3, 4, 5],
    line: [24, 150, 276, 150],
    moves: [
      { idx: 4, sym: 'X' },
      { idx: 0, sym: 'O' },
      { idx: 3, sym: 'X' },
      { idx: 7, sym: 'O' },
      { idx: 5, sym: 'X' },
    ],
  },
];

let previewSceneIdx = 0;

function renderStaticPreview(scene) {
  dom.showcaseCaption.textContent = scene.caption;
  dom.previewCells.forEach((cell, idx) => {
    cell.innerHTML = '';
    cell.classList.remove('is-win-x', 'is-win-o');
    const move = scene.moves.find((m) => m.idx === idx);
    if (move) {
      cell.innerHTML = createMarkSvg(move.sym);
    }
    if (scene.winCells.includes(idx)) {
      cell.classList.add(scene.winner === 'X' ? 'is-win-x' : 'is-win-o');
    }
  });

  const [x1, y1, x2, y2] = scene.line;
  dom.previewWinLine.setAttribute('x1', String(x1));
  dom.previewWinLine.setAttribute('y1', String(y1));
  dom.previewWinLine.setAttribute('x2', String(x2));
  dom.previewWinLine.setAttribute('y2', String(y2));
  dom.previewWinLine.style.stroke =
    scene.winner === 'X' ? 'var(--accent-x)' : 'var(--accent-o)';
  dom.previewWinSvg.classList.add('is-visible');
}

function stopHomePreview() {
  if (state.previewTimerId !== null) {
    clearTimeout(state.previewTimerId);
    state.previewTimerId = null;
  }
}

function startHomePreview() {
  stopHomePreview();

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    renderStaticPreview(PREVIEW_SCENES[0]);
    return;
  }

  const scene = PREVIEW_SCENES[previewSceneIdx];
  dom.showcaseCaption.textContent = scene.caption;
  dom.previewWinSvg.classList.remove('is-visible');
  dom.previewCells.forEach((cell) => {
    cell.innerHTML = '';
    cell.classList.remove('is-win-x', 'is-win-o');
  });

  let step = 0;

  function tick() {
    if (state.view !== 'home') return;

    if (step < scene.moves.length) {
      const { idx, sym } = scene.moves[step];
      dom.previewCells[idx].innerHTML = createMarkSvg(sym);
      step += 1;
      state.previewTimerId = window.setTimeout(tick, 540);
    } else if (step === scene.moves.length) {
      scene.winCells.forEach((idx) => {
        dom.previewCells[idx].classList.add(scene.winner === 'X' ? 'is-win-x' : 'is-win-o');
      });
      const [x1, y1, x2, y2] = scene.line;
      dom.previewWinLine.setAttribute('x1', String(x1));
      dom.previewWinLine.setAttribute('y1', String(y1));
      dom.previewWinLine.setAttribute('x2', String(x2));
      dom.previewWinLine.setAttribute('y2', String(y2));
      dom.previewWinLine.style.stroke =
        scene.winner === 'X' ? 'var(--accent-x)' : 'var(--accent-o)';
      dom.previewWinSvg.classList.add('is-visible');

      step += 1;
      state.previewTimerId = window.setTimeout(() => {
        previewSceneIdx = (previewSceneIdx + 1) % PREVIEW_SCENES.length;
        startHomePreview();
      }, 2400);
    }
  }

  state.previewTimerId = window.setTimeout(tick, 320);
}

/* ==========================================================================
   Celebratory Canvas Confetti Engine
   ========================================================================== */

let confettiRafId = null;

function launchConfetti(winner) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = dom.confettiCanvas;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (confettiRafId !== null) {
    cancelAnimationFrame(confettiRafId);
    confettiRafId = null;
  }

  const dpr = window.devicePixelRatio || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const palette =
    winner === 'X'
      ? ['#22d3ee', '#38bdf8', '#818cf8', '#f8fafc', '#fbbf24']
      : ['#a78bfa', '#c084fc', '#22d3ee', '#f8fafc', '#fbbf24'];

  const particles = Array.from({ length: 110 }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
    const speed = 7 + Math.random() * 11;
    return {
      x: width * (0.3 + Math.random() * 0.4),
      y: height * 0.42,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 3,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      color: palette[Math.floor(Math.random() * palette.length)],
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.24,
      opacity: 1,
    };
  });

  function frame() {
    ctx.clearRect(0, 0, width, height);
    let alive = 0;

    for (const p of particles) {
      p.vy += 0.28;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.vr;

      if (p.y > height * 0.72) {
        p.opacity -= 0.024;
      }

      if (p.opacity > 0 && p.y < height + 40) {
        alive += 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
    }

    if (alive > 0) {
      confettiRafId = requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, width, height);
      confettiRafId = null;
    }
  }

  confettiRafId = requestAnimationFrame(frame);
}

/* ==========================================================================
   Event Binding
   ========================================================================== */

function bindEvents() {
  // Navigation links & buttons
  dom.navLinks.forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundEngine.playClick();
      navigateTo(btn.dataset.nav);
    });
  });

  // Mobile menu toggle
  dom.mobileMenuBtn.addEventListener('click', () => {
    const isExpanded = dom.mobileMenuBtn.getAttribute('aria-expanded') === 'true';
    dom.mobileMenuBtn.setAttribute('aria-expanded', String(!isExpanded));
    dom.mobileNav.hidden = isExpanded;
    SoundEngine.playClick();
  });

  // Sound & Theme toggles
  dom.soundToggle.addEventListener('click', () => {
    applySoundSetting(!persisted.soundEnabled);
    if (persisted.soundEnabled) SoundEngine.playClick();
    showToast(persisted.soundEnabled ? 'Sound effects enabled' : 'Sound effects muted');
  });

  dom.themeToggle.addEventListener('click', () => {
    SoundEngine.playClick();
    applyTheme(persisted.theme === 'dark' ? 'light' : 'dark');
  });

  // Home CTA buttons
  dom.btnHomePlay.addEventListener('click', () => {
    SoundEngine.playClick();
    resetBoard();
    navigateTo('play');
  });

  dom.btnHomePvc.addEventListener('click', () => {
    SoundEngine.playClick();
    persisted.mode = 'pvc';
    savePersistedData();
    resetBoard();
    navigateTo('play');
  });

  dom.btnHomePvp.addEventListener('click', () => {
    SoundEngine.playClick();
    persisted.mode = 'pvp';
    savePersistedData();
    resetBoard();
    navigateTo('play');
  });

  dom.btnHomeRules.addEventListener('click', () => {
    SoundEngine.playClick();
    navigateTo('rules');
  });

  // Home difficulty pre-selector
  dom.homeDiffBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundEngine.playClick();
      persisted.difficulty = btn.dataset.homeDiff;
      savePersistedData();
      updateArenaUI();
    });
  });

  // Arena Mode & Difficulty segmented controls
  dom.modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.mode;
      if (nextMode === persisted.mode) return;
      SoundEngine.playClick();
      persisted.mode = nextMode;
      savePersistedData();
      resetBoard();
      showToast(nextMode === 'pvc' ? 'Switched to Player vs Computer' : 'Switched to Two Player Mode');
    });
  });

  dom.diffBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextDiff = btn.dataset.difficulty;
      if (nextDiff === persisted.difficulty) return;
      SoundEngine.playClick();
      persisted.difficulty = nextDiff;
      savePersistedData();
      resetBoard();
      showToast(`Computer difficulty set to ${capitalize(nextDiff)}`);
    });
  });

  // Board Cells
  dom.cells.forEach((cell) => {
    cell.addEventListener('click', () => {
      const index = Number(cell.dataset.index);
      handleCellClick(index);
    });
  });

  // Game Controls
  dom.btnRestart.addEventListener('click', () => {
    SoundEngine.playClick();
    resetBoard({ alternateStarter: false });
    showToast('Round restarted.');
  });

  dom.btnNewGame.addEventListener('click', () => {
    SoundEngine.playClick();
    resetBoard({ alternateStarter: true });
    const msg =
      persisted.mode === 'pvp'
        ? `New game started — Player ${state.startingPlayer} goes first.`
        : 'New game started — your move!';
    showToast(msg);
  });

  dom.btnRematch.addEventListener('click', () => {
    SoundEngine.playClick();
    resetBoard({ alternateStarter: persisted.mode === 'pvp' });
  });

  dom.btnResetScore.addEventListener('click', openResetModal);
  dom.btnStatsReset.addEventListener('click', openResetModal);

  dom.btnBackHome.addEventListener('click', () => {
    SoundEngine.playClick();
    navigateTo('home');
  });

  // How to Play quick AI launch buttons
  dom.quickAiBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundEngine.playClick();
      persisted.mode = 'pvc';
      persisted.difficulty = btn.dataset.quickAi;
      savePersistedData();
      resetBoard();
      navigateTo('play');
    });
  });

  // Confirmation Modal
  dom.btnModalCancel.addEventListener('click', () => {
    SoundEngine.playClick();
    closeResetModal();
  });

  dom.btnModalConfirm.addEventListener('click', () => {
    SoundEngine.playClick();
    closeResetModal();
    clearAllScoresAndStats();
  });

  dom.confirmModal.addEventListener('click', (event) => {
    if (event.target === dom.confirmModal) {
      closeResetModal();
    }
  });

  // Global Keyboard Shortcuts (1-9 for squares, Arrows on grid, Escape for modals)
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!dom.confirmModal.hidden) {
        closeResetModal();
      } else if (!dom.mobileNav.hidden) {
        closeMobileMenu();
      }
      return;
    }

    if (state.view !== 'play' || !dom.confirmModal.hidden) return;

    // Number keys 1–9 map directly to squares 0–8
    if (event.key >= '1' && event.key <= '9' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      handleCellClick(Number(event.key) - 1);
      return;
    }

    // Arrow key navigation within the 3x3 board
    const activeEl = document.activeElement;
    if (activeEl && activeEl.classList.contains('cell')) {
      const idx = Number(activeEl.dataset.index);
      let nextIdx = idx;
      if (event.key === 'ArrowRight') nextIdx = (idx + 1) % 9;
      else if (event.key === 'ArrowLeft') nextIdx = (idx + 8) % 9;
      else if (event.key === 'ArrowDown') nextIdx = (idx + 3) % 9;
      else if (event.key === 'ArrowUp') nextIdx = (idx + 6) % 9;

      if (nextIdx !== idx) {
        event.preventDefault();
        dom.cells[nextIdx].focus();
      }
    }
  });
}

/* ==========================================================================
   Application Bootstrapping
   ========================================================================== */

function initApp() {
  applyTheme(persisted.theme);
  applySoundSetting(persisted.soundEnabled);
  initFloatingBackground();
  bindEvents();
  resetBoard();
  updateAllStatsViews();
  startHomePreview();
}

initApp();
