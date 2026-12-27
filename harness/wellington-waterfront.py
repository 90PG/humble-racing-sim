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
    'queens-bnz-north': [212,5,-605,169,30,-570,69],
    'queens-bnz': [201,5,-487,187,29,-532,72],
    'queens-bnz-side': [226,5,-545,192,25,-547,83],
    'queens-rydges': [142,5,-584,194,27,-638],
    'queens-waterloo': [218,5,-535,243,16,-638],
    'queens-deloitte': [197,5,-480,139,23,-413],
    'queens-bluebridge': [394,9,-752,422,5,-724],
    'queens-cityside': [265,250,-620,265,0,-621],
    'queens-shed21-north': [337,5,-726,347,9,-693],
    'queens-shed21-street': [320,5,-690,319,9,-650],
    'queens-eastbourne-pier': [311,28,-483,277,0,-505],
    'queens-eastbourne': [255,4,-515,276,5,-522],
    'queens-pwc': [221,4.3,-514,251,12,-535],
    'queens-pwc-road': [216,4.3,-510,252,12,-544],
    'queens-pwc-portico': [249,4.2,-516,258,10,-541],
    'queens-bell': [252,10,-431,214,10,-459],
    'queens-deck': [239,4,-427,240,5,-447],
    'queens-kumu': [317,119,-369,244,0,-464],
    'queens-pier': [310,7,-428,233,5,-414],
    'queens-meridian': [278,8,-353,229,9,-382],
    'queens-canopy': [250,5,-413,239,5,-445],
    'queens-gantry': [302,6,-520,275,10,-563],
    'queens-shed21': [351,6,-606,331,8,-658],
    'queens-link': [253,6,-346,235,5,-321],
    'queens-north': [225,205,-307,225,0,-308],
    'queens-fox': [235,5,-339,219,5,-329],
    'queens-lane': [176,5,-335,160,5,-329],
    'queens-13': [196,5,-386,186,6,-395],
    'queens-kong': [204,5,-408,216,9,-382],
    'queens-post': [123,6,-175,144,9,-211],
    'queens-bond-road': [149,4.2,-85,155,8,-124],
    'queens-bond-end': [159,5,-88,164,8,-113],
    'queens-bond-west': [129,5,-125,154,7,-137],
    'queens-museum': [112,5,-181,159,8,-143],
    'queens-outer': [235,5,-337,291,7,-293],
    'market-jervois': [181,53,290,279,4,372],
    'queens-harbour': [271,7,-266,251,5,-234],
    'queens-terrace': [268,5,-246,274,5,-219],
    'queens-court': [222,6,-192,208,7,-163],
    'queens-all': [231,220,-154,231,0,-155],
    'queens-sails': [242,6,-192,198,7,-184],
    'queens-arena': [232,6,-26,220,11,-63],
    'queens-crab': [252,5,-198,241,5,-222],
    'queens-dock': [267,5,-186,273,6,-219],
    'queens-six': [235,5,-192,245,6,-174],
    'frank-wharf': [271,4,129,257,5,94],
    'frank-wall': [261,4,39,237,4,33],
    'frank-bridge': [318,55,176,298,1,173],
    'frank-park': [229,261,83,229,0,82],
    'frank-lagoon': [290,5,194,305,8,174],
    'frank-bowl': [214,12,63,237,3,33],
    'frank-play': [232,7,-9,206,6,-8],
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
  camera.fov=view[6] ?? 59;
  camera.updateProjectionMatrix();
  game.post.render();
  return renderer.domElement.toDataURL().split(',')[1];
}"""


def capture(site, out, museum=False, queens=False):
    out.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Server, directory=site)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
        try:
            page = browser.new_page(viewport=dict(width=1024, height=640))
            page.set_default_timeout(180000)
            position = '-41.2912,174.7819' if museum else '-41.289276,174.778732'
            if queens:
                position = '-41.283599,174.778696'
            page.goto(f'http://127.0.0.1:{server.server_port}/?stage=nz-wellington&drive=manual'
                      f'&autostart=1&fast=1&weather=dry&q=high&at={position}'
                      f'&imagery={int(queens)}&light=day', wait_until='domcontentloaded')
            page.wait_for_function("window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden')")
            # Give the standard tile loader a longer budget between software-rendered frames.
            page.wait_for_function("""()=>{
              stream.deadline=performance.now()+350;
              while(stream.jobs.length&&performance.now()<stream.deadline)streamRunJobs(stream,false);
              return !stream.jobs.length;
            }""")
            page.evaluate('()=>game.race.pause()')
            for name, view in VIEWS.items():
                if queens and not name.startswith('queens-'):
                    continue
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
    parser.add_argument('--queens', action='store_true')
    args = parser.parse_args()
    capture(args.site, args.out, args.museum, args.queens)
