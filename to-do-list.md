# Project status

The [original capstone checklist](https://github.com/oguzcankoseoglu/numismatist/blob/8c70db76bcfbbb1b8790860aa7e06929586349a6/to-do-list.md) records the team’s electronics, image processing and database plans.

## Working in the browser

- [x] Measure and review trays in English or German without sending photos to a server.
- [x] Count euro coins and notes, calculate variance and the next-shift float, print a slip and export CSV.
- [x] Keep demo and real trays separate and guard against adding the same photo twice.
- [x] Capture a single frame on demand and stop the camera on capture, cancellation or tab exit.
- [x] Check whether the counted denominations can make the requested float and show a split by denomination.

## Working locally

- [x] Run a repeatable software demo without GPIO or a controller.
- [x] Enlarge numbered detections, check diameters and export annotated photos or CSV measurements.
- [x] Calibrate using a known coin and report unmatched detections separately.
- [x] Store recent measurement summaries in SQLite with bounded retention.
- [x] Exercise camera capture with a simulated process and timeout.

## Field work

- [ ] Verify capture on the physical Pi and document the lens, light and mounting height.
- [ ] Collect labelled photos under varied lighting and compare counts, diameters and denomination errors against measurements by hand.
- [ ] Confirm drawer geometry, tray material and the original switch and actuator wiring. Test end stops, jams and emergency shutoff before automating motion.
- [ ] Specify any external controller and transaction protocol, including acknowledgement, failed scans and duplicate submissions, before reconnecting hardware.
