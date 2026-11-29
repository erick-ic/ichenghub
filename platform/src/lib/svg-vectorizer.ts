/**
 * Pure TypeScript browser-local raster-to-SVG engine.
 * Supports:
 * 1. 'trace'    — Real color-quantized contour vectorization producing scalable <path> vectors.
 * 2. 'embedded' — Lossless PNG-in-SVG wrapper for complex photographs.
 */

export type SvgOutputMode = 'trace' | 'embedded';
export type SvgColorCount = 2 | 8 | 16;

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface Point {
  x: number;
  y: number;
}

const MAX_TRACE_DIM = 240;

function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function colorDistSq(a: RGB, b: RGB): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return dr * dr + dg * dg + db * db;
}

/**
 * Fast k-means color quantization on opaque pixels.
 */
function quantizePixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  k: number,
): { palette: RGB[]; labels: Int16Array } {
  const total = width * height;
  const labels = new Int16Array(total).fill(-1);
  const samples: RGB[] = [];

  // Sample up to ~4000 opaque pixels for fast deterministic-ish clustering
  const step = Math.max(1, Math.floor(total / 4000));
  for (let i = 0; i < total; i += step) {
    const idx = i * 4;
    if (data[idx + 3] >= 128) {
      samples.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2] });
    }
  }

  if (samples.length === 0) {
    return { palette: [], labels };
  }

  // Initialize centroids with farthest-point seeding (deterministic k-means++)
  const centroids: RGB[] = [{ ...samples[0] }];
  while (centroids.length < k && centroids.length < samples.length) {
    let bestIdx = 0;
    let bestDist = -1;
    for (let i = 0; i < samples.length; i++) {
      let minDist = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = colorDistSq(samples[i], centroids[c]);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestDist) {
        bestDist = minDist;
        bestIdx = i;
      }
    }
    if (bestDist <= 0) break;
    centroids.push({ ...samples[bestIdx] });
  }

  const actualK = centroids.length;

  // Run 8 iterations of k-means on samples
  for (let iter = 0; iter < 8; iter++) {
    const sumR = new Float64Array(actualK);
    const sumG = new Float64Array(actualK);
    const sumB = new Float64Array(actualK);
    const counts = new Uint32Array(actualK);

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < actualK; c++) {
        const d = colorDistSq(s, centroids[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      sumR[bestC] += s.r;
      sumG[bestC] += s.g;
      sumB[bestC] += s.b;
      counts[bestC] += 1;
    }

    for (let c = 0; c < actualK; c++) {
      if (counts[c] > 0) {
        centroids[c] = {
          r: sumR[c] / counts[c],
          g: sumG[c] / counts[c],
          b: sumB[c] / counts[c],
        };
      }
    }
  }

  // Assign every opaque pixel to nearest centroid
  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    if (data[idx + 3] < 128) {
      labels[i] = -1;
      continue;
    }
    const px: RGB = { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
    let bestC = 0;
    let bestD = Infinity;
    for (let c = 0; c < actualK; c++) {
      const d = colorDistSq(px, centroids[c]);
      if (d < bestD) {
        bestD = d;
        bestC = c;
      }
    }
    labels[i] = bestC;
  }

  return { palette: centroids, labels };
}

/**
 * Extracts closed contour loops for a single color index using directed pixel-grid boundary edges.
 * Outer boundaries wind clockwise; inner holes wind counter-clockwise (works cleanly with fill-rule="evenodd").
 */
function extractColorLoops(
  labels: Int16Array,
  width: number,
  height: number,
  colorIndex: number,
): Point[][] {
  // Map startKey -> array of end points
  const adj = new Map<number, Point[]>();
  const stride = width + 1;

  const addEdge = (x1: number, y1: number, x2: number, y2: number) => {
    const key = y1 * stride + x1;
    const list = adj.get(key);
    if (list) {
      list.push({ x: x2, y: y2 });
    } else {
      adj.set(key, [{ x: x2, y: y2 }]);
    }
  };

  const isSame = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return labels[y * width + x] === colorIndex;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (labels[y * width + x] !== colorIndex) continue;
      // Top edge (left -> right)
      if (!isSame(x, y - 1)) addEdge(x, y, x + 1, y);
      // Right edge (top -> bottom)
      if (!isSame(x + 1, y)) addEdge(x + 1, y, x + 1, y + 1);
      // Bottom edge (right -> left)
      if (!isSame(x, y + 1)) addEdge(x + 1, y + 1, x, y + 1);
      // Left edge (bottom -> top)
      if (!isSame(x - 1, y)) addEdge(x, y + 1, x, y);
    }
  }

  const loops: Point[][] = [];

  for (const [startKey, targets] of adj.entries()) {
    while (targets.length > 0) {
      const startX = startKey % stride;
      const startY = Math.floor(startKey / stride);
      const loop: Point[] = [{ x: startX, y: startY }];

      let next = targets.pop()!;
      let prevX = startX;
      let prevY = startY;

      let guard = 0;
      const maxSteps = (width + 1) * (height + 1) * 2;
      while ((next.x !== startX || next.y !== startY) && guard++ < maxSteps) {
        loop.push(next);
        const curKey = next.y * stride + next.x;
        const candidates = adj.get(curKey);
        if (!candidates || candidates.length === 0) break;

        // If a saddle point has 2 outgoing edges, prefer turning right to avoid self-crossing
        let chosenIdx = candidates.length - 1;
        if (candidates.length > 1) {
          const dx = next.x - prevX;
          const dy = next.y - prevY;
          // Right turn vector for (dx, dy) in screen coords (y down) is (-dy, dx)
          const rx = -dy;
          const ry = dx;
          const rightIdx = candidates.findIndex(
            (pt) => pt.x - next.x === rx && pt.y - next.y === ry,
          );
          if (rightIdx >= 0) chosenIdx = rightIdx;
        }

        prevX = next.x;
        prevY = next.y;
        next = candidates.splice(chosenIdx, 1)[0];
      }

      if (loop.length >= 3) {
        loops.push(loop);
      }
    }
  }

  return loops;
}

