"""Usage: python3 tests/web-maps.py <web directory> <HD web directory>."""
import argparse
import json
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_teleported(page):
    page.wait_for_function("""__RALLY.race.state==='racing' &&
        !document.body.classList.contains('paused') && !document.activeElement.closest('#bigmap')""")
    assert not page.is_visible("#pause-screen")
    assert not page.is_visible("#bigmap-cv")


def check_bridges(page, stage):
    tokyo=stage=="japan-tokyo"
    page.fill("#bigmap-coord","35.687485, 139.769492" if tokyo else "x -182948 z 199237")
    page.press("#bigmap-coord","Enter")
    page.click("#bigmap-tp-yes")
    check_teleported(page)
    if tokyo:
        assert page.evaluate("__RALLY.car.position.y>20")
        page.click("#stage-coord")
        page.fill("#bigmap-coord","35.687485°, 139.769492° · 海拔 4.7m x 205184 · z 88047")
        page.press("#bigmap-coord","Enter")
        assert "海拔 4.7m" in page.inner_text("#bigmap-target")
        page.click("#bigmap-tp-yes")
        check_teleported(page)
        assert page.evaluate("Math.abs(__RALLY.car.position.y-5.445)<.2")
    page.wait_for_function("!__RALLY.japan.building&&!__RALLY.stream.jobs.length")
    report=page.evaluate("""tokyo=>{
        const track=__RALLY.track, P=track.positions;
        const roads=new Map(track.roads.map(r=>[r.id,r]));
        let joins=0, maxGap=0, far=0, maxContact=0, maxGrade=0, worstJoin=null;
        for(const [i,g] of track.junctionBySample){
            if(g[0]!==i)continue;
            // Split carriageways may be shifted laterally to separate lanes.
            if(g.some(j=>Math.hypot(P[4*i]-P[4*j],P[4*i+2]-P[4*j+2])>40))far++;
            if(!g.some(j=>track.roads[track.samples[j].road].structure===1))continue;
            joins++;
            const ys=g.map(j=>P[4*j+1]);
            const gap=Math.max(...ys)-Math.min(...ys);
            if(gap>maxGap){
                maxGap=gap;
                worstJoin={ways:g.map(j=>track.roads[track.samples[j].road].id),ys,x:P[4*i],z:P[4*i+2]};
            }
        }
        // Known centerline intersections, independent from the grade fitter.
        const crossings=tokyo?[
            [403883769,59965940,189684.087,72039.478],
            [28160244,868246649,190998.569,81463.243],
            [41971672,227384374,191315.351,94910.009]
        ]:[
            [557850418,123726395,-192585.465,179225.526],
            [780468756,780468754,-198145.972,184874.771],
            [188436479,531685666,-195364.219,186530.312]
        ];
        function pavement(id,x,z){
            const r=roads.get(id);
            for(let i=r._start;i<r._end;i++){
                const a=track.samples[i].p,b=track.samples[i+1].p,dx=b.x-a.x,dz=b.z-a.z;
                const f=Math.min(1,Math.max(0,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
                if(Math.hypot(a.x+dx*f-x,a.z+dz*f-z)<.05)return a.y+(b.y-a.y)*f;
            }
            throw Error('missing crossing '+id);
        }
        const separation=crossings.map(([a,b,x,z])=>pavement(a,x,z)-pavement(b,x,z));
        if(tokyo){
            for(const [id,a,b] of [[203035347,392936653,203035348],[203035346,1254563380,203035351]]){
                const rd=roads.get(id);
                for(const [i,other] of [[rd._start,a],[rd._end,b]]){
                    const g=track.junctionBySample.get(i);
                    if(!g?.some(k=>track.roads[track.samples[k].road].id===other))throw Error('missing join '+id);
                    if(Math.abs(P[4*i+1]-5.445)>.15)throw Error('unexpected lower deck '+id);
                }
            }
            for(const id of [203035347,203035346,203035348,1254563380,392936653,203035351,24039781,44805845]){
                const rd=roads.get(id);
                for(let i=rd._start;i<rd._end;i++){
                    const a=track.samples[i],b=track.samples[i+1],run=b.length-a.length;
                    if(run<=0||Math.hypot(a.p.x-205184,a.p.z-88047)>160)continue;
                    if(rd.rank===0&&a.p.y<20)throw Error('expressway lowered '+id);
                    maxGrade=Math.max(maxGrade,Math.abs(a.p.y-b.p.y)/run);
                    const steps=Math.ceil(run*2);
                    for(let n=0;n<=steps;n++){
                        const p=a.p.clone().lerp(b.p,n/steps);
                        maxContact=Math.max(maxContact,Math.abs(contactHeight(p.x,p.z,i,p.y)-p.y));
                    }
                }
            }
        }
        return {joins,maxGap,worstJoin,far,maxContact,maxGrade,separation};
    }""",tokyo)
    print(stage,"bridge checks",report,flush=True)
    audit=page.evaluate(Path(__file__).with_name("audit-bridge-crossings.js").read_text(encoding="utf8"))
    print(stage,"pavement separation",audit,flush=True)
    assert audit["checked"]>500,audit
    # The source rises are quantized to 0.1 m. Report every gap below 4.5 m,
    # and fail when it misses the target by more than half a quantization step.
    assert all(row["gap"]>=4.45 for row in audit["worst"]),audit
    assert report["joins"]>500 and report["far"]==0,report
    assert report["maxGap"]<.02,report
    assert min(report["separation"])>=4.45,report
    assert report["maxContact"]<.05 and report["maxGrade"]<.055,report
    if tokyo:
        page.evaluate("""()=>{
          const r=__RALLY, car=r.car;
          for(const id of [203035347,203035346,24039781,44805845]){
            const road=r.track.roads.find(rd=>rd.id===id);
            for(let i=road._start;i<=road._end;i++){
              const p=r.track.samples[i].p;
              if(cityCarInWater({position:p,refY:p.y}))throw Error('dry road in water '+id);
            }
            if(road.rank!==0&&!road.overWater)throw Error('missing bridge side '+id);
          }
          const at={x:205184,y:4.7,z:88047};
          if(!cityCarInWater({position:at,refY:at.y}))throw Error('missed river');
          const rd=r.track.roads.find(a=>a.id===203035347);
          car.reset(rd._end);
          car.position.set(at.x,at.y,at.z);
          car.rb=null; car.refY=at.y;
          const reset=car.reset;
          window.riverResets=0;
          car.reset=function(...args){window.riverResets++;return reset.apply(this,args)};
        }""")
        page.wait_for_function("window.riverResets===1",timeout=12000)
        page.wait_for_function("!cityCarInWater(__RALLY.car)")
        road=page.evaluate("__RALLY.track.roads[__RALLY.track.samples[__RALLY.car.trackIndex].road].id")
        assert road in (203035346,203035347,203035348,1254563380),road
        assert page.evaluate("Math.abs(__RALLY.car.position.y-5.445)<.2")
        print("River recovery OK",road,flush=True)
        crossings=page.evaluate("""()=>{
            const {car,track,input,race}=game;
            const get=id=>track.roads.find(rd=>rd.id===id);
            const results=[];
            for(const [way,approach] of [[203035347,392936653],[203035346,1254563380]]){
                const bridge=get(way),start=get(approach)._end-2;
                car.reset(start);
                const origin=car.position.clone(),end=track.samples[bridge._end].p;
                const heading=end.clone().sub(origin);heading.y=0;
                const distance=heading.length();heading.normalize();
                car.yaw=Math.atan2(heading.x,heading.z);car.rb=null;
                const resets=window.riverResets;
                let progress=0,minY=Infinity,maxY=-Infinity,hit=0;
                Object.assign(input.state,{throttle:.68,brake:0,steer:0,handbrake:false,reverseRequest:false});
                for(let k=0;k<600&&progress<distance+8;k++){
                    race.update(1/60);
                    progress=car.position.clone().sub(origin).dot(heading);
                    minY=Math.min(minY,car.position.y);maxY=Math.max(maxY,car.position.y);
                    hit=Math.max(hit,car.impactSpeed);
                    if(window.riverResets!==resets)break;
                }
                input.state.throttle=0;
                results.push({way,distance,progress,minY,maxY,hit,resets:window.riverResets-resets});
            }
            return results;
        }""")
        for crossing in crossings:
            print("Bridge drive",crossing,flush=True)
            assert crossing["progress"]>crossing["distance"]+7 and not crossing["resets"],crossing
            assert 4.4<crossing["minY"]<=crossing["maxY"]<6.2 and crossing["hit"]==0,crossing
    assert not page.evaluate("window.__frameErrs")


