# Graveyard Shift

A haunted Pomodoro focus timer built for the **Kiroween 2026** hackathon (Devpost, sponsor AWS), category **Costume Contest**.

The page *is* the graveyard at midnight. The timer is a moonlit tombstone clock at its centre. No backend, no login, no build step.

---

## Features

- **Pomodoro timer** — Focus 25 min, Short Break 5 min, Long Break 15 min (after every 4th focus session). Adjustable duration via preset pills (10/15/25/30/45/50/60 min) or a custom numeric input. Start, Pause, Reset. Auto-advances between phases with a WebAudio chime. Mute toggle. Stays accurate in a backgrounded tab (timestamp-based, not tick-counted).
- **Tombstone task list** — Each task is a tombstone-shaped card. Click to mark done (tilts, greys out, shows R.I.P. + completion time). Delete instantly. Persists in `localStorage`.
- **Session stats** — Sessions laid to rest (today / all-time), total focus minutes, night streak. Persists in `localStorage`. Inline reset with confirm step (no modal).
- **The Tarot** — Draw a card to receive a themed focus prompt (The Moon, Death, The Tower, The Hanged Man, The Hermit). Drawing a card also picks a random undone task as the night's focus, highlighted in the task list with a violet border. Choice survives page reloads via `localStorage`.
- **The Night Air** — Ambient sound mixer synthesized entirely in-browser via WebAudio (no audio files, no downloads): Rain (lowpass noise), Wind (bandpass-swept noise with LFO), Crows (randomised oscillator caws, 7–20 s intervals), and Drone (two detuned sine oscillators). Master toggle with per-layer on/off and volume sliders. Respects autoplay policy — audio only starts on user gesture.
- **Atmospheric graveyard UI** — Midnight palette, two CSS fog banks drifting across the bottom, a floating ghost mascot in pure SVG, tombstone-shaped task cards, system fonts only (Georgia serif + system-ui + ui-monospace). No external requests at runtime. Mobile-friendly.

---

## Running locally

**Option 1 — open directly:**
```
open index.html
```
Works in most browsers from `file://`.

**Option 2 — local server (recommended for WebAudio on some browsers):**
```
python3 -m http.server
```
Then open `http://localhost:8000` in your browser.

---

## GitHub Pages

Push to `main`; set GitHub Pages source to the repo root. No build step needed.

---

## Built with

This app was designed and implemented with **[Kiro](https://kiro.dev)**, an AI coding agent. Spec files in `.kiro/specs/graveyard-shift/` document the requirements, design direction, and task checklist Kiro followed.
