"""Bake the tiled Fuji Rush surface textures. Requires Pillow and NumPy."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

OUTPUT = Path(__file__).resolve().parents[1] / "public" / "pbr"
# Base reflectance (sRGB), relief strength, and average roughness in linear space.
SURFACES = {
    "road": ((69, 71, 76), 1.65, 196),
    "wood": ((169, 65, 43), 1.15, 211),
    "carbon": ((44, 46, 52), 0.95, 235),
    "rock": ((101, 98, 102), 1.5, 226),
    "concrete": ((147, 147, 149), 1.32, 217),
    "gravel": ((143, 125, 111), 1.8, 226),
    "curb": ((212, 43, 48), 0.6, 223),
    "paint": ((250, 250, 250), 0.22, 251),
    "metal": ((242, 243, 244), 0.58, 237),
    "detail": ((236, 237, 239), 0.73, 244),
    "rubber": ((231, 231, 233), 0.86, 239),
    "leather": ((240, 240, 240), 1.2, 242),
    "fabric": ((241, 241, 242), 0.9, 243),
    "skin": ((253, 250, 248), 0.5, 248),
    "glass": ((252, 253, 254), 0.085, 251),
    "bark": ((237, 226, 221), 1.68, 237),
    "leaf": ((248, 249, 246), 0.57, 242),
    "water": ((244, 249, 252), 0.52, 248),
}

def tile_noise(rng, size, width, height):
    grid = rng.integers(16, 240, (height, width), dtype=np.uint8)
    tiled = np.pad(grid, 1, mode="wrap")
    # Sampling the central period keeps both ends of a repeat tile continuous.
    box = (1, 1, width + 1, height + 1)
    return np.asarray(
        Image.fromarray(tiled).resize((size, size), Image.Resampling.BICUBIC, box),
        dtype=np.float32,
    ) / 128 - 1

def material(name, tint, relief, roughness, seed):
    size = 4096 if name in {"road", "paint"} else 2048
    rng = np.random.default_rng(seed)
    axis = np.arange(size, dtype=np.float32) * (2 * np.pi / size)
    x, y = axis[None, :], axis[:, None]
    broad = tile_noise(rng, size, 22, 22)
    fine = tile_noise(rng, size, size // 6, size // 6)
    grain = tile_noise(rng, size, 134, 131)
    height = 8 * grain + 5 * fine + 14 * broad
    if name in {"wood", "bark"}:
        knots = tile_noise(rng, size, 18, 5)
        height += 6 * np.sin(x * 91 + 9 * knots) + 10 * tile_noise(rng, size, 256, 12)
    elif name in {"carbon", "fabric"}:
        repeats = 64 if name == "carbon" else 128
        phase_x, phase_y = x * repeats, y * repeats
        woven = np.cos(phase_x / 2) * np.cos(phase_y / 2)
        height = 5 * np.cos(phase_x) + 5 * np.cos(phase_y) + 8 * woven + fine * 3
    elif name == "metal":
        height = 10 * tile_noise(rng, size, 8, 560) + fine * 2
    elif name == "water":
        height = 9 * np.sin(y * 90 + broad * 4 + x * 7) + 4 * np.cos(y * 127 + x * 11 + broad * 2)
    elif name in {"paint", "glass", "skin"}:
        height = 10 * fine + 4 * grain
    elif name == "rubber":
        height += 6 * np.sin(y * 101 + x * 49)
    elif name == "gravel":
        height += grain * grain * 19

    # Color stays independent of lighting. Use subtler variations on tinted parts.
    contrast = 0.45 if min(tint) > 200 and name != "curb" else 0.88
    albedo = np.clip(np.asarray(tint, np.float32) + height[..., None] * contrast, 0, 255)
    albedo = Image.fromarray(albedo.astype(np.uint8))
    if name in {"road", "curb"}:
        draw = ImageDraw.Draw(albedo)
        if name == "curb":
            draw.rectangle((0, size // 2, size, size), fill=(226, 223, 215))
        else:
            for a, b, length in [(120, 160, size), (2028, 2068, 1692), (3936, 3976, size)]:
                draw.rectangle((a, 0, b, length), fill=(225, 222, 207))

    dx = (np.roll(height, 1, axis=1) - np.roll(height, -1, axis=1)) * (relief / 32)
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * (relief / 32)
    normal = np.empty((size, size, 3), dtype=np.uint8)
    norm = 127.5 / np.sqrt(1 + dx * dx + dy * dy)
    normal[..., 0] = 127.5 + dx * norm
    normal[..., 1] = 127.5 + dy * norm
    normal[..., 2] = 127.5 + norm
    rough = np.clip(roughness + 0.65 * height, 0, 255).astype(np.uint8)
    for channel, image, quality in [
        ("color", albedo, 77),
        ("normal", Image.fromarray(normal), 84),
        ("rough", Image.fromarray(rough), 79),
    ]:
        image.save(OUTPUT / f"{name}-{channel}.webp", quality=quality, method=3)
    print(f"{name}: {size} × {size}", flush=True)

if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for seed, (name, values) in enumerate(SURFACES.items(), 171):
        material(name, *values, seed)