def check_weather(page):
    states=page.evaluate("""()=>{
        const previous=settings.daylight;
        const sample=(rain,wet,mode='day',snow=false)=>{
            settings.daylight=mode;
            const w={...weather,rain,wet,snow,baseSnow:snow,snowFraction:Number(snow),
                observation:null,skyClock:RallyRuntime.createSkyClock(Date.parse('2026-06-14T00:00Z'))};
            RallyRuntime.updateConditions(w,90,'auto');
            updateAtmosphere(w,0);
            const sky=skyMesh.material.uniforms,fog=game.scene.fog;
            return {cover:sky.cloudiness.value,low:sky.lowColor.value.toArray(),
                    high:sky.highColor.value.toArray(),sun:game.sun.intensity,
                    fog:fog.color.toArray(),density:fog.density,beam:cityLight.lamps,
                    clouds:stream.clouds.some(layer=>layer.im.visible)};
        };
        try {
            return [sample(0,0),sample(.18,.2),sample(.5,.7),sample(0,.7),
                    sample(.5,.7,'dusk'),sample(.5,.7,'night'),sample(.5,.7,'day',true)];
        } finally {settings.daylight=previous;updateAtmosphere(weather,0)}
    }""")
    dry,light,heavy,wet,dusk,night,snow=states
    assert dry["cover"]==wet["cover"]==0 and 0<light["cover"]<heavy["cover"]==1,states
    assert dry["sun"]>light["sun"]>heavy["sun"] and dry["density"]<light["density"]<heavy["density"]
    assert all(abs(a-b)<1e-12 for a,b in zip(heavy["fog"],heavy["low"]))
    assert not heavy["clouds"] and wet["clouds"]
    assert wet["low"]==dry["low"] and heavy["high"][2]<dry["high"][2]*.4
    assert night["low"][1]<dusk["low"][1]<heavy["low"][1] and night["beam"]>0
    assert snow["density"]>heavy["density"] and snow["low"][1]>heavy["low"][1]
    print("Cloud cover, daylight, visibility and clearing after rain OK",flush=True)


