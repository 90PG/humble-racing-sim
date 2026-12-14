"""Run with Python Playwright, Pillow and a locally installed Chrome."""
import argparse
import json
import math
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--html", type=Path, default=Path(".map-cache/browser-smoke.html"))
parser.add_argument("--out", type=Path)
parser.add_argument("--profile", type=int, default=0)
parser.add_argument("--fallback", action="store_true")
parser.add_argument("--only", choices=["roam", "race", "menu", "stream", "garage", "ghost"])
parser.add_argument("--device", choices=["desktop", "mobile"])
opt = parser.parse_args()
if opt.out:
    opt.out.mkdir(parents=True, exist_ok=True)


def open_game(browser, stage, mobile=False, fast=True, manual=False):
    viewport = dict(width=844, height=390) if mobile else dict(width=1366, height=800)
    page = browser.new_page(viewport=viewport, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.set_default_timeout(30000)
    extra = "&worker=0" if opt.fallback else ""
    if manual:
        extra += "&drive=manual"
    page.goto(opt.html.resolve().as_uri() + f"?stage={stage}&fps=0{extra}" + ("&fast=1" if fast else ""),
              wait_until="domcontentloaded")
    page.wait_for_function("!!window.__RALLY || !!document.querySelector('#fatal:not(.hidden)')")
    assert page.evaluate("!!window.__RALLY"), page.inner_text("body")[:350]
    page.wait_for_selector("#home-start")
    page.wait_for_selector("#boot.hidden", state="attached")
    return page, errors


def shot(page, name):
    image = Image.open(BytesIO(page.screenshot())).convert("RGB")
    w, h = image.size
    area = image.crop((int(w*.2), int(h*.2), int(w*.8), int(h*.72)))
    assert max(ImageStat.Stat(area).stddev) > 8, f"empty scene {name}"
    if opt.out:
        image.thumbnail((720, 440))
        image.save(opt.out / (name + ".png"))
    return area


def start(page):
    page.evaluate("""() => {
        const s=window.__RALLY.settings;
        s.raceOpp=3;s.raceLaps=1;
        window.perf=[];window.gaps=[];window.mark0=performance.now();
        let last=mark0;
        const frame=()=>{
            const now=performance.now();
            gaps.push(now-last);
            last=now;
            if(__RALLY.race.state==='title')requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
        new PerformanceObserver(list=>{
          for(const t of list.getEntries())if(t.startTime+t.duration>=mark0)perf.push(t.duration)
        }).observe({type:'longtask'});
        document.getElementById('home-start').click();
    }""")
    page.wait_for_function("['racing','countdown'].includes(__RALLY.race.state)")
    elapsed = page.evaluate("performance.now()-mark0")
    page.wait_for_function("__RALLY.race.state==='racing'&&__RALLY.race.time>.3")
    print(json.dumps({"elapsed":round(elapsed), **page.evaluate("""() => ({
        longest:Math.max(0,...perf), maxFrameGap:Math.round(Math.max(0,...gaps)), workers:__RALLY.calibration, opponents:__RALLY.race.rivals?.list.length
    })""")}),flush=True)


def race(browser, mobile):
    page, errors = open_game(browser, "goldenport", mobile)
    tag = "mobile" if mobile else "desktop"
    start(page)
    if opt.fallback:
        assert page.evaluate("__RALLY.calibration.completed===0 && __RALLY.calibration.cache>=8")
        assert page.evaluate("window.gaps.length>5"),"no frames rendered during local calibration"
    else:
        assert page.evaluate("__RALLY.calibration.completed>=4 && !__RALLY.calibration.failed")
    page.wait_for_function("__RALLY.race.time>2.6")
    page.keyboard.press("Escape")
    selector = "#pause-screen [data-replay]"
    page.wait_for_selector(selector)
    check_paused(page)
    shot(page, tag+"-pause")
    physical = """JSON.stringify([__RALLY.race.time,__RALLY.race.lap,__RALLY.race.splits,
        ...[__RALLY.car,...__RALLY.race.rivals.list.map(r=>r.car)].map(c=>[c.position,c.rb.p,c.rb.q,c.rb.w,c.rb.v])])"""
    before = page.evaluate(physical)
    page.click(selector)
    page.wait_for_selector("#replay-bar")
    page.select_option("#replay-rate", ".5")
    page.click("#replay-toggle")
    poses = []
    for i in [0,.75,0]:
        page.eval_on_selector("#replay-range","(e,f)=>{e.value=(+e.max)*f; e.dispatchEvent(new Event('input'))}",i)
        page.wait_for_timeout(180)
        poses.append(page.evaluate("__RALLY.car.root.position.toArray()"))
    assert poses[0] == poses[2] and poses[0] != poses[1], poses
    start_frame = shot(page, tag+"-replay")
    page.click("#replay-rewind")
    page.wait_for_function("Number(document.querySelector('#replay-range').value)>.4")
    end_frame = shot(page, tag+"-moving")
    assert sum(ImageStat.Stat(ImageChops.difference(start_frame,end_frame)).mean)>1
    page.click("#replay-close")
    assert page.evaluate(physical)==before
    check_paused(page)
    page.click('#pause-screen [data-action="resume"]')
    page.wait_for_function("__RALLY.race.time>3.1")
    page.wait_for_function("__RALLY.race.state==='finished'",timeout=240000)
    page.wait_for_selector("#finish-screen [data-replay]")
    shot(page,tag+"-finish")
    page.click("#finish-screen [data-replay]")
    page.wait_for_selector("#replay-bar")
    page.keyboard.press("Escape")
    assert page.is_visible("#finish-screen")
    assert not errors and not page.evaluate("window.__frameErrs"), (errors,page.evaluate("window.__frameErrs"))
    print(tag,"replay OK",page.evaluate("__RALLY.replayBytes"),flush=True)
    page.close()


def check_paused(page, previous="racing"):
    page.wait_for_selector("#pause-screen")
    page.wait_for_selector("#bigmap-cv")
    assert page.evaluate("__RALLY.race.state==='paused' && document.body.classList.contains('paused')")
    assert page.evaluate("__RALLY.race.prevState")==previous
    assert not page.is_visible("#touch.on")
    cv = page.locator("#bigmap-cv").bounding_box()
    menu = page.locator("#pause-screen").bounding_box()
    assert cv["width"] >= 175 and abs(cv["width"]-cv["height"]) < 1, cv
    assert cv["x"] >= menu["x"]+menu["width"] and cv["y"]+cv["height"]<=page.viewport_size["height"], cv
    assert page.evaluate("""() => {
        const ctx=document.querySelector('#bigmap-cv').getContext('2d');
        const pixels=ctx.getImageData(0,0,760,760).data;
        let bright=0;
        for(let i=0;i<pixels.length;i+=4)if(pixels[i]>130)bright++;
        return bright>100;
    }""")
    snapshot="""JSON.stringify([__RALLY.race.time,__RALLY.race.countdown,__RALLY.car.position,
        __RALLY.race.rivals?.list.map(r=>r.car.position)])"""
    before=page.evaluate(snapshot)
    frame=page.evaluate("__RALLY.renderer.info.render.frame")
    page.wait_for_timeout(160)
    assert page.evaluate(snapshot)==before
    assert page.evaluate("__RALLY.renderer.info.render.frame")==frame


def resume(page, selector='#pause-screen [data-action="resume"]'):
    if selector.startswith("#"):
        page.click(selector)
    else:
        page.keyboard.press(selector)
    page.wait_for_selector("#bigmap",state="hidden")
    assert page.evaluate("!document.body.classList.contains('paused') && !document.activeElement.closest('#bigmap')")


def check_teleported(page):
    page.wait_for_selector("#pause-screen", state="hidden")
    assert page.evaluate("""__RALLY.race.state==='racing' && !document.body.classList.contains('paused')
        && !document.activeElement.closest('#bigmap')""")


def check_errors(page, errors):
    assert not errors and not page.evaluate("window.__frameErrs"), (errors,page.evaluate("window.__frameErrs"))


def menu(browser, mobile):
    page, errors=open_game(browser,"goldenport",mobile,False)
    page.keyboard.press("Tab")
    assert not page.is_visible("#bigmap")
    page.click("#home-start")
    page.wait_for_function("__RALLY.race.state==='countdown'")
    page.keyboard.press("Tab")
    check_paused(page,"countdown")
    page.evaluate("""()=>{
        const ctx=document.querySelector('#bigmap-cv').getContext('2d');
        const clear=ctx.clearRect;
        window.mapDraws=0;
        ctx.clearRect=function(...args){window.mapDraws++;return clear.apply(this,args)};
    }""")
    page.wait_for_timeout(280)
    assert page.evaluate("window.mapDraws")==0
    page.click("#bigmap-plus")
    page.wait_for_function("window.mapDraws>0")
    resume(page,"Escape")
    page.wait_for_function("__RALLY.race.state==='racing'")
    page.keyboard.press("p")
    check_paused(page)
    page.click('#pause-screen [data-action="home"]')
    page.wait_for_selector("#home-start")
    assert not page.is_visible("#bigmap")
    check_errors(page,errors)
    page.close()


def check_hud(page):
    overlaps=page.evaluate("""() => {
        const items=[...document.querySelectorAll('.stage,.mapbox,.t-reset,.t-cam,.t-steer,.speedo,.tyrebox,.col-right,.toolbar')];
        const bad=[];
        for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
            const a=items[i].getBoundingClientRect(),b=items[j].getBoundingClientRect();
            if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&
               Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)bad.push([items[i].className,items[j].className]);
        }
        return bad;
    }""")
    assert not overlaps,overlaps


def roam(browser, mobile):
    page,errors = open_game(browser,"wellington",mobile)
    page.click("#home-start")
    page.wait_for_selector("#stage-coord")
    tag="mobile" if mobile else "desktop"
    page.wait_for_timeout(350)
    shot(page,tag+"-roam")
    check_hud(page)
    page.click("#stage-coord")
    check_paused(page)
    assert page.evaluate("document.activeElement.id")== "bigmap-coord"
    origin=page.input_value("#bigmap-coord")
    position="() => [__RALLY.car.position.x,__RALLY.car.position.z]"
    start_xz=page.evaluate(position)
    page.fill("#bigmap-coord","x 99999999 z 99999999")
    page.press("#bigmap-coord","Enter")
    assert page.inner_text("#bigmap-status") and not page.is_visible("#bigmap-tp")
    page.press("#bigmap-coord","Escape")
    check_paused(page)
    dest="-41.290, 174.776"
    for value,button in [(dest,"nav"),(dest,"yes"),(origin,"yes")]:
        page.fill("#bigmap-coord", value)
        page.press("#bigmap-coord","Enter")
        page.wait_for_selector("#bigmap-tp")
        shot(page,tag+"-confirm")
        page.click("#bigmap-tp-"+button)
        page.wait_for_selector("#bigmap-tp",state="hidden")
        if button=="yes":
            check_teleported(page)
        if button=="nav":
            check_paused(page)
            assert page.is_visible("#bigmap-nav-cancel"),page.inner_text("#bigmap-status")
            assert page.evaluate(position)==start_xz
            shot(page,tag+"-nav")
            page.click("#bigmap-nav-cancel")
            assert not page.is_visible("#bigmap-nav-cancel")
        elif value==dest:
            assert math.dist(page.evaluate(position),[3,395]) < 30, page.evaluate(position)
            page.click("#stage-coord")
        else:
            assert math.dist(page.evaluate(position),start_xz) < 20, (start_xz,page.evaluate(position))
    for entry,exit_by in [("#map","p"),("#overview","Tab"),("#hud-pause","#hud-pause"),("Tab","Escape"),("Escape","Tab"),("p","p")]:
        if entry.startswith("#"):
            page.click(entry,timeout=4500)
        else:
            page.keyboard.press(entry)
        check_paused(page)
        assert not page.is_visible("#bigmap-tp")
        assert not page.input_value("#bigmap-coord")
        resume(page,exit_by)
    if mobile:
        for width,height in [(667,375),(568,320)]:
            page.set_viewport_size(dict(width=width,height=height))
            page.wait_for_timeout(250)
            shot(page,f"{tag}-{width}-drive")
            check_hud(page)
            page.tap("#stage-coord")
            check_paused(page)
            page.tap("#bigmap-go")
            page.wait_for_selector("#bigmap-tp")
            shot(page,f"{tag}-{width}-confirm")
            page.tap("#bigmap-tp-no")
            page.tap("#bigmap-plus")
            page.tap("#bigmap-minus")
            page.tap("#bigmap-home")
            shot(page,f"{tag}-{width}")
            for mode in ["auto","manual"]:
                page.tap("#hud-drive")
                page.wait_for_function("(mode)=>__RALLY.settings.drive===mode",arg=mode)
                check_paused(page)
                assert page.evaluate("!document.querySelector('#touch').classList.contains('on')")
            resume(page)
            page.wait_for_selector("#touch.on")
    check_errors(page,errors)
    print(tag,"roam OK",flush=True)
    page.close()


def ghost(browser, mobile):
    page,errors=open_game(browser,"goldenport",mobile,manual=True)
    page.click("#home-start")
    page.wait_for_function("__RALLY.race.state==='racing'")
    # A synthetic completed lap isolates storage and playback from the driving AI.
    page.evaluate("""()=>{
        const {race,car}=__RALLY;
        const {x,y,z}=car.position;
        race.time=82;
        race.lapStart=2;
        race.outLap=false;
        race.rec=[[2,x,y,z,0],[3,x+1,y,z,0],[4,x+2,y,z,0]];
        race.splits=[30,60];
        race.completeCircuitLap(true);
        race.pause();
    }""")
    assert page.evaluate("__RALLY.ghostTraj?.length===3 && !!__RALLY.ghost")
    check_errors(page,errors)
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("!!window.__RALLY")
    assert page.evaluate("!!__RALLY.ghost")
    assert page.evaluate("__RALLY.ghostTraj.map(row=>row[0])")==[0,1,2]
    check_errors(page,errors)
    page.evaluate("""()=>{
        const name=Object.keys(localStorage).find(k=>k.includes('.traj.goldenport.'));
        if(!name)throw Error('missing trajectory');
        localStorage.setItem(name,'[null,null,null]');
    }""")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("!!window.__RALLY")
    assert page.evaluate("__RALLY.ghostTraj===null && !__RALLY.ghost")
    check_errors(page,errors)
    print("ghost reload and corrupt trajectory handling OK",flush=True)
    page.close()


def garage(browser, mobile):
    # Use a fresh browser context, so this never touches the player's real save.
    page,errors=open_game(browser,"manfeild",mobile)
    key="feichi3.rally.settings.v1"
    def read_save():
        return page.evaluate("key=>JSON.parse(localStorage.getItem(key))",key)
    def reload_game():
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("!!window.__RALLY")
        page.wait_for_selector("#boot.hidden",state="attached")
    page.evaluate("""key=>{
        const s=JSON.parse(localStorage.getItem(key));
        s.car='e90';
        s.setup.e90.tire=1;
        s.upgrades.na8.p=2;
        localStorage.setItem(key,JSON.stringify(s));
    }""",key)
    for _ in range(2):
        reload_game()
        saved=read_save()
        assert saved["car"]=="e90" and saved["setup"]["e90"]["tire"]==1
        assert saved["upgrades"]["na8"]["p"]==2
        assert saved["tireOemV2"] and saved["stageV2"]
    page.click('[data-home-tab="school"]')
    page.click('#home-lessons-list [data-lesson="launch"]')
    page.wait_for_function("__RALLY.settings.car==='na8'&&__RALLY.settings.upgrades.na8.p===0")
    # A forced change to manual driving on entry saves settings during the lesson.
    saved=read_save()
    assert saved["car"]=="e90" and saved["upgrades"]["na8"]["p"]==2
    page.keyboard.press("Escape")
    page.click('#pause-screen [data-action="home"]')
    page.wait_for_selector("#home-screen")
    assert page.evaluate("__RALLY.settings.car==='e90'&&__RALLY.settings.upgrades.na8.p===2")
    check_errors(page,errors)
    print("garage and lesson restore OK",flush=True)
    page.close()


def stream(browser, mobile):
    if mobile:
        return
    page,errors=open_game(browser,"wellington")
    page.click("#home-start")
    page.wait_for_selector("#stage-coord")
    page.evaluate("__RALLY.settings.autoGas=false")
    page.click("#hud-pause")
    check_paused(page)
    path=page.evaluate("""() => {
        const {car,track}=__RALLY;
        const targets=[car.position.clone()];
        for(let i=0;i<track.count&&targets.length<4;i+=10){
            const p=track.samples[i].p;
            if(!track.samples[i].gap&&targets.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>2700))targets.push(p);
        }
        return targets.map(p=>'x '+p.x.toFixed(2)+' z '+p.z.toFixed(2));
    }""")
    assert len(path)==4,path
    page.evaluate("""() => {
        const s=__RALLY.stream;
        window.previousSets=[s.wantChunks,s.keepChunks,s.wantTiles,s.jobs];
    }""")
    def settle():
        page.wait_for_function("""() => {
            const s=__RALLY.stream,p=__RALLY.car.position;
            return Math.hypot(p.x-s.pcx,p.z-s.pcz)<1&&!s.jobs.length&&!s.sweeping;
        }""",timeout=60000)
        check_errors(page,errors)
        return page.evaluate("""() => {
            const s=__RALLY.stream,m=__RALLY.renderer.info.memory;
            for(const key of s.wantTiles)if(!s.tiles.get(key)?.h)throw Error('missing tile');
            for(const k of s.wantChunks)if(!s.chunks.get(k)?.done||s.chunks.get(k).it)throw Error('unfinished road');
            if([...s.chunks.keys()].some(k=>!s.keepChunks.has(k)))throw Error('stale road');
            return [s.tiles.size,s.chunks.size,m.geometries,m.textures];
        }""")
    values=[]
    for loop in range(3):
        for val in path[1:]+path[:1]:
            page.fill("#bigmap-coord",val)
            page.press("#bigmap-coord","Enter")
            page.click("#bigmap-tp-yes")
            check_teleported(page)
            settle()
            page.click("#hud-pause")
        values.append(settle())
    assert page.evaluate("""() => {
        const s=__RALLY.stream;
        return [s.wantChunks,s.keepChunks,s.wantTiles,s.jobs].every((v,i)=>v===previousSets[i]);
    }""")
    print('stream round trips',values,flush=True)
    for i in range(4):
        assert values[-1][i]<=values[0][i]*1.08+4,values
    reloads=[]
    for _ in range(3):
        page.click('#toolbar [data-action="regen-stage"]')
        page.wait_for_selector("#bigmap",state="hidden")
        page.wait_for_timeout(500)
        page.click("#hud-pause")
        settle()
        resume(page)
        page.wait_for_timeout(500)
        reloads.append(settle())
        page.click("#hud-pause")
    print('stage reloads',reloads,flush=True)
    for i in range(4):
        assert reloads[-1][i]<=reloads[0][i]*1.08+4,reloads
    check_errors(page,errors)
    page.close()


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=["--enable-unsafe-swiftshader"])
    if opt.profile:
        for _ in range(opt.profile):
            p,errs=open_game(browser,"goldenport")
            start(p)
            assert not errs
            p.close()
    else:
        for small in [False,True]:
            if opt.device and small != (opt.device=="mobile"):
                continue
            for test in [garage,ghost,roam,menu,race,stream]:
                if not opt.only or opt.only==test.__name__:
                    test(browser,small)
    browser.close()
