import { FaceEmbedding, UserWithEmbeddings, MatchResult } from '../models/types';
import { cosineSimilarity } from '../utils/embeddings';

export function getThreshold(brightness: number, blurScore: number): number {
  if (brightness < 0.30 || blurScore < 150) return 0.55;
  if (brightness > 0.70 && blurScore > 300) return 0.65;
  return 0.60;
}

export function matchUser(
  liveEmbedding: FaceEmbedding,
  users: UserWithEmbeddings[],
  brightness: number,
  blurScore: number,
): MatchResult {
  const threshold = getThreshold(brightness, blurScore);
  let best = { user: null as UserWithEmbeddings | null, score: 0 };

  for (const user of users) {
    const score = Math.max(...user.embeddings.map(e => cosineSimilarity(liveEmbedding, e)));
    if (score > best.score) best = { user, score };
  }

  return best.score >= threshold
    ? { matched: true, user: best.user, confidence: best.score }
    : { matched: false, user: null, confidence: best.score };
}
