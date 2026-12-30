# MindLab — Brain Games

A clean, responsive collection of six interactive brain games built with pure HTML, CSS, and JavaScript.

## Games Included

1. **Memory Match** (Memory) — Flip cards to match pairs across `4×3`, `4×4`, and `6×4` boards.
2. **Sequence Pulse** (Memory) — Repeat a growing light-and-tone pattern on a 3×3 tactile grid.
3. **Quick Math** (Speed) — 60-second adaptive arithmetic sprint with streak bonuses and an on-screen keypad.
4. **Color Clash** (Focus) — Stroop color-word attention challenge with live accuracy tracking.
5. **Number Grid** (Focus) — Schulte table scanner (`4×4`, `5×5`, `6×6`) to tap numbers in ascending order.
6. **Reaction Timer** (Speed) — Five-round reflex test measuring millisecond response times with false-start detection.

## Features

- Synthesized Web Audio sound effects (with mute toggle)
- Local personal bests and session counts saved via `localStorage`
- Category filtering (`All`, `Memory`, `Speed`, `Focus`)
- Responsive layout for desktop, tablet, and mobile
- Keyboard shortcuts (`Esc` to return to the hub, `Space` in Reaction Timer, `Enter` in Quick Math)

## Run Locally

Open `index.html` directly in your browser, or serve the folder with any static server:

```bash
python3 -m http.server 8000
```
