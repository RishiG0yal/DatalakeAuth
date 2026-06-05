import { FaceEmbedding } from '../models/types';

export function cosineSimilarity(a: FaceEmbedding, b: FaceEmbedding): number {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function l2Normalize(e: FaceEmbedding): FaceEmbedding {
  let norm = 0;
  for (let i = 0; i < e.length; i++) norm += e[i] * e[i];
  norm = Math.sqrt(norm);
  return e.map(v => v / norm) as unknown as Float32Array;
}

export function averageEmbeddings(embeddings: FaceEmbedding[]): FaceEmbedding {
  const out = new Float32Array(embeddings[0].length);
  for (const e of embeddings) for (let i = 0; i < e.length; i++) out[i] += e[i];
  for (let i = 0; i < out.length; i++) out[i] /= embeddings.length;
  return out;
}

export function serializeEmbedding(e: FaceEmbedding): string {
  return Buffer.from(e.buffer).toString('base64');
}

export function deserializeEmbedding(s: string): FaceEmbedding {
  const buf = Buffer.from(s, 'base64');
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
}
