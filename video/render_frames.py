#!/usr/bin/env python3
"""Render ECHO BAT video frames with PIL (no browser needed).

Reads video/states.json (node simulation of the real game logic) and
draws every frame at 1080x1920, 24 fps:
  A  0-4s    title: ONE PROMPT + the prompt, typed
  B  4-16s   the agent working: terminal, code lines + checks
  C 16-32s   the finished game running (real simulated states)
  D 32-36s   closing slate + play code
Usage: python3 video/render_frames.py [first_frame] [last_frame]
Frames go to video/frames/frame_%04d.png (gitignored).
"""
import json
import math
import os
import sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
FPS = 24
W, H = 1080, 1920
S = 2  # logical 540x960 scaled by 2

FONT_DIR = "/usr/share/fonts/truetype/dejavu"


def font(name, size):
    return ImageFont.truetype(os.path.join(FONT_DIR, name), size)


F_TITLE = font("DejaVuSans-Bold.ttf", 100)
F_BIG = font("DejaVuSans-Bold.ttf", 84)
F_MED = font("DejaVuSans-Bold.ttf", 54)
F_BODY = font("DejaVuSans.ttf", 44)
F_SMALL = font("DejaVuSans.ttf", 34)
F_TINY = font("DejaVuSans.ttf", 28)
F_MONO = font("DejaVuSansMono.ttf", 34)
F_MONO_B = font("DejaVuSansMono-Bold.ttf", 34)
F_HUD = font("DejaVuSans-Bold.ttf", 58)
F_HUD_S = font("DejaVuSans.ttf", 38)

PROMPT = "Build a tiny browser game: a bat flies through a dark cave. SPACE sends a sonar ping that lights up the walls. Dodge the stalactites, eat the moths, climb as high as you can."
PLAY_CODE = "makefun-pizza-rose-doughnut"

BG_TOP = (7, 8, 24)
BG_BOT = (11, 16, 38)


def vgrad(top, bot):
    img = Image.new("RGB", (1, H))
    px = img.load()
    for y in range(H):
        f = y / (H - 1)
        px[0, y] = tuple(int(top[i] + (bot[i] - top[i]) * f) for i in range(3))
    return img.resize((W, H))


BG = vgrad(BG_TOP, BG_BOT)


def wrap(draw, text, fnt, max_w):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if draw.textlength(trial, font=fnt) <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def center_text(draw, y, text, fnt, fill, spacing=0):
    w = draw.textlength(text, font=fnt)
    draw.text(((W - w) / 2, y), text, font=fnt, fill=fill)
    return y + fnt.size + spacing


def draw_title(frame_i):
    t = frame_i / FPS
    img = BG.copy()
    d = ImageDraw.Draw(img, "RGBA")
    # Magenta accent bar + kicker.
    d.rectangle([0, 0, W, 10], fill=(255, 45, 149))
    center_text(d, 300, "ONE PROMPT.", F_TITLE, (255, 255, 255))
    d.line([120, 520, W - 120, 520], fill=(255, 45, 149), width=6)
    # Prompt types in char by char.
    chars = int((t - 0.6) * 55)
    shown = PROMPT[: max(0, chars)]
    lines = wrap(d, shown, F_BODY, W - 200)
    y = 640
    for ln in lines:
        d.text((100, y), ln, font=F_BODY, fill=(210, 225, 255))
        y += 62
    if chars >= len(PROMPT):
        center_text(d, 1420, "— my AI agent, just now —", F_SMALL, (159, 216, 255))
    if t > 3.4:
        center_text(d, 1700, "watch it build the game ↓", F_SMALL, (255, 209, 102))
    return img


TERM_LINES = [
    (0.0, "$ agent — one prompt, one game. go.", "cmd"),
    (0.8, "createGame(seed 20261202) — cave ready", "ok"),
    (2.0, "sonar ping: walls light up for 1.2s", "ok"),
    (3.2, "moths glow in the dark · +10 each", "ok"),
    (4.4, "stalactites + 3 hearts + score", "ok"),
    (5.6, "autopilot: 384 frames · deterministic", "ok"),
    (6.8, "✓ build passed — 0 errors", "pass"),
    (8.0, "✓ sim: 264 m · 2 moths · 0 crashes", "pass"),
    (9.2, "▶ game running…", "run"),
    (9.8, "  bat.x += bat.vx * dt", "code"),
    (10.4, "  ring.r += 620 * dt", "code"),
    (11.0, "  score = scroll/10 + moths*10", "code"),
]


