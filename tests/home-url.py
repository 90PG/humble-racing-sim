"""Run against a local web build with python3 tests/home-url.py <url>."""
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: (errors.append(str(e)), print(e)))
    page.set_default_timeout(15000)
    def ready():
        page.wait_for_selector("#boot.hidden", state="attached")
        print(page.url)
        assert not errors, errors

    def reload_menu():
        before = page.url
        page.reload()
        ready()
        assert page.url == before, (before, page.url)

    page.goto(sys.argv[1])
    ready()
    page.click('[data-hero="browse"]')
    page.locator('[data-nz-region]:not(.on)').first.click()
    selected = page.locator('[data-nz-region].on').get_attribute("data-nz-region")
    places = page.locator('#nz-destinations [data-nz-place]')
    if places.count():
        places.first.click()
        place = page.locator('#nz-destinations .on').get_attribute('data-nz-place')
    else:
        place = None
    reload_menu()
    if place:
        assert page.locator('#nz-destinations .on').get_attribute('data-nz-place') == place
    assert page.locator('#nz-picker').is_visible()
    assert page.locator('[data-nz-region].on').get_attribute("data-nz-region") == selected
    page.click('.home-mode-nav [data-home-mode="garage"]')
    page.click('[data-hero="edge-next"]')
    name = page.locator('.hero-name').inner_text()
    reload_menu()
    assert page.locator('.hero-name').inner_text() == name
    page.click('[data-hero="brand"]')
    reload_menu()
    page.click('.home-filter-dialog > button')
    page.click('[data-hero="directory"]')
    page.locator('#home-car-browser input[type=search]').fill('BMW')
    page.locator('#home-cars [data-home-custom]').first.click()
    tabbed = page.locator('[data-drive-section="wheels"]').count() > 0
    if tabbed:
        page.click('[data-drive-section="wheels"]')
        reload_menu()
        assert page.locator('[data-drive-pane="wheels"]').is_visible()
        page.go_back()
        page.wait_for_selector('[data-drive-pane="style"]')
    else:
        reload_menu()
        assert page.locator('#car-detail').is_visible()
    page.go_back()
    page.wait_for_selector('#home-cars')
    assert page.locator('#home-car-browser input[type=search]').input_value() == 'BMW'
    page.go_forward()
    page.wait_for_selector('#car-detail')
    if tabbed:
        page.wait_for_selector('[data-drive-pane="style"]')
        assert not errors, errors
        page.click('[data-drive-section="paint"]')
    page.locator('[data-dpart-tab]').last.click()
    part = page.locator('[data-dpart-tab].on').get_attribute('data-dpart-tab')
    reload_menu()
    assert page.locator('[data-dpart-tab].on').get_attribute('data-dpart-tab') == part
    page.click('#car-back')
    page.click('.home-mode-nav [data-home-mode="setup"]')
    reload_menu()
    assert page.locator('#home-start').is_visible()
    browser.close()
