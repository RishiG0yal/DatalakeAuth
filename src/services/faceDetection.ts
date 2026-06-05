import { BoundingBox } from '../models/types';
import { getModels } from './modelLoader';
import { resizeTo } from '../utils/imageProcessing';
import { mockDetectFace } from './mockService';
import { DEV_MOCK } from '../config/env';

const IS_MOCK = DEV_MOCK;
const INPUT_SIZE = 128;
const CONFIDENCE_THRESHOLD = 0.92;

export async function detectFace(
  frameBuffer: Uint8Array,
  width: number,
  height: number,
): Promise<BoundingBox | null> {
  if (IS_MOCK) return mockDetectFace(width, height);
  const resized = resizeTo(frameBuffer, width, height, INPUT_SIZE, INPUT_SIZE);
  const input = new Float32Array(INPUT_SIZE * INPUT_SIZE * 3);
  for (let i = 0; i < resized.length; i++) input[i] = resized[i] / 255.0;

  const { blazeface } = getModels();
  const [boxesOut, scoresOut] = await blazeface.run([input]) as [Float32Array, Float32Array];

  // BlazeFace output: boxes [N,4] in normalized coords (ymin,xmin,ymax,xmax), scores [N]
  const numDetections = scoresOut.length;
  let best: BoundingBox | null = null;

  for (let i = 0; i < numDetections; i++) {
    const confidence = scoresOut[i];
    if (confidence < CONFIDENCE_THRESHOLD) continue;
    const ymin = boxesOut[i * 4];
    const xmin = boxesOut[i * 4 + 1];
    const ymax = boxesOut[i * 4 + 2];
    const xmax = boxesOut[i * 4 + 3];
    const bw = (xmax - xmin) * width;
    const bh = (ymax - ymin) * height;
    const area = bw * bh;
    if (!best || area > best.width * best.height) {
      best = {
        x: xmin * width,
        y: ymin * height,
        width: bw,
        height: bh,
        confidence,
      };
    }
  }
  return best;
}
