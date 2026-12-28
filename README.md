# Island Passage

A Southern Gulf Islands ferry simulator. Choose a sailing from Swartz Bay. The initial scene is Serene Sunset. Travel is accelerated 18×. For play only.

[Play Island Passage](https://slavgl.github.io/island-passage/)

## Install and update

Open the game in Chrome and choose **Settings → Install Island Passage** when offered, or use the browser’s install menu. On iPhone or iPad, open the game in Safari and choose **Share → Add to Home Screen**. Use HTTPS or localhost for installation.

The game checks for the latest published version on each online launch. Close and reopen the app to pick up a release without interrupting a voyage. After the first online load finishes caching, the game can also launch offline while the browser retains its data. Updates replace only the game cache. Saved voyages and photos remain in IndexedDB.

Choose **Roam Around** to explore from any terminal without checkpoints or a deadline. Tap the map to see your track. Select **Settings → End Voyage** to return to the harbour and revisit your trip in Travel Log. Traffic, wind and collisions still apply.

Open **My Discoveries** on the welcome screen or use the compass icon under the minimap during a voyage to see every photo slot. Toggle **Challenge** for special moments or **To Be Discovered** for missing discoveries. Use both to find missing moments. The first qualifying photo for each discovery fills its slot across voyages in this browser, including unfinished trips. Repeat shots stay in their journals. New discoveries save automatically. **Add to My Discoveries** returns you to sailing, where a three-second announcement highlights one new discovery per photo. Secret moments take priority, followed by other moments and then regular sightings. All unlocks count. You can also open discoveries from the Captain’s Report. The collection indexes existing photos without making extra copies. Older photos of a distressed sailboat were labelled simply as a sailboat, so only new captures can unlock that event.

The 64 discoveries include 33 regular sightings and 31 cards tagged **Challenge**. When a subject has a challenge, only the challenge has a card. Earlier regular shots remain in their journals. A single shot can fill several cards. The game checks animation, scene and framing at shutter time using the camera’s depth buffer. Older photos count towards regular sightings only because they lack that information.

Tap the **Voyage Highlights** thumbnail above the scores on the Captain’s Report, or open **Travel Log** and select a completed trip. The game saves motion samples and scene transitions in this browser and renders a 35-second film on demand, even if you took no photos. Models and scenery can vary on replay. Use **Download** or **Share** after playback to keep the exact video.

The film opens with a brief harbour title before the camera moves. It can feature up to three encounters and a journal photo or motion photo. The score follows the predominant scene, swells around the featured moment and fades into the arrival. Exports target 30 fps at 540p on small screens, 720p on larger screens and 1080p on wide desktops that pass a rendering check. The speaker button mutes playback while keeping the export mix intact. Turn game sound off before opening the reel to record silently. The four original instrumental cues were generated with OpenAI Sound and level-matched for the game.

Older completed voyages with enough track data offer **Voyage Highlights** using the saved track and final scene. This cannot recover the original wildlife, traffic or scene changes. Docking practice and voyages under four seconds skip the reel.

Choose your departure on the map, then select a connected terminal or **Roam Around**. The arrows between **From** and **To** reverse a scheduled sailing.

Scheduled routes score safety and docking. There is no time target.

The **Welcome Aboard** guide opens when the harbour is ready on your first visit. Reopen it below Settings on the welcome screen. Clearing all data restores the guide on the next launch.

Settings is available on the welcome screen and while sailing. All voyages use the same untimed settings. **Guided Tutorial** starts on. First-time prompts pause the voyage clock for throttle, steering, wildlife photography, orbiting, zooming and docking. During these pauses only the highlighted action is available. Waves, flags and passengers stay animated while the ferry and other traffic hold position. Routine photo markers wait at least 15 seconds on the tutorial sailing and stay hidden until steering, buoy guidance (when applicable), orbit and zoom are complete. After three seconds of visible photo opportunities, the guide highlights a subject. Safety warnings remain active. In a quiet stretch, drag to orbit the ferry, then pinch or scroll to zoom. A keyboard also works with left and right arrows followed by + or -. The chosen camera angle and zoom stay in place when sailing resumes. One camera lesson covers scenic photos and ferry selfies. You can close either viewfinder without saving a photograph. Navigation and camera tips appear while sailing. Each completed step is saved in this browser. Starting over or choosing a new voyage continues the guide from the remaining steps. Completing a guided crossing turns it off. Choose Replay Tutorial in welcome-screen Settings to start the lessons again without clearing voyages or discoveries. If you switch away during active sailing, select Resume voyage when you return.

Settings shows **Local preview** in the checkout. Pages numbers releases by Vancouver calendar day. The first release on a new publishing day advances the number and starts at **a**. Further releases that day advance the letter, for example **v1.06a**, **v1.06b**. Days without releases are skipped. Packaging reserves each version with a dated Git tag so a failed deployment cannot reuse a script cache key. Report the verified live version after each production push.

## Gameplay analytics

The GitHub Pages game uses Umami Cloud. Local copies skip the tracker. Blocking it leaves the game playable. The cloud dashboard counts page views separately from gameplay.

Use the total **voyage-start** event count for plays. One sailing counts once, on the first forward or reverse throttle input. The event includes the route, direction, scene and difficulty. Replays count as new sailings. Docking retries have their own **docking-retry** event and carry a practice flag.

The game also reports successful docking, completed roaming, collisions, wildlife contact, first sightings per species per voyage, photo subjects and successful handoffs to the device share sheet. It sends no photos, postcard images or voyage tracks to Umami. The tracker excludes URL queries and fragments. Counts can miss players who block analytics.

Each sailing has a random **voyageId** and an event sequence. The ID lives in memory and stays the same across docking retries. Progress is recorded at each buoy and roughly every minute of sailing. A docking attempt starts within 420 m of the berth on the final leg. Leaving the 500 m area and approaching again counts as another attempt. Viewfinder time includes cancelled shots and excludes time with the page hidden.

### [Voyage log](https://slavgl.github.io/island-passage/voyages/)

Use [Umami Cloud export](https://docs.umami.is/docs/cloud/export-data) from your profile under **Settings → Data → Export**. Select Island Passage and download the emailed export. In the log choose **Open export** and select the archive or the event and event data CSV files together. Gzip files work directly. Include the full sailing in the date range. Before import the page shows fictional sample data. It reads the export in memory, makes no analytics or API requests and clears the report on reload.

Expand a sailing to see its timeline. **See this session** finds other voyages in the same Umami session. Session numbers are local to the export. Only sailings with a recorded start and voyage ID appear. Route completion divides successful dockings by scheduled starts, counting a successful retry once. Selecting a new sailing mid-trip records a restart. A voyage without an outcome after 30 minutes is marked inactive. Closing the browser, interrupted tracking and incomplete exports can all produce that result.

Run the analytics tests with `node --test tools/test-analytics.cjs` on Node 22 or newer.

## Play locally

Open dist/index.html directly in Chrome or Edge. The game uses local scripts with no network requests or build step. For a localhost session, run one of these commands from the project root and open http://127.0.0.1:8000/

Windows with Python installed

    py -3 -m http.server 8000 --bind 127.0.0.1 --directory dist

macOS or Linux with Python installed

    python3 -m http.server 8000 --bind 127.0.0.1 --directory dist

Stop the server with Ctrl+C. Open check-webgl.html directly in the same browser to diagnose WebGL2 independently.

## Controls

Turn the wooden rim to steer. Turn the rim 150° for full rudder. Release to ease the wheel back to centre over 0.9 seconds from full lock. Slide the lever toward FWD or REV to set power. The lever stays where you leave it. The percentage on the handle and the light on the track show applied power, which can be lower than the lever setting near shore. Speed appears above the lever and turns amber above the approach limit or above 1 knot in the stop zone. Tap N to slow to a stop. At 22 knots, allow about 5.4 seconds and 500 m to stop. At 36 knots, allow about 8.4 seconds and 1.3 km. Steering requires motion and reverses when backing up. Tap the brass horn in the centre of the wheel to sound it. Nearby birds can scatter, marine mammals can dive and a nearby vessel may answer. Passing and docked ferries answer your horn with one sustained call after about three seconds. Passing ferries take priority over docked ferries and smaller boats. Tap the minimap for the full chart.

Use Left and Right to steer, Up and Down to adjust throttle, and Space to select neutral. WASD also works. C changes camera, M opens the map, P pauses and H sounds the horn.

## Sailings

Tap New Voyage at Swartz Bay. Select your sailing and scene, then tap Start the Voyage. The terminal stays in view until you move the throttle out of neutral. The camera then swings into chase view and the crossing clock starts. Tap the gear under the minimap and choose End Voyage. Confirm to save your progress and return to the welcome screen, or choose Keep Sailing to resume.

| Destination | Crossing | Simulated distance |
| --- | --- | ---: |
| Fulford Harbour | Salt Spring Island | 9.0 km |
| Otter Bay | Pender Island | 14.8 km |
| Village Bay | Mayne Island | 19.8 km |
| Sturdies Bay | [Galiano Island](https://www.bcferries.com/travel-boarding/terminal-directions-parking-food/galiano-island-sturdies-bay/PSB) | 27.6 km |
| Tsawwassen | Strait of Georgia | 44.9 km |

The usual 22-knot limit drops to 11 knots in a northern channel only when the game detects land within 245 m on both sides. On the open strait to Tsawwassen it rises gradually to 36 knots before easing back near the terminal. These are fictional direct sailings for gameplay.

Set FWD to leave Swartz Bay. Follow the numbered marker above the lit blue and white buoy. It stays upright as you steer. A separate arrow at the screen edge guides you back to an off-screen buoy. Enter its faint ring to advance to the next checkpoint. You can pass on either side. Each cleared buoy sinks out of view for the rest of the voyage. Only the current target ring stays lit. Both charts show a continuous line connecting the checkpoints. Tap the minimap for the full route. After a crash near your destination, Retry approach lets you practice docking.

The opening view shows the five-slip Swartz Bay scene. Moving the throttle transitions to chase view. Bears can appear at departure or farther along the Fulford route. Bears and kayakers have separate photo labels. Motorboats, sailboats and fishing boats carry visible crew and follow straight courses. Crewed superyachts anchor outside the route. Starry Night lights up their cabins and the rooftop DJ booth. In morning and sunset scenes, look for swimmers alongside. Tap their label for a close-up photo and keep clear of the swimming area. Entering it ends the voyage. Pink chart marks indicate vessels, cyan marks indicate marine mammals, and red marks highlight a predicted close pass. Photo labels are translucent and can appear together. A collision alert takes priority over all photo labels. Distances measure the water gap between the ferry and the other collision footprint. Buoy range measures from the hull to the float, with checkpoint qualification still based on the ferry centre. Final approach distance is to the stopping zone. Brake or change course when the warning turns red, then resume when there is space. Running aground or hitting another boat ends the voyage. Wildlife contacts stop the ferry and count against the arrival tally. The first three departures reserve two wildlife encounters each, including in Roam Around. Look for orcas and whales, then whales and dolphins, then dolphins and orcas. The first encounter is due about 15 seconds after departure and the second roughly a minute later. Traffic, difficult turns, rescue calls and confined water can delay them. Later voyages shuffle the order of whales, dolphins and orcas. Marine encounters still wait for clear water. The otter and kingfisher can use different shoreline sites.

Small boats trade compatible lanes at departure. Traffic looks five seconds ahead and slows for crossing vessels, including the full length of log tows. Boats stay on their courses and accelerate again when clear. Starting positions and speeds vary within limits. Kayakers and stand-up paddleboarders follow their own lanes. You can photograph both as they paddle. Ferries start at different points on four possible circuits around each of Moresby and Prevost. Each keeps its chosen direction throughout the voyage. Campsites and waterfront estates stay in place. Campsite photos show the tideline, scattered stones, driftwood and beach grass.

The fictional fleet in [fleet.js](dist/fleet.js) includes the compact Pender Star, the round-funnel Queen of Haro, the mural-sided Salish Dawn and the two-car-deck Spirit of Cascadia. Photograph passing ferries and their docked sister ships by name. Your own ferry retains its original controls. On Tsawwassen sailings and in Roam Around, the patrol frigate Cape Sentinel sometimes sails a separate circuit in the Strait of Georgia.

The browser remembers the last three departures per route and direction on this device. History starts on first throttle input and stores traffic choices, habitat choices and simulated animal locations. Docking retries keep the same plan. With browser storage disabled, the history lasts until the page closes or reloads.

Dolphins favour southern channels, orcas favour the passes and whales favour the open strait. Each group of three scheduled marine encounters includes all three species when conditions allow. Longer trips occasionally have a quiet interval. Shore animals use selected habitats, including several otter sites in Active Pass.

All sailings use wider checkpoints and Standard encounter pacing. Marine encounters wait during collision warnings, hard turns and docking. Routine passing traffic and seaplanes can share the scene with wildlife. Up to three photo labels can appear together. A collision warning takes priority. Passing ferries follow continuous curved circuits around islands at steady speed. Smaller craft on straight passages slow to a stop at the far end. Collision forecasts follow the same paths.

The terminal is a stylized interpretation of the [BC Ferries site map](https://www.bcferries.com/web_image/h76/hd8/9038399078430.pdf) and [aerial photographs](https://marinas.com/view/ferry/87b79_Swartz_Bay_Ferry_Sidney_BC_Canada). Berth assignments, vehicle queues and other vessels are simulated.

The docking guide rates a lined-up approach as **Excellent** (10), **Good** (8–9) or **Acceptable** (7 or below). It uses your current speed until you enter the berth, then uses your recorded entry speed. Aim for 3 knots or less on entry.

At each destination the simulator limits engine power to a 6-knot target within 700 m, then 2.5 knots inside 165 m. The ferry still coasts. The gold tick on the throttle shows the power ceiling. In the overhead view inside 420 m, a dashed line marks where the bow is estimated to stop if you shift to neutral now and hold the current helm. White means short of the target or misaligned, mint means inside the zone and amber means overshooting. Centre the ferry in the mint box and follow the heading correction. Tap N when it lights up or press Space to select neutral. Lines secure automatically after 1.5 seconds at zero power and at most 1 knot, within 24 m of the centreline, 12 degrees of the berth heading and 38 m of the stopping point. Hitting the pier above 1 knot ends the voyage.

The terminals, berth positions, steering cues, limits and docking tolerances are game approximations. The shoreline profile, beach locations and vegetation are procedural. The original GSHHS coastline polygons still determine land collisions.

## Travel Log

Open **Travel Log** on the welcome screen and select a voyage to open a journal, make a postcard or replay a route. The **Clear all data** link above the list asks for confirmation before removing local voyages, photos, discoveries and encounter preferences. The game keeps all voyages, photos and route tracks in this browser’s IndexedDB while storage permits. Saves are local to the site and device. Clearing site data, private browsing or storage eviction can remove them. Download favourite photos for a permanent copy.

Progress saves at first power, roughly every ten seconds under way, at checkpoints, after taking photos and when the page goes into the background. **Replay** starts fresh with the original route, direction and scene. The journal can make a postcard from the original sailing.

The voyage card warns of predicted contact within ten seconds. It shows the first hazard and the estimated time remaining, with an urgent warning at five seconds. The estimate assumes the current rudder, throttle, speed limit and drift continue. Other boats may yield and wildlife may dive or change course.

After a collision, **Rewind 10s** restores the earlier position, clock and navigation progress while keeping photos and sightings. Rewind is available on the collision screen during the current sailing. If you leave, the journal keeps your photos and sightings. Docking or finishing Roam Around updates the entry.

## Crossing report and Photo Journal

After docking, the camera orbits the ferry and looks back down the approach channel. Tap anywhere to skip this five-second view. Reduced motion and docking practice go straight to the report. The report highlights newly unlocked photo discoveries. A brief close-call notice waits for immediate danger to clear. Rewinding restores both the incident list and the score.

Open a photo and use Previous or Next to browse the journal. Play runs the live viewfinder animation at the captured framing. Shares and postcards use the full-resolution still. Sightings expand separately below the photo grid.

Tap a passenger on the open deck and they turn to wave at you. Passengers gather at the bow, stern and both side rails. They chat, watch or photograph wildlife and brace during close calls. When it rains, some passengers open umbrellas while others wear rain gear. A golden retriever trots across the aft sundeck, sniffs the planks and slows down on wet days. People on passing ferries wave back.

The arrival ticket rounds each score and the weighted total to whole points out of 10. A close call costs 0.5 points for passing within 40 m of traffic or wildlife above 5 knots. One encounter lasts until five seconds clear of the 80 m buffer. Wildlife contact costs 3.5 points and replaces a close call in the same encounter. Full docking marks allow up to 1 m lateral error, 1° heading error and 3 knots at stop-zone entry. These are game thresholds.

The arrival ticket scores safety and docking in a 50:35 ratio. Elapsed time is recorded for the Travel Log and has no effect on the score. Docking uses lateral offset, heading error and speed entering the stop zone. Retry approach scores only the landing.

Tap a visible animal, boat, seaplane or wildlife or traffic label to take a photograph from the ferry. The 1500 × 1000 photo flashes once after the preview opens. Reopening it from the journal skips the flash. Reduced motion skips the flash. The voyage pauses during capture and preview. Download photos as JPEGs before restarting or reloading.

Motion photos start at the shutter pose. If you continue sailing or take another shot before the animation finishes, the game renders the rest of the cycle in the background. Keep the game open until the motion is saved. An orca breach takes about 10 seconds of playback and a humpback takes 13 seconds, plus a brief overlap for looping. Capture and encoding time varies by device. Existing shorter recordings retain their original length.

Tap the download icon to save the still photo directly as a JPEG. Motion playback remains available in the gallery. The first photo to unlock a discovery stays in its slot.

Choose Journal on the voyage report after docking or finishing Roam Around. The journal shows only the current crossing’s photos and first sighting times. Retry approach keeps the journal and resets the docking score. Starting another sailing opens a fresh journal. Play again opens the sailing selector. Each new voyage, including Roam Around, has a 10% chance of a single Bigfoot encounter. The ledge must be at least 3.2 km from every terminal, and the ferry must be at least 2 km from all terminals.

The first three voyages on this device have no rescue calls, including Roam Around. From the fourth voyage, each non-tutorial sailing has a one-in-four chance of a rescue call. Longer crossings can include a disabled sailboat, floating timber or a passing fog bank. An audible SOS and a coral marker redirect you to the disabled sailboat. Approach within 30 m of its hull at 3 knots or less. The ferry shifts to neutral as you take the three people aboard. Stay close for 1.5 seconds, then steer clear of the empty boat and follow the original checkpoint again. Give timber room and use the chart in fog. The scheduler waits for a quiet stretch, so a short trip may have no incident.

## Sound and collisions

Tap a control to start audio. Use the Settings gear below the map during a voyage to toggle Sound. The full chart holds the ferry in place while sound continues. The ferry’s engine hum builds with power and settles to a quiet idle in neutral. In 3D, your ferry, passing ferries and moored ferries emit faint exhaust from their stacks. A rise in power produces a brief grey puff. Wind carries the wisps away, fog makes condensation more visible and sunset gives them a warm tint. Heat shimmer is limited to nearby outlets. The browser mixes wave wash, wind, rain, ferry machinery, floatplane passes, marine mammals and gulls locally. Camera direction controls stereo placement. The viewfinder softens the engine and brings the selected subject forward. Shutter, control, shoreline and passing vessel effects use Web Audio alongside embedded samples.

A hard impact triggers spray, recoil and a brief roll before Game Over. The collision report captures the impact in 3D and shows the destination, elapsed sailing time, impact speed and a tip. Choose a new voyage or retry. Near the berth you can retry just the approach. The motion is a visual approximation driven by speed and contact position. It does not change the coastline or docking tolerances.

## Weather in 3D

Serene Sunset picks one of five skies per voyage, from open peach skies to broken banks of copper and violet cloud. The lower clouds share a wind pattern with shadows on the islands and sea. Zoom in to see finer strands along cloud edges. Stormy Day brings distant showers separated by brighter breaks, while low mist drifts across the ridges in Foggy Morning.

Before departure, choose Foggy Morning, Stormy Day, Serene Sunset or Starry Night. The clear night sky has a faint Milky Way, clusters of gently twinkling stars and occasional meteor showers while underway. Moonlight washes out nearby stars. Follow the lit buoys past illuminated vessels, terminal lights and warm windows on the shore. Five fictional lighthouses stand along the routes. Tap a lighthouse label to photograph it in any weather. Their beams rotate in Stormy Day and Starry Night. The ferry’s forward searchlight comes on only in Starry Night. Your scene stays selected throughout the voyage.

Foggy Morning brings drifting banks and clearer stretches. The camera checks the fog along each sightline from the hull. Typical range is about 600 m, with extra reach for aircraft above the fog. The viewfinder clears foreground mist while retaining haze in the distance. Traffic warnings stay active beyond photo range, and the limits ease as the fog clears.

Hover over the scene icon to check simulated wind speed in knots. Steer slightly into the wind to compensate. Crosswind drift falls away at low speeds and close to the arrival berth. Overhead view reduces haze for visibility.

Open crossings carry larger swells than sheltered terminals. Boats pitch and roll with the same waves that carry the wakes. Shore foam wraps around rock outcrops. Water colour uses estimated depth from the shoreline and rock or beach type. The game has no measured bathymetry. Mobile sailing resolution can adapt to frame time independently of saved photo resolution. Wind can push the ferry sideways while under way. Ripples are visual effects. A stopped ferry stays in place.


## Exploring in 3D

Before departure, you can orbit and zoom around the moored ferry without starting the voyage clock. Applying power eases the camera back into Chase. In Chase or Wide chase, drag horizontally to orbit and vertically to change elevation. Pinch to zoom or use the mouse wheel. The camera holds its angle relative to the ferry. Press C once to reset an adjusted view. In either chase view, tapping a photo label swings the camera toward the sighting. Tapping the subject itself opens the viewfinder directly. Overhead, Bridge, the docking approach and reduced-motion mode also skip the camera move.

From a reset view, press C to cycle through Chase, Overhead (north up), Wide chase and Bridge. Chase moves into an elevated docking close-up on the final approach. The other views stay under manual control. From the initial view, press C three times to look out from the wheelhouse. The instrument panel is decorative. Use the on-screen speed and power readouts for sailing.

Look for beach campers around a flickering firepit on every sailing, cliffside estates, sea lions on low rocks, layered bluffs, cedar cabins and colourful cottages among the trees, gulls over water and occasional eagles over land and sea. Look to port approaching the first buoy from Swartz Bay for bull kelp and stranded driftwood. These shoreline details are scenery. The floating log incident is a separate hazard. The portrait chase view eases sideways and widens briefly when marine mammals surface. Fulford allows two slower seaplane passes, one after departure and one from checkpoint three onward when conditions allow. Longer sailings can have additional passes. Tap the plane or its label to photograph it. Orcas, dolphins and whales occasionally surface ahead when there is enough open water. These sightings and buildings are procedural. The real coastline data is unchanged. The 2D fallback retains its three zoom and orientation modes.

Look for a belted kingfisher diving from a perch, a sea otter floating near kelp and harbour porpoises surfacing together. These are local photo subjects, separate from the moving pods that affect sailing. Sea otters are a fictional visitor here. The [DFO Sea Otter Research Program](https://www.dfo-mpo.gc.ca/species-especes/mammals-mammiferes/seaotter-loutremer/index-eng.html) describes their usual BC range on the exposed west coast of Vancouver Island and parts of the central mainland coast. The estates and camps are fictional scenery.

## Regional scenery and encounters

Moving traffic trails animated foam scaled to vessel size and cruise speed. The tug also leaves eddies around each timber bundle. Anchored vessels produce no wake. In the viewfinder, paddles, radar, fishing gear and foam animate while navigation pauses.

Ten photographable island landmarks use real places as references. Buildings, docks and terrain are stylized and positions are adjusted for views from the game routes. The Port Washington store is a historical interpretation. Previously unlocked waterfront and bluff slots retain their first photos and original captions.

| Area | What to look for |
| --- | --- |
| Fulford approach | The [Rock Salt](https://rocksaltrestaurant.com/) and [Mercantile](https://saltspringmercantile.com/) storefronts in Fulford Village and [Mahoi House](https://parks.canada.ca/pn-np/bc/gulf/culture/hawaienne-hawaiian) on Russell Island |
| Salt Spring coast | The red farmhouse, barn and sheep at [Ruckle Heritage Farm](https://bcparks.ca/ruckle-park/) |
| North Pender | The flag deck at [Otter Bay Marina](https://otterbay-marina.ca/bookings) and twin floats at [Port Washington](https://www.crd.ca/programs-services/getting-around/docks-moorage/port-washington-pender-island) |
| Mayne | Kayaks at the [Village Bay Boat Launch](https://mayneisland.com/wp-content/uploads/2022/09/maynehiking2018.pdf) and the long [Miners Bay wharf](https://www.crd.ca/programs-services/getting-around/docks-moorage/miners-bay-mayne-island) below Springwater Lodge |
| Active Pass | [Galiano Bluffs](https://galianoclub.org/club-programs/parks/bluffs-park/) above the channel |
| Roam Around | The terraced [Poets Cove](https://www.poetscove.com/gallery) resort on South Pender and grazing goats on Saturna’s [Brown Ridge](https://parks.canada.ca/pn-np/bc/gulf/activ/prefere-favourites) |

Sheep farms, horse paddocks, cattle farms and vineyards each have a separate discovery under Shore.

The open Strait has longer swells. Tugs tow log booms along fixed lanes. Leave room for the entire tow, including the line. Vintage schooners, working fishing boats and a Coast Guard helicopter can appear in the field journal.

Low rock ledges host two distinct kinds of wildlife. Harbour seals have spotted coats and rest low against the rock. Sea lions have longer necks and often sit upright. Each has a separate journal entry. Open the viewfinder to watch the group breathe, blink and shift position independently.

The scenery in `dist/details.js` uses the existing shore coordinates. Its wildlife models share body profiles between the sailing and photo views. The extra close-up ledges, fur and other photo details are temporary and do not change the island polygons. Landing docks are physical obstacles. The floatplane registration is decorative.

Watch the open-water eagle for a low fishing pass. Harbour seals rest on rocky ledges and some otters carry a pup. Dolphins travel in groups of three to five or larger pods of eight to twelve. Orcas travel in pairs or groups of four to seven. Look for a whale calf swimming alongside its mother. Larger groups and calves stay out of planned crossings. The photo camera follows the eagle through its dive and keeps the subject in focus while softening foreground and background objects. Each departure varies the sun position and cloud pattern, lunar phase, deck loading and named boats. Rain intensity varies across broad bands within Stormy Day. Look for chimney smoke, laundry and anglers on cabin decks. Wildlife can have different markings, builds and rhythms. Occasional encounters include a calf imitating a breach, a pair of orcas jumping together, dolphins pacing the bow, a pale orca, an otter holding a scallop or a schooner dressed with signal flags. These use existing encounter slots. Fishing bears and timber wrecks appear at selected banks. Wrecks are fictional scenery with collision boundaries. Fishing boats keep their scheduled courses while hauling crab pots.

Moving mist, rain curtains and cloud shadows follow the scene clock. Starry Night brings out bioluminescent trails. The short animal animations and weather layers live in `dist/encounters.js`.

Hills and cliffs block sightings, photo labels and direct photo taps. The subject needs a clear line of sight from both the ferry rail and the camera. Collision alerts remain active.

In the viewfinder the ferry, traffic and voyage clock pause while animals such as orcas continue to surface. Drag to reframe the 3:2 crop. Pinch, scroll or tap the zoom factor to adjust magnification from 0.5× to 3×. Tap the shutter to save a photo, or use Cancel or Escape to resume without saving. Continue sailing returns to your previous camera angle and zoom. The live viewfinder and the saved image share the detailed models, lighting and depth of field. Watch for the otter handling a sea urchin, bears sniffing the air and the spray as a whale breaches about five seconds into the shot. A flash and paper mount appear when the print opens. Direct taps, reduced motion and docking skip the camera move. Floating logs can be photographed within visibility range and remain collision hazards when sailing resumes.

After docking or finishing Roam Around, choose **Share voyage**. Tap any thumbnail from this journey or pick the ferry view. The landscape postcard includes the track, destination and voyage statistics. Save the 1800 × 1080 JPEG or use Share on supported devices. The postcard is created locally.

The four island landings have village streets and shops. Tsawwassen has a five-berth terminal, a market, parking and a divided causeway road. These layouts are illustrative. The geographic shoreline data is unchanged.

In open water, four or five orcas can make a fast diagonal run ahead of the bow for roughly 30 seconds. They surface in sequence. The game checks the whole corridor against charted land, piers and predicted traffic before starting a run.

A feeding frenzy brings circling orcas together with baitfish and diving birds. Tap its label to photograph the whole scene. The orcas take turns diving into the school while you frame the shot. Orcas and whales can breach. Look north during Starry Night for the aurora and check the wake for bioluminescence. After switching from Stormy Day to Serene Sunset, look away from the sun for a brief, faint rainbow.

The procedural models in [regions.js](dist/regions.js) load before [game.js](dist/game.js). The scenery and wildlife schedules are fictional. They leave the chart polygons and terrain data unchanged.

Forest cover follows a procedural estimate of shelter and sun exposure at each terrain vertex. Exposed ridges favour open woodland and dry grasses. Sheltered hollows favour cedar and fir. These are visual approximations, not surveyed vegetation. Distant trees use a shared texture atlas. Nearby conifers add crossed boughs and a single instanced batch of up to 240 detailed trunks on touch devices or 460 on desktop. Rock relief fades with projected pixel size so telephoto photographs retain surface detail.

## Optional geographic data rebuild

The generated data is included. Only rebuild if changing the map. Use a separate Python 3.12 environment, install tools/requirements.txt, and run python tools/rebuild.py from the project root. This overwrites dist/coast.js and dist/land.js. The source is the full-resolution GSHHS dataset distributed with basemap-data-hires. The data files retain LGPL terms. See dist/COPYING and dist/COPYING.LESSER. Three.js r160 is bundled with its MIT license.

## Credits and redistribution

- Lunar imagery by NASA/GSFC/Arizona State University. The embedded 1K LROC color map comes from the [CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) by Ernie Wright.
- On-device export uses gifenc 1.0.3, mp4-muxer 5.2.2 and webm-muxer 5.1.4, distributed with their [MIT notices](dist/media-codecs.js).
- The browser game includes Three.js r160 under the [MIT license](dist/three-license.txt).
- The geographic source is [GSHHG 2.3.6](https://www.soest.hawaii.edu/pwessel/gshhg/) by Paul Wessel and Walter H. F. Smith, via [basemap-data-hires 2.0.0](https://pypi.org/project/basemap-data-hires/2.0.0/). Island Passage clipped, transformed, simplified and triangulated the shorelines and added synthetic heights. The modified [coastline](dist/coast.js) and [terrain](dist/land.js) remain available under [LGPL 3.0 or later](dist/COPYING.LESSER) with the [GPL text](dist/COPYING). See the [rebuild script](tools/rebuild.py) and [dependency list](tools/requirements.txt). This game is unsuitable for navigation.
- The sea otter feeding sound is a filtered excerpt of recording 8 from the [National Park Service, Glacier Bay National Park and Preserve](https://www.nps.gov/glba/learn/nature/name-that-tune.htm).
- The bald eagle call is a filtered excerpt from the [National Park Service recording](https://www.nps.gov/subjects/sound/sounds-bald-eagle.htm) in Yellowstone National Park. [Yellowstone Sound Library](https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm).
- Sail sounds use trimmed, filtered, faded mono excerpts from [interiorSailBoathSailing.wav by falisca](https://freesound.org/people/falisca/sounds/660905/) and [Cloth Flapping in Wind by PhilllChabbb](https://freesound.org/people/PhilllChabbb/sounds/245839/), both [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
- Other wildlife, deck, machinery, horn and ramp samples were generated using [elevenlabs.io](https://elevenlabs.io/). This release is noncommercial. See the [ElevenLabs publishing guidance](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform) before reusing the audio.

The third-party licenses above cover their respective components. No additional license for the original game code is granted here.

Dolphin and porpoise landings use filtered excerpts of [Splash 1 by lurpsis](https://freesound.org/people/lurpsis/sounds/444017/) and [Splashes1v.wav by AlanCat](https://freesound.org/people/AlanCat/sounds/376198/) (CC0). Orcas use a trimmed and filtered version of the original whale breach.

### Additional ElevenLabs effects

Embedded in `dist/index.html` as MP3 data.

| Audio element | Generation ID |
| --- | --- |
| `fx-lion` | `5YWCkZXrpkAICPaGfSFi` |
| `fx-deck` | `MvwNGMgg1R96zhrg6kab` |
| `fx-dock` | `YbRYRkSlo5GaU3aRdh0X` |
| `fx-breach` | `sc2gR29HLVdpf8Dz3sGI` |
| `fx-helm` | `W03p29wTw69XH6FRRl6f` |
| `fx-flame` | `5hZRJzZBdx7p7HcO1pmL` |
| `fx-woods` | `uqNuKetMwUDTnC0y2m3v` |
| `fx-tide` | `9q4NKmxEor45V30t0zcH` |

### Binoculars

Tap the camera below the map or press B. Keep sailing, orbiting and zooming until you tap where you want to look. Tap your ferry for a selfie or the scenery for a free photo. Use the flip button to switch views. Tap the camera again before choosing a view to cancel. Drag to pan, then pinch, scroll or tap the magnification button to cycle from 1x to 10x. The shutter saves the framed landscape as a still in the Photo Journal. Other traffic and wildlife keep moving while your ferry and voyage timer pause. Close or press Escape to return to sailing with your previous throttle setting.