def check_auckland_transfer(page):
    def transfer(latlon):
        page.click("#stage-coord")
        page.fill("#bigmap-coord", latlon)
        page.press("#bigmap-coord", "Enter")
        page.click("#bigmap-tp-yes")
        check_teleported(page)
        page.wait_for_function("!__RALLY.nations.nz.building")

    transfer("-36.830090,174.745852")
    page.wait_for_function("stream.harbourBridge && Math.abs(game.car.position.y-44.15)<.5")
    assert page.evaluate("stream.root.children.filter(o=>o===stream.harbourBridge).length") == 1
    assert page.evaluate("stream.modelPiers.size>400")
    transfer("-41.262632,174.786638")
    assert page.evaluate("!stream.harbourBridge && !stream.modelPiers")
    assert page.evaluate("Math.abs(game.car.position.x-166221)<60")
    landmarks = page.evaluate("""()=>{
        const counts = new Map(), marks = NATIONS.nz.currentBuilt.map.overlayLandmarks;
        game.stageGroup.traverse(o=>{
            if(o.isMesh && o.name)counts.set(o.name,(counts.get(o.name)||0)+1);
        });
        return marks.map(({name,mask})=>{
            const duplicates=(mask.blocks||[]).filter(([x,z])=>{
                const key=tileKey(Math.floor(x/TILE),Math.floor(z/TILE));
                return !cityBuildingReplaced(x,z)||(game.track.blocks.get(key)||[]).some(
                    ([a,b])=>Math.abs(a-x)<1.6&&Math.abs(b-z)<1.6);
            });
            return [name,counts.get(name),duplicates];
        });
    }""")
    assert landmarks and all(n == 1 and not dup for _, n, dup in landmarks), landmarks
    print(len(landmarks), "landmark models loaded once with no duplicate blocks", flush=True)
    print("Wellington to Auckland and back, driving resumed and bridge unloaded", flush=True)


