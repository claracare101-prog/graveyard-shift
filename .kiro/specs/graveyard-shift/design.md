# Graveyard Shift — Design

## Concept

The page IS the graveyard at midnight. The timer is a moonlit tombstone clock at
its centre. Everything else is arranged around it as graveyard elements — never
as a grid of same-size cards.

## Colour tokens (`:root` in styles.css — verbatim, no substitution)

```css
--ground:    #0B0D16;               /* near-black blue night — page bg */
--surface:   #141829;               /* raised stone — panels, tombstones */
--surface-2: #1A2036;               /* deeper raised stone */
--ink:       #E8E6DF;               /* bone-white — body text; ≈14:1 on ground */
--muted:     #9AA3B8;               /* secondary text, indigo-tinted; ≥4.5:1 */
--violet:    #7C3AED;               /* spectral violet — primary actions, focus */
--moss:      #8FAE6B;               /* sickly green — break phase, done states */
--candle:    #D97706;               /* candle amber — timer ring (focus), CTA */
--border:    rgba(232,230,223,0.10);/* hairline borders */
```

Rule: one ground, one violet accent, one candle highlight, bone text. No other
hues used anywhere in styles.css or inline styles.

## Typography

Display/headings: `Georgia, 'Times New Roman', serif` — clamp(2.5rem,6vw,3.5rem) wordmark;
40px H2; 32px section; 22px subhead. Tracking -0.02em, line-height 1.1.

UI/body: `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` — 16px, line-height 1.5.

Mono (data only): `ui-monospace, 'SF Mono', Menlo, Consolas, monospace` — timer digits
clamp(4rem,14vw,6rem); stat numerals; 12px uppercase labels letter-spacing 0.12em.

Scale steps: 12px / 16px / 22px / 32px / 40px / wordmark / timer digits. Body measure 70ch max.

## Page structure

Single centred column, max-width 880px. Padding 24px mobile / 48px desktop.
Timer hero centre-top; tasks left, stats right on desktop (640px breakpoint).
Elevation: 1px border + one soft shadow. Panel radii 12-16px. Pills for chips/presets.

## Timer hero

SVG circle ring (strokeDasharray). Candle for focus, moss for break.
Digits mono clamp(4rem,14vw,6rem). Phase label 12px mono uppercase below.
Preset pills disabled while running. Button toggles Start/Pause. Reset always shown.
Mute toggle: drawn SVG, aria-label.

## Tombstone task list

Shape: rectangular div with arched top via border-radius on top corners.
Empty state: italic muted "No souls at rest yet — add your first task."
Done: rotate(-3deg), opacity 0.55, muted text, "R.I.P." in candle, completion time.
Transition fires once: transform 0.4s cubic-bezier(.22,1,.36,1), opacity 0.4s.
Delete: drawn SVG x, aria-label="Delete task", top-right.

## Session stats

Rendered as dl or table rows, never big-number cards.
Rows: "Sessions laid to rest" (today/all-time), "Focus minutes" (total), "Night streak" (days).
Zero state: single muted italic row "No sessions yet."
Reset stats: first click shows inline "Sure? Reset Keep" — no modal.

## Ghost mascot

Pure SVG inline. Rounded body, two white circle eyes.
Float animation: ghost-float 4s ease-in-out infinite alternate (translateY -12px).
Stopped by prefers-reduced-motion.

## Fog

Two div.fog-bank elements, position:fixed bottom z-index 0 (behind content).
CSS keyframes translate X across viewport. 60s and 42s loops.
Opacity 0.18-0.35, exponential ease-out timing. Stopped by prefers-reduced-motion.

## Motion rules

Authored moments only: fog drift, ghost float, timer ring sweep (data), done tombstone tilt.
No entrance animations on sections. prefers-reduced-motion stops fog and float.

## State model

Timer: idle / running / paused / finished.
Phase: focus / shortBreak / longBreak.
Cycle counter 0-3: increments on each completed focus session; at 4 triggers longBreak, resets.

Task: active / done.
Stats computed live from stored data on every render.

## localStorage schema

gs_tasks: array of {id, text, done, doneAt}
gs_stats: {totalSessions, totalMinutes, lastSessionDate, streak, todaySessions, todayDate}
gs_muted: boolean
gs_focusDuration: number (minutes)
