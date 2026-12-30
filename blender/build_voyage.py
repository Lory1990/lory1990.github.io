"""Voyage set for the career story on the About page.

A route of light that climbs from the sea to a tower, with a station for
every role on the page: the tower of the bank at the top, then the data
centre, the globe, the banking app, the cruise ship, the shipyard and, at the
water's edge, the beacon where it started. The scene is generated from this
file with the kit of the home page set (build_swarm.py): its textures, its
robot and its tower. The website loads public/models/voyage.glb, scrubs its
camera with the scroll position and flies the robots itself
(src/components/three/voyageScene.ts).

  # rebuild everything from code: blender/voyage.blend + public/models/voyage.glb
  blender -b -P blender/build_voyage.py

  # after editing voyage.blend by hand in Blender, re-export only the .glb
  blender -b blender/voyage.blend -P blender/build_voyage.py -- --export-only

  # also render a still per story stop and per flight, to check the framing
  blender -b -P blender/build_voyage.py -- --preview /some/dir

Contract with the website, keep it when editing by hand:
- the timeline runs from frame 0 to 336 at 24 fps: seven beats of 48 frames.
  Stop k is at frame 48 * k: the stations from 0 to 6, in the order of the
  page, then the view of the whole route. Only the camera is keyframed, and
  it rests on every stop for HOLD frames either side of it;
- the scene has one camera; its view is square, and what it frames is what
  the page shows;
- the page looks objects up by name: Station0..6 (it dims the lights of the
  stations the story is not at), Pad0..6 (where the guide robot lands, the
  origin on the deck), Agent (the robot, facing -Y, its origin at the neck),
  Core, Ring1..2 (robots ride them through the middle of their gates, direct
  children with a name that starts with Gate), Globe, Tile1..3, Liner,
  Frigate and Lamp, all of which it moves;
- it also looks up the materials RailGlow (it slides the texture along the
  route), Water (it drifts the ripples), Beam (it draws it as light) and
  BotGlow (the colour of a robot's lights); Water and Beam take their colour
  from the colour attribute of their meshes, and fade out through its alpha.
"""

import math
import sys
from pathlib import Path
from types import SimpleNamespace

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import interpolate_bezier

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True

from build_swarm import (  # noqa: E402
    BEAT,
    EMBER,
    FPS,
    GATE_RADIUS,
    GRAPHITE,
    ICE,
    TOWER_HEIGHT,
    WORN_METAL,
    brushed_textures,
    build_agent,
    build_band,
    build_gate,
    build_preview_lighting,
    build_tower,
    crisp_normals,
    export_glb,
    fractal,
    hexagon,
    key,
    link_object,
    make_material,
    make_mesh,
    normal_from_height,
    roughness_metal,
    save_image,
    smooth,
    srgb,
    stamp_segment,
    tower_textures,
    value_noise,
)

BLEND_PATH = HERE / "voyage.blend"
GLB_PATH = HERE.parent / "public" / "models" / "voyage.glb"

# Frames the camera rests on a stop, either side of it, before it flies on,
# and how far it pulls back halfway through a flight.
HOLD = 10
PULL_BACK = 6

DECK_RADIUS = 2.4
# Half the side of the square the deck texture covers.
DECK_EXTENT = 2.5
# The stations on the water stand on a quay: a smaller deck, this far above the sea.
QUAY_SCALE = 0.62
QUAY_HEIGHT = 0.36

# The sea and the light of the beacon, which thin out to nothing: their colour
# travels with the mesh, next to how solid it is.
SEA = "#0A2540"
BEAM = "#FFE3B8"

GATE_SCALE = 0.62

# The camera: a 70 mm lens on a 36 mm square, so this is the tangent of half
# the angle it sees.
LENS = 70
VIEW = 18 / LENS

# One tile of the cabin texture, in metres of ship.
CABIN_TILE = 1.9

UP = Vector((0, 0, 1))


# --- Textures -----------------------------------------------------------------


def stamp_box(image, left, bottom, right, top, radius, colour, opacity=1.0):
    """Anti-aliased rounded rectangle, blended over what is there. Pixel
    coordinates, y up, like the rows of the images Blender stores."""
    x0, x1 = max(int(left) - 1, 0), min(int(right) + 2, image.shape[1])
    y0, y1 = max(int(bottom) - 1, 0), min(int(top) + 2, image.shape[0])
    ys, xs = np.mgrid[y0:y1, x0:x1] + 0.5
    dx = np.abs(xs - (left + right) / 2) - ((right - left) / 2 - radius)
    dy = np.abs(ys - (bottom + top) / 2) - ((top - bottom) / 2 - radius)
    distance = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - radius
    cover = (np.clip(0.5 - distance, 0, 1) * opacity)[..., None]
    region = image[y0:y1, x0:x1]
    region += (np.asarray(colour, dtype=np.float32) - region) * cover


def deck_textures(rng, size=1024):
    """Anodised panels around a hub, in the finish of the home page platform:
    bevelled gaps, worn edges, smudges and scratches. The rim, the hub and a
    marker in every outer panel carry the lights."""
    axis = ((np.arange(size, dtype=np.float32) + 0.5) / size * 2 - 1) * DECK_EXTENT
    x, y = np.meshgrid(axis, axis)
    radius = np.hypot(x, y)
    angle = np.arctan2(y, x)
    apothem = (DECK_RADIUS - 0.05) * math.cos(math.pi / 6)
    # How far out a point is, measured the way the hexagon is: the same along
    # a line parallel to one of its sides, 1 on the edge.
    out = np.maximum.reduce(
        [np.abs(x * math.cos(a) + y * math.sin(a)) for a in (math.pi / 6, math.pi / 2, 5 * math.pi / 6)]
    ) / apothem
    # Panels are split along the lines from the centre to the corners.
    sector = np.floor((angle + math.pi) / (math.pi / 3))
    spoke = radius * np.abs(np.sin((angle + math.pi / 6) % (math.pi / 3) - math.pi / 6))
    hub, middle = 0.3, 0.66
    gap = np.minimum.reduce((
        np.where(out > hub, spoke, 1.0),
        np.abs(out - hub) * apothem,
        np.abs(out - middle) * apothem,
    ))
    panel_id = np.modf(np.sin((sector + 7 * (out > hub) + 13 * (out > middle)) * 12.9898) * 43758.5453)[0] % 1
    flat = smooth(0.012, 0.055, gap)
    seam = smooth(0.016, 0.006, gap)

    shape = (size, size)
    smudge = fractal(shape, (5, 5), 5, rng)
    grain = fractal(shape, (140, 140), 2, rng)
    streak = value_noise(shape, (6, 240), rng)
    scratch = np.zeros(shape, dtype=np.float32)
    for _ in range(110):
        start = rng.uniform(0.1, 0.9, 2) * size
        turn, length = rng.uniform(0, math.tau), rng.uniform(20, 200)
        end = start + length * np.array((math.cos(turn), math.sin(turn)))
        stamp_segment(scratch, start, end, 0.1, rng.uniform(0.25, 1))

    height = flat * np.where(panel_id < 0.2, 0.75, 1.0) + 0.02 * grain - 0.15 * scratch
    wear = smooth(0.52, 0.72, 0.5 * grain + 0.5 * smudge) * (1 - flat) * (1 - seam)
    colour = GRAPHITE * ((0.82 + 0.36 * panel_id) * (0.88 + 0.24 * smudge))[..., None]
    colour += (WORN_METAL - colour) * (0.8 * wear)[..., None] + 0.05 * scratch[..., None]
    colour *= (1 - 0.92 * seam)[..., None]
    roughness = 0.4 + 0.26 * (smudge - 0.5) + 0.08 * (panel_id - 0.5) + 0.1 * (streak - 0.5)
    roughness = roughness - 0.18 * scratch + (0.9 - roughness) * seam

    # A marker in the middle of every outer panel, on the line across its side.
    across = (sector + 0.5) * (math.pi / 3) - math.pi
    to_marker = np.hypot(x - 0.83 * apothem * np.cos(across), y - 0.83 * apothem * np.sin(across))
    glow = np.maximum.reduce((
        smooth(0.02, 0.008, np.abs(out - 0.93) * apothem),
        0.6 * smooth(0.018, 0.007, np.abs(out - (hub - 0.05)) * apothem),
        0.55 * smooth(0.016, 0.008, np.abs(to_marker - 0.1)),
        0.8 * smooth(0.03, 0.018, to_marker),
    ))
    glow *= 0.85 + 0.15 * grain

    return {
        "color": save_image("DeckColor", colour, True),
        "surface": save_image("DeckSurface", roughness_metal(roughness, 0.92 * (1 - 0.7 * seam)), False),
        "normal": save_image("DeckNormal", normal_from_height(height, 7), False),
        "emissive": save_image("DeckGlow", glow[..., None] * ICE, True),
    }


