"""PAD_FAMILY=ps5 or switch. Hold the road load to reproduce a second press in flight."""
import os
from playwright.sync_api import sync_playwright
from menu_pad import install_pad, confirm, back, labels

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
    read("""()=>{
        const world=NATIONS.nz,refresh=world.refresh;
        window.completed=0;
        world.refresh=async function(x,z,stage,force,opts){
            if(!opts?.onStep)return refresh.apply(this,arguments);
            window.target=[x,z];
            await new Promise(resolve=>window.releaseLoad=resolve);
            try{return await refresh.apply(this,arguments)}
            finally{completed++}
        };
    }""")
    for attempt in (1, 2):
        tap(5)
        wait("bigMap.tpOpen()")
        tap(7)
        tap(7)
        assert read("document.activeElement.id==='bigmap-tp-yes'")
        tap(confirm)
        wait("window.releaseLoad && bigMap.transferLabel")
        tap(confirm)
        assert read("!bigMap.tpOpen() && !!bigMap.transferLabel")
        assert labels[back]+" 取消" in page.locator(".controller-hints").text_content()
        if attempt == 1:
            tap(back)
            assert read("!bigMap.transferLabel && game.race.state==='paused' && padMap")
        read("releaseLoad();window.releaseLoad=null")
        wait("n=>completed===n", arg=attempt, timeout=65000)
        if attempt == 1:
            assert read("[game.car.position.x,game.car.position.z]") == origin
            assert read("game.race.state==='paused' && !bigMap.tpOpen()")
            print("Cancelled transfer ignored after loading", origin)
    wait("game.race.state==='racing' && !bigMap.isOpen()")
    distance = read("Math.hypot(game.car.position.x-target[0],game.car.position.z-target[1])")
    assert distance < 800, distance
    print("Repeated confirm preserved destination", read("target"), distance)
    assert not errors and not read("window.__frameErrs?.length"), errors
    browser.close()
