import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { loadModels } from './src/services/modelLoader';
import { initDatabase } from './src/services/database';
import { useAppStore } from './src/store/appStore';
import { PipelineResult } from './src/models/types';
import HomeScreen from './src/screens/HomeScreen';
import EnrollScreen from './src/screens/EnrollScreen';
import RecognitionScreen from './src/screens/RecognitionScreen';
import ResultScreen from './src/screens/ResultScreen';
import SyncStatusScreen from './src/screens/SyncStatusScreen';

export type RootStackParamList = {
  Home: undefined;
  Enroll: undefined;
  Recognition: undefined;
  Result: { result: PipelineResult };
  SyncStatus: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  const { modelsReady, modelLoadError, setModelsReady, setDeviceTier } = useAppStore();
  const [initializing, setInitializing] = useState(true);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setInitializing(true);
    (async () => {
      await initDatabase();
      const { state, deviceTier, error } = await loadModels();
      setDeviceTier(deviceTier);
      setModelsReady(state === 'ready', error);
      setInitializing(false);
    })();
  }, [retryCount]);

  if (initializing) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color="#1565C0" />
        <Text style={s.loadTxt}>Loading models…</Text>
      </View>
    );
  }

  if (modelLoadError) {
    return (
      <View style={s.center}>
        <Text style={s.errTxt}>Failed to load models</Text>
        <Text style={s.errSub}>{modelLoadError}</Text>
        <TouchableOpacity style={s.retryBtn} onPress={() => setRetryCount(c => c + 1)}>
          <Text style={s.retryTxt}>RETRY</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{ headerStyle: { backgroundColor: '#0D1117' }, headerTintColor: '#fff', contentStyle: { backgroundColor: '#0D1117' } }}
      >
        <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'DatalakeAuth' }} />
        <Stack.Screen name="Enroll" component={EnrollScreen} options={{ title: 'Enroll User' }} />
        <Stack.Screen name="Recognition" component={RecognitionScreen} options={{ title: 'Authenticate' }} />
        <Stack.Screen name="Result" component={ResultScreen} options={{ title: 'Result' }} />
        <Stack.Screen name="SyncStatus" component={SyncStatusScreen} options={{ title: 'Sync Status' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, backgroundColor: '#0D1117', justifyContent: 'center', alignItems: 'center' },
  loadTxt: { color: '#aaa', marginTop: 16, fontSize: 16 },
  errTxt: { color: '#F44336', fontSize: 20, fontWeight: '700' },
  errSub: { color: '#aaa', marginTop: 8, fontSize: 13, textAlign: 'center', paddingHorizontal: 32 },
  retryBtn: { marginTop: 24, backgroundColor: '#1565C0', paddingHorizontal: 32, paddingVertical: 14, borderRadius: 10 },
  retryTxt: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
