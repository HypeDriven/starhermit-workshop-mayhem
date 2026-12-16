# Workshop Mayhem — running specification

**Genre:** physics toy · **Players:** 1 (asynchronous score comparison) · **Runs on:** the StarHermit engine 1.62.0
(host API 1.62, `engine.minor=62`), natively in the StarHermit client and in browsers through the engine's web
runtime (`index.html` is the loader `npm run package` writes).

## 1. The game

Players use whimsical tools — the Wallop Piston, Boing Pad, Gust Fan, Snatch Magnet and Thumper Weight — on a
resilient plush training dummy to satisfy each stage's goal: ring a bell fast enough, hold the dummy in a chalk
circle, topple crates, send it far, keep it airborne, reach a speed. The loop is **choose a tool, place or trigger it,
watch the physics, satisfy the goal**.

- **Rules** (`src/rules/`): a deterministic verlet soft-body simulation at a fixed 1/120 s step, commands with
  explicit invalid reasons, goals, integer scoring with a component breakdown, serialization and stable hashing,
  seeded RNG streams. Unchanged from the browser build; the node tests and golden hashes cover it.
- **Content** (`src/content/`): 40 Journey stages in six chapters (mastery stages each chapter), 8 Challenges
  (move limits, time caps, speed targets), 5 Learn lessons, a Daily per UTC day, six cosmetic themes, five
  achievements. Every stage carries a reference solution (hints, `tools/validate-content.mjs`).
- **Session** (`src/session/session.js`): validated commands, undo snapshots (Practice and Learn), the replay
  envelope, results, stars, personal bests, XP, Journey frontier and achievements.

### Modes and screens

Title (Play, Daily / Journey / profile chips, links to Learn, Practice, Challenge, Leaderboards, Achievements,
Workshop & Style, Help, Settings, Sign in / Invite) → **Modes** (Journey, Daily, Learn, Practice, Challenge, Score
Chase → Leaderboards) → the round: a 3-2-1 countdown, play, ⇄ **Pause** (Resume, Restart round, Settings, Help,
Leave round) → **Results** (title, stars, total, breakdown, new achievements, comparison with the board, the
leaderboard post line; Next stage / lesson, Retry, Stages, Title). Every screen the old client had is linked:
Journey map (stages unlock in order), Learn, Practice (stage, easy/normal/hard tool stock, undo), Challenges, Daily
(facts: ruleset, seed, tools), Leaderboards (Global / Friends / Today tabs), Achievements, Workshop & Style (XP bar,
theme cards unlocked by stars and chapters), Help (the loop, tool cards, the current key bindings, touch and pad),
Settings, Profile (guest display name, sign-in, sync line, invite).

## 2. Controls

Actions are rebindable in the runtime's Options (keys and pads).

| Action | Keys | Pad |
| --- | --- | --- |
| Tool slots 1–5 / previous / next | 1–5, [ / ] | LB / RB |
| Move cursor (Shift: fine) | arrows (held keys repeat) | D-pad, left stick (analog) |
| Confirm / place | Enter | A |
| Trigger (first armed tool) | Space | X |
| Cancel (deselect, else pause) | Escape | B |
| Pause / Undo / Hint / Restart / Fast-forward | P / U / H / R / S | Start / Select / Y / LT / RT |
| Camera reset / game mute | C / M | right stick press |

Pointer and touch: tap a tool in the tray, then tap or drag on the workshop to place and aim it (pistons snap to
the nearest free mount, pads to floors); tap an armed tool or its ⚡ chip to trigger it. Presses the UI captures
(`ui.pointerCaptured()`) never reach the workshop. With the keyboard, a mounted piston aims at the dummy.

In Practice, select Draw shape and stroke across open bench space. A horizontal stroke makes a plank, a slanted one makes a ramp, and a U-shaped stroke makes a green enamel cup. The cyan trace turns coral when its endpoints are more than 6 m apart horizontally. Releasing an over-wide stroke explains the limit and leaves the shape stock intact. With a keyboard or pad, move the cursor, confirm to start a stroke, move along the path, and confirm to place it. Each round has three drawings. Undo restores the shape slot and the bench state when enabled. It keeps drawing selected if it was active. Drawings become fixed colliders and stay in Practice replays.

