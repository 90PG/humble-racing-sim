"""Nationwide, OSM-only street fixtures, independent of the LINZ survey grid."""
import hashlib
import json
import math
from pathlib import Path
import re

import osmium
from scipy.spatial import cKDTree

from nz_roads import LANES, digest_file, json_bytes
from nz_road_widths import TO_GAME, TO_NZTM

FORMAT = "NZST1"
# The standalone tool embeds the same source file for cache invalidation.
ALGORITHM = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
DIRECTIONS = ("forward", "backward", "both")


def speed(value):
    """Road traffic caps in km/h. Zero denotes missing evidence."""
    value = value.strip().lower()
    if value in ("nz:urban", "nz:rural", "nz:motorway", "national", "walk"):
        return {"nz:urban": 50, "walk": 5}.get(value, 100)
    match = re.fullmatch(r"(\d+(?:\.\d+)?)\s*(km/?h|kph|mph)?", value)
    if not match:
        return 0
    n = math.floor(float(match[1]) * (1.609344 if match[2] == "mph" else 1))
    return min(n, 110) if 0 < n <= 130 else 0


def traffic_limits(tags):
    # Motorcar access takes precedence over a generic vehicle restriction.
    access = ("motorcar", "motor_vehicle", "vehicle", "access")
    values = []
    for suffix in (":forward", ":backward"):
        allowed = next((tags.get(k+suffix) or tags.get(k) for k in access
                        if tags.get(k+suffix) or tags.get(k)), "")
        if (allowed in ("private", "no", "destination", "delivery", "customers", "permit",
                        "agricultural", "forestry", "emergency", "bus")
                or tags.get("service") in ("parking_aisle", "driveway", "drive-through", "emergency_access")
                or tags.get("area") == "yes" or tags.get("construction") or tags.get("proposed")):
            values.append(-1)
            continue
        limit = speed(tags.get("maxspeed"+suffix, "")) or speed(tags.get("maxspeed", ""))
        # The simulation has no school calendar. Retain the lowest timed cap.
        for key in ("maxspeed:conditional", "maxspeed"+suffix+":conditional"):
            for clause in tags.get(key, "").split(";"):
                n = speed(clause.split("@", 1)[0])
                if n and (not limit or n < limit):
                    limit = n
        values.append(limit)
    # The road importer reverses the coordinates of oneway=-1.
    return values[::-1] if tags.get("oneway") == "-1" else values