def check_wellington_drives(page, url):
    probe = Path(__file__).with_name("wellington-drive.js").read_text(encoding="utf8")
    huka = url.replace("nz-wellington", "nz-waikato")
    page.goto(huka+"&traffic=off&drive=manual&autostart=1&at=-38.650322,176.087898", wait_until="domcontentloaded")
    page.wait_for_function("window.__RALLY?.race.state==='racing' && document.querySelector('#boot.hidden') && !stream.jobs.length")
    drives = page.evaluate(Path(__file__).with_name("nz-huka-drive.js").read_text(encoding="utf8"))
    assert len(drives) == 2 and all(r["maxImpact"] == 0 for r in drives), drives
    print("Huka Falls both approaches", drives, flush=True)
    tunnel_probe = Path(__file__).with_name("nz-tunnel-clearance.js").read_text(encoding="utf8")
    for name, coords, way in [
        ("Hutt Road", "-41.262632,174.786638", 967221220),
        ("Aotea merge", "-41.267288,174.785645", 685791547),
        ("Aotea split", "-41.265248,174.785093", 121865181),
        ("Aotea taper", "-41.264163,174.785095", 121865181),
        ("Ramp", "-41.265326,174.784765", 76185419),
        ("SH2", "-41.107950,175.211113", 117527037),
        ("Makara", "-41.286560,174.720499", 667793863),
        ("Tinakori", "-41.268826,174.780669", 5244435),
        ("Karori", "-41.287542,174.756223", 340814507),
        ("Johnsonville", "-41.227349,174.807841", 16874874),
        ("Helston", "-41.220665,174.807793", 19704207),
        ("Harbour Bridge", "-36.830090,174.745852", 77452184)
    ]:
        base = url.replace("nz-wellington", "nz-auckland") if name == "Harbour Bridge" else url
        page.goto(base+"&drive=manual&autostart=1&at="+coords, wait_until="domcontentloaded")
        page.wait_for_function("window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden')")
        assert page.evaluate("game.track.roads[game.track.samples[game.track.startIndex].road].id") == way
        report = page.evaluate(probe)
        print(name, report, flush=True)
        expected = {"Hutt Road": 4, "Aotea merge": 3, "Aotea split": 2, "Aotea taper": 4,
                    "Makara": 4, "Tinakori": 4, "Karori": 2, "Helston": 3, "Harbour Bridge": 8}
        if name in ("Hutt Road", "Aotea merge", "Aotea split", "Makara", "Tinakori"):
            assert report["patches"], name
        for patch in report["patches"]:
            assert patch["checked"] > 3000 and not patch["missing"], patch
            assert patch["highest"] < 0 and patch["maxContact"] < .02 and patch["maxRender"] < .02, patch
        if name == "Harbour Bridge":
            truss = report["truss"]
            assert 63 < truss["top"] < 66 and 6 < truss["overhead"] < 10, truss
            assert truss["checked"] > 5500 and truss["span"] > 100, truss
            assert all(d["length"] > 330 and len(d["ids"]) >= 6 for d in report["drives"])
        if name in ("Makara", "Tinakori", "Karori"):
            ends = {"Makara": [way, way, 191170134, way], "Tinakori": [way, way, 173899906, way],
                    "Karori": [16708916, 340814507]}
            assert [d["ids"][-1] for d in report["drives"]] == ends[name]
        assert len(report["drives"]) == expected.get(name, 1)
        if name == "Johnsonville":
            assert report["drives"][0]["ids"] == [16874874, 17268556, 5368030], report
        if name == "Helston":
            assert [d["ids"][-1] for d in report["drives"]] == [17028523,966991716,17028638], report
            assert all(d["remain"] < 2.1 for d in report["drives"]), report
        if name in ("Johnsonville", "Harbour Bridge"):
            ways = ([17268556, 17277969, 16863433, 17268462, 16708935, 5184780, 221361557,
                     17151353, 175352408, 202880711, 17148847, 182100490, 837791260]
                    if name == "Johnsonville" else
                    [114361176, 769746816, 100761682, 154101726, 154101743, 154101748,
                     154101751, 154101731, 966648933, 77088796, 151700237, 378991834])
            results = page.evaluate(tunnel_probe, {"ids": ways})
            for result in results:
                assert result["checked"] and result["stations"] and result["maxContact"] < .02, result
            print(name, "tunnel clearance", len(results), sum(r["checked"] for r in results), flush=True)
        for strip in report["terrain"]:
            assert strip["checked"] > 500 and not strip["missing"], strip
            assert strip["highest"] < 0, strip
        if name == "Aotea merge":
            assert [d["ids"][-1] for d in report["drives"]] == [685791547, 1189352204, 1189352204]
        if name == "Aotea split":
            assert [d["ids"][-1] for d in report["drives"]] == [121062284, 121062289]
        if name == "Aotea taper":
            assert [d["ids"][-1] for d in report["drives"]] == [121865181, 5184075, 5184075, 121865183]
        for drive in report["drives"]:
            assert drive["progress"] >= drive["length"]-2.1 and not drive["hit"], drive
            assert drive["samples"] > 100 and not drive["misses"], drive
            assert drive["maxGap"] < .02 and drive["step"] < .05, drive
            assert drive["cameraStep"] < .12, drive
        if name == "Hutt Road":
            for drive in report["drives"]:
                assert 188317118 in drive["ids"]
                assert not {649061393, 649061390}.intersection(drive["ids"]), drive
        if name == "Ramp":
            assert 4.75 <= report["clearance"] < 6.5
        assert not page.evaluate("window.__frameErrs || window.__nanRecoveries")


