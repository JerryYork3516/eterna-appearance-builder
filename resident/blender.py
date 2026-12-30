"""Rebuild and inspect only the original Pip example in a clean Blender process."""
import hashlib
import json
from pathlib import Path
import sys

import bpy
import numpy as np


def digest(data):
    return hashlib.sha256(data).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load(folder, trusted):
    # The expected hash must come from the producer, not from the package.
    def read(name, expected):
        path = folder / name
        require(path.is_file() and not path.is_symlink(), "Missing " + name)
        data = path.read_bytes()
        require(digest(data) == expected, "Invalid digest " + name)
        return data

    index = json.loads(read("manifest.json", trusted))
    require(index["schema"] == "eterna.originals/1", "Unknown package")
    r = json.loads(read("recipe.json", index["recipeHash"]))
    require(r["schema"] == "eterna.resident/1" and r["residentId"] == "pip"
            and r["appearance"]["schema"] == "pip-look/1"
            and r["generator"] == dict(id="pip", version="1.0.0",
                                       deterministic=True, irreversible=False)
            and not r["baked"] and set(r["corrections"]) == {"lid"},
            "Only pip 1.0.0 is supported")
    entries = {a["pin"]["id"]: a for a in index["assets"]}
    formats = {"face": ("meshjson", "geometry"), "rig": ("rigjson", "skeleton"),
               "height": ("r16le", "displacement"), "zone": ("r16le", "mask"),
               "crease": ("r16le", "wrinkles"), "pip-tint": ("r16le", "tint")}
    require(len(index["assets"]) == len(formats) and entries.keys() == formats.keys(),
            "Incomplete Pip dependencies")
    data = {}
    for key, (fmt, channel) in formats.items():
        pin, m = entries[key]["pin"], entries[key]["manifest"]
        require(m["id"] == key and pin["version"] == m["version"] == "1.0.0"
                and m["topology"] == "pip-v1" and m["format"] == fmt
                and m["channel"] == channel and m["colorSpace"] == "linear"
                and m["sha256"] == pin["sha256"], "Unsupported asset " + key)
        raw = read(key + "@1.0.0.bin", pin["sha256"])
        if fmt == "r16le":
            require(m["bits"] == 16 and len(raw) == 2*m["size"]**2, "Invalid grid")
            data[key] = np.frombuffer(raw, dtype="<u2").reshape(m["size"], m["size"])
        else:
            data[key] = json.loads(raw)
    require(r["geometry"] == entries["face"]["pin"]
            and entries["face"]["manifest"]["dependencies"] == [entries["rig"]["pin"]]
            and r["overrides"] == [entries["pip-tint"]["pin"]]
            and len(r["layers"]) == 2 and data["face"]["topology"] == "pip-v1",
            "Unexpected dependency")
    for layer, key in zip(r["layers"], ["height", "crease"]):
        require(layer["source"] == entries[key]["pin"] and layer["channel"] == formats[key][1]
                and layer["mask"] == entries["zone"]["pin"], "Layer mismatch")
    return r, data


def linked(name, data):
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return obj


def build_mesh(data, r):
    mesh = bpy.data.meshes.new("Pip")
    v = data["face"]["vertices"]
    mesh.from_pydata([p["pos"] for p in v], [], data["face"]["faces"])
    mesh.update()
    obj = linked("Pip", mesh)
    uv = mesh.uv_layers.new()
    for loop in mesh.loops:
        uv.data[loop.index].uv = v[loop.vertex_index]["uv"]
    tangent = mesh.attributes.new("source_tangent", "FLOAT_VECTOR", "POINT")
    for entry, p in zip(tangent.data, v):
        entry.vector = p["tangent"]
    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.normals_split_custom_set_from_vertices([p["normal"] for p in v])
    obj.shape_key_add(name="Basis")
    for label in ("blink", "lid", "speech"):
        key = obj.shape_key_add(name=label)
        for item, p in zip(key.data, v):
            item.co = [a+b for a, b in zip(p["pos"], p[label])]

    arm = linked("Rig", bpy.data.armatures.new("Pip bones"))
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bones = data["rig"]["bones"]
    for name, parent, start, end in bones:
        bone = arm.data.edit_bones.new(name)
        bone.head, bone.tail = (0, 0, start), (0, 0, end)
        if parent:
            bone.parent = arm.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for i, (name, *_) in enumerate(bones):
        group = obj.vertex_groups.new(name=name)
        for j, p in enumerate(v):
            if p["weights"][i]:
                group.add([j], p["weights"][i], "REPLACE")
    obj.modifiers.new("Skin", "ARMATURE").object = arm
    return obj, arm


