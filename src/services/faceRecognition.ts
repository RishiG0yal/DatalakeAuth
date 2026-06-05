import { AlignedFace, FaceEmbedding, DeviceTier } from '../models/types';
import { getModels } from './modelLoader';
import { normalizeForEmbedding, flipHorizontal } from '../utils/imageProcessing';
import { l2Normalize, averageEmbeddings } from '../utils/embeddings';
import { mockExtractEmbedding } from './mockService';
import { DEV_MOCK } from '../config/env';

const IS_MOCK = DEV_MOCK;

export async function extractEmbedding(aligned: AlignedFace): Promise<FaceEmbedding> {
  if (IS_MOCK) return mockExtractEmbedding();
  const input = normalizeForEmbedding(aligned.pixels);
  const { adaface } = getModels();
  const [out] = await adaface.run([input]) as [Float32Array];
  return l2Normalize(out);
}

export async function getRobustEmbedding(
  aligned: AlignedFace,
  deviceTier: DeviceTier,
): Promise<FaceEmbedding> {
  if (deviceTier === 'low') return extractEmbedding(aligned);

  const flipped: AlignedFace = {
    pixels: flipHorizontal(aligned.pixels, 112, 112),
    width: 112,
    height: 112,
  };
  const [e1, e2] = await Promise.all([extractEmbedding(aligned), extractEmbedding(flipped)]);
  return l2Normalize(averageEmbeddings([e1, e2]));
}
