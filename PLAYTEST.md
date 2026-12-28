# Island Passage | Public playtest

**Decision — open a small public playtest.** The strongest reason to come back is the freedom to interrupt a crossing for something you spotted, then keep a photo of it. The most important unknown is whether new players experience that freedom before the guided steps start to feel like work.

## What we checked

A fresh Chrome profile with touch emulation went through Welcome Aboard, the home screen, port selection, Swartz Bay to Fulford Harbour and the first throttle prompt. The prompt remained usable after rotating from 390 × 844 to 844 × 390. The automated suite passed 145 checks. The remaining findings come from reviewing the controls, progression, saves and event code. We still need real phone performance, an unassisted crossing and feedback from unfamiliar players.

| Area | Assessment | What would change the decision |
| --- | --- | --- |
| First minute | New Voyage stands out. The route map assumes players can choose a departure and understand what becomes available next. Small labels compete with island names. | If two people hesitate at the same point, clarify that step before adding another guide. |
| Learning and accessibility | Interactive lessons save progress and can be replayed from Settings, consistent with [Xbox guidance on tutorials](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109). The mandatory zoom action can strand a touch player who cannot pinch. A keyboard alternative does little on a phone. | Prioritize a one-finger zoom option before broad promotion. [W3C guidance on pointer gestures](https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures.html) explains the barrier. |
| Pacing and autonomy | Sailing without a countdown suits exploration. Guided pauses draw attention away from the world. The first prompted photograph shows the controls work. A second, voluntary photo is better evidence of interest. | Note the first voluntary detour or photo. If people wait for another instruction, try shortening the guided sequence. |
| Navigation and recovery | Buoys, the map and collision warnings offer direction. Rewind makes mistakes recoverable. Players may still miss how early they need to slow down or think every buoy is compulsory. | Watch the first approach without coaching. Ask what they expected after missing a buoy or colliding. Separate steering errors from unclear feedback. |
| Reward and return | Discoveries, the Travel Log and highlights give each trip a personal outcome. Several destinations for saved content may make a specific picture hard to find. | Ask players to retrieve a favourite photo after leaving the report. Check whether they choose another route or discovery on their own. |
| Readability and comfort | The artwork carries the experience. Check tiny map text, gold cues against sunset, motion in rough seas and comfort during camera moves. | Test in sunlight, one-handed and with sound off. Record any cue that needs colour or sound alone to understand. |
| Reliability and trust | Saves live on the device. The public build uses Umami for gameplay events. Photos and voyage tracks stay out of those events. | On real phones, check backgrounding, installed-app updates, resume and photo persistence. Pause promotion for lost progress, repeated crashes or blocked controls. |

## First round

Recruit six first-time players across iPhone Safari, Android Chrome and desktop. Include occasional or first-time game players, people familiar with the islands and people unfamiliar with them. Keep returning-player comments separate. [Games User Research explains why a familiar community can mask onboarding problems](https://gamesuserresearch.com/run-a-playtest-with-your-discord-community/).

Give half the group only the invitation below. Ask the others to get from Swartz Bay to Fulford Harbour. Let them choose how. Watch for ten minutes or until they decide to stop. If someone needs help, note where and what helped. A person choosing Roam Around has made a valid choice.

> Take the helm in [Island Passage](https://slavgl.github.io/island-passage/) and explore the Southern Gulf Islands. Try it for a few minutes on your usual device. Where did you hesitate? What would you want to do next? You can send feedback from Settings → Email a bug or idea. For bugs, please include your device, browser, game version and what happened just before the problem.

Ask afterwards, before suggesting features:

1. What did you think your goal was when you started?
2. Where did the game do something different from what you expected?
3. Which moment would you show someone else?
4. What made you want to keep playing or stop?

For each session record the device, game version, route, time to first throttle, first point of confusion, first voluntary photo, docking or other stopping point and one direct quote with permission. Avoid collecting identifying information.

## Read the results

Use the [voyage log](https://slavgl.github.io/island-passage/voyages/) with a real Umami export. The starting display is fictional. Count distinct voyage IDs, separate roaming from scheduled crossings and distinguish retries. Compare starts with first checkpoints, photos, collisions, approaches and dockings. A start requires throttle input. Page views cannot identify which lesson caused someone to leave. Players who block analytics may be absent. Do not infer enjoyment or individual return rates from these counts.

A practical threshold for a wider invitation is five of six getting underway without help, no unresolved blockers and at least two unassisted arrivals among the three assigned crossings. These are proposed decisions for a small test, not population estimates. Fix repeated friction first, then run the same tasks with fresh players.
