/**
 * Graveyard Shift — app.js
 * Haunted Pomodoro focus timer. No framework, no CDN, no build step.
 * Works from file:// and GitHub Pages. All state in localStorage.
 */

'use strict';

// ── Constants ──────────────────────────────────────────────────────
const PHASES = { focus: 'focus', short: 'short', long: 'long' };
const PHASE_LABEL = { focus: 'Focus', short: 'Short Break', long: 'Long Break' };
const DEFAULT_FOCUS = 25;
const SHORT_BREAK   = 5;
const LONG_BREAK    = 15;
const LONG_AFTER    = 4;   // long break after every 4th focus session
const CIRCUMFERENCE = 2 * Math.PI * 140; // radius=140 matches SVG

// ── State ───────────────────────────────────────────────────────────
let state = {
  phase:         PHASES.focus,
  cycleCount:    0,           // completed focus sessions in current cycle (0–3)
  focusDuration: DEFAULT_FOCUS,
  remaining:     DEFAULT_FOCUS * 60, // seconds
  running:       false,
  endTime:       null,        // ms timestamp when current phase ends
  muted:         false,
};

let tickInterval = null;

// ── localStorage helpers ────────────────────────────────────────────
const LS = {
  getTasks()  { try { return JSON.parse(localStorage.getItem('gs_tasks') || '[]'); } catch { return []; } },
  setTasks(t) { localStorage.setItem('gs_tasks', JSON.stringify(t)); },

  getStats()  {
    const def = { totalSessions:0, totalMinutes:0, lastSessionDate:'', streak:0, todaySessions:0, todayDate:'' };
    try { return Object.assign(def, JSON.parse(localStorage.getItem('gs_stats') || '{}')); }
    catch { return def; }
  },
  setStats(s) { localStorage.setItem('gs_stats', JSON.stringify(s)); },

  getMuted()        { return localStorage.getItem('gs_muted') === 'true'; },
  setMuted(v)       { localStorage.setItem('gs_muted', v ? 'true' : 'false'); },

  getFocusDur()     { return parseInt(localStorage.getItem('gs_focusDuration') || String(DEFAULT_FOCUS), 10); },
  setFocusDur(v)    { localStorage.setItem('gs_focusDuration', String(v)); },

  getActiveTask()   { return localStorage.getItem('gs_activeTask'); },
  setActiveTask(id) {
    if (id) localStorage.setItem('gs_activeTask', id);
    else    localStorage.removeItem('gs_activeTask');
  },

  getAmbience() {
    const def = { rain:false, wind:false, crows:false, drone:false,
                  volumes: { rain:50, wind:45, crows:35, drone:40 } };
    try {
      const s = JSON.parse(localStorage.getItem('gs_ambience') || '{}');
      return {
        on: false, // autoplay policy: never restore 'on' state at page load
        rain:  !!s.rain,  wind:  !!s.wind,
        crows: !!s.crows, drone: !!s.drone,
        volumes: Object.assign({}, def.volumes, s.volumes || {}),
      };
    } catch { return Object.assign({ on: false }, def); }
  },
  setAmbience(a) { localStorage.setItem('gs_ambience', JSON.stringify(a)); },
};

// ── DOM refs ────────────────────────────────────────────────────────
const $  = id => document.getElementById(id);
const timerDigits   = $('timerDigits');
const phaseLabel    = $('phaseLabel');
const ringProgress  = $('ringProgress');
const startPauseBtn = $('startPauseBtn');
const resetBtn      = $('resetBtn');
const muteBtn       = $('muteBtn');
const iconUnmuted   = $('iconUnmuted');
const iconMuted     = $('iconMuted');
const tombstoneList = $('tombstoneList');
const taskInput     = $('taskInput');
const addTaskBtn    = $('addTaskBtn');
const statsContainer= $('statsContainer');
const resetStatsBtn = $('resetStatsBtn');
const resetConfirm  = $('resetConfirm');
const confirmYes    = $('confirmResetYes');
const confirmNo     = $('confirmResetNo');
const customDuration= $('customDuration');
const presetPills   = document.querySelectorAll('.preset-pill');

// ── Init ring ───────────────────────────────────────────────────────
ringProgress.style.strokeDasharray  = CIRCUMFERENCE;
ringProgress.style.strokeDashoffset = 0;