def shade(obj, data, r):
    params = r["appearance"]["parameters"]
    require(set(params) == {"skin", "cloth"}, "Unknown Pip parameter")
    colors = dict(hair=(.028, .013, .021), iris=(.035, .14, .13),
                  white=(.96, .9, .82), shadow=(.055, .008, .014),
                  rose=(.52, .079, .059), warm=params["skin"], **params)
    mats = {}
    for name, rgb in colors.items():
        mat = bpy.data.materials.new(name)
        if bpy.app.version < (5, 0, 0):
            mat.use_nodes = True
        obj.data.materials.append(mat)
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (*rgb, 1)
        bsdf.inputs["Roughness"].default_value = .24 if name in ("white", "iris") else .53
        mats[name] = mat
    for poly, key in zip(obj.data.polygons, data["face"]["materials"], strict=True):
        poly.material_index = list(mats).index(key)
    tree = mats["skin"].node_tree
    bsdf = tree.nodes.get("Principled BSDF")

    def texture(name):
        grid = data[name]
        n = len(grid)
        image = bpy.data.images.new(name, n, n, float_buffer=True)
        image.colorspace_settings.name = "Non-Color"
        pixels = np.ones((n, n, 4), dtype=np.float32)
        pixels[:, :, :3] = grid[:, :, None].astype(np.float32)/65535
        image.pixels.foreach_set(pixels.ravel())
        image.update()
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        return node.outputs[0]

    def math(op, x, y):
        node = tree.nodes.new("ShaderNodeMath")
        node.operation = op
        for i, value in enumerate((x, y)):
            if isinstance(value, (float, int)):
                node.inputs[i].default_value = value
            else:
                tree.links.new(value, node.inputs[i])
        return node.outputs[0]

    scale = tree.nodes.new("ShaderNodeValue").outputs[0]
    displacement, wrinkles = r["layers"]
    zone = texture("zone")
    detail = math("MULTIPLY", texture("height"), displacement["opacity"])
    crease = math("MULTIPLY", texture("crease"), wrinkles["opacity"])
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Distance"].default_value = .002
    tree.links.new(math("MULTIPLY", zone, math("ADD", detail, math("MULTIPLY", crease, scale))),
                   bump.inputs["Height"])
    tree.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    warmth = tree.nodes.new("ShaderNodeMixRGB")
    warmth.inputs[1].default_value = (*params["skin"], 1)
    warmth.inputs[2].default_value = (.64, .12, .072, 1)
    tree.links.new(math("MULTIPLY", math("MULTIPLY", texture("pip-tint"), zone),
                        .15 + (r["seed"] % 31)/100), warmth.inputs[0])
    tree.links.new(warmth.outputs[0], bsdf.inputs["Base Color"])
    return scale

def light_scene(scene):
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 8
    scene.cycles.use_denoising = True
    scene.cycles.seed = 9
    scene.render.resolution_x = scene.render.resolution_y = 448
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.world = bpy.data.worlds.new("Slate")
    scene.world.color = (.055, .083, .102)
    camera = linked("Front", bpy.data.cameras.new("Front"))
    camera.location = (0, -7, -.09)
    camera.rotation_euler = (np.pi / 2, 0, 0)
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 3.94
    scene.camera = camera
    for name, pos, watts, size in [("Key", (-3, -4, 4), 470, 3),
                                    ("Fill", (3, -3, 1), 155, 3),
                                    ("Rim", (2, 2, 3), 515, 2)]:
        light = linked(name, bpy.data.lights.new(name, "AREA"))
        light.location = pos
        light.rotation_euler = (-light.location).to_track_quat("-Z", "Y").to_euler()
        light.data.energy, light.data.size = watts, size


def inspect(obj, arm):
    mesh = obj.data

    def h(rows):
        return digest(json.dumps(rows, sort_keys=True, allow_nan=False).encode())

    return dict(vertices=len(mesh.vertices),
                topology=h([list(p.vertices) for p in mesh.polygons]),
                uv=h([list(a.uv) for a in mesh.uv_layers.active.data]),
                normals=h([list(n.vector) for n in mesh.corner_normals]),
                tangents=h([list(a.vector) for a in mesh.attributes["source_tangent"].data]),
                groups=h([[(g.group, g.weight) for g in v.groups] for v in mesh.vertices]),
                rig=h([(b.name, b.parent and b.parent.name, list(b.head_local),
                        list(b.tail_local)) for b in arm.data.bones]),
                materials=h([p.material_index for p in mesh.polygons]),
                shapes={key.name: h([list(p.co) for p in key.data])
                        for key in mesh.shape_keys.key_blocks})


def main():
    args = sys.argv[sys.argv.index("--")+1:]
    require(len(args) == 3 and bpy.app.background, "Expected bundle, digest, empty output path")
    source, trusted, target = Path(args[0]), args[1], Path(args[2])
    require(not target.resolve().is_relative_to(source.resolve()), "Keep outputs separate")
    r, data = load(source, trusted)
    target.mkdir(exist_ok=False)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    obj, arm = build_mesh(data, r)
    scale = shade(obj, data, r)
    light_scene(scene)
    report = inspect(obj, arm)
    report.update(version=bpy.app.version_string, samples=scene.cycles.samples,
                  manifestHash=trusted, states={}, pixels={})
    keys = obj.data.shape_keys.key_blocks
    for state, blink, talk in [("neutral", 0, 0), ("blink", 1, 0), ("speech", 0, 1)]:
        keys["blink"].value = blink
        keys["lid"].value = blink*r["corrections"]["lid"]
        keys["speech"].value = talk
        arm.pose.bones["jaw"].location.y = -.05*talk
        scale.default_value = blink
        bpy.context.view_layer.update()
        evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        coords = np.empty(3*len(evaluated.data.vertices), dtype=np.float32)
        evaluated.data.vertices.foreach_get("co", coords)
        require(np.isfinite(coords).all(), "Invalid geometry")
        report["states"][state] = digest(coords.tobytes())
        scene.render.filepath = str((target/(state+".png")).resolve())
        bpy.ops.render.render(write_still=True)
        image = bpy.data.images.load(scene.render.filepath, check_existing=False)
        values = np.empty(len(image.pixels), dtype=np.float32)
        image.pixels.foreach_get(values)
        report["pixels"][state] = digest(values.tobytes())
        bpy.data.images.remove(image)
    require(len(set(report["states"].values())) == 3, "Missing deformation")
    (target/"data.json").write_text(json.dumps(report, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
