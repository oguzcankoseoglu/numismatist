"""Build the static page and local synthetic tray without shipping a Python server."""

from pathlib import Path
import cv2

from app import app
from coins import EURO_DIAMETERS, demo_image

OUT=Path(__file__).parent / "docs"


def build():
    OUT.mkdir(exist_ok=True)
    with app.app_context():
        page=app.jinja_env.get_template("index.html").render(diameters=EURO_DIAMETERS, browser=True)
    (OUT / "index.html").write_text("\n".join(line.rstrip() for line in page.splitlines()).rstrip()+"\n", encoding="utf-8")
    if not cv2.imwrite(str(OUT / "tray.webp"), demo_image(), [cv2.IMWRITE_WEBP_QUALITY, 101]):
        raise RuntimeError("Could not encode the demonstration tray.")


if __name__ == "__main__":
    build()
