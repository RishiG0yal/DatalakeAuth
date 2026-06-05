import { useCallback, useRef, useState } from 'react';
import { BoundingBox, AlignedFace, Landmark } from '../models/types';
import { detectFace } from '../services/faceDetection';
import { getLandmarks, alignFace } from '../services/faceAlignment';
import { cropFace } from '../utils/imageProcessing';

interface DetectResult {
  bbox: BoundingBox;
  aligned: AlignedFace;
  landmarks: Landmark[];
}

export function useFaceDetection() {
  const processing = useRef(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const detectAndAlign = useCallback(async (
    frameBuffer: Uint8Array,
    width: number,
    height: number,
  ): Promise<DetectResult | null> => {
    if (processing.current) return null;
    processing.current = true;
    setIsProcessing(true);
    try {
      const bbox = await detectFace(frameBuffer, width, height);
      if (!bbox) return null;

      const { pixels: crop, w, h } = cropFace(
        frameBuffer, bbox.x, bbox.y, bbox.width, bbox.height, width, height,
      );
      const landmarks = await getLandmarks(crop, w, h);
      const aligned = alignFace(crop, w, h, landmarks);
      return { bbox, aligned, landmarks };
    } finally {
      processing.current = false;
      setIsProcessing(false);
    }
  }, []);

  return { detectAndAlign, isProcessing };
}
