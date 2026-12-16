// Rules engine unit tests (spec §9): every legal action, invalid-action
// reason, scoring component, terminal state, serialization migration.
import { suite, eq, ok } from './harness.mjs';
import {
  createGame, applyCommand, step, legalActions, explainPlacement,
  isTerminal, finalScore, liveScore, summarize, makeCommandId,
  INVALID, TERMINAL, TOOLS, dummyCenter,
} from '../src/rules/engine.js';
import { serialize, deserialize, cloneState, hashState, migrate } from '../src/rules/serialize.js';
import { addParticle, MAT, stepWorld } from '../src/rules/physics.js';
import { drawnShape } from '../src/rules/drawing.js';
import { SessionController } from '../src/session/session.js';
import { verifyReplay } from '../src/session/replay.js';
import { compareResults } from '../src/rules/scoring.js';
import { JOURNEY, SECOND_WISH_STAGE } from '../src/content/stages.js';
import { BEAM_PRACTICE, BELT_PRACTICE, BUBBLE_PRACTICE, CRITTER_PRACTICE, FLIGHT_PRACTICE, LIFT_PRACTICE, MOUSE_PRACTICE, PRACTICE_BENCHES, RAMP_PRACTICE, SPLASH_PRACTICE, TILT_PRACTICE, TROUGH_PRACTICE } from '../src/content/practice.js';
import { benchPlacements, decodeBench, encodeBench, benchLevel } from '../src/session/bench.js';
import { arena, BOUNDS, ledge, stack } from '../src/content/schema.js';

function mkLevel(extra = {}) {
  return {
    id: 'unit', version: 1, seed: 7, name: 'Unit',
    bounds: { ...BOUNDS }, dummy: { x: -3, y: 0 },
    statics: { segments: arena(BOUNDS), circles: [] },
    props: [], mounts: [{ id: 'm1', x: -4.7, y: 0.9 }, { id: 'm2', x: -4.7, y: 2.2 }],
    bells: [{ x: 2.9, y: 0.35, r: 0.42, minSpeed: 1.0 }], zones: [],
    goals: [{ type: 'bell', primary: true, bellIndex: 0, minSpeed: 1.0 }],
    tools: { piston: 1, pad: 1, fan: 1, magnet: 1, weight: 1 },
    par: { ticks: 1200, score: 900, star3: 1400 }, solution: [], ...extra,
  };
}
function settle(s, cap = 4000) { let n = 0; while (!s.settled && s.phase !== 'terminal' && n++ < cap) step(s); }

suite('practice drawing: a stroke snaps to a reversible physical plank, ramp or cup', () => {
  const shelf = [{ x: 0, y: 1.5 }, { x: 2, y: 1.5 }];
  const ramp = [{ x: 0, y: 2 }, { x: 2, y: 2.7 }];
  const cup = [{ x: 0, y: 4 }, { x: 1, y: 3 }, { x: 2, y: 4 }];
  eq(drawnShape(shelf, BOUNDS).kind, 'plank', 'straight stroke');
  eq(drawnShape(ramp, BOUNDS).kind, 'ramp', 'diagonal stroke');
  eq(drawnShape(cup, BOUNDS).kind, 'cup', 'upturned stroke');
  eq(drawnShape([...cup].reverse(), BOUNDS), drawnShape(cup, BOUNDS), 'direction independent');
  eq(drawnShape([{ x: Infinity, y: 4 }, cup[2]], BOUNDS), null, 'rejects non-finite input');
  const level = mkLevel();
  const ranked = createGame(level, { mode: 'journey', allowDrawing: true });
  eq(applyCommand(ranked, { type: 'draw', stroke: shelf }).reason, INVALID.UNSUPPORTED, 'ranked rules protected');
  const old = createGame(level, { mode: 'practice' });
  eq(old.options.allowDrawing, undefined, 'legacy practice document unchanged');
  const session = new SessionController({});
  const start = session.start(level, { mode: 'practice', allowUndo: true, allowDrawing: true });
  const numberOfSegments = start.world.segments.length;
  const probe = cloneState(start);
  eq(applyCommand(probe, { type: 'draw', stroke: [{ x: 4, y: 2 }, { x: -3, y: 2 }] }).reason, 'stroke-too-wide', 'width failure explains the limit');
  eq(probe.world.segments.length, numberOfSegments, 'rejected long stroke adds no collider');
  eq(session.draw(shelf).kind, 'plank', 'draws the bench shelf');
  eq(session.draw(ramp).kind, 'ramp', 'draws a slope');
  eq(session.draw(cup).kind, 'cup', 'draws the cup');
  eq(session.draw(shelf).reason, INVALID.OUT_OF_STOCK, 'shape budget');
  eq(session.state.world.segments.length, numberOfSegments + 5, 'colliders on the real world');
  eq(session.undo().accepted, true, 'undo after rejected command');
  eq(session.state.shapes.map(s => s.kind), ['plank', 'ramp'], 'undo removes the last made shape');
  eq(session.state.world.segments.length, numberOfSegments + 2, 'undo removes its colliders');
  eq(session.envelope.commands.map(c => c.type), ['draw', 'draw'], 'undo retains the replay prefix');
  for (let i = 0; i < 121; i++) session.advance(1 / 120);
  ok(verifyReplay(session.envelope, level).valid, 'deterministic replay with shapes');
  const clone = cloneState(session.state);
  const ball = addParticle(clone.world, 1, 1.85, 0.12, 1.7, MAT.WOOD, 99);
  for (let tick = 0; tick < 120; tick++) stepWorld(clone.world, tick);
  ok(clone.world.particles[ball].y >= 1.6, 'a falling object rests above the physical plank');
  session.restart();
  eq(session.state.shapes, undefined, 'restart clears shapes');
  eq(session.state.options.allowDrawing, true, 'restart retains drawing');
});

