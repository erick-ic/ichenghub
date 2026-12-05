/// <reference lib="webworker" />

import { GIFEncoder, quantize, applyPalette, type GIFEncoderInstance } from 'gifenc';

type InitMessage = {
  type: 'init';
  width: number;
  height: number;
  maxColors: number;
  dither: boolean;
  delayMs: number;
  repeat: number;
};

type FrameMessage = {
  type: 'frame';
  frameIndex: number;
  buffer: ArrayBuffer;
};

type FinishMessage = {
  type: 'finish';
};

type WorkerRequest = InitMessage | FrameMessage | FinishMessage;

// 4x4 Bayer matrix normalized to [-0.5, 0.5]
const BAYER_4X4 = [
  -0.46875, 0.03125, -0.34375, 0.15625,
  0.28125, -0.21875, 0.40625, -0.09375,
  -0.28125, 0.21875, -0.40625, 0.09375,
  0.46875, -0.03125, 0.34375, -0.15625,
];

function applyOrderedDither(rgba: Uint8ClampedArray, width: number, height: number, strength: number): void {
  let idx = 0;
  for (let y = 0; y < height; y++) {
    const rowOffset = (y & 3) << 2;
    for (let x = 0; x < width; x++) {
      const delta = BAYER_4X4[rowOffset + (x & 3)] * strength;
      const r = rgba[idx] + delta;
      const g = rgba[idx + 1] + delta;
      const b = rgba[idx + 2] + delta;
      rgba[idx] = r < 0 ? 0 : r > 255 ? 255 : r;
      rgba[idx + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      rgba[idx + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
      idx += 4;
    }
  }
}

let encoder: GIFEncoderInstance | null = null;
let cfgWidth = 0;
let cfgHeight = 0;
let cfgMaxColors = 256;
let cfgDither = true;
let cfgDelayMs = 100;
let cfgRepeat = 0;
let encodedFrames = 0;

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  try {
    if (msg.type === 'init') {
      cfgWidth = msg.width;
      cfgHeight = msg.height;
      cfgMaxColors = msg.maxColors;
      cfgDither = msg.dither;
      cfgDelayMs = msg.delayMs;
      cfgRepeat = msg.repeat;
      encodedFrames = 0;
      encoder = GIFEncoder();
      self.postMessage({ type: 'ready' });
      return;
    }

    if (msg.type === 'frame') {
      if (!encoder) {
        throw new Error('GIF encoder not initialized');
      }

      const rgba = new Uint8ClampedArray(msg.buffer);
      if (cfgDither) {
        // Gentle dither strength scaled slightly by palette size
        const strength = cfgMaxColors <= 64 ? 22 : cfgMaxColors <= 128 ? 16 : 12;
        applyOrderedDither(rgba, cfgWidth, cfgHeight, strength);
      }

      const palette = quantize(rgba, cfgMaxColors, { format: 'rgb565' });
      const index = applyPalette(rgba, palette, 'rgb565');

      encoder.writeFrame(index, cfgWidth, cfgHeight, {
        palette,
        delay: cfgDelayMs,
        repeat: encodedFrames === 0 ? cfgRepeat : undefined,
      });

      encodedFrames += 1;
      self.postMessage({ type: 'frameDone', frameIndex: msg.frameIndex });
      return;
    }

    if (msg.type === 'finish') {
      if (!encoder) {
        throw new Error('GIF encoder not initialized');
      }
      encoder.finish();
      const output = encoder.bytes();
      // Copy into a standalone ArrayBuffer so we can transfer cleanly
      const finalBuffer = output.slice().buffer;
      encoder = null;
      self.postMessage({ type: 'done', buffer: finalBuffer }, [finalBuffer]);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Worker encoding error';
    self.postMessage({ type: 'error', message });
  }
};
