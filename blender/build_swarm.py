"""Governed-swarm set for the home page scroll story.

A control tower on a hexagonal platform, guardrail rings with gates, and the
quality seal that closes the story. The scene is generated from this file,
textures included, so it is reproducible and reviewable as code. The website loads
public/models/swarm.glb, scrubs its animation with the scroll position and
flies the swarm of agents itself (src/components/three/swarmScene.ts).

  # rebuild everything from code: blender/swarm.blend + public/models/swarm.glb
  blender -b -P blender/build_swarm.py

  # after editing swarm.blend by hand in Blender, re-export only the .glb
  blender -b blender/swarm.blend -P blender/build_swarm.py -- --export-only

  # also render one still per story stop, to check the framing
  blender -b -P blender/build_swarm.py -- --preview /some/dir

Contract with the website, keep it when editing by hand:
- the timeline runs from frame 0 to 192 at 24 fps: four beats of 48 frames,
  one per story step (platform, squads, lean core, guardrails and seal);
- the scene has one camera; its view is square, and what it frames is what
  the page shows;
- the page looks objects up by name: Platform (its "pads" property lists the
  docking points as x, y pairs), Core (it floats above the top of the tower,
  which the page takes to end half a unit below it), Agent (the robot every
  agent is an instance of, facing -Y) and Ring1..3; agents ride the rings
  through the middle of the gates, which are direct children of their ring
  and have a name that starts with Gate;
- the page drives the glow of the materials named Platform, Tower, RingGlow,
  SealGlow and Ember, gives every agent its own colour for what uses BotGlow,
  and hides what the Tower and TowerCap materials draw below the deck:
  nothing else may use those two.
"""

import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
BLEND_PATH = HERE / "swarm.blend"
GLB_PATH = HERE.parent / "public" / "models" / "swarm.glb"

FPS = 24
BEAT = 48
END = 4 * BEAT

# Platform: a hexagonal plate tiled with hexagonal panels, four rings of them
# around the tower socket.
PITCH = 0.9
PANEL_RINGS = 4
PLATE_RADIUS = 4.25
PLATE_THICKNESS = 0.25
SOCKET_RADIUS = 0.72
# Half the side of the square the platform texture covers.
TEXTURE_EXTENT = 4.6

TOWER_RADIUS = 0.55
TOWER_HEIGHT = 4.2
# How much of the tower shows above the platform before it rises.
TOWER_STUB = 0.9

# Guardrail rings: (radius, tilt, direction of the tilt axis), in degrees.
RING_HEIGHT = 2.4
RINGS = ((2.9, 18, 0), (3.55, -15, 40), (4.15, 11, -35))
# Wide enough for an agent to fly through.
GATE_RADIUS = 0.68

SEAL_RADIUS = 0.62
SEAL_HEIGHT = 3.4
SEAL_DISTANCE = 1.0
# The seal faces the camera of the last stop.
SEAL_AZIMUTH = 18

# Colours as display (sRGB) values, the way textures store them.
GRAPHITE = np.array((0.17, 0.195, 0.235), dtype=np.float32)
WORN_METAL = np.array((0.42, 0.45, 0.5), dtype=np.float32)
GUNMETAL = np.array((0.2, 0.215, 0.24), dtype=np.float32)
BLACK_GLASS = np.array((0.03, 0.036, 0.048), dtype=np.float32)
ICE = np.array((0.85, 0.92, 1.0), dtype=np.float32)
EMBER = np.array((1.0, 0.5, 0.2), dtype=np.float32)


# --- Textures ---------------------------------------------------------------
# Painted with numpy rather than baked: every map lines up with the UVs by
# construction and the build stays a few seconds long.


def smooth(edge0, edge1, x):
    """Smoothstep; edge0 > edge1 gives the falling version."""
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def value_noise(shape, cells, rng):
    """Tileable smooth noise in 0..1; cells = (rows, columns) of the lattice."""
    grid = rng.random(cells, dtype=np.float32)
    axes = []
    for size, count in zip(shape, cells):
        position = np.arange(size, dtype=np.float32) * count / size
        low = position.astype(int)
        t = position - low
        axes.append((low, (low + 1) % count, t * t * (3 - 2 * t)))
    (y0, y1, ty), (x0, x1, tx) = axes
    top = grid[y0][:, x0] * (1 - tx) + grid[y0][:, x1] * tx
    bottom = grid[y1][:, x0] * (1 - tx) + grid[y1][:, x1] * tx
    return top * (1 - ty)[:, None] + bottom * ty[:, None]