// ── Timer helpers ───────────────────────────────────────────────────
function phaseDuration() {
  if (state.phase === PHASES.focus)  return state.focusDuration * 60;
  if (state.phase === PHASES.short)  return SHORT_BREAK * 60;
  return LONG_BREAK * 60;
}

function formatTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return m + ':' + s;
}

function updateRing(remaining, total) {
  const fraction = total > 0 ? Math.max(0, remaining / total) : 0;
  ringProgress.style.strokeDashoffset = CIRCUMFERENCE * (1 - fraction);
  if (state.phase === PHASES.focus) {
    ringProgress.classList.remove('phase-break');
  } else {
    ringProgress.classList.add('phase-break');
  }
}

function renderTimerUI() {
  const total = phaseDuration();
  timerDigits.textContent = formatTime(state.remaining);
  phaseLabel.textContent  = PHASE_LABEL[state.phase];
  updateRing(state.remaining, total);

  // Button label
  if (state.running) {
    startPauseBtn.textContent = 'Pause';
  } else if (state.remaining <= 0) {
    startPauseBtn.textContent = state.phase === PHASES.focus ? 'Start break' : 'Start focus';
  } else {
    startPauseBtn.textContent = state.phase === PHASES.focus ? 'Start focus' : 'Start break';
  }

  // Presets + custom input disabled while running
  const disabled = state.running;
  presetPills.forEach(p => { p.disabled = disabled; });
  customDuration.disabled = disabled;
}

// ── Timer core ──────────────────────────────────────────────────────
function startTimer() {
  if (state.running) return;
  if (state.remaining <= 0) {
    // already finished — advance and restart
    advancePhase();
    return;
  }
  state.endTime = Date.now() + state.remaining * 1000;
  state.running = true;
  tickInterval  = setInterval(tick, 250);
  renderTimerUI();
}

function pauseTimer() {
  if (!state.running) return;
  state.remaining = Math.max(0, (state.endTime - Date.now()) / 1000);
  clearInterval(tickInterval);
  tickInterval = null;
  state.running = false;
  state.endTime = null;
  renderTimerUI();
}

function resetTimer() {
  clearInterval(tickInterval);
  tickInterval  = null;
  state.running = false;
  state.endTime = null;
  state.remaining = phaseDuration();
  renderTimerUI();
}

function tick() {
  if (!state.running) return;
  const rem = (state.endTime - Date.now()) / 1000;
  if (rem <= 0) {
    state.remaining = 0;
    clearInterval(tickInterval);
    tickInterval = null;
    state.running = false;
    renderTimerUI();
    phaseComplete();
    return;
  }
  state.remaining = rem;
  renderTimerUI();
}

function phaseComplete() {
  playChime();
  if (state.phase === PHASES.focus) {
    recordSession(state.focusDuration);
    state.cycleCount++;
    if (state.cycleCount >= LONG_AFTER) {
      state.cycleCount = 0;
      state.phase = PHASES.long;
    } else {
      state.phase = PHASES.short;
    }
  } else {
    state.phase = PHASES.focus;
  }
  state.remaining = phaseDuration();
  state.endTime   = null;
  // Auto-start next phase
  state.endTime = Date.now() + state.remaining * 1000;
  state.running = true;
  tickInterval  = setInterval(tick, 250);
  renderTimerUI();
}

function advancePhase() {
  if (state.phase === PHASES.focus) {
    state.phase = state.cycleCount >= LONG_AFTER - 1 ? PHASES.long : PHASES.short;
  } else {
    state.phase = PHASES.focus;
  }
  state.remaining = phaseDuration();
  startTimer();
}

// Resync when tab becomes visible again
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.running && state.endTime) {
    const rem = (state.endTime - Date.now()) / 1000;
    if (rem <= 0) {
      state.remaining = 0;
      clearInterval(tickInterval);
      tickInterval = null;
      state.running = false;
      renderTimerUI();
      phaseComplete();
    } else {
      state.remaining = rem;
      renderTimerUI();
    }
  }
});

// ── Chime ───────────────────────────────────────────────────────────
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playChime() {
  if (state.muted) return;
  try {
    const ctx  = getAudioCtx();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.6);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 1.6);
  } catch (e) {
    // AudioContext not available (e.g. file:// with restrictions) — silent fail
  }
}

