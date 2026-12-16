import { archChain, archSlideBell, sWait } from './archetypes.js';
import { floor, gBell, gZone, ledge, sPlace, sTrigger } from './schema.js';

// A Practice-only bench. The elevated bell sits above the line of a
// straight piston shot. The guide marks a slope the player can draw.
const ledgeY = 0.65;
const rampLab = archSlideBell({
  id: 'practice-ramp', name: 'Ramp Lab', seed: 173, theme: 'brassworks',
  mechanics: ['piston'], bellX: 1.2, bellY: 1.65, aimDy: 0, minSpeed: 1.5, maxTicks: 960,
  dummy: { x: -3, y: ledgeY }, par: { ticks: 420, score: 720, star3: 930 },
});
rampLab.statics.segments.push(ledge(-5.5, -2.25, ledgeY));
rampLab.mounts[0].y += ledgeY;
rampLab.solution[0].y = rampLab.mounts[0].y;

export const RAMP_PRACTICE = {
  ...rampLab,
  drawingGuide: [{ x: -2.4, y: 0.35 }, { x: 1.42, y: 0.7 }],
};

const shaft = { id: 'belt-shaft', x: -4.3, y: 0.18 };
const beltLeft = -4.4, beltRight = 2.4;
const delivery = gZone(0.65, 0.43, 0.95, 18);
const beltLab = archChain({
  id: 'practice-belt', name: 'Belt Bench', seed: 211,
  intro: 'Mount the motor on the shaft. Aim toward the circle, then start the belt.',
  mechanics: ['motor'], mounts: [shaft], dummy: { x: -2.8, y: 0 },
  toolCounts: { motor: 1 }, goalDefs: [delivery], zones: [delivery],
  plays: [sPlace('motor', shaft.x, shaft.y, 1, 0, shaft.id), sTrigger('motor')],
  maxTicks: 1200, par: { ticks: 480, score: 760, star3: 950 },
});
// Keep the original walls and replace the full-width floor with three spans.
beltLab.statics.segments.splice(0, 1, floor(beltLab.bounds.x, beltLeft));
const beltSegment = beltLab.statics.segments.length;
beltLab.statics.segments.push(floor(beltLeft, beltRight, 0, 'METAL'), floor(beltRight, beltLab.bounds.x + beltLab.bounds.w));
export const BELT_PRACTICE = {
  ...beltLab,
  belt: { x1: beltLeft, x2: beltRight, y: 0, segment: beltSegment },
};

const splashLab = archSlideBell({
  id: 'practice-splash', name: 'Splash Bench', seed: 271, theme: 'brassworks',
  intro: 'Put the Water Block on the chalk mark and release it. Fire the piston to slide the dummy through the puddle.',
  mechanics: ['piston', 'water'], aimDy: -0.18,
  maxTicks: 1440, par: { ticks: 620, score: 760, star3: 950 },
});
splashLab.tools.water = 1;
splashLab.bells = [];
splashLab.zones = [{ x: -1.15, y: 0, r: 0.45 }];
splashLab.goals = [{ type: 'splash', primary: true }];
splashLab.solution.unshift(sPlace('water', -1.15, 0.15), sTrigger('water'));
export const SPLASH_PRACTICE = { ...splashLab, splashLab: true };

const bubbleSpot = { x: -3.95, y: 0.40 };
const bubbleLab = archChain({
  id: 'practice-bubble', name: 'Bubble Bench', seed: 293,
  intro: 'Put the Soap Bubble on the chalk mark. Pop it to shove the dummy into the bell.',
  mechanics: ['bubble'], toolCounts: { bubble: 2 },
  bells: [{ x: -0.9, y: 0.36, r: 0.38, minSpeed: 1.2 }],
  goalDefs: [gBell(0, 1.2, true)],
  plays: [sPlace('bubble', bubbleSpot.x, bubbleSpot.y), sTrigger('bubble')],
  maxTicks: 1440, par: { ticks: 600, score: 740, star3: 940 },
});
export const BUBBLE_PRACTICE = { ...bubbleLab, placementGuide: [bubbleSpot] };

const lensSpot = { x: -2.25, y: 2.3 };
const beamBench = archChain({
  id: 'practice-beam', name: 'Beam Bench', seed: 307,
  intro: 'Place the Beam Lens on the ring. Drag toward the balloon to aim, then trigger the beam.',
  mechanics: ['lens'], toolCounts: { lens: 3 },
  goalDefs: [{ type: 'balloon', primary: true }],
  plays: [sPlace('lens', lensSpot.x, lensSpot.y, 3.65, 1.6), sTrigger('lens')],
  maxTicks: 1440, par: { ticks: 600, score: 740, star3: 940 },
});
export const BEAM_PRACTICE = {
  ...beamBench,
  placementGuide: [lensSpot],
  optics: { lamp: { x: -4.85, y: lensSpot.y }, balloon: { x: 1.4, y: 3.9, r: 0.48 } },
};

const liftSpot = { x: -3, y: 0.16 };
const highRing = gZone(liftSpot.x, 1.99, 0.30, 36);
const liftBench = archChain({
  id: 'practice-lift', name: 'Balloon Lift', seed: 349,
  intro: 'Place the flat balloon under the dummy, then inflate it to reach the high ring.',
  theme: 'brassworks', mechanics: ['lifter'], toolCounts: { lifter: 1 },
  zones: [highRing], goalDefs: [highRing],
  plays: [sPlace('lifter', liftSpot.x, liftSpot.y), sTrigger('lifter')],
  maxTicks: 1440, par: { ticks: 620, score: 740, star3: 940 },
});
export const LIFT_PRACTICE = { ...liftBench, placementGuide: [liftSpot] };

