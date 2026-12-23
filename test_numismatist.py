"""Run with python -m unittest -v. No network or physical devices required."""

from base64 import b64decode
from io import BytesIO
import json
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import cv2
import numpy as np
from PIL import Image

from app import app
from cli import capture
from coins import DEMO_SCALE, EURO_DIAMETERS, InvalidInput, decode, demo_image, measure


def encode(image, extension=".png"):
    return cv2.imencode(extension, image)[1].tobytes()


class DetectorTests(unittest.TestCase):
    def test_synthetic_tray(self):
        results, preview = measure(demo_image(), DEMO_SCALE)
        self.assertEqual(results["coin_number"], 6)
        self.assertEqual([c["cents"] for c in results["coins"]], [200, 50, 10, 5, 100, 20])
        self.assertEqual(results["estimated_cents"], 385)
        self.assertEqual(results["unknown_count"], 0)
        self.assertEqual(decode(preview).shape, (360, 600, 3))

    def test_inspection_numbers_and_diameters_share_the_same_scale(self):
        image = demo_image()
        unscaled, _ = measure(image)
        # Reproduce the web desk's "set scale" operation for each known coin.
        for reference, cents in zip(unscaled["coins"], [200, 50, 10, 5, 100, 20]):
            with self.subTest(reference=cents):
                scale = round(2 * reference["radius"] / EURO_DIAMETERS[cents], 4)
                result, _ = measure(image, scale)
                self.assertEqual(result["estimated_cents"], 385)
                self.assertEqual(result["coin_radii"], unscaled["coin_radii"])
                for point, coin in zip(unscaled["coins"], result["coins"]):
                    self.assertEqual((point["x"], point["y"]), (coin["x"], coin["y"]))
                    self.assertAlmostEqual(coin["diameter_mm"], 2 * point["radius"] / scale,
                                           delta=0.005)

    def test_unknowns_excluded_from_subtotal(self):
        image = np.full((300, 500, 3), 255, dtype=np.uint8)
        cv2.circle(image, (95, 140), 65, (5, 5, 5), -1)   # 16.25 mm
        cv2.circle(image, (355, 140), 107, (5, 5, 5), -1)  # 26.75 mm
        result, _ = measure(image, 8)
        self.assertEqual(result["coin_number"], 2)
        self.assertEqual(result["unknown_count"], 1)
        self.assertEqual(result["estimated_cents"], 1)

    def test_blank_with_square_and_clipped_object(self):
        image = np.zeros((300, 400, 3), np.uint8)
        cv2.rectangle(image, (50, 45), (155, 150), (255, 255, 255), -1)
        cv2.circle(image, (397, 140), 65, (230, 230, 230), -1)
        result, _ = measure(image)
        self.assertEqual(result["coins"], [])
        self.assertIsNone(result["estimated_cents"])

    def test_coordinates_are_in_original_pixel_space(self):
        image = np.zeros((1500, 2560, 3), np.uint8)
        cv2.circle(image, (1024, 600), 170, (240, 240, 240), -1)
        result, preview = measure(image, 16)
        coin, = result["coins"]
        self.assertAlmostEqual(coin["radius"], 170, delta=2)
        self.assertAlmostEqual(coin["x"], 1024, delta=2)
        self.assertEqual(coin["cents"], 5)
        self.assertEqual(decode(preview).shape[1], 1280)

    def test_orientation(self):
        photo = Image.new("RGB", (200, 100))
        exif = photo.getexif()
        exif[274] = 6
        stream = BytesIO()
        photo.save(stream, format="JPEG", exif=exif)
        self.assertEqual(decode(stream.getvalue()).shape, (200, 100, 3))

    def test_file_limits_are_applied_before_conversion(self):
        with patch("coins.MAX_IMAGE_BYTES", 16):
            with self.assertRaisesRegex(InvalidInput, "8 MiB"):
                decode(encode(demo_image()))
        with self.assertRaisesRegex(InvalidInput, "panoramic"):
            decode(encode(np.zeros((40, 2000, 3), np.uint8)))
        # A multi-frame PNG is ambiguous for a single till count.
        frames = [Image.new("RGB", (50, 50), colour) for colour in ("blue", "red")]
        stream = BytesIO()
        frames[0].save(stream, "PNG", save_all=True, append_images=frames[1:])
        with self.assertRaisesRegex(InvalidInput, "still"):
            decode(stream.getvalue())

    @patch("cli.subprocess.run")
    def test_camera_is_optional_and_bounded(self, run):
        run.return_value.stdout = encode(demo_image(), ".jpg")
        self.assertEqual(capture().shape, (360, 600, 3))
        self.assertEqual(run.call_args.kwargs["timeout"], 15)
        run.side_effect = subprocess.TimeoutExpired("rpicam-still", 15)
        with self.assertRaises(InvalidInput):
            capture()

    def test_cli_writes_preview_without_overwriting(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder) / "preview.jpg"
            command = [sys.executable, "cli.py", "--demo", "-o", str(output)]
            run = subprocess.run(command, capture_output=True, check=True)
            self.assertEqual(json.loads(run.stdout)["coin_number"], 6)
            self.assertEqual(decode(output.read_bytes()).shape, (360, 600, 3))
            self.assertNotEqual(subprocess.run(command, capture_output=True).returncode, 0)


class AppTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.db = Path(directory.name) / "measurements.sqlite3"
        config = patch.dict(app.config, TESTING=True, DATABASE=self.db)
        config.start()
        self.addCleanup(config.stop)
        self.client = app.test_client()

    def upload(self, data, **fields):
        return self.client.post("/measure", data={"image": (BytesIO(data), "photo.png"), **fields})

    def test_demo_makes_no_history_entry(self):
        html = self.client.get("/").data
        self.assertIn(b"Numismatist", html)
        self.assertIn(b'value="25.75"', html)
        demo = self.client.get("/demo").get_json()
        self.assertEqual(demo["estimated_cents"], 385)
        preview = b64decode(demo["image"].split(",")[1])
        self.assertEqual(decode(preview).shape, (360, 600, 3))
        clean = b64decode(demo["preview"].split(",")[1])
        self.assertEqual(decode(clean).shape, (360, 600, 3))
        self.assertNotEqual(clean, preview)
        self.assertEqual(self.client.get("/history").get_json()["measurements"], [])

    def test_measure_and_history(self):
        photo = encode(demo_image())
        result = self.upload(photo).get_json()
        self.assertEqual(result["coin_number"], 6)
        self.assertEqual(result["unknown_count"], 6)
        self.assertIsNone(result["estimated_cents"])
        self.assertTrue(all(c["diameter_mm"] is None for c in result["coins"]))
        self.assertEqual(self.upload(photo, pixels_per_mm="4").status_code, 200)
        saved = self.client.get("/history").get_json()["measurements"]
        self.assertEqual([r["estimated_cents"] for r in saved], [385, None])
        self.assertEqual(set(saved[0]), {"timestamp", "coin_number", "estimated_cents", "unknown_count"})

    def test_only_twenty_summaries_retained(self):
        blank = encode(np.zeros((40, 40, 3), np.uint8))
        for _ in range(21):
            self.assertEqual(self.upload(blank).status_code, 200)
        db = sqlite3.connect(self.db)
        self.addCleanup(db.close)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM measurements").fetchone()[0], 20)

    def test_invalid_uploads_are_not_recorded(self):
        self.assertEqual(self.client.post("/measure").status_code, 400)
        for payload in [b"not an image", b"", encode(np.zeros((10, 10, 3), np.uint8))]:
            self.assertEqual(self.upload(payload).status_code, 400)
        for scale in ["0", "-1", "nan", "inf", "four"]:
            response = self.upload(encode(demo_image()), pixels_per_mm=scale)
            self.assertEqual(response.status_code, 400)
            self.assertIn("scale", response.get_json()["error"])
        with patch.dict(app.config, MAX_CONTENT_LENGTH=100):
            self.assertEqual(self.upload(encode(demo_image())).status_code, 413)
        self.assertFalse(self.db.exists())

    def test_only_local_forms_can_submit_trays(self):
        for headers in [{"Origin": "https://other.example"},
                        {"Sec-Fetch-Site": "cross-site"}]:
            response = self.client.post("/measure", headers=headers)
            self.assertEqual(response.status_code, 403)
        self.assertFalse(self.db.exists())
        self.assertEqual(self.client.get("/", base_url="http://untrusted.example").status_code, 400)
        headers = self.client.get("/").headers
        self.assertEqual(headers["X-Frame-Options"], "DENY")
        self.assertIn("frame-ancestors 'none'", headers["Content-Security-Policy"])
        self.assertIn("microphone=()", headers["Permissions-Policy"])
        self.assertEqual(headers["Cache-Control"], "no-store")

    def test_reject_ambiguous_measurements_without_history(self):
        tray = encode(demo_image())
        self.assertEqual(self.upload(tray, pixels_per_mm=["4", "5"]).status_code, 400)
        self.assertEqual(self.upload(tray, extra="ignored").status_code, 400)
        files = [(BytesIO(tray), name) for name in ("first.png", "next.png")]
        # The multipart test client spools this two-photo request to disk.
        with self.client.post("/measure", data={"image": files}) as response:
            self.addCleanup(response.request.input_stream.close)
            self.assertEqual(response.status_code, 400)
        self.assertFalse(self.db.exists())

    def test_shared_web_assets_and_static_privacy(self):
        for file in ("bench.css", "bench.js", "cash.mjs", "money.mjs", "camera.mjs", "viewfinder.mjs"):
            res = self.client.get("/static/" + file)
            self.addCleanup(res.close)
            self.assertEqual(res.status_code, 200)
        page = (Path(__file__).parent / "docs" / "index.html").read_text(encoding="utf-8")
        self.assertIn("form-action 'none'", page)
        self.assertNotIn('action="/measure"', page)
        self.assertNotIn('id="history"', page)

    def test_browser_imports_and_worker_match_the_page_version(self):
        root = Path(__file__).parent / "docs"
        page = (root / "index.html").read_text(encoding="utf-8")
        versions = re.findall(r"\?v=([a-f0-9]{12})", page)
        refs = re.findall(r'"\./static/([a-z]+\.(?:js|css|svg))\?v=[a-f0-9]{12}', page)
        self.assertCountEqual(refs, ["iris.svg", "bench.css", "cash.css", "bench.js", "iris.svg"])
        self.assertEqual(len(set(versions)), 1)
        for module in (root / "static").glob("*.*js"):
            code = module.read_text(encoding="utf-8")
            for name, query in re.findall(r"""['"]\./([\w.-]+\.mjs)([^'"]*)['"]""", code):
                self.assertEqual(query, "?v=" + versions[0], module.name)
                self.assertTrue((module.parent / name).is_file(), name)
