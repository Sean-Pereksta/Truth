"""Bake the dragon's looping flame textures. Requires Pillow, NumPy and SciPy.

Flowing bands of turbulence break the hot core into ribbons. The field wraps
in the direction of flow, so the transition from frame 15 to 0 is continuous.
The renderer projects the jet and uses one sprite per burning character.
"""
from pathlib import Path
from math import tau, sin, cos
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import map_coordinates


def clamp(x):
    return np.clip(x, 0., 1.)


def ease(a, b, x):
    t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)


def layer(color, opacity):
    alpha = clamp(opacity)
    return np.stack([alpha * v for v in (*color, 1.)], axis=-1)


def over(bg, fg):
    return bg * (1 - fg[:, :, 3:]) + fg


def image(rgba):
    rgba[:, :, :3] /= np.maximum(1e-5, rgba[:, :, 3:])
    rgba[:, :, 3] *= 255
    return Image.fromarray(np.uint8(np.clip(np.rint(rgba), 0, 255)))


def fire(energy):
    stops = [-.15, .02, .14, .33, .55, .74, .96, 1.12]
    colors = [[94, 38, 24], [149, 46, 18], [212, 53, 8], [249, 93, 9],
              [255, 153, 25], [255, 203, 61], [255, 244, 156], [255, 255, 244]]
    rgb = [np.interp(energy, stops, channel) for channel in zip(*colors)]
    return layer(rgb, ease(-.15, .24, energy))


def noise(rng, u, v, scale, across):
    # The first axis has one period in the travel direction. The second
    # is wider so broad billows have a different cross section at each tip.
    grid = rng.normal(size=(scale, across)).astype('float32')
    return map_coordinates(grid, (u * scale, v * across), order=1, mode='grid-wrap')


def flow(seed, t, x, y):
    rng = np.random.default_rng(seed)
    q = x - t
    bend = noise(rng, q, y, 4, 7)
    shear = noise(rng, x - t * 2, y, 3, 6)
    u = q + .049 * bend
    v = y + .049 * shear
    swirl = noise(rng, u, v, 8, 15) + .53 * noise(rng, u, v, 16, 24)
    u += .028 * swirl
    v += .042 * swirl
    fringe = sum(w * noise(rng, u, v, i, 2 * i) for w, i in
                 [(1., 8), (.55, 17), (.32, 32), (.22, 59), (.1, 101)])
    return shear, bend, swirl, fringe


def jet(t):
    y, x = np.indices((200, 448), dtype='float32')
    x = x / 447
    y = y / 199 - .5
    shear, bend, swirl, fringe = flow(8731, t, x, y)
    radius = .035 + .35 * x
    center = y - radius * (.115 * bend + .115 * swirl + .072 * shear)
    d = np.abs(center) / radius
    width = np.abs(y) / radius
    pulse = .06 * np.sin(3 * tau * (x - t))
    turbulence = (.19 + .81 * x) * (.16 * shear + .27 * swirl + .27 * fringe)
    breakup = ease(.66, 1., x)
    energy = (1.23 + pulse - .46 * x - .68 * d - .48 * d ** 2
              - .76 * breakup + turbulence)
    energy += .25 * np.exp(-19 * d) + .13 * np.sin(22 * d + 2.2 * fringe) * x
    smoke = (.13 + .21 * x) * ease(1.42, .58, width - .15 * fringe) * ease(.2, .85, x)
    glow = .38 * np.exp(-.87 * width ** 2)
    gas = over(layer((54, 43, 42), smoke), layer((250, 76, 7), glow))
    fade = ease(1., .87, x) * ease(.495, .38, np.abs(y))
    return image(over(gas, fire(energy)) * fade[:, :, None])