const troughSpot = { x: -4.2, y: 0.15 };
const currentBench = archChain({
  id: 'practice-trough', name: 'Current Bench', seed: 367,
  intro: 'Put the trough on the ring. Drag toward the bell to aim, then release the water.',
  theme: 'brassworks', mechanics: ['trough'], toolCounts: { trough: 1 },
  bells: [{ x: 0.45, y: 0.35, r: 0.42, minSpeed: 1.1 }],
  goalDefs: [gBell(0, 1.1, true)],
  plays: [sPlace('trough', troughSpot.x, troughSpot.y), sTrigger('trough')],
  maxTicks: 1440, par: { ticks: 760, score: 740, star3: 940 },
});
export const TROUGH_PRACTICE = { ...currentBench, placementGuide: [troughSpot] };

const tiltRing = gZone(3.55, 0.53, 0.62, 40);
const tiltBench = archChain({
  id: 'practice-tilt', name: 'Tilt Bench', seed: 389,
  intro: 'Swipe sideways to tip the bench. Swipe up or down to shake the dummy into the ring.',
  mechanics: ['tilt'], toolCounts: {}, bounds: { x: -5, y: 0, w: 9, h: 7 },
  extraStatics: [ledge(-2.1, -1.4, 0.15)],
  zones: [tiltRing], goalDefs: [tiltRing],
  plays: [{ do: 'jostle', gesture: 'tilt', direction: 1 }, { do: 'wait', ticks: 120 }, { do: 'jostle', gesture: 'shake' }],
  maxTicks: 2400, par: { ticks: 850, score: 760, star3: 940 },
});
export const TILT_PRACTICE = { ...tiltBench, tiltBench: true };

const firstFan = { x: -4.4, y: 0.70 };
const secondFan = { x: -1.05, y: 0.52 };
const flightBench = archChain({
  id: 'practice-flight', name: 'Paper Flight', seed: 409,
  intro: 'Place fans on both rings. Aim toward the hoop and start the fans from left to right.',
  mechanics: ['fan'], toolCounts: { fan: 2 },
  dummy: { x: -5.3, y: 0 },
  props: [{ kind: 'flyer', x: -3.05, y: 0.63 }],
  extraStatics: [ledge(-3.43, -2.75, 0.63)],
  goalDefs: [{ type: 'flyer', primary: true }],
  plays: [
    sPlace('fan', firstFan.x, firstFan.y, 1, 0.23),
    sPlace('fan', secondFan.x, secondFan.y, 1, 0.16),
    sTrigger('fan'), sWait(62), sTrigger('fan'),
  ],
  maxTicks: 1680, par: { ticks: 680, score: 740, star3: 940 },
});
export const FLIGHT_PRACTICE = {
  ...flightBench,
  placementGuide: [firstFan, secondFan],
  flyerHoop: { x: 2.75, y: 1.08, r: 0.54 },
};

const mouseSpot = { x: -4.2, y: 0.15 };
const mouseBench = archChain({
  id: 'practice-mouse', name: 'Mouse Bench', seed: 431,
  intro: 'Place the Push Mouse behind the dummy. Aim toward the bell, then wind it up.',
  mechanics: ['mouse'], toolCounts: { mouse: 1 },
  bells: [{ x: 0.85, y: 0.35, r: 0.38, minSpeed: 1.1 }],
  goalDefs: [gBell(0, 1.1, true)],
  plays: [sPlace('mouse', mouseSpot.x, mouseSpot.y), sTrigger('mouse')],
  maxTicks: 1440, par: { ticks: 720, score: 740, star3: 940 },
});
export const MOUSE_PRACTICE = { ...mouseBench, placementGuide: [mouseSpot] };

// A critter hops when woken and shoves whatever it lands on. The bell hangs
// above the floor, so the dummy has to be kicked up as well as forward.
const critterSpot = { x: -4.1, y: 0.15 };
const critterBench = archChain({
  id: 'practice-critter', name: 'Critter Bench', seed: 457,
  intro: 'Set the Hop Critter behind the dummy and point it at the bell. Wake it to make it hop into the dummy.',
  mechanics: ['critter'], toolCounts: { critter: 1 },
  bells: [{ x: 0.9, y: 0.75, r: 0.38, minSpeed: 1.1 }],
  goalDefs: [gBell(0, 1.1, true)],
  plays: [sPlace('critter', critterSpot.x, critterSpot.y), sTrigger('critter')],
  maxTicks: 1440, par: { ticks: 720, score: 740, star3: 940 },
});
export const CRITTER_PRACTICE = { ...critterBench, placementGuide: [critterSpot] };

// Every Practice-only bench by id, so a shared bench code can name one.
export const PRACTICE_BENCHES = Object.fromEntries([
  RAMP_PRACTICE, BELT_PRACTICE, SPLASH_PRACTICE, BUBBLE_PRACTICE, BEAM_PRACTICE, LIFT_PRACTICE,
  TROUGH_PRACTICE, TILT_PRACTICE, FLIGHT_PRACTICE, MOUSE_PRACTICE, CRITTER_PRACTICE,
].map(level => [level.id, level]));
