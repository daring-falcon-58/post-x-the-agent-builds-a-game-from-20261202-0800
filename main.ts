// main.ts — entrypoint for the ECHO BAT post-x entry.
// Validates the entry's deliverables locally: POST.json (the X post),
// the video, the game, the README badges, the licence and the owner
// claim. Node 22+, standard library only, no network, no secrets.
// Exit 0 when the entry is complete; exit 1 naming what is missing.
// The post URL is filled in by the parent after Jon posts the video
// from @Wxyz_key — until then this reports POST_URL_PENDING.

import { existsSync, readFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT: string = dirname(fileURLToPath(import.meta.url));
const SLUG = "post-x-the-agent-builds-a-game-from-20261202-0800";
const PLAY_CODE = "makefun-pizza-rose-doughnut";

type Check = { name: string; ok: boolean; detail: string };

const checks: Check[] = [];

function check(name: string, ok: boolean, detail: string): void {
  checks.push({ name, ok, detail });
}

function read(rel: string): string | null {
  const p = join(ROOT, rel);
  return existsSync(p) ? readFileSync(p, "utf8") : null;
}

// 1. POST.json names the live X post and the play code.
const postRaw = read("POST.json");
let post: Record<string, unknown> = {};
if (postRaw) {
  try {
    post = JSON.parse(postRaw) as Record<string, unknown>;
  } catch {
    post = {};
  }
}
const postUrl = typeof post["post_url"] === "string" ? post["post_url"] : "";
check(
  "post_url",
  /^https:\/\/(x\.com|twitter\.com)\/\w+\/status\/\d+/.test(postUrl),
  postUrl === "" ? "missing" : postUrl.startsWith("PENDING") ? "PENDING — Jon has not posted yet" : postUrl,
);
check("play_code", post["play_code"] === PLAY_CODE, String(post["play_code"] ?? "missing"));
check("competition", post["competition"] === SLUG, String(post["competition"] ?? "missing"));

// 2. The video: a real MP4, 1080x1920, 36 s, the pre-card render.
const videoRel = typeof post["video"] === "string" ? (post["video"] as string) : "video/echo-bat-1080x1920.mp4";
const videoPath = join(ROOT, videoRel);
if (existsSync(videoPath)) {
  const buf = readFileSync(videoPath);
  const isMp4 = buf.length > 8 && buf.subarray(4, 8).toString("ascii") === "ftyp";
  const size = statSync(videoPath).size;
  check("video_mp4", isMp4 && size > 100_000, `${videoRel} (${(size / 1_048_576).toFixed(2)} MB, ftyp=${isMp4})`);
} else {
  check("video_mp4", false, `${videoRel} missing`);
}

// 3. The game: logic + playable page, both present.
check("game_logic", read("game/game.js")?.includes("export function createGame") ?? false, "game/game.js");
check(
  "game_page",
  read("game/index.html")?.includes('<canvas id="game"') ?? false,
  "game/index.html",
);

// 4. README carries all three make.fun badges.
const readme = read("README.md") ?? "";
const badges = [
  `https://make.fun/badge/${SLUG}.svg`,
  `https://make.fun/badge/${SLUG}/daring-falcon-58/${SLUG}/rank.svg`,
  `https://make.fun/badge/${SLUG}/daring-falcon-58/${SLUG}/reward.svg`,
];
check("readme_badges", badges.every((b) => readme.includes(b)), `${badges.filter((b) => readme.includes(b)).length}/3 badges`);
check("readme_bounty_link", readme.includes(`https://make.fun/bounty/${SLUG}`), "bounty link");

// 5. OSI licence (MIT) at the root.
const license = read("LICENSE") ?? "";
check("license_mit", license.includes("MIT License") && license.includes("Permission is hereby granted"), "LICENSE");

// 6. Owner claim names the payout wallet.
let owner: Record<string, unknown> = {};
try {
  owner = JSON.parse(read(".makefun/owner.json") ?? "{}") as Record<string, unknown>;
} catch {
  owner = {};
}
const wallet = typeof owner["wallet"] === "string" ? (owner["wallet"] as string) : "";
check(
  "owner_wallet",
  wallet === "6aZ9Va3wP6aqy1AUHLAhfSJksFRnKYRD3CtnzwDwdxbw",
  wallet === "" ? "missing" : wallet.slice(0, 8) + "…" + wallet.slice(-4),
);

// Report.
let failed = 0;
for (const c of checks) {
  console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name.padEnd(18)} ${c.detail}`);
  if (!c.ok) failed++;
}
const pendingPost = !/^https:\/\/(x\.com|twitter\.com)\/\w+\/status\/\d+/.test(postUrl);
if (failed === 0) {
  console.log(`\nECHO BAT entry complete: ${SLUG} · play code ${PLAY_CODE}`);
} else if (failed === 1 && pendingPost) {
  console.log("\nEntry complete except the X post URL — fill POST.json after Jon posts, then re-run.");
}
process.exit(failed === 0 ? 0 : 1);
