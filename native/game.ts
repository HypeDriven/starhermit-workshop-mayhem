// The browser build's pure game modules (shared with the node tests), typed
// for this client: the rules (src/rules: the deterministic verlet physics at
// a fixed 1/120 s step, tools, legality, scoring, serialization), the content
// (src/content: 40 Journey stages, 8 challenges, 5 lessons, the Daily, themes,
// achievements), the session controller (src/session/session.js: validated
// commands, undo snapshots, replay envelope, results and progression) and the
// versioned, checksummed documents (src/session/persistence.js).
import * as engineMod from "../src/rules/engine.js";
import { MAX_SHAPE_WIDTH, SHAPE_LIMIT, STROKE_LIMIT, strokeTooWide } from "../src/rules/drawing.js";
export { MAX_SHAPE_WIDTH, SHAPE_LIMIT, STROKE_LIMIT, strokeTooWide };
import * as physicsMod from "../src/rules/physics.js";
import * as scoringMod from "../src/rules/scoring.js";
import * as serializeMod from "../src/rules/serialize.js";
import * as rngMod from "../src/rules/rng.js";
import * as stagesMod from "../src/content/stages.js";
import { BEAM_PRACTICE as beamPracticeMod, BELT_PRACTICE as beltPracticeMod, BUBBLE_PRACTICE as bubblePracticeMod, PRACTICE_BENCHES as practiceBenchesMod, CRITTER_PRACTICE as critterPracticeMod, FLIGHT_PRACTICE as flightPracticeMod, LIFT_PRACTICE as liftPracticeMod, MOUSE_PRACTICE as mousePracticeMod, RAMP_PRACTICE as rampPracticeMod, SPLASH_PRACTICE as splashPracticeMod, TROUGH_PRACTICE as troughPracticeMod, TILT_PRACTICE as tiltPracticeMod } from "../src/content/practice.js";
import * as tutorialsMod from "../src/content/tutorials.js";
import * as dailyMod from "../src/content/daily.js";
import * as themesMod from "../src/content/themes.js";
import * as achievementsMod from "../src/content/achievements.js";
import * as schemaMod from "../src/content/schema.js";
import * as sessionMod from "../src/session/session.js";
import * as persistenceMod from "../src/session/persistence.js";
import * as benchMod from "../src/session/bench.js";

