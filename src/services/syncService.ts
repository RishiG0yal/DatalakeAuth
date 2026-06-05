import AsyncStorage from '@react-native-async-storage/async-storage';
import BackgroundFetch from 'react-native-background-fetch';
import { getUnsyncedLogs, markSynced, purgeSyncedOlderThan } from './database';
import { AWS_SYNC_ENDPOINT, DEVICE_ID } from '../config/env';

const LAST_SYNC_KEY = 'last_sync_time';

export async function syncToAWS(): Promise<{ synced: number; failed: number }> {
  const logs = await getUnsyncedLogs();
  if (!logs.length) return { synced: 0, failed: 0 };

  try {
    const res = await fetch(AWS_SYNC_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: DEVICE_ID, logs }),
    });
    if (res.ok) {
      const ids = logs.map(l => l.id);
      await markSynced(ids);
      await purgeSyncedOlderThan(7);
      await setLastSyncTime(Date.now());
      return { synced: ids.length, failed: 0 };
    }
    return { synced: 0, failed: logs.length };
  } catch {
    return { synced: 0, failed: logs.length };
  }
}

export function setupBackgroundSync(): void {
  BackgroundFetch.configure(
    {
      minimumFetchInterval: 15,
      stopOnTerminate: false,
      startOnBoot: true,
      enableHeadless: true,
    },
    async (taskId) => {
      await syncToAWS();
      BackgroundFetch.finish(taskId);
    },
    (taskId) => BackgroundFetch.finish(taskId),
  );
}

export async function getLastSyncTime(): Promise<number | null> {
  const val = await AsyncStorage.getItem(LAST_SYNC_KEY);
  return val ? parseInt(val, 10) : null;
}

export async function setLastSyncTime(timestamp: number): Promise<void> {
  await AsyncStorage.setItem(LAST_SYNC_KEY, String(timestamp));
}
