import { create } from 'zustand';
import { DeviceTier } from '../models/types';
import { getEnrolledCount, getUnsyncedCount } from '../services/database';
import { getLastSyncTime } from '../services/syncService';

interface AppState {
  enrolledCount: number;
  unsyncedCount: number;
  lastSyncTime: number | null;
  deviceTier: DeviceTier;
  modelsReady: boolean;
  modelLoadError: string | null;
  currentPipelineStage: string | null;
  livenessChallengeType: 'blink' | 'smile' | null;
  livenessTimeRemaining: number;
  refreshCounts: () => Promise<void>;
  setDeviceTier: (tier: DeviceTier) => void;
  setModelsReady: (ready: boolean, error?: string) => void;
  setPipelineStage: (stage: string | null) => void;
  setLivenessChallenge: (type: 'blink' | 'smile' | null, timeRemaining: number) => void;
}

export const useAppStore = create<AppState>((set) => ({
  enrolledCount: 0,
  unsyncedCount: 0,
  lastSyncTime: null,
  deviceTier: 'mid',
  modelsReady: false,
  modelLoadError: null,
  currentPipelineStage: null,
  livenessChallengeType: null,
  livenessTimeRemaining: 10,

  refreshCounts: async () => {
    const [enrolledCount, unsyncedCount, lastSyncTime] = await Promise.all([
      getEnrolledCount(),
      getUnsyncedCount(),
      getLastSyncTime(),
    ]);
    set({ enrolledCount, unsyncedCount, lastSyncTime });
  },

  setDeviceTier: (deviceTier) => set({ deviceTier }),
  setModelsReady: (modelsReady, error) => set({ modelsReady, modelLoadError: error ?? null }),
  setPipelineStage: (currentPipelineStage) => set({ currentPipelineStage }),
  setLivenessChallenge: (livenessChallengeType, livenessTimeRemaining) =>
    set({ livenessChallengeType, livenessTimeRemaining }),
}));
