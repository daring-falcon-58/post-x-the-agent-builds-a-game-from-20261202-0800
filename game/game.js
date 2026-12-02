// ECHO BAT — a tiny browser game built from one prompt.
// "Build a tiny browser game: a bat flies through a dark cave.
//  SPACE sends a sonar ping that lights up the walls for a second.
//  Dodge the stalactites, eat the moths, climb as high as you can."
//
// Pure game logic: no DOM, no canvas, no network. The browser page
// (index.html) and the headless simulation (video/simulate.mjs) both
// drive this same module, so the video shows the real game state.
//
// Coordinates: world y grows UPWARD as the bat climbs. scroll = px
// climbed = the bat's world y. Screen y = 660 + scroll - worldY, so
// the bat sits at fixed screen y 660 and the cave flows downward.
// Logical playfield: 540 x 960 (portrait). Seeded RNG (mulberry32)
// makes every run with the same seed fully deterministic.

export const W = 540;
export const H = 960;
export const BAT_Y = 660;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame(seed = 20261202) {
  const rand = mulberry32(seed);
  const game = {
    seed,
    rand,
    time: 0,
    scroll: 0, // px climbed == bat's world y
    speed: 150, // px/s, ramps up
    bat: { x: W / 2, y: BAT_Y, vx: 0, r: 16, flap: 0 },
    hearts: 3,
    score: 0,
    mothsEaten: 0,
    pings: 0,
    pingCooldown: 0,
    pingReveal: 0, // seconds of wall light left
    rings: [], // {x, y, r, alpha} — screen coords
    popups: [], // {x, y, text, ttl} — screen coords
    invuln: 0,
    over: false,
    overAt: null,
    // cave: segments generated as the bat climbs. Each covers 90 world
    // px: {top (world y), gapCenter, gapWidth}
    segments: [],
    nextSegmentAt: 0,
    rocks: [], // stalactites {x, y (world), w, h}
    moths: [], // {x, y (world), phase, eaten}
    nextMothAt: 500,
    gapCenter: W / 2,
    events: [], // human-readable log for the video ({t, text})
  };
  // Pre-generate the opening cave so the first screen is playable,
  // including below world y 0 so the bottom of the screen is cave
  // from the first frame (the bat starts at world y 0).
  for (let s = -900; s < 1200; s += 90) genSegment(game, s);
  game.nextSegmentAt = 1200;
  // Start the bat inside the gap at its own height, not at screen
  // centre — the gap wanders during pre-generation.
  game.bat.x = segmentAt(game, 0).gapCenter;
  return game;
}

function genSegment(game, top) {
  const { rand } = game;
  // Gap wanders slowly so the cave feels carved, not random.
  game.gapCenter += (rand() - 0.5) * 80;
  game.gapCenter = Math.max(130, Math.min(W - 130, game.gapCenter));
  const gapWidth = 210 + rand() * 50;
  game.segments.push({ top, gapCenter: game.gapCenter, gapWidth });
  // A stalactite hangs off one wall inside the gap's edge sometimes.
  if (rand() < 0.45) {
    const side = rand() < 0.5 ? -1 : 1;
    const x = game.gapCenter + side * (gapWidth / 2 - 14 - rand() * 30);
    game.rocks.push({ x, y: top + 45, w: 26 + rand() * 14, h: 34 + rand() * 30 });
  }
  // Prune segments/rocks far below the screen (screen y > H + margin).
  while (game.segments.length && game.segments[0].top < game.scroll - 400) {
    game.segments.shift();
  }
  while (game.rocks.length && game.rocks[0].y < game.scroll - 400) {
    game.rocks.shift();
  }
}

// The segment covering world y (the bat's world y is game.scroll).
export function segmentAt(game, y) {
  for (let i = game.segments.length - 1; i >= 0; i--) {
    if (game.segments[i].top <= y) return game.segments[i];
  }
  return game.segments[0];
}

// screen y of a world y.
export function toScreenY(game, worldY) {
  return BAT_Y + game.scroll - worldY;
}

