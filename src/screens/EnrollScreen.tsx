import React, { useState, useRef, useCallback, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import { useNavigation } from '@react-navigation/native';
import { useFaceDetection } from '../hooks/useFaceDetection';
import { useFrameQuality } from '../hooks/useFrameQuality';
import { useAppStore } from '../store/appStore';
import { getRobustEmbedding } from '../services/faceRecognition';
import { enrollUser } from '../services/database';
import { EnrollmentFrame } from '../models/types';
import { DEV_MOCK } from '../config/env';

const ANGLE_PROMPTS = [
  'Look straight at the camera',
  'Slowly turn slightly left',
  'Slowly turn slightly right',
  'Tilt chin slightly down',
  'Look straight again',
];
const ANGLE_LABELS = ['straight', 'left', 'right', 'chin_down', 'straight_2'];

export default function EnrollScreen() {
  const nav = useNavigation<any>();
  const device = useCameraDevice('front');
  const { detectAndAlign } = useFaceDetection();
  const checkQuality = useFrameQuality();
  const { deviceTier, refreshCounts } = useAppStore();

  const [name, setName] = useState('');
  const [frames, setFrames] = useState<EnrollmentFrame[]>([]);
  const [qualityMsg, setQualityMsg] = useState('');
  const [capturing, setCapturing] = useState(false);
  const lastCapture = useRef(0);
  const framesRef = useRef<EnrollmentFrame[]>([]);

  const currentIdx = frames.length;

  const captureFrame = useCallback(async (buffer: Uint8Array, width: number, height: number) => {
    if (framesRef.current.length >= 5) return;
    if (Date.now() - lastCapture.current < 500) return;

    const result = await detectAndAlign(buffer, width, height);
    if (!result) { setQualityMsg('No face detected'); return; }

    const quality = checkQuality(buffer, result.bbox, width, height);
    setQualityMsg(quality.reason);
    if (!quality.usable || result.bbox.confidence < 0.92) return;

    lastCapture.current = Date.now();
    const embedding = await getRobustEmbedding(result.aligned, deviceTier);
    const newFrame: EnrollmentFrame = { embedding, angleLabel: ANGLE_LABELS[framesRef.current.length] };
    framesRef.current = [...framesRef.current, newFrame];
    setFrames([...framesRef.current]);
  }, [detectAndAlign, checkQuality, deviceTier]);

  // In mock mode, auto-capture frames using a dummy buffer
  useEffect(() => {
    if (!DEV_MOCK) return;
    const interval = setInterval(() => {
      if (framesRef.current.length >= 5) { clearInterval(interval); return; }
      const dummyBuf = new Uint8Array(640 * 480 * 3).fill(128);
      captureFrame(dummyBuf, 640, 480);
    }, 600);
    return () => clearInterval(interval);
  }, [captureFrame]);

  const handleConfirm = async () => {
    if (!name.trim()) { Alert.alert('Enter a name'); return; }
    setCapturing(true);
    await enrollUser(name.trim(), framesRef.current);
    await refreshCounts();
    setCapturing(false);
    nav.navigate('Home');
  };

  if (!DEV_MOCK && !device) {
    return <View style={s.container}><Text style={s.text}>No camera</Text></View>;
  }

  return (
    <View style={s.container}>
      <TextInput
        style={s.input}
        placeholder="Full name"
        placeholderTextColor="#666"
        value={name}
        onChangeText={setName}
      />

      <View style={s.cameraWrap}>
        {!DEV_MOCK && device && (
          <Camera style={StyleSheet.absoluteFill} device={device} isActive pixelFormat="rgb" onError={() => {}} />
        )}
        {DEV_MOCK && (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1A1A2E', alignItems: 'center', justifyContent: 'center' }]}>
            <Text style={{ color: '#4FC3F7', fontSize: 13 }}>MOCK MODE — auto capturing</Text>
          </View>
        )}
        <View style={s.circle} />
      </View>

      <View style={s.dotsRow}>
        {ANGLE_LABELS.map((_, i) => (
          <View key={i} style={[s.dot, i < currentIdx && s.dotFilled]} />
        ))}
      </View>

      <Text style={s.prompt}>{currentIdx < 5 ? ANGLE_PROMPTS[currentIdx] : '✓ All frames captured'}</Text>
      {!!qualityMsg && <Text style={s.quality}>{qualityMsg}</Text>}

      {currentIdx >= 5 && (
        <TouchableOpacity style={s.btn} onPress={handleConfirm} disabled={capturing}>
          <Text style={s.btnText}>{capturing ? 'Saving...' : 'CONFIRM ENROLLMENT'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D', padding: 16 },
  input: { backgroundColor: '#1A1A1A', color: '#FFF', borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 16 },
  cameraWrap: { height: 320, borderRadius: 16, overflow: 'hidden', marginBottom: 16 },
  circle: { position: 'absolute', top: '10%', left: '15%', right: '15%', bottom: '10%', borderRadius: 200, borderWidth: 2, borderColor: '#4FC3F7', opacity: 0.7 },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginBottom: 12 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#4FC3F7' },
  dotFilled: { backgroundColor: '#4FC3F7' },
  prompt: { color: '#FFF', fontSize: 15, textAlign: 'center', marginBottom: 6 },
  quality: { color: '#FFC107', fontSize: 13, textAlign: 'center', marginBottom: 8 },
  btn: { backgroundColor: '#1565C0', height: 64, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  btnText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  text: { color: '#FFF' },
});