def draw_working(frame_i):
    t = frame_i / FPS - 4.0
    img = BG.copy()
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([0, 0, W, 10], fill=(255, 45, 149))
    center_text(d, 140, "THE AGENT, WORKING", F_MED, (255, 255, 255))
    # Terminal window.
    x0, y0, x1, y1 = 70, 280, W - 70, 1330
    d.rounded_rectangle([x0, y0, x1, y1], radius=28, fill=(10, 13, 28, 255), outline=(70, 84, 130), width=3)
    d.ellipse([x0 + 34, y0 + 30, x0 + 62, y0 + 58], fill=(255, 95, 86))
    d.ellipse([x0 + 74, y0 + 30, x0 + 102, y0 + 58], fill=(255, 189, 46))
    d.ellipse([x0 + 114, y0 + 30, x0 + 142, y0 + 58], fill=(39, 201, 63))
    d.text((x0 + 170, y0 + 26), "agent — building echo-bat", font=F_MONO, fill=(150, 165, 200))
    y = y0 + 120
    for appear, text, kind in TERM_LINES:
        if t < appear:
            break
        # Type the line fast, then leave it.
        n = int((t - appear) * 40)
        shown = text[: max(0, n)]
        color = {
            "cmd": (127, 219, 255),
            "ok": (200, 210, 235),
            "pass": (96, 220, 130),
            "run": (255, 209, 102),
            "code": (140, 190, 150),
        }[kind]
        d.text((x0 + 40, y), shown, font=F_MONO, fill=color)
        if n < len(text):
            cx = x0 + 40 + d.textlength(shown, font=F_MONO)
            if int(t * 2) % 2 == 0:
                d.rectangle([cx + 4, y + 4, cx + 26, y + 40], fill=(255, 209, 102))
            break
        y += 68
        if y > y1 - 90:
            break
    # Progress bar.
    frac = min(1.0, max(0.0, t / 10.5))
    bx0, by0, bx1, by1 = 70, 1410, W - 70, 1450
    d.rounded_rectangle([bx0, by0, bx1, by1], radius=20, fill=(30, 36, 66))
    if frac > 0.01:
        fw = (bx1 - bx0) * frac
        if fw < 44:
            d.rectangle([bx0, by0, bx0 + fw, by1], fill=(255, 45, 149))
        else:
            d.rounded_rectangle([bx0, by0, bx0 + fw, by1], radius=20, fill=(255, 45, 149))
    center_text(d, 1500, "writing game.js · no libraries · 60 fps", F_TINY, (159, 216, 255))
    return img


def lerp(a, b, f):
    return tuple(int(a[i] + (b[i] - a[i]) * f) for i in range(3))


