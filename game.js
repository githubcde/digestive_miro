/**
 * 소화기관 미로탐험: 영양소 변신 대작전
 * Canvas 게임 엔진
 */

// --- Sound Engine (Web Audio API) ---
const SoundFX = (() => {
  let ctx = null;
  let enabled = true;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function playTone(freq, type = 'sine', duration = 0.14, gainVal = 0.12, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + duration);
      }
      gain.gain.setValueAtTime(gainVal, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + duration);
    } catch (e) {}
  }

  return {
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    isEnabled() {
      return enabled;
    },
    pickup() {
      playTone(520, 'triangle', 0.15, 0.14, 880);
    },
    transform() {
      playTone(440, 'sine', 0.12, 0.14, 660);
      setTimeout(() => playTone(660, 'triangle', 0.18, 0.14, 990), 90);
    },
    hurt() {
      playTone(200, 'sawtooth', 0.22, 0.1, 100);
    },
    blocked() {
      playTone(160, 'square', 0.1, 0.06, 120);
    },
    door() {
      playTone(523, 'sine', 0.12, 0.12);
      setTimeout(() => playTone(659, 'sine', 0.12, 0.12), 100);
      setTimeout(() => playTone(784, 'triangle', 0.25, 0.15), 200);
    },
    quizOk() {
      playTone(587, 'sine', 0.12, 0.12);
      setTimeout(() => playTone(880, 'triangle', 0.22, 0.14), 100);
    }
  };
})();

// --- Tile Legend ---
// '#' = Wall
// '.' = Floor
// 'S' = Start
// 'E' = Exit Door (Stage Clear / Villus Door on Stage 4)
// 'A' = Amylase (Starch -> Maltose)
// 'M' = Maltase enzyme
// 'U' = Sucrase enzyme
// 'L' = Lactase enzyme
// 'X' = Stomach Acid hazard
// 'R' = Hard Lump (Obstacle)
// 'N' = Narrow Passage (Requires Maltose/50% or Glucose/25% depending on stage)

