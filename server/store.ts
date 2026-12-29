import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  ActivityRecord,
  ChatConversation,
  DocumentRecord,
  GlossaryEntry,
  LearningProgress,
  SavedWord,
  TranslationRecord,
  UserPreferences,
  UserProfile,
  VoiceHistoryRecord,
} from '../src/shared/types.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

interface StoredResetToken {
  tokenHash: string;
  userId: string;
  expiresAt: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
  resetTokens: StoredResetToken[];
  translations: TranslationRecord[];
  glossary: GlossaryEntry[];
  voiceHistory: VoiceHistoryRecord[];
  documents: DocumentRecord[];
  conversations: ChatConversation[];
  savedWords: SavedWord[];
  learningProgress: Record<string, LearningProgress>;
  activities: ActivityRecord[];
}

function resolveDataDir(): string {
  const preferred = path.resolve(process.cwd(), '.data');
  try {
    if (!fs.existsSync(preferred)) {
      fs.mkdirSync(preferred, { recursive: true });
    }
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.resolve(os.tmpdir(), '.linguabridge-data');
    if (!fs.existsSync(fallback)) {
      fs.mkdirSync(fallback, { recursive: true });
    }
    return fallback;
  }
}

const DATA_DIR = resolveDataDir();
const DB_FILE = path.resolve(DATA_DIR, 'linguabridge.json');

if (!DB_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid database file confinement path.');
}

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  preferredLang: 'en',
  defaultSourceLang: 'auto',
  defaultTargetLang: 'ta',
  voiceId: 'Kore',
  speechRate: 1.0,
  autoPlayTranslation: false,
  saveHistory: true,
  emailNotifications: true,
  learningReminders: true,
  glossaryAutoApply: true,
};

function emptyDb(): DatabaseSchema {
  return {
    users: [],
    sessions: [],
    resetTokens: [],
    translations: [],
    glossary: [],
    voiceHistory: [],
    documents: [],
    conversations: [],
    savedWords: [],
    learningProgress: {},
    activities: [],
  };
}

let memoryDb: DatabaseSchema | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDb(): DatabaseSchema {
  if (memoryDb) return memoryDb;
  ensureDir();
  if (!fs.existsSync(DB_FILE)) {
    memoryDb = emptyDb();
    saveDb(memoryDb);
    return memoryDb;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    memoryDb = {
      ...emptyDb(),
      ...parsed,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      resetTokens: Array.isArray(parsed.resetTokens) ? parsed.resetTokens : [],
      translations: Array.isArray(parsed.translations) ? parsed.translations : [],
      glossary: Array.isArray(parsed.glossary) ? parsed.glossary : [],
      voiceHistory: Array.isArray(parsed.voiceHistory) ? parsed.voiceHistory : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      savedWords: Array.isArray(parsed.savedWords) ? parsed.savedWords : [],
      learningProgress: parsed.learningProgress && typeof parsed.learningProgress === 'object' ? parsed.learningProgress : {},
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
    };
  } catch {
    memoryDb = emptyDb();
  }
  return memoryDb;
}

