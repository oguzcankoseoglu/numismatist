"""Local web UI. No external controller, Pi libraries or camera needed."""

import base64
from contextlib import closing
from pathlib import Path
import sqlite3

import cv2
from flask import Flask, jsonify, render_template, request

from coins import (
    DEMO_SCALE, EURO_DIAMETERS, MAX_IMAGE_BYTES, PREVIEW_EDGE, InvalidInput,
    decode, demo_image, measure, parse_scale,
)

app = Flask(__name__, static_folder="docs/static", static_url_path="/static")
app.config.update(
    MAX_CONTENT_LENGTH=MAX_IMAGE_BYTES,
    MAX_FORM_PARTS=8,
    MAX_FORM_MEMORY_SIZE=128 * 1024,
    TRUSTED_HOSTS=["127.0.0.1", "localhost", "[::1]"],
    DATABASE=Path(app.instance_path) / "measurements.sqlite3",
)


def _database():
    path = Path(app.config["DATABASE"])
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("""
        CREATE TABLE IF NOT EXISTS measurements (
            id INTEGER PRIMARY KEY,
            timestamp TEXT NOT NULL,
            coin_number INTEGER NOT NULL,
            estimated_cents INTEGER,
            unknown_count INTEGER NOT NULL
        )
    """)
    return db


def _result(image, scale, *, save):
    data, jpeg = measure(image, scale)
    # Keep the annotated JPEG for download. Draw switchable guides over a
    # clean, bounded preview in the browser, stripping the original metadata.
    factor = min(1.0, PREVIEW_EDGE / max(image.shape[:2]))
    if factor < 1:
        image = cv2.resize(image, None, fx=factor, fy=factor, interpolation=cv2.INTER_AREA)
    ok, raw = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, 94])
    if not ok:
        raise RuntimeError("Could not encode the source preview")
    data["preview"] = "data:image/jpeg;base64," + base64.b64encode(raw).decode("ascii")
    if save:
        with closing(_database()) as db, db:
            db.execute("""
                INSERT INTO measurements (timestamp, coin_number, estimated_cents, unknown_count)
                VALUES (:timestamp, :coin_number, :estimated_cents, :unknown_count)
            """, data)
            db.execute("""
                DELETE FROM measurements WHERE id NOT IN
                    (SELECT id FROM measurements ORDER BY id DESC LIMIT 20)
            """)
    data["image"] = "data:image/jpeg;base64," + base64.b64encode(jpeg).decode("ascii")
    return jsonify(data)


@app.errorhandler(InvalidInput)
def invalid(error):
    return jsonify(error=str(error)), 400


@app.errorhandler(413)
def too_large(error):
    return jsonify(error="Please use a smaller photo. Requests are limited to 8 MiB."), 413


@app.errorhandler(sqlite3.Error)
def database_error(error):
    app.logger.exception("Database error")
    return jsonify(error="Could not access local history. Check the instance folder."), 500


@app.before_request
def only_local_forms():
    origin = request.headers.get("Origin")
    if request.method == "POST" and (
        (origin and origin != request.host_url.rstrip("/"))
        or request.headers.get("Sec-Fetch-Site") == "cross-site"
    ):
        return jsonify(error="Use the local coin desk."), 403


@app.after_request
def no_cache(response):
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(), geolocation=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; frame-ancestors 'none'; form-action 'self'; "
        "object-src 'none'; base-uri 'none'; img-src 'self' data:; style-src 'self'; "
        "style-src-attr 'unsafe-inline'; worker-src 'self'"
    )
    return response


@app.get("/")
def index():
    return render_template("index.html", diameters=EURO_DIAMETERS)


@app.get("/demo")
def demo():
    return _result(demo_image(), DEMO_SCALE, save=False)


@app.post("/measure")
def measure_photo():
    if (set(request.files) != {"image"} or len(request.files.getlist("image")) != 1
            or set(request.form) - {"pixels_per_mm"}
            or len(request.form.getlist("pixels_per_mm")) > 1):
        raise InvalidInput("Choose one photo and at most one scale.")
    photo = request.files["image"]
    scale = parse_scale(request.form.get("pixels_per_mm"))
    return _result(decode(photo.read()), scale, save=True)


@app.get("/history")
def history():
    with closing(_database()) as db:
        rows = db.execute("""
            SELECT timestamp, coin_number, estimated_cents, unknown_count
            FROM measurements ORDER BY id DESC LIMIT 20
        """).fetchall()
    return jsonify(measurements=[dict(row) for row in rows])


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)