export type ToolKey = "piston" | "pad" | "fan" | "magnet" | "weight" | "motor" | "water" | "bubble" | "lens" | "lifter" | "trough" | "mouse" | "critter";
export interface Goal {
  type: string; primary: boolean; done: boolean; value: number; best: number; index: number;
  minSpeed?: number; holdTicks?: number; dist?: number; count?: number; ticks?: number; value2?: number; x?: number; y?: number; r?: number; bell?: number;
}
export interface Beam { points: DrawPoint[]; popped: boolean }
export interface Tool { id: number; type: ToolKey; x: number; y: number; dx: number; dy: number; status: string; mountId?: string | null; activatedTick?: number; beam?: Beam; height?: number; ticksLeft?: number }
export interface DrawPoint { x: number; y: number }
export type ShapeKind = "plank" | "ramp" | "cup";
export interface DrawnShape { kind: ShapeKind; points: DrawPoint[] }
export interface Particle { x: number; y: number; px: number; py: number; r: number }
export interface BodyRef { kind: string; start: number; count: number; toolId?: number; variant?: string }
export interface Mount { id: string; x: number; y: number; occupiedBy: number | null }
export interface Field { kind: string; x: number; y: number; dx: number; dy: number }
export interface Theme {
  id: string; name: string; unlock: string;
  key: { color: number; intensity: number; pos: [number, number, number] };
  hemi: { sky: number; ground: number; intensity: number };
  lamp: { color: number; intensity: number };
  fog: { color: number; near: number; far: number };
  floor: number; floorAlt: number; wall: number; shelf: number; accent: number; zone: number; bell: number; pad: number;
  dummy: { body: number; trim: number; face: number };
  exposure: number; ambience: string; music: string; blurb: string;
}
export interface Bounds { x: number; y: number; w: number; h: number }
export interface SolutionStep { do: string; tool?: ToolKey | null; x?: number; y?: number; dx?: number; dy?: number; mountId?: string | null; ticks?: number }
export interface Level {
  id: string; name: string; version: number; chapter: number; difficulty: number; theme: string; seed: number; intro?: string;
  tools: Partial<Record<ToolKey, number>>; goals: Goal[]; bounds: Bounds; par?: { ticks: number; score: number; star3: number };
  statics: { segments: [number, number, number, number, string?, number?][]; circles: [number, number, number, string?, string?][] };
  bells?: { x: number; y: number; r: number }[]; zones?: { x: number; y: number; r: number }[]; mounts?: { id: string; x: number; y: number }[];
  props?: { kind: string; x: number; y: number }[]; dummy: { x: number; y: number };
  solution?: SolutionStep[]; tutorial?: { steps: { text: string; expect?: { do?: string; ui?: string; tool?: string } }[] };
  challenge?: { moveLimit?: number; timeLimitTicks?: number }; daily?: { day: number; ruleset: number; excluded?: boolean };
  drawingGuide?: DrawPoint[];
  placementGuide?: DrawPoint[];
  optics?: { lamp: DrawPoint; balloon: DrawPoint & { r: number } };
  belt?: { x1: number; x2: number; y: number; segment: number };
  splashLab?: boolean;
  tiltBench?: boolean;
  secondWishFor?: string;
  flyerHoop?: DrawPoint & { r: number };
}
export interface State {
  tick: number; phase: string; terminalReason: string | null; seed: number; settled: boolean;
  options: { allowUndo: boolean; allowDrawing?: boolean; moveLimit: number; maxTicks: number };
  world: { lean?: number; particles: Particle[]; fields: Field[]; segments: { x1: number; y1: number; x2: number; y2: number }[] };
  bodies: BodyRef[]; dummyBody: number; mounts: Mount[]; tools: Tool[]; stock: Record<ToolKey, number>; goals: Goal[];
  bounds: Bounds;
  shapes?: DrawnShape[];
}
export interface Legal {
  phase: string; canAct: boolean; placements: { tool: ToolKey; stock: number; placement: string; mounts?: string[] }[];
  triggers: { toolId: number; type: ToolKey; x: number; y: number }[]; undo: boolean; skip: boolean; restart: boolean;
}
export interface ScoreResult { total: number; primaryComplete: boolean; components: Record<string, number> }
export interface MotionSample { tick: number; speed: number; height: number }
export interface Results {
  levelId: string; mode: string; reason: string; score: ScoreResult; stars: number; ticks: number;
  motion?: MotionSample[];
  secondWishComplete?: boolean;
  newRecord?: boolean; newAchievements?: { key: string }[]; progression?: Progression;
}
export interface GameEvent { t: string; [k: string]: unknown }
export interface CommandResult { accepted: boolean; reason?: string; toolId?: number; kind?: ShapeKind; events?: GameEvent[] }
export interface Hint { kind: "place" | "trigger"; tool?: ToolKey; type?: ToolKey; x: number; y: number; dx?: number; dy?: number; mountId?: string | null; toolId?: number }
export interface Session {
  envelope: unknown; state: State | null; level: Level | null; mode: string | null; finished: Results | null; tutorialStep: number;
  interpAlpha: number; paused: boolean; speed: number; undoStack: unknown[];
  readonly legal: Legal | null; readonly summary: { score: number } | null; readonly dummyCenter: { x: number; y: number };
  start(level: Level, o: { mode: string; allowUndo?: boolean; allowDrawing?: boolean }): State;
  place(tool: ToolKey, x: number, y: number, dx: number, dy: number, mountId?: string | null): CommandResult;
  draw(stroke: DrawPoint[]): CommandResult;
  trigger(toolId: number): CommandResult;
  jostle(gesture: "tilt" | "shake", direction?: -1 | 0 | 1): CommandResult;
  skip(): CommandResult; undo(): CommandResult; restart(): void; abandon(): void;
  tutorialUi(kind: string, data?: Record<string, unknown>): void;
  hint(): Hint | null;
  advance(dt: number): GameEvent[];
  setPaused(p: boolean): void;
  renderPositions(out: Float32Array): Float32Array;
  _capturePrev(): void;
}
export interface Progression {
  secondWishes?: Record<string, true>;
  stars: Record<string, number>; bestScores: Record<string, { total: number; ticks: number }>; totalStars: number; xp: number;
  cosmetics: { theme: string }; totals: Record<string, number>; journey: { furthest: string };
}
export interface AchievementDoc { unlocked: Record<string, string>; seenTools: string[]; dailyDays: number[]; completionsTotal: number }
export interface Settings { tutorialDone: string[]; lastTheme: string; rules: { undoInPractice: boolean }; [k: string]: unknown }

