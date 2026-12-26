"""Run with PAD_FAMILY=ps5 or switch against the NZ preview in throttled Chrome."""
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
    cdp = page.context.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.emulateNetworkConditions", dict(
        offline=False, latency=500, downloadThroughput=1500000, uploadThroughput=500000))
    origin = read("[game.car.position.x,game.car.position.z]")

    reverse = os.getenv("PAD_REVERSE") == "1"

    def select_region():
        tap(4 if reverse else 5)
        wait("bigMap.tpOpen()")
        tap(7)
        tap(7)
        assert read("document.activeElement.id==='bigmap-tp-yes'")
        print("Selected", read("$('bigmap-target').textContent"))

    def reconnect(key):
        read("pad.connected=false")
        wait("!game.input.gamepad.connected")
        assert read("game.race.state==='paused' && !bigMap.transferLabel")
        read("k=>{pad.buttons[k]={pressed:true,value:1};pad.connected=true}", key)
        wait("game.input.gamepad.connected && !game.input.ready")
        read("k=>pad.buttons[k]={pressed:false,value:0}", key)
        wait("game.input.ready")
        assert read("padMap && game.race.state==='paused' && !bigMap.transferLabel")

    select_region()
    tap(confirm)
    wait("bigMap.transferLabel")
    reconnect(confirm)
    assert read("!bigMap.tpOpen()")
    print("Disconnected transfer cancelled", origin)
    select_region()
    reconnect(back)
    assert read("bigMap.tpOpen()")
    # Simultaneous inputs while Teleport is focused must cancel.
    read("pad.buttons[0].value=pad.buttons[1].value=1")
    wait("game.input.gamepad.buttons[0]===1")
    read("pad.buttons[0].value=pad.buttons[1].value=0")
    wait("game.input.gamepad.buttons[0]===0")
    assert read("padMap && !bigMap.tpOpen() && !bigMap.transferLabel")
    select_region()
    tap(confirm)
    wait("bigMap.transferLabel")
    tap(back)
    assert read("!bigMap.transferLabel && padMap")
    assert read("[game.car.position.x,game.car.position.z]") == origin
    print("Rapid cancellation OK")
    select_region()
    target = read("i=>NATIONS.nz.mapRegions().at(i).start", -4 if reverse else 3)
    tap(confirm)
    for key in [confirm, confirm, 5, 2, confirm]:
        if not read("bigMap.transferLabel"):
            break
        tap(key)
    wait("game.race.state==='racing' && !bigMap.isOpen()", timeout=70000)
    tap(12)
    wait("document.querySelector('.pad-map')")
    page.wait_for_timeout(2500)
    distance = read("([x,z])=>Math.hypot(game.car.position.x-x,game.car.position.z-z)", target)
    print("Final destination", target, "distance", distance)
    assert distance < 800 and read("game.race.state==='paused'")
    tap(back)
    wait("game.race.state==='racing'")
    assert not errors and not read("window.__frameErrs?.length"), errors
    browser.close()
