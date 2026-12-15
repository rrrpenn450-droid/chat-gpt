"""Split and fit the CC0 Mint meshes to Fuji Rush. Run with NumPy and Pillow."""
from pathlib import Path
import copy
import io
import json
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# Wheel centers and wheel radii measured from the side views of the original meshes.
# The same running gear and simulation dimensions are used on all four cars.
LAYOUT = {
    # model                              front   rear    front Y  rear Y  radius front/rear
    "jdm-tuner-sports-car": ("street",    .535,  -.530,  -.122,   -.124,  .145, .145),
    "gt-race-car": ("track",              .540,  -.604,  -.104,   -.108,  .155, .152),
    "1990s-pop-up-headlight-car": ("drift", .513, -.539,  -.122,   -.120,  .146, .143),
}

def load(file):
    raw = file.read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    return json.loads(raw[20:20+size]), memoryview(raw)[28+size:]

def buffer_view(doc, data, index):
    info = doc["bufferViews"][index]
    offset = info.get("byteOffset", 0)
    return data[offset:offset+info["byteLength"]]

def decode(doc, data, index):
    info = doc["accessors"][index]
    view = doc["bufferViews"][info["bufferView"]]
    width = {"SCALAR":1, "VEC2":2, "VEC3":3}[info["type"]]
    dtype = np.dtype({5126:"<f4", 5125:"<u4", 5123:"<u2"}[info["componentType"]])
    return np.ndarray(
        (info["count"], width), dtype,
        buffer_view(doc, data, info["bufferView"]), info.get("byteOffset", 0),
        (view.get("byteStride", dtype.itemsize*width), dtype.itemsize),
    )

def refine_panels(positions, normals, faces, wheel, paint, glazing, detail):
    """Relax noisy sheet metal while pinning wheel openings and strong creases."""
    _, first, remap = np.unique(
        np.rint(positions * 40000).astype(np.int32), axis=0, return_index=True, return_inverse=True
    )
    welded = positions[first].astype(np.float64)
    tri = remap[faces]
    total = np.zeros(len(welded))
    eligible = np.zeros_like(total)
    np.add.at(total, tri.ravel(), 1)
    np.add.at(eligible, tri[(paint | glazing) & ~wheel & ~detail].ravel(), 1)
    mobility = np.clip((eligible / np.maximum(total, 1) - .38) / .62, 0, 1)
    # Pin the boundaries and the very sharp folds, including imported intakes,
    # wheel arches, wing tips and the edges of popup lamp housings.
    edge = np.sort(np.concatenate([tri[:, [0,1]], tri[:, [1,2]], tri[:, [2,0]]]), axis=1)
    pairs, count = np.unique(edge, axis=0, return_counts=True)
    mobility[pairs[count == 1].ravel()] = 0
    area_vectors = np.cross(welded[tri[:,1]]-welded[tri[:,0]], welded[tri[:,2]]-welded[tri[:,0]])
    polygon_n = area_vectors / np.maximum(1e-8, np.linalg.norm(area_vectors, axis=1, keepdims=True))
    averaged = np.zeros_like(welded)
    for i in range(3):
        np.add.at(averaged, tri[:,i], polygon_n)
    averaged /= np.maximum(1e-8,np.linalg.norm(averaged,axis=1,keepdims=True))
    agreement = np.clip((averaged[tri] * polygon_n[:,None]).sum(axis=2), 0, 1)
    crease = np.ones(len(welded))
    np.minimum.at(crease, tri.ravel(), agreement.ravel())
    mobility *= np.clip((crease-.34)/.48,0,1)
    a, b = np.concatenate([pairs, pairs[:,::-1]]).T
    # Limit tangential drift. All copies of each UV seam share displacements.
    confidence = np.clip((averaged[a] * averaged[b]).sum(axis=1), 0.02, 1) ** 2
    degree = np.bincount(a, weights=confidence, minlength=len(welded))
    current = welded.copy()
    for _ in range(10):
        for gain in (.63,-.52):
            acc = np.zeros_like(current)
            np.add.at(acc, a, (current[b]-current[a]) * confidence[:,None])
            step = acc / np.maximum(1e-8,degree[:,None])
            perpendicular = averaged * (step*averaged).sum(axis=1,keepdims=True)
            current += gain * (perpendicular + .38 * (step-perpendicular)) * mobility[:,None]
        motion = current-welded
        current = welded + motion*np.minimum(1,.038/np.maximum(np.linalg.norm(motion,axis=1),1e-8))[:,None]
    smooth = np.zeros_like(welded)
    final_n = np.cross(current[tri[:,1]]-current[tri[:,0]],current[tri[:,2]]-current[tri[:,0]])
    final_n /= np.maximum(1e-8,np.linalg.norm(final_n,axis=1,keepdims=True))
    for i in range(3):
        np.add.at(smooth, tri[:,i], final_n)
    smooth /= np.maximum(1e-8,np.linalg.norm(smooth,axis=1,keepdims=True))
    # Keep authored hard normals, blend only on coherent sheet metal.
    factor = (.78*mobility[remap] * np.clip(((normals*smooth[remap]).sum(axis=1)-.4)/.43,0,1))[:,None]
    normals = normals*(1-factor)+smooth[remap]*factor
    normals /= np.maximum(1e-8,np.linalg.norm(normals,axis=1,keepdims=True))
    print("  surface movement in mm", round(1000*np.max(np.linalg.norm(current-welded,axis=1)),1), flush=True)
    return current[remap].astype("<f4"), normals.astype("<f4")