def rack_textures(rng, columns=4, width=96, height=264):
    """Server fronts, one column per rack: twelve units each with a vent, two
    status lights and a strip of activity lights, no two racks alike."""
    colour = np.empty((height, columns * width, 3), dtype=np.float32)
    colour[:] = (0.03, 0.035, 0.045)
    lights = np.zeros_like(colour)
    unit = height // 12
    for column in range(columns):
        left = column * width
        for row in range(12):
            bottom = row * unit
            colour[bottom + 2 : bottom + unit - 2, left + 6 : left + width - 6] = (0.075, 0.085, 0.1)
            colour[bottom + 7 : bottom + 15 : 3, left + 34 : left + 62] = (0.015, 0.018, 0.024)
            for n, tint in enumerate(((0.35, 1.0, 0.6), ICE)):
                if rng.random() < 0.85:
                    lights[bottom + 8 : bottom + 14, left + 11 + 10 * n : left + 17 + 10 * n] = tint
            for n in range(5):
                if rng.random() < 0.6:
                    tint = EMBER if rng.random() < 0.25 else ICE
                    lights[bottom + 8 : bottom + 14, left + 66 + 5 * n : left + 69 + 5 * n] = tint
    return {
        "color": save_image("RackColor", colour, True),
        "emissive": save_image("RackGlow", lights, True),
    }


def globe_textures(rng, size=(512, 1024)):
    """A globe drawn in light: land as a field of dots, meridians and
    parallels every thirty degrees."""
    height, width = size
    ys, xs = np.mgrid[0:height, 0:width].astype(np.float32)
    latitude = (ys + 0.5) / height * 180 - 90
    land = smooth(0.5, 0.54, fractal(size, (3, 6), 4, rng)) * smooth(76, 60, np.abs(latitude))
    dots = smooth(3.4, 2.2, np.hypot(xs % 8 - 3.5, ys % 8 - 3.5))

    def lines(position, spacing):
        return smooth(1.8, 0.6, np.abs((position + spacing / 2) % spacing - spacing / 2))

    grid = np.maximum(lines(xs + 0.5, width / 12), lines(ys + 0.5, height / 6))
    glow = np.maximum(0.8 * land * dots, 0.42 * grid)
    return {"emissive": save_image("GlobeGlow", glow[..., None] * ICE, True)}


def screen_textures(rng, size=1024):
    """What the banking app shows, as light: the screen of the phone in the
    left half, three loose components in the right one, a third of it each."""
    white, grey, panel = (0.9, 0.94, 1.0), (0.3, 0.37, 0.47), (0.05, 0.08, 0.13)
    image = np.empty((size, size, 3), dtype=np.float32)
    image[:] = (0.012, 0.022, 0.04)

    # The phone, bottom to top: navigation, three movements, a week of
    # spending, the balance, the card, who is logged in.
    for n in range(4):
        stamp_box(image, 70 + 110 * n, 32, 106 + 110 * n, 68, 18, EMBER if n == 0 else grey)
    for n in range(3):
        bottom = 108 + 76 * n
        stamp_box(image, 36, bottom, 476, bottom + 62, 14, panel)
        stamp_box(image, 50, bottom + 13, 86, bottom + 49, 9, ICE * 0.7)
        stamp_box(image, 104, bottom + 34, 104 + rng.integers(120, 200), bottom + 44, 5, white)
        stamp_box(image, 104, bottom + 16, 104 + rng.integers(70, 130), bottom + 24, 4, grey)
        stamp_box(image, 400, bottom + 24, 460, bottom + 36, 6, EMBER if n == 1 else white)
    stamp_box(image, 36, 350, 476, 566, 18, panel)
    for n in range(7):
        top = 548 if n == 6 else 400 + rng.integers(20, 120)
        stamp_box(image, 62 + 58 * n, 370, 96 + 58 * n, top, 7, EMBER if n == 6 else ICE)
    stamp_box(image, 36, 596, 250, 634, 8, white)
    stamp_box(image, 36, 648, 150, 660, 6, grey)
    stamp_box(image, 36, 690, 476, 930, 26, EMBER * 0.92)
    stamp_box(image, 318, 734, 462, 878, 72, white, 0.14)
    stamp_box(image, 64, 836, 122, 880, 9, (1.0, 0.86, 0.6))
    for group in range(4):
        for dot in range(4):
            left = 64 + 98 * group + 15 * dot
            stamp_box(image, left, 770, left + 9, 779, 4.5, white)
    stamp_box(image, 64, 724, 210, 736, 6, white, 0.8)
    stamp_box(image, 36, 954, 84, 1002, 24, ICE * 0.8)
    stamp_box(image, 100, 982, 270, 996, 7, white)
    stamp_box(image, 100, 960, 210, 970, 5, grey)

    # The components: controls, a chart, a form.
    third = size / 3
    for n in range(3):
        stamp_box(image, 512, n * third, size, (n + 1) * third, 0, panel)
    stamp_box(image, 560, 900, 800, 964, 32, EMBER)
    stamp_box(image, 628, 926, 732, 938, 6, white)
    stamp_box(image, 560, 800, 800, 864, 32, ICE)
    stamp_box(image, 564, 804, 796, 860, 28, panel)
    stamp_box(image, 628, 826, 732, 838, 6, ICE)
    stamp_box(image, 850, 912, 960, 952, 20, ICE)
    stamp_box(image, 924, 916, 956, 948, 16, white)
    stamp_box(image, 560, 736, 960, 744, 4, grey)
    stamp_box(image, 560, 736, 770, 744, 4, ICE)
    stamp_box(image, 754, 724, 786, 756, 16, white)

    stamp_box(image, 560, 630, 760, 644, 7, white)
    stamp_box(image, 560, 604, 680, 614, 5, grey)
    line = np.zeros((size, size), dtype=np.float32)
    points = [(560 + 66 * n, 400 + 22 * n + rng.integers(-28, 28)) for n in range(7)]
    for start, end in zip(points, points[1:]):
        stamp_segment(line, start, end, 2.5)
    image += (np.asarray(ICE) - image) * line[..., None]
    x, y = points[-1]
    stamp_box(image, x - 11, y - 11, x + 11, y + 11, 11, EMBER)

    for n in range(2):
        bottom = 196 - 96 * n
        stamp_box(image, 560, bottom + 62, 690, bottom + 72, 5, grey)
        stamp_box(image, 560, bottom, 960, bottom + 52, 12, ICE * 0.8)
        stamp_box(image, 563, bottom + 3, 957, bottom + 49, 9, panel)
        stamp_box(image, 580, bottom + 21, 580 + rng.integers(120, 260), bottom + 31, 5, white)
    stamp_box(image, 800, 26, 960, 76, 25, EMBER)
    return {"emissive": save_image("ScreenGlow", image, True)}


