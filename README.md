# Island Passage

A free-roaming Southern Gulf Islands ferry simulator. Start near Active Pass and steer between Mayne and Galiano. Travel is accelerated 18×. For play only.

## Play locally

Open dist/index.html directly in Chrome or Edge. The game uses local scripts with no network requests or build step. For a localhost session, run one of these commands from the project root and open http://127.0.0.1:8000/

Windows with Python installed

    py -3 -m http.server 8000 --bind 127.0.0.1 --directory dist

macOS or Linux with Python installed

    python3 -m http.server 8000 --bind 127.0.0.1 --directory dist

Stop the server with Ctrl+C. The Camera button indicates the Three.js path. Zoom + / − indicates the 2D fallback. Open check-webgl.html directly in the same browser to diagnose WebGL2 independently.

## Controls

Hold Up or Down to set power. Release to maintain power. Hold Down past zero for reverse. Steer with Left and Right. WASD also works. Space brakes, C changes camera, M opens the map, P pauses, H sounds the horn. Restart from the map.

## Optional geographic data rebuild

The generated data is included. Only rebuild if changing the map. Use a separate Python 3.12 environment, install tools/requirements.txt, and run python tools/rebuild.py from the project root. This overwrites dist/coast.js and dist/land.js. The source is the full-resolution GSHHS dataset distributed with basemap-data-hires. The data files retain LGPL terms. See dist/COPYING and dist/COPYING.LESSER. Three.js r160 is bundled with its MIT license.
