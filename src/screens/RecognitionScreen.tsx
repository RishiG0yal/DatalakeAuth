import React, { useState, useRef, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import { useNavigation } from '@react-navigation/native';
import { useFaceDetection } from '../hooks/useFaceDetection';
import { useFrameQuality } from '../hooks/useFrameQuality';
import { useLiveness } from '../hooks/useLiveness';
import { useAppStore } from '../store/appStore';
import { checkPassiveLiveness } from '../services/livenessDetection';
import { getRobustEmbedding } from '../services/faceRecognition';
import { matchUser } from '../services/matchingService';
import { getUsersWithEmbeddings } from '../services/database';
import { getLandmarks } from '../services/faceAlignment';
import { PipelineResult, BoundingBox } from '../models/types';
import { DEV_MOCK } from '../config/env';

type Stage = 'detecting' | 'passive' | 'challenge' | 'recognizing' | 'done';

export default function RecognitionScreen() {
  const nav = useNavigation<any>();
  const device = useCameraDevice('front');
  const { detectAndAlign, isProcessing } = useFaceDetection();
  const checkQuality = useFrameQuality();
  const { startChallenge, challengeState, timeRemaining } = useLiveness();
  const { deviceTier } = useAppStore();

  const [stage, setStage] = useState<Stage>('detecting');
  const [qualityMsg, setQualityMsg] = useState('Position your face in the frame');
  const [bbox, setBbox] = useState<BoundingBox | null>(null);
  const [challengeType] = useState<'blink' | 'smile'>(() => Math.random() > 0.5 ? 'blink' : 'smile');
  const pipelineRunning = useRef(false);
  const latestFrameRef = useRef<{ buffer: Uint8Array; w: number; h: number } | null>(null);
  const startTs = useRef(Date.now());

  // Frame loop
  const onFrame = useCallback(async (buffer: Uint8Array, width: number, height: number) => {
    latestFrameRef.current = { buffer, w: width, h: height };
    if (stage !== 'detecting' || isProcessing || pipelineRunning.current) return;

    const result = await detectAndAlign(buffer, width, height);
    if (!result) { setQualityMsg('Position your face in the frame'); return; }

    const quality = checkQuality(buffer, result.bbox, width, height);
    setBbox(result.bbox);
    if (!quality.usable) { setQualityMsg(quality.reason); return; }
    setQualityMsg('');

    if (pipelineRunning.current) return;
    pipelineRunning.current = true;
    startTs.current = Date.now();

    try {
      // Stage: passive liveness
      setStage('passive');
      const passive = await checkPassiveLiveness(result.aligned);
      if (!passive.passed) {
        const pr: PipelineResult = {
          success: false, user: null, confidence: 0,
          livenessResult: { passed: false, spoofScore: passive.spoofScore, challengeType: 'passive' },
          processingTimeMs: Date.now() - startTs.current,
          frameQuality: quality,
        };
        nav.replace('Result', { result: pr });
        return;
      }

      // Stage: active challenge
      setStage('challenge');
      const getLm = async () => {
        const f = latestFrameRef.current;
        if (!f) throw new Error('no frame');
        const r = await detectAndAlign(f.buffer, f.w, f.h);
        if (!r) throw new Error('no face');
        return r.landmarks;
      };
      const liveness = await startChallenge(challengeType, getLm);
      liveness.spoofScore = passive.spoofScore;

      if (!liveness.passed) {
        const pr: PipelineResult = {
          success: false, user: null, confidence: 0,
          livenessResult: liveness,
          processingTimeMs: Date.now() - startTs.current,
          frameQuality: quality,
        };
        nav.replace('Result', { result: pr });
        return;
      }

      // Stage: recognition
      setStage('recognizing');
      const embedding = await getRobustEmbedding(result.aligned, deviceTier);
      const users = await getUsersWithEmbeddings();
      const match = matchUser(embedding, users, quality.brightness, quality.blurScore);

      const pr: PipelineResult = {
        success: match.matched,
        user: match.user,
        confidence: match.confidence,
        livenessResult: liveness,
        processingTimeMs: Date.now() - startTs.current,
        frameQuality: quality,
      };
      setStage('done');
      nav.replace('Result', { result: pr });
    } catch {
      pipelineRunning.current = false;
      setStage('detecting');
    }
  }, [stage, isProcessing, detectAndAlign, checkQuality, startChallenge, challengeType, deviceTier, nav]);

  // In mock mode, auto-trigger the pipeline with a dummy frame
  useEffect(() => {
    if (!DEV_MOCK) return;
    const dummyBuf = new Uint8Array(640 * 480 * 3).fill(128);
    onFrame(dummyBuf, 640, 480);
  }, []);

  if (!DEV_MOCK && !device) return <View style={s.container}><Text style={s.text}>No camera</Text></View>;

  return (
    <View style={s.container}>
      <View style={s.cameraWrap}>
        {!DEV_MOCK && device && (
          <Camera style={StyleSheet.absoluteFill} device={device} isActive pixelFormat="rgb" onError={() => {}} />
        )}
        {DEV_MOCK && (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1A1A2E', alignItems: 'center', justifyContent: 'center' }]}>
            <Text style={{ color: '#4FC3F7', fontSize: 13 }}>MOCK MODE</Text>
          </View>
        )}
        {bbox && (
          <View style={[s.bboxOverlay, { left: bbox.x, top: bbox.y, width: bbox.width, height: bbox.height }]} />
        )}
      </View>

      <View style={s.infoBox}>
        {stage === 'detecting' && <Text style={s.stageText}>{qualityMsg || 'Position your face in the frame'}</Text>}
        {stage === 'passive' && (
          <View style={s.row}><ActivityIndicator color="#4FC3F7" /><Text style={s.stageText}> Checking liveness...</Text></View>
        )}
        {stage === 'challenge' && (
          <>
            <Text style={s.challengeIcon}>{challengeType === 'blink' ? '👁' : '😊'}</Text>
            <Text style={s.stageText}>{challengeType === 'blink' ? 'Please blink naturally' : 'Please smile'}</Text>
            <Text style={s.timer}>{timeRemaining}s</Text>
            {challengeState === 'failed' && (
              <TouchableOpacity onPress={() => { pipelineRunning.current = false; setStage('detecting'); }}>
                <Text style={s.retry}>Liveness check failed — Retry</Text>
              </TouchableOpacity>
            )}
          </>
        )}
        {stage === 'recognizing' && (
          <View style={s.row}><ActivityIndicator color="#4FC3F7" /><Text style={s.stageText}> Recognizing...</Text></View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D' },
  cameraWrap: { flex: 1 },
  bboxOverlay: { position: 'absolute', borderWidth: 2, borderColor: '#4FC3F7', borderRadius: 4 },
  infoBox: { padding: 24, alignItems: 'center', minHeight: 100 },
  row: { flexDirection: 'row', alignItems: 'center' },
  stageText: { color: '#FFF', fontSize: 16, textAlign: 'center' },
  challengeIcon: { fontSize: 48, marginBottom: 8 },
  timer: { color: '#FFC107', fontSize: 28, fontWeight: 'bold', marginTop: 4 },
  retry: { color: '#F44336', fontSize: 14, marginTop: 8 },
  text: { color: '#FFF' },
});
