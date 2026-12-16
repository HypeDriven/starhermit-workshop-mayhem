// A short, bounded gesture is reduced to a shelf, a slope or a shallow cup.
export const SHAPE_LIMIT = 3;
export const STROKE_LIMIT = 48;
export const MAX_SHAPE_WIDTH = 6;
const quantize = (value) => Math.round(value * 10000) / 10000;

export function strokeTooWide(start, end) {
  return Number.isFinite(start.x) && Number.isFinite(end.x) &&
    Math.abs(Math.round(start.x * 10000) - Math.round(end.x * 10000)) > MAX_SHAPE_WIDTH * 10000;
}

export function drawnShape(stroke, bounds) {
  if (!Array.isArray(stroke) || stroke.length < 2 || stroke.length > STROKE_LIMIT) return null;
  const points = [];
  for (const point of stroke) {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null;
    const x = quantize(point.x), y = quantize(point.y);
    if (x < bounds.x + 0.1 || x > bounds.x + bounds.w - 0.1 || y < bounds.y + 0.1 || y > bounds.y + bounds.h - 0.1) return null;
    points.push({ x, y });
  }
  let a = points[0], b = points[points.length - 1];
  if (a.x > b.x) [a, b] = [b, a];
  const width = b.x - a.x;
  if (width < 0.65 || strokeTooWide(a, b)) return null;
  const low = points.reduce((min, point) => {
    return point.x >= a.x + width * 0.2 && point.x <= b.x - width * 0.2 && point.y < min.y ? point : min;
  }, a);
  if (low.y < Math.min(a.y, b.y) - 0.24) {
    const half = Math.min(width * 0.18, low.x - a.x, b.x - low.x);
    return { kind: 'cup', points: [a, { x: quantize(low.x - half), y: low.y }, { x: quantize(low.x + half), y: low.y }, b] };
  }
  if (Math.abs(a.y - b.y) > 0.20) return { kind: 'ramp', points: [a, b] };
  const y = quantize((a.y + b.y) / 2);
  return { kind: 'plank', points: [{ x: a.x, y }, { x: b.x, y }] };
}

export function overlapsParticle(points, particles) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    for (const p of particles) {
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared));
      if ((p.x - a.x - dx * t) ** 2 + (p.y - a.y - dy * t) ** 2 < (p.r + 0.04) ** 2) return true;
    }
  }
  return false;
}
