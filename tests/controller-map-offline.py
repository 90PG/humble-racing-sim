"""NZ preview, PAD_FAMILY=ps5 or switch. Exercise real download timers in a fresh context."""
import os
from playwright.sync_api import sync_playwright
from menu_pad import install_pad, confirm, back

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    install_pad(page)
    site = os.environ.get("SITE", "http://127.0.0.1:8137/")
    page.goto(site+"?fast=1&noaudio=1&traffic=off&lang=zh&stage=nz-wellington&drive=manual",
              wait_until="domcontentloaded", timeout=90000)
    read, wait = page.evaluate, page.wait_for_function

    def tap(key):
        for value in (1, 0):
            read("([k,v])=>pad.buttons[k]={pressed:!!v,value:v}", [key, value])
            wait("([k,v])=>game.input.gamepad.buttons[k]===v && (v||game.input.ready)", arg=[key, value])

    wait("document.querySelector('#boot.hidden') && game.input.ready && game.race.state==='title'", timeout=90000)
    tap(9)
    wait("game.race.state==='racing'", timeout=90000)
    tap(12)
    wait("document.querySelector('.pad-map')")
    origin = read("[game.car.position.x,game.car.position.z]")
    target = read("NATIONS.nz.mapRegions()[0].start")
    pattern = "**/nz-northland.gz*"

    def transfer():
        tap(3)
        tap(5)
        wait("bigMap.tpOpen()")
        tap(7)
        tap(7)
        assert read("document.activeElement.id==='bigmap-tp-yes'")
        tap(confirm)

    def failed(expected):
        wait("!bigMap.transferLabel", timeout=70000)
        state = read("[game.race.state,padMap,$('bigmap-status').textContent]")
        print(state)
        assert state[:2] == ["paused", True] and expected in state[2], state
        assert read("[game.car.position.x,game.car.position.z]") == origin

    def resume_and_reopen():
        tap(back)
        wait("game.race.state==='racing' && !bigMap.isOpen()")
        tap(12)
        wait("document.querySelector('.pad-map')")

    # Chrome may finish requests already in flight when switched offline.
    # Drop the current response too, then keep the entire context offline.
    def cut_network(route):
        page.context.set_offline(True)
        route.abort("internetdisconnected")

    page.route(pattern, cut_network)
    transfer()
    failed("地图数据加载失败")
    page.unroute(pattern)
    page.context.set_offline(False)

    # Let both native 25 s download attempts time out. The next attempt
    # must start immediately, even within the background retry cooldown.
    held = []
    page.route(pattern, lambda route: held.append(route))
    transfer()
    failed("超时")
    assert len(held) >= 2
    page.unroute(pattern)
    resume_and_reopen()

    # Keep the cancelled request stalled while the new one downloads.
    read("""()=>{
        const original=window.fetch;
        window.fetch=async (url,opts)=>{
            if(!String(url).includes('/nz-northland.gz'))return original(url,opts);
            window.fetch=original;
            const response=await original(url,opts);
            await new Promise(resolve=>window.releaseOld=resolve);
            return response;
        };
    }""")
    transfer()
    wait("!!window.releaseOld")
    tap(back)
    assert read("padMap && !bigMap.transferLabel && !bigMap.tpOpen()")
    with page.expect_response(pattern, timeout=15000) as response:
        transfer()
    assert response.value.ok
    wait("game.race.state==='racing' && !bigMap.isOpen()", timeout=65000)
    distance = read("([x,z])=>Math.hypot(game.car.position.x-x,game.car.position.z-z)", target)
    assert distance < 800, distance
    read("releaseOld()")
    tap(12)
    wait("document.querySelector('.pad-map')")
    resume_and_reopen()
    tap(back)
    wait("game.race.state==='racing'")
    assert not errors and not read("window.__frameErrs?.length"), errors
    print("Retry, landing and return passed", distance)
    browser.close()