def cabin_textures(rng, cabins=16, width=512, height=64):
    """A deck of cabins from outside: painted wall, the handrail, a window
    per cabin, most of them lit. It tiles along the ship."""
    colour = np.empty((height, width, 3), dtype=np.float32)
    colour[:] = (0.7, 0.74, 0.79)
    lights = np.zeros_like(colour)
    pitch = width / cabins
    for n in range(cabins):
        left = n * pitch + 7
        lit = rng.random() < 0.7
        stamp_box(colour, left, 19, left + 18, 47, 3, (0.4, 0.28, 0.14) if lit else (0.02, 0.03, 0.045))
        if lit:
            stamp_box(lights, left, 19, left + 18, 47, 3, (1.0, 0.72, 0.4))
    colour[8:10] = (0.22, 0.25, 0.29)
    # In the shade of the deck above.
    colour[54:] *= 0.62
    return {
        "color": save_image("CabinColor", colour, True),
        "emissive": save_image("CabinGlow", lights, True),
    }


def paint_textures(rng, size=256):
    """Painted steel, hosed down often: only the roughness varies."""
    shape = (size, size)
    roughness = 0.42 + 0.24 * (fractal(shape, (4, 4), 4, rng) - 0.5) + 0.1 * (value_noise(shape, (64, 3), rng) - 0.5)
    return {"surface": save_image("PaintSurface", roughness_metal(roughness, np.zeros(shape, np.float32)), False)}


def water_textures(rng, size=512):
    """Ripples for the sea. The slopes wrap, so the map tiles."""
    height = fractal((size, size), (6, 6), 3, rng)
    slope_x = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    slope_y = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    normal = np.dstack((-slope_x * 12, -slope_y * 12, np.ones_like(height)))
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    return {"normal": save_image("WaterNormal", normal * 0.5 + 0.5, False)}


def flow_textures(size=256):
    """Light that runs along the route: a bright head at the start of V, a
    tail that fades behind it, and over again."""
    along = ((np.arange(size, dtype=np.float32) + 0.5) / size)[:, None, None]
    return {"emissive": save_image("RailFlow", np.broadcast_to((0.22 + 0.78 * (1 - along) ** 3) * ICE, (size, 8, 3)), True)}


# --- Meshes -------------------------------------------------------------------


def circle(radius, z, count=32, centre=(0, 0), squash=1.0):
    """Ring of points at height z, counter-clockwise from above; squash < 1
    flattens it into an oval that is longer along X."""
    return [
        Vector((
            centre[0] + radius * math.cos(math.tau * k / count),
            centre[1] + radius * squash * math.sin(math.tau * k / count),
            z,
        ))
        for k in range(count)
    ]


def rounded_rectangle(width, height, radius, z, centre=(0, 0), steps=5):
    points = []
    for corner, (side_x, side_y) in enumerate(((1, -1), (1, 1), (-1, 1), (-1, -1))):
        for step in range(steps + 1):
            angle = math.pi / 2 * (corner - 1 + step / steps)
            points.append(Vector((
                centre[0] + side_x * (width / 2 - radius) + radius * math.cos(angle),
                centre[1] + side_y * (height / 2 - radius) + radius * math.sin(angle),
                z,
            )))
    return points


def ship_plan(length, beam, z, shift=0.0, bow=0.32, sharp=1.8, stern=0.1, transom=0.6, count=20):
    """Outline of a hull or a deckhouse from above, counter-clockwise, the bow
    along +X. `bow` and `stern` are the fractions of the length over which it
    narrows: to a point, the sharper the higher `sharp`, and to a transom
    that is `transom` of the beam."""

    def half(s):
        if s < stern:
            return beam / 2 * (transom + (1 - transom) * math.sin(s / stern * math.pi / 2))
        if s > 1 - bow:
            return beam / 2 * (1 - ((s - 1 + bow) / bow) ** sharp)
        return beam / 2

    side = [((k / (count - 1) - 0.5) * length + shift, half(k / (count - 1))) for k in range(count)]
    return [Vector((x, -y, z)) for x, y in side] + [Vector((x, y, z)) for x, y in reversed(side[:-1])]


class Sculpt:
    """A mesh in the making. Shapes land in it smooth-shaded and painted with
    a material slot, placed by `frame`."""

    def __init__(self):
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.verify()
        self.frame = Matrix.Identity(4)

    def _paint(self, before, slot):
        for face in set(self.bm.faces) - before:
            face.material_index = slot
            face.smooth = True

    def box(self, slot, size, centre, bevel=0.0, turn=None):
        before = set(self.bm.faces)
        matrix = self.frame @ Matrix.Translation(centre)
        if turn is not None:
            matrix = matrix @ turn
        cube = bmesh.ops.create_cube(self.bm, size=1.0, matrix=matrix @ Matrix.Diagonal((*size, 1)))
        if bevel:
            edges = list({edge for vert in cube["verts"] for edge in vert.link_edges})
            bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=2, profile=0.5, affect="EDGES")
        self._paint(before, slot)

    def strut(self, slot, start, end, thickness):
        """A square bar from one point to another."""
        start, end = Vector(start), Vector(end)
        along = end - start
        turn = along.to_track_quat("Z", "Y").to_matrix().to_4x4()
        self.box(slot, (thickness, thickness, along.length), (start + end) / 2, turn=turn)

    def cylinder(self, slot, bottom, top, depth, centre, segments=24):
        before = set(self.bm.faces)
        bmesh.ops.create_cone(
            self.bm, cap_ends=True, segments=segments, radius1=bottom, radius2=top, depth=depth,
            matrix=self.frame @ Matrix.Translation(centre),
        )
        self._paint(before, slot)

    def ball(self, slot, radius, centre):
        before = set(self.bm.faces)
        bmesh.ops.create_icosphere(self.bm, subdivisions=2, radius=radius, matrix=self.frame @ Matrix.Translation(centre))
        self._paint(before, slot)

    def loft(self, slot, rings, cap=None, tile=None, vs=None):
        """Skin over rings of points, capped at both ends. The rings are as
        long as each other and counter-clockwise seen from the next one.
        `slot` is one material, or one per band between two rings. With
        `tile` the skin gets UVs: u runs round the first ring, in units of
        `tile`, and v takes `vs`, one per ring."""
        loops = [[self.bm.verts.new(self.frame @ point) for point in ring] for ring in rings]
        count = len(rings[0])
        slots = [slot] * (len(rings) - 1) if isinstance(slot, int) else slot
        if tile:
            arc = [0.0]
            for k in range(count):
                arc.append(arc[-1] + (rings[0][(k + 1) % count] - rings[0][k]).length / tile)
        for band, (low, high) in enumerate(zip(loops, loops[1:])):
            for k in range(count):
                j = (k + 1) % count
                face = self.bm.faces.new((low[k], low[j], high[j], high[k]))
                face.material_index = slots[band]
                face.smooth = True
                if tile:
                    corners = ((arc[k], vs[band]), (arc[k + 1], vs[band]), (arc[k + 1], vs[band + 1]), (arc[k], vs[band + 1]))
                    for loop, corner in zip(face.loops, corners):
                        loop[self.uv].uv = corner
        self.bm.faces.new(loops[0][::-1]).material_index = slots[0] if cap is None else cap
        self.bm.faces.new(loops[-1]).material_index = slots[-1] if cap is None else cap

    def sweep(self, slot, points, width, height, side=None, tile=None):
        """A bar of rectangular section along a path. Its width lies along
        `side`, or level where there is none. With `tile` it gets UVs whose v
        runs along the path, in units of `tile`."""
        points = [Vector(point) for point in points]
        rings, lengths = [], [0.0]
        for i, point in enumerate(points):
            ahead = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            across = (ahead.cross(UP) if side is None else Vector(side)).normalized()
            up = across.cross(ahead)
            rings.append([
                point + across * (a * width / 2) + up * (b * height / 2) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))
            ])
            if i:
                lengths.append(lengths[-1] + (point - points[i - 1]).length)
        if tile:
            self.loft(slot, rings, tile=1.0, vs=[length / tile for length in lengths])
        else:
            self.loft(slot, rings)

    def quad(self, slot, corners, uvs=((0, 0), (1, 0), (1, 1), (0, 1))):
        """A flat panel for a texture, counter-clockwise seen from its front."""
        face = self.bm.faces.new([self.bm.verts.new(self.frame @ Vector(corner)) for corner in corners])
        face.material_index = slot
        for loop, corner in zip(face.loops, uvs):
            loop[self.uv].uv = corner

    def mesh(self, name, *materials):
        return make_mesh(name, self.bm, *materials)


