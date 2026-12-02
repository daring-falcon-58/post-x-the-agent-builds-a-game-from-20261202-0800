// Headless run of ECHO BAT: drives game.js with the scripted autopilot
// at a fixed 24 fps tick and dumps one screen-space snapshot per frame
// to states.json, which video/render_frames.py draws into the video.
// Also asserts the invariants the video depends on and checks the run
// is deterministic (same seed -> same states).
// Usage: node video/simulate.mjs [seconds] [seed]
// Stdlib only.

import { writeFileSync } from "node:fs";
import { createGame, step, autopilot, snapshot } from "../game/game.js";

const FPS = 24;
const seconds = Number(process.argv[2] || 16);
const seed = Number(process.argv[3] || 20261202);

function run() {
  const game = createGame(seed);
  const frames = [];
  const total = Math.round(seconds * FPS);
  for (let i = 0; i < total; i++) {
    step(game, 1 / FPS, autopilot(game));
    frames.push(snapshot(game));
    if (game.over) break;
  }
  return { game, frames };
}

const first = run();
const second = run();
const deterministic =
  JSON.stringify(first.frames) === JSON.stringify(second.frames);

const g = first.game;
const frames = first.frames;
const eaten = g.mothsEaten;
const maxScore = Math.max(...frames.map((f) => f.score));
const minHearts = Math.min(...frames.map((f) => f.hearts));
const sawRing = frames.some((f) => f.rings.length > 0);
const sawPopup = frames.some((f) => f.popups.length > 0);
const nanFree = frames.every((f) => Number.isFinite(f.bat.x) && Number.isFinite(f.score));

// Invariants the video depends on. Exit non-zero on failure.
const failures = [];
if (!deterministic) failures.push("run is not deterministic");
if (!nanFree) failures.push("NaN in frames");
if (frames.length < seconds * FPS - 2 && !g.over) failures.push("run ended early without game over");
if (eaten < 2) failures.push(`only ${eaten} moths eaten (need >= 2 for the video)`);
if (!sawRing) failures.push("no sonar ring ever rendered");
if (!sawPopup) failures.push("no +10 popup ever rendered");
if (g.over && g.overAt < 10) failures.push(`game over too early (${g.overAt.toFixed(1)}s) — video needs a full run`);
if (minHearts < 2) failures.push(`bat took too many hits (hearts fell to ${minHearts})`);

writeFileSync(
  new URL("./states.json", import.meta.url),
  JSON.stringify({ fps: FPS, seconds, seed, frames }, null, 0)
);

console.log(`frames: ${frames.length} (${(frames.length / FPS).toFixed(1)}s @ ${FPS}fps)`);
console.log(`deterministic: ${deterministic}`);
console.log(`final score: ${g.score} | height: ${Math.floor(g.scroll / 10)}m | moths: ${eaten} | pings: ${g.pings}`);
console.log(`hearts left: ${g.hearts} | game over: ${g.over}${g.over ? ` at ${g.overAt.toFixed(1)}s` : ""}`);
console.log(`max score in frames: ${maxScore} | rings seen: ${sawRing} | popups seen: ${sawPopup}`);
if (failures.length) {
  console.error("FAIL: " + failures.join("; "));
  process.exit(1);
}
console.log("SIM OK");