def lane_rules(tags):
    """Passenger-car turn masks, from the driver's left. 1 left, 2 ahead, 4 right."""
    default = "yes" if tags.get("junction") == "roundabout" or tags.get("highway") == "motorway" else "no"
    one = tags.get("oneway", default)
    reverse = one == "-1"
    divided = reverse or one in ("yes", "true", "1")
    def count(key):
        value = tags.get(key, "")
        return int(value) if value.isascii() and value.isdigit() and 0 < int(value) <= 12 else 0

    total = count("lanes")
    forward, back = count("lanes:forward"), count("lanes:backward")
    if not divided and total:
        available = total - count("lanes:both_ways")
        if forward and not back:
            back = max(0, available-forward)
        elif back and not forward:
            forward = max(0, available-back)
    for direction, n in ((1, forward), (-1, back)):
        if divided and direction != (-1 if reverse else 1):
            continue
        suffix = ":forward" if direction > 0 else ":backward"
        values = {}
        for key in ("turn", "bus", "psv", "motorcar", "motor_vehicle", "vehicle", "access"):
            raw = tags.get(key+":lanes"+suffix) or (tags.get(key+":lanes") if divided else None)
            if raw:
                values[key] = [v.strip() for v in raw.lower().split("|")]
        if not values and (not n or divided or n == total//2):
            continue
        size = n or (total if divided else 0) or max(map(len, values.values()))
        if size > 12 or (total and size > total):
            continue
        def field(key, i):
            row = values.get(key)
            return row[i] if row and len(row) == size else ""
        masks = []
        for i in range(size):
            access = next((field(k, i) for k in ("motorcar", "motor_vehicle", "vehicle", "access")
                           if field(k, i)), "")
            reserved = any(field(k, i) in ("designated", "only") for k in ("bus", "psv"))
            if access in ("no", "private", "bus", "psv", "emergency", "customers") or (
                    reserved and access not in ("yes", "permissive", "designated")):
                masks.append(0)
                continue
            mask = 0
            for arrow in field("turn", i).split(";"):
                arrow = arrow.strip()
                if arrow == "through" or arrow.startswith("merge_to_"):
                    mask |= 2
                elif arrow.endswith("left"):
                    mask |= 1
                elif arrow.endswith("right"):
                    mask |= 4
            masks.append(mask or 7)
        if not divided or any(mask != 7 for mask in masks):
            yield [1 if reverse else direction, *masks]


def turn_rules(source):
    """Index via-node restrictions for passenger cars before reading locations."""
    pending, chains = {}, []
    ignored = 0
    stream = (osmium.FileProcessor(str(source), osmium.osm.RELATION)
              .with_filter(osmium.filter.TagFilter(("type", "restriction"))))
    for rel in stream:
        tags = rel.tags
        rule = tags.get("restriction:motorcar") or tags.get("restriction:motor_vehicle") or tags.get("restriction", "")
        if not rule.startswith(("no_", "only_")) or set(tags.get("except", "").split(";")) & {
                "motorcar", "motor_vehicle", "vehicle"}:
            continue
        via = [m.ref for m in rel.members if m.role == "via" and m.type == "n"]
        src = [m.ref for m in rel.members if m.role == "from" and m.type == "w"]
        dst = [m.ref for m in rel.members if m.role == "to" and m.type == "w"]
        middle = [m.ref for m in rel.members if m.role == "via" and m.type == "w"]
        if middle and src and dst:
            for a in src:
                for b in dst:
                    chains.append([int(rule.startswith("only_")), a, *middle, b])
            continue
        if len(via) != 1 or not src or not dst:
            ignored += 1
            continue
        for a in src:
            for b in dst:
                if a == b and rule == "no_u_turn":
                    continue  # The planner excludes U-turns unconditionally.
                pending.setdefault(via[0], []).append([a, b, int(rule.startswith("only_"))])
    return pending, chains, ignored


def lamp_height(tags):
    match = re.fullmatch(r"\s*(\d+(?:\.\d+)?)\s*(?:m|metres?|meters?)?\s*",
                         tags.get("height", ""), flags=re.I)
    h = float(match[1]) if match else 0
    return round(h, 2) if 2.5 <= h <= 24 else 0


def position(point):
    x, north = TO_GAME.transform(*TO_NZTM.transform(point.lon, point.lat))
    return x, -north


def approaches(way, index, row):
    """Only a real shared OSM node supplies an approach. Never snap across decks."""
    tags = way.tags
    if (tags.get("tunnel") not in (None, "no") or tags.get("bridge") not in (None, "no")
            or tags.get("layer", "0") != "0" or tags.get("area") == "yes"
            or tags.get("motor_vehicle") == "no" or tags.get("access") == "private"):
        return
    default = "yes" if tags.get("junction") == "roundabout" or tags.get("highway") == "motorway" else "no"
    oneway = tags.get("oneway", default)
    _, x, z, _, _, direction, links = row
    for travel, name in ((1, "forward"), (-1, "backward")):
        if direction and direction not in (name, "both"):
            continue
        if travel > 0 and oneway == "-1" or travel < 0 and oneway in ("yes", "true", "1"):
            continue
        # Average very short segments at the stop bar, without looking past a bend.
        for step in range(1, 5):
            k = index - step * travel
            if not 0 <= k < len(way.nodes) or not way.nodes[k].location.valid():
                break
            px, pz = position(way.nodes[k].location)
            if math.hypot(x-px, z-pz) < .6:
                continue
            bearing = round(math.degrees(math.atan2(x-px, z-pz)), 1)
            links.append([way.id, bearing])
            break


def regulatory_signs(tags):
    """Only mapped signs. A way speed limit gives no evidence of a post."""
    priority=tags.get("highway")
    direction=tags.get("traffic_sign:direction") or tags.get("direction","")
    if priority in ("stop","give_way"):
        yield priority,0,direction
        return
    for key,side in (("traffic_sign",direction),("traffic_sign:forward","forward"),
                     ("traffic_sign:backward","backward")):
        value=tags.get(key,"").strip().lower()
        if value in ("stop","give_way"):
            yield value,0,side
        else:
            match=re.search(r"(?:^|[;,])(?:maxspeed|(?:nz:)?r1-1)\[(\d+)\](?:$|[;,])",value)
            if not match and value!="maxspeed":
                continue
            raw=match[1] if match else tags.get("maxspeed","")
            if raw.isdigit() and 5<=int(raw)<=110:
                yield "speed",int(raw),side


def collect(source):
    lamps, controls = {}, {}
    pending, chains, ignored = turn_rules(source)
    signs, stops, turns, limits, lanes = {}, [], [], [], []
    boards={}
    # Filter in libosmium. Only road ways and tagged nodes cross into Python.
    stream = (osmium.FileProcessor(str(source), osmium.osm.NODE | osmium.osm.WAY)
              .with_locations().with_filter(osmium.filter.KeyFilter("highway","man_made","crossing",
                  "traffic_sign","traffic_sign:forward","traffic_sign:backward")))
    for obj in stream:
        if obj.is_way():
            if obj.tags.get("highway", "").removesuffix("_link") not in LANES:
                continue
            caps = traffic_limits(obj.tags)
            if any(tag.k.startswith("lanes:") or ":lanes" in tag.k for tag in obj.tags):
                lanes.extend([obj.id, *row] for row in lane_rules(obj.tags))
            if any(caps):
                limits.append([obj.id, *caps])
            for i, point in enumerate(obj.nodes):
                row = controls.get(point.ref)
                if row is not None:
                    approaches(obj, i, row)
                for board in boards.get(point.ref,()):
                    approaches(obj,i,board)
                if point.ref in pending and point.location.valid():
                    x, z = position(point.location)
                    for rule in pending.pop(point.ref):
                        turns.append([*rule, round(x, 2), round(z, 2)])
                sign = signs.get(point.ref)
                if sign is not None:
                    x, z, direction, stop = sign
                    if not direction:
                        direction = 1 if i == len(obj.nodes)-1 else -1 if i == 0 else 0
                    if obj.tags.get("oneway") == "-1":
                        direction = -direction
                    stops.append([obj.id, x, z, direction, stop])
            continue
        if not obj.location.valid():
            continue
        tags = obj.tags
        light = tags.get("highway") == "street_lamp" or tags.get("man_made") == "street_lamp"
        vehicle = tags.get("highway") == "traffic_signals"
        crossing = tags.get("crossing") == "traffic_signals"
        priority = tags.get("highway") in ("stop", "give_way")
        posted=list(regulatory_signs(tags))
        if not (light or vehicle or crossing or posted):
            continue
        x, z = position(obj.location)
        if not math.isfinite(x+z):
            continue
        if light:
            lamps[obj.id] = [obj.id, round(x, 1), round(z, 1), lamp_height(tags)]
        if posted:
            boards[obj.id]=[[obj.id,round(x,2),round(z,2),kind,n,d,[]] for kind,n,d in posted]
        if priority:
            direction = {"forward": 1, "backward": -1}.get(tags.get("direction"), 0)
            signs[obj.id] = (round(x, 2), round(z, 2), direction, int(tags["highway"] == "stop"))
        if vehicle or crossing:
            direction = tags.get("traffic_signals:direction", "")
            kind = tags.get("traffic_signals", "")
            flags = int(vehicle) | (2 if crossing else 0)
            if crossing and tags.get("crossing:markings") == "no":
                flags |= 4
            controls[obj.id] = [obj.id, round(x, 2), round(z, 2), flags, kind,
                                direction if direction in DIRECTIONS else "", []]
    limits.sort()
    traffic = dict(format="NZTR1", limits=limits, stops=stops, turns=turns, chains=chains, lanes=lanes,
                   unresolved=ignored+sum(map(len, pending.values())))
    linked=[]
    for cards in boards.values():
        for card in cards:
            direction,links=card[5:]
            # A roadside sign can be a stand-alone point. A compass bearing
            # describes its actual face, not the direction of a nearby way.
            if (not links and card[3]=="speed" and re.fullmatch(r"\d{1,3}(?:\.\d+)?",direction)
                    and 0<=float(direction)<=360):
                card.append(float(direction)%360)
                linked.append(card)
                continue
            # On a two-way centreline without a direction it is ambiguous
            # which driver sees the sign. Do not put one on each side.
            if (not links or direction not in ("",*DIRECTIONS) or
                    len(links)>1 and direction!="both"):
                continue
            linked.append(card)
    return list(lamps.values()), list(controls.values()), traffic, linked


def assign_controllers(rows):
    """Group nearby approaches, keeping ramp metering separate from intersections.

    A bounded diameter keeps a chain of crossings from joining an entire street.
    Opposing approaches share a phase. Other axes get disjoint green windows.
    """
    if not rows:
        return
    tree = cKDTree([row[1:3] for row in rows])
    assigned = set()
    for i in sorted(range(len(rows)), key=lambda k: (-(rows[k][3] & 1), -len(rows[k][6]), rows[k][0])):
        if i in assigned:
            continue
        anchor = rows[i]
        ramp = anchor[4] == "ramp_meter"
        group = []
        nearby = tree.query_ball_point(anchor[1:3], 12 if ramp else 42)
        for j in sorted(nearby, key=lambda k: (math.dist(rows[k][1:3], anchor[1:3]), rows[k][0])):
            node = rows[j]
            if j in assigned or (node[4] == "ramp_meter") != ramp:
                continue
            if any(math.dist(node[1:3], other[1:3]) > 55 for other in group):
                continue
            assigned.add(j)
            group.append(node)
        axes = []
        for node in group:
            for link in node[6]:
                angle = link[1]
                phase = next((j for j, axis in enumerate(axes)
                              if abs((angle-axis+90) % 180-90) <= 32), len(axes))
                if node[3] & 1 and phase == len(axes):
                    axes.append(angle)
                link.append(phase if node[3] & 1 else -1)
        for node in group:
            node.extend((anchor[0], len(axes)))


def generate(source, source_sha):
    lamps, rows, traffic, signs = collect(source)
    assign_controllers(rows)
    stats = dict(streetLamps=len(lamps), taggedHeights=sum(bool(p[3]) for p in lamps),
                 roadSigns=len(signs),stopSigns=sum(p[3]=="stop" for p in signs),
                 giveWaySigns=sum(p[3]=="give_way" for p in signs),
                 speedSigns=sum(p[3]=="speed" for p in signs),
                 positionedSigns=sum(len(p)==8 for p in signs),
                 trafficSignals=sum(bool(p[3] & 1) for p in rows),
                 signalCrossings=sum(bool(p[3] & 2) for p in rows),
                 sharedNodes=sum((p[3] & 3) == 3 for p in rows),
                 directedSignals=sum(bool(p[3] & 1 and p[5]) for p in rows),
                 linkedSignals=sum(bool(p[3] & 1 and p[6]) for p in rows),
                 linkedCrossings=sum(bool(p[3] & 2 and p[6]) for p in rows),
                 laneDirections=len(traffic["lanes"]),
                 speedWays=sum(max(a, b) > 0 for _, a, b in traffic["limits"]),
                 restrictedWays=sum(min(a, b) < 0 for _, a, b in traffic["limits"]),
                 stopApproaches=sum(s[-1] for s in traffic["stops"]),
                 giveWayApproaches=sum(1-s[-1] for s in traffic["stops"]),
                 turnRules=len(traffic["turns"]), viaWayRules=len(traffic["chains"]),
                 unresolvedRules=traffic["unresolved"])
    return dict(format=FORMAT, source="© OpenStreetMap contributors, ODbL", osmSha256=source_sha,
                algorithm=ALGORITHM, stats=stats, lamps=lamps, signals=rows, signs=signs, traffic=traffic)


def ensure_streets(db, store, cache, report):
    key, source_sha = db.execute("SELECT key,sha256 FROM source").fetchone()
    signature = ALGORITHM + ":" + source_sha
    if store.hit_streets(signature):
        report("命中全国路灯、信号灯和交通规则缓存")
        return
    source = Path(json.loads(key)[1])
    if not source.is_file():
        source = cache.pbf()
    if digest_file(source) != source_sha:
        raise ValueError("设施源与已索引路网不一致，请指定同一份 --source 或运行 --refresh")
    report("正在提取全国路灯、信号灯、限速、车道、让行和转向限制…")
    data = generate(source, source_sha)
    stats = data["stats"]
    if not data["lamps"] and not data["signals"]:
        raise ValueError("源数据没有任何路灯或信号灯节点，保留原设施包")
    store.save_streets(signature, json_bytes(data))
    report(f"有方向依据的标志 {stats['roadSigns']:,} 个，停车 {stats['stopSigns']:,}，"
           f"让行 {stats['giveWaySigns']:,}，限速 {stats['speedSigns']:,}")
    report(f"路灯 {stats['streetLamps']:,} 个，已标灯高 {stats['taggedHeights']:,} 个，"
           f"信号灯 {stats['trafficSignals']:,} 个，同层关联 {stats['linkedSignals']:,} 个，"
           f"信号过街点 {stats['signalCrossings']:,} 个，双重标记 {stats['sharedNodes']:,} 个")
    report(f"车道方向 {stats['laneDirections']:,} 组，限速道路 {stats['speedWays']:,} 条，停车 {stats['stopApproaches']:,}、"
           f"让行 {stats['giveWayApproaches']:,} 处，转向限制 {stats['turnRules']:,} 条")