Practice also offers Ramp Lab, a bench with a raised bell and one Wallop Piston. The first attempt shows two guide rings and explains how to draw the slope. A slope between the rings picks up the dummy after it drops from the ledge, carrying the same horizontal shot into the bell. Phone Practice keeps Draw, Undo, Hint, and Restart in fixed positions as bench actions become available.

Belt Bench in Practice offers one motor and a conveyor with visible turning gears. Mount the motor
on the shaft and aim along the belt before triggering it. The running belt carries the dummy by
contact with its top surface. Reversing the aim reverses the belt. Carry the dummy into the circle
to finish.

Splash Bench in Practice starts with a solid Water Block and a Wallop Piston. Put the block on
the chalk mark and trigger it to release a shallow puddle. The water slows bodies and gives
submerged particles a small lift. Fire the piston to slide the dummy into the puddle and complete
the goal with a splash.

Bubble Bench in Practice supplies two Soap Bubbles. A triggered bubble pops once and
pushes nearby free objects outward. The push gets weaker with distance. The player
wins by moving the dummy into the bell, so a pop in the wrong place leaves the goal open.

Beam Bench in Practice supplies three lenses. Place a lens in the lamp’s path and
drag toward the balloon to aim it, then trigger the shot. A miss leaves the beam
visible and lets the player try another lens at the same spot.

Balloon Lift in Practice uses a flat balloon placed beneath the dummy. Triggering it
inflates the balloon over a few seconds and raises the collision surface. The dummy
has to stay inside the upper ring to finish the bench.

Current Bench in Practice gives the player an aimable Water Trough. Trigger it to
send a short stream across the bench. Objects caught in the stream move with the
current. The dummy has to reach the bell fast enough to ring it.

Mouse Bench in Practice gives the player a wind-up mouse. Place it behind the
dummy and drag toward the bell to aim. Wind it up and the mouse walks across the
bench, pushing the dummy as they touch. Undo restores the mouse and dummy to
their earlier positions.

Tilt Bench in Practice lets the player swipe sideways to slope the bench and swipe
vertically to shake it. The controls can also be activated from the action row.
Level bench cancels the slope, and Undo restores the previous bench and dummy.
Move the dummy across the raised lip and into the ring.

Paper Flight starts a folded plane on a perch. Aim and fire two fans in sequence
to carry it through the overhead hoop. The paper falls more slowly than the
dummy and reacts to each gust. Only the plane can score at the hoop.

Critter Bench puts a Hop Critter in the Practice stock. A critter is set on the floor like the Push Mouse and
points left or right. Asleep, it is a fixed plush perch the dummy can land on or bounce off. Woken, it hops forward
about every half second for a few seconds, shoving whatever it lands against. The dummy is the only actor that can
score the bell, so a critter pointed away rings nothing.

Practice rounds can be shared. **Share bench** (the pause menu, and the results screen of a Practice round) copies a
bench code, `WMB1|<bench or stage id>|<difficulty>|<goal 1/0>|<tool,x,y,dx,dy,mount;...>`, to the clipboard, or shows
it in a toast when the clipboard is unavailable, and keeps the last eight codes in the profile's `benches` document.
Practice's **Share or load a bench** screen takes a pasted code (**Load bench**), lists the saved ones, and offers
**Free run** on the chosen Practice stage. Loading places each tool through the normal validated commands, so a code
cannot create a state the rules would refuse; a code that does not parse is refused with a message. A free run clears
the goal: the round ends once every placed tool has run and the bench has settled, and it records no score.

After clearing Wake the Dummy, the results and Journey map offer its second
wish. This replay adds a chalk circle. Land in it after ringing the bell to
record the optional wish. Regular stage results, stars and ranked scores
continue to use the original setup.

The results screen opens a motion chart for the dummy's centre speed and rise above its
starting height. It plots peaks over small intervals of simulated time, including during
Settle. Undo restores the chart to the same point as the bench.

