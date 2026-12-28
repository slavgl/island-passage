# Island Passage | Codex handoff

Continue the existing local Three.js ferry simulator. The user wants to pilot a ferry around the Southern Gulf Islands with recognizable real island geometry and animated water. The earlier parking puzzle is a separate idea. Keep this project focused on free sailing.

## Public playtest pause

The owner has asked for a firm pause on feature work and further polish after the reactive encounters release. Until they report that a few players have tested the game and given feedback, steer improvement requests back to playtesting. Help with feedback collection and reproducible bugs. Remove this note once the owner confirms that feedback has arrived.

## First session

1. Read README.md and launch the existing game unchanged in a visible, WebGL2-capable browser. Prefer the laptop's normal GPU-enabled browser. The previous cloud browser lacked WebGL. A headless or sandboxed browser may differ from the laptop browser.
2. Confirm the game itself is in 3D. The Camera button should cycle Chase, Overhead, Wide chase. Zoom + / − means the canvas fallback is active. Check browser errors, shader compilation, and whether the hull, terrain, trees, ocean and wake actually render. check-webgl.html is an independent capability probe only.
3. Hold Up for two seconds, steer through a turn, brake, reverse, approach shore and back away. Check map position and heading, pause, restart, resize and touch layout. Check for camera clipping near land. Preserve the fallback when fixing issues. If possible, capture a chase-view screenshot while under way and report actual browser, renderer and results. Distinguish untested from verified behaviour.
4. Fix reproducible issues in small changes and retest before adding features. Keep work local unless asked to publish. The hosted site is independent of this folder.

## Source guide

- dist is the editable source. There is no build step. index.html holds HUD and responsive controls. game.js includes geometry, water shader, physics, inputs, collisions, charts, animation and fallback. three.js is vendored.
- coast.js drives collisions and charts. land.js holds terrain triangles from the same polygons. Keep them aligned. Local x points east and z south. Origin is 48.8 N, 123.35 W. Approximate metres use 73,200 per degree longitude and 111,200 per degree latitude. Coastlines are simplified at 22 m and tiny features under 6,000 square metres are omitted. Heights and trees are procedural. No bathymetry, currents or navigation accuracy.
- Previous browser checks covered fallback acceleration, steering, reverse thrust, visible wake and map opening. WebGL, actual mobile hardware and shoreline recovery still need testing.
- Snapshot of hosted source commit 0d3b1a3c28a8ae7097d65432d684b7ab57928a42. No repository credentials, history or deployment configuration included.