def link_crisp(name, sculpt, materials, parent, location=(0, 0, 0)):
    obj = link_object(name, sculpt.mesh(name, *materials), parent, location)
    crisp_normals(obj)
    return obj


def build_deck():
    """Station deck: textured top, chamfered edge with a band of light."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    top = hexagon(bm, DECK_RADIUS - 0.05, 0.0)
    lip = hexagon(bm, DECK_RADIUS, -0.05)
    band = hexagon(bm, DECK_RADIUS, -0.11)
    bottom = hexagon(bm, DECK_RADIUS - 0.18, -0.3)
    for loop in bm.faces.new(top).loops:
        loop[uv].uv = (loop.vert.co.xy / (2 * DECK_EXTENT)) + Vector((0.5, 0.5))
    for lower, upper, slot in ((lip, top, 1), (band, lip, 2), (bottom, band, 1)):
        for k in range(6):
            j = (k + 1) % 6
            bm.faces.new((lower[k], lower[j], upper[j], upper[k])).material_index = slot
    bm.faces.new(bottom[::-1]).material_index = 1
    return bm


def build_fading(name, colour, rings, count, fan=False):
    """Surface of revolution round Z that carries its colour, and how solid it
    is, in a colour attribute: `rings` are (radius, z, solidity). With `fan`
    the first ring is closed by a disc."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    paint = bm.loops.layers.float_color.new("Paint")
    tint = srgb(colour)[:3]
    loops = [
        [bm.verts.new((radius * math.cos(math.tau * k / count), radius * math.sin(math.tau * k / count), z)) for k in range(count)]
        for radius, z, _ in rings
    ]
    faces = [(loops[0], [rings[0][2]] * count)] if fan else []
    for band in range(len(rings) - 1):
        for k in range(count):
            j = (k + 1) % count
            faces.append((
                (loops[band][k], loops[band + 1][k], loops[band + 1][j], loops[band][j]),
                (rings[band][2], rings[band + 1][2], rings[band + 1][2], rings[band][2]),
            ))
    for verts, solidity in faces:
        for loop, value in zip(bm.faces.new(verts).loops, solidity):
            loop[paint] = (*tint, value)
            loop[uv].uv = loop.vert.co.xy / 5
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.color_attributes.active_color_name = "Paint"
    mesh.color_attributes.render_color_index = 0
    return mesh


# --- Stations -----------------------------------------------------------------
# Each is built as seen from the front, the camera on -Y, around the middle of
# its deck; the ones on the water around the point of the sea they stand at.


def build_bank(station, m):
    """Today: the control tower of the home page, its core and two guardrails."""
    link_object("Tower", make_mesh("Tower", build_tower(), m.tower, m.tower_cap), station)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.3)
    link_object("Core", make_mesh("Core", bm, m.ember), station, (0, 0, TOWER_HEIGHT + 0.55))
    gate = make_mesh("Gate", build_gate(), m.brushed, m.ring_glow)
    for i, (radius, tilt, heading) in enumerate(((1.7, 15, 10), (2.2, -12, 70))):
        band = build_band(radius, 0.04, 0.014, 72, round(math.tau * radius / 0.5))
        ring = link_object(f"Ring{i + 1}", make_mesh(f"Ring{i + 1}", band, m.brushed, m.ring_glow), station, (0, 0, 2.5))
        ring.rotation_euler = (math.radians(tilt), 0, math.radians(heading))
        for g in range(2):
            angle = math.radians(40 + 90 * i + 180 * g)
            # Raised so that its bottom bar sits on the ring.
            location = (radius * math.cos(angle), radius * math.sin(angle), GATE_SCALE * GATE_RADIUS * math.cos(math.pi / 6))
            arch = link_object(f"Gate{i + 1}{'ab'[g]}", gate, ring, location)
            arch.rotation_euler = (0, 0, angle)
            arch.scale = (GATE_SCALE, GATE_SCALE, GATE_SCALE)


def build_datacentre(station, m):
    """The platform years: a row of server racks, all of them up."""
    casing, front, glow, brushed = range(4)
    s = Sculpt()
    for i in range(5):
        angle = math.radians(90 + 27 * (i - 2))
        # Round the back of the deck, each rack facing its middle.
        s.frame = Matrix.Translation((1.45 * math.cos(angle), 1.45 * math.sin(angle), 0)) @ Matrix.Rotation(angle - math.pi / 2, 4, "Z")
        s.box(brushed, (0.72, 0.62, 0.06), (0, 0, 0.03))
        s.box(casing, (0.68, 0.58, 2.04), (0, 0, 1.08), bevel=0.03)
        s.box(casing, (0.5, 0.4, 0.05), (0, 0, 2.12), bevel=0.012)
        s.box(glow, (0.6, 0.014, 0.022), (0, -0.315, 0.08))
        left = (i % 4) / 4
        s.quad(
            front,
            ((-0.3, -0.2935, 0.14), (0.3, -0.2935, 0.14), (0.3, -0.2935, 2.02), (-0.3, -0.2935, 2.02)),
            ((left, 0), (left + 0.25, 0), (left + 0.25, 1), (left, 1)),
        )
    link_crisp("Racks", s, (m.casing, m.rack_front, m.ring_glow, m.brushed), station)