export function saveDb(db: DatabaseSchema): void {
  ensureDir();
  memoryDb = db;
  const tmpFile = path.resolve(DATA_DIR, `linguabridge.${crypto.randomUUID()}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary file path.');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, DB_FILE);
}

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const candidate = Buffer.from(crypto.scryptSync(password, salt, 64).toString('hex'), 'hex');
  const target = Buffer.from(storedHash, 'hex');
  if (candidate.length !== target.length) return false;
  return crypto.timingSafeEqual(candidate, target);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function toSafeUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    preferences: { ...DEFAULT_PREFERENCES, ...user.preferences },
  };
}

export function defaultPreferences(): UserPreferences {
  return { ...DEFAULT_PREFERENCES };
}

export function logActivity(userId: string, kind: ActivityRecord['kind'], summary: string): void {
  const db = loadDb();
  db.activities.unshift({
    id: makeId('act'),
    userId,
    kind,
    summary: summary.slice(0, 180),
    createdAt: new Date().toISOString(),
  });
  // Cap per-user activity log to latest 100 entries
  const userActs = db.activities.filter((a) => a.userId === userId);
  if (userActs.length > 100) {
    const removeIds = new Set(userActs.slice(100).map((a) => a.id));
    db.activities = db.activities.filter((a) => !removeIds.has(a.id));
  }
  saveDb(db);
}

export function getOrInitLearning(userId: string): LearningProgress {
  const db = loadDb();
  if (!db.learningProgress[userId]) {
    db.learningProgress[userId] = {
      userId,
      level: 'beginner',
      targetLang: 'ta',
      completedLessons: [],
      quizScores: [],
      reviewedWords: 0,
      streakDays: 0,
      lastActiveDate: '',
    };
    saveDb(db);
  }
  return db.learningProgress[userId];
}

export function touchLearningStreak(progress: LearningProgress): void {
  const today = new Date().toISOString().slice(0, 10);
  if (progress.lastActiveDate === today) return;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (progress.lastActiveDate === yesterday) {
    progress.streakDays += 1;
  } else {
    progress.streakDays = 1;
  }
  progress.lastActiveDate = today;
}

export function pruneExpiredSessions(): void {
  const db = loadDb();
  const now = Date.now();
  const beforeSessions = db.sessions.length;
  const beforeResets = db.resetTokens.length;
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
  db.resetTokens = db.resetTokens.filter((t) => new Date(t.expiresAt).getTime() > now);
  if (db.sessions.length !== beforeSessions || db.resetTokens.length !== beforeResets) {
    saveDb(db);
  }
}

export function createSession(userId: string): { token: string; expiresAt: string } {
  pruneExpiredSessions();
  const db = loadDb();
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.sessions.push({
    tokenHash: hashToken(token),
    userId,
    createdAt: new Date().toISOString(),
    expiresAt,
  });
  saveDb(db);
  return { token, expiresAt };
}

export function getUserBySessionToken(token: string): StoredUser | null {
  if (!token || token.length < 20 || token.length > 256) return null;
  const db = loadDb();
  const tokenHash = hashToken(token);
  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
    saveDb(db);
    return null;
  }
  return db.users.find((u) => u.id === session.userId) ?? null;
}

export function deleteSession(token: string): void {
  const db = loadDb();
  const tokenHash = hashToken(token);
  db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
  saveDb(db);
}

export function deleteAllUserData(userId: string): void {
  const db = loadDb();
  db.users = db.users.filter((u) => u.id !== userId);
  db.sessions = db.sessions.filter((s) => s.userId !== userId);
  db.resetTokens = db.resetTokens.filter((t) => t.userId !== userId);
  db.translations = db.translations.filter((t) => t.userId !== userId);
  db.glossary = db.glossary.filter((g) => g.userId !== userId);
  db.voiceHistory = db.voiceHistory.filter((v) => v.userId !== userId);
  db.documents = db.documents.filter((d) => d.userId !== userId);
  db.conversations = db.conversations.filter((c) => c.userId !== userId);
  db.savedWords = db.savedWords.filter((w) => w.userId !== userId);
  db.activities = db.activities.filter((a) => a.userId !== userId);
  delete db.learningProgress[userId];
  saveDb(db);
}

export function createStarterGlossary(userId: string): void {
  const db = loadDb();
  const now = new Date().toISOString();
  const starters: Array<Omit<GlossaryEntry, 'id' | 'userId' | 'createdAt' | 'updatedAt'>> = [
    {
      term: 'Artificial Intelligence',
      preferredTranslation: 'செயற்கை நுண்ணறிவு',
      sourceLang: 'en',
      targetLang: 'ta',
      domain: 'Computer Science',
      notes: 'Standard academic and technical rendering in Tamil.',
    },
    {
      term: 'Machine Learning',
      preferredTranslation: 'இயந்திரக் கற்றல்',
      sourceLang: 'en',
      targetLang: 'ta',
      domain: 'Computer Science',
      notes: 'Preferred term for educational and engineering documents.',
    },
  ];
  for (const s of starters) {
    db.glossary.push({
      ...s,
      id: makeId('gls'),
      userId,
      createdAt: now,
      updatedAt: now,
    });
  }
  saveDb(db);
}
