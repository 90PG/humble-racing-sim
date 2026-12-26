"""Project the assembled AP1 back onto the original drawings and photos.

Run after render.mjs. Inputs are never rescaled independently along X and Y.
Only --refit uses SciPy. All other checks use NumPy and Pillow.
"""

import argparse
import csv
import json
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "docs/calibration.json").read_text())
REVISIONS = ("before", "after")
LAMPS = {"front": "head", "rear": "tail"}


def assembled(folder, version):
    raw = json.loads((folder / (version + ".json")).read_text())
    return {k: np.asarray(x).reshape(-1, 3, 3) for k, x in raw.items()}


def section(tris, axis, value):
    """Intersect actual triangle edges, including newly cut lamp and panel boundaries."""
    a = np.roll(tris, 1, axis=1).reshape(-1, 3)
    b = tris.reshape(-1, 3)
    delta = b - a
    valid = ((value - a[:, axis]) * (value - b[:, axis]) <= 0) & (abs(delta[:, axis]) > 1e-6)
    return a[valid] + delta[valid] * ((value - a[valid, axis]) / delta[valid, axis])[:, None]


def lens(mesh, name):
    # Keep the near side. Exclude the centre stop lamp from the two main lenses.
    tris = mesh[name]
    return tris[(tris[:, :, 0].mean(1) > 0) & (tris[:, :, 1].max(1) < 865)]


def exhaust_rims(mesh):
    """Read the two outer mouths from the assembled sleeves, near side first."""
    tube = mesh["surround"].reshape(-1, 3)
    for side in (1, -1):
        half = tube[tube[:, 0] * side > 0]
        rim = np.unique(half[half[:, 2] == half[:, 2].min()], axis=0)
        offset = rim - rim.mean(axis=0)
        yield rim[np.argsort(np.arctan2(offset[:, 1], offset[:, 0]))]


def exhaust_drawing(points):
    _, _, axis, ground, px, mm = DATA["views"]["rear"]
    return [axis, ground] - points[..., :2] * (px / mm)


def project(camera, xyz):
    yaw, pitch, distance, scale, u, v = camera
    a, b = np.radians([yaw, pitch])
    x, y, z = np.asarray(xyz, dtype=float).T
    y = y - 600
    r = x * np.sin(a) + z * np.cos(a)
    k = scale * 0.001 / (1 - (r * np.cos(b) + y * np.sin(b)) / distance)
    return np.array(
        [u + (x * np.cos(a) - z * np.sin(a)) * k, v + (r * np.sin(b) - y * np.cos(b)) * k]
    ).T


def fit(end):
    from scipy.optimize import least_squares

    marks = DATA["photoLandmarks"][end]
    angle = np.linspace(0, 2 * np.pi, 361)

    def residual(params):
        errors = []
        # Rim lip incl. flange, wheel centre and contact patch. The lenses
        # are deliberately absent from this camera fit.
        for i, (x, z) in enumerate([(817.55, 1200), (850.25, -1200)]):
            ring = np.stack(
                [np.full_like(angle, x), 316 + 217 * np.sin(angle), z + 217 * np.cos(angle)], axis=1
            )
            q = project(params, ring)
            errors.extend((np.r_[q.min(0), q.max(0)] - marks["rims"][i]) / 2)
            errors.extend((project(params, [x - 23, 316, z]) - marks["hubs"][i]) / 2)
            errors.append((project(params, [x - 83, 12, z])[1] - marks["contactV"][i]) / 2.5)
        for x, y, z, u, v in marks["anchors"]:
            errors.extend((project(params, [x, y, z]) - [u, v]) / 5)
        return errors

    res = least_squares(
        residual,
        [55 if end == "front" else 125, 12, 12000, 150, 320, 240],
        bounds=([35, 3, 4000, 100, 245, 180], [145, 28, 50000, 250, 385, 310]),
    )
    print(end, "camera:", res.x.round(4))
    assert np.allclose(res.x, DATA["camera"][end], rtol=1e-4, atol=0.01)


def fit_hardtop(key):
    """Fit the camera to the body and door, excluding the rear screen and C-pillar."""
    from scipy.optimize import least_squares

    w, h, *target = DATA["roofPhotos"][key]
    x, y, z, u, v, sigma = np.asarray(DATA["roofLandmarks"][key], float).T
    y -= 600

    def errors(camera):
        yaw, pitch, roll, d, f, cx, cy = camera
        a, b, c = np.radians([yaw, pitch, roll])
        along = x * np.sin(a) + z * np.cos(a)
        right = x * np.cos(a) - z * np.sin(a)
        up = y * np.cos(b) - along * np.sin(b)
        depth = d - along * np.cos(b) - y * np.sin(b)
        screen_x = w / 2 + (f * (right * np.cos(c) + up * np.sin(c)) + (cx - w / 2) * d) / depth
        screen_y = h / 2 - (f * (up * np.cos(c) - right * np.sin(c)) + (h / 2 - cy) * d) / depth
        return np.array([screen_x - u, screen_y - v])

    def residual(camera):
        _, pitch, roll, _, f, _, _ = camera
        return np.r_[(errors(camera) / sigma).ravel(), pitch / 28, roll / 6, (f - 720) / 350]

    side = np.sign(target[0])
    res = least_squares(
        residual,
        [135 * side, 13, 0, 3500, 720, w / 2, 250],
        bounds=(
            [135 * side - 35, -3, -18, 1980, 385, -200, 80],
            [135 * side + 35, 38, 18, 9600, 1390, w + 200, 570],
        ),
    )
    print(
        key, "hardtop camera mean absolute landmark error (px)", np.abs(errors(res.x)).mean().round(2)
    )
    assert np.allclose(res.x, target, rtol=1e-4, atol=0.01), res.x