// ── Mute toggle ─────────────────────────────────────────────────────
function setMuted(val) {
  state.muted = val;
  LS.setMuted(val);
  muteBtn.setAttribute('aria-pressed', val ? 'true' : 'false');
  muteBtn.setAttribute('aria-label', val ? 'Unmute chime' : 'Mute chime');
  iconUnmuted.style.display = val ? 'none' : '';
  iconMuted.style.display   = val ? ''     : 'none';
}

muteBtn.addEventListener('click', () => setMuted(!state.muted));

// ── Preset pills ─────────────────────────────────────────────────────
function setFocusDuration(min) {
  min = Math.max(1, Math.min(120, parseInt(min, 10)));
  if (isNaN(min)) return;
  state.focusDuration = min;
  LS.setFocusDur(min);
  customDuration.value = min;
  // Update active pill
  presetPills.forEach(p => {
    p.classList.toggle('active', parseInt(p.dataset.min, 10) === min);
  });
  if (state.phase === PHASES.focus && !state.running) {
    state.remaining = min * 60;
  }
  renderTimerUI();
}

presetPills.forEach(p => {
  p.addEventListener('click', () => setFocusDuration(parseInt(p.dataset.min, 10)));
});
customDuration.addEventListener('change', () => setFocusDuration(customDuration.value));
customDuration.addEventListener('keydown', e => {
  if (e.key === 'Enter') setFocusDuration(customDuration.value);
});

// ── Start/Pause button ───────────────────────────────────────────────
startPauseBtn.addEventListener('click', () => {
  if (state.running) pauseTimer(); else startTimer();
});
resetBtn.addEventListener('click', resetTimer);

// ── Tasks ────────────────────────────────────────────────────────────
function getTasks() { return LS.getTasks(); }

function saveTasks(tasks) { LS.setTasks(tasks); }

function addTask(text) {
  text = text.trim();
  if (!text) return;
  const tasks = getTasks();
  tasks.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2), text, done: false, doneAt: null });
  saveTasks(tasks);
  renderTasks();
}

function toggleDone(id) {
  const tasks = getTasks();
  const task  = tasks.find(t => t.id === id);
  if (!task) return;
  task.done  = !task.done;
  task.doneAt = task.done ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
  // Focused task completed — release it
  if (task.done && LS.getActiveTask() === id) LS.setActiveTask(null);
  saveTasks(tasks);
  renderTasks();
}

function deleteTask(id) {
  // Focused task deleted — release it
  if (LS.getActiveTask() === id) LS.setActiveTask(null);
  saveTasks(getTasks().filter(t => t.id !== id));
  renderTasks();
}

function renderTasks() {
  // The active focus must reference a live, undone task
  const activeId = LS.getActiveTask();
  const activeTask = activeId ? getTasks().find(t => t.id === activeId && !t.done) : null;
  if (activeId && !activeTask) LS.setActiveTask(null);
  renderFocusTask();

  const tasks = getTasks();
  if (tasks.length === 0) {
    tombstoneList.innerHTML = '<li class="empty-state">No souls at rest yet — add your first task.</li>';
    return;
  }
  tombstoneList.innerHTML = tasks.map(t => `
    <li class="tombstone${t.done ? ' done' : ''}${activeTask && t.id === activeTask.id ? ' active-focus' : ''}"
        data-id="${escHtml(t.id)}"
        role="listitem">
      ${activeTask && t.id === activeTask.id ? '<span class="focus-tag">Tonight\'s focus</span>' : ''}
      <span class="rip-label">R.I.P.</span>
      <span class="task-text">${escHtml(t.text)}</span>
      ${t.doneAt ? `<span class="done-time">${escHtml(t.doneAt)}</span>` : ''}
      <button class="delete-btn" aria-label="Delete task" data-id="${escHtml(t.id)}">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none"
             stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true">
          <line x1="2" y1="2" x2="12" y2="12"/>
          <line x1="12" y1="2" x2="2" y2="12"/>
        </svg>
      </button>
    </li>
  `).join('');

  // Attach events
  tombstoneList.querySelectorAll('.tombstone').forEach(el => {
    el.addEventListener('click', e => {
      if (e.target.closest('.delete-btn')) return; // handled separately
      toggleDone(el.dataset.id);
    });
  });
  tombstoneList.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      deleteTask(btn.dataset.id);
    });
  });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

