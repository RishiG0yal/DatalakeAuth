import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { PipelineResult } from '../models/types';
import { logAttendance } from '../services/database';
import { getThreshold } from '../services/matchingService';

export default function ResultScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const result: PipelineResult = route.params.result;
  const { success, user, confidence, livenessResult, processingTimeMs, frameQuality } = result;

  const scale = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Log attempt
    logAttendance({
      userId: user?.id ?? null,
      timestamp: Date.now(),
      latitude: null,
      longitude: null,
      confidence: confidence ?? null,
      livenessScore: livenessResult?.passed ? 1 : 0,
      spoofScore: livenessResult?.spoofScore ?? null,
      challengeType: livenessResult?.challengeType ?? null,
      brightness: frameQuality?.brightness ?? null,
      blurScore: frameQuality?.blurScore ?? null,
      synced: false,
    });

    if (success) {
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }).start();
    } else {
      Animated.sequence([
        Animated.timing(shake, { toValue: 10, duration: 60, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -10, duration: 60, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 10, duration: 60, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0, duration: 60, useNativeDriver: true }),
      ]).start();
    }
  }, []);

  const threshold = frameQuality
    ? getThreshold(frameQuality.brightness, frameQuality.blurScore)
    : 0.60;

  return (
    <View style={s.container}>
      {success ? (
        <>
          <Animated.Text style={[s.icon, { transform: [{ scale }] }]}>✓</Animated.Text>
          <Text style={s.name}>{user?.name}</Text>
          <Text style={s.detail}>Confidence: {(confidence * 100).toFixed(1)}%</Text>
          <Text style={s.detail}>Liveness: Passed</Text>
          <Text style={s.timing}>{processingTimeMs}ms</Text>
          <TouchableOpacity style={[s.btn, s.green]} onPress={() => nav.replace('Recognition')}>
            <Text style={s.btnText}>AUTHENTICATE AGAIN</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <Animated.Text style={[s.icon, s.red, { transform: [{ translateX: shake }] }]}>✗</Animated.Text>
          <Text style={s.name}>Unknown Person</Text>
          <Text style={s.detail}>
            Best match score: {(confidence * 100).toFixed(1)}% (threshold: {(threshold * 100).toFixed(1)}%)
          </Text>
          <Text style={s.timing}>{processingTimeMs}ms</Text>
          <TouchableOpacity style={[s.btn, s.blue]} onPress={() => nav.replace('Recognition')}>
            <Text style={s.btnText}>TRY AGAIN</Text>
          </TouchableOpacity>
        </>
      )}
      <TouchableOpacity onPress={() => nav.navigate('Home')}>
        <Text style={s.link}>Home</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D', alignItems: 'center', justifyContent: 'center', padding: 32 },
  icon: { fontSize: 80, color: '#4CAF50', marginBottom: 16 },
  red: { color: '#F44336' },
  name: { fontSize: 28, fontWeight: 'bold', color: '#FFF', marginBottom: 8 },
  detail: { color: '#CCC', fontSize: 16, marginBottom: 4 },
  timing: { color: '#555', fontSize: 12, marginTop: 8, marginBottom: 24 },
  btn: { width: '100%', height: 64, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  green: { backgroundColor: '#2E7D32' },
  blue: { backgroundColor: '#1565C0' },
  btnText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  link: { color: '#4FC3F7', fontSize: 14, marginTop: 8 },
});
