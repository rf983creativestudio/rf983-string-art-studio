# RF983 STRING ART STUDIO

A browser-first photo-to-string-art project by RF983 Creative Studios.

## Run locally
Open `index.html` in a modern browser. No build step, server, account, API key, or paid service is required.

## GitHub Pages deployment
1. Upload the contents of this repository (keep the `assets` folder).
2. In Settings → Pages, choose Deploy from a branch, `main`, and `/ (root)`.
3. Save. The site will be published at `https://rf983creativestudio.github.io/rf983-string-art-studio/`.

## Phase 1 status
This is an early functional prototype: local image loading, grayscale target preparation, circular nail coordinates, greedy residual line selection, preview rendering, step navigation, and CSV/PNG export.

## Accuracy and physical-build note
This is a first-pass heuristic, not a validated production optimizer. It does not guarantee an exact reproduction. Verify board diameter, nail numbering/orientation, thread thickness/tension, and test a small pattern before building. Phase 2 adds a line-by-line playback simulation, a geometry-based thread-length estimate with a 10% allowance, and a numbered vector nail template (SVG). The estimate excludes knots, tie-offs, routing around the board edge, and real-world tension losses. The template is a layout guide: print at 100%, measure the 300 mm reference circle/page, and verify scale before marking or drilling. The optimizer remains heuristic and requires physical validation.

## Privacy
Selected photos are processed locally in the browser and are not uploaded to a server.