suite('rules: legal action enumeration at start', () => {
  const s = createGame(mkLevel());
  const la = legalActions(s);
  eq(la.canAct, true, 'canAct');
  eq(la.placements.length, 5, 'all tools placeable');
  eq(la.placements.find(p => p.tool === 'piston').mounts, ['m1', 'm2'], 'mount list');
  eq(la.triggers.length, 0, 'nothing to trigger yet');
  eq(la.undo, false, 'no undo without history/option');
});

suite('Ramp Lab: drawing the marked ramp turns the same piston shot into a win', () => {
  function takeShot(drawRamp) {
    const s = createGame(RAMP_PRACTICE, { mode: 'practice', allowDrawing: true });
    settle(s);
    if (drawRamp) eq(applyCommand(s, { type: 'draw', stroke: RAMP_PRACTICE.drawingGuide }).kind, 'ramp', 'marked stroke is a ramp');
    for (let i = 0; i < 35; i++) step(s);
    const move = RAMP_PRACTICE.solution[0];
    const placed = applyCommand(s, { type: 'place', tool: move.tool, x: move.x, y: move.y, dx: move.dx, dy: move.dy, mountId: move.mountId });
    ok(placed.accepted, 'piston placement');
    for (let i = 0; i < 20; i++) step(s);
    ok(applyCommand(s, { type: 'trigger', toolId: placed.toolId }).accepted, 'piston fires');
    while (!isTerminal(s).terminal) step(s);
    return s;
  }
  eq(takeShot(false).terminalReason, TERMINAL.TIME_LIMIT, 'shot falls short of the elevated bell');
  eq(takeShot(true).terminalReason, TERMINAL.GOAL, 'drawn ramp redirects the same shot into the bell');
});

suite('Belt Bench: the motor drives a reversible conveyor that carries the dummy', () => {
  const level = BELT_PRACTICE, deck = level.belt.segment;
  function mountMotor(dx) {
    const s = createGame(level, { mode: 'practice' });
    const m = level.mounts[0];
    const result = applyCommand(s, { type: 'place', tool: 'motor', x: m.x, y: m.y, dx, dy: 0, mountId: m.id });
    ok(result.accepted, 'motor attaches to the shaft');
    return { s, id: result.toolId };
  }
  const { s, id } = mountMotor(1);
  for (let i = 0; i < 180; i++) step(s);
  ok(Math.abs(dummyCenter(s).x - level.dummy.x) < 0.25, 'unpowered belt stays still');
  ok(applyCommand(s, { type: 'trigger', toolId: id }).accepted);
  eq(s.world.segments[deck].beltSpeed, TOOLS.motor.speed);
  const restored = deserialize(serialize(s), level);
  while (!isTerminal(s).terminal) { step(s); step(restored); }
  eq(s.terminalReason, TERMINAL.GOAL, 'running belt carries the dummy into the target');
  eq(hashState(restored), hashState(s), 'running belt round-trips through a save');

  const reverse = mountMotor(-1);
  ok(applyCommand(reverse.s, { type: 'trigger', toolId: reverse.id }).accepted);
  eq(reverse.s.world.segments[deck].beltSpeed, -TOOLS.motor.speed);
  for (let i = 0; i < 140; i++) step(reverse.s);
  ok(dummyCenter(reverse.s).x < level.dummy.x - 0.6, 'reverse aim moves away from the circle');
  ok(!reverse.s.goals[0].done);
});

