import { Platform } from 'react-native';
import RNFS from 'react-native-fs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadTensorflowModel, TensorflowModel } from 'react-native-fast-tflite';
import { DeviceTier } from '../models/types';
import { mockLoadModels } from './mockService';
import { DEV_MOCK } from '../config/env';

const IS_MOCK = DEV_MOCK;

export const getModelPath = (filename: string): string =>
  Platform.OS === 'android'
    ? `models/${filename}`
    : `${RNFS.MainBundlePath}/models/${filename}`;

export type LoadState = 'loading' | 'ready' | 'error';

interface Models {
  blazeface: TensorflowModel;
  facemesh: TensorflowModel;
  adaface: TensorflowModel;
  silentFace: TensorflowModel;
}

let models: Models | null = null;
let loadState: LoadState = 'loading';
let deviceTier: DeviceTier = 'mid';

const MODEL_FILES = {
  blazeface: 'blazeface.tflite',
  facemesh: 'facemesh_lite.tflite',
  adaface: 'mobilefacenet_adaface.tflite',
  silentFace: 'silent_face.tflite',
} as const;

async function benchmarkDevice(adaface: TensorflowModel): Promise<DeviceTier> {
  const cached = await AsyncStorage.getItem('device_tier');
  if (cached) return cached as DeviceTier;
  const dummy = new Float32Array(112 * 112 * 3);
  const times: number[] = [];
  for (let i = 0; i < 10; i++) {
    const t = Date.now();
    await adaface.run([dummy]);
    times.push(Date.now() - t);
  }
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const tier: DeviceTier = avg > 350 ? 'low' : avg < 150 ? 'high' : 'mid';
  await AsyncStorage.setItem('device_tier', tier);
  return tier;
}

export async function loadModels(): Promise<{ state: LoadState; deviceTier: DeviceTier; error?: string }> {
  if (IS_MOCK) {
    const res = await mockLoadModels();
    loadState = 'ready';
    deviceTier = res.deviceTier;
    return res;
  }
  loadState = 'loading';
  const MAX_RETRIES = 2;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const [blazeface, facemesh, adaface, silentFace] = await Promise.all([
        loadTensorflowModel({ url: getModelPath(MODEL_FILES.blazeface) }),
        loadTensorflowModel({ url: getModelPath(MODEL_FILES.facemesh) }),
        loadTensorflowModel({ url: getModelPath(MODEL_FILES.adaface) }),
        loadTensorflowModel({ url: getModelPath(MODEL_FILES.silentFace) }),
      ]);
      models = { blazeface, facemesh, adaface, silentFace };
      deviceTier = await benchmarkDevice(adaface);
      loadState = 'ready';
      return { state: 'ready', deviceTier };
    } catch (e: any) {
      if (attempt === MAX_RETRIES) {
        loadState = 'error';
        return { state: 'error', deviceTier: 'mid', error: e?.message ?? 'Model load failed' };
      }
    }
  }
  return { state: 'error', deviceTier: 'mid', error: 'Model load failed' };
}

export function getModels(): Models {
  if (!models) throw new Error('Models not loaded');
  return models;
}

export function getLoadState(): LoadState { return loadState; }
export function getDeviceTier(): DeviceTier { return deviceTier; }
