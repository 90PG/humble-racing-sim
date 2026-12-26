"""Shared component examples. Run from any working directory with Playwright and Chrome."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((root / "reference/菜单控件样例.html").as_uri())
    page.set_default_timeout(4000)
    for width, height in [(1280, 720), (667, 375), (390, 844), (320, 568)]:
        page.set_viewport_size({"width": width, "height": height})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert page.locator("section").count() == 2
        for section in page.locator("section").all():
            assert section.evaluate("el=>el.scrollWidth<=el.clientWidth")
            assert section.locator(".btn.primary").bounding_box()["height"] >= 44
            assert section.locator(".seg button[aria-pressed=true]").count() == 1
    page.set_viewport_size({"width": 1100, "height": 760})
    for section in page.locator("section").all():
        speed = section.locator("select")
        section.locator('[data-choice-step="1"]').click()
        assert speed.input_value() == "2×"
        section.locator('[data-choice-step="1"]').click()
        assert speed.input_value() == "0.5×"
        section.locator('[data-choice-step="-1"]').click()
        assert speed.input_value() == "2×"
        section.locator(".actions button").first.click()
        assert speed.input_value() == "1×"
        plus = section.locator('[data-dir="1"]')
        value = section.locator(".stepper output")
        plus.click()
        assert value.inner_text() == "63%"
        plus.press("ArrowLeft")
        assert value.inner_text() == "62%"
        plus.press("Enter")
        assert value.inner_text() == "63%"
        plus.hover()
        page.mouse.down()
        page.wait_for_timeout(720)
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        held = value.inner_text()
        page.wait_for_timeout(250)
        page.mouse.up()
        assert 65 <= int(held[:-1]) < 70 and value.inner_text() == held
        section.locator(".seg button").first.click()
        assert section.locator(".seg button").first.get_attribute("aria-pressed") == "true"
        section.locator('[role="switch"]').click()
        assert not section.locator('[role="switch"]').is_checked()
        section.locator("input[type=range]").press("ArrowRight")
        assert section.locator(".menu-option output").inner_text() == "80%"
        section.locator(".actions button").first.click()
        assert section.locator('[role="switch"]').is_checked() and value.inner_text() == "62%"
        for _ in range(8):
            plus.press("ArrowRight")
        assert plus.is_disabled() and value.inner_text() == "70%"
        assert section.locator('[data-dir="-1"]').evaluate("el=>el===document.activeElement")
        section.locator(".actions button").first.click()
    assert not errors, errors
    print("Menu examples, sizing, input, repeat, cancellation and bounds OK")