suite('Splash Bench: the solid block becomes water and a moving dummy splashes through it', () => {
  function tryShot(release, elevated = false) {
    const base = SPLASH_PRACTICE;
    const level = elevated ? { ...base, statics: { ...base.statics, segments: [...base.statics.segments, ledge(-2.6, 0.6, 1.7)] } } : base;
    const s = createGame(level, { mode: 'practice', allowDrawing: true });
    const water = applyCommand(s, { type: 'place', tool: 'water', x: -1.15, y: elevated ? 1.75 : 0.15 });
    ok(water.accepted, 'place the water block');
    eq(s.world.segments.filter(segment => segment.waterBlock === water.toolId).length, 3, 'block is solid');
    if (release) {
      ok(applyCommand(s, { type: 'trigger', toolId: water.toolId }).accepted);
      ok(!s.world.segments.some(segment => segment.waterBlock === water.toolId), 'solid walls go away');
      eq(s.world.puddles.length, 1, 'water persists');
      const restored = deserialize(serialize(s), level);
      eq(restored.world.puddles, s.world.puddles, 'puddle round-trips');
    }
    for (let i = 0; i < 60; i++) step(s);
    ok(!s.goals[0].done, 'a stationary dummy does not splash');
    const mount = level.mounts[0];
    const piston = applyCommand(s, { type: 'place', tool: 'piston', x: mount.x, y: mount.y, dx: 1, dy: -0.18, mountId: mount.id });
    ok(piston.accepted);
    ok(applyCommand(s, { type: 'trigger', toolId: piston.toolId }).accepted);
    let splashes = 0;
    while (!isTerminal(s).terminal) splashes += step(s).filter(event => event.t === 'splash').length;
    return { s, splashes };
  }
  eq(tryShot(false).splashes, 0, 'a solid block cannot cause a splash');
  eq(tryShot(true, true).splashes, 0, 'moving underneath a puddle does not splash');
  const wet = tryShot(true);
  ok(wet.splashes > 0, 'a moving dummy makes a splash');
  eq(wet.s.terminalReason, TERMINAL.GOAL);
});

suite('Bubble Bench: the burst pushes nearby objects and only a bell hit wins', () => {
  const run = (x, y) => {
    const s = createGame(BUBBLE_PRACTICE, { mode: 'practice' });
    settle(s);
    const before = dummyCenter(s);
    const bubble = applyCommand(s, { type: 'place', tool: 'bubble', x, y });
    ok(bubble.accepted, 'bubble placed');
    const burst = applyCommand(s, { type: 'trigger', toolId: bubble.toolId });
    ok(burst.events.some(event => event.t === 'bubble-pop'), 'burst event');
    ok(!s.goals[0].done, 'burst alone never rings the bell');
    eq(applyCommand(s, { type: 'trigger', toolId: bubble.toolId }).reason, INVALID.ALREADY_SPENT);
    for (let frame = 0; frame < 10; frame++) step(s);
    const travel = dummyCenter(s).x - before.x;
    while (!isTerminal(s).terminal) step(s);
    return { s, travel };
  };
  const miss = run(2, 1);
  ok(Math.abs(miss.travel) < 0.05, 'out-of-range dummy remains still');
  ok(!miss.s.goals[0].done, 'out-of-range pop cannot win');
  const { x, y } = BUBBLE_PRACTICE.solution[0];
  const hit = run(x, y);
  ok(hit.travel > 0.2, 'dummy moves away from the bubble');
  eq(hit.s.terminalReason, TERMINAL.GOAL);
});

suite('Beam Bench: the lamp needs a lens in its path aimed at the balloon', () => {
  const game = createGame(BEAM_PRACTICE, { mode: 'practice' });
  const { x, y, dx, dy } = BEAM_PRACTICE.solution[0];
  function fire(positionY, aimX, aimY) {
    const lens = applyCommand(game, { type: 'place', tool: 'lens', x, y: positionY, dx: aimX, dy: aimY });
    ok(lens.accepted, 'the lens can be placed or replaced');
    const shot = applyCommand(game, { type: 'trigger', toolId: lens.toolId });
    ok(shot.accepted, 'the lamp fires through the selected lens');
    step(game);
    return game.tools.find(tool => tool.id === lens.toolId).beam;
  }
  eq(fire(y + 0.7, dx, dy).points.length, 2, 'off-path lens leaves a straight incoming ray');
  eq(fire(y, 1, 0).popped, false, 'a horizontal shot misses the raised balloon');
  ok(!game.goals[0].done, 'the missed shots leave the goal open');
  const shot = fire(y, dx, dy);
  eq(shot.points.length, 3, 'the aligned lens bends the ray');
  ok(shot.popped && game.goals[0].done, 'the redirected beam pops the balloon');
  const restored = deserialize(serialize(game), BEAM_PRACTICE);
  eq(restored.tools.at(-1).beam, shot, 'the fired beam survives a snapshot');
  while (!isTerminal(game).terminal) step(game);
  eq(game.terminalReason, TERMINAL.GOAL);
});

