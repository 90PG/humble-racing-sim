"""Run the game renderer in a disposable browser to inspect both wraps."""
from pathlib import Path
from tempfile import TemporaryDirectory
import base64
import json
import subprocess
import sys
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
DEST = Path(sys.argv[1])
DEST.mkdir(parents=True, exist_ok=True)
with TemporaryDirectory() as d, sync_playwright() as pw:
    tmp = Path(d)
    subprocess.run([ROOT/'node_modules/.bin/esbuild', HERE/'checks.mjs',
                    '--bundle', '--format=esm', '--outfile='+str(tmp/'checks.js')], check=True)
    pagefile = tmp/'index.html'
    pagefile.write_text(
        '<!doctype html><meta charset="utf-8"><body>'
        f'<script src="{(ROOT/"src/vendor/three.js").as_uri()}"></script>'
        f'<script>window.referenceRoot={json.dumps(HERE.parent.as_uri())}</script>'
        '<script src="checks.js" type="module"></script></body>')
    browser = pw.chromium.launch(channel='chrome',args=[
        '--enable-unsafe-swiftshader','--allow-file-access-from-files'])
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto(pagefile.as_uri())
    if errors:
        raise RuntimeError(errors)
    for name in sys.argv[2:] or ['liveries','overlay','comparison','details']:
        data = page.evaluate('name => window.check787(name)',name)
        if errors:
            raise RuntimeError(errors)
        (DEST/('model-'+name+'.png')).write_bytes(base64.b64decode(data))
    browser.close()