const STAGES = [
  {
    id: 1,
    name: "1. 입 (아밀레이스)",
    bgTheme: "#ffeef0",
    wallColor: "#e8a5ad",
    wallBorder: "#c97b84",
    floorColor: "#fff7f8",
    startForm: "starch",
    requiredFormForNarrow: "maltose",
    requiredFormForExit: "maltose",
    requiredEnzymes: ["A"],
    tip: "침(아밀레이스)을 먹어 엿당(50%)으로 작아져야 좁은 길을 지날 수 있어요!",
    grid: [
      "#############",
      "#S..#...#...#",
      "#.#.#.#.#.#.#",
      "#.#...#A#.#.#",
      "#.#####.#.###",
      "#.....#...#.#",
      "#.###.#####.#",
      "#...#...N..E#",
      "#############"
    ],
    quiz: {
      q: "입에서 나오는 '아밀레이스(침)'는 녹말을 어떤 영양소로 분해할까요?",
      options: ["엿당", "지방", "단백질"],
      answer: 0,
      explain: "정답! 입 속의 아밀레이스는 큰 녹말을 절반 크기인 '엿당'으로 분해해 줍니다."
    }
  },
  {
    id: 2,
    name: "2. 식도 (위산 회피)",
    bgTheme: "#fff3e0",
    wallColor: "#e5b27a",
    wallBorder: "#b88246",
    floorColor: "#fffaf2",
    startForm: "maltose",
    requiredFormForNarrow: "maltose",
    requiredFormForExit: "maltose",
    requiredEnzymes: [],
    tip: "위산(빨간 뭉덩이)에 닿으면 체력이 줄어요! 안전한 길로 돌아 통과하세요.",
    grid: [
      "#############",
      "#S...X..#...#",
      "#.#.#.#.#.#.#",
      "#...#...#X#.#",
      "#.###.#.#.#.#",
      "#...X...#...#",
      "#.###.#.#.###",
      "#.....#..N.E#",
      "#############"
    ],
    quiz: {
      q: "식도의 역할로 가장 알맞은 것은 무엇일까요?",
      options: ["음식을 위로 내려보내는 통로", "영양소를 최종 흡수하는 곳", "쓸개즙을 만드는 곳"],
      answer: 0,
      explain: "정답! 식도는 꿈틀운동으로 씹은 음식을 위까지 안전하게 내려보냅니다."
    }
  },
  {
    id: 3,
    name: "3. 위 (딱딱한 덩어리)",
    bgTheme: "#eef7e6",
    wallColor: "#9cc27e",
    wallBorder: "#6b8f50",
    floorColor: "#f8fcf4",
    startForm: "maltose",
    requiredFormForNarrow: "maltose",
    requiredFormForExit: "maltose",
    requiredEnzymes: ["M"],
    tip: "딱딱한 덩어리를 피해 돌아가고, 말타아제(초록 효소)를 챙겨 문을 여세요!",
    grid: [
      "#############",
      "#S..#...#..M#",
      "#.#.#.R.#.#.#",
      "#.#...X...#.#",
      "#.###.###.#.#",
      "#...R.#...#.#",
      "#.#####.X.###",
      "#.....#..N.E#",
      "#############"
    ],
    quiz: {
      q: "위에서는 강한 산성 물질인 무엇이 나와 세균을 없애고 소화를 도울까요?",
      options: ["위산(위액)", "침(타액)", "혈액"],
      answer: 0,
      explain: "정답! 위의 위산은 음식 속 세균을 살균하고 단백질 소화를 돕습니다."
    }
  },
  {
    id: 4,
    name: "4. 소장 (최종 변신!)",
    bgTheme: "#eef2ff",
    wallColor: "#8fa8d9",
    wallBorder: "#5b76ad",
    floorColor: "#f6f8ff",
    startForm: "maltose",
    requiredFormForNarrow: "glucose",
    requiredFormForExit: "glucose",
    requiredEnzymes: ["M", "U", "L"],
    tip: "말타아제·수크라아제·락타아제를 모두 모으면 포도당(25%)으로 변신해 융털 문이 열려요!",
    grid: [
      "#############",
      "#S..#M..#..U#",
      "#.#...#...#.#",
      "#.#.X.#.R.#.#",
      "#.###.#.###.#",
      "#...#...#.#.#",
      "#.R.#.L.X.###",
      "#...#....N.E#",
      "#############"
    ],
    quiz: {
      q: "소장에서 최종적으로 작아진 탄수화물은 어떤 형태로 융털에 흡수될까요?",
      options: ["포도당", "녹말", "쌀밥"],
      answer: 0,
      explain: "정답! 엿당이 최종 분해된 가장 작은 '포도당' 상태가 되어야 소장 융털로 흡수됩니다!"
    }
  }
];

const FORM_CONFIG = {
  starch:  { label: "녹말 (100%)", radiusRatio: 0.38, color: "#fef3c7", stroke: "#d97706", sizeRank: 3 },
  maltose: { label: "엿당 (50%)",  radiusRatio: 0.27, color: "#fde047", stroke: "#ca8a04", sizeRank: 2 },
  glucose: { label: "포도당 (25%)", radiusRatio: 0.19, color: "#c4b5fd", stroke: "#7c3aed", sizeRank: 1 }
};

const ENZYME_INFO = {
  A: { name: "아밀레이스", color: "#38bdf8", label: "침" },
  M: { name: "말타아제",   color: "#4ade80", label: "말" },
  U: { name: "수크라아제", color: "#c084fc", label: "수" },
  L: { name: "락타아제",   color: "#fbbf24", label: "락" }
};

// --- Game State ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const container = document.getElementById('canvasContainer');

const COLS = 13;
const ROWS = 9;
let tileSize = 48;

