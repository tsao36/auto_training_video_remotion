"""Builds stylised low-poly Bluetooth device models and exports one GLB per device.

Run headless:
  "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup \
      --python scripts/blender/bt_devices.py

Outputs:
  public/models/bt-{phone,earbuds,watch,sensor,speaker,chip}.glb
  Blender_Model/bluetooth-devices.blend   (editable source)

All motion is applied later in Remotion from the frame number; the models are static.
"""
import math
import os

import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "models")
BLEND = os.path.join(ROOT, "Blender_Model", "bluetooth-devices.blend")

bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough=0.5, metal=0.0, emit=None, emit_strength=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    return m


def srgb(hex_):
    hex_ = hex_.lstrip("#")
    c = [int(hex_[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


M = {
    "graphite": mat("Graphite", srgb("#2a2a2e"), 0.35, 0.6),
    "aluminum": mat("Aluminum", srgb("#b8b4ac"), 0.3, 0.85),
    "white": mat("Gloss White", srgb("#f1ede6"), 0.22),
    "screen": mat("Screen", srgb("#0b1320"), 0.1, 0.0, srgb("#1d3557"), 0.6),
    "amber": mat("Amber Accent", srgb("#ffad42"), 0.4, 0.0, srgb("#ffad42"), 2.5),
    "blue": mat("BT Blue", srgb("#3d8bff"), 0.4, 0.0, srgb("#3d8bff"), 2.0),
    "rubber": mat("Rubber", srgb("#1a1a1c"), 0.8),
    "fabric": mat("Fabric", srgb("#55524d"), 0.95),
    "pcb": mat("PCB Green", srgb("#14382b"), 0.6),
    "gold": mat("Gold Pin", srgb("#d6b25e"), 0.25, 1.0),
    "chiptop": mat("Chip Mold", srgb("#16161a"), 0.55),
}


def bevel(obj, width, segments=4):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    return obj


def smooth(obj):
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def assign(obj, material):
    obj.data.materials.clear()
    obj.data.materials.append(material)
    return obj


def box(name, size, loc=(0, 0, 0), material=None, bevel_w=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel_w:
        bevel(o, bevel_w)
    smooth(o)
    if material:
        assign(o, material)
    if parent:
        o.parent = parent
    return o


def cyl(name, r, depth, loc=(0, 0, 0), material=None, verts=48, bevel_w=0.0, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    if bevel_w:
        bevel(o, bevel_w, 3)
    smooth(o)
    if material:
        assign(o, material)
    if parent:
        o.parent = parent
    return o


def sphere(name, r, loc=(0, 0, 0), material=None, scale=(1, 1, 1), parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=r, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    smooth(o)
    if material:
        assign(o, material)
    if parent:
        o.parent = parent
    return o


def root(name):
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0, 0, 0))
    e = bpy.context.object
    e.name = name
    return e


def collect(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def move_tree(obj, col):
    for c in obj.users_collection:
        c.objects.unlink(obj)
    col.objects.link(obj)
    for child in obj.children:
        move_tree(child, col)


devices = {}

# Smartphone: Z up is the screen normal; long axis on Y.
r = root("Phone")
box("Phone Body", (0.075, 0.155, 0.008), material=M["graphite"], bevel_w=0.006, parent=r)
box("Phone Screen", (0.069, 0.148, 0.0008), (0, 0, 0.0042), M["screen"], 0.004, parent=r)
cyl("Phone Camera", 0.009, 0.002, (-0.02, 0.055, -0.0048), M["rubber"], parent=r)
box("Phone BT Glyph", (0.012, 0.012, 0.0006), (0, -0.02, 0.0049), M["blue"], 0.003, parent=r)
devices["phone"] = r

# Earbuds in an open charging case.
r = root("Earbuds")
box("Case Base", (0.062, 0.03, 0.036), (0, 0, 0.018), M["white"], 0.012, parent=r)
lid = box("Case Lid", (0.062, 0.03, 0.014), (0, -0.012, 0.05), M["white"], 0.006, parent=r)
lid.rotation_euler = (math.radians(-62), 0, 0)
box("Case LED", (0.004, 0.0015, 0.004), (0, 0.0152, 0.02), M["amber"], 0.0, parent=r)
for side, x in (("L", -0.015), ("R", 0.015)):
    sphere(f"Bud {side} Head", 0.0105, (x, 0.0, 0.043), M["white"], (1, 0.9, 1.0), parent=r)
    cyl(f"Bud {side} Stem", 0.0042, 0.026, (x, 0.0, 0.029), M["white"], 24, parent=r)
    sphere(f"Bud {side} Tip", 0.0055, (x, 0.0085, 0.046), M["rubber"], parent=r)
devices["earbuds"] = r

# Smartwatch.
r = root("Watch")
box("Watch Case", (0.04, 0.046, 0.011), material=M["aluminum"], bevel_w=0.008, parent=r)
box("Watch Screen", (0.034, 0.04, 0.001), (0, 0, 0.0056), M["screen"], 0.006, parent=r)
cyl("Watch Crown", 0.0032, 0.004, (0.0215, 0.006, 0), M["amber"], rot=(0, math.radians(90), 0), parent=r)
for y in (0.036, -0.036):
    box(f"Band {'Top' if y > 0 else 'Bottom'}", (0.024, 0.03, 0.003), (0, y, -0.002), M["rubber"], 0.0012, parent=r)
devices["watch"] = r

# BLE sensor tag / beacon puck with coin-cell look.
r = root("Sensor")
cyl("Puck Body", 0.022, 0.008, (0, 0, 0), M["white"], 64, 0.0035, parent=r)
cyl("Puck Ring", 0.0225, 0.0018, (0, 0, -0.002), M["amber"], 64, parent=r)
cyl("Puck LED", 0.0025, 0.0016, (0.011, 0.0, 0.0042), M["blue"], 24, parent=r)
cyl("Coin Cell", 0.01, 0.0032, (0, 0, -0.0055), M["aluminum"], 48, 0.0008, parent=r)
devices["sensor"] = r

# Wireless speaker.
r = root("Speaker")
cyl("Speaker Body", 0.04, 0.12, (0, 0, 0.06), M["fabric"], 64, 0.01, parent=r)
cyl("Speaker Top", 0.0385, 0.006, (0, 0, 0.1205), M["graphite"], 64, 0.002, parent=r)
cyl("Speaker Base", 0.039, 0.008, (0, 0, 0.004), M["rubber"], 64, 0.002, parent=r)
cyl("Speaker Status", 0.006, 0.002, (0, 0, 0.124), M["amber"], 32, parent=r)
devices["speaker"] = r

# Dual-mode radio chip on a small PCB.
r = root("Chip")
box("PCB", (0.06, 0.06, 0.0016), (0, 0, -0.0012), M["pcb"], 0.001, parent=r)
box("Chip Package", (0.026, 0.026, 0.0032), (0, 0, 0.0012), M["chiptop"], 0.0008, parent=r)
for i in range(8):
    off = -0.0105 + i * 0.003
    for (x, y, sx, sy) in ((off, 0.0145, 0.0014, 0.004), (off, -0.0145, 0.0014, 0.004), (0.0145, off, 0.004, 0.0014), (-0.0145, off, 0.004, 0.0014)):
        box(f"Pin {x:.4f} {y:.4f}", (sx, sy, 0.0008), (x, y, 0.0002), M["gold"], parent=r)
box("Chip Dot", (0.003, 0.003, 0.0003), (-0.009, 0.009, 0.0029), M["amber"], parent=r)
box("Antenna Trace", (0.04, 0.0025, 0.0004), (0, 0.025, 0.0001), M["gold"], parent=r)
devices["chip"] = r

os.makedirs(OUT, exist_ok=True)
for key, obj in devices.items():
    col = collect(f"BT {key}")
    move_tree(obj, col)

for key, obj in devices.items():
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    for child in obj.children_recursive:
        child.select_set(True)
    path = os.path.join(OUT, f"bt-{key}.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
    )
    print("exported", path, os.path.getsize(path))

os.makedirs(os.path.dirname(BLEND), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("saved", BLEND)
