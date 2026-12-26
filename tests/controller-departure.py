"""Compact NZ departure and optional room dialog, using only the simulated pad."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""
        const pad={id:'Xbox',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
          buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
        Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    """)
    site = os.environ.get("SITE", "http://127.0.0.1:8137/")
    page.goto(site+"?fast=1&noaudio=1&lang=zh&roomV2=1&roadRoom=1",wait_until="domcontentloaded")
    page.wait_for_selector("#boot.hidden",state="attached",timeout=90000)

    def press(key):
        for value in (1,0):
            page.evaluate("([k,v])=>navigator.getGamepads()[0].buttons[k]={pressed:!!v,value:v}",[key,value])
            page.wait_for_function("([k,v])=>game.input.gamepad.buttons[k]===v && (v||game.input.ready)",arg=[key,value])
            page.wait_for_timeout(100)

    press(5)
    for width,height in [(568,320),(667,375),(844,390),(390,844),(1280,720)]:
        page.set_viewport_size({"width":width,"height":height})
        press(5)
        page.wait_for_timeout(350)
        assert page.locator('#home-start:focus').count()
        assert page.evaluate("""()=>{
            const rect=s=>document.querySelector(s).getBoundingClientRect();
            const card=rect('.home-current'),panel=rect('.home-setup'),start=rect('#home-start'),room=rect('#home-net');
            return card.top>=panel.top && card.bottom<=Math.min(start.top,room.top)+1 &&
              Math.max(start.bottom,room.bottom)<=rect('.controller-hints').top+1;
        }"""), (width,height)
        print("Departure OK",width,height)
        if width!=1280:
            press(4)
    press(14)
    assert page.locator('#home-net:focus').count()
    press(0)
    assert page.locator('#net-name:focus').count()
    press(7)
    press(0)
    assert page.locator('.pad-editor[open]').count()
    press(1)
    assert page.locator('#net-code:focus').count()
    press(1)
    assert page.locator('#home-net:focus').count()
    assert not errors, errors
    print("Room input and return OK")
    browser.close()
