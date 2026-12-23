"""Offline image, demo and Raspberry Pi camera entry point."""

import argparse
import json
from pathlib import Path
import subprocess

from coins import DEMO_SCALE, MAX_IMAGE_BYTES, InvalidInput, decode, demo_image, measure


def capture():
    """Request a single JPEG on Raspberry Pi OS Bookworm or newer."""
    try:
        proc = subprocess.run(
            ["rpicam-still", "--nopreview", "--timeout", "1500",
             "--encoding", "jpg", "--output", "-"],
            check=True, capture_output=True, timeout=15,
        )
    except FileNotFoundError as error:
        raise InvalidInput("Camera mode requires rpicam-still on Raspberry Pi OS.") from error
    except subprocess.SubprocessError as error:
        raise InvalidInput("Camera capture failed. Check the camera with rpicam-hello.") from error
    return decode(proc.stdout)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--demo", action="store_true", help="measure a synthetic tray")
    source.add_argument("-i", "--image", type=Path, help="PNG or JPEG photo")
    source.add_argument("--camera", action="store_true", help="capture with rpicam-still")
    parser.add_argument("--pixels-per-mm", type=float, help="scale for euro estimates")
    parser.add_argument("-o", "--output", type=Path, help="new annotated JPEG file")
    args = parser.parse_args()
    if args.demo and args.pixels_per_mm is not None:
        parser.error("The demo has its own scale.")
    if args.output and args.output.suffix.lower() not in {".jpg", ".jpeg"}:
        parser.error("Use .jpg or .jpeg for the annotated image.")

    try:
        if args.demo:
            image = demo_image()
        elif args.camera:
            image = capture()
        else:
            with args.image.open("rb") as photo:
                image = decode(photo.read(MAX_IMAGE_BYTES + 1))
        result, preview = measure(image, DEMO_SCALE if args.demo else args.pixels_per_mm)
        if args.output:
            with args.output.open("xb") as file:
                file.write(preview)
        print(json.dumps(result, indent=2))
    except (OSError, InvalidInput) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
