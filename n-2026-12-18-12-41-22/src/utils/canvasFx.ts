import { TC, TERA_THEME } from '../data/pokemonData';
import type { Move, Pokemon, StageId, TerrainState, WeatherState } from '../types/battle';
import { getBattleSpeed } from './battleSpeed';
import type { GimmickSfxKind } from './sound';

export interface Point {
  x: number;
  y: number;
}

export function getElementCenter(arenaEl: HTMLElement, el: HTMLElement): Point {
  const a = arenaEl.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return {
    x: r.left - a.left + r.width / 2,
    y: r.top - a.top + r.height / 2,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

function easeInOutCubic(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function easeOutExpo(t: number): number {
  const u = clamp01(t);
  return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u);
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Tracks active move/evolution animations so ambient weather particles yield cleanly
let activeFxCount = 0;

// ============================================================================
// 2D ANIME VFX PRIMITIVES (Sharp, Organic, Multi-Layered, Non-Geometric)
// ============================================================================

/**
 * Draws a razor-sharp tapered anime crescent blade/slash arc that pinches to
 * needle tips at both ends with a bright white inner edge and colored aura.
 */
function calcSlashTrail(
  t: number,
  start: number,
  cutEnd: number,
  vanishEnd: number
): { active: boolean; head: number; tail: number; alpha: number } {
  if (t < start || t >= vanishEnd) {
    return { active: false, head: 0, tail: 0, alpha: 0 };
  }
  const cutDur = Math.max(0.004, cutEnd - start);
  const vanishDur = Math.max(0.004, vanishEnd - cutEnd);
  const head = easeOutExpo(clamp01((t - start) / cutDur));
  const tailRaw = t <= cutEnd ? 0 : clamp01((t - cutEnd) / vanishDur);
  const tail = easeInOutCubic(tailRaw);
  const alpha = tailRaw < 0.78 ? 1 : clamp01(1 - (tailRaw - 0.78) / 0.22);
  return { active: true, head, tail, alpha };
}

/**
 * Draws a razor-sharp tapered anime crescent blade/slash arc that pinches to
 * needle tips at both ends with a bright white inner edge and colored aura.
 * When tailProg > 0, the arc smoothly recedes from its starting tail along the blade path.
 */
function drawAnimeSlashArc(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  angle: number,
  arcSpan: number,
  thickness: number,
  prog: number,
  col: string,
  core = '#ffffff',
  curveBend = 0.38,
  tailProg = 0
): void {
  const u1 = clamp01(prog);
  const u0 = clamp01(tailProg);
  const spanU = u1 - u0;
  if (spanU <= 0.015) return;

  c.save();
  c.translate(cx, cy);
  c.rotate(angle);
  c.globalCompositeOperation = 'lighter';

  const p0x = -radius * Math.sin(arcSpan * 0.5);
  const p0y = -radius * Math.cos(arcSpan * 0.5) * curveBend;
  const p2x = radius * Math.sin(arcSpan * 0.5);
  const p2y = radius * Math.cos(arcSpan * 0.5) * curveBend;
  const p1x = 0;
  const p1y = -radius * curveBend * 1.45;

  const evalPt = (u: number): [number, number] => {
    const inv = 1 - u;
    return [
      inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x,
      inv * inv * p0y + 2 * inv * u * p1y + u * u * p2y,
    ];
  };

  const [startX, startY] = evalPt(u0);
  const [endX, endY] = evalPt(u1);
  // Exact quadratic blossom control point for sub-arc [u0, u1]
  const inv0 = 1 - u0;
  const inv1 = 1 - u1;
  const midWeight = u0 + u1 - 2 * u0 * u1;
  const midX = inv0 * inv1 * p0x + midWeight * p1x + u0 * u1 * p2x;
  const midY = inv0 * inv1 * p0y + midWeight * p1y + u0 * u1 * p2y;

  const chordDx = endX - startX;
  const chordDy = endY - startY;
  const chordLen = Math.max(1, Math.hypot(chordDx, chordDy));
  const outNx = chordDy / chordLen;
  const outNy = -chordDx / chordLen;

  const remainScale = Math.pow(clamp01(spanU * 1.08), 0.42);
  const w =
    thickness *
    Math.sin(Math.min(1, u1 * 1.15) * Math.PI * 0.85 + 0.15) *
    remainScale;

  // Soft outer additive aura (GPU fast, zero shadowBlur)
  c.globalAlpha = 0.28;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(startX, startY);
  c.quadraticCurveTo(midX + outNx * w * 1.55, midY + outNy * w * 1.55, endX, endY);
  c.quadraticCurveTo(midX - outNx * w * 0.65, midY - outNy * w * 0.65, startX, startY);
  c.closePath();
  c.fill();

  // Outer glowing energy blade
  c.globalAlpha = 0.92;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(startX, startY);
  c.quadraticCurveTo(midX + outNx * w, midY + outNy * w, endX, endY);
  c.quadraticCurveTo(midX - outNx * w * 0.35, midY - outNy * w * 0.35, startX, startY);
  c.closePath();
  c.fill();

  // Sharp inner white-hot cutting edge
  c.globalAlpha = 1;
  c.fillStyle = core;
  c.beginPath();
  c.moveTo(startX, startY);
  c.quadraticCurveTo(midX + outNx * w * 0.52, midY + outNy * w * 0.52, endX, endY);
  c.quadraticCurveTo(midX + outNx * w * 0.06, midY + outNy * w * 0.06, startX, startY);
  c.closePath();
  c.fill();

  // Trailing speed streaks along the cut
  c.strokeStyle = col;
  c.lineWidth = 1.8;
  c.globalAlpha = 0.7 * (1 - u1 * 0.35) * remainScale;
  for (let i = -1; i <= 1; i += 2) {
    c.beginPath();
    c.moveTo(lerp(startX, endX, 0.06) - outNx * i * w * 0.75, lerp(startY, endY, 0.06) - outNy * i * w * 0.75);
    c.quadraticCurveTo(
      midX - outNx * i * w * 0.9,
      midY - outNy * i * w * 0.9,
      lerp(startX, endX, 0.94) - outNx * i * w * 0.5,
      lerp(startY, endY, 0.94) - outNy * i * w * 0.5
    );
    c.stroke();
  }
  c.restore();
}

/**
 * Draws a razor-straight diagonal katana/fang speed-cut that tapers sharply
 * at both tips (no blunt round lineCap). When tailProg > 0, the trailing end
 * recedes along the cut vector toward the blade tip.
 */
function drawNeedleCut(
  c: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  prog: number,
  col: string,
  width = 16,
  core = '#ffffff',
  tailProg = 0
): void {
  const p = clamp01(prog);
  const tail = clamp01(tailProg);
  if (p - tail <= 0.015) return;
  const sx = lerp(x1, x2, tail);
  const sy = lerp(y1, y2, tail);
  const cx = lerp(x1, x2, p);
  const cy = lerp(y1, y2, p);
  const dx = cx - sx;
  const dy = cy - sy;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const nx = -dy / len;
  const ny = dx / len;
  const mx = lerp(sx, cx, 0.55);
  const my = lerp(sy, cy, 0.55);
  const effW = width * Math.pow(clamp01((p - tail) * 1.08), 0.42);

  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.28;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(sx, sy);
  c.quadraticCurveTo(mx + nx * effW * 1.75, my + ny * effW * 1.75, cx, cy);
  c.quadraticCurveTo(mx - nx * effW * 1.75, my - ny * effW * 1.75, sx, sy);
  c.closePath();
  c.fill();

  c.globalAlpha = 0.95;
  c.beginPath();
  c.moveTo(sx, sy);
  c.quadraticCurveTo(mx + nx * effW, my + ny * effW, cx, cy);
  c.quadraticCurveTo(mx - nx * effW, my - ny * effW, sx, sy);
  c.closePath();
  c.fill();

  c.globalAlpha = 1;
  c.fillStyle = core;
  c.beginPath();
  c.moveTo(sx, sy);
  c.quadraticCurveTo(mx + nx * effW * 0.42, my + ny * effW * 0.42, cx, cy);
  c.quadraticCurveTo(mx - nx * effW * 0.42, my - ny * effW * 0.42, sx, sy);
  c.closePath();
  c.fill();
  c.restore();
}

/**
 * Draws an asymmetric 2D anime sakuga impact burst with needle spikes,
 * shattered directional rays, and jagged core flash (zero gradient/blur lag).
 */
function drawAnimeBurst(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  col: string,
  core = '#ffffff',
  seed = 1,
  spikeCount = 14,
  alpha = 1
): void {
  if (radius <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = 'lighter';

  // Fast two-layer additive corona (zero createRadialGradient allocation)
  c.globalAlpha = baseA * 0.18;
  c.fillStyle = col;
  c.beginPath();
  c.arc(0, 0, radius * 0.85, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA * 0.34;
  c.beginPath();
  c.arc(0, 0, radius * 0.44, 0, Math.PI * 2);
  c.fill();

  // Sharp jagged needle spikes (colored)
  c.globalAlpha = baseA;
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < spikeCount * 2; i++) {
    const a = (i / (spikeCount * 2)) * Math.PI * 2 + hash(seed + i * 0.3) * 0.14;
    const isTip = i % 2 === 0;
    const r = isTip
      ? radius * (0.58 + hash(seed * 3.1 + i) * 0.62)
      : radius * (0.1 + hash(seed * 5.7 + i) * 0.09);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();

  // Inner white-hot jagged star core
  c.fillStyle = core;
  c.beginPath();
  for (let i = 0; i < spikeCount * 2; i++) {
    const a = (i / (spikeCount * 2)) * Math.PI * 2 + 0.08;
    const isTip = i % 2 === 0;
    const r = isTip
      ? radius * (0.34 + hash(seed * 7.3 + i) * 0.28)
      : radius * 0.06;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  c.restore();
}

/**
 * Draws broken directional anime shockwave crescents (segmented pressure arcs
 * with tapered ends instead of flat plain ellipses).
 */
function drawShockArcs(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  col: string,
  thickness: number,
  alpha = 1,
  segments = 4,
  seed = 1
): void {
  if (rx <= 1 || ry <= 1 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);
  c.fillStyle = col;

  for (let s = 0; s < segments; s++) {
    const a0 = (s / segments) * Math.PI * 2 + hash(seed + s) * 0.35;
    const span = (Math.PI * 2) / segments * (0.42 + hash(seed + s * 2.1) * 0.28);
    const aMid = a0 + span * 0.5;
    const a1 = a0 + span;

    const x0 = Math.cos(a0) * rx;
    const y0 = Math.sin(a0) * ry;
    const x1 = Math.cos(a1) * rx;
    const y1 = Math.sin(a1) * ry;

    const ox = Math.cos(aMid) * (rx + thickness * 1.4);
    const oy = Math.sin(aMid) * (ry + thickness * 1.4);
    const ix = Math.cos(aMid) * Math.max(1, rx - thickness * 0.6);
    const iy = Math.sin(aMid) * Math.max(1, ry - thickness * 0.6);

    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(ox, oy, x1, y1);
    c.quadraticCurveTo(ix, iy, x0, y0);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/**
 * Draws a multi-forked jagged anime lightning bolt with sharp miter joints,
 * additive neon glow pass, white-hot core, and branching sub-forks.
 */
function drawAnimeBolt(
  c: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  jitter: number,
  segments: number,
  coreCol: string,
  glowCol: string,
  width: number,
  seed: number,
  branches = 2
): void {
  const pts: Point[] = [{ x: x1, y: y1 }];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const f = i / segments;
    const env = Math.sin(f * Math.PI);
    const offset = (hash(seed + i * 1.73) - 0.5) * 2 * jitter * env;
    pts.push({
      x: lerp(x1, x2, f) + nx * offset,
      y: lerp(y1, y2, f) + ny * offset,
    });
  }
  pts.push({ x: x2, y: y2 });

  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineJoin = 'miter';
  c.lineCap = 'butt';

  c.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) c.moveTo(pts[i].x, pts[i].y);
    else c.lineTo(pts[i].x, pts[i].y);
  }

  // Wide soft additive bloom (replaces expensive shadowBlur)
  c.globalAlpha = 0.24;
  c.strokeStyle = glowCol;
  c.lineWidth = width * 4.2;
  c.stroke();

  // Medium neon glow pass
  c.globalAlpha = 0.85;
  c.lineWidth = width * 2.1;
  c.stroke();

  // Sharp inner white bolt
  c.globalAlpha = 1;
  c.strokeStyle = coreCol;
  c.lineWidth = Math.max(1.5, width * 0.85);
  c.stroke();

  // Jagged sub-branches
  for (let b = 0; b < branches; b++) {
    const startIdx = Math.max(1, Math.min(pts.length - 2, Math.floor(pts.length * (0.28 + b * 0.27))));
    const origin = pts[startIdx];
    const side = b % 2 === 0 ? 1 : -1;
    const branchAngle = Math.atan2(dy, dx) + side * (0.45 + hash(seed + b * 4.2) * 0.45);
    const branchLen = len * (0.28 + hash(seed + b * 7.1) * 0.22);
    const bx = origin.x + Math.cos(branchAngle) * branchLen;
    const by = origin.y + Math.sin(branchAngle) * branchLen;
    drawAnimeBolt(
      c,
      origin.x,
      origin.y,
      bx,
      by,
      jitter * 0.45,
      Math.max(4, Math.floor(segments * 0.5)),
      coreCol,
      glowCol,
      width * 0.48,
      seed + b * 19.3,
      0
    );
  }
  c.restore();
}

/**
 * Draws an organic flickering 2D anime flame tongue (curling hooked tip,
 * outer aura + bright core, zero circles).
 */
function drawAnimeFlame(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  flicker: number,
  cOuter: string,
  cMid: string,
  cCore: string,
  alpha = 1
): void {
  if (size <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalCompositeOperation = 'lighter';

  const bend = Math.sin(flicker) * size * 0.36;
  const h = size * 2.1;
  const w = size * 0.72;

  c.globalAlpha = baseA * 0.88;
  c.fillStyle = cOuter;
  c.beginPath();
  c.moveTo(0, size * 0.45);
  c.bezierCurveTo(-w * 1.25, 0, -w * 0.8, -h * 0.55, bend, -h);
  c.bezierCurveTo(w * 0.5, -h * 0.5, w * 1.15, -size * 0.1, 0, size * 0.45);
  c.closePath();
  c.fill();

  c.globalAlpha = baseA * 0.95;
  c.fillStyle = cMid;
  c.beginPath();
  c.moveTo(0, size * 0.32);
  c.bezierCurveTo(-w * 0.8, -size * 0.05, -w * 0.45, -h * 0.45, bend * 0.65, -h * 0.76);
  c.bezierCurveTo(w * 0.35, -h * 0.38, w * 0.75, -size * 0.08, 0, size * 0.32);
  c.closePath();
  c.fill();

  c.globalAlpha = baseA;
  c.fillStyle = cCore;
  c.beginPath();
  c.moveTo(0, size * 0.22);
  c.bezierCurveTo(-w * 0.4, 0, -w * 0.2, -h * 0.3, bend * 0.35, -h * 0.5);
  c.bezierCurveTo(w * 0.22, -h * 0.26, w * 0.38, 0, 0, size * 0.22);
  c.closePath();
  c.fill();

  c.restore();
}

/**
 * Draws a faceted asymmetric anime ice/stone crystal shard with beveled
 * highlight and internal fracture facet.
 */
function drawFacetedShard(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  width: number,
  angle: number,
  fillDark: string,
  fillLight: string,
  edgeCol: string,
  alpha = 1
): void {
  if (length <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha = clamp01(alpha);

  // Main faceted body (asymmetrical polygon, not a plain isosceles triangle)
  c.fillStyle = fillDark;
  c.beginPath();
  c.moveTo(0, -length);
  c.lineTo(width * 0.85, -length * 0.32);
  c.lineTo(width * 0.52, length * 0.28);
  c.lineTo(-width * 0.12, length * 0.42);
  c.lineTo(-width * 0.72, -length * 0.15);
  c.closePath();
  c.fill();

  // Left bright bevel facet
  c.fillStyle = fillLight;
  c.beginPath();
  c.moveTo(0, -length);
  c.lineTo(width * 0.15, -length * 0.25);
  c.lineTo(-width * 0.12, length * 0.42);
  c.lineTo(-width * 0.72, -length * 0.15);
  c.closePath();
  c.fill();

  // Crisp edge outline + ridge line
  c.strokeStyle = edgeCol;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, -length);
  c.lineTo(width * 0.85, -length * 0.32);
  c.lineTo(width * 0.52, length * 0.28);
  c.lineTo(-width * 0.12, length * 0.42);
  c.lineTo(-width * 0.72, -length * 0.15);
  c.closePath();
  c.stroke();

  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(0, -length);
  c.lineTo(width * 0.12, -length * 0.24);
  c.lineTo(-width * 0.1, length * 0.36);
  c.stroke();
  c.restore();
}

/**
 * Draws a crisp 6-pointed anime ice crystal / frost star with inner facet gleam.
 */
function drawIceCrystalStar(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rot: number,
  colEdge: string,
  colCore: string,
  alpha = 1
): void {
  if (radius <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);

  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate((i * Math.PI) / 3);
    c.strokeStyle = colEdge;
    c.lineWidth = Math.max(1.8, radius * 0.15);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -radius);
    c.moveTo(0, -radius * 0.48);
    c.lineTo(-radius * 0.24, -radius * 0.72);
    c.moveTo(0, -radius * 0.48);
    c.lineTo(radius * 0.24, -radius * 0.72);
    c.stroke();

    c.strokeStyle = colCore;
    c.lineWidth = Math.max(1, radius * 0.07);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -radius * 0.92);
    c.stroke();
    c.restore();
  }

  c.fillStyle = colCore;
  c.beginPath();
  c.moveTo(0, -radius * 0.28);
  c.lineTo(radius * 0.22, 0);
  c.lineTo(0, radius * 0.28);
  c.lineTo(-radius * 0.22, 0);
  c.closePath();
  c.fill();
  c.restore();
}

/**
 * Draws a tapered, flowing 2D anime energy ribbon along a sinusoidal/curved path.
 */
function drawAnimeRibbon(
  c: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  prog: number,
  waveAmp: number,
  waveFreq: number,
  phase: number,
  maxWidth: number,
  col: string,
  core = '#ffffff',
  alpha = 1
): void {
  const p = clamp01(prog);
  if (p <= 0.02 || alpha <= 0.01) return;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const steps = 16;

  const topPts: Point[] = [];
  const botPts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const f = (i / steps) * p;
    const wave = Math.sin(f * waveFreq + phase) * waveAmp * Math.sin(f * Math.PI);
    const px = lerp(x1, x2, f) + nx * wave;
    const py = lerp(y1, y2, f) + ny * wave;
    const w = maxWidth * Math.sin((i / steps) * Math.PI) * (0.4 + 0.6 * (i / steps));
    topPts.push({ x: px + nx * w, y: py + ny * w });
    botPts.push({ x: px - nx * w, y: py - ny * w });
  }

  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha) * 0.85;
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < topPts.length; i++) {
    if (i === 0) c.moveTo(topPts[i].x, topPts[i].y);
    else c.lineTo(topPts[i].x, topPts[i].y);
  }
  for (let i = botPts.length - 1; i >= 0; i--) c.lineTo(botPts[i].x, botPts[i].y);
  c.closePath();
  c.fill();

  c.globalAlpha = clamp01(alpha);
  c.strokeStyle = core;
  c.lineWidth = Math.max(1.5, maxWidth * 0.34);
  c.beginPath();
  for (let i = 0; i <= steps; i++) {
    const cx = (topPts[i].x + botPts[i].x) * 0.5;
    const cy = (topPts[i].y + botPts[i].y) * 0.5;
    if (i === 0) c.moveTo(cx, cy);
    else c.lineTo(cx, cy);
  }
  c.stroke();
  c.restore();
}

/**
 * Draws a sweeping 2D anime high-power energy beam (wavy plasma edges,
 * internal spiral ribbons, forward Mach shock cones, and glowing core).
 */
function drawAnimeBeam(
  c: CanvasRenderingContext2D,
  a: Point,
  d: Point,
  t: number,
  halfW: number,
  cOuter: string,
  cMid: string,
  cCore: string
): void {
  const ang = Math.atan2(d.y - a.y, d.x - a.x);
  const dist = Math.hypot(d.x - a.x, d.y - a.y) + 34;
  const reach = easeOutExpo(Math.min(1, t / 0.24));
  const fade = t > 0.62 ? 1 - (t - 0.62) / 0.22 : 1;
  if (fade <= 0.01) return;

  c.save();
  c.translate(a.x, a.y);
  c.rotate(ang);
  c.globalCompositeOperation = 'lighter';
  const baseA = clamp01(fade);

  const curLen = dist * reach;
  const steps = 16;

  // Soft outer plasma bloom
  c.globalAlpha = baseA * 0.28;
  c.fillStyle = cOuter;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(curLen * 0.5, -halfW * 1.65, curLen, 0);
  c.quadraticCurveTo(curLen * 0.5, halfW * 1.65, 0, 0);
  c.closePath();
  c.fill();

  // Undulating plasma outer sheath (organic wavy contour)
  c.globalAlpha = baseA * 0.92;
  c.fillStyle = cOuter;
  c.beginPath();
  c.moveTo(0, 0);
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const px = f * curLen;
    const flutter = Math.sin(f * 14 - t * 34) * (halfW * 0.26);
    const taper = f < 0.08 ? f / 0.08 : f > 0.92 ? (1 - f) / 0.08 : 1;
    c.lineTo(px, -(halfW * (0.85 + f * 0.25) * taper + flutter));
  }
  for (let i = steps; i >= 0; i--) {
    const f = i / steps;
    const px = f * curLen;
    const flutter = Math.cos(f * 14 - t * 34) * (halfW * 0.26);
    const taper = f < 0.08 ? f / 0.08 : f > 0.92 ? (1 - f) / 0.08 : 1;
    c.lineTo(px, halfW * (0.85 + f * 0.25) * taper + flutter);
  }
  c.closePath();
  c.fill();

  // Mid plasma sheath
  c.globalAlpha = baseA;
  c.fillStyle = cMid;
  c.beginPath();
  c.moveTo(0, 0);
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const px = f * curLen;
    const w = halfW * 0.56 * (f < 0.08 ? f / 0.08 : f > 0.94 ? (1 - f) / 0.06 : 1);
    c.lineTo(px, -w + Math.sin(f * 18 - t * 40) * 3);
  }
  for (let i = steps; i >= 0; i--) {
    const f = i / steps;
    const px = f * curLen;
    const w = halfW * 0.56 * (f < 0.08 ? f / 0.08 : f > 0.94 ? (1 - f) / 0.06 : 1);
    c.lineTo(px, w + Math.cos(f * 18 - t * 40) * 3);
  }
  c.closePath();
  c.fill();

  // White-hot piercing beam core
  c.fillStyle = cCore;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(curLen * 0.5, -halfW * 0.34, curLen, 0);
  c.quadraticCurveTo(curLen * 0.5, halfW * 0.34, 0, 0);
  c.closePath();
  c.fill();

  // Spiraling energy ribbons coiling around the beam
  for (let s = 0; s < 2; s++) {
    c.strokeStyle = s === 0 ? cCore : cMid;
    c.lineWidth = 2.6;
    c.beginPath();
    for (let i = 0; i <= 20; i++) {
      const f = i / 20;
      const px = f * curLen;
      const py = Math.sin(f * 18 - t * 30 + s * Math.PI) * halfW * 1.12;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();
  }

  // Forward Mach pressure arcs shooting down the beam
  for (let k = 0; k < 4; k++) {
    const mProg = (t * 2.4 + k * 0.25) % 1;
    const mx = mProg * curLen * 0.92;
    drawShockArcs(c, mx, 0, halfW * 0.42, halfW * 1.45, 0, cCore, 3, (1 - mProg) * 0.9, 2, k + 1);
  }
  c.restore();
}

/**
 * Draws billowing 2D cel-shaded anime smoke / mist / steam plumes made of
 * overlapping bezier lobes (soft & organic rather than harsh circles).
 */
function drawAnimePlume(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  fill: string,
  highlight: string,
  alpha: number,
  seed: number
): void {
  if (scale <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.globalAlpha = clamp01(alpha);
  c.fillStyle = fill;
  c.beginPath();
  const lobes = 7;
  for (let i = 0; i < lobes; i++) {
    const a1 = (i / lobes) * Math.PI * 2;
    const a2 = ((i + 1) / lobes) * Math.PI * 2;
    const am = (a1 + a2) * 0.5;
    const rBase = scale * (0.7 + hash(seed + i) * 0.35);
    const rPeak = scale * (1.05 + hash(seed + i * 2.3) * 0.4);
    if (i === 0) c.moveTo(Math.cos(a1) * rBase, Math.sin(a1) * rBase);
    c.quadraticCurveTo(
      Math.cos(am) * rPeak,
      Math.sin(am) * rPeak,
      Math.cos(a2) * rBase,
      Math.sin(a2) * rBase
    );
  }
  c.closePath();
  c.fill();

  c.fillStyle = highlight;
  c.globalAlpha = clamp01(alpha * 0.65);
  c.beginPath();
  c.moveTo(-scale * 0.5, -scale * 0.15);
  c.quadraticCurveTo(0, -scale * 0.95, scale * 0.55, -scale * 0.2);
  c.quadraticCurveTo(0, -scale * 0.35, -scale * 0.5, -scale * 0.15);
  c.closePath();
  c.fill();
  c.restore();
}

/**
 * Draws a curved organic anime leaf / feather silhouette with central spine.
 */
function drawOrganicBlade(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  fill: string,
  spine: string,
  alpha = 1
): void {
  if (len <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(-len * 0.5, 0);
  c.quadraticCurveTo(0, -wid, len * 0.55, 0);
  c.quadraticCurveTo(0, wid * 0.85, -len * 0.5, 0);
  c.closePath();
  c.fill();

  c.strokeStyle = spine;
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-len * 0.42, 0);
  c.quadraticCurveTo(0, -wid * 0.1, len * 0.5, 0);
  c.stroke();
  c.restore();
}

function drawSphereOrb(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colOuter: string,
  colMid: string,
  colCore: string,
  alpha = 1
): void {
  if (radius <= 1.5 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = 'lighter';

  c.globalAlpha = baseA * 0.24;
  c.fillStyle = colOuter;
  c.beginPath();
  c.arc(0, 0, radius * 1.85, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA * 0.52;
  c.fillStyle = colMid;
  c.beginPath();
  c.arc(0, 0, radius * 1.25, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA * 0.92;
  c.fillStyle = colMid;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA;
  c.fillStyle = colCore;
  c.beginPath();
  c.arc(-radius * 0.16, -radius * 0.16, radius * 0.56, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/**
 * Draws a crisp 2D anime clenched fist punching along `angle` (+x = knuckles forward)
 * with glowing aura rim, curled knuckles, thumb tuck, and impact energy cuff.
 */
function drawAnimeFist(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  colOuter: string,
  colBody: string,
  colCore = '#ffffff',
  alpha = 1
): void {
  if (size <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);
  c.rotate(angle);

  // Outer energy glow aura surrounding the fist
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = baseA * 0.32;
  c.fillStyle = colOuter;
  c.beginPath();
  c.ellipse(size * 0.05, 0, size * 0.96, size * 0.72, 0, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA * 0.65;
  c.fillStyle = colBody;
  c.beginPath();
  c.ellipse(size * 0.08, 0, size * 0.72, size * 0.52, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Wrist / forearm cuff silhouette
  c.globalAlpha = baseA * 0.95;
  c.fillStyle = colOuter;
  c.strokeStyle = colCore;
  c.lineWidth = Math.max(2, size * 0.065);
  c.beginPath();
  c.moveTo(-size * 0.88, -size * 0.25);
  c.lineTo(-size * 0.38, -size * 0.34);
  c.lineTo(-size * 0.38, size * 0.34);
  c.lineTo(-size * 0.88, size * 0.25);
  c.closePath();
  c.fill();
  c.stroke();

  // Main clenched fist silhouette (4 curled finger knuckles on +x edge)
  const fLeft = -size * 0.42;
  const fRight = size * 0.44;
  const fTop = -size * 0.42;
  const fBot = size * 0.42;

  c.fillStyle = colBody;
  c.strokeStyle = colCore;
  c.lineWidth = Math.max(2.2, size * 0.07);
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(fLeft, fTop * 0.82);
  c.quadraticCurveTo(0, fTop * 1.06, fRight * 0.86, fTop * 0.86);
  // 4 rounded knuckle bumps along the punch front (+x)
  const kStep = (fBot - fTop) * 0.22;
  for (let i = 0; i < 4; i++) {
    const ky = fTop * 0.66 + i * kStep;
    c.quadraticCurveTo(fRight * 1.24, ky + kStep * 0.45, fRight * 0.94, ky + kStep * 0.92);
  }
  c.quadraticCurveTo(0, fBot * 1.06, fLeft, fBot * 0.82);
  c.closePath();
  c.fill();
  c.stroke();

  // Curled finger crease lines
  c.strokeStyle = colOuter;
  c.lineWidth = Math.max(1.5, size * 0.045);
  for (let i = 1; i <= 3; i++) {
    const ky = fTop * 0.66 + i * kStep * 0.96;
    c.beginPath();
    c.moveTo(fRight * 0.15, ky);
    c.lineTo(fRight * 0.92, ky);
    c.stroke();
  }

  // Tucked thumb locked across the upper-front palm
  c.fillStyle = colBody;
  c.strokeStyle = colCore;
  c.lineWidth = Math.max(1.8, size * 0.055);
  c.beginPath();
  c.roundRect(-size * 0.16, -size * 0.48, size * 0.46, size * 0.26, size * 0.12);
  c.fill();
  c.stroke();

  // Bright knuckle impact highlights
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = baseA * 0.92;
  c.fillStyle = colCore;
  for (let i = 0; i < 4; i++) {
    const ky = fTop * 0.56 + i * kStep;
    c.beginPath();
    c.ellipse(fRight * 0.78, ky + kStep * 0.45, size * 0.085, size * 0.06, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();

  c.restore();
}

/**
 * Draws an expanding luminous circular aura wave (smooth concentric rings +
 * soft radial halo + orbiting circular aura beads, zero sharp slash edges).
 */
function drawCircularAura(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colOuter: string,
  colInner: string,
  colCore = '#ffffff',
  alpha = 1,
  ringWidth = 10,
  orbCount = 8,
  rot = 0
): void {
  if (radius <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = 'lighter';

  // Soft translucent circular aura fill
  c.globalAlpha = baseA * 0.16;
  c.fillStyle = colOuter;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();

  // Thick outer circular aura halo ring
  c.globalAlpha = baseA * 0.46;
  c.strokeStyle = colOuter;
  c.lineWidth = ringWidth * 2.1;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.stroke();

  // Primary luminous aura circle
  c.globalAlpha = baseA * 0.92;
  c.strokeStyle = colInner;
  c.lineWidth = ringWidth;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.stroke();

  // Crisp inner highlight ring
  c.globalAlpha = baseA;
  c.strokeStyle = colCore;
  c.lineWidth = Math.max(1.8, ringWidth * 0.34);
  c.beginPath();
  c.arc(0, 0, Math.max(1, radius - ringWidth * 0.18), 0, Math.PI * 2);
  c.stroke();

  // Circular aura orbs along the ring circumference
  for (let i = 0; i < orbCount; i++) {
    const a = rot + (i / orbCount) * Math.PI * 2;
    const ox = Math.cos(a) * radius;
    const oy = Math.sin(a) * radius;
    drawSphereOrb(c, ox, oy, Math.max(4, ringWidth * 0.65), colOuter, colInner, colCore, baseA * 0.9);
  }

  c.restore();
}

function drawGlintStar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rot: number,
  col: string,
  core = '#ffffff',
  alpha = 1
): void {
  if (radius <= 1.5 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha * 0.35);
  c.fillStyle = col;
  c.beginPath();
  c.arc(0, 0, radius * 0.55, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = clamp01(alpha);
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? radius : radius * 0.18;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();

  c.fillStyle = core;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? radius * 0.62 : radius * 0.1;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  c.restore();
}

function drawGearWheel(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  teeth: number,
  rot: number,
  fill: string,
  stroke: string,
  alpha = 1
): void {
  if (outerR <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalAlpha = clamp01(alpha);
  c.fillStyle = fill;
  c.strokeStyle = stroke;
  c.lineWidth = Math.max(1.8, outerR * 0.07);
  c.beginPath();
  const innerR = outerR * 0.72;
  const total = teeth * 4;
  for (let i = 0; i < total; i++) {
    const a = (i / total) * Math.PI * 2;
    const step = i % 4;
    const r = step === 1 || step === 2 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  c.stroke();

  c.strokeStyle = stroke;
  c.lineWidth = Math.max(1.4, outerR * 0.06);
  c.beginPath();
  c.arc(0, 0, outerR * 0.36, 0, Math.PI * 2);
  c.stroke();

  c.fillStyle = '#0f172a';
  c.beginPath();
  c.arc(0, 0, outerR * 0.18, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawHexShieldWall(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  prog: number,
  colEdge: string,
  colFill: string,
  alpha = 1,
  rainbow = false
): void {
  const p = clamp01(prog);
  if (p <= 0.02 || alpha <= 0.01) return;
  c.save();
  c.translate(cx, cy);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);

  const pal = ['#f472b6', '#fde047', '#4ade80', '#38bdf8', '#c084fc'];
  const cols = 4;
  const rows = 3;
  const hexR = Math.min(w / (cols * 1.65), h / (rows * 1.75));

  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      const idx = r * cols + q;
      const cellP = clamp01((p - idx * 0.04) / 0.45);
      if (cellP <= 0.02) continue;
      const ox = (q - (cols - 1) * 0.5) * hexR * 1.58;
      const oy = (r - (rows - 1) * 0.5) * hexR * 1.72 + (q % 2 ? hexR * 0.44 : -hexR * 0.44);
      const hr = hexR * 0.88 * easeOutExpo(cellP);
      const edge = rainbow ? pal[idx % pal.length] : colEdge;

      c.fillStyle = rainbow ? `${edge}44` : colFill;
      c.strokeStyle = edge;
      c.lineWidth = 2.4;
      c.beginPath();
      for (let s = 0; s < 6; s++) {
        const sa = (s / 6) * Math.PI * 2 + Math.PI / 6;
        const px = ox + Math.cos(sa) * hr * 0.85;
        const py = oy + Math.sin(sa) * hr;
        if (s === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
      c.stroke();
    }
  }
  c.restore();
}

function drawRadialFocusLines(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  W: number,
  H: number,
  t: number,
  col1: string,
  col2: string,
  count = 28,
  alpha = 0.72
): void {
  if (alpha <= 0.01) return;
  const maxR = Math.hypot(W, H) * 0.92;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(t * 9 + i) * 0.03;
    const inner = 72 + hash(i * 4.7 + Math.floor(t * 24)) * 95;
    const outer = maxR * (0.75 + hash(i * 9.3) * 0.25);
    const w = 1.6 + hash(i * 2.1) * 3.8;
    const col = i % 2 === 0 ? col1 : col2;
    c.fillStyle = col;
    c.beginPath();
    const nx = -Math.sin(a) * w;
    const ny = Math.cos(a) * w;
    c.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    c.lineTo(cx + Math.cos(a) * outer + nx, cy + Math.sin(a) * outer + ny);
    c.lineTo(cx + Math.cos(a) * outer - nx, cy + Math.sin(a) * outer - ny);
    c.closePath();
    c.fill();
  }
  c.restore();
}

function drawLightPillar(
  c: CanvasRenderingContext2D,
  x: number,
  yBot: number,
  h: number,
  w: number,
  cOuter: string,
  cMid: string,
  cCore: string,
  alpha: number,
  t: number
): void {
  if (h <= 4 || w <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.globalCompositeOperation = 'lighter';
  const pulse = 0.9 + Math.sin(t * 36) * 0.1;
  const hw = w * 0.5 * pulse;

  c.globalAlpha = baseA * 0.22;
  c.fillStyle = cOuter;
  c.fillRect(x - hw * 1.45, yBot - h, hw * 2.9, h);

  c.globalAlpha = baseA * 0.48;
  c.fillStyle = cMid;
  c.fillRect(x - hw * 0.85, yBot - h, hw * 1.7, h);

  c.globalAlpha = baseA * 0.95;
  c.fillStyle = cCore;
  c.fillRect(x - hw * 0.24, yBot - h, hw * 0.48, h);
  c.restore();
}

function drawMagicSeal(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  syRatio: number,
  rot: number,
  col1: string,
  col2: string,
  spokes = 6,
  alpha = 1
): void {
  if (r <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(cx, cy);
  c.scale(1, syRatio);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';

  c.globalAlpha = baseA * 0.35;
  c.strokeStyle = col1;
  c.lineWidth = 10;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.stroke();

  c.globalAlpha = baseA;
  c.strokeStyle = col1;
  c.lineWidth = 3.8;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.stroke();

  c.strokeStyle = col2;
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  c.stroke();

  drawPolygon(c, 0, 0, r * 0.94, spokes, 0);
  c.stroke();
  drawPolygon(c, 0, 0, r * 0.94, spokes, Math.PI / spokes);
  c.stroke();

  c.beginPath();
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    c.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
    c.lineTo(Math.cos(a) * r * 1.06, Math.sin(a) * r * 1.06);
  }
  c.stroke();
  c.restore();
}

function drawDiamondCrystal(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  cDark: string,
  cMid: string,
  cLight: string,
  alpha = 1
): void {
  if (r <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalAlpha = clamp01(alpha);

  c.fillStyle = cDark;
  c.beginPath();
  c.moveTo(0, -r * 1.15);
  c.lineTo(r * 0.85, -r * 0.25);
  c.lineTo(0, r * 1.15);
  c.lineTo(-r * 0.85, -r * 0.25);
  c.closePath();
  c.fill();

  c.fillStyle = cMid;
  c.beginPath();
  c.moveTo(0, -r * 1.15);
  c.lineTo(r * 0.55, -r * 0.25);
  c.lineTo(0, r * 0.38);
  c.lineTo(-r * 0.55, -r * 0.25);
  c.closePath();
  c.fill();

  c.fillStyle = cLight;
  c.beginPath();
  c.moveTo(-r * 0.42, -r * 0.28);
  c.lineTo(0, -r * 0.96);
  c.lineTo(r * 0.14, -r * 0.24);
  c.closePath();
  c.fill();

  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(0, -r * 1.15);
  c.lineTo(r * 0.85, -r * 0.25);
  c.lineTo(0, r * 1.15);
  c.lineTo(-r * 0.85, -r * 0.25);
  c.closePath();
  c.stroke();
  c.restore();
}

function drawPyroSoccerBall(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  t: number,
  alpha = 1
): void {
  if (r <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);

  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = baseA * 0.32;
  c.fillStyle = '#f97316';
  c.beginPath();
  c.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  c.fill();

  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = baseA;
  c.fillStyle = '#991b1b';
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#f97316';
  c.beginPath();
  c.arc(-r * 0.12, -r * 0.12, r * 0.82, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#fef9c3';
  c.beginPath();
  c.arc(-r * 0.24, -r * 0.24, r * 0.42, 0, Math.PI * 2);
  c.fill();

  c.rotate(rot);
  c.fillStyle = '#450a0a';
  c.strokeStyle = '#fef08a';
  c.lineWidth = 2;
  drawPolygon(c, 0, 0, r * 0.38, 5, 0);
  c.fill();
  c.stroke();
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    c.moveTo(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38);
    c.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
  }
  c.stroke();
  c.restore();

  for (let k = 0; k < 5; k++) {
    const fa = rot + (k / 5) * Math.PI * 2;
    drawAnimeFlame(
      c,
      x + Math.cos(fa) * r * 0.72,
      y + Math.sin(fa) * r * 0.72,
      r * 0.85,
      fa + Math.PI * 0.5,
      t * 32 + k,
      '#dc2626',
      '#f97316',
      '#fef08a',
      alpha * 0.92
    );
  }
}

function drawSniperReticle(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  lockP: number,
  col: string,
  alpha = 1
): void {
  if (r <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(cx, cy);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = baseA;
  c.strokeStyle = col;
  c.lineWidth = 3;

  c.save();
  c.rotate(lockP * Math.PI);
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    c.moveTo(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65);
    c.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35);
  }
  c.stroke();
  c.restore();

  c.strokeStyle = '#ffffff';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

function drawDreepyMissile(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  sc: number,
  alpha = 1
): void {
  if (alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.scale(sc, sc);
  c.globalAlpha = clamp01(alpha);

  c.fillStyle = '#0f766e';
  c.strokeStyle = '#5eead4';
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(28, 0);
  c.lineTo(4, -18);
  c.lineTo(-10, -14);
  c.lineTo(-28, -5);
  c.lineTo(-18, 0);
  c.lineTo(-28, 5);
  c.lineTo(-10, 14);
  c.lineTo(4, 18);
  c.closePath();
  c.fill();
  c.stroke();

  // Crimson chest stripe + glowing yellow eyes
  c.fillStyle = '#f43f5e';
  c.beginPath();
  c.moveTo(12, 0);
  c.lineTo(-4, -7);
  c.lineTo(-8, 0);
  c.lineTo(-4, 7);
  c.closePath();
  c.fill();

  c.fillStyle = '#fef08a';
  c.beginPath();
  c.arc(10, -6, 2.8, 0, Math.PI * 2);
  c.arc(10, 6, 2.8, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function applySignatureQuake(
  arenaEl: HTMLElement,
  t: number,
  startT: number,
  endT: number,
  amp = 14
): void {
  if (t >= startT && t < endT) {
    const qt = (t - startT) / (endT - startT);
    const qAmp = amp * Math.pow(1 - qt, 1.35);
    arenaEl.style.transform = `translate(${(Math.sin(t * 210) * qAmp).toFixed(1)}px, ${(Math.cos(t * 245) * qAmp * 0.72).toFixed(1)}px)`;
  } else {
    arenaEl.style.transform = '';
  }
}

function applyMultiQuake(
  arenaEl: HTMLElement,
  t: number,
  pulses: ReadonlyArray<readonly [number, number, number]>
): void {
  let maxAmp = 0;
  for (let i = 0; i < pulses.length; i++) {
    const [startT, endT, amp] = pulses[i];
    if (t >= startT && t < endT) {
      const qt = (t - startT) / Math.max(0.001, endT - startT);
      const qAmp = amp * Math.pow(1 - qt, 1.25);
      if (qAmp > maxAmp) maxAmp = qAmp;
    }
  }
  if (maxAmp > 0.15) {
    arenaEl.style.transform = `translate(${(Math.sin(t * 285) * maxAmp).toFixed(1)}px, ${(Math.cos(t * 335) * maxAmp * 0.74).toFixed(1)}px)`;
  } else {
    arenaEl.style.transform = '';
  }
}

function drawAfterimageTrail(
  c: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  progress: number,
  alpha: number,
  count = 6,
  atkEl: HTMLElement | null = null
): void {
  if (alpha <= 0.01) return;
  const imgEl = atkEl?.querySelector('img') ?? null;
  const canDrawSprite = Boolean(
    imgEl && imgEl.complete && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0
  );
  const sprW = imgEl ? Math.max(82, Math.min(136, imgEl.clientWidth || 108)) : 98;
  const sprH = imgEl ? Math.max(82, Math.min(136, imgEl.clientHeight || 108)) : 98;
  const isFlipped = imgEl ? imgEl.classList.contains('flip') : false;

  c.save();
  for (let i = 0; i < count; i++) {
    const frac = i / Math.max(1, count - 1);
    if (progress < frac * 0.65) continue;
    const localFade = clamp01(1 - (progress - frac * 0.65) / 0.65);
    const ix = lerp(x1, x2, frac * 0.86);
    const iy = lerp(y1, y2, frac * 0.86) + Math.sin(i * 1.9) * 8;
    const isWhite = i % 2 === 0;
    const sc = 0.9 + frac * 0.16;

    c.save();
    c.globalAlpha = clamp01(alpha * localFade * (0.72 + frac * 0.25));
    c.translate(ix, iy);
    c.scale(sc, sc);
    if (canDrawSprite && imgEl) {
      try {
        c.filter = isWhite
          ? 'grayscale(1) contrast(3.2) brightness(4.5)'
          : 'grayscale(1) contrast(3.5) brightness(0.08)';
        if (isFlipped) c.scale(-1, 1);
        c.drawImage(imgEl, -sprW * 0.5, -sprH * 0.54, sprW, sprH);
        c.filter = 'none';
      } catch {
        c.filter = 'none';
        c.fillStyle = isWhite ? '#ffffff' : '#09090b';
        c.beginPath();
        c.ellipse(0, 0, 26, 34, 0, 0, Math.PI * 2);
        c.fill();
      }
    } else {
      c.fillStyle = isWhite ? '#ffffff' : '#09090b';
      c.strokeStyle = isWhite ? '#09090b' : '#ffffff';
      c.lineWidth = 2.5;
      c.beginPath();
      c.ellipse(0, 4, 24, 30, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}

interface ShardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  len: number;
  rot: number;
  vrot: number;
  seed: number;
}

const CHIGICHIGI_PHOTO_URL = '/assets/aistudio/IMG_1223_13f3b6fd.jpeg';
let chigichigiPhotoImg: HTMLImageElement | null = null;

function getChigichigiPhotoImg(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!chigichigiPhotoImg) {
    const img = new Image();
    img.src = CHIGICHIGI_PHOTO_URL;
    chigichigiPhotoImg = img;
  }
  return chigichigiPhotoImg;
}

if (typeof window !== 'undefined') {
  getChigichigiPhotoImg();
}

function drawRoundedPhotoCard(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  w: number,
  h: number,
  rot: number,
  alpha: number,
  borderColor = '#facc15'
): void {
  if (alpha <= 0.01) return;
  const r = Math.min(10, w * 0.16, h * 0.16);
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);
  c.globalAlpha = clamp01(alpha);

  c.beginPath();
  c.roundRect(-w / 2, -h / 2, w, h, r);
  c.save();
  c.clip();
  if (img && img.complete && img.naturalWidth > 0) {
    c.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, -w / 2, -h / 2, w, h);
  } else {
    c.fillStyle = '#f97316';
    c.fillRect(-w / 2, -h / 2, w, h);
  }
  c.restore();

  c.lineWidth = 5;
  c.strokeStyle = borderColor;
  c.globalAlpha = clamp01(alpha * 0.35);
  c.stroke();

  c.globalAlpha = clamp01(alpha);
  c.lineWidth = 2.4;
  c.strokeStyle = borderColor;
  c.stroke();
  c.restore();
}

function drawWhiteKunai(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  angle: number,
  waterAura = 0,
  alpha = 1
): void {
  if (alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha = clamp01(alpha);

  // Optional water aura wrapping the kunai blade
  if (waterAura > 0.02) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = clamp01(alpha * waterAura);

    const auraLen = len * (1.06 + waterAura * 0.24);
    const auraW = len * (0.22 + waterAura * 0.14);
    const wg = c.createLinearGradient(-auraLen * 0.2, 0, auraLen * 0.85, 0);
    wg.addColorStop(0, 'rgba(14, 165, 233, 0.25)');
    wg.addColorStop(0.55, 'rgba(56, 189, 248, 0.88)');
    wg.addColorStop(1, 'rgba(224, 242, 254, 0.96)');
    c.fillStyle = wg;
    c.beginPath();
    c.moveTo(-auraLen * 0.14, 0);
    c.quadraticCurveTo(auraLen * 0.22, -auraW, auraLen * 0.82, 0);
    c.quadraticCurveTo(auraLen * 0.22, auraW, -auraLen * 0.14, 0);
    c.closePath();
    c.fill();

    // Swirling water spiral ribbons around the kunai
    for (let s = 0; s < 2; s++) {
      c.strokeStyle = s === 0 ? '#e0f2fe' : '#38bdf8';
      c.lineWidth = 2.4;
      c.beginPath();
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        const px = lerp(-len * 0.12, len * 0.78, u);
        const py = Math.sin(u * Math.PI * 3 + waterAura * 10 + s * Math.PI) * (auraW * 0.72 * (1 - u * 0.45));
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.stroke();
    }
    c.restore();
  }

  // Pommel ring
  c.strokeStyle = '#e2e8f0';
  c.lineWidth = 2.6;
  c.beginPath();
  c.arc(-len * 0.34, 0, len * 0.085, 0, Math.PI * 2);
  c.stroke();

  // Handle grip
  c.strokeStyle = '#cbd5e1';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-len * 0.26, 0);
  c.lineTo(-len * 0.06, 0);
  c.stroke();

  // Sharp white diamond kunai blade
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(-len * 0.06, 0);
  c.lineTo(len * 0.16, -len * 0.14);
  c.lineTo(len * 0.74, 0);
  c.closePath();
  c.fill();

  // Lower facet (cool silver-white bevel)
  c.fillStyle = '#dbeafe';
  c.beginPath();
  c.moveTo(-len * 0.06, 0);
  c.lineTo(len * 0.74, 0);
  c.lineTo(len * 0.16, len * 0.14);
  c.closePath();
  c.fill();

  // Crisp metallic center ridge & edge highlight
  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-len * 0.06, 0);
  c.lineTo(len * 0.74, 0);
  c.stroke();

  c.restore();
}

function drawTanjiroWaterWheel(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rot: number,
  alpha: number
): void {
  if (radius <= 4 || alpha <= 0.01) return;
  c.save();
  c.translate(cx, cy);
  c.globalAlpha = clamp01(alpha);

  // Outer aqua sphere glow
  c.save();
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius * 1.18);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  g.addColorStop(0.35, 'rgba(56, 189, 248, 0.85)');
  g.addColorStop(0.75, 'rgba(2, 132, 199, 0.65)');
  g.addColorStop(1, 'rgba(14, 165, 233, 0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, radius * 1.18, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Spinning circular Water Breathing wave crests (4 curved blades)
  c.rotate(rot);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i * Math.PI) / 2);

    // Deep cerulean outer wave arc
    c.fillStyle = '#0284c7';
    c.beginPath();
    c.arc(0, 0, radius, -0.35, Math.PI * 0.52);
    c.quadraticCurveTo(radius * 0.45, radius * 0.75, radius * 0.34, radius * 0.18);
    c.arc(0, 0, radius * 0.42, Math.PI * 0.35, -0.25, true);
    c.closePath();
    c.fill();

    // Bright cyan inner wave swell
    c.fillStyle = '#38bdf8';
    c.beginPath();
    c.arc(0, 0, radius * 0.88, -0.24, Math.PI * 0.46);
    c.arc(0, 0, radius * 0.52, Math.PI * 0.38, -0.18, true);
    c.closePath();
    c.fill();

    // Foam-white stylized crest rim
    c.strokeStyle = '#ffffff';
    c.lineWidth = Math.max(2.6, radius * 0.085);
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, 0, radius * 0.92, -0.3, Math.PI * 0.42);
    c.stroke();

    c.restore();
  }

  // Inner spinning white ring + spray droplets
  c.strokeStyle = 'rgba(224, 242, 254, 0.95)';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, 0, radius * 0.38, 0, Math.PI * 2);
  c.stroke();

  for (let d = 0; d < 10; d++) {
    const da = (d / 10) * Math.PI * 2 + rot * 0.4;
    const dr = radius * (1.02 + (d % 3) * 0.11);
    c.fillStyle = d % 2 === 0 ? '#ffffff' : '#bae6fd';
    c.beginPath();
    c.arc(Math.cos(da) * dr, Math.sin(da) * dr, 2.5 + (d % 2) * 1.4, 0, Math.PI * 2);
    c.fill();
  }

  c.restore();
}

function drawSteamClouds(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  spread: number,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  c.save();
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + hash(i * 3.1) * 0.4;
    const dist = (14 + hash(i * 7.3) * spread) * easeOutCubic(progress);
    const px = cx + Math.cos(ang) * dist;
    const py = cy + Math.sin(ang) * dist * 0.65 - progress * (18 + hash(i * 5.9) * 24);
    const r = (22 + hash(i * 4.7) * 26) * (0.65 + progress * 0.75);
    const g = c.createRadialGradient(px, py, r * 0.1, px, py, r);
    g.addColorStop(0, `rgba(248, 250, 252, ${0.84 * alpha})`);
    g.addColorStop(0.55, `rgba(226, 232, 240, ${0.5 * alpha})`);
    g.addColorStop(1, 'rgba(203, 213, 225, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(px, py, r, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

export const CANVAS_DASH_CONTACT_MOVES = new Set<string>([
  '은혜갚기',
  '아이언헤드',
  '아이언테일',
  '사념의박치기',
  '누르기',
  '메가혼',
  '드레인펀치',
  '무릎차기',
  '바디프레스',
  '냉동펀치',
  '아이스해머',
  '플레어드라이브',
  '블레이즈킥',
  '브레이브버드',
  '볼트태클',
  '와일드볼트',
  '크로스썬더',
  '아쿠아제트',
  '폭포오르기',
  '아쿠아브레이크',
  '수류연타',
  '마하펀치',
  '불릿펀치',
  '신속',
  '전광석화',
  '속이다',
  '독찌르기',
  '인파이트',
  '치근거리기',
  '성스러운검',
  '거수참',
  '거수탄',
  '깜짝베기',
  '리프블레이드',
  '탁쳐서떨구기',
  '기습',
  '섀도클로',
  '깨물어부수기',
  '드래곤크루',
  '역린',
  '파워휩',
  'DD래리어트',
  '액셀록',
  'V제너레이트',
  '플라즈마피스트',
  '섀도스틸',
  '코멧펀치',
  '제비반환',
  '묵사발',
  '액셀브레이크',
  '이라이트닝',
]);

function drawMotionStreak(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ang: number,
  tailLen: number,
  colOuter: string,
  colCore: string,
  alpha: number
): void {
  if (alpha <= 0.02 || tailLen <= 4) return;
  c.save();
  c.translate(cx, cy);
  c.rotate(ang);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);

  const grad = c.createLinearGradient(14, 0, -tailLen, 0);
  grad.addColorStop(0, colCore);
  grad.addColorStop(0.35, colOuter);
  grad.addColorStop(1, 'rgba(255,255,255,0)');

  c.fillStyle = grad;
  c.beginPath();
  c.moveTo(16, 0);
  c.lineTo(-tailLen, -22);
  c.lineTo(-tailLen * 0.68, -6);
  c.lineTo(-tailLen * 1.15, 0);
  c.lineTo(-tailLen * 0.68, 6);
  c.lineTo(-tailLen, 22);
  c.closePath();
  c.fill();

  c.strokeStyle = colCore;
  c.lineWidth = 2.6;
  for (const sy of [-14, 0, 14]) {
    c.beginPath();
    c.moveTo(8 - Math.abs(sy) * 0.5, sy);
    c.lineTo(-tailLen * (sy === 0 ? 1.05 : 0.78), sy * 1.15);
    c.stroke();
  }
  c.restore();
}

function applyContactDash(
  atkEl: HTMLElement | null | undefined,
  a: Point,
  d: Point,
  t: number,
  options?: {
    windupEnd?: number;
    impactT?: number;
    returnEnd?: number;
    arcLift?: number;
    reachRatio?: number;
    slamScale?: number;
    windupScale?: number;
    tiltDeg?: number;
  }
): number {
  const windupEnd = options?.windupEnd ?? 0.18;
  const impactT = options?.impactT ?? 0.42;
  const returnEnd = options?.returnEnd ?? 0.78;
  const arcLift = options?.arcLift ?? 18;
  const reachRatio = options?.reachRatio ?? 0.78;
  const slamScale = options?.slamScale ?? 1.09;
  const windupScale = options?.windupScale ?? 0.94;
  const tiltDeg = options?.tiltDeg ?? 0;

  const ang = Math.atan2(d.y - a.y, d.x - a.x);
  const dx = (d.x - a.x) * reachRatio;
  const dy = (d.y - a.y) * reachRatio;
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  const dirSign = d.x >= a.x ? 1 : -1;

  if (t < windupEnd) {
    const wp = easeOutCubic(clamp01(t / Math.max(0.01, windupEnd)));
    if (atkEl) {
      const wx = -ux * 16 * wp;
      const wy = -uy * 10 * wp;
      const sc = lerp(1, windupScale, wp);
      const rot = -tiltDeg * 0.45 * wp * dirSign;
      atkEl.style.transform = `translate(${wx.toFixed(1)}px, ${wy.toFixed(1)}px) scale(${sc.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
    }
    return 0;
  }
  if (t < impactT) {
    const dp = easeOutExpo(clamp01((t - windupEnd) / Math.max(0.01, impactT - windupEnd)));
    if (atkEl) {
      const px = lerp(-ux * 16, dx, dp);
      const py = lerp(-uy * 10, dy, dp) - Math.sin(dp * Math.PI) * arcLift;
      const sc = lerp(windupScale, slamScale, dp);
      const rot = tiltDeg * dp * dirSign;
      atkEl.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) scale(${sc.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
    }
    return dp;
  }
  if (t < impactT + 0.09) {
    const ht = clamp01((t - impactT) / 0.09);
    if (atkEl) {
      const rx = dx - ux * 12 * Math.sin(ht * Math.PI);
      const ry = dy - uy * 8 * Math.sin(ht * Math.PI);
      const sc = lerp(slamScale, 1.02, ht);
      const rot = tiltDeg * (1 - ht * 0.4) * dirSign;
      atkEl.style.transform = `translate(${rx.toFixed(1)}px, ${ry.toFixed(1)}px) scale(${sc.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
    }
    return 1;
  }
  if (t < returnEnd) {
    const rp = easeOutCubic(clamp01((t - (impactT + 0.09)) / Math.max(0.01, returnEnd - (impactT + 0.09))));
    if (atkEl) {
      const px = dx * (1 - rp);
      const py = dy * (1 - rp);
      const sc = lerp(1.02, 1, rp);
      const rot = tiltDeg * 0.6 * (1 - rp) * dirSign;
      atkEl.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) scale(${sc.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
    }
    return 1;
  }
  if (atkEl) atkEl.style.transform = '';
  return 1;
}

export function runMoveFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  mv: Move,
  a: Point,
  d: Point,
  atk: Pokemon,
  onHit?: () => void,
  atkEl?: HTMLElement | null,
  ruinousComplete = false,
  defEl?: HTMLElement | null
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    const targetW = Math.max(1, Math.round(W * dpr));
    const targetH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const outC = cv.getContext('2d');
    if (!outC) {
      if (onHit) onHit();
      res();
      return;
    }
    activeFxCount++;

    const n = mv.name;
    const dragonGalaxyBg =
      n === '화룡점정'
        ? (arenaEl.querySelector('.weather-galaxy-backdrop') as HTMLElement | null)
        : null;
    const sacredSkyBg =
      n === '성스러운불꽃'
        ? (arenaEl.querySelector('.sacred-sky-backdrop') as HTMLElement | null)
        : null;
    const stormSeaBg =
      n === '에어로블라스트'
        ? (arenaEl.querySelector('.storm-sea-backdrop') as HTMLElement | null)
        : null;
    const psystrikeVoidBg =
      n === '사이코브레이크'
        ? (arenaEl.querySelector('.psystrike-void-backdrop') as HTMLElement | null)
        : null;
    const spacialPurpleBg =
      n === '공간절단'
        ? (arenaEl.querySelector('.spacial-purple-backdrop') as HTMLElement | null)
        : null;
    const roarBlueBg =
      n === '시간의포효'
        ? (arenaEl.querySelector('.roar-blue-backdrop') as HTMLElement | null)
        : null;
    const dynamaxPurpleBg =
      n === '다이맥스포' || n === '무한다이빔'
        ? (arenaEl.querySelector('.dynamax-purple-backdrop') as HTMLElement | null)
        : null;
    const ang = Math.atan2(d.y - a.y, d.x - a.x);
    const dist = Math.hypot(d.x - a.x, d.y - a.y);
    const tc = TC[mv.type] || '#ffffff';

    const useRuinousTint = ruinousComplete && n !== '카타스트로피' && n !== '에어로블라스트';
    cv.style.filter = useRuinousTint ? 'url(#ruinous-fx-matrix)' : '';
    const c = outC;

    const isMultiFast =
      n === '물수리검' ||
      n === '기어소서' ||
      n === '수류연타' ||
      n === '드래곤애로우' ||
      n === '치기치기';
    const isSigSingle = [
      '볼트태클',
      '크로스썬더',
      '크로스플레임',
      '공간절단',
      '시간의포효',
      '지오컨트롤',
      '데스윙',
      '사우전드애로우',
      '코어퍼니셔',
      '파워휩',
      '거수참',
      '거수탄',
      '근원의파동',
      '단애의칼',
      '화룡점정',
      '미스트볼',
      '라스트퍼지',
      '카타스트로피',
      '사이코브레이크',
      '기어체인지',
      '드래곤에너지',
      '썬더프리즌',
      '마그마스톰',
      '초승달의기도',
      '얼어붙은 세계',
      '콜드플레어',
      '프리즈볼트',
      '암흑강타',
      '묵사발',
      'V제너레이트',
      '심판의뭉치',
      '다크홀',
      '시드플레어',
      '플라즈마피스트',
      '섀도스틸',
      '코멧펀치',
      '화염볼',
      '테크노버스터',
      '다이아스톰',
      '신비의칼',
      '성스러운검',
      '파멸의소원',
      '사이코부스트',
      '드럼어택',
      '노려맞히기',
      'DD래리어트',
      '고스트다이브',
      '에어로블라스트',
      '성스러운불꽃',
      '다이맥스포',
      '무한다이빔',
      '액셀브레이크',
      '이라이트닝',
    ].includes(n);
    const isBerserk = Boolean(atk.berserkZygarde);
    const isBerserkPerfect = Boolean(atk.berserkPerfect);
    const isCrownedHero =
      Boolean(atk.heroTransformed) && (n === '거수참' || n === '거수탄');
    const isPrimalSig =
      n === '단애의칼' ||
      n === '근원의파동' ||
      n === '화룡점정' ||
      n === 'V제너레이트' ||
      n === '심판의뭉치' ||
      n === '파멸의소원' ||
      n === '사이코부스트';
    const isSigStatus =
      n === '지오컨트롤' ||
      n === '초승달의기도' ||
      n === '기어체인지' ||
      n === '다크홀';
    const isAnySignatureMove =
      isSigSingle ||
      isMultiFast ||
      isSigStatus ||
      n === '성스러운검';
    const isTargetStatus =
      mv.cat === '변화' &&
      Boolean(mv.inf || mv.cf || mv.seed || mv.dn || mv.sr || mv.taunt);
    const isSelfStatus = mv.cat === '변화' && !isTargetStatus;
    const isAshGreninja = Boolean(atk.ash) || atk.id === 10117;
    const isBaseGreninja = atk.id === 658 && !atk.ash;
    const isGreninjaAerialAce =
      n === '제비반환' && (isAshGreninja || isBaseGreninja);
    const isPrimalKyogreMove =
      n === '근원의파동' && (Boolean(atk.primal) || atk.id === 10077);
    const isPrimalGroudonMove =
      n === '단애의칼' && (Boolean(atk.primal) || atk.id === 10078);
    const tot = isMultiFast
      ? n === '치기치기'
        ? 860
        : n === '물수리검' && atk.ash
          ? 560
          : n === '수류연타' || n === '드래곤애로우'
            ? 480
            : 440
      : n === '풀베기'
        ? isAshGreninja
          ? 1900
          : 2300
        : isGreninjaAerialAce
          ? isAshGreninja
            ? 2250
            : 3200
          : n === '심판의뭉치'
            ? 2350
            : n === '코어퍼니셔'
              ? 2000
              : n === '성스러운불꽃'
                ? 3550
                : n === '사이코브레이크'
                  ? 3450
                  : n === '에어로블라스트'
                    ? 2950
                : n === '무한다이빔'
                  ? 3450
                  : n === '다이맥스포'
                    ? 3050
                    : n === '성스러운검'
                      ? 2350
                      : n === '신비의칼'
                        ? 2250
                        : isPrimalGroudonMove
                          ? 2450
                          : n === '단애의칼'
                            ? 1950
                            : isPrimalKyogreMove
                              ? 2500
                              : isCrownedHero || isPrimalSig
                                ? 1780
                                : isSigSingle
                                  ? 1480
                                  : isSelfStatus
                                    ? 940
                                    : isTargetStatus
                                      ? 900
                                      : 920;
    const imp = isMultiFast
      ? n === '치기치기'
        ? 430
        : n === '물수리검' && atk.ash
          ? 280
          : n === '수류연타' || n === '드래곤애로우'
            ? 240
            : 210
      : n === '풀베기'
        ? isAshGreninja
          ? 1420
          : 1720
        : isGreninjaAerialAce
          ? isAshGreninja
            ? 1760
            : 2660
          : n === '코어퍼니셔'
            ? 1080
            : n === '성스러운불꽃'
              ? 2480
              : n === '사이코브레이크'
                ? 2440
                : n === '에어로블라스트'
                  ? 1420
                  : n === '무한다이빔'
                    ? 2020
                    : n === '다이맥스포'
                      ? 2120
                      : n === '성스러운검'
                        ? 1500
                        : n === '신비의칼'
                          ? 1120
                          : isPrimalGroudonMove
                            ? 1720
                            : n === '단애의칼'
                              ? 920
                              : isPrimalKyogreMove
                                ? 1050
                                : isCrownedHero || isPrimalSig
                                  ? n === '근원의파동' || n === '화룡점정'
                                    ? 820
                                    : 780
                                  : isSigStatus
                                    ? 1480
                                    : isSigSingle
                                      ? 720
                                      : isSelfStatus
                                        ? 940
                                        : isTargetStatus
                                          ? 480
                                          : 440;

    // Randomized left / center / right lanes for Ash-Greninja's 4 aerial Water Shuriken throws
    const ashShurikenLanes: number[] = [-1, 0, 1];
    for (let k = ashShurikenLanes.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [ashShurikenLanes[k], ashShurikenLanes[j]] = [ashShurikenLanes[j], ashShurikenLanes[k]];
    }
    ashShurikenLanes.push([-1, 0, 1][Math.floor(Math.random() * 3)]);

    // Directional anime debris/spark needles flying out from impact
    const shards: ShardParticle[] = [];
    const shardCount = isCrownedHero || isPrimalSig ? 56 : isSigSingle ? 40 : 24;
    for (let i = 0; i < shardCount; i++) {
      const pa = (i / shardCount) * Math.PI * 2 + (hash(i * 3.7) - 0.5) * 0.35;
      const sp = (isSigSingle ? 4.4 : 3.2) + hash(i * 9.1) * (isSigSingle ? 13.5 : 9.5);
      shards.push({
        x: d.x + (hash(i * 2.1) - 0.5) * 24,
        y: d.y + (hash(i * 5.3) - 0.5) * 24,
        vx: Math.cos(pa) * sp,
        vy: Math.sin(pa) * sp - 2.4,
        g: 0.22,
        len: (isSigSingle ? 14 : 8) + hash(i * 11.7) * (isSigSingle ? 28 : 18),
        rot: pa,
        vrot: (hash(i * 13.3) - 0.5) * 0.25,
        seed: hash(i * 17.9),
      });
    }

    let hit = 0;
    let lastNow = performance.now();
    let el = 0;

    const frame = (now: number) => {
      const spd = getBattleSpeed();
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * spd;
      const t = Math.min(1, el / tot);
      if (!hit && el >= imp) {
        hit = 1;
        if (onHit) onHit();
      }

      if (isAnySignatureMove) {
        if (t < 0.96) {
          arenaEl.classList.add('sig-move-hud-hide');
        } else {
          arenaEl.classList.remove('sig-move-hud-hide');
        }
      }

      outC.setTransform(dpr, 0, 0, dpr, 0, 0);
      outC.clearRect(0, 0, W, H);

      // Helper to render directional spark streaks on impact (batched into 2 paths, zero save/restore per particle)
      const emitSparkNeedles = (it: number, c1: string, c2: string, scale = 1) => {
        const lenScale = (1 - it * 0.45) * scale;
        const halfW = 2.5 * scale;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp01(1 - it);
        for (const p of shards) {
          p.x += p.vx * scale * spd;
          p.y += p.vy * scale * spd;
          p.vy += p.g * spd;
        }
        for (let pass = 0; pass < 2; pass++) {
          const wantFirst = pass === 0;
          c.fillStyle = wantFirst ? c1 : c2;
          c.beginPath();
          for (const p of shards) {
            if ((p.seed > 0.45) !== wantFirst) continue;
            const mag = Math.hypot(p.vx, p.vy) || 1;
            const ux = p.vx / mag;
            const uy = p.vy / mag;
            const nx = -uy * halfW;
            const ny = ux * halfW;
            const L = p.len * lenScale;
            c.moveTo(p.x - ux * L, p.y - uy * L);
            c.lineTo(p.x + nx, p.y + ny);
            c.lineTo(p.x + ux * L * 0.65, p.y + uy * L * 0.65);
            c.lineTo(p.x - nx, p.y - ny);
            c.closePath();
          }
          c.fill();
        }
        c.restore();
      };

      // ======================================================================
      // 0. SIGNATURE MOVES — CINEMATIC MAIN-SERIES CHOREOGRAPHY (10x SAKUGA)
      // ======================================================================
      if (n === '치기치기') {
        const photoImg = getChigichigiPhotoImg();
        applySignatureQuake(arenaEl, t, 0.42, 0.94, 18);
        c.fillStyle = `rgba(24, 12, 4, ${Math.sin(t * Math.PI) * 0.56})`;
        c.fillRect(0, 0, W, H);
        drawRadialFocusLines(
          c,
          d.x,
          d.y,
          W,
          H,
          t,
          '#f97316',
          '#facc15',
          36,
          Math.sin(t * Math.PI) * 0.65
        );

        const photoAspect =
          photoImg && photoImg.complete && photoImg.naturalWidth > 0 && photoImg.naturalHeight > 0
            ? photoImg.naturalWidth / photoImg.naturalHeight
            : 3701 / 1963;

        // Stream of 28 rapidly launched uncropped photos flying from attacker to target
        for (let i = 0; i < 28; i++) {
          const delay = (i / 28) * 0.44;
          const lt = (t - delay) / 0.34;
          if (lt <= 0 || lt >= 1) continue;
          const p = easeOutCubic(lt);
          const spreadY = (hash(i * 11.3) - 0.5) * 115;
          const spreadX = (hash(i * 17.7) - 0.5) * 70;
          const arcLift = Math.sin(p * Math.PI) * (54 + (hash(i * 7.1) - 0.5) * 86);
          const px = lerp(a.x + spreadX * 0.35, d.x + spreadX * 0.65, p);
          const py = lerp(a.y + spreadY * 0.3, d.y + spreadY * 0.55, p) - arcLift;
          const baseH = 38 + hash(i * 5.9) * 28;
          const baseW = baseH * photoAspect;
          const spin = (hash(i * 3.1) - 0.5) * 0.9 + (i % 2 === 0 ? 1 : -1) * lt * 4.2;
          const bColor = i % 3 === 0 ? '#facc15' : i % 3 === 1 ? '#fb923c' : '#ffffff';
          drawRoundedPhotoCard(
            c,
            photoImg,
            px,
            py,
            baseW * (0.75 + p * 0.45),
            baseH * (0.75 + p * 0.45),
            spin,
            Math.sin(lt * Math.PI) * 1.15,
            bColor
          );
        }

        // Impact flash & 32 photo clones exploding radially across the arena
        if (t >= 0.4) {
          const it = clamp01((t - 0.4) / 0.6);
          if (it < 0.18) {
            c.fillStyle = `rgba(254, 240, 138, ${0.38 * (1 - it / 0.18)})`;
            c.fillRect(0, 0, W, H);
          }
          drawAnimeBurst(c, d.x, d.y, 195 * Math.sin(it * Math.PI), '#f97316', '#fef08a', 15, 20);
          drawShockArcs(
            c,
            d.x,
            d.y,
            26 + it * 170,
            20 + it * 124,
            it * 3,
            '#facc15',
            9 * (1 - it),
            1 - it,
            6,
            4
          );
          emitSparkNeedles(it, '#fef08a', '#f97316', 1.45);

          for (let k = 0; k < 32; k++) {
            const pa = (k / 32) * Math.PI * 2 + (hash(k * 13.7) - 0.5) * 0.4;
            const speed = 75 + hash(k * 19.1) * 185;
            const bx = d.x + Math.cos(pa) * speed * easeOutCubic(it);
            const by = d.y + Math.sin(pa) * speed * easeOutCubic(it) + it * it * 64;
            const cardH = 34 + hash(k * 23.3) * 30;
            const cardW = cardH * photoAspect;
            const rot = (hash(k * 29.9) - 0.5) * 1.2 + it * (k % 2 === 0 ? 5.5 : -5.5);
            const bCol = k % 2 === 0 ? '#facc15' : '#f97316';
            drawRoundedPhotoCard(
              c,
              photoImg,
              bx,
              by,
              cardW,
              cardH,
              rot,
              clamp01((1 - it) * 1.35),
              bCol
            );
          }
        }
      } else if (n === 'V제너레이트') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 22);
        c.fillStyle = `rgba(38, 6, 2, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if ((t > 0.2 && t < 0.28) || (t > 0.46 && t < 0.58)) {
          c.fillStyle = t > 0.46 ? 'rgba(254, 240, 138, 0.46)' : 'rgba(254, 215, 170, 0.28)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f97316', '#fde047', 34, Math.sin(t * Math.PI) * 0.78);

        // Phase 1: Blazing Golden-Crimson V-Crest crown halo igniting on Victini
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.34);
          drawMagicSeal(c, a.x, a.y + 10, 94 * cp, 0.48, t * 5, '#f97316', '#fef08a', 6, Math.sin(cp * Math.PI));
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = clamp01(Math.sin((t / 0.44) * Math.PI));
          c.strokeStyle = '#fde047';
          c.lineWidth = 14 * cp;
          c.lineCap = 'round';
          c.lineJoin = 'round';
          c.beginPath();
          c.moveTo(a.x - 56 * cp, a.y - 84 * cp);
          c.lineTo(a.x, a.y - 16 * cp);
          c.lineTo(a.x + 56 * cp, a.y - 84 * cp);
          c.stroke();
          c.strokeStyle = '#ffffff';
          c.lineWidth = 5 * cp;
          c.stroke();
          c.restore();
          drawAnimeBurst(c, a.x, a.y - 24, 155 * cp, '#f97316', '#fef08a', Math.floor(t * 24), 18);
        }

        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.16,
          impactT: 0.45,
          returnEnd: 0.84,
          arcLift: 26,
          slamScale: 1.15,
          tiltDeg: 15,
        });
        // Phase 2: Supersonic flaming V-spear meteor body dash
        if (t >= 0.16 && t <= 0.56) {
          const p = easeOutExpo(clamp01((t - 0.16) / 0.29));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 26;
          const dashAlpha = t > 0.46 ? clamp01(1 - (t - 0.46) / 0.1) : 1;
          drawMotionStreak(c, cx, cy, ang, 86, '#dc2626', '#fef08a', 0.95 * dashAlpha);
          drawShockArcs(c, cx, cy, 56, 132, ang, '#fde047', 12 * dashAlpha, 0.95 * dashAlpha, 5, 2);
          for (let k = -2; k <= 2; k++) {
            drawAnimeFlame(c, cx - Math.cos(ang) * 18, cy + k * 14, 54, ang + Math.PI * 0.5 + k * 0.18, t * 32 + k, '#dc2626', '#f97316', '#ffffff', 0.96 * dashAlpha);
          }
        }

        // Phase 3: Colossal V-Magma Supernova + sky-splitting V brand across defender!
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 44, H * 0.95 * Math.sin(it * Math.PI), 150 * (1 - it * 0.3), '#dc2626', '#f97316', '#fef9c3', Math.sin(it * Math.PI) * 0.9, t);
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = clamp01(1 - it);
          c.strokeStyle = '#f97316';
          c.lineWidth = 28 * (1 - it * 0.4);
          c.lineCap = 'round';
          c.lineJoin = 'round';
          const vS = 148 * easeOutExpo(Math.min(1, it * 2.2));
          c.beginPath();
          c.moveTo(d.x - vS, d.y - vS * 0.95);
          c.lineTo(d.x, d.y + vS * 0.25);
          c.lineTo(d.x + vS, d.y - vS * 0.95);
          c.stroke();
          c.strokeStyle = '#ffffff';
          c.lineWidth = 10 * (1 - it * 0.5);
          c.stroke();
          c.restore();

          for (let k = -4; k <= 4; k++) {
            drawAnimeFlame(c, d.x + k * 28, d.y + 42, (98 - Math.abs(k) * 10) * Math.sin(it * Math.PI), k * 0.22, t * 30 + k, '#dc2626', '#f97316', '#ffffff', 1 - it * 0.2);
          }
          drawAnimeBurst(c, d.x, d.y, 410 * Math.sin(it * Math.PI), '#f97316', '#ffffff', 22, 26);
          drawShockArcs(c, d.x, d.y + 20, 44 + it * 290, 22 + it * 120, 0, '#fde047', 14 * (1 - it), 1 - it, 7, 3);
          drawShockArcs(c, d.x, d.y + 20, 30 + it * 220, 16 + it * 90, 0.22, '#ef4444', 10 * (1 - it), 1 - it, 6, 7);
          emitSparkNeedles(it, '#fef08a', '#ea580c', 2.2);
        }
      } else if (n === '심판의뭉치') {
        const jType = atk.plateType || mv.type || '노말';
        const jTheme = TERA_THEME[jType] || TERA_THEME['노말'];
        const jBase = TC[jType] || '#fde047';
        const isPlateActive = jType !== '노말';
        const jCol1 = isPlateActive ? jTheme.primary : '#fde047';
        const jCol2 = isPlateActive ? jTheme.secondary : '#f59e0b';
        const jColCore = isPlateActive ? jBase : '#e879f9';

        applySignatureQuake(arenaEl, t, 0.33, 0.72, 24);
        const bgFade = t < 0.75 ? Math.sin((t / 0.75) * Math.PI) : clamp01((1 - t) / 0.25) * 0.28;
        c.fillStyle = isPlateActive
          ? `${jTheme.darkBg}${Math.round(bgFade * 215).toString(16).padStart(2, '0')}`
          : `rgba(12, 8, 28, ${bgFade * 0.88})`;
        c.fillRect(0, 0, W, H);
        if ((t > 0.21 && t < 0.26) || (t > 0.34 && t < 0.43)) {
          c.fillStyle = t > 0.34 ? 'rgba(255, 255, 255, 0.42)' : 'rgba(224, 242, 254, 0.24)';
          c.fillRect(0, 0, W, H);
        }
        if (t < 0.74) {
          drawRadialFocusLines(c, d.x, d.y, W, H, t, jCol1, '#ffffff', 36, Math.sin((t / 0.74) * Math.PI) * 0.72);
        }

        const plateCols = isPlateActive
          ? [jCol1, jCol2, jColCore, '#ffffff', jCol1, jCol2, jColCore, '#ffffff', jCol1, jCol2, jColCore, '#ffffff']
          : ['#ef4444', '#38bdf8', '#facc15', '#4ade80', '#e879f9', '#f97316', '#a78bfa', '#2dd4bf', '#f472b6', '#818cf8', '#fbbf24', '#ffffff'];

        // Phase 1: Arceus's 12-spoke Creation Wheel & 12 glowing Judgment Orbs rising skyward
        const sealAlpha = t < 0.68 ? Math.sin(clamp01(t / 0.68) * Math.PI) : 0;
        if (sealAlpha > 0.01) {
          drawMagicSeal(c, a.x, a.y - 36, 118 * easeOutCubic(Math.min(1, t * 3.2)), 0.88, t * 3.1, jCol1, '#ffffff', 12, sealAlpha * 0.95);
        }
        if (t < 0.42) {
          const rp = easeOutCubic(t / 0.29);
          for (let k = 0; k < 12; k++) {
            const ka = (k / 12) * Math.PI * 2 + t * 6.4;
            const ox = a.x + Math.cos(ka) * 108 * rp;
            const oy = a.y - 36 + Math.sin(ka) * 76 * rp - rp * 54;
            drawSphereOrb(c, ox, oy, 13, plateCols[k], plateCols[k], '#ffffff', clamp01(1 - Math.max(0, t - 0.27) / 0.15));
          }
        }

        // Phase 2: 12 Judgment Meteors arcing from heaven onto defender!
        if (t >= 0.13 && t < 0.56) {
          for (let k = 0; k < 12; k++) {
            const mt = clamp01((t - 0.13 - k * 0.016) / 0.21);
            if (mt <= 0.01 || mt >= 1) continue;
            const sx = lerp(a.x - 40, d.x + 120, k / 11);
            const sy = 16 + (k % 3) * 20;
            const tx = d.x + Math.sin(k * 2.7) * 58;
            const ty = d.y + Math.cos(k * 1.9) * 26;
            const px = lerp(sx, tx, easeOutExpo(mt));
            const py = lerp(sy, ty, easeOutExpo(mt));
            drawAnimeRibbon(c, sx, sy, px, py, 1, 14, 8, t * 32 + k, 22, plateCols[k], '#ffffff', 0.95);
            drawSphereOrb(c, px, py, 16, plateCols[k], plateCols[k], '#ffffff', 0.98);
          }
        }

        // Phase 3: Divine Light Pillar + Celestial Judgment Supernova
        if (t >= 0.33 && t <= 0.74) {
          const it = clamp01((t - 0.33) / 0.41);
          drawLightPillar(c, d.x, d.y + 44, H, 185 * (1 - it * 0.35), jCol2, jCol1, '#ffffff', Math.sin(it * Math.PI), t);
          drawMagicSeal(c, d.x, d.y + 24, 52 + it * 210, 0.42, -t * 3.8, jCol1, jColCore, 8, clamp01(1 - it));
          drawAnimeBurst(c, d.x, d.y, 440 * Math.sin(it * Math.PI), jCol1, '#ffffff', 18, 28);
          drawShockArcs(c, d.x, d.y + 20, 48 + it * 310, 24 + it * 135, 0, '#ffffff', 16 * (1 - it), 1 - it, 7, 2);
          drawShockArcs(c, d.x, d.y, 34 + it * 240, 34 + it * 240, it * 2, jCol2, 11 * (1 - it), 1 - it, 6, 6);
          emitSparkNeedles(it, '#ffffff', jCol1, 2.35);
        }

        // Phase 4: Lingering Plate-colored Starlight Afterimages fading out gently
        if (t >= 0.62) {
          const stP = clamp01((t - 0.62) / 0.38);
          const fadeEnv = stP < 0.18 ? stP / 0.18 : Math.pow(clamp01((1 - stP) / 0.82), 1.2);
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (let s = 0; s < 24; s++) {
            const angS = (s / 24) * Math.PI * 2 + hash(s * 5.7) * 0.45;
            const baseDist = 18 + hash(s * 9.3) * 116;
            const driftY = -stP * (18 + hash(s * 3.1) * 32);
            const driftR = baseDist + stP * (12 + hash(s * 7.9) * 20);
            const sx = d.x + Math.cos(angS) * driftR;
            const sy = d.y - 6 + Math.sin(angS) * driftR * 0.68 + driftY;
            const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(t * 24 + s * 1.9));
            const starSize = (7 + (s % 4) * 4.5) * (0.65 + 0.35 * twinkle) * (1 - stP * 0.35);
            const starAlpha = fadeEnv * twinkle * 0.92;
            const starCol = s % 3 === 0 ? jCol1 : s % 3 === 1 ? jCol2 : jColCore;
            drawGlintStar(c, sx, sy, starSize, t * 4 + s * 0.7, starCol, '#ffffff', starAlpha);
          }
          // Subtle lingering luminous dust motes
          for (let m = 0; m < 18; m++) {
            const ma = (m / 18) * Math.PI * 2 + 0.25 + hash(m * 4.1) * 0.5;
            const mr = 24 + hash(m * 8.3) * 135 + stP * 24;
            const mx = d.x + Math.cos(ma) * mr;
            const my = d.y + Math.sin(ma) * mr * 0.72 - stP * 28;
            const maAlpha = fadeEnv * (0.4 + 0.5 * Math.sin(t * 18 + m));
            if (maAlpha <= 0.02) continue;
            c.globalAlpha = clamp01(maAlpha);
            c.fillStyle = m % 2 === 0 ? jCol1 : '#ffffff';
            c.beginPath();
            c.arc(mx, my, 2.2 + (m % 3) * 1.1, 0, Math.PI * 2);
            c.fill();
          }
          c.restore();
        }
      } else if (n === '다크홀') {
        const alpha = Math.sin(t * Math.PI);
        c.fillStyle = `rgba(4, 2, 14, ${alpha * 0.88})`;
        c.fillRect(0, 0, W, H);
        c.save();

        // Phase 1 & 2: Abyssal Event-Horizon Vortex swallowing target from beneath
        const r = easeOutExpo(Math.min(1, t * 1.8)) * 124;
        const g = c.createRadialGradient(d.x, d.y + 20, 8, d.x, d.y + 20, r);
        g.addColorStop(0, 'rgba(0, 0, 0, 0.98)');
        g.addColorStop(0.55, 'rgba(67, 20, 120, 0.85)');
        g.addColorStop(0.84, 'rgba(225, 29, 72, 0.52)');
        g.addColorStop(1, 'transparent');
        c.globalAlpha = clamp01(alpha * 1.15);
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(d.x, d.y + 22, r, r * 0.56, 0, 0, Math.PI * 2);
        c.fill();

        // 8 Shadow tendrils whipping from abyssal vortex & closing over defender
        c.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 8; k++) {
          const ka = (k / 8) * Math.PI * 2 + t * 7;
          const ox = d.x + Math.cos(ka) * (r * 0.92);
          const oy = d.y + 22 + Math.sin(ka) * (r * 0.48);
          drawAnimeRibbon(c, ox, oy, d.x, d.y - 26, Math.sin(t * Math.PI), 24, 10, t * 18 + k, 14, '#7e22ce', '#f43f5e', alpha * 0.92);
        }
        drawMagicSeal(c, d.x, d.y + 22, r * 0.92, 0.46, -t * 5, '#a855f7', '#fb7185', 8, alpha * 0.9);
        drawShockArcs(c, d.x, d.y + 18, r * (1.2 - t * 0.55), r * 0.65 * (1.2 - t * 0.55), t * 8, '#c084fc', 7, alpha, 5, 3);

        // Sleep mist & nightmare embers drifting out
        for (let m = 0; m < 10; m++) {
          const ma = (m / 10) * Math.PI * 2 + t * 4;
          const mr = 24 + t * 95;
          drawSphereOrb(c, d.x + Math.cos(ma) * mr, d.y + 16 - t * 65 + Math.sin(ma) * 18, 8 * alpha, '#581c87', '#c084fc', '#fecdd3', alpha * 0.88);
        }
        c.restore();
      } else if (n === '시드플레어') {
        applySignatureQuake(arenaEl, t, 0.45, 0.92, 19);
        c.fillStyle = `rgba(4, 24, 18, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.45 && t < 0.58) {
          c.fillStyle = `rgba(236, 253, 245, ${(1 - Math.abs(t - 0.515) / 0.065) * 0.58})`;
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#34d399', '#f472b6', 32, Math.sin(t * Math.PI) * 0.72);

        // Phase 1: Swirling Gracidea flower petals & mint light converging into a luminous seed
        if (t < 0.48) {
          const cp = easeOutCubic(t / 0.42);
          for (let k = 0; k < 14; k++) {
            const ka = (k / 14) * Math.PI * 2 + t * 10;
            const kr = 125 * (1 - cp * 0.78);
            drawOrganicBlade(c, a.x + Math.cos(ka) * kr, a.y + Math.sin(ka) * kr * 0.75, 28, 11, ka + Math.PI * 0.5, k % 2 ? '#f472b6' : '#34d399', '#ffffff', 0.95);
          }
          drawSphereOrb(c, a.x, a.y, 34 * cp, '#059669', '#6ee7b7', '#ffffff', 0.96);
        }

        // Phase 2: Radiant emerald seed shooting cleanly & swelling
        if (t >= 0.22 && t <= 0.54) {
          const p = easeOutExpo(clamp01((t - 0.22) / 0.26));
          const sx = lerp(a.x, d.x, p);
          const sy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, sx, sy, 1, 24, 10, t * 28, 34, '#10b981', '#ecfdf5', 0.96);
          drawSphereOrb(c, sx, sy, 28 + p * 18, '#10b981', '#f472b6', '#ffffff', 0.98);
        }

        // Phase 3: Blinding Seed Flare Mint-Rose Supernova & Gracidea Petal Storm
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.85 * Math.sin(it * Math.PI), 165 * (1 - it * 0.3), '#10b981', '#6ee7b7', '#ffffff', Math.sin(it * Math.PI) * 0.85, t);
          drawAnimeBurst(c, d.x, d.y, 420 * Math.sin(it * Math.PI), '#34d399', '#ffffff', 17, 26);
          drawShockArcs(c, d.x, d.y, 44 + it * 290, 44 + it * 290, it * 1.8, '#f472b6', 14 * (1 - it), 1 - it, 7, 3);
          drawShockArcs(c, d.x, d.y + 20, 32 + it * 235, 18 + it * 110, 0, '#6ee7b7', 11 * (1 - it), 1 - it, 6, 8);
          for (let k = 0; k < 16; k++) {
            const pa = (k / 16) * Math.PI * 2 + it * 2.2;
            const pr = 36 + it * 220;
            drawOrganicBlade(c, d.x + Math.cos(pa) * pr, d.y + Math.sin(pa) * pr * 0.78, 36 * (1 - it * 0.3), 13, pa, k % 2 ? '#f472b6' : '#34d399', '#ffffff', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#34d399', 2.05);
        }
      } else if (n === '플라즈마피스트') {
        applySignatureQuake(arenaEl, t, 0.42, 0.92, 20);
        c.fillStyle = `rgba(4, 12, 32, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.56) {
          c.fillStyle = 'rgba(224, 242, 254, 0.44)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#facc15', 34, Math.sin(t * Math.PI) * 0.82);

        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.12,
          impactT: 0.42,
          returnEnd: 0.82,
          arcLift: 20,
          slamScale: 1.12,
          tiltDeg: 10,
        });
        // Phase 1 & 2: Supersonic lightning zigzag fist blitz to target
        const fl = Math.floor(t * 28);
        if (t < 0.54) {
          const p = easeOutExpo(clamp01(t / 0.42));
          const mid1 = { x: lerp(a.x, d.x, 0.38) - 42, y: lerp(a.y, d.y, 0.38) - 64 };
          const mid2 = { x: lerp(a.x, d.x, 0.72) + 46, y: lerp(a.y, d.y, 0.72) + 42 };
          const curP =
            p < 0.34
              ? { x: lerp(a.x, mid1.x, p / 0.34), y: lerp(a.y, mid1.y, p / 0.34) }
              : p < 0.68
                ? { x: lerp(mid1.x, mid2.x, (p - 0.34) / 0.34), y: lerp(mid1.y, mid2.y, (p - 0.34) / 0.34) }
                : { x: lerp(mid2.x, d.x, (p - 0.68) / 0.32), y: lerp(mid2.y, d.y, (p - 0.68) / 0.32) };
          drawMotionStreak(c, curP.x, curP.y, ang, 72, '#38bdf8', '#facc15', 0.92);
          drawAnimeFist(c, curP.x, curP.y, 68, ang, '#0284c7', '#38bdf8', '#fef08a', 0.95);
          drawAnimeBolt(c, curP.x - Math.cos(ang) * 58, curP.y - Math.sin(ang) * 58, curP.x, curP.y, 24, 7, '#ffffff', '#facc15', 6, fl, 2);
          drawAnimeBurst(c, curP.x, curP.y, 125, '#facc15', '#ffffff', fl, 14);
        }

        // Phase 3: Twin crossed giant plasma-fist smash + high-voltage electric dome
        if (t >= 0.42) {
          const it = (t - 0.42) / 0.58;
          drawNeedleCut(c, d.x - 195, d.y - 135, d.x + 195, d.y + 135, Math.min(1, it * 2.2), '#38bdf8', 42, '#ffffff');
          drawNeedleCut(c, d.x + 195, d.y - 135, d.x - 195, d.y + 135, Math.min(1, it * 2.2), '#facc15', 38, '#ffffff');
          drawAnimeBolt(c, d.x, 8, d.x, d.y + 24, 64, 12, '#ffffff', '#38bdf8', 9, fl * 2, 4);
          drawAnimeBurst(c, d.x, d.y, 370 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 16, 24);
          drawAnimeBurst(c, d.x, d.y, 260 * Math.sin(it * Math.PI), '#facc15', '#ffffff', 11, 18);
          drawShockArcs(c, d.x, d.y, 40 + it * 255, 28 + it * 170, 0.2, '#facc15', 14 * (1 - it), 1 - it, 7, 4);
          emitSparkNeedles(it, '#fef08a', '#38bdf8', 2.05);
        }
      } else if (n === '섀도스틸') {
        applySignatureQuake(arenaEl, t, 0.45, 0.9, 17);
        c.fillStyle = `rgba(10, 4, 24, ${Math.sin(t * Math.PI) * 0.85})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.54) {
          c.fillStyle = 'rgba(167, 243, 208, 0.34)';
          c.fillRect(0, 0, W, H);
        }

        if (atkEl) {
          const sDx = (d.x - a.x) * 0.74;
          const sDy = (d.y - a.y) * 0.74;
          if (t < 0.16) {
            const sink = easeOutCubic(t / 0.16);
            atkEl.style.opacity = String(clamp01(1 - sink * 0.92));
            atkEl.style.transform = `translateY(${(24 * sink).toFixed(1)}px) scale(${(1 - 0.16 * sink).toFixed(3)})`;
          } else if (t < 0.40) {
            atkEl.style.opacity = '0.08';
            atkEl.style.transform = `translate(${sDx.toFixed(1)}px, ${(sDy + 24).toFixed(1)}px) scale(0.84)`;
          } else if (t < 0.66) {
            const pop = easeOutExpo(clamp01((t - 0.40) / 0.12));
            atkEl.style.opacity = String(clamp01(0.2 + pop * 0.8));
            atkEl.style.transform = `translate(${sDx.toFixed(1)}px, ${(sDy + 20 * (1 - pop) - 18 * Math.sin(pop * Math.PI)).toFixed(1)}px) scale(${lerp(0.88, 1.1, pop).toFixed(3)})`;
          } else if (t < 0.88) {
            const ret = easeOutCubic(clamp01((t - 0.66) / 0.22));
            atkEl.style.opacity = '1';
            atkEl.style.transform = `translate(${(sDx * (1 - ret)).toFixed(1)}px, ${(sDy * (1 - ret)).toFixed(1)}px) scale(${lerp(1.06, 1, ret).toFixed(3)})`;
          } else {
            atkEl.style.opacity = '';
            atkEl.style.transform = '';
          }
        }

        // Phase 1 & 2: Shadow-sink stealth pool gliding silently from attacker to target's feet
        const glideP = easeOutExpo(clamp01(t / 0.44));
        const sx = lerp(a.x, d.x, glideP);
        const sy = lerp(a.y + 34, d.y + 32, glideP);
        if (t < 0.68) {
          const poolA = t > 0.5 ? clamp01(1 - (t - 0.5) / 0.18) : 1;
          c.save();
          c.globalAlpha = poolA;
          c.fillStyle = '#09090b';
          c.strokeStyle = '#34d399';
          c.lineWidth = 3.5;
          c.beginPath();
          c.ellipse(sx, sy, 58, 22, 0, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.restore();
        }

        // Phase 3: Ambush spectral emerald-violet uppercut + stolen golden stat orbs pulled to user!
        if (t >= 0.42) {
          const it = (t - 0.42) / 0.58;
          drawAnimeSlashArc(c, d.x, d.y, 210, -1.9, 2.6, 48, Math.min(1, it * 2.2), '#34d399', '#ffffff', 0.46);
          drawNeedleCut(c, d.x - 44, d.y + 92, d.x + 68, d.y - 165, Math.min(1, it * 2.2), '#a855f7', 42, '#6ee7b7');
          drawAnimeBurst(c, d.x, d.y, 320 * Math.sin(it * Math.PI), '#9333ea', '#6ee7b7', 19, 22);
          drawShockArcs(c, d.x, d.y + 18, 34 + it * 215, 18 + it * 96, 0, '#34d399', 11 * (1 - it), 1 - it, 6, 4);
          // Stolen buff orbs streaking from target back to Marshadow
          for (let k = 0; k < 6; k++) {
            const ot = easeOutCubic(clamp01((it - k * 0.05) * 1.45));
            if (ot > 0 && ot < 1) {
              const ox = lerp(d.x, a.x, ot) + Math.sin(ot * Math.PI) * (k % 2 ? -42 : 42);
              const oy = lerp(d.y, a.y, ot) - Math.sin(ot * Math.PI) * 58;
              drawSphereOrb(c, ox, oy, 10, '#f59e0b', '#fde047', '#ffffff', Math.sin(ot * Math.PI));
            }
          }
          emitSparkNeedles(it, '#6ee7b7', '#a855f7', 1.85);
        }
      } else if (n === '고스트다이브') {
        applySignatureQuake(arenaEl, t, 0.44, 0.9, 17);
        c.fillStyle = `rgba(14, 4, 30, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.54) {
          c.fillStyle = 'rgba(192, 132, 252, 0.36)';
          c.fillRect(0, 0, W, H);
        }

        if (atkEl) {
          if (t < 0.18) {
            const sink = easeOutCubic(t / 0.18);
            atkEl.style.opacity = String(clamp01(1 - sink * 0.92));
            atkEl.style.transform = `translateY(${(26 * sink).toFixed(1)}px) scale(${(1 - 0.18 * sink).toFixed(3)})`;
          } else if (t < 0.42) {
            atkEl.style.opacity = '0.08';
            atkEl.style.transform = 'translateY(26px) scale(0.82)';
          } else if (t < 0.88) {
            const emerge = easeOutCubic(clamp01((t - 0.42) / 0.2));
            atkEl.style.opacity = String(emerge);
            atkEl.style.transform = `translateY(${(14 * (1 - emerge)).toFixed(1)}px) scale(${(0.88 + 0.12 * emerge).toFixed(3)})`;
          } else {
            atkEl.style.opacity = '';
            atkEl.style.transform = '';
          }
        }

        // Phase 1: Abyssal shadow portal beneath attacker + phantom glide under the arena
        const glideP = easeOutExpo(clamp01(t / 0.44));
        const sx = lerp(a.x, d.x, glideP);
        const sy = lerp(a.y + 34, d.y + 30, glideP);
        if (t < 0.66) {
          const poolA = t > 0.48 ? clamp01(1 - (t - 0.48) / 0.18) : 1;
          c.save();
          c.globalAlpha = poolA;
          c.fillStyle = '#090414';
          c.strokeStyle = '#a855f7';
          c.lineWidth = 3.5;
          c.beginPath();
          c.ellipse(a.x, a.y + 34, 64 * (1 - glideP * 0.3), 22 * (1 - glideP * 0.3), 0, 0, Math.PI * 2);
          c.fill();
          c.stroke();

          c.fillStyle = '#090414';
          c.strokeStyle = '#c084fc';
          c.lineWidth = 3.2;
          c.beginPath();
          c.ellipse(sx, sy, 52 + glideP * 24, 18 + glideP * 8, 0, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          drawAnimeRibbon(c, a.x, a.y + 32, sx, sy, 1, 16, 8, t * 24, 26, '#5b21b6', '#c084fc', poolA * 0.88);
          c.restore();
        }

        // Phase 2: Dimensional shadow ambush strike from beneath defender
        if (t >= 0.42) {
          const it = clamp01((t - 0.42) / 0.58);
          const fade = 1 - Math.pow(it, 1.8);
          drawShockArcs(c, d.x, d.y + 24, 38 + it * 210, 16 + it * 78, 0, '#a855f7', 11 * fade, fade, 6, 4);
          drawAnimeSlashArc(c, d.x, d.y, 205, -2.15, 2.5, 42, Math.min(1, it * 2.2), '#7c3aed', '#f3e8ff', 0.45);
          drawAnimeSlashArc(c, d.x, d.y, 190, 0.7, 2.4, 38, Math.min(1, it * 2.0), '#c084fc', '#ffffff', 0.44);
          drawNeedleCut(c, d.x - 110, d.y + 84, d.x + 125, d.y - 125, Math.min(1, it * 2.2), '#a855f7', 38, '#f3e8ff');
          drawAnimeBurst(c, d.x, d.y, 325 * Math.sin(it * Math.PI), '#7c3aed', '#e9d5ff', 17, 22);
          for (let f = 0; f < 6; f++) {
            const fa = (f / 6) * Math.PI * 2 + it * 3.2;
            const fr = 32 + it * 115;
            drawAnimeFlame(c, d.x + Math.cos(fa) * fr, d.y + Math.sin(fa) * fr * 0.65, 34 * fade, fa * 0.2, t * 26 + f, '#4c1d95', '#a855f7', '#f3e8ff', fade * 0.9);
          }
          emitSparkNeedles(it, '#e9d5ff', '#9333ea', 1.85);
        }
      } else if (n === '코멧펀치') {
        applySignatureQuake(arenaEl, t, 0.44, 0.92, 20);
        c.fillStyle = `rgba(6, 12, 32, ${Math.sin(t * Math.PI) * 0.82})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.55) {
          c.fillStyle = 'rgba(224, 242, 254, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#cbd5e1', 30, Math.sin(t * Math.PI) * 0.76);

        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.14,
          impactT: 0.45,
          returnEnd: 0.82,
          arcLift: 34,
          slamScale: 1.14,
          tiltDeg: 14,
        });
        // Phase 1 & 2: Starlight cobalt comet punch streaking along meteor arc with Mach cones
        if (t < 0.52) {
          const p = easeOutExpo(clamp01(t / 0.45));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y - 16, d.y, p) - Math.sin(p * Math.PI) * 34;
          const fadeD = t > 0.44 ? clamp01(1 - (t - 0.44) / 0.08) : 1;
          drawMotionStreak(c, cx, cy, ang, 78, '#0284c7', '#e0f2fe', 0.94 * fadeD);
          drawAnimeFist(c, cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14, 72, ang, '#334155', '#38bdf8', '#ffffff', 0.96 * fadeD);
          for (let mc = 0; mc < 3; mc++) {
            drawShockArcs(c, cx - Math.cos(ang) * mc * 24, cy - Math.sin(ang) * mc * 24, 48 - mc * 8, 108 - mc * 18, ang, mc % 2 ? '#e0f2fe' : '#38bdf8', 11 * fadeD, 0.92 * fadeD, 5, mc + 1);
          }
          drawGlintStar(c, cx, cy, 68 * fadeD, t * 12, '#38bdf8', '#ffffff', 0.92 * fadeD);
        }

        // Phase 3: Titanium comet supernova & flying star shards
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawAnimeBurst(c, d.x, d.y, 350 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 19, 24);
          drawGlintStar(c, d.x, d.y, 175 * Math.sin(it * Math.PI), it * 4, '#e0f2fe', '#ffffff', 1 - it);
          drawShockArcs(c, d.x, d.y, 40 + it * 260, 40 + it * 260, it * 1.8, '#93c5fd', 13 * (1 - it), 1 - it, 6, 4);
          for (let k = 0; k < 12; k++) {
            const sa = (k / 12) * Math.PI * 2 + 0.2;
            const sr = 28 + it * 195;
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * sr * 0.78, 34 * (1 - it * 0.35), 14 * (1 - it * 0.35), sa, '#475569', '#94a3b8', '#e0f2fe', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 1.95);
        }
      } else if (n === '화염볼') {
        applySignatureQuake(arenaEl, t, 0.46, 0.94, 21);
        c.fillStyle = `rgba(34, 6, 4, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.47 && t < 0.57) {
          c.fillStyle = 'rgba(254, 215, 170, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f97316', '#fde047', 30, Math.sin(t * Math.PI) * 0.74);

        // Phase 1: Juggling magma soccer ball igniting above Cinderace + fiery kick flash
        if (t < 0.26) {
          const jp = easeOutCubic(t / 0.22);
          const bx = a.x + 14;
          const by = a.y - 24 - Math.sin(jp * Math.PI) * 48;
          drawPyroSoccerBall(c, bx, by, 30 * (0.6 + jp * 0.4), t * 22, t, 0.98);
          if (t > 0.16) {
            drawAnimeSlashArc(c, a.x + 16, a.y - 24, 92, -0.8, 2.2, 22, (t - 0.16) / 0.1, '#f97316', '#fef08a', 0.45);
          }
        }

        // Phase 2: Curved blazing Pyro Ball volley streaking cleanly across arena
        if (t >= 0.2 && t <= 0.52) {
          const p = easeOutExpo(clamp01((t - 0.2) / 0.28));
          const bx = lerp(a.x + 14, d.x, p);
          const by = lerp(a.y - 42, d.y, p) - Math.sin(p * Math.PI) * 58;
          drawAnimeRibbon(c, a.x + 14, a.y - 42, bx, by, 1, 30, 12, t * 32, 46, '#dc2626', '#fef08a', 0.98);
          drawPyroSoccerBall(c, bx, by, 38, t * 36, t, 1);
          drawShockArcs(c, bx, by, 44, 98, ang, '#fde047', 9, 0.9, 4, 2);
        }

        // Phase 3: Goal-Explosion Crimson-Gold Inferno Blast!
        if (t >= 0.45) {
          const it = (t - 0.45) / 0.55;
          for (let k = -4; k <= 4; k++) {
            drawAnimeFlame(c, d.x + k * 26, d.y + 42, (94 - Math.abs(k) * 9) * Math.sin(it * Math.PI), k * 0.2, t * 30 + k, '#dc2626', '#f97316', '#ffffff', 1 - it * 0.2);
          }
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#f97316', '#ffffff', 20, 26);
          drawShockArcs(c, d.x, d.y + 20, 40 + it * 275, 20 + it * 115, 0, '#fde047', 14 * (1 - it), 1 - it, 7, 3);
          emitSparkNeedles(it, '#fef08a', '#dc2626', 2.05);
        }
      } else if (n === '기어체인지') {
        const alpha = Math.sin(t * Math.PI);
        c.fillStyle = `rgba(8, 14, 28, ${alpha * 0.72})`;
        c.fillRect(0, 0, W, H);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp01(alpha);
        drawMagicSeal(c, a.x, a.y + 22, 118 * easeOutCubic(Math.min(1, t * 2.2)), 0.45, t * 4, '#38bdf8', '#fde047', 6, alpha * 0.9);
        drawGearWheel(c, a.x - 48, a.y + 12, 48, 10, -t * 24, 'rgba(148,163,184,0.48)', '#e2e8f0', alpha);
        drawGearWheel(c, a.x + 48, a.y - 16, 52, 10, t * 24, 'rgba(250,204,21,0.48)', '#fde047', alpha);
        drawGearWheel(c, a.x, a.y - 54, 34, 8, -t * 32, 'rgba(56,189,248,0.45)', '#7dd3fc', alpha);
        drawAnimeRibbon(c, a.x, a.y + 42, a.x, a.y - 125, 1, 56, 12, -t * 28, 22, '#38bdf8', '#fde047', alpha);
        if (t > 0.45) {
          drawAnimeBurst(c, a.x, a.y - 12, 195 * Math.sin(((t - 0.45) / 0.55) * Math.PI), '#fde047', '#ffffff', 14, 18, alpha);
        }
        drawShockArcs(c, a.x, a.y + 24, 36 + t * 130, 14 + t * 48, 0, '#38bdf8', 7, alpha, 5, 2);
        c.restore();
      } else if (n === '드래곤애로우') {
        c.fillStyle = `rgba(6, 16, 34, ${Math.sin(t * Math.PI) * 0.72})`;
        c.fillRect(0, 0, W, H);
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#2dd4bf', '#6366f1', 26, Math.sin(t * Math.PI) * 0.65);

        // Fast 2-hit twin supersonic Dreepy missiles weaving in a double helix!
        if (t < 0.58) {
          const p = easeOutExpo(clamp01(t / 0.52));
          for (const side of [-1, 1]) {
            const wave = Math.sin(p * Math.PI * 2.5) * 44 * side;
            const mx = lerp(a.x, d.x, p) - Math.sin(ang) * wave;
            const my = lerp(a.y - 16, d.y, p) + Math.cos(ang) * wave;
            drawAnimeRibbon(c, a.x, a.y - 16, mx, my, 1, 16 * side, 10, t * 32 + side, 26, side > 0 ? '#2dd4bf' : '#818cf8', '#fef08a', 0.96);
            const tanAng = ang + Math.cos(p * Math.PI * 2.5) * 0.45 * side;
            drawDreepyMissile(c, mx, my, tanAng, 1.15, 0.98);
          }
        }
        if (t >= 0.46) {
          const it = (t - 0.46) / 0.54;
          drawAnimeSlashArc(c, d.x, d.y, 145, -0.5, 2.3, 28, Math.min(1, it * 2), '#2dd4bf', '#fef08a', 0.44);
          drawAnimeBurst(c, d.x, d.y, 245 * Math.sin(it * Math.PI), '#2dd4bf', '#ffffff', 13, 20);
          drawShockArcs(c, d.x, d.y, 28 + it * 185, 22 + it * 130, it * 2.2, '#6366f1', 10 * (1 - it), 1 - it, 5, 4);
          emitSparkNeedles(it, '#fef08a', '#2dd4bf', 1.7);
        }
      } else if (n === '테크노버스터') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 20);
        c.fillStyle = `rgba(6, 8, 26, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(224, 242, 254, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#e879f9', 32, Math.sin(t * Math.PI) * 0.78);

        // Phase 1: Genesect cyber hex-HUD target lock & prismatic cannon charge
        const hudA = Math.sin(Math.min(1, t / 0.65) * Math.PI);
        drawMagicSeal(c, d.x, d.y, lerp(135, 68, easeOutCubic(Math.min(1, t * 2))), 0.82, t * 4, '#22d3ee', '#f43f5e', 6, hudA * 0.9);
        drawSniperReticle(c, d.x, d.y, lerp(96, 46, easeOutCubic(Math.min(1, t * 2.4))), t * 1.5, '#38bdf8', hudA);
        if (t < 0.42) {
          const cp = easeOutCubic(t / 0.36);
          drawAnimeBurst(c, a.x + 18, a.y - 26, 130 * cp, '#e879f9', '#ffffff', 8, 16);
        }

        // Phase 2: Full-spectrum prismatic Techno Laser Beam
        if (t >= 0.18) {
          const bt = clamp01((t - 0.18) / 0.72);
          drawAnimeBeam(c, { x: a.x + 18, y: a.y - 24 }, d, bt, 72, '#0ea5e9', '#e879f9', '#ffffff');
          drawAnimeBeam(c, { x: a.x + 18, y: a.y - 24 }, d, bt, 36, '#facc15', '#34d399', '#ffffff');
          for (let k = 1; k <= 4; k++) {
            const rf = k / 4.5;
            drawMagicSeal(c, lerp(a.x, d.x, rf), lerp(a.y - 24, d.y, rf), 44, 0.55, t * 8 + k, k % 2 ? '#38bdf8' : '#e879f9', '#ffffff', 6, Math.sin(bt * Math.PI));
          }
        }

        // Phase 3: Prismatic cyber detonation + digital hex crystal shatter
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawAnimeBurst(c, d.x, d.y, 370 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 16, 24);
          drawShockArcs(c, d.x, d.y, 38 + it * 265, 28 + it * 175, it * 1.8, '#e879f9', 13 * (1 - it), 1 - it, 6, 4);
          for (let k = 0; k < 12; k++) {
            const sa = (k / 12) * Math.PI * 2;
            const sr = 28 + it * 185;
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * sr * 0.78, 34 * (1 - it * 0.3), 13 * (1 - it * 0.3), sa, k % 2 ? '#0284c7' : '#be185d', k % 2 ? '#38bdf8' : '#f472b6', '#ffffff', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 2.0);
        }
      } else if (n === '다이아스톰') {
        applySignatureQuake(arenaEl, t, 0.42, 0.94, 20);
        c.fillStyle = `rgba(34, 8, 28, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(253, 242, 248, 0.44)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f472b6', '#ffffff', 32, Math.sin(t * Math.PI) * 0.76);

        // Phase 1: Royal Rose-Diamond crest & sparkling aura around Diancie
        const sealA = Math.sin(Math.min(1, t / 0.82) * Math.PI);
        drawMagicSeal(c, a.x, a.y + 24, 106 * easeOutCubic(Math.min(1, t * 2.2)), 0.45, t * 3.5, '#f472b6', '#fde047', 6, sealA * 0.9);

        // Phase 2 & 3: Blinding Tornado Vortex of 28 Cut Diamonds storming across defender!
        for (let k = 0; k < 28; k++) {
          const dt = clamp01((t - k * 0.014) / 0.55);
          if (dt <= 0.01 || dt >= 1) continue;
          const swP = easeOutCubic(Math.min(1, dt * 1.4));
          const orbitR = lerp(52, 130, swP) * (1 - Math.max(0, dt - 0.65) * 1.8);
          const oa = (k / 28) * Math.PI * 4 + t * 13;
          const cx = lerp(a.x, d.x, Math.min(1, swP * 1.15)) + Math.cos(oa) * orbitR;
          const cy = lerp(a.y, d.y, Math.min(1, swP * 1.15)) + Math.sin(oa) * (orbitR * 0.58) - (k % 5) * 14;
          drawDiamondCrystal(
            c,
            cx,
            cy,
            18 + (k % 4) * 5,
            oa + t * 6,
            k % 3 === 0 ? '#be185d' : '#0284c7',
            k % 3 === 0 ? '#f472b6' : '#f9a8d4',
            '#ffffff',
            Math.sin(dt * Math.PI)
          );
        }

        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawAnimeBurst(c, d.x, d.y, 370 * Math.sin(it * Math.PI), '#f472b6', '#ffffff', 22, 24);
          drawGlintStar(c, d.x, d.y - 16, 165 * Math.sin(it * Math.PI), it * 3.5, '#f9a8d4', '#ffffff', 1 - it);
          drawShockArcs(c, d.x, d.y + 16, 40 + it * 265, 22 + it * 125, -0.2, '#fbcfe8', 13 * (1 - it), 1 - it, 6, 4);
          emitSparkNeedles(it, '#ffffff', '#f472b6', 2.0);
        }
      } else if (n === '신비의칼') {
        applySignatureQuake(arenaEl, t, 0.46, 0.94, 22);
        const env = Math.sin(t * Math.PI);
        c.fillStyle = `rgba(3, 14, 38, ${(env * 0.88).toFixed(3)})`;
        c.fillRect(0, 0, W, H);
        if ((t > 0.24 && t < 0.30) || (t > 0.49 && t < 0.58)) {
          c.fillStyle = t > 0.49 ? 'rgba(224, 242, 254, 0.52)' : 'rgba(56, 189, 248, 0.26)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#fde047', 42, env * 0.86);

        // Ambient twinkling sanctuary mist & sacred water droplets
        for (let m = 0; m < 16; m++) {
          const mt = (t * 1.4 + m * 0.13) % 1;
          const mx = lerp(a.x - 40, d.x + 80, hash(m * 7.3)) + Math.sin(mt * Math.PI * 2 + m) * 24;
          const my = H * 0.85 - mt * (H * 0.72);
          drawSphereOrb(
            c,
            mx,
            my,
            (3.2 + (m % 3) * 1.6) * Math.sin(mt * Math.PI),
            '#0284c7',
            m % 4 === 0 ? '#fde047' : '#7dd3fc',
            '#ffffff',
            env * 0.75
          );
        }

        // Phase 1 (t = 0..0.34): Sacred Azure-Gold Horn-Sword Unsheathing & Musketeer Seal
        if (t < 0.38) {
          const sp = easeOutCubic(clamp01(t / 0.26));
          const fade1 = t < 0.28 ? 1 : clamp01((0.38 - t) / 0.10);
          drawMagicSeal(
            c,
            a.x + 12,
            a.y - 10,
            135 * sp,
            0.55,
            t * 10,
            '#0284c7',
            '#fde047',
            8,
            fade1 * 0.92
          );
          // Radiant elongated horn-blade extending from Keldeo's brow
          drawFacetedShard(
            c,
            a.x + 28,
            a.y - 26,
            275 * sp,
            34 * sp,
            -0.34 + sp * 0.24,
            '#0284c7',
            '#38bdf8',
            '#fef9c3',
            fade1
          );
          drawAnimeSlashArc(
            c,
            a.x + 20,
            a.y - 16,
            145 * sp,
            -1.45,
            2.1,
            26,
            sp,
            '#fde047',
            '#ffffff',
            0.5,
            1 - fade1
          );
          drawGlintStar(
            c,
            a.x + 30,
            a.y - 34,
            72 * Math.sin(sp * Math.PI),
            t * 7,
            '#38bdf8',
            '#fef08a',
            fade1
          );
        }

        // Phase 2 (t = 0.16..0.66): Spirit Dash + 7 Hydro-Saber Cross Cleaves around target
        if (t >= 0.16 && t <= 0.70) {
          const dashP = easeOutExpo(clamp01((t - 0.16) / 0.20));
          if (t < 0.42) {
            drawAfterimageTrail(c, a.x, a.y, d.x - 42, d.y + 8, dashP, clamp01((0.42 - t) / 0.14), 7, atkEl);
          }

          const fade2 = t > 0.56 ? clamp01((0.70 - t) / 0.14) : 1;
          c.save();
          c.globalAlpha = fade2;
          const cleaves = [
            { start: 0.20, ang: -0.62, r: 235, arcSpan: 2.6, col: '#38bdf8', w: 52, xOff: -225, yOff: -155 },
            { start: 0.26, ang: 2.25, r: 220, arcSpan: 2.5, col: '#fde047', w: 46, xOff: 220, yOff: -145 },
            { start: 0.32, ang: 0.12, r: 250, arcSpan: 2.4, col: '#22d3ee', w: 54, xOff: -245, yOff: 18 },
            { start: 0.37, ang: -1.85, r: 215, arcSpan: 2.5, col: '#0ea5e9', w: 44, xOff: 185, yOff: 165 },
            { start: 0.42, ang: 0.92, r: 240, arcSpan: 2.65, col: '#fde047', w: 50, xOff: -145, yOff: 180 },
            { start: 0.46, ang: -2.4, r: 260, arcSpan: 2.35, col: '#7dd3fc', w: 58, xOff: 240, yOff: -24 },
          ];
          cleaves.forEach((cl, idx) => {
            if (t < cl.start) return;
            const lt = clamp01((t - cl.start) / 0.16);
            const tail = Math.max(0, (lt - 0.55) / 0.45);
            const ox = d.x + (idx % 2 === 0 ? -10 : 10);
            const oy = d.y + (idx % 3 === 0 ? -12 : 10);
            drawAnimeSlashArc(
              c,
              ox,
              oy,
              cl.r,
              cl.ang,
              cl.arcSpan,
              cl.w,
              easeOutExpo(lt),
              cl.col,
              '#ffffff',
              0.46,
              tail
            );
            drawNeedleCut(
              c,
              d.x + cl.xOff,
              d.y + cl.yOff,
              d.x - cl.xOff,
              d.y - cl.yOff,
              easeOutExpo(lt),
              cl.col,
              cl.w * 0.85,
              '#ffffff',
              tail
            );
          });
          c.restore();
        }

        // Phase 3 (t = 0.49..1.00): Monumental Secret Sword Light Cleave + Hydro Prism Surge
        if (t >= 0.49) {
          const it = clamp01((t - 0.49) / 0.51);
          const surgeEnv = Math.sin(it * Math.PI);

          // Twin Crossing Giant Sacred Blade Beams slicing through target
          drawAnimeBeam(
            c,
            { x: d.x - 300, y: d.y - 240 },
            { x: d.x + 300, y: d.y + 240 },
            it,
            34 * surgeEnv + 8,
            '#0284c7',
            '#38bdf8',
            '#ffffff'
          );
          drawAnimeBeam(
            c,
            { x: d.x + 300, y: d.y - 220 },
            { x: d.x - 300, y: d.y + 220 },
            it,
            28 * surgeEnv + 6,
            '#ca8a04',
            '#fde047',
            '#ffffff'
          );

          // Towering Azure-Gold Sacred Light Pillar
          drawLightPillar(
            c,
            d.x,
            d.y + 46,
            H * 0.96 * surgeEnv,
            165 * (1 - it * 0.25),
            '#0284c7',
            '#38bdf8',
            '#fef9c3',
            surgeEnv * 0.92,
            t
          );

          // Expanding Sacred Hydro Shock Rings & Prismatic StarBurst
          drawCircularAura(
            c,
            d.x,
            d.y,
            52 + it * 290,
            '#0284c7',
            '#38bdf8',
            '#fef9c3',
            (1 - it) * 0.88,
            12 * (1 - it * 0.4),
            10,
            t * 5
          );
          drawAnimeBurst(c, d.x, d.y, 410 * surgeEnv, '#38bdf8', '#ffffff', 23, 28);
          drawGlintStar(c, d.x, d.y - 12, 230 * surgeEnv, it * 2.8, '#fde047', '#ffffff', 1 - it * 0.8);
          drawShockArcs(c, d.x, d.y, 44 + it * 310, 44 + it * 220, it * 2.1, '#fde047', 16 * (1 - it), 1 - it, 8, 7);

          // Flying aqua-crystal blade shards
          for (let k = 0; k < 14; k++) {
            const ka = (k / 14) * Math.PI * 2 + 0.2;
            const kr = 36 + it * 280;
            drawFacetedShard(
              c,
              d.x + Math.cos(ka) * kr,
              d.y + Math.sin(ka) * kr * 0.72,
              64 * (1 - it * 0.35),
              18 * (1 - it * 0.35),
              ka,
              '#0284c7',
              k % 3 === 0 ? '#fde047' : '#38bdf8',
              '#ffffff',
              1 - it
            );
          }
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 2.45);
        }
      } else if (n === '파멸의소원') {
        applySignatureQuake(arenaEl, t, 0.44, 0.96, 25);
        c.fillStyle = `rgba(10, 8, 28, ${Math.sin(t * Math.PI) * 0.88})`;
        c.fillRect(0, 0, W, H);
        if ((t > 0.24 && t < 0.32) || (t > 0.45 && t < 0.6)) {
          c.fillStyle = t > 0.45 ? 'rgba(254, 249, 195, 0.56)' : 'rgba(224, 242, 254, 0.34)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#fde047', '#38bdf8', 38, Math.sin(t * Math.PI) * 0.82);

        // Phase 1: Jirachi's Golden Constellation Star-Seal Mandala opening high above target
        const sealY = 66;
        const sealA = Math.sin(Math.min(1, t / 0.88) * Math.PI);
        const sealR = 128 * easeOutCubic(Math.min(1, t * 2.4));
        drawMagicSeal(c, d.x, sealY, sealR, 0.38, t * 2.8, '#fde047', '#7dd3fc', 10, sealA * 0.96);
        drawGlintStar(c, d.x, sealY, 68 * sealA, t * 5, '#fde047', '#ffffff', sealA);

        // Converging shooting-star wishes into the sky mandala
        if (t < 0.48) {
          for (let k = 0; k < 10; k++) {
            const stP = easeOutCubic(clamp01((t - k * 0.02) / 0.38));
            const sx = d.x + Math.cos((k / 10) * Math.PI * 2) * 195;
            const sy = sealY - 40 + Math.sin((k / 10) * Math.PI * 2) * 70;
            const px = lerp(sx, d.x, stP);
            const py = lerp(sy, sealY, stP);
            drawGlintStar(c, px, py, 22 * (1 - stP * 0.3), t * 10 + k, '#fde047', '#ffffff', 1 - stP * 0.4);
          }
        }

        // Phase 2 & 3: Colossal Celestial Doom Desire Light Pillar crashing from heaven!
        if (t >= 0.36) {
          const dt = clamp01((t - 0.36) / 0.64);
          const drop = easeOutExpo(clamp01(dt / 0.18));
          const pillarH = (d.y + 42 - sealY) * drop;
          drawLightPillar(c, d.x, sealY + pillarH, pillarH + 24, 195 * Math.sin(dt * Math.PI), '#f59e0b', '#fde047', '#ffffff', Math.sin(dt * Math.PI), t);
          drawLightPillar(c, d.x, sealY + pillarH, pillarH + 24, 82 * Math.sin(dt * Math.PI), '#38bdf8', '#e0f2fe', '#ffffff', Math.sin(dt * Math.PI) * 0.9, t);
        }
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawMagicSeal(c, d.x, d.y + 24, 48 + it * 245, 0.42, -t * 3.5, '#fde047', '#38bdf8', 8, clamp01(1 - it));
          drawAnimeBurst(c, d.x, d.y, 460 * Math.sin(it * Math.PI), '#fde047', '#ffffff', 20, 28);
          drawShockArcs(c, d.x, d.y + 20, 48 + it * 325, 22 + it * 135, 0, '#ffffff', 16 * (1 - it), 1 - it, 7, 2);
          drawShockArcs(c, d.x, d.y, 34 + it * 255, 34 + it * 255, it * 1.8, '#38bdf8', 11 * (1 - it), 1 - it, 6, 6);
          emitSparkNeedles(it, '#ffffff', '#fde047', 2.45);
        }
      } else if (n === '사이코부스트') {
        applySignatureQuake(arenaEl, t, 0.44, 0.95, 22);
        c.fillStyle = `rgba(28, 4, 52, ${Math.sin(t * Math.PI) * 0.88})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.57) {
          c.fillStyle = 'rgba(245, 208, 254, 0.46)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#e879f9', '#22d3ee', 34, Math.sin(t * Math.PI) * 0.8);

        // Phase 1: Twin magenta & cyan DNA helix vortex condensing at Deoxys
        if (t < 0.46) {
          const cp = easeOutCubic(t / 0.4);
          drawAnimeRibbon(c, a.x, a.y + 50, a.x, a.y - 115, 1, 52, 12, t * 28, 24, '#e879f9', '#ffffff', 0.96);
          drawAnimeRibbon(c, a.x, a.y + 50, a.x, a.y - 115, -1, 52, 12, t * 28 + Math.PI, 24, '#22d3ee', '#ffffff', 0.96);
          drawAnimeBurst(c, a.x, a.y - 20, 145 * cp, '#d946ef', '#22d3ee', Math.floor(t * 24), 18);
        }

        // Phase 2: Colossal Cosmic DNA Hyperspace Beam
        if (t >= 0.16) {
          const bt = clamp01((t - 0.16) / 0.74);
          drawAnimeBeam(c, a, d, bt, 74, '#9333ea', '#e879f9', '#ffffff');
          drawAnimeRibbon(c, a.x, a.y, d.x, d.y, 1, 34, 14, t * 34, 24, '#22d3ee', '#ffffff', Math.sin(bt * Math.PI));
          drawAnimeRibbon(c, a.x, a.y, d.x, d.y, -1, 34, 14, t * 34 + Math.PI, 24, '#f472b6', '#fef08a', Math.sin(bt * Math.PI));
        }

        // Phase 3: Reality-Warping Supernova + 4 Warp Shock Rings + Floating Psychic Prisms
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawAnimeBurst(c, d.x, d.y, 410 * Math.sin(it * Math.PI), '#e879f9', '#ffffff', 24, 26);
          for (let k = 0; k < 4; k++) {
            drawShockArcs(c, d.x, d.y, 38 + it * (285 - k * 42), 26 + it * (190 - k * 28), it * (k % 2 ? 3.5 : -2.8), k % 2 ? '#22d3ee' : '#f472b6', 12 * (1 - it), 1 - it, 6, k + 2);
          }
          for (let k = 0; k < 12; k++) {
            const sa = (k / 12) * Math.PI * 2 + 0.15;
            const sr = 28 + it * 205;
            drawDiamondCrystal(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * sr * 0.78, 24 * (1 - it * 0.35), sa, '#7e22ce', '#e879f9', '#22d3ee', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#e879f9', 2.25);
        }
      } else if (n === '드럼어택') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 21);
        c.fillStyle = `rgba(6, 22, 10, ${Math.sin(t * Math.PI) * 0.82})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.55) {
          c.fillStyle = 'rgba(220, 252, 231, 0.38)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#22c55e', '#fde047', 30, Math.sin(t * Math.PI) * 0.72);

        // Phase 1: Rhythmic emerald-gold drumbeat sonic shock rings under Rillaboom
        for (let beat = 0; beat < 3; beat++) {
          const bt = clamp01((t - beat * 0.1) / 0.24);
          if (bt > 0 && bt < 1) {
            drawShockArcs(c, a.x, a.y + 32, 28 + bt * 135, 12 + bt * 52, 0, beat % 2 ? '#fde047' : '#22c55e', 9 * (1 - bt), 1 - bt, 6, beat + 1);
          }
        }

        // Phase 2: Subterranean surging emerald root waves racing along floor toward target
        if (t >= 0.16 && t < 0.72) {
          const p = easeOutExpo(clamp01((t - 0.16) / 0.32));
          for (let s = 0; s < 5; s++) {
            const frac = (s + 1) / 5;
            if (p >= frac * 0.75) {
              const rx = lerp(a.x, d.x, frac);
              const ry = lerp(a.y + 34, d.y + 32, frac);
              const grow = easeOutExpo(clamp01((p - frac * 0.75) / 0.25));
              drawFacetedShard(c, rx, ry, 76 * grow, 18, (s % 2 ? 0.18 : -0.18), '#14532d', '#22c55e', '#bbf7d0', clamp01(1 - Math.max(0, t - 0.56) / 0.16));
            }
          }
        }

        // Phase 3: Towering Jungle Root Eruption + Verdant Sonic Shockwave beneath defender!
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.85 * Math.sin(it * Math.PI), 155 * (1 - it * 0.35), '#15803d', '#4ade80', '#fef08a', Math.sin(it * Math.PI) * 0.82, t);
          for (let k = -3; k <= 3; k++) {
            const grow = easeOutExpo(clamp01((it - Math.abs(k) * 0.03) * 2.4));
            drawFacetedShard(c, d.x + k * 28, d.y + 44, (220 - Math.abs(k) * 24) * grow, 24, k * 0.16, '#14532d', '#22c55e', '#fde047', 1 - it);
            drawOrganicBlade(c, d.x + k * 34, d.y - 45 * grow, 44, 14, k * 0.3 - Math.PI * 0.5, '#4ade80', '#ffffff', 1 - it);
          }
          drawAnimeBurst(c, d.x, d.y + 8, 355 * Math.sin(it * Math.PI), '#22c55e', '#fef08a', 19, 24);
          drawShockArcs(c, d.x, d.y + 28, 38 + it * 265, 18 + it * 105, 0, '#4ade80', 13 * (1 - it), 1 - it, 6, 4);
          emitSparkNeedles(it, '#bbf7d0', '#22c55e', 1.95);
        }
      } else if (n === '노려맞히기') {
        applySignatureQuake(arenaEl, t, 0.44, 0.9, 18);
        c.fillStyle = `rgba(2, 12, 32, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.54) {
          c.fillStyle = 'rgba(224, 242, 254, 0.45)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#0ea5e9', '#fde047', 34, Math.sin(t * Math.PI) * 0.8);

        // Phase 1: Precision Sniper HUD Reticle locking tight onto target's weak point
        const lockP = easeOutExpo(clamp01(t / 0.42));
        const retA = t > 0.65 ? clamp01(1 - (t - 0.65) / 0.2) : Math.sin(Math.min(1, t / 0.65) * Math.PI);
        drawSniperReticle(c, d.x, d.y, lerp(128, 42, lockP), lockP * 1.4, t > 0.36 ? '#f43f5e' : '#38bdf8', retA);

        // Phase 2: Hypersonic Piercing Water-Needle Sniper Shot + Mach Shock Rings
        if (t >= 0.34 && t < 0.82) {
          const sp = easeOutExpo(clamp01((t - 0.34) / 0.16));
          drawNeedleCut(c, a.x + 20, a.y - 16, d.x + Math.cos(ang) * 90, d.y + Math.sin(ang) * 90, sp, '#0ea5e9', 26, '#ffffff');
          drawAnimeBeam(c, { x: a.x + 20, y: a.y - 16 }, d, clamp01((t - 0.34) / 0.42), 34, '#0284c7', '#38bdf8', '#ffffff');
          for (let m = 1; m <= 3; m++) {
            const mp = m / 3.8;
            drawShockArcs(c, lerp(a.x, d.x, mp), lerp(a.y - 16, d.y, mp), 18, 56, ang, '#bae6fd', 5, clamp01(1 - (t - 0.34) / 0.48), 4, m);
          }
        }

        // Phase 3: Critical Pinpoint Hydro Starburst Shatter
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawGlintStar(c, d.x, d.y, 195 * Math.sin(it * Math.PI), it * 2, '#38bdf8', '#ffffff', 1 - it);
          drawAnimeBurst(c, d.x, d.y, 340 * Math.sin(it * Math.PI), '#0ea5e9', '#ffffff', 16, 22);
          drawShockArcs(c, d.x, d.y, 34 + it * 245, 34 + it * 245, it * 1.8, '#e0f2fe', 12 * (1 - it), 1 - it, 6, 4);
          emitSparkNeedles(it, '#ffffff', '#0ea5e9', 2.05);
        }
      } else if (n === '에어로블라스트') {
        applySignatureQuake(arenaEl, t, 0.30, 0.86, 23);

        // Hide HP & Type HUDs, platforms, and any active stage/synergy background immediately so pre- & post-synergy look identical
        if (t >= 0.01 && t < 0.97) {
          arenaEl.classList.add('aeroblast-focus');
        } else {
          arenaEl.classList.remove('aeroblast-focus');
        }

        // Stormy Raging Ocean backdrop (폭풍우치는 바닷가) covering the whole stage regardless of active synergy
        if (stormSeaBg) {
          const bgOp =
            t < 0.10
              ? easeOutCubic(t / 0.10)
              : t <= 0.90
                ? 1
                : clamp01((1 - t) / 0.10);
          stormSeaBg.style.opacity = bgOp.toFixed(3);
        }

        const stormTintAlpha =
          t < 0.10
            ? Math.sin((t / 0.10) * Math.PI * 0.5) * 0.24
            : t <= 0.90
              ? 0.28
              : 0.28 * clamp01((1 - t) / 0.10);
        c.fillStyle = `rgba(2, 12, 28, ${stormTintAlpha})`;
        c.fillRect(0, 0, W, H);

        // Raging Stormy Beach: Thunderheads, Sky Lightning, Distant Sea Cliffs, Crashing Waves, Wet Sandy Shore & Surging Foam
        if (t >= 0.01) {
          const seaAlpha =
            t < 0.10
              ? easeOutCubic(t / 0.10)
              : t <= 0.90
                ? 1
                : clamp01((1 - t) / 0.10);
          c.save();

          // Billowing dark storm thunderclouds across the sky
          for (let cl = 0; cl < 9; cl++) {
            const cx = ((cl / 8) * W * 1.15 - W * 0.08) + Math.sin(t * 4 + cl) * 14;
            const cy = 22 + (cl % 3) * 18;
            const crx = 84 + (cl % 3) * 26;
            const cry = 34 + (cl % 2) * 14;
            const cg = c.createRadialGradient(cx, cy - 6, 8, cx, cy, crx);
            cg.addColorStop(0, `rgba(51, 65, 85, ${0.72 * seaAlpha})`);
            cg.addColorStop(0.6, `rgba(15, 23, 42, ${0.86 * seaAlpha})`);
            cg.addColorStop(1, 'transparent');
            c.fillStyle = cg;
            c.beginPath();
            c.ellipse(cx, cy, crx, cry, 0, 0, Math.PI * 2);
            c.fill();
          }

          // Distant jagged coastal sea-cliffs framing the stormy bay horizon
          c.fillStyle = `rgba(4, 15, 32, ${0.92 * seaAlpha})`;
          c.beginPath();
          c.moveTo(0, H * 0.56);
          c.lineTo(0, H * 0.38);
          c.lineTo(W * 0.07, H * 0.42);
          c.lineTo(W * 0.14, H * 0.36);
          c.lineTo(W * 0.22, H * 0.49);
          c.lineTo(W * 0.29, H * 0.54);
          c.lineTo(W * 0.29, H * 0.58);
          c.closePath();
          c.fill();

          c.beginPath();
          c.moveTo(W, H * 0.56);
          c.lineTo(W, H * 0.35);
          c.lineTo(W * 0.92, H * 0.41);
          c.lineTo(W * 0.85, H * 0.39);
          c.lineTo(W * 0.77, H * 0.48);
          c.lineTo(W * 0.69, H * 0.54);
          c.lineTo(W * 0.69, H * 0.58);
          c.closePath();
          c.fill();

          // Sudden branching lightning bolts illuminating storm clouds & cliffs
          const boltA =
            (t > 0.27 && t < 0.35)
              ? Math.sin(((t - 0.27) / 0.08) * Math.PI)
              : (t > 0.45 && t < 0.53)
                ? Math.sin(((t - 0.45) / 0.08) * Math.PI)
                : 0;
          if (boltA > 0.04) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.fillStyle = `rgba(186, 230, 253, ${0.18 * boltA * seaAlpha})`;
            c.fillRect(0, 0, W, H * 0.56);
            const lxStart = t < 0.40 ? W * 0.26 : W * 0.72;
            c.strokeStyle = `rgba(224, 242, 254, ${0.95 * boltA * seaAlpha})`;
            c.lineWidth = 3.2;
            c.beginPath();
            c.moveTo(lxStart, 6);
            c.lineTo(lxStart - 16, 48);
            c.lineTo(lxStart + 12, 82);
            c.lineTo(lxStart - 18, 128);
            c.lineTo(lxStart + 6, 168);
            c.stroke();
            c.restore();
          }

          // Multi-layered churning stormy ocean waves rolling toward the shore
          for (let wv = 0; wv < 4; wv++) {
            const baseY = H * 0.52 + wv * (H * 0.075);
            const speedDir = wv % 2 === 0 ? 1 : -1;
            const wavePts: Array<{ x: number; y: number }> = [];
            for (let x = -20; x <= W + 20; x += 16) {
              const wy =
                baseY +
                Math.sin(x * 0.022 + t * (19 + wv * 5) * speedDir + wv * 1.9) * (10 + wv * 3) +
                Math.cos(x * 0.048 - t * 26 * speedDir + wv) * (5 + wv * 2) -
                Math.abs(Math.sin(x * 0.014 + t * 11 + wv)) * 6;
              wavePts.push({ x, y: wy });
            }
            c.beginPath();
            c.moveTo(-20, H);
            for (const pt of wavePts) c.lineTo(pt.x, pt.y);
            c.lineTo(W + 20, H);
            c.closePath();
            const wg = c.createLinearGradient(0, baseY - 22, 0, H);
            if (wv === 0) {
              wg.addColorStop(0, `rgba(14, 116, 144, ${0.80 * seaAlpha})`);
              wg.addColorStop(1, `rgba(2, 16, 36, ${0.96 * seaAlpha})`);
            } else if (wv === 1) {
              wg.addColorStop(0, `rgba(7, 89, 133, ${0.86 * seaAlpha})`);
              wg.addColorStop(1, `rgba(2, 12, 30, ${0.98 * seaAlpha})`);
            } else if (wv === 2) {
              wg.addColorStop(0, `rgba(3, 105, 161, ${0.90 * seaAlpha})`);
              wg.addColorStop(1, `rgba(1, 10, 26, ${0.98 * seaAlpha})`);
            } else {
              wg.addColorStop(0, `rgba(12, 74, 110, ${0.94 * seaAlpha})`);
              wg.addColorStop(1, `rgba(2, 22, 42, ${0.99 * seaAlpha})`);
            }
            c.fillStyle = wg;
            c.fill();

            // Frothy crashing whitecap crest along top edge
            c.beginPath();
            wavePts.forEach((pt, idx) => {
              if (idx === 0) c.moveTo(pt.x, pt.y);
              else c.lineTo(pt.x, pt.y);
            });
            c.strokeStyle = `rgba(224, 242, 254, ${(0.38 + wv * 0.14) * seaAlpha})`;
            c.lineWidth = 2.4 + wv * 0.7;
            c.stroke();

            // Whipped sea-foam spray droplets off wave peaks
            c.fillStyle = `rgba(240, 249, 255, ${(0.48 + wv * 0.1) * seaAlpha})`;
            for (let sp = 1; sp < wavePts.length - 1; sp += 4) {
              if (wavePts[sp].y < wavePts[sp - 1].y && wavePts[sp].y <= wavePts[sp + 1].y) {
                const sprayX = wavePts[sp].x + Math.sin(t * 24 + sp) * 8;
                const sprayY = wavePts[sp].y - 5 - (sp % 3) * 4;
                c.beginPath();
                c.arc(sprayX, sprayY, 1.8 + (wv % 2) * 0.9, 0, Math.PI * 2);
                c.fill();
              }
            }
          }

          // Stormy coastal wet sandy beach foreground (폭풍우치는 바닷가 모래사장 & 밀려오는 파도 거품)
          const shoreSurge = Math.sin(t * 14) * 10;
          const beachPts: Array<{ x: number; y: number }> = [];
          for (let x = -20; x <= W + 20; x += 20) {
            const normX = clamp01(x / Math.max(1, W));
            const by =
              H * (0.875 - normX * 0.085) +
              Math.sin(x * 0.018 + t * 5.2) * 7 +
              shoreSurge * 0.5;
            beachPts.push({ x, y: by });
          }

          // Wet dark storm sand gradient
          c.beginPath();
          c.moveTo(-20, H + 10);
          for (const pt of beachPts) c.lineTo(pt.x, pt.y);
          c.lineTo(W + 20, H + 10);
          c.closePath();
          const sandGrad = c.createLinearGradient(0, H * 0.76, 0, H);
          sandGrad.addColorStop(0, `rgba(28, 42, 58, ${0.96 * seaAlpha})`);
          sandGrad.addColorStop(0.45, `rgba(48, 44, 38, ${0.98 * seaAlpha})`);
          sandGrad.addColorStop(1, `rgba(24, 20, 18, ${0.99 * seaAlpha})`);
          c.fillStyle = sandGrad;
          c.fill();

          // Wet shoreline sky/lightning reflection sheen
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.fillStyle = `rgba(125, 211, 252, ${(0.08 + boltA * 0.22) * seaAlpha})`;
          c.beginPath();
          c.moveTo(-20, beachPts[0].y + 26);
          for (const pt of beachPts) c.lineTo(pt.x, pt.y - 2);
          for (let idx = beachPts.length - 1; idx >= 0; idx--) {
            c.lineTo(beachPts[idx].x, beachPts[idx].y + 28);
          }
          c.closePath();
          c.fill();
          c.restore();

          // Surging white sea-foam surf line washing onto the beach sand
          c.beginPath();
          beachPts.forEach((pt, idx) => {
            const surfY = pt.y + Math.sin(pt.x * 0.06 - t * 18) * 3.5;
            if (idx === 0) c.moveTo(pt.x, surfY);
            else c.lineTo(pt.x, surfY);
          });
          c.strokeStyle = `rgba(224, 242, 254, ${0.86 * seaAlpha})`;
          c.lineWidth = 4.6;
          c.stroke();

          c.beginPath();
          beachPts.forEach((pt, idx) => {
            const surfY2 = pt.y + 8 + Math.cos(pt.x * 0.05 + t * 14) * 3;
            if (idx === 0) c.moveTo(pt.x, surfY2);
            else c.lineTo(pt.x, surfY2);
          });
          c.strokeStyle = `rgba(186, 230, 253, ${0.46 * seaAlpha})`;
          c.lineWidth = 2.4;
          c.stroke();

          // Driving diagonal tempest rain streaks across the stormy beach
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = `rgba(186, 230, 253, ${0.36 * seaAlpha})`;
          c.lineWidth = 1.7;
          for (let r = 0; r < 38; r++) {
            const rx = ((r * 61 + t * 1120) % (W + 140)) - 70;
            const ry = ((r * 43 + t * 680) % (H + 90)) - 45;
            c.beginPath();
            c.moveTo(rx, ry);
            c.lineTo(rx - 42, ry + 30);
            c.stroke();
          }
          c.restore();
        }

        if (t > 0.44 && t < 0.56) {
          c.fillStyle = `rgba(186, 230, 253, ${0.42 * Math.sin(((t - 0.44) / 0.12) * Math.PI)})`;
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#e0f2fe', 36, Math.sin(t * Math.PI) * 0.72);

        // Phase 1 (t = 0..0.28): Lugia gathers surging water energy (물의 기) inward
        if (t < 0.29) {
          const cp = easeOutCubic(clamp01(t / 0.24));
          const gatherAlpha = t < 0.20 ? clamp01(t / 0.07) : clamp01((0.29 - t) / 0.09);
          c.save();
          const hg = c.createRadialGradient(a.x, a.y, 4, a.x, a.y, 88 * cp);
          hg.addColorStop(0, 'rgba(224, 242, 254, 0.96)');
          hg.addColorStop(0.42, 'rgba(14, 165, 233, 0.82)');
          hg.addColorStop(1, 'transparent');
          c.globalAlpha = gatherAlpha;
          c.fillStyle = hg;
          c.beginPath();
          c.arc(a.x, a.y, 88 * cp, 0, Math.PI * 2);
          c.fill();
          c.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 16; k++) {
            const ka = (k / 16) * Math.PI * 2 + t * 15;
            const kr = lerp(146, 10, cp);
            const wx = a.x + Math.cos(ka) * kr;
            const wy = a.y + Math.sin(ka) * (kr * 0.76);
            drawSphereOrb(
              c,
              wx,
              wy,
              (7.5 + (k % 3) * 2.5) * gatherAlpha,
              '#0284c7',
              '#38bdf8',
              '#e0f2fe',
              gatherAlpha * 0.95
            );
            drawAnimeRibbon(
              c,
              wx,
              wy,
              a.x,
              a.y,
              k % 2 === 0 ? 1 : -1,
              14 * (1 - cp * 0.5),
              7,
              t * 24 + k,
              11,
              '#0ea5e9',
              '#e0f2fe',
              gatherAlpha * 0.8
            );
          }
          drawShockArcs(c, a.x, a.y, 138 * (1 - cp * 0.54), 94 * (1 - cp * 0.54), t * 16, '#7dd3fc', 7.5, gatherAlpha, 5, 3);
          c.restore();
        }

        // Phase 2 (t = 0.24..0.78): Horizontal Storm (가로로된 폭풍) blasts forward while growing continuously larger!
        if (t >= 0.24 && t <= 0.78) {
          const ft = clamp01((t - 0.24) / 0.54);
          const stormExtend = easeOutCubic(clamp01(ft / 0.34));
          const stormGrow = lerp(0.55, 2.38, easeOutCubic(clamp01(ft / 0.80)));
          const stormAlpha = ft < 0.74 ? clamp01(ft / 0.08) : clamp01((1 - ft) / 0.26);
          const tipX = lerp(a.x, d.x, stormExtend);
          const tipY = lerp(a.y, d.y, stormExtend);
          const len = Math.max(24, dist * stormExtend);

          c.save();
          c.translate(a.x, a.y);
          c.rotate(ang);
          c.globalCompositeOperation = 'lighter';

          const nearHalf = 14 * lerp(0.75, 1.45, stormGrow * 0.5);
          const farHalf = 54 * stormGrow;
          const galeGrad = c.createLinearGradient(0, 0, len, 0);
          galeGrad.addColorStop(0, 'rgba(224, 242, 254, 0.96)');
          galeGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.78)');
          galeGrad.addColorStop(1, 'rgba(186, 230, 253, 0.28)');
          c.globalAlpha = stormAlpha * 0.88;
          c.fillStyle = galeGrad;
          c.beginPath();
          c.moveTo(0, -nearHalf);
          c.quadraticCurveTo(len * 0.48, -farHalf * 0.56, len, -farHalf);
          c.lineTo(len, farHalf);
          c.quadraticCurveTo(len * 0.48, farHalf * 0.56, 0, nearHalf);
          c.closePath();
          c.fill();

          const ringCount = 15;
          for (let rIdx = 0; rIdx < ringCount; rIdx++) {
            const p = (rIdx + 0.45) / ringCount;
            if (p > stormExtend) continue;
            const rx = dist * p;
            const ringH = lerp(16, 62, p) * stormGrow;
            const ringW = lerp(7, 20, p) * lerp(0.85, 1.55, clamp01(ft / 0.8));
            const wobble = Math.sin(t * 42 - rIdx * 1.25) * (6 + p * 10 * stormGrow);
            c.globalAlpha = stormAlpha * (0.58 + 0.38 * (1 - Math.abs(Math.sin(t * 22 - rIdx))));
            c.strokeStyle = rIdx % 2 === 0 ? '#e0f2fe' : '#38bdf8';
            c.lineWidth = (rIdx % 3 === 0 ? 5.2 : 3.2) * lerp(0.85, 1.35, clamp01(ft));
            c.beginPath();
            c.ellipse(rx, wobble, ringW, ringH, 0, 0, Math.PI * 2);
            c.stroke();

            if (rIdx % 2 === 0) {
              const streakY = ((rIdx % 5) - 2) * 18 * p * stormGrow;
              c.strokeStyle = '#ffffff';
              c.lineWidth = 2.8;
              c.beginPath();
              c.moveTo(Math.max(0, rx - 46 * stormGrow * 0.6), streakY + wobble * 0.4);
              c.lineTo(Math.min(len, rx + 58 * stormGrow * 0.6), streakY - wobble * 0.4);
              c.stroke();
            }
          }
          c.restore();

          drawAnimeBeam(
            c,
            a,
            { x: tipX, y: tipY },
            1,
            24 * lerp(0.8, 1.9, clamp01(ft / 0.78)),
            '#0284c7',
            '#7dd3fc',
            '#ffffff'
          );
          drawAnimeRibbon(
            c,
            a.x,
            a.y,
            tipX,
            tipY,
            1,
            34 * stormGrow,
            18,
            t * 40,
            26 * stormGrow,
            '#38bdf8',
            '#ffffff',
            stormAlpha * 0.94
          );
          drawAnimeRibbon(
            c,
            a.x,
            a.y,
            tipX,
            tipY,
            -1,
            30 * stormGrow,
            18,
            -t * 38 + 1.6,
            22 * stormGrow,
            '#bae6fd',
            '#e0f2fe',
            stormAlpha * 0.9
          );
        }

        // Phase 3 (t = 0.45..0.82): Swelling Horizontal Cyclone Burst at Defender
        if (t >= 0.45 && t <= 0.84) {
          const it = clamp01((t - 0.45) / 0.39);
          const impactGrowth = lerp(0.82, 1.48, easeOutCubic(it));
          drawAnimeBurst(c, d.x, d.y, 355 * impactGrowth * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 18, 26);
          drawShockArcs(
            c,
            d.x,
            d.y,
            (38 + it * 265) * impactGrowth,
            (24 + it * 155) * impactGrowth,
            ang,
            '#e0f2fe',
            13 * (1 - it),
            1 - it,
            7,
            4
          );
          drawShockArcs(
            c,
            d.x,
            d.y,
            (28 + it * 210) * impactGrowth,
            (18 + it * 125) * impactGrowth,
            ang + 0.35,
            '#0284c7',
            10 * (1 - it),
            1 - it,
            6,
            8
          );
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 2.15);
        }

        // Phase 4 (t = 0.60..1.00): White feathers scatter, flutter on gale currents, and gently fade away
        if (t >= 0.60) {
          const fp = clamp01((t - 0.60) / 0.40);
          const featherFade = fp < 0.16 ? easeOutCubic(fp / 0.16) : clamp01((1 - fp) / 0.45);
          for (let f = 0; f < 24; f++) {
            const seed = hash(f * 13.7 + 2.1);
            const spreadAng = -Math.PI * 0.88 + (f / 23) * Math.PI * 1.42 + (seed - 0.5) * 0.35;
            const travel = (52 + seed * 195) * easeOutCubic(fp);
            const sway = Math.sin(fp * 14 + f * 1.7) * (14 + seed * 10);
            const fx = clamp01((d.x + Math.cos(spreadAng) * travel + sway) / W) * W;
            const fy = d.y - 16 + Math.sin(spreadAng) * travel * 0.64 + fp * (26 + seed * 28);
            const tilt = spreadAng * 0.35 + Math.sin(fp * 11 + f * 2.3) * 0.55;
            const fLen = 19 + (f % 4) * 5;
            const fWid = 6.2 + (f % 3) * 1.4;
            drawFeather(
              c,
              fx,
              fy,
              fLen,
              fWid,
              tilt,
              f % 3 === 0 ? '#e0f2fe' : '#f8fafc',
              '#ffffff',
              '#cbd5e1',
              featherFade * (0.72 + (f % 3) * 0.09)
            );
          }
        }
      } else if (n === '성스러운불꽃') {
        applySignatureQuake(arenaEl, t, 0.36, 0.86, 23);

        // Hide battle platforms immediately during Sacred Fire cast; hide HP/type HUDs before blazing sky swaps in
        if (t >= 0.02 && t < 0.96) {
          arenaEl.classList.add('sacred-fire-cast');
        } else {
          arenaEl.classList.remove('sacred-fire-cast');
        }
        if (t >= 0.38 && t < 0.95) {
          arenaEl.classList.add('sacred-fire-focus');
        } else {
          arenaEl.classList.remove('sacred-fire-focus');
        }

        if (sacredSkyBg) {
          const skyOp =
            t < 0.44
              ? 0
              : t < 0.53
                ? easeOutCubic((t - 0.44) / 0.09)
                : t <= 0.88
                  ? 1
                  : clamp01((1 - t) / 0.12);
          sacredSkyBg.style.opacity = skyOp.toFixed(3);
        }

        const fireTintAlpha =
          t < 0.43
            ? Math.sin((t / 0.43) * Math.PI * 0.5) * 0.28
            : t <= 0.88
              ? 0.42
              : 0.42 * clamp01((1 - t) / 0.12);
        c.fillStyle = `rgba(42, 8, 4, ${fireTintAlpha})`;
        c.fillRect(0, 0, W, H);

        if (t > 0.69 && t < 0.80) {
          const flashAlpha = Math.sin(((t - 0.69) / 0.11) * Math.PI) * 0.78;
          c.fillStyle = `rgba(254, 240, 138, ${flashAlpha})`;
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f59e0b', '#fef08a', 34, Math.sin(t * Math.PI) * 0.7);

        const ox = a.x;
        const oy = a.y - 12;
        const sunHoldX = a.x;
        const sunHoldY = Math.max(66, a.y - 118);

        // Phase 1 (t = 0..0.22): Ho-Oh stays still and gathers blazing fire energy (불꽃의 기) inward
        if (t < 0.23) {
          const cp = easeOutCubic(clamp01(t / 0.19));
          const gatherAlpha = t < 0.15 ? clamp01(t / 0.06) : clamp01((0.23 - t) / 0.08);
          c.save();
          const fg = c.createRadialGradient(ox, oy, 4, ox, oy, 92 * cp);
          fg.addColorStop(0, 'rgba(254, 249, 195, 0.98)');
          fg.addColorStop(0.45, 'rgba(249, 115, 22, 0.84)');
          fg.addColorStop(1, 'transparent');
          c.globalAlpha = gatherAlpha;
          c.fillStyle = fg;
          c.beginPath();
          c.arc(ox, oy, 92 * cp, 0, Math.PI * 2);
          c.fill();
          c.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 14; k++) {
            const ka = (k / 14) * Math.PI * 2 + t * 14;
            const kr = lerp(142, 10, cp);
            const fx = ox + Math.cos(ka) * kr;
            const fy = oy + Math.sin(ka) * (kr * 0.78);
            const toCenterAngle = Math.atan2(oy - fy, ox - fx) + Math.PI * 0.5;
            drawAnimeFlame(
              c,
              fx,
              fy,
              (28 + (k % 3) * 8) * gatherAlpha,
              toCenterAngle,
              t * 30 + k,
              '#dc2626',
              '#f97316',
              '#fef9c3',
              gatherAlpha * 0.95
            );
            drawSphereOrb(c, fx, fy, 5.5 * gatherAlpha, '#b91c1c', '#fbbf24', '#ffffff', gatherAlpha * 0.92);
          }
          drawGlintStar(c, ox, oy, 96 * Math.sin(cp * Math.PI), t * 6, '#fde047', '#ffffff', gatherAlpha);
          c.restore();
        }

        // Phase 2 (t = 0.14..0.75): Crisp, Smooth Spherical Fiery Sun rises -> swells -> drops slowly -> flashes yellow
        if (t >= 0.14 && t <= 0.76) {
          let sx = sunHoldX;
          let sy = sunHoldY;
          let sr = 46;
          let yellowGlow = 0;
          let sunAlpha = 1;

          if (t < 0.34) {
            const rp = easeOutCubic(clamp01((t - 0.14) / 0.20));
            sx = lerp(ox, sunHoldX, rp);
            sy = lerp(oy, sunHoldY, rp);
            sr = lerp(22, 48, rp);
            sunAlpha = clamp01((t - 0.14) / 0.06);
          } else if (t < 0.49) {
            const gp = easeOutCubic(clamp01((t - 0.34) / 0.15));
            sx = sunHoldX;
            sy = sunHoldY;
            sr = lerp(48, 96, gp);
          } else if (t < 0.68) {
            const dp = clamp01((t - 0.49) / 0.19);
            const dropCurve = 0.35 * dp + 0.65 * dp * dp;
            sx = lerp(sunHoldX, d.x, dropCurve);
            sy = lerp(sunHoldY, d.y, dropCurve);
            sr = lerp(96, 104, dp);
          } else {
            const yp = easeOutCubic(clamp01((t - 0.68) / 0.06));
            sx = d.x;
            sy = d.y;
            sr = lerp(104, 126, yp);
            yellowGlow = yp;
            if (t > 0.73) {
              sunAlpha = clamp01((0.76 - t) / 0.03);
            }
          }

          c.save();
          c.globalAlpha = sunAlpha;
          c.globalCompositeOperation = 'lighter';

          // Outer solar atmospheric bloom + delicate rotating solar corona rays
          const coronaR = sr * (2.15 + yellowGlow * 0.45);
          const corona = c.createRadialGradient(sx, sy, sr * 0.36, sx, sy, coronaR);
          if (yellowGlow > 0.05) {
            corona.addColorStop(0, '#ffffff');
            corona.addColorStop(0.32, 'rgba(254, 240, 138, 0.96)');
            corona.addColorStop(0.62, 'rgba(250, 204, 21, 0.72)');
            corona.addColorStop(1, 'transparent');
          } else {
            corona.addColorStop(0, 'rgba(254, 249, 195, 0.94)');
            corona.addColorStop(0.38, 'rgba(251, 146, 60, 0.76)');
            corona.addColorStop(0.70, 'rgba(220, 38, 38, 0.34)');
            corona.addColorStop(1, 'transparent');
          }
          c.fillStyle = corona;
          c.beginPath();
          c.arc(sx, sy, coronaR, 0, Math.PI * 2);
          c.fill();

          // Soft radiating solar beams extending subtly beyond the round solar limb
          const rayCount = 14;
          for (let r = 0; r < rayCount; r++) {
            const ra = (r / rayCount) * Math.PI * 2 + t * 2.2;
            const rayLen = sr * (1.42 + 0.18 * Math.sin(t * 16 + r * 1.9) + yellowGlow * 0.38);
            const spread = 0.09 + (r % 2) * 0.04;
            const rg = c.createRadialGradient(sx, sy, sr * 0.86, sx, sy, rayLen);
            rg.addColorStop(0, yellowGlow > 0.25 ? 'rgba(255, 255, 255, 0.78)' : 'rgba(254, 240, 138, 0.58)');
            rg.addColorStop(0.55, yellowGlow > 0.25 ? 'rgba(254, 240, 138, 0.42)' : 'rgba(249, 115, 22, 0.34)');
            rg.addColorStop(1, 'transparent');
            c.fillStyle = rg;
            c.beginPath();
            c.moveTo(sx + Math.cos(ra - spread) * (sr * 0.82), sy + Math.sin(ra - spread) * (sr * 0.82));
            c.lineTo(sx + Math.cos(ra) * rayLen, sy + Math.sin(ra) * rayLen);
            c.lineTo(sx + Math.cos(ra + spread) * (sr * 0.82), sy + Math.sin(ra + spread) * (sr * 0.82));
            c.closePath();
            c.fill();
          }

          // Shimmering chromosphere ring closely hugging the solar disc
          c.strokeStyle = yellowGlow > 0.25 ? 'rgba(254, 249, 195, 0.82)' : 'rgba(251, 146, 60, 0.65)';
          c.lineWidth = Math.max(3, sr * 0.065);
          c.beginPath();
          c.arc(sx, sy, sr * (1.055 + 0.015 * Math.sin(t * 24)), 0, Math.PI * 2);
          c.stroke();

          // True Star Photosphere (center-incandescent with natural limb darkening toward rim)
          c.globalCompositeOperation = 'source-over';
          const bodyGrad = c.createRadialGradient(sx, sy, sr * 0.04, sx, sy, sr);
          if (yellowGlow > 0.05) {
            bodyGrad.addColorStop(0, '#ffffff');
            bodyGrad.addColorStop(0.45, '#fef9c3');
            bodyGrad.addColorStop(0.82, '#fde047');
            bodyGrad.addColorStop(1, '#f59e0b');
          } else {
            bodyGrad.addColorStop(0, '#ffffff');
            bodyGrad.addColorStop(0.28, '#fef9c3');
            bodyGrad.addColorStop(0.58, '#fbbf24');
            bodyGrad.addColorStop(0.84, '#f97316');
            bodyGrad.addColorStop(0.96, '#dc2626');
            bodyGrad.addColorStop(1, '#9a3412');
          }
          c.fillStyle = bodyGrad;
          c.beginPath();
          c.arc(sx, sy, sr, 0, Math.PI * 2);
          c.fill();

          // Swirling Solar Convection Plasma Filaments clipped strictly INSIDE the solar disc
          c.save();
          c.beginPath();
          c.arc(sx, sy, sr, 0, Math.PI * 2);
          c.clip();

          // Subtle darker crimson solar convection eddies along outer limb
          if (yellowGlow < 0.5) {
            c.strokeStyle = `rgba(154, 52, 18, ${(0.34 * (1 - yellowGlow * 2)).toFixed(2)})`;
            c.lineWidth = Math.max(2, sr * 0.09);
            for (let d = 0; d < 4; d++) {
              const da = -t * 2.4 + d * 1.57;
              c.beginPath();
              c.arc(sx, sy, sr * (0.64 + (d % 2) * 0.18), da, da + 1.25);
              c.stroke();
            }
          }

          c.globalCompositeOperation = 'lighter';
          for (let f = 0; f < 6; f++) {
            const angOff = t * (2.6 + f * 0.45) + f * 1.05;
            c.strokeStyle = yellowGlow > 0.25 ? 'rgba(255, 255, 255, 0.36)' : 'rgba(254, 240, 138, 0.28)';
            c.lineWidth = Math.max(2, sr * 0.07);
            c.beginPath();
            c.ellipse(
              sx + Math.cos(angOff) * sr * 0.12,
              sy + Math.sin(angOff) * sr * 0.12,
              sr * 0.78,
              sr * 0.30,
              angOff * 0.55,
              0,
              Math.PI * 2
            );
            c.stroke();
          }

          // Concentric blinding solar heart glow (centered, not an off-center marble shine)
          const coreGlow = c.createRadialGradient(sx, sy, 0, sx, sy, sr * 0.62);
          coreGlow.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
          coreGlow.addColorStop(0.45, 'rgba(254, 249, 195, 0.28)');
          coreGlow.addColorStop(1, 'transparent');
          c.fillStyle = coreGlow;
          c.beginPath();
          c.arc(sx, sy, sr * 0.62, 0, Math.PI * 2);
          c.fill();
          c.restore();

          // Incandescent Chromosphere Rim
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = yellowGlow > 0.25 ? '#ffffff' : '#fde047';
          c.lineWidth = Math.max(2.2, sr * 0.04);
          c.beginPath();
          c.arc(sx, sy, sr * 0.99, 0, Math.PI * 2);
          c.stroke();

          if (yellowGlow > 0.05) {
            drawGlintStar(c, sx, sy, sr * (2.2 + yellowGlow * 1.2), t * 12, '#fde047', '#ffffff', yellowGlow);
          }
          c.restore();
        }

        // Phase 3 (t = 0.69..0.92): Spectacular Blazing Solar Supernova Explosion at Defender
        if (t >= 0.69 && t <= 0.92) {
          const it = clamp01((t - 0.69) / 0.23);
          const boomEnv = Math.sin(it * Math.PI);

          // Expanding blazing supernova sky dome
          c.save();
          c.globalCompositeOperation = 'lighter';
          const domeR = 90 + easeOutExpo(it) * Math.max(W, H) * 0.72;
          const sunDome = c.createRadialGradient(d.x, d.y, 4, d.x, d.y, domeR);
          sunDome.addColorStop(0, `rgba(255, 255, 255, ${(0.94 * boomEnv).toFixed(3)})`);
          sunDome.addColorStop(0.24, `rgba(254, 240, 138, ${(0.82 * boomEnv).toFixed(3)})`);
          sunDome.addColorStop(0.56, `rgba(249, 115, 22, ${(0.52 * boomEnv).toFixed(3)})`);
          sunDome.addColorStop(0.82, `rgba(220, 38, 38, ${(0.24 * boomEnv).toFixed(3)})`);
          sunDome.addColorStop(1, 'transparent');
          c.fillStyle = sunDome;
          c.beginPath();
          c.arc(d.x, d.y, domeR, 0, Math.PI * 2);
          c.fill();

          // 24 Radiant rotating solar prominence sunbeams blasting 360° across the arena
          const rayLen = Math.hypot(W, H) * (0.42 + easeOutExpo(it) * 0.58);
          for (let r = 0; r < 24; r++) {
            const ra = (r / 24) * Math.PI * 2 + it * (r % 2 === 0 ? 0.55 : -0.45);
            const rw = (r % 3 === 0 ? 0.085 : 0.048) * boomEnv;
            c.fillStyle =
              r % 3 === 0
                ? `rgba(255, 251, 235, ${(0.72 * boomEnv).toFixed(3)})`
                : r % 2 === 0
                  ? `rgba(253, 224, 71, ${(0.58 * boomEnv).toFixed(3)})`
                  : `rgba(249, 115, 22, ${(0.48 * boomEnv).toFixed(3)})`;
            c.beginPath();
            c.moveTo(d.x, d.y);
            c.lineTo(d.x + Math.cos(ra - rw) * rayLen, d.y + Math.sin(ra - rw) * rayLen);
            c.lineTo(d.x + Math.cos(ra + rw) * rayLen, d.y + Math.sin(ra + rw) * rayLen);
            c.closePath();
            c.fill();
          }
          c.restore();

          // Triple towering solar pillars erupting skyward
          drawLightPillar(c, d.x, d.y + 48, H * 1.04 * boomEnv, 240 * (1 - it * 0.18), '#ea580c', '#fde047', '#ffffff', boomEnv, t);
          drawLightPillar(c, d.x - 58, d.y + 44, H * 0.88 * boomEnv, 96 * (1 - it * 0.25), '#dc2626', '#facc15', '#fef9c3', boomEnv * 0.72, t + 0.2);
          drawLightPillar(c, d.x + 58, d.y + 44, H * 0.88 * boomEnv, 96 * (1 - it * 0.25), '#dc2626', '#facc15', '#fef9c3', boomEnv * 0.72, t + 0.4);

          // Swirling solar plasma prominence ribbons arcing outward
          for (let sp = 0; sp < 8; sp++) {
            const sa = (sp / 8) * Math.PI * 2 + t * 4.5;
            const sDist = 90 + easeOutExpo(it) * 260;
            drawAnimeRibbon(
              c,
              d.x,
              d.y,
              d.x + Math.cos(sa) * sDist,
              d.y + Math.sin(sa) * sDist * 0.85,
              clamp01(it * 1.25),
              26,
              9,
              t * 18 + sp,
              13 * (1 - it * 0.4),
              sp % 2 === 0 ? '#f97316' : '#fde047',
              '#ffffff',
              boomEnv * 0.92
            );
          }

          // 11 Massive roaring solar flame tongues
          for (let k = -5; k <= 5; k++) {
            drawAnimeFlame(
              c,
              d.x + k * 28,
              d.y + 38,
              (136 - Math.abs(k) * 9) * boomEnv,
              k * 0.24,
              t * 36 + k * 1.4,
              '#dc2626',
              '#fde047',
              '#ffffff',
              1 - it * 0.14
            );
          }

          // Dual supernova jagged burst + blinding glint star + triple shockwave rings
          drawAnimeBurst(c, d.x, d.y, 560 * boomEnv, '#f97316', '#fde047', 16, 32, boomEnv * 0.92);
          drawAnimeBurst(c, d.x, d.y, 380 * boomEnv, '#fde047', '#ffffff', 27, 22, boomEnv);
          drawGlintStar(c, d.x, d.y, 290 * boomEnv, t * 7.5, '#fef08a', '#ffffff', boomEnv);
          drawShockArcs(c, d.x, d.y + 18, 52 + it * 380, 32 + it * 185, 0.08, '#fef08a', 18 * (1 - it), 1 - it, 10, 2);
          drawShockArcs(c, d.x, d.y + 18, 36 + it * 305, 24 + it * 145, -0.22, '#f97316', 14 * (1 - it), 1 - it, 8, 5);
          drawShockArcs(c, d.x, d.y + 18, 22 + it * 225, 16 + it * 105, 0.42, '#dc2626', 10 * (1 - it), (1 - it) * 0.9, 6, 9);
          emitSparkNeedles(it, '#fef9c3', '#f97316', 2.85);
        }

        // Phase 4 (t = 0.75..1.00): Orange Sacred Feathers flutter through the sky and fade away
        if (t >= 0.75) {
          const fp = clamp01((t - 0.75) / 0.25);
          const featherFade = fp < 0.16 ? easeOutCubic(fp / 0.16) : clamp01((1 - fp) / 0.45);
          for (let f = 0; f < 24; f++) {
            const seed = hash(f * 17.3 + 4.9);
            const spreadAng = -Math.PI * 0.92 + (f / 23) * Math.PI * 1.55 + (seed - 0.5) * 0.35;
            const travel = (54 + seed * 205) * easeOutCubic(fp);
            const sway = Math.sin(fp * 14 + f * 1.9) * (15 + seed * 10);
            const fx = clamp01((d.x + Math.cos(spreadAng) * travel + sway) / W) * W;
            const fy = d.y - 12 + Math.sin(spreadAng) * travel * 0.65 + fp * (28 + seed * 28);
            const tilt = spreadAng * 0.35 + Math.sin(fp * 12 + f * 2.1) * 0.55;
            const fLen = 19 + (f % 4) * 5;
            const fWid = 6.4 + (f % 3) * 1.4;
            drawFeather(
              c,
              fx,
              fy,
              fLen,
              fWid,
              tilt,
              f % 3 === 0 ? '#fb923c' : '#f97316',
              '#fed7aa',
              '#fef08a',
              featherFade * (0.76 + (f % 3) * 0.08)
            );
          }
        }
      } else if (n === '볼트태클') {
        applySignatureQuake(arenaEl, t, 0.44, 0.92, 19);
        c.fillStyle = `rgba(4, 8, 26, ${Math.sin(t * Math.PI) * 0.82})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.45 && t < 0.56) {
          c.fillStyle = 'rgba(254, 249, 195, 0.44)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#facc15', '#38bdf8', 32, Math.sin(t * Math.PI) * 0.78);

        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.16,
          impactT: 0.45,
          returnEnd: 0.82,
          arcLift: 18,
          slamScale: 1.13,
          tiltDeg: 13,
        });
        // Phase 1: Blazing golden plasma turbine charging at attacker
        if (t < 0.24) {
          const cp = easeOutCubic(t / 0.24);
          drawAnimeBurst(c, a.x, a.y, 155 * Math.sin(cp * Math.PI), '#facc15', '#ffffff', Math.floor(t * 26), 18);
          drawShockArcs(c, a.x, a.y, 92 * (1 - cp * 0.4), 52 * (1 - cp * 0.4), t * 16, '#fef08a', 8, cp, 5, 2);
        }

        // Phase 2: Supersonic electric plasma-shroud body tackle
        if (t >= 0.14 && t <= 0.56) {
          const p = easeOutExpo(clamp01((t - 0.14) / 0.31));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 18;
          const wakeA = t > 0.46 ? clamp01(1 - (t - 0.46) / 0.1) : 1;
          drawMotionStreak(c, cx, cy, ang, 82, '#facc15', '#ffffff', 0.96 * wakeA);
          drawShockArcs(c, cx, cy, 46, 98, ang, '#38bdf8', 9 * wakeA, 0.92 * wakeA, 5, 2);
          drawAnimeBurst(c, cx, cy, 165 * wakeA, '#facc15', '#ffffff', Math.floor(t * 28), 18);
          const fl = Math.floor(t * 28);
          drawAnimeBolt(c, cx - Math.cos(ang) * 58, cy - Math.sin(ang) * 58, cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 26, 46, 10, '#ffffff', '#facc15', 7.5, fl * 2.3, 3);
        }

        // Phase 3: Sky-rending thunder pillar + cross-bolt detonation
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          const fl = Math.floor(t * 28);
          drawLightPillar(c, d.x, d.y + 40, H * 0.92 * Math.sin(it * Math.PI), 150 * (1 - it * 0.3), '#eab308', '#fef08a', '#ffffff', Math.sin(it * Math.PI) * 0.85, t);
          if (t < 0.88) {
            drawAnimeBolt(c, d.x, 6, d.x, d.y + 24, 78, 13, '#ffffff', '#facc15', 10, fl * 3.1, 4);
            drawAnimeBolt(c, d.x - 135, d.y - 95, d.x + 135, d.y + 95, 46, 10, '#ffffff', '#facc15', 5.5, fl + 2, 2);
            drawAnimeBolt(c, d.x + 135, d.y - 90, d.x - 135, d.y + 90, 46, 10, '#ffffff', '#38bdf8', 5.0, fl + 5, 2);
          }
          drawAnimeBurst(c, d.x, d.y, 355 * Math.sin(it * Math.PI), '#facc15', '#ffffff', 16, 24);
          drawShockArcs(c, d.x, d.y + 18, 42 + it * 255, 22 + it * 115, 0.2, '#fef08a', 13 * (1 - it), 1 - it, 7, 4);
          drawShockArcs(c, d.x, d.y + 18, 28 + it * 185, 16 + it * 84, -0.3, '#38bdf8', 9 * (1 - it), 1 - it, 6, 8);
          emitSparkNeedles(it, '#ffffff', '#facc15', 1.95);
        }
      } else if (n === '크로스썬더') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 21);
        c.fillStyle = `rgba(3, 6, 22, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(186, 230, 253, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#818cf8', 32, Math.sin(t * Math.PI) * 0.78);

        // Phase 1: Zekrom generator turbine black-azure plasma sphere
        if (t < 0.46) {
          const p = easeOutCubic(t / 0.42);
          const orbR = 115 * Math.sin(p * Math.PI * 0.85 + 0.15);
          drawAnimeBurst(c, a.x, a.y - 34, orbR * 1.55, '#38bdf8', '#e0f2fe', Math.floor(t * 22), 20);
          drawShockArcs(c, a.x, a.y - 34, orbR, orbR * 0.58, t * 16, '#818cf8', 8, 0.95, 5, 3);
          drawShockArcs(c, a.x, a.y - 34, orbR * 0.78, orbR * 1.08, -t * 12, '#38bdf8', 6, 0.9, 4, 7);
          const fl = Math.floor(t * 26);
          for (let k = 0; k < 8; k++) {
            const ca = (k / 8) * Math.PI * 2 + t * 11;
            drawAnimeBolt(c, a.x + Math.cos(ca) * 140 * (1 - p * 0.6), a.y - 34 + Math.sin(ca) * 120 * (1 - p * 0.6), a.x, a.y - 34, 30, 7, '#ffffff', k % 2 ? '#6366f1' : '#38bdf8', 4, fl + k * 3, 2);
          }
        }

        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.20,
          impactT: 0.45,
          returnEnd: 0.84,
          arcLift: 28,
          slamScale: 1.15,
          tiltDeg: 13,
        });
        // Phase 2: Colossal spiraling fusion lightning body charge
        if (t >= 0.2 && t <= 0.58) {
          const p = easeOutExpo(clamp01((t - 0.2) / 0.25));
          const tx = lerp(a.x, d.x, p);
          const ty = lerp(a.y - 16, d.y, p) - Math.sin(p * Math.PI) * 28;
          const wakeA = t > 0.46 ? clamp01(1 - (t - 0.46) / 0.12) : 1;
          const fl = Math.floor(t * 28);
          drawMotionStreak(c, tx, ty, ang, 92, '#1d4ed8', '#7dd3fc', 0.95 * wakeA);
          drawShockArcs(c, tx, ty, 52, 114, ang, '#38bdf8', 11 * wakeA, 0.94 * wakeA, 5, 3);
          drawAnimeBolt(c, tx - Math.cos(ang) * 72, ty - Math.sin(ang) * 72, tx + Math.cos(ang) * 28, ty + Math.sin(ang) * 28, 56, 11, '#ffffff', '#38bdf8', 9.0, fl * 2.1, 3);
          drawAnimeBolt(c, tx - Math.cos(ang) * 56, ty - Math.sin(ang) * 56, tx + Math.cos(ang) * 22, ty + Math.sin(ang) * 22, 42, 9, '#e0f2fe', '#6366f1', 5.5, fl * 3.7, 2);
        }

        // Phase 3: Azure Sky Pillar + Massive Fusion Plasma Dome
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          const fl = Math.floor(t * 28);
          drawLightPillar(c, d.x, d.y + 42, H * 0.92 * Math.sin(it * Math.PI), 165 * (1 - it * 0.3), '#1d4ed8', '#38bdf8', '#ffffff', Math.sin(it * Math.PI) * 0.85, t);
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 16, 26);
          drawAnimeBolt(c, d.x - 145, d.y - 105, d.x + 145, d.y + 105, 50, 10, '#ffffff', '#38bdf8', 5.5, fl, 2);
          drawAnimeBolt(c, d.x + 145, d.y - 100, d.x - 145, d.y + 100, 50, 10, '#ffffff', '#818cf8', 5.0, fl + 4, 2);
          drawShockArcs(c, d.x, d.y, 42 + it * 265, 30 + it * 175, -0.3, '#7dd3fc', 13 * (1 - it), 1 - it, 7, 7);
          drawShockArcs(c, d.x, d.y, 28 + it * 195, 20 + it * 135, 0.4, '#818cf8', 10 * (1 - it), 1 - it, 6, 2);
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 2.05);
        }
      } else if (n === '크로스플레임') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 21);
        c.fillStyle = `rgba(34, 6, 2, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(254, 215, 170, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f97316', '#fef08a', 32, Math.sin(t * Math.PI) * 0.74);

        // Phase 1: Reshiram white-gold solar core ignition
        if (t < 0.4) {
          const cp = easeOutCubic(t / 0.4);
          drawAnimeBurst(c, a.x, a.y - 32, 165 * Math.sin(cp * Math.PI * 0.85), '#f97316', '#ffffff', Math.floor(t * 22), 20);
          for (let k = 0; k < 8; k++) {
            const ka = (k / 8) * Math.PI * 2 + t * 9;
            drawAnimeFlame(c, a.x + Math.cos(ka) * 38, a.y - 32 + Math.sin(ka) * 32, 42 * cp, ka + Math.PI * 0.5, t * 26 + k, '#dc2626', '#f97316', '#fef08a', 0.96);
          }
        }

        // Phase 2: Colossal solar meteor with spiraling inferno ribbons
        if (t >= 0.14 && t <= 0.64) {
          const p = easeOutCubic(clamp01((t - 0.14) / 0.42));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y - 34, d.y, p);
          drawAnimeRibbon(c, a.x, a.y - 34, cx, cy, 1, 46, 12, t * 30, 56, '#dc2626', '#fef08a', 0.98);
          drawAnimeRibbon(c, a.x, a.y - 34, cx, cy, -1, 38, 12, -t * 30 + 2, 38, '#f97316', '#ffffff', 0.94);
          drawAnimeBurst(c, cx, cy, 155, '#f97316', '#ffffff', Math.floor(t * 26), 18);
          for (let k = 0; k < 12; k++) {
            const ka = (k / 12) * Math.PI * 2 + t * 15;
            drawAnimeFlame(c, cx + Math.cos(ka) * 34, cy + Math.sin(ka) * 28, 60, ang + Math.PI * 0.5 + (k - 5.5) * 0.18, t * 28 + k, '#dc2626', '#f97316', '#ffffff', 0.98);
          }
        }

        // Phase 3: Towering Solar Inferno Pillar + Molten Shockwaves
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 44, H * 0.94 * Math.sin(it * Math.PI), 175 * (1 - it * 0.3), '#dc2626', '#f97316', '#fef9c3', Math.sin(it * Math.PI) * 0.88, t);
          for (let k = -4; k <= 4; k++) {
            drawAnimeFlame(c, d.x + k * 28, d.y + 42, (98 - Math.abs(k) * 9) * Math.sin(it * Math.PI), k * 0.22, t * 28 + k * 1.7, '#dc2626', '#f97316', '#ffffff', 1 - it * 0.2);
          }
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#f97316', '#ffffff', 12, 26);
          drawShockArcs(c, d.x, d.y + 24, 38 + it * 265, 20 + it * 115, 0.1, '#fde047', 13 * (1 - it), 1 - it, 7, 2);
          drawShockArcs(c, d.x, d.y + 24, 28 + it * 205, 16 + it * 86, -0.2, '#ef4444', 10 * (1 - it), 1 - it, 6, 5);
          emitSparkNeedles(it, '#ffffff', '#f97316', 2.05);
        }
      } else if (n === '공간절단') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 22);
        if (t >= 0.03 && t < 0.97) {
          arenaEl.classList.add('spacial-rend-focus');
        } else {
          arenaEl.classList.remove('spacial-rend-focus');
        }
        if (spacialPurpleBg) {
          const spOp =
            t < 0.14
              ? easeOutCubic(t / 0.14)
              : t <= 0.84
                ? 1
                : clamp01((1 - t) / 0.16);
          spacialPurpleBg.style.opacity = spOp.toFixed(3);
        }
        c.fillStyle = `rgba(126, 34, 206, ${Math.sin(t * Math.PI) * 0.46})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(245, 208, 254, 0.46)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#e879f9', '#c084fc', 34, Math.sin(t * Math.PI) * 0.78);

        // Phase 1: Spatial distortion warp seal & pearl aura around Palkia
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.42);
          drawMagicSeal(c, a.x, a.y + 12, 118 * cp, 0.52, t * 4, '#e879f9', '#c084fc', 6, Math.sin(cp * Math.PI));
          drawShockArcs(c, a.x, a.y, 145 * (1 - cp * 0.4), 78 * (1 - cp * 0.4), t * 9, '#e879f9', 7, cp, 6, 4);
          drawAnimeRibbon(c, a.x, a.y, d.x, d.y, cp, 52, 10, t * 24, 30, '#d946ef', '#c084fc', cp * 0.9);
        }

        // Phase 2: Triple screen-spanning reality-cleaving spatial slashes
        if (t >= 0.16) {
          const sp1 = easeOutExpo(clamp01((t - 0.16) / 0.26));
          const fade = t > 0.82 ? 1 - (t - 0.82) / 0.18 : 1;
          c.save();
          c.globalAlpha = clamp01(fade);
          drawAnimeSlashArc(c, d.x, d.y, 225, -0.55, 2.55, 44, sp1, '#e879f9', '#ffffff', 0.45);
          drawNeedleCut(c, d.x - 230, d.y - 165, d.x + 230, d.y + 165, sp1, '#e879f9', 42, '#ffffff');
          if (t >= 0.28) {
            const sp2 = easeOutExpo(clamp01((t - 0.28) / 0.24));
            drawAnimeSlashArc(c, d.x, d.y, 210, 2.15, 2.45, 40, sp2, '#c084fc', '#ffffff', 0.45);
            drawNeedleCut(c, d.x + 220, d.y - 160, d.x - 220, d.y + 160, sp2, '#c084fc', 38, '#ffffff');
          }
          if (t >= 0.4) {
            const sp3 = easeOutExpo(clamp01((t - 0.4) / 0.2));
            drawNeedleCut(c, 16, d.y, W - 16, d.y - 10, sp3, '#f0abfc', 44, '#ffffff');
          }
          c.restore();
        }

        // Phase 3: Giant jagged dimensional void rift + 20 shattered space-glass prisms
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          const riftW = 205 * Math.sin(it * Math.PI);
          const riftH = 68 * Math.sin(it * Math.PI);
          c.save();
          c.fillStyle = '#1e0538';
          c.strokeStyle = '#f0abfc';
          c.lineWidth = 4.5;
          c.beginPath();
          c.moveTo(d.x - riftW, d.y - riftH * 1.4);
          c.quadraticCurveTo(d.x, d.y - riftH, d.x + riftW, d.y + riftH * 1.4);
          c.quadraticCurveTo(d.x, d.y + riftH, d.x - riftW, d.y - riftH * 1.4);
          c.fill();
          c.stroke();
          c.restore();

          for (let k = 0; k < 20; k++) {
            const sa = (k / 20) * Math.PI * 2 + 0.25;
            const sr = 30 + it * (195 + (k % 3) * 34);
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * (sr * 0.78), 46 * (1 - it * 0.35), 18 * (1 - it * 0.35), sa + Math.PI * 0.5, k % 2 ? '#7e22ce' : '#9333ea', k % 2 ? '#f0abfc' : '#e9d5ff', '#ffffff', clamp01((1 - it) * 1.25));
          }
          drawAnimeBurst(c, d.x, d.y, 375 * Math.sin(it * Math.PI), '#d946ef', '#ffffff', 16, 26);
          drawShockArcs(c, d.x, d.y, 40 + it * 265, 26 + it * 150, -0.45, '#f0abfc', 13 * (1 - it), 1 - it, 7, 9);
          emitSparkNeedles(it, '#ffffff', '#e879f9', 2.05);
        }
      } else if (n === '시간의포효') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 22);
        if (t >= 0.03 && t < 0.97) {
          arenaEl.classList.add('roar-of-time-focus');
        } else {
          arenaEl.classList.remove('roar-of-time-focus');
        }
        if (roarBlueBg) {
          const rbOp =
            t < 0.14
              ? easeOutCubic(t / 0.14)
              : t <= 0.84
                ? 1
                : clamp01((1 - t) / 0.16);
          roarBlueBg.style.opacity = rbOp.toFixed(3);
        }
        c.fillStyle = `rgba(29, 78, 216, ${Math.sin(t * Math.PI) * 0.44})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(186, 230, 253, 0.46)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#3b82f6', '#38bdf8', 34, Math.sin(t * Math.PI) * 0.78);

        // Phase 1 & 2: Dialga's spinning chronal astrolabe clockwork rings + radial hour ticks
        const astAlpha = Math.sin(Math.min(1, t / 0.88) * Math.PI);
        drawMagicSeal(c, a.x, a.y, 138, 1, t * 2.4, '#38bdf8', '#93c5fd', 12, astAlpha * 0.92);
        drawShockArcs(c, a.x, a.y, 148, 148, t * 7, '#93c5fd', 8, astAlpha, 8, 2);
        drawShockArcs(c, a.x, a.y, 108, 108, -t * 11, '#38bdf8', 6, astAlpha, 6, 5);

        // Phase 2: Roaring sapphire-blue chronal beam + suspended time-rings along path
        if (t >= 0.14) {
          const bt = clamp01((t - 0.14) / 0.74);
          drawAnimeBeam(c, a, d, bt, 74, '#2563eb', '#38bdf8', '#ffffff');
          for (let k = 1; k <= 5; k++) {
            const rf = k / 5.5;
            const rx = lerp(a.x, d.x, rf);
            const ry = lerp(a.y, d.y, rf);
            drawShockArcs(c, rx, ry, 34, 92, ang, '#93c5fd', 5.5, Math.sin(bt * Math.PI), 4, k);
          }
        }

        // Phase 3: Temporal shock explosion + light pillar + suspended crystal prisms
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.92 * Math.sin(it * Math.PI), 165 * (1 - it * 0.3), '#1d4ed8', '#38bdf8', '#ffffff', Math.sin(it * Math.PI) * 0.86, t);
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#3b82f6', '#ffffff', 18, 26);
          drawShockArcs(c, d.x, d.y, 42 + it * 265, 30 + it * 185, it * 2, '#38bdf8', 13 * (1 - it), 1 - it, 7, 4);
          drawShockArcs(c, d.x, d.y, 30 + it * 200, 22 + it * 135, -it * 3, '#bfdbfe', 9 * (1 - it), 1 - it, 5, 7);
          for (let k = 0; k < 14; k++) {
            const pa = (k / 14) * Math.PI * 2;
            const pr = 38 + it * 175;
            drawFacetedShard(c, d.x + Math.cos(pa) * pr, d.y + Math.sin(pa) * pr * 0.72, 38 * (1 - it * 0.4), 14 * (1 - it * 0.4), pa + Math.PI * 0.5, '#1d4ed8', '#60a5fa', '#ffffff', 1 - it);
          }
          emitSparkNeedles(it, '#e0f2fe', '#3b82f6', 2.05);
        }
      } else if (n === '지오컨트롤') {
        // Xerneas's sanctuary twilight + Sacred Yggdrasil magic seal + 7 Rainbow aurora light pillars
        c.fillStyle = `rgba(6, 14, 34, ${Math.sin(t * Math.PI) * 0.78})`;
        c.fillRect(0, 0, W, H);
        const alpha = Math.sin(t * Math.PI);
        const rainbow = ['#f472b6', '#fb923c', '#fde047', '#4ade80', '#38bdf8', '#818cf8', '#e879f9'];

        c.save();
        c.globalCompositeOperation = 'lighter';
        // Sacred Yggdrasil magic circle under Xerneas
        drawMagicSeal(c, a.x, a.y + 34, 152 * easeOutCubic(Math.min(1, t * 2.2)), 0.44, t * 2.5, '#fde047', '#f472b6', 8, alpha);
        drawShockArcs(c, a.x, a.y + 34, 108, 36, -t * 4.5, '#38bdf8', 5.5, alpha, 5, 3);

        // 7 Rainbow aurora crystal pillars & light beams erupting skyward around Xerneas
        for (let k = -3; k <= 3; k++) {
          const idx = k + 3;
          const pDelay = Math.abs(k) * 0.045;
          const grow = Math.sin(clamp01((t - pDelay) / 0.85) * Math.PI);
          const col = rainbow[idx];
          if (grow > 0.02) {
            drawLightPillar(c, a.x + k * 34, a.y + 40, 260 * grow, 34 * grow, col, col, '#ffffff', alpha * 0.65, t + k);
            drawFacetedShard(c, a.x + k * 30, a.y + 38, (225 - Math.abs(k) * 18) * grow, 24, k * 0.08, col, '#ffffff', col, alpha * 0.96);
            drawAnimeRibbon(c, a.x + k * 24, a.y + 42, a.x + k * 36, a.y - 210 * grow, 1, 32, 10, t * 20 + idx, 18, col, '#ffffff', alpha * 0.92);
          }
        }

        // Radiant crown bloom at peak
        if (t > 0.3) {
          const pt = (t - 0.3) / 0.7;
          drawAnimeBurst(c, a.x, a.y - 44, 295 * Math.sin(pt * Math.PI), '#fde047', '#ffffff', 42, 24, alpha);
          for (let i = 0; i < 18; i++) {
            const oa = (i / 18) * Math.PI * 2 + t * 5.5;
            drawOrganicBlade(c, a.x + Math.cos(oa) * (44 + pt * 115), a.y + 20 - pt * 165 + Math.sin(oa) * 32, 32, 10, oa, rainbow[i % rainbow.length], '#ffffff', alpha);
          }
        }
        c.restore();
      } else if (n === '데스윙') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 20);
        c.fillStyle = `rgba(24, 2, 10, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(244, 63, 94, 0.36)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f43f5e', '#dc2626', 32, Math.sin(t * Math.PI) * 0.76);

        // Phase 1: Yveltal's twin colossal crimson-obsidian wing arcs spreading wide
        const wingAlpha = Math.sin(Math.min(1, t / 0.75) * Math.PI);
        drawAnimeSlashArc(c, a.x - 44, a.y - 38, 195, -2.1, 2.3, 38, clamp01(t * 2.4), '#dc2626', '#09090b', 0.48);
        drawAnimeSlashArc(c, a.x + 44, a.y - 38, 195, 0.9, 2.3, 38, clamp01(t * 2.4), '#dc2626', '#09090b', 0.48);

        // Phase 2: Oblivion crimson-black beam + 16 dark-scarlet feather blades
        if (t >= 0.14) {
          const bt = clamp01((t - 0.14) / 0.72);
          drawAnimeBeam(c, a, d, bt, 72, '#991b1b', '#f43f5e', '#fecdd3');
          for (let k = 0; k < 16; k++) {
            const ft = clamp01((t - 0.12 - (k % 4) * 0.05) / 0.52);
            if (ft > 0 && ft < 1) {
              drawOrganicBlade(c, lerp(a.x, d.x, ft) + Math.sin(k * 2.1 + t * 14) * 52, lerp(a.y - 74, d.y, ft) + Math.cos(k * 1.7 + t * 12) * 38, 62, 16, ang + (k % 2 ? 0.18 : -0.18), '#ef4444', '#09090b', wingAlpha);
            }
          }
        }

        // Phase 3: Crimson drain ribbons snapping back + dark sky pillar + abyssal burst
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.9 * Math.sin(it * Math.PI), 155 * (1 - it * 0.3), '#881337', '#f43f5e', '#fecdd3', Math.sin(it * Math.PI) * 0.85, t);
          for (let k = 0; k < 8; k++) {
            drawAnimeRibbon(c, d.x, d.y, a.x, a.y, Math.min(1, it * 1.3), 42 * (k % 2 ? 1 : -1), 12, t * 26 + k, 22, '#dc2626', '#fecdd3', 1 - it * 0.3);
          }
          drawAnimeBurst(c, d.x, d.y, 370 * Math.sin(it * Math.PI), '#dc2626', '#fecdd3', 18, 26);
          drawShockArcs(c, d.x, d.y, 38 + it * 265, 24 + it * 155, it * 2, '#f43f5e', 13 * (1 - it), 1 - it, 7, 4);
          emitSparkNeedles(it, '#fecdd3', '#dc2626', 2.0);
        }
      } else if (n === '사우전드애로우') {
        applySignatureQuake(arenaEl, t, 0.44, 0.92, 19);
        const taBg = isBerserk ? 'rgba(18, 4, 8,' : 'rgba(6, 20, 14,';
        const taFlash = isBerserk ? 'rgba(220, 38, 38, 0.36)' : 'rgba(217, 249, 157, 0.34)';
        const taCol1 = isBerserk ? '#991b1b' : '#84cc16';
        const taCol2 = isBerserk ? '#dc2626' : '#22c55e';
        const taCore = isBerserk ? '#fca5a5' : '#ecfccb';
        const taDark = isBerserk ? '#09090b' : '#4d7c0f';

        c.fillStyle = `${taBg} ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.55) {
          c.fillStyle = taFlash;
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, taCol1, taCol2, 30, Math.sin(t * Math.PI) * 0.72);

        // Phase 1: Glowing hexagonal targeting matrix + seal hovering above target
        const matA = Math.sin(Math.min(1, t / 0.85) * Math.PI);
        drawMagicSeal(c, d.x, 60, 138, 0.36, t * 3, taCol1, taCore, 6, matA * 0.88);
        c.save();
        c.globalCompositeOperation = isBerserk ? 'source-over' : 'lighter';
        c.globalAlpha = matA;
        c.strokeStyle = isBerserk ? '#09090b' : taCol1;
        c.lineWidth = isBerserk ? 5.2 : 3.2;
        for (let hIdx = -3; hIdx <= 3; hIdx++) {
          const hx = d.x + hIdx * 44;
          const hy = 52 + (Math.abs(hIdx) % 2) * 24;
          drawPolygon(c, hx, hy, 26, 6, 0);
          c.stroke();
          if (isBerserk) {
            c.save();
            c.strokeStyle = '#b91c1c';
            c.lineWidth = 2.4;
            c.stroke();
            c.restore();
          }
        }
        c.restore();

        // Phase 2: Barrage of 24 razor arrows raining down from sky matrix
        for (let k = 0; k < 24; k++) {
          const delay = k * 0.018;
          const at = easeOutCubic(clamp01((t - 0.08 - delay) / 0.4));
          if (at > 0.02 && t < 0.88) {
            const colOff = ((k % 7) - 3) * 32 + Math.sin(k * 4.3) * 14;
            const px = lerp(d.x + colOff - 52, d.x + colOff * 0.7, at);
            const py = lerp(52, d.y + 30, at);
            if (isBerserk) {
              c.save();
              c.strokeStyle = '#09090b';
              c.lineWidth = 9;
              c.lineCap = 'round';
              c.beginPath();
              c.moveTo(px - 24, py - 96);
              c.lineTo(px + 8, py + 26);
              c.stroke();
              c.restore();
            }
            drawNeedleCut(c, px - 24, py - 96, px + 8, py + 26, 1, k % 2 ? taCol1 : taCol2, 17, taCore);
          }
        }

        // Phase 3: Ground-seal eruption + light pillar
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.88 * Math.sin(it * Math.PI), 145 * (1 - it * 0.35), taDark, taCol2, taCore, Math.sin(it * Math.PI) * 0.84, t);
          drawAnimeBurst(c, d.x, d.y + 12, 345 * Math.sin(it * Math.PI), taCol1, taCore, 23, 24);
          drawShockArcs(c, d.x, d.y + 32, 38 + it * 265, 18 + it * 96, 0, isBerserk ? '#dc2626' : '#a3e635', 13 * (1 - it), 1 - it, 7, 1);
          drawShockArcs(c, d.x, d.y + 32, 24 + it * 195, 12 + it * 68, 0.4, isBerserk ? '#7f1d1d' : '#4ade80', 9 * (1 - it), 1 - it, 5, 6);
          emitSparkNeedles(it, taCore, taCol1, 1.95);
        }
      } else if (n === '코어퍼니셔') {
        applySignatureQuake(arenaEl, t, 0.54, 0.98, 30);
        const ceBg = isBerserk ? 'rgba(16, 2, 6,' : 'rgba(4, 18, 16,';
        const ceFlash = isBerserk ? 'rgba(239, 68, 68, 0.58)' : 'rgba(236, 252, 203, 0.54)';
        const ceCol1 = isBerserk ? '#991b1b' : '#10b981';
        const ceCol2 = isBerserk ? '#dc2626' : '#a3e635';
        const ceCore = isBerserk ? '#fee2e2' : '#ffffff';

        const z1 = { x: d.x - 140, y: d.y - 102 };
        const z2 = { x: d.x + 140, y: d.y - 102 };
        const z3 = { x: d.x - 140, y: d.y + 102 };
        const z4 = { x: d.x + 140, y: d.y + 102 };
        const zVerts = [z1, z2, z3, z4];
        const strokeZPath = (pts: { x: number; y: number }[]) => {
          c.beginPath();
          c.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) {
            c.lineTo(pts[i].x, pts[i].y);
          }
          c.stroke();
        };

        c.fillStyle = `${ceBg} ${Math.sin(t * Math.PI) * 0.88})`;
        c.fillRect(0, 0, W, H);
        if (t >= 0.53 && t <= 0.66) {
          const flT = (t - 0.53) / 0.13;
          const flAlpha = (1 - flT) * 0.88;
          c.save();
          c.globalAlpha = clamp01(flAlpha);
          c.fillStyle = ceFlash;
          c.fillRect(0, 0, W, H);
          c.restore();
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, ceCol1, ceCol2, 38, Math.sin(t * Math.PI) * 0.82);

        // Phase 1 (0.00 -> 0.34): Core awakening + laser drawing a crisp Z glyph
        if (t < 0.34) {
          const cp = easeOutCubic(Math.min(1, t / 0.24));
          drawMagicSeal(c, a.x, a.y - 24, 118 * cp, 0.8, t * 4, ceCol1, ceCol2, 6, Math.sin(cp * Math.PI));
          drawAnimeBurst(c, a.x, a.y - 24, 145 * cp, ceCol1, isBerserk ? '#fca5a5' : '#ecfccb', Math.floor(t * 22), 16);
          drawShockArcs(c, a.x, a.y - 24, 112 * (1 - cp * 0.4), 112 * (1 - cp * 0.4), t * 9, ceCol2, 7, cp, 6, 3);
        }

        if (t >= 0.04 && t <= 0.34) {
          const zp = clamp01((t - 0.04) / 0.30);
          const seg = zp < 0.34 ? zp / 0.34 : zp < 0.68 ? (zp - 0.34) / 0.34 : (zp - 0.68) / 0.32;
          const beamTip =
            zp < 0.34
              ? { x: lerp(z1.x, z2.x, seg), y: lerp(z1.y, z2.y, seg) }
              : zp < 0.68
                ? { x: lerp(z2.x, z3.x, seg), y: lerp(z2.y, z3.y, seg) }
                : { x: lerp(z3.x, z4.x, seg), y: lerp(z3.y, z4.y, seg) };

          if (zp < 0.99) {
            drawAnimeBeam(c, a, beamTip, 0.36, 40, ceCol1, ceCol2, ceCore);
            drawAnimeBurst(c, beamTip.x, beamTip.y, 44, ceCol2, ceCore, Math.floor(t * 60), 10);
          }

          c.save();
          c.lineCap = 'round';
          c.lineJoin = 'round';
          if (isBerserk) {
            c.strokeStyle = '#09090b';
            c.lineWidth = 28;
            c.beginPath();
            c.moveTo(z1.x, z1.y);
            c.lineTo(lerp(z1.x, z2.x, clamp01(zp / 0.34)), lerp(z1.y, z2.y, clamp01(zp / 0.34)));
            if (zp >= 0.34) {
              const p2 = clamp01((zp - 0.34) / 0.34);
              c.lineTo(lerp(z2.x, z3.x, p2), lerp(z2.y, z3.y, p2));
            }
            if (zp >= 0.68) {
              const p3 = clamp01((zp - 0.68) / 0.32);
              c.lineTo(lerp(z3.x, z4.x, p3), lerp(z3.y, z4.y, p3));
            }
            c.stroke();
          }
          drawNeedleCut(c, z1.x, z1.y, z2.x, z2.y, clamp01(zp / 0.34), isBerserk ? '#b91c1c' : '#4ade80', 26, ceCore);
          if (zp >= 0.34) {
            drawNeedleCut(c, z2.x, z2.y, z3.x, z3.y, clamp01((zp - 0.34) / 0.34), ceCol2, 28, ceCore);
          }
          if (zp >= 0.68) {
            drawNeedleCut(c, z3.x, z3.y, z4.x, z4.y, clamp01((zp - 0.68) / 0.32), isBerserk ? '#b91c1c' : '#4ade80', 26, ceCore);
          }
          c.restore();
        }

        // Phase 2 (0.34 -> 0.54): Completed Z shines intensely before detonating
        if (t > 0.34 && t < 0.56) {
          const shineT = clamp01((t - 0.34) / 0.20);
          const pulse = 0.78 + Math.sin(shineT * Math.PI * 5) * 0.22;
          const intensity = easeOutCubic(shineT);
          const zFade = t > 0.54 ? 1 - (t - 0.54) / 0.02 : 1;

          c.save();
          c.globalAlpha = clamp01(zFade);
          c.lineCap = 'round';
          c.lineJoin = 'round';

          if (isBerserk) {
            c.strokeStyle = '#09090b';
            c.lineWidth = 34 + intensity * 14;
            strokeZPath(zVerts);
          }

          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = ceCol1;
          c.globalAlpha = clamp01(zFade * (0.45 + intensity * 0.45));
          c.lineWidth = (38 + intensity * 36) * pulse;
          strokeZPath(zVerts);

          c.strokeStyle = ceCol2;
          c.globalAlpha = clamp01(zFade * (0.72 + intensity * 0.28));
          c.lineWidth = (20 + intensity * 22) * pulse;
          strokeZPath(zVerts);

          c.strokeStyle = '#ffffff';
          c.globalAlpha = clamp01(zFade * (0.65 + intensity * 0.35));
          c.lineWidth = 8 + intensity * 14;
          strokeZPath(zVerts);

          // Corner star flares + center prism gleam along the shining Z
          for (let v = 0; v < zVerts.length; v++) {
            const pt = zVerts[v];
            const flareR = (28 + intensity * 46) * (0.85 + 0.15 * Math.sin(shineT * Math.PI * 6 + v));
            drawAnimeBurst(c, pt.x, pt.y, flareR, ceCol2, '#ffffff', v * 5 + Math.floor(t * 24), 10);
          }
          drawAnimeBurst(c, d.x, d.y, 44 + intensity * 68, ceCol2, '#ffffff', Math.floor(t * 30), 14);
          c.restore();
        }

        // Phase 3 (0.54 -> 1.00): Single Z-shaped explosion erupting along the entire Z contour
        if (t >= 0.54) {
          const it = clamp01((t - 0.54) / 0.46);
          const expand = easeOutExpo(it);
          const fadeOut = 1 - Math.pow(it, 1.9);
          const scale = 1 + expand * 0.78;
          const zExpVerts = zVerts.map((pt) => ({
            x: d.x + (pt.x - d.x) * scale,
            y: d.y + (pt.y - d.y) * scale,
          }));
          const zExpSegs: [{ x: number; y: number }, { x: number; y: number }][] = [
            [zExpVerts[0], zExpVerts[1]],
            [zExpVerts[1], zExpVerts[2]],
            [zExpVerts[2], zExpVerts[3]],
          ];

          c.save();
          c.lineCap = 'round';
          c.lineJoin = 'round';
          c.globalCompositeOperation = 'lighter';

          // Wide expanding Z blast silhouette
          c.globalAlpha = clamp01(fadeOut * 0.68);
          c.strokeStyle = ceCol1;
          c.lineWidth = 38 + expand * 124;
          strokeZPath(zExpVerts);

          // Brighter inner Z detonation shockwave
          c.globalAlpha = clamp01(fadeOut * 0.9);
          c.strokeStyle = ceCol2;
          c.lineWidth = 20 + expand * 74;
          strokeZPath(zExpVerts);

          // Razor white-hot Z core wave
          c.globalAlpha = clamp01(fadeOut * 0.96);
          c.strokeStyle = ceCore;
          c.lineWidth = Math.max(4, (26 - it * 18) * (1 + expand * 0.6));
          strokeZPath(zExpVerts);

          // Outer expanding Z outline shockwave
          const waveScale = 1.04 + expand * 1.08;
          const zWaveVerts = zVerts.map((pt) => ({
            x: d.x + (pt.x - d.x) * waveScale,
            y: d.y + (pt.y - d.y) * waveScale,
          }));
          c.globalAlpha = clamp01(fadeOut * 0.8);
          c.strokeStyle = '#ffffff';
          c.lineWidth = Math.max(2, 15 * (1 - it));
          strokeZPath(zWaveVerts);
          c.restore();

          // Plumes & bursts distributed strictly along the 3 Z strokes
          for (let sIdx = 0; sIdx < zExpSegs.length; sIdx++) {
            const [sA, sB] = zExpSegs[sIdx];
            const steps = sIdx === 1 ? 5 : 4;
            for (let k = 0; k < steps; k++) {
              const frac = (k + 0.5) / steps;
              const bx = lerp(sA.x, sB.x, frac);
              const by = lerp(sA.y, sB.y, frac);
              drawAnimePlume(
                c,
                bx,
                by,
                (40 + (k % 2) * 14) * (0.65 + it * 0.85),
                isBerserk ? (k % 2 === 0 ? '#180408' : '#7f1d1d') : k % 2 === 0 ? '#064e3b' : '#10b981',
                isBerserk ? '#ef4444' : '#bef264',
                fadeOut * 0.88,
                sIdx * 13 + k * 5
              );
              if (k % 2 === 0) {
                drawAnimeBurst(c, bx, by, (68 + expand * 54) * fadeOut, ceCol2, ceCore, sIdx * 7 + k, 12);
              }
            }
          }
          for (let v = 0; v < zExpVerts.length; v++) {
            drawAnimeBurst(c, zExpVerts[v].x, zExpVerts[v].y, (100 + expand * 80) * fadeOut, ceCol1, '#ffffff', v * 11 + 3, 16);
          }

          emitSparkNeedles(it, isBerserk ? '#fee2e2' : '#ecfccb', ceCol1, 2.45);
        }
      } else if (n === '파워휩') {
        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.14,
          impactT: 0.40,
          returnEnd: 0.78,
          reachRatio: 0.34,
          arcLift: 10,
          slamScale: 1.07,
          tiltDeg: -10,
        });
        applySignatureQuake(arenaEl, t, 0.4, 0.88, 16);
        const pwCol1 = isBerserk ? '#991b1b' : '#16a34a';
        const pwCol2 = isBerserk ? '#dc2626' : '#4ade80';
        const pwCore = isBerserk ? '#fca5a5' : '#ecfccb';
        if (isBerserk) {
          c.fillStyle = `rgba(18, 3, 6, ${Math.sin(t * Math.PI) * 0.56})`;
          c.fillRect(0, 0, W, H);
        }
        const alpha = Math.sin(t * Math.PI);
        const whipP = easeOutExpo(clamp01(t / 0.52));
        for (let k = -1; k <= 1; k++) {
          if (isBerserk) {
            c.save();
            c.strokeStyle = '#09090b';
            c.lineWidth = 14 - Math.abs(k) * 3;
            c.lineCap = 'round';
            c.globalAlpha = alpha * 0.92;
            c.beginPath();
            c.moveTo(a.x, a.y);
            c.quadraticCurveTo(lerp(a.x, d.x, 0.45) + k * 46, lerp(a.y, d.y, 0.45) - 64 + k * 28, lerp(a.x, d.x, whipP), lerp(a.y, d.y, whipP) + k * 14);
            c.stroke();
            c.restore();
          }
          drawAnimeRibbon(c, a.x, a.y, d.x + k * 12, d.y + k * 14, whipP, 38 * (k === 0 ? 1 : -1), 16, t * 24 + k * 1.4, 18, k === 0 ? pwCol2 : pwCol1, pwCore, alpha);
        }
        if (t >= 0.34) {
          const it = (t - 0.34) / 0.66;
          drawAnimeSlashArc(c, d.x, d.y, 138, -0.4, 2.3, 24, clamp01(it * 2.1), pwCol1, pwCore, 0.5);
          drawAnimeBurst(c, d.x, d.y, 230 * Math.sin(it * Math.PI), pwCol2, pwCore, 19, 20);
          drawShockArcs(c, d.x, d.y, 32 + it * 185, 22 + it * 125, -0.2, pwCol2, 10 * (1 - it), 1 - it, 6, 4);
          emitSparkNeedles(it, pwCore, pwCol1, 1.55);
        }
      } else if (n === '거수참') {
        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.22,
          impactT: 0.45,
          returnEnd: 0.84,
          arcLift: 28,
          slamScale: 1.15,
          tiltDeg: 14,
        });
        applySignatureQuake(arenaEl, t, 0.44, 0.94, isCrownedHero ? 26 : 20);
        if (isCrownedHero) {
          // CROWNED SWORD ZACIAN: Exalted Royal Dimension-Splitting Excalibur Cleave
          c.fillStyle = `rgba(4, 10, 32, ${Math.sin(t * Math.PI) * 0.86})`;
          c.fillRect(0, 0, W, H);
          if ((t > 0.34 && t < 0.4) || (t > 0.48 && t < 0.58)) {
            c.fillStyle = t > 0.48 ? 'rgba(254, 249, 195, 0.5)' : 'rgba(186, 230, 253, 0.34)';
            c.fillRect(0, 0, W, H);
          }
          drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#fde047', 38, Math.sin(t * Math.PI) * 0.84);

          // Phase 1 (0..0.46): Towering sacred royal greatsword + golden crown halo + orbiting sword sigils
          if (t < 0.46) {
            const sp = easeOutCubic(t / 0.34);
            drawMagicSeal(c, a.x + 18, a.y + 18, 125 * sp, 0.44, t * 4, '#fde047', '#38bdf8', 8, 0.92);
            drawLightPillar(c, a.x + 24, H, H, 105 * sp, '#0284c7', '#fde047', '#ffffff', 0.65 * sp, t);
            drawFacetedShard(c, a.x + 26, a.y - 20, 315 * sp, 46 * sp, -0.32 + sp * 0.24, '#0284c7', '#fde047', '#ffffff', 0.98);
            drawFacetedShard(c, a.x + 26, a.y - 20, 250 * sp, 22 * sp, -0.32 + sp * 0.24, '#fde047', '#ffffff', '#ffffff', 0.92);
            drawShockArcs(c, a.x + 18, a.y - 24, 75 * sp, 75 * sp, t * 5, '#fde047', 10 * sp, 0.95, 6, 4);
            for (let s = 0; s < 6; s++) {
              const sa = (s / 6) * Math.PI * 2 + t * 7.5;
              const sx = a.x + 18 + Math.cos(sa) * 95 * sp;
              const sy = a.y - 20 + Math.sin(sa) * 62 * sp;
              drawFacetedShard(c, sx, sy, 48 * sp, 10 * sp, sa + Math.PI / 2, '#38bdf8', '#fde047', '#ffffff', 0.9);
            }
            drawAnimeBurst(c, a.x + 20, a.y - 34, 175 * Math.sin(sp * Math.PI), '#fde047', '#ffffff', 15, 20);
          }

          // Phase 2 (0.18..0.88): Quadruple sky-splitting anime Excalibur slashes + screen-spanning judgment cleave
          if (t >= 0.18) {
            const fade = t > 0.84 ? 1 - (t - 0.84) / 0.16 : 1;
            c.save();
            c.globalAlpha = clamp01(fade);
            const sp1 = easeOutExpo(clamp01((t - 0.18) / 0.22));
            drawAnimeSlashArc(c, d.x, d.y, 265, -0.55, 2.75, 58, sp1, '#38bdf8', '#ffffff', 0.46);
            drawNeedleCut(c, d.x - 240, d.y - 185, d.x + 240, d.y + 185, sp1, '#38bdf8', 46, '#ffffff');
            if (t >= 0.28) {
              const sp2 = easeOutExpo(clamp01((t - 0.28) / 0.22));
              drawAnimeSlashArc(c, d.x, d.y, 245, 2.15, 2.65, 52, sp2, '#fde047', '#ffffff', 0.46);
              drawNeedleCut(c, d.x + 235, d.y - 185, d.x - 235, d.y + 185, sp2, '#fde047', 42, '#ffffff');
            }
            if (t >= 0.38) {
              const sp3 = easeOutExpo(clamp01((t - 0.38) / 0.2));
              drawAnimeSlashArc(c, d.x, d.y, 290, 0.05, 2.9, 62, sp3, '#818cf8', '#ffffff', 0.42);
              drawNeedleCut(c, 15, d.y + 12, W - 15, d.y - 18, sp3, '#fde047', 48, '#ffffff');
            }
            if (t >= 0.48) {
              const sp4 = easeOutExpo(clamp01((t - 0.48) / 0.18));
              drawNeedleCut(c, d.x - 20, 12, d.x + 20, H - 12, sp4, '#38bdf8', 44, '#ffffff');
            }
            c.restore();
          }

          // Phase 3 (0.45..1.0): Colossal Royal Judgment Starburst + towering light spire + 4 shock rings
          if (t >= 0.45) {
            const it = (t - 0.45) / 0.55;
            drawLightPillar(c, d.x, H, H, 260 * (1 - it * 0.45), '#0284c7', '#fde047', '#ffffff', Math.sin(it * Math.PI) * 0.88, t);
            drawAnimeBurst(c, d.x, d.y, 430 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 24, 28);
            drawAnimeBurst(c, d.x, d.y, 310 * Math.sin(it * Math.PI), '#fde047', '#ffffff', 17, 20);
            drawShockArcs(c, d.x, d.y, 48 + it * 310, 48 + it * 310, it * 1.8, '#fde047', 16 * (1 - it), 1 - it, 7, 8);
            drawShockArcs(c, d.x, d.y, 34 + it * 240, 34 + it * 240, -it * 2.2, '#38bdf8', 12 * (1 - it), 1 - it, 6, 4);
            drawShockArcs(c, d.x, d.y, 24 + it * 185, 16 + it * 100, 0.15, '#ffffff', 10 * (1 - it), 1 - it, 5, 2);
            emitSparkNeedles(it, '#ffffff', '#fde047', 2.4);
          }
        } else {
          c.fillStyle = `rgba(6, 14, 34, ${Math.sin(t * Math.PI) * 0.84})`;
          c.fillRect(0, 0, W, H);
          if (t > 0.46 && t < 0.56) {
            c.fillStyle = 'rgba(224, 242, 254, 0.42)';
            c.fillRect(0, 0, W, H);
          }
          drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#fde047', 34, Math.sin(t * Math.PI) * 0.78);

          // Phase 1: Zacian's colossal radiant sacred greatsword materializing skyward
          if (t < 0.46) {
            const sp = easeOutCubic(t / 0.38);
            drawFacetedShard(c, a.x + 24, a.y - 10, 265 * sp, 38 * sp, -0.35 + sp * 0.25, '#0284c7', '#fde047', '#ffffff', 0.98);
            drawAnimeBurst(c, a.x + 20, a.y - 30, 150 * Math.sin(sp * Math.PI), '#38bdf8', '#fde047', 11, 18);
          }

          // Phase 2: Gigantic triple crescent greatsword cleave across screen
          if (t >= 0.22) {
            const sp = easeOutExpo(clamp01((t - 0.22) / 0.24));
            const fade = t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1;
            c.save();
            c.globalAlpha = clamp01(fade);
            drawAnimeSlashArc(c, d.x, d.y, 235, -0.5, 2.55, 52, sp, '#38bdf8', '#ffffff', 0.44);
            drawNeedleCut(c, d.x - 215, d.y - 165, d.x + 215, d.y + 165, sp, '#38bdf8', 42, '#ffffff');
            if (t >= 0.34) {
              const sp2 = easeOutExpo(clamp01((t - 0.34) / 0.24));
              drawAnimeSlashArc(c, d.x, d.y, 215, 2.2, 2.4, 46, sp2, '#fde047', '#ffffff', 0.44);
              drawNeedleCut(c, d.x + 205, d.y - 165, d.x - 205, d.y + 165, sp2, '#fde047', 38, '#ffffff');
            }
            c.restore();
          }

          // Phase 3: Titanic royal explosion + light pillar
          if (t >= 0.44) {
            const it = (t - 0.44) / 0.56;
            drawLightPillar(c, d.x, d.y + 44, H * 0.92 * Math.sin(it * Math.PI), 155 * (1 - it * 0.35), '#0284c7', '#38bdf8', '#fef9c3', Math.sin(it * Math.PI) * 0.85, t);
            drawAnimeBurst(c, d.x, d.y, 375 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 19, 26);
            drawShockArcs(c, d.x, d.y, 42 + it * 270, 42 + it * 270, it * 1.6, '#fde047', 14 * (1 - it), 1 - it, 7, 6);
            drawShockArcs(c, d.x, d.y, 28 + it * 195, 28 + it * 195, -it * 2, '#38bdf8', 10 * (1 - it), 1 - it, 5, 2);
            emitSparkNeedles(it, '#ffffff', '#fde047', 2.1);
          }
        }
      } else if (n === '거수탄') {
        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.18,
          impactT: 0.45,
          returnEnd: 0.84,
          arcLift: 20,
          slamScale: 1.16,
          tiltDeg: 10,
        });
        applySignatureQuake(arenaEl, t, 0.44, 0.94, isCrownedHero ? 26 : 20);
        if (isCrownedHero) {
          // CROWNED SHIELD ZAMAZENTA: Imperial Golden Aegis Fortress Supersonic Meteor Bash
          c.fillStyle = `rgba(34, 6, 12, ${Math.sin(t * Math.PI) * 0.86})`;
          c.fillRect(0, 0, W, H);
          if ((t > 0.32 && t < 0.38) || (t > 0.46 && t < 0.58)) {
            c.fillStyle = t > 0.46 ? 'rgba(254, 240, 138, 0.5)' : 'rgba(254, 202, 202, 0.32)';
            c.fillRect(0, 0, W, H);
          }
          drawRadialFocusLines(c, d.x, d.y, W, H, t, '#ef4444', '#fde047', 38, Math.sin(t * Math.PI) * 0.84);

          // Phase 1 & 2 (0..0.54): Imperial faceted golden-crimson Aegis crest + shield-bash motion wake + 4 Mach cones
          if (t < 0.54) {
            const p = easeOutExpo(clamp01((t - 0.12) / 0.33));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 20;
            const wakeA = t > 0.45 ? clamp01(1 - (t - 0.45) / 0.09) : 1;
            drawMotionStreak(c, cx, cy, ang, 88, '#dc2626', '#fde047', 0.95 * wakeA);
            drawFacetedShard(c, cx, cy, 135, 72, ang, '#dc2626', '#fde047', '#ffffff', 0.96 * wakeA);
            drawFacetedShard(c, cx, cy, 110, 56, ang + 0.48, '#f59e0b', '#fef08a', '#ffffff', 0.88 * wakeA);
            drawFacetedShard(c, cx, cy, 110, 56, ang - 0.48, '#f59e0b', '#fef08a', '#ffffff', 0.88 * wakeA);
            for (let mc = 0; mc < 4; mc++) {
              const bx = cx - Math.cos(ang) * (mc * 24);
              const by = cy - Math.sin(ang) * (mc * 24);
              drawShockArcs(c, bx, by, 68 - mc * 10, 152 - mc * 20, ang, mc % 2 === 0 ? '#fde047' : '#ef4444', (16 - mc * 2) * wakeA, (0.96 - mc * 0.14) * wakeA, 5, mc + 2);
            }
            drawAnimeBurst(c, cx, cy, 165 * wakeA, '#fde047', '#ffffff', Math.floor(t * 24), 18);
          }

          // Phase 3 (0.45..1.0): Cataclysmic Aegis Bastion Explosion + triple royal crimson-gold light pillars
          if (t >= 0.45) {
            const it = (t - 0.45) / 0.55;
            for (const offsetX of [-58, 0, 58]) {
              drawLightPillar(c, d.x + offsetX, H, H, offsetX === 0 ? 220 : 108, '#dc2626', '#fde047', '#ffffff', Math.sin(it * Math.PI) * 0.82, t);
            }
            drawAnimeBurst(c, d.x, d.y, 430 * Math.sin(it * Math.PI), '#ef4444', '#ffffff', 25, 28);
            drawAnimeBurst(c, d.x, d.y, 315 * Math.sin(it * Math.PI), '#fde047', '#ffffff', 19, 20);
            drawShockArcs(c, d.x, d.y, 48 + it * 310, 48 + it * 310, it * 1.6, '#fde047', 16 * (1 - it), 1 - it, 7, 7);
            drawShockArcs(c, d.x, d.y, 34 + it * 245, 34 + it * 245, -it * 2.0, '#dc2626', 12 * (1 - it), 1 - it, 6, 4);
            drawShockArcs(c, d.x, d.y, 24 + it * 190, 18 + it * 110, -0.1, '#ffffff', 10 * (1 - it), 1 - it, 5, 2);
            emitSparkNeedles(it, '#fde047', '#ef4444', 2.4);
          }
        } else {
          c.fillStyle = `rgba(28, 6, 10, ${Math.sin(t * Math.PI) * 0.84})`;
          c.fillRect(0, 0, W, H);
          if (t > 0.46 && t < 0.56) {
            c.fillStyle = 'rgba(254, 240, 138, 0.42)';
            c.fillRect(0, 0, W, H);
          }
          drawRadialFocusLines(c, d.x, d.y, W, H, t, '#ef4444', '#fde047', 34, Math.sin(t * Math.PI) * 0.78);

          // Phase 1 & 2: Zamazenta's crimson-gold fortress shield wall ramming forward
          if (t < 0.54) {
            const p = easeOutExpo(clamp01((t - 0.12) / 0.33));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 20;
            const wakeA = t > 0.45 ? clamp01(1 - (t - 0.45) / 0.09) : 1;
            drawMotionStreak(c, cx, cy, ang, 78, '#dc2626', '#fde047', 0.94 * wakeA);
            drawFacetedShard(c, cx, cy, 115, 58, ang, '#dc2626', '#fde047', '#ffffff', 0.95 * wakeA);
            drawShockArcs(c, cx, cy, 58, 128, ang, '#fde047', 15 * wakeA, 0.98 * wakeA, 4, 2);
            drawShockArcs(c, cx - Math.cos(ang) * 28, cy - Math.sin(ang) * 28, 44, 98, ang, '#ef4444', 11 * wakeA, 0.9 * wakeA, 4, 5);
            drawAnimeBurst(c, cx, cy, 145 * wakeA, '#ef4444', '#fde047', Math.floor(t * 22), 16);
          }

          // Phase 3: Fortress impact shockwave & light pillar
          if (t >= 0.44) {
            const it = (t - 0.44) / 0.56;
            drawLightPillar(c, d.x, d.y + 44, H * 0.92 * Math.sin(it * Math.PI), 165 * (1 - it * 0.35), '#b91c1c', '#f59e0b', '#fef9c3', Math.sin(it * Math.PI) * 0.85, t);
            drawAnimeBurst(c, d.x, d.y, 375 * Math.sin(it * Math.PI), '#ef4444', '#ffffff', 20, 26);
            drawShockArcs(c, d.x, d.y, 42 + it * 270, 42 + it * 270, it * 1.4, '#fde047', 14 * (1 - it), 1 - it, 7, 6);
            drawShockArcs(c, d.x, d.y, 28 + it * 195, 28 + it * 195, -it * 1.8, '#dc2626', 10 * (1 - it), 1 - it, 5, 3);
            emitSparkNeedles(it, '#fde047', '#ef4444', 2.1);
          }
        }
      } else if (n === '드래곤에너지') {
        // Regidrago: Crimson-obsidian dragon jaws converging + surging crimson-magenta beam
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 21);
        c.fillStyle = `rgba(30, 4, 18, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(254, 205, 211, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f43f5e', '#e11d48', 32, Math.sin(t * Math.PI) * 0.78);
        if (t < 0.52) {
          const cp = easeOutCubic(t / 0.36);
          drawMagicSeal(c, a.x + 12, a.y, 108 * cp, 0.82, t * 4, '#f43f5e', '#fecdd3', 6, Math.sin(cp * Math.PI));
          drawFacetedShard(c, a.x + 28, a.y - 42 * (1 - cp * 0.4), 165 * cp, 44 * cp, ang - 0.35, '#9f1239', '#f43f5e', '#ffffff', 0.98);
          drawFacetedShard(c, a.x + 28, a.y + 42 * (1 - cp * 0.4), 165 * cp, 44 * cp, ang + 0.35, '#9f1239', '#f43f5e', '#ffffff', 0.98);
          drawAnimeBurst(c, a.x + 18, a.y, 155 * Math.sin(cp * Math.PI), '#e11d48', '#fecdd3', 14, 18);
        }
        if (t >= 0.22 && t < 0.85) {
          const bp = easeOutExpo(clamp01((t - 0.22) / 0.28));
          const bx = lerp(a.x, d.x, bp);
          const by = lerp(a.y, d.y, bp);
          drawAnimeBeam(c, a, { x: bx, y: by }, 0.4, 54, '#9f1239', '#f43f5e', '#ffffff');
          drawAnimeRibbon(c, a.x, a.y, bx, by, 1, 32, 12, t * 26, 72, '#be123c', '#fda4af', 0.98);
          drawAnimeRibbon(c, a.x, a.y, bx, by, -1, 24, 10, -t * 24, 48, '#f43f5e', '#ffffff', 0.92);
        }
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.9 * Math.sin(it * Math.PI), 160 * (1 - it * 0.3), '#9f1239', '#f43f5e', '#ffffff', Math.sin(it * Math.PI) * 0.86, t);
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#e11d48', '#ffffff', 21, 26);
          drawShockArcs(c, d.x, d.y, 42 + it * 270, 42 + it * 270, it * 1.5, '#fb7185', 14 * (1 - it), 1 - it, 7, 5);
          emitSparkNeedles(it, '#ffffff', '#f43f5e', 2.1);
        }
      } else if (n === '썬더프리즌') {
        // Regieleki: High-voltage golden-cyan lightning cage locking around target + discharge
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 21);
        c.fillStyle = `rgba(6, 14, 30, ${Math.sin(t * Math.PI) * 0.85})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(254, 240, 138, 0.44)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#facc15', '#38bdf8', 34, Math.sin(t * Math.PI) * 0.8);
        if (t < 0.65) {
          const lp = easeOutExpo(clamp01(t / 0.44));
          drawMagicSeal(c, d.x, d.y + 24, lerp(195, 78, lp), 0.45, t * 4, '#facc15', '#38bdf8', 6, Math.sin(clamp01(t / 0.65) * Math.PI));
          for (let k = 0; k < 8; k++) {
            const oa = (k / 8) * Math.PI * 2 + t * 2.5;
            const r = lerp(195, 62, lp);
            const sx = d.x + Math.cos(oa) * r;
            const sy = d.y + Math.sin(oa) * r * 0.72;
            const nx = d.x + Math.cos(oa + (Math.PI * 2) / 8) * r;
            const ny = d.y + Math.sin(oa + (Math.PI * 2) / 8) * r * 0.72;
            drawAnimeBolt(c, sx, sy, nx, ny, 16, 8, '#ffffff', '#facc15', 5, k + Math.floor(t * 25), 1);
            drawAnimeBolt(c, d.x, d.y - 210 * (1 - lp), sx, sy, 14, 7, '#e0f2fe', '#38bdf8', 3.8, k + 11, 1);
          }
        }
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.92 * Math.sin(it * Math.PI), 160 * (1 - it * 0.3), '#ca8a04', '#facc15', '#ffffff', Math.sin(it * Math.PI) * 0.86, t);
          drawAnimeBurst(c, d.x, d.y, 375 * Math.sin(it * Math.PI), '#facc15', '#ffffff', 18, 26);
          drawShockArcs(c, d.x, d.y, 40 + it * 260, 40 + it * 260, it * 1.8, '#38bdf8', 13 * (1 - it), 1 - it, 7, 4);
          emitSparkNeedles(it, '#fef08a', '#38bdf8', 2.05);
        }
      } else if (n === '근원의파동') {
        const isPrimalKyogre = Boolean(atk.primal) || atk.id === 10077;
        const ringCount = isPrimalKyogre ? 6 : 5;
        const mixRgb = (aRgb: [number, number, number], bRgb: [number, number, number], f: number) => {
          const cf = clamp01(f);
          return `rgb(${Math.round(lerp(aRgb[0], bRgb[0], cf))}, ${Math.round(lerp(aRgb[1], bRgb[1], cf))}, ${Math.round(lerp(aRgb[2], bRgb[2], cf))})`;
        };

        // Sky-blue -> deep-blue shift + ONE unified giant circular water splash aura covering all water cylinders
        // Primal: direct roaring hydro beams -> colossal water explosion (no tidal waves) -> extended billowing steam
        const deepBlueShift = isPrimalKyogre ? clamp01((t - 0.11) / 0.08) : 0;
        const outerCircleCol = isPrimalKyogre
          ? mixRgb([125, 211, 252], [30, 58, 138], deepBlueShift)
          : '#0284c7';
        const midCircleCol = isPrimalKyogre
          ? mixRgb([186, 230, 253], [29, 78, 216], deepBlueShift)
          : '#38bdf8';
        const innerCircleCol = isPrimalKyogre
          ? mixRgb([224, 242, 254], [96, 165, 250], deepBlueShift)
          : '#e0f2fe';

        drawRadialFocusLines(
          c,
          d.x,
          d.y,
          W,
          H,
          t,
          isPrimalKyogre ? (deepBlueShift > 0.5 ? '#2563eb' : '#7dd3fc') : '#0284c7',
          '#e0f2fe',
          isPrimalKyogre ? 48 : 36,
          Math.sin(t * Math.PI) * (isPrimalKyogre ? 0.88 : 0.72)
        );
        const splashT = isPrimalKyogre ? 0.42 : 0.44;
        if (t >= splashT && t < 0.86) {
          const qt = (t - splashT) / (0.86 - splashT);
          const qAmp = (isPrimalKyogre ? 25 : 11) * Math.pow(1 - qt, 1.15);
          arenaEl.style.transform = `translate(${(Math.sin(t * 195) * qAmp).toFixed(1)}px, ${(Math.cos(t * 235) * qAmp * 0.75).toFixed(1)}px)`;
        } else {
          arenaEl.style.transform = '';
        }

        // Deep Abyssal Ocean Floor Backdrop ("심해 아래")
        const deepSeaEnv = clamp01(Math.sin(t * Math.PI) * 1.24);
        if (deepSeaEnv > 0.01) {
          c.save();
          c.globalAlpha = deepSeaEnv;
          const seaGrad = c.createLinearGradient(0, 0, 0, H);
          seaGrad.addColorStop(0, '#042a4f');
          seaGrad.addColorStop(0.32, '#031d3b');
          seaGrad.addColorStop(0.7, '#021024');
          seaGrad.addColorStop(1, '#010612');
          c.fillStyle = seaGrad;
          c.fillRect(0, 0, W, H);

          // Faint abyssal sunlight shafts descending from high above the ocean surface
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (let ray = 0; ray < 5; ray++) {
            const rxTop = W * (0.1 + ray * 0.2) + Math.sin(t * 2.4 + ray) * 18;
            const rayW = 36 + (ray % 2) * 22;
            const rayGrad = c.createLinearGradient(rxTop, 0, rxTop + 65, H * 0.85);
            rayGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
            rayGrad.addColorStop(0.55, 'rgba(14, 116, 144, 0.1)');
            rayGrad.addColorStop(1, 'rgba(2, 16, 36, 0)');
            c.fillStyle = rayGrad;
            c.beginPath();
            c.moveTo(rxTop - rayW * 0.4, 0);
            c.lineTo(rxTop + rayW * 0.4, 0);
            c.lineTo(rxTop + 95 + rayW, H * 0.88);
            c.lineTo(rxTop + 20 - rayW, H * 0.88);
            c.closePath();
            c.fill();
          }
          c.restore();

          // Deep-sea trench cliff silhouettes & faint abyssal seafloor glow
          c.fillStyle = '#010814';
          c.beginPath();
          c.moveTo(0, H);
          c.lineTo(0, H * 0.78);
          c.lineTo(W * 0.14, H * 0.71);
          c.lineTo(W * 0.28, H * 0.82);
          c.lineTo(W * 0.48, H * 0.76);
          c.lineTo(W * 0.68, H * 0.84);
          c.lineTo(W * 0.86, H * 0.69);
          c.lineTo(W, H * 0.76);
          c.lineTo(W, H);
          c.closePath();
          c.fill();

          const floorGlow = c.createLinearGradient(0, H * 0.72, 0, H);
          floorGlow.addColorStop(0, 'rgba(14, 165, 233, 0)');
          floorGlow.addColorStop(0.65, 'rgba(29, 78, 216, 0.24)');
          floorGlow.addColorStop(1, 'rgba(56, 189, 248, 0.34)');
          c.fillStyle = floorGlow;
          c.fillRect(0, H * 0.72, W, H * 0.28);

          // Drifting deep-sea bubbles & bioluminescent motes
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (let sb = 0; sb < 20; sb++) {
            const bx = ((hash(sb * 11.3) * 0.92 + 0.04) * W) + Math.sin(t * 7 + sb) * 10;
            const by = ((1 - ((hash(sb * 7.9) + t * 0.48) % 1)) * H);
            const br = 2 + (sb % 3) * 1.6;
            c.fillStyle = sb % 3 === 0 ? 'rgba(186, 230, 253, 0.65)' : 'rgba(56, 189, 248, 0.45)';
            c.beginPath();
            c.arc(bx, by, br, 0, Math.PI * 2);
            c.fill();
          }
          c.restore();
          c.restore();
        }
        if (t > splashT - 0.015 && t < splashT + 0.13) {
          c.fillStyle = `rgba(224, 242, 254, ${(1 - Math.abs(t - (splashT + 0.05)) / 0.08) * (isPrimalKyogre ? 0.72 : 0.46)})`;
          c.fillRect(0, 0, W, H);
        }

        const ringSpreadR = isPrimalKyogre ? 136 : 128;
        const ringPositions: Point[] = [];
        for (let k = 0; k < ringCount; k++) {
          const oa = isPrimalKyogre
            ? (k / 6) * Math.PI * 2 + Math.PI / 6
            : -Math.PI * 0.78 + (k / (ringCount - 1)) * Math.PI * 1.56;
          const appear = easeOutCubic(clamp01((t - (isPrimalKyogre ? 0 : k * 0.018)) / 0.12));
          const rad = ringSpreadR * appear;
          ringPositions.push({
            x: Math.max(46, Math.min(W - 46, a.x + Math.cos(oa) * rad)),
            y: Math.max(46, Math.min(H - 46, a.y - 14 + Math.sin(oa) * (rad * (isPrimalKyogre ? 0.88 : 0.8)))),
          });
        }

        const beamEndT = isPrimalKyogre ? 0.46 : 0.59;
        const ringEndT = isPrimalKyogre ? 0.45 : 0.57;

        // 0) ONE Unified Huge Circular Water Splash Aura behind & covering the entire water cylinder array
        if (t < ringEndT) {
          const auraIn = easeOutCubic(clamp01(t / 0.12));
          const auraFadeStart = isPrimalKyogre ? 0.34 : 0.43;
          const auraFade = t > auraFadeStart ? clamp01(1 - (t - auraFadeStart) / (ringEndT - auraFadeStart)) : 1;
          const auraAlpha = auraIn * auraFade;
          if (auraAlpha > 0.02) {
            const aimAng = Math.atan2(d.y - (a.y - 14), d.x - a.x);
            const auraCx = a.x - Math.cos(aimAng) * 18;
            const auraCy = a.y - 14 - Math.sin(aimAng) * 14;
            const unifiedR = (ringSpreadR + (isPrimalKyogre ? 82 : 74) + Math.sin(t * 22) * 8) * (0.42 + 0.58 * auraIn);

            c.save();
            c.translate(auraCx, auraCy);
            c.globalAlpha = clamp01(auraAlpha * 0.94);

            // Deep translucent hydro splash disc covering all cylinder launchers
            const splashGrad = c.createRadialGradient(0, 0, unifiedR * 0.12, 0, 0, unifiedR * 1.08);
            splashGrad.addColorStop(0, isPrimalKyogre ? mixRgb([186, 230, 253], [59, 130, 246], deepBlueShift) : 'rgba(125, 211, 252, 0.45)');
            splashGrad.addColorStop(0.55, isPrimalKyogre ? mixRgb([56, 189, 248], [29, 78, 216], deepBlueShift) : 'rgba(2, 132, 199, 0.55)');
            splashGrad.addColorStop(0.86, isPrimalKyogre ? mixRgb([14, 165, 233], [30, 58, 138], deepBlueShift) : 'rgba(3, 105, 161, 0.42)');
            splashGrad.addColorStop(1, 'rgba(30, 58, 138, 0)');
            c.globalCompositeOperation = 'lighter';
            c.fillStyle = splashGrad;
            c.beginPath();
            c.arc(0, 0, unifiedR * 1.08, 0, Math.PI * 2);
            c.fill();

            // Swirling circular water splash blades enveloping the outer perimeter
            const splashRot = t * 5.2;
            c.save();
            c.rotate(splashRot);
            const bladeCnt = 8;
            for (let b = 0; b < bladeCnt; b++) {
              c.save();
              c.rotate((b / bladeCnt) * Math.PI * 2);
              c.fillStyle = outerCircleCol;
              c.globalAlpha = clamp01(auraAlpha * 0.52);
              c.beginPath();
              c.arc(0, 0, unifiedR * 1.04, -0.22, 0.46);
              c.quadraticCurveTo(unifiedR * 0.68, unifiedR * 0.55, unifiedR * 0.62, unifiedR * 0.14);
              c.arc(0, 0, unifiedR * 0.66, 0.28, -0.18, true);
              c.closePath();
              c.fill();

              // Crisp white seafoam splash crest along each rotating wave rim
              c.strokeStyle = b % 2 === 0 ? '#ffffff' : innerCircleCol;
              c.globalAlpha = clamp01(auraAlpha * 0.88);
              c.lineWidth = 4.5 + (b % 2) * 2;
              c.lineCap = 'round';
              c.beginPath();
              c.arc(0, 0, unifiedR * (0.94 + (b % 2) * 0.06), -0.18, 0.36);
              c.stroke();
              c.restore();
            }
            c.restore();

            // Concentric giant splash ring + radial mist spray droplets around rim
            c.strokeStyle = midCircleCol;
            c.lineWidth = 7.5;
            c.globalAlpha = clamp01(auraAlpha * 0.72);
            c.beginPath();
            c.arc(0, 0, unifiedR * 0.86, 0, Math.PI * 2);
            c.stroke();

            c.strokeStyle = '#ffffff';
            c.lineWidth = 3.2;
            c.globalAlpha = clamp01(auraAlpha * 0.82);
            c.beginPath();
            c.arc(0, 0, unifiedR * 0.96, 0, Math.PI * 2);
            c.stroke();

            // Radiating circular water splash spray spikes & foamy beads
            for (let dIdx = 0; dIdx < 24; dIdx++) {
              const da = (dIdx / 24) * Math.PI * 2 + splashRot * 0.65;
              const pulseR = unifiedR * (0.94 + Math.sin(t * 24 + dIdx * 1.7) * 0.08 + (dIdx % 3) * 0.05);
              const tipR = pulseR + 14 + (dIdx % 4) * 7;
              c.strokeStyle = dIdx % 3 === 0 ? '#ffffff' : midCircleCol;
              c.lineWidth = 2.6;
              c.globalAlpha = clamp01(auraAlpha * 0.85);
              c.beginPath();
              c.moveTo(Math.cos(da) * pulseR * 0.9, Math.sin(da) * pulseR * 0.9);
              c.lineTo(Math.cos(da + 0.08) * tipR, Math.sin(da + 0.08) * tipR);
              c.stroke();

              c.fillStyle = dIdx % 2 === 0 ? '#ffffff' : innerCircleCol;
              c.beginPath();
              c.arc(Math.cos(da + 0.08) * (tipR + 5), Math.sin(da + 0.08) * (tipR + 5), 2.8 + (dIdx % 3) * 1.3, 0, Math.PI * 2);
              c.fill();
            }
            c.restore();
          }
        }

        // 1) Water cylinder launcher rings (no individual behind-ring circular auras—using unified aura above)
        if (t < ringEndT) {
          const ringFadeStart = isPrimalKyogre ? 0.34 : 0.43;
          const ringFade = t > ringFadeStart ? clamp01(1 - (t - ringFadeStart) / (ringEndT - ringFadeStart)) : 1;
          for (let k = 0; k < ringCount; k++) {
            const appear = easeOutCubic(clamp01((t - (isPrimalKyogre ? 0 : k * 0.016)) / 0.12));
            if (appear <= 0.02) continue;
            const rp = ringPositions[k];
            const rRadius = ((isPrimalKyogre ? 52 : 48) + Math.sin(t * 20 + k) * 4) * appear;

            c.save();
            c.globalCompositeOperation = isPrimalKyogre && deepBlueShift > 0.5 ? 'source-over' : 'lighter';
            c.globalAlpha = clamp01(appear * ringFade);

            const lockP = clamp01((t - (0.08 + (isPrimalKyogre ? 0 : k * 0.016))) / 0.14);
            if (lockP > 0 && lockP < 1) {
              c.strokeStyle = isPrimalKyogre ? (deepBlueShift > 0.45 ? '#1d4ed8' : '#bae6fd') : '#bae6fd';
              c.lineWidth = 4.5 * (1 - lockP);
              c.beginPath();
              c.arc(rp.x, rp.y, rRadius * (1 + lockP * 1.5), 0, Math.PI * 2);
              c.stroke();
            }

            if (isPrimalKyogre && deepBlueShift > 0.2) {
              const coreGlow = c.createRadialGradient(rp.x, rp.y, 4, rp.x, rp.y, rRadius * 1.15);
              coreGlow.addColorStop(0, `rgba(29, 78, 216, ${deepBlueShift * 0.55})`);
              coreGlow.addColorStop(0.6, `rgba(30, 58, 138, ${deepBlueShift * 0.42})`);
              coreGlow.addColorStop(1, 'rgba(30, 58, 138, 0)');
              c.fillStyle = coreGlow;
              c.beginPath();
              c.arc(rp.x, rp.y, rRadius * 1.15, 0, Math.PI * 2);
              c.fill();
            }

            c.strokeStyle = outerCircleCol;
            c.lineWidth = isPrimalKyogre ? 12.5 : 11.5;
            c.beginPath();
            c.arc(rp.x, rp.y, rRadius, 0, Math.PI * 2);
            c.stroke();

            c.strokeStyle = midCircleCol;
            c.lineWidth = 5.8;
            c.beginPath();
            c.arc(rp.x, rp.y, rRadius * 0.78, 0, Math.PI * 2);
            c.stroke();

            c.strokeStyle = innerCircleCol;
            c.lineWidth = 2.8;
            c.beginPath();
            c.arc(rp.x, rp.y, rRadius * 0.56, 0, Math.PI * 2);
            c.stroke();
            for (let s = 0; s < 6; s++) {
              const sa = t * 5.5 + k + (s * Math.PI) / 3;
              c.beginPath();
              c.moveTo(rp.x + Math.cos(sa) * (rRadius * 0.44), rp.y + Math.sin(sa) * (rRadius * 0.44));
              c.lineTo(rp.x + Math.cos(sa) * (rRadius * 1.08), rp.y + Math.sin(sa) * (rRadius * 1.08));
              c.stroke();
            }

            drawAnimeBurst(c, rp.x, rp.y, rRadius * 1.12, midCircleCol, innerCircleCol, k + 3, 10, appear * ringFade * 0.85);
            c.restore();
          }
        }

        // 2) Roaring Water Cylinder Beams slamming directly onto the target
        const beamStartT = isPrimalKyogre ? 0.15 : 0.21;
        const beamDur = isPrimalKyogre ? 0.29 : 0.24;
        if (t >= beamStartT && t < beamEndT) {
          for (let k = 0; k < ringCount; k++) {
            const rp = ringPositions[k];
            const wt = clamp01((t - (beamStartT + (isPrimalKyogre ? 0 : k * 0.016))) / beamDur);
            if (wt <= 0.01) continue;
            const reach = easeOutExpo(Math.min(1, wt * 1.25));
            const wx = lerp(rp.x, d.x, reach);
            const wy = lerp(rp.y, d.y, reach);
            const pillarAlpha = wt > 0.78 ? clamp01(1 - (wt - 0.78) / 0.22) : 1;
            const wAng = Math.atan2(d.y - rp.y, d.x - rp.x);
            const pLen = Math.hypot(wx - rp.x, wy - rp.y);

            if (pLen > 4) {
              c.save();
              c.translate(rp.x, rp.y);
              c.rotate(wAng);
              c.globalCompositeOperation = 'lighter';
              c.globalAlpha = clamp01(pillarAlpha * 0.96);

              const halfW = isPrimalKyogre ? 48 : 44;
              const colGrad = c.createLinearGradient(0, -halfW, 0, halfW);
              if (isPrimalKyogre) {
                colGrad.addColorStop(0, 'rgba(30, 58, 138, 0)');
                colGrad.addColorStop(0.16, '#1d4ed8');
                colGrad.addColorStop(0.36, '#3b82f6');
                colGrad.addColorStop(0.5, '#ffffff');
                colGrad.addColorStop(0.64, '#3b82f6');
                colGrad.addColorStop(0.84, '#1d4ed8');
                colGrad.addColorStop(1, 'rgba(30, 58, 138, 0)');
              } else {
                colGrad.addColorStop(0, 'rgba(2, 132, 199, 0)');
                colGrad.addColorStop(0.16, '#0284c7');
                colGrad.addColorStop(0.36, '#38bdf8');
                colGrad.addColorStop(0.5, '#ffffff');
                colGrad.addColorStop(0.64, '#38bdf8');
                colGrad.addColorStop(0.84, '#0284c7');
                colGrad.addColorStop(1, 'rgba(2, 132, 199, 0)');
              }
              c.fillStyle = colGrad;
              c.fillRect(0, -halfW, pLen, halfW * 2);

              c.fillStyle = isPrimalKyogre ? '#dbeafe' : '#e0f2fe';
              c.fillRect(0, -14, pLen, 28);
              c.fillStyle = '#ffffff';
              c.fillRect(0, -6, pLen, 12);

              c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
              c.lineWidth = 2.2;
              for (const sy of [-26, -16, -8, 8, 16, 26]) {
                c.beginPath();
                c.moveTo(0, sy);
                c.lineTo(pLen * 0.96, sy);
                c.stroke();
              }

              for (let sp = 0; sp < 10; sp++) {
                const side = sp % 2 === 0 ? -1 : 1;
                const flowProg = (wt * 2.1 + sp * 0.13) % 1;
                const sx = flowProg * pLen * 0.94;
                const sLen = 28 + (sp % 3) * 18;
                const sy = side * (halfW * 0.72 + Math.sin(flowProg * 9 + sp + t * 18) * 14);
                const syEnd = sy + side * 12;
                c.strokeStyle = sp % 3 === 0 ? '#ffffff' : isPrimalKyogre ? '#60a5fa' : '#7dd3fc';
                c.lineWidth = 2.6 + (sp % 2);
                c.lineCap = 'round';
                c.globalAlpha = clamp01(pillarAlpha * (1 - Math.abs(flowProg - 0.5) * 1.2) * 0.9);
                c.beginPath();
                c.moveTo(sx, sy);
                c.quadraticCurveTo(sx + sLen * 0.5, sy + side * 4, Math.min(pLen, sx + sLen), syEnd);
                c.stroke();
              }

              for (let b = 0; b < 14; b++) {
                const bFlow = (wt * 1.85 + b * 0.087 + k * 0.19) % 1;
                const bx = bFlow * pLen * 0.98;
                const bSide = b % 2 === 0 ? -1 : 1;
                const by = bSide * (halfW * 0.58 + (b % 4) * 9 + Math.sin(bFlow * 12 + b * 1.7 + t * 22) * 10);
                const br = 3.2 + (b % 4) * 2.1;
                c.globalAlpha = clamp01(pillarAlpha * 0.92);
                c.fillStyle = 'rgba(224, 242, 254, 0.35)';
                c.strokeStyle = b % 3 === 0 ? '#ffffff' : isPrimalKyogre ? '#93c5fd' : '#bae6fd';
                c.lineWidth = 1.6;
                c.beginPath();
                c.arc(bx, by, br, 0, Math.PI * 2);
                c.fill();
                c.stroke();
                c.fillStyle = '#ffffff';
                c.beginPath();
                c.arc(bx - br * 0.32, by - br * 0.32, Math.max(1, br * 0.28), 0, Math.PI * 2);
                c.fill();
              }

              c.globalAlpha = clamp01(pillarAlpha * 0.96);
              for (let m = 0; m < 3; m++) {
                const mx = ((wt * 1.6 + m * 0.3) % 1) * 0.88 * pLen;
                c.strokeStyle = m % 2 === 0 ? '#e0f2fe' : isPrimalKyogre ? '#2563eb' : '#0284c7';
                c.lineWidth = 4;
                c.beginPath();
                c.ellipse(mx, 0, 12, halfW + m * 5, 0, 0, Math.PI * 2);
                c.stroke();
              }

              c.strokeStyle = '#ffffff';
              c.lineWidth = 4.5;
              c.beginPath();
              c.ellipse(pLen, 0, 20, halfW + 4, 0, -Math.PI * 0.72, Math.PI * 0.72);
              c.stroke();
              c.restore();

              drawAnimeBurst(c, wx, wy, isPrimalKyogre ? 88 : 74, isPrimalKyogre ? '#2563eb' : '#0284c7', '#ffffff', k * 7 + Math.floor(t * 24), 12, pillarAlpha * 0.9);
            }
          }
        }

        // 3) Massive Water Explosion & (Primal) Longer-Lasting Lingering Steam
        if (t >= splashT) {
          const splashDur = isPrimalKyogre ? 0.36 : 0.56;
          const it = clamp01((t - splashT) / splashDur);
          const splashAlpha = !isPrimalKyogre || it < 1 ? 1 - Math.pow(it, 1.45) : 0;

          if (it < 1) {
            const geyserEnv = easeOutExpo(clamp01(it / 0.22)) * (it > 0.54 ? 1 - (it - 0.54) / 0.46 : 1);
            if (geyserEnv > 0.02) {
              const gH = (isPrimalKyogre ? 470 : 300) * geyserEnv;
              const gW = (isPrimalKyogre ? 156 : 72) * (0.88 + Math.sin(it * 24) * 0.12);
              c.save();
              c.globalCompositeOperation = 'lighter';
              c.globalAlpha = clamp01(geyserEnv * 0.96);
              const gg = c.createLinearGradient(d.x, d.y + 44, d.x, d.y + 44 - gH);
              gg.addColorStop(0, isPrimalKyogre ? '#1e3a8a' : '#0284c7');
              gg.addColorStop(0.42, isPrimalKyogre ? '#2563eb' : '#38bdf8');
              gg.addColorStop(0.82, isPrimalKyogre ? '#93c5fd' : '#e0f2fe');
              gg.addColorStop(1, 'rgba(255,255,255,0.28)');
              c.fillStyle = gg;
              c.beginPath();
              c.moveTo(d.x - gW, d.y + 44);
              c.bezierCurveTo(d.x - gW * 0.85, d.y + 44 - gH * 0.55, d.x - gW * 0.35, d.y + 44 - gH, d.x, d.y + 44 - gH);
              c.bezierCurveTo(d.x + gW * 0.35, d.y + 44 - gH, d.x + gW * 0.85, d.y + 44 - gH * 0.55, d.x + gW, d.y + 44);
              c.closePath();
              c.fill();

              if (isPrimalKyogre) {
                for (const side of [-1, 1] as const) {
                  c.save();
                  c.translate(d.x + side * 44, d.y + 38);
                  c.rotate(side * 0.28);
                  c.fillStyle = gg;
                  c.beginPath();
                  c.moveTo(-gW * 0.45, 0);
                  c.quadraticCurveTo(-gW * 0.3, -gH * 0.55, 0, -gH * 0.78);
                  c.quadraticCurveTo(gW * 0.3, -gH * 0.55, gW * 0.45, 0);
                  c.closePath();
                  c.fill();
                  c.restore();
                }

                // Bright white-cyan hydro impact dome
                const domeR = (68 + it * 165) * geyserEnv;
                const dGrad = c.createRadialGradient(d.x, d.y + 6, 4, d.x, d.y + 6, domeR);
                dGrad.addColorStop(0, '#ffffff');
                dGrad.addColorStop(0.35, '#bae6fd');
                dGrad.addColorStop(0.7, '#2563eb');
                dGrad.addColorStop(1, 'rgba(30, 58, 138, 0)');
                c.fillStyle = dGrad;
                c.beginPath();
                c.arc(d.x, d.y + 6, domeR, 0, Math.PI * 2);
                c.fill();
              }
              c.restore();
            }

            if (isPrimalKyogre) {
              drawAnimeBurst(c, d.x, d.y, 560 * Math.sin(it * Math.PI), '#1d4ed8', '#ffffff', 6, 30, splashAlpha);
              drawAnimeBurst(c, d.x, d.y - 18, 410 * Math.sin(it * Math.PI), '#38bdf8', '#e0f2fe', 19, 22, splashAlpha * 0.92);
              drawShockArcs(c, d.x, d.y + 22, 52 + it * 440, 26 + it * 215, -0.1, '#dbeafe', 20 * (1 - it), splashAlpha, 8, 1);
              drawShockArcs(c, d.x, d.y + 18, 38 + it * 365, 18 + it * 165, 0.24, '#1d4ed8', 15 * (1 - it), splashAlpha, 7, 5);
              drawShockArcs(c, d.x, d.y - 14, 30 + it * 295, 30 + it * 295, -it * 2.5, '#60a5fa', 13 * (1 - it), splashAlpha * 0.9, 6, 9);
              drawShockArcs(c, d.x, d.y - 4, 24 + it * 240, 14 + it * 125, -0.32, '#ffffff', 10 * (1 - it), splashAlpha * 0.85, 5, 13);
            } else {
              drawAnimeBurst(c, d.x, d.y, 355 * Math.sin(it * Math.PI), '#0284c7', '#ffffff', 6, 26, splashAlpha);
              drawShockArcs(c, d.x, d.y + 20, 44 + it * 300, 22 + it * 145, -0.1, '#dbeafe', 18 * (1 - it), splashAlpha, 7, 1);
              drawShockArcs(c, d.x, d.y + 20, 32 + it * 235, 16 + it * 135, 0.22, '#0284c7', 13 * (1 - it), splashAlpha, 6, 5);
              drawShockArcs(c, d.x, d.y - 10, 26 + it * 240, 26 + it * 240, -it * 2.2, '#38bdf8', 11 * (1 - it), splashAlpha * 0.88, 5, 9);
            }

            const plumeCount = isPrimalKyogre ? 48 : 26;
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (let s = 0; s < plumeCount; s++) {
              const sa = -Math.PI * 0.96 + (s / (plumeCount - 1)) * Math.PI * 0.92 + (hash(s * 3.1) - 0.5) * 0.16;
              const spSpd = (isPrimalKyogre ? 275 : 200) + hash(s * 7.3) * (isPrimalKyogre ? 285 : 235);
              const px = d.x + Math.cos(sa) * spSpd * it;
              const py = d.y + 14 + Math.sin(sa) * spSpd * it + 165 * it * it;
              const prevIt = Math.max(0, it - 0.11);
              const tx = d.x + Math.cos(sa) * spSpd * prevIt;
              const ty = d.y + 14 + Math.sin(sa) * spSpd * prevIt + 165 * prevIt * prevIt;
              const size = ((isPrimalKyogre ? 22 : 19) + hash(s * 5.9) * 24) * (1 - it * 0.42);

              c.globalAlpha = clamp01(splashAlpha * 0.95);
              c.strokeStyle = s % 3 === 0 ? '#ffffff' : isPrimalKyogre ? (s % 2 === 0 ? '#60a5fa' : '#1d4ed8') : (s % 2 === 0 ? '#38bdf8' : '#0284c7');
              c.lineWidth = Math.max(2.5, size * 0.54);
              c.lineCap = 'round';
              c.beginPath();
              c.moveTo(tx, ty);
              c.lineTo(px, py);
              c.stroke();

              c.fillStyle = '#ffffff';
              c.beginPath();
              c.arc(px, py, Math.max(2, size * 0.36), 0, Math.PI * 2);
              c.fill();

              if (isPrimalKyogre && s % 4 === 0) {
                drawDiamondCrystal(c, px, py, size * 0.55, sa + it * 4, '#1d4ed8', '#60a5fa', '#ffffff', splashAlpha * 0.9);
              }
            }
            c.restore();

            drawAnimeSlashArc(c, d.x, d.y - 18, isPrimalKyogre ? 310 : 215, -0.45, 2.5, isPrimalKyogre ? 52 : 42, Math.min(1, it * 1.45), isPrimalKyogre ? '#2563eb' : '#0284c7', '#ffffff', 0.48);
            drawAnimeSlashArc(c, d.x, d.y - 6, isPrimalKyogre ? 255 : 175, 0.35, 2.3, isPrimalKyogre ? 38 : 30, Math.min(1, it * 1.6), '#dbeafe', '#ffffff', 0.46);
            if (isPrimalKyogre) {
              drawAnimeSlashArc(c, d.x, d.y - 32, 225, -2.5, 2.2, 34, Math.min(1, it * 1.5), '#38bdf8', '#ffffff', 0.44);
            }
            emitSparkNeedles(it, '#ffffff', isPrimalKyogre ? '#2563eb' : '#0284c7', isPrimalKyogre ? 2.75 : 2.05);
          }

          // Extended lingering steam/vapor after Primal Kyogre's explosion (0.56 .. 1.00 -> ~1.1s rich vapor)
          if (isPrimalKyogre && t >= 0.56) {
            const stP = clamp01((t - 0.56) / 0.44);
            const stFadeIn = clamp01((t - 0.56) / 0.08);
            const stFadeOut = t > 0.90 ? clamp01((1 - t) / 0.10) : 1;
            const steamAlpha = stFadeIn * stFadeOut * 0.96;
            drawSteamClouds(c, d.x, d.y + 2 - stP * 28, stP, 175, steamAlpha);
            drawSteamClouds(c, d.x - 48, d.y + 14 - stP * 34, clamp01(stP * 1.08), 118, steamAlpha * 0.84);
            drawSteamClouds(c, d.x + 48, d.y + 12 - stP * 32, clamp01(stP * 1.08), 118, steamAlpha * 0.84);
            drawSteamClouds(c, d.x - 18, d.y - 24 - stP * 36, clamp01(stP * 1.02), 130, steamAlpha * 0.72);
            drawSteamClouds(c, d.x + 22, d.y - 22 - stP * 36, clamp01(stP * 1.02), 130, steamAlpha * 0.72);
          }
        }
      } else if (n === '단애의칼') {
        const isPrimalGroudon = Boolean(atk.primal) || atk.id === 10078;
        // Both Base & Primal (NO swords):
        // 1) Countless branching ground fractures crawl from Groudon (a) -> Opponent (d)
        // 2) Yellow/gold light pours upward out of the opened cracks
        // 3) Sharp reddish & brown jagged stone spires thrust violently upward directly under the opponent
        //    Primal only: Spires are 1.33x bigger & erupt alongside HUGE roaring flame effects -> slow molten fissures spread across spires -> explosive shatter + COLOSSAL volcanic lava pillar!
        const groundStartX = a.x;
        const groundStartY = Math.min(H - 18, a.y + 28);
        const embedX = d.x;
        const embedY = Math.min(H - 18, d.y + 34);

        const crackEndT = isPrimalGroudon ? 0.28 : 0.38;
        const spireStartT = isPrimalGroudon ? 0.28 : 0.45;
        const slowCrackStartT = 0.45;
        const lavaEruptT = 0.70; // Primal colossal lava pillar detonation

        if (isPrimalGroudon) {
          if (t >= lavaEruptT && t < 0.98) {
            const p = (t - lavaEruptT) / (0.98 - lavaEruptT);
            const quakeAmp = 30 * Math.pow(1 - p, 1.25);
            const rotAmp = 1.35 * Math.pow(1 - p, 1.3);
            arenaEl.style.transform = `translate(${(Math.sin(t * 225) * quakeAmp).toFixed(1)}px, ${(Math.cos(t * 255) * quakeAmp * 0.8).toFixed(1)}px) rotate(${(Math.sin(t * 180) * rotAmp).toFixed(2)}deg)`;
          } else if (t >= slowCrackStartT && t < lavaEruptT) {
            const p = (t - slowCrackStartT) / (lavaEruptT - slowCrackStartT);
            const quakeAmp = 7 + p * 14;
            const rotAmp = 0.3 + p * 0.5;
            arenaEl.style.transform = `translate(${(Math.sin(t * 205) * quakeAmp).toFixed(1)}px, ${(Math.cos(t * 235) * quakeAmp * 0.75).toFixed(1)}px) rotate(${(Math.sin(t * 170) * rotAmp).toFixed(2)}deg)`;
          } else if (t >= spireStartT && t < slowCrackStartT) {
            const p = (t - spireStartT) / (slowCrackStartT - spireStartT);
            const quakeAmp = 18 * (1 - p * 0.35);
            arenaEl.style.transform = `translate(${(Math.sin(t * 230) * quakeAmp).toFixed(1)}px, ${(Math.cos(t * 260) * quakeAmp * 0.72).toFixed(1)}px)`;
          } else {
            const quakeAmp = 4.5 + clamp01(t / crackEndT) * 5.5;
            arenaEl.style.transform = `translate(${(Math.sin(t * 240) * quakeAmp).toFixed(1)}px, ${(Math.cos(t * 270) * quakeAmp * 0.7).toFixed(1)}px)`;
          }
        } else {
          if (t >= spireStartT && t < 0.94) {
            const p = (t - spireStartT) / (0.94 - spireStartT);
            const quakeAmp = 22 * Math.pow(1 - p, 1.35);
            const rotAmp = 0.95 * Math.pow(1 - p, 1.4);
            arenaEl.style.transform = `translate(${(Math.sin(t * 215) * quakeAmp).toFixed(1)}px, ${(Math.cos(t * 245) * quakeAmp * 0.75).toFixed(1)}px) rotate(${(Math.sin(t * 170) * rotAmp).toFixed(2)}deg)`;
          } else if (t < spireStartT) {
            const quakeAmp = 3.8 + clamp01(t / crackEndT) * 6.5;
            arenaEl.style.transform = `translate(${(Math.sin(t * 240) * quakeAmp).toFixed(1)}px, ${(Math.cos(t * 270) * quakeAmp * 0.7).toFixed(1)}px)`;
          } else {
            arenaEl.style.transform = '';
          }
        }

        // Red Volcanic Cavern with Flowing Molten Lava ("화산 아래")
        const volEnv = clamp01(Math.sin(t * Math.PI) * 1.24);
        if (volEnv > 0.01) {
          c.save();
          c.globalAlpha = volEnv;
          const volGrad = c.createLinearGradient(0, 0, 0, H);
          volGrad.addColorStop(0, '#180305');
          volGrad.addColorStop(0.32, '#450a0a');
          volGrad.addColorStop(0.64, '#7f1d1d');
          volGrad.addColorStop(0.84, '#3b0907');
          volGrad.addColorStop(1, '#1a0403');
          c.fillStyle = volGrad;
          c.fillRect(0, 0, W, H);

          // Red caldera heat horizon glow
          const heatGlow = c.createRadialGradient(W * 0.52, H * 0.68, 20, W * 0.52, H * 0.68, W * 0.62);
          heatGlow.addColorStop(0, 'rgba(249, 115, 22, 0.36)');
          heatGlow.addColorStop(0.5, 'rgba(220, 38, 38, 0.24)');
          heatGlow.addColorStop(1, 'rgba(69, 10, 10, 0)');
          c.fillStyle = heatGlow;
          c.fillRect(0, 0, W, H);

          // Jagged dark volcanic cavern ceiling & horizon walls
          c.fillStyle = '#120203';
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(W, 0);
          c.lineTo(W, H * 0.16);
          c.lineTo(W * 0.84, H * 0.08);
          c.lineTo(W * 0.68, H * 0.14);
          c.lineTo(W * 0.5, H * 0.05);
          c.lineTo(W * 0.31, H * 0.13);
          c.lineTo(W * 0.15, H * 0.07);
          c.lineTo(0, H * 0.18);
          c.closePath();
          c.fill();

          // Flowing molten lava streams across the lower volcanic floor
          c.save();
          c.globalCompositeOperation = 'lighter';
          const flowShift = t * 140;
          for (let lv = 0; lv < 3; lv++) {
            const baseY = H * (0.69 + lv * 0.1);
            c.beginPath();
            c.moveTo(0, baseY);
            for (let sx = 0; sx <= W; sx += 28) {
              const sy =
                baseY +
                Math.sin((sx + flowShift * (lv % 2 === 0 ? 1 : -0.8)) * 0.018 + lv * 1.9) * (10 + lv * 3);
              c.lineTo(sx, sy);
            }
            c.strokeStyle = 'rgba(220, 38, 38, 0.72)';
            c.lineWidth = 22 + lv * 6;
            c.lineCap = 'round';
            c.stroke();

            c.strokeStyle = 'rgba(249, 115, 22, 0.82)';
            c.lineWidth = 10 + lv * 3;
            c.stroke();

            c.strokeStyle = 'rgba(254, 240, 138, 0.78)';
            c.lineWidth = 3.5;
            c.stroke();
          }

          // Rising volcanic embers
          for (let em = 0; em < 20; em++) {
            const ex = ((hash(em * 9.7) * 0.94 + 0.03) * W) + Math.sin(t * 10 + em) * 14;
            const ey = (1 - ((hash(em * 5.3) + t * 0.7) % 1)) * H;
            const er = 1.8 + (em % 3) * 1.2;
            c.fillStyle = em % 2 === 0 ? 'rgba(254, 240, 138, 0.88)' : 'rgba(249, 115, 22, 0.78)';
            c.beginPath();
            c.arc(ex, ey, er, 0, Math.PI * 2);
            c.fill();
          }
          c.restore();
          c.restore();
        }
        if (t >= spireStartT - 0.02 && t < spireStartT + 0.09) {
          c.fillStyle = `rgba(254, 240, 138, ${(1 - Math.abs(t - (spireStartT + 0.03)) / 0.06) * 0.56})`;
          c.fillRect(0, 0, W, H);
        }
        if (isPrimalGroudon && t >= lavaEruptT - 0.02 && t < lavaEruptT + 0.11) {
          c.fillStyle = `rgba(254, 240, 138, ${(1 - Math.abs(t - (lavaEruptT + 0.04)) / 0.07) * 0.64})`;
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y + 10, W, H, t, '#ea580c', '#fef08a', 42, Math.sin(t * Math.PI) * 0.58);

        // 1) Countless progressive ground cracks from Groudon -> Defender + Golden light pouring out
        const crackTravel = easeOutCubic(clamp01(t / crackEndT));
        const crackFade = t > (isPrimalGroudon ? 0.88 : 0.86) ? clamp01((1 - t) / 0.14) : 1;
        const yellowPour = easeOutCubic(clamp01((t - (isPrimalGroudon ? 0.08 : 0.12)) / (isPrimalGroudon ? 0.16 : 0.22)));

        // Build deterministic multi-spine & branching spiderweb crack paths from (groundStartX, groundStartY) to (embedX, embedY)
        const crackBranches: Array<{ startFrac: number; endFrac: number; pts: Point[]; width: number }> = [];
        for (let m = 0; m < 5; m++) {
          const laneOff = (m - 2) * 20;
          const pts: Point[] = [];
          const segs = 9;
          for (let i = 0; i <= segs; i++) {
            const f = i / segs;
            const env = Math.sin(f * Math.PI);
            const jag = (hash(m * 17.3 + i * 5.9) - 0.5) * (24 + Math.abs(laneOff) * 0.35) * env;
            pts.push({
              x: lerp(groundStartX, embedX, f) + jag * 0.65,
              y: lerp(groundStartY, embedY, f) + laneOff * env * 0.85 + jag,
            });
          }
          crackBranches.push({ startFrac: m === 2 ? 0 : 0.04 + (m % 2) * 0.05, endFrac: 1.0, pts, width: m === 2 ? 7.2 : 4.4 });
        }
        // 18 radiating secondary fissure veins branching off along the fault corridor
        for (let b = 0; b < 18; b++) {
          const rootFrac = 0.06 + (b / 18) * 0.88;
          const side = b % 2 === 0 ? -1 : 1;
          const baseX = lerp(groundStartX, embedX, rootFrac);
          const baseY = lerp(groundStartY, embedY, rootFrac) + (hash(b * 3.7) - 0.5) * 28;
          const bAng = side * (0.55 + hash(b * 9.1) * 0.9) + (hash(b * 2.3) - 0.5) * 0.35;
          const bLen = 28 + hash(b * 6.7) * 58;
          const midX = baseX + Math.cos(bAng) * bLen * 0.52 + (hash(b * 4.1) - 0.5) * 14;
          const midY = baseY + Math.sin(bAng) * bLen * 0.44 + (hash(b * 8.3) - 0.5) * 12;
          const endX = baseX + Math.cos(bAng + side * 0.18) * bLen;
          const endY = baseY + Math.sin(bAng + side * 0.18) * bLen * 0.55;
          crackBranches.push({
            startFrac: rootFrac,
            endFrac: Math.min(1, rootFrac + 0.14),
            pts: [{ x: baseX, y: baseY }, { x: midX, y: midY }, { x: endX, y: endY }],
            width: 2.6 + (b % 3) * 1.0,
          });
        }

        if (crackFade > 0.02) {
          c.save();
          for (const br of crackBranches) {
            const locProg = clamp01((crackTravel - br.startFrac) / Math.max(0.06, br.endFrac - br.startFrac));
            if (locProg <= 0.01) continue;
            const totalSegs = br.pts.length - 1;
            const exactIdx = locProg * totalSegs;
            const fullSegs = Math.floor(exactIdx);
            const partial = exactIdx - fullSegs;

            const buildSubPath = () => {
              c.beginPath();
              c.moveTo(br.pts[0].x, br.pts[0].y);
              for (let s = 1; s <= Math.min(fullSegs, totalSegs); s++) {
                c.lineTo(br.pts[s].x, br.pts[s].y);
              }
              if (fullSegs < totalSegs && partial > 0.01) {
                const pA = br.pts[fullSegs];
                const pB = br.pts[fullSegs + 1];
                c.lineTo(lerp(pA.x, pB.x, partial), lerp(pA.y, pB.y, partial));
              }
            };

            // Deep dark earth fracture shadow
            c.globalCompositeOperation = 'source-over';
            c.globalAlpha = crackFade * 0.92;
            c.strokeStyle = '#1c0a03';
            c.lineWidth = br.width + 5;
            c.lineJoin = 'round';
            c.lineCap = 'round';
            buildSubPath();
            c.stroke();

            // Glowing yellow-gold energy pouring from inside the cracks
            if (yellowPour > 0.02) {
              c.globalCompositeOperation = 'lighter';
              c.globalAlpha = crackFade * yellowPour * 0.92;
              c.strokeStyle = '#f59e0b';
              c.lineWidth = br.width + 2.5;
              buildSubPath();
              c.stroke();

              c.strokeStyle = '#fef08a';
              c.lineWidth = Math.max(1.5, br.width * 0.68);
              buildSubPath();
              c.stroke();
            }
          }

          // Vertical yellow light ribbons & radiant pools pouring UP from inside the ground cracks
          if (yellowPour > 0.04) {
            const lightFade = t > spireStartT ? clamp01(1 - (t - spireStartT) / 0.24) : 1;
            const beamAlpha = crackFade * yellowPour * lightFade;
            if (beamAlpha > 0.02) {
              c.globalCompositeOperation = 'lighter';
              for (let l = 0; l < 11; l++) {
                const f = 0.08 + (l / 10) * 0.92;
                if (crackTravel < f) continue;
                const reveal = clamp01((crackTravel - f) / 0.12);
                const lx = lerp(groundStartX, embedX, f) + (hash(l * 5.7) - 0.5) * 26;
                const ly = lerp(groundStartY, embedY, f) + (hash(l * 9.3) - 0.5) * 16;
                const rayH = (42 + f * 78 + (l % 3) * 18) * yellowPour * reveal;
                const rayW = (10 + f * 14) * reveal;

                c.globalAlpha = beamAlpha * (0.55 + f * 0.4);
                const rg = c.createLinearGradient(lx, ly + 4, lx, ly - rayH);
                rg.addColorStop(0, '#fef08a');
                rg.addColorStop(0.35, 'rgba(250, 204, 21, 0.72)');
                rg.addColorStop(1, 'rgba(250, 204, 21, 0)');
                c.fillStyle = rg;
                c.beginPath();
                c.moveTo(lx - rayW, ly + 4);
                c.lineTo(lx - rayW * 0.35, ly - rayH);
                c.lineTo(lx + rayW * 0.35, ly - rayH);
                c.lineTo(lx + rayW, ly + 4);
                c.closePath();
                c.fill();
              }

              // Bright golden light erupting beneath the opponent right before the spires rise
              const destGlowP = clamp01((crackTravel - 0.72) / 0.28);
              if (destGlowP > 0.02) {
                const gRad = (95 + destGlowP * 75) * yellowPour;
                const dg = c.createRadialGradient(embedX, embedY, 6, embedX, embedY, gRad);
                dg.addColorStop(0, '#ffffff');
                dg.addColorStop(0.28, '#fef08a');
                dg.addColorStop(0.62, 'rgba(245, 158, 11, 0.65)');
                dg.addColorStop(1, 'rgba(234, 88, 12, 0)');
                c.globalAlpha = beamAlpha * destGlowP * 0.96;
                c.fillStyle = dg;
                c.beginPath();
                c.ellipse(embedX, embedY, gRad * 1.15, gRad * 0.5, 0, 0, Math.PI * 2);
                c.fill();
              }
            }
          }
          c.restore();
        }

        // Helper: Asymmetric sharp faceted Red + Brown rock spire erupting from beneath the defender
        const drawRedBrownRockSpire = (
          bx: number,
          by: number,
          ang: number,
          height: number,
          halfW: number,
          variant: 'red' | 'brown',
          crackProg: number,
          alpha: number,
          seed: number
        ) => {
          if (height <= 4 || alpha <= 0.02) return;
          c.save();
          c.translate(bx, by);
          c.rotate(ang);
          c.globalAlpha = clamp01(alpha);

          const darkCol = variant === 'red' ? '#450a0a' : '#291006';
          const mainCol = variant === 'red' ? '#b91c1c' : '#9a3412';
          const litCol = variant === 'red' ? '#ef4444' : '#c2410c';
          const rimCol = variant === 'red' ? '#fca5a5' : '#fdba74';

          const tipX = (hash(seed * 2.1) - 0.5) * halfW * 0.45;
          const midY = -height * 0.44;
          const shoulderL = -halfW * (0.72 + hash(seed * 3.3) * 0.25);
          const shoulderR = halfW * (0.68 + hash(seed * 4.7) * 0.28);

          // Main dark rocky silhouette
          c.fillStyle = darkCol;
          c.beginPath();
          c.moveTo(-halfW, 8);
          c.lineTo(shoulderL, midY);
          c.lineTo(tipX, -height);
          c.lineTo(shoulderR, midY * 0.9);
          c.lineTo(halfW, 8);
          c.closePath();
          c.fill();

          // Mid terracotta-brown or deep-red right/center chiseled plane
          c.fillStyle = mainCol;
          c.beginPath();
          c.moveTo(-halfW * 0.22, 8);
          c.lineTo(shoulderL * 0.26, midY * 0.96);
          c.lineTo(tipX, -height);
          c.lineTo(shoulderR, midY * 0.9);
          c.lineTo(halfW, 8);
          c.closePath();
          c.fill();

          // Bright sunlit left/center bevel facet
          c.fillStyle = litCol;
          c.beginPath();
          c.moveTo(-halfW * 0.88, 6);
          c.lineTo(shoulderL, midY);
          c.lineTo(tipX, -height);
          c.lineTo(-halfW * 0.1, midY * 0.95);
          c.lineTo(-halfW * 0.18, 6);
          c.closePath();
          c.fill();

          // Sharp crystal ridge & rim highlights
          c.strokeStyle = rimCol;
          c.lineWidth = 2.2;
          c.lineJoin = 'round';
          c.beginPath();
          c.moveTo(shoulderL, midY);
          c.lineTo(tipX, -height);
          c.lineTo(shoulderR, midY * 0.9);
          c.moveTo(tipX, -height);
          c.lineTo(-halfW * 0.14, 6);
          c.stroke();

          // Glowing base heat under spire
          const baseGlow = c.createLinearGradient(0, 10, 0, -height * 0.34);
          baseGlow.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
          baseGlow.addColorStop(0.55, 'rgba(249, 115, 22, 0.35)');
          baseGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
          c.fillStyle = baseGlow;
          c.beginPath();
          c.moveTo(-halfW, 8);
          c.lineTo(-halfW * 0.65, -height * 0.34);
          c.lineTo(halfW * 0.65, -height * 0.34);
          c.lineTo(halfW, 8);
          c.closePath();
          c.fill();

          // Primal slow molten fissures creeping across the giant rock spire before shattering
          if (crackProg > 0.01) {
            const cPaths = [
              { s: 0.0, pts: [[0, -height * 0.08], [-halfW * 0.36, -height * 0.28], [halfW * 0.22, -height * 0.5], [-halfW * 0.18, -height * 0.72]] },
              { s: 0.22, pts: [[halfW * 0.26, -height * 0.14], [-halfW * 0.16, -height * 0.38], [halfW * 0.34, -height * 0.62]] },
              { s: 0.45, pts: [[-halfW * 0.28, -height * 0.22], [halfW * 0.18, -height * 0.44], [-halfW * 0.06, -height * 0.84]] },
            ];
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (const cp of cPaths) {
              const segP = clamp01((crackProg - cp.s) / 0.55);
              if (segP <= 0.02) continue;
              const segTotal = cp.pts.length - 1;
              const exact = segP * segTotal;
              const full = Math.floor(exact);
              const sub = exact - full;
              const drawCrackLine = () => {
                c.beginPath();
                c.moveTo(cp.pts[0][0], cp.pts[0][1]);
                for (let idx = 1; idx <= Math.min(full, segTotal); idx++) {
                  c.lineTo(cp.pts[idx][0], cp.pts[idx][1]);
                }
                if (full < segTotal && sub > 0.01) {
                  c.lineTo(lerp(cp.pts[full][0], cp.pts[full + 1][0], sub), lerp(cp.pts[full][1], cp.pts[full + 1][1], sub));
                }
              };
              c.strokeStyle = '#f97316';
              c.lineWidth = 4.6 + crackProg * 3.2;
              c.lineCap = 'round';
              c.globalAlpha = clamp01(alpha * 0.92);
              drawCrackLine();
              c.stroke();

              c.strokeStyle = '#fef9c3';
              c.lineWidth = 1.8 + crackProg * 1.6;
              c.globalAlpha = clamp01(alpha);
              drawCrackLine();
              c.stroke();
            }
            c.restore();
          }

          c.restore();
        };

        const spireScale = isPrimalGroudon ? 1.33 : 1.0;
        const singleSpire = {
          ox: 0,
          oy: 10,
          ang: 0.03,
          h: 228 * spireScale,
          w: 52 * spireScale,
          variant: 'red' as const,
        };

        // 2) ONE Single Sharp Reddish-Brown Stone Spire erupting directly beneath the defender!
        const showSpires =
          t >= spireStartT && (!isPrimalGroudon || t < lavaEruptT + 0.08);
        if (showSpires) {
          const spireAge = t - spireStartT;
          const spireFade = isPrimalGroudon
            ? t >= lavaEruptT
              ? clamp01(1 - (t - lavaEruptT) / 0.08)
              : 1
            : t > 0.84
              ? clamp01((1 - t) / 0.16)
              : 1;
          const slowCrackP = isPrimalGroudon && t >= slowCrackStartT
            ? clamp01((t - slowCrackStartT) / (lavaEruptT - slowCrackStartT))
            : 0;
          const tremorX = slowCrackP > 0.05 ? Math.sin(t * 280) * (1.5 + slowCrackP * 4.5) : 0;

          const riseP = easeOutExpo(clamp01(spireAge / 0.11));
          if (riseP > 0.01) {
            drawRedBrownRockSpire(
              embedX + singleSpire.ox + tremorX,
              embedY + singleSpire.oy,
              singleSpire.ang,
              singleSpire.h * riseP,
              singleSpire.w,
              singleSpire.variant,
              slowCrackP,
              spireFade,
              7
            );
          }

          // Swirling dust clouds + orange-gold shock burst as the stone spires smash up through the ground
          const eruptBurstP = clamp01(spireAge / 0.26);
          if (eruptBurstP < 1) {
            drawAnimeBurst(c, embedX, embedY - 12, (isPrimalGroudon ? 400 : 320) * Math.sin(eruptBurstP * Math.PI), '#ea580c', '#fef08a', 19, 22, (1 - eruptBurstP) * spireFade);
            drawShockArcs(c, embedX, embedY + 4, 34 + eruptBurstP * (isPrimalGroudon ? 310 : 240), 16 + eruptBurstP * 92, 0, '#fbbf24', 14 * (1 - eruptBurstP), (1 - eruptBurstP) * spireFade, 6, 3);
            for (let dIdx = 0; dIdx < 10; dIdx++) {
              const side = dIdx % 2 === 0 ? -1 : 1;
              const dxOff = side * (26 + (dIdx % 5) * 30 + eruptBurstP * 68);
              const dyOff = 10 - (dIdx % 3) * 18 - eruptBurstP * 26;
              drawAnimePlume(
                c,
                embedX + dxOff,
                embedY + dyOff,
                (26 + (dIdx % 4) * 10) * (isPrimalGroudon ? 1.28 : 1.0) * (1 - eruptBurstP * 0.45),
                'rgba(120, 74, 48, 0.72)',
                'rgba(214, 180, 148, 0.56)',
                (1 - eruptBurstP) * spireFade * 0.85,
                dIdx + 3
              );
            }
          }

          // Base Groudon impact sparks & flying chips on spire eruption
          if (!isPrimalGroudon) {
            const bit = clamp01(spireAge / (1 - spireStartT));
            for (let r = 0; r < 18; r++) {
              const ra = -Math.PI * 0.94 + (r / 17) * Math.PI * 0.88 + (hash(r * 4.3) - 0.5) * 0.16;
              const rSpd = 185 + hash(r * 8.1) * 225;
              const rx = embedX + Math.cos(ra) * rSpd * bit;
              const ry = embedY - 10 + Math.sin(ra) * rSpd * bit + 180 * bit * bit;
              const rSize = 14 + hash(r * 6.7) * 16;
              const rAlpha = clamp01(1 - Math.pow(bit, 2.0));
              drawFacetedShard(c, rx, ry, rSize, rSize * 0.72, ra + bit * 7, '#431407', r % 2 === 0 ? '#dc2626' : '#c2410c', '#fbbf24', rAlpha);
            }
            emitSparkNeedles(bit, '#fef08a', '#ea580c', 2.0);
          }
        }

        // 3) Primal Groudon Final Phase: Cracked Spires Shatter -> COLOSSAL WIDE Volcanic Lava Pillar + Blazing Flames!
        if (isPrimalGroudon && t >= lavaEruptT) {
          const it = clamp01((t - lavaEruptT) / (1 - lavaEruptT));
          const pillarEnv = easeOutExpo(clamp01(it / 0.18)) * (it > 0.68 ? 1 - (it - 0.68) / 0.32 : 1);

          // Shattered red & brown rock spire fragments flying outward
          for (let s = 0; s < 22; s++) {
            const sa = -Math.PI * 0.94 + (s / 21) * Math.PI * 0.88 + (hash(s * 3.9) - 0.5) * 0.2;
            const sSpd = 230 + hash(s * 7.7) * 290;
            const sx = embedX + ((s % 5) - 2) * 26 + Math.cos(sa) * sSpd * it;
            const sy = embedY - 28 + Math.sin(sa) * sSpd * it + 195 * it * it;
            const sLen = 26 + hash(s * 5.1) * 24;
            const sAlpha = clamp01(1 - Math.pow(it, 1.9));
            drawFacetedShard(
              c,
              sx,
              sy,
              sLen,
              sLen * 0.62,
              sa + it * (s % 2 === 0 ? 10 : -10),
              '#431407',
              s % 2 === 0 ? '#dc2626' : '#b45309',
              '#fef08a',
              sAlpha
            );
          }

          // Wide molten magma caldera glow & ash smoke
          const domeR = (118 + it * 320) * pillarEnv;
          if (domeR > 4) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = clamp01(pillarEnv * 0.96);
            const poolGrad = c.createRadialGradient(embedX, embedY + 6, 18, embedX, embedY + 6, 450 * pillarEnv);
            poolGrad.addColorStop(0, '#fef08a');
            poolGrad.addColorStop(0.32, '#f97316');
            poolGrad.addColorStop(0.68, '#b91c1c');
            poolGrad.addColorStop(1, 'rgba(69, 10, 10, 0)');
            c.fillStyle = poolGrad;
            c.beginPath();
            c.ellipse(embedX, embedY + 6, 450 * pillarEnv, 92 * pillarEnv, 0, 0, Math.PI * 2);
            c.fill();
            c.restore();
          }

          // COLOSSAL EXTRA-WIDE central Lava Pillar + broad volcanic vents soaring high off-screen
          if (pillarEnv > 0.02) {
            const lavaPillars = [
              { ox: 0, oy: 12, ang: 0, baseH: Math.max(620, H * 1.2), baseW: 278, delay: 0 },
              { ox: -118, oy: 14, ang: -0.075, baseH: 525, baseW: 152, delay: 0.016 },
              { ox: 118, oy: 14, ang: 0.075, baseH: 525, baseW: 152, delay: 0.016 },
              { ox: -222, oy: 10, ang: -0.15, baseH: 430, baseW: 112, delay: 0.038 },
              { ox: 222, oy: 10, ang: 0.15, baseH: 430, baseW: 112, delay: 0.038 },
            ];
            for (const g of lavaPillars) {
              const gEnv = easeOutExpo(clamp01((it - g.delay) / 0.18)) * (it > 0.68 ? 1 - (it - 0.68) / 0.32 : 1);
              if (gEnv <= 0.02) continue;
              const gh = g.baseH * gEnv;
              const gw = g.baseW * gEnv;
              c.save();
              c.translate(embedX + g.ox, embedY + g.oy);
              c.rotate(g.ang);
              c.globalCompositeOperation = 'lighter';
              c.globalAlpha = clamp01(gEnv * 0.98);
              const lg = c.createLinearGradient(0, 0, 0, -gh);
              lg.addColorStop(0, '#7f1d1d');
              lg.addColorStop(0.26, '#dc2626');
              lg.addColorStop(0.62, '#f97316');
              lg.addColorStop(0.9, '#fef08a');
              lg.addColorStop(1, 'rgba(254, 240, 138, 0.2)');
              c.fillStyle = lg;
              c.beginPath();
              const segs = 12;
              c.moveTo(-gw * 1.18, 0);
              for (let i = 1; i <= segs; i++) {
                const f = i / segs;
                const py = -f * gh;
                const wave = Math.sin(f * 10 - t * 40 + g.ox) * 20;
                c.lineTo(-gw * (1.16 - f * 0.16) + wave, py);
              }
              for (let i = segs; i >= 0; i--) {
                const f = i / segs;
                const py = -f * gh;
                const wave = Math.cos(f * 10 - t * 40 + g.ox) * 20;
                c.lineTo(gw * (1.16 - f * 0.16) + wave, py);
              }
              c.closePath();
              c.fill();

              c.fillStyle = '#fef9c3';
              c.beginPath();
              c.moveTo(-gw * 0.58, 0);
              c.quadraticCurveTo(-gw * 0.38, -gh * 0.58, 0, -gh * 0.98);
              c.quadraticCurveTo(gw * 0.38, -gh * 0.58, gw * 0.58, 0);
              c.closePath();
              c.fill();
              c.restore();
            }

            // Erupting blazing flames surging out together with the wide volcanic lava pillar!
            for (let f = 0; f < 36; f++) {
              const frac = (f % 8) / 7;
              const fy = embedY + 4 - frac * (520 * pillarEnv);
              const side = f % 2 === 0 ? -1 : 1;
              const fx = embedX + side * (22 + (f % 6) * 52 + Math.sin(t * 28 + f) * 44);
              drawAnimeFlame(
                c,
                fx,
                fy,
                (56 + (f % 4) * 16) * pillarEnv,
                side * 0.24,
                t * 34 + f * 1.6,
                '#991b1b',
                '#ea580c',
                '#fef08a',
                pillarEnv * 0.98
              );
            }
            for (let r = 0; r < 6; r++) {
              const ang = -Math.PI * 0.9 + (r / 5) * Math.PI * 0.8;
              const rDist = 90 + it * 195;
              drawAnimeRibbon(
                c,
                embedX,
                embedY,
                embedX + Math.cos(ang) * rDist,
                embedY + Math.sin(ang) * rDist,
                1,
                16,
                9,
                t * 26 + r,
                14,
                '#f97316',
                '#fef08a',
                pillarEnv * 0.88
              );
            }
          }

          // Molten magma bombs & shockwaves
          for (let r = 0; r < 18; r++) {
            const ra = -Math.PI * 0.94 + (r / 17) * Math.PI * 0.88 + (hash(r * 4.3) - 0.5) * 0.16;
            const rSpd = 225 + hash(r * 8.1) * 265;
            const oxShift = ((r % 5) - 2) * 48;
            const rx = embedX + oxShift + Math.cos(ra) * rSpd * it;
            const ry = embedY - 12 + Math.sin(ra) * rSpd * it + 210 * it * it;
            const prevIt = Math.max(0, it - 0.09);
            const px = embedX + oxShift + Math.cos(ra) * rSpd * prevIt;
            const py = embedY - 12 + Math.sin(ra) * rSpd * prevIt + 210 * prevIt * prevIt;
            const bAlpha = clamp01(1 - Math.pow(it, 2.0));
            drawAnimeRibbon(c, px, py, rx, ry, 1, 7, 8, t * 22 + r, 10, '#dc2626', '#fef08a', bAlpha * 0.88);
            drawSphereOrb(c, rx, ry, 12 + (r % 3) * 4, '#991b1b', '#f97316', '#fef08a', bAlpha);
          }

          drawAnimeBurst(c, embedX, embedY - 16, 540 * Math.sin(it * Math.PI), '#ea580c', '#fef08a', 23, 32);
          drawShockArcs(c, embedX, embedY + 4, 58 + it * 420, 24 + it * 150, 0, '#fbbf24', 18 * (1 - it), 1 - it, 7, 4);
          drawShockArcs(c, embedX, embedY - 8, 40 + it * 340, 20 + it * 120, 0.14, '#dc2626', 14 * (1 - it), 1 - it, 6, 8);
          emitSparkNeedles(it, '#fef08a', '#ea580c', 2.7);
        }
      } else if (n === '화룡점정') {
        if (dragonGalaxyBg) {
          dragonGalaxyBg.style.opacity = clamp01(Math.sin(t * Math.PI) * 1.25).toFixed(3);
        }
        // Ascend Rayquaza into the stratosphere & vanish until the diving dragon impacts!
        if (atkEl) {
          if (t < 0.14) {
            const up = easeOutCubic(t / 0.14);
            const fadeOut = 1 - clamp01((t - 0.04) / 0.1);
            atkEl.style.opacity = String(fadeOut);
            atkEl.style.transform = `translateY(${(-185 * up).toFixed(1)}px) scale(${(1 - 0.38 * up).toFixed(3)})`;
          } else if (t < 0.44) {
            atkEl.style.opacity = '0';
            atkEl.style.transform = 'translateY(-205px) scale(0.6)';
          } else {
            const ret = easeOutCubic(clamp01((t - 0.44) / 0.22));
            atkEl.style.opacity = String(ret);
            atkEl.style.transform = `translateY(${(-85 * (1 - ret)).toFixed(1)}px) scale(${(0.82 + 0.18 * ret).toFixed(3)})`;
          }
        }

        // Real earthquake shake when the colossal Dragon Silhouette slams & explodes
        if (t >= 0.44 && t < 0.96) {
          const qp = (t - 0.44) / 0.52;
          const qAmp = 21 * Math.pow(1 - qp, 1.3);
          arenaEl.style.transform = `translate(${(Math.sin(t * 220) * qAmp).toFixed(1)}px, ${(Math.cos(t * 255) * qAmp * 0.78).toFixed(1)}px)`;
        } else {
          arenaEl.style.transform = '';
        }

        const nebulaAlpha = Math.sin(t * Math.PI);
        const nebGrad = c.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.12, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
        nebGrad.addColorStop(0, `rgba(6, 78, 59, ${(nebulaAlpha * 0.14).toFixed(3)})`);
        nebGrad.addColorStop(0.55, `rgba(15, 23, 42, ${(nebulaAlpha * 0.28).toFixed(3)})`);
        nebGrad.addColorStop(1, `rgba(2, 6, 23, ${(nebulaAlpha * 0.46).toFixed(3)})`);
        c.fillStyle = nebGrad;
        c.fillRect(0, 0, W, H);
        // Twinkling deep-space stars across the galaxy sky
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let gs = 0; gs < 22; gs++) {
          const gx = hash(gs * 13.7 + 2) * W;
          const gy = hash(gs * 19.3 + 5) * H * 0.76;
          const tw = nebulaAlpha * (0.45 + 0.55 * Math.sin(t * 14 + gs * 1.9));
          drawGlintStar(
            c,
            gx,
            gy,
            4 + (gs % 3) * 2.8,
            gs * 0.7,
            gs % 3 === 0 ? '#a7f3d0' : gs % 3 === 1 ? '#fde68a' : '#bfdbfe',
            '#ffffff',
            clamp01(tw * 0.85)
          );
        }
        c.restore();
        if ((t > 0.43 && t < 0.48) || (t > 0.49 && t < 0.62)) {
          c.fillStyle =
            t > 0.52
              ? 'rgba(220, 252, 231, 0.48)'
              : 'rgba(254, 249, 195, 0.38)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#22c55e', '#fde047', 42, Math.sin(t * Math.PI) * 0.55);

        // Phase 1: Rayquaza ascending emerald-gold stratosphere cyclone + lingering STARLIGHT AFTERIMAGES (별빛 잔상)
        if (t < 0.38) {
          const cp = easeOutCubic(clamp01(t / 0.28));
          const starEnv = t < 0.2 ? easeOutCubic(t / 0.2) : clamp01(1 - (t - 0.2) / 0.18);
          const climbY = a.y - 195 * cp;

          // Radiant astral pillar along the ascent path
          drawLightPillar(c, a.x, a.y + 34, 235 * cp, 64 * starEnv, '#10b981', '#fde047', '#ffffff', starEnv * 0.72, t);

          // Ground takeoff shockwave & billow clouds
          if (t < 0.24) {
            const gt = t / 0.24;
            drawShockArcs(c, a.x, a.y + 26, 20 + gt * 95, 10 + gt * 36, 0, '#4ade80', 7 * (1 - gt), 1 - gt, 5, 2);
            for (let p = 0; p < 4; p++) {
              const pa = (p / 4) * Math.PI * 2 + 0.4;
              drawAnimePlume(
                c,
                a.x + Math.cos(pa) * (18 + gt * 42),
                a.y + 18 - gt * 24,
                (16 + (p % 2) * 7) * (1 - gt * 0.3),
                '#065f46',
                '#a7f3d0',
                (1 - gt) * 0.65,
                p * 7 + 3
              );
            }
          }

          // Dual spiraling emerald & gold cyclones
          for (let k = -1; k <= 1; k++) {
            drawAnimeRibbon(
              c,
              a.x + k * 24,
              a.y + 42,
              a.x + k * 12,
              climbY,
              1,
              36,
              12,
              t * 34 + k,
              26,
              k % 2 === 0 ? '#22c55e' : '#eab308',
              '#fef08a',
              0.94 * starEnv
            );
          }

          // Lingering upward chevron afterimages (ghostly emerald-gold dragon ascent trail)
          for (let g = 0; g < 7; g++) {
            const delay = g * 0.022;
            const gt = clamp01((t - delay) / 0.34);
            if (gt <= 0 || gt >= 1) continue;
            const gAlpha = Math.sin(gt * Math.PI) * (0.72 - g * 0.07);
            const gx = a.x + Math.sin(g * 2.1 + t * 14) * 16;
            const gy = lerp(a.y + 16, a.y - 205, easeOutCubic(g / 6.5 * cp + gt * 0.18));
            const gw = 26 - g * 2.2;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = clamp01(gAlpha);
            c.fillStyle = g % 2 === 0 ? '#4ade80' : '#fde047';
            c.beginPath();
            c.moveTo(gx, gy - 26);
            c.lineTo(gx + gw, gy + 12);
            c.lineTo(gx + gw * 0.42, gy + 2);
            c.lineTo(gx, gy - 10);
            c.lineTo(gx - gw * 0.42, gy + 2);
            c.lineTo(gx - gw, gy + 12);
            c.closePath();
            c.fill();
            c.restore();
          }

          // Twinkling Starlight Afterimage Trail (별빛 잔상: 4-point glints + 5-point celestial stars + stardust)
          for (let s = 0; s < 16; s++) {
            const sFrac = s / 15;
            const sAppear = sFrac * 0.14;
            const st = clamp01((t - sAppear) / 0.24);
            if (st <= 0 || st >= 1) continue;
            const twinkle = Math.sin(st * Math.PI) * (0.65 + 0.35 * Math.sin(t * 48 + s * 2.1));
            const sx = a.x + (hash(s * 7.3) - 0.5) * 68 + Math.sin(t * 16 + s) * 7;
            const sy = lerp(a.y + 24, a.y - 210, sFrac) - st * 18;
            const sCol = s % 3 === 0 ? '#fde047' : s % 3 === 1 ? '#86efac' : '#67e8f9';
            const rStar = (8 + hash(s * 3.9) * 11) * (0.6 + twinkle * 0.65);

            if (s % 2 === 0) {
              drawFivePointStar(c, sx, sy, rStar, rStar * 0.42, t * 5 + s, sCol, '#ffffff', twinkle * 0.96);
            } else {
              drawGlintStar(c, sx, sy, rStar * 1.25, -t * 6 + s, sCol, '#ffffff', twinkle * 0.95);
            }

            // Tiny luminous stardust diamond flecks around each starlight afterimage
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = clamp01(twinkle * 0.78);
            c.fillStyle = '#fef9c3';
            c.beginPath();
            c.arc(sx + Math.cos(s * 1.9) * 12, sy + Math.sin(s * 2.3) * 10, 2.2, 0, Math.PI * 2);
            c.fill();
            c.restore();
          }

          drawAnimeBurst(c, a.x, lerp(a.y, a.y - 95, cp), 135 * starEnv, '#4ade80', '#ffffff', 11, 14);
        }

        // Phase 2: Majestic Mega Rayquaza Dragon Silhouette diving straight down & impaling into defender!
        const startX = a.x;
        const startY = Math.max(42, a.y - 128);
        const endX = d.x;
        const endY = d.y + 16;
        const diveAng = Math.atan2(endY - startY, endX - startX);
        if (t >= 0.14 && t < 0.65) {
          const reach = t < 0.44 ? easeOutExpo((t - 0.14) / 0.3) : 1;
          const cx = lerp(startX, endX, reach);
          const cy = lerp(startY, endY, reach);
          const fadeOut = t > 0.52 ? clamp01(1 - (t - 0.52) / 0.13) : 1;
          const impaleShakeX = t >= 0.44 ? Math.sin(t * 215) * 6.5 * fadeOut : 0;
          const impaleShakeY = t >= 0.44 ? Math.cos(t * 245) * 4.5 * fadeOut : 0;

          // Triple blazing atmospheric reentry comet ribbons behind the diving dragon
          drawAnimeRibbon(c, startX, startY, cx, cy, 1, 28, 14, t * 34, 48, '#16a34a', '#fef08a', 0.96 * fadeOut);
          drawAnimeRibbon(c, startX, startY, cx, cy, -1, 20, 11, -t * 30, 30, '#4ade80', '#ffffff', 0.92 * fadeOut);
          drawAnimeRibbon(c, startX, startY, cx, cy, 1, 14, 7, t * 44, 18, '#facc15', '#ffffff', 0.85 * fadeOut);

          // Starlight sparks peeling off the dragon's wake along the dive line
          for (let m = 0; m < 8; m++) {
            const mf = (m + 0.5) / 8;
            const mx = lerp(startX, cx, mf) + Math.sin(m * 4.1 + t * 30) * 18;
            const my = lerp(startY, cy, mf) + Math.cos(m * 3.7 + t * 26) * 14;
            drawGlintStar(c, mx, my, (10 + (m % 3) * 4) * fadeOut, t * 8 + m, m % 2 === 0 ? '#fde047' : '#86efac', '#ffffff', 0.85 * fadeOut);
          }

          // Draw Sculpted Rayquaza Dragon Silhouette oriented along diveAng (Mega vs Normal Rayquaza)
          const isMegaRayDragon = Boolean(atk.mRay) || atk.id === 10079;
          c.save();
          c.translate(cx + impaleShakeX, cy + impaleShakeY);
          c.rotate(diveAng);
          c.globalAlpha = fadeOut;

          // Outer emerald-gold aura halo behind the dragon
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = (isMegaRayDragon ? 0.42 : 0.34) * fadeOut;
          const auraG = c.createRadialGradient(-20, 0, 10, -25, 0, isMegaRayDragon ? 132 : 118);
          auraG.addColorStop(0, '#fde047');
          auraG.addColorStop(0.45, '#22c55e');
          auraG.addColorStop(1, 'transparent');
          c.fillStyle = auraG;
          c.beginPath();
          c.ellipse(-28, 0, isMegaRayDragon ? 138 : 124, isMegaRayDragon ? 66 : 52, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();

          if (isMegaRayDragon) {
            // Whipping Twin Golden-Emerald Mega Rayquaza Jaw Streamers (Plasma Ribbons)
            const wave1 = Math.sin(t * 48) * 13;
            const wave2 = Math.cos(t * 48 + 1.4) * 13;
            for (const side of [-1, 1]) {
              const w = side === -1 ? wave1 : wave2;
              c.save();
              c.globalCompositeOperation = 'lighter';
              c.strokeStyle = '#facc15';
              c.lineWidth = 4.2;
              c.lineCap = 'round';
              c.beginPath();
              c.moveTo(-4, side * 15);
              c.bezierCurveTo(-55, side * (44 + w * 0.5), -118, side * (22 - w), -192, side * (36 + w * 0.8));
              c.stroke();

              c.strokeStyle = '#86efac';
              c.lineWidth = 1.9;
              c.stroke();

              // Glowing orb tip on each Mega streamer
              c.fillStyle = '#fef08a';
              c.beginPath();
              c.arc(-192, side * (36 + w * 0.8), 4.8, 0, Math.PI * 2);
              c.fill();
              c.restore();
            }

            // Main Armored Mega Rayquaza Silhouette Body
            const bodyGrad = c.createLinearGradient(64, 0, -190, 0);
            bodyGrad.addColorStop(0, '#10b981');
            bodyGrad.addColorStop(0.28, '#065f46');
            bodyGrad.addColorStop(0.7, '#022c22');
            bodyGrad.addColorStop(1, '#052e16');
            c.fillStyle = bodyGrad;
            c.strokeStyle = '#86efac';
            c.lineWidth = 3.2;
            c.lineJoin = 'miter';
            c.beginPath();
            c.moveTo(68, 0);
            c.lineTo(26, -15);
            c.lineTo(6, -24);
            c.lineTo(-48, -62);
            c.lineTo(-24, -26);
            c.lineTo(-76, -48);
            c.lineTo(-64, -22);
            c.lineTo(-118, -36);
            c.lineTo(-105, -16);
            c.lineTo(-162, -26);
            c.lineTo(-142, -10);
            c.lineTo(-202, -18);
            c.lineTo(-166, 0);
            c.lineTo(-202, 18);
            c.lineTo(-142, 10);
            c.lineTo(-162, 26);
            c.lineTo(-105, 16);
            c.lineTo(-118, 36);
            c.lineTo(-64, 22);
            c.lineTo(-76, 48);
            c.lineTo(-24, 26);
            c.lineTo(-48, 62);
            c.lineTo(6, 24);
            c.lineTo(26, 15);
            c.closePath();
            c.fill();
            c.stroke();

            // Dark-jade inner armor shading strip
            c.fillStyle = 'rgba(2, 20, 14, 0.58)';
            c.beginPath();
            c.moveTo(34, 0);
            c.lineTo(-16, -10);
            c.lineTo(-152, -7);
            c.lineTo(-132, 0);
            c.lineTo(-152, 7);
            c.lineTo(-16, 10);
            c.closePath();
            c.fill();

            // Glowing Golden Delta (Δ) Circuitry, Forehead Emblem & Spine Nodes
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.strokeStyle = '#fde047';
            c.lineWidth = 2.6;
            c.beginPath();
            c.moveTo(-148, 0);
            c.lineTo(36, 0);
            c.moveTo(-42, -52);
            c.lineTo(6, -13);
            c.moveTo(-42, 52);
            c.lineTo(6, 13);
            c.moveTo(-70, -42);
            c.lineTo(-46, -16);
            c.moveTo(-70, 42);
            c.lineTo(-46, 16);
            c.stroke();

            c.strokeStyle = '#fef08a';
            c.lineWidth = 2.4;
            c.beginPath();
            c.moveTo(42, 0);
            c.lineTo(18, -9);
            c.lineTo(18, 9);
            c.closePath();
            c.stroke();

            for (let seg = 0; seg < 4; seg++) {
              const sx = -26 - seg * 34;
              c.strokeStyle = seg % 2 === 0 ? '#fde047' : '#4ade80';
              c.lineWidth = 2.2;
              c.beginPath();
              c.ellipse(sx, 0, 5, 11 - seg * 1.4, 0, 0, Math.PI * 2);
              c.stroke();
            }

            c.fillStyle = '#fef08a';
            c.beginPath();
            c.moveTo(28, -5);
            c.lineTo(9, -13);
            c.lineTo(15, -3);
            c.closePath();
            c.fill();
            c.beginPath();
            c.moveTo(28, 5);
            c.lineTo(9, 13);
            c.lineTo(15, 3);
            c.closePath();
            c.fill();

            c.strokeStyle = '#ffffff';
            c.lineWidth = 1.6;
            c.beginPath();
            c.moveTo(11, -9);
            c.lineTo(-22, -16);
            c.moveTo(11, 9);
            c.lineTo(-22, 16);
            c.stroke();
            c.restore();
          } else {
            // Classic Normal Rayquaza Dragon Silhouette: smooth emerald serpentine body, classic rearward horns, black trim, golden ring bands & yellow eyes
            const normGrad = c.createLinearGradient(60, 0, -185, 0);
            normGrad.addColorStop(0, '#22c55e');
            normGrad.addColorStop(0.32, '#15803d');
            normGrad.addColorStop(0.74, '#166534');
            normGrad.addColorStop(1, '#064e3b');
            c.fillStyle = normGrad;
            c.strokeStyle = '#4ade80';
            c.lineWidth = 2.8;
            c.lineJoin = 'round';
            c.beginPath();
            // Rounded classic Rayquaza dragon snout
            c.moveTo(62, 0);
            c.quadraticCurveTo(54, -14, 24, -16);
            // Classic cranial horn pair (swept cleanly back without Mega forehead Δ horns)
            c.lineTo(4, -20);
            c.lineTo(-42, -44);
            c.lineTo(-22, -17);
            // Sleek normal Rayquaza shoulder/body wing fins
            c.lineTo(-68, -33);
            c.lineTo(-56, -15);
            c.lineTo(-108, -24);
            c.lineTo(-96, -12);
            c.lineTo(-150, -14);
            c.lineTo(-142, -7);
            // Classic forked tail crest
            c.lineTo(-194, -18);
            c.lineTo(-168, 0);
            c.lineTo(-194, 18);
            c.lineTo(-142, 7);
            c.lineTo(-150, 14);
            c.lineTo(-96, 12);
            c.lineTo(-108, 24);
            c.lineTo(-56, 15);
            c.lineTo(-68, 33);
            c.lineTo(-22, 17);
            c.lineTo(-42, 44);
            c.lineTo(4, 20);
            c.lineTo(24, 16);
            c.quadraticCurveTo(54, 14, 62, 0);
            c.closePath();
            c.fill();
            c.stroke();

            // Red-crimson inner wing-fin & tail trim signature to normal Rayquaza
            c.strokeStyle = '#ef4444';
            c.lineWidth = 2.2;
            c.beginPath();
            c.moveTo(-188, -14);
            c.lineTo(-164, -3);
            c.moveTo(-188, 14);
            c.lineTo(-164, 3);
            c.moveTo(-63, -29);
            c.lineTo(-54, -16);
            c.moveTo(-63, 29);
            c.lineTo(-54, 16);
            c.stroke();

            // Black contour collar & jaw line markings
            c.strokeStyle = '#052e16';
            c.lineWidth = 3.2;
            c.beginPath();
            c.moveTo(46, -6);
            c.lineTo(14, -13);
            c.moveTo(46, 6);
            c.lineTo(14, 13);
            c.moveTo(-144, 0);
            c.lineTo(8, 0);
            c.stroke();

            // Iconic Golden Yellow Orbital Rings & Side Trim along normal Rayquaza's body
            c.strokeStyle = '#facc15';
            c.lineWidth = 2.6;
            c.beginPath();
            c.moveTo(-36, -39);
            c.lineTo(-4, -15);
            c.moveTo(-36, 39);
            c.lineTo(-4, 15);
            c.stroke();

            for (let seg = 0; seg < 4; seg++) {
              const sx = -24 - seg * 32;
              c.strokeStyle = '#facc15';
              c.lineWidth = 2.7;
              c.beginPath();
              c.ellipse(sx, 0, 5.2, 11.5 - seg * 1.3, 0, 0, Math.PI * 2);
              c.stroke();
            }

            // Classic Bright Golden-Yellow Round Eyes with Red Outer Ring & Sharp Pupil
            for (const dir of [-1, 1]) {
              c.fillStyle = '#fde047';
              c.strokeStyle = '#09090b';
              c.lineWidth = 1.4;
              c.beginPath();
              c.ellipse(26, dir * 8.5, 6.2, 4.2, dir * 0.25, 0, Math.PI * 2);
              c.fill();
              c.stroke();

              c.fillStyle = '#09090b';
              c.beginPath();
              c.arc(27, dir * 8.5, 2.0, 0, Math.PI * 2);
              c.fill();
            }
          }

          c.restore();

          // Twin Supersonic Mach cones & shock rings around diving nose
          if (t < 0.46) {
            drawShockArcs(c, cx, cy, 42, 108, diveAng, '#fef08a', 10, 0.96, 4, 2);
            drawShockArcs(c, cx - Math.cos(diveAng) * 28, cy - Math.sin(diveAng) * 28, 30, 82, diveAng, '#4ade80', 7, 0.85, 4, 5);
          }
          // Impact puncture shockwaves when the Dragon Silhouette slams into target
          if (t >= 0.42 && t < 0.6) {
            const pIt = (t - 0.42) / 0.18;
            drawShockArcs(c, endX, endY, 28 + pIt * 165, 18 + pIt * 76, 0, '#4ade80', 12 * (1 - pIt), 1 - pIt, 6, 3);
            drawShockArcs(c, endX, endY, 20 + pIt * 125, 14 + pIt * 58, 0.25, '#fde047', 9 * (1 - pIt), (1 - pIt) * 0.9, 5, 7);
          }
        }

        // Phase 3: Colossal Multi-Layered Delta Cataclysm Explosion
        if (t >= 0.46) {
          const it = clamp01((t - 0.46) / 0.54);
          const blastEnv = easeOutExpo(clamp01(it / 0.2)) * (it > 0.62 ? 1 - (it - 0.62) / 0.38 : 1);

          // Expanding Delta Magic Seal (Δ) etched across impact crater
          if (it < 0.82) {
            const sealT = it / 0.82;
            const sealA = (1 - sealT) * 0.88;
            drawMagicSeal(c, d.x, d.y + 18, 36 + easeOutExpo(sealT) * 165, 0.44, sealT * 1.4, '#22c55e', '#fde047', 3, sealA);
            drawMagicSeal(c, d.x, d.y + 18, 22 + easeOutCubic(sealT) * 125, 0.44, -sealT * 1.9, '#86efac', '#ffffff', 6, sealA * 0.72);
          }

          // Towering emerald-gold blast pillar + blazing core spire erupting skyward
          if (blastEnv > 0.02) {
            drawLightPillar(c, d.x, d.y + 42, 410 * blastEnv, 125 * blastEnv, '#059669', '#4ade80', '#fef9c3', blastEnv * 0.88, t);

            const pH = 390 * blastEnv;
            const pW = 104 * blastEnv;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = clamp01(blastEnv * 0.94);
            const dg = c.createLinearGradient(d.x, d.y + 42, d.x, d.y + 42 - pH);
            dg.addColorStop(0, '#047857');
            dg.addColorStop(0.38, '#22c55e');
            dg.addColorStop(0.75, '#fef08a');
            dg.addColorStop(1, 'rgba(255,255,255,0.12)');
            c.fillStyle = dg;
            c.beginPath();
            c.moveTo(d.x - pW, d.y + 42);
            c.quadraticCurveTo(d.x - pW * 0.65, d.y + 42 - pH * 0.62, d.x, d.y + 42 - pH);
            c.quadraticCurveTo(d.x + pW * 0.65, d.y + 42 - pH * 0.62, d.x + pW, d.y + 42);
            c.closePath();
            c.fill();
            c.restore();
          }

          // Billowing emerald, jade, and golden anime explosion plumes rolling outward
          for (let pl = 0; pl < 10; pl++) {
            const pa = (pl / 10) * Math.PI * 2 + 0.18;
            const pr = 22 + easeOutExpo(it) * (105 + (pl % 3) * 32);
            const px = d.x + Math.cos(pa) * pr;
            const py = d.y + 10 + Math.sin(pa) * pr * 0.56 - it * 34;
            const pScale = (30 + (pl % 3) * 11) * (0.55 + Math.sin(it * Math.PI) * 0.75);
            drawAnimePlume(
              c,
              px,
              py,
              pScale,
              pl % 3 === 0 ? '#065f46' : pl % 3 === 1 ? '#16a34a' : '#ca8a04',
              pl % 2 === 0 ? '#86efac' : '#fef08a',
              clamp01((1 - it) * 0.92),
              pl * 6.3 + 1
            );
          }

          // Radial jagged Delta shock lightning crackling outward from the crater
          if (it < 0.78) {
            const boltEnv = 1 - it / 0.78;
            for (let b = 0; b < 6; b++) {
              const ba = (b / 6) * Math.PI * 2 + Math.floor(it * 12) * 0.35;
              const bLen = 85 + easeOutExpo(it) * 155;
              drawAnimeBolt(
                c,
                d.x,
                d.y + 6,
                d.x + Math.cos(ba) * bLen,
                d.y + 6 + Math.sin(ba) * bLen * 0.78,
                18 * boltEnv,
                6,
                '#ffffff',
                b % 2 === 0 ? '#4ade80' : '#facc15',
                3.2 * boltEnv + 1,
                Math.floor(t * 28) + b * 17,
                1
              );
            }
          }

          // Double supernova anime bursts + quadruple expanding shockwave rings
          drawAnimeBurst(c, d.x, d.y, 445 * Math.sin(it * Math.PI), '#22c55e', '#ffffff', 25, 28);
          drawAnimeBurst(c, d.x, d.y, 325 * Math.sin(it * Math.PI), '#fde047', '#ffffff', 16, 20);
          drawShockArcs(c, d.x, d.y + 18, 48 + it * 340, 28 + it * 178, 0, '#86efac', 17 * (1 - it), 1 - it, 8, 3);
          drawShockArcs(c, d.x, d.y + 18, 36 + it * 270, 22 + it * 145, 0.28, '#fde047', 13 * (1 - it), 1 - it, 7, 7);
          drawShockArcs(c, d.x, d.y + 10, 26 + it * 225, 16 + it * 120, -0.22, '#34d399', 10 * (1 - it), (1 - it) * 0.92, 6, 9);
          drawShockArcs(c, d.x, d.y, 24 + it * 210, 24 + it * 210, -it * 2.4, '#ffffff', 9 * (1 - it), (1 - it) * 0.9, 5, 11);

          // Flying Faceted Emerald/Gold Shards, Rotating Diamond Crystals & Starlight Flares
          for (let k = 0; k < 16; k++) {
            const sa = (k / 16) * Math.PI * 2 + 0.15;
            const sr = 30 + easeOutExpo(it) * (205 + (k % 3) * 28);
            const sx = d.x + Math.cos(sa) * sr;
            const sy = d.y + Math.sin(sa) * sr * 0.78;
            if (k % 3 === 0) {
              drawDiamondCrystal(
                c,
                sx,
                sy,
                16 * (1 - it * 0.35),
                sa + it * 5,
                '#047857',
                '#4ade80',
                '#fef08a',
                1 - it
              );
            } else {
              drawFacetedShard(
                c,
                sx,
                sy,
                42 * (1 - it * 0.35),
                15 * (1 - it * 0.35),
                sa + Math.PI * 0.5,
                k % 2 ? '#15803d' : '#ca8a04',
                k % 2 ? '#4ade80' : '#fef08a',
                '#ffffff',
                1 - it
              );
            }
          }

          // Explosive starlight glints scattering from the impact
          for (let f = 0; f < 10; f++) {
            const fa = (f / 10) * Math.PI * 2 + it * 1.4;
            const fr = 40 + easeOutCubic(it) * 190;
            const fx = d.x + Math.cos(fa) * fr;
            const fy = d.y - 6 + Math.sin(fa) * fr * 0.72 - it * 22;
            const fA = (1 - it) * 0.95;
            if (f % 2 === 0) {
              drawFivePointStar(c, fx, fy, 18 * (1 - it * 0.4), 7.5 * (1 - it * 0.4), it * 4 + f, '#fde047', '#ffffff', fA);
            } else {
              drawGlintStar(c, fx, fy, 22 * (1 - it * 0.4), -it * 5 + f, '#86efac', '#ffffff', fA);
            }
          }

          emitSparkNeedles(it, '#fef08a', '#22c55e', 2.6);
        }
      } else if (n === '미스트볼') {
        applySignatureQuake(arenaEl, t, 0.44, 0.9, 13);
        c.fillStyle = `rgba(42, 10, 36, ${Math.sin(t * Math.PI) * 0.78})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.54) {
          c.fillStyle = 'rgba(252, 231, 243, 0.48)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f472b6', '#fef08a', 34, Math.sin(t * Math.PI) * 0.56);

        // Phase 1: Iridescent pink-gold Eon feather halo & mist seal orbiting Latias
        if (t < 0.42) {
          const cp = easeOutCubic(t / 0.42);
          drawMagicSeal(c, a.x, a.y + 22, 84 * cp, 0.42, t * 5, '#f472b6', '#fde047', 6, Math.sin(cp * Math.PI));
          for (let k = 0; k < 14; k++) {
            const ka = (k / 14) * Math.PI * 2 + t * 12;
            const kr = 105 * (1 - t * 1.35);
            drawOrganicBlade(c, a.x + Math.cos(ka) * kr, a.y + Math.sin(ka) * kr * 0.7, 38, 12, ka + Math.PI * 0.5, k % 2 ? '#f472b6' : '#fde047', '#ffffff', 0.96);
          }
          drawAnimeBurst(c, a.x, a.y - 12, 135 * cp, '#f472b6', '#ffffff', 9, 18);
        }

        // Phase 2: Luminous rose-pearl mist sphere + twin aurora comet ribbons
        if (t >= 0.14 && t <= 0.6) {
          const p = easeOutCubic(clamp01((t - 0.14) / 0.38));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 36, 14, t * 26, 42, '#f472b6', '#ffffff', 0.98);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, -30, 14, t * 26 + 2.2, 30, '#c084fc', '#fbcfe8', 0.9);
          drawAnimeBurst(c, cx, cy, 138, '#f472b6', '#ffffff', Math.floor(t * 22), 20);
          drawShockArcs(c, cx, cy, 78, 32, t * 14, '#fde047', 7, 0.95, 5, 2);
        }

        // Phase 3: Expanding luminous pink mist dome + aurora pillar + billowing plumes & feathers
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, 320, 94, '#ec4899', '#fbcfe8', '#ffffff', Math.sin(it * Math.PI) * 0.92, t);
          for (let k = 0; k < 12; k++) {
            const pa = (k / 12) * Math.PI * 2 + it * 1.8;
            drawAnimePlume(c, d.x + Math.cos(pa) * it * 140, d.y + Math.sin(pa) * it * 96, 52 * (1 - it * 0.3), 'rgba(244,114,182,0.68)', 'rgba(255,255,255,0.85)', 1 - it, k + 2);
            drawOrganicBlade(c, d.x + Math.cos(pa + 0.3) * it * 185, d.y + Math.sin(pa + 0.3) * it * 128, 44, 13, pa, k % 2 ? '#f9a8d4' : '#fde047', '#ffffff', 1 - it);
          }
          drawAnimeBurst(c, d.x, d.y, 355 * Math.sin(it * Math.PI), '#f472b6', '#ffffff', 29, 24);
          drawShockArcs(c, d.x, d.y, 36 + it * 270, 24 + it * 175, -0.3, '#fbcfe8', 12 * (1 - it), 1 - it, 7, 5);
          drawShockArcs(c, d.x, d.y, 24 + it * 210, 18 + it * 135, 0.4, '#fde047', 8 * (1 - it), 1 - it, 5, 8);
          emitSparkNeedles(it, '#ffffff', '#f472b6', 2.05);
        }
      } else if (n === '라스트퍼지') {
        applySignatureQuake(arenaEl, t, 0.44, 0.92, 16);
        c.fillStyle = `rgba(14, 8, 38, ${Math.sin(t * Math.PI) * 0.82})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.55) {
          c.fillStyle = 'rgba(254, 249, 195, 0.52)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#fef08a', 40, Math.sin(t * Math.PI) * 0.62);

        // Phase 1: Refracting multi-layered diamond-prism lens array before Latios
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.44);
          drawMagicSeal(c, a.x + 28, a.y - 18, 86 * cp, 0.72, t * 6, '#38bdf8', '#fef08a', 6, Math.sin(cp * Math.PI));
          drawDiamondCrystal(c, a.x + 28, a.y - 18, 48 * cp, t * 4, '#4f46e5', '#38bdf8', '#ffffff', 0.96);
          drawFacetedShard(c, a.x + 28, a.y - 18, 92 * cp, 44 * cp, ang + Math.PI * 0.5, '#818cf8', '#fef08a', '#ffffff', 0.95);
          drawAnimeBurst(c, a.x + 20, a.y - 18, 165 * cp, '#a78bfa', '#ffffff', 5, 20);
        }

        // Phase 2: Full-spectrum blinding sapphire-gold-violet prism mega-laser
        if (t >= 0.14) {
          const bt = clamp01((t - 0.14) / 0.76);
          drawAnimeBeam(c, a, d, bt, 78, '#818cf8', '#fef08a', '#ffffff');
          drawAnimeBeam(c, a, d, bt, 44, '#f472b6', '#38bdf8', '#ffffff');
          for (let k = 1; k <= 8; k++) {
            const pf = k / 8.5;
            drawDiamondCrystal(
              c,
              lerp(a.x, d.x, pf) + Math.sin(k * 3.1 + t * 16) * 34,
              lerp(a.y, d.y, pf) + Math.cos(k * 2.7 + t * 14) * 28,
              22,
              t * 9 + k,
              k % 2 ? '#0284c7' : '#db2777',
              '#38bdf8',
              '#ffffff',
              Math.sin(bt * Math.PI)
            );
          }
        }

        // Phase 3: Radiant prism supernova + refracted rainbow pillars
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 44, 360, 108, '#4f46e5', '#38bdf8', '#ffffff', Math.sin(it * Math.PI) * 0.95, t);
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#a78bfa', '#ffffff', 31, 26);
          drawShockArcs(c, d.x, d.y, 40 + it * 285, 28 + it * 185, 0.2, '#fef08a', 13 * (1 - it), 1 - it, 7, 4);
          drawShockArcs(c, d.x, d.y, 28 + it * 225, 20 + it * 145, -0.35, '#38bdf8', 10 * (1 - it), 1 - it, 6, 8);
          for (let k = 0; k < 10; k++) {
            const da = (k / 10) * Math.PI * 2 + it * 2;
            const dr = 36 + it * 190;
            drawDiamondCrystal(c, d.x + Math.cos(da) * dr, d.y + Math.sin(da) * dr * 0.78, 24 * (1 - it * 0.4), da, '#6366f1', k % 2 ? '#f472b6' : '#38bdf8', '#ffffff', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#fef08a', 2.15);
        }
      } else if (n === '카타스트로피') {
        applySignatureQuake(arenaEl, t, 0.44, 0.95, 19);
        const catBg = ruinousComplete ? 'rgba(18, 2, 6,' : 'rgba(10, 2, 22,';
        const catFlash = ruinousComplete ? 'rgba(220, 38, 38, 0.48)' : 'rgba(216, 180, 254, 0.44)';
        const catCol1 = ruinousComplete ? '#7f1d1d' : '#9333ea';
        const catCol2 = ruinousComplete ? '#dc2626' : '#fde047';
        const catArc1 = ruinousComplete ? '#ef4444' : '#a855f7';
        const catArc2 = ruinousComplete ? '#991b1b' : '#fde047';
        const catBoltCore = ruinousComplete ? '#fecaca' : '#f0abfc';
        const catBoltAlt = ruinousComplete ? '#991b1b' : '#f59e0b';
        const catBoltMain = ruinousComplete ? '#7f1d1d' : '#7e22ce';
        const catPillarDark = ruinousComplete ? '#450a0a' : '#581c87';
        const catPillarMid = ruinousComplete ? '#dc2626' : '#c084fc';
        const catPillarCore = ruinousComplete ? '#fecaca' : '#fef08a';

        c.fillStyle = `${catBg} ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = catFlash;
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, catCol1, catCol2, 40, Math.sin(t * Math.PI) * 0.6);

        // Phase 1: Cursed ruinous magic seal & bolts imploding into singularity
        if (t < 0.52) {
          const cp = easeOutCubic(t / 0.52);
          const rad = 220 * (1 - cp * 0.68);
          drawMagicSeal(c, d.x, d.y + 22, 175 * cp, 0.42, -t * 5, catCol1, catCol2, 8, cp);
          drawShockArcs(c, d.x, d.y, rad, rad * 0.65, t * 10, catArc1, 10, cp, 6, 3);
          drawShockArcs(c, d.x, d.y, rad * 0.72, rad * 0.45, -t * 13, catArc2, 7, cp, 5, 7);
          const fl = Math.floor(t * 24);
          for (let k = 0; k < 8; k++) {
            const ka = (k / 8) * Math.PI * 2 + t * 4.5;
            drawAnimeBolt(c, d.x + Math.cos(ka) * 195, d.y + Math.sin(ka) * 140, d.x, d.y, 44, 9, catBoltCore, k % 2 ? catBoltMain : catBoltAlt, 5.5, fl + k * 3, 2);
          }
        }

        // Phase 2 & 3: Cataclysmic ruinous void rupture + abyssal pillar & fissure shards
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 44, 370, 114, catPillarDark, catPillarMid, catPillarCore, Math.sin(it * Math.PI) * 0.94, t);
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), catCol1, '#09090b', 27, 26);
          drawShockArcs(c, d.x, d.y, 38 + it * 285, 26 + it * 185, it * 4, catArc1, 14 * (1 - it), 1 - it, 7, 3);
          drawShockArcs(c, d.x, d.y + 26, 28 + it * 240, 14 + it * 92, 0, catBoltAlt, 10 * (1 - it), 1 - it, 6, 6);
          for (let k = 0; k < 16; k++) {
            const sa = (k / 16) * Math.PI * 2;
            const sr = 28 + it * 205;
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * sr * 0.76, 44 * (1 - it * 0.32), 16 * (1 - it * 0.32), sa + Math.PI * 0.5, catPillarDark, catPillarMid, catPillarCore, 1 - it);
          }
          emitSparkNeedles(it, catBoltCore, catBoltMain, 2.15);
        }
      } else if (n === '사이코브레이크') {
        applySignatureQuake(arenaEl, t, 0.70, 0.98, 24);
        const isMegaMewtwoY =
          atk.id === 10044 || atk.sd === 'mewtwo-megay' || Boolean(atk.mMY);

        const maxSafeLift = Math.min(72, Math.max(38, d.y - 68));
        let liftY = 0;
        if (t >= 0.12 && t < 0.695) {
          const liftIn = easeOutCubic(clamp01((t - 0.12) / 0.11));
          const liftOut = t > 0.61 ? easeOutCubic(clamp01((t - 0.61) / 0.085)) : 0;
          const hoverBob = Math.sin(t * 28) * 3.5 * (1 - liftOut);
          liftY = -maxSafeLift * liftIn * (1 - liftOut) + hoverBob;
          if (defEl) {
            const flurryShakeX =
              t >= 0.16 && t <= 0.59 ? Math.sin(t * 155) * 4.5 : 0;
            const flurryShakeY =
              t >= 0.16 && t <= 0.59 ? Math.cos(t * 130) * 2.5 : 0;
            defEl.style.transition = 'none';
            defEl.style.zIndex = '5';
            defEl.style.transform = `translate(${flurryShakeX.toFixed(1)}px, ${(liftY + flurryShakeY).toFixed(1)}px) scale(${(1.04 - 0.04 * liftOut).toFixed(3)})`;
            defEl.style.filter = isMegaMewtwoY
              ? 'drop-shadow(0 0 18px rgba(107,33,168,0.96)) brightness(0.9) contrast(1.14)'
              : 'drop-shadow(0 0 14px rgba(192,132,252,0.92)) brightness(1.16)';
          }
        } else if (defEl) {
          defEl.style.transition = '';
          defEl.style.zIndex = '';
          defEl.style.transform = '';
          defEl.style.filter = '';
        }

        const targetPos = { x: d.x, y: d.y + liftY };

        // Hide backgrounds, platforms, trainer sprite, and HUDs (ability/HP) during deep-purple & explosion phases
        if (t >= 0.53 && t < 0.96) {
          arenaEl.classList.add('psystrike-focus');
          if (isMegaMewtwoY) {
            arenaEl.classList.add('psystrike-mmy');
          } else {
            arenaEl.classList.remove('psystrike-mmy');
          }
        } else {
          arenaEl.classList.remove('psystrike-focus');
          arenaEl.classList.remove('psystrike-mmy');
        }

        // Deep dark purple (or black-purple for Mega Mewtwo Y) full-screen veil (t = 0.55..0.78)
        const purpleVeilAlpha =
          t < 0.55
            ? 0
            : t < 0.65
              ? easeOutCubic((t - 0.55) / 0.10)
              : t <= 0.70
                ? 1
                : t < 0.79
                  ? clamp01(1 - (t - 0.70) / 0.09)
                  : 0;
        if (psystrikeVoidBg) {
          psystrikeVoidBg.style.opacity = purpleVeilAlpha.toFixed(3);
        }

        const earlyTint = t < 0.55 ? Math.sin(clamp01(t / 0.55) * Math.PI * 0.5) * (isMegaMewtwoY ? 0.44 : 0.34) : 0;
        if (earlyTint > 0.01) {
          c.fillStyle = isMegaMewtwoY
            ? `rgba(18, 3, 42, ${earlyTint})`
            : `rgba(48, 8, 92, ${earlyTint})`;
          c.fillRect(0, 0, W, H);
        } else if (purpleVeilAlpha > 0.01) {
          c.fillStyle = isMegaMewtwoY
            ? `rgba(12, 2, 28, ${(0.92 * purpleVeilAlpha).toFixed(3)})`
            : `rgba(46, 5, 86, ${(0.88 * purpleVeilAlpha).toFixed(3)})`;
          c.fillRect(0, 0, W, H);
        }

        // Parting flash right as deep purple clears & chained explosions begin
        if (t >= 0.695 && t <= 0.76) {
          const partP = (t - 0.695) / 0.065;
          const partAlpha = Math.sin(partP * Math.PI) * (isMegaMewtwoY ? 0.48 : 0.62);
          c.fillStyle = isMegaMewtwoY
            ? `rgba(126, 34, 206, ${partAlpha.toFixed(3)})`
            : `rgba(245, 208, 254, ${partAlpha.toFixed(3)})`;
          c.fillRect(0, 0, W, H);
          drawShockArcs(
            c,
            d.x,
            d.y,
            40 + partP * 380,
            28 + partP * 260,
            partP * 2.5,
            isMegaMewtwoY ? '#9333ea' : '#e879f9',
            18 * (1 - partP * 0.4),
            1 - partP * 0.25,
            8,
            11
          );
        }

        // Phase 1 (t = 0..0.18): Psychic Esper aura gathers around defender + telekinetic lift seal
        if (t < 0.22) {
          const auraP = easeOutCubic(clamp01(t / 0.14));
          const auraFade = t < 0.16 ? 1 : clamp01((0.22 - t) / 0.06);
          drawMagicSeal(
            c,
            targetPos.x,
            targetPos.y + 32,
            118 * auraP,
            0.42,
            t * 8,
            isMegaMewtwoY ? '#7e22ce' : '#c084fc',
            isMegaMewtwoY ? '#a855f7' : '#f472b6',
            7,
            auraFade * 0.95
          );
          drawCircularAura(
            c,
            targetPos.x,
            targetPos.y,
            86 * auraP,
            isMegaMewtwoY ? '#581c87' : '#a855f7',
            isMegaMewtwoY ? '#a855f7' : '#f5d0fe',
            isMegaMewtwoY ? '#d8b4fe' : '#ffffff',
            auraFade * 0.85,
            8,
            8,
            t * 8
          );
          for (let k = 0; k < 10; k++) {
            const ka = (k / 10) * Math.PI * 2 + t * 10;
            const kr = lerp(138, 22, auraP);
            drawSphereOrb(
              c,
              targetPos.x + Math.cos(ka) * kr,
              targetPos.y + Math.sin(ka) * (kr * 0.68),
              6.5 * auraFade,
              isMegaMewtwoY ? '#4c1d95' : '#9333ea',
              isMegaMewtwoY ? '#9333ea' : '#e879f9',
              isMegaMewtwoY ? '#e9d5ff' : '#ffffff',
              auraFade
            );
          }
          drawAnimeRibbon(
            c,
            a.x,
            a.y - 20,
            targetPos.x,
            targetPos.y,
            clamp01(t / 0.15),
            26,
            10,
            t * 24,
            18,
            isMegaMewtwoY ? '#6b21a8' : '#a855f7',
            isMegaMewtwoY ? '#c084fc' : '#f0abfc',
            auraFade * 0.85
          );
        }

        // Phase 2 (t = 0.14..0.60, ~1.58s):
        // - Normal Mewtwo: countless violet strikes piercing the suspended defender
        // - Mega Mewtwo Y: countless powerful dark-purple psychic waves surging inward and absorbed into defender!
        if (t >= 0.14 && t <= 0.62) {
          const flT = clamp01((t - 0.14) / 0.45);
          const holdA = t < 0.56 ? 1 : clamp01((0.62 - t) / 0.06);
          drawCircularAura(
            c,
            targetPos.x,
            targetPos.y,
            92 + Math.sin(t * 24) * 8,
            isMegaMewtwoY ? '#4c1d95' : '#9333ea',
            isMegaMewtwoY ? '#9333ea' : '#e879f9',
            isMegaMewtwoY ? '#c084fc' : '#ffffff',
            holdA * 0.62,
            8,
            8,
            t * 10
          );
          drawShockArcs(
            c,
            targetPos.x,
            targetPos.y,
            78,
            46,
            t * 14,
            isMegaMewtwoY ? '#7e22ce' : '#c084fc',
            6.5,
            holdA * 0.9,
            6,
            3
          );
          drawShockArcs(
            c,
            targetPos.x,
            targetPos.y,
            54,
            34,
            -t * 18,
            isMegaMewtwoY ? '#a855f7' : '#f472b6',
            5,
            holdA * 0.85,
            5,
            8
          );

          if (isMegaMewtwoY) {
            // Countless dark-purple psychic waves compressing inward and absorbed by target's body
            const waveTotal = 34;
            for (let wv = 0; wv < waveTotal; wv++) {
              const wStart = (wv / waveTotal) * 0.80;
              const wLocal = clamp01((flT - wStart) / 0.22);
              if (wLocal <= 0 || wLocal >= 1) continue;

              const wa = hash(wv * 11.3 + 0.7) * Math.PI * 2;
              const startDist = 175 + hash(wv * 4.9) * 85;
              const curDist = lerp(startDist, 8, easeOutCubic(wLocal));
              const wx = targetPos.x + Math.cos(wa) * curDist;
              const wy = targetPos.y + Math.sin(wa) * (curDist * 0.76);
              const wCol = wv % 3 === 0 ? '#581c87' : wv % 3 === 1 ? '#7e22ce' : '#9333ea';
              const arcScale = (1 - wLocal * 0.65) * 44 + 14;
              const arcAlpha = Math.sin(wLocal * Math.PI) * holdA;

              // Curved inward-pressing psychic wave front
              c.save();
              c.globalCompositeOperation = 'lighter';
              c.globalAlpha = clamp01(arcAlpha * 0.95);
              c.strokeStyle = wCol;
              c.lineWidth = 7 * (1 - wLocal * 0.45) + 2;
              c.lineCap = 'round';
              c.beginPath();
              c.arc(wx, wy, arcScale, wa + Math.PI - 0.82, wa + Math.PI + 0.82);
              c.stroke();

              c.strokeStyle = '#c084fc';
              c.lineWidth = 2.6 * (1 - wLocal * 0.4) + 1;
              c.beginPath();
              c.arc(wx, wy, arcScale * 0.82, wa + Math.PI - 0.66, wa + Math.PI + 0.66);
              c.stroke();
              c.restore();

              // Psychic wave energy tendril feeding into body
              drawAnimeRibbon(
                c,
                wx,
                wy,
                targetPos.x + (hash(wv * 6.1) - 0.5) * 20,
                targetPos.y + (hash(wv * 8.3) - 0.5) * 18,
                clamp01(wLocal * 1.25),
                20,
                7,
                t * 24 + wv,
                14,
                wCol,
                '#d8b4fe',
                arcAlpha * 0.88
              );

              // Absorption flash inside defender's body as wave merges
              if (wLocal > 0.58) {
                const absP = Math.sin(((wLocal - 0.58) / 0.42) * Math.PI);
                const ax = targetPos.x + (hash(wv * 3.7) - 0.5) * 28;
                const ay = targetPos.y + (hash(wv * 5.3) - 0.5) * 24;
                drawSphereOrb(
                  c,
                  ax,
                  ay,
                  18 * absP + 6,
                  '#3b0764',
                  '#7e22ce',
                  '#d8b4fe',
                  absP * holdA * 0.9
                );
              }
            }

            // Continuous pulsing dark psychic compression rings closing into defender
            for (let r = 0; r < 5; r++) {
              const rp = (flT * 2.6 + r * 0.2) % 1;
              const ringR = lerp(165, 18, easeOutCubic(rp));
              drawShockArcs(
                c,
                targetPos.x,
                targetPos.y,
                ringR,
                ringR * 0.64,
                t * 10 + r * 1.3,
                r % 2 === 0 ? '#6b21a8' : '#a855f7',
                5.5 * (1 - rp * 0.4),
                Math.sin(rp * Math.PI) * holdA * 0.9,
                6,
                r + 4
              );
            }
          } else {
            // 32 rapid, overlapping violet psychic strikes piercing from all angles over ~1.5s
            const strikeTotal = 32;
            for (let s = 0; s < strikeTotal; s++) {
              const stStart = (s / strikeTotal) * 0.82;
              const stLocal = clamp01((flT - stStart) / 0.18);
              if (stLocal <= 0 || stLocal >= 1) continue;
              const sa = hash(s * 9.7 + 1.3) * Math.PI * 2;
              const reach = 128 + hash(s * 5.1) * 58;
              const ox = targetPos.x + (hash(s * 3.3) - 0.5) * 44;
              const oy = targetPos.y + (hash(s * 7.9) - 0.5) * 38;
              const x1 = ox + Math.cos(sa) * reach;
              const y1 = oy + Math.sin(sa) * reach * 0.78;
              const x2 = ox - Math.cos(sa) * (reach * 0.72);
              const y2 = oy - Math.sin(sa) * (reach * 0.72) * 0.78;
              const tail = Math.max(0, (stLocal - 0.35) / 0.65);
              const strikeCol = s % 3 === 0 ? '#f472b6' : s % 3 === 1 ? '#a855f7' : '#d946ef';
              drawNeedleCut(
                c,
                x1,
                y1,
                x2,
                y2,
                clamp01(stLocal * 1.45),
                strikeCol,
                15 + (s % 3) * 4,
                '#ffffff',
                tail
              );
              if (s % 2 === 0) {
                drawAnimeSlashArc(
                  c,
                  ox,
                  oy,
                  68 + (s % 4) * 14,
                  sa + Math.PI * 0.4,
                  1.75,
                  18,
                  clamp01(stLocal * 1.35),
                  strikeCol,
                  '#ffffff',
                  0.36,
                  tail
                );
              }
              if (stLocal > 0.2 && stLocal < 0.85) {
                const hitPulse = Math.sin(((stLocal - 0.2) / 0.65) * Math.PI);
                drawAnimeBurst(
                  c,
                  ox,
                  oy,
                  58 * hitPulse,
                  strikeCol,
                  '#ffffff',
                  s + 3,
                  10,
                  hitPulse * holdA
                );
              }
            }
          }
        }

        // Phase 3 (t = 0.56..0.71): Deep black-purple psychic pressure builds around the target before clearing (no spiky radial lines)
        if (t >= 0.56 && t < 0.71) {
          const cp = easeOutCubic(clamp01((t - 0.56) / 0.14));
          drawMagicSeal(
            c,
            targetPos.x,
            targetPos.y,
            175 * cp,
            0.55,
            -t * 10,
            isMegaMewtwoY ? '#3b0764' : '#581c87',
            isMegaMewtwoY ? '#7e22ce' : '#9333ea',
            8,
            cp * 0.95
          );
          drawCircularAura(
            c,
            targetPos.x,
            targetPos.y,
            122 * (1.2 - cp * 0.45),
            '#1e0536',
            isMegaMewtwoY ? '#4c1d95' : '#6b21a8',
            '#a855f7',
            cp * 0.85,
            10,
            10,
            -t * 8
          );
          drawSphereOrb(
            c,
            targetPos.x,
            targetPos.y,
            52 * cp,
            '#090214',
            isMegaMewtwoY ? '#2e0652' : '#4c1d95',
            isMegaMewtwoY ? '#7e22ce' : '#9333ea',
            cp
          );
        }

        // Phase 4 (t = 0.70..1.00): Deep black-purple clears -> MASSIVE Psychic Wave Explosion (사이코 파동 폭발)!
        if (t >= 0.70) {
          const it = clamp01((t - 0.70) / 0.30);
          const env = Math.sin(it * Math.PI);
          const waveOuter = isMegaMewtwoY ? '#e879f9' : '#c084fc';
          const waveMid = isMegaMewtwoY ? '#9333ea' : '#7e22ce';
          const waveCore = isMegaMewtwoY ? '#fae8ff' : '#f3e8ff';

          if (t < 0.79) {
            const flP = 1 - (t - 0.70) / 0.09;
            c.fillStyle = isMegaMewtwoY
              ? `rgba(217, 70, 239, ${(flP * 0.44).toFixed(3)})`
              : `rgba(192, 132, 252, ${(flP * 0.46).toFixed(3)})`;
            c.fillRect(0, 0, W, H);
          }

          // Expanding psionic wave rupture dome
          c.save();
          c.globalCompositeOperation = 'lighter';
          const psDomeR = 45 + easeOutExpo(it) * Math.max(W, H) * 0.65;
          const psDome = c.createRadialGradient(d.x, d.y, 4, d.x, d.y, psDomeR);
          psDome.addColorStop(0, `rgba(255, 255, 255, ${(0.92 * (1 - it * 0.65)).toFixed(3)})`);
          psDome.addColorStop(0.22, isMegaMewtwoY ? `rgba(232, 121, 249, ${(0.72 * (1 - it)).toFixed(3)})` : `rgba(192, 132, 252, ${(0.74 * (1 - it)).toFixed(3)})`);
          psDome.addColorStop(0.55, isMegaMewtwoY ? `rgba(147, 51, 234, ${(0.45 * (1 - it)).toFixed(3)})` : `rgba(126, 34, 206, ${(0.45 * (1 - it)).toFixed(3)})`);
          psDome.addColorStop(1, 'transparent');
          c.fillStyle = psDome;
          c.beginPath();
          c.arc(d.x, d.y, psDomeR, 0, Math.PI * 2);
          c.fill();

          // 6 Concentric Undulating Psychic Wavefront Rings (사이코 파동) radiating outward across the stage
          for (let w = 0; w < 6; w++) {
            const wt = clamp01((it - w * 0.085) / 0.56);
            if (wt <= 0 || wt >= 1) continue;
            const wAlpha = Math.sin(wt * Math.PI);
            const baseRx = 28 + easeOutCubic(wt) * (W * 0.58 + w * 26);
            const baseRy = baseRx * 0.66;
            const waveFreq = 8 + (w % 3) * 2;
            const waveAmp = (10 + (w % 2) * 7) * (1 - wt * 0.42);
            const steps = 64;

            c.beginPath();
            for (let s = 0; s <= steps; s++) {
              const theta = (s / steps) * Math.PI * 2;
              const und = Math.sin(theta * waveFreq + t * 24 + w * 1.4) * waveAmp;
              const px = d.x + Math.cos(theta) * (baseRx + und);
              const py = d.y + Math.sin(theta) * (baseRy + und * 0.72);
              if (s === 0) c.moveTo(px, py);
              else c.lineTo(px, py);
            }
            c.closePath();

            // Outer glowing magenta-violet wave aura
            c.globalAlpha = clamp01(wAlpha * 0.58);
            c.strokeStyle = w % 2 === 0 ? waveOuter : waveMid;
            c.lineWidth = (18 - w * 1.6) * (1 - wt * 0.45);
            c.stroke();

            // Crisp luminous inner wave crest
            c.globalAlpha = clamp01(wAlpha * 0.96);
            c.strokeStyle = w % 2 === 0 ? '#ffffff' : waveCore;
            c.lineWidth = (5.2 - w * 0.35) * (1 - wt * 0.4);
            c.stroke();
          }
          c.restore();

          // 12 Outward Spiraling Telekinetic Wave Ribbons
          for (let r = 0; r < 12; r++) {
            const ra = (r / 12) * Math.PI * 2 + it * 1.1;
            const rLen = 70 + easeOutExpo(it) * 320;
            drawAnimeRibbon(
              c,
              d.x,
              d.y,
              d.x + Math.cos(ra) * rLen,
              d.y + Math.sin(ra) * rLen * 0.76,
              clamp01(it * 1.3),
              24,
              10,
              t * 20 + r * 0.9,
              11 * (1 - it * 0.45),
              r % 2 === 0 ? waveOuter : waveMid,
              waveCore,
              (1 - it) * 0.94
            );
          }

          // Multi-layered psionic pressure crescents + central psychic star flash + spark needles
          drawShockArcs(c, d.x, d.y, 44 + it * 360, 30 + it * 240, it * 2.6, waveOuter, 16 * (1 - it), (1 - it) * 0.95, 8, 13);
          drawShockArcs(c, d.x, d.y, 28 + it * 265, 20 + it * 180, -it * 3.2, waveCore, 12 * (1 - it), (1 - it) * 0.9, 6, 7);
          drawGlintStar(c, d.x, d.y, 190 * env, t * 6.5, waveOuter, '#ffffff', env);
          emitSparkNeedles(it, waveCore, waveOuter, 2.35);
        }
      } else if (n === '다이맥스포') {
        applySignatureQuake(arenaEl, t, 0.38, 0.96, 25);
        const env = Math.sin(t * Math.PI);
        const bgOp =
          t < 0.10
            ? easeOutCubic(t / 0.10)
            : t <= 0.86
              ? 1
              : clamp01((1 - t) / 0.14);
        if (dynamaxPurpleBg) {
          dynamaxPurpleBg.style.opacity = (bgOp * 0.92).toFixed(3);
        }
        c.fillStyle = `rgba(56, 12, 92, ${clamp01(env * 1.15) * 0.62})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.615 && t < 0.72) {
          c.fillStyle = `rgba(245, 208, 254, ${(1 - (t - 0.615) / 0.105) * 0.48})`;
          c.fillRect(0, 0, W, H);
        }

        const coreX = a.x;
        const coreY = a.y - 16;

        // Calamity particles swirling across the deep purple battlefield throughout Dynamax Cannon
        drawCalamityParticles(c, W, H, coreX, coreY, d.x, d.y, t, clamp01(env * 1.25));

        // Phase 1 (t = 0..0.64): Extended slow Dragon energy gathering into Eternatus's core before launching all at once
        if (t < 0.65) {
          const cp = clamp01(t / 0.61);
          const slowPulse = 0.86 + 0.14 * Math.sin(t * 26);
          drawMagicSeal(c, coreX, coreY, 134 * easeOutCubic(cp), 0.46, t * 4.2, '#c084fc', '#f43f5e', 8, clamp01(cp * 1.4));
          drawMagicSeal(c, coreX, coreY, 88 * easeOutCubic(cp), 0.42, -t * 5.6, '#f43f5e', '#f5d0fe', 6, clamp01(cp * 1.25));
          drawShockArcs(c, coreX, coreY, 168 * (1 - cp * 0.68), 112 * (1 - cp * 0.68), -t * 4.4, '#e879f9', 7 * cp, clamp01(cp * 1.25), 6, 3);

          // 14 slow spiraling dragon energy ribbons & faceted shards drawn steadily into the core
          for (let k = 0; k < 14; k++) {
            const waveOffset = (k % 3) * 0.11;
            const streamCp = clamp01((cp - waveOffset) / (1 - waveOffset));
            const ka = (k / 14) * Math.PI * 2 + t * 2.8;
            const reach = 235 * (1 - easeInOutCubic(streamCp) * 0.72);
            const sx = coreX + Math.cos(ka) * reach;
            const sy = coreY + Math.sin(ka) * reach * 0.74;
            drawAnimeRibbon(
              c,
              sx,
              sy,
              coreX,
              coreY,
              clamp01(cp * 1.35),
              18 * (1 - streamCp * 0.45),
              7,
              t * 10 + k,
              11,
              k % 2 === 0 ? '#f43f5e' : '#a855f7',
              '#fdf4ff',
              clamp01(cp * 1.3) * 0.86
            );
            drawFacetedShard(
              c,
              lerp(sx, coreX, streamCp * 0.62),
              lerp(sy, coreY, streamCp * 0.62),
              30 * (1 - streamCp * 0.25),
              11,
              ka + Math.PI * 0.5,
              '#581c87',
              k % 2 === 0 ? '#f43f5e' : '#c084fc',
              '#ffffff',
              clamp01(cp * 1.25)
            );
          }

          // Compressing hyper-dense Dragon sphere at chest core, surging brightly right before firing
          const chargeSurge = t > 0.54 ? clamp01((t - 0.54) / 0.10) : 0;
          drawSphereOrb(
            c,
            coreX,
            coreY,
            (18 + easeInOutCubic(cp) * 42 + chargeSurge * 12) * slowPulse,
            '#6b21a8',
            chargeSurge > 0.4 ? '#f43f5e' : '#d946ef',
            '#ffffff',
            0.97
          );
          drawGlintStar(
            c,
            coreX,
            coreY,
            30 + cp * 58 + chargeSurge * 36,
            t * 5.2,
            '#f43f5e',
            '#ffffff',
            clamp01(cp * 1.3)
          );
        }

        // Phase 2 (t = 0.62..0.90): Sudden, all-at-once straight-line high-detail Dragon Energy Cannon Blast!
        if (t >= 0.62 && t <= 0.90) {
          const bt = clamp01((t - 0.62) / 0.085);
          const bf = t > 0.78 ? clamp01(1 - (t - 0.78) / 0.12) : 1;
          const beamEndX = lerp(coreX, d.x, easeOutExpo(bt));
          const beamEndY = lerp(coreY, d.y, easeOutExpo(bt));
          const dxB = beamEndX - coreX;
          const dyB = beamEndY - coreY;
          const beamLen = Math.hypot(dxB, dyB);
          const ux = beamLen > 1 ? dxB / beamLen : 1;
          const uy = beamLen > 1 ? dyB / beamLen : 0;
          const nx = -uy;
          const ny = ux;

          c.save();
          c.globalAlpha = bf;
          c.globalCompositeOperation = 'lighter';
          c.lineCap = 'round';

          // Outer crimson dragon bloom jacket
          c.strokeStyle = 'rgba(225, 29, 72, 0.5)';
          c.lineWidth = 84 * bf;
          c.beginPath();
          c.moveTo(coreX, coreY);
          c.lineTo(beamEndX, beamEndY);
          c.stroke();

          // Mid violet-magenta plasma jacket
          c.strokeStyle = 'rgba(192, 38, 211, 0.88)';
          c.lineWidth = 48 * bf;
          c.beginPath();
          c.moveTo(coreX, coreY);
          c.lineTo(beamEndX, beamEndY);
          c.stroke();

          // High-detail parallel outer energy rails flanking the main beam
          for (const side of [-1, 1]) {
            const off = side * 22 * bf;
            c.strokeStyle = side > 0 ? '#fda4af' : '#e879f9';
            c.lineWidth = 3.8 * bf;
            c.beginPath();
            c.moveTo(coreX + nx * off, coreY + ny * off);
            c.lineTo(beamEndX + nx * off, beamEndY + ny * off);
            c.stroke();
          }

          // White-hot straight inner beam core
          c.strokeStyle = '#fff1f2';
          c.lineWidth = 20 * bf;
          c.beginPath();
          c.moveTo(coreX, coreY);
          c.lineTo(beamEndX, beamEndY);
          c.stroke();

          // Crisp forward-swept dragon energy chevrons racing down the straight beam
          if (beamLen > 24) {
            for (let ch = 0; ch < 6; ch++) {
              const cf = (((t - 0.62) * 4.2 + ch / 6) % 1);
              const cx = lerp(coreX, beamEndX, cf);
              const cy = lerp(coreY, beamEndY, cf);
              const wing = 28 * bf;
              c.strokeStyle = ch % 2 === 0 ? '#ffffff' : '#fda4af';
              c.lineWidth = 3.4 * bf;
              c.beginPath();
              c.moveTo(cx - ux * 16 + nx * wing, cy - uy * 16 + ny * wing);
              c.lineTo(cx + ux * 12, cy + uy * 12);
              c.lineTo(cx - ux * 16 - nx * wing, cy - uy * 16 - ny * wing);
              c.stroke();
            }
          }

          // Compression shock rings + twin spiraling energy ribbons
          for (let r = 0; r < 5; r++) {
            const rf = clamp01(((t - 0.62) * 3.6 + r * 0.2) % 1);
            const rx = lerp(coreX, beamEndX, rf);
            const ry = lerp(coreY, beamEndY, rf);
            drawShockArcs(c, rx, ry, 20 + rf * 36, 38 + rf * 48, ang, r % 2 === 0 ? '#fda4af' : '#e879f9', 6.5 * bf, bf * 0.92, 5, r + 1);
          }
          drawAnimeRibbon(c, coreX, coreY, beamEndX, beamEndY, 1, 26, 11, t * 34, 34, '#e11d48', '#fdf4ff', bf * 0.92);
          drawAnimeRibbon(c, coreX, coreY, beamEndX, beamEndY, -1, 26, 11, -t * 32, 34, '#9333ea', '#ffe4e6', bf * 0.88);
          c.restore();
        }

        // Phase 3 (t = 0.69..1.00): Beam embeds into defender -> explosive Dragon shock detonation
        if (t >= 0.69) {
          const it = clamp01((t - 0.69) / 0.31);
          drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f43f5e', '#f5d0fe', 48, Math.sin(it * Math.PI) * 0.9);
          for (let k = 0; k < 6; k++) {
            const kt = clamp01((it - k * 0.065) / 0.54);
            if (kt <= 0 || kt >= 1) continue;
            const ox = d.x + (k === 0 ? 0 : Math.cos(k * 2.15) * 40);
            const oy = d.y + (k === 0 ? -4 : Math.sin(k * 2.15) * 28);
            drawAnimeBurst(
              c,
              ox,
              oy,
              (k === 0 ? 335 : 235) * Math.sin(kt * Math.PI),
              k % 2 === 0 ? '#e11d48' : '#a855f7',
              '#fff1f2',
              17 + k * 7,
              24,
              clamp01(1.05 - kt * 0.18)
            );
          }
          drawGlintStar(c, d.x, d.y, 134 * Math.sin(it * Math.PI), it * 4.5, '#f43f5e', '#ffffff', clamp01((1 - it) * 1.25));
          drawShockArcs(c, d.x, d.y, 38 + it * 265, 26 + it * 170, it * 2.6, '#fda4af', 13 * (1 - it), 1 - it, 8, 5);
          drawShockArcs(c, d.x, d.y, 26 + it * 200, 18 + it * 130, -it * 3.1, '#c084fc', 9 * (1 - it), 1 - it, 6, 9);
          for (let s = 0; s < 18; s++) {
            const sa = (s / 18) * Math.PI * 2 + 0.15;
            const sr = 32 + it * 240;
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * sr * 0.8, 44 * (1 - it * 0.32), 16 * (1 - it * 0.32), sa + Math.PI * 0.5, '#9f1239', s % 2 ? '#f43f5e' : '#c084fc', '#ffffff', 1 - it);
          }
          emitSparkNeedles(it, '#fff1f2', '#f43f5e', 2.55);
        }
      } else if (n === '무한다이빔') {
        applySignatureQuake(arenaEl, t, 0.52, 0.98, 30);
        const env = Math.sin(t * Math.PI);
        const bgOp =
          t < 0.08
            ? easeOutCubic(t / 0.08)
            : t <= 0.88
              ? 1
              : clamp01((1 - t) / 0.12);
        if (dynamaxPurpleBg) {
          dynamaxPurpleBg.style.opacity = bgOp.toFixed(3);
        }
        c.fillStyle = `rgba(44, 6, 78, ${clamp01(env * 1.15) * 0.66})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.58 && t < 0.70) {
          c.fillStyle = `rgba(254, 205, 211, ${(1 - (t - 0.58) / 0.12) * 0.62})`;
          c.fillRect(0, 0, W, H);
        }

        const originX = a.x;
        const originY = a.y - 24;
        const frontX = lerp(a.x, d.x, 0.16);
        const frontY = lerp(a.y - 20, d.y, 0.16);

        // Calamity particles + swirling Dynamax particles filling the deep purple arena
        drawCalamityParticles(c, W, H, originX, originY, d.x, d.y, t, clamp01(env * 1.3));
        drawDynamaxParticles(c, W, H, originX, originY, t, clamp01(env * 1.3));

        // Ground fissure calamity pillars erupting from below (kept throughout)
        if (t < 0.95) {
          const gp = t < 0.25 ? clamp01(t / 0.25) : t > 0.78 ? clamp01(1 - (t - 0.78) / 0.17) : 1;
          for (let p = 0; p < 9; p++) {
            const px = lerp(45, W - 45, p / 8);
            const ph = (95 + (p % 3) * 52) * gp;
            const pw = 11 + (p % 2) * 9;
            const pg = c.createLinearGradient(px, H, px, H - ph);
            pg.addColorStop(0, 'rgba(225, 29, 72, 0.9)');
            pg.addColorStop(0.55, 'rgba(168, 85, 247, 0.68)');
            pg.addColorStop(1, 'rgba(255, 255, 255, 0)');
            c.fillStyle = pg;
            c.fillRect(px - pw * 0.5, H - ph, pw, ph);
          }
        }

        // Phase 1 (t = 0..0.38): Vast, countless Dragon energy streams & particles gathering from all directions
        if (t < 0.42) {
          const gp = clamp01(t / 0.34);
          const fadeOut = t > 0.34 ? clamp01(1 - (t - 0.34) / 0.08) : 1;
          drawMagicSeal(c, originX, originY, 148 * easeOutCubic(gp), 0.48, -t * 9.5, '#ef4444', '#f5d0fe', 12, clamp01(gp * 1.35) * fadeOut);
          drawMagicSeal(c, originX, originY, 96 * easeOutCubic(gp), 0.42, t * 7.5, '#a855f7', '#fecdd3', 8, clamp01(gp * 1.25) * fadeOut);

          for (let k = 0; k < 28; k++) {
            const ka = (k / 28) * Math.PI * 2 + hash(k * 3.1) * 0.25 + t * 2.4;
            const startR = 260 + (k % 4) * 72;
            const progress = clamp01(gp * (0.85 + (k % 3) * 0.12));
            const curR = lerp(startR, 14, easeOutCubic(progress));
            const sx = originX + Math.cos(ka) * startR;
            const sy = originY + Math.sin(ka) * startR * 0.72;
            const cx = originX + Math.cos(ka) * curR;
            const cy = originY + Math.sin(ka) * curR * 0.72;
            drawAnimeRibbon(
              c,
              sx,
              sy,
              cx,
              cy,
              1,
              14,
              6,
              t * 16 + k,
              7 + (k % 3) * 2,
              k % 2 === 0 ? '#e11d48' : '#a855f7',
              '#e879f9',
              0.78 * fadeOut
            );
            drawSphereOrb(
              c,
              cx,
              cy,
              6 + (k % 3) * 3,
              '#581c87',
              k % 2 === 0 ? '#e11d48' : '#9333ea',
              '#e879f9',
              0.92 * fadeOut
            );
          }
          drawSphereOrb(c, originX, originY, 26 + gp * 30, '#581c87', '#e11d48', '#e879f9', 0.96 * fadeOut);
        }

        // Phase 2 (t = 0.26..0.56): 5 smaller Dragon Waves rotating & converging in front of Eternatus
        if (t >= 0.26 && t <= 0.56) {
          const wp = clamp01((t - 0.26) / 0.27);
          const wf = t > 0.53 ? clamp01(1 - (t - 0.53) / 0.03) : 1;
          const orbitR = lerp(118, 6, easeInOutCubic(wp));
          const spinBase = wp * Math.PI * 3.8;

          drawMagicSeal(c, frontX, frontY, lerp(115, 42, wp), 0.56, t * 12, '#e11d48', '#c084fc', 5, clamp01(wp * 1.4) * wf);

          for (let w = 0; w < 5; w++) {
            const wa = spinBase + (w / 5) * Math.PI * 2;
            const wx = frontX + Math.cos(wa) * orbitR;
            const wy = frontY + Math.sin(wa) * orbitR * 0.72;
            const prevWa = wa - 0.65;
            const tx = frontX + Math.cos(prevWa) * (orbitR + 26 * (1 - wp));
            const ty = frontY + Math.sin(prevWa) * (orbitR + 26 * (1 - wp)) * 0.72;

            drawAnimeRibbon(
              c,
              tx,
              ty,
              wx,
              wy,
              1,
              9,
              5,
              t * 22 + w,
              10,
              w % 2 === 0 ? '#e11d48' : '#9333ea',
              '#e879f9',
              0.92 * wf
            );
            drawAnimeSlashArc(
              c,
              wx,
              wy,
              24 * (1 - wp * 0.25),
              wa + Math.PI * 0.5,
              1.65,
              12,
              1,
              w % 2 === 0 ? '#f43f5e' : '#c084fc',
              '#e879f9',
              0.42
            );
            drawSphereOrb(
              c,
              wx,
              wy,
              14 + 5 * Math.sin(wp * Math.PI),
              '#581c87',
              w % 2 === 0 ? '#e11d48' : '#9333ea',
              '#e879f9',
              0.98 * wf
            );
          }

          // Eternatus violet-crimson convergence core right in front of Eternatus
          const coreScale = easeInOutCubic(wp);
          drawSphereOrb(c, frontX, frontY, 18 + coreScale * 46, '#581c87', '#e11d48', '#e879f9', coreScale * wf);
        }

        // Phase 3 (t = 0.52..0.85): 2x-scale Eternatus-colored Dynamax Dragon Beam (2x size of 다이맥스포)
        if (t >= 0.52 && t <= 0.85) {
          const bt = clamp01((t - 0.52) / 0.14);
          const bf = t > 0.71 ? clamp01(1 - (t - 0.71) / 0.14) : 1;
          const beamEndX = lerp(frontX, d.x, easeOutCubic(bt));
          const beamEndY = lerp(frontY, d.y, easeOutCubic(bt));
          const dxB = beamEndX - frontX;
          const dyB = beamEndY - frontY;
          const beamLen = Math.hypot(dxB, dyB);
          const ux = beamLen > 1 ? dxB / beamLen : 1;
          const uy = beamLen > 1 ? dyB / beamLen : 0;
          const nx = -uy;
          const ny = ux;
          const fAng = Math.atan2(d.y - frontY, d.x - frontX);

          c.save();
          c.globalAlpha = bf;
          c.globalCompositeOperation = 'lighter';
          c.lineCap = 'round';

          // 2x Outer Deep Eternatus Crimson-Purple Aura Beam (160px)
          c.strokeStyle = 'rgba(190, 18, 60, 0.56)';
          c.lineWidth = 160 * bf;
          c.beginPath();
          c.moveTo(frontX, frontY);
          c.lineTo(beamEndX, beamEndY);
          c.stroke();

          // 2x Mid Eternatus Royal Violet Plasma Sheath (92px)
          c.strokeStyle = 'rgba(147, 51, 234, 0.88)';
          c.lineWidth = 92 * bf;
          c.beginPath();
          c.moveTo(frontX, frontY);
          c.lineTo(beamEndX, beamEndY);
          c.stroke();

          // Detailed parallel outer Eternatus Dragon Energy rails
          for (const side of [-1, 1]) {
            const off = side * 40 * bf;
            c.strokeStyle = side > 0 ? '#f43f5e' : '#c084fc';
            c.lineWidth = 6 * bf;
            c.beginPath();
            c.moveTo(frontX + nx * off, frontY + ny * off);
            c.lineTo(beamEndX + nx * off, beamEndY + ny * off);
            c.stroke();
          }

          // 2x Intense Eternatus Magenta-Crimson Core (36px, Eternatus colors instead of white)
          c.strokeStyle = '#e879f9';
          c.lineWidth = 36 * bf;
          c.beginPath();
          c.moveTo(frontX, frontY);
          c.lineTo(beamEndX, beamEndY);
          c.stroke();

          c.strokeStyle = '#f43f5e';
          c.lineWidth = 18 * bf;
          c.beginPath();
          c.moveTo(frontX, frontY);
          c.lineTo(beamEndX, beamEndY);
          c.stroke();

          // Racing Eternatus Chevrons & Shock Rings along the 2x beam
          if (beamLen > 30) {
            for (let ch = 0; ch < 7; ch++) {
              const cf = (((t - 0.52) * 3.8 + ch / 7) % 1);
              const cx = lerp(frontX, beamEndX, cf);
              const cy = lerp(frontY, beamEndY, cf);
              const wing = 52 * bf;
              c.strokeStyle = ch % 2 === 0 ? '#e879f9' : '#fb7185';
              c.lineWidth = 5.5 * bf;
              c.beginPath();
              c.moveTo(cx - ux * 28 + nx * wing, cy - uy * 28 + ny * wing);
              c.lineTo(cx + ux * 18, cy + uy * 18);
              c.lineTo(cx - ux * 28 - nx * wing, cy - uy * 28 - ny * wing);
              c.stroke();
              drawShockArcs(c, cx, cy, 34 * bf, 74 * bf, fAng, ch % 2 === 0 ? '#f43f5e' : '#c084fc', 9 * bf, bf * 0.88, 6, ch + 2);
            }
          }

          const fl = Math.floor(t * 36);
          for (let k = 0; k < 5; k++) {
            drawAnimeBolt(
              c,
              frontX + nx * (k - 2) * 18,
              frontY + ny * (k - 2) * 18,
              beamEndX + nx * (k - 2) * 14,
              beamEndY + ny * (k - 2) * 14,
              42,
              8,
              k % 2 === 0 ? '#e879f9' : '#fb7185',
              k % 2 === 0 ? '#e11d48' : '#9333ea',
              4.4,
              fl + k * 7,
              1
            );
          }
          drawAnimeRibbon(c, frontX, frontY, beamEndX, beamEndY, 1, 56, 12, t * 34, 48, '#e11d48', '#f472b6', bf * 0.95);
          drawAnimeRibbon(c, frontX, frontY, beamEndX, beamEndY, -1, 56, 12, -t * 32, 48, '#9333ea', '#e879f9', bf * 0.92);
          c.restore();
        }

        // Phase 4 (t = 0.58..1.00): Pure upward Eternatus Dragon Pillar Beams piercing beneath opponent (zero radial spikes)
        if (t >= 0.58) {
          const it = clamp01((t - 0.58) / 0.42);

          // 15 dense Eternatus-colored Dragon Pillar Beams erupting upward beneath the opponent and piercing straight through!
          const pillarCount = 15;
          const baseGroundY = Math.min(H, d.y + 145);
          for (let k = 0; k < pillarCount; k++) {
            const delay = (k % 5) * 0.045 + Math.floor(k / 5) * 0.025;
            const pt = clamp01((it - delay) / 0.72);
            if (pt <= 0 || pt >= 1) continue;
            const offsetX = ((k / (pillarCount - 1)) - 0.5) * 255 + (hash(k * 7.3) - 0.5) * 14;
            const px = d.x + offsetX;
            const pEnv = Math.sin(pt * Math.PI);
            const pReach = easeOutExpo(clamp01(pt * 2.1));
            const maxReach = 355 + (k % 3) * 60 - Math.abs(offsetX) * 0.35;
            const tipY = baseGroundY - maxReach * pReach;
            const halfCol = (10 + (k % 3) * 5) * pEnv;

            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = clamp01(pEnv * 1.15);

            // Outer Eternatus violet-crimson beam shaft
            const pg = c.createLinearGradient(px, baseGroundY, px, tipY);
            pg.addColorStop(0, k % 2 === 0 ? 'rgba(147, 51, 234, 0.96)' : 'rgba(225, 29, 72, 0.96)');
            pg.addColorStop(0.55, k % 2 === 0 ? 'rgba(217, 70, 239, 0.92)' : 'rgba(244, 63, 94, 0.92)');
            pg.addColorStop(0.92, k % 2 === 0 ? 'rgba(232, 121, 249, 0.85)' : 'rgba(251, 113, 133, 0.85)');
            pg.addColorStop(1, 'rgba(168, 85, 247, 0)');
            c.fillStyle = pg;
            c.fillRect(px - halfCol * 1.85, tipY, halfCol * 3.7, baseGroundY - tipY);

            // Piercing Eternatus magenta-crimson inner beam column (no white)
            c.fillStyle = k % 2 === 0 ? '#e879f9' : '#fb7185';
            c.globalAlpha = clamp01(pEnv * 0.9);
            c.fillRect(px - halfCol * 0.56, tipY + 14, halfCol * 1.12, Math.max(0, baseGroundY - tipY - 14));

            c.restore();
          }

          drawShockArcs(c, d.x, baseGroundY - 18, 48 + it * 185, 18 + it * 42, 0, '#e879f9', 10 * (1 - it), 1 - it, 8, 12);
        }
      } else if (n === '마그마스톰') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 17);
        c.fillStyle = `rgba(38, 6, 2, ${Math.sin(t * Math.PI) * 0.85})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.56) {
          c.fillStyle = 'rgba(254, 215, 170, 0.48)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f97316', '#fef08a', 40, Math.sin(t * Math.PI) * 0.6);

        // Phase 1: Heatran volcanic magma seal & blazing streams converging on target
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.44);
          drawMagicSeal(c, d.x, d.y + 38, 124 * cp, 0.36, t * 8, '#ea580c', '#fef08a', 7, cp);
          drawAnimeBurst(c, a.x, a.y - 18, 165 * cp, '#ea580c', '#fef08a', 9, 20);
          for (let k = -2; k <= 2; k++) {
            drawAnimeRibbon(c, a.x, a.y, lerp(a.x, d.x, cp), lerp(a.y, d.y, cp), 1, k * 24, 12, t * 28 + k, 32, '#dc2626', '#fef08a', 0.94);
          }
        }
        // Phase 2 & 3: Swirling colossal volcanic magma tornado vortex + inferno pillar
        if (t >= 0.2) {
          const vt = clamp01((t - 0.2) / 0.8);
          const vAlpha = Math.sin(vt * Math.PI);
          drawLightPillar(c, d.x, d.y + 46, 360, 118, '#b91c1c', '#f97316', '#fef08a', vAlpha * 0.88, t);
          for (let k = 0; k < 10; k++) {
            const ka = (k / 10) * Math.PI * 2 + t * 15;
            const radX = 96 * (1 - vt * 0.14);
            drawAnimeRibbon(
              c,
              d.x + Math.cos(ka) * radX,
              d.y + 52,
              d.x + Math.cos(ka + 1.5) * (radX * 0.72),
              d.y - 165,
              1,
              38,
              15,
              t * 34 + k,
              28,
              k % 2 ? '#dc2626' : '#f97316',
              '#fef08a',
              vAlpha
            );
          }
          for (let f = -5; f <= 5; f++) {
            drawAnimeFlame(c, d.x + f * 20, d.y + 44, (112 - Math.abs(f) * 8) * vAlpha, f * 0.16, t * 30 + f, '#b91c1c', '#f97316', '#ffffff', vAlpha);
          }
          drawShockArcs(c, d.x, d.y + 30, 36 + vt * 265, 16 + vt * 105, 0, '#fb923c', 12 * vAlpha, vAlpha, 7, 4);
          if (t >= 0.45) {
            const it = (t - 0.45) / 0.55;
            drawAnimeBurst(c, d.x, d.y, 375 * Math.sin(it * Math.PI), '#ea580c', '#ffffff', 18, 26);
            emitSparkNeedles(it, '#fef08a', '#dc2626', 2.2);
          }
        }
      } else if (n === '얼어붙은 세계') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 17);
        c.fillStyle = `rgba(4, 18, 44, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.55) {
          c.fillStyle = 'rgba(224, 242, 254, 0.48)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#e0f2fe', 40, Math.sin(t * Math.PI) * 0.6);

        // Phase 1 & 2: Sweeping sub-zero arctic blizzard wave & giant cryo seal
        const waveP = easeOutExpo(clamp01(t / 0.52));
        drawMagicSeal(c, d.x, d.y + 30, 155 * waveP, 0.38, -t * 4, '#0284c7', '#bae6fd', 6, Math.sin(t * Math.PI) * 0.9);
        drawAnimeRibbon(c, a.x, a.y - 24, lerp(a.x, d.x + 90, waveP), lerp(a.y, d.y, waveP), 1, 68, 12, t * 26, 56, '#0284c7', '#e0f2fe', 0.95 * Math.sin(t * Math.PI));
        drawAnimeRibbon(c, a.x, a.y + 22, lerp(a.x, d.x + 90, waveP), lerp(a.y, d.y, waveP), -1, 54, 12, t * 26 + 2, 42, '#38bdf8', '#ffffff', 0.92 * Math.sin(t * Math.PI));
        drawIceCrystalStar(c, a.x, a.y - 16, 62 * Math.sin(Math.min(1, t * 1.8) * Math.PI), t * 6, '#38bdf8', '#ffffff', 0.9);

        // Phase 2 & 3: Erupting giant glacial ice monoliths encasing defender + cryo pillar
        if (t >= 0.24) {
          const gt = clamp01((t - 0.24) / 0.76);
          const gFade = Math.sin(gt * Math.PI);
          drawLightPillar(c, d.x, d.y + 44, 355, 114, '#0369a1', '#38bdf8', '#ffffff', gFade * 0.88, t);
          for (let k = -4; k <= 4; k++) {
            const grow = easeOutExpo(clamp01((gt - Math.abs(k) * 0.03) / 0.32));
            drawFacetedShard(
              c,
              d.x + k * 24,
              d.y + 44,
              (225 - Math.abs(k) * 20) * grow,
              27,
              k * 0.15,
              '#0369a1',
              '#38bdf8',
              '#ffffff',
              gFade
            );
          }
        }
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawIceCrystalStar(c, d.x, d.y - 12, 130 * Math.sin(it * Math.PI), t * 4, '#7dd3fc', '#ffffff', 1 - it * 0.3);
          drawAnimeBurst(c, d.x, d.y, 370 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 31, 24);
          drawShockArcs(c, d.x, d.y + 22, 38 + it * 285, 18 + it * 118, 0, '#bae6fd', 13 * (1 - it), 1 - it, 7, 5);
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 2.2);
        }
      } else if (n === '콜드플레어') {
        applySignatureQuake(arenaEl, t, 0.44, 0.95, 20);
        c.fillStyle = `rgba(26, 6, 12, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.56) {
          c.fillStyle = 'rgba(254, 215, 170, 0.48)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f97316', '#38bdf8', 42, Math.sin(t * Math.PI) * 0.62);

        // Phase 1: Sub-zero ice crystal & white-hot flame vortex gathering at White Kyurem
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.42);
          drawMagicSeal(c, a.x, a.y - 24, 96 * cp, 0.62, t * 7, '#f97316', '#38bdf8', 6, Math.sin(cp * Math.PI));
          drawAnimeBurst(c, a.x, a.y - 26, 185 * Math.sin(cp * Math.PI * 0.9), '#f97316', '#e0f2fe', Math.floor(t * 24), 22);
          for (let k = 0; k < 10; k++) {
            const ka = (k / 10) * Math.PI * 2 + t * 10;
            drawAnimeFlame(c, a.x + Math.cos(ka) * 44, a.y - 20 + Math.sin(ka) * 32, 48 * cp, ka + Math.PI * 0.5, t * 24 + k, '#dc2626', '#f97316', '#fef08a', 0.96);
            drawFacetedShard(c, a.x + Math.cos(ka + 0.4) * 64 * (1 - cp * 0.4), a.y - 20 + Math.sin(ka + 0.4) * 48 * (1 - cp * 0.4), 34 * cp, 12, ka, '#0284c7', '#bae6fd', '#ffffff', 0.92);
          }
        }
        // Phase 2: Spiraling dual Blaze-Frost flare comet + ice-fire ribbons
        if (t >= 0.16 && t <= 0.66) {
          const p = easeOutExpo(clamp01((t - 0.16) / 0.38));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y - 28, d.y, p);
          drawAnimeRibbon(c, a.x, a.y - 28, cx, cy, 1, 56, 14, t * 32, 56, '#dc2626', '#fef08a', 0.98);
          drawAnimeRibbon(c, a.x, a.y - 28, cx, cy, -1, 48, 14, t * 32 + 2.4, 42, '#38bdf8', '#ffffff', 0.94);
          for (let k = 0; k < 12; k++) {
            const ka = (k / 12) * Math.PI * 2 + t * 15;
            drawAnimeFlame(c, cx + Math.cos(ka) * 36, cy + Math.sin(ka) * 30, 64, ang + Math.PI * 0.5, t * 26 + k, '#dc2626', '#f97316', '#ffffff', 0.96);
          }
        }
        // Phase 3: Colossal Frost-Flame eruption + twin light pillars & shattering glacier inferno
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 46, 390, 126, '#dc2626', '#f97316', '#e0f2fe', Math.sin(it * Math.PI) * 0.95, t);
          for (let k = -5; k <= 5; k++) {
            drawAnimeFlame(c, d.x + k * 23, d.y + 46, (104 - Math.abs(k) * 7) * Math.sin(it * Math.PI), k * 0.18, t * 30 + k, '#dc2626', '#f97316', '#fef08a', 1 - it * 0.2);
          }
          for (let k = -3; k <= 3; k++) {
            const grow = easeOutExpo(clamp01(it * 2.5));
            drawFacetedShard(c, d.x + k * 28, d.y + 42, (185 - Math.abs(k) * 18) * grow, 24, k * 0.18, '#0369a1', '#7dd3fc', '#ffffff', 1 - it);
          }
          drawAnimeBurst(c, d.x, d.y, 410 * Math.sin(it * Math.PI), '#f97316', '#ffffff', 22, 28);
          drawShockArcs(c, d.x, d.y + 22, 40 + it * 290, 20 + it * 120, 0, '#fef08a', 14 * (1 - it), 1 - it, 7, 4);
          drawShockArcs(c, d.x, d.y + 18, 28 + it * 235, 16 + it * 96, 0.25, '#38bdf8', 10 * (1 - it), 1 - it, 6, 8);
          emitSparkNeedles(it, '#fef08a', '#38bdf8', 2.25);
        }
      } else if (n === '프리즈볼트') {
        applySignatureQuake(arenaEl, t, 0.44, 0.95, 20);
        c.fillStyle = `rgba(4, 10, 34, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.56) {
          c.fillStyle = 'rgba(186, 230, 253, 0.48)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#facc15', 42, Math.sin(t * Math.PI) * 0.62);

        // Phase 1: Black Kyurem charging azure-gold plasma inside frozen thunder seal
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.42);
          const fl = Math.floor(t * 24);
          drawMagicSeal(c, a.x, a.y - 26, 98 * cp, 0.6, -t * 7, '#38bdf8', '#facc15', 6, Math.sin(cp * Math.PI));
          drawAnimeBurst(c, a.x, a.y - 28, 185 * Math.sin(cp * Math.PI * 0.9), '#38bdf8', '#fef08a', fl, 22);
          for (let k = 0; k < 8; k++) {
            const ca = (k / 8) * Math.PI * 2 + t * 11;
            drawAnimeBolt(c, a.x + Math.cos(ca) * 145 * (1 - cp * 0.55), a.y - 28 + Math.sin(ca) * 115 * (1 - cp * 0.55), a.x, a.y - 28, 32, 7, '#ffffff', k % 2 ? '#facc15' : '#38bdf8', 4.5, fl + k * 3, 2);
          }
        }
        // Phase 2: Electrified glacier lance + twin plasma lightning bolts
        if (t >= 0.16 && t <= 0.72) {
          const p = easeOutExpo(clamp01((t - 0.16) / 0.34));
          const tx = lerp(a.x, d.x, p);
          const ty = lerp(a.y - 28, d.y, p);
          const fl = Math.floor(t * 28);
          drawAnimeRibbon(c, a.x, a.y - 28, tx, ty, 1, 52, 14, t * 32, 50, '#0284c7', '#e0f2fe', 0.98);
          drawAnimeBolt(c, a.x, a.y - 28, tx, ty, 88, 15, '#ffffff', '#facc15', 10.5, fl * 2, 4);
          drawAnimeBolt(c, a.x, a.y - 28, tx, ty, 66, 13, '#e0f2fe', '#6366f1', 6.5, fl * 3.1, 3);
        }
        // Phase 3: Giant electrified ice spikes + sky-to-target thunder pillar explosion
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          const fl = Math.floor(t * 28);
          drawLightPillar(c, d.x, d.y + 46, 390, 124, '#1d4ed8', '#38bdf8', '#fef08a', Math.sin(it * Math.PI) * 0.95, t);
          for (let k = -4; k <= 4; k++) {
            const grow = easeOutExpo(clamp01((it - Math.abs(k) * 0.03) * 2.4));
            drawFacetedShard(c, d.x + k * 25, d.y + 44, (210 - Math.abs(k) * 20) * grow, 26, k * 0.15, '#1e3a8a', '#38bdf8', '#fef08a', 1 - it);
          }
          if (t < 0.92) {
            drawAnimeBolt(c, d.x, 4, d.x, d.y + 22, 76, 13, '#ffffff', '#facc15', 11, fl * 2.5, 4);
            drawAnimeBolt(c, d.x - 165, d.y - 115, d.x + 165, d.y + 115, 52, 10, '#ffffff', '#38bdf8', 6, fl + 2, 2);
            drawAnimeBolt(c, d.x + 165, d.y - 110, d.x - 165, d.y + 110, 52, 10, '#ffffff', '#818cf8', 5.5, fl + 5, 2);
          }
          drawAnimeBurst(c, d.x, d.y, 410 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 16, 28);
          drawShockArcs(c, d.x, d.y + 18, 40 + it * 290, 24 + it * 135, 0.2, '#facc15', 14 * (1 - it), 1 - it, 7, 4);
          emitSparkNeedles(it, '#fef08a', '#38bdf8', 2.25);
        }
      } else if (n === '암흑강타') {
        applySignatureQuake(arenaEl, t, 0.48, 0.96, 25);
        c.fillStyle = `rgba(8, 2, 16, ${Math.sin(t * Math.PI) * 0.88})`;
        c.fillRect(0, 0, W, H);
        if ((t > 0.47 && t < 0.54) || (t > 0.56 && t < 0.65)) {
          c.fillStyle = t > 0.56 ? 'rgba(225, 29, 72, 0.45)' : 'rgba(255, 255, 255, 0.36)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#e11d48', '#7e22ce', 38, Math.sin(t * Math.PI) * 0.58);

        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        const dashDx = (d.x - a.x) * 0.88;
        const dashDy = (d.y - a.y) * 0.88;

        // Physical Urshifu body movement: windup -> headbutt slam -> smooth recoil back
        if (atkEl) {
          if (t < 0.34) {
            const wp = easeOutCubic(t / 0.34);
            atkEl.style.transform = `translate(${(-ux * 14 * wp).toFixed(1)}px, ${(-uy * 14 * wp).toFixed(1)}px)`;
          } else if (t < 0.52) {
            const dp = easeOutExpo(clamp01((t - 0.34) / 0.14));
            atkEl.style.transform = `translate(${lerp(-ux * 14, dashDx, dp).toFixed(1)}px, ${lerp(-uy * 14, dashDy, dp).toFixed(1)}px)`;
          } else {
            const ret = easeOutCubic(clamp01((t - 0.52) / 0.24));
            atkEl.style.transform = `translate(${(dashDx * (1 - ret)).toFixed(1)}px, ${(dashDy * (1 - ret)).toFixed(1)}px)`;
          }
        }

        // Phase 1 (0 -> 0.34): Black waves gathering & condensing into Urshifu's hand
        if (t < 0.34) {
          const cp = easeOutCubic(t / 0.34);
          const hx = a.x + ux * 18 - ux * 14 * cp;
          const hy = a.y + uy * 18 - 6 - uy * 14 * cp;

          // Inward-contracting obsidian wave rings converging onto Urshifu's hand
          for (let w = 0; w < 3; w++) {
            const wt = (cp * 2.1 + w / 3) % 1;
            const wr = 115 * (1 - easeOutCubic(wt)) + 10;
            c.save();
            c.globalAlpha = clamp01(Math.sin(wt * Math.PI) * 0.92);
            c.strokeStyle = w % 2 === 0 ? '#09090b' : '#9333ea';
            c.lineWidth = 6 * (1 - wt * 0.4);
            c.beginPath();
            c.arc(hx, hy, wr, 0, Math.PI * 2);
            c.stroke();
            c.strokeStyle = '#e11d48';
            c.lineWidth = 2.2;
            c.stroke();
            c.restore();
          }

          drawCircularAura(c, hx, hy, 96 * (1 - cp * 0.58), '#09090b', '#7e22ce', '#e11d48', cp * 0.95, 8, 9, -t * 9);
          drawSphereOrb(c, hx, hy, 18 + cp * 18, '#050208', '#7e22ce', '#fecdd3', cp);
        }

        // Phase 2 (0.34 -> 0.54): Headbutt blitz + collision shockwave
        if (t >= 0.34 && t < 0.56) {
          const sp = easeOutExpo(clamp01((t - 0.34) / 0.14));
          const cx = lerp(a.x, d.x, sp);
          const cy = lerp(a.y, d.y, sp);
          const wakeA = t > 0.48 ? clamp01(1 - (t - 0.48) / 0.08) : 1;
          drawMotionStreak(c, cx, cy, ang, 76, '#581c87', '#e11d48', 0.95 * wakeA);
          drawCircularAura(c, cx, cy, 46, '#09090b', '#7e22ce', '#e11d48', 0.9 * wakeA, 6, 8, t * 22);
          drawSphereOrb(c, cx, cy, 34, '#09090b', '#e11d48', '#ffffff', 0.92 * wakeA);

          if (t >= 0.47) {
            const ht = clamp01((t - 0.47) / 0.09);
            drawAnimeBurst(c, d.x, d.y, 190 * Math.sin(ht * Math.PI), '#e11d48', '#ffffff', 12, 18);
            drawShockArcs(c, d.x, d.y, 26 + ht * 135, 16 + ht * 72, 0, '#09090b', 12 * (1 - ht), 1 - ht, 7, 4);
          }
        }

        // Phase 3 (0.50 -> 1.0): Post-headbutt Fist Impact + Abyssal Explosion
        if (t >= 0.5) {
          const it = (t - 0.5) / 0.5;
          const fistAlpha = clamp01(1 - Math.max(0, it - 0.45) / 0.55);
          const shakeX = Math.sin(t * 105) * 6 * (1 - it);
          const shakeY = Math.cos(t * 92) * 5 * (1 - it);
          const fistScale = it < 0.18 ? 78 + (it / 0.18) * 38 : 116 - it * 18;

          drawAnimeBurst(c, d.x, d.y, 355 * Math.sin(clamp01(it * 1.1) * Math.PI), '#9f1239', '#ffffff', 16, 26);
          drawCircularAura(c, d.x, d.y, 40 + easeOutCubic(it) * 265, '#09090b', '#e11d48', '#fecdd3', (1 - it) * 0.98, 18 * (1 - it * 0.4), 12, it * 2.5);
          drawCircularAura(c, d.x, d.y, 24 + easeOutExpo(it) * 195, '#7e22ce', '#f43f5e', '#ffffff', (1 - it) * 0.94, 12 * (1 - it * 0.35), 9, -it * 3.4);

          drawSphereOrb(c, d.x, d.y, 78 * Math.sin(clamp01(it * 1.15) * Math.PI), '#09090b', '#e11d48', '#ffffff', (1 - it) * 0.94);
          for (let k = 0; k < 14; k++) {
            const oa = (k / 14) * Math.PI * 2 + 0.3;
            const or = 28 + easeOutCubic(it) * (160 + (k % 3) * 45);
            drawSphereOrb(
              c,
              d.x + Math.cos(oa) * or,
              d.y + Math.sin(oa) * or,
              (13 - (k % 3) * 2.5) * (1 - it * 0.45),
              '#09090b',
              k % 2 ? '#e11d48' : '#7e22ce',
              '#fecdd3',
              1 - it
            );
          }

          drawAnimeFist(c, d.x + shakeX, d.y + shakeY, fistScale, ang, '#09090b', '#e11d48', '#ffffff', fistAlpha);
          emitSparkNeedles(it, '#fecdd3', '#e11d48', 2.2);
        }
      } else if (n === '수류연타') {
        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.1,
          impactT: 0.44,
          returnEnd: 0.9,
          arcLift: 14,
          slamScale: 1.1,
          tiltDeg: 10,
        });
        applySignatureQuake(arenaEl, t, 0.48, 0.94, 14);
        c.fillStyle = `rgba(4, 16, 40, ${Math.sin(t * Math.PI) * 0.72})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.48 && t < 0.6) {
          c.fillStyle = 'rgba(224, 242, 254, 0.36)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#0ea5e9', '#e0f2fe', 32, Math.sin(t * Math.PI) * 0.56);

        // Phase 1: Surging hydro-fist streaking rapidly into target (plays per 3-hit strike)
        if (t < 0.48) {
          const p = easeOutExpo(clamp01((t - 0.08) / 0.36));
          const fx = lerp(a.x, d.x, p);
          const fy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 14;
          drawMotionStreak(c, fx, fy, ang, 64, '#0284c7', '#e0f2fe', 0.92);
          drawCircularAura(c, fx, fy, 34 + p * 22, '#0284c7', '#38bdf8', '#ffffff', 0.85, 6, 6, t * 14);
          drawAnimeFist(c, fx, fy, lerp(44, 78, p), ang, '#0369a1', '#38bdf8', '#ffffff', 1);
        } else {
          // Phase 2: Hydro-fist planted into target + rapid expanding circular water aura rings
          const it = (t - 0.48) / 0.52;
          const fistAlpha = clamp01(1 - Math.max(0, it - 0.35) / 0.65);
          const shakeX = Math.sin(t * 105) * 5 * (1 - it);
          const shakeY = Math.cos(t * 92) * 4 * (1 - it);

          drawCircularAura(c, d.x, d.y, 30 + easeOutCubic(it) * 215, '#0369a1', '#38bdf8', '#ffffff', (1 - it) * 0.96, 13 * (1 - it * 0.4), 10, it * 3.2);
          drawCircularAura(c, d.x, d.y, 18 + easeOutExpo(it) * 145, '#0ea5e9', '#7dd3fc', '#e0f2fe', (1 - it) * 0.9, 9 * (1 - it * 0.35), 8, -it * 4.1);
          drawSphereOrb(c, d.x, d.y, 58 * Math.sin(clamp01(it * 1.15) * Math.PI), '#0284c7', '#38bdf8', '#ffffff', (1 - it) * 0.9);

          for (let k = 0; k < 12; k++) {
            const oa = (k / 12) * Math.PI * 2 + 0.18;
            const or = 24 + easeOutCubic(it) * (130 + (k % 3) * 35);
            drawSphereOrb(
              c,
              d.x + Math.cos(oa) * or,
              d.y + Math.sin(oa) * or,
              (10 - (k % 3) * 2) * (1 - it * 0.45),
              '#0369a1',
              k % 2 ? '#38bdf8' : '#7dd3fc',
              '#ffffff',
              1 - it
            );
          }

          drawAnimeFist(c, d.x + shakeX, d.y + shakeY, 84 - it * 12, ang, '#0369a1', '#38bdf8', '#ffffff', fistAlpha);
        }
      } else if (n === '묵사발') {
        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.18,
          impactT: 0.44,
          returnEnd: 0.84,
          arcLift: 46,
          slamScale: 1.15,
          tiltDeg: 10,
        });
        applySignatureQuake(arenaEl, t, 0.44, 0.96, 22);
        c.fillStyle = `rgba(18, 12, 6, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.57) {
          c.fillStyle = 'rgba(254, 249, 195, 0.52)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f59e0b', '#e2e8f0', 42, Math.sin(t * Math.PI) * 0.62);

        // Phase 1: Titanic colossus aura & golden-slate gravity seal locking above target
        if (t < 0.48) {
          const cp = easeOutCubic(t / 0.48);
          drawMagicSeal(c, d.x, d.y + 34, 145 * cp, 0.36, t * 6, '#f59e0b', '#cbd5e1', 8, cp);
          drawAnimeBurst(c, a.x, a.y, 165 * cp, '#f59e0b', '#ffffff', 11, 20);
          drawShockArcs(c, d.x, d.y - 115 * (1 - cp), 145, 54, 0, '#cbd5e1', 10, cp, 7, 3);
        }
        // Phase 2 & 3: Giant faceted colossus crush slamming downward & shattering earth
        const slamP = easeOutExpo(clamp01((t - 0.22) / 0.24));
        if (t >= 0.22 && t < 0.88) {
          const sy = lerp(18, d.y + 12, slamP);
          drawFacetedShard(c, d.x, sy, 170, 78, Math.PI * 0.5, '#475569', '#f59e0b', '#ffffff', t > 0.72 ? (0.88 - t) / 0.16 : 0.98);
        }
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 46, 395, 130, '#b45309', '#f59e0b', '#fef08a', Math.sin(it * Math.PI) * 0.95, t);
          drawAnimeBurst(c, d.x, d.y + 12, 420 * Math.sin(it * Math.PI), '#f59e0b', '#ffffff', 22, 28);
          drawShockArcs(c, d.x, d.y + 28, 42 + it * 315, 20 + it * 128, 0, '#fde047', 15 * (1 - it), 1 - it, 8, 2);
          drawShockArcs(c, d.x, d.y + 28, 28 + it * 240, 14 + it * 92, 0.2, '#e2e8f0', 11 * (1 - it), 1 - it, 6, 6);
          for (let k = 0; k < 14; k++) {
            const sa = (k / 14) * Math.PI * 2 + 0.1;
            const sr = 26 + it * 215;
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + 14 + Math.sin(sa) * sr * 0.72, 44 * (1 - it * 0.35), 20 * (1 - it * 0.35), sa, '#475569', '#94a3b8', '#fef08a', 1 - it);
          }
          emitSparkNeedles(it, '#fef08a', '#94a3b8', 2.3);
        }
      } else if (n === '초승달의기도') {
        const alpha = Math.sin(t * Math.PI);
        c.fillStyle = `rgba(12, 10, 42, ${alpha * 0.76})`;
        c.fillRect(0, 0, W, H);
        drawRadialFocusLines(c, a.x, a.y, W, H, t, '#fde047', '#f472b6', 32, alpha * 0.45);
        drawMagicSeal(c, a.x, a.y + 34, 130 * easeOutCubic(Math.min(1, t * 2.2)), 0.36, t * 4, '#f472b6', '#fef08a', 8, alpha);
        drawLightPillar(c, a.x, a.y + 42, 340, 112, '#db2777', '#f9a8d4', '#fef9c3', alpha * 0.85, t);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp01(alpha);
        // Glowing golden-silver crescent moon rising above Cresselia
        const moonY = a.y - 90 - Math.sin(t * Math.PI) * 28;
        c.fillStyle = '#fde047';
        c.globalAlpha = clamp01(alpha * 0.28);
        c.beginPath();
        c.arc(a.x - 10, moonY + 4, 62, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = clamp01(alpha);
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.arc(a.x, moonY, 54, Math.PI * 0.42, Math.PI * 1.72, false);
        c.bezierCurveTo(
          a.x - 24,
          moonY - 14,
          a.x - 22,
          moonY + 24,
          a.x + Math.cos(Math.PI * 0.42) * 54,
          moonY + Math.sin(Math.PI * 0.42) * 54
        );
        c.closePath();
        c.fill();
        // Cascading aurora ribbons & pink-gold lunar petals
        drawAnimeRibbon(c, a.x, moonY, a.x, a.y + 38, 1, 64, 12, -t * 22, 30, '#f472b6', '#fef08a', alpha);
        drawAnimeRibbon(c, a.x, moonY, a.x, a.y + 38, -1, 64, 12, t * 22 + 2, 26, '#38bdf8', '#ffffff', alpha);
        drawAnimeBurst(c, a.x, a.y + 8, 220 * alpha, '#f472b6', '#fef08a', 17, 20, alpha * 0.8);
        drawShockArcs(c, a.x, a.y + 20, 42 + t * 155, 16 + t * 62, t * 3.5, '#f9a8d4', 8, alpha, 6, 2);
        for (let k = 0; k < 14; k++) {
          const oa = (k / 14) * Math.PI * 2 + t * 4.5;
          drawOrganicBlade(c, a.x + Math.cos(oa) * 78, a.y + 34 - t * 125 + Math.sin(oa) * 26, 32, 10, oa, k % 2 ? '#fde047' : '#f472b6', '#ffffff', alpha);
        }
        emitSparkNeedles(t, '#fef08a', '#f472b6', 1.65);
        c.restore();
      } else if (n === 'DD래리어트') {
        applySignatureQuake(arenaEl, t, 0.48, 0.96, 20);
        const alpha = Math.sin(t * Math.PI);
        c.fillStyle = `rgba(10, 4, 20, ${alpha * 0.72})`;
        c.fillRect(0, 0, W, H);
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#9333ea', '#09090b', 38, alpha * 0.56);

        // Phase 1 & 2: Spinning black-purple tornado around attacker (0..0.28), dashing into target (0.28..0.52)
        const dashP = t < 0.28 ? 0 : easeOutExpo(clamp01((t - 0.28) / 0.22));
        const vx = lerp(a.x, d.x, dashP);
        const vy = lerp(a.y, d.y, dashP) - Math.sin(dashP * Math.PI) * 18;
        const spinFade = t < 0.52 ? clamp01(t / 0.1) : clamp01(1 - (t - 0.52) / 0.14);

        if (atkEl) {
          const ddDx = (d.x - a.x) * 0.8;
          const ddDy = (d.y - a.y) * 0.8;
          if (t < 0.28) {
            const spinRot = Math.sin(t * 48) * 10;
            atkEl.style.transform = `translateY(${(-6 * Math.sin((t / 0.28) * Math.PI)).toFixed(1)}px) rotate(${spinRot.toFixed(1)}deg)`;
          } else if (t < 0.54) {
            const dp = easeOutExpo(clamp01((t - 0.28) / 0.2));
            atkEl.style.transform = `translate(${(ddDx * dp).toFixed(1)}px, ${(ddDy * dp - Math.sin(dp * Math.PI) * 18).toFixed(1)}px) scale(${lerp(1, 1.14, dp).toFixed(3)}) rotate(${(Math.sin(t * 60) * 12).toFixed(1)}deg)`;
          } else if (t < 0.84) {
            const ret = easeOutCubic(clamp01((t - 0.54) / 0.3));
            atkEl.style.transform = `translate(${(ddDx * (1 - ret)).toFixed(1)}px, ${(ddDy * (1 - ret)).toFixed(1)}px) scale(${lerp(1.1, 1, ret).toFixed(3)})`;
          } else {
            atkEl.style.transform = '';
          }
        }

        if (spinFade > 0.01) {
          c.save();
          // Shadow core tornado funnel (dark obsidian + deep violet rings wrapping the spinning wrestler)
          for (let tier = 0; tier < 10; tier++) {
            const frac = tier / 9;
            const ty = vy + 46 - frac * 124;
            const rx = (22 + frac * 62) * (0.85 + 0.25 * Math.sin(t * 48 + tier));
            const ry = 10 + frac * 16;
            const wobbleX = Math.sin(t * 52 + tier * 1.1) * (8 + frac * 14);
            const rot = t * 34 + tier * 0.6;

            c.globalAlpha = spinFade * (0.85 - frac * 0.22);
            c.strokeStyle = tier % 3 === 0 ? '#09090b' : tier % 3 === 1 ? '#581c87' : '#a855f7';
            c.lineWidth = 7.5 - frac * 2.5;
            c.beginPath();
            c.ellipse(vx + wobbleX, ty, rx, ry, Math.sin(rot) * 0.18, 0, Math.PI * 2);
            c.stroke();

            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = spinFade * 0.72;
            c.strokeStyle = tier % 2 === 0 ? '#c084fc' : '#f3e8ff';
            c.lineWidth = 2.4;
            c.beginPath();
            c.ellipse(vx + wobbleX, ty, rx * 0.92, ry * 0.86, -Math.sin(rot) * 0.18, rot, rot + Math.PI * 1.15);
            c.stroke();
            c.globalCompositeOperation = 'source-over';
          }

          drawMotionStreak(c, vx, vy, ang, 74, '#581c87', '#e9d5ff', spinFade * 0.9);
          drawShockArcs(c, vx, vy + 18, 36 + dashP * 48, 16 + dashP * 20, t * 18, '#c084fc', 7 * spinFade, spinFade, 5, 2);
          c.restore();
        }

        // Phase 2.5: Headbutt collision shockwave right as the tornado slams into the defender
        if (t >= 0.44 && t < 0.72) {
          const ht = (t - 0.44) / 0.28;
          drawShockArcs(c, d.x, d.y, 24 + ht * 150, 24 + ht * 145, ang, '#e9d5ff', 12 * (1 - ht), 1 - ht, 7, 1);
          drawGlintStar(c, d.x, d.y, 145 * Math.sin(ht * Math.PI), ht * 4, '#a855f7', '#ffffff', 1 - ht * 0.3);
        }

        // Phase 3: Colossal Black-Purple Explosion after headbutt slam
        if (t >= 0.52) {
          const it = (t - 0.52) / 0.48;
          if (it < 0.18) {
            c.fillStyle = `rgba(216, 180, 254, ${(1 - it / 0.18) * 0.48})`;
            c.fillRect(0, 0, W, H);
          }
          // Expanding dark void blast core + purple energy burst
          drawSphereOrb(c, d.x, d.y, 34 + it * 165, '#09090b', '#581c87', '#d8b4fe', (1 - it) * 0.85);
          drawAnimeBurst(c, d.x, d.y, 380 * Math.sin(it * Math.PI), '#7e22ce', '#f3e8ff', 22, 26, 1 - it * 0.18);
          drawShockArcs(c, d.x, d.y, 38 + it * 285, 28 + it * 210, it * 2.2, '#a855f7', 14 * (1 - it), 1 - it, 8, 3);
          drawShockArcs(c, d.x, d.y, 26 + it * 220, 18 + it * 165, -it * 1.6, '#1e1b4b', 11 * (1 - it), 1 - it, 6, 7);
          for (let k = 0; k < 14; k++) {
            const sa = (k / 14) * Math.PI * 2 + 0.25;
            const sr = 28 + it * 225;
            drawFacetedShard(
              c,
              d.x + Math.cos(sa) * sr,
              d.y + Math.sin(sa) * sr * 0.8,
              42 * (1 - it * 0.35),
              18 * (1 - it * 0.35),
              sa,
              '#09090b',
              '#7e22ce',
              '#e9d5ff',
              1 - it
            );
          }
          emitSparkNeedles(it, '#c084fc', '#f3e8ff', 2.25);
        }
      } else if (n === '액셀브레이크') {
        applySignatureQuake(arenaEl, t, 0.44, 0.92, 22);
        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.16,
          impactT: 0.48,
          returnEnd: 0.85,
          arcLift: 44,
          slamScale: 1.2,
          tiltDeg: 18,
        });
        c.fillStyle = `rgba(38, 6, 4, ${Math.sin(t * Math.PI) * 0.52})`;
        c.fillRect(0, 0, W, H);
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#ef4444', '#fde047', 26, Math.sin(t * Math.PI) * 0.58);

        // Phase 1 (0..0.20): Orichalcum scarlet-gold ancient fighting ring charge
        if (t < 0.22) {
          const cp = clamp01(t / 0.20);
          drawCircularAura(c, a.x, a.y, 38 + cp * 58, '#ef4444', '#f59e0b', '#fef08a', 0.92 * (1 - cp * 0.35), 8, 6, t * 14);
          drawMagicSeal(c, a.x, a.y, 64 * cp, 0.65, t * 6, '#f59e0b', '#fef08a', 6, 0.85 * (1 - cp * 0.3));
        }

        // Phase 2 (0.16..0.52): High-speed blazing crimson spinning dive streak into target
        if (t >= 0.16 && t <= 0.54) {
          const dp = easeOutExpo(clamp01((t - 0.16) / 0.32));
          const sx = lerp(a.x, d.x, dp);
          const sy = lerp(a.y, d.y, dp) - Math.sin(dp * Math.PI) * 44;
          drawMotionStreak(c, sx, sy, ang, 165, '#dc2626', '#fef08a', 0.96);
          drawAnimeFlame(c, sx, sy, 48, ang + Math.PI * 0.5, t * 32, '#dc2626', '#f97316', '#ffffff', 0.92);
          drawShockArcs(c, sx, sy, 28 + dp * 38, 52 + dp * 30, ang, '#fde047', 8, 0.88 * (1 - dp * 0.4), 3, 4);
        }

        // Phase 3 (0.48..1.00): Collision Course scarlet fighting-dragon crater detonation
        if (t >= 0.48) {
          const it = clamp01((t - 0.48) / 0.52);
          const fade = clamp01(1 - it);
          if (t < 0.56) {
            c.fillStyle = `rgba(254, 240, 138, ${((1 - (t - 0.48) / 0.08) * 0.48).toFixed(3)})`;
            c.fillRect(0, 0, W, H);
          }
          drawLightPillar(c, d.x, d.y + 42, 310 * Math.sin(it * Math.PI), 115 * fade, '#dc2626', '#f59e0b', '#ffffff', fade * 0.88, t);
          drawAnimeBurst(c, d.x, d.y, 265 * easeOutExpo(Math.min(1, it * 1.9)) * fade, '#ef4444', '#fef08a', 29, 20, fade);
          drawShockArcs(c, d.x, d.y + 18, 42 + it * 240, 22 + it * 108, 0, '#f59e0b', 14 * fade, fade, 8, 3);
          drawShockArcs(c, d.x, d.y + 18, 28 + it * 175, 16 + it * 78, 0.28, '#fef08a', 9 * fade, fade, 6, 7);
          emitSparkNeedles(it, '#fef08a', '#ef4444', 1.85);
        }
      } else if (n === '이라이트닝') {
        applySignatureQuake(arenaEl, t, 0.44, 0.92, 22);
        applyContactDash(atkEl, a, d, t, {
          windupEnd: 0.16,
          impactT: 0.48,
          returnEnd: 0.85,
          arcLift: 32,
          slamScale: 1.18,
          tiltDeg: 14,
        });
        c.fillStyle = `rgba(10, 6, 36, ${Math.sin(t * Math.PI) * 0.56})`;
        c.fillRect(0, 0, W, H);
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#c084fc', 28, Math.sin(t * Math.PI) * 0.62);

        // Phase 1 (0..0.20): Hadron Engine cyber-violet & cyan turbine rings
        if (t < 0.22) {
          const cp = clamp01(t / 0.20);
          drawMagicSeal(c, a.x, a.y, 72 * cp, 0.72, -t * 10, '#38bdf8', '#e879f9', 8, 0.9 * (1 - cp * 0.3));
          drawCircularAura(c, a.x, a.y, 36 + cp * 54, '#a855f7', '#22d3ee', '#ffffff', 0.92 * (1 - cp * 0.35), 8, 6, -t * 14);
        }

        // Phase 2 (0.16..0.54): Supersonic neon lightning zigzag beam dash through defender
        if (t >= 0.16 && t <= 0.56) {
          const dp = easeOutExpo(clamp01((t - 0.16) / 0.32));
          const sx = lerp(a.x, d.x, dp);
          const sy = lerp(a.y, d.y, dp) - Math.sin(dp * Math.PI) * 32;
          drawAnimeBeam(c, a, { x: sx, y: sy }, dp * 0.6, 20, '#7e22ce', '#22d3ee', '#ffffff');
          drawAnimeBolt(c, a.x, a.y, sx, sy, 22, 10, '#ffffff', '#38bdf8', 3.4, Math.floor(t * 42), 2);
          drawMotionStreak(c, sx, sy, ang, 175, '#a855f7', '#e0f2fe', 0.96);
        }

        // Phase 3 (0.48..1.00): Electro Drift ionized violet-cyan railgun discharge burst
        if (t >= 0.48) {
          const it = clamp01((t - 0.48) / 0.52);
          const fade = clamp01(1 - it);
          if (t < 0.56) {
            c.fillStyle = `rgba(186, 230, 253, ${((1 - (t - 0.48) / 0.08) * 0.48).toFixed(3)})`;
            c.fillRect(0, 0, W, H);
          }
          for (let b = 0; b < 6; b++) {
            const ba = (b / 6) * Math.PI * 2 + t * 4;
            drawAnimeBolt(
              c,
              d.x,
              d.y,
              d.x + Math.cos(ba) * (135 * easeOutExpo(it)),
              d.y + Math.sin(ba) * (95 * easeOutExpo(it)),
              14,
              7,
              '#ffffff',
              b % 2 === 0 ? '#22d3ee' : '#c084fc',
              2.8,
              Math.floor(t * 40) + b * 13,
              1
            );
          }
          drawAnimeBurst(c, d.x, d.y, 265 * easeOutExpo(Math.min(1, it * 1.9)) * fade, '#a855f7', '#e0f2fe', 33, 22, fade);
          drawShockArcs(c, d.x, d.y, 40 + it * 235, 28 + it * 165, it * 2.2, '#22d3ee', 14 * fade, fade, 8, 4);
          drawGlintStar(c, d.x, d.y, 145 * Math.sin(it * Math.PI), t * 6, '#e879f9', '#ffffff', fade);
          emitSparkNeedles(it, '#38bdf8', '#c084fc', 1.9);
        }
      }

      // ======================================================================
      // 1. ELECTRIC MOVES (10만볼트, 번개, 전기자석파, 와일드볼트)
      // ======================================================================
      else if (['10만볼트', '번개', '전기자석파', '와일드볼트'].includes(n)) {
        const isThunder = n === '번개';
        const isWave = n === '전기자석파';
        const bgAlpha = Math.sin(t * Math.PI) * (isThunder ? 0.72 : isWave ? 0.36 : 0.56);
        c.fillStyle = `rgba(4, 8, 22, ${bgAlpha})`;
        c.fillRect(0, 0, W, H);

        if (!isWave && t > 0.42 && t < 0.5) {
          c.fillStyle = 'rgba(254, 249, 195, 0.32)';
          c.fillRect(0, 0, W, H);
        }

        const bc = '#facc15';
        const bc2 = '#fef08a';

        if (isThunder) {
          // Gen 8 Thunder: heavy stormclouds gather overhead, crackle internally, then unleash blinding sky bolt
          const cloudAlpha = Math.sin(Math.min(1, t / 0.85) * Math.PI);
          for (let k = -2; k <= 2; k++) {
            drawAnimePlume(
              c,
              d.x + k * 48,
              22 + Math.abs(k) * 8,
              48 - Math.abs(k) * 5,
              `rgba(15, 23, 42, ${cloudAlpha * 0.94})`,
              `rgba(254, 240, 138, ${t < 0.38 ? cloudAlpha * 0.75 : cloudAlpha * 0.25})`,
              1,
              k + 12
            );
          }
          if (t < 0.28) {
            const fl0 = Math.floor(t * 28);
            drawAnimeBolt(c, d.x - 42, 18, d.x + 42, 34, 18, 5, '#ffffff', bc, 3, fl0, 1);
          }
          if (t > 0.2 && t < 0.88) {
            const flicker = Math.floor(t * 26);
            const drop = easeOutExpo(clamp01((t - 0.2) / 0.16));
            const ty = lerp(12, d.y + 30, drop);
            if (t > 0.32 && t < 0.52) {
              c.save();
              c.globalCompositeOperation = 'lighter';
              const vg = c.createLinearGradient(d.x - 40, 0, d.x + 40, 0);
              vg.addColorStop(0, 'transparent');
              vg.addColorStop(0.5, 'rgba(254, 249, 195, 0.72)');
              vg.addColorStop(1, 'transparent');
              c.fillStyle = vg;
              c.fillRect(d.x - 40, 0, 80, d.y + 32);
              c.restore();
            }
            drawAnimeBolt(c, d.x, 10, d.x, ty, 66, 13, '#ffffff', bc, 8.5, flicker * 3.1, 4);
            drawAnimeBolt(c, d.x - 46, 14, d.x - 10, ty - 4, 42, 9, '#ffffff', '#38bdf8', 3.6, flicker * 5.7 + 1, 2);
            drawAnimeBolt(c, d.x + 46, 14, d.x + 12, ty - 4, 42, 9, '#ffffff', bc2, 3.4, flicker * 7.3 + 2, 2);
          }
          if (t > 0.34) {
            const it = (t - 0.34) / 0.66;
            drawAnimeBurst(c, d.x, d.y + 10, 200 * Math.sin(it * Math.PI), bc, '#ffffff', 9, 18, 1 - it * 0.22);
            drawShockArcs(c, d.x, d.y + 28, 30 + it * 165, 14 + it * 58, 0, bc2, 8 * (1 - it), 1 - it, 6, 4);
            emitSparkNeedles(it, '#ffffff', bc, 1.3);
          }
        } else if (isWave) {
          // Gen 8 Thunder Wave: expanding yellow-cyan electromagnetic pulse rings locking around target
          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.09) / 0.54);
            if (rt > 0 && rt < 1) {
              const px = lerp(a.x, d.x, easeOutCubic(rt));
              const py = lerp(a.y, d.y, easeOutCubic(rt));
              drawShockArcs(c, px, py, 20 + rt * 42, 28 + rt * 52, ang, k % 2 ? '#38bdf8' : '#facc15', 4.5, Math.sin(rt * Math.PI), 4, k + 2);
              drawAnimeBolt(c, px - 18, py - 24, px + 18, py + 24, 14, 5, '#ffffff', bc, 2.2, Math.floor(t * 22) + k, 1);
            }
          }
          if (t > 0.38) {
            const it = (t - 0.38) / 0.62;
            const fl = Math.floor(t * 24);
            for (let r = 0; r < 3; r++) {
              drawShockArcs(c, d.x, d.y - 16 + r * 16, 48 - r * 4, 16, r * 0.4 + t * 5, r % 2 ? '#facc15' : '#38bdf8', 4 * (1 - it * 0.6), 1 - it * 0.4, 4, r + 1);
            }
            drawAnimeBolt(c, d.x - 52, d.y - 34, d.x + 52, d.y + 34, 24, 7, '#ffffff', bc, 2.8, fl, 2);
            drawAnimeBolt(c, d.x + 52, d.y - 32, d.x - 52, d.y + 32, 24, 7, '#ffffff', '#38bdf8', 2.4, fl + 5, 2);
          }
        } else if (n === '와일드볼트') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.14,
            impactT: 0.42,
            returnEnd: 0.8,
            arcLift: 20,
            slamScale: 1.12,
            tiltDeg: 12,
          });
          // Gen 8 Wild Charge: electrified golden-cyan shroud dash + heavy discharge shockwave
          if (t < 0.2) {
            const cp = easeOutCubic(t / 0.2);
            drawAnimeBurst(c, a.x, a.y, 115 * cp, bc, '#ffffff', Math.floor(t * 24), 14);
          }
          if (t >= 0.12 && t <= 0.52) {
            const p = easeOutExpo(clamp01((t - 0.12) / 0.3));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 20;
            const wakeA = t > 0.42 ? clamp01(1 - (t - 0.42) / 0.1) : 1;
            drawMotionStreak(c, cx, cy, ang, 68, bc, '#ffffff', 0.94 * wakeA);
            drawAnimeBolt(c, cx - Math.cos(ang) * 48, cy - Math.sin(ang) * 48, cx + Math.cos(ang) * 20, cy + Math.sin(ang) * 20, 38, 9, '#ffffff', bc, 6.0, Math.floor(t * 26), 2);
            drawShockArcs(c, cx, cy, 36, 74, ang, '#38bdf8', 8 * wakeA, 0.92 * wakeA, 4, 2);
          }
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawAnimeBurst(c, d.x, d.y, 190 * Math.sin(it * Math.PI), bc, '#ffffff', 9, 18);
            drawShockArcs(c, d.x, d.y, 26 + it * 155, 18 + it * 105, 0.15, '#38bdf8', 8 * (1 - it), 1 - it, 6, 3);
            emitSparkNeedles(it, '#ffffff', bc, 1.4);
          }
        } else {
          // Gen 8 10만볼트: user static charge -> focused jagged lightning lance -> crackling cage around defender
          if (t < 0.22) {
            drawAnimeBurst(c, a.x, a.y, 92 * Math.sin((t / 0.22) * Math.PI), bc, '#ffffff', Math.floor(t * 24), 12);
          }
          if (t >= 0.12 && t <= 0.82) {
            const p = easeOutExpo(Math.min(1, (t - 0.12) / 0.22));
            const tx = lerp(a.x, d.x, p);
            const ty = lerp(a.y, d.y, p);
            const fl = Math.floor(t * 26);
            drawAnimeBolt(c, a.x, a.y, tx, ty, 54, 11, '#ffffff', bc, 5.8, fl * 2.3, 3);
            drawAnimeBolt(c, a.x, a.y, tx, ty, 36, 9, bc2, '#f59e0b', 3.0, fl * 4.1, 2);
          }
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            const fl = Math.floor(t * 24);
            drawAnimeBurst(c, d.x, d.y, 175 * Math.sin(it * Math.PI), bc, '#ffffff', 5, 18);
            drawAnimeBolt(c, d.x - 72, d.y - 52, d.x + 72, d.y + 52, 34, 7, '#ffffff', bc, 3.6, fl, 2);
            drawAnimeBolt(c, d.x + 68, d.y - 46, d.x - 68, d.y + 46, 34, 7, '#ffffff', bc2, 3.0, fl + 3, 2);
            drawShockArcs(c, d.x, d.y, 26 + it * 145, 18 + it * 102, 0.25, bc2, 7 * (1 - it), 1 - it, 5, 8);
            emitSparkNeedles(it, '#ffffff', bc, 1.25);
          }
        }
      }

      // ======================================================================
      // 2. SHURIKEN / GEAR GRIND (물수리검, 기어소서)
      // ======================================================================
      else if (n === '물수리검' || n === '기어소서') {
        const isG = n === '기어소서';
        if (isG) {
          // Gen 8 Gear Grind: twin interlocking steel & brass super-gears smashing twice with spark showers
          applySignatureQuake(arenaEl, t, 0.24, 0.94, 13);
          c.fillStyle = `rgba(12, 16, 26, ${Math.sin(t * Math.PI) * 0.62})`;
          c.fillRect(0, 0, W, H);
          drawRadialFocusLines(c, d.x, d.y, W, H, t, '#94a3b8', '#facc15', 32, Math.sin(t * Math.PI) * 0.5);
          for (let strike = 0; strike < 2; strike++) {
            const st0 = strike * 0.42;
            const lt = clamp01((t - st0) / 0.56);
            if (lt <= 0 || lt >= 1) continue;
            if (lt < 0.55) {
              const p = easeOutCubic(lt / 0.55);
              const gx = lerp(a.x, d.x, p);
              const gy = lerp(a.y + (strike === 0 ? -16 : 16), d.y, p) - Math.sin(p * Math.PI) * 34;
              drawAnimeRibbon(c, a.x, a.y, gx, gy, 1, 22, 12, lt * 28, 28, '#94a3b8', '#ffffff', 0.94);
              drawAnimeRibbon(c, a.x, a.y, gx, gy, -1, 16, 10, -lt * 24, 18, '#eab308', '#fef08a', 0.85);
              drawGearWheel(c, gx, gy, 46, 8, (strike === 0 ? 1 : -1) * lt * 28, '#64748b', '#e2e8f0', 0.98);
              drawGearWheel(c, gx - 20, gy + 15, 30, 6, (strike === 0 ? -1 : 1) * lt * 34, '#eab308', '#fef08a', 0.96);
            } else {
              const it = (lt - 0.55) / 0.45;
              drawLightPillar(c, d.x, d.y + 34, 240, 72, '#475569', '#eab308', '#ffffff', (1 - it) * 0.72, t);
              drawAnimeSlashArc(c, d.x, d.y, 145, strike === 0 ? -0.45 : 2.15, 2.4, 30 * (1 - it * 0.35), Math.min(1, it * 1.85), '#94a3b8', '#ffffff', 0.46);
              drawAnimeBurst(c, d.x, d.y, 195 * (1 - it * 0.35), '#eab308', '#ffffff', 12 + strike, 18, 1 - it);
              drawShockArcs(c, d.x, d.y, 28 + it * 145, 22 + it * 110, it * 3, '#fef08a', 9 * (1 - it), 1 - it, 5, strike + 2);
              emitSparkNeedles(it, '#fef08a', '#94a3b8', 1.65);
            }
          }
        } else {
          const isA = !!atk.ash;
          const bl = isA ? '#0284c7' : '#38bdf8';
          const redGlow = '#ef4444';
          const redCore = '#fca5a5';
          const rim = '#e0f2fe';
          const size = isA ? 96 : 64;

          applySignatureQuake(arenaEl, t, 0.52, 0.95, isA ? 18 : 11);
          c.fillStyle = isA
            ? `rgba(22, 6, 20, ${Math.sin(t * Math.PI) * 0.78})`
            : `rgba(4, 14, 34, ${Math.sin(t * Math.PI) * 0.48})`;
          c.fillRect(0, 0, W, H);
          if (isA && t > 0.52 && t < 0.62) {
            c.fillStyle = 'rgba(254, 202, 202, 0.42)';
            c.fillRect(0, 0, W, H);
          }
          drawRadialFocusLines(
            c,
            d.x,
            d.y,
            W,
            H,
            t,
            isA ? redGlow : bl,
            isA ? '#7dd3fc' : '#ffffff',
            isA ? 38 : 26,
            Math.sin(t * Math.PI) * (isA ? 0.58 : 0.36)
          );

          if (t < 0.26) {
            if (isA) {
              drawMagicSeal(c, a.x, a.y + 18, 86 * easeOutCubic(t / 0.26), 0.48, t * 9, '#dc2626', '#7dd3fc', 4, Math.sin((t / 0.26) * Math.PI));
              drawShockArcs(c, a.x, a.y, 92, 92, -t * 16, redGlow, 7, Math.sin((t / 0.26) * Math.PI) * 0.9, 5, 4);
            }
            drawShockArcs(c, a.x, a.y, isA ? 82 : 62, isA ? 82 : 62, t * 20, bl, 8, Math.sin((t / 0.26) * Math.PI), 5, 2);
          }

          if (t < 0.54) {
            const p = easeOutCubic(t / 0.54);
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * (isA ? 56 : 38);

            drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, isA ? 26 : 20, 13, t * 30, isA ? 42 : 24, bl, rim, 0.96);
            drawAnimeRibbon(
              c,
              a.x,
              a.y,
              cx,
              cy,
              -1,
              isA ? 24 : 16,
              12,
              t * 30 + 2,
              isA ? 32 : 16,
              isA ? redGlow : '#7dd3fc',
              isA ? redCore : '#ffffff',
              0.94
            );

            c.save();
            c.translate(cx, cy);
            c.rotate(p * 30);
            c.globalCompositeOperation = 'lighter';
            if (isA) {
              c.globalAlpha = 0.26;
              c.fillStyle = '#dc2626';
              c.beginPath();
              c.arc(0, 0, size * 0.72, 0, Math.PI * 2);
              c.fill();
              c.globalAlpha = 1;
            }
            for (let i = 0; i < 4; i++) {
              c.save();
              c.rotate((i * Math.PI) / 2);
              if (isA) {
                c.fillStyle = redGlow;
                c.globalAlpha = 0.85;
                c.beginPath();
                c.moveTo(0, 0);
                c.quadraticCurveTo(size * 0.48, -size * 0.5, size * 1.1, -size * 0.09);
                c.quadraticCurveTo(size * 0.46, size * 0.23, 0, 0);
                c.fill();
                c.globalAlpha = 1;
              }
              c.fillStyle = bl;
              c.beginPath();
              c.moveTo(0, 0);
              c.quadraticCurveTo(size * 0.45, -size * 0.42, size, -size * 0.08);
              c.quadraticCurveTo(size * 0.42, size * 0.18, 0, 0);
              c.fill();

              c.fillStyle = isA ? redCore : rim;
              c.beginPath();
              c.moveTo(size * 0.12, 0);
              c.quadraticCurveTo(size * 0.52, -size * 0.25, size * 0.96, -size * 0.06);
              c.quadraticCurveTo(size * 0.48, -size * 0.04, size * 0.12, 0);
              c.fill();
              c.restore();
            }
            c.fillStyle = isA ? '#fecaca' : '#ffffff';
            c.beginPath();
            c.arc(0, 0, isA ? 16 : 9, 0, Math.PI * 2);
            c.fill();
            c.restore();
          } else {
            const it = (t - 0.54) / 0.46;
            if (isA) {
              drawLightPillar(c, d.x, d.y + 42, 345, 110, '#991b1b', redGlow, '#e0f2fe', (1 - it) * 0.92, t);
            }
            drawAnimeSlashArc(
              c,
              d.x,
              d.y,
              isA ? 205 : 132,
              -0.5,
              2.3,
              (isA ? 38 : 24) * (1 - it * 0.35),
              Math.min(1, it * 1.9),
              isA ? redGlow : bl,
              isA ? redCore : rim,
              0.48
            );
            drawAnimeSlashArc(c, d.x, d.y, isA ? 182 : 120, 2.1, 2.2, (isA ? 32 : 20) * (1 - it * 0.35), Math.min(1, it * 1.7), '#7dd3fc', '#ffffff', 0.46);
            drawAnimeBurst(c, d.x, d.y, (isA ? 320 : 210) * (1 - it * 0.3), isA ? '#dc2626' : bl, isA ? '#e0f2fe' : rim, 4, isA ? 24 : 18, 1 - it);
            if (isA) {
              drawShockArcs(c, d.x, d.y, 34 + it * 245, 26 + it * 180, -it * 2.5, redGlow, 11 * (1 - it), 1 - it, 7, 5);
            }
            drawShockArcs(c, d.x, d.y, 28 + it * (isA ? 225 : 155), 22 + it * (isA ? 165 : 115), it * 2.2, rim, (isA ? 11 : 8) * (1 - it), 1 - it, 6, 3);
            emitSparkNeedles(it, isA ? redCore : rim, isA ? redGlow : bl, isA ? 2.1 : 1.5);
          }
        }
      }

      // ======================================================================
      // 3. ICE BEAM (냉동빔)
      // ======================================================================
      else if (n === '냉동빔') {
        c.fillStyle = `rgba(6, 18, 42, ${Math.sin(t * Math.PI) * 0.56})`;
        c.fillRect(0, 0, W, H);
        if (t < 0.2) {
          drawIceCrystalStar(c, a.x + 12, a.y - 6, 38 * Math.sin((t / 0.2) * Math.PI), t * 12, '#38bdf8', '#ffffff', 0.95);
        }

        if (t <= 0.8) {
          const bt = easeOutExpo(Math.min(1, t / 0.28));
          const fade = t > 0.62 ? 1 - (t - 0.62) / 0.18 : 1;
          c.save();
          c.translate(a.x, a.y);
          c.rotate(ang);
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = clamp01(fade);

          const curLen = (dist + 24) * bt;
          c.fillStyle = '#0ea5e9';
          c.beginPath();
          c.moveTo(0, 0);
          for (let s = 0; s <= 18; s++) {
            const f = s / 18;
            const px = f * curLen;
            const jag = Math.sin(s * 2.4 + t * 34) * 24 * Math.sin(f * Math.PI * 0.85 + 0.15);
            c.lineTo(px, -12 + jag);
          }
          for (let s = 18; s >= 0; s--) {
            const f = s / 18;
            const px = f * curLen;
            const jag = Math.cos(s * 2.4 + t * 34) * 24 * Math.sin(f * Math.PI * 0.85 + 0.15);
            c.lineTo(px, 12 + jag);
          }
          c.closePath();
          c.fill();

          c.fillStyle = '#ffffff';
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(curLen * 0.5, -9, curLen, 0);
          c.quadraticCurveTo(curLen * 0.5, 9, 0, 0);
          c.closePath();
          c.fill();

          c.strokeStyle = '#e0f2fe';
          c.lineWidth = 3;
          c.lineJoin = 'miter';
          c.beginPath();
          for (let s = 0; s <= 20; s++) {
            const f = s / 20;
            const px = f * curLen;
            const py = Math.sin(s * 2.6 + t * 36) * 28;
            if (s === 0) c.moveTo(px, 0);
            else c.lineTo(px, py);
          }
          c.stroke();
          c.restore();
        }

        if (t >= 0.34) {
          const it = (t - 0.34) / 0.66;
          drawAnimeBurst(c, d.x, d.y, 155 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 7, 14);
          for (let k = 0; k < 7; k++) {
            const ca = -Math.PI * 0.85 + (k / 6) * Math.PI * 1.1;
            const grow = Math.sin(Math.min(1, it * 1.25) * Math.PI);
            const distR = 24 + it * 38;
            drawFacetedShard(
              c,
              d.x + Math.cos(ca) * distR,
              d.y + 18 + Math.sin(ca) * (distR * 0.55),
              58 * grow * (0.75 + hash(k * 3) * 0.45),
              17 * grow,
              ca + Math.PI * 0.5,
              '#0284c7',
              '#bae6fd',
              '#ffffff',
              clamp01(1 - it * 0.5)
            );
          }
          for (let s = 0; s < 4; s++) {
            const sa = (s / 4) * Math.PI * 2 + it * 3;
            drawIceCrystalStar(c, d.x + Math.cos(sa) * (36 + it * 42), d.y + Math.sin(sa) * (24 + it * 30), 16, it * 5 + s, '#7dd3fc', '#ffffff', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#7dd3fc', 1.15);
        }
      }

      // ======================================================================
      // 4. BLIZZARD / FROST BREATH / ICICLE CRASH / FREEZE-DRY / ICE PUNCH / ICE HAMMER
      // ======================================================================
      else if (['눈보라', '얼음숨결', '고드름떨구기', '프리즈드라이', '냉동펀치', '아이스해머'].includes(n)) {
        c.fillStyle = `rgba(8, 22, 48, ${Math.sin(t * Math.PI) * 0.58})`;
        c.fillRect(0, 0, W, H);
        c.save();
        c.globalCompositeOperation = 'lighter';

        if (n === '눈보라') {
          for (let i = 0; i < 6; i++) {
            const ry = H * (0.14 + i * 0.14);
            const rxStart = W + 60 - t * (W + 180) * (0.85 + (i % 3) * 0.14);
            drawAnimeRibbon(
              c,
              rxStart + 260,
              ry - 95,
              rxStart - 160,
              ry + 85,
              1,
              28,
              10,
              t * 18 + i,
              18,
              i % 2 ? '#38bdf8' : '#7dd3fc',
              '#ffffff',
              Math.sin(t * Math.PI) * 0.88
            );
          }
          for (let i = 0; i < 24; i++) {
            const prog = (t * 1.75 + i * 0.06) % 1;
            const sx = W + 50 - prog * (W + 140);
            const sy = ((i * 41) % H) * 0.72 + prog * 155;
            if (i % 3 === 0) {
              drawIceCrystalStar(c, sx, sy, 15, t * 8 + i, '#bae6fd', '#ffffff', Math.sin(t * Math.PI) * 0.94);
            } else {
              drawFacetedShard(c, sx, sy, 24, 7, -2.15, '#0ea5e9', '#e0f2fe', '#ffffff', Math.sin(t * Math.PI) * 0.92);
            }
          }
        } else if (n === '아이스해머') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.16,
            impactT: 0.42,
            returnEnd: 0.82,
            arcLift: 58,
            slamScale: 1.16,
            tiltDeg: 12,
          });
          applySignatureQuake(arenaEl, t, 0.42, 0.88, 12);
          const dropT = easeOutExpo(clamp01(t / 0.44));
          const fade = t > 0.72 ? clamp01(1 - (t - 0.72) / 0.28) : 1;
          const hx = d.x;
          const hy = lerp(d.y - 165, d.y + 8, dropT);
          if (t < 0.78) {
            c.save();
            c.globalAlpha = fade;
            // Towering faceted glacier ice hammer block + crystalline haft
            drawFacetedShard(c, hx - 22, hy - 14, 72, 28, -0.35, '#0369a1', '#38bdf8', '#e0f2fe', fade);
            drawFacetedShard(c, hx + 22, hy - 14, 72, 28, 0.35, '#0369a1', '#7dd3fc', '#ffffff', fade);
            drawFacetedShard(c, hx, hy - 28, 86, 36, 0, '#0284c7', '#bae6fd', '#ffffff', fade);
            drawNeedleCut(c, hx, hy - 110, hx, hy - 22, dropT, '#7dd3fc', 16, '#ffffff');
            c.restore();
          }
          if (t >= 0.42) {
            const it = (t - 0.42) / 0.58;
            for (let k = 0; k < 8; k++) {
              const ka = (k / 8) * Math.PI * 2 + 0.15;
              const distR = 22 + it * 96;
              drawFacetedShard(c, d.x + Math.cos(ka) * distR, d.y + 18 + Math.sin(ka) * distR * 0.48, 36 * (1 - it * 0.4), 12, ka + Math.PI * 0.5, '#0284c7', '#bae6fd', '#ffffff', 1 - it);
            }
            drawShockArcs(c, d.x, d.y + 24, 34 + it * 158, 16 + it * 56, 0, '#e0f2fe', 9 * (1 - it), 1 - it, 6, 4);
            drawAnimePlume(c, d.x - 24, d.y + 22, 34 * (1 - it * 0.4), 'rgba(186, 230, 253, 0.55)', '#ffffff', (1 - it) * 0.85, 5);
            drawAnimePlume(c, d.x + 26, d.y + 20, 32 * (1 - it * 0.4), 'rgba(125, 211, 252, 0.55)', '#ffffff', (1 - it) * 0.85, 9);
          }
        } else if (n === '고드름떨구기') {
          for (let k = -2; k <= 2; k++) {
            const appear = easeOutCubic(clamp01((t - (k + 2) * 0.04) / 0.18));
            const drop = easeOutExpo(clamp01((t - 0.14 - (k + 2) * 0.06) / 0.34));
            const ix = d.x + k * 34;
            const iy = drop > 0.01 ? lerp(d.y - 205, d.y + 18, drop) : d.y - 205;
            const fade = t > 0.72 ? 1 - (t - 0.72) / 0.28 : appear;
            if (appear > 0.02) {
              if (drop > 0.05) {
                drawNeedleCut(c, ix, iy - 110, ix, iy - 10, 1, '#38bdf8', 9, '#e0f2fe');
              }
              drawFacetedShard(c, ix, iy, 72, 19, Math.PI, '#0284c7', '#bae6fd', '#ffffff', fade);
              if (drop >= 0.85) {
                drawAnimePlume(c, ix, d.y + 24, 24, 'rgba(186, 230, 253, 0.5)', 'rgba(255, 255, 255, 0.75)', fade * 0.7, k + 9);
              }
            }
          }
        } else if (n === '프리즈드라이') {
          const freezeA = Math.sin(t * Math.PI);
          for (let i = 0; i < 6; i++) {
            const ka = (i / 6) * Math.PI * 2 + t * 8;
            const kr = 122 * (1 - clamp01(t * 1.2) * 0.72);
            drawFacetedShard(c, d.x + Math.cos(ka) * kr, d.y + Math.sin(ka) * kr * 0.75, 48, 15, ka + Math.PI * 0.5, '#0284c7', '#67e8f9', '#ffffff', freezeA * 0.95);
          }
          drawShockArcs(c, d.x, d.y, 136 * (1 - t * 0.65), 86 * (1 - t * 0.65), t * 5, '#a5f3fc', 6, freezeA, 5, 3);
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawIceCrystalStar(c, d.x, d.y, 88 * Math.sin(it * Math.PI), it * 2, '#67e8f9', '#ffffff', 1 - it * 0.25);
          }
        } else if (n === '냉동펀치') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.16,
            impactT: 0.4,
            returnEnd: 0.78,
            arcLift: 16,
            slamScale: 1.12,
            tiltDeg: 12,
          });
          if (t < 0.2) {
            drawIceCrystalStar(c, a.x, a.y, 34 * Math.sin((t / 0.2) * Math.PI), t * 10, '#7dd3fc', '#ffffff', 0.9);
          }
          if (t >= 0.14 && t <= 0.5) {
            const p = easeOutExpo(clamp01((t - 0.14) / 0.26));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 16;
            const fA = t > 0.4 ? clamp01(1 - (t - 0.4) / 0.1) : 1;
            drawMotionStreak(c, cx, cy, ang, 54, '#0284c7', '#bae6fd', 0.9 * fA);
            drawAnimeFist(c, cx + Math.cos(ang) * 12, cy + Math.sin(ang) * 12, 54, ang, '#0284c7', '#38bdf8', '#ffffff', fA);
          }
          for (let k = 0; k < 6; k++) {
            const pa = (k / 6) * Math.PI * 2 + t * 4;
            drawFacetedShard(c, d.x + Math.cos(pa) * (20 + t * 68), d.y + Math.sin(pa) * (16 + t * 50), 38, 13, pa + Math.PI * 0.5, '#0284c7', '#bae6fd', '#ffffff', Math.sin(t * Math.PI));
          }
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawIceCrystalStar(c, d.x, d.y, 62 * (1 - it * 0.3), -it * 3, '#38bdf8', '#ffffff', 1 - it);
          }
        } else {
          const p = Math.min(1, t / 0.64);
          for (let i = 0; i < 6; i++) {
            const pt = clamp01((t - i * 0.04) / 0.52);
            if (pt > 0 && pt < 1) {
              const mx = lerp(a.x, d.x, pt) + Math.sin(i * 2.1 + t * 14) * 26;
              const my = lerp(a.y, d.y, pt) + Math.cos(i * 1.9 + t * 12) * 20;
              drawAnimePlume(c, mx, my, 20 + pt * 22, 'rgba(125, 211, 252, 0.55)', 'rgba(255, 255, 255, 0.8)', Math.sin(pt * Math.PI), i + 2);
            }
          }
          for (let i = 0; i < 5; i++) {
            drawAnimeRibbon(c, a.x, a.y, d.x + (i - 2) * 18, d.y + (i - 2) * 12, p, 24, 11, t * 20 + i * 1.3, 15, i % 2 ? '#38bdf8' : '#a5f3fc', '#ffffff', Math.sin(t * Math.PI) * 0.85);
          }
          for (let i = 0; i < 8; i++) {
            const ft = clamp01(p - i * 0.05);
            if (ft > 0.05) {
              const fx = lerp(a.x, d.x, ft) + Math.sin(i * 2.5 + t * 14) * 24;
              const fy = lerp(a.y, d.y, ft) + Math.cos(i * 2.1 + t * 12) * 18;
              drawIceCrystalStar(c, fx, fy, 15, t * 8 + i, '#7dd3fc', '#ffffff', Math.sin(ft * Math.PI));
            }
          }
        }

        if (t > 0.36) {
          const it = (t - 0.36) / 0.64;
          drawAnimeBurst(c, d.x, d.y, 160 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 11, 14);
          drawShockArcs(c, d.x, d.y + 18, 28 + it * 125, 12 + it * 46, 0, '#bae6fd', 6 * (1 - it), 1 - it, 4, 6);
          emitSparkNeedles(it, '#ffffff', '#7dd3fc', 1.2);
        }
        c.restore();
      }

      // ======================================================================
      // 5. WATER CANNONS & WAVES (하이드로펌프, 파도타기, 열탕, 폭포오르기, 아쿠아제트)
      // ======================================================================
      else if (['하이드로펌프', '파도타기', '열탕', '폭포오르기', '아쿠아제트'].includes(n)) {
        if (n === '파도타기') {
          const p = easeOutCubic(clamp01(t / 0.74));
          const wx = lerp(a.x - 50, d.x + 75, p);
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = Math.sin(t * Math.PI) * 0.94;

          const wg = c.createLinearGradient(wx - 155, H, wx + 75, 50);
          wg.addColorStop(0, 'rgba(14, 165, 233, 0.14)');
          wg.addColorStop(0.55, '#0ea5e9');
          wg.addColorStop(1, '#e0f2fe');
          c.fillStyle = wg;
          c.beginPath();
          c.moveTo(wx - 170, H);
          c.bezierCurveTo(wx - 82, d.y - 130, wx + 28, d.y - 144, wx + 88, d.y - 24);
          c.bezierCurveTo(wx + 36, d.y - 46, wx + 6, d.y + 12, wx + 54, H);
          c.closePath();
          c.fill();

          drawAnimeSlashArc(c, wx - 5, d.y - 36, 112, -0.55, 2.2, 24, Math.min(1, p * 1.4), '#7dd3fc', '#ffffff', 0.46);
          for (let k = 0; k < 5; k++) {
            drawAnimePlume(c, wx + 18 + k * 14, d.y - 26 + (k % 2) * 18, 18, 'rgba(224, 242, 254, 0.55)', '#ffffff', 0.9, k + 2);
          }
          c.restore();
        } else if (n === '폭포오르기') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.16,
            impactT: 0.42,
            returnEnd: 0.82,
            arcLift: 36,
            slamScale: 1.13,
            tiltDeg: -12,
          });
          const it = Math.sin(t * Math.PI);
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = clamp01(it * 0.95);
          for (let k = -2; k <= 2; k++) {
            drawAnimeRibbon(c, d.x + k * 16, d.y + 58, d.x + k * 22, d.y - 175 * it, 1, 12, 12, t * 28 + k, 18, '#0ea5e9', '#e0f2fe', 0.94);
          }
          drawAnimePlume(c, d.x, d.y + 28, 42 * it, 'rgba(14, 165, 233, 0.45)', '#ffffff', it * 0.85, 7);
          drawShockArcs(c, d.x, d.y + 28, 34 + t * 98, 14 + t * 38, 0, '#e0f2fe', 8, it, 5, 3);
          c.restore();
        } else if (n === '아쿠아제트') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.1,
            impactT: 0.38,
            returnEnd: 0.76,
            arcLift: 14,
            slamScale: 1.12,
            tiltDeg: 14,
          });
          if (t < 0.5) {
            const p = easeOutExpo(clamp01((t - 0.08) / 0.3));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 14;
            const wakeA = t > 0.38 ? clamp01(1 - (t - 0.38) / 0.12) : 1;
            drawMotionStreak(c, cx, cy, ang, 68, '#0ea5e9', '#e0f2fe', 0.95 * wakeA);
            drawShockArcs(c, cx, cy, 26, 68, ang, '#e0f2fe', 7 * wakeA, wakeA, 4, 2);
            drawAnimeSlashArc(c, cx, cy, 62, ang + Math.PI * 0.5, 2.2, 16, 1, '#38bdf8', '#ffffff', 0.52 * wakeA);
          }
        } else {
          // 하이드로펌프 / 열탕
          const isHot = n === '열탕';
          const isPump = n === '하이드로펌프';
          drawAnimeBeam(
            c,
            a,
            d,
            t,
            isPump ? 42 : 26,
            isHot ? '#0ea5e9' : '#0284c7',
            isHot ? '#7dd3fc' : '#38bdf8',
            '#ffffff'
          );
          if (isPump && t > 0.16 && t < 0.82) {
            for (let k = 0; k < 4; k++) {
              const prog = ((t * 2.2 + k * 0.25) % 1);
              drawShockArcs(c, lerp(a.x, d.x, prog), lerp(a.y, d.y, prog), 18, 52, ang, '#e0f2fe', 5, Math.sin(prog * Math.PI), 4, k + 1);
            }
          }
          if (isHot && t > 0.28) {
            const stProg = (t - 0.28) / 0.72;
            for (let i = 0; i < 7; i++) {
              drawAnimePlume(
                c,
                d.x + (i - 3) * 24,
                d.y + 12 - stProg * 105 - (i % 2) * 18,
                24 + stProg * 26,
                'rgba(226, 232, 240, 0.62)',
                'rgba(254, 215, 170, 0.55)',
                1 - stProg,
                i + 4
              );
            }
          }
        }

        if (t >= 0.35) {
          const it = (t - 0.35) / 0.65;
          drawAnimeBurst(c, d.x, d.y, 155 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 6, 14);
          drawShockArcs(c, d.x, d.y, 24 + it * 130, 16 + it * 82, -0.2, '#bae6fd', 6 * (1 - it), 1 - it, 5, 1);
          emitSparkNeedles(it, '#ffffff', n === '열탕' ? '#fb923c' : '#38bdf8', 1.25);
        }
      }

      // ======================================================================
      // 6. FIRE MOVES (화염방사, 열풍, 플레어드라이브, 불대문자, 오버히트, 플레어송, 블레이즈킥)
      // ======================================================================
      else if (['화염방사', '열풍', '플레어드라이브', '불대문자', '오버히트', '플레어송', '블레이즈킥'].includes(n)) {
        const blueFire = !!atk.mX && n === '플레어드라이브';
        const cOuter = blueFire ? '#1d4ed8' : '#dc2626';
        const cMid = blueFire ? '#38bdf8' : '#f97316';
        const cCore = blueFire ? '#e0f2fe' : '#fef08a';

        if (n === '오버히트' && t >= 0.38 && t < 0.84) {
          const qt = (t - 0.38) / 0.46;
          const qAmp = 8 * (1 - qt);
          arenaEl.style.transform = `translate(${(Math.sin(t * 200) * qAmp).toFixed(1)}px, ${(Math.cos(t * 230) * qAmp * 0.65).toFixed(1)}px)`;
        } else if (n === '오버히트') {
          arenaEl.style.transform = '';
        }

        c.fillStyle = `rgba(${blueFire ? '4,14,36' : n === '오버히트' ? '45,8,2' : '28,6,2'}, ${Math.sin(t * Math.PI) * (n === '오버히트' ? 0.66 : 0.46)})`;
        c.fillRect(0, 0, W, H);

        if (n === '불대문자') {
          // Gen 8 Fire Blast: roaring meteor flame forms the blazing '大' kanji glyph with flickering fire tips
          if (t < 0.44) {
            const p = easeOutCubic(t / 0.44);
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p);
            drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 20, 10, t * 26, 28, cOuter, cCore, 0.95);
            drawAnimeFlame(c, cx, cy, 36, 0, t * 24, cOuter, cMid, cCore, 0.96);
          }
          if (t >= 0.34) {
            const it = (t - 0.34) / 0.66;
            const sc = easeOutExpo(Math.min(1, it * 1.85));
            const alpha = clamp01(1 - Math.max(0, it - 0.56) / 0.44);
            const sz = 70 * sc;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = alpha;
            c.strokeStyle = cMid;
            c.lineWidth = 11;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(d.x - sz, d.y - sz * 0.25);
            c.lineTo(d.x + sz, d.y - sz * 0.25);
            c.moveTo(d.x, d.y - sz * 0.85);
            c.quadraticCurveTo(d.x - sz * 0.08, d.y + sz * 0.2, d.x - sz * 0.88, d.y + sz * 0.85);
            c.moveTo(d.x + sz * 0.04, d.y - sz * 0.15);
            c.quadraticCurveTo(d.x + sz * 0.34, d.y + sz * 0.42, d.x + sz * 0.92, d.y + sz * 0.85);
            c.stroke();
            c.strokeStyle = cCore;
            c.lineWidth = 4.5;
            c.stroke();
            c.restore();

            const tips: Point[] = [
              { x: d.x, y: d.y - sz * 0.85 },
              { x: d.x - sz, y: d.y - sz * 0.25 },
              { x: d.x + sz, y: d.y - sz * 0.25 },
              { x: d.x - sz * 0.88, y: d.y + sz * 0.85 },
              { x: d.x + sz * 0.92, y: d.y + sz * 0.85 },
            ];
            tips.forEach((pt, idx) => {
              drawAnimeFlame(c, pt.x, pt.y, 26 * alpha, 0, t * 28 + idx, cOuter, cMid, cCore, alpha);
            });
          }
        } else if (n === '오버히트') {
          if (t < 0.45) {
            const cp = easeOutCubic(t / 0.45);
            drawAnimeBurst(c, a.x, a.y, 175 * Math.sin(cp * Math.PI), cOuter, cCore, 12, 18);
            drawShockArcs(c, a.x, a.y, 24 + cp * 155, 14 + cp * 88, 0, cMid, 8 * (1 - cp), 1 - cp, 5, 2);
          }
          const p = easeOutExpo(clamp01(t / 0.6));
          drawAnimeRibbon(c, a.x, a.y, d.x, d.y, p, 32, 10, t * 28, 40, cOuter, cCore, Math.sin(t * Math.PI));
        } else if (n === '화염방사' || n === '열풍') {
          const isWave = n === '열풍';
          const count = isWave ? 18 : 24;
          for (let i = 0; i < count; i++) {
            const ft = clamp01((t - i * 0.02) / 0.52);
            if (ft > 0 && ft < 1) {
              const spread = isWave ? 46 : 18;
              const fx = lerp(a.x, d.x, ft) + Math.sin(i * 1.9 + t * 16) * spread;
              const fy = lerp(a.y, d.y, ft) + Math.cos(i * 2.1 + t * 14) * spread;
              const size = (16 + ft * 32) * (isWave ? 1.22 : 1);
              drawAnimeFlame(
                c,
                fx,
                fy,
                size,
                ang + Math.PI * 0.5 + Math.sin(i + t * 10) * 0.35,
                t * 22 + i * 1.7,
                cOuter,
                cMid,
                cCore,
                Math.sin(ft * Math.PI) * 0.92
              );
            }
          }
        } else if (n === '플레어송') {
          // Skeledirge Torch Song: glowing musical flame rings + phoenix ember stream
          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.08) / 0.56);
            if (rt > 0 && rt < 1) {
              const rx = lerp(a.x, d.x, rt);
              const ry = lerp(a.y, d.y, rt) - Math.sin(rt * Math.PI) * 26;
              drawShockArcs(c, rx, ry, 20 + rt * 38, 36 + rt * 52, ang, k % 2 ? '#fef08a' : '#f97316', 6, Math.sin(rt * Math.PI), 4, k + 1);
              drawAnimeFlame(c, rx, ry, 26 + rt * 16, ang + Math.PI * 0.5, t * 24 + k, cOuter, cMid, cCore, Math.sin(rt * Math.PI));
            }
          }
        } else if (n === '블레이즈킥') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.14,
            impactT: 0.38,
            returnEnd: 0.78,
            arcLift: 38,
            slamScale: 1.12,
            tiltDeg: -16,
          });
          const sp = easeOutExpo(clamp01(t / 0.44));
          drawAnimeSlashArc(c, d.x, d.y, 118, -0.4, 2.2, 26, sp, '#f97316', '#fef08a', 0.44);
          drawAnimeFlame(c, d.x, d.y, 44 * Math.sin(clamp01(t / 0.85) * Math.PI), 0, t * 26, cOuter, cMid, cCore, 0.94);
        } else {
          // 플레어드라이브: blazing fire-cloak charge + forward Mach fire rings
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.16,
            impactT: 0.44,
            returnEnd: 0.82,
            arcLift: 18,
            slamScale: 1.14,
            tiltDeg: 14,
          });
          if (t >= 0.12 && t <= 0.54) {
            const p = easeOutExpo(clamp01((t - 0.12) / 0.32));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 18;
            const wakeA = t > 0.44 ? clamp01(1 - (t - 0.44) / 0.1) : 1;
            drawMotionStreak(c, cx, cy, ang, 76, cOuter, cCore, 0.94 * wakeA);
            drawShockArcs(c, cx, cy, 34, 82, ang, cCore, 8 * wakeA, wakeA, 4, 3);
            for (let k = -2; k <= 2; k++) {
              drawAnimeFlame(c, cx + Math.sin(t * 16 + k) * 16, cy + k * 14, 38, ang - Math.PI * 0.5 + k * 0.22, t * 26 + k, cOuter, cMid, cCore, 0.92 * wakeA);
            }
          }
        }

        if (t >= 0.34) {
          const it = (t - 0.34) / 0.66;
          for (let k = -2; k <= 2; k++) {
            drawAnimeFlame(
              c,
              d.x + k * 24,
              d.y + 24,
              (50 - Math.abs(k) * 7) * Math.sin(it * Math.PI) * (n === '오버히트' ? 1.35 : 1),
              k * 0.28,
              t * 24 + k * 1.9,
              cOuter,
              cMid,
              cCore,
              1 - it * 0.35
            );
          }
          drawAnimeBurst(c, d.x, d.y, (n === '오버히트' ? 225 : 170) * Math.sin(it * Math.PI), cMid, cCore, 8, 16);
          drawShockArcs(c, d.x, d.y + 12, 26 + it * 140, 14 + it * 68, 0.15, cOuter, 7 * (1 - it), 1 - it, 5, 2);
          emitSparkNeedles(it, cCore, cOuter, n === '오버히트' ? 1.5 : 1.25);
        }
      }

      // ======================================================================
      // 7. DRAGON / METEOR / AURA / FOCUS / FLASH / SHADOW / HEX / ENERGY / DARK
      // ======================================================================
      else if (['용의파동', '용성군', '파동탄', '기합구슬', '러스터캐논', '섀도볼', '병상첨병', '에너지볼', '악의파동'].includes(n)) {
        const isMeteor = n === '용성군';
        const isFocus = n === '기합구슬';
        const isDragon = n === '용의파동';
        const isAura = n === '파동탄';
        const isEnergy = n === '에너지볼';
        const isSteel = n === '러스터캐논';
        const isShadow = n === '섀도볼';
        const isDarkPulse = n === '악의파동';
        const isHex = n === '병상첨병';

        if (isFocus && t >= 0.44 && t < 0.86) {
          const qt = (t - 0.44) / 0.42;
          const qAmp = 10 * (1 - qt);
          arenaEl.style.transform = `translate(${(Math.sin(t * 210) * qAmp).toFixed(1)}px, ${(Math.cos(t * 240) * qAmp * 0.7).toFixed(1)}px)`;
        } else if (isFocus) {
          arenaEl.style.transform = '';
        }

        if (isShadow || isDarkPulse || isHex || isMeteor || isFocus) {
          c.fillStyle = `rgba(${isMeteor ? '22, 6, 38' : isFocus ? '20, 10, 4' : '10, 4, 26'}, ${Math.sin(t * Math.PI) * (isMeteor ? 0.62 : 0.56)})`;
          c.fillRect(0, 0, W, H);
        }

        if (isMeteor) {
          // Gen 8 Draco Meteor: Act 1 shoots skyward (0..0.32), Act 2 rains blazing comets onto defender (0.30..1.0)
          if (t < 0.34) {
            const upP = easeOutCubic(clamp01(t / 0.28));
            const my = lerp(a.y, -24, upP);
            drawAnimeRibbon(c, a.x, a.y, a.x, my, 1, 14, 8, t * 24, 24, '#6366f1', '#fde047', 1 - Math.max(0, t - 0.26) / 0.08);
            drawSphereOrb(c, a.x, my, 24, '#ea580c', '#fb923c', '#ffffff', 0.95);
            if (t > 0.22) {
              drawAnimeBurst(c, a.x, 22, 130 * Math.sin(((t - 0.22) / 0.12) * Math.PI), '#a855f7', '#fde047', 5, 14);
            }
          }
          for (let k = 0; k < 6; k++) {
            const mt = clamp01((t - 0.28 - k * 0.065) / 0.38);
            if (mt > 0 && mt < 1) {
              const sx = d.x - 150 + k * 52;
              const sy = -28;
              const ex = d.x + (k - 2.5) * 32;
              const ey = d.y + ((k % 2) - 0.5) * 26;
              const mx = lerp(sx, ex, easeOutExpo(mt));
              const my = lerp(sy, ey, easeOutExpo(mt));
              drawAnimeRibbon(c, sx, sy, mx, my, 1, 12, 6, t * 26 + k, 22, '#dc2626', '#fde047', 0.96);
              drawSphereOrb(c, mx, my, 20, '#dc2626', '#f97316', '#fef08a', 0.98);
            }
            if (mt >= 0.72) {
              const ct = (mt - 0.72) / 0.28;
              const ex = d.x + (k - 2.5) * 32;
              const ey = d.y + ((k % 2) - 0.5) * 26;
              drawShockArcs(c, ex, ey + 14, 16 + ct * 64, 8 + ct * 24, 0, '#fb923c', 5 * (1 - ct), 1 - ct, 4, k + 1);
            }
          }
          if (t >= 0.44) {
            const it = (t - 0.44) / 0.56;
            drawAnimeBurst(c, d.x, d.y, 225 * Math.sin(it * Math.PI), '#ea580c', '#fde047', 29, 18);
            emitSparkNeedles(it, '#fde047', '#dc2626', 1.55);
          }
        } else if (isFocus) {
          // Focus Blast: inward condensing golden-crimson ki rings -> hyper sonic wave beam & orbiting flare -> massive crater blast
          if (t < 0.28) {
            const cp = easeOutCubic(t / 0.28);
            drawMagicSeal(c, d.x, d.y + 18, 86 * cp, 0.42, t * 8, '#f97316', '#38bdf8', 6, cp * 0.88);
            drawGlintStar(c, a.x + 12, a.y - 6, 48 * cp, t * 10, '#fb923c', '#ffffff', 0.96);
            drawShockArcs(c, a.x + 12, a.y - 6, 86 * (1 - cp * 0.65), 86 * (1 - cp * 0.65), t * 14, '#38bdf8', 5, cp, 5, 2);
          }
          if (t >= 0.2 && t < 0.56) {
            const p = easeOutExpo(clamp01((t - 0.2) / 0.34));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p);
            drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 24, 12, t * 28, 32, '#f97316', '#fef08a', 0.96);
            drawAnimeRibbon(c, a.x, a.y, cx, cy, -1, 18, 9, -t * 24, 24, '#38bdf8', '#ffffff', 0.9);
            drawGlintStar(c, cx, cy, 52, t * 12, '#fb923c', '#ffffff', 0.98);
            drawShockArcs(c, cx, cy, 24, 58, ang, '#38bdf8', 6, 0.92, 4, 3);
            drawShockArcs(c, cx, cy, 34, 34, t * 18, '#fef08a', 5, 0.95, 5, 2);
          }
          if (t >= 0.44) {
            const it = (t - 0.44) / 0.56;
            drawAnimeBurst(c, d.x, d.y, 248 * Math.sin(it * Math.PI), '#f97316', '#ffffff', 19, 20);
            drawShockArcs(c, d.x, d.y, 28 + it * 195, 22 + it * 130, it * 2, '#fb923c', 10 * (1 - it), 1 - it, 6, 4);
            drawShockArcs(c, d.x, d.y, 18 + it * 138, 14 + it * 92, -it * 2.4, '#38bdf8', 7 * (1 - it), 1 - it, 5, 7);
            emitSparkNeedles(it, '#fef08a', '#f97316', 1.7);
          }
        } else if (isAura) {
          // Aura Sphere: luminous dual spinning cyan aura gyro-rings + pulsing star pulse converging on target
          if (t < 0.54) {
            const p = easeOutCubic(clamp01((t - 0.08) / 0.44));
            const cx = t < 0.08 ? a.x : lerp(a.x, d.x, p);
            const cy = t < 0.08 ? a.y : lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 22;
            if (t >= 0.08) {
              drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 16, 10, t * 24, 22, '#0284c7', '#e0f2fe', 0.92);
              drawAnimeRibbon(c, a.x, a.y, cx, cy, -1, 12, 8, -t * 20, 16, '#38bdf8', '#ffffff', 0.86);
            }
            drawGlintStar(c, cx, cy, 42, t * 9, '#38bdf8', '#ffffff', 0.98);
            drawShockArcs(c, cx, cy, 40, 16, t * 15, '#7dd3fc', 4.5, 0.94, 4, 2);
            drawShockArcs(c, cx, cy, 16, 40, -t * 15, '#e0f2fe', 4, 0.9, 4, 5);
          }
          if (t >= 0.42) {
            const it = (t - 0.42) / 0.58;
            drawGlintStar(c, d.x, d.y, 128 * Math.sin(it * Math.PI), 0.2, '#38bdf8', '#ffffff', 1 - it * 0.2);
            drawAnimeBurst(c, d.x, d.y, 165 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 23, 16);
            drawShockArcs(c, d.x, d.y, 24 + it * 140, 18 + it * 96, 0.1, '#bae6fd', 6 * (1 - it), 1 - it, 5, 3);
            emitSparkNeedles(it, '#ffffff', '#38bdf8', 1.3);
          }
        } else if (isEnergy) {
          // Energy Ball: nature leaves spiral into a golden-emerald solar vortex wave -> blooming emerald sunburst
          if (t < 0.26) {
            for (let k = 0; k < 7; k++) {
              const ka = (k / 7) * Math.PI * 2 + t * 12;
              const kr = 58 * (1 - t / 0.26);
              drawOrganicBlade(c, a.x + Math.cos(ka) * kr, a.y + Math.sin(ka) * kr * 0.7, 18, 7, ka, '#4ade80', '#ecfccb', 0.95);
            }
          }
          if (t < 0.54) {
            const p = easeOutCubic(clamp01((t - 0.06) / 0.46));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 18;
            drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 16, 10, t * 22, 24, '#16a34a', '#bef264', 0.94);
            drawGlintStar(c, cx, cy, 42, t * 10, '#4ade80', '#ecfccb', 0.98);
            for (let k = 0; k < 4; k++) {
              const oa = t * 16 + (k * Math.PI) / 2;
              drawOrganicBlade(c, cx + Math.cos(oa) * 22, cy + Math.sin(oa) * 22, 16, 6, oa + 1.2, '#22c55e', '#fef08a', 0.95);
            }
          }
          if (t >= 0.42) {
            const it = (t - 0.42) / 0.58;
            drawAnimeBurst(c, d.x, d.y, 175 * Math.sin(it * Math.PI), '#22c55e', '#ecfccb', 27, 16);
            drawShockArcs(c, d.x, d.y, 24 + it * 145, 18 + it * 100, -0.2, '#bef264', 7 * (1 - it), 1 - it, 5, 4);
            emitSparkNeedles(it, '#ecfccb', '#22c55e', 1.3);
          }
        } else if (isSteel) {
          // Gen 8 Flash Cannon: prismatic silver hexagons align & flash -> blinding chrome cannon beam
          if (t < 0.28) {
            const cp = easeOutCubic(t / 0.28);
            drawHexShieldWall(c, a.x, a.y, 90, 90, cp, '#e2e8f0', 'rgba(226, 232, 240, 0.22)', Math.sin((t / 0.28) * Math.PI), false);
            drawGlintStar(c, a.x, a.y, 58 * cp, t * 6, '#38bdf8', '#ffffff', 0.95);
          }
          drawAnimeBeam(c, a, d, t, 32, '#64748b', '#e2e8f0', '#ffffff');
          if (t >= 0.4) {
            const it = (t - 0.4) / 0.6;
            drawGlintStar(c, d.x, d.y, 120 * Math.sin(it * Math.PI), it * 2, '#94a3b8', '#ffffff', 1 - it * 0.2);
            drawAnimeBurst(c, d.x, d.y, 165 * Math.sin(it * Math.PI), '#cbd5e1', '#ffffff', 31, 16);
            emitSparkNeedles(it, '#ffffff', '#94a3b8', 1.3);
          }
        } else if (isDragon) {
          // Gen 8 Dragon Pulse: surging indigo-teal draconic shockwave beam + expanding wave collars
          const p = easeOutCubic(clamp01(t / 0.66));
          drawAnimeBeam(c, a, d, t, 30, '#4f46e5', '#2dd4bf', '#ffffff');
          drawAnimeRibbon(c, a.x, a.y, d.x, d.y, p, 32, 14, t * 24, 24, '#6366f1', '#2dd4bf', 0.92);
          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.08) / 0.52);
            if (rt > 0 && rt < 1) {
              drawShockArcs(c, lerp(a.x, d.x, rt), lerp(a.y, d.y, rt), 20 + rt * 44, 42 + rt * 56, ang, k % 2 ? '#2dd4bf' : '#818cf8', 5.5, Math.sin(rt * Math.PI), 4, k + 1);
            }
          }
          if (t >= 0.4) {
            const it = (t - 0.4) / 0.6;
            drawAnimeBurst(c, d.x, d.y, 175 * Math.sin(it * Math.PI), '#6366f1', '#2dd4bf', 29, 16);
            emitSparkNeedles(it, '#99f6e4', '#6366f1', 1.3);
          }
        } else if (isDarkPulse) {
          // Gen 8 Dark Pulse: 5 menacing expanding black-purple crescent aura shockwave rings across arena
          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.08) / 0.56);
            if (rt > 0 && rt < 1) {
              const px = lerp(a.x, d.x, easeOutCubic(rt));
              const py = lerp(a.y, d.y, easeOutCubic(rt));
              drawShockArcs(c, px, py, 22 + rt * 52, 42 + rt * 66, ang, '#7c3aed', 9, Math.sin(rt * Math.PI), 5, k + 2);
              drawShockArcs(c, px, py, 16 + rt * 44, 34 + rt * 54, ang, '#09090b', 5, Math.sin(rt * Math.PI) * 0.85, 4, k + 7);
            }
          }
          if (t >= 0.4) {
            const it = (t - 0.4) / 0.6;
            drawAnimeBurst(c, d.x, d.y, 165 * Math.sin(it * Math.PI), '#7c3aed', '#f0abfc', 35, 16);
            drawShockArcs(c, d.x, d.y, 26 + it * 145, 20 + it * 100, -0.25, '#a855f7', 7 * (1 - it), 1 - it, 5, 5);
            emitSparkNeedles(it, '#e879f9', '#581c87', 1.25);
          }
        } else if (isHex) {
          // Gen 8 Hex: eerie glowing phantom eyes appear behind target + cursed violet flames rising from beneath
          const alpha = Math.sin(t * Math.PI);
          if (t > 0.08 && t < 0.72) {
            const eyeA = Math.sin(clamp01((t - 0.08) / 0.64) * Math.PI);
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = eyeA;
            c.fillStyle = '#f43f5e';
            for (const dir of [-1, 1]) {
              c.beginPath();
              c.moveTo(d.x + dir * 16, d.y - 48);
              c.quadraticCurveTo(d.x + dir * 32, d.y - 62, d.x + dir * 48, d.y - 52);
              c.quadraticCurveTo(d.x + dir * 32, d.y - 40, d.x + dir * 16, d.y - 48);
              c.fill();
            }
            c.restore();
          }
          for (let k = 0; k < 6; k++) {
            const ka = (k / 6) * Math.PI * 2 + t * 5;
            drawAnimeFlame(c, d.x + Math.cos(ka) * 58, d.y + 18 + Math.sin(ka) * 34, 32, 0, t * 24 + k, '#581c87', '#c084fc', '#f0abfc', alpha);
          }
          drawShockArcs(c, d.x, d.y + 16, 22 + t * 120, 14 + t * 58, t * 4, '#a855f7', 7 * (1 - t * 0.4), alpha, 5, 3);
          if (t >= 0.4) {
            const it = (t - 0.4) / 0.6;
            drawAnimeBurst(c, d.x, d.y, 155 * Math.sin(it * Math.PI), '#7c3aed', '#f0abfc', 33, 14);
            emitSparkNeedles(it, '#f0abfc', '#7e22ce', 1.2);
          }
        } else {
          // Shadow Ball: phantom violet-black spectral vortex + cursed crescent ribbons closing onto defender
          const vortexA = Math.sin(t * Math.PI);
          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.07) / 0.54);
            if (rt > 0 && rt < 1) {
              const cx = lerp(a.x, d.x, easeOutCubic(rt));
              const cy = lerp(a.y, d.y, easeOutCubic(rt)) + Math.sin(rt * Math.PI * 2 + k) * 18;
              drawAnimePlume(c, cx, cy, 26 + rt * 10, 'rgba(88, 28, 135, 0.78)', 'rgba(232, 121, 249, 0.7)', Math.sin(rt * Math.PI), k + 4);
              drawShockArcs(c, cx, cy, 34 - rt * 8, 20, t * 14 + k, '#c084fc', 5, Math.sin(rt * Math.PI), 4, k);
            }
          }
          drawShockArcs(c, d.x, d.y, 92 * (1 - clamp01(t * 1.3) * 0.55), 54 * (1 - clamp01(t * 1.3) * 0.55), -t * 7, '#7c3aed', 6, vortexA, 5, 3);
          if (t >= 0.4) {
            const it = (t - 0.4) / 0.6;
            drawAnimeBurst(c, d.x, d.y, 180 * Math.sin(it * Math.PI), '#7c3aed', '#f0abfc', 29, 16);
            drawShockArcs(c, d.x, d.y, 26 + it * 145, 20 + it * 100, -0.3, '#a855f7', 7 * (1 - it), 1 - it, 5, 5);
            emitSparkNeedles(it, '#e879f9', '#7c3aed', 1.35);
          }
        }
      }

      // ======================================================================
      // 8. GRASS / POISON (기가드레인, 솔라빔, 리프스톰, 씨뿌리기, 수면가루, 오물폭탄, 더스트슈트, 독찌르기)
      // ======================================================================
      else if (['기가드레인', '솔라빔', '리프스톰', '씨뿌리기', '수면가루', '오물폭탄', '더스트슈트', '독찌르기'].includes(n)) {
        if (n === '솔라빔') {
          c.fillStyle = `rgba(254, 249, 195, ${Math.sin(t * Math.PI) * 0.28})`;
          c.fillRect(0, 0, W, H);
          if (t < 0.24) {
            const cp = easeOutCubic(t / 0.24);
            drawGlintStar(c, a.x, a.y, 68 * cp, t * 6, '#fde047', '#ffffff', 0.95);
          }
          drawAnimeBeam(c, a, d, t, 48, '#22c55e', '#fde047', '#ffffff');
          if (t >= 0.34) {
            const it = (t - 0.34) / 0.66;
            drawAnimeBurst(c, d.x, d.y, 200 * Math.sin(it * Math.PI), '#4ade80', '#fef08a', 17, 18);
            drawShockArcs(c, d.x, d.y, 28 + it * 165, 18 + it * 100, 0.2, '#fde047', 8 * (1 - it), 1 - it, 5, 3);
            emitSparkNeedles(it, '#fef08a', '#22c55e', 1.35);
          }
        } else if (n === '리프스톰') {
          c.fillStyle = `rgba(4, 28, 14, ${Math.sin(t * Math.PI) * 0.48})`;
          c.fillRect(0, 0, W, H);
          const alpha = Math.sin(t * Math.PI);
          for (let k = 0; k < 5; k++) {
            drawAnimeRibbon(c, d.x + Math.sin(t * 14 + k) * 44, d.y + 66, d.x + Math.cos(t * 14 + k) * 62, d.y - 120, 1, 34, 12, t * 28 + k, 18, '#16a34a', '#bef264', alpha);
          }
          for (let k = 0; k < 18; k++) {
            const ka = (k / 18) * Math.PI * 2 + t * 9;
            const kr = 24 + Math.sin(t * Math.PI) * 104 * (0.6 + hash(k) * 0.5);
            drawOrganicBlade(c, d.x + Math.cos(ka) * kr, d.y + Math.sin(ka) * kr * 0.65, 28, 10, ka + Math.PI * 0.5, '#22c55e', '#ecfccb', alpha);
          }
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawAnimeBurst(c, d.x, d.y, 185 * Math.sin(it * Math.PI), '#4ade80', '#ffffff', 19, 16);
            emitSparkNeedles(it, '#bef264', '#16a34a', 1.35);
          }
        } else if (n === '기가드레인') {
          drawShockArcs(c, d.x, d.y, 44, 22, t * 5, '#22c55e', 5, Math.sin(t * Math.PI), 4, 2);
          for (let i = 0; i < 6; i++) {
            const rt = clamp01((t - i * 0.055) / 0.62);
            if (rt > 0.04 && rt < 1) {
              const ox = lerp(d.x, a.x, easeOutCubic(rt));
              const oy = lerp(d.y, a.y, easeOutCubic(rt)) + Math.sin(rt * Math.PI * 2 + i) * 26;
              drawAnimeRibbon(c, d.x, d.y, a.x, a.y, rt, 28 * (i % 2 ? 1 : -1), 12, t * 18 + i, 14, i % 2 ? '#22c55e' : '#84cc16', '#ecfccb', Math.sin(rt * Math.PI) * 0.92);
              drawGlintStar(c, ox, oy, 18, t * 8 + i, '#4ade80', '#ffffff', Math.sin(rt * Math.PI));
            }
          }
          if (t > 0.52) {
            const ht = (t - 0.52) / 0.48;
            drawAnimeBurst(c, a.x, a.y, 120 * Math.sin(ht * Math.PI), '#4ade80', '#ffffff', 31, 14);
            drawGlintStar(c, a.x, a.y - 18, 48 * Math.sin(ht * Math.PI), ht * 3, '#4ade80', '#ffffff', 1 - ht * 0.3);
          }
        } else if (n === '씨뿌리기') {
          if (t < 0.52) {
            const p = easeOutCubic(t / 0.52);
            const sx = lerp(a.x, d.x, p);
            const sy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 76;
            drawAnimeRibbon(c, a.x, a.y, sx, sy, 1, 12, 8, t * 14, 10, '#84cc16', '#ecfccb', 0.8);
            drawOrganicBlade(c, sx, sy, 26, 9, p * 12, '#84cc16', '#ecfccb', 1);
          } else {
            const it = (t - 0.52) / 0.48;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.strokeStyle = '#22c55e';
            c.lineWidth = 4.5;
            c.globalAlpha = Math.sin(it * Math.PI);
            for (let k = -1; k <= 1; k++) {
              c.beginPath();
              c.moveTo(d.x - 42, d.y + 24 + k * 14);
              c.bezierCurveTo(d.x - 16, d.y - 8 + k * 12, d.x + 18, d.y + 38 + k * 12, d.x + 44, d.y + 6 + k * 12);
              c.stroke();
            }
            c.restore();
            for (let k = 0; k < 4; k++) {
              drawOrganicBlade(c, d.x + (k - 1.5) * 26, d.y + 10 + (k % 2) * 16, 18, 7, k * 0.8, '#4ade80', '#ecfccb', Math.sin(it * Math.PI));
            }
          }
        } else if (n === '수면가루') {
          for (let i = 0; i < 18; i++) {
            const px = d.x + Math.sin(i * 1.7 + t * 5.5) * 64;
            const py = d.y - 64 + t * 112 + Math.cos(i * 2.1) * 24;
            drawGlintStar(c, px, py, 10 + (i % 3) * 3, t * 4 + i, '#bef264', '#fef08a', Math.sin(t * Math.PI) * 0.92);
          }
        } else if (n === '독찌르기') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.14,
            impactT: 0.38,
            returnEnd: 0.76,
            arcLift: 12,
            slamScale: 1.1,
            tiltDeg: 12,
          });
          // Poison Jab: twin blazing violet-magenta venomous needle strikes + toxic sting shock rings
          const sp1 = easeOutExpo(clamp01(t / 0.38));
          drawNeedleCut(c, d.x - 86, d.y + 42, d.x + 64, d.y - 46, sp1, '#a855f7', 22, '#f0abfc');
          if (t > 0.16) {
            const sp2 = easeOutExpo(clamp01((t - 0.16) / 0.36));
            drawNeedleCut(c, d.x - 74, d.y - 48, d.x + 76, d.y + 38, sp2, '#ec4899', 18, '#ffffff');
          }
          if (t >= 0.3) {
            const it = (t - 0.3) / 0.7;
            drawShockArcs(c, d.x, d.y, 24 + it * 125, 16 + it * 82, 0.25, '#c084fc', 7 * (1 - it), 1 - it, 5, 4);
            for (let k = 0; k < 6; k++) {
              const ka = (k / 6) * Math.PI * 2 + 0.3;
              drawAnimePlume(c, d.x + Math.cos(ka) * (20 + it * 68), d.y + Math.sin(ka) * (16 + it * 52), 18 * (1 - it * 0.3), '#7e22ce', '#f0abfc', 1 - it, k + 2);
            }
            emitSparkNeedles(it, '#f0abfc', '#9333ea', 1.3);
          }
        } else if (n === '더스트슈트') {
          // Gunk Shot: erupting toxic sludge geyser + jagged corrosive acid shards + venomous smog clouds around defender
          c.fillStyle = `rgba(38, 6, 46, ${Math.sin(t * Math.PI) * 0.52})`;
          c.fillRect(0, 0, W, H);
          const alpha = Math.sin(t * Math.PI);
          for (let k = 0; k < 8; k++) {
            const gt = clamp01((t - k * 0.04) / 0.62);
            if (gt > 0 && gt < 1) {
              const gx = d.x + (k - 3.5) * 20;
              const gy = d.y + 42 - Math.sin(gt * Math.PI) * (95 + (k % 3) * 26);
              drawAnimePlume(c, gx, gy, 24 + gt * 18, k % 2 === 0 ? '#7e22ce' : '#4d7c0f', k % 2 === 0 ? '#f0abfc' : '#bef264', Math.sin(gt * Math.PI) * 0.94, k + 5);
            }
          }
          drawShockArcs(c, d.x, d.y + 24, 30 + t * 140, 14 + t * 52, 0, '#a855f7', 8 * (1 - t * 0.4), alpha, 5, 3);
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawAnimeBurst(c, d.x, d.y, 175 * Math.sin(it * Math.PI), '#9333ea', '#d9f99d', 39, 16);
            emitSparkNeedles(it, '#bef264', '#9333ea', 1.4);
          }
        } else {
          // 오물폭탄: erupting toxic sludge plumes surging from beneath target + purple acid splash burst
          const alpha = Math.sin(t * Math.PI);
          drawShockArcs(c, d.x, d.y + 26, 26 + t * 115, 12 + t * 44, 0, '#c084fc', 7 * (1 - t * 0.4), alpha, 5, 2);
          for (let k = 0; k < 7; k++) {
            const pa = (k / 7) * Math.PI * 2 + t * 3.5;
            const distP = 18 + easeOutCubic(t) * 68;
            drawAnimePlume(
              c,
              d.x + Math.cos(pa) * distP,
              d.y + 12 + Math.sin(pa) * distP * 0.62 - Math.sin(t * Math.PI) * 24,
              26 * (1 - t * 0.3),
              '#7e22ce',
              '#f0abfc',
              alpha * 0.94,
              k + 3
            );
          }
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawAnimeBurst(c, d.x, d.y, 148 * Math.sin(it * Math.PI), '#a855f7', '#f0abfc', 33, 14, 1 - it);
            emitSparkNeedles(it, '#f0abfc', '#7e22ce', 1.2);
          }
        }
      }

      // ======================================================================
      // 9. GROUND & ROCK MOVES (지진, 대지의힘, 스톤에지, 스톤샤워, 액셀록)
      // ======================================================================
      else if (['지진', '대지의힘', '스톤에지', '스톤샤워', '액셀록'].includes(n)) {
        if (n === '지진') {
          if (t >= 0.14 && t < 0.86) {
            const qt = (t - 0.14) / 0.72;
            const qAmp = 14 * Math.sin(qt * Math.PI);
            arenaEl.style.transform = `translate(${(Math.sin(t * 215) * qAmp).toFixed(1)}px, ${(Math.cos(t * 255) * qAmp * 0.8).toFixed(1)}px)`;
          } else {
            arenaEl.style.transform = '';
          }

          const eqRingCol = isBerserk ? '#dc2626' : '#f59e0b';
          const eqLineCol = isBerserk ? '#ef4444' : '#fbbf24';
          const eqShardA = isBerserk ? '#09090b' : '#78350f';
          const eqShardB = isBerserk ? '#991b1b' : '#d97706';
          const eqShardC = isBerserk ? '#fca5a5' : '#fde68a';
          if (isBerserk) {
            c.fillStyle = `rgba(14, 2, 5, ${Math.sin(t * Math.PI) * 0.54})`;
            c.fillRect(0, 0, W, H);
          }

          const it = Math.sin(t * Math.PI);
          for (let k = 0; k < 4; k++) {
            const rt = clamp01(t * 1.35 - k * 0.14);
            if (rt > 0 && rt < 1) {
              if (isBerserk) {
                drawShockArcs(c, d.x, d.y + 38, 30 + rt * 185, 14 + rt * 56, 0, '#09090b', 11 * (1 - rt), 1 - rt, 5, k + 2);
              }
              drawShockArcs(c, d.x, d.y + 38, 30 + rt * 185, 14 + rt * 56, 0, eqRingCol, 8 * (1 - rt), 1 - rt, 5, k + 2);
            }
          }
          c.save();
          if (isBerserk) {
            c.strokeStyle = '#09090b';
            c.lineWidth = 9;
            c.globalAlpha = clamp01(it);
            c.beginPath();
            c.moveTo(d.x - 135, d.y + 34);
            c.lineTo(d.x - 62, d.y + 20);
            c.lineTo(d.x - 15, d.y + 46);
            c.lineTo(d.x + 28, d.y + 18);
            c.lineTo(d.x + 72, d.y + 42);
            c.lineTo(d.x + 135, d.y + 28);
            c.stroke();
          }
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = eqLineCol;
          c.lineWidth = 4.5;
          c.globalAlpha = clamp01(it);
          c.beginPath();
          c.moveTo(d.x - 135, d.y + 34);
          c.lineTo(d.x - 62, d.y + 20);
          c.lineTo(d.x - 15, d.y + 46);
          c.lineTo(d.x + 28, d.y + 18);
          c.lineTo(d.x + 72, d.y + 42);
          c.lineTo(d.x + 135, d.y + 28);
          c.stroke();
          c.restore();

          for (let k = -3; k <= 3; k++) {
            drawFacetedShard(
              c,
              d.x + k * 30,
              d.y + 34 - it * 40 * (1 - Math.abs(k) * 0.12),
              28,
              15,
              t * 6 + k,
              eqShardA,
              eqShardB,
              eqShardC,
              it
            );
          }
        } else if (n === '대지의힘') {
          const it = Math.sin(t * Math.PI);
          drawShockArcs(c, d.x, d.y + 36, 26 + t * 135, 10 + t * 42, 0, '#fbbf24', 6 * (1 - t * 0.5), it, 5, 4);
          if (t >= 0.24) {
            const gt = (t - 0.24) / 0.76;
            const gA = Math.sin(gt * Math.PI);
            for (let k = -2; k <= 2; k++) {
              drawAnimeFlame(c, d.x + k * 24, d.y + 38, (60 - Math.abs(k) * 9) * gA, k * 0.16, t * 22 + k, '#c2410c', '#f59e0b', '#fef08a', gA);
            }
            emitSparkNeedles(gt, '#fef08a', '#ea580c', 1.2);
          }
        } else if (n === '스톤샤워') {
          applySignatureQuake(arenaEl, t, 0.34, 0.88, 9);
          for (let k = 0; k < 7; k++) {
            const rt = clamp01((t - k * 0.06) / 0.42);
            const fade = t > 0.76 ? clamp01(1 - (t - 0.76) / 0.24) : 1;
            if (rt > 0.02) {
              const ex = d.x + (k - 3) * 28;
              const ey = d.y + 18 + (k % 2) * 14;
              const rx = lerp(ex - 46, ex, easeOutExpo(rt));
              const ry = lerp(-36, ey, easeOutExpo(rt));
              drawFacetedShard(c, rx, ry, 42 + (k % 3) * 10, 22 + (k % 2) * 5, rt * 4 + k, '#57534e', '#a8a29e', '#fde68a', fade);
              if (rt >= 0.85) {
                drawAnimePlume(c, ex, ey + 10, 22, 'rgba(120, 113, 108, 0.55)', 'rgba(214, 211, 209, 0.72)', fade * 0.7, k + 3);
                drawShockArcs(c, ex, ey + 12, 26, 10, 0, '#fbbf24', 4, fade * 0.75, 4, k);
              }
            }
          }
          if (t >= 0.4) {
            const it = (t - 0.4) / 0.6;
            emitSparkNeedles(it, '#fde68a', '#b45309', 1.3);
          }
        } else if (n === '액셀록') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.1,
            impactT: 0.36,
            returnEnd: 0.74,
            arcLift: 16,
            slamScale: 1.12,
            tiltDeg: 14,
          });
          if (t < 0.46) {
            const sp = easeOutExpo(clamp01((t - 0.08) / 0.28));
            const cx = lerp(a.x, d.x, sp);
            const cy = lerp(a.y, d.y, sp) - Math.sin(sp * Math.PI) * 16;
            const wakeA = t > 0.36 ? clamp01(1 - (t - 0.36) / 0.1) : 1;
            drawMotionStreak(c, cx, cy, ang, 64, '#d97706', '#fef08a', 0.92 * wakeA);
            for (let k = -1; k <= 1; k++) {
              drawFacetedShard(c, cx + k * 14, cy + k * 10, 34, 12, ang, '#78350f', '#d97706', '#fef08a', wakeA);
            }
          }
          if (t >= 0.34) {
            const it = (t - 0.34) / 0.66;
            drawAnimeBurst(c, d.x, d.y, 145 * Math.sin(it * Math.PI), '#f59e0b', '#fef08a', 21, 14);
            emitSparkNeedles(it, '#fef08a', '#d97706', 1.25);
          }
        } else {
          if (t < 0.36) {
            const op = easeOutCubic(t / 0.28);
            for (let k = 0; k < 8; k++) {
              const oa = (k / 8) * Math.PI * 2 + t * 8;
              const rx = a.x + Math.cos(oa) * 62 * op;
              const ry = a.y - 12 + Math.sin(oa) * 34 * op;
              drawFacetedShard(c, rx, ry, 28, 10, oa + Math.PI * 0.5, '#78350f', '#d97706', '#bae6fd', op);
            }
          }
          for (let k = -3; k <= 3; k++) {
            const stab = clamp01((t - 0.22 - Math.abs(k) * 0.03) / 0.28);
            const fade = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;
            if (stab > 0.02) {
              const h = easeOutExpo(stab) * (k % 2 === 0 ? 122 : 92);
              drawFacetedShard(c, d.x + k * 24, d.y + 40, h, 16, k * 0.11, '#78350f', '#d97706', '#bae6fd', fade);
            }
          }
          if (t > 0.34) {
            const it = (t - 0.34) / 0.66;
            drawAnimeBurst(c, d.x, d.y, 150 * Math.sin(it * Math.PI), '#f59e0b', '#bae6fd', 19, 14);
            emitSparkNeedles(it, '#bae6fd', '#d97706', 1.25);
          }
        }
      }

      // ======================================================================
      // 10. PSYCHIC, FAIRY, GHOST/FIRE STATUS
      // ======================================================================
      else if (['사이코키네시스', '신통력', '매지컬샤인', '문포스', '이상한빛', '도깨비불'].includes(n)) {
        if (n === '사이코키네시스' || n === '신통력') {
          const isExtra = n === '신통력';
          c.fillStyle = `rgba(${isExtra ? '28, 12, 68' : '60, 12, 100'}, ${Math.sin(t * Math.PI) * 0.42})`;
          c.fillRect(0, 0, W, H);

          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.09) / 0.58);
            if (rt > 0 && rt < 1) {
              drawShockArcs(
                c,
                d.x,
                d.y,
                114 * (1 - rt * 0.58),
                66 * (1 - rt * 0.58),
                rt * 4 + k,
                k % 2 ? '#f472b6' : isExtra ? '#38bdf8' : '#c084fc',
                5.5,
                Math.sin(rt * Math.PI),
                4,
                k + 1
              );
            }
          }
          if (isExtra && t > 0.28) {
            const it = (t - 0.28) / 0.72;
            drawGlintStar(c, d.x, d.y - 14, 96 * Math.sin(it * Math.PI), it * 3, '#38bdf8', '#f472b6', 1 - it * 0.2);
          }
          if (t >= 0.38) {
            const it = (t - 0.38) / 0.62;
            drawAnimeBurst(c, d.x, d.y, 150 * Math.sin(it * Math.PI), '#c084fc', '#ffffff', 37, 16);
            emitSparkNeedles(it, '#f0abfc', '#a855f7', 1.15);
          }
        } else if (n === '매지컬샤인' || n === '문포스') {
          const isMoon = n === '문포스';
          c.fillStyle = `rgba(${isMoon ? '26, 12, 54' : '253, 224, 71'}, ${Math.sin(t * Math.PI) * (isMoon ? 0.5 : 0.3)})`;
          c.fillRect(0, 0, W, H);
          if (isMoon) {
            const moonX = Math.min(W - 64, d.x + 86);
            const moonY = 48;
            drawSphereOrb(c, moonX, moonY, 34, '#ec4899', '#fbcfe8', '#ffffff', Math.sin(t * Math.PI) * 0.96);
            drawAnimeRibbon(c, moonX, moonY, d.x, d.y, clamp01(t * 1.4), 14, 8, t * 14, 40, '#f472b6', '#ffffff', Math.sin(t * Math.PI) * 0.92);
          } else {
            for (let r = 0; r < 5; r++) {
              const ra = ang - 0.32 + r * 0.16;
              drawNeedleCut(c, a.x, a.y, a.x + Math.cos(ra) * (dist + 60), a.y + Math.sin(ra) * (dist + 60), clamp01(t * 1.7), r % 2 ? '#f472b6' : '#fde047', 14, '#ffffff');
            }
          }
          drawGlintStar(c, d.x, d.y, 130 * Math.sin(t * Math.PI), t * 2, '#f472b6', '#ffffff', 0.95);
          drawAnimeBurst(c, d.x, d.y, 175 * Math.sin(t * Math.PI), '#f472b6', '#ffffff', 41, 18);
          drawGlintStar(c, d.x - 52, d.y - 34, 54 * Math.sin(t * Math.PI), -t * 3, '#fde047', '#ffffff', 0.9);
          drawGlintStar(c, d.x + 50, d.y + 28, 50 * Math.sin(t * Math.PI), t * 3, '#38bdf8', '#ffffff', 0.9);
          if (t > 0.38) emitSparkNeedles((t - 0.38) / 0.62, '#ffffff', '#f472b6', 1.2);
        } else {
          // 이상한빛 / 도깨비불
          const isWisp = n === '도깨비불';
          const count = isWisp ? 5 : 4;
          for (let i = 0; i < count; i++) {
            const ca = t * 10 + (i / count) * Math.PI * 2;
            const rad = 76 * (1 - t * 0.58);
            const wx = d.x + Math.cos(ca) * rad;
            const wy = d.y + Math.sin(ca) * (rad * 0.65);
            if (isWisp) {
              drawAnimeFlame(c, wx, wy, 24, 0, t * 22 + i, '#2563eb', '#38bdf8', '#ffffff', Math.sin(t * Math.PI));
            } else {
              drawSphereOrb(c, wx, wy, 13, '#7e22ce', '#c084fc', '#e0f2fe', Math.sin(t * Math.PI));
            }
          }
        }
      }

      // ======================================================================
      // 11. SLASH / CLAW / BITE / WIND / COMBAT / SOUND / BUG MOVES
      // ======================================================================
      else if (
        [
          '깨물어부수기',
          '드래곤크루',
          '역린',
          '에어슬래시',
          '폭풍',
          '브레이브버드',
          '아이언테일',
          '아이언헤드',
          '메가혼',
          '리프블레이드',
          '깜짝베기',
          '탁쳐서떨구기',
          '기습',
          '섀도클로',
          '아쿠아브레이크',
          '인파이트',
          '바디프레스',
          '드레인펀치',
          '사념의박치기',
          '누르기',
          '치근거리기',
          '성스러운검',
          '하이퍼보이스',
          '물거품아리아',
          '벌레의야단법석',
          '무릎차기',
          '은혜갚기',
          '풀베기',
          '제비반환',
        ].includes(n)
      ) {
        c.globalAlpha = clamp01(t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1);

        if (n === '깨물어부수기') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.14,
            impactT: 0.38,
            returnEnd: 0.76,
            reachRatio: 0.66,
            arcLift: 12,
            slamScale: 1.1,
          });
          const g = (1 - easeOutExpo(Math.min(1, t / 0.44))) * 68 - 4;
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (const dir of [-1, 1]) {
            c.fillStyle = '#581c87';
            c.strokeStyle = '#e879f9';
            c.lineWidth = 3;
            c.beginPath();
            const teethX = [-78, -44, -14, 14, 44, 78];
            teethX.forEach((tx, idx) => {
              const tipY = d.y + dir * (g + (idx % 2 === 0 ? 34 : -26));
              if (idx === 0) c.moveTo(d.x + tx, d.y + dir * (g + 42));
              else c.lineTo(d.x + tx, tipY);
            });
            c.closePath();
            c.fill();
            c.stroke();

            c.fillStyle = '#ffffff';
            for (const fx of [-44, 0, 44]) {
              c.beginPath();
              c.moveTo(d.x + fx - 12, d.y + dir * (g + 26));
              c.lineTo(d.x + fx, d.y + dir * (g - 24));
              c.lineTo(d.x + fx + 12, d.y + dir * (g + 26));
              c.closePath();
              c.fill();
            }
          }
          c.restore();
        } else if (n === '브레이브버드') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.16,
            impactT: 0.42,
            returnEnd: 0.82,
            arcLift: 46,
            slamScale: 1.14,
            tiltDeg: 16,
          });
          c.fillStyle = `rgba(6, 18, 42, ${Math.sin(t * Math.PI) * 0.56})`;
          c.fillRect(0, 0, W, H);
          applySignatureQuake(arenaEl, t, 0.38, 0.85, 11);
          if (t >= 0.12 && t <= 0.52) {
            const p = easeOutExpo(clamp01((t - 0.12) / 0.3));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y - 14, d.y, p) - Math.sin(p * Math.PI) * 44;
            const wakeA = t > 0.42 ? clamp01(1 - (t - 0.42) / 0.1) : 1;
            drawMotionStreak(c, cx, cy, ang, 82, '#38bdf8', '#fef08a', 0.96 * wakeA);
            drawMotionStreak(c, cx, cy, ang, 64, '#f97316', '#ffffff', 0.85 * wakeA);
            for (let k = 0; k < 8; k++) {
              const oa = ang + (k - 3.5) * 0.18;
              drawOrganicBlade(c, cx - Math.cos(oa) * (20 + k * 6), cy - Math.sin(oa) * (18 + k * 5), 26, 8, oa, k % 2 ? '#38bdf8' : '#fb923c', '#ffffff', wakeA);
            }
          }
          if (t >= 0.34) {
            const it = (t - 0.34) / 0.66;
            drawAnimeSlashArc(c, d.x, d.y, 138, -0.5, 2.3, 30 * (1 - it * 0.35), Math.min(1, it * 1.8), '#38bdf8', '#fef08a', 0.48);
            drawAnimeSlashArc(c, d.x, d.y, 128, 2.2, 2.2, 26 * (1 - it * 0.35), Math.min(1, it * 1.6), '#f97316', '#ffffff', 0.48);
            drawShockArcs(c, d.x, d.y, 26 + it * 175, 20 + it * 115, ang, '#7dd3fc', 9 * (1 - it), 1 - it, 6, 4);
          }
        } else if (n === '섀도클로') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.14,
            impactT: 0.38,
            returnEnd: 0.76,
            arcLift: 16,
            slamScale: 1.1,
            tiltDeg: 12,
          });
          c.fillStyle = `rgba(14, 4, 28, ${Math.sin(t * Math.PI) * 0.56})`;
          c.fillRect(0, 0, W, H);
          const sp = easeOutExpo(clamp01(t / 0.44));
          for (let k = -1; k <= 1; k++) {
            drawAnimePlume(c, d.x + k * 28, d.y - k * 14, 34, 'rgba(88, 28, 135, 0.72)', 'rgba(232, 121, 249, 0.6)', Math.sin(t * Math.PI), k + 5);
            drawNeedleCut(c, d.x - 94 + k * 16, d.y - 68 + k * 20, d.x + 88 + k * 16, d.y + 62 + k * 20, sp, k === 0 ? '#ef4444' : '#7c3aed', 20, '#f0abfc');
          }
          drawAnimeSlashArc(c, d.x, d.y, 124, -0.35, 2.4, 28, sp, '#7c3aed', '#f0abfc', 0.46);
        } else if (n === '벌레의야단법석') {
          for (let k = 0; k < 6; k++) {
            const rt = clamp01((t - k * 0.08) / 0.54);
            if (rt > 0 && rt < 1) {
              drawShockArcs(c, lerp(a.x, d.x, rt), lerp(a.y, d.y, rt), 20 + rt * 50, 36 + rt * 72, ang, k % 2 ? '#84cc16' : '#bef264', 6.5, Math.sin(rt * Math.PI), 5, k + 2);
            }
          }
          for (let k = 0; k < 8; k++) {
            const ka = (k / 8) * Math.PI * 2 + t * 9;
            drawGlintStar(c, d.x + Math.cos(ka) * (32 + t * 58), d.y + Math.sin(ka) * (24 + t * 44), 22 * Math.sin(t * Math.PI), t * 6 + k, '#84cc16', '#ecfccb', 0.92);
          }
        } else if (n === '드레인펀치') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.14,
            impactT: 0.38,
            returnEnd: 0.78,
            arcLift: 16,
            slamScale: 1.11,
            tiltDeg: 11,
          });
          if (t >= 0.12 && t <= 0.48) {
            const p = easeOutExpo(clamp01((t - 0.12) / 0.26));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 16;
            const fA = t > 0.38 ? clamp01(1 - (t - 0.38) / 0.1) : 1;
            drawMotionStreak(c, cx, cy, ang, 54, '#f97316', '#bef264', 0.92 * fA);
            drawAnimeFist(c, cx + Math.cos(ang) * 12, cy + Math.sin(ang) * 12, 54, ang, '#ea580c', '#4ade80', '#ffffff', fA);
          }
          if (t >= 0.32) {
            const dt = (t - 0.32) / 0.68;
            drawShockArcs(c, d.x, d.y, 24 + dt * 135, 20 + dt * 92, ang, '#fb923c', 7 * (1 - dt), 1 - dt, 5, 3);
            for (let i = 0; i < 6; i++) {
              const rt = clamp01((dt - i * 0.06) / 0.65);
              if (rt > 0.02 && rt < 1) {
                const hx = lerp(d.x, a.x, easeOutCubic(rt));
                const hy = lerp(d.y, a.y, easeOutCubic(rt)) + Math.sin(rt * Math.PI * 2 + i) * 24;
                drawSphereOrb(c, hx, hy, 10, '#16a34a', '#4ade80', '#fef08a', Math.sin(rt * Math.PI));
                drawGlintStar(c, hx, hy, 18, t * 8 + i, '#4ade80', '#ffffff', Math.sin(rt * Math.PI));
              }
            }
          }
        } else if (n === '하이퍼보이스') {
          const liquidAqua = atk.id === 730;
          for (let k = 0; k < 6; k++) {
            const rt = clamp01((t - k * 0.08) / 0.56);
            if (rt > 0 && rt < 1) {
              drawShockArcs(
                c,
                lerp(a.x, d.x, rt),
                lerp(a.y, d.y, rt),
                22 + rt * 46,
                44 + rt * 68,
                ang,
                liquidAqua ? (k % 2 ? '#38bdf8' : '#bae6fd') : k % 2 ? '#e0f2fe' : '#f8fafc',
                6 * (1 - rt * 0.4),
                Math.sin(rt * Math.PI),
                4,
                k
              );
            }
          }
        } else if (n === '물거품아리아') {
          for (let k = 0; k < 8; k++) {
            const rt = clamp01((t - k * 0.05) / 0.58);
            if (rt > 0 && rt < 1) {
              const bx = lerp(a.x, d.x, rt) + Math.sin(rt * 10 + k) * 28;
              const by = lerp(a.y, d.y, rt) - Math.sin(rt * Math.PI) * 32 + Math.cos(k * 1.9) * 18;
              drawGlintStar(c, bx, by, 18 + (k % 3) * 5, t * 6 + k, '#38bdf8', '#e0f2fe', Math.sin(rt * Math.PI) * 0.92);
              drawShockArcs(c, bx, by, 18 + rt * 28, 18 + rt * 28, ang, '#7dd3fc', 4, Math.sin(rt * Math.PI), 4, k);
            }
          }
        } else if (n === '무릎차기') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.14,
            impactT: 0.4,
            returnEnd: 0.8,
            arcLift: 68,
            slamScale: 1.14,
            tiltDeg: 16,
          });
          if (t >= 0.12 && t <= 0.48) {
            const p = easeOutExpo(clamp01((t - 0.12) / 0.28));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 68;
            const wakeA = t > 0.4 ? clamp01(1 - (t - 0.4) / 0.08) : 1;
            drawMotionStreak(c, cx, cy, ang, 64, '#dc2626', '#fef08a', 0.94 * wakeA);
            drawShockArcs(c, cx, cy, 32, 64, ang, '#fb923c', 7 * wakeA, wakeA, 4, 2);
          }
          if (t >= 0.34) {
            const it = (t - 0.34) / 0.66;
            drawAnimeSlashArc(c, d.x, d.y, 118, ang - 0.6, 2.0, 24, Math.min(1, it * 1.9), '#dc2626', '#fef08a', 0.48);
            drawShockArcs(c, d.x, d.y, 26 + it * 165, 26 + it * 165, ang, '#fb923c', 9 * (1 - it), 1 - it, 5, 3);
          }
        } else if (n === '은혜갚기') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.15,
            impactT: 0.41,
            returnEnd: 0.78,
            arcLift: 16,
            slamScale: 1.1,
            tiltDeg: 10,
          });
          if (t < 0.22) {
            const wa = Math.sin((t / 0.22) * Math.PI);
            drawGlintStar(c, a.x, a.y - 10, 46 * wa, t * 5, '#fbbf24', '#ffffff', wa);
          }
          if (t >= 0.14 && t <= 0.49) {
            const p = easeOutExpo(clamp01((t - 0.14) / 0.27));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 16;
            const wakeA = t > 0.4 ? clamp01(1 - (t - 0.4) / 0.09) : 1;
            drawMotionStreak(c, cx, cy, ang, 54, '#f472b6', '#fef08a', 0.9 * wakeA);
          }
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawShockArcs(c, d.x, d.y, 22 + it * 135, 18 + it * 96, ang, '#f59e0b', 8 * (1 - it), 1 - it, 5, 2);
            drawGlintStar(c, d.x, d.y, 128 * Math.sin(it * Math.PI), it * 2.5, '#fde047', '#ffffff', 1 - it * 0.25);
            for (let k = 0; k < 6; k++) {
              const ka = (k / 6) * Math.PI * 2 + it * 2.2;
              const kr = 22 + easeOutCubic(it) * 86;
              drawGlintStar(
                c,
                d.x + Math.cos(ka) * kr,
                d.y + Math.sin(ka) * kr * 0.78,
                16 * (1 - it * 0.4),
                it * 6 + k,
                k % 2 === 0 ? '#f472b6' : '#fbbf24',
                '#ffffff',
                1 - it
              );
            }
          }
        } else if (n === '바디프레스') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.16,
            impactT: 0.42,
            returnEnd: 0.82,
            arcLift: 46,
            slamScale: 1.16,
            tiltDeg: 10,
          });
          if (t >= 0.14 && t <= 0.5) {
            const p = easeOutExpo(clamp01((t - 0.14) / 0.28));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 46;
            const wakeA = t > 0.41 ? clamp01(1 - (t - 0.41) / 0.09) : 1;
            drawMotionStreak(c, cx, cy, ang, 64, '#ea580c', '#fde047', 0.92 * wakeA);
            drawShockArcs(c, cx, cy, 42, 74, ang, '#fde047', 7 * wakeA, wakeA, 4, 2);
          }
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawShockArcs(c, d.x, d.y + 18, 28 + it * 185, 16 + it * 76, 0, '#fb923c', 10 * (1 - it), 1 - it, 6, 4);
            drawShockArcs(c, d.x, d.y + 18, 20 + it * 130, 12 + it * 56, 0.2, '#ffffff', 7 * (1 - it), 1 - it, 4, 7);
          }
        } else if (n === '인파이트') {
          if (atkEl) {
            const dx = (d.x - a.x) * 0.72;
            const dy = (d.y - a.y) * 0.72;
            if (t < 0.14) {
              const dp = easeOutExpo(t / 0.14);
              atkEl.style.transform = `translate(${(dx * dp).toFixed(1)}px, ${(dy * dp).toFixed(1)}px) scale(${lerp(1, 1.08, dp).toFixed(3)})`;
            } else if (t < 0.72) {
              const jx = Math.sin(t * 95) * 14;
              const jy = Math.cos(t * 82) * 9;
              atkEl.style.transform = `translate(${(dx + jx).toFixed(1)}px, ${(dy + jy).toFixed(1)}px) scale(1.08)`;
            } else if (t < 0.9) {
              const ret = easeOutCubic(clamp01((t - 0.72) / 0.18));
              atkEl.style.transform = `translate(${(dx * (1 - ret)).toFixed(1)}px, ${(dy * (1 - ret)).toFixed(1)}px) scale(${lerp(1.06, 1, ret).toFixed(3)})`;
            } else {
              atkEl.style.transform = '';
            }
          }
          if (t >= 0.16 && t < 0.72) {
            const qAmp = 5 * Math.sin(((t - 0.16) / 0.56) * Math.PI);
            arenaEl.style.transform = `translate(${(Math.sin(t * 250) * qAmp).toFixed(1)}px, ${(Math.cos(t * 290) * qAmp * 0.7).toFixed(1)}px)`;
          } else {
            arenaEl.style.transform = '';
          }
          for (let k = 0; k < 9; k++) {
            const kt = clamp01((t - k * 0.065) / 0.32);
            if (kt > 0 && kt < 1) {
              const ox = d.x + Math.cos(k * 2.3) * 48;
              const oy = d.y + Math.sin(k * 2.7) * 36;
              drawAnimeFist(c, lerp(d.x - Math.cos(ang) * 34, ox, kt), lerp(d.y - Math.sin(ang) * 24, oy, kt), 48, ang + (k % 3 - 1) * 0.2, '#ea580c', '#fb923c', '#ffffff', Math.sin(kt * Math.PI));
              drawAnimeBurst(c, ox, oy, 88 * Math.sin(kt * Math.PI), '#fb923c', '#ffffff', k + 1, 10);
              drawShockArcs(c, ox, oy, 16 + kt * 56, 16 + kt * 56, k, '#fef08a', 5 * (1 - kt), 1 - kt, 3, k);
            }
          }
        } else if (n === '폭풍') {
          const alpha = Math.sin(t * Math.PI);
          for (let k = 0; k < 6; k++) {
            drawAnimeRibbon(c, d.x + Math.sin(t * 16 + k) * 38, d.y + 68 - k * 14, d.x + Math.cos(t * 16 + k) * (48 + k * 8), d.y - 122 - k * 8, 1, 32, 12, t * 28 + k, 16, k % 2 ? '#38bdf8' : '#a5b4fc', '#ffffff', alpha);
          }
          drawShockArcs(c, d.x, d.y + 28, 38 + t * 110, 16 + t * 40, t * 6, '#e0f2fe', 6 * alpha, alpha, 5, 2);
        } else if (n === '치근거리기') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.14,
            impactT: 0.38,
            returnEnd: 0.84,
            arcLift: 24,
            slamScale: 1.09,
          });
          const cloudA = Math.sin(t * Math.PI);
          for (let k = 0; k < 6; k++) {
            const ca = t * 10 + k * 1.05;
            const cx = d.x + Math.cos(ca) * 34;
            const cy = d.y + Math.sin(ca) * 24;
            drawAnimePlume(c, cx, cy, 34, 'rgba(251, 207, 232, 0.85)', '#ffffff', cloudA * 0.9, k + 3);
          }
          for (let s = 0; s < 5; s++) {
            const st2 = clamp01((t - s * 0.12) / 0.34);
            if (st2 > 0 && st2 < 1) {
              const sx = d.x + Math.cos(s * 2.2) * 42;
              const sy = d.y + Math.sin(s * 2.5) * 30;
              drawGlintStar(c, sx, sy, 36 * Math.sin(st2 * Math.PI), st2 * 4, s % 2 ? '#f472b6' : '#fde047', '#ffffff', 1);
            }
          }
        } else if (n === '성스러운검') {
          applyMultiQuake(arenaEl, t, [
            [0.16, 0.25, 13],
            [0.36, 0.45, 14],
            [0.64, 0.92, 24],
          ]);
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.14,
            impactT: 0.64,
            returnEnd: 0.90,
            arcLift: 24,
            slamScale: 1.16,
            tiltDeg: 14,
          });

          // Subtle darkening behind the sacred cross formation
          const bgDim = t < 0.14 ? (t / 0.14) * 0.34 : t < 0.90 ? 0.34 : 0.34 * clamp01((1 - t) / 0.10);
          if (bgDim > 0.01) {
            c.fillStyle = `rgba(4, 10, 26, ${bgDim.toFixed(3)})`;
            c.fillRect(0, 0, W, H);
          }

          // Phase 1 (0..0.22): Sacred azure-gold blade aura charge & dash trail
          if (t < 0.24) {
            const cp = clamp01(t / 0.22);
            drawCircularAura(c, a.x, a.y, 44 + cp * 58, '#38bdf8', '#fde047', '#ffffff', (1 - cp * 0.45) * 0.9, 7, 6, t * 10);
            drawMotionStreak(c, lerp(a.x, d.x, cp), lerp(a.y, d.y, cp), ang, 98 * cp, '#38bdf8', '#fef08a', 0.88);
          }

          // Phase 2 (0.14..0.64): Shimmering Sacred Horizontal Slash (일렁이는 성스러운 가로베기)
          const hTrail = calcSlashTrail(t, 0.14, 0.28, 0.44);
          if (hTrail.active) {
            const sHeadX = lerp(Math.max(12, d.x - 240), Math.min(W - 12, d.x + 240), hTrail.head);
            const sTailX = lerp(Math.max(12, d.x - 240), Math.min(W - 12, d.x + 240), hTrail.tail);
            drawAnimeSlashArc(
              c,
              d.x,
              d.y,
              Math.max(150, W * 0.24),
              0,
              2.55,
              32,
              hTrail.head,
              '#38bdf8',
              '#ffffff',
              0.24,
              hTrail.tail
            );
            drawNeedleCut(c, sTailX, d.y, sHeadX, d.y, 1, '#38bdf8', 26, '#ffffff', 0);
            drawNeedleCut(c, sTailX, d.y - 3, sHeadX, d.y - 3, 1, '#fde047', 10, '#ffffff', 0);
            if (hTrail.head > 0.18 && hTrail.head < 0.96) {
              drawGlintStar(c, sHeadX, d.y, 54, t * 9, '#fde047', '#ffffff', 0.96);
            }
          }

          // Shimmering wavy horizontal light cut hovering over target until cross swells & explodes
          if (t >= 0.16 && t < 0.65) {
            const shimmerGrow = easeOutExpo(clamp01((t - 0.16) / 0.14));
            const crossGrowH = t >= 0.46 ? easeOutExpo(clamp01((t - 0.46) / 0.18)) : 0;
            const halfW = lerp(155, Math.max(W * 0.47, 340), crossGrowH) * shimmerGrow;
            const waveW = lerp(9, 28, crossGrowH) * (0.88 + Math.sin(t * 28) * 0.14);

            c.save();
            c.globalCompositeOperation = 'lighter';
            const steps = 28;
            // Shimmering azure outer wave blade
            c.fillStyle = '#38bdf8';
            c.globalAlpha = 0.65 + crossGrowH * 0.28;
            c.beginPath();
            for (let i = 0; i <= steps; i++) {
              const f = i / steps;
              const px = lerp(d.x - halfW, d.x + halfW, f);
              const envW = Math.sin(f * Math.PI);
              const shimmer = Math.sin(f * 16 - t * 32) * 7.5 * envW;
              const py = d.y - waveW * envW + shimmer;
              if (i === 0) c.moveTo(px, d.y);
              else c.lineTo(px, py);
            }
            for (let i = steps; i >= 0; i--) {
              const f = i / steps;
              const px = lerp(d.x - halfW, d.x + halfW, f);
              const envW = Math.sin(f * Math.PI);
              const shimmer = Math.sin(f * 16 - t * 32) * 7.5 * envW;
              const py = d.y + waveW * envW + shimmer;
              c.lineTo(px, py);
            }
            c.closePath();
            c.fill();

            // Golden-white shimmering sacred blade core
            c.fillStyle = '#fef9c3';
            c.globalAlpha = 0.96;
            c.beginPath();
            for (let i = 0; i <= steps; i++) {
              const f = i / steps;
              const px = lerp(d.x - halfW, d.x + halfW, f);
              const envW = Math.sin(f * Math.PI);
              const shimmer = Math.sin(f * 16 - t * 32) * 4.5 * envW;
              const py = d.y - waveW * 0.38 * envW + shimmer;
              if (i === 0) c.moveTo(px, d.y);
              else c.lineTo(px, py);
            }
            for (let i = steps; i >= 0; i--) {
              const f = i / steps;
              const px = lerp(d.x - halfW, d.x + halfW, f);
              const envW = Math.sin(f * Math.PI);
              const shimmer = Math.sin(f * 16 - t * 32) * 4.5 * envW;
              const py = d.y + waveW * 0.38 * envW + shimmer;
              c.lineTo(px, py);
            }
            c.closePath();
            c.fill();
            c.restore();
          }

          // Phase 3 (0.34..0.64): Sacred Vertical Slash (세로베기) intersecting the horizontal slash
          const vTrail = calcSlashTrail(t, 0.34, 0.45, 0.56);
          if (vTrail.active) {
            const vTop = Math.max(10, d.y - 175);
            const vBot = Math.min(H - 10, d.y + 175);
            const vHeadY = lerp(vTop, vBot, vTrail.head);
            const vTailY = lerp(vTop, vBot, vTrail.tail);
            drawAnimeSlashArc(
              c,
              d.x,
              d.y,
              Math.max(135, H * 0.36),
              Math.PI * 0.5,
              2.45,
              30,
              vTrail.head,
              '#fde047',
              '#ffffff',
              0.24,
              vTrail.tail
            );
            drawNeedleCut(c, d.x, vTailY, d.x, vHeadY, 1, '#38bdf8', 24, '#ffffff', 0);
            drawNeedleCut(c, d.x + 2, vTailY, d.x + 2, vHeadY, 1, '#fde047', 10, '#ffffff', 0);
            if (vTrail.head > 0.18 && vTrail.head < 0.96) {
              drawGlintStar(c, d.x, vHeadY, 52, t * 10, '#38bdf8', '#ffffff', 0.95);
            }
          }

          // Phase 4 (0.38..0.65): Vertical arm & Golden-Azure Sacred Cross forms, swells dramatically larger (커짐)
          if (t >= 0.38 && t < 0.65) {
            const vAppear = easeOutExpo(clamp01((t - 0.38) / 0.10));
            const crossGrow = t >= 0.46 ? easeOutExpo(clamp01((t - 0.46) / 0.18)) : 0;
            const halfH = lerp(125, Math.max(H * 0.47, 220), crossGrow) * vAppear;
            const armW = lerp(10, 28, crossGrow) * (0.9 + Math.sin(t * 28 + 1.2) * 0.12);

            c.save();
            c.globalCompositeOperation = 'lighter';
            const steps = 22;
            c.fillStyle = '#fde047';
            c.globalAlpha = 0.68 + crossGrow * 0.28;
            c.beginPath();
            for (let i = 0; i <= steps; i++) {
              const f = i / steps;
              const py = lerp(d.y - halfH, d.y + halfH, f);
              const envW = Math.sin(f * Math.PI);
              const shimmer = Math.cos(f * 14 - t * 30) * 6 * envW;
              const px = d.x - armW * envW + shimmer;
              if (i === 0) c.moveTo(d.x, py);
              else c.lineTo(px, py);
            }
            for (let i = steps; i >= 0; i--) {
              const f = i / steps;
              const py = lerp(d.y - halfH, d.y + halfH, f);
              const envW = Math.sin(f * Math.PI);
              const shimmer = Math.cos(f * 14 - t * 30) * 6 * envW;
              const px = d.x + armW * envW + shimmer;
              c.lineTo(px, py);
            }
            c.closePath();
            c.fill();

            c.fillStyle = '#ffffff';
            c.globalAlpha = 0.96;
            c.beginPath();
            for (let i = 0; i <= steps; i++) {
              const f = i / steps;
              const py = lerp(d.y - halfH, d.y + halfH, f);
              const envW = Math.sin(f * Math.PI);
              const shimmer = Math.cos(f * 14 - t * 30) * 3.5 * envW;
              const px = d.x - armW * 0.36 * envW + shimmer;
              if (i === 0) c.moveTo(d.x, py);
              else c.lineTo(px, py);
            }
            for (let i = steps; i >= 0; i--) {
              const f = i / steps;
              const py = lerp(d.y - halfH, d.y + halfH, f);
              const envW = Math.sin(f * Math.PI);
              const shimmer = Math.cos(f * 14 - t * 30) * 3.5 * envW;
              const px = d.x + armW * 0.36 * envW + shimmer;
              c.lineTo(px, py);
            }
            c.closePath();
            c.fill();
            c.restore();

            // Expanding golden-azure seal + glowing intersection core as the cross swells
            if (crossGrow > 0.02) {
              drawMagicSeal(c, d.x, d.y, 48 + crossGrow * 165, 0.85, t * 5.2, '#38bdf8', '#fde047', 4, 0.86);
            }
            drawGlintStar(c, d.x, d.y, 72 + crossGrow * 155, t * 4, '#fde047', '#ffffff', 0.95);
          }

          // Phase 5 (0.63..1.00): Swollen Sacred Cross Explodes (십자가 폭발)!
          if (t >= 0.63) {
            const it = clamp01((t - 0.63) / 0.37);
            const boom = Math.sin(it * Math.PI);
            const fade = clamp01(1 - it);

            if (t < 0.72) {
              const flP = 1 - (t - 0.63) / 0.09;
              c.fillStyle = `rgba(254, 249, 195, ${(flP * 0.64).toFixed(3)})`;
              c.fillRect(0, 0, W, H);
            }

            // Blasting cross-shaped light detonation
            c.save();
            c.globalCompositeOperation = 'lighter';
            const crossFlashArm = 180 + easeOutExpo(it) * Math.max(W, H) * 0.75;
            const crossFlashThick = (58 + boom * 36) * fade;
            c.globalAlpha = fade * 0.85;
            c.fillStyle = '#38bdf8';
            c.fillRect(d.x - crossFlashArm, d.y - crossFlashThick * 0.5, crossFlashArm * 2, crossFlashThick);
            c.fillRect(d.x - crossFlashThick * 0.5, d.y - crossFlashArm, crossFlashThick, crossFlashArm * 2);

            c.globalAlpha = fade;
            c.fillStyle = '#ffffff';
            c.fillRect(d.x - crossFlashArm, d.y - crossFlashThick * 0.22, crossFlashArm * 2, crossFlashThick * 0.44);
            c.fillRect(d.x - crossFlashThick * 0.22, d.y - crossFlashArm, crossFlashThick * 0.44, crossFlashArm * 2);
            c.restore();

            drawLightPillar(c, d.x, d.y + 46, H * 0.94 * boom, 155 * fade, '#38bdf8', '#fde047', '#ffffff', fade * 0.92, t);
            drawAnimeBurst(c, d.x, d.y, 440 * boom, '#38bdf8', '#ffffff', 21, 24, fade);
            drawAnimeBurst(c, d.x, d.y, 310 * boom, '#fde047', '#ffffff', 13, 16, fade);
            drawShockArcs(c, d.x, d.y, 48 + it * 310, 28 + it * 165, 0, '#fde047', 14 * fade, fade, 8, 9);
            drawShockArcs(c, d.x, d.y, 32 + it * 235, 18 + it * 120, 0.35, '#38bdf8', 10 * fade, fade, 6, 4);
            drawGlintStar(c, d.x, d.y, 240 * boom, it * 2.4, '#fde047', '#ffffff', fade);
            emitSparkNeedles(it, '#fde047', '#38bdf8', 2.4);
          }
        } else if (n === '제비반환') {
          if (isGreninjaAerialAce && !isAshGreninja) {
            // Base Greninja 제비반환 (3200ms):
            // Teleport (white & black afterimages) -> 3x huge Water Wheel -> shake + downward cleave -> backstep & 0.5s wait
            // -> afterimage teleport -> shake + diagonal slash -> 0.3s wait -> right-to-left horizontal slash -> 0.3s wait
            // -> upward vertical slash -> shake + steam explosion -> return to slot
            applyMultiQuake(arenaEl, t, [
              [0.194, 0.258, 15],
              [0.488, 0.548, 14],
              [0.831, 0.94, 18],
            ]);
            c.fillStyle = `rgba(6, 20, 44, ${Math.sin(t * Math.PI) * 0.48})`;
            c.fillRect(0, 0, W, H);

            const dir = d.x >= a.x ? 1 : -1;
            const hoverX = d.x - dir * 24;
            const hoverY = Math.max(54, d.y - 54);
            const strikeX = d.x - dir * 28;
            const strikeY = d.y + 4;
            const backX = lerp(a.x, d.x, 0.24);
            const backY = lerp(a.y, d.y, 0.24);

            if (atkEl) {
              if (t < 0.056) {
                const p = t / 0.056;
                atkEl.style.opacity = p < 0.35 ? String(1 - p / 0.35) : '0.08';
                atkEl.style.transform = `translate(${((hoverX - a.x) * p).toFixed(1)}px, ${((hoverY - a.y) * p).toFixed(1)}px)`;
              } else if (t < 0.194) {
                const rotAngle = ((t - 0.056) / 0.138) * Math.PI * 3;
                atkEl.style.opacity = '0.22';
                atkEl.style.transform = `translate(${(hoverX - a.x + Math.cos(rotAngle) * 18).toFixed(1)}px, ${(hoverY - a.y + Math.sin(rotAngle) * 14).toFixed(1)}px)`;
              } else if (t < 0.25) {
                const dp = easeOutExpo((t - 0.194) / 0.056);
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${(lerp(hoverX, strikeX, dp) - a.x).toFixed(1)}px, ${(lerp(hoverY, strikeY, dp) - a.y).toFixed(1)}px)`;
              } else if (t < 0.281) {
                const bp = easeOutCubic((t - 0.25) / 0.031);
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${(lerp(strikeX, backX, bp) - a.x).toFixed(1)}px, ${(lerp(strikeY, backY, bp) - a.y).toFixed(1)}px)`;
              } else if (t < 0.438) {
                // 0.5s poised wait at back position
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${(backX - a.x).toFixed(1)}px, ${(backY - a.y).toFixed(1)}px)`;
              } else if (t < 0.488) {
                const tp = (t - 0.438) / 0.05;
                atkEl.style.opacity = tp < 0.4 ? String(1 - tp / 0.4) : String((tp - 0.4) / 0.6);
                atkEl.style.transform = `translate(${(lerp(backX, strikeX, tp) - a.x).toFixed(1)}px, ${(lerp(backY, strikeY, tp) - a.y).toFixed(1)}px)`;
              } else if (t < 0.895) {
                let jitterX = 0;
                let jitterY = 0;
                if (t >= 0.488 && t < 0.538) {
                  jitterX = dir * 18;
                  jitterY = -12;
                } else if (t >= 0.631 && t < 0.681) {
                  jitterX = -dir * 26;
                } else if (t >= 0.775 && t < 0.831) {
                  jitterY = -36;
                }
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${(strikeX - a.x + jitterX).toFixed(1)}px, ${(strikeY - a.y + jitterY).toFixed(1)}px)`;
              } else {
                const ret = easeOutCubic((t - 0.895) / 0.105);
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${((strikeX - a.x) * (1 - ret)).toFixed(1)}px, ${((strikeY - a.y) * (1 - ret)).toFixed(1)}px)`;
              }
            }

            // Teleport 1 white & black sprite afterimages (0 -> 0.12)
            if (t < 0.12) {
              const tp = clamp01(t / 0.056);
              const fade = t < 0.06 ? 1 : clamp01(1 - (t - 0.06) / 0.06);
              drawAfterimageTrail(c, a.x, a.y, hoverX, hoverY, tp, fade, 6, atkEl);
            }

            // 3x Larger Spinning Water Wheel (0.056 -> 0.198)
            if (t >= 0.056 && t < 0.205) {
              const wt = clamp01((t - 0.056) / 0.138);
              const wheelAlpha = wt < 0.12 ? wt / 0.12 : t >= 0.194 ? clamp01(1 - (t - 0.194) / 0.011) : 1;
              const wheelR = 148 + Math.sin(wt * Math.PI) * 20;
              drawTanjiroWaterWheel(c, d.x, d.y - 34, wheelR, t * 52, wheelAlpha);
              drawShockArcs(c, d.x, d.y - 34, wheelR * 1.06, wheelR * 0.78, t * 9, '#bae6fd', 6, wheelAlpha * 0.7, 6, 4);
            }

            // Top-to-bottom vertical cleave + trailing dissipation along blade (0.194 -> 0.34)
            {
              const tr = calcSlashTrail(t, 0.194, 0.246, 0.34);
              if (tr.active) {
                const st = clamp01((t - 0.194) / 0.065);
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 146, -Math.PI * 0.56, Math.PI * 1.12, 34, tr.head, '#0ea5e9', '#ffffff', 0.48, tr.tail);
                drawNeedleCut(c, d.x, d.y - 142, d.x, d.y + 114, tr.head, '#38bdf8', 26, '#ffffff', tr.tail);
                if (st < 1) {
                  drawShockArcs(c, d.x, d.y + 18, 26 + st * 155, 14 + st * 58, 0, '#bae6fd', 8 * (1 - st), 1 - st, 5, 3);
                }
                c.restore();
              }
            }

            // Teleport 2 white & black sprite afterimages after 0.5s wait (0.438 -> 0.515)
            if (t >= 0.438 && t < 0.515) {
              const tp = clamp01((t - 0.438) / 0.05);
              const fade = t < 0.48 ? 1 : clamp01(1 - (t - 0.48) / 0.035);
              drawAfterimageTrail(c, backX, backY, strikeX, strikeY, tp, fade, 6, atkEl);
            }

            // Diagonal slash + trailing dissipation along blade (0.488 -> 0.628)
            {
              const tr = calcSlashTrail(t, 0.488, 0.542, 0.628);
              if (tr.active) {
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 138, -0.78, 2.35, 30, tr.head, '#38bdf8', '#ffffff', 0.48, tr.tail);
                drawNeedleCut(c, d.x + 118, d.y - 88, d.x - 118, d.y + 88, tr.head, '#7dd3fc', 24, '#ffffff', tr.tail);
                c.restore();
              }
            }

            // Right-to-left horizontal slash after 0.3s wait + trailing dissipation (0.631 -> 0.77)
            {
              const tr = calcSlashTrail(t, 0.631, 0.684, 0.77);
              if (tr.active) {
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 142, 0.14, 2.55, 28, tr.head, '#0284c7', '#ffffff', 0.46, tr.tail);
                drawNeedleCut(c, d.x + 138, d.y + 4, d.x - 138, d.y - 4, tr.head, '#bae6fd', 24, '#ffffff', tr.tail);
                c.restore();
              }
            }

            // Bottom-to-top vertical slash after 0.3s wait + trailing dissipation (0.775 -> 0.905)
            {
              const tr = calcSlashTrail(t, 0.775, 0.83, 0.905);
              if (tr.active) {
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 148, Math.PI * 0.55, -Math.PI * 1.1, 32, tr.head, '#0ea5e9', '#ffffff', 0.48, tr.tail);
                drawNeedleCut(c, d.x, d.y + 118, d.x, d.y - 142, tr.head, '#38bdf8', 26, '#ffffff', tr.tail);
                c.restore();
              }
            }

            // Final steam explosion + shake (0.831 -> 0.995)
            if (t >= 0.831) {
              const et = clamp01((t - 0.831) / 0.16);
              const burstAlpha = et < 0.25 ? et / 0.25 : clamp01(1 - (et - 0.25) / 0.75);
              if (et < 0.45) {
                const bt = et / 0.45;
                drawAnimeBurst(c, d.x, d.y, 215 * Math.sin(bt * Math.PI), '#38bdf8', '#ffffff', 11, 18, 1 - bt * 0.45);
              }
              c.save();
              c.globalAlpha = burstAlpha * 0.88;
              c.strokeStyle = '#f8fafc';
              c.lineWidth = 6 * (1 - et * 0.6);
              c.beginPath();
              c.arc(d.x, d.y, 28 + easeOutExpo(et) * 142, 0, Math.PI * 2);
              c.stroke();
              c.restore();
              drawSteamClouds(c, d.x, d.y, et, 128, burstAlpha);
            }
          } else if (isGreninjaAerialAce && isAshGreninja) {
            // Ash-Greninja 제비반환 (2250ms):
            // Ultra-fast vertical slash -> diagonal-right slash -> right-to-left horizontal slash
            // -> leap high into air -> 4 Water Shurikens (random L/R/Center mix) -> X-slash dive -> 0.2s wait -> steam explosion -> return
            applyMultiQuake(arenaEl, t, [
              [0.036, 0.08, 11],
              [0.082, 0.126, 11],
              [0.128, 0.174, 12],
              [0.56, 0.695, 15],
              [0.782, 0.92, 18],
            ]);
            c.fillStyle = `rgba(14, 10, 28, ${Math.sin(t * Math.PI) * 0.52})`;
            c.fillRect(0, 0, W, H);

            const dir = d.x >= a.x ? 1 : -1;
            const strikeX = d.x - dir * 34;
            const strikeY = d.y + 4;
            const airX = lerp(a.x, d.x, 0.42);
            const airY = Math.max(36, d.y - 142);

            if (atkEl) {
              if (t < 0.036) {
                const dp = easeOutExpo(t / 0.036);
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${((strikeX - a.x) * dp).toFixed(1)}px, ${((strikeY - a.y) * dp).toFixed(1)}px)`;
              } else if (t < 0.082) {
                const sp1 = easeOutExpo((t - 0.036) / 0.046);
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${(strikeX - a.x).toFixed(1)}px, ${(strikeY - a.y - sp1 * 32).toFixed(1)}px)`;
              } else if (t < 0.128) {
                const sp2 = easeOutExpo((t - 0.082) / 0.046);
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${(strikeX - a.x + dir * sp2 * 26).toFixed(1)}px, ${(strikeY - a.y - 24 + sp2 * 18).toFixed(1)}px)`;
              } else if (t < 0.176) {
                const sp3 = easeOutExpo((t - 0.128) / 0.048);
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${(strikeX - a.x + dir * (26 - sp3 * 54)).toFixed(1)}px, ${(strikeY - a.y - 4).toFixed(1)}px)`;
              } else if (t < 0.228) {
                const lp = easeOutCubic((t - 0.176) / 0.052);
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${(lerp(strikeX - dir * 28, airX, lp) - a.x).toFixed(1)}px, ${(lerp(strikeY - 4, airY, lp) - a.y).toFixed(1)}px)`;
              } else if (t < 0.551) {
                // Suspended high in the air throwing 4 shurikens
                const bob = Math.sin((t - 0.228) * 32) * 5;
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${(airX - a.x).toFixed(1)}px, ${(airY - a.y + bob).toFixed(1)}px)`;
              } else if (t < 0.693) {
                const dp = easeOutExpo(clamp01((t - 0.551) / 0.075));
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${(lerp(airX, strikeX, dp) - a.x).toFixed(1)}px, ${(lerp(airY, strikeY, dp) - a.y).toFixed(1)}px)`;
              } else if (t < 0.898) {
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${(strikeX - a.x).toFixed(1)}px, ${(strikeY - a.y).toFixed(1)}px)`;
              } else {
                const ret = easeOutCubic((t - 0.898) / 0.102);
                atkEl.style.opacity = '1';
                atkEl.style.transform = `translate(${((strikeX - a.x) * (1 - ret)).toFixed(1)}px, ${((strikeY - a.y) * (1 - ret)).toFixed(1)}px)`;
              }
            }

            // Phase 1A: Ultra-fast Vertical Slash with trailing dissipation (0.036 -> 0.148)
            {
              const tr = calcSlashTrail(t, 0.036, 0.072, 0.148);
              if (tr.active) {
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 146, Math.PI * 0.54, -Math.PI * 1.1, 30, tr.head, '#ef4444', '#ffffff', 0.48, tr.tail);
                drawNeedleCut(c, d.x, d.y + 122, d.x, d.y - 144, tr.head, '#38bdf8', 26, '#ffffff', tr.tail);
                c.restore();
              }
            }

            // Phase 1B: Ultra-fast Diagonal-Right Slash with trailing dissipation (0.082 -> 0.198)
            {
              const tr = calcSlashTrail(t, 0.082, 0.118, 0.198);
              if (tr.active) {
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 142, -2.35, 2.28, 28, tr.head, '#38bdf8', '#ffffff', 0.48, tr.tail);
                drawNeedleCut(c, d.x - 118, d.y - 88, d.x + 122, d.y + 88, tr.head, '#ef4444', 24, '#ffffff', tr.tail);
                c.restore();
              }
            }

            // Phase 1C: Ultra-fast Right-to-Left Horizontal Slash with trailing dissipation (0.128 -> 0.252)
            {
              const tr = calcSlashTrail(t, 0.128, 0.165, 0.252);
              if (tr.active) {
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 146, 0.14, 2.55, 28, tr.head, '#0ea5e9', '#ffffff', 0.46, tr.tail);
                drawNeedleCut(c, d.x + 142, d.y + 4, d.x - 142, d.y - 4, tr.head, '#bae6fd', 26, '#ffffff', tr.tail);
                c.restore();
              }
            }

            // Phase 2: 4 Water Shurikens thrown from air toward random Left / Right / Center target points (0.228 -> 0.56)
            for (let i = 0; i < 4; i++) {
              const st0 = 0.228 + i * 0.075;
              const lt = (t - st0) / 0.112;
              if (lt <= 0 || lt >= 1.45) continue;
              const lane = ashShurikenLanes[i] ?? 0;
              const tx = d.x + lane * 48;
              const ty = d.y + (lane === -1 ? 10 : lane === 1 ? -10 : 0);
              if (lt < 0.72) {
                const fp = easeOutCubic(lt / 0.72);
                const sx = lerp(airX, tx, fp);
                const sy = lerp(airY, ty, fp);
                drawAnimeRibbon(c, airX, airY, sx, sy, 1, 14, 7, t * 28 + i, 18, '#ef4444', '#7dd3fc', 0.88);
                drawShurikenCrest(c, sx, sy, 34, lt * 34 + i * 1.2, 0.98);
              } else {
                const hitT = clamp01((lt - 0.72) / 0.73);
                drawAnimeBurst(c, tx, ty, 84 * (1 - hitT * 0.4), i % 2 === 0 ? '#38bdf8' : '#ef4444', '#ffffff', 7 + i, 12, 1 - hitT);
                drawShockArcs(c, tx, ty, 14 + hitT * 64, 10 + hitT * 42, hitT * 3, '#bae6fd', 5 * (1 - hitT), 1 - hitT, 4, i + 1);
              }
            }

            // Phase 3: X-slash dive + 0.2s linger + trailing dissipation along blades (0.551 -> 0.835)
            {
              const tr1 = calcSlashTrail(t, 0.551, 0.625, 0.835);
              if (tr1.active) {
                c.save();
                c.globalAlpha = tr1.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 144, -0.78, 2.38, 30, tr1.head, '#ef4444', '#ffffff', 0.48, tr1.tail);
                drawNeedleCut(c, d.x - 116, d.y - 84, d.x + 116, d.y + 84, tr1.head, '#38bdf8', 24, '#ffffff', tr1.tail);
                c.restore();
              }
              const tr2 = calcSlashTrail(t, 0.582, 0.655, 0.845);
              if (tr2.active) {
                c.save();
                c.globalAlpha = tr2.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 138, 2.36, 2.38, 28, tr2.head, '#0ea5e9', '#ffffff', 0.48, tr2.tail);
                drawNeedleCut(c, d.x + 116, d.y - 84, d.x - 116, d.y + 84, tr2.head, '#fca5a5', 22, '#ffffff', tr2.tail);
                c.restore();
              }
            }

            // Phase 4: Steam explosion after 0.2s wait (0.782 -> 0.995)
            if (t >= 0.782) {
              const et = clamp01((t - 0.782) / 0.21);
              const burstAlpha = et < 0.25 ? et / 0.25 : clamp01(1 - (et - 0.25) / 0.75);
              if (et < 0.45) {
                const bt = et / 0.45;
                drawAnimeBurst(c, d.x, d.y, 225 * Math.sin(bt * Math.PI), '#38bdf8', '#ffffff', 13, 18, 1 - bt * 0.45);
              }
              c.save();
              c.globalAlpha = burstAlpha * 0.9;
              c.strokeStyle = '#f8fafc';
              c.lineWidth = 6 * (1 - et * 0.6);
              c.beginPath();
              c.arc(d.x, d.y, 30 + easeOutExpo(et) * 145, 0, Math.PI * 2);
              c.stroke();
              c.restore();
              drawSteamClouds(c, d.x, d.y, et, 132, burstAlpha);
            }
          } else {
            applyContactDash(atkEl, a, d, t, {
              windupEnd: 0.12,
              impactT: 0.38,
              returnEnd: 0.78,
              arcLift: 34,
              slamScale: 1.12,
              tiltDeg: 14,
            });
            if (t >= 0.1 && t <= 0.46) {
              const p = easeOutExpo(clamp01((t - 0.1) / 0.28));
              const cx = lerp(a.x, d.x, p);
              const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 34;
              const wakeA = t > 0.38 ? clamp01(1 - (t - 0.38) / 0.08) : 1;
              drawMotionStreak(c, cx, cy, ang, 70, '#38bdf8', '#ffffff', 0.92 * wakeA);
            }
            const sp1 = easeOutExpo(clamp01((t - 0.16) / 0.34));
            drawAnimeSlashArc(c, d.x, d.y, 122, -0.65, 2.5, 26, sp1, '#38bdf8', '#ffffff', 0.48);
            drawNeedleCut(c, d.x - 110, d.y + 62, d.x + 110, d.y - 62, sp1, '#7dd3fc', 20, '#ffffff');
            if (t > 0.32) {
              const sp2 = easeOutExpo(clamp01((t - 0.32) / 0.34));
              drawAnimeSlashArc(c, d.x, d.y, 112, 2.45, 2.35, 22, sp2, '#fde047', '#ffffff', 0.48);
              drawNeedleCut(c, d.x - 96, d.y - 68, d.x + 96, d.y + 68, sp2, '#ffffff', 16, '#bae6fd');
            }
            drawGlintStar(c, d.x, d.y, 76 * Math.sin(t * Math.PI), t * 4, '#38bdf8', '#ffffff', 0.92);
          }
        } else if (n === '풀베기') {
          if (!isAshGreninja) {
            // Base Greninja 풀베기 (2300ms):
            // Kunai slash 1 (shake) -> 0.4s wait -> slash 2 (shake) -> 0.4s wait
            // -> gather water onto kunai -> water-charged slash (shake) -> steam explosion & vanish -> reappear back in own slot
            applyMultiQuake(arenaEl, t, [
              [0.078, 0.155, 13],
              [0.322, 0.4, 14],
              [0.722, 0.86, 17],
            ]);
            c.fillStyle = `rgba(6, 18, 38, ${Math.sin(t * Math.PI) * 0.46})`;
            c.fillRect(0, 0, W, H);

            const ux = Math.cos(ang);
            const uy = Math.sin(ang);
            const dashDx = (d.x - a.x) * 0.82;
            const dashDy = (d.y - a.y) * 0.82;
            let curTx = dashDx;
            let curTy = dashDy;
            let kunaiAng = ang - 0.25;
            let waterAura = 0;
            let spriteOp = 1;

            if (t < 0.078) {
              const dp = easeOutExpo(t / 0.078);
              curTx = dashDx * dp;
              curTy = dashDy * dp;
              kunaiAng = lerp(-0.6, 0.2, dp);
            } else if (t < 0.148) {
              const s1 = (t - 0.078) / 0.07;
              curTx = dashDx + ux * 12 * Math.sin(s1 * Math.PI);
              curTy = dashDy;
              kunaiAng = lerp(-0.85, 0.65, easeOutExpo(s1));
            } else if (t < 0.322) {
              // 0.4s poised wait
              curTx = dashDx - ux * 10;
              curTy = dashDy + 2;
              kunaiAng = ang - 0.32;
            } else if (t < 0.391) {
              const s2 = (t - 0.322) / 0.069;
              curTx = dashDx + ux * 12 * Math.sin(s2 * Math.PI);
              curTy = dashDy - 4;
              kunaiAng = lerp(0.85, -0.75, easeOutExpo(s2));
            } else if (t < 0.565) {
              // 0.4s poised wait
              curTx = dashDx - ux * 14;
              curTy = dashDy + 4;
              kunaiAng = ang - 0.28;
            } else if (t < 0.722) {
              // Gather water onto kunai
              const cp = (t - 0.565) / 0.157;
              curTx = dashDx - ux * 18;
              curTy = dashDy + 6;
              kunaiAng = ang - 0.24 + Math.sin(cp * 10) * 0.06;
              waterAura = cp;
            } else if (t < 0.8) {
              const s3 = (t - 0.722) / 0.078;
              curTx = dashDx + ux * 18 * Math.sin(s3 * Math.PI);
              curTy = dashDy;
              kunaiAng = lerp(-0.9, 0.9, easeOutExpo(s3));
              waterAura = 1 - s3 * 0.2;
            } else if (t < 0.93) {
              // Vanish inside steam explosion
              const vp = (t - 0.8) / 0.13;
              curTx = dashDx;
              curTy = dashDy;
              spriteOp = clamp01(1 - vp * 4.5);
              waterAura = 0;
            } else {
              // Reappear back at original position
              const rp = easeOutCubic((t - 0.93) / 0.07);
              curTx = 0;
              curTy = 0;
              spriteOp = rp;
              waterAura = 0;
            }

            if (atkEl) {
              atkEl.style.opacity = String(spriteOp);
              atkEl.style.transform = `translate(${curTx.toFixed(1)}px, ${curTy.toFixed(1)}px)`;
            }

            const kx = a.x + curTx + ux * 28;
            const ky = a.y + curTy + uy * 18 - 6;
            const kunaiAlpha = t < 0.03 ? t / 0.03 : t > 0.8 ? clamp01(1 - (t - 0.8) / 0.06) : 1;
            drawWhiteKunai(c, kx, ky, 46, kunaiAng, waterAura, kunaiAlpha);

            // Slash 1 + trailing dissipation along blade (0.078 -> 0.25)
            {
              const tr = calcSlashTrail(t, 0.078, 0.138, 0.25);
              if (tr.active) {
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 122, -0.22, 1.85, 24, tr.head, '#e2e8f0', '#ffffff', 0.45, tr.tail);
                drawNeedleCut(c, d.x - 110, d.y + 8, d.x + 110, d.y - 8, tr.head, '#ffffff', 18, '#cbd5e1', tr.tail);
                c.restore();
              }
            }

            // Slash 2 + trailing dissipation along blade (0.322 -> 0.5)
            {
              const tr = calcSlashTrail(t, 0.322, 0.382, 0.5);
              if (tr.active) {
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 126, 2.35, -2.1, 26, tr.head, '#f8fafc', '#ffffff', 0.46, tr.tail);
                drawNeedleCut(c, d.x + 104, d.y - 76, d.x - 104, d.y + 76, tr.head, '#e2e8f0', 20, '#ffffff', tr.tail);
                c.restore();
              }
            }

            // Gather water aura rings (0.565 -> 0.722)
            if (t >= 0.565 && t < 0.722) {
              const cp = (t - 0.565) / 0.157;
              for (let w = 0; w < 4; w++) {
                const wt = (cp * 2.2 + w / 4) % 1;
                const wr = 88 * (1 - easeOutCubic(wt)) + 12;
                c.save();
                c.globalCompositeOperation = 'lighter';
                c.globalAlpha = Math.sin(wt * Math.PI) * 0.92;
                c.strokeStyle = w % 2 === 0 ? '#38bdf8' : '#e0f2fe';
                c.lineWidth = 3.5;
                c.beginPath();
                c.arc(kx, ky, wr, 0, Math.PI * 2);
                c.stroke();
                c.restore();
              }
            }

            // Slash 3 charged water cleave + trailing dissipation (0.722 -> 0.905)
            {
              const tr = calcSlashTrail(t, 0.722, 0.79, 0.905);
              if (tr.active) {
                const st = clamp01((t - 0.722) / 0.085);
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 146, -0.78, 2.45, 32, tr.head, '#0ea5e9', '#ffffff', 0.48, tr.tail);
                drawNeedleCut(c, d.x - 118, d.y - 82, d.x + 118, d.y + 82, tr.head, '#38bdf8', 24, '#ffffff', tr.tail);
                if (st < 1) {
                  drawAnimeBurst(c, d.x, d.y, 165 * Math.sin(st * Math.PI), '#38bdf8', '#ffffff', 9, 16, 1 - st * 0.35);
                }
                c.restore();
              }
            }

            // Steam explosion & vanish puff (0.783 -> 0.98)
            if (t >= 0.783) {
              const et = clamp01((t - 0.783) / 0.2);
              const steamAlpha = et < 0.25 ? et / 0.25 : clamp01(1 - (et - 0.25) / 0.75);
              drawSteamClouds(c, d.x, d.y, et, 118, steamAlpha);
              if (t >= 0.92) {
                const puff = clamp01((t - 0.92) / 0.08);
                drawSteamClouds(c, a.x, a.y, puff, 42, Math.sin(puff * Math.PI) * 0.75);
              }
            }
          } else {
            // Ash-Greninja 풀베기 (1900ms):
            // Dash + kunai opening slash (shake) -> furious 10-slash flurry (continuous shake) -> steam explosion -> return to slot
            applyMultiQuake(arenaEl, t, [
              [0.084, 0.205, 15],
              [0.205, 0.7, 15],
              [0.7, 0.895, 18],
            ]);
            c.fillStyle = `rgba(12, 8, 28, ${Math.sin(t * Math.PI) * 0.52})`;
            c.fillRect(0, 0, W, H);

            const ux = Math.cos(ang);
            const uy = Math.sin(ang);
            const dashDx = (d.x - a.x) * 0.84;
            const dashDy = (d.y - a.y) * 0.84;
            let curTx = dashDx;
            let curTy = dashDy;
            let kunaiAng = ang - 0.25;
            let waterAura = 0.85;

            if (t < 0.084) {
              const dp = easeOutExpo(t / 0.084);
              curTx = dashDx * dp;
              curTy = dashDy * dp;
              kunaiAng = lerp(-0.7, 0.3, dp);
            } else if (t < 0.2) {
              const s1 = (t - 0.084) / 0.116;
              curTx = dashDx + ux * 16 * Math.sin(s1 * Math.PI);
              curTy = dashDy - 6;
              kunaiAng = lerp(-0.9, 0.85, easeOutExpo(s1));
              waterAura = 0.95;
            } else if (t < 0.695) {
              // 난도질 rapid blitz around target
              const ft = (t - 0.2) / 0.495;
              const step = Math.floor(ft * 10);
              curTx = dashDx + Math.cos(step * 2.4) * 38;
              curTy = dashDy + Math.sin(step * 3.1) * 24;
              kunaiAng = step * 1.35;
              waterAura = 1.0;
            } else if (t < 0.905) {
              const bp = easeOutCubic((t - 0.695) / 0.21);
              curTx = lerp(dashDx, dashDx * 0.56 - ux * 24, bp);
              curTy = lerp(dashDy, dashDy * 0.56 - 14, bp);
              kunaiAng = ang - 0.3;
              waterAura = 0.35 * (1 - bp);
            } else {
              const rp = easeOutCubic((t - 0.905) / 0.095);
              curTx = lerp(dashDx * 0.56 - ux * 24, 0, rp);
              curTy = lerp(dashDy * 0.56 - 14, 0, rp);
              kunaiAng = ang - 0.25;
              waterAura = 0;
            }

            if (atkEl) {
              atkEl.style.opacity = t >= 0.2 && t < 0.695 ? '0.68' : '1';
              atkEl.style.transform = `translate(${curTx.toFixed(1)}px, ${curTy.toFixed(1)}px)`;
            }

            const kx = a.x + curTx + ux * 26;
            const ky = a.y + curTy + uy * 16 - 6;
            const kunaiAlpha = t < 0.03 ? t / 0.03 : t > 0.905 ? clamp01(1 - (t - 0.905) / 0.08) : 1;
            drawWhiteKunai(c, kx, ky, 48, kunaiAng, waterAura, kunaiAlpha);

            // Opening heavy slash with trailing dissipation (0.084 -> 0.275)
            {
              const tr = calcSlashTrail(t, 0.084, 0.165, 0.275);
              if (tr.active) {
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x, d.y, 138, -0.35, 2.25, 30, tr.head, '#0ea5e9', '#ffffff', 0.48, tr.tail);
                drawNeedleCut(c, d.x - 118, d.y + 34, d.x + 118, d.y - 34, tr.head, '#38bdf8', 22, '#ffffff', tr.tail);
                c.restore();
              }
            }

            // 난도질: 10 crisscrossing high-speed slashes with trailing sword-aura dissipation (0.20 -> 0.78)
            if (t >= 0.2 && t < 0.79) {
              for (let k = 0; k < 10; k++) {
                const kt0 = 0.2 + k * 0.048;
                const tr = calcSlashTrail(t, kt0, kt0 + 0.045, kt0 + 0.165);
                if (!tr.active) continue;
                const ka = k * 0.98 - 0.6;
                const ox = Math.cos(k * 2.1) * 26;
                const oy = Math.sin(k * 2.7) * 18;
                const len = 104 + (k % 3) * 18;
                const col = k % 3 === 0 ? '#38bdf8' : k % 3 === 1 ? '#ef4444' : '#ffffff';
                c.save();
                c.globalAlpha = tr.alpha;
                drawAnimeSlashArc(c, d.x + ox, d.y + oy, 108 + (k % 2) * 22, ka, 2.1, 20, tr.head, col, '#ffffff', 0.42, tr.tail);
                drawNeedleCut(
                  c,
                  d.x + ox - Math.cos(ka) * len,
                  d.y + oy - Math.sin(ka) * len,
                  d.x + ox + Math.cos(ka) * len,
                  d.y + oy + Math.sin(ka) * len,
                  tr.head,
                  col,
                  16,
                  '#ffffff',
                  tr.tail
                );
                c.restore();
              }
              drawAnimeBurst(c, d.x, d.y, 128 + Math.sin(t * 48) * 24, '#38bdf8', '#ffffff', Math.floor(t * 36), 14, 0.78);
            }

            // Steam explosion (0.695 -> 0.98)
            if (t >= 0.695) {
              const et = clamp01((t - 0.695) / 0.28);
              const burstAlpha = et < 0.25 ? et / 0.25 : clamp01(1 - (et - 0.25) / 0.75);
              if (et < 0.45) {
                const bt = et / 0.45;
                drawAnimeBurst(c, d.x, d.y, 215 * Math.sin(bt * Math.PI), '#38bdf8', '#ffffff', 11, 18, 1 - bt * 0.45);
              }
              c.save();
              c.globalAlpha = burstAlpha * 0.88;
              c.strokeStyle = '#f8fafc';
              c.lineWidth = 6 * (1 - et * 0.6);
              c.beginPath();
              c.arc(d.x, d.y, 28 + easeOutExpo(et) * 140, 0, Math.PI * 2);
              c.stroke();
              c.restore();
              drawSteamClouds(c, d.x, d.y, et, 128, burstAlpha);
            }
          }
        } else if (n === '리프블레이드' || n === '에어슬래시' || n === '깜짝베기' || n === '탁쳐서떨구기' || n === '기습') {
          if (n !== '에어슬래시') {
            applyContactDash(atkEl, a, d, t, {
              windupEnd: n === '기습' ? 0.1 : 0.14,
              impactT: n === '기습' ? 0.34 : 0.38,
              returnEnd: 0.76,
              arcLift: 18,
              slamScale: 1.12,
              tiltDeg: 14,
            });
          }
          if (n === '깜짝베기' || n === '기습') {
            c.fillStyle = `rgba(12, 4, 24, ${Math.sin(t * Math.PI) * 0.5})`;
            c.fillRect(0, 0, W, H);
          }
          const sp = easeOutExpo(Math.min(1, t / 0.42));
          const cl = n === '리프블레이드' ? '#22c55e' : n === '에어슬래시' ? '#7dd3fc' : n === '탁쳐서떨구기' ? '#ef4444' : '#a855f7';
          drawAnimeSlashArc(c, d.x, d.y, 114, -0.45, 2.3, 26, sp, cl, '#ffffff', 0.44);
          if (t > 0.16) {
            drawAnimeSlashArc(c, d.x, d.y, 102, 2.35, 2.2, 22, easeOutExpo((t - 0.16) / 0.34), cl, '#ffffff', 0.44);
          }
          if (n === '기습' || n === '탁쳐서떨구기') {
            drawNeedleCut(c, d.x - 86, d.y + 42, d.x + 86, d.y - 42, sp, '#9333ea', 18, '#f0abfc');
          }
          if (n === '탁쳐서떨구기' && t > 0.4) {
            const kt = (t - 0.4) / 0.6;
            drawFacetedShard(c, d.x + kt * 85, d.y - 24 - kt * 75 + kt * kt * 60, 22, 10, kt * 16, '#f59e0b', '#fef08a', '#ffffff', 1 - kt);
          }
          if (n === '리프블레이드') {
            for (let k = 0; k < 6; k++) {
              const pa = (k / 6) * Math.PI * 2 + t * 4;
              drawOrganicBlade(c, d.x + Math.cos(pa) * t * 94, d.y + Math.sin(pa) * t * 74, 26, 9, pa, '#4ade80', '#ecfccb', 1 - t * 0.5);
            }
          }
        } else if (n === '아이언헤드' || n === '아이언테일' || n === '메가혼' || n === '사념의박치기' || n === '누르기') {
          const isSteel = n === '아이언헤드' || n === '아이언테일';
          const isBodySlam = n === '누르기';
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.16,
            impactT: 0.41,
            returnEnd: 0.8,
            arcLift: isBodySlam ? 58 : isSteel && n === '아이언테일' ? 22 : 14,
            slamScale: isBodySlam ? 1.15 : 1.13,
            tiltDeg: n === '아이언테일' ? -16 : isBodySlam ? 8 : 14,
          });
          const cl =
            n === '메가혼'
              ? '#84cc16'
              : n === '사념의박치기'
                ? '#ec4899'
                : isSteel
                  ? '#e2e8f0'
                  : '#f8fafc';

          // Windup gleaming aura directly on attacker before charging
          if (t < 0.22) {
            const wa = Math.sin((t / 0.22) * Math.PI);
            drawGlintStar(c, a.x, a.y - 12, 42 * wa, t * 8, cl, '#ffffff', wa);
          }

          // Contact rush motion streak (no beam tethered to attacker spawn!)
          if (t >= 0.14 && t <= 0.49) {
            const p = easeOutExpo(clamp01((t - 0.14) / 0.27));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * (isBodySlam ? 58 : 14);
            const wakeA = t > 0.4 ? clamp01(1 - (t - 0.4) / 0.09) : 1;
            drawMotionStreak(c, cx, cy, ang, 64, cl, '#ffffff', 0.92 * wakeA);
            if (n === '아이언헤드' || n === '사념의박치기') {
              drawShockArcs(c, cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14, 24, 52, ang, '#ffffff', 7 * wakeA, wakeA, 4, 2);
            } else if (n === '메가혼') {
              drawFacetedShard(c, cx + Math.cos(ang) * 20, cy + Math.sin(ang) * 20, 48, 16, ang, '#4d7c0f', '#84cc16', '#ffffff', wakeA);
            }
          }

          if (n === '아이언테일' && t >= 0.28) {
            drawAnimeSlashArc(c, d.x, d.y, 132, -0.3, 2.4, 30, easeOutExpo(Math.min(1, (t - 0.28) / 0.36)), '#94a3b8', '#ffffff', 0.5);
          }
          if (n === '메가혼' && t >= 0.3) {
            const it = (t - 0.3) / 0.7;
            drawNeedleCut(c, d.x - 84, d.y + 28, d.x + 74, d.y - 24, Math.min(1, it * 2.2), '#bef264', 24, '#ffffff');
          }
          if (t >= 0.34) {
            const it = (t - 0.34) / 0.66;
            drawShockArcs(
              c,
              d.x,
              isBodySlam ? d.y + 18 : d.y,
              24 + it * 155,
              isBodySlam ? 14 + it * 68 : 24 + it * 155,
              it * 3,
              cl,
              8 * (1 - it),
              1 - it,
              5,
              8
            );
            drawAnimeBurst(c, d.x, d.y, 165 * Math.sin(it * Math.PI), cl, '#ffffff', 47, 16);
          }
        } else if (n === '아쿠아브레이크') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.14,
            impactT: 0.38,
            returnEnd: 0.76,
            arcLift: 18,
            slamScale: 1.12,
            tiltDeg: 12,
          });
          if (t >= 0.12 && t <= 0.46) {
            const p = easeOutExpo(clamp01((t - 0.12) / 0.26));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 18;
            drawMotionStreak(c, cx, cy, ang, 60, '#0284c7', '#e0f2fe', t > 0.38 ? clamp01(1 - (t - 0.38) / 0.08) : 0.94);
          }
          drawAnimeSlashArc(c, d.x, d.y, 108, -0.45, 2.2, 24, easeOutExpo(clamp01((t - 0.22) / 0.35)), '#38bdf8', '#ffffff', 0.45);
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            for (let k = 0; k < 6; k++) {
              const ka = (k / 6) * Math.PI * 2;
              drawFacetedShard(c, d.x + Math.cos(ka) * (20 + it * 72), d.y + Math.sin(ka) * (18 + it * 56), 24, 8, ka + Math.PI * 0.5, '#0284c7', '#bae6fd', '#ffffff', 1 - it);
            }
          }
        } else {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.14,
            impactT: 0.38,
            returnEnd: 0.78,
            arcLift: 20,
            slamScale: 1.12,
            tiltDeg: 14,
          });
          if (n === '역린') {
            c.fillStyle = `rgba(42, 6, 18, ${Math.sin(t * Math.PI) * 0.54})`;
            c.fillRect(0, 0, W, H);
          }
          const sp = easeOutExpo(Math.min(1, t / 0.4));
          const cl = n === '역린' ? '#ef4444' : '#2dd4bf';
          for (let i = -1; i <= 1; i++) {
            drawAnimeSlashArc(c, d.x + i * 16, d.y - i * 14, 106, -0.35 + i * 0.14, 2.1, 22, sp, cl, n === '역린' ? '#f0abfc' : '#ffffff', 0.42);
          }
        }

        if (t > 0.34) {
          const it = (t - 0.34) / 0.66;
          drawAnimeBurst(c, d.x, d.y, 155 * Math.sin(it * Math.PI), n === '역린' ? '#c084fc' : tc, '#ffffff', 51, 14);
          emitSparkNeedles(it, '#ffffff', n === '아쿠아브레이크' ? '#38bdf8' : tc, 1.25);
        }
      }

      // ======================================================================
      // 12. PRIORITY SPEED MOVES (신속, 전광석화, 마하펀치, 불릿펀치, 얼음뭉치, 속이다)
      // ======================================================================
      else if (['신속', '전광석화', '마하펀치', '불릿펀치', '얼음뭉치', '속이다'].includes(n)) {
        if (n !== '얼음뭉치') {
          applyContactDash(atkEl, a, d, t, {
            windupEnd: 0.08,
            impactT: 0.34,
            returnEnd: 0.72,
            arcLift: 12,
            slamScale: 1.12,
            tiltDeg: 12,
          });
        }
        const cl =
          n === '마하펀치'
            ? '#fb923c'
            : n === '불릿펀치'
              ? '#38bdf8'
              : n === '신속'
                ? '#fde047'
                : n === '얼음뭉치'
                  ? '#7dd3fc'
                  : n === '속이다'
                    ? '#f8fafc'
                    : '#ffffff';

        c.save();
        c.globalCompositeOperation = 'lighter';
        if (n === '얼음뭉치') {
          for (let k = 0; k < 5; k++) {
            const it = clamp01((t - k * 0.06) / 0.44);
            if (it > 0 && it < 1) {
              const ix = lerp(a.x, d.x, easeOutExpo(it)) + (k - 2) * 10;
              const iy = lerp(a.y, d.y, easeOutExpo(it)) + ((k % 3) - 1) * 12;
              drawFacetedShard(c, ix, iy, 34, 9, ang + Math.PI * 0.5, '#0284c7', '#bae6fd', '#ffffff', 1);
            }
          }
        } else if (n === '속이다') {
          const p = easeOutExpo(clamp01(t / 0.36));
          drawAnimeSlashArc(c, d.x - 42 * (1 - p), d.y, 74, -Math.PI * 0.5, 1.8, 18, 1, '#fef08a', '#ffffff', 0.48);
          drawAnimeSlashArc(c, d.x + 42 * (1 - p), d.y, 74, Math.PI * 0.5, 1.8, 18, 1, '#fef08a', '#ffffff', 0.48);
        } else if (n === '불릿펀치') {
          for (let k = 0; k < 6; k++) {
            const bt = clamp01((t - k * 0.05) / 0.34);
            if (bt > 0 && bt < 1) {
              const bx = d.x + Math.cos(k * 2.1) * 38;
              const by = d.y + Math.sin(k * 2.5) * 28;
              drawAnimeFist(c, lerp(d.x - Math.cos(ang) * 36, bx, bt), lerp(d.y - Math.sin(ang) * 24, by, bt), 44, ang, '#475569', '#38bdf8', '#ffffff', Math.sin(bt * Math.PI));
              drawShockArcs(c, bx, by, 16 + bt * 52, 16 + bt * 52, ang, '#e0f2fe', 5 * (1 - bt), 1 - bt, 4, k + 1);
            }
          }
        } else {
          for (let i = 0; i < 16; i++) {
            const ly = (i * 23) % H;
            const lx = ((t * 1450 + i * 88) % (W + 220)) - 220;
            drawNeedleCut(c, lx, ly, lx + 195, ly, 1, cl, n === '신속' ? 5.5 : 3.5, '#ffffff');
          }
          if (t < 0.44) {
            const sp = easeOutExpo(clamp01((t - 0.08) / 0.26));
            const cx = lerp(a.x, d.x, sp);
            const cy = lerp(a.y, d.y, sp) - Math.sin(sp * Math.PI) * 12;
            const wakeA = t > 0.34 ? clamp01(1 - (t - 0.34) / 0.1) : 1;
            drawMotionStreak(c, cx, cy, ang, 72, cl, '#ffffff', 0.92 * wakeA);
            if (n === '마하펀치') {
              drawAnimeFist(c, cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14, 52, ang, '#ea580c', '#fb923c', '#ffffff', wakeA);
              drawShockArcs(c, cx, cy, 26, 62, ang, '#fef08a', 7 * wakeA, wakeA, 4, 2);
            }
          }
        }
        if (t >= 0.28) {
          const it = (t - 0.28) / 0.72;
          drawAnimeBurst(c, d.x, d.y, (n === '속이다' ? 200 : 175) * Math.sin(it * Math.PI), cl, '#ffffff', 53, 16);
          drawShockArcs(c, d.x, d.y, 24 + it * 125, 24 + it * 125, ang, cl, 6 * (1 - it), 1 - it, 4, 2);
          emitSparkNeedles(it, '#ffffff', cl, 1.3);
        }
        c.restore();
      }

      // ======================================================================
      // 13. SCREENS, WEATHER, HAZARDS, STATUS, HEAL & SETUP MOVES (MAIN-SERIES FX)
      // ======================================================================
      else if (mv.cat === '변화') {
        const alpha = Math.sin(t * Math.PI);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp01(alpha);

        if (mv.protect) {
          const isKing = mv.protect === 'KINGS_SHIELD';
          const isBunker = mv.protect === 'BANEFUL_BUNKER';
          const sc = isKing ? '#facc15' : isBunker ? '#c084fc' : '#34d399';
          const fill = isKing
            ? 'rgba(250, 204, 21, 0.25)'
            : isBunker
              ? 'rgba(168, 85, 247, 0.28)'
              : 'rgba(52, 211, 153, 0.26)';
          const sweep = easeOutCubic(Math.min(1, t * 1.45));
          drawHexShieldWall(c, a.x + 12, a.y - 6, 138, 118, sweep, sc, fill, alpha, isKing);
          drawShockArcs(c, a.x, a.y + 8, 72 * sweep, 34 * sweep, 0, '#ffffff', 5, alpha, 5, 3);
        } else if (mv.scr || mv.aurora) {
          // Gen 8 Hexagonal Prism Barrier Walls (Reflect, Light Screen, Aurora Veil)
          const sc = mv.aurora ? '#67e8f9' : mv.scr === 'LS' ? '#38bdf8' : '#f59e0b';
          const fill = mv.aurora ? 'rgba(103, 232, 249, 0.28)' : mv.scr === 'LS' ? 'rgba(56, 189, 248, 0.24)' : 'rgba(245, 158, 11, 0.24)';
          const sweep = easeOutCubic(Math.min(1, t * 1.4));
          drawHexShieldWall(c, a.x + 26, a.y - 6, 156, 118, sweep, sc, fill, alpha, Boolean(mv.aurora));
          drawShockArcs(c, a.x, a.y + 8, 68 * sweep, 28 * sweep, 0, '#ffffff', 5, alpha, 5, 3);
        } else if (mv.w) {
          c.restore();
          c.fillStyle = `rgba(10, 28, 58, ${alpha * 0.45})`;
          c.fillRect(0, 0, W, H);
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 20; i++) {
            const prog = (t * 1.5 + i * 0.06) % 1;
            const sx = W + 40 - prog * (W + 100);
            const sy = ((i * 37) % H) * 0.7 + prog * 145;
            drawFacetedShard(c, sx, sy, 20, 6, -2.1, '#0ea5e9', '#bae6fd', '#ffffff', alpha * 0.95);
          }
        } else if (n === '스텔스록') {
          for (let k = -2; k <= 2; k++) {
            const arc = easeOutCubic(clamp01((t - (k + 2) * 0.06) / 0.48));
            const rx = lerp(a.x, d.x + k * 28, arc);
            const ry = lerp(a.y, d.y + 14 + Math.abs(k) * 8, arc) - Math.sin(arc * Math.PI) * 85;
            drawFacetedShard(c, rx, ry, 28, 14, t * 6 + k * 0.7, '#78350f', '#d97706', '#fde68a', clamp01(1 - Math.max(0, t - 0.78) / 0.22));
          }
          if (t > 0.45) {
            drawShockArcs(c, d.x, d.y + 24, 34 + (t - 0.45) * 140, 14 + (t - 0.45) * 44, 0, '#fbbf24', 5, alpha, 5, 4);
          }
        } else if (n === '도발') {
          for (let k = -1; k <= 1; k += 2) {
            drawNeedleCut(c, d.x - 62, d.y - k * 42, d.x + 62, d.y + k * 42, Math.min(1, t * 1.8), '#ef4444', 10, '#fef08a');
          }
          drawShockArcs(c, d.x, d.y, 44 + t * 55, 44 + t * 55, t * 7, '#f43f5e', 5, alpha, 4, 2);
          drawAnimeBurst(c, d.x, d.y - 24, 92 * alpha, '#ef4444', '#fef08a', 7, 10);
        } else if (n === '흑안개') {
          for (let i = 0; i < 12; i++) {
            const mx = lerp(-60, W + 60, clamp01(t * 1.15 - i * 0.03));
            const my = H * 0.18 + ((i * 53) % (H * 0.65));
            drawAnimePlume(c, mx, my, 46, 'rgba(30, 41, 59, 0.75)', 'rgba(148, 163, 184, 0.65)', alpha, i + 1);
          }
        } else if (n === '칼춤') {
          for (let i = 0; i < 5; i++) {
            const sa = t * 12 + (i * Math.PI * 2) / 5;
            const sx = a.x + Math.cos(sa) * 62;
            const sy = a.y + 24 - t * 68 + Math.sin(sa) * 18;
            drawFacetedShard(c, sx, sy, 36, 9, Math.sin(sa) * 0.22, '#0284c7', '#e0f2fe', '#ffffff', alpha);
          }
          drawShockArcs(c, a.x, a.y + 16 - t * 48, 64, 22, 0, '#38bdf8', 6, alpha, 5, 1);
          if (t > 0.55) {
            drawAnimeBurst(c, a.x, a.y - 20, 120 * Math.sin(((t - 0.55) / 0.45) * Math.PI), '#38bdf8', '#ffffff', 9, 14);
          }
        } else if (n === '용의춤') {
          drawAnimeRibbon(c, a.x, a.y + 52, a.x, a.y - 108, 1, 54, 12, -t * 24, 18, '#0ea5e9', '#fde047', alpha);
          drawAnimeRibbon(c, a.x, a.y + 52, a.x, a.y - 108, 1, -54, 12, -t * 24 + 3.1, 16, '#6366f1', '#ffffff', alpha);
          drawShockArcs(c, a.x, a.y + 28, 32 + t * 88, 14 + t * 34, t * 4, '#38bdf8', 5, alpha, 5, 3);
        } else if (n === '명상') {
          for (let k = 0; k < 4; k++) {
            const rt = clamp01((t - k * 0.12) / 0.6);
            if (rt > 0 && rt < 1) {
              drawShockArcs(c, a.x, a.y, 98 * (1 - rt * 0.68), 54 * (1 - rt * 0.68), rt * 2, k % 2 ? '#f472b6' : '#a78bfa', 5, Math.sin(rt * Math.PI), 4, k);
            }
          }
          drawGlintStar(c, a.x, a.y - 26, 74 * alpha, t * 3, '#c084fc', '#ffffff', alpha);
        } else if (n === '반딧불') {
          drawCircularAura(c, a.x, a.y, 36 + t * 65, '#84cc16', '#fde047', '#ffffff', alpha * 0.85, 6, 6, t * 5);
          for (let k = 0; k < 10; k++) {
            const oa = (k / 10) * Math.PI * 2 + t * 5.2;
            const rr = 34 + Math.sin(t * 6 + k) * 20;
            const oy = a.y + 18 - t * 68 + Math.sin(oa) * 18;
            const ox = a.x + Math.cos(oa) * rr;
            drawSphereOrb(c, ox, oy, 7 + (k % 2) * 3, '#65a30d', k % 2 ? '#fde047' : '#bef264', '#ffffff', alpha);
          }
        } else if (n === '나쁜음모') {
          drawAnimeRibbon(c, a.x, a.y + 42, a.x, a.y - 94, 1, 48, 11, -t * 22, 16, '#7e22ce', '#f43f5e', alpha);
          const fl = Math.floor(t * 20);
          for (let k = 0; k < 4; k++) {
            const ka = (k / 4) * Math.PI * 2 + t * 8;
            drawAnimeBolt(c, a.x + Math.cos(ka) * 62, a.y - 24 + Math.sin(ka) * 34, a.x, a.y - 24, 18, 5, '#f0abfc', '#ef4444', 3, fl + k, 1);
          }
        } else if (n === '껍질깨기') {
          if (t < 0.48) {
            const p = t / 0.48;
            for (let k = 0; k < 6; k++) {
              const pa = (k / 6) * Math.PI * 2;
              drawFacetedShard(c, a.x + Math.cos(pa) * 36, a.y + Math.sin(pa) * 26, 36, 16, pa, '#78350f', '#fb923c', p > 0.5 ? '#ef4444' : '#fde68a', alpha);
            }
          } else {
            const it = (t - 0.48) / 0.52;
            for (let k = 0; k < 8; k++) {
              const pa = (k / 8) * Math.PI * 2 + 0.2;
              const sr = 26 + it * 115;
              drawFacetedShard(c, a.x + Math.cos(pa) * sr, a.y + Math.sin(pa) * sr * 0.72, 28, 12, pa + it * 8, '#78350f', '#ef4444', '#fef08a', 1 - it);
            }
            drawAnimeBurst(c, a.x, a.y, 165 * Math.sin(it * Math.PI), '#ef4444', '#fef08a', 13, 16);
          }
        } else if (n === '철벽') {
          drawHexShieldWall(c, a.x, a.y, 118, 108, Math.min(1, t * 1.45), '#e2e8f0', 'rgba(148, 163, 184, 0.34)', alpha, false);
          drawShockArcs(c, a.x, a.y, 62, 38, 0, '#e2e8f0', 5, alpha, 4, 2);
        } else if (n === '벌크업') {
          for (let k = -1; k <= 1; k++) {
            drawAnimeFlame(c, a.x + k * 28, a.y + 34, 52 * alpha, k * 0.2, t * 24 + k, '#dc2626', '#fb923c', '#fef08a', alpha);
          }
          drawShockArcs(c, a.x, a.y + 28, 28 + t * 92, 12 + t * 34, 0, '#f97316', 6, alpha, 5, 2);
        } else if (n === '기어체인지') {
          drawGearWheel(c, a.x - 32, a.y + 12, 30, 8, -t * 16, 'rgba(148,163,184,0.45)', '#cbd5e1', alpha);
          drawGearWheel(c, a.x + 32, a.y - 12, 32, 8, t * 16, 'rgba(250,204,21,0.45)', '#fde047', alpha);
          drawShockArcs(c, a.x, a.y, 44 + t * 65, 22 + t * 30, 0, '#38bdf8', 5, alpha, 4, 3);
        } else if (n === '록커트') {
          for (let i = 0; i < 10; i++) {
            const ly = a.y - 54 + i * 11;
            drawNeedleCut(c, a.x - 95, ly, a.x + 95, ly, Math.sin(t * Math.PI), '#fbbf24', 4, '#ffffff');
          }
          drawGlintStar(c, a.x, a.y - 18, 56 * alpha, t * 5, '#fde047', '#ffffff', alpha);
          drawFacetedShard(c, a.x, a.y, 44, 24, t * 8, '#b45309', '#f59e0b', '#fef08a', alpha);
        } else if (n === '저주') {
          const isGhost = atk.tp.includes('고스트');
          if (isGhost) {
            drawShockArcs(c, d.x, d.y, 78 * (1 - t * 0.35), 48 * (1 - t * 0.35), t * 6, '#9333ea', 7, alpha, 5, 4);
            drawNeedleCut(c, d.x, d.y - 95, d.x, d.y + 14, Math.min(1, t * 1.7), '#7e22ce', 12, '#f0abfc');
            drawAnimeFlame(c, d.x, d.y + 18, 42 * alpha, 0, t * 22, '#581c87', '#a855f7', '#f0abfc', alpha);
          } else {
            drawAnimeRibbon(c, a.x, a.y + 44, a.x, a.y - 84, 1, 44, 10, -t * 16, 15, '#7e22ce', '#f43f5e', alpha);
            drawShockArcs(c, a.x, a.y + 20, 62, 24, 0, '#a855f7', 5, alpha, 4, 2);
          }
        } else if (n === '그림자분신') {
          // Double Team: crisp black & white monochrome afterimages split left and right, then snap back to center
          const spreadCurve =
            t < 0.48
              ? easeOutCubic(t / 0.48)
              : t < 0.84
                ? 1 - easeInOutCubic((t - 0.48) / 0.36)
                : 0;
          const maxShift = 112 * spreadCurve;
          const imgEl = atkEl?.querySelector('img') ?? null;
          const canDrawSprite =
            Boolean(imgEl && imgEl.complete && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0);
          const sprW = imgEl ? Math.max(82, Math.min(136, imgEl.clientWidth || 108)) : 98;
          const sprH = imgEl ? Math.max(82, Math.min(136, imgEl.clientHeight || 108)) : 98;
          const isFlipped = imgEl ? imgEl.classList.contains('flip') : false;

          // Horizontal monochrome ninja speed-streaks across left/right split track
          c.save();
          for (let s = 0; s < 10; s++) {
            const sy = a.y - 42 + s * 9.5;
            const span = Math.max(24, maxShift + 38);
            const isWhite = s % 2 === 0;
            c.globalAlpha = Math.max(0.15, alpha * (0.35 + 0.5 * spreadCurve));
            c.strokeStyle = isWhite ? '#ffffff' : '#09090b';
            c.lineWidth = isWhite ? 2.4 : 3.2;
            c.beginPath();
            c.moveTo(a.x - span, sy);
            c.lineTo(a.x + span, sy);
            c.stroke();
          }
          c.restore();

          // Left & Right alternating Pure Black and Pure White afterimage echoes
          const slots = [-1, -0.66, -0.34, 0.34, 0.66, 1];
          slots.forEach((mult, idx) => {
            if (maxShift <= 4) return;
            const cx = a.x + mult * maxShift;
            const cy = a.y;
            const isWhiteEcho = (idx + Math.floor(t * 20)) % 2 === 0;
            const echoAlpha = clamp01(spreadCurve * 0.92 + 0.12) * alpha * (0.9 - Math.abs(mult) * 0.25);

            c.save();
            c.globalAlpha = echoAlpha;
            if (canDrawSprite && imgEl) {
              try {
                c.filter = isWhiteEcho
                  ? 'grayscale(1) contrast(3.2) brightness(4.5)'
                  : 'grayscale(1) contrast(3.5) brightness(0.08)';
                c.translate(cx, cy);
                if (isFlipped) c.scale(-1, 1);
                c.drawImage(imgEl, -sprW * 0.5, -sprH * 0.54, sprW, sprH);
                c.filter = 'none';
              } catch {
                c.filter = 'none';
                c.fillStyle = isWhiteEcho ? '#ffffff' : '#09090b';
                c.beginPath();
                c.ellipse(0, 0, 26, 34, 0, 0, Math.PI * 2);
                c.fill();
              }
            } else {
              c.translate(cx, cy);
              c.fillStyle = isWhiteEcho ? '#ffffff' : '#09090b';
              c.strokeStyle = isWhiteEcho ? '#09090b' : '#ffffff';
              c.lineWidth = 2.5;
              c.beginPath();
              c.ellipse(0, 4, 24, 30, 0, 0, Math.PI * 2);
              c.fill();
              c.stroke();
            }
            c.restore();
          });

          // Central merge convergence burst when afterimages snap back together (0.78 -> 1.00)
          if (t >= 0.78) {
            const mt = clamp01((t - 0.78) / 0.22);
            const burstA = Math.sin(mt * Math.PI);
            c.save();
            c.globalAlpha = burstA * 0.95;
            c.strokeStyle = '#09090b';
            c.lineWidth = 6 * (1 - mt * 0.45);
            c.beginPath();
            c.arc(a.x, a.y, 18 + mt * 78, 0, Math.PI * 2);
            c.stroke();

            c.globalCompositeOperation = 'lighter';
            c.strokeStyle = '#ffffff';
            c.lineWidth = 4;
            c.beginPath();
            c.arc(a.x, a.y, 12 + mt * 66, 0, Math.PI * 2);
            c.stroke();
            drawGlintStar(c, a.x, a.y - 6, 76 * burstA, t * 5, '#ffffff', '#e2e8f0', burstA);
            c.restore();
          }
        } else if (n === '날개쉬기') {
          drawAnimeRibbon(c, a.x, 12, a.x, a.y + 24, 1, 18, 6, t * 14, 34, '#38bdf8', '#ffffff', alpha * 0.85);
          for (let i = 0; i < 8; i++) {
            const oa = i * 0.85 + t * 4;
            drawOrganicBlade(c, a.x + Math.sin(oa) * 52, a.y - 44 + t * 76 + (i % 3) * 14, 24, 8, oa * 0.4, '#bae6fd', '#ffffff', alpha);
          }
          drawShockArcs(c, a.x, a.y + 20, 48, 18, 0, '#4ade80', 5, alpha, 4, 2);
        } else if (n === '맹독') {
          for (let i = 0; i < 8; i++) {
            const by = d.y + 42 - ((t * 112 + i * 16) % 92);
            const bx = d.x + Math.sin(i * 2.3 + t * 5) * 42;
            drawAnimePlume(c, bx, by, 16, '#7e22ce', '#e879f9', alpha, i + 1);
          }
          drawShockArcs(c, d.x, d.y + 24, 26 + t * 78, 12 + t * 32, 0, '#c084fc', 5, alpha, 4, 3);
        } else if (n === '금속음') {
          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.11) / 0.56);
            if (rt > 0 && rt < 1) {
              drawShockArcs(c, lerp(a.x, d.x, rt), lerp(a.y, d.y, rt), 16 + rt * 38, 32 + rt * 44, ang, '#cbd5e1', 5, 1 - rt, 3, k);
            }
          }
        } else if (n === 'HP회복') {
          // Gen 8 Recover: pearlescent mint-white cellular orbs converge into user + rising healing sparkles
          for (let k = 0; k < 8; k++) {
            const ka = (k / 8) * Math.PI * 2 + t * 5;
            const kr = 74 * (1 - easeOutCubic(t));
            drawSphereOrb(c, a.x + Math.cos(ka) * kr, a.y + Math.sin(ka) * kr * 0.72, 11, '#10b981', '#6ee7b7', '#ffffff', alpha);
          }
          drawGlintStar(c, a.x, a.y - 16, 78 * alpha, t * 2, '#4ade80', '#ffffff', alpha);
          drawShockArcs(c, a.x, a.y + 22, 24 + t * 88, 12 + t * 34, 0, '#86efac', 5, alpha, 5, 3);
        } else {
          drawAnimeRibbon(c, a.x, a.y + 44, a.x, a.y - 95, 1, 56, 10, -t * 20, 16, mv.hl ? '#4ade80' : tc, '#fde047', alpha);
          drawShockArcs(c, a.x, a.y + 20, 48, 22, 0, tc, 5, alpha, 4, 2);
        }
        c.restore();
      }

      // ======================================================================
      // 14. REMAINING ELEMENTAL IMPACT FALLBACK (NO BODY-ORB SHOOTING)
      // ======================================================================
      else {
        c.fillStyle = `rgba(8,10,24,${Math.sin(t * Math.PI) * 0.48})`;
        c.fillRect(0, 0, W, H);
        if (t < 0.42) {
          const cp = easeOutCubic(t / 0.42);
          drawMagicSeal(c, d.x, d.y + 18, 72 * cp, 0.45, t * 9, tc, '#ffffff', 5, Math.sin(cp * Math.PI));
          drawShockArcs(c, d.x, d.y, 95 * (1 - cp * 0.6), 95 * (1 - cp * 0.6), t * 12, tc, 5.5, cp, 4, 3);
        } else {
          const it = (t - 0.42) / 0.58;
          drawAnimeSlashArc(c, d.x, d.y, 118, -0.45, 2.2, 22 * (1 - it * 0.35), Math.min(1, it * 1.8), tc, '#ffffff', 0.46);
          drawShockArcs(c, d.x, d.y, 24 + it * 145, 24 + it * 145, it * 2, tc, 8 * (1 - it), 1 - it, 5, 9);
          drawGlintStar(c, d.x, d.y, 115 * Math.sin(it * Math.PI), it * 3, tc, '#ffffff', 1 - it * 0.25);
          drawAnimeBurst(c, d.x, d.y, 175 * (1 - it * 0.35), tc, '#ffffff', 59, 16, 1 - it);
          emitSparkNeedles(it, '#ffffff', tc, 1.3);
        }
      }

      // ======================================================================
      // 15. TERASTAL TYPE ELEMENTAL OVERLAY (when attacker is Terastallized)
      // ======================================================================
      if (atk.tera) {
        const teraType = atk.tt || atk.tp[0] || '노말';
        const theme = TERA_THEME[teraType] || TERA_THEME['노말'];
        const teraCenter = isSelfStatus ? a : d;
        const auraAlpha = Math.sin(t * Math.PI);

        // Prismatic Terastal diamond crown pulse around attacker
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp01(auraAlpha * 0.72);
        for (let i = 0; i < 4; i++) {
          const oa = (i / 4) * Math.PI * 2 + t * 5.2;
          drawFacetedShard(
            c,
            a.x + Math.cos(oa) * 44,
            a.y - 10 + Math.sin(oa) * 26,
            22,
            9,
            oa + Math.PI * 0.5,
            theme.secondary,
            theme.primary,
            '#ffffff',
            auraAlpha * 0.7
          );
        }

        // Streaking Terastal crystal shards flying toward target during cast
        if (!isSelfStatus && t > 0.06 && t < 0.58) {
          const tp = easeOutCubic(clamp01((t - 0.06) / 0.42));
          for (let k = 0; k < 5; k++) {
            const spread = (k - 2) * 18 * Math.sin(tp * Math.PI);
            const nx = -Math.sin(ang);
            const ny = Math.cos(ang);
            const sx = lerp(a.x, d.x, tp) + nx * spread;
            const sy = lerp(a.y, d.y, tp) + ny * spread;
            drawFacetedShard(
              c,
              sx,
              sy,
              24,
              9,
              ang + Math.PI * 0.5,
              theme.secondary,
              theme.primary,
              '#ffffff',
              (1 - Math.abs(tp - 0.5) * 1.4) * 0.85
            );
          }
        }
        c.restore();

        // Tera-type elemental overlay burst upon impact (or aura release on self-status)
        const teraStart = isSelfStatus ? 0.25 : 0.38;
        if (t >= teraStart) {
          const ttProg = clamp01((t - teraStart) / (1 - teraStart));
          const fade = Math.sin(ttProg * Math.PI);
          const cx = teraCenter.x;
          const cy = teraCenter.y;

          // Crystal jewel shockwave ring in Tera Type colors
          drawShockArcs(
            c,
            cx,
            cy,
            28 + ttProg * 140,
            22 + ttProg * 110,
            ttProg * 2.2,
            theme.primary,
            7 * (1 - ttProg),
            fade * 0.85,
            6,
            13
          );

          // Exploding faceted Terastal crystal shards
          for (let s = 0; s < 6; s++) {
            const sa = (s / 6) * Math.PI * 2 + 0.35;
            const sr = 24 + ttProg * 96;
            drawFacetedShard(
              c,
              cx + Math.cos(sa) * sr,
              cy + Math.sin(sa) * sr,
              22 * (1 - ttProg * 0.4),
              10,
              sa + Math.PI * 0.5,
              theme.secondary,
              theme.primary,
              '#ffffff',
              fade * 0.88
            );
          }

          // Specific elemental visual flourishes per Tera type
          if (teraType === '불꽃') {
            for (let f = 0; f < 5; f++) {
              const fa = (f / 5) * Math.PI * 2 + t * 4;
              drawAnimeFlame(
                c,
                cx + Math.cos(fa) * (24 + ttProg * 44),
                cy + Math.sin(fa) * (18 + ttProg * 32),
                24 * fade,
                fa * 0.15,
                t * 28 + f * 2,
                theme.secondary,
                theme.primary,
                '#fef08a',
                fade * 0.88
              );
            }
          } else if (teraType === '전기') {
            for (let b = 0; b < 4; b++) {
              const ba = (b / 4) * Math.PI * 2 + ttProg * 1.4;
              drawAnimeBolt(
                c,
                cx + Math.cos(ba) * 16,
                cy + Math.sin(ba) * 16,
                cx + Math.cos(ba) * (75 + ttProg * 65),
                cy + Math.sin(ba) * (75 + ttProg * 65),
                16,
                5,
                '#ffffff',
                theme.primary,
                3.2 * fade,
                Math.floor(t * 20) + b * 7,
                1
              );
            }
          } else if (teraType === '물') {
            drawAnimeSlashArc(c, cx, cy, 88 * (0.4 + ttProg * 0.8), -0.6 + ttProg, 2.3, 18 * fade, 0.9, theme.primary, '#ffffff', 0.45);
            drawAnimeSlashArc(c, cx, cy, 72 * (0.4 + ttProg * 0.8), 2.4 - ttProg, 2.1, 14 * fade, 0.9, theme.secondary, '#e0f2fe', 0.45);
          } else if (teraType === '풀' || teraType === '벌레') {
            for (let l = 0; l < 6; l++) {
              const la = (l / 6) * Math.PI * 2 + ttProg * 3.8;
              drawOrganicBlade(
                c,
                cx + Math.cos(la) * (20 + ttProg * 72),
                cy + Math.sin(la) * (20 + ttProg * 72),
                28,
                8.5,
                la + 0.6,
                theme.primary,
                '#ffffff',
                fade * 0.9
              );
            }
          } else if (teraType === '얼음') {
            for (let i = 0; i < 6; i++) {
              const ia = (i / 6) * Math.PI * 2;
              drawFacetedShard(
                c,
                cx + Math.cos(ia) * (16 + ttProg * 64),
                cy + Math.sin(ia) * (16 + ttProg * 64),
                32 * fade,
                11,
                ia + Math.PI * 0.5,
                theme.secondary,
                '#e0f2fe',
                '#ffffff',
                fade * 0.92
              );
            }
          } else if (teraType === '격투' || teraType === '강철' || teraType === '드래곤') {
            drawAnimeSlashArc(c, cx, cy, 94 * (0.5 + ttProg * 0.6), -0.75, 2.1, 20 * fade, Math.min(1, ttProg * 1.5), theme.primary, '#ffffff', 0.4);
            drawAnimeSlashArc(c, cx, cy, 94 * (0.5 + ttProg * 0.6), 0.75, 2.1, 20 * fade, Math.min(1, ttProg * 1.5), theme.secondary, '#ffffff', 0.4);
          } else if (teraType === '고스트' || teraType === '악' || teraType === '독') {
            for (let g = 0; g < 4; g++) {
              const ga = (g / 4) * Math.PI * 2 - t * 4;
              drawAnimeFlame(
                c,
                cx + Math.cos(ga) * (22 + ttProg * 48),
                cy + Math.sin(ga) * (18 + ttProg * 38),
                22 * fade,
                0,
                t * 24 + g * 1.7,
                theme.secondary,
                theme.primary,
                '#ffffff',
                fade * 0.85
              );
            }
          } else if (teraType === '비행') {
            drawShockArcs(c, cx, cy, 32 + ttProg * 115, 18 + ttProg * 58, -0.35 + ttProg * 2, theme.primary, 9 * fade, fade * 0.9, 4, 9);
          } else if (teraType === '땅' || teraType === '바위') {
            for (let k = -2; k <= 2; k++) {
              drawFacetedShard(
                c,
                cx + k * 24,
                cy + 36,
                48 * fade,
                14,
                k * 0.14,
                theme.secondary,
                theme.primary,
                '#ffffff',
                fade * 0.88
              );
            }
          } else {
            // 노말, 에스퍼, 페어리: radiant prismatic Tera burst
            drawAnimeBurst(c, cx, cy, 120 * fade, theme.primary, '#ffffff', 42, 12, fade * 0.78);
          }
        }
      }

      // ======================================================================
      // KYUREM FUSION ALL-MOVE ELEMENTAL BARRAGE (FLAMES/BOLTS + ICE CRYSTALS)
      // ======================================================================
      if (atk.kyuremForm === 'WHITE') {
        const kfAlpha = Math.sin(t * Math.PI) * 0.95;
        if (kfAlpha > 0.02) {
          // Roaring crimson/orange/gold flames enveloping attacker, path & defender
          for (let k = 0; k < 10; k++) {
            const fa = (k / 10) * Math.PI * 2 + t * 6.5;
            const ringR = 26 + ((k % 3) * 20) + Math.sin(t * 14 + k) * 10;
            drawAnimeFlame(
              c,
              d.x + Math.cos(fa) * ringR * 1.45,
              d.y + 24 + Math.sin(fa) * ringR * 0.78,
              32 + (k % 4) * 9,
              fa * 0.14,
              t * 32 + k * 1.9,
              '#dc2626',
              '#f97316',
              '#fef08a',
              kfAlpha
            );
          }
          for (let k = 0; k < 6; k++) {
            const pathF = clamp01(((t * 1.4 + k * 0.16) % 1));
            const px = lerp(a.x, d.x, pathF) + Math.sin(k * 2.4 + t * 18) * 34;
            const py = lerp(a.y, d.y, pathF) + Math.cos(k * 1.9 + t * 15) * 24;
            drawAnimeFlame(
              c,
              px,
              py,
              28 + (k % 3) * 8,
              ang + Math.PI * 0.5,
              t * 34 + k,
              '#b91c1c',
              '#fb923c',
              '#ffffff',
              kfAlpha * 0.92
            );
          }
          for (let k = 0; k < 4; k++) {
            const aa = (k / 4) * Math.PI * 2 - t * 7;
            drawAnimeFlame(
              c,
              a.x + Math.cos(aa) * 34,
              a.y + 22 + Math.sin(aa) * 18,
              26,
              aa * 0.12,
              t * 28 + k,
              '#dc2626',
              '#f97316',
              '#fef08a',
              kfAlpha * 0.85
            );
          }

          // Piercing frost shards & shimmering 6-point ice crystals amidst the flames
          for (let k = 0; k < 10; k++) {
            const ia = (k / 10) * Math.PI * 2 - t * 4.8 + 0.3;
            const ir = 32 + ((k % 3) * 26) + t * 42;
            drawFacetedShard(
              c,
              d.x + Math.cos(ia) * ir * 1.32,
              d.y + Math.sin(ia) * ir * 0.82,
              26 + (k % 3) * 8,
              9 + (k % 2) * 3,
              ia + Math.PI * 0.5,
              '#0284c7',
              '#7dd3fc',
              '#ffffff',
              kfAlpha * 0.94
            );
          }
          for (let k = 0; k < 6; k++) {
            const pathF = clamp01(((t * 1.55 + k * 0.17 + 0.08) % 1));
            const ix = lerp(a.x, d.x, pathF) + Math.cos(k * 2.1 - t * 14) * 30;
            const iy = lerp(a.y, d.y, pathF) + Math.sin(k * 2.6 + t * 12) * 22;
            drawFacetedShard(
              c,
              ix,
              iy,
              22 + (k % 3) * 6,
              8,
              ang + Math.PI * 0.5 + (k % 2 === 0 ? 0.25 : -0.25),
              '#0369a1',
              '#bae6fd',
              '#ffffff',
              kfAlpha * 0.9
            );
            drawIceCrystalStar(
              c,
              ix + Math.sin(k * 3) * 14,
              iy - Math.cos(k * 2) * 12,
              13 + (k % 3) * 4,
              t * 6 + k,
              '#38bdf8',
              '#ffffff',
              kfAlpha * 0.92
            );
          }
          for (let k = 0; k < 5; k++) {
            const sa = (k / 5) * Math.PI * 2 + t * 3.5;
            const sr = 42 + ((k % 2) * 34);
            drawIceCrystalStar(
              c,
              d.x + Math.cos(sa) * sr * 1.25,
              d.y + Math.sin(sa) * sr * 0.85,
              18 + (k % 3) * 5,
              -t * 7 + k * 1.2,
              '#7dd3fc',
              '#ffffff',
              kfAlpha
            );
          }
          for (let k = 0; k < 3; k++) {
            const aa = (k / 3) * Math.PI * 2 + t * 5;
            drawIceCrystalStar(
              c,
              a.x + Math.cos(aa) * 40,
              a.y + Math.sin(aa) * 24,
              14 + k * 2,
              t * 5 + k,
              '#38bdf8',
              '#e0f2fe',
              kfAlpha * 0.85
            );
          }
        }
      } else if (atk.kyuremForm === 'BLACK') {
        const kbAlpha = Math.sin(t * Math.PI) * 0.95;
        if (kbAlpha > 0.02) {
          const fl = Math.floor(t * 28);
          c.save();
          c.globalAlpha = kbAlpha;
          // Spiderweb of countless electric bolts around defender, sky & path
          for (let k = 0; k < 8; k++) {
            const ba = (k / 8) * Math.PI * 2 + t * 5.2;
            const rIn = 18;
            const rOut = 92 + (k % 3) * 36;
            drawAnimeBolt(
              c,
              d.x + Math.cos(ba) * rIn,
              d.y + Math.sin(ba) * rIn,
              d.x + Math.cos(ba + 0.35) * rOut,
              d.y + Math.sin(ba + 0.35) * rOut * 0.85,
              22,
              5,
              '#ffffff',
              k % 2 === 0 ? '#38bdf8' : '#facc15',
              3.4,
              fl + k * 4.3,
              1
            );
          }
          for (let k = 0; k < 4; k++) {
            const sx = d.x + (k - 1.5) * 62;
            drawAnimeBolt(
              c,
              sx,
              6,
              d.x + (k - 1.5) * 28,
              d.y + 18,
              32,
              7,
              '#ffffff',
              k % 2 === 0 ? '#6366f1' : '#38bdf8',
              3.8,
              fl * 2 + k * 7,
              2
            );
          }
          // Crackling bolts arcing from attacker toward defender
          drawAnimeBolt(
            c,
            a.x,
            a.y - 16,
            d.x,
            d.y,
            48,
            9,
            '#ffffff',
            '#facc15',
            4.2,
            fl * 3,
            2
          );
          drawAnimeBolt(
            c,
            a.x,
            a.y + 12,
            d.x,
            d.y,
            44,
            9,
            '#e0f2fe',
            '#38bdf8',
            3.6,
            fl * 3 + 9,
            2
          );
          drawShockArcs(c, d.x, d.y, 38 + (t * 145), 26 + (t * 95), t * 4, '#7dd3fc', 6 * kbAlpha, kbAlpha * 0.8, 5, fl);
          c.restore();

          // Electrified ice crystal shards & frost stars bursting alongside thunderbolts
          for (let k = 0; k < 10; k++) {
            const ia = (k / 10) * Math.PI * 2 + t * 5.2 + 0.2;
            const ir = 34 + ((k % 3) * 25) + t * 40;
            drawFacetedShard(
              c,
              d.x + Math.cos(ia) * ir * 1.32,
              d.y + Math.sin(ia) * ir * 0.84,
              27 + (k % 3) * 8,
              9 + (k % 2) * 3,
              ia + Math.PI * 0.5,
              '#1e3a8a',
              '#38bdf8',
              '#e0f2fe',
              kbAlpha * 0.94
            );
          }
          for (let k = 0; k < 6; k++) {
            const pathF = clamp01(((t * 1.55 + k * 0.17 + 0.08) % 1));
            const ix = lerp(a.x, d.x, pathF) + Math.sin(k * 2.3 + t * 16) * 30;
            const iy = lerp(a.y, d.y, pathF) + Math.cos(k * 2.1 - t * 14) * 22;
            drawFacetedShard(
              c,
              ix,
              iy,
              22 + (k % 3) * 6,
              8,
              ang + Math.PI * 0.5 + (k % 2 === 0 ? -0.22 : 0.22),
              '#0284c7',
              '#7dd3fc',
              '#ffffff',
              kbAlpha * 0.9
            );
            drawIceCrystalStar(
              c,
              ix - Math.cos(k * 2) * 14,
              iy + Math.sin(k * 3) * 12,
              13 + (k % 3) * 4,
              -t * 6.5 + k,
              '#7dd3fc',
              '#ffffff',
              kbAlpha * 0.92
            );
          }
          for (let k = 0; k < 5; k++) {
            const sa = (k / 5) * Math.PI * 2 - t * 3.8;
            const sr = 44 + ((k % 2) * 34);
            drawIceCrystalStar(
              c,
              d.x + Math.cos(sa) * sr * 1.25,
              d.y + Math.sin(sa) * sr * 0.85,
              18 + (k % 3) * 5,
              t * 7 + k * 1.1,
              '#38bdf8',
              '#ffffff',
              kbAlpha
            );
          }
          for (let k = 0; k < 3; k++) {
            const aa = (k / 3) * Math.PI * 2 - t * 5.2;
            drawIceCrystalStar(
              c,
              a.x + Math.cos(aa) * 40,
              a.y + Math.sin(aa) * 24,
              14 + k * 2,
              -t * 5 + k,
              '#7dd3fc',
              '#e0f2fe',
              kbAlpha * 0.85
            );
          }
        }
      }

      // ======================================================================
      // MEGA GARDEVOIR ALL-MOVE FAIRY PRISM OVERLAY
      // ======================================================================
      if (atk.mGard || atk.id === 10051) {
        const mgA = Math.sin(t * Math.PI) * 0.92;
        if (mgA > 0.02) {
          // Fairy-Prism Crescent & Starlight Blossom aura
          for (let k = 0; k < 8; k++) {
            const fa = (k / 8) * Math.PI * 2 + t * 4.5;
            const fr = 28 + (k % 2) * 28 + t * 24;
            const px = d.x + Math.cos(fa) * fr * 1.25;
            const py = d.y + Math.sin(fa) * fr * 0.85;
            drawIceCrystalStar(
              c,
              px,
              py,
              12 + (k % 3) * 3,
              t * 6 + k,
              k % 2 === 0 ? '#f472b6' : '#34d399',
              '#ffffff',
              mgA * 0.88
            );
          }
          if (t >= 0.44 && t <= 0.92) {
            const rt = clamp01((t - 0.44) / 0.48);
            const rFade = Math.sin(rt * Math.PI);
            drawShockArcs(c, d.x, d.y, 20 + rt * 108, 14 + rt * 66, rt * 3, '#f9a8d4', 6 * rFade, rFade, 4, 5);
            drawAnimeBurst(c, d.x, d.y, 125 * rFade, '#f472b6', '#ffffff', 33, 14, rFade * 0.82);
          }
        }
      }

      if (isBerserk) {
        const bAlpha = Math.sin(t * Math.PI) * 0.72;
        if (bAlpha > 0.02) {
          c.save();
          c.globalAlpha = bAlpha;
          for (let k = 0; k < 6; k++) {
            const ba = (k / 6) * Math.PI * 2 + t * 5.2;
            drawAnimeRibbon(
              c,
              d.x + Math.cos(ba) * 66,
              d.y + Math.sin(ba) * 44,
              d.x - Math.cos(ba) * 48,
              d.y - Math.sin(ba) * 32,
              1,
              22,
              9,
              t * 18 + k,
              14,
              k % 2 === 0 ? '#09090b' : '#991b1b',
              '#dc2626',
              bAlpha
            );
          }
          drawShockArcs(c, a.x, a.y, 44 + t * 40, 26 + t * 24, t * 4, '#991b1b', 5, bAlpha, 5, 2);
          c.restore();
        }
      }

      if (isBerserkPerfect) {
        const pAlpha = Math.sin(t * Math.PI) * 0.94;
        if (pAlpha > 0.02 && n !== '코어퍼니셔') {
          drawDarkCrimsonSmallOrbs(c, a, d, t, pAlpha);
        }
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        cv.style.filter = '';
        arenaEl.style.transform = '';
        arenaEl.classList.remove('sig-move-hud-hide');
        arenaEl.classList.remove('sacred-fire-focus');
        arenaEl.classList.remove('sacred-fire-cast');
        arenaEl.classList.remove('aeroblast-focus');
        arenaEl.classList.remove('psystrike-focus');
        arenaEl.classList.remove('psystrike-mmy');
        arenaEl.classList.remove('spacial-rend-focus');
        arenaEl.classList.remove('roar-of-time-focus');
        if (dragonGalaxyBg) {
          dragonGalaxyBg.style.opacity = '';
        }
        if (sacredSkyBg) {
          sacredSkyBg.style.opacity = '';
        }
        if (stormSeaBg) {
          stormSeaBg.style.opacity = '';
        }
        if (psystrikeVoidBg) {
          psystrikeVoidBg.style.opacity = '';
        }
        if (spacialPurpleBg) {
          spacialPurpleBg.style.opacity = '';
        }
        if (roarBlueBg) {
          roarBlueBg.style.opacity = '';
        }
        if (dynamaxPurpleBg) {
          dynamaxPurpleBg.style.opacity = '';
        }
        if (atkEl) {
          atkEl.style.opacity = '';
          atkEl.style.transform = '';
        }
        if (defEl) {
          defEl.style.transition = '';
          defEl.style.zIndex = '';
          defEl.style.transform = '';
          defEl.style.filter = '';
        }
        outC.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}

function drawPolygon(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  rot = 0
): void {
  c.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
}

function drawCalamityParticles(
  c: CanvasRenderingContext2D,
  W: number,
  H: number,
  ax: number,
  ay: number,
  dx: number,
  dy: number,
  t: number,
  alpha: number
): void {
  if (alpha <= 0.02) return;
  c.save();
  // Dark crimson & pitch-black calamity disaster shards + rising abyssal embers
  for (let i = 0; i < 24; i++) {
    const seedX = hash(i * 11.7);
    const seedY = hash(i * 23.3);
    const phase = (seedY + t * (0.85 + (i % 4) * 0.22)) % 1;
    const sway = Math.sin(t * 7 + i * 1.9) * 16;
    const px = ((seedX * W + sway + W) % W);
    const py = H * (1 - phase);
    const size = 4 + (i % 4) * 2.4;
    const rot = t * (i % 2 === 0 ? 4.2 : -4.2) + i;

    c.save();
    c.translate(px, py);
    c.rotate(rot);
    c.globalAlpha = clamp01(alpha * (0.68 + 0.32 * Math.sin(phase * Math.PI)));
    if (i % 3 === 0) {
      c.fillStyle = '#09090b';
      c.strokeStyle = '#e11d48';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(0, -size * 1.35);
      c.lineTo(size * 0.72, 0);
      c.lineTo(0, size * 1.35);
      c.lineTo(-size * 0.72, 0);
      c.closePath();
      c.fill();
      c.stroke();
    } else {
      c.fillStyle = i % 3 === 1 ? '#dc2626' : '#7e22ce';
      c.beginPath();
      c.moveTo(0, -size);
      c.lineTo(size * 0.6, 0);
      c.lineTo(0, size);
      c.lineTo(-size * 0.6, 0);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  // Orbiting calamity disaster wisps around both origin & target
  c.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 10; k++) {
    const centerX = k < 5 ? ax : dx;
    const centerY = k < 5 ? ay : dy;
    const ang = (k / 5) * Math.PI * 2 + t * (k < 5 ? 4.5 : -4.8);
    const rad = 46 + (k % 3) * 26;
    const wx = centerX + Math.cos(ang) * rad;
    const wy = centerY + Math.sin(ang) * rad * 0.64;
    c.globalAlpha = clamp01(alpha * 0.75);
    c.fillStyle = k % 2 === 0 ? '#e11d48' : '#a855f7';
    c.beginPath();
    c.arc(wx, wy, 3.6 + (k % 2) * 1.8, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawDynamaxParticles(
  c: CanvasRenderingContext2D,
  W: number,
  H: number,
  originX: number,
  originY: number,
  t: number,
  alpha: number
): void {
  if (alpha <= 0.02) return;
  c.save();
  c.globalCompositeOperation = 'lighter';

  // Characteristic crimson-pink Dynamax storm energy motes swirling overhead & across battlefield
  for (let i = 0; i < 20; i++) {
    const s1 = hash(i * 17.3);
    const s2 = hash(i * 29.1);
    const orbitAng = s1 * Math.PI * 2 + t * (2.6 + (i % 4) * 0.75);
    const driftX = ((s1 * W + Math.cos(orbitAng) * 42 + W) % W);
    const driftY = ((s2 * H * 0.85 - t * (58 + (i % 3) * 26)) % (H * 0.9) + H * 0.9) % (H * 0.9);
    const r = 3.5 + (i % 4) * 2.1;

    c.globalAlpha = clamp01(alpha * 0.84);
    c.fillStyle = i % 3 === 0 ? '#f43f5e' : i % 3 === 1 ? '#ec4899' : '#fda4af';
    c.beginPath();
    c.arc(driftX, driftY, r, 0, Math.PI * 2);
    c.fill();

    // Inner bright pink-white Dynamax sparkle
    c.globalAlpha = clamp01(alpha * 0.92);
    c.fillStyle = '#fff1f2';
    c.beginPath();
    c.arc(driftX, driftY, r * 0.42, 0, Math.PI * 2);
    c.fill();
  }

  // Twin orbiting Dynamax storm bands near Eternamax Eternatus
  for (let j = 0; j < 8; j++) {
    const ja = (j / 8) * Math.PI * 2 + t * 5.2;
    const rx = 68 + (j % 2) * 32;
    const ry = 22 + (j % 2) * 10;
    const px = originX + Math.cos(ja) * rx;
    const py = originY - 34 + Math.sin(ja) * ry;
    c.globalAlpha = clamp01(alpha * 0.82);
    c.fillStyle = j % 2 === 0 ? '#f43f5e' : '#f472b6';
    c.beginPath();
    c.ellipse(px, py, 10, 4.5, ja * 0.2, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawFeather(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  fillMain: string,
  fillTip: string,
  quillCol: string,
  alpha: number
): void {
  if (alpha <= 0.01 || len <= 1) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha = clamp01(alpha);

  const grad = c.createLinearGradient(-len * 0.55, 0, len * 0.55, 0);
  grad.addColorStop(0, fillMain);
  grad.addColorStop(0.72, fillMain);
  grad.addColorStop(1, fillTip);
  c.fillStyle = grad;

  c.beginPath();
  c.moveTo(-len * 0.54, 0);
  c.quadraticCurveTo(-len * 0.16, -wid * 0.95, len * 0.14, -wid * 0.62);
  c.lineTo(len * 0.06, -wid * 0.28);
  c.lineTo(len * 0.24, -wid * 0.52);
  c.quadraticCurveTo(len * 0.45, -wid * 0.34, len * 0.56, 0);
  c.quadraticCurveTo(len * 0.44, wid * 0.36, len * 0.22, wid * 0.5);
  c.lineTo(len * 0.1, wid * 0.24);
  c.lineTo(len * 0.04, wid * 0.64);
  c.quadraticCurveTo(-len * 0.2, wid * 0.92, -len * 0.54, 0);
  c.closePath();
  c.fill();

  c.strokeStyle = quillCol;
  c.lineWidth = Math.max(1.1, wid * 0.14);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-len * 0.66, 0.4);
  c.quadraticCurveTo(0, -wid * 0.08, len * 0.48, 0);
  c.stroke();

  c.restore();
}

function drawShurikenCrest(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rot: number,
  alpha: number
): void {
  if (radius <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);

  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i * Math.PI) / 2);
    // Crimson outer ninja blade rim
    c.fillStyle = '#ef4444';
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(radius * 0.36, -radius * 0.24, radius, -radius * 0.08);
    c.quadraticCurveTo(radius * 0.56, radius * 0.24, 0, radius * 0.14);
    c.closePath();
    c.fill();

    // Inner glowing aqua water blade
    c.fillStyle = '#7dd3fc';
    c.beginPath();
    c.moveTo(radius * 0.12, 0);
    c.quadraticCurveTo(radius * 0.4, -radius * 0.14, radius * 0.86, -radius * 0.05);
    c.quadraticCurveTo(radius * 0.48, radius * 0.14, radius * 0.12, radius * 0.07);
    c.closePath();
    c.fill();

    // White razor highlight
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(radius * 0.2, -radius * 0.01);
    c.quadraticCurveTo(radius * 0.48, -radius * 0.08, radius * 0.78, -radius * 0.04);
    c.quadraticCurveTo(radius * 0.46, 0.02, radius * 0.2, 0.02);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Luminous core ring
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#ef4444';
  c.lineWidth = Math.max(2, radius * 0.05);
  c.stroke();
  c.restore();
}

function drawPrimalOrb(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  isKyogre: boolean,
  pulse: number,
  alpha: number
): void {
  if (radius <= 2 || alpha <= 0.01) return;
  const colOuter = isKyogre ? '#1d4ed8' : '#b91c1c';
  const colMid = isKyogre ? '#38bdf8' : '#f97316';
  const colCore = isKyogre ? '#e0f2fe' : '#fef08a';

  const baseA = clamp01(alpha);
  c.save();
  c.translate(cx, cy);

  // Outer radiant halo (additive layers, zero shadowBlur/gradient)
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = baseA * 0.24;
  c.fillStyle = colMid;
  c.beginPath();
  c.arc(0, 0, radius * 2.0, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA * 0.42;
  c.fillStyle = colCore;
  c.beginPath();
  c.arc(0, 0, radius * 1.4, 0, Math.PI * 2);
  c.fill();

  // Translucent orb sphere
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = baseA;
  c.fillStyle = colOuter;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = colMid;
  c.beginPath();
  c.arc(-radius * 0.1, -radius * 0.1, radius * 0.78, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(-radius * 0.24, -radius * 0.24, radius * 0.36, 0, Math.PI * 2);
  c.fill();

  // Glowing Alpha / Omega watermark etched inside the Orb
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = colCore;
  c.font = `900 ${Math.round(radius * 1.1)}px "Times New Roman", Georgia, serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.globalAlpha = clamp01(alpha * (0.7 + 0.3 * Math.sin(pulse * 12)));
  c.fillText(isKyogre ? 'α' : 'Ω', 0, radius * 0.04);
  c.restore();
}

function drawHeroSword(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  width: number,
  angle: number,
  colBlade: string,
  colEdge: string,
  colGold: string,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha = clamp01(alpha);

  const halfW = width * 0.5;
  const tipY = -len * 0.56;
  const guardY = len * 0.22;
  const pommelY = len * 0.44;

  // Main metallic-cyan sword blade (tapered double-edged greatsword)
  const bladeGrad = c.createLinearGradient(-halfW, 0, halfW, 0);
  bladeGrad.addColorStop(0, colBlade);
  bladeGrad.addColorStop(0.5, '#ffffff');
  bladeGrad.addColorStop(1, colEdge);

  c.fillStyle = bladeGrad;
  c.beginPath();
  c.moveTo(0, tipY);
  c.lineTo(halfW, tipY + len * 0.14);
  c.lineTo(halfW * 0.85, guardY);
  c.lineTo(-halfW * 0.85, guardY);
  c.lineTo(-halfW, tipY + len * 0.14);
  c.closePath();
  c.fill();

  // Sharp central fuller ridge
  c.strokeStyle = '#ffffff';
  c.lineWidth = Math.max(1.5, width * 0.14);
  c.beginPath();
  c.moveTo(0, tipY + len * 0.06);
  c.lineTo(0, guardY - 4);
  c.stroke();

  // Golden winged royal crossguard
  c.fillStyle = colGold;
  c.beginPath();
  c.moveTo(-halfW * 2.2, guardY - width * 0.35);
  c.lineTo(-halfW * 0.6, guardY + width * 0.12);
  c.lineTo(halfW * 0.6, guardY + width * 0.12);
  c.lineTo(halfW * 2.2, guardY - width * 0.35);
  c.lineTo(halfW * 1.45, guardY + width * 0.48);
  c.lineTo(-halfW * 1.45, guardY + width * 0.48);
  c.closePath();
  c.fill();

  // Hilt grip
  c.fillStyle = '#1e3a8a';
  c.fillRect(-halfW * 0.34, guardY + width * 0.44, halfW * 0.68, pommelY - (guardY + width * 0.44));

  // Royal pommel jewel
  c.fillStyle = colGold;
  c.beginPath();
  c.arc(0, pommelY, halfW * 0.56, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#38bdf8';
  c.beginPath();
  c.arc(0, pommelY, halfW * 0.28, 0, Math.PI * 2);
  c.fill();

  c.restore();
}

function drawHeroShield(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  pulse: number,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  c.save();
  c.translate(cx, cy);
  c.globalAlpha = clamp01(alpha);

  const shieldPath = (scale: number) => {
    c.beginPath();
    c.moveTo(0, -r * 1.05 * scale);
    c.lineTo(r * 0.88 * scale, -r * 0.72 * scale);
    c.lineTo(r * 0.96 * scale, -r * 0.05 * scale);
    c.lineTo(r * 0.56 * scale, r * 0.68 * scale);
    c.lineTo(0, r * 1.12 * scale);
    c.lineTo(-r * 0.56 * scale, r * 0.68 * scale);
    c.lineTo(-r * 0.96 * scale, -r * 0.05 * scale);
    c.lineTo(-r * 0.88 * scale, -r * 0.72 * scale);
    c.closePath();
  };

  // Translucent armored crimson face
  shieldPath(1);
  c.fillStyle = 'rgba(185, 28, 28, 0.58)';
  c.fill();

  // Heavy gold outer rim
  c.strokeStyle = '#facc15';
  c.lineWidth = Math.max(4, r * 0.11);
  c.stroke();

  // Inner cobalt/silver armored crest border
  shieldPath(0.76);
  c.strokeStyle = '#38bdf8';
  c.lineWidth = Math.max(2.5, r * 0.06);
  c.stroke();

  // Glowing royal gold center emblem (V-crest & core diamond)
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = '#fef08a';
  c.lineWidth = Math.max(3, r * 0.08);
  c.beginPath();
  c.moveTo(-r * 0.56, -r * 0.34);
  c.lineTo(0, r * 0.28);
  c.lineTo(r * 0.56, -r * 0.34);
  c.stroke();

  const gemR = r * (0.2 + 0.03 * Math.sin(pulse * 12));
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(0, -gemR * 1.3);
  c.lineTo(gemR, 0);
  c.lineTo(0, gemR * 1.3);
  c.lineTo(-gemR, 0);
  c.closePath();
  c.fill();

  c.restore();
}

export function runEvoFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point,
  col1: string,
  col2: string,
  kind: GimmickSfxKind,
  monId: number,
  onPeak?: () => void,
  shouldCancel?: () => boolean,
  options?: {
    isPlayer?: boolean;
    targetEl?: HTMLElement | null;
  }
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    const targetW = Math.max(1, Math.round(W * dpr));
    const targetH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const c = cv.getContext('2d');
    if (!c) {
      if (onPeak && !shouldCancel?.()) onPeak();
      res();
      return;
    }
    activeFxCount++;

    const tot = kind === 'MEGA' ? 4300 : kind === 'MRAY' ? 1780 : kind === 'TERA' ? 1780 : 1480;
    const peakT = kind === 'MEGA' ? 0.802 : kind === 'MRAY' ? 0.44 : kind === 'TERA' ? 0.54 : 0.385;
    let peaked = false;
    let lastNow = performance.now();
    let el = 0;

    const isPlayer = options?.isPlayer ?? target.x < W * 0.5;
    const megaBg =
      kind === 'MEGA'
        ? (arenaEl.querySelector('.mega-bg-backdrop') as HTMLElement | null)
        : null;
    if (kind === 'MEGA') {
      arenaEl.classList.add('mega-focus');
    }
    const cx = target.x;
    const cy = target.y;
    const isKyogre = monId === 382 || monId === 10077;
    const isZacian = monId === 888 || monId === 10188;
    const isMegaGardevoir = monId === 282 || monId === 10051;
    const isBerserkZygarde = kind === 'ZYGARDE' && col1.toLowerCase() === '#dc2626';

    const getLiveMonMetrics = () => {
      const targetEl = options?.targetEl;
      if (!targetEl) {
        return {
          liveCx: cx,
          liveCy: cy,
          neckX: cx + (isPlayer ? 5 : -5),
          neckY: cy - 12,
        };
      }
      const ar = arenaEl.getBoundingClientRect();
      const imgEl = targetEl.querySelector('img, canvas.slow-gif-canvas') as HTMLElement | null;
      const r = (imgEl ?? targetEl).getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) {
        return {
          liveCx: cx,
          liveCy: cy,
          neckX: cx + (isPlayer ? 5 : -5),
          neckY: cy - 12,
        };
      }
      const liveCx = r.left - ar.left + r.width * 0.5;
      const liveCy = r.top - ar.top + r.height * 0.52;
      const neckX = liveCx + r.width * (isPlayer ? 0.04 : -0.04);
      const neckY = r.bottom - ar.top - r.height * 0.54;
      return { liveCx, liveCy, neckX, neckY };
    };

    // Precompute Zygarde converging cell trajectories (black-crimson for Berserk Zygarde, green-aurora otherwise)
    const cellColors = isBerserkZygarde
      ? ['#dc2626', '#991b1b', '#18181b', '#ef4444', '#7f1d1d', '#f87171']
      : ['#10b981', '#84cc16', '#38bdf8', '#ef4444', '#facc15', '#a855f7'];
    const cells = Array.from({ length: 34 }, (_, i) => {
      const edgeAngle = (i / 34) * Math.PI * 2 + hash(i * 4.3) * 0.3;
      const startDist = 230 + hash(i * 9.7) * 260;
      return {
        sx: clamp01((cx + Math.cos(edgeAngle) * startDist) / Math.max(1, W)) * W,
        sy: clamp01((cy + Math.sin(edgeAngle) * startDist * 0.85) / Math.max(1, H)) * H,
        col: cellColors[i % cellColors.length],
        delay: (i % 7) * 0.035,
        size: 8 + hash(i * 3.1) * 7,
        spin: (hash(i * 5.9) - 0.5) * 6,
      };
    });

    const cleanupMegaFocus = () => {
      if (kind === 'MEGA') {
        arenaEl.classList.remove('mega-focus');
        if (megaBg) {
          megaBg.style.opacity = '';
          megaBg.style.background = '';
        }
      }
    };

    const frame = (now: number) => {
      if (shouldCancel?.()) {
        arenaEl.style.transform = '';
        cleanupMegaFocus();
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
        return;
      }
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * getBattleSpeed();
      const t = Math.min(1, el / tot);

      if (!peaked && t >= peakT) {
        peaked = true;
        if (onPeak) onPeak();
      }

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      const env = Math.sin(t * Math.PI);
      const postT = t >= peakT ? (t - peakT) / (1 - peakT) : 0;

      // Continuous gentle vibration -> escalating tremor -> shatter impact vibration for MEGA
      if (kind === 'MEGA') {
        if (t >= 0.04 && t < 0.81) {
          const rockP = t < 0.105 ? 0 : clamp01((t - 0.105) / (0.81 - 0.105));
          const crackBoost = rockP > 0.48 ? ((rockP - 0.48) / 0.52) * 1.8 : 0;
          const qAmp = 1.0 + rockP * 2.8 + crackBoost;
          arenaEl.style.transform = `translate(${(Math.sin(t * 520) * qAmp * 0.7 + (Math.random() - 0.5) * qAmp).toFixed(1)}px, ${(Math.cos(t * 590) * qAmp * 0.65 + (Math.random() - 0.5) * qAmp).toFixed(1)}px)`;
        } else if (t >= 0.81 && t <= 0.915) {
          const q = (1 - (t - 0.81) / 0.105) * 9.5;
          arenaEl.style.transform = `translate(${(Math.random() - 0.5) * q * 2}px, ${(Math.random() - 0.5) * q * 2}px)`;
        } else {
          arenaEl.style.transform = '';
        }
      } else if (t >= peakT && t <= peakT + 0.22) {
        const q = (1 - (t - peakT) / 0.22) * 6.5;
        arenaEl.style.transform = `translate(${(Math.random() - 0.5) * q * 2}px, ${(Math.random() - 0.5) * q * 2}px)`;
      } else if (kind === 'TERA' && t >= 0.46 && t <= 0.56) {
        const q = (1 - (t - 0.46) / 0.1) * 5.6;
        arenaEl.style.transform = `translate(${(Math.random() - 0.5) * q * 2}px, ${(Math.random() - 0.5) * q * 2}px)`;
      } else {
        arenaEl.style.transform = '';
      }

      if (kind === 'MEGA') {
        // ====================================================================
        // MEGA EVOLUTION 4.3s SEQUENCE:
        // - Yellow & purple galaxy backdrop fades in LATER (0.24..0.44) and fades out cleanly near end
        // - Continuous escalating vibration + spacetime suction rising
        // 1) Rainbow swirling vortex gathers inward (0.00 .. 0.128)
        // 2) Multiplying purple rotating energy wraps around growing rock -> cracks & yellow light (0.105 .. 0.81)
        // 3) Rock shatters all at once (0.81) -> Mega Pokémon + species cry!
        // 4) Backgroundless DNA double-helix sways side-to-side above Pokémon; galaxy fades out (0.80 .. 1.00)
        // ====================================================================
        const rainbow = ['#f43f5e', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#c084fc'];
        const shatterT = 0.81;
        const { liveCx, liveCy } = getLiveMonMetrics();
        const centerY = liveCy - 8;

        // Yellow & Purple Cosmic Galaxy Backdrop: delays until t=0.24 before transitioning smoothly across 0.24..0.44, fades out gently toward 0.995
        const bgFadeIn = t < 0.24 ? 0 : t < 0.44 ? easeOutCubic((t - 0.24) / 0.20) : 1;
        const bgFadeOut = t > 0.885 ? clamp01((0.995 - t) / 0.11) : 1;
        const bgOpacity = clamp01(bgFadeIn * Math.pow(bgFadeOut, 1.15));
        if (megaBg) {
          megaBg.style.background = [
            'radial-gradient(ellipse 68% 46% at 50% 45%, rgba(250, 204, 21, 0.34) 0%, rgba(217, 119, 6, 0.18) 28%, rgba(168, 85, 247, 0.42) 56%, rgba(46, 16, 101, 0) 82%)',
            'radial-gradient(ellipse 85% 32% at 50% 48%, rgba(253, 224, 71, 0.22) 0%, rgba(192, 132, 252, 0.34) 42%, rgba(76, 29, 149, 0.55) 72%, rgba(11, 3, 28, 0) 100%)',
            'radial-gradient(circle at 24% 26%, rgba(250, 204, 21, 0.24) 0%, rgba(147, 51, 234, 0.22) 38%, transparent 72%)',
            'radial-gradient(circle at 76% 68%, rgba(192, 132, 252, 0.28) 0%, rgba(234, 179, 8, 0.16) 36%, transparent 74%)',
            'radial-gradient(circle at 50% 48%, #3b0764 0%, #1e083d 52%, #080214 100%)',
          ].join(', ');
          megaBg.style.opacity = bgOpacity.toFixed(3);
        }

        // Cosmic yellow & purple galaxy stardust / nebula band on canvas behind FX
        if (bgOpacity > 0.02) {
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (let gs = 0; gs < 36; gs++) {
            const gx = (0.04 + 0.92 * hash(gs * 5.7 + 1.1)) * W;
            const gy = (0.05 + 0.88 * hash(gs * 8.9 + 2.3)) * H;
            const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 36 + gs * 1.8));
            const sr = 1.0 + (gs % 3) * 0.75;
            c.globalAlpha = bgOpacity * tw * 0.72;
            c.fillStyle = gs % 3 === 0 ? '#fde047' : gs % 3 === 1 ? '#e879f9' : '#fef9c3';
            c.beginPath();
            c.arc(gx, gy, sr, 0, Math.PI * 2);
            c.fill();
          }
          c.restore();
        }

        // Phase 1 (0.00 .. 0.128): Rainbow Swirling Vortex Gathering Inward (~0.8s)
        if (t < 0.128) {
          const gatherP = clamp01(t / 0.105);
          const fadeOut = t > 0.095 ? clamp01((0.128 - t) / 0.033) : 1;
          const vAlpha = clamp01(t / 0.024) * fadeOut;

          c.save();
          c.translate(liveCx, centerY);
          c.globalCompositeOperation = 'lighter';

          const coreR = lerp(24, 92, easeOutCubic(gatherP));
          const coreGrad = c.createRadialGradient(0, 0, 2, 0, 0, coreR);
          coreGrad.addColorStop(0, `rgba(255, 255, 255, ${vAlpha * (0.45 + gatherP * 0.45)})`);
          coreGrad.addColorStop(0.45, `rgba(232, 121, 249, ${vAlpha * 0.44})`);
          coreGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
          c.fillStyle = coreGrad;
          c.beginPath();
          c.arc(0, 0, coreR, 0, Math.PI * 2);
          c.fill();

          const armCount = 6;
          for (let a = 0; a < armCount; a++) {
            const baseAng = (a / armCount) * Math.PI * 2 + t * 34;
            const col = rainbow[a % rainbow.length];
            const pts: Array<{ x: number; y: number }> = [];
            const segs = 20;
            for (let s = 0; s <= segs; s++) {
              const u = s / segs;
              const r = lerp(230 * (1 - gatherP * 0.58), 12, Math.pow(u, 0.88));
              const ang = baseAng + (1 - u) * 2.45;
              pts.push({
                x: Math.cos(ang) * r * 1.15,
                y: Math.sin(ang) * r * 0.84,
              });
            }

            for (let s = 0; s < pts.length - 1; s++) {
              const u = s / (pts.length - 1);
              c.globalAlpha = vAlpha * (0.2 + 0.72 * u);
              c.strokeStyle = col;
              c.lineWidth = lerp(2.5, 13.5, u) * (1 - gatherP * 0.25);
              c.lineCap = 'round';
              c.beginPath();
              c.moveTo(pts[s].x, pts[s].y);
              c.lineTo(pts[s + 1].x, pts[s + 1].y);
              c.stroke();

              c.globalAlpha = vAlpha * (0.15 + 0.8 * u);
              c.strokeStyle = '#ffffff';
              c.lineWidth = lerp(1, 5.2, u);
              c.beginPath();
              c.moveTo(pts[s].x, pts[s].y);
              c.lineTo(pts[s + 1].x, pts[s + 1].y);
              c.stroke();
            }

            const headPt = pts[Math.max(0, pts.length - 3)];
            drawGlintStar(c, headPt.x, headPt.y, 9 + gatherP * 5, baseAng, col, '#ffffff', vAlpha * 0.9);
          }

          for (let m = 0; m < 14; m++) {
            const mp = (gatherP * 1.25 + (m % 5) * 0.08) % 1;
            const mr = lerp(215, 16, easeOutCubic(mp));
            const ma = (m / 14) * Math.PI * 2 + t * 24 + mp * 2.1;
            drawGlintStar(
              c,
              Math.cos(ma) * mr * 1.12,
              Math.sin(ma) * mr * 0.82,
              5.5 + (1 - mp) * 4,
              ma,
              rainbow[m % rainbow.length],
              '#ffffff',
              vAlpha * Math.sin(mp * Math.PI)
            );
          }
          c.restore();
        }

        // Phase 2 (0.105 .. 0.81 = 4.51s): Growing Dark Rock + Multiplying Purple Rotating Energy + Crack Beams
        if (t >= 0.105 && t < shatterT) {
          const p2 = clamp01((t - 0.105) / (shatterT - 0.105));
          const p2In = clamp01((t - 0.105) / 0.045);
          const crackP = clamp01((t - 0.43) / (shatterT - 0.43));
          const rockShake = 0.8 + p2 * 2.1 + crackP * 2.6;
          const trembleX = Math.sin(t * 340) * rockShake;
          const trembleY = Math.cos(t * 380) * rockShake * 0.84;
          const rockX = liveCx + trembleX;
          const rockY = centerY + trembleY;

          const drawSharpPurpleBlade = (
            rx: number,
            ry: number,
            tilt: number,
            startA: number,
            span: number,
            maxW: number,
            outerCol: string,
            alpha: number
          ) => {
            const steps = 16;
            const outerPts: Array<{ x: number; y: number }> = [];
            const innerPts: Array<{ x: number; y: number }> = [];
            for (let i = 0; i <= steps; i++) {
              const u = i / steps;
              const ang = startA + u * span;
              const taper = Math.pow(Math.sin(u * Math.PI), 0.7) * (0.32 + 0.68 * u);
              const w = maxW * taper;
              const ex = Math.cos(ang) * rx;
              const ey = Math.sin(ang) * ry;
              const nx0 = Math.cos(ang) / Math.max(1, rx);
              const ny0 = Math.sin(ang) / Math.max(1, ry);
              const nLen = Math.hypot(nx0, ny0) || 1;
              const nx = nx0 / nLen;
              const ny = ny0 / nLen;
              outerPts.push({ x: ex + nx * w * 0.65, y: ey + ny * w * 0.65 });
              innerPts.push({ x: ex - nx * w * 0.45, y: ey - ny * w * 0.45 });
            }
            c.save();
            c.rotate(tilt);
            c.globalCompositeOperation = 'lighter';

            c.globalAlpha = clamp01(alpha * 0.85);
            c.fillStyle = outerCol;
            c.beginPath();
            c.moveTo(outerPts[0].x, outerPts[0].y);
            for (let i = 1; i < outerPts.length; i++) c.lineTo(outerPts[i].x, outerPts[i].y);
            for (let i = innerPts.length - 1; i >= 0; i--) c.lineTo(innerPts[i].x, innerPts[i].y);
            c.closePath();
            c.fill();

            c.globalAlpha = clamp01(alpha);
            c.fillStyle = '#f5d0fe';
            c.beginPath();
            c.moveTo(outerPts[0].x, outerPts[0].y);
            for (let i = 1; i < outerPts.length; i++) c.lineTo(outerPts[i].x, outerPts[i].y);
            for (let i = innerPts.length - 1; i >= 0; i--) {
              c.lineTo(
                lerp(innerPts[i].x, outerPts[i].x, 0.56),
                lerp(innerPts[i].y, outerPts[i].y, 0.56)
              );
            }
            c.closePath();
            c.fill();

            c.strokeStyle = '#ffffff';
            c.lineWidth = 2.1;
            c.beginPath();
            c.moveTo(outerPts[0].x, outerPts[0].y);
            for (let i = 1; i < outerPts.length; i++) c.lineTo(outerPts[i].x, outerPts[i].y);
            c.stroke();

            c.restore();
          };

          // Purple rotating energy progressively multiplies from 3 blades -> 11 dense blades tightly wrapping the rock!
          const sharpOrbits = [
            { rx: 148, ry: 50, tilt: -0.42, speed: 18.0, span: 1.55, w: 18, phase: 0.0, col: '#9333ea', appearAt: 0.0 },
            { rx: 175, ry: 58, tilt: 0.36, speed: -19.5, span: 1.65, w: 20, phase: 1.4, col: '#a855f7', appearAt: 0.02 },
            { rx: 196, ry: 66, tilt: -0.18, speed: 21.0, span: 1.48, w: 21, phase: 2.7, col: '#c084fc', appearAt: 0.08 },
            { rx: 162, ry: 54, tilt: 0.58, speed: -17.8, span: 1.52, w: 18, phase: 3.9, col: '#7e22ce', appearAt: 0.18 },
            { rx: 214, ry: 72, tilt: -0.56, speed: 22.5, span: 1.44, w: 20, phase: 5.0, col: '#e879f9', appearAt: 0.28 },
            { rx: 185, ry: 62, tilt: 0.14, speed: -21.2, span: 1.54, w: 19, phase: 0.85, col: '#a855f7', appearAt: 0.36 },
            { rx: 226, ry: 76, tilt: -0.30, speed: 19.6, span: 1.42, w: 18, phase: 2.1, col: '#9333ea', appearAt: 0.44 },
            { rx: 158, ry: 52, tilt: 0.48, speed: 23.4, span: 1.50, w: 20, phase: 4.4, col: '#c084fc', appearAt: 0.52 },
            { rx: 205, ry: 68, tilt: -0.48, speed: -24.0, span: 1.56, w: 21, phase: 1.9, col: '#e879f9', appearAt: 0.60 },
            { rx: 178, ry: 60, tilt: 0.26, speed: 25.2, span: 1.46, w: 19, phase: 3.2, col: '#a855f7', appearAt: 0.68 },
            { rx: 236, ry: 80, tilt: -0.12, speed: -26.0, span: 1.62, w: 22, phase: 5.6, col: '#7e22ce', appearAt: 0.76 },
          ];

          c.save();
          c.translate(rockX, rockY);
          const orbitScale = lerp(0.84, 1.24, easeOutCubic(p2)) * (1 - p2 * 0.08);
          const spinBoost = 2.2 + p2 * 1.15;

          c.save();
          c.globalCompositeOperation = 'lighter';
          const vortexGlow = c.createRadialGradient(0, 0, 24, 0, 0, 255 * orbitScale);
          vortexGlow.addColorStop(0, `rgba(168, 85, 247, ${p2In * (0.24 + p2 * 0.22)})`);
          vortexGlow.addColorStop(0.55, `rgba(126, 34, 206, ${p2In * (0.18 + p2 * 0.16)})`);
          vortexGlow.addColorStop(1, 'rgba(59, 7, 100, 0)');
          c.fillStyle = vortexGlow;
          c.beginPath();
          c.arc(0, 0, 255 * orbitScale, 0, Math.PI * 2);
          c.fill();
          c.restore();

          for (let bi = 0; bi < sharpOrbits.length; bi++) {
            const ob = sharpOrbits[bi];
            const bFade = clamp01((p2 - ob.appearAt) / 0.12);
            if (bi % 2 === 0 && bFade > 0.01) {
              drawSharpPurpleBlade(
                ob.rx * orbitScale,
                ob.ry * orbitScale,
                ob.tilt,
                t * ob.speed * spinBoost + ob.phase,
                ob.span,
                ob.w * (0.82 + p2 * 0.34),
                ob.col,
                p2In * bFade * 0.9
              );
            }
          }
          c.restore();

          // Growing Dark Obsidian Rock (4.5s growth covering & hiding the Pokémon!)
          const rockScale = lerp(0.45, 1.65, easeOutCubic(p2));
          const rockR = 72 * rockScale;
          const rockVerts = [
            { x: 0.0, y: -1.04 },
            { x: 0.68, y: -0.82 },
            { x: 1.06, y: -0.26 },
            { x: 0.98, y: 0.48 },
            { x: 0.56, y: 0.96 },
            { x: -0.06, y: 1.06 },
            { x: -0.68, y: 0.88 },
            { x: -1.04, y: 0.36 },
            { x: -0.96, y: -0.44 },
            { x: -0.52, y: -0.90 },
          ];

          c.save();
          c.translate(rockX, rockY);
          c.globalAlpha = clamp01(p2In * 1.2);

          c.beginPath();
          rockVerts.forEach((v, idx) => {
            const px = v.x * rockR;
            const py = v.y * rockR * 0.92;
            if (idx === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
          });
          c.closePath();
          const rockGrad = c.createRadialGradient(-rockR * 0.25, -rockR * 0.25, rockR * 0.1, 0, 0, rockR * 1.1);
          rockGrad.addColorStop(0, '#2a1c42');
          rockGrad.addColorStop(0.55, '#140b24');
          rockGrad.addColorStop(1, '#05020b');
          c.fillStyle = rockGrad;
          c.fill();
          c.strokeStyle = '#4c2882';
          c.lineWidth = 2.6;
          c.stroke();

          const facets: Array<{ pts: [number, number][]; col: string }> = [
            { pts: [[0, 0], [0, -1.04], [0.68, -0.82]], col: 'rgba(56, 36, 92, 0.55)' },
            { pts: [[0, 0], [0.68, -0.82], [1.06, -0.26], [0.98, 0.48]], col: 'rgba(18, 10, 34, 0.72)' },
            { pts: [[0, 0], [0.98, 0.48], [0.56, 0.96], [-0.06, 1.06]], col: 'rgba(5, 2, 12, 0.88)' },
            { pts: [[0, 0], [-0.06, 1.06], [-0.68, 0.88], [-1.04, 0.36]], col: 'rgba(9, 4, 20, 0.84)' },
            { pts: [[0, 0], [-1.04, 0.36], [-0.96, -0.44], [-0.52, -0.90]], col: 'rgba(42, 26, 70, 0.5)' },
          ];
          for (const fc of facets) {
            c.fillStyle = fc.col;
            c.beginPath();
            fc.pts.forEach((pt, idx) => {
              const px = pt[0] * rockR;
              const py = pt[1] * rockR * 0.92;
              if (idx === 0) c.moveTo(px, py);
              else c.lineTo(px, py);
            });
            c.closePath();
            c.fill();
          }

          // Glowing Yellow Cracks & Light Beams Pouring From Inside
          if (crackP > 0.01) {
            const crackPaths: Array<Array<[number, number]>> = [
              [[0.02, -0.05], [-0.14, -0.32], [-0.06, -0.62], [-0.24, -0.94]],
              [[0.05, -0.02], [0.34, -0.22], [0.56, -0.18], [0.88, -0.46]],
              [[0.06, 0.06], [0.38, 0.20], [0.68, 0.14], [0.96, 0.34]],
              [[0.02, 0.08], [0.18, 0.44], [0.08, 0.72], [0.28, 0.96]],
              [[-0.04, 0.05], [-0.36, 0.32], [-0.60, 0.56], [-0.88, 0.62]],
              [[-0.06, -0.02], [-0.42, -0.12], [-0.68, -0.34], [-0.94, -0.38]],
              [[0.12, -0.18], [0.38, -0.48], [0.52, -0.78]],
            ];

            c.save();
            c.globalCompositeOperation = 'lighter';

            const beamStrength = easeOutCubic(clamp01((crackP - 0.12) / 0.88));
            if (beamStrength > 0.01) {
              for (let ci = 0; ci < crackPaths.length; ci++) {
                const path = crackPaths[ci];
                const tip = path[path.length - 1];
                const ang = Math.atan2(tip[1] * 0.92, tip[0]);
                const beamLen = rockR * (0.95 + beamStrength * (1.85 + (ci % 2) * 0.42));
                const spread = 0.075 + beamStrength * 0.135;

                const grad = c.createRadialGradient(0, 0, rockR * 0.18, 0, 0, beamLen);
                grad.addColorStop(0, `rgba(255, 255, 255, ${beamStrength * 0.95})`);
                grad.addColorStop(0.28, `rgba(254, 240, 138, ${beamStrength * 0.88})`);
                grad.addColorStop(0.62, `rgba(250, 204, 21, ${beamStrength * 0.54})`);
                grad.addColorStop(1, 'rgba(245, 158, 11, 0)');

                c.fillStyle = grad;
                c.beginPath();
                c.moveTo(tip[0] * rockR * 0.42, tip[1] * rockR * 0.42);
                c.lineTo(Math.cos(ang - spread) * beamLen, Math.sin(ang - spread) * beamLen * 0.94);
                c.lineTo(Math.cos(ang + spread) * beamLen, Math.sin(ang + spread) * beamLen * 0.94);
                c.closePath();
                c.fill();
              }

              const coreYellow = c.createRadialGradient(0, 0, 4, 0, 0, rockR * 1.48);
              coreYellow.addColorStop(0, `rgba(254, 249, 195, ${beamStrength * 0.74})`);
              coreYellow.addColorStop(0.45, `rgba(250, 204, 21, ${beamStrength * 0.44})`);
              coreYellow.addColorStop(1, 'rgba(234, 179, 8, 0)');
              c.fillStyle = coreYellow;
              c.beginPath();
              c.arc(0, 0, rockR * 1.48, 0, Math.PI * 2);
              c.fill();
            }

            for (let ci = 0; ci < crackPaths.length; ci++) {
              const path = crackPaths[ci];
              const localCrack = clamp01((crackP * 1.22 - ci * 0.045) / 0.82);
              if (localCrack <= 0) continue;

              const drawCrackSegs = (strokeCol: string, width: number, alpha: number) => {
                c.globalAlpha = clamp01(alpha);
                c.strokeStyle = strokeCol;
                c.lineWidth = width;
                c.lineCap = 'round';
                c.lineJoin = 'round';
                c.beginPath();
                const segCount = path.length - 1;
                const progressSeg = localCrack * segCount;
                c.moveTo(path[0][0] * rockR, path[0][1] * rockR * 0.92);
                for (let s = 0; s < segCount; s++) {
                  const sFrac = clamp01(progressSeg - s);
                  if (sFrac <= 0) break;
                  const pA = path[s];
                  const pB = path[s + 1];
                  c.lineTo(
                    lerp(pA[0], pB[0], sFrac) * rockR,
                    lerp(pA[1], pB[1], sFrac) * rockR * 0.92
                  );
                }
                c.stroke();
              };

              drawCrackSegs('#f59e0b', 7.0 + crackP * 5.5, 0.85);
              drawCrackSegs('#facc15', 4.0 + crackP * 3.5, 0.96);
              drawCrackSegs('#fef9c3', 2.0 + crackP * 1.8, 1.0);
            }
            c.restore();
          }
          c.restore();

          // Front-half multiplying purple rotating blades
          c.save();
          c.translate(rockX, rockY);
          for (let bi = 0; bi < sharpOrbits.length; bi++) {
            const ob = sharpOrbits[bi];
            const bFade = clamp01((p2 - ob.appearAt) / 0.12);
            if (bi % 2 === 1 && bFade > 0.01) {
              drawSharpPurpleBlade(
                ob.rx * orbitScale,
                ob.ry * orbitScale,
                ob.tilt,
                t * ob.speed * spinBoost + ob.phase,
                ob.span,
                ob.w * (0.82 + p2 * 0.34),
                ob.col,
                p2In * bFade * 0.98
              );
            }
          }
          c.restore();
        }

        // Phase 3 (t >= shatterT = 0.81): Rock Shatters All At Once & Reveals Mega-Evolved Pokémon!
        if (t >= shatterT) {
          const shT = clamp01((t - shatterT) / (1 - shatterT));
          if (shT < 0.22) {
            const flashA = 1 - shT / 0.22;
            const flashR = lerp(55, 300, shT / 0.22);
            const flGrad = c.createRadialGradient(liveCx, centerY, 4, liveCx, centerY, flashR);
            flGrad.addColorStop(0, `rgba(255, 255, 255, ${flashA * 0.95})`);
            flGrad.addColorStop(0.45, `rgba(254, 240, 138, ${flashA * 0.78})`);
            flGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.fillStyle = flGrad;
            c.beginPath();
            c.arc(liveCx, centerY, flashR, 0, Math.PI * 2);
            c.fill();
            c.restore();
          }

          drawAnimeBurst(c, liveCx, liveCy, 290 * Math.sin(shT * Math.PI), '#c084fc', '#ffffff', 12, 22, clamp01(1 - shT * 0.7));
          drawShockArcs(c, liveCx, liveCy, 40 + shT * 235, 26 + shT * 150, shT * 1.8, '#fef08a', 9 * (1 - shT), clamp01(1 - shT), 6, 4);
          drawShockArcs(c, liveCx, liveCy, 28 + shT * 190, 18 + shT * 118, -shT * 2.4, col1, 7 * (1 - shT), clamp01(1 - shT), 5, 7);

          const fragAlpha = clamp01((1 - shT) * 1.2);
          for (let k = 0; k < 20; k++) {
            const fa = (k / 20) * Math.PI * 2 + hash(k * 2.9) * 0.32;
            const dist = 26 + easeOutCubic(shT) * (245 + (k % 4) * 36);
            const fx = liveCx + Math.cos(fa) * dist;
            const fy = centerY + Math.sin(fa) * dist * 0.85;
            const fSize = (24 + (k % 3) * 8) * (1 - shT * 0.35);
            drawFacetedShard(
              c,
              fx,
              fy,
              fSize,
              fSize * 0.54,
              fa + shT * (k % 2 === 0 ? 5.8 : -5.8),
              k % 3 === 0 ? '#120a22' : '#1e1333',
              k % 3 === 0 ? '#c084fc' : '#facc15',
              '#fef08a',
              fragAlpha
            );
          }

          if (isMegaGardevoir) {
            const gFade = clamp01(1 - shT * 0.88);
            drawMagicSeal(c, liveCx, liveCy + 14, 72 + shT * 68, 0.48, shT * 4.5, '#f472b6', '#ffffff', 10, gFade * 0.9);
            for (let k = 0; k < 10; k++) {
              const ga = (k / 10) * Math.PI * 2 + shT * 3.8;
              const gr = 38 + shT * 135;
              drawIceCrystalStar(
                c,
                liveCx + Math.cos(ga) * gr * 1.15,
                liveCy + Math.sin(ga) * gr * 0.78,
                16 * (1 - shT * 0.35),
                ga + shT * 5,
                k % 2 === 0 ? '#f472b6' : '#34d399',
                '#ffffff',
                gFade
              );
            }
          }
        }

        // Phase 4 (t = 0.80 .. 0.985): Backgroundless DNA Double-Helix Symbol Swaying Left-Right Above Pokémon
        if (t >= 0.80 && t <= 0.985) {
          const markP = clamp01((t - 0.80) / 0.185);
          const markIn = easeOutCubic(clamp01(markP / 0.2));
          const markOut = markP > 0.68 ? clamp01((1 - markP) / 0.32) : 1;
          const markAlpha = markIn * markOut;

          // Clear left-right swaying oscillation!
          const swayX = Math.sin((t - 0.80) * 52) * 14 * (0.65 + 0.35 * markIn);
          const swayY = Math.cos((t - 0.80) * 26) * 2.5 - easeOutCubic(1 - markOut) * 10;
          const markX = liveCx + swayX;
          const markY = Math.max(46, liveCy - (isPlayer ? 124 : 96)) + swayY;
          const markR = 31 * lerp(0.78, 1.08, markIn);

          c.save();
          c.translate(markX, markY);
          c.globalAlpha = markAlpha;

          const symH = markR * 1.48;
          const symW = markR * 0.54;
          const swayTilt = Math.sin((t - 0.80) * 52) * 0.24;
          c.save();
          c.rotate(-0.18 + swayTilt);
          c.lineCap = 'round';

          // Pure glowing DNA base-pair rungs (no circular orb backdrop!)
          [-0.48, -0.24, 0.0, 0.24, 0.48].forEach((yf, rIdx) => {
            const py = yf * symH;
            const waveShift = Math.sin((t - 0.80) * 44 + yf * 4.5) * 3.2;
            const xSpan = Math.cos(yf * Math.PI * 0.92) * symW * 0.84;
            c.strokeStyle = rainbow[(rIdx + 1) % rainbow.length];
            c.lineWidth = 3.2;
            c.beginPath();
            c.moveTo(-xSpan + waveShift, py);
            c.lineTo(xSpan + waveShift, py);
            c.stroke();

            c.strokeStyle = '#ffffff';
            c.lineWidth = 1.2;
            c.stroke();
          });

          // Pure twin DNA helix strands swaying with wave motion
          for (const dir of [-1, 1]) {
            c.strokeStyle = dir === -1 ? '#f472b6' : '#38bdf8';
            c.lineWidth = 5.4;
            c.beginPath();
            for (let s = 0; s <= 18; s++) {
              const f = s / 18;
              const py = lerp(-symH * 0.56, symH * 0.56, f);
              const waveShift = Math.sin((t - 0.80) * 44 + f * 4.5) * 3.4;
              const px = Math.sin(f * Math.PI * 2 + (dir === 1 ? Math.PI : 0)) * symW + waveShift;
              if (s === 0) c.moveTo(px, py);
              else c.lineTo(px, py);
            }
            c.stroke();

            c.strokeStyle = '#ffffff';
            c.lineWidth = 2.1;
            c.stroke();
          }
          c.restore();

          c.restore();
        }
      } else if (kind === 'PRIMAL') {
        // ====================================================================
        // PRIMAL REVERSION — Enhanced ORAS Blue/Red Orb + Double Rotating α/Ω Seal
        // ====================================================================
        const bgCol = isKyogre ? 'rgba(2, 12, 38,' : 'rgba(32, 5, 2,';
        c.fillStyle = `${bgCol} ${env * 0.88})`;
        c.fillRect(0, 0, W, H);

        const pMain = isKyogre ? '#38bdf8' : '#ef4444';
        const pAccent = isKyogre ? '#1d4ed8' : '#facc15';
        const pCore = isKyogre ? '#e0f2fe' : '#fef08a';

        drawMagicSeal(c, cx, cy + 32, 95 + t * 55, 0.38, t * 3.5, pMain, pCore, 12, env * 0.88);

        // Phase 1: Floating Blue/Red Orb descending & drawing ancient ocean/tectonic streams
        if (t < peakT + 0.14) {
          const p1 = clamp01(t / peakT);
          const orbA = t < peakT ? clamp01(p1 * 1.6) : clamp01(1 - (t - peakT) / 0.14);
          const orbY = cy - lerp(96, 16, easeOutCubic(p1));
          for (let k = 0; k < 10; k++) {
            const ka = (k / 10) * Math.PI * 2 + t * (isKyogre ? 5.2 : -4.8);
            const rOut = 235 * (1 - p1 * 0.65);
            drawAnimeRibbon(
              c,
              cx + Math.cos(ka) * rOut,
              cy + Math.sin(ka) * rOut * 0.72,
              cx,
              orbY,
              1,
              24,
              7,
              t * 22 + k,
              10,
              k % 2 ? pMain : pAccent,
              pCore,
              orbA * 0.94
            );
          }
          drawShockArcs(c, cx, cy + 32, 145 * (1 - p1 * 0.35), 48 * (1 - p1 * 0.35), t * 4, pMain, 7, orbA, 6, 2);
          drawPrimalOrb(c, cx, orbY, 28 + p1 * 12, isKyogre, t, orbA);
        }

        // Phase 2: Towering glowing ORAS α / Ω crest + cataclysmic sea/magma eruption
        if (t >= peakT) {
          if (postT < 0.18) {
            c.fillStyle = isKyogre
              ? `rgba(186, 230, 253, ${(1 - postT / 0.18) * 0.78})`
              : `rgba(254, 215, 170, ${(1 - postT / 0.18) * 0.78})`;
            c.fillRect(0, 0, W, H);
          }

          const symA = postT < 0.78 ? 1 : clamp01((1 - postT) / 0.22);
          const symScale = 0.8 + easeOutExpo(Math.min(1, postT * 2.2)) * 0.65;

          c.save();
          c.translate(cx, cy - 12);
          c.scale(symScale, symScale);
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = symA;

          c.strokeStyle = pMain;
          c.lineWidth = 5.5;
          c.beginPath();
          c.arc(0, 0, 88, 0, Math.PI * 2);
          c.stroke();

          c.strokeStyle = pAccent;
          c.lineWidth = 3;
          c.beginPath();
          c.arc(0, 0, 106, postT * 2.6, postT * 2.6 + Math.PI * 1.5);
          c.stroke();

          for (let s = 0; s < 8; s++) {
            const sa = (s / 8) * Math.PI * 2 - postT * 2;
            c.strokeStyle = s % 2 === 0 ? pCore : pAccent;
            c.lineWidth = 2.6;
            c.beginPath();
            c.moveTo(Math.cos(sa) * 90, Math.sin(sa) * 90);
            c.lineTo(Math.cos(sa) * 124, Math.sin(sa) * 124);
            c.stroke();
          }

          const glyph = isKyogre ? 'α' : 'Ω';
          c.font = '900 128px "Times New Roman", Georgia, serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.strokeStyle = pMain;
          c.lineWidth = 11;
          c.strokeText(glyph, 0, 6);
          c.fillStyle = pCore;
          c.fillText(glyph, 0, 6);
          c.restore();

          if (isKyogre) {
            for (let k = -4; k <= 4; k++) {
              const gx = cx + k * 32;
              const gh = (195 - Math.abs(k) * 22) * Math.sin(postT * Math.PI);
              drawAnimeRibbon(c, gx, cy + 56, gx + k * 14, cy + 56 - gh, 1, 14, 8, t * 24 + k, 15, '#0284c7', '#e0f2fe', 1 - postT * 0.2);
            }
            for (let k = 0; k < 16; k++) {
              const sa = (k / 16) * Math.PI * 2 + 0.15;
              const sr = 32 + postT * 205;
              drawFacetedShard(c, cx + Math.cos(sa) * sr, cy + Math.sin(sa) * sr * 0.74, 38 * (1 - postT * 0.35), 14 * (1 - postT * 0.35), sa + Math.PI * 0.5, '#0369a1', '#7dd3fc', '#ffffff', 1 - postT);
            }
          } else {
            for (let k = -4; k <= 4; k++) {
              drawAnimeFlame(
                c,
                cx + k * 28,
                cy + 48,
                (88 - Math.abs(k) * 9) * Math.sin(postT * Math.PI),
                k * 0.18,
                t * 28 + k * 1.4,
                '#dc2626',
                '#f97316',
                '#fef08a',
                1 - postT * 0.18
              );
            }
            for (let k = 0; k < 16; k++) {
              const sa = (k / 16) * Math.PI * 2 + 0.3;
              const sr = 30 + postT * 200;
              drawFacetedShard(c, cx + Math.cos(sa) * sr, cy + Math.sin(sa) * sr * 0.72, 38 * (1 - postT * 0.35), 14 * (1 - postT * 0.35), sa + Math.PI * 0.5, '#991b1b', '#fbbf24', '#fef08a', 1 - postT);
            }
          }

          drawAnimeBurst(c, cx, cy, 330 * Math.sin(postT * Math.PI), pMain, '#ffffff', 18, 26, 1 - postT * 0.2);
          drawShockArcs(c, cx, cy + 26, 38 + postT * 265, 20 + postT * 108, 0.08, pCore, 12 * (1 - postT), 1 - postT, 7, 4);
        }
      } else if (kind === 'MRAY') {
        // ====================================================================
        // MEGA RAYQUAZA — Emerald Meteor / Stratosphere Delta Awakening (Δ)
        // ====================================================================
        c.fillStyle = `rgba(3, 22, 14, ${env * 0.88})`;
        c.fillRect(0, 0, W, H);
        drawMagicSeal(c, cx, cy + 28, 98 + t * 52, 0.4, -t * 4.2, '#4ade80', '#fef08a', 12, env * 0.88);

        if (t < peakT + 0.12) {
          const p1 = clamp01(t / peakT);
          const orbA = t < peakT ? clamp01(p1 * 1.6) : clamp01(1 - (t - peakT) / 0.12);
          for (let k = 0; k < 10; k++) {
            const ang = (k / 10) * Math.PI * 2 + t * 6.5;
            const rad = 240 * (1 - p1 * 0.65);
            drawAnimeRibbon(
              c,
              cx + Math.cos(ang) * rad,
              cy - 14 + Math.sin(ang) * rad * 0.75,
              cx,
              cy - 10,
              1,
              24,
              8,
              t * 26 + k,
              11,
              k % 2 === 0 ? '#22c55e' : '#facc15',
              '#ffffff',
              orbA * 0.94
            );
          }
          // Ascending emerald-gold meteorite core above Rayquaza
          const orbY = cy - lerp(110, 12, easeOutCubic(p1));
          drawAnimeBurst(c, cx, orbY, 64 * (0.6 + p1 * 0.8), '#4ade80', '#fef9c3', 19, 14, orbA);
        }

        if (t >= peakT) {
          if (postT < 0.18) {
            c.fillStyle = `rgba(254, 249, 195, ${(1 - postT / 0.18) * 0.78})`;
            c.fillRect(0, 0, W, H);
          }
          const crestA = postT < 0.78 ? 1 : clamp01((1 - postT) / 0.22);
          const crestScale = 0.75 + easeOutExpo(Math.min(1, postT * 2.2)) * 0.65;

          c.save();
          c.translate(cx, cy - 10);
          c.scale(crestScale, crestScale);
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = crestA;

          c.strokeStyle = '#4ade80';
          c.lineWidth = 5;
          drawPolygon(c, 0, 0, 96, 3, -Math.PI * 0.5 + postT * 0.4);
          c.stroke();

          c.strokeStyle = '#fde047';
          c.lineWidth = 3.2;
          drawPolygon(c, 0, 0, 74, 3, Math.PI * 0.5 - postT * 0.6);
          c.stroke();

          c.font = '900 112px "Times New Roman", Georgia, serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.strokeStyle = '#16a34a';
          c.lineWidth = 10;
          c.strokeText('Δ', 0, 6);
          c.fillStyle = '#fef08a';
          c.fillText('Δ', 0, 6);
          c.restore();

          drawAnimeSlashArc(c, cx, cy, 210, -0.45, 2.5, 36, clamp01(postT * 2.1), '#22c55e', '#fef08a', 0.46);
          drawAnimeSlashArc(c, cx, cy, 210, 0.45, 2.5, 36, clamp01(postT * 2.1), '#fde047', '#ffffff', 0.46);

          for (let k = 0; k < 18; k++) {
            const sa = (k / 18) * Math.PI * 2 + 0.12;
            const sr = 28 + postT * 215;
            drawFacetedShard(
              c,
              cx + Math.cos(sa) * sr,
              cy + Math.sin(sa) * sr * 0.76,
              42 * (1 - postT * 0.35),
              15 * (1 - postT * 0.35),
              sa + Math.PI * 0.5,
              k % 2 === 0 ? '#15803d' : '#ca8a04',
              k % 2 === 0 ? '#4ade80' : '#fef08a',
              '#ffffff',
              1 - postT
            );
          }

          drawAnimeBurst(c, cx, cy, 340 * Math.sin(postT * Math.PI), '#22c55e', '#ffffff', 23, 28, 1 - postT * 0.2);
          drawShockArcs(c, cx, cy + 16, 42 + postT * 270, 22 + postT * 120, 0, '#fef08a', 13 * (1 - postT), 1 - postT, 7, 5);
        }
      } else if (kind === 'BOND') {
        // ====================================================================
        // BATTLE BOND — Sync Heartbeat + Spinning Water Veil + Giant Shuriken
        // ====================================================================
        c.fillStyle = `rgba(5, 14, 36, ${env * 0.8})`;
        c.fillRect(0, 0, W, H);

        // Phase 1: Twin trainer-Pokémon heartbeat sync pulses + soaring Water Veil tornado
        if (t < peakT + 0.08) {
          const p1 = clamp01(t / peakT);
          for (let h = 0; h < 2; h++) {
            const hp = clamp01((t - h * 0.16) / 0.22);
            if (hp > 0 && hp < 1) {
              drawShockArcs(c, cx, cy, 24 + hp * 165, 18 + hp * 115, h * 0.5, h === 0 ? '#38bdf8' : '#ef4444', 9 * (1 - hp), 1 - hp, 4, h + 1);
            }
          }
          // Coiling water-veil cocoon
          for (let k = 0; k < 6; k++) {
            const phase = t * 24 + (k / 6) * Math.PI * 2;
            const yTop = cy - 95 * p1;
            const yBot = cy + 62;
            drawAnimeRibbon(
              c,
              cx + Math.cos(phase) * 44,
              yBot,
              cx - Math.cos(phase) * 32,
              yTop,
              1,
              28,
              9,
              phase,
              11,
              k % 2 ? '#38bdf8' : '#ef4444',
              '#e0f2fe',
              clamp01((1 - postT) * 0.95)
            );
          }
        }

        // Phase 2: Water veil shatters -> Giant Crimson-Rimmed Water Shuriken Crest
        if (t >= peakT) {
          if (postT < 0.14) {
            c.fillStyle = `rgba(186, 230, 253, ${(1 - postT / 0.14) * 0.6})`;
            c.fillRect(0, 0, W, H);
          }
          const shurikenR = (84 + easeOutExpo(Math.min(1, postT * 2)) * 46);
          const shurikenA = postT < 0.72 ? 1 : clamp01((1 - postT) / 0.28);
          drawShurikenCrest(c, cx, cy - 10, shurikenR, postT * 11, shurikenA);
          drawAnimeSlashArc(c, cx, cy, 155, -0.5, 2.2, 26, clamp01(postT * 2.2), '#38bdf8', '#ffffff', 0.42);
          drawAnimeSlashArc(c, cx, cy, 155, 2.1, 2.2, 26, clamp01(postT * 2.2), '#ef4444', '#ffffff', 0.42);
          drawAnimeBurst(c, cx, cy, 240 * Math.sin(postT * Math.PI), '#38bdf8', '#ffffff', 24, 18, 1 - postT * 0.25);
          drawShockArcs(c, cx, cy, 32 + postT * 205, 20 + postT * 115, 0.2, '#ef4444', 10 * (1 - postT), 1 - postT, 5, 4);
        }
      } else if (kind === 'ZYGARDE') {
        // ====================================================================
        // SWARM CHANGE — 34 Hexagonal Zygarde Cells Converging + Z Core Detonation
        // ====================================================================
        c.fillStyle = isBerserkZygarde
          ? `rgba(18, 3, 6, ${env * 0.86})`
          : `rgba(4, 20, 14, ${env * 0.82})`;
        c.fillRect(0, 0, W, H);

        // Phase 1: Hexagonal cells streaming in from across the arena
        if (t < peakT + 0.08) {
          c.save();
          c.globalCompositeOperation = isBerserkZygarde ? 'source-over' : 'lighter';
          for (const cell of cells) {
            const cp = easeOutCubic(clamp01((t - cell.delay) / Math.max(0.12, peakT - cell.delay)));
            const px = lerp(cell.sx, cx, cp);
            const py = lerp(cell.sy, cy, cp) - Math.sin(cp * Math.PI) * 34;
            const alpha = t < peakT ? clamp01(cp * 2) : clamp01(1 - (t - peakT) / 0.08);
            c.globalAlpha = alpha;
            c.strokeStyle = isBerserkZygarde ? '#fca5a5' : '#ffffff';
            c.fillStyle = cell.col;
            c.lineWidth = 1.6;
            drawPolygon(c, px, py, cell.size, 6, t * cell.spin);
            c.fill();
            c.stroke();
          }
          c.restore();
        }

        // Phase 2: Giant Glowing Hexagonal Z-Core Crest + Core Explosion
        if (t >= peakT) {
          if (postT < 0.14) {
            c.fillStyle = isBerserkZygarde
              ? `rgba(254, 202, 202, ${(1 - postT / 0.14) * 0.58})`
              : `rgba(217, 249, 157, ${(1 - postT / 0.14) * 0.6})`;
            c.fillRect(0, 0, W, H);
          }
          const coreA = postT < 0.75 ? 1 : clamp01((1 - postT) / 0.25);
          const hexR = 68 + easeOutExpo(Math.min(1, postT * 2)) * 54;
          c.save();
          c.translate(cx, cy - 6);
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = coreA;
          c.strokeStyle = isBerserkZygarde ? '#dc2626' : '#34d399';
          c.lineWidth = 5;
          drawPolygon(c, 0, 0, hexR, 6, Math.PI / 6);
          c.stroke();
          c.strokeStyle = isBerserkZygarde ? '#fecaca' : '#ecfccb';
          c.lineWidth = 2.5;
          drawPolygon(c, 0, 0, hexR * 0.72, 6, Math.PI / 6);
          c.stroke();

          // Sharp 'Z' core symbol
          c.strokeStyle = isBerserkZygarde ? '#fee2e2' : '#ffffff';
          c.lineWidth = 8;
          c.lineJoin = 'miter';
          c.beginPath();
          c.moveTo(-hexR * 0.34, -hexR * 0.34);
          c.lineTo(hexR * 0.34, -hexR * 0.34);
          c.lineTo(-hexR * 0.34, hexR * 0.34);
          c.lineTo(hexR * 0.34, hexR * 0.34);
          c.stroke();
          c.restore();

          drawAnimeBurst(
            c,
            cx,
            cy,
            270 * Math.sin(postT * Math.PI),
            isBerserkZygarde ? '#991b1b' : '#10b981',
            isBerserkZygarde ? '#fecaca' : '#ecfccb',
            27,
            20,
            1 - postT * 0.25
          );
          drawShockArcs(
            c,
            cx,
            cy,
            34 + postT * 215,
            22 + postT * 125,
            postT * 1.5,
            isBerserkZygarde ? '#ef4444' : '#84cc16',
            10 * (1 - postT),
            1 - postT,
            6,
            5
          );
          if (isBerserkZygarde) {
            drawShockArcs(
              c,
              cx,
              cy,
              22 + postT * 175,
              14 + postT * 98,
              -postT * 1.2,
              '#18181b',
              9 * (1 - postT),
              1 - postT,
              5,
              8
            );
          }
        }
      } else if (kind === 'HERO') {
        // ====================================================================
        // CROWNED HERO — Zacian Twin Swords (쌍검) / Zamazenta Aegis Shield (방패)
        // ====================================================================
        c.fillStyle = isZacian
          ? `rgba(6, 18, 42, ${env * 0.82})`
          : `rgba(34, 6, 16, ${env * 0.82})`;
        c.fillRect(0, 0, W, H);

        const p1 = clamp01(t / peakT);
        if (t < peakT + 0.08) {
          if (isZacian) {
            // Twin astral sword spirits converging from left & right toward Zacian
            const swordDist = lerp(185, 22, easeOutCubic(p1));
            const phaseA = clamp01(p1 * 1.5) * (1 - postT * 0.9);
            drawHeroSword(
              c,
              cx - swordDist,
              cy - 18 - (1 - p1) * 44,
              108,
              18,
              lerp(-0.95, -0.58, p1),
              '#0284c7',
              '#7dd3fc',
              '#facc15',
              phaseA
            );
            drawHeroSword(
              c,
              cx + swordDist,
              cy - 18 - (1 - p1) * 44,
              108,
              18,
              lerp(0.95, 0.58, p1),
              '#0284c7',
              '#7dd3fc',
              '#facc15',
              phaseA
            );
            drawAnimeRibbon(c, cx - swordDist, cy + 12, cx, cy - 8, 1, 16, 7, t * 20, 8, '#38bdf8', '#ffffff', phaseA * 0.85);
            drawAnimeRibbon(c, cx + swordDist, cy + 12, cx, cy - 8, 1, 16, 7, -t * 20, 8, '#facc15', '#ffffff', phaseA * 0.85);
          } else {
            // Armored crimson-gold shield plates locking together in front of Zamazenta
            const plateOffset = lerp(165, 6, easeOutCubic(p1));
            const plateA = clamp01(p1 * 1.5) * (1 - postT * 0.9);
            drawHeroShield(c, cx - plateOffset, cy - 10, 48, t, plateA * 0.72);
            drawHeroShield(c, cx + plateOffset, cy - 10, 48, t, plateA * 0.72);
            drawShockArcs(c, cx, cy + 28, 130 * (1 - p1 * 0.4), 44 * (1 - p1 * 0.4), t * 5, '#facc15', 7, plateA, 6, 4);
          }
        }

        if (t >= peakT) {
          if (postT < 0.14) {
            c.fillStyle = `rgba(254, 249, 195, ${(1 - postT / 0.14) * 0.65})`;
            c.fillRect(0, 0, W, H);
          }
          const crestA = postT < 0.76 ? 1 : clamp01((1 - postT) / 0.24);
          if (isZacian) {
            // 쌍검 효과: Dual crossed Excalibur royal swords plunging + twin X-slash arcs
            const drop = easeOutExpo(Math.min(1, postT * 2.5));
            const plungeY = lerp(-135, -6, drop);
            const spreadX = lerp(42, 12, drop);
            // Left & right crossed swords
            drawHeroSword(
              c,
              cx - spreadX,
              cy + plungeY,
              168,
              26,
              -0.54,
              '#0284c7',
              '#bae6fd',
              '#facc15',
              crestA
            );
            drawHeroSword(
              c,
              cx + spreadX,
              cy + plungeY,
              168,
              26,
              0.54,
              '#0284c7',
              '#bae6fd',
              '#facc15',
              crestA
            );
            // Crossed dual crescent blade shockwaves
            drawAnimeSlashArc(c, cx, cy, 178, -0.52, 2.35, 28, clamp01(postT * 2.2), '#38bdf8', '#ffffff', 0.44);
            drawAnimeSlashArc(c, cx, cy, 166, 0.58, -2.25, 24, clamp01(postT * 2.0), '#facc15', '#ffffff', 0.44);
            drawNeedleCut(c, cx - 108, cy - 86, cx + 108, cy + 78, drop, '#7dd3fc', 16 * crestA, '#ffffff');
            drawNeedleCut(c, cx + 108, cy - 86, cx - 108, cy + 78, drop, '#fde047', 16 * crestA, '#ffffff');
          } else {
            // 방패 효과: Iconic Royal Aegis Shield + expanding hexagonal armored barrier dome
            const shieldR = 46 + easeOutExpo(Math.min(1, postT * 2.3)) * 52;
            drawHeroShield(c, cx, cy - 8, shieldR, t, crestA);

            c.save();
            c.translate(cx, cy - 8);
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = crestA * (1 - postT * 0.45);
            const hexR = shieldR * (1.28 + postT * 0.55);
            c.strokeStyle = '#ef4444';
            c.lineWidth = 6 * (1 - postT * 0.5);
            drawPolygon(c, 0, 0, hexR, 6, Math.PI / 6);
            c.stroke();
            c.strokeStyle = '#fef08a';
            c.lineWidth = 2.6;
            drawPolygon(c, 0, 0, hexR * 1.18, 6, 0);
            c.stroke();
            c.restore();
          }
          drawAnimeBurst(c, cx, cy, 260 * Math.sin(postT * Math.PI), col1, '#ffffff', 31, 20, 1 - postT * 0.25);
          drawShockArcs(c, cx, cy, 34 + postT * 215, 22 + postT * 125, -postT * 2, col2, 10 * (1 - postT), 1 - postT, 6, 8);
        }
      } else if (kind === 'FUSION') {
        // ====================================================================
        // DNA SPLICERS FUSION — Twin Ice + Truth/Ideal Helix Merging -> Burst
        // ====================================================================
        const isWhite = col1 === '#f97316';
        c.fillStyle = isWhite
          ? `rgba(28, 8, 12, ${env * 0.84})`
          : `rgba(6, 10, 34, ${env * 0.84})`;
        c.fillRect(0, 0, W, H);

        // Phase 1: Interlocking DNA Splicer twin ribbons (Kyurem Ice + Reshiram Fire / Zekrom Lightning)
        if (t < peakT + 0.1) {
          const p1 = clamp01(t / peakT);
          const sep = 145 * (1 - easeOutCubic(p1));
          for (let k = 0; k < 6; k++) {
            const angOff = t * 14 + (k / 6) * Math.PI * 2;
            drawAnimeRibbon(c, cx - sep - Math.cos(angOff) * 28, cy - 110 * (1 - p1), cx, cy, 1, 26, 8, t * 26 + k, 11, col1, '#ffffff', (1 - postT) * 0.95);
            drawAnimeRibbon(c, cx + sep + Math.cos(angOff) * 28, cy + 90 * (1 - p1), cx, cy, 1, 26, 8, t * 26 + k + Math.PI, 11, col2, '#e0f2fe', (1 - postT) * 0.95);
          }
          drawAnimeBurst(c, cx - sep, cy, 55 * Math.sin(p1 * Math.PI), col1, '#ffffff', 12, 10, 1 - postT);
          drawAnimeBurst(c, cx + sep, cy, 55 * Math.sin(p1 * Math.PI), col2, '#ffffff', 24, 10, 1 - postT);
        }

        // Phase 2: Absofusion Explosion + Blazing Flames / Crackling Thunderbolts
        if (t >= peakT) {
          if (postT < 0.16) {
            c.fillStyle = `rgba(255, 255, 255, ${(1 - postT / 0.16) * 0.7})`;
            c.fillRect(0, 0, W, H);
          }
          if (isWhite) {
            for (let k = -3; k <= 3; k++) {
              drawAnimeFlame(c, cx + k * 28, cy + 44, (78 - Math.abs(k) * 9) * Math.sin(postT * Math.PI), k * 0.18, t * 28 + k, '#dc2626', '#f97316', '#fef08a', 1 - postT * 0.2);
            }
          } else {
            const fl = Math.floor(t * 28);
            for (let k = 0; k < 8; k++) {
              const ba = (k / 8) * Math.PI * 2 + postT * 3;
              drawAnimeBolt(c, cx, cy, cx + Math.cos(ba) * 165, cy + Math.sin(ba) * 125, 34, 7, '#ffffff', k % 2 ? '#facc15' : '#6366f1', 5, fl + k * 3, 2);
            }
          }
          for (let k = 0; k < 10; k++) {
            const sa = (k / 10) * Math.PI * 2 + 0.18;
            const sr = 32 + postT * 180;
            drawFacetedShard(c, cx + Math.cos(sa) * sr, cy + Math.sin(sa) * sr * 0.76, 36 * (1 - postT * 0.4), 13 * (1 - postT * 0.4), sa + Math.PI * 0.5, '#0369a1', '#7dd3fc', '#ffffff', 1 - postT);
          }
          drawAnimeBurst(c, cx, cy, 290 * Math.sin(postT * Math.PI), col1, '#ffffff', 38, 22, 1 - postT * 0.2);
          drawShockArcs(c, cx, cy, 34 + postT * 230, 22 + postT * 135, postT * 2, col2, 11 * (1 - postT), 1 - postT, 6, 4);
        }
      } else if (kind === 'PLATE') {
        // ====================================================================
        // ARCEUS MULTITYPE PLATE — Celestial Tablet Descent + Type Aura Shift
        // ====================================================================
        c.fillStyle = `rgba(12, 8, 28, ${env * 0.8})`;
        c.fillRect(0, 0, W, H);

        if (t < peakT + 0.12) {
          const p1 = clamp01(t / peakT);
          const plateY = cy - lerp(96, 8, easeOutCubic(p1));
          const plateA = t < peakT ? clamp01(p1 * 1.5) : clamp01(1 - (t - peakT) / 0.12);
          drawMagicSeal(c, cx, cy + 28, 92 * p1, 0.42, t * 4, col1, '#ffffff', 12, plateA * 0.85);
          c.save();
          c.translate(cx, plateY);
          c.rotate(Math.sin(t * 7) * 0.08);
          c.globalAlpha = plateA;
          // Glowing stone Plate tablet
          const pw = 46;
          const ph = 62;
          const grad = c.createLinearGradient(-pw * 0.5, -ph * 0.5, pw * 0.5, ph * 0.5);
          grad.addColorStop(0, col1);
          grad.addColorStop(0.55, '#ffffff');
          grad.addColorStop(1, col2);
          c.fillStyle = grad;
          c.strokeStyle = '#ffffff';
          c.lineWidth = 2.6;
          c.beginPath();
          c.roundRect(-pw * 0.5, -ph * 0.5, pw, ph, 9);
          c.fill();
          c.stroke();
          // Golden Arceus cross-ring glyph on Plate
          c.strokeStyle = '#fde047';
          c.lineWidth = 2.4;
          c.beginPath();
          c.arc(0, 0, 12, 0, Math.PI * 2);
          c.moveTo(-16, 0);
          c.lineTo(16, 0);
          c.moveTo(0, -16);
          c.lineTo(0, 16);
          c.stroke();
          c.restore();
        }
        if (t >= peakT) {
          if (postT < 0.15) {
            c.fillStyle = `rgba(255, 255, 255, ${(1 - postT / 0.15) * 0.62})`;
            c.fillRect(0, 0, W, H);
          }
          drawMagicSeal(c, cx, cy, 48 + postT * 175, 0.55, -postT * 3, col1, '#fde047', 12, 1 - postT);
          drawAnimeBurst(c, cx, cy, 270 * Math.sin(postT * Math.PI), col1, '#ffffff', 19, 22, 1 - postT * 0.25);
          drawShockArcs(c, cx, cy, 32 + postT * 215, 20 + postT * 125, postT * 2, col2, 10 * (1 - postT), 1 - postT, 6, 4);
          for (let s = 0; s < 14; s++) {
            const sa = (s / 14) * Math.PI * 2 + 0.2;
            const sr = 26 + postT * 165;
            drawGlintStar(c, cx + Math.cos(sa) * sr, cy + Math.sin(sa) * sr * 0.78, 18 * (1 - postT * 0.45), postT * 5 + s, s % 2 ? col1 : '#fde047', '#ffffff', 1 - postT);
          }
        }
      } else if (kind === 'EMAX') {
        // ====================================================================
        // ETERNAMAX — Darkest Day Calamity Pillars + Infinity Core Eruption
        // ====================================================================
        c.fillStyle = `rgba(14, 4, 24, ${env * 0.88})`;
        c.fillRect(0, 0, W, H);

        // Swirling crimson-violet Darkest Day vortex rings
        drawMagicSeal(c, cx, cy + 28, 76 + t * 135, 0.42, -t * 5.2, '#ef4444', '#a855f7', 10, env * 0.85);
        drawMagicSeal(c, cx, cy - 16, 48 + t * 95, 0.38, t * 4.1, '#a855f7', '#fda4af', 8, env * 0.65);

        if (t < peakT + 0.08) {
          const p1 = clamp01(t / peakT);
          // Countless calamity crimson-purple pillar beams erupting from ground fissures
          for (let k = -4; k <= 4; k++) {
            const px = cx + k * 34;
            const pillarH = (120 + (k % 2 === 0 ? 55 : 25)) * easeOutCubic(p1);
            const pW = k === 0 ? 22 : 11 + (Math.abs(k) % 2) * 5;
            const grad = c.createLinearGradient(px, H, px, cy - pillarH);
            grad.addColorStop(0, 'rgba(239, 68, 68, 0.92)');
            grad.addColorStop(0.55, 'rgba(192, 38, 211, 0.78)');
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            c.fillStyle = grad;
            c.fillRect(px - pW * 0.5, cy + 68 - pillarH, pW, pillarH + 60);
            c.fillStyle = `rgba(254, 226, 226, ${0.65 * p1})`;
            c.fillRect(px - pW * 0.16, cy + 68 - pillarH, pW * 0.32, pillarH + 40);
          }
          // Converging infinity energy shards
          for (let k = 0; k < 10; k++) {
            const sa = (k / 10) * Math.PI * 2 + t * 6.4;
            const dist = 165 * (1 - p1 * 0.78);
            drawFacetedShard(
              c,
              cx + Math.cos(sa) * dist,
              cy - 10 + Math.sin(sa) * dist * 0.78,
              28 * (1 - p1 * 0.35),
              10,
              sa + Math.PI * 0.5,
              '#991b1b',
              k % 2 === 0 ? '#ef4444' : '#c084fc',
              '#ffffff',
              0.92 * p1
            );
          }
        }
        if (t >= peakT) {
          if (postT < 0.18) {
            c.fillStyle = `rgba(254, 202, 202, ${(1 - postT / 0.18) * 0.72})`;
            c.fillRect(0, 0, W, H);
          }
          drawAnimeBurst(c, cx, cy - 10, 310 * Math.sin(postT * Math.PI), '#ef4444', '#ffffff', 42, 24, 1 - postT * 0.22);
          drawShockArcs(c, cx, cy - 10, 38 + postT * 240, 24 + postT * 145, -postT * 2.5, '#c084fc', 12 * (1 - postT), 1 - postT, 7, 5);
          for (let s = 0; s < 14; s++) {
            const sa = (s / 14) * Math.PI * 2 - postT * 2.4;
            const sr = 34 + postT * 185;
            drawGlintStar(c, cx + Math.cos(sa) * sr, cy - 10 + Math.sin(sa) * sr * 0.8, 22 * (1 - postT * 0.45), postT * 6 + s, s % 2 ? '#ef4444' : '#c084fc', '#ffffff', 1 - postT);
          }
        }
      } else {
        // ====================================================================
        // TERASTAL — Crystal Encasing -> Glowing Cracks -> Shatter -> Transform
        // ====================================================================
        c.fillStyle = `rgba(8, 14, 36, ${env * 0.8})`;
        c.fillRect(0, 0, W, H);
        const shatterT = 0.48;

        // Stage 1 & 2 (t < shatterT): Faceted Terastal Crystal encases Pokémon, cracks spread & glow
        if (t < shatterT) {
          const encaseP = clamp01(t / 0.22);
          const crackP = clamp01((t - 0.22) / (shatterT - 0.22));
          const crysR = lerp(118, 72, easeOutCubic(encaseP)) + Math.sin(t * 95) * crackP * 2.5;

          // Converging crystal prisms during encasement
          if (encaseP < 1) {
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2 + t * 4.5;
              const dist = 160 * (1 - encaseP * 0.72);
              drawFacetedShard(
                c,
                cx + Math.cos(a) * dist,
                cy - 6 + Math.sin(a) * dist * 0.82,
                34 * (1 - encaseP * 0.35),
                13,
                a + Math.PI * 0.5,
                col2,
                col1,
                '#ffffff',
                (1 - encaseP) * 0.9
              );
            }
          }

          // Prismatic light escaping through cracks before shatter
          if (crackP > 0.04) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            const glowR = crysR * (1.2 + crackP * 1.45);
            c.fillStyle = `${col1}44`;
            c.beginPath();
            c.arc(cx, cy - 6, glowR, 0, Math.PI * 2);
            c.fill();
            for (let b = 0; b < 10; b++) {
              const ba = (b / 10) * Math.PI * 2 + hash(b * 4.7) * 0.3;
              const bLen = crysR * (0.9 + crackP * (1.45 + (b % 3) * 0.35));
              const spread = 0.045 + crackP * 0.055;
              c.fillStyle = b % 2 === 0 ? 'rgba(255, 255, 255, 0.65)' : `${col1}aa`;
              c.beginPath();
              c.moveTo(cx, cy - 6);
              c.lineTo(cx + Math.cos(ba - spread) * bLen, cy - 6 + Math.sin(ba - spread) * bLen * 0.88);
              c.lineTo(cx + Math.cos(ba + spread) * bLen, cy - 6 + Math.sin(ba + spread) * bLen * 0.88);
              c.closePath();
              c.fill();
            }
            c.restore();
          }

          // Faceted translucent Crystal Dome encasing the Pokémon
          c.save();
          c.translate(cx, cy - 6);
          c.globalAlpha = clamp01(encaseP * 1.4);
          const pts = 8;
          const makeCrystalPath = (sc: number) => {
            c.beginPath();
            for (let i = 0; i < pts; i++) {
              const a = (i / pts) * Math.PI * 2 - Math.PI * 0.5;
              const rMod = i % 2 === 0 ? 1.06 : 0.92;
              const px = Math.cos(a) * crysR * sc * rMod * 0.92;
              const py = Math.sin(a) * crysR * sc * rMod * 1.12;
              if (i === 0) c.moveTo(px, py);
              else c.lineTo(px, py);
            }
            c.closePath();
          };
          makeCrystalPath(1);
          const cg = c.createLinearGradient(-crysR, -crysR, crysR, crysR);
          cg.addColorStop(0, `${col1}aa`);
          cg.addColorStop(0.5, 'rgba(255, 255, 255, 0.42)');
          cg.addColorStop(1, `${col2}bb`);
          c.fillStyle = cg;
          c.fill();
          c.strokeStyle = '#ffffff';
          c.lineWidth = 2.8;
          c.stroke();

          // Internal crystal facet geometry lines
          c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          c.lineWidth = 1.5;
          for (let i = 0; i < pts; i++) {
            const a = (i / pts) * Math.PI * 2 - Math.PI * 0.5;
            const rMod = i % 2 === 0 ? 1.06 : 0.92;
            c.beginPath();
            c.moveTo(Math.cos(a + 0.5) * crysR * 0.34, Math.sin(a + 0.5) * crysR * 0.38);
            c.lineTo(Math.cos(a) * crysR * rMod * 0.92, Math.sin(a) * crysR * rMod * 1.12);
            c.stroke();
          }

          // Glowing fracture cracks spreading across the crystal shell
          if (crackP > 0.04) {
            c.globalCompositeOperation = 'lighter';
            for (let k = 0; k < 9; k++) {
              const ca = (k / 9) * Math.PI * 2 + hash(k * 6.3) * 0.35;
              const cLen = crysR * (0.25 + crackP * 0.78);
              const midR = cLen * 0.52;
              const zig = (k % 2 === 0 ? 1 : -1) * 12 * crackP;
              c.strokeStyle = col1;
              c.lineWidth = 2.4 + crackP * 4.2;
              c.beginPath();
              c.moveTo(0, 0);
              c.lineTo(Math.cos(ca) * midR + Math.cos(ca + 1.57) * zig, Math.sin(ca) * midR + Math.sin(ca + 1.57) * zig);
              c.lineTo(Math.cos(ca) * cLen, Math.sin(ca) * cLen);
              c.stroke();

              c.strokeStyle = '#ffffff';
              c.lineWidth = 1.1 + crackP * 2.1;
              c.stroke();
            }
          }
          c.restore();
        }

        // Stage 3 (t >= shatterT): Diamond Crystal Shatters Outward into Prismatic Shards + Terastal Flash!
        if (t >= shatterT) {
          const shT = clamp01((t - shatterT) / (1 - shatterT));
          if (shT < 0.2) {
            c.fillStyle = `rgba(255, 255, 255, ${(1 - shT / 0.2) * 0.68})`;
            c.fillRect(0, 0, W, H);
          }
          for (let k = 0; k < 18; k++) {
            const sa = (k / 18) * Math.PI * 2 + hash(k * 2.7) * 0.28;
            const sr = 24 + easeOutCubic(shT) * (195 + (k % 3) * 28);
            drawFacetedShard(
              c,
              cx + Math.cos(sa) * sr,
              cy - 6 + Math.sin(sa) * sr * 0.78 + shT * shT * 26,
              38 * (1 - shT * 0.42),
              14 * (1 - shT * 0.42),
              sa + shT * (k % 2 === 0 ? 4.2 : -4.2),
              col2,
              col1,
              '#ffffff',
              clamp01((1 - shT) * 1.25)
            );
          }
        }
        if (t >= peakT) {
          drawAnimeBurst(c, cx, cy, 260 * Math.sin(postT * Math.PI), col1, '#ffffff', 42, 20, 1 - postT * 0.25);
          drawShockArcs(c, cx, cy, 34 + postT * 220, 22 + postT * 130, postT * 2.2, col1, 10 * (1 - postT), 1 - postT, 6, 4);
          for (let s = 0; s < 10; s++) {
            const ga = (s / 10) * Math.PI * 2 + postT * 1.4;
            const gr = 32 + postT * 155;
            drawGlintStar(c, cx + Math.cos(ga) * gr, cy + Math.sin(ga) * gr * 0.76, 16 * (1 - postT * 0.5), postT * 6 + s, col1, '#ffffff', 1 - postT);
          }
        }
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        arenaEl.style.transform = '';
        cleanupMegaFocus();
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}

export function runHealFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    const targetW = Math.max(1, Math.round(W * dpr));
    const targetH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    activeFxCount++;
    const dur = 680;
    let lastNow = performance.now();
    let el = 0;

    const motes = Array.from({ length: 16 }, (_, i) => ({
      dx: (hash(i * 3.1 + 1) - 0.5) * 96,
      delay: hash(i * 7.3 + 2) * 0.32,
      speed: 62 + hash(i * 5.7 + 4) * 58,
      size: 6 + hash(i * 2.9 + 5) * 6,
      pink: i % 3 === 0,
    }));

    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * getBattleSpeed();
      const t = Math.min(1, el / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      c.save();
      c.globalCompositeOperation = 'lighter';

      const env = Math.sin(t * Math.PI);
      const rad = 28 + t * 56;
      const g = c.createRadialGradient(target.x, target.y + 8, 6, target.x, target.y + 8, rad * 1.45);
      g.addColorStop(0, `rgba(110, 231, 183, ${env * 0.55})`);
      g.addColorStop(0.55, `rgba(244, 114, 182, ${env * 0.28})`);
      g.addColorStop(1, 'transparent');
      c.fillStyle = g;
      c.beginPath();
      c.arc(target.x, target.y + 8, rad * 1.45, 0, Math.PI * 2);
      c.fill();

      drawShockArcs(
        c,
        target.x,
        target.y + 22,
        24 + t * 62,
        10 + t * 24,
        0,
        '#34d399',
        4.5 * (1 - t * 0.4),
        env * 0.9,
        5,
        2
      );

      for (const m of motes) {
        const mt = clamp01((t - m.delay) / 0.68);
        if (mt <= 0 || mt >= 1) continue;
        const ma = Math.sin(mt * Math.PI);
        const mx = target.x + m.dx + Math.sin(mt * 7 + m.dx) * 8;
        const my = target.y + 28 - mt * m.speed;
        const r = m.size * (0.7 + ma * 0.45);
        c.globalAlpha = ma;
        c.fillStyle = m.pink ? '#f9a8d4' : '#6ee7b7';
        c.beginPath();
        c.moveTo(mx, my - r);
        c.lineTo(mx + r * 0.35, my - r * 0.35);
        c.lineTo(mx + r, my);
        c.lineTo(mx + r * 0.35, my + r * 0.35);
        c.lineTo(mx, my + r);
        c.lineTo(mx - r * 0.35, my + r * 0.35);
        c.lineTo(mx - r, my);
        c.lineTo(mx - r * 0.35, my - r * 0.35);
        c.closePath();
        c.fill();
      }
      c.restore();

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

export function runEonTagFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point,
  mode: 'DEPART' | 'SUMMON' | 'RETURN'
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    const targetW = Math.max(1, Math.round(W * dpr));
    const targetH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    activeFxCount++;
    const dur = mode === 'SUMMON' ? 560 : 500;
    let lastNow = performance.now();
    let el = 0;

    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * getBattleSpeed();
      const t = Math.min(1, el / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      c.save();
      c.globalCompositeOperation = 'lighter';

      const env = Math.sin(t * Math.PI);
      if (mode === 'DEPART') {
        const yOff = -t * 175;
        drawAnimeRibbon(
          c,
          target.x,
          target.y + 20,
          target.x,
          target.y + yOff - 30,
          1,
          26,
          9,
          t * 18,
          14,
          '#f472b6',
          '#ffffff',
          env * 0.9
        );
        drawShockArcs(
          c,
          target.x,
          target.y + 18,
          24 + t * 88,
          12 + t * 34,
          0,
          '#f9a8d4',
          5 * (1 - t * 0.5),
          env * 0.9,
          5,
          3
        );
        for (let k = 0; k < 8; k++) {
          const ka = (k / 8) * Math.PI * 2 + t * 4;
          const kr = 18 + t * 52;
          drawOrganicBlade(
            c,
            target.x + Math.cos(ka) * kr,
            target.y + yOff * 0.5 + Math.sin(ka) * kr * 0.5,
            26,
            8,
            ka + Math.PI * 0.5,
            k % 2 ? '#f472b6' : '#fde047',
            '#ffffff',
            env * 0.9
          );
        }
      } else if (mode === 'SUMMON') {
        const dropY = lerp(target.y - 185, target.y, easeOutExpo(t));
        drawLightPillar(
          c,
          target.x,
          target.y + 38,
          280 * env,
          72,
          '#2563eb',
          '#38bdf8',
          '#ffffff',
          env * 0.85,
          t
        );
        drawAnimeRibbon(
          c,
          target.x,
          target.y - 190,
          target.x,
          dropY,
          1,
          28,
          10,
          t * 24,
          16,
          '#38bdf8',
          '#ffffff',
          env
        );
        drawAnimeBurst(c, target.x, target.y, 175 * env, '#38bdf8', '#ffffff', 7, 16);
        drawShockArcs(
          c,
          target.x,
          target.y + 20,
          22 + t * 125,
          10 + t * 48,
          0,
          '#7dd3fc',
          7 * (1 - t * 0.4),
          1 - t * 0.65,
          6,
          4
        );
      } else {
        drawAnimeBurst(c, target.x, target.y, 145 * env, '#f472b6', '#ffffff', 12, 14);
        drawShockArcs(
          c,
          target.x,
          target.y + 16,
          20 + t * 105,
          12 + t * 44,
          t * 3,
          '#38bdf8',
          6 * (1 - t * 0.4),
          env * 0.9,
          5,
          5
        );
        drawShockArcs(
          c,
          target.x,
          target.y + 16,
          16 + t * 88,
          10 + t * 36,
          -t * 3,
          '#f472b6',
          5 * (1 - t * 0.4),
          env * 0.9,
          5,
          7
        );
      }
      c.restore();

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

function drawFivePointStar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  rot: number,
  fill: string,
  core: string,
  alpha: number
): void {
  if (outerR <= 1.5 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha * 0.35);
  c.fillStyle = fill;
  c.beginPath();
  c.arc(0, 0, outerR * 0.72, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = clamp01(alpha);
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();

  c.fillStyle = core;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = (i % 2 === 0 ? outerR : innerR) * 0.48;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  c.restore();
}

export function runShinySparkleFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    const targetW = Math.max(1, Math.round(W * dpr));
    const targetH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    activeFxCount++;

    const tot = 760;
    let lastNow = performance.now();
    let el = 0;

    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * getBattleSpeed();
      const t = Math.min(1, el / tot);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      const env = Math.sin(t * Math.PI);

      // Soft golden entry shimmer aura behind the sprite
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = clamp01(env * 0.42);
      const aura = c.createRadialGradient(target.x, target.y, 4, target.x, target.y, 82);
      aura.addColorStop(0, '#fef08a');
      aura.addColorStop(0.55, '#facc15');
      aura.addColorStop(1, 'transparent');
      c.fillStyle = aura;
      c.beginPath();
      c.arc(target.x, target.y, 82, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // Wave 1: Expanding golden star ring burst (10 five-point yellow stars)
      if (t < 0.72) {
        const w1 = clamp01(t / 0.65);
        const w1Env = Math.sin(w1 * Math.PI);
        const radius = 14 + easeOutExpo(w1) * 76;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + w1 * 0.9;
          const sx = target.x + Math.cos(a) * radius;
          const sy = target.y - 6 + Math.sin(a) * radius * 0.76 - w1 * 10;
          const starSize = (i % 2 === 0 ? 17 : 12) * (0.45 + w1Env * 0.75);
          drawFivePointStar(
            c,
            sx,
            sy,
            starSize,
            starSize * 0.44,
            w1 * 3 + i,
            i % 2 === 0 ? '#facc15' : '#fde047',
            '#ffffff',
            w1Env
          );
        }
      }

      // Wave 2: Secondary twinkling high-glint stars + rising stardust
      if (t > 0.2) {
        const w2 = clamp01((t - 0.2) / 0.8);
        const w2Env = Math.sin(w2 * Math.PI);
        const r2 = 22 + easeOutCubic(w2) * 86;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 - w2 * 1.1 + 0.35;
          const sx = target.x + Math.cos(a) * r2;
          const sy = target.y - 12 + Math.sin(a) * r2 * 0.72 - w2 * 18;
          const sz = (14 + hash(i * 7.3) * 8) * (0.4 + w2Env * 0.8);
          drawFivePointStar(
            c,
            sx,
            sy,
            sz,
            sz * 0.42,
            -w2 * 2.5 + i,
            '#fde047',
            '#fef9c3',
            w2Env * 0.95
          );
          drawGlintStar(c, sx, sy, sz * 1.25, w2 * 4, '#facc15', '#ffffff', w2Env * 0.85);
        }
        drawShockArcs(
          c,
          target.x,
          target.y + 10,
          18 + w2 * 78,
          10 + w2 * 34,
          0,
          '#fde047',
          4 * (1 - w2),
          w2Env * 0.8,
          4,
          3
        );
      }

      // Crown star glint right above the Pokémon
      if (t > 0.12 && t < 0.85) {
        const ct = clamp01((t - 0.12) / 0.73);
        const cEnv = Math.sin(ct * Math.PI);
        drawFivePointStar(
          c,
          target.x,
          target.y - 54 - ct * 14,
          20 * cEnv,
          8.5 * cEnv,
          ct * 1.8,
          '#facc15',
          '#ffffff',
          cEnv
        );
        drawGlintStar(
          c,
          target.x,
          target.y - 54 - ct * 14,
          28 * cEnv,
          -ct * 2.2,
          '#fde047',
          '#ffffff',
          cEnv
        );
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

export interface BerserkZygardeRect {
  active: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  perfect?: boolean;
}

interface BerserkSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  phase: number;
  follow: number;
  tone: number;
}

export function startAmbientParticles(
  canvas: HTMLCanvasElement,
  getEnv: () => { stage: StageId; weather: WeatherState | null; terrain?: TerrainState | null },
  getZygardeRect?: () => BerserkZygardeRect | null
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const resize = () => {
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };
  resize();
  window.addEventListener('resize', resize);

  const flakes = Array.from({ length: 26 }, (_, i) => ({
    x: Math.random() * (canvas.width || 800),
    y: Math.random() * (canvas.height || 390),
    r: 1.2 + Math.random() * 2.5,
    vx: -0.4 - Math.random() * 0.7,
    vy: 0.9 + Math.random() * 1.5,
    a: 0.45 + Math.random() * 0.5,
    t: i % 2,
  }));

  const sparkles: BerserkSparkle[] = [];
  let lastZygCenter: { x: number; y: number } | null = null;
  let sparkleSeed = 1;

  const spawnSparkle = (rect: BerserkZygardeRect, dx: number, dy: number): BerserkSparkle => {
    const idx = sparkleSeed++;
    const angle = Math.random() * Math.PI * 2;
    const rx = rect.w * (0.14 + Math.random() * 0.42);
    const ry = rect.h * (0.12 + Math.random() * 0.42);
    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.48;
    const maxLife = 0.65 + Math.random() * 0.65;
    return {
      x: cx + Math.cos(angle) * rx - dx * 0.35,
      y: cy + Math.sin(angle) * ry - dy * 0.35,
      vx: Math.cos(angle) * (8 + Math.random() * 16) - dx * 0.4,
      vy: -14 - Math.random() * 22 - dy * 0.4,
      size: (rect.perfect ? 4.4 : 3.7) + Math.random() * 4.2,
      life: Math.random() * 0.12,
      maxLife,
      phase: idx * 1.37,
      follow: 0.22 + Math.random() * 0.5,
      tone: idx % 3,
    };
  };

  let rafId = 0;
  let lastDraw = 0;
  const loop = (now: number) => {
    if (typeof document !== 'undefined' && document.hidden) {
      rafId = requestAnimationFrame(loop);
      return;
    }
    const zygRect = getZygardeRect ? getZygardeRect() : null;
    const zygActive = Boolean(zygRect?.active);

    if (activeFxCount > 0 && !zygActive && sparkles.length === 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      rafId = requestAnimationFrame(loop);
      return;
    }

    const minStepMs = zygActive ? 24 : 45;
    if (now - lastDraw < minStepMs) {
      rafId = requestAnimationFrame(loop);
      return;
    }
    const dt = lastDraw > 0 ? Math.min(0.05, (now - lastDraw) / 1000) : 0.025;
    lastDraw = now;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (activeFxCount === 0) {
      const { stage: st, weather, terrain } = getEnv();
      const wh = weather?.type;
      const tr = terrain?.type;

      for (const p of flakes) {
        if (wh === 'RAIN' || wh === 'RAIN_BASE') {
          p.x -= 2.4;
          p.y += p.vy * 4.6;
          if (p.y > canvas.height) {
            p.y = -6;
            p.x = Math.random() * (canvas.width + 40);
          }
          if (p.x < -6) p.x = canvas.width + 4;
          ctx.strokeStyle = `rgba(125,211,252,${p.a * 0.65})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 4, p.y + 11);
          ctx.stroke();
          continue;
        }
        if (wh === 'SAND') {
          p.x -= p.vx * 3.8 + 2.8;
          p.y += p.vy * 0.45;
          if (p.x < -6) {
            p.x = canvas.width + 6;
            p.y = Math.random() * canvas.height;
          }
          if (p.y > canvas.height) p.y = -4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.9, 0, Math.PI * 2);
          ctx.fillStyle = p.t
            ? `rgba(217,119,6,${p.a * 0.72})`
            : `rgba(253,230,138,${p.a * 0.58})`;
          ctx.fill();
          continue;
        }

        if (wh === 'BLOOD_MOON') {
          p.y -= p.vy * 0.48;
          p.x += Math.sin(p.y * 0.025 + p.r) * 0.65;
          if (p.y < -6) {
            p.y = canvas.height + 6;
            p.x = Math.random() * canvas.width;
          }
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 1.15, 0, Math.PI * 2);
          ctx.fillStyle = p.t
            ? `rgba(12,10,14,${Math.min(0.92, p.a * 0.95)})`
            : `rgba(185,28,28,${Math.min(0.85, p.a * 0.85)})`;
          ctx.fill();
          if (p.t) {
            ctx.strokeStyle = 'rgba(220,38,38,0.38)';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
          continue;
        }
        if (wh === 'LIFE_HUNT') {
          p.y -= p.vy * 0.55;
          p.x += Math.cos(p.y * 0.03 + p.r) * 0.65;
          if (p.y < -6) {
            p.y = canvas.height + 6;
            p.x = Math.random() * canvas.width;
          }
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 1.05, 0, Math.PI * 2);
          ctx.fillStyle = p.t
            ? `rgba(52,211,153,${p.a * 0.9})`
            : `rgba(254,240,138,${p.a * 0.82})`;
          ctx.fill();
          continue;
        }

        if (st !== 'RED' && wh !== 'HAIL') {
          p.y -= p.vy * (wh === 'DELTA' ? 1.1 : 0.42);
          p.x += wh === 'DELTA' ? 1.8 : Math.sin(p.y * 0.03) * 0.4;
          if (p.y < -4) {
            p.y = canvas.height + 4;
            p.x = Math.random() * canvas.width;
          }
          if (p.x > canvas.width + 6) p.x = -4;
        } else {
          p.x += p.vx * (wh === 'HAIL' ? 1.8 : 1);
          p.y += p.vy * (wh === 'HAIL' ? 2 : 1);
          if (p.y > canvas.height) {
            p.y = -4;
            p.x = Math.random() * (canvas.width + 40);
          }
          if (p.x < -6) p.x = canvas.width + 4;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, st === 'RED' || wh === 'HAIL' ? p.r : p.r * 0.85, 0, Math.PI * 2);
        ctx.fillStyle =
          wh === 'HAIL'
            ? `rgba(224,242,254,${p.a * 0.9})`
            : wh === 'DELTA'
              ? `rgba(134,239,172,${p.a * 0.65})`
              : st === 'LYSANDRE'
                ? p.t
                  ? `rgba(220,38,38,${p.a * 0.62})`
                  : `rgba(24,24,27,${p.a * 0.55})`
                : st === 'GIOVANNI'
                  ? p.t
                    ? `rgba(244,63,94,${p.a * 0.55})`
                    : `rgba(192,132,252,${p.a * 0.55})`
                  : st === 'N'
                    ? p.t
                      ? `rgba(52,211,153,${p.a * 0.7})`
                      : `rgba(255,255,255,${p.a * 0.6})`
                    : st === 'CYNTHIA'
                      ? p.t
                        ? `rgba(250,204,21,${p.a * 0.7})`
                        : `rgba(125,211,252,${p.a * 0.7})`
                      : st === 'KUKUI'
                        ? p.t
                          ? `rgba(253,224,71,${p.a * 0.68})`
                          : `rgba(56,189,248,${p.a * 0.64})`
                        : st === 'KORRINA'
                          ? p.t
                            ? `rgba(251,146,60,${p.a * 0.68})`
                            : `rgba(125,211,252,${p.a * 0.62})`
                          : st === 'SAWYER'
                            ? p.t
                              ? `rgba(52,211,153,${p.a * 0.7})`
                              : `rgba(56,189,248,${p.a * 0.65})`
                            : st === 'STEVEN'
                            ? p.t
                              ? `rgba(186,230,253,${p.a * 0.72})`
                              : `rgba(226,232,240,${p.a * 0.65})`
                            : st === 'GREEN'
                              ? p.t
                                ? `rgba(134,239,172,${p.a * 0.6})`
                                : `rgba(255,255,255,${p.a * 0.5})`
                              : `rgba(255,255,255,${p.a})`;
        ctx.fill();
      }

      // Airborne Electric Terrain sparks & crackling lightning particles in the air
      if (tr === 'ELECTRIC') {
        ctx.save();
        for (let i = 0; i < 22; i++) {
          const speed = 0.00055 + (i % 5) * 0.00018;
          const phase = now * speed + i * 2.13;
          const px = ((i * 97 + Math.sin(phase) * 44 + now * 0.015 * (i % 2 ? 1 : -1)) % canvas.width + canvas.width) % canvas.width;
          const py = ((i * 53 + Math.cos(phase * 1.4) * 28 - now * 0.022) % (canvas.height * 0.92) + canvas.height * 0.92) % (canvas.height * 0.92);
          const twinkle = 0.45 + 0.55 * Math.sin(now * 0.014 + i * 1.7);

          // Glowing electric orb particle
          ctx.globalAlpha = twinkle * 0.85;
          ctx.fillStyle = i % 3 === 0 ? '#38bdf8' : '#fde047';
          ctx.beginPath();
          ctx.arc(px, py, 1.8 + (i % 3) * 0.9, 0, Math.PI * 2);
          ctx.fill();

          // Tiny crackling lightning bolt arc in midair
          if ((Math.floor(now / 90) + i * 3) % 5 === 0) {
            ctx.globalAlpha = twinkle * 0.95;
            ctx.strokeStyle = i % 2 === 0 ? '#fef08a' : '#7dd3fc';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            const len = 12 + (i % 4) * 5;
            const ang = (i * 1.9 + now * 0.005) % (Math.PI * 2);
            const mx = px + Math.cos(ang + 0.45) * (len * 0.5);
            const my = py + Math.sin(ang + 0.45) * (len * 0.5);
            ctx.moveTo(px - Math.cos(ang) * (len * 0.4), py - Math.sin(ang) * (len * 0.4));
            ctx.lineTo(mx, my);
            ctx.lineTo(px + Math.cos(ang) * (len * 0.6), py + Math.sin(ang) * (len * 0.6));
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // Dark-crimson sparkles tracking Berserk Zygarde's live sprite movement
    let dx = 0;
    let dy = 0;
    if (zygActive && zygRect) {
      const cx = zygRect.x + zygRect.w * 0.5;
      const cy = zygRect.y + zygRect.h * 0.48;
      if (lastZygCenter) {
        dx = cx - lastZygCenter.x;
        dy = cy - lastZygCenter.y;
      }
      lastZygCenter = { x: cx, y: cy };

      const targetCount = zygRect.perfect ? 30 : 24;
      const moveMag = Math.hypot(dx, dy);
      const spawnCap = moveMag > 2.2 ? 5 : 2;
      let spawned = 0;
      while (sparkles.length < targetCount && spawned < spawnCap) {
        sparkles.push(spawnSparkle(zygRect, dx, dy));
        spawned++;
      }
    } else {
      lastZygCenter = null;
    }

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        if (zygActive && zygRect) {
          sparkles[i] = spawnSparkle(zygRect, dx, dy);
        } else {
          sparkles.splice(i, 1);
        }
        continue;
      }

      if (zygActive) {
        sp.x += dx * sp.follow;
        sp.y += dy * sp.follow;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;

      const u = sp.life / sp.maxLife;
      const fade = u < 0.2 ? u / 0.2 : Math.max(0, 1 - (u - 0.2) / 0.8);
      const twinkle = 0.68 + 0.32 * Math.sin(now * 0.018 + sp.phase);
      const alpha = fade * twinkle;
      const sz = sp.size * (0.7 + 0.45 * Math.sin(u * Math.PI));

      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.globalAlpha = alpha * 0.52;
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(0, 0, sz * 1.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = alpha * 0.92;
      ctx.fillStyle = sp.tone === 0 ? '#7f1d1d' : sp.tone === 1 ? '#991b1b' : '#dc2626';
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.45);
      ctx.lineTo(sz * 0.34, -sz * 0.34);
      ctx.lineTo(sz * 1.45, 0);
      ctx.lineTo(sz * 0.34, sz * 0.34);
      ctx.lineTo(0, sz * 1.45);
      ctx.lineTo(-sz * 0.34, sz * 0.34);
      ctx.lineTo(-sz * 1.45, 0);
      ctx.lineTo(-sz * 0.34, -sz * 0.34);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.1, sz * 0.26), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    rafId = requestAnimationFrame(loop);
  };

  rafId = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
  };
}

export function runZygardeAerialDescentFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    let lastNow = performance.now();
    let el = 0;
    const dur = 1150;

    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * getBattleSpeed();
      const t = Math.min(1, el / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      // Crimson-black sky veil during aerial descent
      c.fillStyle = `rgba(18, 4, 8, ${Math.sin(t * Math.PI) * 0.56})`;
      c.fillRect(0, 0, W, H);

      const dropY = lerp(-40, target.y + 18, easeOutCubic(Math.min(1, t / 0.58)));

      // Vertical sky beam & descending crimson-black hex cells
      drawLightPillar(
        c,
        target.x,
        target.y + 34,
        H * 0.92 * Math.sin(t * Math.PI),
        140 * (1 - t * 0.25),
        '#09090b',
        '#dc2626',
        '#fca5a5',
        Math.sin(t * Math.PI) * 0.85,
        t
      );

      for (let k = 0; k < 8; k++) {
        const angle = (k / 8) * Math.PI * 2 + t * 5.4;
        const dist = 34 + (1 - t) * 58;
        c.save();
        c.globalAlpha = Math.sin(t * Math.PI) * 0.9;
        c.strokeStyle = k % 2 === 0 ? '#dc2626' : '#09090b';
        c.fillStyle = k % 2 === 0 ? 'rgba(153,27,27,0.55)' : 'rgba(9,9,11,0.7)';
        c.lineWidth = 2.6;
        drawPolygon(c, target.x + Math.cos(angle) * dist, dropY + Math.sin(angle) * dist * 0.55, 16, 6, t * 2);
        c.fill();
        c.stroke();
        c.restore();
      }

      if (t >= 0.46) {
        const it = (t - 0.46) / 0.54;
        const amp = 10 * Math.sin(it * Math.PI);
        arenaEl.style.transform = `translate(${(Math.sin(t * 190) * amp).toFixed(1)}px, ${(Math.cos(t * 210) * amp * 0.7).toFixed(1)}px)`;
        drawAnimeBurst(c, target.x, target.y + 10, 260 * Math.sin(it * Math.PI), '#991b1b', '#fca5a5', 17, 22);
        drawShockArcs(c, target.x, target.y + 34, 34 + it * 210, 14 + it * 72, 0, '#dc2626', 10 * (1 - it), 1 - it, 6, 3);
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        arenaEl.style.transform = '';
        c.clearRect(0, 0, W, H);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}

function drawDarkCrimsonGiantRoots(
  c: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  growth: number,
  alpha: number,
  scale = 1
) {
  if (growth <= 0.02 || alpha <= 0.02) return;
  c.save();
  c.globalAlpha = clamp01(alpha);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Wide horizontally sculpted XYZ anime Giant Tree roots with organic bark wrinkles
  const roots = [
    { ox: -108, bendX: -66, tipX: -24, h: 128, baseW: 36 },
    { ox: -62, bendX: -84, tipX: -34, h: 152, baseW: 44 },
    { ox: -18, bendX: 24, tipX: -6, h: 168, baseW: 50 },
    { ox: 34, bendX: 74, tipX: 22, h: 156, baseW: 44 },
    { ox: 88, bendX: 64, tipX: 38, h: 130, baseW: 36 },
  ];

  const evalQuad = (
    p0x: number,
    p0y: number,
    p1x: number,
    p1y: number,
    p2x: number,
    p2y: number,
    u: number
  ) => {
    const iu = 1 - u;
    const x = iu * iu * p0x + 2 * iu * u * p1x + u * u * p2x;
    const y = iu * iu * p0y + 2 * iu * u * p1y + u * u * p2y;
    const tx = 2 * iu * (p1x - p0x) + 2 * u * (p2x - p1x);
    const ty = 2 * iu * (p1y - p0y) + 2 * u * (p2y - p1y);
    const len = Math.max(0.001, Math.hypot(tx, ty));
    return { x, y, nx: -ty / len, ny: tx / len };
  };

  for (const r of roots) {
    const sx = cx + r.ox * scale;
    const sy = groundY + 38 * scale;
    const mx = cx + r.bendX * scale;
    const my = groundY - r.h * 0.48 * growth * scale;
    const ex = cx + r.tipX * scale;
    const ey = groundY - r.h * growth * scale;
    const halfBase = r.baseW * 0.5 * scale;

    const segs = 9;
    const leftPts: Point[] = [];
    const rightPts: Point[] = [];
    const spinePts: { x: number; y: number; nx: number; ny: number; hw: number }[] = [];

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const pt = evalQuad(sx, sy, mx, my, ex, ey, u);
      const hw = halfBase * (1 - u * 0.82);
      spinePts.push({ ...pt, hw });
      leftPts.push({ x: pt.x + pt.nx * hw, y: pt.y + pt.ny * hw });
      rightPts.push({ x: pt.x - pt.nx * hw, y: pt.y - pt.ny * hw });
    }

    // Build tapered wide organic root silhouette
    c.beginPath();
    c.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i < leftPts.length; i++) {
      c.lineTo(leftPts[i].x, leftPts[i].y);
    }
    for (let i = rightPts.length - 1; i >= 0; i--) {
      c.lineTo(rightPts[i].x, rightPts[i].y);
    }
    c.closePath();

    // Fill obsidian-crimson bark body & thick dark outline
    c.fillStyle = '#1b040a';
    c.fill();
    c.strokeStyle = '#050102';
    c.lineWidth = Math.max(3, 5.5 * scale);
    c.stroke();

    // Secondary plum-crimson inner bark strip
    c.strokeStyle = '#5c0b16';
    c.lineWidth = Math.max(4, r.baseW * 0.44 * scale);
    c.beginPath();
    c.moveTo(sx, sy);
    c.quadraticCurveTo(mx, my, ex, ey);
    c.stroke();

    // Glowing blood-red vein core
    c.strokeStyle = '#dc2626';
    c.lineWidth = Math.max(2.2, r.baseW * 0.14 * scale);
    c.beginPath();
    c.moveTo(sx, sy);
    c.quadraticCurveTo(mx, my, ex, ey);
    c.stroke();

    // Fine bright crimson inner highlight fissure
    c.strokeStyle = '#ef4444';
    c.lineWidth = Math.max(1.2, r.baseW * 0.05 * scale);
    c.beginPath();
    c.moveTo(sx, sy);
    c.quadraticCurveTo(mx, my, ex, ey);
    c.stroke();

    // XYZ anime curved transverse bark wrinkles (주름) wrapping across full root width
    for (let i = 1; i < segs - 1; i++) {
      const sp = spinePts[i];
      const lx = sp.x + sp.nx * sp.hw * 0.9;
      const ly = sp.y + sp.ny * sp.hw * 0.9;
      const rx = sp.x - sp.nx * sp.hw * 0.9;
      const ry = sp.y - sp.ny * sp.hw * 0.9;
      const bow = (i % 2 === 0 ? 1 : 0.75) * 9 * scale;
      const ctrlX = sp.x + (ex - sx) * 0.05;
      const ctrlY = sp.y - bow;

      c.strokeStyle = '#050102';
      c.lineWidth = Math.max(2.2, 3.8 * scale);
      c.beginPath();
      c.moveTo(lx, ly);
      c.quadraticCurveTo(ctrlX, ctrlY, rx, ry);
      c.stroke();

      c.strokeStyle = 'rgba(220, 38, 38, 0.55)';
      c.lineWidth = Math.max(1, 1.5 * scale);
      c.beginPath();
      c.moveTo(lx, ly + 1.5 * scale);
      c.quadraticCurveTo(ctrlX, ctrlY + 1.5 * scale, rx, ry + 1.5 * scale);
      c.stroke();
    }

    // Thick gnarled thorn sub-root branching out
    const bx = lerp(mx, ex, 0.48);
    const by = lerp(my, ey, 0.48);
    const bTipX = bx + (r.ox < 0 ? -36 : 36) * scale;
    const bTipY = by - 34 * growth * scale;
    c.strokeStyle = '#050102';
    c.lineWidth = Math.max(6, r.baseW * 0.42 * scale);
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bTipX, bTipY);
    c.stroke();

    c.strokeStyle = '#7f1d1d';
    c.lineWidth = Math.max(3, r.baseW * 0.22 * scale);
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bTipX, bTipY);
    c.stroke();
  }
  c.restore();
}

function drawDarkCrimsonSmallOrbs(
  c: CanvasRenderingContext2D,
  a: Point,
  d: Point,
  t: number,
  alpha: number
) {
  if (alpha <= 0.02) return;
  c.save();
  c.globalAlpha = clamp01(alpha);

  // Small dark-crimson circles orbiting & streaming along the attack
  for (let i = 0; i < 20; i++) {
    const flow = clamp01((t * 1.45 - (i % 7) * 0.08));
    const orbitAng = (i / 20) * Math.PI * 2 + t * 8.5;
    const isStream = i < 10;
    const cx = isStream
      ? lerp(a.x, d.x, easeOutCubic(flow)) + Math.sin(orbitAng * 2) * 26
      : d.x + Math.cos(orbitAng) * (32 + (i % 4) * 18);
    const cy = isStream
      ? lerp(a.y, d.y, easeOutCubic(flow)) + Math.cos(orbitAng * 2) * 20
      : d.y + Math.sin(orbitAng) * (24 + (i % 4) * 12);
    const r = 3.5 + (i % 4) * 1.8;

    c.beginPath();
    c.arc(cx, cy, r + 2.1, 0, Math.PI * 2);
    c.fillStyle = '#09090b';
    c.fill();

    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = i % 2 === 0 ? '#991b1b' : '#dc2626';
    c.fill();

    c.beginPath();
    c.arc(cx - r * 0.25, cy - r * 0.25, r * 0.38, 0, Math.PI * 2);
    c.fillStyle = '#fca5a5';
    c.fill();
  }
  c.restore();
}

export function runBerserkRootShieldFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    let lastNow = performance.now();
    let el = 0;
    const dur = 920;

    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * getBattleSpeed();
      const t = Math.min(1, el / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      const alpha = Math.sin(t * Math.PI);
      const growth = easeOutExpo(Math.min(1, t / 0.42));

      // Dark-crimson protective flash behind barrier
      c.fillStyle = `rgba(24, 3, 8, ${alpha * 0.34})`;
      c.fillRect(0, 0, W, H);

      // Giant dark-crimson tree roots surging up to block incoming attack
      drawDarkCrimsonGiantRoots(c, target.x, target.y + 30, growth, alpha * 0.98, 1.25);

      // Barrier ring & deflecting small dark-crimson circles
      c.save();
      c.globalAlpha = alpha;
      c.strokeStyle = '#09090b';
      c.lineWidth = 8;
      c.beginPath();
      c.ellipse(target.x, target.y - 6, 86 * growth, 68 * growth, 0, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = '#dc2626';
      c.lineWidth = 3.2;
      c.stroke();
      c.restore();

      for (let k = 0; k < 14; k++) {
        const ang = (k / 14) * Math.PI * 2 + t * 6;
        const rad = 42 + growth * 58;
        const ox = target.x + Math.cos(ang) * rad;
        const oy = target.y + Math.sin(ang) * rad * 0.72;
        c.save();
        c.globalAlpha = alpha;
        c.beginPath();
        c.arc(ox, oy, 5.5, 0, Math.PI * 2);
        c.fillStyle = '#09090b';
        c.fill();
        c.beginPath();
        c.arc(ox, oy, 3.8, 0, Math.PI * 2);
        c.fillStyle = k % 2 === 0 ? '#991b1b' : '#ef4444';
        c.fill();
        c.restore();
      }

      if (t >= 0.25 && t <= 0.7) {
        const amp = 7 * Math.sin(((t - 0.25) / 0.45) * Math.PI);
        arenaEl.style.transform = `translate(${(Math.sin(t * 170) * amp).toFixed(1)}px, ${(Math.cos(t * 190) * amp * 0.6).toFixed(1)}px)`;
      } else {
        arenaEl.style.transform = '';
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        arenaEl.style.transform = '';
        c.clearRect(0, 0, W, H);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}

export function runRegiSummonFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point,
  typeColor: string
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    const targetW = Math.max(1, Math.round(W * dpr));
    const targetH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    activeFxCount++;
    const dur = 580;
    let lastNow = performance.now();
    let el = 0;

    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * getBattleSpeed();
      const t = Math.min(1, el / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      c.save();
      c.globalCompositeOperation = 'lighter';

      const env = Math.sin(t * Math.PI);
      const radial = c.createRadialGradient(target.x, target.y, 4, target.x, target.y, 118);
      radial.addColorStop(0, '#ffffff');
      radial.addColorStop(0.32, typeColor);
      radial.addColorStop(1, 'transparent');
      c.globalAlpha = clamp01(env * 0.72);
      c.fillStyle = radial;
      c.beginPath();
      c.arc(target.x, target.y, 118, 0, Math.PI * 2);
      c.fill();

      drawLightPillar(
        c,
        target.x,
        target.y + 30,
        250 * env,
        66,
        typeColor,
        '#ffffff',
        '#ffffff',
        env * 0.85,
        t
      );

      // Ancient Regi Braille-matrix rotating hexagonal rune rings
      c.save();
      c.globalAlpha = clamp01(env * 0.92);
      c.strokeStyle = typeColor;
      c.lineWidth = 3.2;
      drawPolygon(c, target.x, target.y + 6, 22 + easeOutExpo(t) * 58, 6, t * 2.4);
      c.stroke();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.8;
      drawPolygon(c, target.x, target.y + 6, 14 + easeOutCubic(t) * 42, 6, -t * 3.1);
      c.stroke();
      c.restore();

      // Seven iconic Regi Braille dot flash around the summoning center
      for (let idx = 0; idx < 7; idx++) {
        const ang = (idx / 7) * Math.PI * 2 + t * 2.8;
        const dist = 20 + easeOutExpo(t) * 46;
        const dx = target.x + Math.cos(ang) * dist;
        const dy = target.y + Math.sin(ang) * dist * 0.72;
        c.save();
        c.globalAlpha = clamp01(env);
        c.fillStyle = idx % 2 === 0 ? '#ffffff' : typeColor;
        c.beginPath();
        c.arc(dx, dy, 4.2 * (0.5 + env * 0.6), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      drawAnimeBurst(c, target.x, target.y + 4, 150 * env, typeColor, '#ffffff', 9, 14);
      drawShockArcs(
        c,
        target.x,
        target.y + 18,
        18 + t * 105,
        9 + t * 40,
        0,
        typeColor,
        6 * (1 - t * 0.45),
        env * 0.9,
        5,
        3
      );

      c.restore();

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

let cachedYveltalSprite: HTMLImageElement | null = null;
let cachedXerneasSprite: HTMLImageElement | null = null;

function getSynergySprite(kind: 'YVELTAL' | 'XERNEAS'): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (kind === 'YVELTAL') {
    if (!cachedYveltalSprite) {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/717.png';
      cachedYveltalSprite = img;
    }
    return cachedYveltalSprite.complete && cachedYveltalSprite.naturalWidth > 0
      ? cachedYveltalSprite
      : null;
  }
  if (!cachedXerneasSprite) {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => {
      if (!img.dataset.fb) {
        img.dataset.fb = '1';
        img.src = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/716-active.png';
      }
    };
    img.src = 'https://play.pokemonshowdown.com/sprites/gen5ani/xerneas.gif';
    cachedXerneasSprite = img;
  }
  return cachedXerneasSprite.complete && cachedXerneasSprite.naturalWidth > 0
    ? cachedXerneasSprite
    : null;
}

function drawYveltalActor(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha: number,
  t: number,
  faceRight = false
) {
  if (alpha <= 0.02) return;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.globalAlpha = clamp01(alpha);

  const aura = c.createRadialGradient(0, 0, 8, 0, 0, 76);
  aura.addColorStop(0, 'rgba(220,38,38,0.72)');
  aura.addColorStop(0.55, 'rgba(127,29,29,0.34)');
  aura.addColorStop(1, 'transparent');
  c.fillStyle = aura;
  c.beginPath();
  c.arc(0, 0, 76, 0, Math.PI * 2);
  c.fill();

  if (faceRight) c.scale(-1, 1);

  const img = getSynergySprite('YVELTAL');
  if (img) {
    c.drawImage(img, -54, -54, 108, 108);
  } else {
    const flap = Math.sin(t * 14) * 10;
    c.fillStyle = '#09090b';
    c.strokeStyle = '#dc2626';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 12);
    c.lineTo(-56, -24 + flap);
    c.lineTo(-22, -4);
    c.lineTo(0, -28);
    c.lineTo(22, -4);
    c.lineTo(56, -24 + flap);
    c.closePath();
    c.fill();
    c.stroke();
  }
  c.restore();
}

function drawXerneasActor(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha: number,
  faceRight = false
) {
  if (alpha <= 0.02) return;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.globalAlpha = clamp01(alpha);

  const aura = c.createRadialGradient(0, 0, 8, 0, 0, 80);
  aura.addColorStop(0, 'rgba(254,240,138,0.8)');
  aura.addColorStop(0.45, 'rgba(52,211,153,0.45)');
  aura.addColorStop(1, 'transparent');
  c.fillStyle = aura;
  c.beginPath();
  c.arc(0, 0, 80, 0, Math.PI * 2);
  c.fill();

  if (faceRight) c.scale(-1, 1);

  const img = getSynergySprite('XERNEAS');
  if (img) {
    c.drawImage(img, -54, -54, 108, 108);
  } else {
    c.fillStyle = '#10b981';
    c.strokeStyle = '#fde047';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(0, 10, 20, 28, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(-6, -12);
    c.lineTo(-34, -44);
    c.moveTo(6, -12);
    c.lineTo(34, -44);
    c.stroke();
  }
  c.restore();
}

export function runYveltalSkyEventFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  anchorPt: Point,
  mode: 'DESCEND' | 'ASCEND',
  faceRight = true
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    void getSynergySprite('YVELTAL');
    activeFxCount++;
    const dur = mode === 'DESCEND' ? 920 : 760;
    let lastNow = performance.now();
    let el = 0;
    const midPt: Point = { x: clamp01((anchorPt.x + W * 0.5) * 0.5 / W) * W, y: H * 0.36 };
    const skyPt: Point = { x: faceRight ? W * 0.42 : W * 0.58, y: -56 };

    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * getBattleSpeed();
      const t = Math.min(1, el / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      const prog = mode === 'DESCEND' ? easeOutExpo(t) : easeInOutCubic(t);
      const yx = mode === 'DESCEND' ? lerp(skyPt.x, midPt.x, prog) : lerp(midPt.x, skyPt.x, prog);
      const yy = mode === 'DESCEND' ? lerp(skyPt.y, midPt.y, prog) : lerp(midPt.y, skyPt.y, prog);
      const yScale = mode === 'DESCEND' ? lerp(0.55, 1.18, prog) : lerp(1.18, 0.45, prog);
      const yAlpha = mode === 'DESCEND' ? clamp01(t * 2.5) : clamp01((1 - t) * 2.2);

      // Dark-crimson sky veil when Yveltal spreads wings
      c.fillStyle = `rgba(18, 3, 7, ${Math.sin(t * Math.PI) * 0.38})`;
      c.fillRect(0, 0, W, H);

      // Feather / dark ember trails
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + t * 4.5;
        const rad = 24 + (i % 4) * 18 + Math.sin(t * Math.PI) * 28;
        c.save();
        c.globalAlpha = yAlpha * 0.78;
        c.fillStyle = i % 2 === 0 ? '#09090b' : '#dc2626';
        c.beginPath();
        c.ellipse(
          yx + Math.cos(ang) * rad,
          yy + Math.sin(ang) * rad * 0.65,
          6,
          2.6,
          ang,
          0,
          Math.PI * 2
        );
        c.fill();
        c.restore();
      }

      drawYveltalActor(c, yx, yy, yScale, yAlpha, t, faceRight);

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

export function runYveltalDoomSphereFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  targetPt: Point,
  onHit: () => void,
  faceRight = true
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    const c = cv.getContext('2d');
    if (!c) {
      onHit();
      res();
      return;
    }
    void getSynergySprite('YVELTAL');
    activeFxCount++;
    const dur = 1780;
    let lastNow = performance.now();
    let el = 0;
    let hitDone = false;
    const hoverPt: Point = { x: faceRight ? W * 0.4 : W * 0.6, y: H * 0.23 };

    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * getBattleSpeed();
      const t = Math.min(1, el / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      // Deep apocalyptic crimson-obsidian void backdrop
      c.fillStyle = `rgba(10, 1, 4, ${Math.sin(t * Math.PI) * 0.68})`;
      c.fillRect(0, 0, W, H);

      // Radial focus speedlines when beam strikes
      if (t >= 0.72) {
        drawRadialFocusLines(c, targetPt.x, targetPt.y, W, H, t, '#dc2626', '#fecaca', 40, Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.75);
      }

      // Phase 1 (0 -> 0.24): Yveltal descends from sky with dark oblivion feathers -> ascends (0.82 -> 1.0)
      const yx = hoverPt.x;
      let yy = hoverPt.y;
      let yAlpha = 1;
      if (t < 0.24) {
        const p = easeOutExpo(t / 0.24);
        yy = lerp(-56, hoverPt.y, p);
        yAlpha = clamp01(p * 1.4);
      } else if (t > 0.82) {
        const p = easeInOutCubic((t - 0.82) / 0.18);
        yy = lerp(hoverPt.y, -60, p);
        yAlpha = clamp01(1 - p * 1.25);
      }

      // Swirling oblivion feathers around Yveltal
      for (let f = 0; f < 10; f++) {
        const fa = (f / 10) * Math.PI * 2 + t * 5.2;
        const fr = 42 + (f % 3) * 16;
        c.save();
        c.globalAlpha = yAlpha * 0.82;
        c.fillStyle = f % 2 === 0 ? '#09090b' : '#dc2626';
        c.beginPath();
        c.ellipse(yx + Math.cos(fa) * fr, yy + Math.sin(fa) * fr * 0.56, 8, 3, fa, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      drawYveltalActor(c, yx, yy, 1.18, yAlpha, t, faceRight);

      // Phase 2 (0.2 -> 0.46): Doom Sphere + Crimson Oblivion Ribbons launch to target
      // Phase 3 (0.46 -> 0.76): Singularity compresses inward with crackling crimson-black bolts & gravity rings
      if (t >= 0.2 && t < 0.76) {
        let sx = hoverPt.x;
        let sy = hoverPt.y + 8;
        let rad = 36;
        if (t < 0.46) {
          const fly = easeOutCubic((t - 0.2) / 0.26);
          sx = lerp(hoverPt.x, targetPt.x, fly);
          sy = lerp(hoverPt.y + 8, targetPt.y - 6, fly);
          rad = lerp(24, 46, fly);
          drawAnimeRibbon(c, hoverPt.x, hoverPt.y + 8, sx, sy, 1, 20, 6, t * 24, 14, '#991b1b', '#fecaca', 0.92);
        } else {
          const shrink = (t - 0.46) / 0.3;
          sx = targetPt.x;
          sy = targetPt.y - 6;
          rad = lerp(46, 5, easeInOutCubic(shrink));

          // Swirling accretion ribbons spiraling into singularity
          for (let k = 0; k < 6; k++) {
            const aa = (k / 6) * Math.PI * 2 + t * 8;
            const rIn = (1 - shrink * 0.8) * 115;
            drawAnimeRibbon(
              c,
              sx + Math.cos(aa) * rIn,
              sy + Math.sin(aa) * rIn * 0.78,
              sx,
              sy,
              1,
              14,
              5,
              t * 20 + k,
              7,
              k % 2 === 0 ? '#dc2626' : '#09090b',
              '#fca5a5',
              0.9
            );
          }

          // Twin contracting gravity rings & dark-crimson lightning crackles
          c.save();
          c.strokeStyle = `rgba(239, 68, 68, ${0.9 * (1 - shrink * 0.25)})`;
          c.lineWidth = 3.2;
          c.beginPath();
          c.arc(sx, sy, Math.max(10, (1 - shrink) * 96), 0, Math.PI * 2);
          c.stroke();
          c.strokeStyle = `rgba(254, 202, 202, ${0.75 * (1 - shrink * 0.25)})`;
          c.lineWidth = 1.6;
          c.beginPath();
          c.arc(sx, sy, Math.max(6, (1 - shrink) * 64), 0, Math.PI * 2);
          c.stroke();
          c.restore();

          const fl = Math.floor(t * 32);
          for (let b = 0; b < 4; b++) {
            const ba = (b / 4) * Math.PI * 2 + t * 11;
            drawAnimeBolt(
              c,
              sx,
              sy,
              sx + Math.cos(ba) * (76 * (1 - shrink * 0.5)),
              sy + Math.sin(ba) * (62 * (1 - shrink * 0.5)),
              18,
              5,
              '#fecaca',
              '#dc2626',
              2.6,
              fl + b * 3,
              1
            );
          }
        }

        const glow = c.createRadialGradient(sx, sy, Math.max(1, rad * 0.18), sx, sy, rad * 2.2);
        glow.addColorStop(0, 'rgba(239, 68, 68, 0.96)');
        glow.addColorStop(0.5, 'rgba(127, 29, 29, 0.55)');
        glow.addColorStop(1, 'transparent');
        c.fillStyle = glow;
        c.beginPath();
        c.arc(sx, sy, rad * 2.2, 0, Math.PI * 2);
        c.fill();

        c.beginPath();
        c.arc(sx, sy, rad, 0, Math.PI * 2);
        c.fillStyle = '#050105';
        c.fill();
        c.strokeStyle = '#ef4444';
        c.lineWidth = 3.5;
        c.stroke();
      }

      // Phase 4 (0.76 -> 1.0): Colossal Oblivion Pillar + Shattering Abyss Shards + Shockwave
      if (t >= 0.76) {
        if (!hitDone) {
          hitDone = true;
          onHit();
        }
        const bt = (t - 0.76) / 0.24;
        const beamEnv = Math.sin(bt * Math.PI);
        const beamW = (1 - bt * 0.3) * 62;

        if (bt < 0.24) {
          c.fillStyle = `rgba(220, 38, 38, ${(1 - bt / 0.24) * 0.42})`;
          c.fillRect(0, 0, W, H);
        }

        c.save();
        c.globalAlpha = clamp01(beamEnv * 1.15);
        const grad = c.createLinearGradient(targetPt.x - beamW, 0, targetPt.x + beamW, 0);
        grad.addColorStop(0, 'transparent');
        grad.addColorStop(0.2, '#7f1d1d');
        grad.addColorStop(0.38, '#dc2626');
        grad.addColorStop(0.5, '#09090b');
        grad.addColorStop(0.62, '#dc2626');
        grad.addColorStop(0.8, '#7f1d1d');
        grad.addColorStop(1, 'transparent');
        c.fillStyle = grad;
        c.fillRect(targetPt.x - beamW, 0, beamW * 2, targetPt.y + 30);

        // Razor bright inner crimson rim lines along the beam
        c.strokeStyle = '#fecaca';
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(targetPt.x - beamW * 0.24, 0);
        c.lineTo(targetPt.x - beamW * 0.24, targetPt.y + 20);
        c.moveTo(targetPt.x + beamW * 0.24, 0);
        c.lineTo(targetPt.x + beamW * 0.24, targetPt.y + 20);
        c.stroke();
        c.restore();

        const expRad = 28 + easeOutExpo(bt) * 158;
        const expGrad = c.createRadialGradient(targetPt.x, targetPt.y, 6, targetPt.x, targetPt.y, expRad);
        expGrad.addColorStop(0, `rgba(254, 202, 202, ${beamEnv})`);
        expGrad.addColorStop(0.32, `rgba(220, 38, 38, ${beamEnv * 0.94})`);
        expGrad.addColorStop(0.68, `rgba(24, 4, 9, ${beamEnv * 0.82})`);
        expGrad.addColorStop(1, 'transparent');
        c.fillStyle = expGrad;
        c.beginPath();
        c.arc(targetPt.x, targetPt.y, expRad, 0, Math.PI * 2);
        c.fill();

        drawAnimeBurst(c, targetPt.x, targetPt.y, 235 * beamEnv, '#dc2626', '#fecaca', 13, 22, beamEnv);
        drawShockArcs(c, targetPt.x, targetPt.y + 12, 24 + bt * 175, 12 + bt * 68, 0, '#ef4444', 9 * (1 - bt * 0.3), beamEnv, 7, 4);
        drawShockArcs(c, targetPt.x, targetPt.y + 8, 16 + bt * 130, 8 + bt * 52, 0.25, '#09090b', 7 * (1 - bt * 0.3), beamEnv, 6, 8);

        for (let s = 0; s < 12; s++) {
          const sa = (s / 12) * Math.PI * 2 + 0.2;
          const sr = 24 + easeOutExpo(bt) * 145;
          drawFacetedShard(
            c,
            targetPt.x + Math.cos(sa) * sr,
            targetPt.y + Math.sin(sa) * sr * 0.78,
            32 * (1 - bt * 0.35),
            11 * (1 - bt * 0.35),
            sa + Math.PI * 0.5,
            '#18181b',
            '#dc2626',
            '#fecaca',
            beamEnv
          );
        }
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2 + bt * 1.6;
          drawAnimePlume(
            c,
            targetPt.x + Math.cos(pa) * (20 + bt * 65),
            targetPt.y + Math.sin(pa) * (14 + bt * 42),
            24 * (0.7 + bt * 0.4),
            '#09090b',
            '#dc2626',
            beamEnv * 0.8,
            p * 4 + 3
          );
        }

        const amp = 13 * (1 - bt);
        arenaEl.style.transform = `translate(${(Math.sin(bt * 95) * amp).toFixed(1)}px, ${(Math.cos(bt * 115) * amp * 0.65).toFixed(1)}px)`;
      } else {
        arenaEl.style.transform = '';
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        arenaEl.style.transform = '';
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

export function runXerneasWorldTreeFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  anchorPt: Point,
  faceRight = true
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    void getSynergySprite('XERNEAS');
    activeFxCount++;
    const dur = 1150;
    let lastNow = performance.now();
    let el = 0;
    const startPt: Point = { x: faceRight ? -46 : W + 46, y: H * 0.44 };
    const endPt: Point = { x: clamp01((anchorPt.x + W * 0.5) * 0.5 / W) * W, y: H * 0.42 };

    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * getBattleSpeed();
      const t = Math.min(1, el / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      const moveT = easeOutExpo(Math.min(1, t / 0.58));
      const xx = lerp(startPt.x, endPt.x, moveT);
      const xy = lerp(startPt.y, endPt.y, moveT) - Math.sin(moveT * Math.PI) * 18;
      const alpha = t < 0.72 ? clamp01(t * 3.5) : clamp01((1 - t) / 0.28);

      // Emerald & prism life aura veil
      c.fillStyle = `rgba(16, 185, 129, ${Math.sin(t * Math.PI) * 0.24})`;
      c.fillRect(0, 0, W, H);

      if (t >= 0.42) {
        const waveT = (t - 0.42) / 0.58;
        c.save();
        c.globalAlpha = clamp01((1 - waveT) * 0.9);
        c.strokeStyle = '#34d399';
        c.lineWidth = 6 * (1 - waveT * 0.4);
        c.beginPath();
        c.arc(endPt.x, endPt.y, 24 + easeOutExpo(waveT) * 220, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = '#fde047';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(endPt.x, endPt.y, 16 + easeOutCubic(waveT) * 170, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      drawXerneasActor(c, xx, xy, lerp(0.85, 1.18, moveT), alpha, faceRight);

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

export function runXerneasLifeHealFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  targetPt: Point
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    activeFxCount++;
    const dur = 1400;
    let lastNow = performance.now();
    let el = 0;

    const prismCols = ['#34d399', '#fde047', '#38bdf8', '#f472b6', '#a78bfa', '#fb923c', '#ecfdf5'];
    const motes = Array.from({ length: 36 }, (_, i) => {
      const ang = (i / 36) * Math.PI * 2 + (i % 4) * 0.35;
      const dist = 105 + (i % 6) * 32;
      return {
        sx: targetPt.x + Math.cos(ang) * dist,
        sy: targetPt.y + Math.sin(ang) * dist * 0.74 - 24,
        delay: (i % 8) * 0.03,
        r: 7 + (i % 4) * 2.2,
        col: prismCols[i % prismCols.length],
      };
    });

    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(64, now - lastNow));
      lastNow = now;
      el += dt * getBattleSpeed();
      const t = Math.min(1, el / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      c.save();
      c.globalCompositeOperation = 'lighter';

      // Soft World-Tree sacred emerald-gold canopy veil & light beams
      const veilA = Math.sin(t * Math.PI);
      c.fillStyle = `rgba(16, 185, 129, ${veilA * 0.18})`;
      c.fillRect(0, 0, W, H);
      for (let b = -2; b <= 2; b++) {
        const bxTop = targetPt.x + b * 48;
        const beamGrad = c.createLinearGradient(bxTop, 0, targetPt.x + b * 14, targetPt.y + 34);
        beamGrad.addColorStop(0, `rgba(254, 240, 138, ${veilA * 0.24})`);
        beamGrad.addColorStop(0.55, `rgba(52, 211, 153, ${veilA * 0.18})`);
        beamGrad.addColorStop(1, 'transparent');
        c.fillStyle = beamGrad;
        c.beginPath();
        c.moveTo(bxTop - 16, 0);
        c.lineTo(bxTop + 16, 0);
        c.lineTo(targetPt.x + b * 24 + 28, targetPt.y + 36);
        c.lineTo(targetPt.x + b * 24 - 28, targetPt.y + 36);
        c.closePath();
        c.fill();
      }

      // Sacred Sanctuary Mandala beneath healed Pokémon
      drawMagicSeal(c, targetPt.x, targetPt.y + 24, 74 + t * 52, 0.42, t * 2.8, '#34d399', '#fef08a', 12, veilA * 0.92);

      // Phase 1 (0 -> 0.58): Prismatic seven-color life ribbons & starlight blossoms spiral inward
      if (t < 0.65) {
        const spFade = t > 0.48 ? 1 - (t - 0.48) / 0.17 : 1;
        for (let r = 0; r < 6; r++) {
          const ra = (r / 6) * Math.PI * 2 + t * 4.5;
          drawAnimeRibbon(
            c,
            targetPt.x + Math.cos(ra) * 145 * (1 - t * 0.7),
            targetPt.y - 44 + Math.sin(ra) * 78 * (1 - t * 0.7),
            targetPt.x,
            targetPt.y,
            1,
            18,
            6,
            t * 16 + r,
            9,
            prismCols[r % prismCols.length],
            '#ffffff',
            veilA * spFade * 0.85
          );
        }
      }

      for (const m of motes) {
        const localT = clamp01((t - m.delay) / 0.56);
        if (localT <= 0 || localT >= 1) continue;
        const p = easeInOutCubic(localT);
        const mx = lerp(m.sx, targetPt.x, p) + Math.sin(p * Math.PI * 2) * 18 * (1 - p);
        const my = lerp(m.sy, targetPt.y, p) - Math.sin(p * Math.PI) * 20;
        drawIceCrystalStar(c, mx, my, m.r * (1.1 - p * 0.35), p * 5, m.col, '#ffffff', Math.sin(localT * Math.PI) * 0.95);
      }

      // Phase 2 (0.52 -> 1.0): Grand Rainbow-Emerald Geomancy Wave + Ascending Life Blossoms
      if (t >= 0.52) {
        const wt = (t - 0.52) / 0.48;
        const exp = easeOutExpo(wt);
        const wAlpha = clamp01((1 - wt) * 1.18);

        const glow = c.createRadialGradient(
          targetPt.x,
          targetPt.y,
          10,
          targetPt.x,
          targetPt.y,
          52 + exp * 255
        );
        glow.addColorStop(0, `rgba(254, 249, 195, ${wAlpha * 0.92})`);
        glow.addColorStop(0.35, `rgba(52, 211, 153, ${wAlpha * 0.75})`);
        glow.addColorStop(0.7, `rgba(56, 189, 248, ${wAlpha * 0.4})`);
        glow.addColorStop(1, 'transparent');
        c.globalAlpha = 1;
        c.fillStyle = glow;
        c.beginPath();
        c.arc(targetPt.x, targetPt.y, 52 + exp * 255, 0, Math.PI * 2);
        c.fill();

        c.globalAlpha = wAlpha;
        c.strokeStyle = '#10b981';
        c.lineWidth = 10 * (1 - wt * 0.45);
        c.beginPath();
        c.arc(targetPt.x, targetPt.y, 22 + exp * 245, 0, Math.PI * 2);
        c.stroke();

        c.strokeStyle = '#fde047';
        c.lineWidth = 5 * (1 - wt * 0.35);
        c.beginPath();
        c.arc(targetPt.x, targetPt.y, 16 + easeOutCubic(wt) * 200, 0, Math.PI * 2);
        c.stroke();

        for (let k = 0; k < 14; k++) {
          const ba = (k / 14) * Math.PI * 2 + wt * 1.2;
          const br = 24 + exp * 185;
          drawIceCrystalStar(
            c,
            targetPt.x + Math.cos(ba) * br,
            targetPt.y + Math.sin(ba) * br * 0.76 - wt * 28,
            16 * (1 - wt * 0.4),
            ba + wt * 4,
            prismCols[k % prismCols.length],
            '#ffffff',
            wAlpha
          );
        }
        drawAnimeBurst(c, targetPt.x, targetPt.y, 245 * Math.sin(wt * Math.PI), '#34d399', '#fef9c3', 19, 20, wAlpha * 0.85);
      }

      c.restore();

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

export function runIncarnatePactFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  targetPt: Point,
  kind: 'PAR' | 'CONFUSE' | 'PSN'
): Promise<void> {
  return new Promise((res) => {
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    const W = arenaEl.offsetWidth || 860;
    const H = arenaEl.offsetHeight || 400;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.width = `${W}px`;
    cv.style.height = `${H}px`;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    activeFxCount++;
    const cloudX = targetPt.x;
    const cloudY = Math.max(44, targetPt.y - 96);
    const dur = kind === 'PAR' ? 1420 : kind === 'CONFUSE' ? 1450 : 1480;
    let el = 0;
    let last = performance.now();

    const cloudPuffs = [
      { dx: -44, dy: 8, r: 28 },
      { dx: -18, dy: -6, r: 34 },
      { dx: 16, dy: -8, r: 35 },
      { dx: 44, dy: 7, r: 27 },
      { dx: 0, dy: 10, r: 32 },
    ];

    const acidDrops = Array.from({ length: 42 }, (_, i) => ({
      offsetX: ((hash(i * 7.3) - 0.5) * 116),
      phase: hash(i * 13.7),
      speed: 2.1 + hash(i * 5.9) * 1.4,
      len: 16 + hash(i * 11.1) * 18,
      w: 2.0 + hash(i * 3.1) * 1.6,
    }));

    const windShards = Array.from({ length: 18 }, (_, i) => ({
      a0: (i / 18) * Math.PI * 2,
      rad: 26 + hash(i * 9.7) * 76,
      r: 8 + hash(i * 4.3) * 10,
      spd: 5.5 + hash(i * 6.1) * 4.5,
    }));

    const frame = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      el += dt * getBattleSpeed();
      const t = clamp01(el / dur);

      c.clearRect(0, 0, W, H);
      c.save();

      // Atmospheric darkening
      const darkVeil = Math.sin(Math.min(1, t * 1.05) * Math.PI);
      c.globalAlpha = darkVeil * (kind === 'PAR' ? 0.34 : 0.28);
      c.fillStyle = kind === 'PSN' ? '#1e0b2e' : kind === 'CONFUSE' ? '#072226' : '#0b1224';
      c.fillRect(0, 0, W, H);

      // Cloud enter (0..0.24), linger, exit (0.85..1.0)
      const cloudIn = easeOutCubic(clamp01(t / 0.24));
      const cloudOut = t > 0.85 ? 1 - clamp01((t - 0.85) / 0.15) : 1;
      const cloudAlpha = cloudIn * cloudOut;
      const cloudScale = 0.6 + 0.4 * cloudIn;

      const rimCol =
        kind === 'PAR' ? '#fde047' : kind === 'CONFUSE' ? '#2dd4bf' : '#d946ef';

      // Thundercloud above opponent
      c.save();
      c.translate(cloudX, cloudY + Math.sin(t * 9) * 2.5);
      c.scale(cloudScale, cloudScale);
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < cloudPuffs.length; i++) {
          const pf = cloudPuffs[i];
          c.globalAlpha = cloudAlpha * (pass === 0 ? 0.92 : pass === 1 ? 0.72 : 0.45);
          c.fillStyle =
            pass === 0
              ? kind === 'PSN'
                ? '#2e1065'
                : '#0f172a'
              : pass === 1
                ? kind === 'PSN'
                  ? '#4c1d95'
                  : '#1e293b'
                : rimCol;
          c.beginPath();
          c.arc(
            pf.dx,
            pass === 2 ? pf.dy + 6 : pf.dy,
            pass === 2 ? pf.r * 0.65 : pass === 1 ? pf.r * 0.88 : pf.r,
            0,
            Math.PI * 2
          );
          c.fill();
        }
      }
      c.restore();

      // Effect phase (0.22 -> 0.96)
      if (t >= 0.22) {
        const et = clamp01((t - 0.22) / 0.74);

        if (kind === 'PAR') {
          // Massive screen flash + colossal jagged lightning bolt
          const strikeEnv = et < 0.18 ? easeOutExpo(et / 0.18) : clamp01(1 - (et - 0.18) / 0.82);
          if (et < 0.35) {
            c.globalAlpha = (1 - et / 0.35) * 0.52;
            c.fillStyle = '#fef08a';
            c.fillRect(0, 0, W, H);
          }

          // Multi-segment colossal main bolt + side forks
          const segs = 10;
          const jitterSeed = Math.floor(el / 36);
          const pts: Point[] = [];
          for (let s = 0; s <= segs; s++) {
            const p = s / segs;
            const bx = lerp(cloudX, targetPt.x, p) + (s === 0 || s === segs ? 0 : (hash(jitterSeed * 3.7 + s * 11.3) - 0.5) * 34);
            const by = lerp(cloudY + 12, targetPt.y + 18, p);
            pts.push({ x: bx, y: by });
          }

          c.save();
          c.globalCompositeOperation = 'lighter';
          c.lineJoin = 'round';
          c.lineCap = 'round';

          // Huge golden outer glow pillar
          c.globalAlpha = strikeEnv * 0.65;
          c.strokeStyle = '#facc15';
          c.lineWidth = 30 * (0.65 + 0.35 * strikeEnv);
          c.beginPath();
          pts.forEach((pt, idx) => (idx === 0 ? c.moveTo(pt.x, pt.y) : c.lineTo(pt.x, pt.y)));
          c.stroke();

          // Bright electric cyan halo
          c.globalAlpha = strikeEnv * 0.85;
          c.strokeStyle = '#fef08a';
          c.lineWidth = 17 * (0.6 + 0.4 * strikeEnv);
          c.beginPath();
          pts.forEach((pt, idx) => (idx === 0 ? c.moveTo(pt.x, pt.y) : c.lineTo(pt.x, pt.y)));
          c.stroke();

          // White-hot core
          c.globalAlpha = strikeEnv;
          c.strokeStyle = '#ffffff';
          c.lineWidth = 7;
          c.beginPath();
          pts.forEach((pt, idx) => (idx === 0 ? c.moveTo(pt.x, pt.y) : c.lineTo(pt.x, pt.y)));
          c.stroke();

          // 4 terrifying jagged lightning branches
          c.lineWidth = 4.5;
          c.strokeStyle = '#fde047';
          for (let b = 0; b < 4; b++) {
            const branchIdx = 2 + b * 2;
            const origin = pts[Math.min(pts.length - 2, branchIdx)];
            const dir = b % 2 === 0 ? -1 : 1;
            c.globalAlpha = strikeEnv * 0.88;
            c.beginPath();
            c.moveTo(origin.x, origin.y);
            const midBx = origin.x + dir * (28 + hash(b * 5 + jitterSeed) * 26);
            const midBy = origin.y + 24;
            const endBx = midBx + dir * (24 + hash(b * 9 + jitterSeed) * 24);
            const endBy = midBy + 32;
            c.lineTo(midBx, midBy);
            c.lineTo(endBx, endBy);
            c.stroke();
          }
          c.restore();

          // Impact burst & ground shock rings
          drawAnimeBurst(
            c,
            targetPt.x,
            targetPt.y + 8,
            185 * (0.45 + 0.55 * strikeEnv),
            '#facc15',
            '#ffffff',
            jitterSeed + 3,
            16,
            strikeEnv * 0.95
          );
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = strikeEnv * 0.85;
          c.strokeStyle = '#fde047';
          c.lineWidth = 4;
          c.beginPath();
          c.ellipse(targetPt.x, targetPt.y + 28, 30 + et * 115, 10 + et * 32, 0, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        } else if (kind === 'CONFUSE') {
          // Giant razor-sharp swirling typhoon
          const env = Math.sin(et * Math.PI);
          c.save();
          c.globalCompositeOperation = 'lighter';
          // Towering funnel vortex rings from target up to cloud
          for (let ring = 0; ring < 14; ring++) {
            const f = ring / 13;
            const ry = lerp(targetPt.y + 34, cloudY + 12, f);
            const baseR = lerp(24, 96, Math.pow(f, 0.85));
            const wobbleX = Math.sin(et * 18 - f * 7) * (10 + f * 16);
            c.globalAlpha = env * (0.35 + (ring % 2) * 0.3);
            c.strokeStyle = ring % 3 === 0 ? '#a7f3d0' : ring % 2 === 0 ? '#2dd4bf' : '#38bdf8';
            c.lineWidth = 3.5 + (1 - f) * 2.5;
            c.beginPath();
            c.ellipse(targetPt.x + wobbleX, ry, baseR, Math.max(7, baseR * 0.3), 0, 0, Math.PI * 2);
            c.stroke();
          }
          c.restore();

          // Giant razor-sharp gale crescent slashes carving through target
          for (let s = 0; s < 6; s++) {
            const ang = (s / 6) * Math.PI * 2 + et * 9.5;
            const rad = 54 + (s % 3) * 28;
            drawAnimeSlashArc(
              c,
              targetPt.x + Math.sin(et * 14 + s) * 14,
              targetPt.y - 12 + (s - 2.5) * 12,
              rad,
              ang,
              Math.PI * 0.72,
              14,
              Math.sin(et * Math.PI),
              s % 2 === 0 ? '#2dd4bf' : '#67e8f9',
              '#ffffff',
              0.42
            );
          }

          // Orbiting sharp wind debris blades
          for (const ws of windShards) {
            const a = ws.a0 + et * ws.spd * 2.2;
            const sx = targetPt.x + Math.cos(a) * ws.rad * (0.7 + 0.4 * env);
            const sy = targetPt.y - 18 + Math.sin(a) * ws.rad * 0.42;
            drawIceCrystalStar(
              c,
              sx,
              sy,
              ws.r * env,
              a * 2,
              '#34d399',
              '#ecfeff',
              env * 0.85
            );
          }
        } else {
          // Heavy pouring purple acid rain + toxic splashes
          const env = et < 0.15 ? et / 0.15 : et > 0.85 ? (1 - et) / 0.15 : 1;
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (let i = 0; i < acidDrops.length; i++) {
            const drop = acidDrops[i];
            const cycle = (drop.phase + et * drop.speed) % 1;
            const startX = cloudX + drop.offsetX;
            const endX = targetPt.x + drop.offsetX * 1.08 - 14;
            const startY = cloudY + 14;
            const endY = targetPt.y + 38;
            const rx = lerp(startX, endX, cycle);
            const ry = lerp(startY, endY, cycle);

            c.globalAlpha = env * 0.9;
            c.strokeStyle = i % 3 === 0 ? '#e879f9' : i % 2 === 0 ? '#a855f7' : '#c084fc';
            c.lineWidth = drop.w;
            c.beginPath();
            c.moveTo(rx, ry);
            c.lineTo(rx - 4, ry + drop.len);
            c.stroke();

            // Splash droplet ring when hitting near bottom
            if (cycle > 0.86) {
              const sp = (cycle - 0.86) / 0.14;
              c.globalAlpha = env * (1 - sp) * 0.85;
              c.strokeStyle = '#d946ef';
              c.lineWidth = 2;
              c.beginPath();
              c.ellipse(rx, endY, 4 + sp * 14, 2 + sp * 5, 0, 0, Math.PI * 2);
              c.stroke();
            }
          }

          // Toxic purple puddle glow beneath opponent
          c.globalAlpha = env * 0.42;
          c.fillStyle = '#9333ea';
          c.beginPath();
          c.ellipse(targetPt.x, targetPt.y + 32, 68 * env, 18 * env, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      }

      c.restore();
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

function drawSpinningWaterShuriken(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  alpha: number,
  giantOrange = false
): void {
  if (alpha <= 0.01 || radius <= 1) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha = clamp01(alpha);
  c.globalCompositeOperation = 'lighter';

  // Outer aura ring
  const ringGrad = c.createRadialGradient(0, 0, radius * 0.2, 0, 0, radius * 1.28);
  if (giantOrange) {
    ringGrad.addColorStop(0, 'rgba(255,255,255,0.92)');
    ringGrad.addColorStop(0.35, 'rgba(251,146,60,0.85)');
    ringGrad.addColorStop(0.7, 'rgba(56,189,248,0.55)');
    ringGrad.addColorStop(1, 'rgba(14,165,233,0)');
  } else {
    ringGrad.addColorStop(0, 'rgba(224,242,254,0.92)');
    ringGrad.addColorStop(0.5, 'rgba(56,189,248,0.75)');
    ringGrad.addColorStop(1, 'rgba(2,132,199,0)');
  }
  c.fillStyle = ringGrad;
  c.beginPath();
  c.arc(0, 0, radius * 1.25, 0, Math.PI * 2);
  c.fill();

  // 4-point hydro shuriken blades
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i * Math.PI) / 2);
    c.fillStyle = giantOrange ? '#f97316' : '#0ea5e9';
    c.beginPath();
    c.moveTo(0, -radius * 0.2);
    c.quadraticCurveTo(radius * 0.42, -radius * 0.56, radius, 0);
    c.quadraticCurveTo(radius * 0.36, radius * 0.2, 0, radius * 0.2);
    c.closePath();
    c.fill();

    c.fillStyle = giantOrange ? '#fef08a' : '#e0f2fe';
    c.beginPath();
    c.moveTo(radius * 0.14, -radius * 0.08);
    c.quadraticCurveTo(radius * 0.42, -radius * 0.28, radius * 0.86, 0);
    c.quadraticCurveTo(radius * 0.38, radius * 0.09, radius * 0.14, radius * 0.08);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Glowing core hub
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawAshGreninjaCloneSilhouette(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha: number,
  pulse: number
): void {
  if (alpha <= 0.02) return;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.globalAlpha = clamp01(alpha);
  c.globalCompositeOperation = 'lighter';

  // Glowing aqua aura halo
  const halo = c.createRadialGradient(0, -4, 4, 0, -4, 34);
  halo.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
  halo.addColorStop(0.55, 'rgba(14, 165, 233, 0.34)');
  halo.addColorStop(1, 'rgba(2, 132, 199, 0)');
  c.fillStyle = halo;
  c.beginPath();
  c.arc(0, -4, 34, 0, Math.PI * 2);
  c.fill();

  // Ash-Greninja crimson head-fins + aqua ninja body silhouette
  c.fillStyle = '#0284c7';
  c.beginPath();
  c.ellipse(0, 6, 16, 14, 0, 0, Math.PI * 2);
  c.fill();

  // Side ninja cheeks / crimson crest
  c.fillStyle = '#ef4444';
  c.beginPath();
  c.moveTo(-4, -14);
  c.lineTo(-22, -26 - pulse * 2);
  c.lineTo(-10, -4);
  c.closePath();
  c.fill();

  c.beginPath();
  c.moveTo(4, -14);
  c.lineTo(22, -26 - pulse * 2);
  c.lineTo(10, -4);
  c.closePath();
  c.fill();

  // Sharp cyan ear-fins & water scarf
  c.fillStyle = '#38bdf8';
  c.beginPath();
  c.moveTo(0, -18);
  c.lineTo(-8, -32);
  c.lineTo(0, -24);
  c.lineTo(8, -32);
  c.closePath();
  c.fill();

  c.strokeStyle = '#bae6fd';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-14, 2);
  c.quadraticCurveTo(-24, 12, -32, 18);
  c.moveTo(14, 2);
  c.quadraticCurveTo(22, 10, 30, 14);
  c.stroke();

  // Glowing eye slit
  c.fillStyle = '#fef08a';
  c.beginPath();
  c.ellipse(5, -6, 4.5, 2, -0.15, 0, Math.PI * 2);
  c.fill();

  c.restore();
}

/**
 * Ash-Greninja (white hand energy sphere) and Sawyer's Sceptile (razor green Leaf Claws)
 * clash 7 rapid times across randomized left, right, and center arena positions with steel-clash sparks.
 */
export function runSawyerShurikenDodgeFx(
  arenaEl: HTMLElement | null,
  cv: HTMLCanvasElement | null,
  ac: Point,
  dc: Point,
  onWave?: (wave: number) => void
): Promise<void> {
  return new Promise((res) => {
    if (!arenaEl || !cv) {
      res();
      return;
    }
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    const dpr = Math.min(1.15, window.devicePixelRatio || 1);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    activeFxCount++;
    const CLASH_COUNT = 7;
    const dur = Math.max(1350, Math.round(2450 / getBattleSpeed()));
    const st = performance.now();

    const midX = (ac.x + dc.x) * 0.5;
    const midY = (ac.y + dc.y) * 0.5 + 4;
    // Randomized Left / Right / Center arena clash coordinates
    const zonePool: Array<[number, number]> = [
      [-118, -28],
      [112, 18],
      [4, -36],
      [-78, 28],
      [94, -22],
      [-26, 22],
      [0, -4],
    ];
    for (let i = zonePool.length - 2; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = zonePool[i];
      zonePool[i] = zonePool[j];
      zonePool[j] = tmp;
    }
    const clashPts: Point[] = zonePool.map(([ox, oy], idx) => ({
      x: Math.max(W * 0.24, Math.min(W * 0.76, midX + ox + (Math.random() - 0.5) * 26)),
      y: Math.max(H * 0.25, Math.min(H * 0.76, midY + oy + (idx === 6 ? 0 : (Math.random() - 0.5) * 18))),
    }));
    const clashFired = Array.from({ length: CLASH_COUNT }, () => false);

    const drawWhiteHandOrb = (x: number, y: number, r: number, a: number) => {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = clamp01(a);
      const og = c.createRadialGradient(x, y, r * 0.12, x, y, r * 1.9);
      og.addColorStop(0, 'rgba(255,255,255,1)');
      og.addColorStop(0.45, 'rgba(248,250,252,0.92)');
      og.addColorStop(0.75, 'rgba(186,230,253,0.45)');
      og.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = og;
      c.beginPath();
      c.arc(x, y, r * 1.9, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(x, y, r * 0.72, 0, Math.PI * 2);
      c.fill();

      c.strokeStyle = '#ffffff';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x, y, r * 1.18, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    };

    const drawGreenClawHand = (x: number, y: number, dirAng: number, scale: number, a: number) => {
      c.save();
      c.translate(x, y);
      c.rotate(dirAng);
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = clamp01(a);
      const offsets = [-11, 0, 11];
      offsets.forEach((oy, idx) => {
        const len = (idx === 1 ? 50 : 40) * scale;
        c.fillStyle = '#22c55e';
        c.beginPath();
        c.moveTo(-12, oy - 3.5);
        c.quadraticCurveTo(len * 0.45, oy - 6, len, oy);
        c.quadraticCurveTo(len * 0.42, oy + 4, -12, oy + 3.5);
        c.closePath();
        c.fill();

        c.fillStyle = '#dcfce7';
        c.beginPath();
        c.moveTo(-6, oy - 1.6);
        c.quadraticCurveTo(len * 0.48, oy - 2.6, len * 0.94, oy);
        c.quadraticCurveTo(len * 0.48, oy + 1.8, -6, oy + 1.6);
        c.closePath();
        c.fill();
      });
      c.restore();
    };

    const frame = (now: number) => {
      const t = clamp01((now - st) / dur);
      c.clearRect(0, 0, W, H);

      const seg = 1 / CLASH_COUNT;
      const curIdx = Math.min(CLASH_COUNT - 1, Math.floor(t * CLASH_COUNT));
      const localT = clamp01((t - curIdx * seg) / seg);
      const cpt = clashPts[curIdx];
      const prevPt = curIdx === 0 ? null : clashPts[curIdx - 1];

      // Approach positions from left/player & right/enemy (or previous clash point)
      const gStart: Point = prevPt ? { x: prevPt.x - 72, y: prevPt.y + 18 } : ac;
      const sStart: Point = prevPt ? { x: prevPt.x + 72, y: prevPt.y - 18 } : dc;

      // 0 -> 0.44 converge to clash point, 0.44 -> 1.00 recoil/rebound apart
      const dashP =
        localT < 0.44
          ? easeOutCubic(localT / 0.44)
          : 1 - easeInOutCubic((localT - 0.44) / 0.56) * 0.52;

      const gx = lerp(gStart.x, cpt.x - 10, dashP);
      const gy = lerp(gStart.y, cpt.y + 4, dashP);
      const sx = lerp(sStart.x, cpt.x + 10, dashP);
      const sy = lerp(sStart.y, cpt.y - 4, dashP);

      // Motion speed streaks for both dueling Pokémon
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = '#38bdf8';
      c.lineWidth = 6;
      c.lineCap = 'round';
      c.globalAlpha = 0.72;
      c.beginPath();
      c.moveTo(lerp(gStart.x, gx, 0.45), lerp(gStart.y, gy, 0.45));
      c.lineTo(gx, gy);
      c.stroke();

      c.strokeStyle = '#4ade80';
      c.beginPath();
      c.moveTo(lerp(sStart.x, sx, 0.45), lerp(sStart.y, sy, 0.45));
      c.lineTo(sx, sy);
      c.stroke();
      c.restore();

      // Silhouettes + Hand Weapons (Ash-Greninja white orb vs Sceptile sharp green claws)
      drawAshGreninjaCloneSilhouette(c, gx, gy, 0.88, 0.92, Math.sin(now * 0.03));
      const gAng = Math.atan2(cpt.y - gStart.y, cpt.x - gStart.x);
      drawWhiteHandOrb(gx + Math.cos(gAng) * 20, gy + Math.sin(gAng) * 20, 15, 0.96);

      // Sceptile emerald dash shadow + sharp green hand claws
      c.save();
      c.translate(sx, sy);
      c.globalAlpha = 0.88;
      c.fillStyle = '#15803d';
      c.beginPath();
      c.ellipse(0, 0, 20, 28, -0.25, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#86efac';
      c.beginPath();
      c.ellipse(4, -8, 9, 14, -0.3, 0, Math.PI * 2);
      c.fill();
      c.restore();
      const sAng = Math.atan2(cpt.y - sStart.y, cpt.x - sStart.x);
      drawGreenClawHand(sx + Math.cos(sAng) * 16, sy + Math.sin(sAng) * 16, sAng, 1.08, 0.98);

      // Trigger impact callback & steel-blade clash sparks for active + overlapping prior clashes
      for (let k = 0; k < CLASH_COUNT; k++) {
        const hitAt = k * seg + seg * 0.42;
        if (t >= hitAt && !clashFired[k]) {
          clashFired[k] = true;
          onWave?.(k);
        }
        const impT = clamp01((t - hitAt) / (seg * 1.15));
        if (impT > 0 && impT < 1) {
          const pHit = clashPts[k];
          const impAlpha = clamp01(1 - impT);

          c.save();
          c.globalCompositeOperation = 'lighter';
          // Metallic sword clash cross-slash flash
          drawGlintStar(c, pHit.x, pHit.y, 72 * (1 - impT * 0.45), k * 0.6 + impT * 1.8, '#ffffff', '#fef08a', impAlpha);
          drawNeedleCut(c, pHit.x - 42, pHit.y - 36, pHit.x + 42, pHit.y + 36, Math.min(1, impT * 2.2), '#fde047', 11, '#ffffff');
          drawNeedleCut(c, pHit.x - 40, pHit.y + 34, pHit.x + 40, pHit.y - 34, Math.min(1, impT * 2.2), '#bae6fd', 11, '#ffffff');

          // Expanding shock ring
          c.globalAlpha = impAlpha * 0.92;
          c.strokeStyle = '#fef9c3';
          c.lineWidth = 4.2 * (1 - impT * 0.6);
          c.beginPath();
          c.arc(pHit.x, pHit.y, 14 + impT * 84, 0, Math.PI * 2);
          c.stroke();

          // Sword-clash radial metal sparks
          for (let sp = 0; sp < 14; sp++) {
            const ang = (sp / 14) * Math.PI * 2 + k * 0.9;
            const d0 = 10 + impT * 42;
            const d1 = d0 + (18 + (sp % 3) * 14) * (1 - impT * 0.4);
            c.strokeStyle = sp % 3 === 0 ? '#ffffff' : sp % 3 === 1 ? '#fde047' : '#fb923c';
            c.lineWidth = 2.6 * impAlpha;
            c.beginPath();
            c.moveTo(pHit.x + Math.cos(ang) * d0, pHit.y + Math.sin(ang) * d0);
            c.lineTo(pHit.x + Math.cos(ang) * d1, pHit.y + Math.sin(ang) * d1);
            c.stroke();
          }
          c.restore();
        }
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

function drawThickOrganicGreenRoot(
  c: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  mx: number,
  my: number,
  ex: number,
  ey: number,
  baseW: number,
  alpha: number,
  seed: number
): void {
  if (alpha <= 0.02) return;
  const segs = 16;
  const leftPts: Point[] = [];
  const rightPts: Point[] = [];
  const spinePts: { x: number; y: number; nx: number; ny: number; hw: number; tx: number; ty: number }[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const iu = 1 - u;
    const x = iu * iu * sx + 2 * iu * u * mx + u * u * ex;
    const y = iu * iu * sy + 2 * iu * u * my + u * u * ey;
    const tx = 2 * iu * (mx - sx) + 2 * u * (ex - mx);
    const ty = 2 * iu * (my - sy) + 2 * u * (ey - my);
    const len = Math.max(0.001, Math.hypot(tx, ty));
    const nx = -ty / len;
    const ny = tx / len;
    // Slight gnarly organic knot bulge every few segments
    const knot = 1 + Math.sin(u * Math.PI * 4 + seed) * 0.09;
    const hw = baseW * 0.5 * (1 - u * 0.66) * knot;
    spinePts.push({ x, y, nx, ny, hw, tx: tx / len, ty: ty / len });
    leftPts.push({ x: x + nx * hw, y: y + ny * hw });
    rightPts.push({ x: x - nx * hw, y: y - ny * hw });
  }

  c.save();
  c.globalAlpha = clamp01(alpha);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Colossal 3D tapered root body with dark forest shadow outline
  c.beginPath();
  c.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length; i++) c.lineTo(leftPts[i].x, leftPts[i].y);
  for (let i = rightPts.length - 1; i >= 0; i--) c.lineTo(rightPts[i].x, rightPts[i].y);
  c.closePath();

  const bodyGrad = c.createLinearGradient(sx, sy, ex, ey);
  bodyGrad.addColorStop(0, '#052e16');
  bodyGrad.addColorStop(0.45, '#14532d');
  bodyGrad.addColorStop(0.85, '#166534');
  bodyGrad.addColorStop(1, '#22c55e');
  c.fillStyle = bodyGrad;
  c.fill();
  c.strokeStyle = '#02150a';
  c.lineWidth = 6;
  c.stroke();

  // Sharp thorny bark spikes & leaves along root flanks
  for (let i = 2; i < segs - 1; i += 2) {
    const sp = spinePts[i];
    const side = (i + seed) % 2 === 0 ? 1 : -1;
    const bx = sp.x + sp.nx * sp.hw * 0.84 * side;
    const by = sp.y + sp.ny * sp.hw * 0.84 * side;
    const tipX = bx + sp.nx * (16 + sp.hw * 0.28) * side + sp.tx * 12;
    const tipY = by + sp.ny * (16 + sp.hw * 0.28) * side + sp.ty * 12;

    c.fillStyle = '#064e3b';
    c.strokeStyle = '#02150a';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(bx - sp.tx * 8, by - sp.ty * 8);
    c.lineTo(tipX, tipY);
    c.lineTo(bx + sp.tx * 8, by + sp.ty * 8);
    c.closePath();
    c.fill();
    c.stroke();

    if (i % 4 === 0) {
      drawOrganicBlade(c, tipX, tipY, 22, 8, Math.atan2(tipY - by, tipX - bx), '#22c55e', '#bbf7d0', 0.92);
    }
  }

  // Deep emerald wood strip + twisted spiral woody vine strand
  c.strokeStyle = '#15803d';
  c.lineWidth = Math.max(10, baseW * 0.48);
  c.beginPath();
  c.moveTo(sx, sy);
  c.quadraticCurveTo(mx, my, ex, ey);
  c.stroke();

  c.strokeStyle = '#4ade80';
  c.lineWidth = Math.max(4.5, baseW * 0.14);
  c.beginPath();
  spinePts.forEach((sp, i) => {
    const wave = Math.sin(i * 0.95 + seed) * sp.hw * 0.45;
    const px = sp.x + sp.nx * wave;
    const py = sp.y + sp.ny * wave;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  });
  c.stroke();

  // Bright bio-energy central core highlight
  c.strokeStyle = seed % 2 === 0 ? '#86efac' : '#bbf7d0';
  c.lineWidth = Math.max(3.5, baseW * 0.11);
  c.beginPath();
  c.moveTo(sx, sy);
  c.quadraticCurveTo(mx, my, ex, ey);
  c.stroke();

  // Transverse bark cracks & knotted rings across full massive root width
  for (let i = 1; i < segs; i += 2) {
    const sp = spinePts[i];
    const lx = sp.x + sp.nx * sp.hw * 0.88;
    const ly = sp.y + sp.ny * sp.hw * 0.88;
    const rx = sp.x - sp.nx * sp.hw * 0.88;
    const ry = sp.y - sp.ny * sp.hw * 0.88;
    c.strokeStyle = '#031d0e';
    c.lineWidth = 3.6;
    c.beginPath();
    c.moveTo(lx, ly);
    c.quadraticCurveTo(sp.x + sp.tx * 7, sp.y + sp.ty * 7, rx, ry);
    c.stroke();
  }
  c.restore();
}

function drawAnimeReferenceWaterVeil(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rot: number,
  alpha: number
): void {
  if (radius <= 4 || alpha <= 0.02) return;
  c.save();
  c.translate(cx, cy);
  c.globalAlpha = clamp01(alpha);
  c.globalCompositeOperation = 'lighter';

  // Swirling cyan-blue conical/dome water backdrop matching anime XYZ reference
  const domeG = c.createRadialGradient(-radius * 0.16, -radius * 0.18, radius * 0.08, 0, 0, radius);
  domeG.addColorStop(0, 'rgba(224, 242, 254, 0.36)');
  domeG.addColorStop(0.45, 'rgba(56, 189, 248, 0.42)');
  domeG.addColorStop(0.76, 'rgba(6, 182, 212, 0.64)');
  domeG.addColorStop(0.95, 'rgba(224, 242, 254, 0.88)');
  domeG.addColorStop(1, 'rgba(56, 189, 248, 0)');
  c.fillStyle = domeG;
  c.beginPath();
  c.ellipse(0, -radius * 0.06, radius * 0.96, radius * 1.06, 0, 0, Math.PI * 2);
  c.fill();

  // Bright glowing white base foam ring around feet
  c.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  c.lineWidth = Math.max(4, radius * 0.09);
  c.beginPath();
  c.ellipse(0, radius * 0.62, radius * 0.72, radius * 0.22, 0, 0, Math.PI * 2);
  c.stroke();

  // Wide diagonal sweeping water sheets & gleaming white spray ribbons
  for (let i = 0; i < 5; i++) {
    c.save();
    c.rotate(rot * (i % 2 === 0 ? 1 : -0.78) + i * 0.82);
    c.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(125, 211, 252, 0.82)';
    c.beginPath();
    c.moveTo(-radius * 1.02, radius * 0.08);
    c.bezierCurveTo(-radius * 0.42, -radius * 0.96, radius * 0.48, -radius * 0.92, radius * 1.02, -radius * 0.32);
    c.bezierCurveTo(radius * 0.48, -radius * 0.64, -radius * 0.28, -radius * 0.68, -radius * 1.02, radius * 0.22);
    c.closePath();
    c.fill();

    c.strokeStyle = 'rgba(224, 242, 254, 0.92)';
    c.lineWidth = Math.max(2.5, radius * 0.065);
    c.beginPath();
    c.arc(0, 0, radius * (0.9 - i * 0.05), -0.35, Math.PI * 0.75);
    c.stroke();
    c.restore();
  }

  // Fine water spray droplets orbiting the vortex
  for (let d = 0; d < 14; d++) {
    const a = rot * 1.4 + (d / 14) * Math.PI * 2;
    const dist = radius * (0.82 + (d % 3) * 0.18);
    c.fillStyle = d % 2 === 0 ? '#ffffff' : '#bae6fd';
    c.beginPath();
    c.arc(Math.cos(a) * dist, Math.sin(a) * dist * 0.9 - radius * 0.08, 2.2 + (d % 2) * 1.4, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/**
 * Sceptile raises 4 massive 3x-scale tree roots around itself (Back-Left, Back-Right, Left, Right) ->
 * Shoots each colossal root rapidly one-by-one toward Ash-Greninja ->
 * Ash-Greninja shreds all 4 roots apart with Aerial Ace ->
 * XYZ swirling cyan & white Water Veil blooms around Ash-Greninja.
 */
export function runSawyerRootsCutAndVeilFx(
  arenaEl: HTMLElement | null,
  cv: HTMLCanvasElement | null,
  enemyPt: Point,
  playerPt: Point,
  onCut?: () => void,
  onVeilReady?: () => void
): Promise<void> {
  return new Promise((res) => {
    if (!arenaEl || !cv) {
      onCut?.();
      onVeilReady?.();
      res();
      return;
    }
    const c = cv.getContext('2d');
    if (!c) {
      onCut?.();
      onVeilReady?.();
      res();
      return;
    }
    const dpr = Math.min(1.15, window.devicePixelRatio || 1);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    activeFxCount++;
    const dur = Math.max(1750, Math.round(3250 / getBattleSpeed()));
    const st = performance.now();
    let cutFired = false;
    let veilFired = false;

    // 4 colossal roots erupt from below upward around Sceptile, then extend toward Ash-Greninja,
    // stopping BEFORE hitting him as Ash-Greninja counters each root mid-flight!
    const counterBoundaryX = Math.min(enemyPt.x - 60, playerPt.x + 96);
    const rootDefs = [
      {
        // 왼쪽 뒤 (Back-Left)
        bx: Math.max(46, enemyPt.x - 94),
        by: Math.min(H - 12, enemyPt.y + 64),
        riseX: Math.max(24, enemyPt.x - 134),
        riseY: Math.max(22, enemyPt.y - 84),
        tx: counterBoundaryX + 14,
        ty: playerPt.y - 42,
        baseW: 96,
        startShoot: 0.25,
      },
      {
        // 오른쪽 뒤 (Back-Right)
        bx: Math.min(W - 40, enemyPt.x + 70),
        by: Math.min(H - 12, enemyPt.y + 60),
        riseX: Math.min(W - 20, enemyPt.x + 110),
        riseY: Math.max(20, enemyPt.y - 78),
        tx: counterBoundaryX + 26,
        ty: playerPt.y - 24,
        baseW: 92,
        startShoot: 0.35,
      },
      {
        // 왼쪽 (Left)
        bx: Math.max(40, enemyPt.x - 122),
        by: Math.min(H - 10, enemyPt.y + 82),
        riseX: Math.max(20, enemyPt.x - 160),
        riseY: Math.max(42, enemyPt.y - 26),
        tx: counterBoundaryX + 8,
        ty: playerPt.y + 6,
        baseW: 106,
        startShoot: 0.45,
      },
      {
        // 오른쪽 (Right)
        bx: Math.min(W - 34, enemyPt.x + 92),
        by: Math.min(H - 10, enemyPt.y + 78),
        riseX: Math.min(W - 18, enemyPt.x + 124),
        riseY: Math.max(42, enemyPt.y - 22),
        tx: counterBoundaryX + 20,
        ty: playerPt.y + 24,
        baseW: 100,
        startShoot: 0.55,
      },
    ];

    const frame = (now: number) => {
      const t = clamp01((now - st) / dur);
      c.clearRect(0, 0, W, H);

      // Fire Ash-Greninja counter right as the first root extends BEFORE colliding with him
      if (t >= 0.34 && !cutFired) {
        cutFired = true;
        onCut?.();
      }
      if (t >= 0.84 && !veilFired) {
        veilFired = true;
        onVeilReady?.();
      }

      if (t < 0.84) {
        const riseT = clamp01(t / 0.25);

        rootDefs.forEach((rb, idx) => {
          const riseP = easeOutCubic(riseT);
          const eruptTopX = lerp(rb.bx, rb.riseX, riseP);
          const eruptTopY = lerp(rb.by + 16, rb.riseY, riseP);
          const shootT = clamp01((t - rb.startShoot) / 0.11);
          const shootP = easeOutExpo(shootT);
          // Each root is countered & cut at counterT right before reaching Ash-Greninja!
          const counterStart = rb.startShoot + 0.1;
          const localCutT = t >= counterStart ? clamp01((t - counterStart) / 0.14) : 0;

          const reachX = lerp(eruptTopX, rb.tx, shootP);
          const reachY = lerp(eruptTopY, rb.ty, shootP);
          const midX = shootT > 0 ? lerp((rb.bx + eruptTopX) * 0.5, rb.riseX, 0.72) : (rb.bx + reachX) * 0.5;
          const midY = shootT > 0 ? rb.riseY - 14 : (rb.by + reachY) * 0.5;
          const rootAlpha = localCutT > 0 ? clamp01(1 - localCutT * 1.25) : 1;

          drawThickOrganicGreenRoot(c, rb.bx, rb.by, midX, midY, reachX, reachY, rb.baseW, rootAlpha, idx);

          // Ground eruption shock rings & upward debris as roots surge from below
          if (t < 0.45) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = clamp01(1 - t / 0.45) * 0.92;
            c.strokeStyle = '#86efac';
            c.lineWidth = 4.5;
            c.beginPath();
            c.ellipse(rb.bx, rb.by, 28 + riseP * 38, 9 + riseP * 14, 0, 0, Math.PI * 2);
            c.stroke();
            c.restore();
          }

          // Sonic wind rings around rapidly lunging colossal root before counter
          if (shootT > 0.05 && shootT < 0.95 && localCutT === 0) {
            drawShockArcs(c, reachX, reachY, 34, 48, Math.atan2(reachY - midY, reachX - midX), '#86efac', 5.5, Math.sin(shootT * Math.PI), 4, idx);
          }

          // Pre-collision counter slash & shattering bark shards on each root before it hits Ash-Greninja
          if (localCutT > 0 && localCutT < 1) {
            const cutX = rb.tx;
            const cutY = rb.ty;
            const slashP = easeOutExpo(Math.min(1, localCutT * 1.4));
            drawAnimeSlashArc(c, cutX, cutY, 68, -0.75 + idx * 0.42, Math.PI * 0.95, 20, slashP, '#38bdf8', '#ffffff', 0.46);
            drawNeedleCut(c, cutX - 46, cutY - 48, cutX + 54, cutY + 46, slashP, '#38bdf8', 16, '#ffffff');
            drawAnimeBurst(c, cutX, cutY, 72 * Math.sin(localCutT * Math.PI), '#38bdf8', '#ffffff', idx + 5, 10, 1 - localCutT);

            c.save();
            c.globalAlpha = clamp01(1 - localCutT);
            for (let s = 0; s < 10; s++) {
              const ang = (s / 10) * Math.PI * 2 + idx * 0.7;
              const dist = localCutT * (44 + s * 13);
              const px = cutX + Math.cos(ang) * dist;
              const py = cutY + Math.sin(ang) * dist;
              if (s % 2 === 0) {
                drawFacetedShard(c, px, py, 30, 13, ang + localCutT * 6, '#052e16', '#15803d', '#86efac', 1 - localCutT);
              } else {
                drawOrganicBlade(c, px, py, 22, 8, ang, '#4ade80', '#ecfccb', 1 - localCutT);
              }
            }
            c.restore();
          }
        });

        // Final counter finisher slash sweeping across the counter perimeter before Water Veil blooms
        if (t >= 0.66 && t < 0.82) {
          const slashT = clamp01((t - 0.66) / 0.16);
          const slashAlpha = Math.sin(slashT * Math.PI);
          for (let s = 0; s < 3; s++) {
            drawAnimeSlashArc(
              c,
              counterBoundaryX,
              playerPt.y - 20 + (s - 1) * 22,
              76,
              -0.65 + s * 0.42,
              Math.PI * 0.95,
              20,
              slashT,
              '#38bdf8',
              '#ffffff',
              0.44
            );
          }
          drawAnimeBurst(
            c,
            counterBoundaryX,
            playerPt.y - 12,
            88 * slashAlpha,
            '#38bdf8',
            '#ffffff',
            Math.floor(t * 20),
            14,
            slashAlpha * 0.92
          );
        }
      }

      // Phase 4 (0.78 -> 1.00): Calm XYZ water veil settles around Ash-Greninja
      if (t >= 0.78) {
        const vt = clamp01((t - 0.78) / 0.22);
        const rad = lerp(30, 92, easeOutCubic(vt));
        drawAnimeReferenceWaterVeil(c, playerPt.x, playerPt.y - 8, rad, 0, vt);
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

/**
 * Spinning XYZ water veil deflects an incoming move and surges faster.
 */
export function runWaterVeilBlockSurgeFx(
  arenaEl: HTMLElement | null,
  cv: HTMLCanvasElement | null,
  playerPt: Point,
  intensity = 2
): Promise<void> {
  return new Promise((res) => {
    if (!arenaEl || !cv) {
      res();
      return;
    }
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    const dpr = Math.min(1.15, window.devicePixelRatio || 1);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    activeFxCount++;
    const dur = Math.max(360, Math.round(620 / getBattleSpeed()));
    const st = performance.now();

    const frame = (now: number) => {
      const t = clamp01((now - st) / dur);
      c.clearRect(0, 0, W, H);

      const spinSpeed = 0.02 + intensity * 0.015;
      const env = Math.sin(t * Math.PI);
      const rad = 74 + t * 24;

      drawAnimeReferenceWaterVeil(c, playerPt.x, playerPt.y - 8, rad, now * spinSpeed, env * 0.96);

      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = env * 0.95;

      // Splash burst droplets outward
      const drops = 12 + intensity * 4;
      for (let d = 0; d < drops; d++) {
        const ang = (d / drops) * Math.PI * 2 + now * spinSpeed * 0.5;
        const dist = 56 + t * (50 + intensity * 14);
        c.fillStyle = d % 2 === 0 ? '#ffffff' : '#38bdf8';
        c.beginPath();
        c.arc(
          playerPt.x + Math.cos(ang) * dist,
          playerPt.y - 8 + Math.sin(ang) * dist,
          3.2 + (1 - t) * 2.5,
          0,
          Math.PI * 2
        );
        c.fill();
      }
      c.restore();

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

/**
 * Ash-Greninja leaps into the air -> grows giant Water Shuriken 3 times ->
 * Hurls into Mega Sceptile -> Colossal water explosion covering 2/3 of the screen ->
 * Thick steam clouds form -> Mega Sceptile reverts inside steam -> Steam clears.
 */
export function runAshGreninjaGiantShurikenFinisherFx(
  arenaEl: HTMLElement | null,
  cv: HTMLCanvasElement | null,
  ac: Point,
  dc: Point,
  onExplosionHit?: () => void,
  onSteamPeak?: () => void,
  onSteamClear?: () => void
): Promise<void> {
  return new Promise((res) => {
    if (!arenaEl || !cv) {
      onExplosionHit?.();
      onSteamPeak?.();
      onSteamClear?.();
      res();
      return;
    }
    const c = cv.getContext('2d');
    if (!c) {
      onExplosionHit?.();
      onSteamPeak?.();
      onSteamClear?.();
      res();
      return;
    }
    const dpr = Math.min(1.15, window.devicePixelRatio || 1);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    activeFxCount++;
    const dur = Math.max(2400, Math.round(4500 / getBattleSpeed()));
    const st = performance.now();

    let hitFired = false;
    let steamPeakFired = false;
    let steamClearFired = false;

    const airPt: Point = { x: ac.x + 10, y: Math.max(58, ac.y - 88) };
    const boomPt: Point = { x: lerp(dc.x, W * 0.56, 0.35), y: lerp(dc.y, H * 0.46, 0.35) };
    const maxExplosionRadius = Math.max(W, H) * 0.68; // Covers ~2/3 of the arena screen

    const steamClouds = Array.from({ length: 26 }, (_, i) => ({
      x: lerp(W * 0.14, W * 0.94, hash(i * 3.1 + 1)),
      y: lerp(H * 0.14, H * 0.88, hash(i * 7.3 + 2)),
      r: 56 + hash(i * 5.7) * 78,
      vx: (hash(i * 2.9) - 0.5) * 32,
      vy: -14 - hash(i * 4.3) * 26,
    }));

    const frame = (now: number) => {
      const t = clamp01((now - st) / dur);
      c.clearRect(0, 0, W, H);

      // Massive & prolonged seismic shake across giant shuriken charge pulses, throw, and explosion
      applyMultiQuake(arenaEl, t, [
        [0.08, 0.14, 5],
        [0.21, 0.27, 8],
        [0.34, 0.42, 11],
        [0.47, 0.56, 18],
        [0.56, 0.74, 30],
        [0.74, 0.86, 22],
        [0.86, 0.96, 12],
      ]);

      // 1) Water Shuriken grows 3 distinct times above airborne Ash-Greninja (0.10 -> 0.48)
      if (t >= 0.08 && t < 0.57) {
        let shurikenX = airPt.x + 6;
        let shurikenY = airPt.y - 28;
        let shurikenR = 26;

        if (t < 0.48) {
          const chargeT = clamp01((t - 0.08) / 0.4);
          // 3 distinct growth steps: [0..0.33], [0.33..0.66], [0.66..1.0]
          const stage = chargeT < 0.33 ? 0 : chargeT < 0.66 ? 1 : 2;
          const stageLocal = (chargeT * 3) % 1;
          const baseSizes = [30, 56, 86];
          const prevSizes = [14, 30, 56];
          shurikenR = lerp(prevSizes[stage], baseSizes[stage], easeOutExpo(stageLocal));

          // Pulse shockwave at each of the 3 size-ups
          if (stageLocal < 0.45) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = clamp01(1 - stageLocal / 0.45) * 0.85;
            c.strokeStyle = stage === 2 ? '#fb923c' : '#38bdf8';
            c.lineWidth = 4;
            c.beginPath();
            c.arc(shurikenX, shurikenY, shurikenR * (1 + stageLocal * 1.4), 0, Math.PI * 2);
            c.stroke();
            c.restore();
          }
        } else {
          // Hurl toward Mega Sceptile (0.48 -> 0.57)
          const throwT = clamp01((t - 0.48) / 0.09);
          shurikenX = lerp(airPt.x + 6, dc.x, easeInOutCubic(throwT));
          shurikenY = lerp(airPt.y - 28, dc.y - 8, easeInOutCubic(throwT));
          shurikenR = 88;
        }

        drawSpinningWaterShuriken(c, shurikenX, shurikenY, shurikenR, now * 0.032, 1, t >= 0.34);
      }

      // 2) Colossal Water Explosion covering ~2/3 of screen (0.56 -> 0.78)
      if (t >= 0.56 && !hitFired) {
        hitFired = true;
        onExplosionHit?.();
      }
      if (t >= 0.56 && t < 0.82) {
        const bt = clamp01((t - 0.56) / 0.26);
        const domeEnv = bt < 0.35 ? easeOutExpo(bt / 0.35) : clamp01(1 - (bt - 0.35) / 0.65);
        const curR = lerp(42, maxExplosionRadius, easeOutCubic(Math.min(1, bt * 1.35)));

        c.save();
        c.globalCompositeOperation = 'lighter';
        const exGrad = c.createRadialGradient(boomPt.x, boomPt.y, curR * 0.08, boomPt.x, boomPt.y, curR);
        exGrad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * domeEnv})`);
        exGrad.addColorStop(0.32, `rgba(125, 211, 252, ${0.88 * domeEnv})`);
        exGrad.addColorStop(0.68, `rgba(14, 165, 233, ${0.74 * domeEnv})`);
        exGrad.addColorStop(0.88, `rgba(2, 132, 199, ${0.42 * domeEnv})`);
        exGrad.addColorStop(1, 'rgba(3, 105, 161, 0)');
        c.fillStyle = exGrad;
        c.beginPath();
        c.arc(boomPt.x, boomPt.y, curR, 0, Math.PI * 2);
        c.fill();

        // Splash shockwave rings
        c.globalAlpha = domeEnv * 0.9;
        c.strokeStyle = '#e0f2fe';
        c.lineWidth = 6;
        c.beginPath();
        c.arc(boomPt.x, boomPt.y, curR * 0.86, 0, Math.PI * 2);
        c.stroke();

        drawAnimeBurst(
          c,
          dc.x,
          dc.y,
          curR * 0.72,
          '#38bdf8',
          '#ffffff',
          Math.floor(bt * 18),
          18,
          domeEnv * 0.9
        );
        c.restore();
      }

      // 3) Thick Steam Clouds appear & dissipate (0.68 -> 1.00)
      if (t >= 0.78 && !steamPeakFired) {
        steamPeakFired = true;
        onSteamPeak?.();
      }
      if (t >= 0.97 && !steamClearFired) {
        steamClearFired = true;
        onSteamClear?.();
      }
      if (t >= 0.68) {
        const stProg = clamp01((t - 0.68) / 0.32);
        const steamAlpha =
          stProg < 0.32
            ? easeOutCubic(stProg / 0.32)
            : clamp01(1 - (stProg - 0.32) / 0.68);

        c.save();
        steamClouds.forEach((sc, i) => {
          const cx = sc.x + sc.vx * stProg;
          const cy = sc.y + sc.vy * stProg;
          const r = sc.r * (0.8 + 0.45 * stProg);
          const g = c.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
          g.addColorStop(0, `rgba(248, 250, 252, ${0.86 * steamAlpha})`);
          g.addColorStop(0.55, `rgba(226, 232, 240, ${0.58 * steamAlpha})`);
          g.addColorStop(1, 'rgba(203, 213, 225, 0)');
          c.fillStyle = g;
          c.beginPath();
          c.arc(cx, cy, r * (i % 2 === 0 ? 1.08 : 0.95), 0, Math.PI * 2);
          c.fill();
        });
        c.restore();
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        arenaEl.style.transform = '';
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

/**
 * Hoenn Weather Trio Synergy (Groudon + Kyogre + Rayquaza):
 * 1) Rayquaza flies in from upper-left facing enemy trainer with starlight & 5 orbiting small meteors.
 * 2) Upon arrival, the 5 meteors loop leftward one by one, pierce straight into the target & explode big.
 * 3) Steam & stardust swirl out while the arena sky turns into a black planetless galaxy.
 * 4) A giant blazing meteor drops from Rayquaza's entry direction, embeds into target, cracks with bright yellow light inside, and detonates gigantically.
 */
export function runWeatherTrioRayquazaFx(
  arenaEl: HTMLElement | null,
  cv: HTMLCanvasElement | null,
  dc: Point,
  callbacks?: {
    onArriveField?: () => void;
    onMeteorHit?: (index: number) => void;
    onColossalDrop?: () => void;
    onColossalImpact?: () => void;
    onExitStart?: () => void;
    shouldCancel?: () => boolean;
  }
): Promise<void> {
  return new Promise((res) => {
    if (!arenaEl || !cv) {
      callbacks?.onArriveField?.();
      callbacks?.onColossalImpact?.();
      callbacks?.onExitStart?.();
      res();
      return;
    }
    const c = cv.getContext('2d');
    if (!c) {
      callbacks?.onArriveField?.();
      callbacks?.onColossalImpact?.();
      callbacks?.onExitStart?.();
      res();
      return;
    }
    const dpr = Math.min(1.15, window.devicePixelRatio || 1);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    activeFxCount++;
    const dur = Math.max(2600, Math.round(4900 / getBattleSpeed()));
    const st = performance.now();
    const galaxyBg = arenaEl.querySelector('.weather-galaxy-backdrop') as HTMLElement | null;
    arenaEl.classList.add('weather-trio-focus');

    let arrivedFired = false;
    const meteorHitFired = [false, false, false, false, false];
    let dropFired = false;
    let colossalImpactFired = false;
    let exitFired = false;

    const entryStart = { x: W * 0.11, y: H * 0.14 };
    const fieldPos = { x: W * 0.33, y: H * 0.29 };
    const dropOrigin = { x: W * 0.02, y: -H * 0.05 };

    const drawMeteorRock = (
      x: number,
      y: number,
      radius: number,
      rot: number,
      crackP: number,
      tailAng?: number,
      auraScale = 1,
      noseFlames = false
    ) => {
      // Optional blazing flame aura behind meteor + air-splitting nose bow-shock flames in front
      if (tailAng !== undefined) {
        c.save();
        c.translate(x, y);
        c.rotate(tailAng);
        c.globalCompositeOperation = 'lighter';
        const tailLen = radius * (2.5 + auraScale * 2.0);
        const outerFlame = c.createRadialGradient(0, 0, radius * 0.2, 0, 0, tailLen);
        outerFlame.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
        outerFlame.addColorStop(0.28, 'rgba(254, 240, 138, 0.9)');
        outerFlame.addColorStop(0.58, 'rgba(249, 115, 22, 0.72)');
        outerFlame.addColorStop(0.85, 'rgba(220, 38, 38, 0.35)');
        outerFlame.addColorStop(1, 'rgba(127, 29, 29, 0)');
        c.fillStyle = outerFlame;
        c.beginPath();
        c.moveTo(0, -radius * 1.15);
        c.quadraticCurveTo(tailLen * 0.55, -radius * 0.75, tailLen, 0);
        c.quadraticCurveTo(tailLen * 0.55, radius * 0.75, 0, radius * 1.15);
        c.closePath();
        c.fill();

        const coreFlame = c.createLinearGradient(0, 0, tailLen * 0.78, 0);
        coreFlame.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
        coreFlame.addColorStop(0.45, 'rgba(253, 224, 71, 0.85)');
        coreFlame.addColorStop(1, 'rgba(249, 115, 22, 0)');
        c.fillStyle = coreFlame;
        c.beginPath();
        c.moveTo(-radius * 0.2, -radius * 0.62);
        c.lineTo(tailLen * 0.75, 0);
        c.lineTo(-radius * 0.2, radius * 0.62);
        c.closePath();
        c.fill();

        // Air-splitting supersonic bow-shock flames & fiery spark spray in front of the meteor nose (-X)!
        if (noseFlames) {
          const noseX = -radius * 0.96;
          const bowGrad = c.createRadialGradient(noseX, 0, radius * 0.08, noseX * 0.7, 0, radius * 1.55);
          bowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
          bowGrad.addColorStop(0.32, 'rgba(254, 240, 138, 0.92)');
          bowGrad.addColorStop(0.68, 'rgba(249, 115, 22, 0.72)');
          bowGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          c.strokeStyle = bowGrad;
          c.lineWidth = Math.max(8, radius * 0.24);
          c.lineCap = 'round';
          c.beginPath();
          c.arc(noseX + radius * 0.32, 0, radius * 1.12, Math.PI * 0.62, Math.PI * 1.38);
          c.stroke();

          c.strokeStyle = '#ffffff';
          c.lineWidth = Math.max(3, radius * 0.08);
          c.beginPath();
          c.arc(noseX + radius * 0.34, 0, radius * 1.08, Math.PI * 0.72, Math.PI * 1.28);
          c.stroke();

          // Swept-back supersonic flame tongues & plasma sparks peeling off the nose
          for (const side of [-1, 1]) {
            for (let fl = 0; fl < 4; fl++) {
              const flick = Math.sin(rot * 2.4 + fl * 2.1 + side) * 0.18;
              const startX = noseX + fl * radius * 0.16;
              const startY = side * radius * (0.14 + fl * 0.2);
              const tipX = startX + radius * (0.95 + fl * 0.38);
              const tipY = startY + side * radius * (0.68 + flick * 0.5);
              c.strokeStyle = fl % 2 === 0 ? '#fde047' : '#f97316';
              c.lineWidth = Math.max(3.5, radius * (0.12 - fl * 0.015));
              c.beginPath();
              c.moveTo(startX, startY);
              c.quadraticCurveTo(startX + radius * 0.35, startY + side * radius * 0.42, tipX, tipY);
              c.stroke();

              c.strokeStyle = '#ffffff';
              c.lineWidth = Math.max(1.5, radius * 0.045);
              c.stroke();
            }
          }

          // Fiery air-friction sparks spraying rapidly from nose stagnation cone
          for (let sp = 0; sp < 14; sp++) {
            const seed = hash(sp * 4.3 + Math.floor(rot * 5) * 0.13);
            const prog = ((rot * 1.8 + sp * 0.19) % 1);
            const sSide = sp % 2 === 0 ? 1 : -1;
            const sAng = Math.PI + sSide * (0.28 + seed * 0.85);
            const distS = radius * (0.85 + prog * 1.85);
            const px = -radius * 0.25 + Math.cos(sAng) * distS * 0.9;
            const py = Math.sin(sAng) * distS * 0.95;
            const sz = Math.max(2.2, radius * 0.075 * (1 - prog * 0.55));
            c.globalAlpha = clamp01(1 - prog * 0.85);
            c.fillStyle = sp % 3 === 0 ? '#ffffff' : sp % 3 === 1 ? '#fef08a' : '#fb923c';
            c.beginPath();
            c.ellipse(px, py, sz * 1.9, sz * 0.7, sAng, 0, Math.PI * 2);
            c.fill();
          }
          c.globalAlpha = 1;
        }
        c.restore();
      }

      // Rich detailed craggy basalt-obsidian meteor body with ridges, craters & magma veins
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      const pts = [
        [0.0, -1.04],
        [0.42, -0.94],
        [0.74, -0.72],
        [0.98, -0.32],
        [1.04, 0.14],
        [0.86, 0.58],
        [0.48, 0.94],
        [-0.08, 1.03],
        [-0.58, 0.86],
        [-0.94, 0.44],
        [-1.04, -0.06],
        [-0.86, -0.58],
        [-0.44, -0.92],
      ];
      c.beginPath();
      pts.forEach((p, idx) => {
        const px = p[0] * radius;
        const py = p[1] * radius;
        if (idx === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      });
      c.closePath();
      const bodyGrad = c.createRadialGradient(-radius * 0.28, -radius * 0.3, radius * 0.08, 0, 0, radius * 1.08);
      bodyGrad.addColorStop(0, '#6d4436');
      bodyGrad.addColorStop(0.45, '#351d1a');
      bodyGrad.addColorStop(0.82, '#1a0c0e');
      bodyGrad.addColorStop(1, '#090305');
      c.fillStyle = bodyGrad;
      c.fill();
      c.strokeStyle = crackP > 0 ? '#fde047' : '#fb923c';
      c.lineWidth = Math.max(1.8, radius * 0.075);
      c.stroke();

      // Faceted rocky strata bevels (lit top-left ridge + deep shadow base)
      const rockFacets: Array<{ fPts: [number, number][]; col: string }> = [
        { fPts: [[0, -1.04], [0.42, -0.94], [0.18, -0.38], [-0.44, -0.92]], col: 'rgba(254, 215, 170, 0.18)' },
        { fPts: [[0.48, 0.94], [0.86, 0.58], [1.04, 0.14], [0.22, 0.34]], col: 'rgba(10, 4, 6, 0.58)' },
        { fPts: [[-0.58, 0.86], [-0.08, 1.03], [0.48, 0.94], [0.06, 0.42]], col: 'rgba(15, 6, 8, 0.52)' },
      ];
      rockFacets.forEach((rf) => {
        c.fillStyle = rf.col;
        c.beginPath();
        rf.fPts.forEach((p, i) => {
          if (i === 0) c.moveTo(p[0] * radius, p[1] * radius);
          else c.lineTo(p[0] * radius, p[1] * radius);
        });
        c.closePath();
        c.fill();
      });

      // Detailed impact craters with recessed shadow & mineral rim highlight
      const craters: Array<[number, number, number, number]> = [
        [-0.36, -0.32, 0.25, 0.18],
        [0.34, -0.18, 0.21, 0.15],
        [-0.08, 0.36, 0.26, 0.17],
        [0.42, 0.38, 0.15, 0.11],
      ];
      craters.forEach(([cxC, cyC, rxC, ryC], idx) => {
        c.save();
        c.translate(cxC * radius, cyC * radius);
        c.rotate(idx * 0.65);
        c.fillStyle = 'rgba(12, 4, 6, 0.72)';
        c.beginPath();
        c.ellipse(0, 0, rxC * radius, ryC * radius, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(251, 146, 60, 0.42)';
        c.lineWidth = Math.max(1, radius * 0.035);
        c.beginPath();
        c.ellipse(0, 0, rxC * radius, ryC * radius, 0, 0.15, Math.PI * 0.92);
        c.stroke();
        c.restore();
      });

      // Subtle glowing crust magma seams even while flying
      c.save();
      c.strokeStyle = 'rgba(251, 146, 60, 0.65)';
      c.lineWidth = Math.max(1.2, radius * 0.045);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-0.62 * radius, -0.12 * radius);
      c.lineTo(-0.18 * radius, 0.06 * radius);
      c.lineTo(0.24 * radius, -0.16 * radius);
      c.moveTo(-0.18 * radius, 0.06 * radius);
      c.lineTo(0.14 * radius, 0.56 * radius);
      c.stroke();
      c.restore();

      // Glowing yellow cracks + interior light beams when cracking
      if (crackP > 0.01) {
        const fissures: Array<Array<[number, number]>> = [
          [[0, 0], [-0.18, -0.42], [-0.28, -0.92]],
          [[0, 0], [0.42, -0.24], [0.88, -0.44]],
          [[0, 0], [0.46, 0.28], [0.86, 0.54]],
          [[0, 0], [-0.08, 0.52], [0.22, 0.96]],
          [[0, 0], [-0.54, 0.26], [-0.94, 0.34]],
          [[0, 0], [-0.46, -0.38], [-0.82, -0.58]],
        ];

        c.save();
        c.globalCompositeOperation = 'lighter';
        const beamS = easeOutCubic(crackP);
        for (let fi = 0; fi < fissures.length; fi++) {
          const tip = fissures[fi][fissures[fi].length - 1];
          const ang = Math.atan2(tip[1], tip[0]);
          const bLen = radius * (1.15 + beamS * 2.25);
          const sp = 0.09 + beamS * 0.14;
          const bGrad = c.createRadialGradient(0, 0, radius * 0.16, 0, 0, bLen);
          bGrad.addColorStop(0, `rgba(255, 255, 255, ${beamS})`);
          bGrad.addColorStop(0.32, `rgba(254, 240, 138, ${beamS * 0.9})`);
          bGrad.addColorStop(0.68, `rgba(250, 204, 21, ${beamS * 0.52})`);
          bGrad.addColorStop(1, 'rgba(234, 179, 8, 0)');
          c.fillStyle = bGrad;
          c.beginPath();
          c.moveTo(tip[0] * radius * 0.35, tip[1] * radius * 0.35);
          c.lineTo(Math.cos(ang - sp) * bLen, Math.sin(ang - sp) * bLen);
          c.lineTo(Math.cos(ang + sp) * bLen, Math.sin(ang + sp) * bLen);
          c.closePath();
          c.fill();

          c.strokeStyle = '#facc15';
          c.lineWidth = Math.max(3, radius * (0.08 + crackP * 0.07));
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(fissures[fi][0][0] * radius, fissures[fi][0][1] * radius);
          c.lineTo(lerp(fissures[fi][0][0], fissures[fi][1][0], crackP) * radius, lerp(fissures[fi][0][1], fissures[fi][1][1], crackP) * radius);
          if (crackP > 0.4) {
            const f2 = (crackP - 0.4) / 0.6;
            c.lineTo(lerp(fissures[fi][1][0], fissures[fi][2][0], f2) * radius, lerp(fissures[fi][1][1], fissures[fi][2][1], f2) * radius);
          }
          c.stroke();

          c.strokeStyle = '#ffffff';
          c.lineWidth = Math.max(1.5, radius * (0.04 + crackP * 0.03));
          c.stroke();
        }
        c.restore();
      }
      c.restore();
    };

    const cleanupGalaxyBg = () => {
      arenaEl.classList.remove('weather-trio-focus');
      if (galaxyBg) {
        galaxyBg.style.opacity = '';
      }
    };

    const frame = (now: number) => {
      if (callbacks?.shouldCancel?.()) {
        arenaEl.style.transform = '';
        cleanupGalaxyBg();
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
        return;
      }

      const t = clamp01((now - st) / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      // Camera shake across small meteor hits & colossal detonation
      applyMultiQuake(arenaEl, t, [
        [0.34, 0.38, 6.5],
        [0.38, 0.42, 7.5],
        [0.42, 0.46, 8],
        [0.46, 0.50, 9],
        [0.50, 0.54, 11],
        [0.715, 0.77, 16],
        [0.84, 0.97, 32],
      ]);

      // Black planetless galaxy backdrop fade in (0.50..0.58) -> hold -> fade out (0.92..1.00)
      if (galaxyBg) {
        const gAlpha =
          t < 0.50
            ? 0
            : t < 0.58
              ? easeOutCubic((t - 0.50) / 0.08)
              : t <= 0.92
                ? 1
                : clamp01((1 - t) / 0.08);
        galaxyBg.style.opacity = gAlpha.toFixed(3);
      }

      // Subtle twinkling starfield inside the black planetless galaxy (zero planets)
      if (t >= 0.50 && t <= 0.985) {
        const sAlpha =
          t < 0.58
            ? easeOutCubic((t - 0.50) / 0.08)
            : t <= 0.92
              ? 1
              : clamp01((0.985 - t) / 0.065);
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let s = 0; s < 38; s++) {
          const sx = (0.04 + 0.92 * hash(s * 5.1)) * W;
          const sy = (0.04 + 0.86 * hash(s * 9.3)) * H;
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 28 + s * 1.7));
          const sr = 1.1 + (s % 3) * 0.75;
          c.globalAlpha = sAlpha * tw * 0.9;
          c.fillStyle = s % 4 === 0 ? '#bae6fd' : s % 3 === 0 ? '#fef08a' : '#ffffff';
          c.beginPath();
          c.arc(sx, sy, sr, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }

      // Rayquaza flight path & starlight trail during entry -> hover
      const entryP = clamp01(t / 0.23);
      const rayX = t < 0.23 ? lerp(entryStart.x, fieldPos.x, easeOutCubic(entryP)) : fieldPos.x;
      const rayY = (t < 0.23 ? lerp(entryStart.y, fieldPos.y, easeOutCubic(entryP)) : fieldPos.y) + Math.sin(t * 18) * 3.5;

      if (t >= 0.23 && !arrivedFired) {
        arrivedFired = true;
        callbacks?.onArriveField?.();
      }

      // Phase 1 (0.00..0.33): Aerial starlight trail & star bursts accompanying Rayquaza from upper-left
      if (t < 0.34) {
        const slFade = t > 0.24 ? clamp01((0.34 - t) / 0.1) : clamp01(t / 0.06);
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 14; k++) {
          const u = k / 13;
          const px = lerp(entryStart.x - 24, rayX, u) + Math.sin(t * 22 + k) * 9;
          const py = lerp(entryStart.y - 16, rayY, u) + Math.cos(t * 20 + k * 1.3) * 8;
          const sz = (5 + (k % 3) * 3.5) * slFade;
          drawGlintStar(
            c,
            px,
            py,
            sz,
            t * 6 + k,
            k % 2 === 0 ? '#4ade80' : '#fef08a',
            '#ffffff',
            slFade * 0.85
          );
        }
        c.restore();
      }

      // Phase 1 & 2: 5 Detailed Small Meteors (+33% larger) orbiting Rayquaza -> spin leftward -> pierce straight -> big explosion
      for (let m = 0; m < 5; m++) {
        const launchT = 0.24 + m * 0.04;
        const winDur = 0.135;
        if (t < launchT) {
          const ang = t * 14 + (m / 5) * Math.PI * 2;
          const mx = rayX + Math.cos(ang) * 74;
          const my = rayY + Math.sin(ang) * 35;
          drawMeteorRock(mx, my, 16.8, t * 10 + m, 0.06);
        } else {
          const mp = (t - launchT) / winDur;
          if (mp >= 0 && mp <= 1.0) {
            const targetPt = {
              x: dc.x + ((m % 3) - 1) * 16,
              y: dc.y + (m % 2 === 0 ? -12 : 10),
            };
            const launchAng = launchT * 14 + (m / 5) * Math.PI * 2;
            const startPt = {
              x: fieldPos.x + Math.cos(launchAng) * 74,
              y: fieldPos.y + Math.sin(launchAng) * 35,
            };
            const loopRx = 48;
            const loopRy = 32;
            const loopCx = startPt.x - loopRx;
            const loopCy = startPt.y;
            const exitArcA = -Math.PI * 1.18;
            const loopExitPt = {
              x: loopCx + Math.cos(exitArcA) * loopRx,
              y: loopCy + Math.sin(exitArcA) * loopRy,
            };

            if (mp < 0.36) {
              const lp = mp / 0.36;
              const arcA = lerp(0, exitArcA, easeInOutCubic(lp));
              const mx = loopCx + Math.cos(arcA) * loopRx;
              const my = loopCy + Math.sin(arcA) * loopRy;
              drawMeteorRock(mx, my, 17.4, t * 18 + m, 0.18, arcA + Math.PI * 0.5, 0.6);
            } else if (mp < 0.72) {
              const sp = (mp - 0.36) / 0.36;
              const easeS = easeOutCubic(sp);
              const mx = lerp(loopExitPt.x, targetPt.x, easeS);
              const my = lerp(loopExitPt.y, targetPt.y, easeS);
              const dirAng = Math.atan2(loopExitPt.y - targetPt.y, loopExitPt.x - targetPt.x);

              c.save();
              c.globalCompositeOperation = 'lighter';
              c.strokeStyle = '#fb923c';
              c.lineWidth = 12 * (1 - sp * 0.25);
              c.lineCap = 'round';
              c.beginPath();
              c.moveTo(lerp(loopExitPt.x, mx, 0.25), lerp(loopExitPt.y, my, 0.25));
              c.lineTo(mx, my);
              c.stroke();
              c.strokeStyle = '#fef08a';
              c.lineWidth = 5;
              c.stroke();
              c.restore();

              drawMeteorRock(mx, my, 18.0, t * 24 + m, 0.35, dirAng, 0.9);
            } else {
              if (!meteorHitFired[m]) {
                meteorHitFired[m] = true;
                callbacks?.onMeteorHit?.(m);
              }
              const ep = (mp - 0.72) / 0.28;
              if (ep < 0.22) {
                drawMeteorRock(targetPt.x, targetPt.y, 18.6, m, 0.85);
              }
              const exR = 40 + easeOutExpo(ep) * 98;
              const exAlpha = clamp01(1 - ep);
              drawAnimeBurst(c, targetPt.x, targetPt.y, exR, '#f97316', '#ffffff', m * 3, 14, exAlpha);
              drawShockArcs(c, targetPt.x, targetPt.y, 20 + ep * 96, 14 + ep * 58, ep * 2 + m, '#fde047', 6 * exAlpha, exAlpha, 5, 3);
            }
          }
        }
      }

      // Phase 3 (0.46..0.62): Steam & Stardust Effect around target after 5 small meteors detonate
      if (t >= 0.46 && t <= 0.62) {
        const ssT = clamp01((t - 0.46) / 0.16);
        const ssAlpha = ssT < 0.3 ? easeOutCubic(ssT / 0.3) : clamp01((1 - ssT) / 0.7);
        drawSteamClouds(c, dc.x, dc.y - 8, 96 + ssT * 48, ssT, ssAlpha * 0.84);

        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let stIdx = 0; stIdx < 18; stIdx++) {
          const sa = (stIdx / 18) * Math.PI * 2 + ssT * 2.2;
          const sr = 26 + easeOutCubic(ssT) * (112 + (stIdx % 4) * 18);
          drawGlintStar(
            c,
            dc.x + Math.cos(sa) * sr,
            dc.y - 10 + Math.sin(sa) * sr * 0.75,
            6.5 + (stIdx % 3) * 3,
            sa,
            stIdx % 2 === 0 ? '#fde047' : '#38bdf8',
            '#ffffff',
            ssAlpha
          );
        }
        c.restore();
      }

      // Phase 4 (0.57..1.00): 2x Colossal Meteor (1.3x slower descent + front air-cutting flames) -> cracks -> 1.5x MASSIVE Spectacular Explosion
      if (t >= 0.57) {
        if (!dropFired) {
          dropFired = true;
          callbacks?.onColossalDrop?.();
        }
        const targetImpact = { x: dc.x, y: dc.y - 8 };

        if (t < 0.84) {
          if (t < 0.725) {
            // 1.3x slower heavy atmospheric descent with blazing tail aura & air-splitting nose flames!
            const dp = clamp01((t - 0.57) / 0.155);
            const easeD = Math.pow(dp, 1.85);
            const mx = lerp(dropOrigin.x, targetImpact.x, easeD);
            const my = lerp(dropOrigin.y, targetImpact.y, easeD);
            const tailAng = Math.atan2(dropOrigin.y - targetImpact.y, dropOrigin.x - targetImpact.x);
            drawMeteorRock(mx, my, 92, t * 12, 0.12, tailAng, 1.55, true);
          } else {
            // Embedded in target -> cracking violently -> bright yellow light beams pouring from inside!
            const ep = clamp01((t - 0.725) / 0.115);
            const shakeX = Math.sin(t * 250) * ep * 5.8;
            const shakeY = Math.cos(t * 275) * ep * 4.8;
            drawMeteorRock(
              targetImpact.x + shakeX,
              targetImpact.y + shakeY,
              96,
              0.35 + shakeX * 0.015,
              ep
            );
          }
        } else {
          // CATACLYSMIC 1.5x LARGER & ULTRA-SPECTACULAR EXPLOSION (0.84..1.00)
          if (!colossalImpactFired) {
            colossalImpactFired = true;
            callbacks?.onColossalImpact?.();
          }
          if (t >= 0.91 && !exitFired) {
            exitFired = true;
            callbacks?.onExitStart?.();
          }

          const bp = clamp01((t - 0.84) / 0.16);
          const envB = bp < 0.24 ? easeOutExpo(bp / 0.24) : clamp01(1 - (bp - 0.24) / 0.76);
          const boomR = Math.max(W, H) * (0.42 + easeOutCubic(bp) * 0.84);

          // Intense supernova screen flash right on detonation
          if (bp < 0.32) {
            const flA = (1 - bp / 0.32);
            c.fillStyle = `rgba(254, 249, 195, ${flA * 0.82})`;
            c.fillRect(0, 0, W, H);
          }

          // Dramatic radial light focus beams across the arena sky
          drawRadialFocusLines(c, targetImpact.x, targetImpact.y, W, H, t, '#f97316', '#fef08a', 46, envB * 0.85);

          // Towering solar magma pillar erupting skyward
          drawLightPillar(
            c,
            targetImpact.x,
            targetImpact.y + 56,
            H * 1.15,
            210 * (1 - bp * 0.25),
            '#dc2626',
            '#f97316',
            '#ffffff',
            envB * 0.95,
            t
          );

          c.save();
          c.globalCompositeOperation = 'lighter';
          const bgGrad = c.createRadialGradient(
            targetImpact.x,
            targetImpact.y,
            boomR * 0.05,
            targetImpact.x,
            targetImpact.y,
            boomR
          );
          bgGrad.addColorStop(0, `rgba(255, 255, 255, ${envB})`);
          bgGrad.addColorStop(0.24, `rgba(254, 240, 138, ${0.96 * envB})`);
          bgGrad.addColorStop(0.50, `rgba(249, 115, 22, ${0.84 * envB})`);
          bgGrad.addColorStop(0.76, `rgba(220, 38, 38, ${0.52 * envB})`);
          bgGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
          c.fillStyle = bgGrad;
          c.beginPath();
          c.arc(targetImpact.x, targetImpact.y, boomR, 0, Math.PI * 2);
          c.fill();
          c.restore();

          // Erupting magma fire plumes radially bursting outward
          for (let f = -3; f <= 3; f++) {
            drawAnimeFlame(
              c,
              targetImpact.x + f * 36 * (0.4 + bp * 0.8),
              targetImpact.y + 42,
              (132 - Math.abs(f) * 12) * Math.sin(bp * Math.PI),
              f * 0.26,
              t * 32 + f * 1.5,
              '#dc2626',
              '#f97316',
              '#fef9c3',
              envB
            );
          }

          drawAnimeBurst(
            c,
            targetImpact.x,
            targetImpact.y,
            boomR * 0.96,
            '#fb923c',
            '#ffffff',
            Math.floor(bp * 24),
            28,
            envB
          );

          // Triple expanding plasma + emerald-ozone shockwaves
          drawShockArcs(c, targetImpact.x, targetImpact.y, 60 + bp * 460, 38 + bp * 280, bp * 2.1, '#fef08a', 14 * envB, envB, 8, 4);
          drawShockArcs(c, targetImpact.x, targetImpact.y, 44 + bp * 375, 28 + bp * 225, -bp * 2.5, '#f97316', 11 * envB, envB, 7, 7);
          drawShockArcs(c, targetImpact.x, targetImpact.y, 32 + bp * 310, 22 + bp * 180, bp * 3.0, '#4ade80', 8 * envB, envB * 0.85, 6, 9);

          // Dense blazing meteor rock fragments & cosmic starlight bursts exploding outward
          for (let k = 0; k < 28; k++) {
            const fa = (k / 28) * Math.PI * 2 + hash(k * 3.7) * 0.3;
            const fd = 44 + easeOutCubic(bp) * (360 + (k % 5) * 48);
            const sx = targetImpact.x + Math.cos(fa) * fd;
            const sy = targetImpact.y + Math.sin(fa) * fd * 0.85;
            if (k % 3 === 0) {
              drawGlintStar(c, sx, sy, 22 * (1 - bp * 0.25), fa + bp * 4, k % 2 === 0 ? '#fde047' : '#4ade80', '#ffffff', envB);
            } else {
              drawFacetedShard(
                c,
                sx,
                sy,
                34 * (1 - bp * 0.3),
                15 * (1 - bp * 0.3),
                fa + bp * 6,
                k % 2 === 0 ? '#f97316' : '#dc2626',
                '#fef08a',
                '#ffffff',
                envB
              );
            }
          }

          drawSteamClouds(c, targetImpact.x, targetImpact.y, 155 + bp * 130, bp, envB * 0.78);
        }
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        arenaEl.style.transform = '';
        cleanupGalaxyBg();
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}

function drawCrescentMoonIcon(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
  swayT: number
) {
  if (alpha <= 0.02) return;
  const swayX = Math.sin(swayT * 7.5) * 8;
  const swayY = Math.cos(swayT * 4.5) * 2.5;
  const tilt = Math.sin(swayT * 7.5) * 0.14 - 0.18;

  c.save();
  c.translate(x + swayX, y + swayY);
  c.rotate(tilt);
  c.globalAlpha = clamp01(alpha);

  // Backgroundless pure glowing golden-pink crescent moon emblem (matches Mega DNA mark style)
  const drawCrescentPath = () => {
    c.beginPath();
    c.arc(0, 0, r, Math.PI * 0.34, Math.PI * 1.68, false);
    c.bezierCurveTo(-r * 0.34, -r * 0.26, -r * 0.34, r * 0.34, Math.cos(Math.PI * 0.34) * r, Math.sin(Math.PI * 0.34) * r);
    c.closePath();
  };

  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha * 0.42);
  c.lineWidth = 7;
  c.strokeStyle = '#fde047';
  drawCrescentPath();
  c.stroke();
  c.restore();

  const moonGrad = c.createLinearGradient(-r, -r, r, r);
  moonGrad.addColorStop(0, '#fef9c3');
  moonGrad.addColorStop(0.55, '#fde047');
  moonGrad.addColorStop(1, '#f472b6');
  c.fillStyle = moonGrad;
  drawCrescentPath();
  c.fill();

  c.lineWidth = 2.2;
  c.strokeStyle = '#ffffff';
  drawCrescentPath();
  c.stroke();

  // Tiny orbiting glint star at crescent horn tip
  drawGlintStar(c, r * 0.56, -r * 0.72, r * 0.32, swayT * 2.5, '#f9a8d4', '#ffffff', alpha);
  c.restore();
}

function drawBlackEyeIcon(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
  swayT: number
) {
  if (alpha <= 0.02) return;
  const swayX = Math.sin(swayT * 7.2) * 7.5;
  const swayY = Math.cos(swayT * 4.2) * 2.2;
  const eyeScaleY = 0.88 + 0.12 * Math.abs(Math.cos(swayT * 2.4));

  c.save();
  c.translate(x + swayX, y + swayY);
  c.scale(1, eyeScaleY);
  c.globalAlpha = clamp01(alpha);

  // Backgroundless obsidian-black nightmare eye silhouette (no background card)
  const w = r * 1.45;
  const h = r * 0.82;
  const drawEyeOuter = () => {
    c.beginPath();
    c.moveTo(-w, 0);
    c.quadraticCurveTo(0, -h * 1.35, w, 0);
    c.quadraticCurveTo(0, h * 1.35, -w, 0);
    c.closePath();
  };

  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha * 0.42);
  c.lineWidth = 7;
  c.strokeStyle = '#a855f7';
  drawEyeOuter();
  c.stroke();
  c.restore();

  c.fillStyle = '#030306';
  drawEyeOuter();
  c.fill();

  c.lineWidth = 2.6;
  c.strokeStyle = '#a855f7';
  drawEyeOuter();
  c.stroke();

  // Inner sharp crimson-violet nightmare rim
  c.lineWidth = 1.2;
  c.strokeStyle = '#f43f5e';
  c.beginPath();
  c.moveTo(-w * 0.82, 0);
  c.quadraticCurveTo(0, -h * 1.02, w * 0.82, 0);
  c.quadraticCurveTo(0, h * 1.02, -w * 0.82, 0);
  c.stroke();

  // Piercing icy-cyan / crimson iris + dark slit pupil
  const irisGrad = c.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 0.44);
  irisGrad.addColorStop(0, '#e0f2fe');
  irisGrad.addColorStop(0.55, '#38bdf8');
  irisGrad.addColorStop(1, '#7e22ce');
  c.fillStyle = irisGrad;
  c.beginPath();
  c.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#020205';
  c.beginPath();
  c.ellipse(0, 0, r * 0.12, r * 0.34, 0, 0, Math.PI * 2);
  c.fill();

  c.restore();
}

export function runLunarNightmareEntryFx(
  arenaEl: HTMLElement | null,
  canvas: HTMLCanvasElement | null,
  targetEl: HTMLElement | null,
  kind: 'CRESSELIA' | 'DARKRAI',
  isPlayer: boolean
): Promise<void> {
  if (!arenaEl || !canvas || !targetEl) return Promise.resolve();
  return new Promise((res) => {
    const ar = arenaEl.getBoundingClientRect();
    const W = ar.width;
    const H = ar.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = Math.max(1, Math.floor(W * dpr));
    canvas.height = Math.max(1, Math.floor(H * dpr));
    const c = canvas.getContext('2d');
    if (!c) return res();

    const speed = getBattleSpeed();
    const dur = 980 / speed;
    const st = performance.now();
    activeFxCount++;

    const frame = (now: number) => {
      const t = clamp01((now - st) / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      const tr = targetEl.getBoundingClientRect();
      const cx = tr.left - ar.left + tr.width * 0.5;
      const cy = tr.top - ar.top + tr.height * 0.5;
      const env = easeOutCubic(clamp01(t / 0.18)) * (t > 0.72 ? clamp01((1 - t) / 0.28) : 1);

      if (kind === 'CRESSELIA') {
        // Twinkling starlight particles spiraling upward around Cresselia
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2 + t * 4.8;
          const rad = 28 + (i % 4) * 14 + Math.sin(t * Math.PI) * 18;
          const sx = cx + Math.cos(ang) * rad;
          const sy = cy + 16 - t * 58 + Math.sin(ang) * (rad * 0.52) - (i % 3) * 10;
          const sz = (5.5 + (i % 3) * 3.2) * (0.65 + 0.35 * Math.sin(t * 18 + i));
          drawGlintStar(
            c,
            sx,
            sy,
            sz,
            ang + t * 5,
            i % 3 === 0 ? '#f472b6' : i % 2 === 0 ? '#fde047' : '#bae6fd',
            '#ffffff',
            env * 0.92
          );
        }
        c.restore();

        // Mega-style backgroundless glowing Crescent Moon floating above head
        const iconY = Math.max(38, cy - (isPlayer ? 114 : 92));
        drawCrescentMoonIcon(c, cx, iconY, 22 * lerp(0.84, 1.05, env), env, t);
      } else {
        // Dark black shadow particles & dark wisps swirling around Darkrai
        c.save();
        for (let i = 0; i < 20; i++) {
          const ang = (i / 20) * Math.PI * 2 - t * 5.2;
          const rad = 24 + (i % 5) * 13 + Math.sin(t * Math.PI) * 20;
          const sx = cx + Math.cos(ang) * rad;
          const sy = cy + 20 - t * 52 + Math.sin(ang) * (rad * 0.48) - (i % 3) * 8;
          const pr = (4.5 + (i % 4) * 2.4) * env;
          c.globalAlpha = env * 0.92;
          c.fillStyle = i % 3 === 0 ? '#030306' : i % 3 === 1 ? '#18181b' : '#3b0764';
          c.beginPath();
          c.arc(sx, sy, pr, 0, Math.PI * 2);
          c.fill();
          c.lineWidth = 1.2;
          c.strokeStyle = i % 2 === 0 ? 'rgba(168, 85, 247, 0.72)' : 'rgba(244, 63, 94, 0.6)';
          c.stroke();
        }
        c.restore();

        // Mega-style backgroundless obsidian Black Eye floating above head
        const iconY = Math.max(38, cy - (isPlayer ? 114 : 92));
        drawBlackEyeIcon(c, cx, iconY, 21 * lerp(0.84, 1.05, env), env, t);
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}

export function runDarkraiCresseliaLunarDanceFx(
  arenaEl: HTMLElement | null,
  canvas: HTMLCanvasElement | null,
  assistEl: HTMLElement | null,
  darkraiEl: HTMLElement | null,
  callbacks?: {
    onCastHeal?: () => void;
    onExitStart?: () => void;
    shouldCancel?: () => boolean;
  }
): Promise<void> {
  if (!arenaEl || !canvas || !darkraiEl) return Promise.resolve();
  return new Promise((res) => {
    const ar = arenaEl.getBoundingClientRect();
    const W = ar.width;
    const H = ar.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = Math.max(1, Math.floor(W * dpr));
    canvas.height = Math.max(1, Math.floor(H * dpr));
    const c = canvas.getContext('2d');
    if (!c) return res();

    const nightBg = arenaEl.querySelector('.lunar-night-backdrop') as HTMLElement | null;
    arenaEl.classList.add('lunar-night-focus');
    if (nightBg) nightBg.style.opacity = '0';

    const speed = getBattleSpeed();
    const dur = 2650 / speed;
    const st = performance.now();
    activeFxCount++;

    let castFired = false;
    let exitFired = false;

    const cleanup = () => {
      arenaEl.classList.remove('lunar-night-focus');
      if (nightBg) nightBg.style.opacity = '';
    };

    const getCenter = (el: HTMLElement | null, fallbackX: number, fallbackY: number) => {
      if (!el) return { x: fallbackX, y: fallbackY };
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return { x: fallbackX, y: fallbackY };
      return {
        x: r.left - ar.left + r.width * 0.5,
        y: r.top - ar.top + r.height * 0.5,
      };
    };

    const frame = (now: number) => {
      if (callbacks?.shouldCancel?.()) {
        cleanup();
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
        return;
      }

      const t = clamp01((now - st) / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      const dk = getCenter(darkraiEl, W * 0.3, H * 0.65);
      const hasAssistAnchor = Boolean(assistEl);
      const cr = hasAssistAnchor ? getCenter(assistEl, dk.x + 84, dk.y - 24) : null;

      // Dreamy dark night backdrop fade in (0..0.22) -> hold -> fade out (0.86..1.0)
      if (nightBg) {
        const bgAlpha =
          t < 0.22
            ? easeOutCubic(t / 0.22)
            : t <= 0.86
              ? 1
              : clamp01((1 - t) / 0.14);
        nightBg.style.opacity = bgAlpha.toFixed(3);
      }

      // Twinkling dreamy night stars & floating aurora motes
      const skyAlpha =
        t < 0.22
          ? easeOutCubic(t / 0.22)
          : t <= 0.88
            ? 1
            : clamp01((1 - t) / 0.12);
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let s = 0; s < 32; s++) {
        const sx = (0.05 + 0.9 * hash(s * 6.3)) * W;
        const sy = (0.04 + 0.64 * hash(s * 9.7)) * H;
        const tw = 0.45 + 0.55 * Math.sin(t * 22 + s * 2.1);
        drawGlintStar(
          c,
          sx,
          sy,
          (2.6 + (s % 3) * 1.4) * Math.max(0.4, tw),
          t * 2 + s,
          s % 3 === 0 ? '#f9a8d4' : s % 2 === 0 ? '#fde047' : '#bae6fd',
          '#ffffff',
          skyAlpha * 0.78
        );
      }
      c.restore();

      if (cr && t < 0.88) {
        const cAlpha =
          t < 0.14
            ? easeOutCubic(t / 0.14)
            : t <= 0.76
              ? 1
              : clamp01((0.88 - t) / 0.12);
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let p = 0; p < 12; p++) {
          const ang = (p / 12) * Math.PI * 2 + t * 5.2;
          const pr = 36 + (p % 3) * 10;
          drawGlintStar(
            c,
            cr.x + Math.cos(ang) * pr,
            cr.y - 6 + Math.sin(ang) * (pr * 0.5),
            4.5 + (p % 3) * 2.5,
            ang,
            p % 2 === 0 ? '#fde047' : '#f472b6',
            '#ffffff',
            cAlpha * 0.82
          );
        }
        c.restore();
        drawCrescentMoonIcon(c, cr.x, Math.max(36, cr.y - 82), 19, cAlpha, t);
      }

      // Giant Dreamy Crescent Moon descending smoothly from the night sky (t = 0.12..0.88)
      if (t >= 0.12 && t <= 0.90) {
        const descP = easeOutCubic(clamp01((t - 0.12) / 0.36));
        const moonFade =
          t < 0.22
            ? clamp01((t - 0.12) / 0.10)
            : t <= 0.78
              ? 1
              : clamp01((0.90 - t) / 0.12);
        const moonX = cr ? lerp(W * 0.52, (cr.x + dk.x) * 0.5, 0.55) : lerp(W * 0.5, dk.x, 0.42);
        const moonY = lerp(-56, Math.max(66, H * 0.21), descP) + Math.sin(t * 10) * 3;
        const moonR = 46 * lerp(0.82, 1.06, descP);

        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp01(moonFade * 0.34);
        const halo = c.createRadialGradient(moonX - 8, moonY, moonR * 0.2, moonX - 8, moonY, moonR * 1.9);
        halo.addColorStop(0, '#fef08a');
        halo.addColorStop(0.5, '#f472b6');
        halo.addColorStop(1, 'transparent');
        c.fillStyle = halo;
        c.beginPath();
        c.arc(moonX - 8, moonY, moonR * 1.9, 0, Math.PI * 2);
        c.fill();

        c.globalAlpha = clamp01(moonFade);
        c.fillStyle = '#fef9c3';
        c.beginPath();
        c.arc(moonX, moonY, moonR, Math.PI * 0.36, Math.PI * 1.70, false);
        c.bezierCurveTo(
          moonX - moonR * 0.36,
          moonY - moonR * 0.24,
          moonX - moonR * 0.32,
          moonY + moonR * 0.36,
          moonX + Math.cos(Math.PI * 0.36) * moonR,
          moonY + Math.sin(Math.PI * 0.36) * moonR
        );
        c.closePath();
        c.fill();
        c.restore();

        // Phase 2 (t = 0.48..0.88): Lunar Dance (초승달의기도) moonbeams & petals pour directly onto Darkrai
        if (t >= 0.48) {
          if (!castFired) {
            castFired = true;
            callbacks?.onCastHeal?.();
          }
          const ct = clamp01((t - 0.48) / 0.40);
          const cAlpha = Math.sin(ct * Math.PI);

          drawMagicSeal(c, dk.x, dk.y + 34, 118 * easeOutCubic(Math.min(1, ct * 2)), 0.36, ct * 4.5, '#f472b6', '#fef08a', 8, cAlpha);
          drawLightPillar(c, dk.x, dk.y + 42, 320, 108, '#db2777', '#f9a8d4', '#fef9c3', cAlpha * 0.88, ct);

          drawAnimeRibbon(c, moonX, moonY, dk.x, dk.y + 18, 1, 56, 11, -ct * 20, 26, '#f472b6', '#fef08a', cAlpha);
          drawAnimeRibbon(
            c,
            cr ? cr.x : moonX + 18,
            cr ? cr.y - 6 : moonY + 10,
            dk.x,
            dk.y + 14,
            -1,
            44,
            10,
            ct * 22 + 1.5,
            22,
            '#38bdf8',
            '#ffffff',
            cAlpha
          );
          drawAnimeBurst(c, dk.x, dk.y + 6, 195 * cAlpha, '#f472b6', '#fef08a', 15, 18, cAlpha * 0.78);
          drawShockArcs(c, dk.x, dk.y + 16, 36 + ct * 145, 14 + ct * 56, ct * 3.5, '#f9a8d4', 7, cAlpha, 6, 2);

          for (let k = 0; k < 14; k++) {
            const oa = (k / 14) * Math.PI * 2 + ct * 4.5;
            drawOrganicBlade(
              c,
              dk.x + Math.cos(oa) * 72,
              dk.y + 30 - ct * 116 + Math.sin(oa) * 24,
              28,
              9,
              oa,
              k % 2 ? '#fde047' : '#f472b6',
              '#ffffff',
              cAlpha
            );
          }
        }
      }

      if (t >= 0.82 && !exitFired) {
        exitFired = true;
        callbacks?.onExitStart?.();
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        cleanup();
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}

export function runDarkraiVoidSynergyFx(
  arenaEl: HTMLElement | null,
  canvas: HTMLCanvasElement | null,
  assistEl: HTMLElement | null,
  defenderEl: HTMLElement | null,
  callbacks?: {
    onDarkVoidImpact?: () => void;
    onExitStart?: () => void;
    shouldCancel?: () => boolean;
  }
): Promise<void> {
  if (!arenaEl || !canvas || !defenderEl) return Promise.resolve();
  return new Promise((res) => {
    const ar = arenaEl.getBoundingClientRect();
    const W = ar.width;
    const H = ar.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = Math.max(1, Math.floor(W * dpr));
    canvas.height = Math.max(1, Math.floor(H * dpr));
    const c = canvas.getContext('2d');
    if (!c) return res();

    const voidBg = arenaEl.querySelector('.dark-void-backdrop') as HTMLElement | null;
    arenaEl.classList.add('dark-void-focus');
    if (voidBg) voidBg.style.opacity = '0';

    const speed = getBattleSpeed();
    const dur = 2450 / speed;
    const st = performance.now();
    activeFxCount++;

    let impactFired = false;
    let exitFired = false;

    const cleanup = () => {
      arenaEl.classList.remove('dark-void-focus');
      if (voidBg) voidBg.style.opacity = '';
    };

    const getCenter = (el: HTMLElement | null, fallbackX: number, fallbackY: number) => {
      if (!el) return { x: fallbackX, y: fallbackY };
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return { x: fallbackX, y: fallbackY };
      return {
        x: r.left - ar.left + r.width * 0.5,
        y: r.top - ar.top + r.height * 0.5,
      };
    };

    const frame = (now: number) => {
      if (callbacks?.shouldCancel?.()) {
        cleanup();
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
        return;
      }

      const t = clamp01((now - st) / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      const dc = getCenter(defenderEl, W * 0.72, H * 0.34);
      const dk = getCenter(assistEl, W * 0.32, H * 0.62);

      // Pitch-black Void backdrop fade in (0..0.18) -> hold -> fade out (0.86..1.0)
      if (voidBg) {
        const bgAlpha =
          t < 0.18
            ? easeOutCubic(t / 0.18)
            : t <= 0.86
              ? 1
              : clamp01((1 - t) / 0.14);
        voidBg.style.opacity = bgAlpha.toFixed(3);
      }

      // Darkrai entry black shadow particles + Black Eye icon floating above him
      if (t < 0.88) {
        const dAlpha =
          t < 0.14
            ? easeOutCubic(t / 0.14)
            : t <= 0.76
              ? 1
              : clamp01((0.88 - t) / 0.12);
        c.save();
        for (let p = 0; p < 16; p++) {
          const ang = (p / 16) * Math.PI * 2 - t * 5.6;
          const pr = 30 + (p % 4) * 11;
          const px = dk.x + Math.cos(ang) * pr;
          const py = dk.y + 8 - t * 34 + Math.sin(ang) * (pr * 0.46);
          c.globalAlpha = dAlpha * 0.9;
          c.fillStyle = p % 2 === 0 ? '#030306' : '#27272a';
          c.beginPath();
          c.arc(px, py, 4 + (p % 3) * 2, 0, Math.PI * 2);
          c.fill();
          c.lineWidth = 1.1;
          c.strokeStyle = p % 3 === 0 ? 'rgba(244, 63, 94, 0.65)' : 'rgba(168, 85, 247, 0.72)';
          c.stroke();
        }
        c.restore();
        drawBlackEyeIcon(c, dk.x, Math.max(36, dk.y - 82), 19, dAlpha, t);
      }

      // Phase 2 (t = 0.24..0.90): Darkrai casts 다크홀 (Dark Void) while facing opponent!
      if (t >= 0.24 && t <= 0.90) {
        const vt = clamp01((t - 0.24) / 0.66);
        const alpha = Math.sin(vt * Math.PI);

        // Dark void shadow beams surging from Darkrai across the abyss toward the opponent
        if (vt < 0.62) {
          const beamP = easeOutCubic(clamp01(vt / 0.45));
          const bx = lerp(dk.x, dc.x, beamP);
          const by = lerp(dk.y - 10, dc.y + 10, beamP);
          drawAnimeRibbon(c, dk.x, dk.y - 10, bx, by, 1, 22, 11, t * 22, 16, '#7e22ce', '#f43f5e', alpha * 0.92);
          drawAnimeRibbon(c, dk.x, dk.y - 4, bx, by, -1, 18, 9, -t * 20, 14, '#1e1b4b', '#c084fc', alpha * 0.85);
        }

        const r = easeOutExpo(Math.min(1, vt * 1.8)) * 136;
        c.save();
        const g = c.createRadialGradient(dc.x, dc.y + 20, 8, dc.x, dc.y + 20, r);
        g.addColorStop(0, 'rgba(0, 0, 0, 0.99)');
        g.addColorStop(0.55, 'rgba(67, 20, 120, 0.88)');
        g.addColorStop(0.84, 'rgba(225, 29, 72, 0.56)');
        g.addColorStop(1, 'transparent');
        c.globalAlpha = clamp01(alpha * 1.15);
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(dc.x, dc.y + 22, r, r * 0.56, 0, 0, Math.PI * 2);
        c.fill();

        c.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 8; k++) {
          const ka = (k / 8) * Math.PI * 2 + vt * 7.2;
          const ox = dc.x + Math.cos(ka) * (r * 0.94);
          const oy = dc.y + 22 + Math.sin(ka) * (r * 0.50);
          drawAnimeRibbon(c, ox, oy, dc.x, dc.y - 26, alpha, 24, 10, vt * 18 + k, 14, '#7e22ce', '#f43f5e', alpha * 0.92);
        }
        drawMagicSeal(c, dc.x, dc.y + 22, r * 0.94, 0.46, -vt * 5.2, '#a855f7', '#fb7185', 8, alpha * 0.92);
        drawShockArcs(c, dc.x, dc.y + 18, r * (1.22 - vt * 0.55), r * 0.66 * (1.22 - vt * 0.55), vt * 8, '#c084fc', 7.5, alpha, 5, 3);

        for (let m = 0; m < 10; m++) {
          const ma = (m / 10) * Math.PI * 2 + vt * 4.2;
          const mr = 24 + vt * 102;
          drawSphereOrb(
            c,
            dc.x + Math.cos(ma) * mr,
            dc.y + 16 - vt * 65 + Math.sin(ma) * 18,
            8.5 * alpha,
            '#581c87',
            '#c084fc',
            '#fecdd3',
            alpha * 0.88
          );
        }
        c.restore();

        if (vt >= 0.48 && !impactFired) {
          impactFired = true;
          callbacks?.onDarkVoidImpact?.();
        }
      }

      if (t >= 0.82 && !exitFired) {
        exitFired = true;
        callbacks?.onExitStart?.();
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        cleanup();
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}



