/**
 * MOCK SERVICE — used when DEV_MOCK=true in .env
 * Returns realistic fake data so the full UI flow can be tested without .tflite models.
 */
import { BoundingBox, Landmark, AlignedFace, FaceEmbedding, LivenessResult } from '../models/types';
import { l2Normalize } from '../utils/embeddings';

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

// Fake 112x112 RGB pixel buffer
function fakeFacePixels(): Uint8Array {
  const buf = new Uint8Array(112 * 112 * 3);
  for (let i = 0; i < buf.length; i++) buf[i] = 128 + Math.floor(Math.random() * 40);
  return buf;
}

// Fake 512-dim unit embedding — seeded so same call returns consistent vector
function fakeEmbedding(seed = 0): FaceEmbedding {
  const e = new Float32Array(512);
  for (let i = 0; i < 512; i++) e[i] = Math.sin(seed * 0.1 + i * 0.05);
  return l2Normalize(e);
}

// Fake 468 landmarks laid out in a rough face oval
function fakeLandmarks(w = 200, h = 200): Landmark[] {
  const cx = w / 2, cy = h / 2;
  const lm: Landmark[] = [];
  for (let i = 0; i < 468; i++) {
    const angle = (i / 468) * Math.PI * 2;
    lm.push({
      x: cx + Math.cos(angle) * (w * 0.35) * (0.8 + Math.random() * 0.2),
      y: cy + Math.sin(angle) * (h * 0.45) * (0.8 + Math.random() * 0.2),
      z: 0,
    });
  }
  // Fix key eye landmarks so EAR looks normal (open eyes)
  // Left eye: 33, 133, 159, 145, 158, 153
  lm[33]  = { x: cx - 40, y: cy - 20, z: 0 };
  lm[133] = { x: cx - 20, y: cy - 20, z: 0 };
  lm[159] = { x: cx - 30, y: cy - 25, z: 0 };
  lm[145] = { x: cx - 30, y: cy - 15, z: 0 };
  lm[158] = { x: cx - 35, y: cy - 24, z: 0 };
  lm[153] = { x: cx - 25, y: cy - 14, z: 0 };
  // Right eye: 362, 263, 386, 374, 385, 380
  lm[362] = { x: cx + 20, y: cy - 20, z: 0 };
  lm[263] = { x: cx + 40, y: cy - 20, z: 0 };
  lm[386] = { x: cx + 30, y: cy - 25, z: 0 };
  lm[374] = { x: cx + 30, y: cy - 15, z: 0 };
  lm[385] = { x: cx + 25, y: cy - 24, z: 0 };
  lm[380] = { x: cx + 35, y: cy - 14, z: 0 };
  // Mouth: 61, 291, 13, 14
  lm[61]  = { x: cx - 20, y: cy + 30, z: 0 };
  lm[291] = { x: cx + 20, y: cy + 30, z: 0 };
  lm[13]  = { x: cx,      y: cy + 28, z: 0 };
  lm[14]  = { x: cx,      y: cy + 38, z: 0 };
  return lm;
}

// ── Mock implementations ──────────────────────────────────────────────────────

export async function mockLoadModels() {
  await delay(800); // simulate loading time
  return { state: 'ready' as const, deviceTier: 'mid' as const };
}

export async function mockDetectFace(width: number, height: number): Promise<BoundingBox> {
  await delay(30);
  return {
    x: width * 0.25,
    y: height * 0.2,
    width: width * 0.5,
    height: height * 0.5,
    confidence: 0.97,
  };
}

export async function mockGetLandmarks(w: number, h: number): Promise<Landmark[]> {
  await delay(20);
  return fakeLandmarks(w, h);
}

export function mockAlignFace(): AlignedFace {
  return { pixels: fakeFacePixels(), width: 112, height: 112 };
}

export async function mockCheckPassiveLiveness(): Promise<{ passed: boolean; spoofScore: number }> {
  await delay(80);
  return { passed: true, spoofScore: 0.12 };
}

export async function mockExtractEmbedding(): Promise<FaceEmbedding> {
  await delay(150);
  // Return a consistent embedding based on time bucket so enroll→match works
  const seed = Math.floor(Date.now() / 60000); // changes every minute
  return fakeEmbedding(seed);
}

export async function mockRunBlinkChallenge(): Promise<LivenessResult> {
  await delay(2000); // simulate user blinking after 2s
  return { passed: true, spoofScore: 0, challengeType: 'blink', earValues: [0.28, 0.18, 0.15, 0.27] };
}

export async function mockRunSmileChallenge(): Promise<LivenessResult> {
  await delay(2000);
  return { passed: true, spoofScore: 0, challengeType: 'smile' };
}
