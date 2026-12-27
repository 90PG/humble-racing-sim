"""Capture the NZ game scene with streamed roads, terrain and neighbouring blocks.
Run after node build.js --wellington-hd-web /tmp/wharf-game.
"""
import argparse
import base64
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import runpy
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
Server = runpy.run_path(str(ROOT / 'tests/nz-streets-web.py'))['Server']
# Eye and target in Wellington city coordinates, heights above sea level.
VIEWS = {
    'market-east': [369,4,445,299,20,439],
    'market-quay': [255,4,477,296,20,434],
    'market-arts': [231,4,367,269,10,397],
    'market-johns': [241,4,370,271,10,353],
    'market-terrace': [262,4,304,271,8,342],
    'market-aerial': [288,156,398,288,0,397],
    'cable55': [401,4,461,387,7,455],
    'cable-lightplan': [393,4,449,386,15,494],
    'cable-bp': [321,4,516,368,8,506],
    'cable-hotel': [351,4,559,377,10,533],
    'takina-wakefield': [396,4,581,405,10,565],
    'takina-cable': [443,4,477,437,14,508],
    'takina-wide': [371,4,574,420,13,566],
    'reading-wakefield': [389,4,571,365,11,630],
    'reading-courtenay': [313,4,716,323,10,696],
    'reading-roof': [360,164,645,360,0,644],
    'tepapa-qt-cable': [525,4,531,553,10,564],
    'tepapa-qt-hotel': [573,4,547,570,10,566],
    'tepapa-qt-tory': [508,4,580,517,16,597],
    'tepapa-qt-wake': [488,4,618,536,16,604],
    'tepapa-qt-roof': [544,125,591,544,0,590],
    'tepapa-tory': [539,4,531,500,22,554],
    'tepapa-tory-side': [533,4,553,505,17,562],
    'tepapa-tory-west': [501,4,623,482,19,584],
    'tepapa-tory-north': [509,4,525,497,16,562],
    'tepapa-takina': [502,4,520,444,14,527],
    'tepapa-barton': [469,5,500,489,17,549],
    'tepapa-wakefield': [515,4,626,477,17,582],
    'tepapa-block': [458,146,557,458,0,556],
    'tepapa-parking': [624,4,461,600,4,484],
    'tepapa-lot': [626,115,538,587,2,485],
    'tepapa-entry': [397,5,442,449,13,427],
    'tepapa-bank': [612,5,423,553,13,411],
    'tepapa-east': [619,6,467,548,14,427],
    'tepapa-cable': [476,4.3,514,490,14,470],
    'tepapa-roof': [496,220,409.1,496,0,409],
    'circa-front': [411,6,416,386,7,419],
    'circa-rear': [340,5,405,364,7,408],
    'circa-corner': [346,4,434,369,6,422],
    'circa-roof': [373,76,415,372,1,414],
    'civic': [248,139,362,121,0,248],
    'road': [201,3.6,297,195,6,249],
    'shed': [339,4,435,322,9,393],
    'wharf': [432,106,415,304,0,336],
    'all': [323,271,467,192,0,316],
}
CAPTURE = """view=>{
  const {camera,renderer,scene}=game,anchor=scene.getObjectByName('Shed 22');
  const point=(x,y,z)=>new T.Vector3(x-323,0,z-386)
    .applyAxisAngle(new T.Vector3(0,1,0),anchor.rotation.y)
    .add(new T.Vector3(anchor.position.x,y,anchor.position.z));
  camera.position.copy(point(...view));
  camera.lookAt(point(...view.slice(3)));
  camera.fov=59;
  camera.updateProjectionMatrix();
  game.post.render();
  return renderer.domElement.toDataURL().split(',')[1];
}"""


def capture(site, out, museum=False):
    out.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Server, directory=site)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
        try:
            page = browser.new_page(viewport=dict(width=1024, height=640))
            page.set_default_timeout(180000)
            position = '-41.2912,174.7819' if museum else '-41.289276,174.778732'
            page.goto(f'http://127.0.0.1:{server.server_port}/?stage=nz-wellington&drive=manual'
                      f'&autostart=1&fast=1&weather=dry&q=high&at={position}'
                      '&imagery=0&light=day', wait_until='domcontentloaded')
            page.wait_for_function("window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden')")
            # Give the standard tile loader a longer budget between software-rendered frames.
            page.wait_for_function("""()=>{
              stream.deadline=performance.now()+350;
              while(stream.jobs.length&&performance.now()<stream.deadline)streamRunJobs(stream,false);
              return !stream.jobs.length;
            }""")
            page.evaluate('()=>game.race.pause()')
            for name, view in VIEWS.items():
                if name.startswith('tepapa-') != museum:
                    continue
                data = page.evaluate(CAPTURE, view)
                (out / f'game-{name}.png').write_bytes(base64.b64decode(data))
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--site', type=Path, default=Path('/tmp/wharf-game'))
    parser.add_argument('--out', type=Path, default=ROOT / 'reference/wellington')
    parser.add_argument('--museum', action='store_true')
    args = parser.parse_args()
    capture(args.site, args.out, args.museum)
