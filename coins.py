"""Measure separated coins against a plain contrasting surface."""

from datetime import datetime, timezone
from io import BytesIO
import math

import cv2
import numpy as np
from PIL import Image, ImageOps

# euro cents -> nominal diameter in mm (European Central Bank)
EURO_DIAMETERS = {1: 16.25, 2: 18.75, 5: 21.25, 10: 19.75,
                  20: 22.25, 50: 24.25, 100: 23.25, 200: 25.75}
MAX_PIXELS = 16_000_000
MAX_IMAGE_BYTES = 8 * 1024 * 1024
PREVIEW_EDGE = 1280
DEMO_SCALE = 4.0


class InvalidInput(ValueError):
    """The supplied measurement cannot be processed."""


def parse_scale(value):
    if value is None or value == "":
        return None
    try:
        scale = float(value)
        if math.isfinite(scale) and 0.01 <= scale <= 10000:
            return scale
    except (TypeError, ValueError):
        pass
    raise InvalidInput("Enter a scale between 0.01 and 10000 pixels per mm.")


def decode(data):
    """Check dimensions before expanding an image. Apply camera orientation."""
    if len(data) > MAX_IMAGE_BYTES:
        raise InvalidInput("Choose a JPEG or PNG smaller than 8 MiB.")
    try:
        with Image.open(BytesIO(data), formats=["JPEG", "PNG"]) as source:
            if source.width * source.height > MAX_PIXELS or min(source.size) < 32:
                raise InvalidInput("Use a photo of at most 16 MP and at least 32 px per side.")
            if min(source.size) * PREVIEW_EDGE < 32 * max(source.size):
                raise InvalidInput("Use a less panoramic photo with space around each coin.")
            if getattr(source, "is_animated", False):
                raise InvalidInput("Choose a still JPEG or PNG photo.")
            image = ImageOps.exif_transpose(source).convert("RGB")
            return cv2.cvtColor(np.asarray(image), cv2.COLOR_RGB2BGR)
    except InvalidInput:
        raise
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError) as error:
        raise InvalidInput("Choose a readable JPEG or PNG photo.") from error


def _circles(image):
    """Separate the foreground by colour distance to the median border pixel."""
    height, width = image.shape[:2]
    border = np.concatenate([image[0], image[-1], image[:, 0], image[:, -1]])
    background = tuple(np.median(border, axis=0).astype(float).tolist())
    distance = cv2.absdiff(image, background).max(axis=2)
    mask = cv2.inRange(cv2.medianBlur(distance, 5), 42, 255)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for contour in contours:
        x, y, w, h = cv2.boundingRect(contour)
        if x == 0 or y == 0 or x + w >= width or y + h >= height:
            continue  # clipped by frame
        if min(w, h) < 20 or min(w, h) / max(w, h) < 0.90:
            continue
        area = cv2.contourArea(contour)
        perimeter = cv2.arcLength(contour, True)
        if not perimeter or 4 * math.pi * area / perimeter**2 < 0.81:
            continue
        (cx, cy), radius = cv2.minEnclosingCircle(contour)
        if area < 0.89 * math.pi * radius**2:
            continue
        # The contour runs through boundary pixel centres. Include half a pixel.
        yield cx, cy, math.sqrt(area / math.pi) + 0.5


def _denomination(diameter_mm):
    if diameter_mm is None:
        return None
    return next((cents for cents, nominal in EURO_DIAMETERS.items()
                 if abs(nominal - diameter_mm) <= 0.30), None)


def measure(image, pixels_per_mm=None):
    """Return original-pixel measurements and an annotated JPEG preview."""
    scale = parse_scale(pixels_per_mm)
    height, width = image.shape[:2]
    factor = min(1.0, PREVIEW_EDGE / max(height, width))
    if min(height, width) * factor < 32:
        raise InvalidInput("Use a less panoramic photo with room around each coin.")
    preview = cv2.resize(image, None, fx=factor, fy=factor, interpolation=cv2.INTER_AREA)
    circles = sorted(_circles(preview), key=lambda c: (c[1], c[0]))
    coins = []
    for index, (x, y, radius) in enumerate(circles, 1):
        diameter = 2 * radius / (factor * scale) if scale is not None else None
        coins.append({
            "x": round(x / factor, 2), "y": round(y / factor, 2),
            "radius": round(radius / factor, 2),
            "diameter_mm": round(diameter, 3) if diameter is not None else None,
            "cents": _denomination(diameter),
        })
        _mark(preview, index, round(x), round(y), round(radius))
    ok, jpeg = cv2.imencode(".jpg", preview, [cv2.IMWRITE_JPEG_QUALITY, 90])
    if not ok:
        raise RuntimeError("Could not encode the preview")
    matched = [coin["cents"] for coin in coins if coin["cents"] is not None]
    result = {
        "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "image_width": width, "image_height": height,
        "pixels_per_mm": scale, "coins": coins, "coin_number": len(coins),
        "coin_radii": [c["radius"] for c in coins],
        "estimated_cents": sum(matched) if scale is not None else None,
        "unknown_count": len(coins) - len(matched),
    }
    return result, jpeg.tobytes()


