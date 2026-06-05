import { useState, useCallback, useRef } from 'react';
import { Landmark, LivenessResult } from '../models/types';
import { runBlinkChallenge, runSmileChallenge } from '../services/livenessDetection';

type ChallengeState = 'idle' | 'running' | 'passed' | 'failed';

export function useLiveness() {
  const [challengeState, setChallengeState] = useState<ChallengeState>('idle');
  const [timeRemaining, setTimeRemaining] = useState(10);
  const [result, setResult] = useState<LivenessResult | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startChallenge = useCallback(async (
    type: 'blink' | 'smile',
    getLandmarksCallback: () => Promise<Landmark[]>,
  ): Promise<LivenessResult> => {
    setChallengeState('running');
    setTimeRemaining(10);
    setResult(null);

    timerRef.current = setInterval(() => {
      setTimeRemaining(t => {
        if (t <= 1 && timerRef.current) { clearInterval(timerRef.current); }
        return Math.max(0, t - 1);
      });
    }, 1000);

    const fn = type === 'blink' ? runBlinkChallenge : runSmileChallenge;
    const res = await fn(getLandmarksCallback, 10000);

    if (timerRef.current) clearInterval(timerRef.current);
    setChallengeState(res.passed ? 'passed' : 'failed');
    setResult(res);
    return res;
  }, []);

  return { startChallenge, challengeState, timeRemaining, result };
}
