"""Run with python3 tests/garage-share.py http://127.0.0.1:8137/"""
import json
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":1280,"height":720})
    errors = []
    page.on("pageerror", lambda e: (errors.append(str(e)), print(e)))
    page.set_default_timeout(30000)
    page.goto(sys.argv[1]+"#/garage?edit=e90&section=setup")
    page.wait_for_selector("#boot.hidden", state="attached")
    page.click("#garage-share-open")
    page.wait_for_selector("#gs-code canvas")
    for ext in ["json","png"]:
        with page.expect_download() as download:
            page.click("#gs-"+ext)
        download.value.save_as(Path(tmp)/("original."+ext))
    record = json.loads((Path(tmp)/"original.json").read_text())
    assert record["car"]=="e90"
    page.click("#gs-receive")
    def read():
        return page.evaluate("() => window.__RALLY.settings.setup.e90.psi")
    original = read()
    record["setup"]["psi"]=28
    record["paint"]["paint"]="#12ab34"
    record["upgrades"]["p"]=2
    record["appearance"]["wing"]="gt"
    record["setup"]["future"]=11
    page.fill("#gs-input",json.dumps(record))
    page.click("#gs-preview")
    print(page.inner_text("#gs-status"),page.inner_text("#gs-diff"))
    assert "future" in page.inner_text("#gs-diff")
    assert read()==original
    page.click("#gs-apply")
    assert read()==28
    page.click("#gs-undo")
    assert read()==original
    page.fill("#gs-input",json.dumps(record))
    page.click("#gs-preview")
    page.click("#gs-apply")
    page.reload()
    page.wait_for_selector("#boot.hidden", state="attached")
    assert read()==28
    page.click("#garage-share-open")
    page.click("#gs-receive")
    page.set_input_files("#gs-file",Path(tmp)/"original.json")
    page.wait_for_selector("#gs-apply",timeout=6000)
    assert read()==28
    page.fill("#gs-input","{}")
    assert page.locator("#gs-apply").is_hidden()
    page.set_input_files("#gs-file",Path(tmp)/"original.png")
    page.wait_for_selector("#gs-apply",timeout=6000)
    page.click("#gs-apply")
    assert read()==original
    page.click("#gs-close")
    assert not errors, errors
    browser.close()
