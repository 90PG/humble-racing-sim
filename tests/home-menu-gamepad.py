"""Exercise the real menu with a simulated standard gamepad against the local preview."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    page.add_init_script('''
      window.testPad = {index:0,id:'Test standard gamepad',mapping:'standard',connected:true,
        axes:[0,0,0,0],buttons:Array.from({length:16},()=>({value:0,pressed:false}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[window.testPad]});
    ''')
    page.goto('http://127.0.0.1:8137/?fast=1&noaudio=1', wait_until='domcontentloaded')
    page.wait_for_selector('#boot.hidden', state='attached', timeout=90000)
    page.wait_for_selector('.home-mode-nav button')
    def pad(button):
        page.evaluate('i=>{testPad.buttons[i].value=1;testPad.buttons[i].pressed=true}', button)
        page.wait_for_timeout(130)
        page.evaluate('i=>{testPad.buttons[i].value=0;testPad.buttons[i].pressed=false}', button)
        page.wait_for_timeout(130)
    def active():
        return page.evaluate('document.activeElement.outerHTML.slice(0,400)')
    def expect(selector):
        assert page.locator(selector).evaluate('(el)=>el===document.activeElement'), active()
    expect('button[data-home-mode="location"]')
    pad(15); expect('button[data-home-mode="garage"]')
    canvas = page.locator('.hero-car-spin')
    assert canvas.is_visible(), 'live car preview is missing'
    page.wait_for_timeout(200)
    before_orbit = canvas.screenshot()
    page.evaluate('testPad.axes[2]=.8')
    page.wait_for_timeout(500)
    page.evaluate('testPad.axes[2]=0')
    page.wait_for_timeout(120)
    after_orbit = canvas.screenshot()
    assert before_orbit != after_orbit, 'right stick did not change car preview'
    rect = canvas.bounding_box()
    page.mouse.move(rect['x']+rect['width']*.5,rect['y']+rect['height']*.5)
    page.mouse.down(); page.mouse.move(rect['x']+rect['width']*.65,rect['y']+rect['height']*.55,steps=5); page.mouse.up()
    page.wait_for_timeout(100)
    assert canvas.screenshot() != after_orbit, 'mouse drag did not rotate car preview'
    pad(13); expect('[data-hero="previous"]')
    before = page.locator('.hero-name').inner_text()
    pad(15); expect('[data-hero="previous"]')
    assert page.locator('.hero-name').inner_text() != before, 'right did not change car'
    pad(14)
    assert page.locator('.hero-name').inner_text() == before, 'left did not restore car'
    pad(12); expect('[data-hero="category"]')
    pad(12); expect('[data-hero="brand"]')
    for _ in range(30):
        if page.locator('[data-hero="brand"]').inner_text() == 'BMW': break
        pad(15)
    assert page.locator('[data-hero="brand"]').inner_text() == 'BMW', 'BMW brand unavailable'
    assert 'BMW' in page.locator('.hero-name').inner_text()
    pad(13); expect('[data-hero="category"]')
    pad(13); expect('[data-hero="previous"]')
    pad(15)
    assert 'BMW' in page.locator('.hero-name').inner_text(), 'car switch escaped selected brand'
    pad(12); expect('[data-hero="category"]')
    group = page.locator('[data-hero="category"]').inner_text()
    pad(15)
    assert page.locator('[data-hero="category"]').inner_text() != group, 'category did not change'
    pad(13); expect('[data-hero="previous"]')
    pad(13); expect('[data-hero="browse"]')
    pad(15); expect('[data-hero="customize"]')
    pad(0)
    assert page.locator('#quick-car:not(.hidden)').count()
    pad(13)
    assert 'wheel' in active().lower(), active()
    wheel_before = page.locator('#wheel-style').input_value()
    pad(0)
    assert page.locator('#quick-car:not(.hidden)').count(), 'confirm unexpectedly left garage'
    assert page.locator('#wheel-style').input_value() != wheel_before, 'wheel style did not change'
    pad(1); pad(1)
    expect('button[data-home-mode="garage"]')
    pad(14); expect('button[data-home-mode="location"]')
    pad(13); pad(15); expect('[data-hero="next"]')
    before = page.locator('.hero-name').inner_text()
    pad(0)
    assert page.locator('.hero-name').inner_text() != before, 'location preview did not change'
    pad(15); expect('[data-hero="browse"]'); pad(0)
    assert page.locator('#nz-picker :focus').count(), active()
    assert page.locator('[data-home-back]').is_visible(), 'missing touch/mouse back button'
    page.locator('[data-home-back]').click(); expect('[data-hero="browse"]')
    pad(0); assert page.locator('#nz-picker :focus').count(), active()
    pad(1); expect('[data-hero="browse"]')
    pad(1); expect('button[data-home-mode="location"]')
    pad(15); pad(15); expect('button[data-home-mode="setup"]')
    assert page.locator('.home-current-track').is_visible() and page.locator('.home-current-car').is_visible()
    assert page.locator('#home-stage-name').inner_text() and page.locator('#home-car-name').inner_text()
    pad(0)
    if not page.locator('#home-start:focus').count(): pad(15)
    expect('#home-start')
    pad(0)
    page.wait_for_function("!document.querySelector('#menu').classList.contains('open')", timeout=60000)
    print('Simulated gamepad: previews, location picker, garage and departure passed')
    mobile = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    mobile.goto('http://127.0.0.1:8137/?fast=1&noaudio=1', wait_until='domcontentloaded')
    mobile.wait_for_selector('#boot.hidden', state='attached', timeout=90000)
    mobile.locator('[data-hero="browse"]').tap()
    assert mobile.locator('[data-home-back]').is_visible()
    mobile.locator('[data-home-back]').tap()
    assert mobile.locator('.home-hero').is_visible()
    mobile.locator('[data-home-mode="garage"]').tap()
    for selector in ['[data-hero="brand"]','[data-hero="category"]','[data-hero="customize"]']:
        box = mobile.locator(selector).bounding_box()
        assert box and box['y'] >= 0 and box['y'] + box['height'] <= 390, (selector, box)
    mobile.locator('[data-hero="brand-next"]').tap()
    assert mobile.locator('[data-hero="brand"]').inner_text() != 'All'
    mobile.locator('[data-hero="category-next"]').tap()
    touch_canvas = mobile.locator('.hero-car-spin')
    mobile.wait_for_timeout(150)
    before_touch = touch_canvas.screenshot()
    touch_canvas.dispatch_event('pointerdown', {'pointerId': 7, 'pointerType':'touch', 'clientX': 500, 'clientY': 200})
    touch_canvas.dispatch_event('pointermove', {'pointerId': 7, 'pointerType':'touch', 'clientX': 580, 'clientY': 220})
    touch_canvas.dispatch_event('pointerup', {'pointerId': 7, 'pointerType':'touch', 'clientX': 580, 'clientY': 220})
    mobile.wait_for_timeout(100)
    assert touch_canvas.screenshot() != before_touch, 'touch drag did not rotate the preview'
    mobile.locator('[data-home-mode="setup"]').tap()
    assert mobile.locator('.home-current-track').is_visible() and mobile.locator('.home-current-car').is_visible()
    bounds = mobile.locator('#home-start').bounding_box()
    assert bounds and bounds['y'] + bounds['height'] <= 390, bounds
    print('Touch: location picker and departure review passed')
    browser.close()