## 3. Presentation

- `native/render.ts` ports the browser build's three.js r170 scene (`src/render/*.js`) to `starhermit:scene`: the
  workshop room, shelves, pegboard, swaying lamp, window light shaft, dust motes, the soft-body dummy rebuilt from
  its particles each frame, statics, bells, zones, mounts, crates/balls/weights, tool meshes and their animations,
  pooled particles, the spring camera rig with shake. At minor 24 the page's own light intensities (r155+
  physical), shadow values (bias −0.0004, normalBias 0.02, the key light's camera fitted to the arena) and
  reflections (`new RoomEnvironment(renderer)` per the r163+ rule, PMREM σ 0.04, environmentIntensity 0.16) are used.
- Post effects: GTAO (High/Ultra), bloom (threshold 1.05, before tone mapping; model "r176" at the r170 page strength 0.4 (minor 38)), the grade in display space, the
  preset's antialiasing; ACES tone mapping with each theme's exposure; fog scaled with camera distance.
- Graphics levels: `native/quality.ts` takes shadows and their map size, AO, bloom, the grade and anti-aliasing from
  the level (`levelSettings()`, so Low has no anti-aliasing); the old presets keep the art (material model, texture
  size, segment budget, dust and particle caps, the particle pool scaled by the level's particle budget above the
  tier's anchor, at most 2×). Render scale, DPR cap, adaptive resolution and the frame limit belong to the runtime.
- Differences from the browser build: no plush sheen (the engine has no sheen); the dashed trajectory line is drawn
  as line segments; the metal speckle texture is seeded; the ambience's slow LFO swell is left out (steady bed).
- UI: `native/screens.ts` (starhermit:ui) from `tools/ui-style.css` (`npm run css` → `assets/ui-style.json`).
  Layouts: wide (≥ 1024 px: tray centred, actions in a right column), compact, phone portrait (≤ 700 px wide: actions
  above the tray), short landscape (≤ 500 px tall: status card stacked, tool names hidden). Left-handed swaps sides.
- Audio (`native/audio.ts`): the 37 recorded one-shots per event; the adaptive music (warm/cool scale, three
  intensities) and the per-theme ambience rendered through OfflineAudioContext into looping clips on the music bus; UI sounds on the interface
  bus. Fast-forward shows "Fast-forwarding…" for the frame before it runs (up to ~0.4 s natively).

## 4. Settings, accessibility, language

The runtime's Options own volumes, mute, graphics, frame rate, language, larger text, high contrast (the game
switches to its high-contrast token set), reduced motion (no shake or particle bursts, still lamp) and key bindings.
The game's Settings keep: open Options, key bindings, game-sound mute (M), captions for meaningful audio,
left-handed HUD, colour palette for state colours (default, deuteranopia, tritanopia, high contrast), undo in
practice, replay tutorials, camera reset. Dropped as stored-but-dead: hold-to-aim, timing assistance, haptics,
profile privacy, and the anonymous-telemetry consent (its queue was never sent anywhere).
All strings come from `assets/strings.json` (engine `strings`; content groups as `group.id`) in the nine
locales (en-US, en-GB, es-419, es-ES, de-DE, fr-FR, fr-CA, pt-BR, it-IT), in the runtime's interface language.

## 5. Platform integration

- **Save** (`native/platform.ts`, `src/session/cloud.js`): `{ v: 1, progression, achievements }` (the wrapped,
  checksummed documents of persistence.js) through engine `saves` — device and cloud; conflicts merge entry by entry
  (best stars/scores/XP, furthest stage, every achievement). The browser build's cloud slot (`game:<slug>`,
  `{ kind: 'progression', doc }`) is read as a foreign save, merged in and replaced once. Achievements now travel
  with the save (the browser build kept them on the device). The guest profile name and local score records stay on
  the device. Guests' old browser localStorage cannot migrate.
- **Settings**: the game's options are engine `settings` (synced); the browser build's KV values (accessibility
  palette/captions/left-handed, rules.undoInPractice, lastTheme) are adopted once, then its keys removed.