def cinders(img, seed, t, count):
    rng = np.random.default_rng(seed)
    lights = Image.new('RGBA', img.size)
    draw = ImageDraw.Draw(lights)
    for i in range(count):
        a = (rng.random() + t) % 1.
        dx = rng.uniform(-1., 1.)
        x = 56 + dx * (21 + 21 * a) + sin(dx * 7 + a * 9) * 4
        y = 130 - a * rng.uniform(95, 125)
        alpha = int(235 * ease(.02, .26, a) * ease(.99, .65, a))
        draw.line((x, y, x + dx * 2, y - rng.uniform(2., 7.)),
                  (255, 210 if i % 3 else 124, 64, alpha), 1 + int(i % 3 == 0))
    img.alpha_composite(lights.filter(ImageFilter.GaussianBlur(2)))
    img.alpha_composite(lights)


def upright(t, variant):
    y, x = np.indices((160, 112), dtype='float32')
    x = (x - 55.5) / 112
    y = (132 - y) / 160
    body = variant >= 3
    seed = 1117 + variant * 91
    shear, bend, swirl, fringe = flow(seed, t, y, x)
    wobble = np.sin(y * 9 - t * tau + variant) * .07
    # Let the feet of each flame roll over the surface rather than ending
    # in a straight horizontal edge, especially over the curve of a tabard.
    height_field = y
    y = y - .53 * x ** 2 + .027 * fringe + .015 * bend
    offset = x - (.022 + .085 * y) * (swirl + .47 * shear) - wobble * y
    f = .19 * swirl + .20 * fringe + .12 * bend
    # Cloth catches at the shoulders. Keep the center of a soldier visible.
    energy = np.full_like(x, -1.)
    for i in range(3):
        side = (0, -1, 1)[i]
        base = side * (.194 if body else .136)
        height = (.42 if i else .62) + .078 * sin(variant * 4 + i * 2)
        drift = side * .12 * y
        start = 0
        if body:
            # An irregular silhouette prevents repeated, crown-shaped blazes.
            main = -1 if variant % 2 else 1
            if i == 0:
                height = .2
                base = .094 * main
                start = -.018
            elif side == main:
                height = .56 + .06 * sin(variant)
                drift += main * .05 * sin(t * tau)
            else:
                height = .26 + .11 * cos(variant * 4)
                start = .12
            base *= .84
        w = (.142 if body else .155) * (1. - .72 * clamp(y / height))
        d = (offset - base - drift) / w
        heat = 1.20 - .68 * np.abs(d) ** 1.5 - 1.29 * (y - start) / height + f
        energy = np.maximum(energy, heat - 2 * ease(start + .02, start - .07, y))
    energy -= 2.5 * ease(.01, -.1, y)
    rim = ease(.485, .34, np.abs(x)) * ease(.816, .60, height_field) * ease(-.16, -.03, height_field)
    fog = ease(.14, .56, y) * ease(.47, .18, np.abs(offset) - .065 * fringe)
    smoke = layer((57 + 11 * f, 46 + 10 * f, 44 + 9 * f), fog * (.56 + .4 * f))
    glow = (.36 if body else .50) * np.exp(-9 * x ** 2 - 7 * (y - .15) ** 2)
    # Soft orange light scatters into the folds under the bright flame.
    embers = fire(energy)
    embers *= (.39 + .61 * ease(-.02, .15, y))[:, :, None]
    result = over(over(smoke, layer((255, 91, 9), glow)), embers)
    img = image(result * rim[:, :, None])
    cinders(img, seed, t, 17 if body else 24)
    return img


def bake():
    atlas = Image.new('RGBA', (1792, 1760))
    for frame in range(16):
        t = frame / 16.
        atlas.paste(jet(t), (frame % 4 * 448, frame // 4 * 200))
        for i in range(6):
            atlas.paste(upright(t, i), (frame * 112, 800 + i * 160))
    path = Path(__file__).resolve().parents[2] / 'assets' / 'dragon' / 'fire-breath.webp'
    atlas.save(path, quality=93, method=5)
    print(path, path.stat().st_size)


if __name__ == '__main__':
    bake()
