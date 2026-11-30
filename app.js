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
  saveTasks(tasks);
  renderTasks();
}

function deleteTask(id) {
  saveTasks(getTasks().filter(t => t.id !== id));
  renderTasks();
}

function renderTasks() {
  const tasks = getTasks();
  if (tasks.length === 0) {
    tombstoneList.innerHTML = '<li class="empty-state">No souls at rest yet — add your first task.</li>';
    return;
  }
  tombstoneList.innerHTML = tasks.map(t => `
    <li class="tombstone${t.done ? ' done' : ''}"
        data-id="${escHtml(t.id)}"
        role="listitem">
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
}

init();
