import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppStore } from '../store/appStore';
import { setupBackgroundSync } from '../services/syncService';
import { useSync } from '../hooks/useSync';

export default function HomeScreen() {
  const nav = useNavigation<any>();
  const { enrolledCount, unsyncedCount, lastSyncTime, modelsReady, modelLoadError, refreshCounts } = useAppStore();
  const { isSyncing } = useSync();

  useEffect(() => {
    refreshCounts();
    setupBackgroundSync();
  }, []);

  const lastSyncLabel = lastSyncTime
    ? `${Math.round((Date.now() - lastSyncTime) / 60000)} min ago`
    : 'Never';

  return (
    <View style={s.container}>
      <Text style={s.title}>DatalakeAuth</Text>
      <Text style={s.subtitle}>Datalake 3.0</Text>

      {!modelsReady && (
        <View style={s.loadingCard}>
          <ActivityIndicator color="#4FC3F7" />
          <Text style={s.loadingText}>
            {modelLoadError ? `Error: ${modelLoadError}` : 'Loading models...'}
          </Text>
        </View>
      )}

      <View style={s.statusCard}>
        <View style={s.statusRow}>
          <View style={[s.dot, isSyncing ? s.yellow : unsyncedCount > 0 ? s.red : s.green]} />
          <Text style={s.statusText}>{isSyncing ? 'Syncing...' : unsyncedCount > 0 ? 'Pending sync' : 'Synced'}</Text>
        </View>
        <Text style={s.statusText}>{enrolledCount} users enrolled</Text>
        <Text style={s.statusText}>{unsyncedCount} records pending sync</Text>
        <Text style={s.statusText}>Last synced: {lastSyncLabel}</Text>
      </View>

      <TouchableOpacity style={[s.btn, s.btnBlue]} onPress={() => nav.navigate('Enroll')} disabled={!modelsReady}>
        <Text style={s.btnText}>ENROLL NEW USER</Text>
      </TouchableOpacity>

      <TouchableOpacity style={[s.btn, s.btnGreen]} onPress={() => nav.navigate('Recognition')} disabled={!modelsReady}>
        <Text style={s.btnText}>AUTHENTICATE</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => nav.navigate('SyncStatus')}>
        <Text style={s.link}>View Sync Status</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D', alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#888', marginBottom: 24 },
  loadingCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 8, padding: 12, marginBottom: 16, gap: 8 },
  loadingText: { color: '#4FC3F7', fontSize: 14 },
  statusCard: { backgroundColor: '#1A1A1A', borderRadius: 12, padding: 16, width: '100%', marginBottom: 32, gap: 6 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  green: { backgroundColor: '#4CAF50' },
  yellow: { backgroundColor: '#FFC107' },
  red: { backgroundColor: '#F44336' },
  statusText: { color: '#CCC', fontSize: 14 },
  btn: { width: '100%', height: 64, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  btnBlue: { backgroundColor: '#1565C0' },
  btnGreen: { backgroundColor: '#2E7D32' },
  btnText: { color: '#FFF', fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },
  link: { color: '#4FC3F7', fontSize: 14, marginTop: 8 },
});
