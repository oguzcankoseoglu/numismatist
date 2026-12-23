"""Build the static page and local synthetic tray without shipping a Python server."""

from hashlib import sha256
from pathlib import Path
import cv2

from app import app
from coins import EURO_DIAMETERS, demo_image

OUT = Path(__file__).parent / "docs"


def build():
    OUT.mkdir(exist_ok=True)
    with app.app_context():
        page = app.jinja_env.get_template("index.html").render(
            diameters=EURO_DIAMETERS, browser=True
        )
    # Refresh the entry modules and CSS when the public page changes.
    stamp = sha256(page.encode())
    for item in sorted((OUT / "static").iterdir()):
        if item.suffix in {".js", ".css", ".mjs"}:
            stamp.update(item.read_bytes())
    version = stamp.hexdigest()[:12]
    for name in ("bench.js", "bench.css", "cash.css"):
        page = page.replace(f'./static/{name}"', f'./static/{name}?v={version}"')
    clean = "\n".join(line.rstrip() for line in page.splitlines()).rstrip()
    (OUT / "index.html").write_text(clean + "\n", encoding="utf-8")
    if not cv2.imwrite(str(OUT / "tray.webp"), demo_image(), [cv2.IMWRITE_WEBP_QUALITY, 101]):
        raise RuntimeError("Could not encode the demonstration tray.")


if __name__ == "__main__":
    build()
