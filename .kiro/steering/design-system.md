# Graveyard Shift — Design System

Steering guidance for future Kiro sessions. The source of truth is
`.kiro/specs/graveyard-shift/design.md`; this file distils the rules that must
be honoured in every code change.

---

## Colour tokens

These values are fixed. Do not alter, alias, or add hues.

```css
:root {
  --ground:    #0B0D16;               /* near-black blue night — page bg */
  --surface:   #141829;               /* raised stone — panels, tombstones */
  --surface-2: #1A2036;               /* deeper raised stone */
  --ink:       #E8E6DF;               /* bone-white — body text */
  --muted:     #9AA3B8;               /* secondary text, indigo-tinted */
  --violet:    #7C3AED;               /* spectral violet — primary actions, focus */
  --moss:      #8FAE6B;               /* sickly green — break phase, done states */
  --candle:    #D97706;               /* candle amber — timer ring (focus), CTA */
  --border:    rgba(232,230,223,0.10);/* hairline borders */
}
```

One ground, one violet accent, one candle highlight, bone text. No other hues
anywhere in `styles.css` or inline styles.

---

## Type scale

| Role | Family | Sizes / notes |
|------|--------|---------------|
| Display / headings | `Georgia, 'Times New Roman', serif` | wordmark clamp(2.5rem,6vw,3.5rem); H2 40px; section 32px; subhead 22px; tracking -0.02em; line-height 1.1 |
| UI / body | `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` | 16px; line-height 1.5; max 70ch |
| Data / mono | `ui-monospace, 'SF Mono', Menlo, Consolas, monospace` | timer digits clamp(4rem,14vw,6rem); stat numerals; 12px uppercase labels letter-spacing 0.12em |

Scale steps: 12 / 16 / 22 / 32 / 40 / wordmark / timer digits. No intermediate
sizes.

---

## Motion rules

Permitted animations (authored moments only):

- **Fog drift** — two `div.fog-bank` elements translate X across the viewport;
  60 s and 42 s loops; opacity 0.18–0.35.
- **Ghost float** — `ghost-float` keyframes, 4 s ease-in-out infinite alternate,
  translateY −12 px.
- **Tombstone tilt** — done state: `rotate(-3deg)`, opacity 0.55, transition
  0.4 s `cubic-bezier(.22,1,.36,1)`. Fires once on completion.
- **Timer ring sweep** — SVG `strokeDashoffset` driven by remaining time (data,
  not decorative).

No entrance animations on sections or components. `prefers-reduced-motion` must
stop fog drift and ghost float entirely.

---

## Bans

- No kicker / eyebrow labels above headings.
- No emoji used as icons; use drawn SVG with `aria-label`.
- No external requests (no CDN, no fonts API, no analytics, no tracking).
- No hues outside the token set above.