// input: {left, right, ping} — booleans for this tick.
export function step(game, dt, input = {}) {
  if (game.over) return game;
  game.time += dt;
  const bat = game.bat;

  // --- steering ---
  const accel = 1500;
  if (input.left) bat.vx -= accel * dt;
  if (input.right) bat.vx += accel * dt;
  bat.vx *= Math.pow(0.12, dt); // damping
  bat.vx = Math.max(-320, Math.min(320, bat.vx));
  bat.x += bat.vx * dt;
  bat.x = Math.max(24, Math.min(W - 24, bat.x));
  bat.flap += dt * 14;

  // --- climb ---
  game.speed = Math.min(280, 150 + game.scroll * 0.012);
  game.scroll += game.speed * dt;
  while (game.nextSegmentAt < game.scroll + H + 200) {
    genSegment(game, game.nextSegmentAt);
    game.nextSegmentAt += 90;
  }

  // --- moths spawn ahead of the bat (above it on screen) ---
  if (game.scroll > game.nextMothAt) {
    const seg = segmentAt(game, game.scroll + 420);
    const mx = seg.gapCenter + (game.rand() - 0.5) * (seg.gapWidth - 70);
    game.moths.push({ x: mx, y: game.scroll + 420, phase: game.rand() * 6.28, eaten: false });
    game.nextMothAt = game.scroll + 380 + game.rand() * 260;
  }

  // --- sonar ping ---
  game.pingCooldown = Math.max(0, game.pingCooldown - dt);
  game.pingReveal = Math.max(0, game.pingReveal - dt);
  if (input.ping && game.pingCooldown <= 0) {
    game.pingCooldown = 1.6;
    game.pingReveal = 1.2;
    game.pings += 1;
    game.rings.push({ x: bat.x, y: bat.y, r: 10, alpha: 0.9 });
    game.events.push({ t: game.time, text: "ping" });
  }
  for (const ring of game.rings) {
    ring.r += 620 * dt;
    ring.alpha -= dt * 0.9;
  }
  game.rings = game.rings.filter((r) => r.alpha > 0 && r.r < 700);

  // --- moths: drift down the screen toward the bat, eat on contact ---
  for (const moth of game.moths) {
    moth.phase += dt * 3;
    const my = toScreenY(game, moth.y);
    const mx = moth.x + Math.sin(moth.phase) * 14;
    if (!moth.eaten && my > -20 && my < H + 20) {
      const dx = mx - bat.x;
      const dy = my - bat.y;
      if (dx * dx + dy * dy < 28 * 28) {
        moth.eaten = true;
        game.mothsEaten += 1;
        game.popups.push({ x: mx, y: my, text: "+10", ttl: 0.9 });
        game.events.push({ t: game.time, text: "moth +10" });
      }
    }
  }
  game.moths = game.moths.filter((m) => !m.eaten && m.y > game.scroll - 340);

  // --- popups ---
  for (const p of game.popups) p.ttl -= dt;
  game.popups = game.popups.filter((p) => p.ttl > 0);

  // --- collisions ---
  game.invuln = Math.max(0, game.invuln - dt);
  if (game.invuln <= 0) {
    const seg = segmentAt(game, game.scroll);
    const half = seg.gapWidth / 2;
    // Wall hit: bat circle outside the gap at the bat's height.
    if (bat.x - bat.r < seg.gapCenter - half || bat.x + bat.r > seg.gapCenter + half) {
      hit(game, "wall");
    } else {
      // Stalactite hit: circle at the rock's tip vs the bat.
      for (const rock of game.rocks) {
        const ry = toScreenY(game, rock.y);
        if (Math.abs(ry - bat.y) < rock.h / 2 + bat.r - 6) {
          const dx = Math.abs(rock.x - bat.x);
          if (dx < rock.w / 2 + bat.r - 8) {
            hit(game, "rock");
            break;
          }
        }
      }
    }
  }

  // --- score from height + moths ---
  game.score = Math.floor(game.scroll / 10) + game.mothsEaten * 10;
  return game;
}

function hit(game, what) {
  game.hearts -= 1;
  game.invuln = 1.6;
  game.events.push({ t: game.time, text: `hit ${what} — ${game.hearts} hearts left` });
  if (game.hearts <= 0) {
    game.over = true;
    game.overAt = game.time;
    game.events.push({ t: game.time, text: "game over" });
  }
}

// Scripted autopilot used by the demo and the video capture: steers
// toward the gap centre, chases close moths, sidesteps stalactites,
// pings on cooldown, never touches the mouse.
export function autopilot(game) {
  const seg = segmentAt(game, game.scroll);
  const half = seg.gapWidth / 2;
  const clampInGap = (x) =>
    Math.max(seg.gapCenter - half + 45, Math.min(seg.gapCenter + half - 45, x));
  let target = seg.gapCenter;
  // Chase the nearest moth drifting down toward the bat.
  let best = null;
  for (const moth of game.moths) {
    if (moth.eaten) continue;
    const my = toScreenY(game, moth.y);
    const mx = moth.x + Math.sin(moth.phase) * 14;
    if (my > 250 && my < 660 && Math.abs(mx - game.bat.x) < 130) {
      if (!best || my > best.my) best = { mx, my };
    }
  }
  if (best) target = clampInGap(best.mx);
  // Sidestep a stalactite hanging in the flight path.
  for (const rock of game.rocks) {
    const ry = toScreenY(game, rock.y);
    if (ry > 520 && ry < 780 && Math.abs(rock.x - target) < 60) {
      target = clampInGap(target + (target < rock.x ? -75 : 75));
    }
  }
  const dx = target - game.bat.x;
  return {
    left: dx < -8,
    right: dx > 8,
    ping: game.pingCooldown <= 0 && game.pingReveal <= 0.15,
  };
}

// Minimal serialisable snapshot of the frame for the video renderer.
// Every coordinate here is SCREEN space (540 x 960 logical).
export function snapshot(game) {
  const scr = (worldY) => BAT_Y + game.scroll - worldY;
  return {
    t: +game.time.toFixed(3),
    scroll: Math.round(game.scroll),
    bat: { x: Math.round(game.bat.x), y: game.bat.y, flap: +game.bat.flap.toFixed(2) },
    hearts: game.hearts,
    score: game.score,
    mothsEaten: game.mothsEaten,
    pings: game.pings,
    pingCooldown: +game.pingCooldown.toFixed(3),
    pingReveal: +game.pingReveal.toFixed(3),
    segments: game.segments.map((s) => ({
      y0: Math.round(scr(s.top + 90)),
      y1: Math.round(scr(s.top)),
      gapCenter: Math.round(s.gapCenter),
      gapWidth: Math.round(s.gapWidth),
    })),
    rocks: game.rocks.map((r) => ({
      x: Math.round(r.x),
      y: Math.round(scr(r.y)),
      w: Math.round(r.w),
      h: Math.round(r.h),
    })),
    moths: game.moths
      .filter((m) => !m.eaten)
      .map((m) => ({
        x: Math.round(m.x + Math.sin(m.phase) * 14),
        y: Math.round(scr(m.y)),
        phase: +m.phase.toFixed(2),
      })),
    rings: game.rings.map((r) => ({ x: Math.round(r.x), y: r.y, r: Math.round(r.r), alpha: +r.alpha.toFixed(2) })),
    popups: game.popups.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), text: p.text, ttl: +p.ttl.toFixed(2) })),
    invuln: +game.invuln.toFixed(2),
    over: game.over,
  };
}