/** Removes redundant collinear vertices along straight grid runs. */
function removeCollinear(points: Point[]): Point[] {
  const n = points.length;
  if (n <= 3) return points;
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];
    const cross = (curr.x - prev.x) * (next.y - curr.y) - (curr.y - prev.y) * (next.x - curr.x);
    if (cross !== 0) {
      out.push(curr);
    }
  }
  return out;
}

/** One pass of Chaikin corner smoothing to turn staircase pixel edges into smooth curves. */
function smoothClosedLoop(points: Point[]): Point[] {
  const n = points.length;
  if (n < 4) return points;
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[i];
    const p1 = points[(i + 1) % n];
    out.push({
      x: 0.75 * p0.x + 0.25 * p1.x,
      y: 0.75 * p0.y + 0.25 * p1.y,
    });
    out.push({
      x: 0.25 * p0.x + 0.75 * p1.x,
      y: 0.25 * p0.y + 0.75 * p1.y,
    });
  }
  return out;
}

function pointToSegmentDistSq(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return (p.x - a.x) ** 2 + (p.y - a.y) ** 2;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return (p.x - projX) ** 2 + (p.y - projY) ** 2;
}

function douglasPeucker(points: Point[], epsilonSq: number): Point[] {
  if (points.length <= 2) return points;
  let maxDistSq = 0;
  let index = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const dSq = pointToSegmentDistSq(points[i], points[0], points[end]);
    if (dSq > maxDistSq) {
      maxDistSq = dSq;
      index = i;
    }
  }
  if (maxDistSq > epsilonSq) {
    const left = douglasPeucker(points.slice(0, index + 1), epsilonSq);
    const right = douglasPeucker(points.slice(index), epsilonSq);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

function simplifyClosedLoop(points: Point[], epsilon: number): Point[] {
  if (points.length <= 4) return points;
  const open = [...points, points[0]];
  const simplified = douglasPeucker(open, epsilon * epsilon);
  if (simplified.length > 1) simplified.pop();
  return simplified.length >= 3 ? simplified : points;
}

function polygonArea(points: Point[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y - points[j].x * points[i].y;
  }
  return Math.abs(area) * 0.5;
}

/**
 * Vectorizes an HTMLImageElement into a real scalable SVG document with <path> elements.
 */
export function vectorizeImageToSvg(
  img: HTMLImageElement,
  originalWidth: number,
  originalHeight: number,
  colorCount: SvgColorCount = 8,
): Blob {
  const ratio = Math.min(1, MAX_TRACE_DIM / Math.max(originalWidth, originalHeight));
  const traceW = Math.max(1, Math.round(originalWidth * ratio));
  const traceH = Math.max(1, Math.round(originalHeight * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = traceW;
  canvas.height = traceH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  ctx.clearRect(0, 0, traceW, traceH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, traceW, traceH);

  const imageData = ctx.getImageData(0, 0, traceW, traceH);
  const { palette, labels } = quantizePixels(imageData.data, traceW, traceH, colorCount);

  const scaleX = originalWidth / traceW;
  const scaleY = originalHeight / traceH;
  const fmt = (n: number) => Number(n.toFixed(1));

  // Count pixel frequency per color so largest background layers render first
  const counts = new Uint32Array(palette.length);
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] >= 0) counts[labels[i]] += 1;
  }

  const orderedColors = palette
    .map((rgb, idx) => ({ rgb, idx, count: counts[idx] }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);

  const pathElements: string[] = [];

  for (const { rgb, idx } of orderedColors) {
    const loops = extractColorLoops(labels, traceW, traceH, idx);
    const subpaths: string[] = [];

    for (const rawLoop of loops) {
      const cleaned = removeCollinear(rawLoop);
      if (cleaned.length < 3 || polygonArea(cleaned) < 1.5) continue;

      const smoothed = smoothClosedLoop(cleaned);
      const simplified = simplifyClosedLoop(smoothed, 0.55);
      if (simplified.length < 3) continue;

      const d =
        `M${fmt(simplified[0].x * scaleX)} ${fmt(simplified[0].y * scaleY)}` +
        simplified
          .slice(1)
          .map((pt) => `L${fmt(pt.x * scaleX)} ${fmt(pt.y * scaleY)}`)
          .join('') +
        'Z';
      subpaths.push(d);
    }

    if (subpaths.length > 0) {
      pathElements.push(
        `  <path fill="${rgbToHex(rgb)}" fill-rule="evenodd" d="${subpaths.join(' ')}" />`,
      );
    }
  }

  const svgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${originalWidth}" height="${originalHeight}" viewBox="0 0 ${originalWidth} ${originalHeight}">`,
    ...pathElements,
    `</svg>`,
  ].join('\n');

  return new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
}

/**
 * Wraps a lossless PNG data URI inside a clean standards-compliant SVG container.
 */
export function wrapCanvasAsEmbeddedSvg(canvas: HTMLCanvasElement): Blob {
  const { width, height } = canvas;
  const dataUrl = canvas.toDataURL('image/png');
  const svgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `  <image width="${width}" height="${height}" href="${dataUrl}" />`,
    `</svg>`,
  ].join('\n');
  return new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
}
