# Numismatist

Count euro coins from a photo, add banknotes and balance a till. The browser measures each coin on your device. You check the values before they enter the count.

[**Try the six-coin tray**](https://oguzcankoseoglu.github.io/numismatist/?v=4ea01ead83b6&lang=en) · [Kassensturz auf Deutsch](https://oguzcankoseoglu.github.io/numismatist/?v=4ea01ead83b6&lang=de) · [Photo privacy](#camera-and-privacy)

<a href="https://oguzcankoseoglu.github.io/numismatist/?v=4ea01ead83b6&amp;lang=en">
<picture>
  <source media="(max-width: 640px)" srcset="screenshots/tray-mobile.webp">
  <img src="preview.webp" width="100%" alt="Numismatist measures six demo coins and estimates €3.85. The selected €1 coin is marked on the tray.">
</picture>
</a>

## Try a cash count

1. Open **Count cash → Review demo coins**. Check the six values and choose **Add reviewed tray**. The coin subtotal is €3.85.
2. Enter two €50 notes and one €20 note. The total is €123.85. Enter `124,00` as the expected amount. The till is **€0.15 short**.
3. Keep €20 for the next shift. The suggested handover leaves the €20 note in the till and sets aside €103.85. Use **Print** for the handover or **Export count CSV** for a spreadsheet. Clear the example before counting real cash.

[![German closing sheet showing €123.85 counted, a €0.15 shortfall and a €20 float.](cash-count.webp)](https://oguzcankoseoglu.github.io/numismatist/?v=4ea01ead83b6&lang=de)

### Give change from the actual drawer

Open **Count cash → Make change**. Enter the price and the cash received. For a €4 sale paid with €10, a drawer containing one €5 note and three €2 coins can return €6 using the three coins. Picking the largest note first would leave €1 missing.

![For a €4 sale paid with €10, the till can return three €2 coins.](screenshots/change.webp)

The calculator finds the fewest pieces using only the counted stock. It tells you if the payment is short, the amount cannot be made exactly or the calculation needs a manual check. It leaves the count, printout and CSV unchanged. The cash received is not assumed to be available in the drawer.

### Mit echtem Bargeld

Münzen mit Abstand auf eine einfarbige Fläche legen. **Kamera → Foto aufnehmen** öffnet die Vorschau und nimmt ein Bild auf. Alternativ ein vorhandenes Bild mit **Foto wählen** öffnen. **Foto prüfen** zählt runde Objekte. Für die Schätzung eine bekannte Münze auswählen, ihren Wert unter **Maßstab mit Münze** angeben und das Foto erneut prüfen.

Unter **Kasse zählen** jede Zuordnung kontrollieren und falsche Treffer auslassen. Mit **Münzen übernehmen** die geprüften Stückzahlen zur Zählung hinzufügen. Für weitere Fotos **Zum Foto** wählen. Fehlende Münzen und Banknoten von Hand ergänzen. Der **Sollbestand** ist der erwartete Gesamtbetrag inklusive Wechselgeld. Die **Entnahme** entspricht dem gezählten Betrag abzüglich des Wechselgelds für die nächste Schicht.

Der **Vorschlag für die Übergabe** zeigt, welche Münzen und Scheine in der Kasse bleiben und welche entnommen werden können. Lässt sich der Betrag mit den gezählten Münzen und Scheinen nicht genau bilden, muss Geld gewechselt oder das Wechselgeld angepasst werden.

Unter **Rückgeld berechnen** Preis und erhaltenes Bargeld eingeben. Die App sucht die kleinste passende Stückelung aus dem gezählten Bestand. Die Zählung und der Ausdruck bleiben unverändert.

### What gets counted

- Each tray starts as a proposal. Correct or exclude uncertain matches. Unmatched pieces require a decision. Add missed coins and banknotes by hand. You can also use the entire sheet manually.
- The same photo cannot be added twice to a count on the public site. Resizing, re-encoding or taking another picture creates a different file. Move counted coins aside before the next photograph.
- Amounts use integer euro cents. A positive difference means more cash than expected. Both `12.50` and `12,50` are accepted. Omit thousands separators.
- The handover uses the pieces you actually counted. If you have only a €50 note and want a €20 float, the app asks you to get change. For unusually large amounts it may ask you to split the cash by hand.
- Closing or reloading the tab clears the count. The CSV shows amounts in cents and quantities by denomination. The last two columns give quantities to keep and set aside. The `exact_split` flag is 1 for an exact match, 0 if you need change and blank when no split was calculated. The `includes_demo` flag marks example data. The file contains no photo, filename or free-text fields.
- This is a counting aid. Confirm the cash by hand. It cannot authenticate money, assess collectible value, verify a payment or submit bank transactions.

## Camera and privacy

Choose **Camera** to open a live preview on a phone or laptop. Allow video when your browser asks. The app requests the rear camera when available and never requests audio. **Take photo** captures one JPEG and stops the stream. Closing the preview or hiding the tab also stops it. Choose **Scan photo** when ready. Live preview needs HTTPS or localhost. Phones without a live preview can use the native camera picker.

You can always choose **Open photo** for a JPEG or PNG under 8 MiB and up to 16 megapixels. The public page never sends a photo or the cash totals to a server. It draws a bounded preview and measures connected regions in a worker. For the duplicate check, only the file fingerprint is retained for the current count.

The original Raspberry Pi project also runs locally with Flask, OpenCV, SQLite and a command-line interface. Its detector uses contour filtering. The two detectors can return different measurements. Only the local Flask app stores the latest 20 scan summaries.

## Run the local demo

Use Python 3.11 or newer for Pillow 13. From the repository root on Linux or macOS, run the following commands.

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

A scan returns `coin_number`, `coin_radii`, a `coins` array with centres, radii, diameters and estimates, plus an annotated JPEG data URL in `image`. Without calibration, `diameter_mm`, `cents` and `estimated_cents` are null. Monetary amounts use integer cents. Send one still JPEG or PNG and at most one scale. The upload limit is 8 MiB per request and 16 megapixels per image. The CLI also limits image files to 8 MiB.

The local app keeps the latest 20 upload summaries in `instance/measurements.sqlite3`. Each records a UTC timestamp, count, unmatched count and estimated subtotal. Photos and filenames are excluded from the database. Keep this single-user Flask development server on localhost.

## Tests

```sh
python -m unittest -v
node --test test_browser.mjs
```

With Node.js 22+ you can test the browser detector and cash arithmetic without installing any npm packages. The Python tests cover synthetic detection, empty and clipped objects, scaling, image orientation, invalid uploads, history retention, CLI output and simulated camera capture. [Project status](to-do-list.md) tracks remaining physical tests.

For an optional Chromium check, install Playwright in your development environment. The test serves the static build on a temporary loopback port and uses a simulated camera stream. It checks capture, denied and cancelled permission, coin review, duplicate detection, exact handovers and that the browser makes only local reads.

```sh
python -m pip install playwright
python -m playwright install chromium
python smoke_browser.py
```

## Browser build and fonts

The interface uses locally hosted [Source Serif 4](docs/static/fonts/source-serif-OFL.txt), [IBM Plex Sans](docs/static/fonts/plex-sans-OFL.txt) and [IBM Plex Mono](docs/static/fonts/OFL.txt) from Fontsource. The coin mark and the line engraving on the counting sheet are SVGs. No third-party font or analytics requests are made.

After changing the template, scripts, styles or demo tray, run `python build_pages.py`. It refreshes the page and module version parameters together. Serve `docs` over HTTP with `python -m http.server 8000 --bind 127.0.0.1 --directory docs`.