addTaskBtn.addEventListener('click', () => {
  addTask(taskInput.value);
  taskInput.value = '';
  taskInput.focus();
});
taskInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    addTask(taskInput.value);
    taskInput.value = '';
  }
});

// ── Stats ────────────────────────────────────────────────────────────
function localDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function todayStr() {
  return localDateStr(new Date()); // YYYY-MM-DD, local time
}

function recordSession(minutes) {
  const stats  = LS.getStats();
  const today  = todayStr();

  // Reset today counter if date changed
  if (stats.todayDate !== today) {
    stats.todaySessions = 0;
    stats.todayDate     = today;
  }

  stats.todaySessions++;
  stats.totalSessions++;
  stats.totalMinutes += minutes;

  // Streak logic
  const last = stats.lastSessionDate;
  if (!last) {
    stats.streak = 1;
  } else if (last === today) {
    // same day — streak unchanged
  } else {
    // check if yesterday
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yStr = localDateStr(yesterday);
    if (last === yStr) {
      stats.streak = (stats.streak || 0) + 1;
    } else {
      stats.streak = 1; // streak broken
    }
  }
  stats.lastSessionDate = today;

  LS.setStats(stats);
  renderStats();
}

function renderStats() {
  const stats = LS.getStats();
  const today = todayStr();

  // Reset today count if stale
  let todaySessions = stats.todaySessions;
  if (stats.todayDate !== today) todaySessions = 0;

  if (stats.totalSessions === 0) {
    statsContainer.innerHTML = '<p class="stats-zero">No sessions yet.</p>';
    return;
  }

  statsContainer.innerHTML = `
    <dl class="stats-ledger">
      <div class="stat-row">
        <dt class="stat-label">Sessions laid to rest</dt>
        <dd class="stat-value">
          ${todaySessions} today<span class="stat-sub">/ ${stats.totalSessions} all-time</span>
        </dd>
      </div>
      <div class="stat-row">
        <dt class="stat-label">Focus minutes</dt>
        <dd class="stat-value">${stats.totalMinutes}</dd>
      </div>
      <div class="stat-row">
        <dt class="stat-label">Night streak</dt>
        <dd class="stat-value">${stats.streak} day${stats.streak !== 1 ? 's' : ''}</dd>
      </div>
    </dl>
  `;
}

// Reset stats
resetStatsBtn.addEventListener('click', () => {
  resetConfirm.classList.add('visible');
  resetStatsBtn.style.display = 'none';
});
confirmNo.addEventListener('click', () => {
  resetConfirm.classList.remove('visible');
  resetStatsBtn.style.display = '';
});
confirmYes.addEventListener('click', () => {
  LS.setStats({ totalSessions:0, totalMinutes:0, lastSessionDate:'', streak:0, todaySessions:0, todayDate:'' });
  resetConfirm.classList.remove('visible');
  resetStatsBtn.style.display = '';
  renderStats();
});

// ── Tarot picker ("The Tarot") ───────────────────────────────────────
const TAROT_CARDS = [
  { name: 'The Moon',       motto: 'Trust the dark; one small step at a time.' },
  { name: 'Death',          motto: 'End one thing completely, then begin.' },
  { name: 'The Tower',      motto: 'Break the big task into rubble, then rebuild.' },
  { name: 'The Hanged Man', motto: 'Pause, look sideways, then act.' },
  { name: 'The Hermit',     motto: 'One quiet hour, no noise, just the work.' },
];

const tarotCard     = $('tarotCard');
const drawCardBtn   = $('drawCardBtn');
const cardName      = $('cardName');
const cardMotto     = $('cardMotto');
const tarotNote     = $('tarotNote');
const focusTaskText = $('focusTaskText');

// Show the current active focus task's text (called from renderTasks too)
function renderFocusTask() {
  const id = LS.getActiveTask();
  const task = id ? getTasks().find(t => t.id === id && !t.done) : null;
  if (!task) {
    if (id) LS.setActiveTask(null);
    focusTaskText.textContent = 'No soul chosen — draw a card.';
    return;
  }
  focusTaskText.textContent = task.text;
}

