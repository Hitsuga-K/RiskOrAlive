#!/usr/bin/env python3
"""Real Expo Web + standalone preview smoke tests in isolated Chromium contexts.

Example from the project directory:
python3 -u scripts/verify-cast.py --web dist --html ../out/RiskOrAlive_v0.2.2_preview.html
Use --cases boot mira farm preview for a shorter check. No game code is injected.
The only fixtures are private browser saves specifying starting locations and gear.
"""
import argparse
import contextlib
import functools
import http.server
import io
import json
import math
import os
from pathlib import Path
import shutil
import threading
import time
from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SAVE = "riskoralive:save:v1"
NPCS = {
    # Spawn beside, rather than in front of, the resident so both faces remain visible.
    "mira": ("Мира", 5.84, -5.84),
    "rowan": ("Роуэн", -13.46, -8.34),
    "luna": ("Луна", -14.72, -13.18),
    "finn": ("Финн", 4.77, 5.55),
    "iris": ("Ирис", 13.75, -8.46),
    "oren": ("Орен", 19.76, 10.66),
}
CASES = ["boot", "mira", "farm", "preview", "axe", "pickaxe", "rod",
         "rowan", "luna", "finn", "iris", "oren", "evening", "night"]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--web", type=Path, default=ROOT / "dist")