def build_abroad(station, m):
    """The Spanish platform: a globe on its stand, with a pin in it."""
    brushed, glow = range(2)
    centre = Vector((0, 0, 1.78))
    s = Sculpt()
    s.loft(brushed, [circle(0.68, 0, 6), circle(0.68, 0.08, 6), circle(0.5, 0.3, 6), circle(0.5, 0.36, 6)])
    s.loft(glow, [circle(0.38, 0.36, 24), circle(0.38, 0.375, 24)])
    s.cylinder(brushed, 0.06, 0.05, 0.36, (0, 0, 0.52))
    # The stand holds the globe by its poles: an arc from under it, round one side, to over it.
    reach = 1.1
    arc = [centre + reach * Vector((math.sin(a), 0, -math.cos(a))) for a in np.linspace(math.radians(-10), math.radians(190), 44)]
    s.sweep(brushed, arc, 0.07, 0.05, side=(0, 1, 0))
    for pole in (-1, 1):
        s.cylinder(brushed, 0.025, 0.025, 0.14, (0, 0, centre.z + pole * 1.02))
    link_crisp("Stand", s, (m.brushed, m.ring_glow), station)

    # The sphere takes the first material, the pin in it the second.
    pin = 1
    g = Sculpt()
    bmesh.ops.create_uvsphere(g.bm, u_segments=48, v_segments=24, radius=0.95, calc_uvs=True)
    for face in g.bm.faces:
        face.smooth = True
    latitude, longitude = math.radians(36), math.radians(24)
    out = Vector((math.cos(latitude) * math.sin(longitude), -math.cos(latitude) * math.cos(longitude), math.sin(latitude)))
    g.frame = Matrix.Translation(out * 0.95) @ out.to_track_quat("Z", "Y").to_matrix().to_4x4()
    g.loft(pin, [circle(0.14, 0.004, 24), circle(0.14, 0.01, 24)])
    g.cylinder(pin, 0.006, 0.065, 0.22, (0, 0, 0.11), segments=16)
    g.ball(pin, 0.085, (0, 0, 0.27))
    link_object("Globe", g.mesh("Globe", m.globe, m.ember), station, centre)


def build_slab(width, height, depth, radius, uvs):
    """A device lying on its back: rounded body, its whole face a screen that
    shows the part of the screen texture inside `uvs` (left, bottom, right, top)."""
    body, screen = range(2)
    chamfer = depth / 4
    s = Sculpt()
    s.loft(body, [
        rounded_rectangle(width - 2 * chamfer, height - 2 * chamfer, radius - chamfer, 0),
        rounded_rectangle(width, height, radius, chamfer),
        rounded_rectangle(width, height, radius, depth - chamfer),
        rounded_rectangle(width - 2 * chamfer, height - 2 * chamfer, radius - chamfer, depth),
    ])
    x, y = width / 2 - 0.3 * radius, height / 2 - 0.3 * radius
    left, bottom, right, top = uvs
    s.quad(
        screen,
        ((-x, -y, depth + 0.004), (x, -y, depth + 0.004), (x, y, depth + 0.004), (-x, y, depth + 0.004)),
        ((left, bottom), (right, bottom), (right, top), (left, top)),
    )
    return s


def build_banking(station, m):
    """The banking years: the app on a phone as tall as the guide, and the
    components it is built from, loose beside it."""
    s = Sculpt()
    s.loft(0, [rounded_rectangle(1.3, 0.62, 0.12, 0), rounded_rectangle(1.3, 0.62, 0.12, 0.1), rounded_rectangle(1.16, 0.48, 0.1, 0.16)])
    s.loft(1, [rounded_rectangle(1.2, 0.52, 0.11, 0.1), rounded_rectangle(1.2, 0.52, 0.11, 0.118)])
    link_crisp("Dock", s, (m.brushed, m.ring_glow), station, (0.15, 0.4, 0))

    phone = link_crisp("Phone", build_slab(1.5, 3.0, 0.13, 0.2, (0, 0, 0.5, 1)), (m.casing, m.screen), station, (0.15, 0.43, 1.6))
    phone.rotation_euler = (math.radians(81), 0, math.radians(-6))
    for i, (location, turn) in enumerate((((-1.42, 0.1, 2.28), 20), ((-1.6, -0.3, 1.56), 27), ((-1.36, 0.0, 0.86), 16))):
        tile = build_slab(0.9, 0.6, 0.035, 0.07, (0.5, (2 - i) / 3, 1, (3 - i) / 3))
        obj = link_crisp(f"Tile{i + 1}", tile, (m.casing, m.screen), station, location)
        obj.rotation_euler = (math.radians(84), 0, math.radians(turn))


def build_liner():
    """Cruise ship: five decks of cabins, bridge, funnel, domes and boats."""
    light, dark, cabins, signal, trim, glass = range(6)
    length, beam = 6.2, 1.0
    s = Sculpt()
    boot, sheer = ship_plan(length * 0.97, beam * 0.94, 0.07), ship_plan(length, beam, 0.52, shift=0.04)
    s.loft(
        [dark, dark, light, signal, light],
        [
            ship_plan(length * 0.9, beam * 0.62, -0.32, bow=0.38),
            ship_plan(length * 0.965, beam * 0.92, -0.02),
            boot,
            # A stripe along the side, between the waterline and the deck.
            *([low.lerp(high, t) for low, high in zip(boot, sheer)] for t in (0.5, 0.61)),
            sheer,
        ],
        cap=light, tile=1.5, vs=(0, 0.2, 0.26, 0.41, 0.45, 0.56),
    )
    for level in range(5):
        z = 0.52 + 0.25 * level
        # Each deck is shorter than the one below, more at the bow than at the stern.
        house = dict(shift=-0.2 - 0.11 * level, bow=0.2, sharp=2.6, stern=0.06, transom=0.86)
        long, wide = 5.1 - 0.36 * level, beam * (0.9 - 0.035 * level)
        s.loft(light, [ship_plan(long + 0.06, wide + 0.06, z, **house), ship_plan(long + 0.06, wide + 0.06, z + 0.03, **house)])
        s.loft(
            cabins, [ship_plan(long, wide, z + 0.03, **house), ship_plan(long, wide, z + 0.25, **house)],
            cap=light, tile=CABIN_TILE, vs=(0, 1),
        )
    top = 0.52 + 0.25 * 5
    # The bridge spans the ship at the front of the top deck, wings over the side.
    s.box(light, (0.26, beam * 1.06, 0.17), (0.95, 0, top - 0.14), bevel=0.03)
    s.quad(glass, ((1.0825, -0.49, top - 0.17), (1.0825, 0.49, top - 0.17), (1.0825, 0.49, top - 0.1), (1.0825, -0.49, top - 0.1)))
    s.loft(
        [signal, trim],
        [circle(0.33, top, 24, (-1.0, 0), 0.55), circle(0.29, top + 0.42, 24, (-1.1, 0), 0.52), circle(0.27, top + 0.52, 24, (-1.13, 0), 0.5)],
        cap=trim,
    )
    for x, y in ((0.35, 0.2), (0.35, -0.2), (-1.9, 0)):
        s.ball(light, 0.1, (x, y, top + 0.06))
    s.cylinder(trim, 0.012, 0.012, 0.4, (0.72, 0, top + 0.2), segments=8)
    s.box(trim, (0.03, 0.34, 0.03), (0.72, 0, top + 0.3))
    for side in (-1, 1):
        for n in range(7):
            s.box(signal, (0.25, 0.085, 0.085), (-1.65 + 0.46 * n, side * 0.485, 0.9), bevel=0.03)
    return s