def check_all_tunnels(browser, directory):
    # A national package overlaps neighbouring regions. Visit each unique
    # bore in the driving window that actually contains its first station.
    output = subprocess.check_output(["node", "harness/wellington-seams.js", "--national", "--list-tunnels"], text=True)
    pending = json.loads(output.splitlines()[-1])
    probe = Path(__file__).with_name("nz-tunnel-clearance.js").read_text(encoding="utf8")
    failures, reports = [], []
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=directory)) as site:
        Thread(target=site.serve_forever, daemon=True).start()
        page = browser.new_page(viewport=dict(width=900, height=540))
        page.set_default_timeout(90000)
        page.on("pageerror", lambda err: failures.append(str(err)))
        while pending:
            origin = pending[0]
            local = [road for road in pending if max(abs(road[k] - origin[k]) for k in ("x", "z")) < 7800]
            pending = [road for road in pending if road not in local]
            url = (f"http://127.0.0.1:{site.server_port}/?stage=nz-{origin['region']}&fps=0&fast=1&imagery=0"
                   f"&drive=manual&autostart=1&at={origin['lat']:.7f},{origin['lon']:.7f}")
            page.goto(url, wait_until="domcontentloaded")
            page.wait_for_function("""document.querySelector('#fatal:not(.hidden)')||
                (window.__RALLY && document.querySelector('#boot.hidden') && (homeMapError||__RALLY.race.state==='racing'))""")
            assert page.evaluate("window.__RALLY?.race.state==='racing'"), (origin, page.inner_text("body")[:550])
            for road in local:
                try:
                    report, = page.evaluate(probe, {"ids": [road["id"]], "full": True})
                    assert report["checked"] and report["stations"] and report["maxContact"] < .02, report
                    reports.append(report)
                    print(road["region"], report, flush=True)
                except Exception as exc:
                    failures.append((road, str(exc).splitlines()[0]))
                    print("FAILED", failures[-1], flush=True)
        page.close()
        site.shutdown()
    print(len(reports), "ways including", sum(r["surface"] for r in reports), "HD surface roads",
          sum(r["checked"] for r in reports), "rays",
          sum(r["approachRays"] for r in reports), "approach rays",
          sum(r["lintelRays"] for r in reports), "lintel rays",
          sum(r["stations"] for r in reports), "contacts",
          sum(r["approachContacts"] for r in reports), "approach contacts", flush=True)
    assert not failures, failures


