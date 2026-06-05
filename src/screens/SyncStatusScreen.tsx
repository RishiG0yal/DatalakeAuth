import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, ActivityIndicator,
  StyleSheet, SafeAreaView,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useSync } from '../hooks/useSync';
import { getUnsyncedLogs } from '../services/database';
import { AttendanceLog } from '../models/types';

export default function SyncStatusScreen() {
  const { unsyncedCount, lastSyncTime, syncNow, isSyncing } = useSync();
  const [connected, setConnected] = useState(false);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);

  useEffect(() => {
    const unsub = NetInfo.addEventListener(s => setConnected(!!s.isConnected));
    loadLogs();
    return unsub;
  }, []);

  async function loadLogs() {
    const all = await getUnsyncedLogs();
    setLogs(all.slice(0, 20));
  }

  const fmtTime = (ts: number) => new Date(ts).toLocaleString();

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <View style={[s.dot, { backgroundColor: connected ? '#4CAF50' : '#F44336' }]} />
        <Text style={s.headerTxt}>{connected ? 'Online' : 'Offline'}</Text>
      </View>

      <Text style={s.info}>{unsyncedCount} records pending sync</Text>
      <Text style={s.info}>
        Last sync: {lastSyncTime ? fmtTime(lastSyncTime) : 'Never'}
      </Text>

      <TouchableOpacity
        style={[s.btn, (!connected || isSyncing) && s.btnDisabled]}
        onPress={syncNow}
        disabled={!connected || isSyncing}
      >
        {isSyncing
          ? <ActivityIndicator color="#fff" />
          : <Text style={s.btnTxt}>SYNC NOW</Text>}
      </TouchableOpacity>

      <FlatList
        data={logs}
        keyExtractor={i => i.id}
        style={s.list}
        renderItem={({ item }) => (
          <View style={s.row}>
            <Text style={s.rowTxt}>{fmtTime(item.timestamp)}</Text>
            <Text style={s.rowTxt}>{item.userId ?? 'Unknown'}</Text>
            <Text style={s.rowTxt}>
              {item.confidence != null ? `${(item.confidence * 100).toFixed(1)}%` : '—'}
            </Text>
            <Text style={[s.badge, item.synced ? s.synced : s.unsynced]}>
              {item.synced ? 'Synced' : 'Pending'}
            </Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0D1117', padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  dot: { width: 12, height: 12, borderRadius: 6, marginRight: 8 },
  headerTxt: { color: '#fff', fontSize: 18, fontWeight: '700' },
  info: { color: '#aaa', fontSize: 14, marginBottom: 6 },
  btn: { backgroundColor: '#1565C0', padding: 16, borderRadius: 10, alignItems: 'center', marginVertical: 16 },
  btnDisabled: { backgroundColor: '#333' },
  btnTxt: { color: '#fff', fontWeight: '700', fontSize: 16 },
  list: { flex: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#222' },
  rowTxt: { color: '#ccc', fontSize: 12, flex: 1 },
  badge: { fontSize: 11, fontWeight: '700', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  synced: { color: '#4CAF50' },
  unsynced: { color: '#FF9800' },
});
