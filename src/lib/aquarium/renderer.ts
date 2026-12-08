import { SeededRNG, generateLightningPoints, type Point2D } from './rng';
import { sampleCurrent } from './simulation';
import type { FishState, TankSimulationState } from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

type GlowSprite = OffscreenCanvas | HTMLCanvasElement;
const glowSpriteCache = new Map<string, GlowSprite>();
const bokehSpriteCache = new Map<string, GlowSprite>();

function createCanvasSprite(size: number): GlowSprite | null {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(size, size);
  }
  if (typeof document !== 'undefined') {
    const el = document.createElement('canvas');
    el.width = size;
    el.height = size;
    return el;
  }
  return null;
}

function getGlowSprite(color: string): GlowSprite | null {
  const existing = glowSpriteCache.get(color);
  if (existing) return existing;

  const size = 64;
  const sprite = createCanvasSprite(size);
  if (!sprite) return null;

  const sctx = sprite.getContext('2d') as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!sctx) return null;

  const half = size * 0.5;
  const grad = sctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, color);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, size, size);

  if (glowSpriteCache.size >= 80) {
    glowSpriteCache.clear();
  }
  glowSpriteCache.set(color, sprite);
  return sprite;
}

function getBokehSprite(isBokeh: boolean): GlowSprite | null {
  const key = isBokeh ? 'bokeh' : 'snow';
  const existing = bokehSpriteCache.get(key);
  if (existing) return existing;

  const size = 48;
  const sprite = createCanvasSprite(size);
  if (!sprite) return null;

  const sctx = sprite.getContext('2d') as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!sctx) return null;

  const half = size * 0.5;
  const grad = sctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(198, 244, 255, 1)');
  grad.addColorStop(isBokeh ? 0.5 : 0.35, isBokeh ? 'rgba(128, 214, 242, 0.48)' : 'rgba(128, 214, 242, 0.35)');
  grad.addColorStop(1, 'rgba(80, 180, 220, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, size, size);

  bokehSpriteCache.set(key, sprite);
  return sprite;
}

/**
 * Draws a soft multi-stop radial glow dot using a cached offscreen sprite (zero shadowBlur).
 */
function drawGlowDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
): void {
  if (alpha <= 0.01 || radius <= 0.2) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const sprite = getGlowSprite(color);
  if (sprite) {
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  } else {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function evalBioPulse(fish: FishState, nodeIndex: number, nodeCount: number): number {
  const { genome, bioPhase, startleLevel } = fish;
  const phase = bioPhase;
  let pulse = 0.7;

  switch (genome.bioPulseMode) {
    case 'steady':
      pulse = 0.74 + 0.14 * Math.sin(phase * 0.65);
      break;
    case 'sine':
      pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(phase));
      break;
    case 'heartbeat': {
      const cycle = (((phase / (Math.PI * 2)) % 1) + 1) % 1;
      const b1 = Math.exp(-Math.pow((cycle - 0.14) / 0.06, 2));
      const b2 = Math.exp(-Math.pow((cycle - 0.32) / 0.075, 2)) * 0.78;
      pulse = 0.16 + 0.84 * Math.max(b1, b2);
      break;
    }
    case 'wave': {
      const offset = nodeCount > 1 ? (nodeIndex / (nodeCount - 1)) * Math.PI * 1.6 : 0;
      pulse = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(phase - offset));
      break;
    }
    case 'startle': {
      const shimmer = 0.16 + 0.08 * Math.sin(phase * 0.8);
      pulse = shimmer + (1 - shimmer) * clamp(startleLevel, 0, 1);
      break;
    }
  }

  return clamp(pulse * genome.bioIntensity, 0.08, 1);
}

function getWaterVeilAlpha(depth: number): number {
  const d = clamp(depth, 0, 1);
  if (d >= 0.7) {
    return 0.13 + ((1 - d) / 0.3) * 0.06;
  }
  if (d >= 0.35) {
    return 0.19 + ((0.7 - d) / 0.35) * 0.31;
  }
  return 0.5 + ((0.35 - d) / 0.35) * 0.22;
}