suite('Balloon Lift: the growing roof carries bodies into the high ring', () => {
  const lift = (x) => {
    const state = createGame(LIFT_PRACTICE, { mode: 'practice' });
    const balloon = applyCommand(state, { type: 'place', tool: 'lifter', x, y: 0.16 });
    ok(balloon.accepted, 'the flat balloon can fit under the dummy');
    for (let tick = 0; tick < 30; tick++) step(state);
    const tool = state.tools[0];
    eq(tool.height, TOOLS.lifter.flatHeight);
    ok(!state.goals[0].done, 'a flat balloon cannot lift the dummy into the ring');
    ok(applyCommand(state, { type: 'trigger', toolId: balloon.toolId }).accepted);
    for (let tick = 0; tick < 120; tick++) step(state);
    const roof = state.world.segments.find(segment => segment.liftBalloon === tool.id);
    ok(tool.height > 0.5 && tool.height < TOOLS.lifter.tallHeight, 'the balloon grows over time');
    eq(roof.y1, tool.y + tool.height, 'the collision roof rises along with the balloon');
    const restored = deserialize(serialize(state), LIFT_PRACTICE);
    while (!isTerminal(state).terminal) { step(state); step(restored); }
    eq(hashState(restored), hashState(state), 'snapshots retain the growing support');
    return state;
  };
  ok(!lift(-0.5).goals[0].done, 'inflating away from the dummy cannot win');
  eq(lift(LIFT_PRACTICE.dummy.x).terminalReason, TERMINAL.GOAL);
});

suite('Current Bench: aimed water carries the dummy only when it reaches the stream', () => {
  const run = (dx) => {
    const state = createGame(TROUGH_PRACTICE, { mode: 'practice' });
    const { x, y } = TROUGH_PRACTICE.solution[0];
    const trough = applyCommand(state, { type: 'place', tool: 'trough', x, y, dx, dy: 0 });
    ok(trough.accepted, 'place and aim the trough');
    ok(!state.world.fields.length, 'water waits for the trigger');
    ok(applyCommand(state, { type: 'trigger', toolId: trough.toolId }).accepted);
    eq(state.world.fields[0].dx, dx, 'release water along the chosen direction');
    for (let i = 0; i < 60; i++) step(state);
    const restored = deserialize(serialize(state), TROUGH_PRACTICE);
    const travel = dummyCenter(state).x - TROUGH_PRACTICE.dummy.x;
    while (!isTerminal(state).terminal) { step(state); step(restored); }
    eq(hashState(state), hashState(restored), 'saved current keeps the direction and remaining flow');
    return { travel, reason: state.terminalReason };
  };
  const miss = run(-1);
  ok(Math.abs(miss.travel) < 0.05 && miss.reason !== TERMINAL.GOAL, 'upstream dummy stays clear of the current');
  const hit = run(1);
  ok(hit.travel > 0.4, 'the current transports the dummy downstream');
  eq(hit.reason, TERMINAL.GOAL);
});

suite('Tilt Bench: tilt direction, vertical shake, undo and deterministic replay', () => {
  const level = TILT_PRACTICE;
  const controller = new SessionController({});
  const initial = controller.start(level, { mode: 'practice', allowUndo: true });
  ok(controller.jostle('tilt', -1).accepted);
  for (let i = 0; i < 120; i++) controller.advance(1 / 120);
  ok(dummyCenter(initial).x < level.dummy.x - 0.5, 'left tilt slides the dummy left');
  ok(controller.undo().accepted, 'undo restores the level bench');
  ok(!controller.state.world.lean);
  ok(controller.jostle('tilt', 1).accepted);
  for (let i = 0; i < 120; i++) controller.advance(1 / 120);
  const beforeShake = dummyCenter(controller.state).y;
  ok(controller.jostle('shake').accepted);
  for (let i = 0; i < 12; i++) controller.advance(1 / 120);
  ok(dummyCenter(controller.state).y > beforeShake + 0.1, 'a shake lifts the dummy');
  while (!isTerminal(controller.state).terminal) controller.advance(1 / 120);
  eq(controller.state.terminalReason, TERMINAL.GOAL);
  ok(verifyReplay(controller.envelope, level).valid, 'recorded gestures replay the same result');
  const plain = createGame(mkLevel());
  eq(applyCommand(plain, { type: 'jostle', gesture: 'shake' }).reason, INVALID.UNSUPPORTED);
});

