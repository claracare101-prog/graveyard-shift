# Graveyard Shift — Implementation Tasks

## T1: Project scaffold

- [ ] Create index.html with DOCTYPE, lang=en, meta charset+viewport, title,
      link styles.css, script app.js defer.
- [ ] Create styles.css with :root tokens (verbatim).
- [ ] Create app.js (empty module stub).

## T2: Global styles

- [ ] CSS reset, body bg/color/font, container max-width 880px 24px/48px padding.
- [ ] Typography scale, browser theming, prefers-reduced-motion block.

## T3: Ambient scene
- [ ] Two .fog-bank divs: position fixed bottom 0, z-index 0, pointer-events none.
- [ ] fog-left keyframe 60s, fog-right keyframe 42s horizontal drift.
- [ ] Ghost SVG inline in HTML, ghost-float 4s ease-in-out infinite alternate.

## T4: Header
- [ ] h1 "Graveyard Shift" Georgia serif wordmark scale.
- [ ] Mute toggle: drawn SVG speaker/mute, aria-label, aria-pressed.

## T5: Timer hero HTML + CSS
- [ ] section.timer-hero with SVG ring (track + progress), .timer-digits, .phase-label.
- [ ] Duration preset pills 10/15/25/30/45/50/60 + numeric input; disabled while running.
- [ ] Primary btn Start focus/Pause, secondary Reset timer.
- [ ] Ring strokeDashoffset driven by JS; candle=focus, moss=break.

## T6: Timer logic
- [ ] State object: phase, cycleCount, focusDuration, remaining, running, endTime, muted.
- [ ] startTimer, pauseTimer, resetTimer, tick (250ms interval), phaseComplete.
- [ ] Remaining computed from endTime - Date.now() (timestamp-based).
- [ ] visibilitychange listener re-syncs remaining.
- [ ] Preset pills + numeric input update focusDuration when not running.
- [ ] Persist gs_focusDuration, gs_muted.

## T7: Chime
- [ ] playChime(): AudioContext, sine 880 Hz, gain envelope 1.5s decay, respect muted.

## T8: Tombstone task list
- [ ] section.tasks-section: h2, input row, ul.tombstone-list.
- [ ] CSS tombstone arch top, done = rotate(-3deg) opacity 0.55 RIP label + time.
- [ ] Add via button + Enter; toggle done on card click; delete SVG btn immediate.
- [ ] Empty state: "No souls at rest yet - add your first task."
- [ ] Persist gs_tasks.

## T9: Session stats
- [ ] section.stats-section: h2, dl.stats-ledger rows.
- [ ] Rows: Sessions laid to rest (today/all-time), Focus minutes, Night streak.
- [ ] Zero state muted italic "No sessions yet."
- [ ] recordSession(): update todaySessions, totalSessions, totalMinutes, streak.
- [ ] Reset stats: first click shows inline Sure/Reset/Keep confirm, no modal.
- [ ] Persist gs_stats.

## T10: README
- [ ] README.md: description, features, run instructions, Kiro credit.

## T11: The Tarot (implemented)
- [x] CSS 3D card flip; 5 themed cards; random undone task as tonight's focus (gs_activeTask); violet-border highlight on tombstone; clears on done/delete; survives reload.

## T12: The Night Air (implemented)
- [x] WebAudio ambient mixer (no audio files); master gesture-only start; Rain/Wind/Crows/Drone layers; per-layer toggle and volume slider; persists state in gs_ambience.