def fractal(shape, cells, octaves, rng):
    total = np.zeros(shape, dtype=np.float32)
    for octave in range(octaves):
        scale = 2**octave
        total += value_noise(shape, (cells[0] * scale, cells[1] * scale), rng) / scale
    return total / (2 - 2 ** (1 - octaves))


def stamp_segment(image, start, end, half_width, value=1.0):
    """Anti-aliased line in pixel coordinates (x, y), kept where it is brighter."""
    (x0, y0), (x1, y1) = start, end
    pad = half_width + 2
    left, right = int(max(0, min(x0, x1) - pad)), int(min(image.shape[1], max(x0, x1) + pad + 1))
    low, high = int(max(0, min(y0, y1) - pad)), int(min(image.shape[0], max(y0, y1) + pad + 1))
    if left >= right or low >= high:
        return
    ys, xs = np.mgrid[low:high, left:right]
    dx, dy = x1 - x0, y1 - y0
    along = np.clip(((xs - x0) * dx + (ys - y0) * dy) / (dx * dx + dy * dy or 1), 0, 1)
    distance = np.hypot(xs - (x0 + along * dx), ys - (y0 + along * dy))
    region = image[low:high, left:right]
    np.maximum(region, np.clip(half_width + 1 - distance, 0, 1) * value, out=region)


def normal_from_height(height, strength):
    slope_y, slope_x = np.gradient(height)
    normal = np.dstack((-slope_x * strength, -slope_y * strength, np.ones_like(height)))
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    return normal * 0.5 + 0.5


