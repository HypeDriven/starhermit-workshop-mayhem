// Shareable benches. A bench code is plain text a player can copy and hand
// over: the practice bench or stage it starts from, the tools set down on it,
// and whether its goal stays on. Loading replays the placements through the
// normal validated commands, so a code can never put the rules in a state a
// player could not reach.
import { TOOLS } from '../rules/engine.js';

export const BENCH_PREFIX = 'WMB1';
export const BENCH_MAX_TOOLS = 12;
export const BENCH_SAVE_LIMIT = 8;
const DIFFICULTIES = ['easy', 'normal', 'hard'];
const q = (v) => Math.round(v * 100) / 100;

/** Accepted tool placements of a round, in the order they were made. */
export function benchPlacements(envelope) {
  return (envelope?.commands || [])
    .filter(c => c.accepted && c.type === 'place')
    .map(c => ({ tool: c.tool, x: q(c.x), y: q(c.y), dx: q(c.dx ?? 1), dy: q(c.dy ?? 0), mountId: c.mountId || '' }));
}

export function encodeBench({ baseId, difficulty = 'normal', goal = true, placements = [] }) {
  const tools = placements.slice(0, BENCH_MAX_TOOLS)
    .map(p => [p.tool, p.x, p.y, p.dx, p.dy, p.mountId || ''].join(',')).join(';');
  return [BENCH_PREFIX, baseId, difficulty, goal ? 1 : 0, tools].join('|');
}

/** Parses a code; returns { ok, bench } or { ok: false, reason }. Never throws. */
export function decodeBench(text) {
  const parts = String(text ?? '').trim().split('|');
  if (parts.length !== 5 || parts[0] !== BENCH_PREFIX) return { ok: false, reason: 'format' };
  const [, baseId, difficulty, goalFlag, list] = parts;
  if (!/^[a-z0-9-]{1,40}$/.test(baseId) || !DIFFICULTIES.includes(difficulty) || !/^[01]$/.test(goalFlag)) {
    return { ok: false, reason: 'format' };
  }
  const placements = [];
  for (const entry of list ? list.split(';') : []) {
    const f = entry.split(',');
    const nums = f.slice(1, 5).map(Number);
    if (f.length !== 6 || !TOOLS[f[0]] || nums.some(n => !Number.isFinite(n) || Math.abs(n) > 100)) {
      return { ok: false, reason: 'tools' };
    }
    placements.push({ tool: f[0], x: nums[0], y: nums[1], dx: nums[2], dy: nums[3], mountId: f[5] || null });
  }
  if (placements.length > BENCH_MAX_TOOLS) return { ok: false, reason: 'tools' };
  return { ok: true, bench: { baseId, difficulty, goal: goalFlag === '1', placements } };
}

/** The level a bench runs on: its goal cleared when the code says to just run the machine. */
export function benchLevel(base, bench) {
  if (bench.goal) return base;
  return { ...base, goals: [], freeRun: true, id: `${base.id}-free`, name: base.name };
}
