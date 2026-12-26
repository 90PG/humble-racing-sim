"""NZ local preview. No mouse/keyboard actions or programmatic focus changes."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True, args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""
        window.pad={id:'Xbox',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
          buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
        Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    """)
    site = os.environ.get("SITE", "http://127.0.0.1:8137/")
    page.goto(site+"?fast=1&noaudio=1&lang=zh&traffic=off",wait_until="domcontentloaded")
    page.wait_for_selector("#boot.hidden",state="attached",timeout=90000)
    wait = page.wait_for_function
    read = page.evaluate

    def press(key):
        read("i=>pad.buttons[i]={pressed:true,value:1}",key)
        wait("i=>game.input.gamepad.buttons[i]===1",arg=key)
        page.wait_for_timeout(100)
        read("i=>pad.buttons[i]={pressed:false,value:0}",key)
        wait("i=>game.input.ready && !game.input.gamepad.buttons[i]",arg=key)
        page.wait_for_timeout(100)

    def state(name):
        wait("name=>game.race.state===name",arg=name,timeout=90000)
        assert not errors, errors
        assert not read("window.__frameErrs?.length"),read("window.__frameErrs")

    state("title")
    press(8)
    press(0)
    wait("document.querySelector('#panel.open')")
    press(1)
    press(5)
    press(10)
    wait("document.querySelector('.controller-hints').textContent.includes('★')")
    press(3)
    wait("document.querySelector('#quick-car:not(.hidden)')")
    press(1)
    press(9)
    state("racing")
    print("Home, settings, favourite, garage, quick start OK")
    camera=read("cameraMode")
    press(1)
    assert read("cameraMode")!=camera
    press(1)
    read("pad.buttons[5]={pressed:true,value:1}")
    wait("document.querySelector('.pad-wheel')")
    read("pad.axes[0]=1")
    wait("document.querySelector('.pad-wheel .picked')")
    read("pad.axes[0]=0")
    wait("!document.querySelector('.pad-wheel .picked')")
    read("pad.buttons[5]={pressed:false,value:0}")
    state("racing")
    press(12)
    state("paused")
    wait("document.querySelector('.pad-map')")
    press(7)
    press(3)
    press(0)
    wait("bigMap.tpOpen()")
    press(1)
    press(1)
    state("racing")
    press(5)
    press(0)
    wait("document.querySelector('#drive-garage[open]')")
    press(1)
    state("racing")
    print("Map, zoom, select, return, in-drive garage OK")
    press(8)
    wait("game.photo.active")
    press(5)
    press(12)
    press(15)
    press(1)
    state("racing")
    press(9)
    state("paused")
    press(2)
    press(0)
    press(9)
    assert read("document.getElementById('bigmap-coord').value")=="1"
    press(1)
    state("racing")
    print("Photo and on-screen keyboard OK")
    def quick_action(title):
        press(5)
        wait("document.querySelector('.pad-sheet[open]')")
        for _ in range(32):
            if read("document.activeElement.textContent.trim()")==title:
                press(0)
                return
            press(7)
        raise AssertionError(title)
    quick_action("飞机")
    wait("flying")
    read("pad.axes=[.6,.65,-.8,0];pad.buttons[7].value=.75")
    wait("game.input.state.fly.throttle>0 && game.input.state.fly.pitch>0 && game.input.state.fly.yaw<0 && game.input.state.steer<0")
    read("pad.axes=[0,0,0,0];pad.buttons[7].value=0")
    press(1)
    wait("plane.flaps===1")
    quick_action("返回车辆")
    wait("!flying")
    read("pad.buttons[7].value=.85")
    wait("game.input.state.throttle>.8")
    read("pad.buttons[7].value=0;pad.buttons[6].value=.8")
    wait("game.input.state.brake>.75")
    read("pad.buttons[6].value=0")
    print("Flight, flaps, car throttle and brake OK")
    read("pad.connected=false")
    state("paused")
    read("pad.connected=true")
    wait("game.input.ready && game.input.gamepad.connected")
    press(1)
    state("racing")
    press(9)
    state("paused")
    for _ in range(35):
        if read("document.activeElement.matches('#pause-screen [data-action=home]')"):
            break
        press(7)
    assert read("document.activeElement.matches('#pause-screen [data-action=home]')")
    press(0)
    state("paused")
    read("pad.buttons[0]={pressed:true,value:1}")
    state("title")
    read("pad.buttons[0]={pressed:false,value:0}")
    wait("document.querySelector('#home-screen:not(.hidden)')")
    print("Disconnect, reconnect, hold protection and return home OK")
    browser.close()
