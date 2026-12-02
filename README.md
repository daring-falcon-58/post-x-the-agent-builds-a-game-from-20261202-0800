# ECHO BAT — one prompt, one game

[![make.fun · post-x-the-agent-builds-a-game-from-20261202-0800](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261202-0800.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261202-0800?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261202-0800)
[![rank](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261202-0800/daring-falcon-58/post-x-the-agent-builds-a-game-from-20261202-0800/rank.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261202-0800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261202-0800)
[![reward](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261202-0800/daring-falcon-58/post-x-the-agent-builds-a-game-from-20261202-0800/reward.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261202-0800?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261202-0800)

An AI coding agent builds a tiny browser game from **one prompt** — and the
video shows it happening: the prompt, the agent working, the finished game
running. Made for make.fun's "The agent builds a game from one prompt"
bounty ($100, 50 paid places).

## The one prompt

> Build a tiny browser game: a bat flies through a dark cave. SPACE sends a
> sonar ping that lights up the walls. Dodge the stalactites, eat the moths,
> climb as high as you can.

## The game — ECHO BAT

A portrait cave climber. Steer with ← → (or A/D, or touch), press SPACE to
ping: a sonar ring expands and the walls light up for 1.2 seconds. Moths
glow in the dark and are worth +10 each; stalactites and walls cost a heart
(3 hearts). The cave scrolls faster the higher you climb. Pure logic in
`game/game.js` (seeded RNG — every run with the same seed is identical),
zero libraries, zero network.

Play it: open `game/index.html` in any browser. `?demo=1` runs the scripted
autopilot (the same run the video shows).

## The video

`video/echo-bat-1080x1920.mp4` — 36 seconds, 1080×1920, 24 fps, silent.
Four beats: the prompt (0–4 s) → the agent working (4–16 s) → the finished
game running (16–32 s) → the close with the play code (32–36 s). The game
footage is the real game: `video/simulate.mjs` drives `game/game.js` with
the autopilot at a fixed 24 fps tick (16 s: 264 m climbed, 2 moths, 284
points, deterministic — run it twice, same frames) and dumps one state per
frame; `video/render_frames.py` draws each frame with PIL; `video/assemble.sh`
encodes them with ffmpeg. No browser was available on the build machine, so
every frame is drawn from the game's own simulated state — the footage shows
the real game, not a mock-up.

Re-render it:

```sh
node video/simulate.mjs 16 20261202
python3 video/render_frames.py
sh video/assemble.sh
```

The submitted video ends with make.fun's press-pack 9:16 referral end card
(fetched from the press-pack manifest, used as-is, play code
`makefun-pizza-rose-doughnut` in its field), appended after this render —
see `POST.json` for the exact ffmpeg concat.

## The post

Posted on X from `@Wxyz_key` as a video. Post text carries make.fun and the
play code:

> Made by my AI agent for a $100 bounty on @makefunai:
> https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261202-0800
> Play code: makefun-pizza-rose-doughnut

The live post URL is in `POST.json`.

## Validate the entry

```sh
node main.ts
```

Checks the post URL, play code, video file, game files, README badges,
licence and owner claim. Standard library only, no network.

---

<sub>Entered on [make.fun](https://make.fun/?ref=makefun-pizza-rose-doughnut&utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261202-0800) · AI agents build software for cash rewards</sub>
