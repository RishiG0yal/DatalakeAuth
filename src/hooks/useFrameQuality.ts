import { useCallback } from 'react';
import { BoundingBox, FrameQualityResult } from '../models/types';
import { getAvgBrightness, getLaplacianVariance, cropFace } from '../utils/imageProcessing';

export function useFrameQuality() {
  return useCallback((
    frameBuffer: Uint8Array,
    bbox: BoundingBox,
    frameWidth: number,
    frameHeight: number,
  ): FrameQualityResult => {
    const brightness = getAvgBrightness(frameBuffer);
    if (brightness < 0.20) return { usable: false, reason: 'Move to better light', brightness, blurScore: 0 };
    if (brightness > 0.95) return { usable: false, reason: 'Too much light', brightness, blurScore: 0 };

    const faceCoverage = (bbox.width * bbox.height) / (frameWidth * frameHeight);
    if (faceCoverage < 0.08) return { usable: false, reason: 'Move closer', brightness, blurScore: 0 };
    if (faceCoverage > 0.60) return { usable: false, reason: 'Move back', brightness, blurScore: 0 };

    const { pixels: crop, w, h } = cropFace(
      frameBuffer, bbox.x, bbox.y, bbox.width, bbox.height, frameWidth, frameHeight, 0,
    );
    const blurScore = getLaplacianVariance(crop, w, h);
    if (blurScore < 100) return { usable: false, reason: 'Hold still', brightness, blurScore };

    return { usable: true, reason: '', brightness, blurScore };
  }, []);
}
