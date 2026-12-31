# Aurora Stones — Curling Club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/yang-muse-5/aurora-stones-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/yang-muse-5/aurora-stones-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling game that runs in a desktop browser from plain static
files. Four ends against the Teal skip, six stones a side, hammer throws
last.

![Aurora Stones cover](screenshots/1-cover.png)

## Play

Serve the `game/` folder with any static file server and open it in a
browser, for example:

```sh
python3 -m http.server --directory game 8080
# then visit http://localhost:8080
```

No build step, no network requests, no dependencies — every script, style
and sound is in the repository (the audio is synthesised with WebAudio).

## How to play

- **Aim** with the mouse, or nudge with the ↑ / ↓ arrow keys. The dotted
  line previews the curling path at draw weight.
- **Weight**: hold the mouse button (or Space) to charge the meter and
  release to deliver. The bands run Hogged → Guard → Draw → Hit → Peel.
- **Curl**: Q for the out-turn, E for the in-turn. The stone bends most
  late, as it slows and grips the ice.
- **Sweep**: hold S, Shift, or the mouse button while your stone slides.
  Sweeping stretches the slide and visibly straightens the line — the
  brush trail shows where the ice was worked.
- **Scoring**: only stones biting the house count, and only the team with
  the closest stone scores, one point per stone nearer than the best
  opposing stone. The team that scores gives up the hammer; a blank end
  keeps it.
- P pauses, M mutes. Touch works too: drag to aim, hold to charge.

The Teal skip does not follow a script. It proposes draws, guards,
freezes, taps, takeouts and peels, simulates each on the real physics,
grades the resulting position, and plays the best shot it finds — with
human-sized errors that shrink from Casual to Pro.

## Layout

- `game/index.html` — the page
- `game/styles.css` — letterboxed rink layout
- `game/src/config.js` — rink geometry, teams, tuning
- `game/src/physics.js` — friction, curl, sweeping, collisions
- `game/src/scoring.js` — house ranking, end scoring, position value
- `game/src/ai.js` — the Teal skip's shot search
- `game/src/render.js` — the aurora rink, stones, brooms, scoreboard
- `game/src/audio.js` — synthesised granite, ice and brush sounds
- `game/src/main.js` — match flow and input
- `screenshots/` — the game itself, mid-end

## Licence

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=v9x2sqv1&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