suite('Paper Flight: the plane needs both gusts and the dummy cannot score', () => {
  const level = FLIGHT_PRACTICE;
  function fly(secondGust) {
    const s = createGame(level, { mode: 'practice' });
    const ids = level.solution.slice(0, 2).map(place => {
      const r = applyCommand(s, { ...place, type: 'place' });
      ok(r.accepted, 'place the fan');
      return r.toolId;
    });
    ok(applyCommand(s, { type: 'trigger', toolId: ids[0] }).accepted);
    for (let i = 0; i < level.solution[3].ticks; i++) step(s);
    if (secondGust) ok(applyCommand(s, { type: 'trigger', toolId: ids[1] }).accepted);
    while (!isTerminal(s).terminal) step(s);
    return s;
  }
  ok(!fly(false).goals[0].done, 'the first fan cannot reach the hoop');
  const landed = fly(true);
  eq(landed.terminalReason, TERMINAL.GOAL);
  const restored = deserialize(serialize(landed), level);
  eq(restored.bodies.find(body => body.kind === 'flyer'), landed.bodies.find(body => body.kind === 'flyer'));
  const dummyOnly = createGame(level);
  for (const p of dummyOnly.world.particles.slice(0, dummyOnly.bodies[0].count)) {
    p.x = p.px = level.flyerHoop.x;
    p.y = p.py = level.flyerHoop.y;
  }
  step(dummyOnly);
  ok(!dummyOnly.goals[0].done, 'the hoop only scores the flyer');
});

suite('second wish: the extra only counts after the bell and is optional', () => {
  const base = JOURNEY[0], wish = SECOND_WISH_STAGE;
  eq(base.goals.length, 1);
  const fire = (aim) => {
    const s = createGame(wish, { mode: 'second-wish' });
    const placed = applyCommand(s, { ...wish.solution[0], type: 'place', dy: aim });
    ok(placed.accepted);
    ok(applyCommand(s, { type: 'trigger', toolId: placed.toolId }).accepted);
    while (!isTerminal(s).terminal) {
      step(s);
      if (!s.goals[0].done) eq(s.goals[1].value, 0, 'the landing clock waits for the bell');
    }
    return s;
  };
  const complete = fire(0.25), miss = fire(0.45);
  eq(complete.terminalReason, TERMINAL.GOAL);
  eq(miss.terminalReason, TERMINAL.GOAL);
  ok(complete.goals[1].done && !miss.goals[1].done);
  ok(finalScore(complete).components.objectives > finalScore(miss).components.objectives);
});

suite('Mouse Bench: a wound-up critter pushes the dummy by contact', () => {
  const level = MOUSE_PRACTICE;
  function run(dx) {
    const s = createGame(level, { mode: 'practice' });
    const place = applyCommand(s, { ...level.solution[0], type: 'place', dx });
    ok(place.accepted);
    const body = s.bodies.find(body => body.kind === 'mouse');
    const mouse = s.world.particles[body.start];
    for (let i = 0; i < 40; i++) step(s);
    eq(mouse.x, body.spawnX, 'an unwound mouse stays in place');
    ok(applyCommand(s, { type: 'trigger', toolId: place.toolId }).accepted);
    for (let i = 0; i < 95; i++) step(s);
    ok((mouse.x - body.spawnX) * dx > 0.5, 'the mouse walks in its chosen direction');
    const restored = deserialize(serialize(s), level);
    while (!isTerminal(s).terminal) { step(s); step(restored); }
    eq(hashState(restored), hashState(s));
    return s;
  }
  const away = run(-1);
  ok(dummyCenter(away).x < -2.9 && !away.goals[0].done, 'walking away cannot move the dummy into the bell');
  eq(run(1).terminalReason, TERMINAL.GOAL);
});