function drawCard() {
  // 1. Pick a random card and reveal it
  const card = TAROT_CARDS[Math.floor(Math.random() * TAROT_CARDS.length)];
  cardName.textContent  = card.name;
  cardMotto.textContent = card.motto;

  // 2. Pick a random undone task as the new focus
  const undone = getTasks().filter(t => !t.done);
  if (undone.length === 0) {
    tarotNote.textContent = 'No souls await — add a task first.';
    LS.setActiveTask(null);
  } else {
    const pick = undone[Math.floor(Math.random() * undone.length)];
    LS.setActiveTask(pick.id);
    tarotNote.textContent = '';
  }

  // 3. Flip: remove then re-add .flipped so the transition replays
  tarotCard.classList.remove('flipped');
  void tarotCard.offsetWidth; // force reflow to restart the transition
  tarotCard.classList.add('flipped');

  renderFocusTask();
  renderTasks();
}

drawCardBtn.addEventListener('click', drawCard);

function initTarot() {
  // Card starts face-down; restore focus task text on load
  tarotCard.classList.remove('flipped');
  tarotNote.textContent = '';
  renderFocusTask();
}

// ── Ambient mixer ("The Night Air") ─────────────────────────────────
// All audio is synthesized live with the shared AudioContext (getAudioCtx).
// The AudioContext is only created/resumed on the master button gesture.
const ambienceBtn = $('ambienceBtn');
const LAYER_DEFS = [
  { key: 'rain',  btn: 'togRain',  vol: 'volRain',  max: 0.35 },
  { key: 'wind',  btn: 'togWind',  vol: 'volWind',  max: 0.25 },
  { key: 'crows', btn: 'togCrows', vol: 'volCrows', max: 0.20 },
  { key: 'drone', btn: 'togDrone', vol: 'volDrone', max: 0.12 },
];

let ambience = null;           // loaded in initAmbience()
const amb = { master: null, nodes: {}, crowTimer: null, noise: null };

function ambCtx() {
  try {
    const ctx = getAudioCtx();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch (e) { return null; }
}

function ambSave() { LS.setAmbience(ambience); }

function ambVol(key) {
  const v = ambience && ambience.volumes && typeof ambience.volumes[key] === 'number'
    ? ambience.volumes[key] : 50;
  const s = v / 100;
  return s * s; // perceptual curve
}

function getNoiseBuffer(ctx) {
  if (amb.noise) return amb.noise;
  const len = ctx.sampleRate * 2;
  amb.noise = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = amb.noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return amb.noise;
}

function layerMax(key) {
  return LAYER_DEFS.find(l => l.key === key).max;
}

function startRainLayer(ctx) {
  try {
    const gain = ctx.createGain();
    gain.gain.value = ambVol('rain') * layerMax('rain');
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 1200;
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx); src.loop = true;
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    src.start();
    return { src, filter, gain };
  } catch(e) { return null; }
}

function startWindLayer(ctx) {
  try {
    const gain = ctx.createGain();
    gain.gain.value = ambVol('wind') * layerMax('wind');
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 400; filter.Q.value = 2;
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.type = 'sine'; lfo.frequency.value = 0.07; lfoG.gain.value = 180;
    lfo.connect(lfoG); lfoG.connect(filter.frequency);
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx); src.loop = true;
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    src.start(); lfo.start();
    return { src, filter, gain, lfo, lfoG };
  } catch(e) { return null; }
}

function startDroneLayer(ctx) {
  try {
    const gain = ctx.createGain();
    gain.gain.value = ambVol('drone') * layerMax('drone');
    gain.connect(ctx.destination);
    const oscs = [
      [55,   0],
      [82.5, 5],
    ].map(([freq, det]) => {
      const o = ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = freq; o.detune.value = det;
      o.connect(gain); o.start(); return o;
    });
    return { oscs, gain };
  } catch(e) { return null; }
}

function startCrowsLayer(ctx) {
  try {
    const gain = ctx.createGain();
    gain.gain.value = ambVol('crows') * layerMax('crows');
    gain.connect(ctx.destination);
    return { gain }; // actual sound is scheduled
  } catch(e) { return null; }
}

function stopNode(n) {
  if (!n) return;
  try {
    if (n.src)   { n.src.stop(); n.src.disconnect(); }
    if (n.lfo)   { n.lfo.stop(); n.lfo.disconnect(); }
    if (n.lfoG)  n.lfoG.disconnect();
    if (n.filter) n.filter.disconnect();
    if (n.gain)   n.gain.disconnect();
    if (n.oscs)   n.oscs.forEach(o => { try { o.stop(); o.disconnect(); } catch(_){} });
  } catch(_) {}
}