def draw_gameplay(frame_i, states):
    idx = frame_i - 16 * FPS
    st = states[min(idx, len(states) - 1)]
    img = BG.copy()
    d = ImageDraw.Draw(img, "RGBA")
    lit = min(1.0, 0.22 + st["pingReveal"] * 0.9)
    wall_c = lerp((20, 24, 48), (72, 88, 140), lit)
    rock_c = lerp((32, 38, 70), (104, 120, 172), lit)
    # Walls.
    for s in st["segments"]:
        y0, y1 = s["y0"] * S, s["y1"] * S
        gl, gr = (s["gapCenter"] - s["gapWidth"] // 2) * S, (s["gapCenter"] + s["gapWidth"] // 2) * S
        d.polygon([(0, y0), (gl, y0), (gl, y1), (0, y1)], fill=wall_c)
        d.polygon([(W, y0), (gr, y0), (gr, y1), (W, y1)], fill=wall_c)
    # Stalactites.
    for r in st["rocks"]:
        x, y, w, h = r["x"] * S, r["y"] * S, r["w"] * S, r["h"] * S
        d.polygon([(x - w // 2, y - h // 2), (x + w // 2, y - h // 2), (x, y + h // 2)], fill=rock_c)
    # Moths with glow.
    for m in st["moths"]:
        x, y = m["x"] * S, m["y"] * S
        for rr, al in ((52, 40), (36, 70), (22, 110)):
            d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(255, 209, 102, al))
        d.ellipse([x - 10, y - 10, x + 10, y + 10], fill=(255, 233, 168))
        wob = math.sin(m["phase"] * 2) * 8
        d.ellipse([x - 24, y - 12, x - 6, y + 2 + wob], fill=(255, 233, 168, 220))
        d.ellipse([x + 6, y - 12 + wob, x + 24, y + 2], fill=(255, 233, 168, 220))
    # Sonar rings.
    for ring in st["rings"]:
        x, y, r = ring["x"] * S, ring["y"] * S, ring["r"] * S
        al = max(0, min(255, int(ring["alpha"] * 255)))
        d.ellipse([x - r, y - r, x + r, y + r], outline=(127, 219, 255, al), width=6)
    # The bat.
    b = st["bat"]
    bx, by = b["x"] * S, b["y"] * S
    blink = st["invuln"] > 0 and int(st["t"] * 12) % 2 == 0
    if not blink:
        flap = math.sin(b["flap"]) * 0.55
        wing = int(26 + flap * 30)
        d.polygon([(bx - 8, by), (bx - 78, by - 30 - wing), (bx - 46, by + 14)], fill=(43, 45, 66))
        d.polygon([(bx + 8, by), (bx + 78, by - 30 - wing), (bx + 46, by + 14)], fill=(43, 45, 66))
        d.ellipse([bx - 26, by - 34, bx + 26, by + 34], fill=(61, 64, 91))
        d.polygon([(bx - 16, by - 28), (bx - 22, by - 52), (bx - 6, by - 34)], fill=(61, 64, 91))
        d.polygon([(bx + 16, by - 28), (bx + 22, by - 52), (bx + 6, by - 34)], fill=(61, 64, 91))
        d.ellipse([bx - 14, by - 12, bx - 4, by - 2], fill=(255, 209, 102))
        d.ellipse([bx + 4, by - 12, bx + 14, by - 2], fill=(255, 209, 102))
    # Score popups.
    for p in st["popups"]:
        al = max(0, min(255, int(p["ttl"] * 255)))
        d.text((p["x"] * S, p["y"] * S), p["text"], font=F_HUD_S, fill=(255, 209, 102, al), anchor="mm")
    # HUD.
    d.text((36, 30), "SCORE " + str(st["score"]), font=F_HUD, fill=(255, 255, 255))
    d.text((36, 100), str(st["scroll"] // 10) + " m up", font=F_HUD_S, fill=(159, 216, 255))
    hearts = "♥" * st["hearts"] + "♡" * (3 - st["hearts"])
    hw = d.textlength(hearts, font=F_HUD)
    d.text((W - 36 - hw, 30), hearts, font=F_HUD, fill=(255, 107, 138))
    # Ping meter: fills as the cooldown recharges.
    pw, px, py = 240, W - 36 - 240, 130
    d.rectangle([px, py, px + pw, py + 16], fill=(255, 255, 255, 46))
    frac = max(0.0, min(1.0, 1.0 - st["pingCooldown"] / 1.6))
    d.rectangle([px, py, px + pw * frac, py + 16], fill=(127, 219, 255))
    d.text((W - 36, py + 34), "PING", font=F_TINY, fill=(159, 216, 255), anchor="ra")
    # Caption during the first seconds of gameplay.
    gt = frame_i / FPS - 16.0
    if gt < 3.0:
        d.rounded_rectangle([W // 2 - 330, 1760, W // 2 + 330, 1830], radius=35, fill=(0, 0, 0, 140))
        d.text((W // 2, 1795), "← → steer · SPACE = ping", font=F_SMALL, fill=(255, 255, 255), anchor="mm")
    if st["over"]:
        d.rectangle([0, 0, W, H], fill=(3, 4, 12, 160))
        center_text(d, 800, "GAME OVER", F_BIG, (255, 255, 255))
        center_text(d, 960, "score " + str(st["score"]), F_MED, (255, 209, 102))
    return img


def draw_closing(frame_i):
    t = frame_i / FPS - 32.0
    img = BG.copy()
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([0, 0, W, 10], fill=(255, 45, 149))
    center_text(d, 340, "It works.", F_BIG, (255, 255, 255))
    center_text(d, 450, "First try.", F_BIG, (255, 209, 102))
    if t > 0.8:
        lines = wrap(d, "Built by my AI agent for a $100 bounty on @makefunai", F_BODY, W - 200)
        y = 700
        for ln in lines:
            w = d.textlength(ln, font=F_BODY)
            d.text(((W - w) / 2, y), ln, font=F_BODY, fill=(210, 225, 255))
            y += 62
    if t > 1.6:
        d.rounded_rectangle([90, 1000, W - 90, 1160], radius=28, fill=(255, 45, 149))
        w = d.textlength(PLAY_CODE, font=F_MONO_B)
        d.text(((W - w) / 2, 1055), PLAY_CODE, font=F_MONO_B, fill=(255, 255, 255))
        center_text(d, 1210, "play code — use it on make.fun", F_SMALL, (159, 216, 255))
    if t > 2.4:
        center_text(d, 1420, "Come build on make.fun", F_MED, (255, 255, 255))
        center_text(d, 1560, "one prompt · one game · real money", F_SMALL, (255, 209, 102))
    return img


def main():
    first = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    last = int(sys.argv[2]) if len(sys.argv) > 2 else 36 * FPS - 1
    with open(os.path.join(HERE, "states.json")) as f:
        states = json.load(f)["frames"]
    outdir = os.path.join(HERE, "frames")
    os.makedirs(outdir, exist_ok=True)
    for i in range(first, last + 1):
        if i < 4 * FPS:
            img = draw_title(i)
        elif i < 16 * FPS:
            img = draw_working(i)
        elif i < 32 * FPS:
            img = draw_gameplay(i, states)
        else:
            img = draw_closing(i)
        img.save(os.path.join(outdir, f"frame_{i:04d}.png"))
        if i % 96 == 0:
            print(f"frame {i}/{last}", flush=True)
    print(f"DONE frames {first}..{last}")


if __name__ == "__main__":
    main()
