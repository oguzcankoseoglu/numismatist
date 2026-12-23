"""Build the static page and local synthetic tray without shipping a Python server."""

from hashlib import sha256
from pathlib import Path
import re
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
    # Pages caches modules individually. Give imports, including the scan
    # worker, the same version as the page. Hash their unversioned contents
    # so a second build is reproducible and leaves the checkout clean.
    stamp = sha256(page.encode())
    imports = re.compile(r"""(['"]\./[\w.-]+\.mjs)(?:\?v=[a-f0-9]{12})?(?=['"])""")
    modules = {}
    for item in sorted((OUT / "static").iterdir()):
        if item.suffix in {".js", ".mjs"}:
            data = imports.sub(r"\1", item.read_text(encoding="utf-8"))
            stamp.update(data.encode())
            modules[item] = data
        elif item.suffix in {".css", ".svg"}:
            stamp.update(item.read_bytes())
    version = stamp.hexdigest()[:12]
    for path, data in modules.items():
        built = imports.sub(lambda m: m[1] + "?v=" + version, data)
        if built != path.read_text(encoding="utf-8"):
            path.write_text(built, encoding="utf-8")
    for name in ("bench.js", "bench.css", "cash.css", "iris.svg"):
        page = page.replace(f'./static/{name}"', f'./static/{name}?v={version}"')
    clean = "\n".join(line.rstrip() for line in page.splitlines()).rstrip()
    (OUT / "index.html").write_text(clean + "\n", encoding="utf-8")
    if not cv2.imwrite(str(OUT / "tray.webp"), demo_image(), [cv2.IMWRITE_WEBP_QUALITY, 101]):
        raise RuntimeError("Could not encode the demonstration tray.")


if __name__ == "__main__":
    build()
