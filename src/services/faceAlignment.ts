import { Landmark, AlignedFace } from '../models/types';
import { getModels } from './modelLoader';
import { resizeTo, rotateImage, normalizeForEmbedding } from '../utils/imageProcessing';
import { avgPoint, midpoint } from '../utils/geometry';
import { mockGetLandmarks, mockAlignFace } from './mockService';
import { DEV_MOCK } from '../config/env';

const IS_MOCK = DEV_MOCK;
const MESH_INPUT_SIZE = 192;

export async function getLandmarks(
  faceCrop: Uint8Array,
  cropWidth: number,
  cropHeight: number,
): Promise<Landmark[]> {
  if (IS_MOCK) return mockGetLandmarks(cropWidth, cropHeight);
  const resized = resizeTo(faceCrop, cropWidth, cropHeight, MESH_INPUT_SIZE, MESH_INPUT_SIZE);
  const input = normalizeForEmbedding(resized); // reuse [-1,1] norm

  const { facemesh } = getModels();
  const [landmarksOut] = await facemesh.run([input]) as [Float32Array];

  // 468 landmarks, each with x,y,z
  const landmarks: Landmark[] = [];
  for (let i = 0; i < 468; i++) {
    landmarks.push({
      x: (landmarksOut[i * 3] / MESH_INPUT_SIZE) * cropWidth,
      y: (landmarksOut[i * 3 + 1] / MESH_INPUT_SIZE) * cropHeight,
      z: landmarksOut[i * 3 + 2],
    });
  }
  return landmarks;
}

export function alignFace(
  faceCrop: Uint8Array,
  cropW: number,
  cropH: number,
  landmarks: Landmark[],
): AlignedFace {
  if (IS_MOCK) return mockAlignFace();
  const leftEye = avgPoint([landmarks[33], landmarks[133]]);
  const rightEye = avgPoint([landmarks[362], landmarks[263]]);
  const angle = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * (180 / Math.PI);
  const eyeCenter = midpoint(leftEye, rightEye);

  const rotated = rotateImage(faceCrop, cropW, cropH, -angle, eyeCenter.x, eyeCenter.y);
  const resized = resizeTo(rotated, cropW, cropH, 112, 112);

  return { pixels: resized, width: 112, height: 112 };
}