interface EngineApi {
  TOOLS: Record<ToolKey, { key: ToolKey; placement: string; passive?: boolean; range?: number; speed?: number; half?: number; height?: number; spread?: number; depth?: number; flatHeight?: number; r?: number; outlet?: number; duration?: number; reachTicks?: number }>;
  explainPlacement(state: State, tool: ToolKey, x: number, y: number, mountId?: string | null): { ok: boolean; reason?: string; x?: number; y?: number };
  applyCommand(state: State, cmd: Record<string, unknown>): CommandResult;
  step(state: State): GameEvent[];
  dummyCenter(state: State): { x: number; y: number };
}
export const Engine = engineMod as unknown as EngineApi;
export const Physics = physicsMod as unknown as { DT: number; MAT: Record<string, number> };
export const Scoring = scoringMod as unknown as { starsFor(level: Level, score: ScoreResult): number };
export const Serialize = serializeMod as unknown as { cloneState(s: State): State };
export const Rng = rngMod as unknown as { createStream(seed: number): { next(): number } };
export const Stages = stagesMod as unknown as { SECOND_WISH_STAGE: Level; JOURNEY: Level[]; CHALLENGES: Level[]; journeyById(id: string): Level | null };
export const RAMP_PRACTICE = rampPracticeMod as unknown as Level;
export const BELT_PRACTICE = beltPracticeMod as unknown as Level;
export const SPLASH_PRACTICE = splashPracticeMod as unknown as Level;
export const BUBBLE_PRACTICE = bubblePracticeMod as unknown as Level;
export const BEAM_PRACTICE = beamPracticeMod as unknown as Level;
export const LIFT_PRACTICE = liftPracticeMod as unknown as Level;
export const TROUGH_PRACTICE = troughPracticeMod as unknown as Level;
export const TILT_PRACTICE = tiltPracticeMod as unknown as Level;
export const FLIGHT_PRACTICE = flightPracticeMod as unknown as Level;
export const CRITTER_PRACTICE = critterPracticeMod as unknown as Level;
export const MOUSE_PRACTICE = mousePracticeMod as unknown as Level;
export const Tutorials = tutorialsMod as unknown as { TUTORIALS: Level[]; tutorialById(id: string): Level | null };
export const Daily = dailyMod as unknown as { dailyLevel(day: number): Level };
export const Themes = themesMod as unknown as {
  THEMES: Record<string, Theme>; THEME_ORDER: string[]; themeById(id: string): Theme; themeUnlocked(t: Theme, p: Progression): boolean;
};
export const Achievements = achievementsMod as unknown as { ACHIEVEMENTS: { key: string }[]; emptyAchievementDoc(): AchievementDoc };
export const Schema = schemaMod as unknown as { BOUNDS: Bounds };
export const Bench = benchMod as unknown as {
  BENCH_SAVE_LIMIT: number;
  benchPlacements(envelope: unknown): { tool: ToolKey; x: number; y: number; dx: number; dy: number; mountId: string }[];
  encodeBench(b: { baseId: string; difficulty: string; goal: boolean; placements: unknown[] }): string;
  decodeBench(text: string): { ok: boolean; reason?: string; bench?: { baseId: string; difficulty: string; goal: boolean; placements: { tool: ToolKey; x: number; y: number; dx: number; dy: number; mountId: string | null }[] } };
  benchLevel(base: Level, bench: { goal: boolean }): Level;
};
export const PracticeBenches = practiceBenchesMod as unknown as Record<string, Level>;
export const Persistence = persistenceMod as unknown as {
  loadLocal(kind: string): unknown; saveLocal(kind: string, data: unknown): unknown; wrapDoc(kind: string, data: unknown): unknown;
  unwrapDoc(kind: string, doc: unknown): unknown; mergeProgression(a: unknown, b: unknown): Progression;
  DEFAULT_SETTINGS: Settings; DEFAULT_PROFILE: { displayName: string; guest: boolean }; DEFAULT_PROGRESSION: Progression;
};
export const createSession = (onEvent: (ev: GameEvent) => void, platform: unknown): Session =>
  new (sessionMod as unknown as { SessionController: new (o: { platform: unknown; onEvent: (ev: GameEvent) => void }) => Session }).SessionController({ platform, onEvent });
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