suite('rules: place and trigger happy path', () => {
  const s = createGame(mkLevel());
  settle(s);
  let r = applyCommand(s, { id: 'a', type: 'place', tool: 'piston', x: -4.7, y: 0.9, dx: 1, dy: 0.3, mountId: 'm1' });
  ok(r.accepted, 'place accepted');
  eq(s.stock.piston, 0, 'stock consumed');
  eq(s.mounts[0].occupiedBy, r.toolId, 'mount occupied');
  r = applyCommand(s, { id: 'b', type: 'trigger', toolId: r.toolId });
  ok(r.accepted, 'trigger accepted');
  const la = legalActions(s);
  ok(!la.placements.find(p => p.tool === 'piston'), 'no piston left');
  ok(la.placements.find(p => p.tool === 'piston') === undefined, 'piston out of stock');
});

suite('rules: invalid reasons are specific', () => {
  const s = createGame(mkLevel());
  settle(s);
  let r = applyCommand(s, { id: 'a', type: 'place', tool: 'piston', x: -4.7, y: 0.9, dx: 1, dy: 0 });
  eq(r.reason, INVALID.NO_MOUNT, 'no mount id');
  r = applyCommand(s, { id: 'b', type: 'place', tool: 'piston', x: 99, y: 1, dx: 1, dy: 0, mountId: 'm1' });
  eq(r.reason, INVALID.OUT_OF_BOUNDS, 'out of bounds');
  r = applyCommand(s, { id: 'c', type: 'place', tool: 'piston', x: -4.7, y: 0.9, dx: 1, dy: 0, mountId: 'm1' });
  ok(r.accepted);
  r = applyCommand(s, { id: 'd', type: 'place', tool: 'piston', x: -4.7, y: 0.9, dx: 1, dy: 0, mountId: 'm1' });
  eq(r.reason, INVALID.OUT_OF_STOCK, 'stock empty (checked before mount reuse)');
  r = applyCommand(s, { id: 'c', type: 'place', tool: 'piston', x: -4.7, y: 0.9, dx: 1, dy: 0, mountId: 'm1' });
  eq(r.reason, INVALID.DUPLICATE, 'duplicate command id');
  r = applyCommand(s, { id: 'e', type: 'trigger', toolId: 999 });
  eq(r.reason, INVALID.NO_SUCH_TOOL, 'no such tool');
  r = applyCommand(s, { id: 'f', type: 'place', tool: 'fan', x: -3, y: 0.5, dx: 1, dy: 0 });
  eq(r.reason, INVALID.OVERLAP, 'fan overlaps dummy');
  r = applyCommand(s, { id: 'g', type: 'nonsense' });
  eq(r.reason, INVALID.BAD_COMMAND, 'bad command');
  ok(s.stats.invalid >= 6, 'invalids counted');
});

suite('rules: mount occupied vs second piston', () => {
  const s = createGame(mkLevel({ tools: { piston: 2 } }));
  settle(s);
  applyCommand(s, { id: 'a', type: 'place', tool: 'piston', x: -4.7, y: 0.9, dx: 1, dy: 0, mountId: 'm1' });
  const ex = explainPlacement(s, 'piston', -4.7, 0.9, 'm1');
  eq(ex.reason, INVALID.MOUNT_OCCUPIED, 'mount occupied explanation');
  const ex2 = explainPlacement(s, 'piston', -4.7, 2.2, 'm2');
  ok(ex2.ok, 'second mount free');
});

suite('rules: ground snap and not-on-ground', () => {
  const s = createGame(mkLevel());
  settle(s);
  let r = applyCommand(s, { id: 'a', type: 'place', tool: 'pad', x: 0, y: 3.5 });
  eq(r.reason, INVALID.NOT_ON_GROUND, 'mid-air pad rejected');
  r = applyCommand(s, { id: 'b', type: 'place', tool: 'pad', x: 0, y: 0.1 });
  ok(r.accepted, 'pad snaps to floor');
  eq(s.tools[0].y < 0.2, true, 'pad snapped near surface');
});

suite('rules: goal-complete terminal + score components', () => {
  const s = createGame(mkLevel());
  settle(s);
  let r = applyCommand(s, { id: 'a', type: 'place', tool: 'piston', x: -4.7, y: 0.9, dx: 1, dy: 0.3, mountId: 'm1' });
  applyCommand(s, { id: 'b', type: 'trigger', toolId: r.toolId });
  let guard = 0;
  while (s.phase !== 'terminal' && guard++ < 6000) step(s);
  const t = isTerminal(s);
  eq(t.reason, TERMINAL.GOAL, 'goal complete');
  const sc = finalScore(s);
  ok(sc.components.goal === 1000, 'goal component');
  ok(sc.components.efficiency > 0, 'efficiency for unused tools');
  ok(sc.total > 1000, 'total sums components');
  eq(s.stats.invalid, 0, 'no invalids');
});