- **Leaderboard**: a completed Journey, Daily or Challenge round, signed in, posts its total to `high-score` through
  `score-script.js` (unchanged: a practice session, `{ type: 'result', scores }`, range-checked 0–1,000,000), then
  shows the rank. Leaderboards shows the StarHermit board (global and friends) signed in, else this device's records;
  Today shows this device's records for the day (there is no platform daily board).
- **Daily**: the day comes from the platform's clock (`serverNow`), else the device's UTC date.
- No hosted multiplayer: the game is single-player.

## 6. Checks

- `npm run test:unit` — rules, replay, fuzz, golden hashes, content validity, dev server, i18n (every key in nine
  locales, every `T()` key the engine client draws).
- `npm run test:native` — tsc, `starhermit check` with no warnings, web index up to date, and the render-check play
  scripts in `tests/native/`: menus (every screen), Journey stage 1 by keys to results then pause/settings/hint,
  Lesson 1 on a DPR-3 phone by touch, Practice (easy, undo, retrigger) on a DPR-3 landscape phone.
- `npm run test:browser` — the packaged loader in GPU Chrome: desktop Journey by keys, phone lesson by touch,
  landscape Help/Settings and a Challenge paused and left (leaving shows the "Round left" results, as before).

## 7. Known limitations

- Pre-existing behaviour kept: the hint names a tool and position but places nothing; the Daily is ranked on the
  shared high-score board like any completed round.
- Fixed in the port: the lesson's aim step was reported before the placement and never advanced (it now does).
- Signed-in paths (foreign save, legacy settings, score posting) are covered by unit tests, not live-tested here.

<!-- regional-localization:start -->

### Regional interface languages

The string tables include complete regional variants for `fr-BE`, `de-BE`, `en-SG`, `en-HK`, `en-BQ`, `es-CO`, `de-IT`, `fr-IT`, `es-CL`, `es-AR`, `es-EC`, `de-BR`. These reuse the corresponding existing translations in their language family. The runtime can resolve the exact regional tag. Language selection is available from the game’s Options panel or F2 and is saved per player in `ui.language`. Changes apply during play. Additional national, regional and indigenous language packs are only shipped once every English message has a translation with intact placeholders and markup. Complete additional language tables: `ja-JP`, `nl-BE`, `zh-SG`, `ms-SG`, `zh-HK`, `yue-HK`, `nl-NL`, `fi-FI`, `sv-FI`, `et-EE`, `id-ID`, `vi-VN`, `ta-SG`, `ru-FI`, `ru-EE`, `da-DE`, `lb-BE`, `co-FR`, `eu-FR`, `ca-FR`, `oc-FR`, `sl-IT`, `fur-IT`, `ca-IT`, `oc-IT`, `ca-ES`, `eu-ES`, `gl-ES`, `su-ID`, `bew-ID`, `km-VN`.

<!-- regional-localization:end -->

## Engine 1.62.0

Browser play uses the StarHermit 1.62.0 web runtime on WebGPU, or WebGL 2 where WebGPU is missing. Automatic ray-traced shadows are enabled on supported Vulkan devices, with mapped-shadow fallbacks elsewhere. Packaging creates block-compressed runtime textures and compressed glTF copies, retaining original image fallbacks.

The help screen replays through retained native UI while its contents, options, layout and key bindings are unchanged.

Browser rendering uses the engine's asynchronous pipeline creation so newly encountered materials do not stall the page. Native play retains the engine's synchronous pipeline behavior.

Higher graphics tiers use native per-object motion blur for moving pieces and effects. Camera motion stays sharp, lower tiers omit the effect, and the runtime's Motion blur and Reduce motion preferences remain authoritative.

On engine 1.53.0 and later, browser play through WebGL 2 compiles a frame's shader programs together and holds that frame until they are linked, blends skinned meshes in one pass, reuses the window pass's depth, and uses a hardware WebGL 2 context when WebGPU's adapter is software.

On engine 1.62.0 (host API minor 62), slow devices get the engine's resolution and quality budget at the lowest graphics levels.
