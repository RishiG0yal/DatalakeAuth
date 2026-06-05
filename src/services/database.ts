import { open, QuickSQLiteConnection } from 'react-native-quick-sqlite';
import 'react-native-get-random-values';
import { v4 as uuid } from 'uuid';
import { User, UserWithEmbeddings, AttendanceLog, EnrollmentFrame } from '../models/types';
import { serializeEmbedding, deserializeEmbedding } from '../utils/embeddings';

let db: QuickSQLiteConnection;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  enrolled_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS user_embeddings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  embedding BLOB NOT NULL,
  angle_label TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attendance_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  timestamp INTEGER NOT NULL,
  latitude REAL,
  longitude REAL,
  confidence REAL,
  liveness_score REAL,
  spoof_score REAL,
  challenge_type TEXT,
  frame_brightness REAL,
  frame_blur_score REAL,
  synced INTEGER DEFAULT 0
);`;

export async function initDatabase(): Promise<void> {
  db = open({ name: 'datalake.db' });
  for (const stmt of SCHEMA.split(';').map(s => s.trim()).filter(Boolean)) {
    db.execute(stmt);
  }
}

export async function enrollUser(name: string, frames: EnrollmentFrame[]): Promise<User> {
  const user: User = { id: uuid(), name, enrolledAt: Date.now() };
  db.execute('INSERT INTO users (id, name, enrolled_at) VALUES (?, ?, ?)', [user.id, user.name, user.enrolledAt]);
  for (const f of frames) {
    db.execute('INSERT INTO user_embeddings (id, user_id, embedding, angle_label) VALUES (?, ?, ?, ?)', [
      uuid(), user.id, serializeEmbedding(f.embedding), f.angleLabel,
    ]);
  }
  return user;
}

export async function getUsersWithEmbeddings(): Promise<UserWithEmbeddings[]> {
  const { rows: userRows } = db.execute('SELECT * FROM users');
  const users: UserWithEmbeddings[] = [];
  for (let i = 0; i < (userRows?.length ?? 0); i++) {
    const u = userRows!.item(i);
    const { rows: embRows } = db.execute('SELECT embedding FROM user_embeddings WHERE user_id = ?', [u.id]);
    const embeddings = [];
    for (let j = 0; j < (embRows?.length ?? 0); j++) {
      embeddings.push(deserializeEmbedding(embRows!.item(j).embedding));
    }
    users.push({ id: u.id, name: u.name, enrolledAt: u.enrolled_at, embeddings });
  }
  return users;
}

export async function getUserById(id: string): Promise<UserWithEmbeddings | null> {
  const { rows } = db.execute('SELECT * FROM users WHERE id = ?', [id]);
  if (!rows?.length) return null;
  const u = rows.item(0);
  const { rows: embRows } = db.execute('SELECT embedding FROM user_embeddings WHERE user_id = ?', [id]);
  const embeddings = [];
  for (let j = 0; j < (embRows?.length ?? 0); j++) {
    embeddings.push(deserializeEmbedding(embRows!.item(j).embedding));
  }
  return { id: u.id, name: u.name, enrolledAt: u.enrolled_at, embeddings };
}

export async function deleteUser(id: string): Promise<void> {
  db.execute('DELETE FROM user_embeddings WHERE user_id = ?', [id]);
  db.execute('DELETE FROM users WHERE id = ?', [id]);
}

export async function logAttendance(log: Omit<AttendanceLog, 'id'>): Promise<void> {
  db.execute(
    `INSERT INTO attendance_logs
     (id,user_id,timestamp,latitude,longitude,confidence,liveness_score,spoof_score,challenge_type,frame_brightness,frame_blur_score,synced)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [uuid(), log.userId, log.timestamp, log.latitude, log.longitude, log.confidence,
     log.livenessScore, log.spoofScore, log.challengeType, log.brightness, log.blurScore, log.synced ? 1 : 0],
  );
}

export async function getUnsyncedLogs(): Promise<AttendanceLog[]> {
  const { rows } = db.execute('SELECT * FROM attendance_logs WHERE synced = 0');
  const result: AttendanceLog[] = [];
  for (let i = 0; i < (rows?.length ?? 0); i++) {
    const r = rows!.item(i);
    result.push({ ...r, synced: r.synced === 1 });
  }
  return result;
}

export async function markSynced(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const placeholders = ids.map(() => '?').join(',');
  db.execute(`UPDATE attendance_logs SET synced = 1 WHERE id IN (${placeholders})`, ids);
}

export async function purgeSyncedOlderThan(days: number): Promise<void> {
  const cutoff = Date.now() - days * 86_400_000;
  db.execute('DELETE FROM attendance_logs WHERE synced = 1 AND timestamp < ?', [cutoff]);
}

export async function getEnrolledCount(): Promise<number> {
  const { rows } = db.execute('SELECT COUNT(*) as cnt FROM users');
  return rows?.item(0).cnt ?? 0;
}

export async function getUnsyncedCount(): Promise<number> {
  const { rows } = db.execute('SELECT COUNT(*) as cnt FROM attendance_logs WHERE synced = 0');
  return rows?.item(0).cnt ?? 0;
}