suite('rules: out-of-actions terminal', () => {
  const s = createGame(mkLevel({ goals: [{ type: 'zone', primary: true, x: 0, y: 6.5, r: 0.2, holdTicks: 10 }], tools: { weight: 1 } }));
  settle(s);
  let r = applyCommand(s, { id: 'a', type: 'place', tool: 'weight', x: 3, y: 3 });
  applyCommand(s, { id: 'b', type: 'trigger', toolId: r.toolId });
  settle(s);
  let guard = 0;
  while (s.phase !== 'terminal' && guard++ < 9000) step(s);
  eq(isTerminal(s).reason, TERMINAL.OUT_OF_ACTIONS, 'out of actions');
});

suite('rules: time-limit terminal', () => {
  const s = createGame(mkLevel({ goals: [{ type: 'zone', primary: true, x: 0, y: 6.5, r: 0.2, holdTicks: 10 }] }));
  s.options.maxTicks = 300;
  let guard = 0;
  while (s.phase !== 'terminal' && guard++ < 1000) step(s);
  eq(isTerminal(s).reason, TERMINAL.TIME_LIMIT, 'time limit');
});

suite('rules: move-limit terminal (challenge)', () => {
  const s = createGame(mkLevel({
    goals: [{ type: 'zone', primary: true, x: 0, y: 6.5, r: 0.2, holdTicks: 10 }],
    challenge: { moveLimit: 1 }, tools: { weight: 1 },
  }));
  s.options.moveLimit = 1;
  settle(s);
  let r = applyCommand(s, { id: 'a', type: 'place', tool: 'weight', x: 3, y: 3 });
  applyCommand(s, { id: 'b', type: 'trigger', toolId: r.toolId });
  settle(s);
  let guard = 0;
  while (s.phase !== 'terminal' && guard++ < 9000) step(s);
  eq(isTerminal(s).reason, TERMINAL.MOVE_LIMIT, 'move limit');
});

suite('rules: skip fast-forwards to settled end state', () => {
  const s = createGame(mkLevel());
  settle(s);
  let r = applyCommand(s, { id: 'a', type: 'place', tool: 'piston', x: -4.7, y: 0.9, dx: 1, dy: 0.3, mountId: 'm1' });
  applyCommand(s, { id: 'b', type: 'trigger', toolId: r.toolId });
  // manual step 10, then skip
  for (let i = 0; i < 10; i++) step(s);
  const s2 = cloneState(s);
  applyCommand(s, { id: 'c', type: 'skip' });
  // reference: run s2 to settled manually (skip stops at settle, not terminal)
  let guard = 0;
  while (!s2.settled && s2.phase !== 'terminal' && guard++ < 6000) step(s2);
  // align command-metadata (the skip command itself) before hashing
  s2.seenIds = [...s.seenIds];
  s2.stats.commands = s.stats.commands;
  eq(hashState(s), hashState(s2), 'skip lands on exact deterministic end state');
});

suite('rules: serialization round-trip + clone equality', () => {
  const s = createGame(mkLevel());
  settle(s);
  let r = applyCommand(s, { id: 'a', type: 'place', tool: 'magnet', x: -3, y: 2.8 });
  applyCommand(s, { id: 'b', type: 'trigger', toolId: r.toolId });
  for (let i = 0; i < 77; i++) step(s);
  const doc = serialize(s);
  const s2 = deserialize(doc, s.level);
  for (let i = 0; i < 100; i++) { step(s); step(s2); }
  eq(hashState(s), hashState(s2), 'deserialized state continues identically');
});

suite('rules: migration v0 -> v1', () => {
  const v0 = {
    v: 0, tick: 10, phase: 'active', terminalReason: null, seed: 1,
    levelId: 'x', levelVersion: 1, options: undefined, mounts: undefined,
    streams: 12345, lastInvalid: undefined,
  };
  const d = migrate(v0);
  eq(d.v, 1, 'migrated to v1');
  ok(d.options && d.mounts && typeof d.streams === 'object', 'defaults filled');
  throwsLike(() => migrate({ v: 99 }), /unsupported state version/, 'future version rejected');
});

function throwsLike(fn, re, msg) {
  try { fn(); } catch (e) { if (re.test(e.message)) return; throw e; }
  throw new Error(msg || 'did not throw');
}

