export interface Landmark {
  x: number;
  y: number;
  z?: number;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}

export interface AlignedFace {
  pixels: Uint8Array;
  width: 112;
  height: 112;
}

export type FaceEmbedding = Float32Array; // 512-dim

export interface User {
  id: string;
  name: string;
  enrolledAt: number;
}

export interface UserWithEmbeddings extends User {
  embeddings: FaceEmbedding[];
}

export interface AttendanceLog {
  id: string;
  userId: string | null;
  timestamp: number;
  latitude: number | null;
  longitude: number | null;
  confidence: number | null;
  livenessScore: number | null;
  spoofScore: number | null;
  challengeType: string | null;
  brightness: number | null;
  blurScore: number | null;
  synced: boolean;
}

export interface FrameQualityResult {
  usable: boolean;
  reason: string;
  brightness: number;
  blurScore: number;
}

export interface LivenessResult {
  passed: boolean;
  spoofScore: number;
  challengeType: string;
  earValues?: number[];
}

export interface MatchResult {
  matched: boolean;
  user: User | null;
  confidence: number;
}

export interface PipelineResult {
  success: boolean;
  user: User | null;
  confidence: number;
  livenessResult: LivenessResult | null;
  processingTimeMs: number;
  frameQuality: FrameQualityResult | null;
}

export type DeviceTier = 'high' | 'mid' | 'low';

export interface EnrollmentFrame {
  embedding: FaceEmbedding;
  angleLabel: string;
}