function scheduleCrow() {
  clearTimeout(amb.crowTimer);
  if (!ambience.on || !ambience.crows) return;
  const wait = 7000 + Math.random() * 13000;
  amb.crowTimer = setTimeout(() => {
    if (!ambience.on || !ambience.crows) return;
    try {
      const ctx = ambCtx(); if (!ctx) return;
      const n = amb.nodes.crows; if (!n) return;
      const now = ctx.currentTime;
      [0, 0.3].forEach(off => {
        const osc  = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(n.gain);
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(900, now + off);
        osc.frequency.exponentialRampToValueAtTime(500, now + off + 0.25);
        gain.gain.setValueAtTime(0.001, now + off);
        gain.gain.linearRampToValueAtTime(0.9, now + off + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + off + 0.25);
        osc.start(now + off);
        osc.stop(now + off + 0.3);
      });
    } catch(_) {}
    scheduleCrow();
  }, wait);
}

function startLayer(key) {
  const ctx = ambCtx(); if (!ctx) return;
  stopNode(amb.nodes[key]);
  amb.nodes[key] = null;
  const starters = {
    rain:  () => startRainLayer(ctx),
    wind:  () => startWindLayer(ctx),
    crows: () => { const n = startCrowsLayer(ctx); scheduleCrow(); return n; },
    drone: () => startDroneLayer(ctx),
  };
  amb.nodes[key] = starters[key]();
}

function stopLayer(key) {
  stopNode(amb.nodes[key]);
  amb.nodes[key] = null;
  if (key === 'crows') { clearTimeout(amb.crowTimer); amb.crowTimer = null; }
}

function masterOn() {
  try {
    const ctx = ambCtx(); if (!ctx) return;
    ambience.on = true;
    LAYER_DEFS.forEach(({ key }) => { if (ambience[key]) startLayer(key); });
    ambienceBtn.textContent = 'Silence the night';
    ambienceBtn.setAttribute('aria-pressed', 'true');
    ambSave();
  } catch(e) { ambience.on = false; }
}

function masterOff() {
  ambience.on = false;
  LAYER_DEFS.forEach(({ key }) => stopLayer(key));
  clearTimeout(amb.crowTimer); amb.crowTimer = null;
  amb.noise = null;
  ambienceBtn.textContent = 'Begin the night';
  ambienceBtn.setAttribute('aria-pressed', 'false');
  ambSave();
}

function setLayerToggle(key, on) {
  ambience[key] = on;
  const def = LAYER_DEFS.find(l => l.key === key);
  const btn = $(def.btn);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (ambience.on) {
    if (on) startLayer(key); else stopLayer(key);
  }
  ambSave();
}

function setLayerVolume(key) {
  const def  = LAYER_DEFS.find(l => l.key === key);
  const val  = parseInt($(def.vol).value, 10);
  ambience.volumes[key] = val;
  const n = amb.nodes[key];
  if (n && n.gain) {
    const v = (val / 100);
    n.gain.gain.value = v * v * layerMax(key);
  }
  ambSave();
}

ambienceBtn.addEventListener('click', () => {
  if (!ambience.on) masterOn(); else masterOff();
});

function initAmbience() {
  ambience = LS.getAmbience();
  // Wire up per-layer buttons and sliders
  LAYER_DEFS.forEach(({ key, btn: btnId, vol: volId }) => {
    const btn = $(btnId);
    const vol = $(volId);
    btn.setAttribute('aria-pressed', ambience[key] ? 'true' : 'false');
    vol.value = ambience.volumes[key];
    btn.addEventListener('click', () => setLayerToggle(key, !ambience[key]));
    vol.addEventListener('input', () => setLayerVolume(key));
  });
}

// ── Bootstrap ────────────────────────────────────────────────────────
function init() {
  // Restore persisted preferences
  state.muted         = LS.getMuted();
  state.focusDuration = LS.getFocusDur();
  state.remaining     = state.focusDuration * 60;

  setMuted(state.muted);
  setFocusDuration(state.focusDuration);
  renderTimerUI();
  renderTasks();
  renderStats();
  initTarot();
  initAmbience();
}

init();
