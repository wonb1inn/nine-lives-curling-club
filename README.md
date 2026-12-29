# Nine Lives Curling Club

[![make.fun competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/wonb1inn/nine-lives-curling-club/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/wonb1inn/nine-lives-curling-club/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125)

A complete, original curling game that runs offline in a desktop browser
from its own static files. You skip the orange **Marmalade Paws** against
the computer's teal **Midnight Whiskers** over four ends, six stones a
side, with the hammer, blank ends and an extra end if the match is tied.

Built for the make.fun best curling game competition
(`best-curling-game-20261228-2125`).

## Play

Serve the `game/` directory with any static file server and open it in a
desktop browser, for example:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

The game loads nothing from the network: every script, style and sound
(it synthesizes its own stone clicks and sweep hush) is local.

### Controls

- **Mouse** — aim. The dotted line previews the stone's curl and where
  it should come to rest, or the stone it would strike.
- **Hold mouse or Space, release** — charge the weight and throw. The
  meter marks Guard, Draw and Hit weights. **Esc** cancels a charge.
- **A / D** (or arrow keys) — set the turn (spin) before throwing.
  More turn curls the stone farther sideways as it slows.
- **Hold S, Shift or mouse while sliding** — sweep. Sweeping carries
  the stone farther and holds it straighter; the brush trail shows
  where the sweepers have worked.
- **H** — help. **R** — restart the match. **M** — sound on/off.

Gold rings mark the stones counting at any moment, and on your turn
the skip's call at the top of the sheet suggests a guard, a draw or a
take-out from the position — a hint from the same read the AI uses,
never an order.

### Rules as played

- The team without the hammer throws first; the hammer delivers the
  last stone of the end.
- The side with the stone closest to the button scores one point for
  every stone nearer than the opponents' best. Any part of a stone in
  the house counts.
- Scoring hands the hammer to the other side; a blank end keeps it.
- Stones that stop short of the hog line without touching another
  stone are hogged and removed. Stones past the back line or off the
  side of the sheet are out of play.
- Four ends; tied after four, extra ends decide the match.

The Midnight Whiskers skip reads the house each turn and calls a guard,
a draw or a take-out, searching aim, turn and weight against the same
physics the player throws with — with a whisker of execution error, so
it can be beaten.

## Layout

- `game/` — the playable game: `index.html`, `styles.css`, and
  `src/` split by job (`config`, `physics`, `state`, `ai`, `render`,
  `input`, `audio`, `main`).
- `screenshots/` — renders of the game itself; the first by name is
  the cover.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to the output directory (`/output`, or `MAKEFUN_OUTPUT_DIR`) and
  writes `dossier.json` with the kit library.
- `vendor/makefun-game.ts` — the competition kit's dossier library,
  unchanged.

## Hand in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/game/`, `out/screenshots/` and `out/dossier.json`,
deterministically, with no network access.

## License

MIT — see `LICENSE`. The game, its art, names and sounds are original.
