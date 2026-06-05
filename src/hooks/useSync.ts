import { useState, useEffect, useCallback } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { syncToAWS, getLastSyncTime } from '../services/syncService';
import { getUnsyncedCount } from '../services/database';

export function useSync() {
  const [unsyncedCount, setUnsyncedCount] = useState(0);
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const refresh = useCallback(async () => {
    const [count, time] = await Promise.all([getUnsyncedCount(), getLastSyncTime()]);
    setUnsyncedCount(count);
    setLastSyncTime(time);
  }, []);

  const syncNow = useCallback(async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    await syncToAWS();
    await refresh();
    setIsSyncing(false);
  }, [isSyncing, refresh]);

  useEffect(() => {
    refresh();
    const unsub = NetInfo.addEventListener(state => {
      if (state.isConnected && !isSyncing) syncNow();
    });
    return unsub;
  }, []);

  return { unsyncedCount, lastSyncTime, syncNow, isSyncing };
}