def build_cruise(station, m):
    """The years at the cruise line: the ship, alongside."""
    liner = link_crisp(
        "Liner", build_liner(), (m.hull_light, m.hull_dark, m.cabins, m.signal, m.casing, m.glass), station, (-0.1, 0.95, 0)
    )
    liner.rotation_euler = (0, 0, math.radians(-13))
    s = Sculpt()
    for x in (-0.55, 0.0, 0.55):
        s.cylinder(0, 0.06, 0.05, 0.16, (1.15 + x, -0.72, QUAY_HEIGHT + 0.08), segments=12)
        s.cylinder(0, 0.08, 0.08, 0.03, (1.15 + x, -0.72, QUAY_HEIGHT + 0.175), segments=12)
    link_crisp("Bollards", s, (m.casing,), station)


def build_frigate():
    """Navy ship: low grey hull, sloped deckhouses, mast with its radar, pad at the stern."""
    grey, dark, glass, glow = range(4)
    length, beam = 5.0, 0.66
    s = Sculpt()
    s.loft(
        [dark, grey],
        [
            ship_plan(length * 0.9, beam * 0.5, -0.26, bow=0.45),
            ship_plan(length * 0.96, beam * 0.86, 0.03, bow=0.45, sharp=1.6),
            ship_plan(length, beam, 0.44, shift=0.05, bow=0.48, sharp=1.5, transom=0.8),
        ],
        cap=dark, tile=1.5, vs=(0, 0.2, 0.5),
    )

    def house(long, wide, low, high, shift, slot=grey, lean=0.07):
        plan = dict(shift=shift, bow=0.25, sharp=2.2, stern=0.05, transom=0.9)
        s.loft(slot, [ship_plan(long, wide, low, **plan), ship_plan(long - 2 * lean, wide - 2 * lean, high, **plan)])

    house(1.5, 0.56, 0.44, 0.82, 0.55)
    house(0.72, 0.44, 0.82, 1.04, 0.72)
    house(0.75, 0.47, 0.9, 0.97, 0.72, glass, 0)
    house(1.1, 0.52, 0.44, 0.8, -0.78)
    house(0.42, 0.32, 0.8, 1.1, -0.5)
    house(0.34, 0.25, 1.1, 1.14, -0.5, dark, 0)
    s.loft(grey, [rounded_rectangle(0.26, 0.22, 0.04, 1.04, (0.62, 0)), rounded_rectangle(0.1, 0.09, 0.02, 1.9, (0.62, 0))])
    s.box(dark, (0.03, 0.4, 0.17), (0.71, 0, 1.52))
    s.box(grey, (0.025, 0.62, 0.025), (0.62, 0, 1.72))
    s.ball(grey, 0.105, (0.62, 0, 1.96))
    s.box(dark, (0.34, 0.24, 0.05), (1.55, 0, 0.465), bevel=0.012)
    s.cylinder(grey, 0.07, 0.06, 0.1, (1.55, 0, 0.53), segments=12)
    # The landing pad at the stern: a circle round an H.
    pad = Vector((-1.92, 0, 0.449))
    ring = circle(0.21, pad.z, 28, (pad.x, 0))
    s.sweep(glow, ring + ring[:1], 0.02, 0.008)
    for size, at in (((0.022, 0.16, 0.008), (0.06, 0, 0)), ((0.022, 0.16, 0.008), (-0.06, 0, 0)), ((0.12, 0.022, 0.008), (0, 0, 0))):
        s.box(glow, size, pad + Vector(at))
    return s