let gameState = 'menu'; // menu, playing, paused, quiz, gameover, clear
let stageIndex = 0;
let grid = [];
let player = { x: 1, y: 1, px: 0, py: 0, form: 'starch', mood: 'happy', invuln: 0 };
let hp = 5;
const maxHp = 5;
let score = 0;
let elapsedSec = 0;
let collectedEnzymes = new Set();
let totalEnzymesNeeded = 0;
let moveCooldown = 0;
let animTime = 0;
let keys = {};
let toastTimer = null;
let lastTimestamp = 0;
let quizAnswered = false;
let swipeStart = null;

// UI References
const hudStage = document.getElementById('hudStage');
const hudForm = document.getElementById('hudForm');
const hudHearts = document.getElementById('hudHearts');
const hudEnzymes = document.getElementById('hudEnzymes');
const hudScore = document.getElementById('hudScore');
const hudTimer = document.getElementById('hudTimer');
const toastMsg = document.getElementById('toastMsg');

const startOverlay = document.getElementById('startOverlay');
const pauseOverlay = document.getElementById('pauseOverlay');
const quizOverlay = document.getElementById('quizOverlay');
const endOverlay = document.getElementById('endOverlay');

function showToast(text, duration = 2200) {
  toastMsg.textContent = text;
  toastMsg.style.opacity = '1';
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMsg.style.opacity = '0';
  }, duration);
}

function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(Math.floor(sec % 60)).padStart(2, '0');
  return `${m}:${s}`;
}

function updateHUD() {
  const st = STAGES[stageIndex];
  hudStage.textContent = st.name;
  hudForm.textContent = FORM_CONFIG[player.form].label;
  hudHearts.textContent = '❤️'.repeat(hp) + '🤍'.repeat(Math.max(0, maxHp - hp));
  hudEnzymes.textContent = `${collectedEnzymes.size} / ${totalEnzymesNeeded}`;
  hudScore.textContent = `점수: ${score}`;
  hudTimer.textContent = `⏱ ${formatTime(elapsedSec)}`;
}

function resizeCanvas() {
  const rect = container.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  tileSize = Math.min(rect.width / COLS, rect.height / ROWS);
  syncPlayerPixelPos();
}

function syncPlayerPixelPos() {
  player.px = player.x * tileSize + tileSize / 2;
  player.py = player.y * tileSize + tileSize / 2;
}

function hideAllOverlays() {
  startOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  quizOverlay.classList.add('hidden');
  endOverlay.classList.add('hidden');
}

function loadStage(idx) {
  stageIndex = idx;
  const st = STAGES[idx];
  grid = st.grid.map(row => row.split(''));
  collectedEnzymes = new Set();
  totalEnzymesNeeded = st.requiredEnzymes.length;
  player.form = st.startForm;
  player.mood = 'happy';
  player.invuln = 0;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] === 'S') {
        player.x = c;
        player.y = r;
      }
    }
  }
  syncPlayerPixelPos();
  updateHUD();
  showToast(st.tip, 3200);
}

function startGame() {
  hp = maxHp;
  score = 0;
  elapsedSec = 0;
  hideAllOverlays();
  loadStage(0);
  gameState = 'playing';
  lastTimestamp = performance.now();
}

function restartCurrentStage() {
  if (gameState === 'menu') return;
  if (gameState === 'gameover' || gameState === 'clear') {
    startGame();
    return;
  }
  hideAllOverlays();
  loadStage(stageIndex);
  hp = Math.max(hp, 3);
  gameState = 'playing';
  updateHUD();
}

function canPassForm(currentForm, requiredForm) {
  return FORM_CONFIG[currentForm].sizeRank <= FORM_CONFIG[requiredForm].sizeRank;
}

function hasRequiredEnzymes(stage) {
  return stage.requiredEnzymes.every(e => collectedEnzymes.has(e));
}

function canOpenExit(stage) {
  return canPassForm(player.form, stage.requiredFormForExit) && hasRequiredEnzymes(stage);
}