parser.add_argument("--html", type=Path, default=ROOT.parent / "out" / "RiskOrAlive_v0.2.2_preview.html")
parser.add_argument("--out", type=Path, default=ROOT / ".qa" / "verification")
parser.add_argument("--cases", nargs="+", choices=CASES, default=CASES)
parser.add_argument("--dpr", type=float, default=1.5)
options = parser.parse_args()
options.out.mkdir(exist_ok=True, parents=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def output(*args):
    print(*args, flush=True)


def fixture(name):
    if name in ("boot", "preview"):
        return None
    data = {"version": 3, "day": 1, "minute": 635, "weather": "sunny", "coins": 145}
    if name in NPCS:
        _, x, z = NPCS[name]
    elif name == "farm":
        x, z = -5, 2.25
        data.update(tools={"hoe": 1, "wateringCan": 1}, inventory={"seeds": 3})
    elif name == "axe":
        x, z = -10.96, -2.44
        data.update(tools={"axe": 1})
    elif name == "pickaxe":
        x, z = -10.96, 4.56
        data.update(tools={"pickaxe": 1})
    elif name == "rod":
        x, z = 6.42, 0.1
        data.update(tools={"fishingRod": 2}, inventory={"bait": 1})
    else:
        x, z = 0, 0
        data["minute"] = 1110 if name == "evening" else 1395
    data.update(player={"x": x, "z": z})
    return data


def check(browser, base_url, case):
    start_time = time.monotonic()
    direct = case == "preview"
    url = options.html.resolve().as_uri() if direct else base_url
    context = browser.new_context(viewport={"width": 960, "height": 480},
                                  device_scale_factor=options.dpr,
                                  has_touch=True, is_mobile=True, locale="ru-RU")
    initial = fixture(case)
    if initial:
        context.add_init_script(
            "if(self===top && location.protocol==='http:'){"
            f"localStorage.setItem('{SAVE}',{json.dumps(json.dumps(initial))});"
            "localStorage.setItem('riskoralive:preferences:v2','{\"quality\":\"high\"}');}"
        )
    page = context.new_page()
    page.set_default_timeout(45000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error"
            and "favicon.ico" not in msg.location.get("url", "") else None)
    root = page if direct else page.frame_locator("iframe")
    q = root.locator

    def state():
        return page.evaluate(f"JSON.parse(localStorage.getItem('{SAVE}'))")

    def tap(selector):
        q(selector).tap()

    def frames(seconds=.20):
        # Wait in capped RAF increments. A single slow software-rendered frame
        # must not consume the entire allotted walking or swinging animation.
        q("#world canvas").evaluate("""(canvas, target) => new Promise(resolve => {
          let last = performance.now(), total = 0;
          function next(now) {
            total += Math.min(.06, Math.max(0, now - last) / 1000);
            last = now;
            if (total >= target) resolve(); else requestAnimationFrame(next);
          }
          requestAnimationFrame(next);
        })""", seconds)

    def shot(name):
        path = options.out / (name + ".png")
        data = page.screenshot(path=str(path), timeout=60000)
        with Image.open(io.BytesIO(data)) as img:
            width, height = img.size
            # Detect a cleared or lost GL surface underneath an otherwise working HUD.
            roi = img.crop((width // 3, height // 5, width * 2 // 3, height * 3 // 5))
            assert max(ImageStat.Stat(roi).stddev) > 3, "Empty centre of screen"
        output("  screenshot", path.name, width, height, len(data))

    def menu(button):
        tap("#menu-button")
        tap("#" + button)

    def zoom():
        menu("settings")
        quality = q('select[aria-label="Качество графики"]')
        if quality.input_value() != "high":
            quality.select_option(value="high")
        for _ in range(4):
            tap('button[aria-label="Приблизить"]')
        tap("#close")
        frames(.12)

    def use(mode):
        tap("#tool-button")
        btn = q(f'[data-tool-mode="{mode}"]')
        assert "tool-locked" not in (btn.get_attribute("class") or "").split()
        btn.tap()
        assert q("#tools").is_hidden()
        tap("#interact")
        if mode != "baitRod":
            frames(.18)
            shot(case + "-" + mode if case != mode else mode)
            assert q("#modal").is_hidden()

    def direction(key, name, vector, joystick=False):
        before = state()["player"]
        if joystick:
            b = q("#joystick").bounding_box()
            page.mouse.move(b["x"] + b["width"] * .5, b["y"] + b["height"] * .5)
            page.mouse.down()
            page.mouse.move(b["x"] + b["width"] * .5, b["y"] + b["height"] * .87)
            assert "active" in q("#joystick").get_attribute("class")
        else:
            q("#world canvas").focus()
            page.keyboard.down(key)
        try:
            frames(.24)
            shot(name)
        finally:
            if joystick:
                page.mouse.up()
            else:
                page.keyboard.up(key)
        menu("save")
        after = state()["player"]
        dx, dz = after["x"] - before["x"], after["z"] - before["z"]
        length = math.hypot(dx, dz)
        assert length > .09 and dx*vector[0] + dz*vector[1] > .75*length, (key, before, after)
        output("  movement", key, before, after)

    try:
        output("RUN", case)
        page.goto(url, wait_until="domcontentloaded", timeout=60000)
        if not initial:
            tap('#look-apply')
        q("#world canvas, #world .fallback").first.wait_for(timeout=60000)
        assert not q(".fallback").count(), q(".fallback").first.inner_text()
        assert q("#world canvas").evaluate(
            "canvas => { const gl=canvas.getContext('webgl2'); return !!gl && !gl.isContextLost() }"
        ), "WebGL 2 unavailable"
        page.wait_for_function(f"Boolean(localStorage.getItem('{SAVE}'))")
        assert state()["version"] == 3 and len(state()["plots"]) == 18
        frames(.12)

        if case in ("boot", "preview"):
            assert state()["coins"] == 145 and not any(state()["tools"].values())
            shot(case + "-world")
            zoom()
            if direct:
                direction("ArrowLeft", "preview-walk", (-.822, .569))
                page.set_viewport_size({"width": 390, "height": 844})
                frames(.30)
                shot("preview-portrait")
            else:
                shot("boot-close")
                direction("ArrowUp", "walk-back", (-.569, -.822))
                direction("joystick", "walk-front", (.569, .822), joystick=True)
                direction("ArrowLeft", "walk-side", (-.822, .569))
                menu("villagers")
                assert q(".character-info").count() == 6
                assert q("#modal-content").inner_text().count("На работе") == 6
                tap("#close")
            final_pos = state()["player"]
            page.reload(wait_until="domcontentloaded")
            q("#world canvas").wait_for()
            frames(.1)
            assert q("#modal").is_hidden()
            assert state()["player"] == final_pos, (state()["player"], final_pos)
        elif case in NPCS:
            zoom()
            shot("npc-" + case)
            tap("#interact")
            q("#modal:not([hidden])").wait_for(timeout=10000)
            title = q("#modal-title").inner_text()
            assert NPCS[case][0] in title, title
            tap(f'[data-action-id="talk:{case}"]')
            assert state()["relationship"][case] == 1
            if case == "mira":
                tap('[data-action-id="buy:seeds"]')
                assert state()["inventory"]["seeds"] > 0
            elif case == "rowan":
                tap('[data-action-id="tool:buy:hoe"]')
                assert state()["tools"]["hoe"] == 1
            elif case == "oren":
                tap('[data-action-id="tool:buy:fishingRod"]')
                assert state()["tools"]["fishingRod"] == 1
            tap("#close")
            output("  interacted with", title)
        elif case == "farm":
            zoom()
            use("till")
            assert state()["plots"][0]["tilled"]
            use("turnip")
            assert state()["plots"][0]["crop"] == "turnip"
            water = state()["water"]["current"]
            use("water")
            assert state()["plots"][0]["watered"] and state()["water"]["current"] == water-1
        elif case in ("axe", "pickaxe"):
            zoom()
            resource, item = ("tree:1", "wood") if case == "axe" else ("rock:0", "stone")
            assert state()["resources"][resource] and not state()["inventory"][item]
            use(case)
            assert not state()["resources"][resource] and state()["inventory"][item] >= 2
        elif case == "rod":
            zoom()
            use("baitRod")
            tap('[data-fish="start"]')
            q('[data-fish="reel"]').wait_for()
            # Reel by comparing the two rendered UI indicators and pressing Space.
            # No game state is read or patched inside the minigame.
            held = False
            deadline = time.monotonic() + 55
            try:
                while time.monotonic() < deadline:
                    delta = q("#card-root").evaluate("""container => {
                      const scene = container.querySelector('.roa-fish-scene.playing');
                      if (!scene) return null;
                      const level = cls => parseFloat(scene.querySelector(cls).style.top);
                      return level('.roa-fish-zone') - level('.roa-fish-marker');
                    }""")
                    if delta is None:
                        break
                    if (delta > 0) != held:
                        held = delta > 0
                        (page.keyboard.down if held else page.keyboard.up)("Space")
                    page.wait_for_timeout(28)
            finally:
                page.keyboard.up("Space")
            q(".roa-fish-overlay").wait_for(state="detached", timeout=12000)
            frames(.15)
            shot("rod")
            s = state()
            assert s["inventory"]["fish"] > 0 and not s["inventory"]["bait"] and not s["resources"]["pond"], s["inventory"]
        else:
            menu("villagers")
            assert q(".character-info").count() == 6
            labels = q("#modal-content").inner_text()
            if case == "evening":
                assert labels.count("Гуляет") == 3 and labels.count("На работе") == 3, labels
            else:
                assert labels.count("Дома · недоступен") == 6, labels
            shot("schedule-" + case)
            tap("#close")

        assert not q(".fallback").count()
        assert not errors, errors
        output("PASS", case, round(time.monotonic() - start_time, 1), "s")
    except Exception:
        output("  browser errors", errors)
        with contextlib.suppress(Exception):
            page.screenshot(path=str(options.out / ("failure-" + case + ".png")), timeout=15000)
        raise
    finally:
        context.close()


def main():
    if any(c != "preview" for c in options.cases):
        assert (options.web / "index.html").is_file(), options.web
    if "preview" in options.cases:
        assert options.html.is_file(), options.html
    config_path = ROOT / ".qa" / "chromium-launch.json"
    cfg = json.loads(config_path.read_text()) if config_path.is_file() else {}
    exe = os.environ.get("RISK_TEST_CHROMIUM") or cfg.get("path") or shutil.which("chromium")
    args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
            "--ignore-gpu-blocklist", "--in-process-gpu", "--no-zygote", "--no-pings"]
    handler = functools.partial(Quiet, directory=str(options.web.resolve()))
    failed = []
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(headless=True, executable_path=exe, args=args)
                try:
                    for case in options.cases:
                        try:
                            check(browser, f"http://127.0.0.1:{server.server_port}/", case)
                        except Exception as exc:
                            output("FAIL", case, repr(exc))
                            failed.append(case)
                finally:
                    browser.close()
        finally:
            server.shutdown()
    if failed:
        raise SystemExit("Failed: " + ", ".join(failed))
    output("PASS", len(options.cases), "scenarios, no page/console errors")


if __name__ == "__main__":
    main()