def _mark(image, index, x, y, radius):
    ink, mint = (48, 37, 17), (178, 242, 122)
    cv2.circle(image, (x, y), radius + 3, mint, 2, cv2.LINE_AA)
    badge = min(radius, max(10, round(max(image.shape[:2]) / 48)))
    cx, cy = x - round(0.65 * radius), y - round(0.65 * radius)
    cv2.circle(image, (cx, cy), badge, mint, -1, cv2.LINE_AA)
    font = cv2.FONT_HERSHEY_DUPLEX
    scale = badge / (24 if index < 100 else 32)
    (w, h), _ = cv2.getTextSize(str(index), font, scale, 1)
    cv2.putText(image, str(index), (cx - w // 2, cy + h // 2), font, scale, ink, 1, cv2.LINE_AA)


def _relief(cents, tilt):
    """Raise the lettering and twelve stars on a common die before resizing."""
    die = np.zeros((401, 401), np.uint8)
    for angle in np.arange(12) * np.pi / 6:
        center = 200 + 163 * np.array([np.cos(angle), np.sin(angle)])
        rays = np.arange(10) * np.pi / 5 - np.pi / 2
        star = np.stack((np.cos(rays), np.sin(rays)), axis=1)
        points = center + star * np.tile([17, 7], 5)[:, None]
        cv2.fillPoly(die, [np.rint(points).astype(np.int32)], 215)
    number = str(cents if cents < 100 else cents // 100)
    units = "EURO CENT" if cents < 100 else "EURO"
    font = cv2.FONT_HERSHEY_DUPLEX
    for label, y, size, width in [(number, 238, 6.25, 16), (units, 282, 1.1, 4)]:
        length = cv2.getTextSize(label, font, size, width)[0][0]
        cv2.putText(die, label, (200 - length // 2, y), font, size, 255, width, cv2.LINE_AA)
    rotation = cv2.getRotationMatrix2D((200, 200), tilt, 1)
    return cv2.warpAffine(die, rotation, die.shape)


def demo_image():
    """Light six synthetic coins on matte graphite, preserving exact tray geometry."""
    rng = np.random.default_rng(42)
    y, x = np.indices((360, 600), dtype=np.float32)
    light = 14 * np.exp(-((x - 190)**2 + (y - 90)**2) / 86000)
    image = (light + rng.normal(0, 2.2, x.shape))[..., None] + [17, 14, 11]
    brass, silver, copper = (78, 162, 202), (179, 185, 184), (64, 109, 188)
    # Work in small, equally sized patches. Only the exact disk receives metal.
    dy, dx = np.mgrid[-72:73, -72:73].astype(np.float32)
    distance, angle = np.hypot(dx, dy), np.arctan2(dy, dx)
    tray = [(110, 89, 200, 8), (308, 97, 50, -9), (494, 109, 10, 4),
            (128, 242, 5, -12), (284, 259, 100, -4), (462, 271, 20, 13)]
    for cx, cy, cents, tilt in tray:
        radius = EURO_DIAMETERS[cents] * DEMO_SCALE / 2
        patch = image[cy-72:cy+73, cx-72:cx+73]
        shadow = np.hypot(dx - 4, dy - 7) - radius
        patch *= (1 - 0.83 / (1 + np.exp(shadow / 3)))[..., None]

        # A softbox catches the raised type, the grooved rim and the inner seam.
        r = distance / radius
        die = _relief(cents, tilt)
        side = 2 * round(radius) + 1
        height = np.zeros_like(r)
        offset = (len(height) - side) // 2
        height[offset:offset+side, offset:offset+side] = cv2.resize(
            die, (side, side), interpolation=cv2.INTER_AREA) / 255
        height += np.exp(-((r - .964) / .028)**2) * (.72 + .28 * np.cos(94 * angle))
        height -= .44 * np.exp(-((r - .907) / .016)**2)
        height -= .55 * np.exp(-((r - .705) / .019)**2)
        gy, gx = np.gradient(cv2.GaussianBlur(height, (3, 3), .48))
        shine = .92 + .16 * np.sin(.09 * (dx + dy) + tilt) + .10 * np.cos(angle * 2)
        shine += .08 * height + 1.07 * gx + 1.27 * gy + rng.normal(0, .046, r.shape)
        outside = silver if cents == 200 else copper if cents < 10 else brass
        inside = silver if cents == 100 else brass if cents == 200 else outside
        metal = np.where((r < .705)[..., None], inside, outside)
        specular = 104 * np.maximum(0, shine - 1.13)
        # Keep rim shadows distinguishable from the field for contour detection.
        colour = metal * np.maximum(.44, shine)[..., None] + specular[..., None]
        patch[r <= 1] = colour[r <= 1]
    return np.clip(image, 0, 255).astype(np.uint8)