def prepare(source, target, settings):
    name, front, rear, front_y, rear_y, front_radius, rear_radius = settings
    original, raw = load(source)
    primitive = original["meshes"][0]["primitives"][0]
    p, normal, uv = [decode(original, raw, primitive["attributes"][key]).copy()
                     for key in ["POSITION","NORMAL","TEXCOORD_0"]]
    faces = decode(original, raw, primitive["indices"]).reshape(-1, 3)
    # The catalog meshes contain baked texture and joined wheel/arch geometry.
    # Mask the wheel faces, keeping the outer fender even around the upper arc.
    x, y, z = np.mean(p[faces], axis=1).T
    nx, ny, nz = np.mean(normal[faces], axis=1).T
    wheel = np.zeros(len(faces), dtype=bool)
    for axle, height, radius in [(front,front_y,front_radius),(rear,rear_y,rear_radius)]:
        rr = np.hypot(y-height, z-axle)
        wheel |= (np.abs(x) > .212) & (rr < radius * 1.015) & (y < height+radius*.97)
    midpoint = (front + rear) / 2
    z_scale = 2.82 / (front - rear)
    sy = .362 / ((front_radius + rear_radius) / 2)
    height = (front_y + rear_y) / 2
    sx = 1.065 / np.quantile(np.abs(p[:,0]), .991)
    p = (p - np.array([0,height,midpoint], np.float32)) * np.array([sx,sy,z_scale],np.float32)
    p[:,1] += .362
    normal /= np.array([sx,sy,z_scale],np.float32)
    normal /= np.maximum(1e-8,np.linalg.norm(normal,axis=1,keepdims=True))

    material = original["materials"][0]
    color_index = material["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    color_image = original["images"][original["textures"][color_index]["source"]]
    im = np.asarray(Image.open(io.BytesIO(buffer_view(original,raw,color_image["bufferView"]))).convert("RGB"))
    # Take three interior samples per triangle to avoid crossing texture-island seams.
    tc = uv[faces]
    points = ((tc * .5 + tc.mean(axis=1,keepdims=True) * .5) % 1)
    rgb = np.median(im[(points[:,:,1]*im.shape[0]).astype(int),(points[:,:,0]*im.shape[1]).astype(int)],axis=1)
    r,g,b = rgb.T
    peak = rgb.max(axis=1)
    chroma = peak - rgb.min(axis=1)
    sides = np.abs(x) > .25
    # The window is a low-chroma surface above the belt line. Keep the solid
    # roof when its normal is nearly vertical and pick up the sloping screens.
    glass = (y > (.072 if name == "track" else .092)) & (np.abs(z) < .59) & (chroma < 29)
    glass &= ((sides & (np.abs(nx) > .47)) | ((np.abs(nz) > .38) & (np.abs(ny) < .94)))
    glass &= (peak < (174 if name == "track" else 164))
    rear_light = (z < -.71) & (y > -.058) & (y < .155) & (r > g*1.22) & (r > b*1.02) & (r > 82)
    if name == "track":
        # The orange race livery wraps the tail. Only the small red lens
        # regions should grow brighter when the driver brakes.
        rear_light &= (r > g*2.7) & (r > b*1.6) & (y > .026) & (y < .118) & (np.abs(x) > .15) & (z < -.77)
    if name == "drift":
        # Separate the license plate/trim and preserve the original popup lamp pods.
        rear_light &= (r > g*1.75) & (peak < 196) & (np.abs(x) > .21)
    front_light = (z > .65) & (y > -.015) & (y < .18) & (peak > 149) & (chroma < 36)
    if name == "street":
        paint = (b-r > 8) & (b-g > 10) & (peak > 52)
    elif name == "drift":
        paint = (r-g > 23) & (r-b > 13) & (peak > 78)
    else:
        paint = ((r-g > 24) & (r-b > 23) & (peak > 110)) | ((chroma < 29) & (peak > 131))
    paint &= (y > -.184) & ~glass & ~rear_light & ~front_light
    glass &= ~wheel
    rear_light &= ~wheel & ~glass
    front_light &= ~wheel & ~glass
    paint &= ~wheel
    panel = ~(wheel | rear_light | front_light)
    p, normal = refine_panels(p, normal, faces, wheel, paint, glass, rear_light | front_light)
    paint_mask = Image.new("L", (im.shape[1], im.shape[0]))
    glass_mask = Image.new("L", paint_mask.size)
    for channel, region in [(paint_mask, paint), (glass_mask, glass)]:
        draw = ImageDraw.Draw(channel)
        for tri in uv[faces[region]]:
            draw.polygon([tuple(point) for point in tri * np.array(channel.size)], fill=255)
    rgb_channels = im.astype(np.float32)
    R,G,B = rgb_channels.transpose(2,0,1)
    delta = rgb_channels.max(axis=2) - rgb_channels.min(axis=2)
    if name == "street":
        color_score = np.minimum(B-R-2, B-G-3)
    elif name == "drift":
        color_score = np.minimum(R-G-11, R-B-7)
    else:
        color_score = np.maximum(23-delta, np.minimum(R-G-16,R-B-16))
    saturation_mask = np.clip(color_score / 14,0,1)
    base_mask = np.asarray(paint_mask.filter(ImageFilter.MaxFilter(13)), np.float32) / 255
    neutral = np.asarray(glass_mask.filter(ImageFilter.MaxFilter(11)), np.float32) / 255
    glass_weight = np.clip((37-delta)/20,0,1)
    red = Image.fromarray((255 * saturation_mask * base_mask).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.3))
    green = Image.fromarray((255 * glass_weight * neutral).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.3))
    # The channels cross the vendor's UV islands smoothly without tinting
    # small details such as grille blades and the edges of the lamps.
    mask_file = io.BytesIO()
    Image.merge("RGB",(red,green,Image.new("L", red.size))).save(mask_file,format="PNG",optimize=True)

    doc = copy.deepcopy(original)
    blob = bytearray(raw[:original["buffers"][0]["byteLength"]])
    def add(arr, target, kind, component):
        blob.extend(bytes((-len(blob)) % 4))
        v = len(doc["bufferViews"])
        doc["bufferViews"].append({"buffer":0, "byteOffset":len(blob), "byteLength":arr.nbytes, "target":target})
        blob.extend(np.ascontiguousarray(arr).tobytes())
        i = len(doc["accessors"])
        a = {"bufferView":v,"componentType":component,"count":len(arr),"type":kind}
        if kind == "VEC3" and target == 34962:
            a.update(min=arr.min(axis=0).tolist(),max=arr.max(axis=0).tolist())
        doc["accessors"].append(a)
        return i
    attrs = { "POSITION":add(p,34962,"VEC3",5126), "NORMAL":add(normal,34962,"VEC3",5126),
              "TEXCOORD_0":primitive["attributes"]["TEXCOORD_0"] }
    blob.extend(bytes((-len(blob)) % 4))
    view_index = len(doc["bufferViews"])
    mask_data = mask_file.getvalue()
    doc["bufferViews"].append({"buffer":0, "byteOffset":len(blob), "byteLength":len(mask_data)})
    blob.extend(mask_data)
    mask_source = len(doc["images"])
    doc["images"].append({"mimeType":"image/png","bufferView":view_index,"name":"Body and glass mask"})
    doc["extras"] = {"bodyMask":len(doc["textures"])}
    doc["textures"].append({"source":mask_source})
    parts = [("BakedSkin",panel),("Shell",paint),("Glazing",glass),("TailLights",rear_light),("HeadLights",front_light)]
    doc["meshes"] = []
    doc["nodes"] = []
    for label,mask in parts:
        indices = faces[mask].ravel().astype("<u4")
        if not len(indices):
            continue
        i = len(doc["nodes"])
        doc["meshes"].append({"primitives":[{"attributes":attrs, "indices":add(indices,34963,"SCALAR",5125), "material":0}]})
        doc["nodes"].append({"name":label,"mesh":i})
    doc["scenes"] = [{"nodes":list(range(len(doc["nodes"])))}]
    doc["scene"] = 0
    doc["buffers"][0]["byteLength"] = len(blob)
    blob.extend(bytes((-len(blob)) % 4))
    header = json.dumps(doc,separators=(",",":")).encode()
    header += b" " * ((-len(header)) % 4)
    output = struct.pack("<4sII",b"glTF",2,28+len(header)+len(blob))
    output += struct.pack("<I4s",len(header),b"JSON") + header
    output += struct.pack("<I4s",len(blob),b"BIN\0") + blob
    target.write_bytes(output)
    print(name, [(label,int(mask.sum())) for label,mask in parts], flush=True)

if __name__ == "__main__":
    source, output = map(Path, sys.argv[1:3])
    output.mkdir(parents=True,exist_ok=True)
    for slug,settings in LAYOUT.items():
        prepare(source/(slug+".glb"), output/(settings[0]+".glb"),settings)
