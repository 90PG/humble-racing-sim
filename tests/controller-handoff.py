"""Switch between two connected standard controllers without closing the active menu."""
import os
from menu_pad import layouts
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":1280, "height":720})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""
        window.pads=[%r,%r].map((id,index)=>({id,index,connected:true,mapping:'standard',
          axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))}));
        Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
    """ % (layouts["ps5"][0],layouts["switch"][0]))
    site = os.environ.get("SITE","http://127.0.0.1:8137/")
    page.goto(site+"?fast=1&noaudio=1&lang=zh&traffic=off",wait_until="domcontentloaded")
    page.wait_for_selector("#boot.hidden",state="attached",timeout=90000)
    wait = page.wait_for_function
    wait("game.input.gamepad.index===0 && game.race.state==='title'")

    def tap(slot,key):
        for value in (1,0):
            args = [slot,key,value]
            page.evaluate("([s,k,v])=>pads[s].buttons[k]={pressed:!!v,value:v}",args)
            wait("([s,k,v])=>game.input.gamepad.index===s && game.input.gamepad.buttons[k]===v && (v||game.input.ready)",arg=args)
            page.wait_for_timeout(100)

    tap(0,8)
    assert page.locator('.pad-sheet h2 button').text_content().startswith('○')
    tap(1,0)  # The takeover press must not close the sheet.
    assert page.locator('.pad-sheet h2 button').text_content().startswith('B')
    assert page.locator('.home-mode-nav [data-home-mode=location]').get_attribute('data-keys')=='L'
    tap(1,1)
    wait("document.querySelector('#panel.open')")
    for slot,ok,back in [(1,'A','B'),(0,'×','○'),(1,'A','B'),(0,'×','○')]:
        if page.evaluate('game.input.gamepad.index')!=slot:
            tap(slot,1)
        rows=page.locator('.menu-pad-keys')
        assert rows.nth(2).text_content()==ok
        assert rows.nth(3).text_content()==back
    tap(0,1)
    wait("!document.querySelector('#panel.open')")
    print('Two-pad handoff passed')
    for slot,ok,back in [(0,'×','○'),(1,'A','B')]:
        if slot:
            tap(slot,0)
        tap(slot,0 if slot==0 else 1)
        wait("document.querySelector('#nz-picker :focus')")
        assert all(k in page.locator('#nz-picker-hint').text_content() for k in (ok,back))
        tap(slot,1 if slot==0 else 0)
        wait("document.querySelector('[data-hero=browse]:focus')")
        page.evaluate("game.race.state='finished';menuShow('finish')")
        wait("document.querySelector('#finish-screen [data-action=restart]:focus')")
        wait("keys=>keys.every(k=>document.querySelector('#finish-hint').textContent.includes(k))",arg=[ok,back])
        tap(slot,1 if slot==0 else 0)
        wait("document.querySelector('#home-screen:not(.hidden)')")
        print(ok,back,'picker and finish passed')
    assert not errors,errors
    browser.close()
