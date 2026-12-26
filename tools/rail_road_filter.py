"""Keep rail-only tracks and their isolated bridge service feeders out of car road graphs."""

NON_CAR_RAIL = frozenset({"rail", "narrow_gauge", "subway", "funicular", "monorail"})
RAIL_SERVICES = frozenset({"spur", "siding", "yard", "crossover"})


def rail_only_tags(tags):
    highway = (tags.get("highway") or "").removesuffix("_link")
    railway = tags.get("railway")
    if highway != "service" or not railway or tags.get("leisure") == "slipway":
        return False
    return railway in NON_CAR_RAIL or tags.get("service") in RAIL_SERVICES


def drop_rail_road_feeders(roads, rail_nodes, service_rank, vertex_keys=None):
    """Drop bridge service ways that end on a rail-only node used by no other road.

    Call after removing rail_only_tags ways from roads. Rows follow the importer layout
    with row[0]=way id, row[3]=bridge height/structure,
    row[4]=rank, row[7]=vertices. Pass vertex_keys(row) for flat RCPK point lists.
    Returns (kept_rows, sorted_dropped_way_ids).
    """
    keys_of = vertex_keys or (lambda row: [key for key, _ in row[7]])
    rail_keys = set(rail_nodes or ())
    if not rail_keys:
        return list(roads), []
    remaining = list(roads)
    dropped = []
    while True:
        node_ways = {}
        for row in remaining:
            for key in set(keys_of(row)):
                if key:
                    node_ways.setdefault(key, set()).add(id(row))
        indices = set()
        for index, row in enumerate(remaining):
            if row[4] != service_rank or not (row[3] and row[3] > 0):
                continue
            vertices = keys_of(row)
            ends = (vertices[0], vertices[-1]) if vertices else ()
            if any(key and key in rail_keys and len(node_ways.get(key, ())) <= 1 for key in ends):
                indices.add(index)
        if not indices:
            return remaining, sorted(dropped)
        dropped.extend(remaining[i][0] for i in indices)
        remaining = [row for i, row in enumerate(remaining) if i not in indices]