function attemptMove(dx, dy) {
  if (gameState !== 'playing') return;
  const nx = player.x + dx;
  const ny = player.y + dy;
  if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return;

  const tile = grid[ny][nx];
  const st = STAGES[stageIndex];

  // Wall
  if (tile === '#') return;

  // Hard Lump obstacle
  if (tile === 'R') {
    SoundFX.blocked();
    showToast("딱딱한 덩어리가 길을 막고 있어요! 돌아서 가세요.");
    return;
  }

  // Narrow Passage check
  if (tile === 'N') {
    if (!canPassForm(player.form, st.requiredFormForNarrow)) {
      SoundFX.blocked();
      const reqLabel = FORM_CONFIG[st.requiredFormForNarrow].label;
      showToast(`너무 커서 통과 못 해요! ${reqLabel} 상태로 변신하세요.`);
      return;
    }
  }

  // Exit Door check
  if (tile === 'E') {
    if (!canPassForm(player.form, st.requiredFormForExit)) {
      SoundFX.blocked();
      const reqLabel = FORM_CONFIG[st.requiredFormForExit].label;
      showToast(`아직 문이 안 열렸어요! 효소를 모아 ${reqLabel} 상태로 변신하세요.`);
      return;
    }
    if (!hasRequiredEnzymes(st)) {
      SoundFX.blocked();
      const missing = st.requiredEnzymes
        .filter(e => !collectedEnzymes.has(e))
        .map(e => ENZYME_INFO[e].name)
        .join(', ');
      showToast(`아직 문이 잠겨 있어요! ${missing} 효소를 먼저 챙기세요.`);
      return;
    }
    // Stage Clear!
    SoundFX.door();
    score += 200;
    updateHUD();
    openQuizModal(st);
    return;
  }

  // Move player
  player.x = nx;
  player.y = ny;

  // Check Enzymes
  if (tile === 'A' || tile === 'M' || tile === 'U' || tile === 'L') {
    grid[ny][nx] = '.';
    collectedEnzymes.add(tile);
    score += 100;
    player.mood = 'happy';

    if (tile === 'A') {
      player.form = 'maltose';
      SoundFX.transform();
      showToast("아밀레이스 획득! 녹말 → 엿당(50%)으로 변신했어요! ✨");
    } else if (stageIndex === 3 && hasRequiredEnzymes(st)) {
      player.form = 'glucose';
      SoundFX.transform();
      showToast("최종 변신 완료! 엿당 → 포도당(25%)! 소장 융털 문이 열렸어요! 🎉", 3200);
    } else if (stageIndex === 2 && hasRequiredEnzymes(st)) {
      SoundFX.pickup();
      showToast(`${ENZYME_INFO[tile].name} 획득! (+100점) 이제 출구 문이 열렸어요! ✨`, 2600);
    } else {
      SoundFX.pickup();
      showToast(`${ENZYME_INFO[tile].name} 획득! (+100점)`);
    }
    updateHUD();
  }

  // Check Acid Hazard
  if (tile === 'X' && player.invuln <= 0) {
    hp = Math.max(0, hp - 1);
    player.invuln = 1.2;
    player.mood = 'hurt';
    SoundFX.hurt();
    showToast("앗! 위산에 닿아 체력이 줄었어요! 조심하세요.");
    updateHUD();
    if (hp <= 0) {
      triggerGameOver();
    }
  }
}