def build_crane(s, signal, casing, glow, height, reach, load):
    """Tower crane with its jib along +Y, holding a crate at the height `load`."""
    half = 0.11
    corners = [(a * half, b * half) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    s.box(casing, (0.42, 0.42, 0.08), (0, 0, 0.04), bevel=0.015)
    for corner in corners:
        s.strut(signal, (*corner, 0.08), (*corner, height), 0.036)
    bays = 8
    step = (height - 0.08) / bays
    for bay in range(bays):
        low = 0.08 + bay * step
        for side in range(4):
            start, end = corners[side], corners[(side + 1) % 4]
            if bay % 2:
                start, end = end, start
            s.strut(signal, (*start, low), (*end, low + step), 0.02)
    s.cylinder(casing, 0.18, 0.18, 0.07, (0, 0, height + 0.035))
    s.box(casing, (0.26, 0.22, 0.22), (0.2, 0.2, height - 0.13), bevel=0.02)
    apex = Vector((0, 0, height + 0.62))
    s.strut(signal, (0, 0, height + 0.07), apex, 0.045)
    s.ball(glow, 0.045, apex + Vector((0, 0, 0.03)))

    # The jib: two chords below and one above, laced together, tied to the apex.
    chord, tail = height + 0.1, -0.85

    def upper(at):
        return chord + 0.04 + 0.26 * (1 - at / reach)

    for a in (-1, 1):
        s.strut(signal, (a * 0.09, tail, chord), (a * 0.09, reach, chord), 0.028)
    s.strut(signal, (0, 0, upper(0)), (0, reach, upper(reach)), 0.028)
    laces = 11
    for n in range(laces):
        start, end = n * reach / laces, (n + 1) * reach / laces
        middle = (start + end) / 2
        s.strut(signal, (-0.09, start, chord), (0, middle, upper(middle)), 0.016)
        s.strut(signal, (0.09, end, chord), (0, middle, upper(middle)), 0.016)
    s.strut(casing, apex, (0, 0.62 * reach, upper(0.62 * reach)), 0.012)
    s.strut(casing, apex, (0, tail + 0.1, chord), 0.012)
    s.box(casing, (0.3, 0.38, 0.24), (0, tail + 0.22, chord - 0.1), bevel=0.02)

    hook = 0.72 * reach
    s.box(casing, (0.22, 0.15, 0.05), (0, hook, chord - 0.04))
    s.strut(casing, (0, hook, chord - 0.06), (0, hook, load + 0.3), 0.01)
    s.box(signal, (0.08, 0.08, 0.08), (0, hook, load + 0.27), bevel=0.012)
    s.box(casing, (0.36, 0.36, 0.28), (0, hook, load + 0.1), bevel=0.02)
    s.box(glow, (0.365, 0.365, 0.016), (0, hook, load + 0.1))


def build_shipyard(station, m):
    """The shipyard years: a navy ship being fitted out, and on the quay a
    crane stacking the spare parts for it."""
    frigate = link_crisp("Frigate", build_frigate(), (m.hull_grey, m.hull_dark, m.glass, m.ring_glow), station, (0.5, 0.9, 0))
    frigate.rotation_euler = (0, 0, math.radians(190))
    signal, casing, glow, light = range(4)
    s = Sculpt()
    # The crane works along the quay, where its jib shows side on.
    s.frame = Matrix.Translation((-1.25, -1.35, QUAY_HEIGHT)) @ Matrix.Rotation(-math.pi / 2, 4, "Z")
    build_crane(s, signal, casing, glow, 3.0, 2.4, 1.0)
    for x, y, turn in ((0.48, -1.35, 8), (0.56, -1.82, -14)):
        s.frame = Matrix.Translation((x, y, QUAY_HEIGHT + 0.15)) @ Matrix.Rotation(math.radians(turn), 4, "Z")
        s.box(casing, (0.38, 0.38, 0.3), (0, 0, 0), bevel=0.02)
        s.box(light, (0.385, 0.385, 0.016), (0, 0, 0))
    link_crisp("Yard", s, (m.signal, m.casing, m.ember, m.ring_glow), station)


def build_beacon(station, m):
    """Where it started: a beacon for the ships, its light turning."""
    light, signal, casing, lantern, brushed = range(5)
    centre = (-0.3, 0.3)
    foot = QUAY_HEIGHT
    s = Sculpt()
    s.loft(brushed, [circle(0.64, foot, centre=centre), circle(0.64, foot + 0.1, centre=centre), circle(0.52, foot + 0.16, centre=centre)])
    heights = [foot + 0.16 + 0.52 * n for n in range(6)]
    s.loft(
        [light, signal, light, signal, light],
        [circle(0.44 - 0.032 * n, z, centre=centre) for n, z in enumerate(heights)],
        tile=1.0, vs=heights,
    )
    top = heights[-1]
    s.loft(casing, [circle(0.4, top, centre=centre), circle(0.52, top + 0.04, centre=centre), circle(0.52, top + 0.07, centre=centre)])
    rail = circle(0.5, top + 0.26, 24, centre)
    s.sweep(casing, rail + rail[:1], 0.014, 0.014)
    for post in circle(0.5, top + 0.165, 12, centre):
        s.cylinder(casing, 0.007, 0.007, 0.19, post, segments=6)
    s.loft(lantern, [circle(0.23, top + 0.07, 16, centre), circle(0.23, top + 0.52, 16, centre)])
    for bar in circle(0.235, top + 0.295, 8, centre):
        s.box(casing, (0.02, 0.02, 0.45), bar)
    s.loft(casing, [circle(0.32, top + 0.52, centre=centre), circle(0.29, top + 0.57, centre=centre), circle(0.03, top + 0.84, centre=centre)])
    s.cylinder(casing, 0.008, 0.008, 0.3, (*centre, top + 0.98), segments=6)
    s.ball(lantern, 0.03, (*centre, top + 1.14))
    s.box(casing, (0.17, 0.05, 0.32), (centre[0], centre[1] - 0.43, foot + 0.32), bevel=0.012)
    for n in (1, 2, 3):
        s.box(casing, (0.07, 0.04, 0.11), (centre[0], centre[1] - 0.425 + 0.032 * n, foot + 0.45 + 0.52 * n), bevel=0.01)
    link_crisp("Beacon", s, (m.hull_light, m.signal, m.casing, m.lantern, m.brushed), station)

    # Two beams from the lantern, thinning out with the distance. The lamp
    # lies on its side, so the axis the beams run along is level.
    beams = build_fading("Lamp", BEAM, [(0.65, -5, 0.0), (0.05, -0.3, 0.55), (0.05, 0.3, 0.55), (0.65, 5, 0.0)], 20)
    beams.materials.append(m.beam)
    lamp = link_object("Lamp", beams, station, (*centre, top + 0.3))
    lamp.rotation_euler = (0, math.pi / 2, 0)


def build_rails(docks):
    """The route: a rail from each station to the next, level where it leaves
    one deck and where it lands on the other."""
    s = Sculpt()
    for start, end in ROUTE:
        (first, first_radius), (last, last_radius) = docks[start], docks[end]
        heading = (last - first).to_2d().normalized().to_3d()
        first = first + heading * (first_radius - 0.25) + Vector((0, 0, 0.03))
        last = last - heading * (last_radius - 0.25) + Vector((0, 0, 0.03))
        reach = 0.45 * (last - first).to_2d().length
        path = interpolate_bezier(first, first + heading * reach, last - heading * reach, last, 29)
        s.sweep(0, path, 0.3, 0.05)
        s.sweep(1, [point + Vector((0, 0, 0.03)) for point in path], 0.1, 0.014, tile=2.4)
    return s


# The stations in the order of the page, from today back to 2015: what stands
# there, where, the azimuth and elevation its camera looks from, the middle of
# its quay if it is on the water, and where the guide lands. A station is
# turned to face its camera.
STATIONS = (
    (build_bank, (1.0, 30.0, 13.5), 22, 13, None, (1.3, -1.3)),
    (build_datacentre, (-7.5, 23.0, 10.0), -24, 19, None, (0.2, -1.0)),
    (build_abroad, (7.0, 21.5, 9.0), 18, 15, None, (-1.3, -0.9)),
    (build_banking, (2.5, 12.0, 5.5), -16, 13, None, (1.45, -0.7)),
    (build_cruise, (-7.0, 5.0, 0.0), 26, 19, (1.15, -1.55), (1.15, -1.85)),
    (build_shipyard, (6.5, -2.0, 0.0), -26, 20, (-0.3, -1.6), (-0.2, -2.25)),
    (build_beacon, (-5.0, -9.0, 0.0), 20, 15, (0.0, 0.0), (0.65, -0.55)),
)
# Which stations a rail joins. The globe is a branch off the data centre: the
# two roles ran side by side.
ROUTE = ((0, 1), (1, 2), (1, 3), (3, 4), (4, 5), (5, 6))
# The last stop looks at the whole route: azimuth and elevation.
OVERVIEW = (8, 30)
END = len(STATIONS) * BEAT
# Meshes the camera does not have to fit in: the beams of the beacon sweep far out.
UNFRAMED = {"Lamp"}


# --- Scene --------------------------------------------------------------------


def paint_with_attribute(material):
    """The colour of the material and how solid it is come from the colour
    attribute of the mesh. The exporter leaves an attribute behind when only
    the alpha uses it."""
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    attribute = nodes.new("ShaderNodeVertexColor")
    attribute.layer_name = "Paint"
    links.new(attribute.outputs["Color"], shader.inputs["Base Color"])
    links.new(attribute.outputs["Alpha"], shader.inputs["Alpha"])
    material.surface_render_method = "BLENDED"
    return material


def build_materials(rng):
    paint = paint_textures(rng)
    cabins = make_material("Cabins", "#B4BDC8", roughness=0.45, textures=cabin_textures(rng))
    next(n for n in cabins.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Emission Strength"].default_value = 1.6
    # A night sea: it mirrors a fifth of what a lit one would, or the light
    # from behind the set would wash over everything that floats on it.
    water = paint_with_attribute(make_material("Water", SEA, roughness=0.28, textures=water_textures(rng)))
    next(n for n in water.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Specular IOR Level"].default_value = 0.1
    return SimpleNamespace(
        deck=make_material("Deck", "#1B2028", textures=deck_textures(rng)),
        edge=make_material("Edge", "#161A20", roughness=0.45, metallic=0.9),
        ring_glow=make_material("RingGlow", "#5C9BE0", emission=1.0),
        tower=make_material("Tower", "#080A0E", textures=tower_textures(rng)),
        tower_cap=make_material("TowerCap", "#161A20", roughness=0.45, metallic=0.9),
        ember=make_material("Ember", "#E8702A", roughness=0.4, emission=2.0),
        brushed=make_material("Brushed", "#33373D", metallic=1.0, textures=brushed_textures(rng)),
        casing=make_material("Casing", "#0B0E13", roughness=0.28, metallic=0.6),
        rack_front=make_material("RackFront", "#101318", roughness=0.35, textures=rack_textures(rng)),
        globe=make_material("Globe", "#050D18", roughness=0.16, textures=globe_textures(rng)),
        screen=make_material("Screen", "#03060B", roughness=0.12, textures=screen_textures(rng)),
        hull_light=make_material("HullLight", "#B4BDC8", textures=paint),
        hull_grey=make_material("HullGrey", "#59626D", textures=paint),
        hull_dark=make_material("HullDark", "#0E1826", roughness=0.5),
        signal=make_material("Signal", "#D4580F", textures=paint),
        cabins=cabins,
        glass=make_material("Glass", "#05080D", roughness=0.08),
        lantern=make_material("Lantern", "#FFD9A0", emission=3.0),
        beam=paint_with_attribute(make_material("Beam", BEAM, roughness=1.0, emission=1.0)),
        water=water,
        rail_glow=make_material("RailGlow", "#BFDCFF", textures=flow_textures()),
        bot_shell=make_material("BotShell", "#A3AEBB", roughness=0.3),
        bot_trim=make_material("BotTrim", "#0B0E13", roughness=0.15),
        bot_glow=make_material("BotGlow", "#E8702A", emission=2.0),
    )


def build_set():
    """Builds everything but the camera; returns the points each station's
    camera has to fit in its view."""
    rng = np.random.default_rng(11)
    m = build_materials(rng)
    deck = make_mesh("Deck", build_deck(), m.deck, m.edge, m.ring_glow)
    pad = make_mesh("Pad", build_band(0.34, 0.035, 0.005, 40, 1), m.ring_glow, m.ring_glow)
    pile = Sculpt()
    pile.cylinder(0, 0.66, 0.7, 0.6, (0, 0, -0.46))
    pile = pile.mesh("Pile", m.casing)

    stations, docks = [], []
    for k, (build, position, azimuth, _, quay, perch) in enumerate(STATIONS):
        station = link_object(f"Station{k}", None, None, position)
        station.rotation_euler = (0, 0, math.radians(azimuth))
        centre = Vector((*quay, QUAY_HEIGHT)) if quay else Vector()
        base = link_object(f"Deck{k}", deck, station, centre)
        if quay:
            base.scale = (QUAY_SCALE, QUAY_SCALE, QUAY_SCALE)
            link_object(f"Pile{k}", pile, station, centre)
        link_object(f"Pad{k}", pad, station, (*perch, centre.z + 0.006))
        build(station, m)
        placed = Matrix.Translation(position) @ Matrix.Rotation(math.radians(azimuth), 4, "Z")
        docks.append((placed @ centre, DECK_RADIUS * (QUAY_SCALE if quay else 1)))
        stations.append(station)

    link_crisp("Rails", build_rails(docks), (m.brushed, m.rail_glow), None)

    sea = build_fading("Sea", SEA, [(12, 0, 1.0), (20, 0, 1.0), (25, 0, 0.75), (29, 0, 0.3), (32, 0, 0.0)], 72, fan=True)
    sea.materials.append(m.water)
    link_object("Sea", sea, None, (0, -2, 0))

    # Hovering over the first pad, where the previews show it. The page only
    # takes its mesh.
    agent = link_object("Agent", make_mesh("Agent", build_agent(), m.bot_shell, m.bot_trim, m.bot_glow))
    crisp_normals(agent)

    bpy.context.view_layer.update()
    agent.matrix_world = bpy.data.objects["Pad0"].matrix_world @ Matrix.Translation((0, 0, 0.6))
    views = []
    for k, station in enumerate(stations):
        points = [
            obj.matrix_world @ Vector(corner)
            for obj in station.children_recursive
            if obj.type == "MESH" and obj.name not in UNFRAMED
            for corner in obj.bound_box
        ]
        # Room for the guide, hovering over its pad.
        points.append(bpy.data.objects[f"Pad{k}"].matrix_world.translation + Vector((0, 0, 1.5)))
        views.append(points)
    return views


def frame_points(points, azimuth, elevation, margin=1.12):
    """Where a camera at that azimuth and elevation stands, and what it aims
    at, to fit the points in its square view."""
    az, el = math.radians(azimuth), math.radians(elevation)
    back = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    right = Vector((math.cos(az), math.sin(az), 0))
    up = back.cross(right)
    aim = sum(points, Vector()) / len(points)
    for _ in range(4):
        offsets = [point - aim for point in points]
        distance = max(
            max(abs(offset.dot(right)), abs(offset.dot(up))) * margin / VIEW + offset.dot(back) for offset in offsets
        )
        # Centre what the camera sees, not the points in space: what is nearer looks larger.
        for axis in (right, up):
            seen = [offset.dot(axis) / (distance - offset.dot(back)) for offset in offsets]
            aim = aim + axis * ((max(seen) + min(seen)) / 2 * distance)
    return aim + back * distance, aim


def build_camera(scene, views):
    """`views` has, per stop, where the camera stands and what it aims at."""
    data = bpy.data.cameras.new("Camera")
    data.lens = LENS
    data.clip_start, data.clip_end = 1, 400
    camera = link_object("Camera", data)
    camera.rotation_mode = "QUATERNION"
    scene.camera = camera

    poses = []
    for stop, (location, aim) in enumerate(views):
        at = stop * BEAT
        poses += [(frame, location, aim) for frame in sorted({max(at - HOLD, 0), min(at + HOLD, END)})]
        if stop + 1 < len(views):
            # Halfway to the next stop it has pulled back and looks at the
            # middle of the leg, where the guide is flying.
            ahead, ahead_aim = views[stop + 1]
            between, middle = (location + ahead) / 2, (aim + ahead_aim) / 2
            poses.append((at + BEAT // 2, between + (between - middle).normalized() * PULL_BACK, middle))
    previous = None
    for at, location, aim in poses:
        rotation = (aim - location).to_track_quat("-Z", "Y")
        if previous and rotation.dot(previous) < 0:
            rotation.negate()
        previous = rotation.copy()
        key(camera, "location", at, location=location)
        key(camera, "rotation_quaternion", at, rotation_quaternion=rotation)


def build_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 0
    scene.frame_end = END
    scene.render.resolution_x = scene.render.resolution_y = 900
    points = build_set()
    views = [frame_points(station, azimuth, elevation) for station, (_, _, azimuth, elevation, _, _) in zip(points, STATIONS)]
    views.append(frame_points([point for station in points for point in station], *OVERVIEW, margin=1.04))
    build_camera(scene, views)
    build_preview_lighting(scene)
    scene.frame_set(0)
    bpy.context.preferences.filepaths.save_version = 0  # no voyage.blend1 next to it
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_PATH))


def render_previews(directory):
    scene = bpy.context.scene
    agent = bpy.data.objects["Agent"]
    for half in range(2 * len(STATIONS) + 1):
        scene.frame_set(half * BEAT // 2)
        # The guide, where it would be: over the pad of the station it left last.
        pad = bpy.data.objects[f"Pad{min(half // 2, len(STATIONS) - 1)}"]
        agent.matrix_world = pad.matrix_world @ Matrix.Translation((0, 0, 0.6))
        name = f"flight-{half // 2}" if half % 2 else f"stop-{half // 2}"
        scene.render.filepath = str(Path(directory) / f"{name}.png")
        bpy.ops.render.render(write_still=True)


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if "--export-only" not in args:
        build_scene()
    export_glb(GLB_PATH, export_all_vertex_colors=False)
    if "--preview" in args:
        render_previews(args[args.index("--preview") + 1])


main()
