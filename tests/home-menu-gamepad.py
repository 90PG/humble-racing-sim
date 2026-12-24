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
    # 主机式焦点模型：页签行不进方向键焦点图，打开菜单直接落内容区（地区页=操作行 Select region）
    expect('[data-hero="browse"]')
    # 展示图两缘的轮播箭头是纯触屏/鼠标控件，tabindex=-1 不得进方向键焦点图
    assert page.evaluate('[...document.querySelectorAll(".hero-edge")].every(b=>b.tabIndex===-1)'), 'edge arrows must stay out of the focus map'
    pad(5); expect('[data-hero="brand"]')  # RB → 车库页，焦点直接落品牌行
    # 车库页两缘大箭头进焦点图（键盘/手柄的换车循环锚点）；地区页仍是纯触屏（见上方 -1 断言）
    assert page.evaluate('[...document.querySelectorAll(".hero-edge")].every(b=>b.tabIndex===0)'), 'garage edge arrows must join the focus map'
    pad(4); expect('[data-hero="browse"]')  # LB → 回地区页
    page.keyboard.press('e'); expect('[data-hero="brand"]')
    page.keyboard.press('q'); expect('[data-hero="browse"]')
    pad(5); expect('[data-hero="brand"]')  # RB 进车库，跑下面的车库流程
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
    pad(13); expect('[data-hero="category"]')
    pad(13); expect('[data-hero="family"]')  # body ↓ → 车系行（层级第三级）
    pad(13); expect('[data-hero="edge-prev"]')  # 车系行 ↓ → 大箭头（换车循环锚点）
    before = page.locator('.hero-name').inner_text()
    selected_before = page.locator('#home-car-name').text_content()
    pad(15); expect('[data-hero="edge-prev"]')
    assert page.locator('.hero-name').inner_text() != before, 'right did not change car'
    assert page.locator('#home-car-name').text_content() == selected_before, 'browsing changed the selected car'
    pad(14)
    assert page.locator('.hero-name').inner_text() == before, 'left did not restore car'
    pad(12); expect('[data-hero="family"]')  # 大箭头 ↑ → 车系行
    pad(12); expect('[data-hero="category"]')
    pad(12); expect('[data-hero="brand"]')
    pad(0)
    assert page.locator('.home-filter-dialog[open]').count(), 'brand picker did not open'
    pad(1)
    expect('[data-hero="brand"]')
    for _ in range(30):
        if page.locator('[data-hero="brand"]').inner_text() == 'BMW': break
        pad(15)
    assert page.locator('[data-hero="brand"]').inner_text() == 'BMW', 'BMW brand unavailable'
    assert 'BMW' in page.locator('.hero-name').inner_text()
    pad(13); expect('[data-hero="category"]')
    pad(13); expect('[data-hero="family"]')
    pad(13); expect('[data-hero="edge-prev"]')
    pad(15)
    assert 'BMW' in page.locator('.hero-name').inner_text(), 'car switch escaped selected brand'
    # 层级钻取：车系行换车系 → 版本级只在系内循环（有车系卡的系至少两个版本，循环应回绕）
    pad(12); expect('[data-hero="family"]')
    for _ in range(10):
        if page.evaluate('!!homePreviewFamily'): break  # 单版本聚合不出车系卡，跳过
        pad(15)
    assert page.evaluate('!!homePreviewFamily'), 'no multi-version family found under BMW'
    family_now = page.locator('[data-hero="family"]').inner_text()
    assert family_now != 'All', 'no multi-version family found under BMW'
    assert 'BMW' in page.locator('.hero-name').inner_text(), 'family switch escaped brand'
    pad(13); expect('[data-hero="edge-prev"]')  # ↓ 到版本级
    ver_before = page.locator('.hero-name').inner_text()
    pad(15); expect('[data-hero="edge-prev"]')
    assert page.locator('.hero-name').inner_text() != ver_before, 'version did not change'
    pad(15)  # 系内两版本，再 → 应回绕到原版本
    assert page.locator('.hero-name').inner_text() == ver_before, 'version cycle escaped family'
    assert page.locator('[data-hero="family"]').inner_text() == family_now, 'version cycle escaped family row'
    pad(12); expect('[data-hero="family"]')
    pad(12); expect('[data-hero="category"]')
    group = page.locator('[data-hero="category"]').inner_text()
    pad(15)
    assert page.locator('[data-hero="category"]').inner_text() != group, 'category did not change'
    pad(13); expect('[data-hero="family"]')
    pad(13); expect('[data-hero="edge-prev"]')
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
    pad(1); pad(1)  # B 收车库卡 → 焦点回 customize；再按 B 退回页根（车库内容区首位=品牌行）
    expect('[data-hero="brand"]')
    pad(4); expect('[data-hero="browse"]')  # LB → 地区页，焦点落 Select region（地区页动作行只剩它）
    selected_stage = page.locator('#home-stage-name').text_content()
    before = page.locator('.hero-name').inner_text()
    pad(15)  # d-pad →：在 Select region 上预览下一个地区（←→ 已接管原 ‹› 的循环，不提交）
    assert page.locator('.hero-name').inner_text() != before, 'location preview did not change'
    assert page.locator('#home-stage-name').text_content() == selected_stage, 'preview committed the region'
    previewed = page.locator('.hero-name').inner_text()
    pad(13); expect('[data-hero="browse"]')  # ↓ 在页根（唯一动作键）原地停
    pad(0)  # A 确认：提交预览地区并进选择器
    # .hero-name 有 text-transform: uppercase，inner_text 返回渲染后大写，与原始文本比较需归一
    assert page.locator('#home-stage-name').text_content().lower() == previewed.lower(), 'browse did not commit the previewed region'
    assert page.locator('#nz-picker :focus').count(), active()
    assert page.locator('[data-home-back]').is_visible(), 'missing touch/mouse back button'
    page.locator('[data-home-back]').click(); expect('[data-hero="browse"]')
    pad(0); assert page.locator('#nz-picker :focus').count(), active()
    pad(1); expect('[data-hero="browse"]')
    pad(1); expect('[data-hero="browse"]')  # B 退回页根：地区页内容区首位（Select region）
    pad(5); expect('[data-hero="brand"]')  # RB → 车库页
    pad(5); expect('#home-start')  # 再按 RB → 出发准备页，焦点直接落「开始比赛」
    assert page.locator('.home-current-track').is_visible() and page.locator('.home-current-car').is_visible()
    assert page.locator('#home-stage-name').inner_text() and page.locator('#home-car-name').inner_text()
    pad(0)  # 确认即出发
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
    # 展示图两缘的轮播箭头：触屏直点换预览车，不提交选中
    edge_before = mobile.locator('.hero-name').text_content()
    mobile.locator('[data-hero="edge-next"]').tap()
    mobile.wait_for_timeout(120)
    assert mobile.locator('.hero-name').text_content() != edge_before, 'edge arrow did not cycle preview'
    for selector in ['[data-hero="brand"]','[data-hero="category"]','[data-hero="customize"]']:
        box = mobile.locator(selector).bounding_box()
        assert box and box['y'] >= 0 and box['y'] + box['height'] <= 390, (selector, box)
    mobile.locator('[data-hero="brand-next"]').tap()
    assert mobile.locator('[data-hero="brand"]').inner_text() != 'All'
    mobile.locator('[data-hero="category-next"]').tap()
    mobile.locator('[data-hero="browse"]').tap()
    assert mobile.locator('#home-car-name').text_content() == mobile.locator('.hero-name').text_content(), 'selection did not commit'
    mobile.locator('[data-hero="directory"]').tap()
    assert mobile.locator('[data-home-back]').is_visible(), 'car directory did not open'
    mobile.locator('[data-home-back]').tap()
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