def outline(tris):
    edges = Counter()
    for tri in tris:
        a, b, c = map(tuple, tri)
        edges.update([(a, b), (b, c), (c, a)])
    return [(a, b) for a, b in edges if (b, a) not in edges]


def overlap(end, tris):
    """Area IoU of the sampled photo boundary and the projected near-side lens."""
    scale = 6

    def mask(polygons):
        image = Image.new("1", (640 * scale, 480 * scale))
        draw = ImageDraw.Draw(image)
        for poly in polygons:
            points = (np.asarray(poly) * scale).round().astype(int).reshape(-1).tolist()
            draw.polygon(points, fill=1)
        return np.asarray(image)

    truth = mask([DATA[end + "Photo"]])
    proj = mask(project(DATA["camera"][end], tris.reshape(-1, 3)).reshape(-1, 3, 2))
    return (truth & proj).sum() / (truth | proj).sum()


def measure(folder, dest):
    meshes = [assembled(folder, v) for v in REVISIONS]
    print("triangles:", [sum(map(len, m.values())) for m in meshes])
    results = []

    def add(group, metric, u, reference, old, new):
        results.append([group, metric, u, reference, old, new, old - reference, new - reference])

    body = [np.vstack([m[k] for k in ("paint", "head", "tail", "grille")]) for m in meshes]
    glass = [np.vstack([m["frame"], m["glass"]]) for m in meshes]
    _, _, cx, _, px, mm = DATA["views"]["top"]
    for u, lo, hi in DATA["plan"]:
        z = (cx - u) * mm / px
        add(
            "plan",
            "half_width",
            u,
            (hi - lo) * 0.5 * mm / px,
            *(section(t, 2, z)[:, 0].max() for t in body),
        )
    _, _, cx, ground, px, mm = DATA["views"]["side"]
    for name, pair in [("sideBody", body), ("sideScreen", glass)]:
        for u, v in DATA[name]:
            z = (cx - u) * mm / px
            add(
                name,
                "height",
                u,
                (ground - v) * mm / px,
                *(section(t, 2, z)[:, 1].max() for t in pair),
            )
    for end, key in LAMPS.items():
        lights = [lens(m, key) for m in meshes]
        for y, *target in DATA[key]:
            spans = []
            for lamp in lights:
                x, _, z = section(lamp, 1, y).T
                spans.append([x.min(), x.max(), abs(z).min(), abs(z).max()])
            for metric, row in zip(("x_min", "x_max", "depth_min", "depth_max"), zip(target, *spans)):
                add(key, metric, y, *row)
        add(end + "Photo", "iou_percent", "", 100, *(overlap(end, t) * 100 for t in lights))
    # Distinct closed drawing. At 2x native resolution its half-pixel
    # silhouette samples correspond to a 5 mm quantisation interval.
    cfg = DATA["closedSide"]
    _, _, cx, ground, px, mm = cfg["view"]
    alpha = np.asarray(Image.open(folder / "after-cloth-side.png").getchannel("A"))
    for u, v in cfg["outline"]:
        y = np.where(alpha[:, 2 * u] > 127)[0][0] / 2
        truth = (ground - v) * mm / px
        height = (ground - y) * mm / px
        results.append(["closedSide", "height", u, truth, "", height, "", height - truth])
    # The old car had no tips. Measure these separately from body and lens
    # fitting, using the fixed camera from the wheels and rear landmarks.
    cfg = DATA["exhaust"]
    for i, rim in enumerate(exhaust_rims(meshes[1])):
        centre = rim.mean(axis=0)
        for kind, reference, actual in (
            ("rear", cfg["rearCentres"][i], exhaust_drawing(centre)),
            ("photo", cfg["photoCentres"][i], project(DATA["camera"]["rear"], centre)),
        ):
            for axis, ref, value in zip("uv", reference, actual):
                metric = f"{kind}_{axis}_px"
                results.append(["exhaust", metric, cfg["rearCentres"][i][0], ref, "", value, "", value - ref])
        if i == 0:
            height = np.ptp(project(DATA["camera"]["rear"], rim)[:, 1])
            ref = cfg["nearHeight"]
            results.append(["exhaust", "photo_height_px", cfg["rearCentres"][i][0], ref, "", height, "", height - ref])
    with (dest / "sections.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(
            [
                "group",
                "metric",
                "u_px_or_y_mm",
                "reference",
                "before",
                "after",
                "before_error",
                "after_error",
            ]
        )
        for row in results:
            writer.writerow([v if isinstance(v, str) else round(float(v), 2) for v in row])
    for group in ("plan", "sideBody", "sideScreen", "head", "tail", "closedSide"):
        errors = [row[-2:] for row in results if row[0] == group]
        # The baseline car has no closed pose.
        err = np.abs(np.asarray([row[1:] if group == "closedSide" else row for row in errors]).T)
        print(group, len(errors), "mean/max absolute mm", err.mean(1).round(2), err.max(1).round(2))
    for row in results:
        if row[1] == "iou_percent":
            print(row[0], "IoU %", np.round(row[4:6], 2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("frames", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--refit", action="store_true")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    if args.refit:
        for end in LAMPS:
            fit(end)
        for key in DATA["roofPhotos"]:
            fit_hardtop(key)
    measure(args.frames, args.output)
