"""Exercise the real menu with a simulated standard gamepad against the local preview."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    page.add_init_script('''
      window.testPad = {index:0,id:'Test standard gamepad',mapping:'standard',connected:true,
        axes:[0,0,0,0],buttons:Array.from({length:16},()=>({value:0,pressed:false}))};
      window.rumbleLog = [];
      window.testPad.vibrationActuator = {playEffect:(type,opts)=>{
        window.rumbleLog.push({type,d:opts.duration,s:opts.strongMagnitude,w:opts.weakMagnitude});
        return Promise.resolve('complete')}};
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
    # 按键提示显示真实确认键：测试手柄 id 识别不出家族 → generic（确认 B0；选择器内还有返回 B1）
    hint = page.locator('.hero-instructions').inner_text()
    assert 'B0' in hint, hint
    # 页签键帽同口径：手柄家族肩键名（generic=B4/B5），tooltip 同步
    assert page.locator('.home-mode-nav [data-home-mode="location"]').get_attribute('data-keys') == 'B4', active()
    assert page.locator('.home-mode-nav [data-home-mode="garage"]').get_attribute('data-keys') == 'B5', active()
    # 展示图两缘的轮播箭头是纯触屏/鼠标控件，tabindex=-1 不得进方向键焦点图
    assert page.evaluate('[...document.querySelectorAll(".hero-edge")].every(b=>b.tabIndex===-1)'), 'edge arrows must stay out of the focus map'
    # 菜单轻点触觉：d-pad 焦点移动 → 35ms 弱马达轻点；控制面板「手柄震动」开关可静音
    page.wait_for_timeout(100)
    pad(13)
    page.wait_for_timeout(80)
    log = page.evaluate('window.rumbleLog')
    assert any(e['type'] == 'dual-rumble' and e['d'] == 35 for e in log), log
    page.keyboard.press('h')
    page.locator('#pad-rumble').click()
    page.keyboard.press('Escape')
    page.wait_for_selector('#panel.open',state='hidden')  # 关闭震动
    page.wait_for_timeout(80)
    before = page.evaluate('window.rumbleLog.length')
    pad(13)
    assert page.evaluate('window.rumbleLog.length') == before, 'rumble toggle did not mute menu ticks'
    page.keyboard.press('h')
    page.locator('#pad-rumble').click()
    page.keyboard.press('Escape')
    page.wait_for_selector('#panel.open',state='hidden')  # 恢复开启
    page.wait_for_timeout(80)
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
    # 全品牌模式也有车型行，大箭头仍可浏览全部车辆。
    pad(13); expect('[data-hero="family"]')
    assert page.locator('[data-hero="family"]').inner_text() not in ('', 'All')
    pad(13); expect('[data-hero="edge-prev"]')  # body ↓ → 大箭头（换车循环锚点）
    before = page.locator('.hero-name').inner_text()
    selected_before = page.locator('#home-car-name').text_content()
    pad(15); expect('[data-hero="edge-prev"]')
    assert page.locator('.hero-name').inner_text() != before, 'right did not change car'
    assert page.locator('#home-car-name').text_content() != selected_before, 'vehicle selection did not update the bottom bar'
    assert page.locator('#home-car-name').text_content() == page.locator('.hero-name').text_content()
    pad(14)
    assert page.locator('.hero-name').inner_text() == before, 'left did not restore car'
    pad(12); expect('[data-hero="family"]')
    pad(12); expect('[data-hero="category"]')
    pad(12); expect('[data-hero="brand"]')
    pad(0)
    assert page.locator('.home-filter-dialog[open]').count(), 'brand picker did not open'
    pad(1)
    expect('[data-hero="brand"]')
    # Porsche Coupé 只有 Cayman 一个车系，车型行只读且手柄跳过，保留两个独立版本。
    page.evaluate("pickHomeFilter('make','porsche');pickHomeFilter('body','coupe')")
    assert page.locator('.hero-family').is_visible()
    assert page.locator('.hero-family button:disabled').count()==3
    assert page.locator('[data-hero="family"]').inner_text()=='Cayman 987'
    model_y=page.locator('.hero-family').bounding_box()['y']
    pad(13); expect('[data-hero="category"]')
    pad(13); expect('[data-hero="edge-prev"]')
    first=page.locator('.hero-name').inner_text()
    pad(15)
    second=page.locator('.hero-name').inner_text()
    assert first!=second and 'CAYMAN' in first and 'CAYMAN' in second
    pad(1); expect('[data-hero="category"]')
    page.evaluate("pickHomeFilter('body','all')")
    pad(13); expect('[data-hero="family"]')
    assert page.locator('.hero-family-label').inner_text()=='Model'
    assert page.locator('[data-hero="family"]').inner_text()=='Cayman 987'
    pad(0)
    assert page.locator('.home-filter-dialog .on').inner_text()=='Cayman 987'
    pad(0); expect('[data-hero="family"]')
    assert page.locator('.hero-name').inner_text()==second
    pad(15); expect('[data-hero="family"]')
    assert 'TAYCAN' in page.locator('.hero-name').inner_text()
    assert page.locator('[data-hero="family"]').inner_text()=='Taycan'
    assert abs(page.locator('.hero-family').bounding_box()['y']-model_y)<1
    pad(14); expect('[data-hero="family"]')
    pad(12); pad(12); expect('[data-hero="brand"]')
    for _ in range(40):
        if page.locator('[data-hero="brand"]').inner_text() == 'BMW': break
        pad(15)
    assert page.locator('[data-hero="brand"]').inner_text() == 'BMW', 'BMW brand unavailable'
    assert 'BMW' in page.locator('.hero-name').inner_text()
    pad(13); expect('[data-hero="category"]')
    pad(13); expect('[data-hero="family"]')
    pad(15); expect('[data-hero="family"]')
    assert 'BMW' in page.locator('.hero-name').inner_text(), 'car switch escaped selected brand'
    # 切换单车和多版本车型时手柄始终停在同一行。
    for _ in range(12):
        if page.evaluate('!!homePreviewFamily'): break  # 单版本聚合不出车系卡，继续换
        pad(15); expect('[data-hero="family"]')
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
    if page.locator('[data-hero="family"]').is_enabled():
        pad(13); expect('[data-hero="family"]')
    pad(13); expect('[data-hero="edge-prev"]')
    pad(13); expect('[data-hero="directory"]')
    pad(15); expect('[data-hero="customize"]')
    pad(0)
    assert page.locator('#quick-car:not(.hidden)').count()
    pad(13)
    expect('#wheel-style')
    wheel_before = page.locator('#wheel-style').input_value()
    pad(0)
    assert page.locator('.pad-sheet .pad-grid [aria-pressed=true]:focus').count(),active()
    assert page.locator('#wheel-style').input_value() == wheel_before
    pad(15); pad(0)
    expect('#wheel-style')
    assert page.locator('#quick-car:not(.hidden)').count(), 'confirm unexpectedly left garage'
    assert page.locator('#wheel-style').input_value() != wheel_before, 'wheel style did not change'
    pad(1); pad(1)  # B 收车库卡 → 焦点回 customize；再按 B 退回页根（车库内容区首位=品牌行）
    expect('[data-hero="brand"]')
    # 车库目录手柄可达性：入口落视图页签、←→ 只在本行环绕、Y=卡片角「自定义」直达、底部提示行
    for _ in range(10):
        if page.evaluate("document.activeElement.dataset?.hero==='directory'"): break
        # 动作行内 ←→ 平移，行间 ↓ 下钻
        hero = page.evaluate("document.activeElement.dataset?.hero")
        if hero=='customize': pad(14)
        else: pad(13)
    expect('[data-hero="directory"]')
    pad(0); page.wait_for_timeout(300)
    assert page.evaluate("!!document.querySelector('#car-browser-hint')?.textContent"), 'car browser hint missing'
    assert page.evaluate("!!document.activeElement.closest('.car-view')"), active()  # 入口落视图页签
    pad(15)
    assert page.evaluate("!!document.activeElement.closest('.car-view')"), '→ escaped the view tabs'  # 本行环绕
    for _ in range(10):
        # 停在带「自定义」角标的普通卡上（多版本车系卡没有角标，Y 应当跳过）
        if page.evaluate("!!document.activeElement.closest('.home-card')?.querySelector('.hc-custom')"): break
        pad(13)
    assert page.evaluate("!!document.activeElement.closest('.home-card')?.querySelector('.hc-custom')"), active()
    # □（标准位2）规格浮卡：非模态——浮卡开着焦点仍在卡上；再按一次收起
    pad(2)
    assert page.locator('#car-spec-card:not([hidden])').count(), 'spec card did not open'
    assert page.evaluate("!!document.activeElement.closest('.home-card')"), 'spec card stole focus'
    assert page.evaluate("!!document.querySelector('#car-spec-card dl dd')?.textContent"), 'spec card has no rows'
    pad(2)
    assert page.locator('#car-spec-card[hidden]').count(), 'spec card did not close'
    # 长按 Y（≈0.28s 阈值）：按住不放 → 径向轮盘 → ↑ 选规格瓣 → 松开确认开浮卡
    page.evaluate("testPad.buttons[3].value=1;testPad.buttons[3].pressed=true")
    page.wait_for_timeout(430)
    assert page.locator('#pad-radial:not([hidden])').count(), 'hold-Y radial did not open'
    assert not page.evaluate("document.querySelector('#pad-radial .pr-petal.pick')"), 'radial should start unpicked'
    pad(12)  # d-pad ↑（按钮12）：轮盘内高亮「规格卡」瓣（Y 仍按住）
    assert page.evaluate("document.querySelector('#pad-radial .pr-petal[data-pr=up]').classList.contains('pick')"), 'up petal not picked'
    page.evaluate("testPad.buttons[3].value=0;testPad.buttons[3].pressed=false")
    page.wait_for_timeout(200)
    assert page.locator('#pad-radial[hidden]').count(), 'radial did not close on release'
    assert page.locator('#car-spec-card:not([hidden])').count(), 'radial release did not open spec card'
    pad(2)
    assert page.locator('#car-spec-card[hidden]').count(), 'spec card did not close after radial'
    # 轻点 Y（<0.28s）仍直接开自定义
    pad(3)
    assert page.locator('#quick-car:not(.hidden)').count(), 'tap-Y did not open customize'
    assert page.locator('#garage-hint').is_visible(), 'garage hint missing'
    assert 'B0' in page.locator('#garage-hint').inner_text()
    pad(1)  # B 收自定义 → 焦点回目录卡片
    assert page.evaluate("!!document.activeElement.closest('#home-cars')"), active()
    pad(4); expect('[data-hero="browse"]')  # LB → 地区页，焦点落 Select region（地区页动作行只剩它）
    selected_stage = page.locator('#home-stage-name').text_content()
    before = page.locator('.hero-name').inner_text()
    pad(15)  # d-pad →：立即选中下一个地区
    assert page.locator('.hero-name').inner_text() != before, 'region did not change'
    assert page.locator('#home-stage-name').text_content() != selected_stage, 'region selection did not update the bottom bar'
    assert page.evaluate('homeMark===null'), 'old landmark remained selected'
    previewed = page.locator('.hero-name').inner_text()
    pad(13); expect('[data-hero="random"]')
    pad(12); expect('[data-hero="browse"]')
    pad(0)  # A 打开具体位置选择器
    # .hero-name 有 text-transform: uppercase，inner_text 返回渲染后大写，与原始文本比较需归一
    assert page.locator('#home-stage-name').text_content().lower() == previewed.lower(), 'opening the picker changed the selected region'
    assert page.locator('#nz-picker :focus').count(), active()
    assert page.locator('[data-home-back]').is_visible(), 'missing touch/mouse back button'
    page.locator('[data-home-back]').click(); expect('[data-hero="browse"]')
    pad(0); assert page.locator('#nz-picker :focus').count(), active()
    # B=返回上一级：目的地区（↓ 先落 Random start，再 ↓ 落具体地标）→ 大区芯片 → 关目录
    pad(13); assert page.locator('#nz-sites :focus').count(), active()
    pad(13); assert page.locator('#nz-destinations :focus').count(), active()
    pad(1); assert page.locator('#home-stages :focus').count(), active()
    pad(1); expect('[data-hero="browse"]')
    # 触屏/鼠标 BACK 页签仍是整档退出
    pad(0); assert page.locator('#nz-picker :focus').count(), active()
    page.locator('[data-home-back]').click(); expect('[data-hero="browse"]')
    pad(0); assert page.locator('#nz-picker :focus').count(), active()
    # 目录开着 Q/E·LB/RB 照常切页（页签标题全程承诺）：E 切下一页并收起该页目录
    page.keyboard.press('e'); expect('[data-hero="brand"]')
    assert not page.locator('[data-home-back]').is_visible(), 'E during browsing should close the directory'
    pad(4); expect('[data-hero="browse"]')  # LB/Q 切回地区页
    pad(0); assert page.locator('#nz-picker :focus').count(), active()
    # 任天堂家族惯例：东侧 A（标准位1）确认、底部 B（标准位0）返回，提示随家族换名
    page.evaluate("testPad.id='Nintendo Switch Pro Controller'")
    page.wait_for_timeout(200)  # readPads 下帧补发 gamepadconnected → 提示换名
    hint = page.locator('#nz-picker-hint').inner_text()
    assert 'A' in hint and 'B' in hint, hint
    # 页签键帽随家族换名：任天堂 L/R
    assert page.locator('.home-mode-nav [data-home-mode="location"]').get_attribute('data-keys') == 'L', active()
    assert page.locator('.home-mode-nav [data-home-mode="garage"]').get_attribute('data-keys') == 'R', active()
    pad(13); pad(13)  # ↓↓ 进具体目的地
    assert page.locator('#nz-destinations :focus').count(), active()
    pad(1); assert page.locator('#nz-destinations :focus').count(), active()  # A(标准位1) 确认，焦点留在目的地
    pad(0); assert page.locator('#home-stages :focus').count(), active()  # B(标准位0) 退回大区芯片
    pad(0); expect('[data-hero="browse"]')  # B 芯片层 → 关目录
    assert 'A' in page.locator('.hero-instructions').inner_text()
    # Xbox（Series/One/045e）与 PS（DualSense/DS4 蓝牙裸名）家族：hero 提示给确认键、
    # 页签键帽给家族肩键名；确认键（标准位 0，这两家不对调）开选择器后底部提示同屏给全确认/返回。
    for pid, confirm, back, prev_key, next_key in [
            ('Xbox Series X|S Controller', 'A', 'B', 'LB', 'RB'),
            ('DualSense Wireless Controller', '×', '○', 'L1', 'R1'),
            ('Wireless Controller', '×', '○', 'L1', 'R1')]:
        page.evaluate(f"testPad.id={pid!r}")
        page.wait_for_timeout(200)  # readPads 下帧补发 gamepadconnected → 提示随家族换名
        hint = page.locator('.hero-instructions').inner_text()
        assert confirm in hint, (pid, hint)
        assert page.locator('.home-mode-nav [data-home-mode="location"]').get_attribute('data-keys') == prev_key, active()
        assert page.locator('.home-mode-nav [data-home-mode="garage"]').get_attribute('data-keys') == next_key, active()
        pad(0)
        assert page.locator('#nz-picker :focus').count(), active()
        phint = page.locator('#nz-picker-hint').inner_text()
        assert confirm in phint and back in phint, (pid, phint)
        page.locator('[data-home-back]').click(); expect('[data-hero="browse"]')
    page.evaluate("testPad.id='Test standard gamepad'")
    pad(1); expect('[data-hero="browse"]')  # 页根 B 原地踏步
    pad(1); expect('[data-hero="browse"]')
    pad(5); expect('[data-hero="brand"]')  # RB → 车库页
    assert page.locator('.home-current-track').is_visible() and page.locator('.home-current-car').is_visible()
    assert page.locator('#home-stage-name').inner_text() and page.locator('#home-car-name').inner_text()
    pad(9)  # Start：从车库直接出发
    page.wait_for_function("!document.querySelector('#menu').classList.contains('open')", timeout=60000)
    print('Simulated gamepad: previews, location picker, garage and departure passed')
    # 暂停页：焦点落「继续比赛」、提示行随设备换名，B=继续比赛
    page.evaluate('toggleRacePause()')
    page.wait_for_timeout(300)
    expect('[data-action="resume"]')
    phint = page.locator('#pause-hint')
    assert phint.is_visible() and 'B0' in phint.inner_text(), phint.inner_text()
    pad(1)
    page.wait_for_timeout(300)
    assert page.evaluate("document.getElementById('bigmap').classList.contains('hidden')"), 'B did not resume from pause'
    # 完赛页：焦点落「再次挑战」、提示行随设备换名，B=返回主菜单（不是开暂停）
    page.evaluate("game.race.state='finished'")
    page.evaluate("menuShow('finish')")
    page.wait_for_timeout(150)
    expect('#finish-screen [data-action="restart"]')
    fhint = page.locator('#finish-hint')
    assert fhint.is_visible() and 'B0' in fhint.inner_text(), fhint.inner_text()
    pad(1)
    page.wait_for_timeout(300)
    assert page.evaluate("document.getElementById('finish-screen').classList.contains('hidden')"), 'B on finish did not leave results'
    assert page.locator('#home-screen').is_visible(), 'B on finish did not return to menu'
    mobile = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    mobile.goto('http://127.0.0.1:8137/?fast=1&noaudio=1', wait_until='domcontentloaded')
    mobile.wait_for_selector('#boot.hidden', state='attached', timeout=90000)
    # 触屏为主且无手柄：页签键帽与方向提示整体收起（该设备上这些键不存在）
    assert mobile.locator('.home-mode-nav').evaluate('el=>el.classList.contains("no-keys")'), 'touch device should hide key caps'
    assert mobile.locator('.home-mode-nav [data-home-mode="location"]').get_attribute('data-keys') == ''
    assert mobile.locator('.hero-instructions').is_hidden(), 'touch device should hide arrow hints'
    mobile.locator('[data-hero="browse"]').tap()
    assert mobile.locator('[data-home-back]').is_visible()
    mobile.locator('[data-home-back]').tap()
    assert mobile.locator('.home-hero').is_visible()
    mobile.locator('[data-home-mode="garage"]').tap()
    # 展示图两缘的轮播箭头：触屏直接换选中车辆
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
    mobile.locator('[data-home-mode="garage"]').tap()
    assert mobile.locator('.home-current-track').is_visible() and mobile.locator('.home-current-car').is_visible()
    bounds = mobile.locator('#home-start').bounding_box()
    assert bounds and bounds['y'] + bounds['height'] <= 390, bounds
    print('Touch: location picker and departure review passed')
    browser.close()
