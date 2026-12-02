# RF983 STRING ART STUDIO
**From Pixels to Threads.** A browser-first string-art planning tool by RF983 Creative Studios.

## Run and deploy
Open `index.html` in a modern browser, or enable GitHub Pages for the `main` branch and repository root. No build step, account, API key, paid service or backend is required.

## Implemented in this update (Phases 3–7 foundation)
- Local JPG, PNG and WebP loading; centre-square crop or contain mode.
- Brightness, contrast, gamma and normal/inverted target preparation.
- Adjustable nail count, connection budget, deposition strength, board size, board shape and thread colour.
- Continuous-path greedy optimiser that scores candidate segments by estimated reduction in remaining target darkness, then updates the residual image.
- Numbered route, step navigation, playback simulation and live preview.
- Geometry-based thread-length estimate with 15% planning allowance.
- Numbered nail-template SVG and artwork SVG.
- PNG, SVG, CSV and TXT exports; print-friendly construction guide (browser Print → Save as PDF).
- Local project save/load in browser storage, portable JSON export/import.
- Responsive desktop and mobile layout.

## Algorithm and accuracy limitations
The optimiser is a practical greedy heuristic, not a global least-squares solver. It uses sampled raster-line coverage and a residual darkness map; it does not guarantee the mathematically optimal route or photorealistic output. The multi-colour setting currently produces a decorative alternating-colour preview, not a physically optimised multi-spool colour separation engine. Square board selection changes the guide outline; nail placement is still circular. The browser main thread performs optimisation, so large settings may take time and can temporarily affect responsiveness. Face detection, background removal, local-importance masks, Web Workers, true multi-colour layer optimisation and automated quality metrics remain future work.

## Physical build warnings
The thread-length result is an estimate based on ideal straight-line geometry. It excludes knots, tie-offs, routing, tension, spool waste and board-edge handling. Add extra thread and validate with a small test. Nail 1 is at 12 o'clock and numbering proceeds clockwise. Print the template at 100% / actual size, disable fit-to-page, measure the output against the stated board dimension, and verify the layout before marking or drilling. Check nail spacing, board thickness, thread thickness and tension physically.

## Export notes
- SVG files are vector artwork/template files.
- The construction guide opens a print page; choose Print → Save as PDF in your browser.
- JSON project export contains settings, nail coordinates and route; the original photograph is not embedded.
- Browser-local saved projects may be cleared if browser site data is deleted. Export JSON for backup.

## Privacy
Photos are loaded and processed locally. The app does not upload images or send project data to a server. Local project saves use this browser's local storage.
