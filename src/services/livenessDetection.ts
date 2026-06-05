import { Landmark, AlignedFace, LivenessResult } from '../models/types';
import { getModels } from './modelLoader';
import { resizeTo, normalizeForEmbedding } from '../utils/imageProcessing';
import { dist } from '../utils/geometry';
import { mockCheckPassiveLiveness, mockRunBlinkChallenge, mockRunSmileChallenge } from './mockService';
import { DEV_MOCK } from '../config/env';

const IS_MOCK = DEV_MOCK;

export async function checkPassiveLiveness(
  aligned: AlignedFace,
): Promise<{ passed: boolean; spoofScore: number }> {
  if (IS_MOCK) return mockCheckPassiveLiveness();
  const resized = resizeTo(aligned.pixels, 112, 112, 80, 80);
  const input = normalizeForEmbedding(resized);
  const { silentFace } = getModels();
  const [out] = await silentFace.run([input]) as [Float32Array];
  const spoofScore = out[0];
  return { passed: spoofScore <= 0.45, spoofScore };
}

export function getEAR(lm: Landmark[]): number {
  const leftEAR = (dist(lm[159], lm[145]) + dist(lm[158], lm[153])) / (2 * dist(lm[33], lm[133]));
  const rightEAR = (dist(lm[386], lm[374]) + dist(lm[385], lm[380])) / (2 * dist(lm[362], lm[263]));
  return (leftEAR + rightEAR) / 2;
}

export function getSmileRatio(lm: Landmark[]): number {
  return dist(lm[61], lm[291]) / dist(lm[13], lm[14]);
}

export async function runBlinkChallenge(
  getLandmarksCallback: () => Promise<Landmark[]>,
  timeoutMs = 10000,
): Promise<LivenessResult> {
  if (IS_MOCK) return mockRunBlinkChallenge();
  return new Promise(resolve => {
    let below = 0;
    const earValues: number[] = [];
    const timer = setTimeout(() => {
      clearInterval(interval);
      resolve({ passed: false, spoofScore: 0, challengeType: 'blink', earValues });
    }, timeoutMs);

    const interval = setInterval(async () => {
      try {
        const lm = await getLandmarksCallback();
        const ear = getEAR(lm);
        earValues.push(ear);
        if (ear < 0.20) {
          below++;
        } else if (below >= 2 && ear > 0.25) {
          clearInterval(interval);
          clearTimeout(timer);
          resolve({ passed: true, spoofScore: 0, challengeType: 'blink', earValues });
        } else {
          below = 0;
        }
      } catch {}
    }, 50);
  });
}

export async function runSmileChallenge(
  getLandmarksCallback: () => Promise<Landmark[]>,
  timeoutMs = 10000,
): Promise<LivenessResult> {
  if (IS_MOCK) return mockRunSmileChallenge();
  return new Promise(resolve => {
    let consecutiveSmile = 0;
    const timer = setTimeout(() => {
      clearInterval(interval);
      resolve({ passed: false, spoofScore: 0, challengeType: 'smile' });
    }, timeoutMs);

    const interval = setInterval(async () => {
      try {
        const lm = await getLandmarksCallback();
        const ratio = getSmileRatio(lm);
        if (ratio > 3.5) {
          consecutiveSmile++;
          if (consecutiveSmile >= 3) {
            clearInterval(interval);
            clearTimeout(timer);
            resolve({ passed: true, spoofScore: 0, challengeType: 'smile' });
          }
        } else {
          consecutiveSmile = 0;
        }
      } catch {}
    }, 50);
  });
}
