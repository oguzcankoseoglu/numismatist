# Numismatist

Count coins in an overhead photo, inspect each detection and save a numbered JPEG. With a known scale, the app also estimates euro denominations. The original Raspberry Pi capstone now runs on a laptop with a local Flask app, an OpenCV detector and a command-line interface.

![Numismatist identifies six coins on the demo tray and matches their diameters to euro denominations.](preview.webp)

## Try a tray in your browser

[Open Numismatist](https://oguzcankoseoglu.github.io/numismatist/) on your phone or laptop. On GitHub Pages the image stays on the device. A browser worker performs the measurements and the tab discards them when closed. No upload service, account or camera permission is required to open an existing photo.

The browser and Python editions use separate detectors. The browser estimates circles from contrast, connected regions and their shape. The local OpenCV app uses contour filtering and also keeps a short scan history. Camera angle, scale and lighting affect both. Count by hand before making a financial decision.

## Run the local demo

Use Python 3.10 or newer. From the repository root on Linux or macOS, run the following commands.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python app.py
```

On Windows use `py -m venv .venv` and `.venv\Scripts\Activate.ps1` in PowerShell, then run the same installation and start commands.

Open [127.0.0.1:5000](http://127.0.0.1:5000). The demo passes six synthetic coins through the actual detector. Expect **6 coins, €3.85 matched, 0 unmatched**. Select a numbered ring or row to inspect the coin and compare its measured diameter with the nearest matching euro denomination. Select the round detail to enlarge it. Use the arrow keys to move between coins, then press Escape to return to the tray.

- **Guides** toggles the numbered outlines. Move the pointer across the photo to read its pixel coordinates.
- **Save JPEG** downloads an annotated photo.
- **Export CSV** saves one row per detection with centre coordinates, radius, scale, diameter and estimated euro cents. Pixel values refer to the original oriented photo. Unavailable measurements are blank. The filename and photo stay out of the CSV.

## Scan your own tray

1. Place the coins flat on a plain, contrasting surface with space between each coin and around the edges of the frame. Use soft light and photograph the tray directly from above.
2. Choose a JPEG or PNG or drop one onto the page. Select **Scan photo**. Leave the scale blank to count any currency, tokens or similar circular pieces.
3. For euro estimates, select a detected coin whose denomination you know. Choose its value under **Set scale** and scan the same photo again. Alternatively, divide a known distance in the original image by its real length in millimetres. A 25 mm reference spanning 100 pixels gives 4 pixels per mm.
4. Review the outlines before relying on the count. The subtotal includes matched coins only. Unmatched detections still count towards the number of pieces.

### Where it helps

- **Collections** – Save a numbered inventory photo before moving coins into sleeves.
- **Counting trays** – Get a first pass on separated euro coins, then check the matches by hand.
- **Computer vision classes** – Compare how shadows, background contrast and camera angle affect diameter estimates. The demo gives a repeatable starting point.

### How measurements work

OpenCV estimates the background colour from the frame border, separates contrasting regions and filters contours by shape. It rejects clipped objects and requires roughly circular regions at least 20 pixels across in the preview. To bound processing cost, the longest preview edge is at most 1,280 pixels. Coordinates, radii and calibration refer to the original photo after orientation correction.

With a scale, a diameter within 0.30 mm of a [nominal euro coin diameter](https://eur-lex.europa.eu/eli/reg/2014/729/oj/eng) receives a tentative match. Other round objects can also match. Overlap, strong shadows, perspective, glare and calibration errors can change the results. This prototype cannot authenticate coins, appraise collectibles or verify a payment.

## Command line and camera

```sh
python cli.py --demo -o example.jpg
python cli.py -i tray.jpg
python cli.py -i tray.jpg --pixels-per-mm 8 -o annotated.jpg
python cli.py --camera -o pi-tray.jpg
```

Commands print JSON to standard output. The optional JPEG output must be a new file. CLI runs leave the web history unchanged.

Camera mode uses an installed `rpicam-still` on Raspberry Pi OS Bookworm or newer. Check the camera with `rpicam-hello` first. The CLI captures one JPEG with a 15-second timeout. You can also take a photo separately and upload it in the browser.

The [2019 prototype](https://github.com/oguzcankoseoglu/numismatist/tree/8c70db76bcfbbb1b8790860aa7e06929586349a6) depended on a specific drawer, GPIO wiring and an external controller on a private network. The new CLI replaces the two original scripts. The web app accepts uploads and no longer polls that controller, drives GPIO pins or forwards customer data. Physical drawer integration still requires the original hardware and validation.

## Local API and storage

| Method | Path | Result |
| --- | --- | --- |
| GET | `/demo` | Synthetic scan with a known scale |
| POST | `/measure` | Multipart `image` and optional `pixels_per_mm` |
| GET | `/history` | Up to 20 recent upload summaries, newest first |

```sh
curl -F image=@tray.jpg -F pixels_per_mm=8 http://127.0.0.1:5000/measure
```

A scan returns `coin_number`, `coin_radii`, a `coins` array with centres, radii, diameters and estimates, plus an annotated JPEG data URL in `image`. Without calibration, `diameter_mm`, `cents` and `estimated_cents` are null. Monetary amounts use integer cents. The upload limit is 8 MiB per request and 16 megapixels per image.

The local app keeps the latest 20 upload summaries in `instance/measurements.sqlite3`. Each records a UTC timestamp, count, unmatched count and estimated subtotal. Photos and filenames are excluded from the database. Keep this single-user Flask development server on localhost.

## Tests

```sh
python -m unittest -v
```

The tests cover synthetic detection, empty and clipped objects, scaling, image orientation, invalid uploads, history retention, CLI output and simulated camera capture. [Project status](to-do-list.md) tracks remaining physical tests.

## Fonts

The inspection console uses locally hosted Latin subsets of IBM Plex Sans Condensed and IBM Plex Mono, distributed by Fontsource under the [SIL Open Font License](docs/static/fonts/OFL.txt).

To regenerate GitHub Pages after changing the template or demo tray, run `python build_pages.py`. Serve `docs` over HTTP with `python -m http.server 8000 --bind 127.0.0.1 --directory docs`.