def save_image(name, pixels, is_colour):
    height, width = pixels.shape[:2]
    image = bpy.data.images.new(name, width, height, alpha=False)
    # Colour space first: changing it afterwards resets a generated image.
    image.colorspace_settings.name = "sRGB" if is_colour else "Non-Color"
    rgba = np.ones((height, width, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(pixels, 0, 1)
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    return image


def roughness_metal(roughness, metallic):
    """The two packed the way glTF reads them: roughness in G, metallic in B."""
    return np.dstack((np.ones_like(roughness), np.clip(roughness, 0.04, 1), metallic))


def hex_centre(q, r):
    return PITCH * (q + r / 2), PITCH * math.sqrt(3) / 2 * r


def hex_ring(q, r):
    return np.maximum(np.maximum(np.abs(q), np.abs(r)), np.abs(q + r))


def hex_field(size):
    """For every texel of the top-down platform map: world position, distance
    to the centre and to the edge of its panel, and which ring of panels it
    and the panel across that edge belong to."""
    axis = ((np.arange(size, dtype=np.float32) + 0.5) / size * 2 - 1) * TEXTURE_EXTENT
    x, y = np.meshgrid(axis, axis)
    r_exact = y / (PITCH * math.sqrt(3) / 2)
    q_exact = x / PITCH - r_exact / 2
    s_exact = -q_exact - r_exact
    q, r, s = np.rint(q_exact), np.rint(r_exact), np.rint(s_exact)
    q_off, r_off, s_off = np.abs(q - q_exact), np.abs(r - r_exact), np.abs(s - s_exact)
    fix_q = (q_off > r_off) & (q_off > s_off)
    fix_r = ~fix_q & (r_off > s_off)
    q, r = np.where(fix_q, -r - s, q), np.where(fix_r, -q - s, r)

    cx, cy = hex_centre(q, r)
    to_centre = np.hypot(x - cx, y - cy)
    to_edge = np.full_like(x, np.inf)
    across = np.zeros_like(x)
    for dq, dr in ((1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1), (1, -1)):
        nx, ny = hex_centre(q + dq, r + dr)
        distance = (np.square(x - nx) + np.square(y - ny) - np.square(to_centre)) / (2 * PITCH)
        closer = distance < to_edge
        to_edge = np.where(closer, distance, to_edge)
        across = np.where(closer, hex_ring(q + dq, r + dr), across)
    panel_id = np.modf(np.sin(q * 12.9898 + r * 78.233) * 43758.5453)[0] % 1
    return x, y, to_centre, to_edge, hex_ring(q, r), across, panel_id


def platform_textures(rng, size=2048):
    """Anodised panels with bevelled gaps, worn edges, smudges and scratches;
    the gaps between rings of panels and the docking pads carry the lights."""
    x, y, to_centre, to_edge, ring, across, panel_id = hex_field(size)
    radius = np.hypot(x, y)
    panelled = ring <= PANEL_RINGS
    in_socket = radius < SOCKET_RADIUS

    # Distance to the nearest gap. The rim outside the panels is one piece,
    # so it only has the gap that borders it; the socket is a single disc.
    gap = np.where(panelled | (across <= PANEL_RINGS), to_edge, 1.0)
    gap = np.where(in_socket, SOCKET_RADIUS - radius, np.minimum(gap, radius - SOCKET_RADIUS))
    panel_id = np.where(panelled & ~in_socket, panel_id, 0.5)
    flat = smooth(0.012, 0.055, gap)
    seam = smooth(0.016, 0.006, gap)

    shape = (size, size)
    smudge = fractal(shape, (5, 5), 5, rng)
    grain = fractal(shape, (180, 180), 2, rng)
    streak = value_noise(shape, (6, 320), rng)
    scratch = np.zeros(shape, dtype=np.float32)
    for _ in range(260):
        start = rng.uniform(0.08, 0.92, 2) * size
        angle, length = rng.uniform(0, math.tau), rng.uniform(20, 260)
        end = start + length * np.array((math.cos(angle), math.sin(angle)))
        stamp_segment(scratch, start, end, 0.1, rng.uniform(0.25, 1))

    height = flat * np.where(panel_id < 0.14, 0.75, 1.0) + 0.02 * grain - 0.15 * scratch
    wear = smooth(0.52, 0.72, 0.5 * grain + 0.5 * smudge) * (1 - flat) * (1 - seam)
    colour = GRAPHITE * ((0.82 + 0.36 * panel_id) * (0.88 + 0.24 * smudge))[..., None]
    colour += (WORN_METAL - colour) * (0.8 * wear)[..., None] + 0.05 * scratch[..., None]
    # Occlusion goes into the colour: dark gaps, and a soft shadow at the foot
    # of the tower.
    colour *= ((1 - 0.92 * seam) * (1 - 0.55 * smooth(1.5, 0.62, radius)))[..., None]
    roughness = 0.4 + 0.26 * (smudge - 0.5) + 0.08 * (panel_id - 0.5) + 0.1 * (streak - 0.5)
    roughness = roughness - 0.18 * scratch + (0.9 - roughness) * seam

    line = smooth(0.022, 0.008, to_edge)
    contour = (ring != across) & (np.minimum(ring, across) <= PANEL_RINGS) & ~in_socket
    pad = panelled & (ring >= 1)
    glow = np.maximum.reduce((
        line * contour,
        0.55 * smooth(0.016, 0.008, np.abs(to_centre - 0.105)) * pad,
        0.8 * smooth(0.03, 0.018, to_centre) * pad,
        smooth(0.024, 0.01, np.abs(radius - (SOCKET_RADIUS - 0.06))),
    ))
    glow *= 0.85 + 0.15 * grain

    return {
        "color": save_image("PlatformColor", colour, True),
        "surface": save_image("PlatformSurface", roughness_metal(roughness, 0.92 * (1 - 0.7 * seam)), False),
        "normal": save_image("PlatformNormal", normal_from_height(height, 7), False),
        "emissive": save_image("PlatformGlow", glow[..., None] * ICE, True),
    }


def tower_textures(rng, size=1024):
    """Black glass in stacked panels, wiped but not clean, with circuit traces
    climbing each of the six faces."""
    shape = (size, size)
    v = (np.arange(size, dtype=np.float32) + 0.5) / size
    in_band = (np.broadcast_to(v[:, None], shape) * TOWER_HEIGHT) % 0.6
    seam = smooth(0.012, 0.004, np.minimum(in_band, 0.6 - in_band))
    smudge = fractal(shape, (4, 6), 5, rng)
    streak = value_noise(shape, (3, 220), rng)

    traces = np.zeros(shape, dtype=np.float32)
    face_width = size / 6
    for face in range(6):
        tracks = [(face + 0.15 + 0.7 * t / 6) * face_width for t in range(7)]
        for track in rng.choice(7, 4, replace=False):
            y, top = 0.0, rng.uniform(0.55, 1.0) * size
            while y < top:
                rise = rng.uniform(0.07, 0.22) * size
                stamp_segment(traces, (tracks[track], y), (tracks[track], y + rise), 1.3)
                y += rise
                jog = int(np.clip(track + rng.choice((-1, 1)), 0, 6))
                if jog != track and y < top:
                    step = abs(tracks[jog] - tracks[track])
                    stamp_segment(traces, (tracks[track], y), (tracks[jog], y + step), 1.3)
                    track, y = jog, y + step
            # Each trace ends in a solder point.
            stamp_segment(traces, (tracks[track], y), (tracks[track], y), 3.2)

    colour = BLACK_GLASS * ((0.8 + 0.4 * smudge) * (1 - 0.8 * seam))[..., None]
    roughness = 0.12 + 0.16 * (smudge - 0.4) + 0.08 * (streak - 0.5)
    roughness += (0.6 - roughness) * seam
    return {
        "color": save_image("TowerColor", colour, True),
        "surface": save_image("TowerSurface", roughness_metal(roughness, np.zeros(shape, np.float32)), False),
        "normal": save_image("TowerNormal", normal_from_height(-seam, 3), False),
        "emissive": save_image("TowerGlow", traces[..., None] * EMBER, True),
    }


def brushed_textures(rng, size=256):
    """Machined metal for rings and gates; the brushing runs along U."""
    shape = (size, size)
    streak = value_noise(shape, (96, 2), rng)
    fine = value_noise(shape, (200, 8), rng)
    roughness = 0.3 + 0.2 * (streak - 0.5) + 0.06 * (fine - 0.5)
    return {
        "color": save_image("BrushedColor", GUNMETAL * (0.85 + 0.3 * streak)[..., None], True),
        "surface": save_image("BrushedSurface", roughness_metal(roughness, np.ones(shape, np.float32)), False),
    }


def glass_textures(rng, size=512):
    """Fingerprints and wipe marks for the seal: only the roughness varies."""
    shape = (size, size)
    smudge = fractal(shape, (3, 3), 5, rng)
    roughness = 0.07 + 0.3 * smooth(0.45, 0.8, smudge) + 0.05 * value_noise(shape, (4, 120), rng)
    return {"surface": save_image("GlassSurface", roughness_metal(roughness, np.zeros(shape, np.float32)), False)}


# --- Materials ----------------------------------------------------------------


def srgb(hex_color):
    """Hex colour from the style guide to the linear RGBA Blender expects."""
    channels = [int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return (*linear, 1.0)


def make_material(name, hex_color, roughness=0.5, metallic=0.0, emission=0.0, textures=None):
    material = bpy.data.materials.new(name)
    if material.node_tree is None:
        material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = srgb(hex_color)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    if emission:
        shader.inputs["Emission Color"].default_value = srgb(hex_color)
        shader.inputs["Emission Strength"].default_value = emission

    def sample(key):
        node = nodes.new("ShaderNodeTexImage")
        node.image = textures[key]
        return node.outputs["Color"]

    textures = textures or {}
    if "color" in textures:
        links.new(sample("color"), shader.inputs["Base Color"])
    if "surface" in textures:
        split = nodes.new("ShaderNodeSeparateColor")
        links.new(sample("surface"), split.inputs["Color"])
        links.new(split.outputs["Green"], shader.inputs["Roughness"])
        links.new(split.outputs["Blue"], shader.inputs["Metallic"])
    if "normal" in textures:
        bump = nodes.new("ShaderNodeNormalMap")
        links.new(sample("normal"), bump.inputs["Color"])
        links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    if "emissive" in textures:
        links.new(sample("emissive"), shader.inputs["Emission Color"])
        shader.inputs["Emission Strength"].default_value = 1.0
    return material


# --- Meshes -------------------------------------------------------------------


def make_mesh(name, bm, *materials):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for material in materials:
        mesh.materials.append(material)
    return mesh


def link_object(name, data, parent=None, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, data)
    obj.location = location
    obj.parent = parent
    bpy.context.scene.collection.objects.link(obj)
    return obj


def hexagon(bm, radius, z):
    return [
        bm.verts.new((radius * math.cos(k * math.pi / 3), radius * math.sin(k * math.pi / 3), z))
        for k in range(6)
    ]


def build_platform():
    """Hexagonal plate: textured top, plain chamfered edge."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    top = hexagon(bm, PLATE_RADIUS - 0.05, 0.0)
    lip = hexagon(bm, PLATE_RADIUS, -0.05)
    bottom = hexagon(bm, PLATE_RADIUS - 0.12, -PLATE_THICKNESS)
    for loop in bm.faces.new(top).loops:
        loop[uv].uv = (loop.vert.co.xy / (2 * TEXTURE_EXTENT)) + Vector((0.5, 0.5))
    for lower, upper in ((lip, top), (bottom, lip)):
        for k in range(6):
            j = (k + 1) % 6
            bm.faces.new((lower[k], lower[j], upper[j], upper[k])).material_index = 1
    bm.faces.new(reversed(bottom)).material_index = 1
    return bm


def build_tower():
    """Hexagonal column; each face takes a sixth of the texture, bottom to top."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    corners = [
        (TOWER_RADIUS * math.cos(k * math.pi / 3), TOWER_RADIUS * math.sin(k * math.pi / 3))
        for k in range(7)
    ]
    for k in range(6):
        (x0, y0), (x1, y1) = corners[k], corners[k + 1]
        face = bm.faces.new(
            [bm.verts.new(p) for p in ((x0, y0, 0), (x1, y1, 0), (x1, y1, TOWER_HEIGHT), (x0, y0, TOWER_HEIGHT))]
        )
        for loop, coords in zip(face.loops, ((k / 6, 0), ((k + 1) / 6, 0), ((k + 1) / 6, 1), (k / 6, 1))):
            loop[uv].uv = coords
    bm.faces.new(hexagon(bm, TOWER_RADIUS, TOWER_HEIGHT)).material_index = 1
    return bm


def build_band(radius, half_width, half_height, sides, repeats):
    """Flat ring around Z: brushed faces, glowing inner and outer walls."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    profile = (
        (radius - half_width, -half_height),
        (radius + half_width, -half_height),
        (radius + half_width, half_height),
        (radius - half_width, half_height),
    )
    loops = [
        [bm.verts.new((r * math.cos(math.tau * k / sides), r * math.sin(math.tau * k / sides), z)) for k in range(sides)]
        for r, z in profile
    ]
    for side in range(4):
        inner, outer = loops[side], loops[(side + 1) % 4]
        for k in range(sides):
            j = (k + 1) % sides
            face = bm.faces.new((inner[k], inner[j], outer[j], outer[k]))
            face.material_index = side % 2
            u0, u1 = k / sides * repeats, (k + 1) / sides * repeats
            for loop, coords in zip(face.loops, ((u0, 0), (u1, 0), (u1, 1), (u0, 1))):
                loop[uv].uv = coords
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def build_gate():
    """Hexagonal frame standing across the ring, for agents to fly through."""
    bm = build_band(GATE_RADIUS, 0.045, 0.03, 6, 4)
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "X"), verts=bm.verts)
    return bm


def build_agent():
    """A small hovering robot: head with a visor, two eyes and a mouth,
    antenna, body, arms and a jet underneath. It faces -Y and its origin is
    at the neck. Materials: 0 shell, 1 dark trim, 2 lights. The page draws one
    per agent."""
    shell, trim, lights = range(3)
    bm = bmesh.new()

    def paint(material, before):
        for face in set(bm.faces) - before:
            face.material_index = material
            face.smooth = True

    def box(material, size, centre, bevel, segments=3):
        before = set(bm.faces)
        cube = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(centre) @ Matrix.Diagonal((*size, 1)))
        edges = list({edge for vert in cube["verts"] for edge in vert.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=segments, profile=0.5, affect="EDGES")
        paint(material, before)

    def cylinder(material, bottom, top, depth, centre, axis="Z", segments=16):
        before = set(bm.faces)
        turn = {"Z": Matrix.Identity(4), "X": Matrix.Rotation(math.pi / 2, 4, "Y"), "Y": Matrix.Rotation(math.pi / 2, 4, "X")}
        bmesh.ops.create_cone(
            bm, cap_ends=True, segments=segments, radius1=bottom, radius2=top, depth=depth,
            matrix=Matrix.Translation(centre) @ turn[axis],
        )
        paint(material, before)

    def ball(material, radius, centre):
        before = set(bm.faces)
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=radius, matrix=Matrix.Translation(centre))
        paint(material, before)

    # Head: visor, mouth, antenna.
    box(shell, (0.38, 0.3, 0.27), (0, 0, 0.165), 0.085, segments=4)
    box(trim, (0.3, 0.05, 0.15), (0, -0.145, 0.165), 0.022)
    box(lights, (0.07, 0.012, 0.014), (0, -0.168, 0.118), 0.005, segments=2)
    cylinder(trim, 0.042, 0.022, 0.03, (0, 0, 0.312))
    cylinder(trim, 0.01, 0.01, 0.1, (0, 0, 0.37), segments=8)
    ball(lights, 0.038, (0, 0, 0.44))
    # Neck and body: chest panel with its light, jet nozzle and flame.
    cylinder(trim, 0.05, 0.05, 0.06, (0, 0, 0.005))
    box(shell, (0.27, 0.21, 0.21), (0, 0, -0.125), 0.06, segments=4)
    box(trim, (0.16, 0.02, 0.09), (0, -0.103, -0.105), 0.008, segments=2)
    cylinder(lights, 0.024, 0.024, 0.012, (0, -0.116, -0.105), "Y")
    cylinder(trim, 0.05, 0.085, 0.045, (0, 0, -0.25))
    cylinder(lights, 0.008, 0.046, 0.1, (0, 0, -0.32))
    for side in (-1, 1):
        cylinder(lights, 0.037, 0.037, 0.012, (0.074 * side, -0.171, 0.176), "Y", segments=24)  # eye
        cylinder(trim, 0.056, 0.056, 0.04, (0.205 * side, 0, 0.165), "X", segments=24)  # ear
        cylinder(lights, 0.02, 0.02, 0.012, (0.228 * side, 0, 0.165), "X")
        ball(trim, 0.042, (0.158 * side, 0, -0.07))  # shoulder
        box(shell, (0.065, 0.085, 0.15), (0.187 * side, 0, -0.14), 0.028)  # arm
        ball(trim, 0.036, (0.187 * side, 0, -0.235))  # hand
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def crisp_normals(obj):
    """Smooth shading that keeps flat faces flat and hard edges hard."""
    obj.data.set_sharp_from_angle(angle=math.radians(40))
    obj.modifiers.new("Normals", "WEIGHTED_NORMAL").keep_sharp = True


def build_seal():
    """Quality seal: a hexagonal glass medallion with a glowing rim and check
    mark. It stands in the XZ plane and its front faces -Y."""
    thickness = 0.05
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        segments=6,
        radius1=SEAL_RADIUS,
        radius2=SEAL_RADIUS,
        depth=thickness,
        matrix=Matrix.Rotation(math.pi / 2, 4, "X"),
    )
    for face in bm.faces:
        for loop in face.loops:
            loop[uv].uv = (loop.vert.co.xz / (2 * SEAL_RADIUS)) + Vector((0.5, 0.5))

    front = -thickness / 2 - 0.004

    def ink(points):
        # Counter-clockwise as seen from the front.
        bm.faces.new([bm.verts.new((x, front, z)) for x, z in points]).material_index = 1

    for inner, outer in ((0.5, 0.555), (0.425, 0.44)):
        for k in range(6):
            a0, a1 = k * math.pi / 3, (k + 1) * math.pi / 3
            ink([(r * math.cos(a), r * math.sin(a)) for r, a in ((inner, a0), (outer, a0), (outer, a1), (inner, a1))])

    half_width = 0.045
    elbow = Vector((-0.06, -0.16))
    for tip in (Vector((-0.21, 0.01)), Vector((0.23, 0.17))):
        along = (tip - elbow).normalized() * half_width
        across = Vector((-along.y, along.x))
        start, end = elbow - along, tip + along
        ink([start - across, end - across, end + across, start + across])
    return bm


# --- Scene --------------------------------------------------------------------


def key(obj, path, frame, **values):
    for name, value in values.items():
        setattr(obj, name, value)
    obj.keyframe_insert(path, frame=frame)


def build_set():
    rng = np.random.default_rng(7)
    platform_material = make_material("Platform", "#1B2028", textures=platform_textures(rng))
    tower_material = make_material("Tower", "#080A0E", textures=tower_textures(rng))
    brushed = make_material("Brushed", "#33373D", metallic=1.0, textures=brushed_textures(rng))
    glass = make_material("Glass", "#06080C", textures=glass_textures(rng))
    edge = make_material("Edge", "#161A20", roughness=0.45, metallic=0.9)
    tower_cap = make_material("TowerCap", "#161A20", roughness=0.45, metallic=0.9)
    ring_glow = make_material("RingGlow", "#5C9BE0", emission=1.0)
    seal_glow = make_material("SealGlow", "#D9EBFF", emission=1.0)
    ember = make_material("Ember", "#E8702A", roughness=0.4, emission=2.0)
    bot_shell = make_material("BotShell", "#A3AEBB", roughness=0.3)
    bot_trim = make_material("BotTrim", "#0B0E13", roughness=0.15)
    bot_glow = make_material("BotGlow", "#E8702A", emission=2.0)

    platform = link_object("Platform", make_mesh("Platform", build_platform(), platform_material, edge))
    pads = [
        hex_centre(q, r)
        for q in range(-PANEL_RINGS, PANEL_RINGS + 1)
        for r in range(-PANEL_RINGS, PANEL_RINGS + 1)
        if 1 <= max(abs(q), abs(r), abs(q + r)) <= PANEL_RINGS
    ]
    platform["pads"] = [float(coordinate) for pad in pads for coordinate in pad]

    # The tower waits as a stub and rises through the platform in the first
    # beat; the page hides whatever is still below the deck.
    tower = link_object("Tower", make_mesh("Tower", build_tower(), tower_material, tower_cap))
    key(tower, "location", 4, location=(0, 0, TOWER_STUB - TOWER_HEIGHT))
    key(tower, "location", BEAT - 4, location=(0, 0, 0))

    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.26)
    # The core grows in the third beat, as the lean swarm flies into it.
    core = link_object("Core", make_mesh("Core", bm, ember), tower, (0, 0, TOWER_HEIGHT + 0.55))
    key(core, "scale", 2 * BEAT + 10, scale=(1, 1, 1))
    key(core, "scale", 3 * BEAT - 6, scale=(1.6, 1.6, 1.6))

    # Guardrails deploy outwards from the tower in the last beat, each ring
    # carrying two gates.
    gate_mesh = make_mesh("Gate", build_gate(), brushed, ring_glow)
    for i, (radius, tilt, heading) in enumerate(RINGS):
        band = build_band(radius, 0.055, 0.018, 96, round(math.tau * radius / 0.5))
        ring = link_object(f"Ring{i + 1}", make_mesh(f"Ring{i + 1}", band, brushed, ring_glow), None, (0, 0, RING_HEIGHT))
        ring.rotation_euler = (math.radians(tilt), 0, math.radians(heading))
        key(ring, "scale", 3 * BEAT + 2 + 5 * i, scale=(0.001, 0.001, 0.001))
        key(ring, "scale", 3 * BEAT + 24 + 5 * i, scale=(1, 1, 1))
        for g in range(2):
            angle = math.radians(30 + 60 * i + 180 * g)
            # Raised so that its bottom bar sits on the ring.
            location = (radius * math.cos(angle), radius * math.sin(angle), GATE_RADIUS * math.cos(math.pi / 6))
            gate = link_object(f"Gate{i + 1}{'ab'[g]}", gate_mesh, ring, location)
            gate.rotation_euler = (0, 0, angle)

    # Once the guardrails are up the seal stamps onto the tower: it pops in
    # slightly too big, turning, and settles.
    azimuth = math.radians(SEAL_AZIMUTH)
    seal = link_object(
        "Seal",
        make_mesh("Seal", build_seal(), glass, seal_glow),
        None,
        (SEAL_DISTANCE * math.sin(azimuth), -SEAL_DISTANCE * math.cos(azimuth), SEAL_HEIGHT),
    )
    for frame, size, turn in ((28, 0.001, -90), (38, 1.18, -8), (44, 1, 0)):
        key(seal, "scale", 3 * BEAT + frame, scale=(size, size, size))
        key(seal, "rotation_euler", 3 * BEAT + frame, rotation_euler=(0, math.radians(turn), azimuth))

    # Parked on a pad at the front, where the previews show it. The page only
    # takes its mesh.
    agent = make_mesh("Agent", build_agent(), bot_shell, bot_trim, bot_glow)
    crisp_normals(link_object("Agent", agent, None, (*hex_centre(1, -3), 0.47)))


# Camera at each story stop: (azimuth off the front axis, elevation, distance,
# height it looks at). Wide on the loose swarm, higher over the platform as it
# lights up, close on the lean core, then back out for the guardrails.
CAMERA_STOPS = (
    (40, 16, 22.5, 2.5),
    (35, 22, 21.0, 1.9),
    (30, 17, 20.5, 2.4),
    (24, 14, 18.0, 2.6),
    (SEAL_AZIMUTH, 12, 19.5, 2.6),
)


def build_camera(scene):
    data = bpy.data.cameras.new("Camera")
    data.lens = 70
    camera = link_object("Camera", data)
    camera.rotation_mode = "QUATERNION"
    scene.camera = camera

    # A key on every stop and one halfway to the next, to keep the path round.
    previous = None
    last = len(CAMERA_STOPS) - 1
    for k in range(2 * last + 1):
        i = min(k // 2, last - 1)
        t = k / 2 - i
        azimuth, elevation, distance, look_z = (
            a + (b - a) * t for a, b in zip(CAMERA_STOPS[i], CAMERA_STOPS[i + 1])
        )
        az, el = math.radians(azimuth), math.radians(elevation)
        target = Vector((0, 0, look_z))
        location = target + distance * Vector(
            (math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))
        )
        rotation = (target - location).to_track_quat("-Z", "Y")
        if previous and rotation.dot(previous) < 0:
            rotation.negate()
        previous = rotation.copy()
        frame = k * BEAT // 2
        key(camera, "location", frame, location=location)
        key(camera, "rotation_quaternion", frame, rotation_quaternion=rotation)


def build_preview_lighting(scene):
    """Lights for Blender's own viewport and renders. The page has its own."""
    world = bpy.data.worlds.new("World")
    if world.node_tree is None:
        world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = srgb("#141C26")
    scene.world = world
    for name, energy, hex_color, rotation in (
        ("Key", 3.0, "#DFE9FF", (50, 0, 35)),
        ("Rim", 1.5, "#8FB4E8", (60, 0, 215)),
    ):
        light = bpy.data.lights.new(name, "SUN")
        light.energy = energy
        light.color = srgb(hex_color)[:3]
        link_object(name, light).rotation_euler = [math.radians(a) for a in rotation]


def build_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 0
    scene.frame_end = END
    scene.render.resolution_x = scene.render.resolution_y = 1200
    build_set()
    build_camera(scene)
    build_preview_lighting(scene)
    scene.frame_set(END)
    bpy.context.preferences.filepaths.save_version = 0  # no swarm.blend1 next to it
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_PATH))


def export_glb(path=GLB_PATH, **options):
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_cameras=True,
        export_apply=True,
        export_extras=True,
        export_image_format="WEBP",
        export_image_quality=80,
        export_animation_mode="SCENE",
        export_anim_scene_split_object=False,
        export_frame_range=True,
        **options,
    )


def render_previews(directory):
    scene = bpy.context.scene
    for stop in range(5):
        scene.frame_set(stop * BEAT)
        scene.render.filepath = str(Path(directory) / f"stop-{stop}.png")
        bpy.ops.render.render(write_still=True)


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if "--export-only" not in args:
        build_scene()
    export_glb()
    if "--preview" in args:
        render_previews(args[args.index("--preview") + 1])


if __name__ == "__main__":
    main()