def check(browser, directory, stage):
    with ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=directory)) as site:
        Thread(target=site.serve_forever,daemon=True).start()
        # This test pastes Chinese HUD text and checks the localised response.
        page=browser.new_page(viewport=dict(width=1050,height=630),locale="zh-CN")
        page.set_default_timeout(90000)
        errors=[]
        parts=[]
        page.on("pageerror",lambda err: errors.append(str(err)))
        page.on("response",lambda res: parts.append(res.url) if ".gz.part" in res.url and res.ok else None)
        try:
            url=f"http://127.0.0.1:{site.server_port}/?stage={stage}&fps=0&fast=1&imagery=0"
            page.goto(url,wait_until="domcontentloaded")
            page.wait_for_function("!!window.__RALLY || !!document.querySelector('#fatal:not(.hidden)')")
            assert page.evaluate("!!window.__RALLY"),page.inner_text("#fatal")
            assert page.evaluate("__RALLY.track.nation")==stage.split("-")[0],page.inner_text("body")[:360]
            print(stage,"loaded",page.evaluate("__RALLY.track.count"),flush=True)
            if stage=="japan-chiba":
                manifest=page.evaluate("window.CITY_WEB_PACKS['jp-chiba']")
                if isinstance(manifest,list):
                    assert all(any(url in part for part in parts) for url in manifest),parts
            page.click("#home-start")
            page.wait_for_selector("#stage-coord")
            if stage=="nz-wellington":
                check_weather(page)
            page.click("#stage-coord")
            assert page.is_visible("#pause-screen") and page.is_visible("#bigmap-cv")
            if stage in ("japan-tokyo","japan-osaka"):
                check_bridges(page,stage)
                assert not errors,errors
                return
            origin=page.evaluate("[__RALLY.car.position.x,__RALLY.car.position.z]")
            page.press("#bigmap-coord","Enter")
            page.click("#bigmap-tp-yes")
            check_teleported(page)
            page.click("#stage-coord")
            distance=page.evaluate("([x,z])=>Math.hypot(__RALLY.car.position.x-x,__RALLY.car.position.z-z)",origin)
            assert distance<40,distance
            if stage=="nz-wellington":
                # Cook Strait is within the projected world but has no nearby road.
                page.fill("#bigmap-coord","-41.50, 174.80")
                page.press("#bigmap-coord","Enter")
                page.click("#bigmap-tp-yes")
                page.wait_for_function("document.querySelector('#bigmap-status').textContent.includes('没有可用道路')",timeout=30000)
                assert page.evaluate("([x,z])=>Math.hypot(__RALLY.car.position.x-x,__RALLY.car.position.z-z)",origin)<40
                page.wait_for_function("!__RALLY.nations.nz.building")
                assert page.is_visible("#pause-screen") and page.evaluate("__RALLY.race.state==='paused'")
            page.evaluate("""() => {
                const world=__RALLY.nations[__RALLY.track.nation], refresh=world.refresh;
                window.beforeXZ=[__RALLY.car.position.x,__RALLY.car.position.z];
                const car=__RALLY.car,reset=car.reset;
                window.delayedMoves=0;
                car.reset=function(i){window.delayedMoves++;return reset.call(this,i)};
                world.refresh=(...args)=>{
                    if(!args[4]?.current)return refresh(...args);
                    world.refresh=refresh;
                    return new Promise(resolve=>{window.completeTransfer=resolve});
                };
            }""")
            page.fill("#bigmap-coord","-41.290, 174.776" if stage=="nz-wellington" else "35.614, 140.112")
            page.press("#bigmap-coord","Enter")
            page.click("#bigmap-tp-yes")
            page.wait_for_function("typeof window.completeTransfer==='function'")
            assert page.is_visible("#bigmap-progress")
            page.click('#pause-screen [data-action="resume"]')
            assert not page.is_visible("#bigmap-progress")
            page.evaluate("completeTransfer()")
            page.wait_for_timeout(250)
            assert page.evaluate("window.delayedMoves")==0
            page.wait_for_function("__RALLY.race.state==='racing'")
            assert not errors and not page.evaluate("window.__frameErrs"),(errors,page.evaluate("window.__frameErrs"))
            print(stage,"menu and teleport OK",len(parts),"part responses",flush=True)
            if stage=="nz-wellington":
                page.click("#stage-coord")
                assert page.locator("#bigmap-region option").count()==18
                page.select_option("#bigmap-region","*")
                page.select_option("#bigmap-region","canterbury")
                page.select_option("#bigmap-region","auckland")
                assert page.evaluate("([x,z])=>Math.hypot(__RALLY.car.position.x-x,__RALLY.car.position.z-z)",origin)<40
                page.click("#bigmap-tp-yes")
                check_teleported(page)
                assert page.evaluate("__RALLY.nations.nz.resident.includes('auckland')")
                page.click("#stage-coord")
                page.select_option("#bigmap-region","wellington")
                page.click("#bigmap-tp-yes")
                check_teleported(page)
                assert page.evaluate("__RALLY.nations.nz.resident.includes('wellington')")
                check_auckland_transfer(page)
                check_wellington_drives(page,url)
                assert not errors,errors
        except Exception:
            print("Browser errors",errors,page.evaluate("window.__frameErrs"),page.inner_text("body")[:480],flush=True)
            raise
        finally:
            page.close()
            site.shutdown()


parser=argparse.ArgumentParser()
parser.add_argument("web",type=Path)
parser.add_argument("hd",type=Path)
parser.add_argument("--all-tunnels",action="store_true",help="only run the full NZ tunnel inventory")
args=parser.parse_args()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=["--enable-unsafe-swiftshader"])
    if args.all_tunnels:
        check_all_tunnels(browser,args.hd)
    else:
        check(browser,args.web,"japan-tokyo")
        check(browser,args.web,"japan-osaka")
        check(browser,args.web,"japan-chiba")
        check(browser,args.hd,"nz-wellington")
    browser.close()