function openQuizModal(stage) {
  gameState = 'quiz';
  quizAnswered = false;
  const q = stage.quiz;
  document.getElementById('quizTitle').textContent = `${stage.name} 클리어!`;
  document.getElementById('quizQuestion').textContent = q.q;
  document.getElementById('quizFeedback').textContent = '';
  document.getElementById('btnQuizNext').classList.add('hidden');

  const optsDiv = document.getElementById('quizOptions');
  optsDiv.innerHTML = '';
  q.options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = "btn-bubble w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-purple-100 text-slate-800 text-sm font-bold text-left border border-slate-200";
    btn.textContent = `${i + 1}. ${opt}`;
    btn.onclick = () => {
      if (quizAnswered) return;
      quizAnswered = true;
      const allBtns = optsDiv.querySelectorAll('button');
      allBtns.forEach(b => {
        b.disabled = true;
        b.classList.remove('hover:bg-purple-100');
      });
      const fb = document.getElementById('quizFeedback');
      if (i === q.answer) {
        btn.classList.remove('bg-slate-100', 'border-slate-200');
        btn.classList.add('bg-emerald-200', 'border-emerald-400', 'text-emerald-900');
        fb.className = "text-xs font-bold text-emerald-700 mb-2";
        fb.textContent = `⭕ ${q.explain} (+150 보너스 점수!)`;
        score += 150;
        SoundFX.quizOk();
        updateHUD();
      } else {
        btn.classList.remove('bg-slate-100', 'border-slate-200');
        btn.classList.add('bg-rose-200', 'border-rose-400', 'text-rose-900');
        allBtns[q.answer].classList.remove('bg-slate-100', 'border-slate-200');
        allBtns[q.answer].classList.add('bg-emerald-100', 'border-emerald-400', 'text-emerald-900');
        fb.className = "text-xs font-bold text-rose-700 mb-2";
        fb.textContent = `❌ 아쉬워요! 정답은 '${q.options[q.answer]}'입니다. ${q.explain}`;
        SoundFX.blocked();
      }
      document.getElementById('btnQuizNext').classList.remove('hidden');
    };
    optsDiv.appendChild(btn);
  });

  quizOverlay.classList.remove('hidden');
}

function proceedAfterQuiz() {
  quizOverlay.classList.add('hidden');
  if (stageIndex + 1 < STAGES.length) {
    loadStage(stageIndex + 1);
    gameState = 'playing';
  } else {
    triggerClear();
  }
}

function triggerGameOver() {
  gameState = 'gameover';
  document.getElementById('endEmoji').textContent = '😵';
  document.getElementById('endTitle').textContent = '체력이 다 떨어졌어요';
  document.getElementById('endStars').textContent = '🤍🤍🤍';
  document.getElementById('endSummary').textContent = '위산을 피해서 다시 한 번 소화기관 탐험에 도전해 보세요!';
  document.getElementById('endScore').textContent = `${score}점`;
  document.getElementById('endTime').textContent = formatTime(elapsedSec);
  document.getElementById('endHp').textContent = `${hp} / ${maxHp}`;
  endOverlay.classList.remove('hidden');
}

function triggerClear() {
  gameState = 'clear';
  const stars = hp >= 4 ? '⭐⭐⭐' : (hp >= 2 ? '⭐⭐🤍' : '⭐🤍🤍');
  document.getElementById('endEmoji').textContent = '🎉';
  document.getElementById('endTitle').textContent = '소장 융털 흡수 성공!';
  document.getElementById('endStars').textContent = stars;
  document.getElementById('endSummary').textContent = '녹말 → 엿당 → 포도당 변신 대작전을 완벽하게 클리어했어요! 우리 몸에 든든한 에너지가 전달되었답니다.';
  document.getElementById('endScore').textContent = `${score}점`;
  document.getElementById('endTime').textContent = formatTime(elapsedSec);
  document.getElementById('endHp').textContent = `${hp} / ${maxHp}`;
  endOverlay.classList.remove('hidden');
}

// --- Drawing Functions ---
function drawRoundRect(x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.fill();
  ctx.stroke();
}