function applyWaterAbsorptionTint(ctx: CanvasRenderingContext2D, depth: number): void {
  const d = clamp(depth, 0, 1);
  const waterTintAlpha = getWaterVeilAlpha(d);
  const r = Math.round(6 + (1 - d) * 6);
  const g = Math.round(38 - (1 - d) * 5);
  const b = Math.round(56 - (1 - d) * 4);
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${waterTintAlpha.toFixed(3)})`;
  ctx.fill();
}

function drawBackdropDetails(ctx: CanvasRenderingContext2D, state: TankSimulationState): void {
  const { width, height, time, lightShafts, motes, rocks, flora } = state;

  // Undulating top-surface caustics wave ribbons
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ribbonH = Math.min(120, height * 0.16);
  for (let band = 0; band < 2; band++) {
    const grad = ctx.createLinearGradient(0, 0, 0, ribbonH);
    grad.addColorStop(0, band === 0 ? 'rgba(130, 232, 255, 0.06)' : 'rgba(94, 234, 212, 0.04)');
    grad.addColorStop(1, 'rgba(10, 40, 80, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    const steps = 10;
    for (let s = steps; s >= 0; s--) {
      const px = (s / steps) * width;
      const wave =
        Math.sin(px * 0.008 + time * (0.7 + band * 0.25) + band * 1.8) * (12 + band * 6) +
        Math.cos(px * 0.014 - time * 0.5) * 6;
      ctx.lineTo(px, ribbonH * (0.62 + band * 0.22) + wave);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Soft overhead light shafts
  for (const shaft of lightShafts) {
    const sway = Math.sin(time * 0.22 + shaft.phase) * 18;
    const x0 = shaft.topX + sway;
    const x1 = x0 + shaft.width;
    const bx0 = x0 + shaft.skew;
    const bx1 = x1 + shaft.skew * 1.15 + shaft.width * 0.35;

    const grad = ctx.createLinearGradient(0, 0, 0, height * 0.88);
    grad.addColorStop(0, `rgba(110, 210, 245, ${shaft.alpha.toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(60, 155, 210, ${(shaft.alpha * 0.45).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(10, 40, 80, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x1, 0);
    ctx.lineTo(bx1, height * 0.88);
    ctx.lineTo(bx0, height * 0.88);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Faint drifting background abyssal motes
  ctx.save();
  for (const m of motes) {
    if (m.isForeground) continue;
    const twinkle = 0.65 + 0.35 * Math.sin(time * 1.4 + m.phase);
    ctx.fillStyle = `rgba(148, 224, 245, ${(m.alpha * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Low-contrast silhouetted flora along bottom edge
  ctx.save();
  for (const cluster of flora) {
    const flow = sampleCurrent(cluster.x, height - 40, time);
    for (const stem of cluster.stems) {
      const baseX = cluster.x + stem.offsetX;
      const baseY = height + 4;
      const sway = Math.sin(time * 0.95 + stem.phase) * 9 + flow.x * 0.65;
      const tipX = baseX + stem.curve + sway;
      const tipY = height - stem.height;

      ctx.strokeStyle = 'rgba(10, 28, 48, 0.72)';
      ctx.lineWidth = stem.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(
        baseX + stem.curve * 0.35 + sway * 0.4,
        height - stem.height * 0.55,
        tipX,
        tipY,
      );
      ctx.stroke();

      if (stem.hasTipGlow) {
        const tipAlpha = 0.2 + 0.14 * Math.sin(time * 1.3 + stem.phase);
        drawGlowDot(ctx, tipX, tipY, 7, 'hsl(182 90% 62%)', tipAlpha);
      }
    }
  }
  ctx.restore();

  // Low-contrast silhouetted rocks + caustic ridge shimmer
  ctx.save();
  for (const rock of rocks) {
    const left = rock.x - rock.width * 0.5;
    const right = rock.x + rock.width * 0.5;
    const r0 = rock.ridgeOffsets[0] ?? 0.75;
    const r1 = rock.ridgeOffsets[1] ?? 0.95;
    const r2 = rock.ridgeOffsets[2] ?? 0.7;

    ctx.fillStyle = 'rgba(4, 11, 22, 0.88)';
    ctx.strokeStyle = 'rgba(56, 130, 175, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, height + 2);
    ctx.quadraticCurveTo(
      left + rock.width * 0.2,
      height - rock.height * r0,
      rock.x - rock.width * 0.08,
      height - rock.height * r1,
    );
    ctx.quadraticCurveTo(
      left + rock.width * 0.76,
      height - rock.height * r2,
      right,
      height + 2,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const shimmer = 0.04 + 0.03 * Math.sin(time * 0.9 + rock.x * 0.02);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(110, 215, 248, ${shimmer.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(
      rock.x - rock.width * 0.06,
      height - rock.height * r1 * 0.78,
      rock.width * 0.22,
      Math.max(2.5, rock.height * 0.12),
      -0.08,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// ─── Composable Body Chassis Paths (12 styles) ───────────────────────────────

function drawRibbonBodyPath(
  ctx: CanvasRenderingContext2D,
  len: number,
  halfH: number,
  peduncleHalfH: number,
  swimPhase: number,
  swimAmp: number,
): number {
  const segments = 10;
  const topPts: Point2D[] = [];
  const botPts: Point2D[] = [];
  let tailY = 0;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = len * 0.5 - t * len;
    const wave = Math.sin(swimPhase - t * 4.4) * len * swimAmp * 0.22 * t * t;
    const profile =
      t < 0.14
        ? Math.sin((t / 0.14) * Math.PI * 0.5)
        : 1 - Math.pow((t - 0.14) / 0.86, 1.35) * (1 - peduncleHalfH / halfH);
    const r = Math.max(peduncleHalfH * 0.85, halfH * profile);
    topPts.push({ x, y: wave - r });
    botPts.push({ x, y: wave + r });
    if (i === segments) tailY = wave;
  }

  ctx.beginPath();
  ctx.moveTo(topPts[0]!.x, topPts[0]!.y);
  for (let i = 1; i < topPts.length; i++) {
    const prev = topPts[i - 1]!;
    const curr = topPts[i]!;
    ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + curr.x) * 0.5, (prev.y + curr.y) * 0.5);
  }
  ctx.lineTo(topPts[topPts.length - 1]!.x, topPts[topPts.length - 1]!.y);
  ctx.lineTo(botPts[botPts.length - 1]!.x, botPts[botPts.length - 1]!.y);
  for (let i = botPts.length - 2; i >= 0; i--) {
    const next = botPts[i + 1]!;
    const curr = botPts[i]!;
    ctx.quadraticCurveTo(next.x, next.y, (next.x + curr.x) * 0.5, (next.y + curr.y) * 0.5);
  }
  ctx.closePath();
  return tailY;
}

function drawSegmentedBodyPath(
  ctx: CanvasRenderingContext2D,
  len: number,
  halfH: number,
  peduncleHalfH: number,
  tailWag: number,
): void {
  const segs = 5;
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const x0 = len * 0.5 - t0 * len;
    const x1 = len * 0.5 - t1 * len;
    const xm = (x0 + x1) * 0.5;
    const arch = Math.sin(Math.min(1, t0 + 0.12) * Math.PI * 0.85);
    const h = Math.max(peduncleHalfH, halfH * (0.45 + arch * 0.65));
    const yEnd = t1 >= 0.99 ? -peduncleHalfH + tailWag : -h * 0.88;
    ctx.quadraticCurveTo(xm, -h * 1.12, x1, yEnd);
  }
  ctx.lineTo(-len * 0.5, peduncleHalfH + tailWag);
  for (let i = segs - 1; i >= 0; i--) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const x0 = len * 0.5 - t0 * len;
    const x1 = len * 0.5 - t1 * len;
    const xm = (x0 + x1) * 0.5;
    const arch = Math.sin(Math.min(1, t0 + 0.12) * Math.PI * 0.85);
    const h = Math.max(peduncleHalfH, halfH * (0.45 + arch * 0.65));
    const yEnd = i === 0 ? 0 : h * 0.78;
    ctx.quadraticCurveTo(xm, h * 0.96, x0, yEnd);
  }
  ctx.closePath();
}

function buildSolidChassisPath(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  len: number,
  halfH: number,
  peduncleHalfH: number,
  tailWag: number,
): number {
  const { genome } = fish;
  const noseX = len * 0.5;
  const tailX = -len * 0.5;
  const upperJawDrop = genome.isPredatorMorph ? fish.jawOpen * halfH * 0.12 : 0;
  const noseY = -upperJawDrop;

  switch (genome.chassis) {
    case 'ribbon':
      return drawRibbonBodyPath(ctx, len, halfH, peduncleHalfH, fish.swimPhase, genome.swimAmp);

    case 'segmented':
      drawSegmentedBodyPath(ctx, len, halfH, peduncleHalfH, tailWag);
      return tailWag;

    case 'ray-wing': {
      ctx.beginPath();
      ctx.moveTo(noseX, 0);
      ctx.bezierCurveTo(len * 0.25, -halfH * 0.65, len * 0.08, -halfH * 1.18, -len * 0.12, -halfH * 0.92);
      ctx.quadraticCurveTo(-len * 0.34, -peduncleHalfH * 1.3, tailX, -peduncleHalfH + tailWag);
      ctx.lineTo(tailX, peduncleHalfH + tailWag);
      ctx.quadraticCurveTo(-len * 0.34, peduncleHalfH * 1.3, -len * 0.12, halfH * 0.92);
      ctx.bezierCurveTo(len * 0.08, halfH * 1.18, len * 0.25, halfH * 0.65, noseX, 0);
      ctx.closePath();
      return tailWag;
    }

    case 'mantle': {
      ctx.beginPath();
      ctx.moveTo(noseX, 0);
      ctx.bezierCurveTo(len * 0.36, -halfH * 0.45, len * 0.16, -halfH * 1.04, -len * 0.18, -halfH * 0.85);
      ctx.quadraticCurveTo(-len * 0.4, -halfH * 0.55, tailX, -peduncleHalfH * 1.2 + tailWag);
      ctx.lineTo(tailX, peduncleHalfH * 1.2 + tailWag);
      ctx.quadraticCurveTo(-len * 0.4, halfH * 0.55, -len * 0.18, halfH * 0.85);
      ctx.bezierCurveTo(len * 0.16, halfH * 1.04, len * 0.36, halfH * 0.45, noseX, 0);
      ctx.closePath();
      return tailWag;
    }

    case 'bulbous': {
      ctx.beginPath();
      ctx.moveTo(noseX * 0.94, noseY);
      ctx.bezierCurveTo(len * 0.38, -halfH * 1.15, -len * 0.02, -halfH * 1.05, tailX, -peduncleHalfH + tailWag);
      ctx.lineTo(tailX, peduncleHalfH + tailWag);
      ctx.bezierCurveTo(-len * 0.04, halfH * 1.12, len * 0.34, halfH * 1.16, noseX * 0.82, halfH * (0.34 + fish.jawOpen * 0.26));
      ctx.lineTo(noseX * 0.94, noseY);
      ctx.closePath();
      return tailWag;
    }

    case 'lancet': {
      ctx.beginPath();
      ctx.moveTo(noseX * 1.05, noseY);
      ctx.quadraticCurveTo(len * 0.12, -halfH * 0.96, tailX, -peduncleHalfH * 0.85 + tailWag);
      ctx.lineTo(tailX, peduncleHalfH * 0.85 + tailWag);
      ctx.quadraticCurveTo(len * 0.1, halfH * 0.92, noseX * 0.85, halfH * (0.2 + fish.jawOpen * 0.22));
      ctx.lineTo(noseX * 1.05, noseY);
      ctx.closePath();
      return tailWag;
    }

    case 'crested': {
      ctx.beginPath();
      ctx.moveTo(noseX, noseY);
      ctx.bezierCurveTo(len * 0.3, -halfH * 1.18, len * 0.02, -halfH * 1.15, tailX, -peduncleHalfH + tailWag);
      ctx.lineTo(tailX, peduncleHalfH + tailWag);
      ctx.bezierCurveTo(-len * 0.08, halfH * 0.92, len * 0.24, halfH * 0.86, noseX * 0.88, halfH * 0.22);
      ctx.quadraticCurveTo(noseX * 0.96, halfH * 0.1, noseX, noseY);
      ctx.closePath();
      return tailWag;
    }

    case 'torpedo':
    case 'disc':
    case 'leviathan':
    default: {
      const dorsalPeakX = len * (0.06 - genome.noseTaper * 0.08);
      const bellyPeakX = len * (0.14 - (1 - genome.bellyCurve) * 0.08);

      ctx.beginPath();
      ctx.moveTo(noseX, noseY);
      ctx.bezierCurveTo(
        noseX - len * (0.14 + genome.noseTaper * 0.12),
        -halfH * (0.72 + (1 - genome.noseTaper) * 0.25),
        dorsalPeakX - len * 0.16,
        -halfH * 1.05,
        tailX,
        -peduncleHalfH + tailWag,
      );
      ctx.lineTo(tailX, peduncleHalfH + tailWag);

      const chinX = genome.isPredatorMorph ? noseX - len * 0.18 : noseX - len * 0.08;
      const chinY = genome.isPredatorMorph
        ? halfH * (0.28 + fish.jawOpen * 0.22)
        : halfH * 0.14;
      ctx.bezierCurveTo(
        bellyPeakX - len * 0.28,
        halfH * (0.78 + genome.bellyCurve * 0.34),
        noseX - len * (0.18 + genome.noseTaper * 0.08),
        halfH * (0.58 + genome.bellyCurve * 0.28),
        chinX,
        chinY,
      );

      if (genome.isPredatorMorph && fish.jawOpen > 0.06) {
        ctx.lineTo(noseX - len * 0.2, halfH * 0.06);
        ctx.lineTo(noseX, noseY);
      } else {
        ctx.quadraticCurveTo(noseX - len * 0.02, halfH * 0.12, noseX, noseY);
      }
      ctx.closePath();
      return tailWag;
    }
  }
}

// ─── Composable Tail / Plume / Tentacle Styles (10 styles) ───────────────────

function drawTailFeature(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  tailX: number,
  tailY: number,
  peduncleHalfH: number,
  tailLag: number,
  finAlpha: number,
): Point2D[] {
  const { genome, swimPhase } = fish;
  const tl = genome.tailLength;
  const ts = genome.tailSpread;
  const sharp = genome.finSharpness;
  const tips: Point2D[] = [];

  if (genome.tailStyle === 'tentacle-cluster') {
    const count = genome.tentacleCount;
    for (let t = 0; t < count; t++) {
      const frac = count > 1 ? t / (count - 1) : 0.5;
      const attachY = tailY + (frac - 0.5) * peduncleHalfH * 2.1;
      const isOral = t % 2 === 0;
      const armLen = tl * (isOral ? 1.35 : 1.7);
      ctx.save();
      ctx.strokeStyle = isOral ? genome.palette.finEdge : genome.palette.bioGlow;
      ctx.globalAlpha = (isOral ? 0.65 : 0.5) * (0.65 + fish.depth * 0.35);
      ctx.lineWidth = isOral ? 2.2 : 1.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX + 2, attachY);
      let tipX = tailX;
      let tipY = attachY;
      for (let s = 1; s <= 6; s++) {
        const st = s / 6;
        tipX = tailX - st * armLen;
        tipY = attachY + Math.sin(swimPhase - st * 3.8 + t * 0.7) * (3 + st * 9);
        ctx.lineTo(tipX, tipY);
      }
      ctx.stroke();
      tips.push({ x: tipX, y: tipY });
      ctx.restore();
    }
    return tips;
  }

  if (genome.tailStyle === 'siphonophore-plumes') {
    const plumes = genome.plumeCount;
    for (let p = 0; p < plumes; p++) {
      const frac = plumes > 1 ? p / (plumes - 1) : 0.5;
      const baseAngle = (frac - 0.5) * 0.65;
      const plumeLen = tl * (1.25 + (1 - Math.abs(frac - 0.5)) * 0.65);
      const topPts: Point2D[] = [];
      const botPts: Point2D[] = [];
      let endX = tailX;
      let endY = tailY;
      for (let s = 0; s <= 7; s++) {
        const st = s / 7;
        const wave = Math.sin(swimPhase - st * 4.2 + p * 0.9) * (3 + st * 11);
        const cx = tailX + 4 - st * plumeLen;
        const cy = tailY + Math.sin(baseAngle) * st * ts * 1.4 + wave;
        const w = Math.max(1.2, peduncleHalfH * (0.85 * (1 - st * 0.8)));
        topPts.push({ x: cx, y: cy - w });
        botPts.push({ x: cx, y: cy + w });
        endX = cx;
        endY = cy;
      }
      ctx.save();
      ctx.globalAlpha = finAlpha;
      const pGrad = ctx.createLinearGradient(tailX, tailY, endX, endY);
      pGrad.addColorStop(0, genome.palette.fin);
      pGrad.addColorStop(0.65, genome.palette.finEdge);
      pGrad.addColorStop(1, genome.palette.bioGlow);
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.moveTo(topPts[0]!.x, topPts[0]!.y);
      for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i]!.x, topPts[i]!.y);
      for (let i = botPts.length - 1; i >= 0; i--) ctx.lineTo(botPts[i]!.x, botPts[i]!.y);
      ctx.closePath();
      ctx.fill();
      tips.push({ x: endX, y: endY });
      ctx.restore();
    }
    return tips;
  }

  if (genome.tailStyle === 'whip') {
    ctx.save();
    ctx.strokeStyle = genome.palette.finEdge;
    ctx.globalAlpha = Math.min(0.85, finAlpha + 0.14);
    ctx.lineWidth = Math.max(1.5, peduncleHalfH * 0.65);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX + 2, tailY);
    let endX = tailX;
    let endY = tailY;
    for (let s = 1; s <= 7; s++) {
      const st = s / 7;
      endX = tailX - st * tl * 1.45;
      endY = tailY + Math.sin(swimPhase - st * 4.5) * ts * 0.65 * st;
      ctx.lineTo(endX, endY);
    }
    ctx.stroke();
    tips.push({ x: endX, y: endY });
    ctx.restore();
    return tips;
  }

  const grad = ctx.createLinearGradient(tailX, tailY, tailX - tl, tailY + tailLag);
  grad.addColorStop(0, genome.palette.fin);
  grad.addColorStop(0.72, genome.palette.finEdge);
  grad.addColorStop(1, 'rgba(6, 18, 32, 0.72)');

  ctx.save();
  ctx.globalAlpha = finAlpha;
  ctx.fillStyle = grad;
  ctx.strokeStyle = genome.palette.finEdge;
  ctx.lineWidth = 1;

  const topTipX = tailX - tl;
  const topTipY = tailY - ts + tailLag * 1.1;
  const botTipX = tailX - tl;
  const botTipY = tailY + ts + tailLag * 1.1;

  ctx.beginPath();
  ctx.moveTo(tailX + 2, tailY - peduncleHalfH * 0.9);

  switch (genome.tailStyle) {
    case 'crescent':
      ctx.quadraticCurveTo(tailX - tl * 0.4, tailY - ts * 0.95 + tailLag * 0.5, topTipX, topTipY);
      ctx.quadraticCurveTo(tailX - tl * (0.42 - sharp * 0.12), tailY + tailLag * 0.7, botTipX, botTipY);
      ctx.quadraticCurveTo(tailX - tl * 0.4, tailY + ts * 0.95 + tailLag * 0.5, tailX + 2, tailY + peduncleHalfH * 0.9);
      tips.push({ x: topTipX, y: topTipY }, { x: botTipX, y: botTipY });
      break;
    case 'ribbon-tail': {
      const wave1 = tailLag * 1.35;
      const tip1 = { x: tailX - tl * 1.18, y: tailY - ts * 0.45 + wave1 };
      const tip2 = { x: tailX - tl * 1.12, y: tailY + ts * 0.48 + wave1 * 0.85 };
      ctx.bezierCurveTo(tailX - tl * 0.45, tailY - ts * 0.9, tailX - tl * 0.85, tailY - ts * 0.1 + wave1, tip1.x, tip1.y);
      ctx.quadraticCurveTo(tailX - tl * 0.82, tailY + wave1 * 0.9, tip2.x, tip2.y);
      ctx.bezierCurveTo(tailX - tl * 0.8, tailY + ts * 0.25 + wave1, tailX - tl * 0.42, tailY + ts * 0.85, tailX + 2, tailY + peduncleHalfH * 0.9);
      tips.push(tip1, tip2);
      break;
    }
    case 'twin-lobe': {
      const t1 = { x: tailX - tl * 1.22, y: tailY - ts * 0.88 + tailLag * 1.2 };
      const t2 = { x: tailX - tl * 1.22, y: tailY + ts * 0.88 + tailLag * 1.2 };
      ctx.bezierCurveTo(tailX - tl * 0.4, tailY - ts * 1.1, tailX - tl * 0.85, tailY - ts * 0.4 + tailLag, t1.x, t1.y);
      ctx.quadraticCurveTo(tailX - tl * 0.55, tailY + tailLag * 0.5, tailX - tl * 0.25, tailY + tailLag * 0.4);
      ctx.quadraticCurveTo(tailX - tl * 0.55, tailY + tailLag * 0.5, t2.x, t2.y);
      ctx.bezierCurveTo(tailX - tl * 0.85, tailY + ts * 0.4 + tailLag, tailX - tl * 0.4, tailY + ts * 1.1, tailX + 2, tailY + peduncleHalfH * 0.9);
      tips.push(t1, t2);
      break;
    }
    case 'fan':
    case 'paddle': {
      const span = genome.tailStyle === 'paddle' ? 0.72 : 1.0;
      ctx.quadraticCurveTo(tailX - tl * 0.55, tailY - ts * 0.85 * span, topTipX + tl * 0.08, tailY - ts * span + tailLag);
      ctx.bezierCurveTo(tailX - tl * 1.18, tailY - ts * 0.35 * span + tailLag, tailX - tl * 1.18, tailY + ts * 0.35 * span + tailLag, botTipX + tl * 0.08, tailY + ts * span + tailLag);
      ctx.quadraticCurveTo(tailX - tl * 0.55, tailY + ts * 0.85 * span, tailX + 2, tailY + peduncleHalfH * 0.9);
      tips.push({ x: tailX - tl * 1.05, y: tailY + tailLag });
      break;
    }
    case 'jagged': {
      ctx.lineTo(topTipX, topTipY);
      ctx.lineTo(tailX - tl * 0.72, tailY - ts * 0.42 + tailLag * 0.8);
      ctx.lineTo(tailX - tl * 0.44, tailY + tailLag * 0.65);
      ctx.lineTo(tailX - tl * 0.74, tailY + ts * 0.44 + tailLag * 0.8);
      ctx.lineTo(botTipX, botTipY);
      ctx.lineTo(tailX + 2, tailY + peduncleHalfH * 0.9);
      tips.push({ x: topTipX, y: topTipY }, { x: botTipX, y: botTipY });
      break;
    }
    case 'forked':
    default:
      ctx.quadraticCurveTo(tailX - tl * 0.45, tailY - ts * 0.6 + tailLag * 0.4, topTipX, topTipY);
      ctx.quadraticCurveTo(tailX - tl * 0.66, tailY - ts * 0.16 + tailLag * 0.7, tailX - tl * 0.48, tailY + tailLag * 0.7);
      ctx.quadraticCurveTo(tailX - tl * 0.66, tailY + ts * 0.16 + tailLag * 0.7, botTipX, botTipY);
      ctx.quadraticCurveTo(tailX - tl * 0.45, tailY + ts * 0.6 + tailLag * 0.4, tailX + 2, tailY + peduncleHalfH * 0.9);
      tips.push({ x: topTipX, y: topTipY }, { x: botTipX, y: botTipY });
      break;
  }

  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = finAlpha * 0.55;
  ctx.stroke();

  ctx.beginPath();
  const rays = Math.min(7, genome.finRayCount);
  for (let i = 0; i < rays; i++) {
    const frac = rays > 1 ? i / (rays - 1) : 0.5;
    const ry = tailY + (frac - 0.5) * ts * 1.45 + tailLag * 0.9;
    const rx = tailX - tl * 0.8;
    ctx.moveTo(tailX, tailY + (frac - 0.5) * peduncleHalfH * 1.2);
    ctx.lineTo(rx, ry);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.restore();

  return tips;
}

// ─── Composable Head / Crown / Apex Styles (10 styles) ───────────────────────

function drawHeadFeature(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  len: number,
  halfH: number,
  finAlpha: number,
): void {
  const { genome, swimPhase } = fish;
  const contrast = 0.38 + fish.depth * 0.62;

  switch (genome.headStyle) {
    case 'armored-plate':
      drawArmorPlates(ctx, fish, len, halfH);
      break;

    case 'dorsal-crown': {
      ctx.save();
      ctx.globalAlpha = finAlpha;
      ctx.fillStyle = genome.palette.fin;
      ctx.strokeStyle = genome.palette.armorLight;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(len * 0.34, -halfH * 0.5);
      for (let s = 0; s < 4; s++) {
        const sx = len * (0.28 - s * 0.08);
        const sy = -halfH * (1.22 - s * 0.06);
        ctx.lineTo(sx, sy);
        ctx.lineTo(sx - len * 0.04, -halfH * 0.78);
      }
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.85 * contrast;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'twin-horns': {
      ctx.save();
      ctx.fillStyle = genome.palette.armorLight;
      ctx.strokeStyle = genome.palette.armorDark;
      ctx.lineWidth = 1.0;
      for (const side of [-1, 0.45]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.34, -halfH * (0.45 + side * 0.1));
        ctx.quadraticCurveTo(len * 0.56, -halfH * (0.95 + side * 0.15), len * 0.64, -halfH * (0.62 + side * 0.2));
        ctx.quadraticCurveTo(len * 0.48, -halfH * (0.6 + side * 0.08), len * 0.28, -halfH * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'sensory-frill': {
      ctx.save();
      ctx.globalAlpha = finAlpha;
      ctx.fillStyle = genome.palette.fin;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(len * 0.24, -halfH * 0.62);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI * 0.65 + (i / 4) * Math.PI * 0.75;
        const r = halfH * (0.95 + 0.12 * Math.sin(swimPhase + i));
        ctx.lineTo(len * 0.24 + Math.cos(a) * r * 0.5, Math.sin(a) * r);
      }
      ctx.lineTo(len * 0.14, halfH * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'lantern-crest':
    case 'angler-lure': {
      const lureX = len * 0.64 + Math.sin(swimPhase * 0.6) * 2.5;
      const lureY = -halfH * 0.56 + Math.cos(swimPhase * 0.8) * 3;
      ctx.save();
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.85 * contrast;
      ctx.beginPath();
      ctx.moveTo(len * 0.3, -halfH * 0.48);
      ctx.quadraticCurveTo(len * 0.54, -halfH * 1.18, lureX, lureY);
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      drawGlowDot(ctx, lureX, lureY, 10, genome.palette.bioGlow, 0.85 * contrast);
      ctx.restore();
      break;
    }

    case 'bell-dome': {
      ctx.save();
      ctx.globalAlpha = finAlpha * 0.82;
      ctx.fillStyle = genome.palette.fin;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(len * 0.32, -halfH * 0.38, len * 0.16, halfH * 0.44, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'hooked-jaw': {
      ctx.save();
      ctx.fillStyle = genome.palette.armorDark;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(len * 0.44, halfH * 0.16);
      ctx.quadraticCurveTo(len * 0.58, halfH * 0.24, len * 0.54, -halfH * 0.06);
      ctx.lineTo(len * 0.42, halfH * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'sensor-hood': {
      ctx.save();
      ctx.fillStyle = genome.palette.secondary;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(len * 0.5, -halfH * 0.06);
      ctx.quadraticCurveTo(len * 0.42, -halfH * 0.88, len * 0.14, -halfH * 0.92);
      ctx.quadraticCurveTo(len * 0.28, -halfH * 0.45, len * 0.44, -halfH * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.clip();
      applyWaterAbsorptionTint(ctx, fish.depth);
      ctx.restore();
      break;
    }

    case 'sleek':
    default:
      break;
  }
}

// ─── Composable Secondary / Side Appendages (10 styles) ──────────────────────

function drawAppendageFeature(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  len: number,
  halfH: number,
  finAlpha: number,
): void {
  const { genome, swimPhase } = fish;
  const flutter = Math.sin(swimPhase * 1.1 + 0.5) * 0.2;

  switch (genome.appendageStyle) {
    case 'none':
      return;

    case 'sweeping-wings': {
      ctx.save();
      ctx.translate(len * 0.12, halfH * 0.2);
      ctx.rotate(0.24 + flutter);
      ctx.globalAlpha = finAlpha;
      const grad = ctx.createLinearGradient(0, 0, -genome.pectoralLength, genome.pectoralWidth);
      grad.addColorStop(0, genome.palette.fin);
      grad.addColorStop(0.7, genome.palette.finEdge);
      grad.addColorStop(1, 'rgba(6, 14, 24, 0.86)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(
        -genome.pectoralLength * 0.25,
        genome.pectoralWidth * 1.15,
        -genome.pectoralLength * 0.8,
        genome.pectoralWidth * 0.95,
        -genome.pectoralLength * 1.1,
        genome.pectoralWidth * 0.28,
      );
      ctx.quadraticCurveTo(-genome.pectoralLength * 0.45, -genome.pectoralWidth * 0.2, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    case 'spiny-rays': {
      ctx.save();
      ctx.globalAlpha = finAlpha;
      ctx.strokeStyle = genome.palette.armorLight;
      ctx.lineWidth = 1.15;
      for (let r = 0; r < 5; r++) {
        const a = 0.2 + r * 0.22 + flutter * 0.5;
        ctx.beginPath();
        ctx.moveTo(len * 0.14, halfH * 0.24);
        ctx.lineTo(
          len * 0.14 - Math.cos(a) * genome.pectoralLength * 1.1,
          halfH * 0.24 + Math.sin(a) * genome.pectoralLength * 0.85,
        );
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    case 'trailing-feelers': {
      ctx.save();
      ctx.globalAlpha = finAlpha * 0.9;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      for (const ySign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.1, ySign * halfH * 0.52);
        ctx.quadraticCurveTo(
          -len * 0.22,
          ySign * halfH * 1.05 + Math.sin(swimPhase) * 6,
          -len * 0.62,
          ySign * halfH * 0.72 + Math.cos(swimPhase) * 8,
        );
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    case 'finlets': {
      ctx.save();
      ctx.globalAlpha = finAlpha;
      ctx.fillStyle = genome.palette.finEdge;
      for (let i = 0; i < 4; i++) {
        const fx = -len * (0.14 + i * 0.085);
        for (const ySign of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(fx + len * 0.03, ySign * halfH * 0.62);
          ctx.lineTo(fx - len * 0.02, ySign * halfH * 0.95);
          ctx.lineTo(fx - len * 0.04, ySign * halfH * 0.58);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    case 'auricles': {
      ctx.save();
      ctx.globalAlpha = finAlpha * 0.92;
      ctx.fillStyle = genome.palette.fin;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(len * 0.14, -halfH * 0.58, len * 0.09, halfH * 0.26, -0.4 + flutter * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    case 'ventral-claspers': {
      ctx.save();
      ctx.globalAlpha = finAlpha;
      ctx.fillStyle = genome.palette.secondary;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(len * 0.08, halfH * 0.72);
      ctx.quadraticCurveTo(-len * 0.04, halfH * 1.18, -len * 0.18, halfH * 0.96);
      ctx.lineTo(-len * 0.04, halfH * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    case 'keel-fins':
    case 'barbel-whiskers':
    case 'pectoral-fans':
    default: {
      ctx.save();
      ctx.translate(len * 0.13, halfH * 0.26);
      ctx.rotate(0.28 + flutter);
      ctx.globalAlpha = finAlpha;
      ctx.fillStyle = genome.palette.fin;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(
        -genome.pectoralLength * 0.45,
        genome.pectoralWidth * 0.95,
        -genome.pectoralLength,
        genome.pectoralWidth * 0.35,
      );
      ctx.quadraticCurveTo(-genome.pectoralLength * 0.4, -genome.pectoralWidth * 0.25, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = finAlpha * 0.45;
      ctx.stroke();
      ctx.restore();
      return;
    }
  }
}

function drawDorsalAndVentralFins(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  len: number,
  halfH: number,
  tailLag: number,
  finAlpha: number,
): { dorsalTips: Point2D[]; ventralTips: Point2D[] } {
  const { genome } = fish;
  const dorsalTips: Point2D[] = [];
  const ventralTips: Point2D[] = [];

  if (genome.chassis === 'leviathan') {
    const spikes = genome.crownSpikes;
    const startX = len * 0.16;
    const endX = -len * 0.36;
    const span = startX - endX;

    ctx.save();
    ctx.globalAlpha = finAlpha;
    const webGrad = ctx.createLinearGradient(0, -halfH * 0.6, 0, -halfH * 1.85);
    webGrad.addColorStop(0, genome.palette.fin);
    webGrad.addColorStop(0.75, genome.palette.finEdge);
    webGrad.addColorStop(1, 'rgba(5, 12, 22, 0.82)');
    ctx.fillStyle = webGrad;

    ctx.beginPath();
    ctx.moveTo(startX, -halfH * 0.65);
    for (let s = 0; s < spikes; s++) {
      const frac = spikes > 1 ? s / (spikes - 1) : 0.5;
      const sx = startX - frac * span;
      const spikeH = halfH * (0.72 + Math.sin(frac * Math.PI) * 0.45);
      const tipX = sx - len * 0.08 + tailLag * 0.25 * frac;
      const tipY = -halfH * 0.78 - spikeH;
      dorsalTips.push({ x: tipX, y: tipY });
      ctx.lineTo(tipX, tipY);
      if (s < spikes - 1) {
        const nextX = startX - ((s + 0.5) / (spikes - 1)) * span;
        ctx.quadraticCurveTo(nextX, -halfH * 0.9, nextX - len * 0.03, -halfH * 0.95);
      }
    }
    ctx.lineTo(endX, -halfH * 0.42);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = genome.palette.armorLight;
    ctx.lineWidth = 1.4;
    for (let s = 0; s < spikes; s++) {
      const frac = spikes > 1 ? s / (spikes - 1) : 0.5;
      const bx = startX - frac * span;
      const tip = dorsalTips[s]!;
      ctx.beginPath();
      ctx.moveTo(bx, -halfH * 0.62);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
    }
    ctx.restore();
    return { dorsalTips, ventralTips };
  }

  const finGrad = ctx.createLinearGradient(0, -halfH, 0, -halfH - genome.dorsalHeight);
  finGrad.addColorStop(0, genome.palette.fin);
  finGrad.addColorStop(1, genome.palette.finEdge);

  const startX = len * genome.dorsalStart;
  const endX = len * genome.dorsalEnd;
  const count = genome.dorsalCount;

  ctx.save();
  for (let d = 0; d < count; d++) {
    const segStart = d === 0 ? startX : startX - (startX - endX) * 0.58;
    const segEnd = count === 1 ? endX : d === 0 ? startX - (startX - endX) * 0.46 : endX;
    const segH = genome.dorsalHeight * (d === 0 ? 1 : 0.74);
    const baseY = -halfH * (d === 0 ? 0.8 : 0.62);
    const tipX = segEnd - len * genome.dorsalSwept * 0.45 + tailLag * 0.35;
    const tipY = baseY - segH;

    ctx.globalAlpha = finAlpha;
    ctx.fillStyle = finGrad;
    ctx.strokeStyle = genome.palette.finEdge;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(segStart, baseY + 2);
    if (genome.isPredatorMorph) {
      ctx.quadraticCurveTo((segStart + tipX) * 0.52, tipY + segH * 0.16, tipX, tipY);
      ctx.lineTo(segEnd + (segStart - segEnd) * 0.15, baseY + 2);
    } else {
      ctx.bezierCurveTo(
        segStart - (segStart - segEnd) * 0.2,
        tipY,
        tipX + len * 0.06,
        tipY - segH * 0.08,
        tipX,
        tipY,
      );
      ctx.quadraticCurveTo(segEnd - len * 0.04, baseY - segH * 0.25, segEnd, baseY + 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = finAlpha * 0.5;
    ctx.stroke();

    ctx.globalAlpha = finAlpha * 0.32;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    const rays = Math.max(3, Math.floor(genome.finRayCount * 0.7));
    for (let r = 0; r < rays; r++) {
      const f = rays > 1 ? r / (rays - 1) : 0.5;
      const bx = segStart + (segEnd - segStart) * f;
      const tx = bx + (tipX - segStart) * (0.45 + f * 0.35);
      const ty = baseY - segH * (0.45 + (1 - Math.abs(f - 0.35)) * 0.4);
      ctx.moveTo(bx, baseY + 1);
      ctx.lineTo(tx, ty);
    }
    ctx.stroke();
    dorsalTips.push({ x: tipX, y: tipY });
  }

  if (genome.hasAnal) {
    const aStart = -len * 0.1;
    const aEnd = -len * 0.34;
    const aBaseY = halfH * 0.68;
    const aTipX = aEnd - len * 0.08 + tailLag * 0.35;
    const aTipY = aBaseY + genome.analLength;

    ctx.globalAlpha = finAlpha;
    ctx.fillStyle = genome.palette.fin;
    ctx.strokeStyle = genome.palette.finEdge;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(aStart, aBaseY - 2);
    ctx.quadraticCurveTo(aEnd + len * 0.04, aTipY, aTipX, aTipY);
    ctx.quadraticCurveTo(aEnd, aBaseY + genome.analLength * 0.25, aEnd, aBaseY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = finAlpha * 0.45;
    ctx.stroke();
    ventralTips.push({ x: aTipX, y: aTipY });
  }

  if (genome.hasPelvic) {
    const pStart = len * 0.14;
    const pTipX = len * 0.02 + tailLag * 0.2;
    const pBaseY = halfH * 0.78;
    const pTipY = pBaseY + halfH * 0.45;

    ctx.globalAlpha = finAlpha;
    ctx.fillStyle = genome.palette.fin;
    ctx.beginPath();
    ctx.moveTo(pStart, pBaseY - 2);
    ctx.quadraticCurveTo(len * 0.08, pTipY, pTipX, pTipY);
    ctx.lineTo(len * 0.04, pBaseY - 2);
    ctx.closePath();
    ctx.fill();
    ventralTips.push({ x: pTipX, y: pTipY });
  }
  ctx.restore();

  return { dorsalTips, ventralTips };
}

// ─── Clipped Interior Surface Markings (8 styles) ────────────────────────────

function drawInteriorPattern(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  len: number,
  halfH: number,
): void {
  const { genome } = fish;
  const bodyH = halfH * 2;

  ctx.save();
  switch (genome.pattern) {
    case 'tiger-bars': {
      const bars = Math.round(4 + genome.patternDensity * 5);
      ctx.fillStyle = genome.palette.secondary;
      ctx.globalAlpha = 0.56;
      for (let i = 0; i < bars; i++) {
        const bx = len * 0.26 - (i / Math.max(1, bars - 1)) * len * 0.62;
        const bw = (len * 0.055) / (0.85 + genome.patternDensity * 0.35);
        ctx.beginPath();
        ctx.moveTo(bx, -halfH * 1.1);
        ctx.quadraticCurveTo(bx - bw * 0.9, 0, bx + bw * 0.2, halfH * 0.85);
        ctx.lineTo(bx + bw, halfH * 0.85);
        ctx.quadraticCurveTo(bx, 0, bx + bw * 0.8, -halfH * 1.1);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'lateral-stripes': {
      const stripes = genome.patternDensity > 0.65 ? 3 : 2;
      for (let s = 0; s < stripes; s++) {
        const yOff = (s - (stripes - 1) * 0.5) * halfH * 0.36;
        ctx.strokeStyle = s === 0 ? genome.palette.accent : genome.palette.secondary;
        ctx.globalAlpha = s === 0 ? 0.56 : 0.48;
        ctx.lineWidth = Math.max(1.5, halfH * 0.14);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(len * 0.32, yOff * 0.65);
        ctx.quadraticCurveTo(0, yOff * 1.15, -len * 0.44, yOff * 0.45);
        ctx.stroke();
      }
      break;
    }
    case 'bio-spots':
    case 'speckles':
    case 'mottled': {
      const minDim = Math.min(len, bodyH);
      for (const spot of genome.patternSpots) {
        ctx.fillStyle =
          spot.shade === 'accent'
            ? genome.palette.accent
            : spot.shade === 'light'
              ? genome.palette.belly
              : genome.palette.secondary;
        ctx.globalAlpha =
          genome.pattern === 'bio-spots'
            ? 0.68
            : genome.pattern === 'speckles'
              ? 0.72
              : 0.44;
        ctx.beginPath();
        ctx.arc(spot.nx * len, spot.ny * bodyH, spot.r * minDim, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'armor-segments': {
      const plates = 6;
      ctx.strokeStyle = genome.palette.armorDark;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.62;
      for (let i = 0; i < plates; i++) {
        const px = len * 0.28 - (i / plates) * len * 0.68;
        ctx.beginPath();
        ctx.moveTo(px, -halfH);
        ctx.quadraticCurveTo(px - len * 0.04, 0, px + len * 0.02, halfH);
        ctx.stroke();
      }
      break;
    }
    case 'netted': {
      ctx.strokeStyle = genome.palette.accent;
      ctx.globalAlpha = 0.26;
      ctx.lineWidth = 0.85;
      for (let i = -3; i <= 3; i++) {
        const x0 = i * len * 0.12;
        ctx.beginPath();
        ctx.moveTo(x0 - len * 0.14, -halfH);
        ctx.lineTo(x0 + len * 0.14, halfH);
        ctx.moveTo(x0 + len * 0.14, -halfH);
        ctx.lineTo(x0 - len * 0.14, halfH);
        ctx.stroke();
      }
      break;
    }
    case 'gradient-belly':
    default: {
      const bellyGrad = ctx.createLinearGradient(0, -halfH * 0.2, 0, halfH);
      bellyGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      bellyGrad.addColorStop(0.65, genome.palette.belly);
      bellyGrad.addColorStop(1, genome.palette.belly);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = bellyGrad;
      ctx.fillRect(-len * 0.55, -halfH, len * 1.1, bodyH * 1.1);
      break;
    }
  }

  // Subtle scale / armor plate texture arcs across flank
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.globalAlpha = 1;
  ctx.lineWidth = 0.75;
  const cols = genome.chassis === 'leviathan' ? 6 : 4;
  for (let c = 0; c < cols; c++) {
    const sx = len * 0.12 - c * (len * 0.12);
    const rowOff = (c % 2) * halfH * 0.25;
    for (let r = -1; r <= 1; r++) {
      const sy = r * halfH * 0.38 + rowOff * 0.5;
      ctx.beginPath();
      ctx.arc(sx, sy, halfH * 0.2, -Math.PI * 0.35, Math.PI * 0.35);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawArmorPlates(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  len: number,
  halfH: number,
): void {
  const { genome } = fish;
  const contrast = 0.38 + fish.depth * 0.62;
  const armorGrad = ctx.createLinearGradient(len * 0.14, -halfH, len * 0.48, halfH * 0.4);
  armorGrad.addColorStop(0, genome.palette.armorLight);
  armorGrad.addColorStop(0.6, genome.palette.armorDark);
  armorGrad.addColorStop(1, 'rgba(6, 14, 24, 0.92)');

  ctx.save();
  ctx.fillStyle = armorGrad;
  ctx.strokeStyle = `rgba(8, 16, 26, ${(0.78 * contrast).toFixed(2)})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(len * 0.49, -halfH * 0.06);
  ctx.quadraticCurveTo(len * 0.36, -halfH * 0.76, len * 0.12, -halfH * 0.94);
  ctx.quadraticCurveTo(len * 0.18, -halfH * 0.36, len * 0.14, halfH * 0.18);
  ctx.quadraticCurveTo(len * 0.32, halfH * 0.12, len * 0.49, -halfH * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.clip();
  ctx.strokeStyle = `rgba(255, 232, 180, ${(0.34 * contrast).toFixed(2)})`;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(len * 0.44, -halfH * 0.18);
  ctx.quadraticCurveTo(len * 0.3, -halfH * 0.48, len * 0.16, -halfH * 0.56);
  ctx.stroke();
  applyWaterAbsorptionTint(ctx, fish.depth);
  ctx.restore();

  const ridges = genome.chassis === 'leviathan' ? 3 : 2;
  ctx.strokeStyle = `rgba(4, 10, 20, ${(0.65 * contrast).toFixed(2)})`;
  ctx.lineWidth = 1.3;
  for (let g = 0; g < ridges; g++) {
    const gx = len * (0.14 - g * 0.048);
    ctx.beginPath();
    ctx.arc(gx, halfH * 0.05, halfH * (0.44 - g * 0.05), -Math.PI * 0.36, Math.PI * 0.32);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBioluminescence(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  len: number,
  halfH: number,
  dorsalTips: Point2D[],
  ventralTips: Point2D[],
  tailTips: Point2D[],
): void {
  const { genome, swimPhase } = fish;
  if (!genome.hasBio) return;

  const color = genome.palette.bioGlow;
  const depthBioScale = 0.42 + fish.depth * 0.58;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  switch (genome.bioPlacement) {
    case 'lateral-dots': {
      const count = genome.bioNodeCount;
      for (let i = 0; i < count; i++) {
        const frac = count > 1 ? i / (count - 1) : 0.5;
        const x = len * 0.22 - frac * len * 0.62;
        const y = -halfH * 0.06 + Math.sin(frac * Math.PI) * halfH * 0.1;
        const intensity = evalBioPulse(fish, i, count) * depthBioScale;
        drawGlowDot(ctx, x, y, 5.2 + intensity * 4.5, color, intensity * 0.9);
      }
      break;
    }
    case 'belly-photophores': {
      const count = genome.bioNodeCount;
      for (let i = 0; i < count; i++) {
        const frac = count > 1 ? i / (count - 1) : 0.5;
        const x = len * 0.24 - frac * len * 0.56;
        const y = halfH * (0.56 - Math.abs(frac - 0.45) * 0.35);
        const intensity = evalBioPulse(fish, i, count) * depthBioScale;
        drawGlowDot(ctx, x, y, 4.6 + intensity * 4, color, intensity * 0.85);
      }
      break;
    }
    case 'fin-tips': {
      const allTips = [...dorsalTips, ...ventralTips, ...tailTips];
      for (let i = 0; i < allTips.length; i++) {
        const pt = allTips[i]!;
        const intensity = evalBioPulse(fish, i, allTips.length) * depthBioScale;
        drawGlowDot(ctx, pt.x, pt.y, 7 + intensity * 6, color, intensity * 0.9);
      }
      break;
    }
    case 'dorsal-spines': {
      const count = Math.min(6, genome.bioNodeCount);
      for (let i = 0; i < count; i++) {
        const frac = count > 1 ? i / (count - 1) : 0.5;
        const x =
          len * genome.dorsalStart + (len * genome.dorsalEnd - len * genome.dorsalStart) * frac;
        const y = -halfH * (0.9 + (1 - Math.abs(frac - 0.4)) * 0.35);
        const intensity = evalBioPulse(fish, i, count) * depthBioScale;
        drawGlowDot(ctx, x, y, 5.5 + intensity * 5, color, intensity * 0.88);
      }
      break;
    }
    case 'angler-lure': {
      if (genome.headStyle === 'angler-lure' || genome.headStyle === 'lantern-crest') break;
      const baseX = len * 0.32;
      const baseY = -halfH * 0.48;
      const lureX = len * 0.62 + Math.sin(swimPhase * 0.6) * 2.5;
      const lureY = -halfH * 0.52 + Math.cos(swimPhase * 0.8) * 3;
      const intensity = evalBioPulse(fish, 0, 1) * depthBioScale;

      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(len * 0.56, -halfH * 1.15, lureX, lureY);
      ctx.stroke();

      drawGlowDot(ctx, lureX, lureY, 10 + intensity * 9, color, intensity);
      break;
    }
  }

  ctx.restore();
}

function drawFishTrail(ctx: CanvasRenderingContext2D, fish: FishState): void {
  if (fish.trail.length < 2) return;
  const { genome, trail } = fish;
  const trailColor = genome.hasBio ? genome.palette.bioGlow : 'rgba(130, 228, 255, 0.85)';
  const depthScale = 0.78 + fish.depth * 0.28;
  const depthFade = 0.45 + fish.depth * 0.55;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const prev = trail[i - 1]!;
    const curr = trail[i]!;
    const t = i / trail.length;
    ctx.strokeStyle = trailColor;
    ctx.globalAlpha = t * 0.2 * depthFade;
    ctx.lineWidth = Math.max(
      0.8,
      genome.bodyLength * genome.bodyDepthRatio * genome.baseScale * depthScale * 0.1 * t,
    );
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSelectionReticle(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  totalScale: number,
  time: number,
): void {
  const radius = Math.max(30, fish.genome.bodyLength * totalScale * 0.72);
  ctx.save();
  ctx.translate(fish.x, fish.y);

  if (fish.genome.hasElectric) {
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(125, 226, 255, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, fish.genome.shockRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.rotate(time * 0.55);
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  const arcSpan = Math.PI * 0.28;
  for (let q = 0; q < 4; q++) {
    const start = q * (Math.PI * 0.5) - arcSpan * 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, radius, start, start + arcSpan);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPassiveElectricAndStun(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  len: number,
  halfH: number,
  tailY: number,
  time: number,
): void {
  const { genome } = fish;
  if (genome.hasElectric && fish.passiveArcDuration > 0) {
    const arcRng = new SeededRNG(fish.passiveArcSeed);
    const pts = generateLightningPoints(
      len * 0.12,
      -halfH * 0.28,
      -len * 0.52,
      tailY + (arcRng.chance(0.5) ? -halfH * 0.35 : halfH * 0.35),
      arcRng.int(3, 5),
      halfH * 0.42,
      arcRng,
    );
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0]!.x, pts[0]!.y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i]!.x, pts[i]!.y);
    }
    ctx.strokeStyle = genome.palette.electricColor;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  if (fish.stunTimer > 0) {
    const sparkSeed = Math.floor(time * 12) + fish.id * 97;
    const sparkRng = new SeededRNG(sparkSeed);
    const pts = generateLightningPoints(
      len * 0.35,
      -halfH * 0.7,
      -len * 0.1,
      halfH * 0.7,
      4,
      halfH * 0.45,
      sparkRng,
    );
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    ctx.moveTo(pts[0]!.x, pts[0]!.y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i]!.x, pts[i]!.y);
    }
    ctx.strokeStyle = 'hsl(196 100% 78%)';
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawMedusaBell(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  totalScale: number,
  time: number,
): void {
  const { genome, swimPhase } = fish;
  const bellR = genome.bodyLength * 0.46;
  const cycle = (((swimPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
  const contract = cycle < 0.28 ? Math.sin((cycle / 0.28) * Math.PI) : 0;
  const bellW = bellR * (1.06 - contract * 0.24);
  const bellH = bellR * (0.72 + contract * 0.24);
  const finAlpha = 0.44 + fish.depth * 0.32;

  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.rotate(fish.heading);
  ctx.scale(totalScale, totalScale);

  // Trailing tail feature (tentacle-cluster, siphonophore-plumes, ribbon-tail, etc.)
  drawTailFeature(ctx, fish, -bellH * 0.08, 0, bellW * 0.55, 0, finAlpha);

  // Inner glowing medusa core (100% opaque + water tint)
  const coreX = bellH * 0.34;
  const coreGrad = ctx.createRadialGradient(coreX, 0, 1, coreX, 0, bellR * 0.45);
  coreGrad.addColorStop(0, genome.palette.bioGlow);
  coreGrad.addColorStop(0.55, genome.palette.primary);
  coreGrad.addColorStop(1, genome.palette.secondary);

  ctx.save();
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.ellipse(coreX, 0, bellH * 0.34, bellW * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.clip();
  applyWaterAbsorptionTint(ctx, fish.depth);
  ctx.restore();

  if (genome.hasBio) {
    const coreIntensity = evalBioPulse(fish, 0, 1) * (0.42 + fish.depth * 0.58);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlowDot(ctx, coreX, 0, bellR * 0.65, genome.palette.bioGlow, coreIntensity * 0.78);
    ctx.restore();
  }

  // Domed translucent bell + radial ribs
  ctx.save();
  ctx.globalAlpha = finAlpha;
  const bellGrad = ctx.createRadialGradient(bellH * 0.5, -bellW * 0.2, bellR * 0.08, bellH * 0.2, 0, bellR * 1.1);
  bellGrad.addColorStop(0, genome.palette.finEdge);
  bellGrad.addColorStop(0.5, genome.palette.fin);
  bellGrad.addColorStop(1, genome.palette.secondary);

  ctx.fillStyle = bellGrad;
  ctx.strokeStyle = genome.palette.finEdge;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(0, -bellW);
  ctx.bezierCurveTo(bellH * 1.18, -bellW * 0.92, bellH * 1.18, bellW * 0.92, 0, bellW);
  const scallops = 4;
  for (let s = scallops - 1; s >= 0; s--) {
    const y0 = -bellW + ((s + 1) / scallops) * bellW * 2;
    const y1 = -bellW + (s / scallops) * bellW * 2;
    ctx.quadraticCurveTo(-bellH * 0.14, (y0 + y1) * 0.5, 0, y1);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(225, 248, 255, 0.38)';
  ctx.lineWidth = 0.85;
  for (let r = 0; r < genome.bellRibs; r++) {
    const frac = genome.bellRibs > 1 ? r / (genome.bellRibs - 1) : 0.5;
    const ry = (frac - 0.5) * bellW * 1.85;
    ctx.beginPath();
    ctx.moveTo(bellH * 0.88, ry * 0.12);
    ctx.quadraticCurveTo(bellH * 0.52, ry * 0.88, 0, ry);
    ctx.stroke();
  }

  ctx.save();
  ctx.clip();
  applyWaterAbsorptionTint(ctx, fish.depth);
  ctx.restore();
  ctx.restore();

  drawAppendageFeature(ctx, fish, bellR * 1.4, bellW * 0.65, finAlpha);
  drawPassiveElectricAndStun(ctx, fish, bellR * 1.8, bellW * 0.65, 0, time);
  ctx.restore();
}

function drawSiphonophoreCore(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  totalScale: number,
  time: number,
): void {
  const { genome } = fish;
  const len = genome.bodyLength;
  const halfH = len * genome.bodyDepthRatio * 0.5;
  const safeFlipY =
    Math.abs(fish.flipY) < 0.08 ? (fish.targetFlipY >= 0 ? 0.08 : -0.08) : fish.flipY;
  const plumeAlpha = 0.44 + fish.depth * 0.32;

  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.rotate(fish.heading);
  ctx.scale(totalScale, totalScale * safeFlipY);

  drawTailFeature(ctx, fish, len * 0.12, 0, halfH * 0.6, 0, plumeAlpha);
  drawAppendageFeature(ctx, fish, len, halfH, plumeAlpha);

  // Opaque sculpted pneumatophore head core (100% opacity + water tint)
  ctx.save();
  const headGrad = ctx.createRadialGradient(len * 0.34, -halfH * 0.18, 1, len * 0.28, 0, halfH * 1.1);
  headGrad.addColorStop(0, genome.palette.belly);
  headGrad.addColorStop(0.45, genome.palette.primary);
  headGrad.addColorStop(1, genome.palette.secondary);

  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(len * 0.28, 0, len * 0.22, halfH * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.clip();
  drawInteriorPattern(ctx, fish, len * 0.65, halfH * 0.88);
  applyWaterAbsorptionTint(ctx, fish.depth);
  ctx.restore();

  ctx.strokeStyle = genome.palette.finEdge;
  ctx.lineWidth = 1.05;
  ctx.stroke();

  if (genome.hasBio) {
    ctx.globalCompositeOperation = 'lighter';
    const intensity = evalBioPulse(fish, 0, 1) * (0.42 + fish.depth * 0.58);
    drawGlowDot(ctx, len * 0.32, 0, halfH * 1.05, genome.palette.bioGlow, intensity * 0.8);
  }
  ctx.restore();

  drawHeadFeature(ctx, fish, len, halfH, plumeAlpha);
  drawPassiveElectricAndStun(ctx, fish, len, halfH, 0, time);
  ctx.restore();
}

// ─── Specialized Non-Fish & Signature Silhouette Renderers ───────────────────

function drawSpecializedCreature(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  totalScale: number,
  time: number,
): boolean {
  const { genome, swimPhase } = fish;
  const sig = genome.signatureFeature;
  const len = genome.bodyLength;
  const halfH = len * genome.bodyDepthRatio * 0.5;
  const finAlpha = 0.44 + fish.depth * 0.32;
  const contrast = 0.38 + fish.depth * 0.62;
  const safeFlipY =
    Math.abs(fish.flipY) < 0.08 ? (fish.targetFlipY >= 0 ? 0.08 : -0.08) : fish.flipY;

  switch (sig) {
    case 'octopus-arms':
    case 'squid-mantle': {
      ctx.save();
      ctx.translate(fish.x, fish.y);
      ctx.rotate(fish.heading);
      ctx.scale(totalScale, totalScale * safeFlipY);

      const isOctopus = sig === 'octopus-arms';
      const armCount = isOctopus ? 8 : 6;
      // Undulating arms/tentacles trailing behind (-x)
      for (let a = 0; a < armCount; a++) {
        const frac = (a / Math.max(1, armCount - 1)) - 0.5;
        const attachY = frac * halfH * 1.15;
        const armLen = len * (isOctopus ? 0.95 : a === 1 || a === 4 ? 1.38 : 0.85);
        ctx.save();
        ctx.strokeStyle = a % 2 === 0 ? genome.palette.primary : genome.palette.secondary;
        ctx.lineWidth = isOctopus ? Math.max(2.2, halfH * 0.18) : Math.max(1.5, halfH * 0.14);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, attachY * 0.6);
        let tipX = 0;
        let tipY = attachY;
        for (let s = 1; s <= 6; s++) {
          const st = s / 6;
          tipX = -st * armLen;
          tipY = attachY * (1 + st * 0.35) + Math.sin(swimPhase - st * 3.8 + a * 0.8) * (3 + st * 8);
          ctx.lineTo(tipX, tipY);
        }
        ctx.stroke();
        if (genome.hasBio && a % 2 === 0) {
          ctx.globalCompositeOperation = 'lighter';
          drawGlowDot(ctx, tipX, tipY, 4.2, genome.palette.bioGlow, evalBioPulse(fish, a, armCount) * contrast);
        }
        ctx.restore();
      }

      // Lateral squid fins or Dumbo ear-fins
      ctx.save();
      ctx.globalAlpha = finAlpha;
      ctx.fillStyle = genome.palette.fin;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 0.9;
      for (const ySign of [-1, 1]) {
        ctx.beginPath();
        if (isOctopus) {
          ctx.ellipse(len * 0.22, ySign * halfH * 0.72, len * 0.14, halfH * 0.32, ySign * 0.4, 0, Math.PI * 2);
        } else {
          ctx.moveTo(len * 0.48, 0);
          ctx.lineTo(len * 0.24, ySign * halfH * 0.92);
          ctx.lineTo(len * 0.08, ySign * halfH * 0.32);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // 100% Opaque domed cephalopod mantle
      ctx.save();
      const grad = ctx.createLinearGradient(0, -halfH, 0, halfH);
      grad.addColorStop(0, genome.palette.secondary);
      grad.addColorStop(0.45, genome.palette.primary);
      grad.addColorStop(1, genome.palette.belly);
      ctx.fillStyle = grad;
      ctx.beginPath();
      if (isOctopus) {
        ctx.ellipse(len * 0.18, 0, len * 0.28, halfH * 0.76, 0, 0, Math.PI * 2);
      } else {
        ctx.moveTo(len * 0.56, 0);
        ctx.bezierCurveTo(len * 0.36, -halfH * 0.75, -len * 0.02, -halfH * 0.65, -len * 0.06, 0);
        ctx.bezierCurveTo(-len * 0.02, halfH * 0.65, len * 0.36, halfH * 0.75, len * 0.56, 0);
      }
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawInteriorPattern(ctx, fish, len * 0.7, halfH * 0.8);
      applyWaterAbsorptionTint(ctx, fish.depth);
      ctx.restore();
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.globalAlpha = 0.5 * contrast;
      ctx.lineWidth = 1.05;
      ctx.stroke();
      ctx.restore();

      // Cephalopod eye
      const eyeR = clamp(halfH * 0.18, 2.5, 5.4);
      ctx.fillStyle = genome.palette.eyeIris;
      ctx.beginPath();
      ctx.arc(len * 0.04, -halfH * 0.28, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#040914';
      ctx.beginPath();
      ctx.arc(len * 0.04 + eyeR * 0.12, -halfH * 0.28, eyeR * 0.55, 0, Math.PI * 2);
      ctx.fill();

      drawPassiveElectricAndStun(ctx, fish, len, halfH, 0, time);
      ctx.restore();
      return true;
    }

    case 'nautilus-spiral': {
      ctx.save();
      ctx.translate(fish.x, fish.y);
      ctx.rotate(fish.heading);
      ctx.scale(totalScale, totalScale * safeFlipY);

      // Trailing cirri
      ctx.save();
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1.25;
      ctx.globalAlpha = 0.75 * contrast;
      for (let c = 0; c < 6; c++) {
        const yOff = ((c / 5) - 0.5) * halfH * 0.85;
        ctx.beginPath();
        ctx.moveTo(len * 0.16, yOff);
        ctx.quadraticCurveTo(
          len * 0.38,
          yOff + Math.sin(swimPhase + c) * 4,
          len * 0.56,
          yOff + Math.cos(swimPhase + c) * 5,
        );
        ctx.stroke();
      }
      ctx.restore();

      // Coiled opaque spiral shell
      const r = Math.min(len, halfH * 2) * 0.44;
      ctx.save();
      const shellGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r);
      shellGrad.addColorStop(0, genome.palette.belly);
      shellGrad.addColorStop(0.55, genome.palette.primary);
      shellGrad.addColorStop(1, genome.palette.armorDark);
      ctx.fillStyle = shellGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawInteriorPattern(ctx, fish, r * 2, r);
      applyWaterAbsorptionTint(ctx, fish.depth);
      ctx.restore();
      ctx.strokeStyle = genome.palette.armorLight;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Spiral chamber curve
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 3.5; a += 0.35) {
        const sr = (a / (Math.PI * 3.5)) * r * 0.88;
        const sx = Math.cos(a) * sr;
        const sy = Math.sin(a) * sr;
        if (a === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();

      drawPassiveElectricAndStun(ctx, fish, len, halfH, 0, time);
      ctx.restore();
      return true;
    }

    case 'turtle-shell': {
      ctx.save();
      ctx.translate(fish.x, fish.y);
      ctx.rotate(fish.heading);
      ctx.scale(totalScale, totalScale * safeFlipY);

      const flap = Math.sin(swimPhase * 0.9) * 0.34;
      // 4 sweeping paddle flippers
      ctx.save();
      ctx.globalAlpha = finAlpha + 0.16;
      ctx.fillStyle = genome.palette.secondary;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 0.9;
      for (const ySign of [-1, 1]) {
        ctx.save();
        ctx.translate(len * 0.14, ySign * halfH * 0.62);
        ctx.rotate(ySign * (0.42 + flap));
        ctx.beginPath();
        ctx.ellipse(0, ySign * halfH * 0.45, len * 0.13, halfH * 0.52, -0.2 * ySign, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(-len * 0.24, ySign * halfH * 0.5);
        ctx.rotate(ySign * (0.6 - flap * 0.4));
        ctx.beginPath();
        ctx.ellipse(0, ySign * halfH * 0.25, len * 0.08, halfH * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Head
      ctx.save();
      ctx.fillStyle = genome.palette.primary;
      ctx.beginPath();
      ctx.ellipse(len * 0.44, 0, len * 0.14, halfH * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.clip();
      applyWaterAbsorptionTint(ctx, fish.depth);
      ctx.restore();

      // Opaque patterned carapace shell
      ctx.save();
      const shellGrad = ctx.createRadialGradient(len * 0.04, -halfH * 0.2, 2, 0, 0, len * 0.46);
      shellGrad.addColorStop(0, genome.palette.armorLight);
      shellGrad.addColorStop(0.55, genome.palette.primary);
      shellGrad.addColorStop(1, genome.palette.armorDark);
      ctx.fillStyle = shellGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, len * 0.38, halfH * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawInteriorPattern(ctx, fish, len * 0.75, halfH * 0.78);
      applyWaterAbsorptionTint(ctx, fish.depth);
      ctx.restore();
      ctx.strokeStyle = genome.palette.armorLight;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();

      drawPassiveElectricAndStun(ctx, fish, len, halfH, 0, time);
      ctx.restore();
      return true;
    }

    case 'crab-carapace':
    case 'lobster-tail': {
      ctx.save();
      ctx.translate(fish.x, fish.y);
      ctx.rotate(fish.heading);
      ctx.scale(totalScale, totalScale * safeFlipY);

      const isCrab = sig === 'crab-carapace';
      const legWalk = Math.sin(swimPhase * 1.4);
      // Jointed walking legs & pincers
      ctx.save();
      ctx.strokeStyle = genome.palette.armorLight;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      for (const ySign of [-1, 1]) {
        for (let l = 0; l < 4; l++) {
          const lx = len * (0.12 - l * 0.12);
          const stride = (l % 2 === 0 ? 1 : -1) * legWalk * 4;
          ctx.beginPath();
          ctx.moveTo(lx, ySign * halfH * 0.45);
          ctx.lineTo(lx - 4 + stride * 0.5, ySign * halfH * 0.95);
          ctx.lineTo(lx - 8 + stride, ySign * halfH * 1.25);
          ctx.stroke();
        }
        // Front pincer claw
        ctx.beginPath();
        ctx.moveTo(len * 0.22, ySign * halfH * 0.36);
        ctx.quadraticCurveTo(len * 0.44, ySign * halfH * 0.72, len * 0.52, ySign * halfH * 0.38);
        ctx.stroke();
      }
      ctx.restore();

      if (!isCrab) {
        drawTailFeature(ctx, fish, -len * 0.34, 0, halfH * 0.36, 0, finAlpha);
      }

      // Opaque armored carapace
      ctx.save();
      const grad = ctx.createLinearGradient(0, -halfH, 0, halfH);
      grad.addColorStop(0, genome.palette.armorLight);
      grad.addColorStop(0.5, genome.palette.primary);
      grad.addColorStop(1, genome.palette.armorDark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      if (isCrab) {
        ctx.ellipse(0, 0, len * 0.34, halfH * 0.72, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(len * 0.04, 0, len * 0.42, halfH * 0.48, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawInteriorPattern(ctx, fish, len * 0.75, halfH * 0.7);
      applyWaterAbsorptionTint(ctx, fish.depth);
      ctx.restore();
      ctx.strokeStyle = genome.palette.armorDark;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();

      drawPassiveElectricAndStun(ctx, fish, len, halfH, 0, time);
      ctx.restore();
      return true;
    }

    case 'radial-star':
    case 'urchin-spines': {
      ctx.save();
      ctx.translate(fish.x, fish.y);
      ctx.rotate(fish.heading + Math.sin(swimPhase * 0.35) * 0.22);
      ctx.scale(totalScale, totalScale);

      const r = Math.min(len, halfH * 2) * 0.46;
      if (sig === 'urchin-spines') {
        ctx.save();
        ctx.strokeStyle = genome.palette.finEdge;
        ctx.lineWidth = 1.25;
        ctx.globalAlpha = 0.85 * contrast;
        const spines = 20;
        for (let i = 0; i < spines; i++) {
          const a = (i / spines) * Math.PI * 2;
          const wobble = Math.sin(swimPhase + i) * 0.06;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4);
          ctx.lineTo(Math.cos(a + wobble) * r * 1.15, Math.sin(a + wobble) * r * 1.15);
          ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.fillStyle = genome.palette.secondary;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.clip();
        applyWaterAbsorptionTint(ctx, fish.depth);
        ctx.restore();
      } else {
        const arms = genome.crownSpikes >= 7 ? 9 : 5;
        ctx.save();
        ctx.fillStyle = genome.palette.primary;
        ctx.beginPath();
        for (let i = 0; i < arms * 2; i++) {
          const a = (i / (arms * 2)) * Math.PI * 2;
          const isTip = i % 2 === 0;
          const rad = isTip ? r * (0.95 + 0.08 * Math.sin(swimPhase + i)) : r * 0.38;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.save();
        ctx.clip();
        drawInteriorPattern(ctx, fish, r * 2, r);
        applyWaterAbsorptionTint(ctx, fish.depth);
        ctx.restore();
        ctx.strokeStyle = genome.palette.finEdge;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }

      drawPassiveElectricAndStun(ctx, fish, len, halfH, 0, time);
      ctx.restore();
      return true;
    }

    case 'anemone-crown':
    case 'bivalve-shell': {
      ctx.save();
      ctx.translate(fish.x, fish.y);
      ctx.rotate(fish.heading * 0.25);
      ctx.scale(totalScale, totalScale);

      const r = Math.min(len, halfH * 2) * 0.42;
      if (sig === 'bivalve-shell') {
        // Fluted shell + glowing wavy mantle lip
        ctx.save();
        ctx.fillStyle = genome.palette.armorDark;
        ctx.strokeStyle = genome.palette.armorLight;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.15, r * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.clip();
        drawInteriorPattern(ctx, fish, r * 2.2, r * 0.78);
        applyWaterAbsorptionTint(ctx, fish.depth);
        ctx.restore();
        ctx.stroke();

        ctx.strokeStyle = genome.palette.bioGlow;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = -4; i <= 4; i++) {
          const x = (i / 4) * r * 0.9;
          const y = Math.sin(swimPhase + i * 1.2) * 3;
          if (i === -4) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      } else {
        // Crowned swaying fronds / coral / tube worm plumes
        const fronds = 10;
        for (let i = 0; i < fronds; i++) {
          const frac = (i / (fronds - 1)) - 0.5;
          const sway = Math.sin(swimPhase * 0.9 + i * 0.7) * 7;
          const tx = frac * r * 1.6 + sway;
          const ty = -r * (0.95 + Math.cos(frac * Math.PI) * 0.45);
          ctx.save();
          ctx.strokeStyle = i % 2 === 0 ? genome.palette.finEdge : genome.palette.bioGlow;
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          ctx.globalAlpha = 0.78;
          ctx.beginPath();
          ctx.moveTo(frac * r * 0.45, r * 0.35);
          ctx.quadraticCurveTo(frac * r * 0.8 + sway * 0.4, -r * 0.2, tx, ty);
          ctx.stroke();
          if (genome.hasBio && i % 2 === 0) {
            ctx.globalCompositeOperation = 'lighter';
            drawGlowDot(ctx, tx, ty, 5.2, genome.palette.bioGlow, evalBioPulse(fish, i, fronds) * contrast);
          }
          ctx.restore();
        }
        ctx.save();
        ctx.fillStyle = genome.palette.secondary;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.45, r * 0.68, r * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.clip();
        applyWaterAbsorptionTint(ctx, fish.depth);
        ctx.restore();
      }

      drawPassiveElectricAndStun(ctx, fish, len, halfH, 0, time);
      ctx.restore();
      return true;
    }

    case 'nudibranch-frill': {
      ctx.save();
      ctx.translate(fish.x, fish.y);
      ctx.rotate(fish.heading);
      ctx.scale(totalScale, totalScale * safeFlipY);

      // Ruffled translucent mantle skirt
      ctx.save();
      ctx.globalAlpha = finAlpha + 0.14;
      ctx.fillStyle = genome.palette.fin;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const x = len * 0.48 - t * len;
        const r = halfH * (0.72 + Math.sin(t * Math.PI * 4 + swimPhase) * 0.32);
        if (i === 0) ctx.moveTo(x, -r);
        else ctx.lineTo(x, -r);
      }
      for (let i = 12; i >= 0; i--) {
        const t = i / 12;
        const x = len * 0.48 - t * len;
        const r = halfH * (0.72 + Math.cos(t * Math.PI * 4 + swimPhase) * 0.32);
        ctx.lineTo(x, r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Opaque inner body
      ctx.save();
      ctx.fillStyle = genome.palette.primary;
      ctx.beginPath();
      ctx.ellipse(0, 0, len * 0.4, halfH * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawInteriorPattern(ctx, fish, len * 0.8, halfH * 0.44);
      applyWaterAbsorptionTint(ctx, fish.depth);
      ctx.restore();
      ctx.restore();

      drawPassiveElectricAndStun(ctx, fish, len, halfH, 0, time);
      ctx.restore();
      return true;
    }

    case 'seahorse-curl': {
      ctx.save();
      ctx.translate(fish.x, fish.y);
      ctx.rotate(fish.heading * 0.2);
      ctx.scale(totalScale * (safeFlipY >= 0 ? 1 : -1), totalScale);

      // Upright S-curved seahorse/seadragon body
      ctx.save();
      const grad = ctx.createLinearGradient(0, -halfH * 1.4, 0, halfH * 1.4);
      grad.addColorStop(0, genome.palette.primary);
      grad.addColorStop(0.6, genome.palette.secondary);
      grad.addColorStop(1, genome.palette.belly);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(len * 0.38, -halfH * 0.85); // snout tip
      ctx.lineTo(len * 0.14, -halfH * 0.98);
      ctx.bezierCurveTo(-len * 0.14, -halfH * 0.9, -len * 0.18, halfH * 0.2, 0, halfH * 1.15);
      ctx.bezierCurveTo(len * 0.22, halfH * 1.45, len * 0.28, halfH * 0.85, len * 0.08, halfH * 0.9);
      ctx.bezierCurveTo(len * 0.08, halfH * 0.1, len * 0.26, -halfH * 0.25, len * 0.16, -halfH * 0.72);
      ctx.lineTo(len * 0.38, -halfH * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawInteriorPattern(ctx, fish, len * 0.8, halfH * 1.2);
      applyWaterAbsorptionTint(ctx, fish.depth);
      ctx.restore();
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1.0;
      ctx.stroke();
      ctx.restore();

      // Leafy / dorsal fronds
      ctx.save();
      ctx.globalAlpha = finAlpha + 0.15;
      ctx.fillStyle = genome.palette.fin;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.beginPath();
      ctx.ellipse(-len * 0.14, -halfH * 0.15, len * 0.12, halfH * 0.38, -0.3 + Math.sin(swimPhase) * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawPassiveElectricAndStun(ctx, fish, len, halfH, 0, time);
      ctx.restore();
      return true;
    }

    case 'mola-disc': {
      ctx.save();
      ctx.translate(fish.x, fish.y);
      ctx.rotate(fish.heading);
      ctx.scale(totalScale, totalScale * safeFlipY);

      const flap = Math.sin(swimPhase) * 0.25;
      // Tall opposing vertical dorsal & anal paddle fins
      ctx.save();
      ctx.globalAlpha = finAlpha + 0.15;
      ctx.fillStyle = genome.palette.fin;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1;
      for (const ySign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-len * 0.06, ySign * halfH * 0.72);
        ctx.quadraticCurveTo(-len * 0.24, ySign * halfH * 1.85, -len * 0.28 + flap * 8, ySign * halfH * 1.75);
        ctx.quadraticCurveTo(-len * 0.32, ySign * halfH * 0.9, -len * 0.32, ySign * halfH * 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Stubby truncated Mola disc
      ctx.save();
      const grad = ctx.createLinearGradient(0, -halfH, 0, halfH);
      grad.addColorStop(0, genome.palette.secondary);
      grad.addColorStop(0.5, genome.palette.primary);
      grad.addColorStop(1, genome.palette.belly);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, len * 0.44, halfH * 0.92, 0, -Math.PI * 0.42, Math.PI * 0.42, true);
      ctx.quadraticCurveTo(-len * 0.36, 0, Math.cos(-Math.PI * 0.42) * len * 0.44, Math.sin(-Math.PI * 0.42) * halfH * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawInteriorPattern(ctx, fish, len * 0.85, halfH * 0.92);
      applyWaterAbsorptionTint(ctx, fish.depth);
      ctx.restore();
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();

      drawPassiveElectricAndStun(ctx, fish, len, halfH, 0, time);
      ctx.restore();
      return true;
    }

    default:
      return false;
  }
}

function drawSignatureOverlay(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  len: number,
  halfH: number,
  finAlpha: number,
  contrastFactor: number,
): void {
  const { genome, swimPhase } = fish;
  const sig = genome.signatureFeature;

  switch (sig) {
    case 'hammer-head': {
      ctx.save();
      ctx.fillStyle = genome.palette.primary;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(len * 0.4, -halfH * 1.12, len * 0.15, halfH * 2.24, 4);
      ctx.fill();
      ctx.save();
      ctx.clip();
      applyWaterAbsorptionTint(ctx, fish.depth);
      ctx.restore();
      ctx.stroke();
      ctx.fillStyle = '#040914';
      ctx.beginPath();
      ctx.arc(len * 0.48, -halfH * 1.05, 2.2, 0, Math.PI * 2);
      ctx.arc(len * 0.48, halfH * 1.05, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'saw-rostrum': {
      ctx.save();
      ctx.fillStyle = genome.palette.armorLight;
      ctx.strokeStyle = genome.palette.armorDark;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(len * 0.48, -halfH * 0.14);
      ctx.lineTo(len * 0.96, -halfH * 0.06);
      ctx.lineTo(len * 0.96, halfH * 0.06);
      ctx.lineTo(len * 0.48, halfH * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240, 250, 255, 0.85)';
      for (let t = 0; t < 6; t++) {
        const tx = len * (0.55 + t * 0.068);
        ctx.beginPath();
        ctx.moveTo(tx, -halfH * 0.1);
        ctx.lineTo(tx, -halfH * 0.24);
        ctx.moveTo(tx, halfH * 0.1);
        ctx.lineTo(tx, halfH * 0.24);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'billfish-rostrum':
    case 'goblin-snout':
    case 'narwhal-tusk': {
      ctx.save();
      const isTusk = sig === 'narwhal-tusk';
      const tipX = len * (isTusk ? 0.98 : sig === 'billfish-rostrum' ? 0.92 : 0.78);
      ctx.fillStyle = isTusk ? 'rgba(232, 240, 248, 0.92)' : genome.palette.primary;
      ctx.beginPath();
      ctx.moveTo(len * 0.46, -halfH * 0.16);
      ctx.lineTo(tipX, -halfH * 0.03);
      ctx.lineTo(len * 0.46, halfH * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'thresher-tail': {
      ctx.save();
      ctx.globalAlpha = finAlpha + 0.14;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = Math.max(2, halfH * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-len * 0.48, 0);
      ctx.quadraticCurveTo(
        -len * 0.85,
        -halfH * 1.45,
        -len * 1.24,
        -halfH * 0.65 + Math.sin(swimPhase) * 7,
      );
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'sail-dorsal': {
      ctx.save();
      ctx.globalAlpha = finAlpha;
      const sailGrad = ctx.createLinearGradient(0, -halfH * 0.7, 0, -halfH * 2.35);
      sailGrad.addColorStop(0, genome.palette.fin);
      sailGrad.addColorStop(1, genome.palette.finEdge);
      ctx.fillStyle = sailGrad;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(len * 0.26, -halfH * 0.65);
      ctx.bezierCurveTo(len * 0.14, -halfH * 2.45, -len * 0.14, -halfH * 2.25, -len * 0.34, -halfH * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'whale-fluke': {
      ctx.save();
      ctx.fillStyle = genome.palette.secondary;
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-len * 0.48, 0);
      ctx.quadraticCurveTo(-len * 0.64, -halfH * 0.85, -len * 0.78, -halfH * 0.92 + Math.sin(swimPhase) * 4);
      ctx.lineTo(-len * 0.64, 0);
      ctx.lineTo(-len * 0.78, halfH * 0.92 + Math.sin(swimPhase) * 4);
      ctx.quadraticCurveTo(-len * 0.64, halfH * 0.85, -len * 0.48, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'pinniped-flippers': {
      if (genome.baseSpeciesName === 'Walrus') {
        ctx.save();
        ctx.fillStyle = 'rgba(240, 236, 224, 0.9)';
        ctx.beginPath();
        ctx.moveTo(len * 0.42, halfH * 0.2);
        ctx.lineTo(len * 0.46, halfH * 0.82);
        ctx.lineTo(len * 0.38, halfH * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'croc-snout': {
      ctx.save();
      ctx.fillStyle = genome.palette.armorDark;
      ctx.strokeStyle = genome.palette.armorLight;
      ctx.lineWidth = 0.9;
      for (let s = 0; s < 5; s++) {
        const sx = len * (0.14 - s * 0.12);
        ctx.beginPath();
        ctx.moveTo(sx, -halfH * 0.72);
        ctx.lineTo(sx - len * 0.04, -halfH * 1.05);
        ctx.lineTo(sx - len * 0.08, -halfH * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'barreleye-dome': {
      ctx.save();
      ctx.globalAlpha = finAlpha + 0.12;
      ctx.fillStyle = 'rgba(130, 238, 215, 0.28)';
      ctx.strokeStyle = genome.palette.bioGlow;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(len * 0.3, -halfH * 0.42, len * 0.16, halfH * 0.48, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      drawGlowDot(ctx, len * 0.31, -halfH * 0.45, 5.5, genome.palette.bioGlow, 0.85 * contrastFactor);
      ctx.restore();
      break;
    }

    case 'pelican-gape': {
      ctx.save();
      ctx.fillStyle = 'rgba(14, 22, 38, 0.88)';
      ctx.strokeStyle = genome.palette.finEdge;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(len * 0.48, halfH * 0.08);
      ctx.quadraticCurveTo(len * 0.28, halfH * (1.15 + fish.jawOpen * 0.65), len * 0.06, halfH * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'none':
    default:
      break;
  }
}

function drawFish(
  ctx: CanvasRenderingContext2D,
  fish: FishState,
  time: number,
  isSelected: boolean,
): void {
  const { genome } = fish;
  const depthScale = 0.78 + fish.depth * 0.28;
  const totalScale = genome.baseScale * fish.scale * depthScale;

  drawFishTrail(ctx, fish);

  if (genome.chassis === 'medusa-bell') {
    drawMedusaBell(ctx, fish, totalScale, time);
    if (isSelected) drawSelectionReticle(ctx, fish, totalScale, time);
    return;
  }

  if (genome.chassis === 'siphonophore') {
    drawSiphonophoreCore(ctx, fish, totalScale, time);
    if (isSelected) drawSelectionReticle(ctx, fish, totalScale, time);
    return;
  }

  if (drawSpecializedCreature(ctx, fish, totalScale, time)) {
    if (isSelected) drawSelectionReticle(ctx, fish, totalScale, time);
    return;
  }

  const len = genome.bodyLength;
  const halfH = len * genome.bodyDepthRatio * 0.5;
  const peduncleHalfH = Math.max(2, halfH * genome.peduncleWidth);
  const safeFlipY =
    Math.abs(fish.flipY) < 0.08 ? (fish.targetFlipY >= 0 ? 0.08 : -0.08) : fish.flipY;
  const finAlpha = 0.42 + fish.depth * 0.34;
  const contrastFactor = 0.38 + fish.depth * 0.62;

  const tailWag = Math.sin(fish.swimPhase) * len * genome.swimAmp * 0.16;
  const tailLag = Math.sin(fish.swimPhase - 0.75) * len * genome.swimAmp * 0.24;

  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.rotate(fish.heading);
  ctx.scale(totalScale, totalScale * safeFlipY);

  // 1. Translucent dorsal/ventral fins behind opaque body
  const { dorsalTips, ventralTips } = drawDorsalAndVentralFins(ctx, fish, len, halfH, tailLag, finAlpha);

  // 2. Tail feature (10 composable tail/plume/tentacle styles)
  const tailY =
    genome.chassis === 'ribbon'
      ? Math.sin(fish.swimPhase - 4.4) * len * genome.swimAmp * 0.22
      : tailWag;
  const tailTips = drawTailFeature(ctx, fish, -len * 0.5, tailY, peduncleHalfH, tailLag, finAlpha);

  // 3. 100% Opaque Volumetric Chassis + Clipped Markings + Water Absorption Tint
  ctx.save();
  buildSolidChassisPath(ctx, fish, len, halfH, peduncleHalfH, tailWag);

  const bodyGrad = ctx.createLinearGradient(0, -halfH, 0, halfH);
  bodyGrad.addColorStop(0, genome.palette.secondary);
  bodyGrad.addColorStop(0.28, genome.palette.primary);
  bodyGrad.addColorStop(0.68, genome.palette.secondary);
  bodyGrad.addColorStop(1, genome.palette.belly);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  drawInteriorPattern(ctx, fish, len, halfH);
  applyWaterAbsorptionTint(ctx, fish.depth);
  ctx.restore();

  ctx.strokeStyle = genome.palette.finEdge;
  ctx.globalAlpha = 0.55 * contrastFactor;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  if (genome.chassis !== 'ribbon') {
    ctx.strokeStyle = 'rgba(220, 248, 255, 0.36)';
    ctx.globalAlpha = 0.65 * contrastFactor;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(len * 0.42, -halfH * 0.25);
    ctx.quadraticCurveTo(0, -halfH * 0.92, -len * 0.38, -peduncleHalfH * 0.85 + tailWag * 0.7);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Composable Head / Crown / Armor Feature (10 styles)
  drawHeadFeature(ctx, fish, len, halfH, finAlpha);

  if (genome.headStyle !== 'armored-plate' && (genome.chassis === 'leviathan' || (genome.isPredatorMorph && genome.sizeTier === 'giant'))) {
    drawArmorPlates(ctx, fish, len, halfH);
  } else if (genome.headStyle !== 'armored-plate') {
    const gillPulse = 0.94 + 0.08 * Math.sin(fish.swimPhase * 0.85);
    ctx.save();
    ctx.strokeStyle = `rgba(4, 12, 24, ${(0.58 * contrastFactor).toFixed(2)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(len * 0.18, halfH * 0.04, halfH * 0.44 * gillPulse, -Math.PI * 0.38, Math.PI * 0.34);
    ctx.stroke();
    ctx.restore();
  }

  // Optional barbels
  if (genome.hasBarbels) {
    const barbelSway = Math.sin(fish.swimPhase * 0.9) * 3;
    ctx.save();
    ctx.strokeStyle = genome.palette.finEdge;
    ctx.globalAlpha = 0.78 * contrastFactor;
    ctx.lineWidth = 1.05;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(len * 0.41, halfH * 0.2);
    ctx.quadraticCurveTo(len * 0.34, halfH * 0.65, len * 0.2 + barbelSway, halfH * 0.85);
    ctx.moveTo(len * 0.37, halfH * 0.22);
    ctx.quadraticCurveTo(len * 0.3, halfH * 0.52, len * 0.16 + barbelSway * 0.7, halfH * 0.68);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Predator articulated jaw & fangs
  if (genome.isPredatorMorph) {
    const mouthCornerX = len * 0.3;
    const mouthCornerY = halfH * 0.08;
    const jawTipX = len * (0.48 - fish.jawOpen * 0.04);
    const jawTipY = halfH * (0.14 + fish.jawOpen * 0.36);

    if (fish.jawOpen > 0.08) {
      ctx.save();
      ctx.fillStyle = '#030812';
      ctx.beginPath();
      ctx.moveTo(len * 0.5, 0);
      ctx.lineTo(mouthCornerX, mouthCornerY);
      ctx.lineTo(jawTipX, jawTipY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(235, 248, 255, 0.92)';
      for (let t = 0; t < 3; t++) {
        const frac = (t + 0.5) / 3;
        const tx = len * 0.48 - frac * len * 0.14;
        const ty = frac * mouthCornerY * 0.9;
        ctx.beginPath();
        ctx.moveTo(tx - 1.4, ty);
        ctx.lineTo(tx, ty + 3.2 * fish.jawOpen);
        ctx.lineTo(tx + 1.4, ty);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = genome.palette.finEdge;
    ctx.globalAlpha = 0.78 * contrastFactor;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(mouthCornerX, mouthCornerY);
    ctx.lineTo(jawTipX, jawTipY);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Composable Secondary / Side Appendages (10 styles) & Signature Overlays
  drawAppendageFeature(ctx, fish, len, halfH, finAlpha);
  drawSignatureOverlay(ctx, fish, len, halfH, finAlpha, contrastFactor);

  // 7. Eye (reactive tracking + jewel iris for leviathans)
  const eyeX = len * 0.33;
  const eyeY = -halfH * (genome.chassis === 'disc' ? 0.18 : 0.22);
  const eyeR = clamp(
    halfH * (genome.chassis === 'leviathan' ? 0.26 : 0.22),
    2.6,
    genome.chassis === 'leviathan' ? 7.2 : 5.8,
  );
  const pupilOffsetX = eyeR * (0.1 + fish.eyeLookX * 0.24);
  const pupilOffsetY = eyeR * (fish.eyeLookY * 0.22);

  ctx.save();
  if (genome.chassis === 'leviathan') {
    ctx.fillStyle = genome.palette.armorDark;
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, eyeR * 1.24, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = genome.palette.eyeIris;
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();

  if (genome.chassis === 'leviathan') {
    ctx.strokeStyle = 'rgba(255, 240, 190, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, eyeR * 0.76, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#040914';
  ctx.beginPath();
  ctx.arc(eyeX + pupilOffsetX, eyeY + pupilOffsetY, eyeR * 0.56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgba(255, 255, 255, ${(0.92 * contrastFactor).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(eyeX - eyeR * 0.2, eyeY - eyeR * 0.28, eyeR * 0.24, 0, Math.PI * 2);
  ctx.fill();

  if (genome.isPredatorMorph) {
    ctx.strokeStyle = genome.palette.secondary;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(eyeX - eyeR * 1.45, eyeY - eyeR * 1.15);
    ctx.lineTo(eyeX + eyeR * 1.15, eyeY - eyeR * 0.62);
    ctx.stroke();
  }
  ctx.restore();

  // 8. Bioluminescence & Electric arcs
  drawBioluminescence(ctx, fish, len, halfH, dorsalTips, ventralTips, tailTips);
  drawPassiveElectricAndStun(ctx, fish, len, halfH, tailWag, time);

  ctx.restore();

  if (isSelected) {
    drawSelectionReticle(ctx, fish, totalScale, time);
  }
}

function drawBubble(ctx: CanvasRenderingContext2D, b: TankSimulationState['bubbles'][number]): void {
  const fade = b.life > b.maxLife - 1 ? clamp(b.maxLife - b.life, 0, 1) : 1;
  const a = b.alpha * fade;
  ctx.strokeStyle = `rgba(176, 236, 255, ${a.toFixed(3)})`;
  ctx.fillStyle = `rgba(140, 224, 255, ${(a * 0.18).toFixed(3)})`;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.75).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(b.x - b.radius * 0.34, b.y - b.radius * 0.34, b.radius * 0.26, 0, Math.PI * 2);
  ctx.fill();
}

function drawEffects(ctx: CanvasRenderingContext2D, state: TankSimulationState): void {
  const { ripples, food, discharges, bubbles, particles } = state;

  ctx.save();
  for (const r of ripples) {
    const progress = clamp(r.elapsed / r.duration, 0, 1);
    ctx.strokeStyle = `rgba(130, 232, 255, ${(r.alpha * (1 - progress)).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  for (const p of food) {
    const fade = p.life > p.maxLife - 2 ? clamp((p.maxLife - p.life) / 2, 0, 1) : 1;
    const pulse = 0.8 + 0.2 * Math.sin(p.phase * 1.4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlowDot(ctx, p.x, p.y, p.radius * 3.4, 'hsl(38 100% 66%)', 0.65 * fade * pulse);
    ctx.restore();

    ctx.fillStyle = `rgba(255, 224, 150, ${(0.92 * fade).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const d of discharges) {
    const t = clamp(d.elapsed / d.duration, 0, 1);
    const alpha = 1 - t;
    const ringRadius = d.maxRadius * (0.2 + 0.8 * (1 - (1 - t) * (1 - t)));

    ctx.strokeStyle = d.color;
    ctx.globalAlpha = alpha * 0.72;
    ctx.lineWidth = 2.6 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.arc(d.x, d.y, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    drawGlowDot(ctx, d.x, d.y, 26, d.color, alpha * 0.8);

    for (const bolt of d.bolts) {
      const boltRng = new SeededRNG(bolt.seed + Math.floor(t * 6));
      const pts = generateLightningPoints(d.x, d.y, bolt.targetX, bolt.targetY, 5, 18, boltRng);
      ctx.beginPath();
      ctx.moveTo(pts[0]!.x, pts[0]!.y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i]!.x, pts[i]!.y);
      }
      ctx.strokeStyle = d.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 4.2;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.save();
  for (const b of bubbles) {
    if (b.isForeground) continue;
    drawBubble(ctx, b);
  }
  ctx.restore();

  ctx.save();
  for (const p of particles) {
    const fade = 1 - clamp(p.life / p.maxLife, 0, 1);
    if (p.glow) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlowDot(ctx, p.x, p.y, p.radius * 2.8, p.color, p.alpha * fade * 0.85);
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = p.alpha * fade;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawForegroundWaterLayer(ctx: CanvasRenderingContext2D, state: TankSimulationState): void {
  const { width, height, time, lightShafts, motes, bubbles } = state;

  // 1. Submerged teal-abyssal water wash over all creatures
  ctx.save();
  const washGrad = ctx.createLinearGradient(0, 0, 0, height);
  washGrad.addColorStop(0, 'rgba(6, 38, 56, 0.14)');
  washGrad.addColorStop(0.5, 'rgba(5, 24, 40, 0.18)');
  washGrad.addColorStop(1, 'rgba(3, 14, 26, 0.24)');
  ctx.fillStyle = washGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Wide, soft diagonal caustic light bands drifting across the foreground water volume
  ctx.globalCompositeOperation = 'lighter';
  const bandCount = Math.max(3, Math.min(4, lightShafts.length));
  for (let i = 0; i < bandCount; i++) {
    const shaft = lightShafts[i] ?? {
      topX: width * ((i + 0.5) / bandCount),
      width: width * 0.16,
      skew: width * 0.1,
      alpha: 0.06,
      phase: i * 1.4,
    };
    const drift = Math.sin(time * 0.24 + shaft.phase * 1.3) * (width * 0.045);
    const x0 = shaft.topX + drift - shaft.width * 0.25;
    const x1 = x0 + shaft.width * 1.45;
    const bx0 = x0 + shaft.skew * 1.35 + width * 0.04;
    const bx1 = x1 + shaft.skew * 1.45 + width * 0.08;

    const grad = ctx.createLinearGradient(x0, 0, bx0, height * 0.94);
    grad.addColorStop(0, 'rgba(130, 224, 252, 0.08)');
    grad.addColorStop(0.45, 'rgba(52, 158, 210, 0.045)');
    grad.addColorStop(1, 'rgba(6, 32, 60, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x1, 0);
    ctx.lineTo(bx1, height * 0.94);
    ctx.lineTo(bx0, height * 0.94);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Slow-drifting foreground refraction ripples / light streaks
  for (let s = 0; s < 6; s++) {
    const t = time * 0.16 + s * 1.7;
    const sx = ((s * 0.19 + time * 0.015 * (s % 2 === 0 ? 1 : -0.7)) % 1.2 + 1.2) % 1.2 - 0.1;
    const rx = sx * width;
    const ry = height * (0.12 + ((s * 0.14) % 0.65)) + Math.sin(t) * 14;
    const streakLen = width * (0.12 + (s % 3) * 0.05);
    const alpha = 0.045 + 0.03 * Math.sin(time * 0.65 + s * 2.1);

    const streakGrad = ctx.createLinearGradient(rx - streakLen * 0.5, ry, rx + streakLen * 0.5, ry + 8);
    streakGrad.addColorStop(0, 'rgba(145, 232, 255, 0)');
    streakGrad.addColorStop(0.5, `rgba(155, 236, 255, ${alpha.toFixed(3)})`);
    streakGrad.addColorStop(1, 'rgba(145, 232, 255, 0)');

    ctx.strokeStyle = streakGrad;
    ctx.lineWidth = 1.6 + (s % 2);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx - streakLen * 0.5, ry);
    ctx.quadraticCurveTo(rx, ry + Math.sin(t * 1.4) * 10, rx + streakLen * 0.5, ry + 6);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Cached-sprite foreground marine snow & out-of-focus bokeh motes
  const bokehSprite = getBokehSprite(true);
  const snowSprite = getBokehSprite(false);
  ctx.save();
  for (const m of motes) {
    if (!m.isForeground) continue;
    const twinkle = 0.68 + 0.32 * Math.sin(time * 1.2 + m.phase);
    const alpha = m.alpha * twinkle;
    const isBokeh = m.radius >= 3.0;
    const haloR = isBokeh ? m.radius * 2.4 : m.radius * 1.6;
    const sprite = isBokeh ? bokehSprite : snowSprite;
    if (sprite) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, m.x - haloR, m.y - haloR, haloR * 2, haloR * 2);
    } else {
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(198, 244, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, haloR * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 5. Foreground tiny rising micro-bubbles
  ctx.save();
  for (const b of bubbles) {
    if (!b.isForeground) continue;
    drawBubble(ctx, b);
  }
  ctx.restore();
}

export function renderAquarium(
  ctx: CanvasRenderingContext2D,
  state: TankSimulationState,
  showBackdropDetails = true,
): void {
  // Always keep the <canvas> itself clear/transparent so it works in overlay mode.
  ctx.clearRect(0, 0, state.width, state.height);

  if (showBackdropDetails) {
    drawBackdropDetails(ctx, state);
  }

  // Depth-sort creatures back-to-front for 3D atmospheric layering
  const depthSorted = [...state.fish].sort((a, b) => a.depth - b.depth);
  for (const fish of depthSorted) {
    drawFish(ctx, fish, state.time, fish.id === state.selectedFishId);
  }

  drawEffects(ctx, state);

  if (showBackdropDetails) {
    drawForegroundWaterLayer(ctx, state);
  }
}
