"""Frame-time probe for any NZ map location (泛用性能检查点)。

用法：
    python3 tests/nz-frame-probe.py --lat -41.299701 --lon 174.781028 --label basin
    python3 tests/nz-frame-probe.py --lat -41.271533 --lon 174.777827 --label tinakori

对给定坐标开一局（--seconds 采样窗），收集 rAF 帧距、draw calls、三角数、
长任务与 JS 堆曲线，输出量化摘要（fps / p95 帧时 / 卡顿计数 / 每秒重建信号）。
两个地点各跑一次即可量化「A 处特别卡」是否成立、卡在绘制还是逻辑。
"""

import argparse
import json
import statistics
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

READY = """async () => {
  for (let i = 0; i < 240; i++) {
    if (typeof game !== 'undefined' && game.renderer && game.car && game.car.position &&
        game.track && game.track.samples && game.track.samples.length > 50) return true;
    await new Promise(done => setTimeout(done, 500));
  }
  return false;
}"""

SAMPLER = """async seconds => {
  const deltas = [], snaps = [], hitches = [];
  let last = performance.now(), lastCalls = 0, lastTris = 0;
  const t0 = last;
  window.__fetchLog = [];
  const origFetch = window.fetch;
  window.fetch = (...a) => {
    const u = String(a[0]);
    if (/\.gz|dem8|wellington|nz-/.test(u)) window.__fetchLog.push([Math.round(performance.now() - t0), u.slice(-80)]);
    return origFetch(...a);
  };
  const obs = [];
  try {
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) hitches.push([Math.round(e.startTime), Math.round(e.duration)]);
    }).observe({ entryTypes: ['longtask'] });
  } catch (e) {}
  while (performance.now() - t0 < seconds * 1000) {
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now();
    deltas.push(now - last);
    if (now - last > 60) hitches.push([Math.round(now - t0), Math.round(now - last)]);
    last = now;
    if (now - t0 > snaps.length * 1000) {
      const info = game.renderer.info.render, mem = performance.memory || {};
      const S = window.__RALLY && __RALLY.stream ? __RALLY.stream : null;
      snaps.push({
        t: Math.round(now - t0), calls: info.calls, tris: info.triangles,
        samples: game.track ? game.track.samples.length : 0,
        tiles: S ? S.tiles.size : -1, chunks: S ? S.chunks.size : -1, jobs: S ? S.jobs.length : -1,
        scene: game.scene.children.length,
        buildings: game.track && game.track.blocks
          ? [...game.track.blocks.values()].reduce((s, v) => s + v.length, 0) : -1,
        heapMB: mem.usedJSHeapSize ? Math.round(mem.usedJSHeapSize / 1048576) : null,
        speed: Math.round(game.car.speed * 3.6 * 10) / 10,
      });
    }
  }
  return { deltas: deltas.map(v => Math.round(v * 10) / 10), snaps,
           hitches: hitches.slice(0, 400) };
}"""


def summarize(label, deltas, snaps, hitches, seconds, fetch_count=0):
    deltas.sort()
    n = len(deltas)
    fps = 1000 * n / sum(deltas) if deltas else 0
    q = lambda p: deltas[min(n - 1, int(n * p))]
    hitches = sorted(hitches, key=lambda h: -h[1])
    first = snaps[0] if snaps else {}
    last = snaps[-1] if snaps else {}
    return {
        "label": label, "frames": n, "fps": round(fps, 1),
        "frame_p50_ms": q(.5), "frame_p95_ms": q(.95), "frame_max_ms": deltas[-1],
        "hitches_over_60ms": sum(1 for d in deltas if d > 60),
        "hitches_over_150ms": sum(1 for d in deltas if d > 150),
        "longtasks": len(hitches),
        "draw_calls_first": first.get("calls"), "draw_calls_last": last.get("calls"),
        "triangles_first": first.get("tris"), "triangles_last": last.get("tris"),
        "samples_first": first.get("samples"), "samples_last": last.get("samples"),
        "scene_children_last": last.get("scene"),
        "heap_mb_first": first.get("heapMB"), "heap_mb_last": last.get("heapMB"),
        "stream_tiles_first": first.get("tiles"), "stream_jobs_last": last.get("jobs"),
        "fetches": fetch_count,
        "seconds": seconds,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8137")
    parser.add_argument("--lat", type=float, required=True)
    parser.add_argument("--lon", type=float, required=True)
    parser.add_argument("--seconds", type=int, default=20)
    parser.add_argument("--label", default="spot")
    parser.add_argument("--imagery", default="0")
    parser.add_argument("--quality", default="0")
    parser.add_argument("--out", default=".map-cache/frame-probe")
    parser.add_argument("--headed", action="store_true")
    parser.add_argument("--drive", action="store_true")
    args = parser.parse_args()

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    url = (f"{args.url}/?stage=nz-wellington&drive=manual&autostart=1&lang=zh&fast=1"
           f"&weather=dry&q={args.quality}&at={args.lat},{args.lon}&imagery={args.imagery}&light=day")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=not args.headed,
                                    channel="chrome" if args.headed else None,
                                    args=[] if args.headed else ["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.set_default_timeout(120000)
        page.goto(url, wait_until="domcontentloaded")
        if not page.evaluate(READY):
            raise SystemExit("game did not reach a loaded track in 120s")
        time.sleep(3)  # 让首屏流送尘埃落定，采样窗从稳定态开始
        if args.drive:
            page.keyboard.down('w')
        result = page.evaluate(SAMPLER, args.seconds)
        if args.drive:
            page.keyboard.up('w')
        result["fetches"] = page.evaluate("() => (window.__fetchLog||[]).slice(0,200)")
        browser.close()

    summary = summarize(args.label, result["deltas"], result["snaps"], result["hitches"],
                        args.seconds, len(result.get("fetches", [])))
    Path(out / f"{args.label}.json").write_text(json.dumps({
        "summary": summary, "snaps": result["snaps"],
        "hitches": result["hitches"][:120],
        "deltas": result["deltas"],
    }, ensure_ascii=False))
    print(json.dumps(summary, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
