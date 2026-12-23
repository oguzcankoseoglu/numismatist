"""Optional browser test for the Pages build. No webcam, network services or cash required."""

import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


class StaticHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# A canvas stream exercises the video element, shutter and JPEG encoding, while
# keeping this test independent of webcam permission and real photographs.
CAMERA = """
window.streams = [];
window.requests = [];
window.cameraMode = 'live';
Object.defineProperty(navigator, 'mediaDevices', {
  value: { getUserMedia: async (constraints) => {
    requests.push(constraints);
    if (cameraMode === 'denied') throw new DOMException('Denied','NotAllowedError');
    if (cameraMode === 'late') await new Promise(resolve => window.grant = resolve);
    const tray = new Image();
    tray.src = './tray.webp';
    await tray.decode();
    const canvas = document.createElement('canvas');
    canvas.width = tray.naturalWidth;
    canvas.height = tray.naturalHeight;
    const context = canvas.getContext('2d');
    const stream = canvas.captureStream(12);
    streams.push(stream);
    const timer = setInterval(() => {
      if (stream.active) context.drawImage(tray,0,0);
      else clearInterval(timer);
    }, 60);
    return stream;
  }},
});
"""


def exercise(page, base):
    errors = []
    unexpected = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def check_request(request):
        if request.method != "GET" or not request.url.startswith((base, "blob:", "data:")):
            unexpected.append((request.method, request.url))

    page.on("request", check_request)
    page.add_init_script(CAMERA)
    page.goto(base)
    find = page.locator
    expect(find("#inspection")).to_be_visible()
    expect(find("#capture")).to_have_accessible_name("Kamera")
    assert page.evaluate("requests.length") == 0
    find("#capture").click()
    expect(find("#shutter")).to_be_enabled()
    assert page.evaluate("requests[0].audio") is False
    find("#shutter").click()
    expect(find("#source-name")).to_have_text("muenzen.jpg")
    assert page.evaluate("streams.every(stream => !stream.active)")
    find("#start-cash").click()
    expect(find("#tray-review")).to_be_hidden()
    find("#leave-cash").click()
    find("#scan [type=submit]").click()
    expect(find("#calibrate")).to_be_visible()
    expect(find("#count")).to_have_text("6")
    find("#reference").select_option("25.75")
    find("#rescan").click()
    expect(find("#amount")).to_contain_text("3,85")
    find("#review-action").click()
    find("#add-tray").click()
    find("#pieces-5000").fill("1")
    find("#reserve").fill("20")
    expect(find("#split-message")).to_contain_text("Geld wechseln")
    find("#pieces-2000").fill("1")
    expect(find("#split-list")).to_contain_text("1 × 20,00")
    find("#change-desk summary").click()
    find("#sale-price").fill("6,15")
    find("#sale-paid").fill("10")
    expect(find("#change-total")).to_contain_text("3,85")
    expect(find("#change-message")).to_contain_text("1 × 2,00")
    expect(find("#total")).to_contain_text("73,85")
    find("#sale-paid").fill("5")
    expect(find("#change-message")).to_contain_text("Noch offen")
    find("#clear-change").click()
    expect(find("#change-total")).to_have_text("—")
    for width in (320, 390, 806, 1024, 1370):
        page.set_viewport_size({"width": width, "height": 900})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    find("#leave-cash").click()
    find("#scan [type=submit]").click()
    expect(find("#status")).to_contain_text("Erkannte Münzen")
    find("#start-cash").click()
    expect(find("#cash-message")).to_contain_text("bereits gezählt")
    find("#leave-cash").click()
    page.evaluate("window.cameraMode='denied'")
    find("#capture").click()
    expect(find("#status")).to_contain_text("Kein Kamerazugriff")
    page.evaluate("window.cameraMode='late'")
    find("#capture").click()
    find("#cancel-camera").click()
    page.evaluate("grant()")
    page.wait_for_function("streams.length===2 && streams.every(s=>!s.active)")
    assert not errors, errors
    assert not unexpected, unexpected


def main():
    directory = Path(__file__).parent / "docs"
    handler = partial(StaticHandler, directory=str(directory))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as runtime:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        browser = runtime.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            exercise(browser.new_page(locale="de-DE"), f"http://127.0.0.1:{server.server_port}/")
        finally:
            browser.close()
            server.shutdown()
            thread.join()
    print("Camera, local scan, review, handover and privacy checks passed.")


if __name__ == "__main__":
    main()