function drawMaze() {
  const st = STAGES[stageIndex];
  const dpr = window.devicePixelRatio || 1;
  const offsetX = (canvas.width / dpr - COLS * tileSize) / 2;
  const offsetY = (canvas.height / dpr - ROWS * tileSize) / 2;

  ctx.save();
  ctx.translate(offsetX, offsetY);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = c * tileSize;
      const y = r * tileSize;
      const t = grid[r][c];

      // Floor
      ctx.fillStyle = st.floorColor;
      ctx.fillRect(x, y, tileSize + 0.5, tileSize + 0.5);

      if (t === '#') {
        ctx.fillStyle = st.wallColor;
        ctx.strokeStyle = st.wallBorder;
        ctx.lineWidth = 2;
        drawRoundRect(x + 2, y + 2, tileSize - 4, tileSize - 4, Math.max(6, tileSize * 0.2));
      } else if (t === 'N') {
        // Narrow passage visual gates
        ctx.fillStyle = st.wallColor;
        ctx.strokeStyle = st.wallBorder;
        ctx.lineWidth = 1.5;
        const gap = tileSize * 0.24;
        drawRoundRect(x + 1, y + 1, tileSize - 2, gap, 4);
        drawRoundRect(x + 1, y + tileSize - gap - 1, tileSize - 2, gap, 4);
      } else if (t === 'X') {
        // Stomach acid puddle
        const pulse = Math.sin(animTime * 5 + c + r) * 2;
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.ellipse(x + tileSize / 2, y + tileSize / 2, tileSize * 0.34 + pulse * 0.4, tileSize * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fee2e2';
        ctx.beginPath();
        ctx.arc(x + tileSize * 0.42, y + tileSize * 0.44, tileSize * 0.06, 0, Math.PI * 2);
        ctx.arc(x + tileSize * 0.58, y + tileSize * 0.52, tileSize * 0.05, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === 'R') {
        // Hard lump rock
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x + tileSize / 2, y + tileSize / 2, tileSize * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(x + tileSize * 0.4, y + tileSize * 0.4, tileSize * 0.08, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === 'A' || t === 'M' || t === 'U' || t === 'L') {
        // Enzyme Potion Bottle
        const bob = Math.sin(animTime * 4 + c) * 3;
        const info = ENZYME_INFO[t];
        ctx.fillStyle = info.color;
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(x + tileSize / 2, y + tileSize / 2 + bob, tileSize * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Bottle neck
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x + tileSize / 2 - tileSize * 0.08, y + tileSize * 0.2 + bob, tileSize * 0.16, tileSize * 0.12);
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(10, tileSize * 0.23)}px "Noto Sans KR"`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(info.label, x + tileSize / 2, y + tileSize / 2 + bob + 1);
      } else if (t === 'E') {
        // Exit / Villus Door
        const open = canOpenExit(st);
        ctx.fillStyle = open ? '#f9a8d4' : '#cbd5e1';
        ctx.strokeStyle = open ? '#be185d' : '#64748b';
        ctx.lineWidth = 2.5;
        drawRoundRect(x + tileSize * 0.15, y + tileSize * 0.12, tileSize * 0.7, tileSize * 0.76, tileSize * 0.32);
        ctx.fillStyle = open ? '#fff1f2' : '#475569';
        ctx.font = `bold ${Math.max(10, tileSize * 0.26)}px "Jua", "Noto Sans KR"`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(open ? '열림!' : '잠김', x + tileSize / 2, y + tileSize / 2);
      }
    }
  }

  // Draw Player Character with Smooth Interpolation
  const targetPx = player.x * tileSize + tileSize / 2;
  const targetPy = player.y * tileSize + tileSize / 2;
  player.px += (targetPx - player.px) * 0.32;
  player.py += (targetPy - player.py) * 0.32;

  if (player.invuln > 0 && Math.floor(animTime * 16) % 2 === 0) {
    // Blink when invulnerable
  } else {
    const cfg = FORM_CONFIG[player.form];
    const r = tileSize * cfg.radiusRatio;
    ctx.save();
    ctx.translate(player.px, player.py);

    // Glow for glucose
    if (player.form === 'glucose') {
      ctx.shadowColor = '#a78bfa';
      ctx.shadowBlur = 12;
    }

    ctx.fillStyle = cfg.color;
    ctx.strokeStyle = cfg.stroke;
    ctx.lineWidth = 2.5;

    if (player.form === 'starch') {
      // Fluffy cloud-like starch
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.36, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (player.form === 'maltose') {
      // Double oval maltose
      ctx.beginPath();
      ctx.ellipse(-r * 0.35, 0, r * 0.65, r * 0.75, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.35, 0, r * 0.65, r * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Cute round glucose
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.shadowBlur = 0;
    // Eyes
    ctx.fillStyle = '#1e293b';
    const eyeX = r * 0.28;
    const eyeY = -r * 0.08;
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, Math.max(2, r * 0.14), 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, Math.max(2, r * 0.14), 0, Math.PI * 2);
    ctx.fill();

    // Mouth / Expression
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (player.invuln > 0) {
      ctx.arc(0, r * 0.35, r * 0.18, Math.PI, 0);
    } else {
      ctx.arc(0, r * 0.15, r * 0.18, 0, Math.PI);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

// --- Main Loop ---
function gameLoop(ts) {
  const dt = Math.min(0.05, (ts - lastTimestamp) / 1000 || 0.016);
  lastTimestamp = ts;
  animTime += dt;

  if (gameState === 'playing') {
    elapsedSec += dt;
    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
    if (moveCooldown > 0) moveCooldown -= dt;

    // Continuous key hold movement
    if (moveCooldown <= 0) {
      let dx = 0;
      let dy = 0;
      if (keys['ArrowUp'] || keys['KeyW']) dy = -1;
      else if (keys['ArrowDown'] || keys['KeyS']) dy = 1;
      else if (keys['ArrowLeft'] || keys['KeyA']) dx = -1;
      else if (keys['ArrowRight'] || keys['KeyD']) dx = 1;
      if (dx !== 0 || dy !== 0) {
        attemptMove(dx, dy);
        moveCooldown = 0.14;
      }
    }
    hudTimer.textContent = `⏱ ${formatTime(elapsedSec)}`;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (grid.length > 0) drawMaze();

  requestAnimationFrame(gameLoop);
}

// --- Input & Events ---
function togglePause() {
  if (gameState === 'playing') {
    gameState = 'paused';
    pauseOverlay.classList.remove('hidden');
  } else if (gameState === 'paused') {
    gameState = 'playing';
    pauseOverlay.classList.add('hidden');
  }
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  keys[e.code] = true;

  if (e.code === 'KeyP' || e.code === 'Escape') {
    togglePause();
    return;
  }

  if ((e.code === 'Enter' || e.code === 'Space') && gameState === 'menu') {
    startGame();
    return;
  }

  if ((e.code === 'Enter' || e.code === 'Space') && gameState === 'quiz' && quizAnswered) {
    proceedAfterQuiz();
    return;
  }

  // Debug shortcut: N for next stage
  if (e.code === 'KeyN' && gameState === 'playing') {
    if (stageIndex + 1 < STAGES.length) loadStage(stageIndex + 1);
    else triggerClear();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

document.querySelectorAll('.dpad-btn').forEach(btn => {
  const dir = btn.dataset.dir;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (dir === 'up') attemptMove(0, -1);
    if (dir === 'down') attemptMove(0, 1);
    if (dir === 'left') attemptMove(-1, 0);
    if (dir === 'right') attemptMove(1, 0);
  });
});

// Touch swipe support on canvas
canvas.addEventListener('pointerdown', (e) => {
  swipeStart = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointerup', (e) => {
  if (!swipeStart || gameState !== 'playing') return;
  const dx = e.clientX - swipeStart.x;
  const dy = e.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  if (Math.abs(dx) > Math.abs(dy)) {
    attemptMove(dx > 0 ? 1 : -1, 0);
  } else {
    attemptMove(0, dy > 0 ? 1 : -1);
  }
});

document.getElementById('btnStart').onclick = startGame;
document.getElementById('btnPlayAgain').onclick = startGame;
document.getElementById('btnRestart').onclick = restartCurrentStage;
document.getElementById('btnPause').onclick = togglePause;
document.getElementById('btnResume').onclick = togglePause;
document.getElementById('btnSound').onclick = (e) => {
  const on = SoundFX.toggle();
  e.target.textContent = on ? '🔊 소리 ON' : '🔇 소리 OFF';
};
document.getElementById('btnQuizNext').onclick = proceedAfterQuiz;

window.addEventListener('resize', resizeCanvas);
window.addEventListener('load', () => {
  resizeCanvas();
  loadStage(0);
  gameState = 'menu';
  lastTimestamp = performance.now();
  requestAnimationFrame(gameLoop);
});