suite('rules: tie-break ordering', () => {
  const A = { total: 1000, tie: { complete: 1, invalid: 0, ticks: 300 } };
  const B = { total: 1000, tie: { complete: 1, invalid: 1, ticks: 300 } };
  const C = { total: 900, tie: { complete: 1, invalid: 0, ticks: 200 } };
  const D = { total: 1200, tie: { complete: 0, invalid: 0, ticks: 100 } };
  ok(compareResults(A, B) < 0, 'fewer invalids wins');
  ok(compareResults(A, C) < 0, 'higher score wins');
  ok(compareResults(A, D) < 0, 'completion beats score');
  ok(compareResults(A, { ...A }, 'aaa', 'bbb') < 0, 'session id final tie-break');
});

suite('rules: summarize exposes navigable board model', () => {
  const s = createGame(mkLevel());
  settle(s);
  const z = summarize(s);
  ok(z.dummy && Number.isFinite(z.dummy.x), 'dummy position');
  eq(z.goals.length, 1, 'goal listed');
  eq(z.goals[0].progress, 'not hit', 'goal progress text');
  ok(z.stock.piston === 1, 'stock exposed');
});

suite('rules: journey stages expose legal actions and summary', () => {
  for (const level of JOURNEY.slice(0, 8)) {
    const s = createGame(level);
    const la = legalActions(s);
    ok(la.placements.length > 0, `${level.id} has placements`);
    settle(s);
    ok(s.settled, `${level.id} settles`);
  }
});

suite('Critter Bench: a woken critter hops into the dummy, a sleeping one is a perch', () => {
  const level = CRITTER_PRACTICE;
  function run(trigger, dx = 1) {
    const s = createGame(level, { mode: 'practice' });
    const place = applyCommand(s, { ...level.solution[0], type: 'place', dx });
    ok(place.accepted);
    const body = s.bodies.find(b => b.kind === 'mouse');
    eq(body.variant, 'critter');
    const critter = s.world.particles[body.start];
    for (let i = 0; i < 60; i++) step(s);
    eq(critter.x, body.spawnX, 'a sleeping critter stays put');
    if (trigger) ok(applyCommand(s, { type: 'trigger', toolId: place.toolId }).accepted);
    const restored = deserialize(serialize(s), level);
    while (!isTerminal(s).terminal) { step(s); step(restored); }
    eq(hashState(restored), hashState(s));
    return s;
  }
  eq(run(true).terminalReason, TERMINAL.GOAL, 'the hops carry the dummy to the bell');
  ok(!run(false).goals[0].done, 'a sleeping critter rings nothing');
  ok(!run(true, -1).goals[0].done, 'hopping away cannot ring the bell');
});

suite('Shared benches: codes round-trip, bad codes are refused, free runs have no goal', () => {
  const level = CRITTER_PRACTICE;
  const s = createGame(level, { mode: 'practice' });
  const envelope = { commands: [{ accepted: true, type: 'place', tool: 'critter', x: -4.1, y: 0.15, dx: 1, dy: 0 }, { accepted: false, type: 'place', tool: 'pad', x: 0, y: 0, dx: 1, dy: 0 }, { accepted: true, type: 'trigger', toolId: 1 }] };
  const placements = benchPlacements(envelope);
  eq(placements.length, 1, 'only accepted placements are kept');
  const code = encodeBench({ baseId: level.id, difficulty: 'normal', goal: true, placements });
  const back = decodeBench(code);
  ok(back.ok, 'a fresh code decodes');
  eq(back.bench.placements[0].tool, 'critter');
  eq(back.bench.baseId, level.id);
  ok(PRACTICE_BENCHES[back.bench.baseId], 'the base bench resolves');
  for (const bad of ['', 'nonsense', 'WMB1|x|normal|1|ghost,1,1,1,1,', 'WMB1|x|normal|2|', 'WMB1|x|insane|1|', 'WMB1|BAD ID|normal|1|', 'WMB1|x|normal|1|critter,NaN,1,1,1,', 'WMB1|a|normal|1|critter,1,1,1,1,|']) {
    ok(!decodeBench(bad).ok, `refused: ${bad}`);
  }
  const free = benchLevel(level, { goal: false });
  ok(free.freeRun && free.goals.length === 0 && free.id === `${level.id}-free`);
  const f = createGame(free, { mode: 'practice' });
  const place = applyCommand(f, { ...level.solution[0], type: 'place' });
  ok(place.accepted);
  ok(applyCommand(f, { type: 'trigger', toolId: place.toolId }).accepted);
  while (!isTerminal(f).terminal) step(f);
  eq(f.terminalReason, TERMINAL.GOAL, 'a free run ends cleanly once the machine has run');
  ok(decodeBench(encodeBench({ baseId: 'j01', difficulty: 'hard', goal: false, placements: [] })).bench.goal === false);
});
