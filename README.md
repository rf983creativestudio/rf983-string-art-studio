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


## Phases 8–10 update
### Project workspace
- Search saved projects; rename, load and delete entries.
- Browser-storage save failures are handled with a clear backup suggestion.
- Imported projects are checked for basic schema, coordinate and route bounds before loading.
- The original source photograph is not stored in project JSON; reopen/import a route without the source image.

### Mobile, accessibility and offline readiness
- Added a web app manifest, installable-app metadata, SVG icon and service-worker cache for the application shell.
- The app can reopen offline after a successful first visit/cache installation; first use still requires network access.
- Added keyboard skip navigation, visible focus indicators, touch-friendly controls and reduced-motion support.
- Responsive layouts adapt to phone and tablet widths.

### Quality and launch checks
- A GitHub Actions workflow runs static smoke checks on pushes and pull requests.
- Checks include JavaScript syntax, HTML-to-JavaScript element references, duplicate IDs, required app assets and basic PWA files.
- These checks are not a substitute for real device/browser testing, physical construction validation or independent security review.

### Known limitations / not claimed as complete
- The current image-to-thread engine remains a greedy heuristic, not a globally optimal least-squares solver.
- The current multi-colour mode is a preview treatment, not optimised separate spool/layer planning.
- The square-board option does not yet place nails on a square perimeter.
- Thread length remains an approximate straight-line estimate and requires physical verification.
- Face detection, background removal, local importance masks, true PDF file generation, ZIP export, tiled large-board templates and real multi-device testing remain future upgrades.
- Offline caching is best-effort and depends on the browser allowing service workers and storage.


## Additional engineering update
- Candidate connections are now scored using a one-step reduction in squared pixel error (2*r*a - a²), rather than only positive residual darkness. The route remains greedy and continuous; it is not a globally optimal least-squares solution.
- Added adjustable edge/detail emphasis using local image gradients. This is classical image processing, not AI face detection or semantic subject recognition.
- Square boards now place nails along the actual square perimeter, and the exported template maps those coordinates to the physical square board.
- Thread-length estimates remain geometric approximations and require physical validation.
- Still not honestly claimable as complete: AI face detection, automatic background removal, trained subject segmentation, true multi-spool colour optimisation, globally optimal routing, exact material consumption, and real-device/physical-build QA. These need additional algorithms, models, and/or real-world validation.

- Added a user-adjustable thread allowance, spool length and spool price calculator. It estimates spool count and material cost from the geometric route length; it does not replace physical thread measurement or account for knots, tension and breakage.


## Background generation engine
- The route search now runs in a dedicated Web Worker, keeping the interface responsive while candidates are evaluated. Progress is reported back to the page, and changing generation settings terminates the stale worker.
- The worker applies a one-step squared-error reduction score to a continuous greedy nail path. It is not a globally optimal least-squares solver, and results still require visual and physical evaluation.
- The browser performs all image processing locally; the worker receives pixel target data and nail coordinates, not a server upload.

- Added an A4 tiled nail-template print workflow. Larger boards are divided into overlapping printable sheets. Print at 100% scale and align the 5 mm overlaps; verify printed dimensions before transferring nail positions.
- The background worker samples candidate lines at 3-pixel intervals to reduce CPU cost. This approximates continuous line deposition and may affect visual fidelity; inspect the preview and validate with a physical test.

- Project JSON imports now reject out-of-board nail coordinates, unreasonable generation limits and unknown board/colour settings before restoring a saved route.
- Circular SVG templates now use a radial coordinate mapping that matches the physical circular nail radius; square templates retain their perimeter mapping.

- Added optional local corner-colour background cleanup for plain backgrounds. It flood-fills edge-connected pixels similar to the four image corners and replaces them with the selected board background. It is not AI segmentation and can remove unwanted regions if the subject touches the image edge or shares the background colour; inspect the processed preview before generating.


## Subject-priority focus (new)
- Click the preview to position a manual focus point, then adjust focus emphasis and area size.
- The local target-preparation stage applies a smooth Gaussian importance boost around that point before the worker optimises the route. This can help reserve more thread detail for a face or other important subject region.
- Focus coordinates and controls are included in project JSON. The focus marker is a preparation overlay, not part of the final string-art export.
- This is manual, classical image weighting—not AI face detection, face recognition or semantic segmentation. It does not guarantee facial likeness; compare previews and tune the focus area.


## Portrait clarity update
- Added a one-click portrait setup with balanced starting values for nail count, line budget, tone and edge detail.
- Added local facial contrast using an integral-image neighbourhood average. This enhances local light/dark transitions (such as eyes, nostrils, lips and facial outline) without applying a single heavy global contrast boost to the entire image.
- Added shadow recovery to lift dark hair and background regions so they are less likely to merge into one large dark mass.
- Both controls run locally in the browser and are saved with project settings. Existing project files remain importable with safe defaults for the new fields.
- This is classical image processing, not face recognition or semantic face segmentation. The algorithm cannot guarantee a perfect likeness; final quality depends on source lighting, crop, nail layout, thread thickness and physical build testing.
