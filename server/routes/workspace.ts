import { Router, type Response } from 'express';
import { z } from 'zod';
import {
  getOrInitLearning,
  loadDb,
  logActivity,
  makeId,
  saveDb,
  touchLearningStreak,
} from '../store.ts';
import { requireAuth, type AuthedRequest } from './auth.ts';

export const workspaceRouter = Router();
workspaceRouter.use(requireAuth);

// Workspace dashboard KPI summary
workspaceRouter.get('/summary', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  const db = loadDb();
  const translations = db.translations.filter((t) => t.userId === uid);
  const glossary = db.glossary.filter((g) => g.userId === uid);
  const voice = db.voiceHistory.filter((v) => v.userId === uid);
  const documents = db.documents.filter((d) => d.userId === uid);
  const conversations = db.conversations.filter((c) => c.userId === uid);
  const words = db.savedWords.filter((w) => w.userId === uid);
  const learning = getOrInitLearning(uid);
  const avgQuiz =
    learning.quizScores.length > 0
      ? Math.round(
          learning.quizScores.reduce((acc, q) => acc + (q.total > 0 ? (q.score / q.total) * 100 : 0), 0) /
            learning.quizScores.length
        )
      : 0;
  const recentActivities = db.activities.filter((a) => a.userId === uid).slice(0, 12);

  res.json({
    translationsCount: translations.length,
    favouritesCount: translations.filter((t) => t.favourite).length,
    glossaryCount: glossary.length,
    voiceCount: voice.length,
    documentsCount: documents.length,
    conversationsCount: conversations.length,
    savedWordsCount: words.length,
    completedLessonsCount: learning.completedLessons.length,
    quizzesCompleted: learning.quizScores.length,
    averageQuizPercent: avgQuiz,
    streakDays: learning.streakDays,
    recentActivities,
  });
});

// Translations history
workspaceRouter.get('/translations', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  const db = loadDb();
  const items = db.translations.filter((t) => t.userId === uid);
  res.json({ items });
});

workspaceRouter.patch('/translations/:id', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  const db = loadDb();
  const item = db.translations.find((t) => t.id === req.params.id && t.userId === uid);
  if (!item) {
    res.status(404).json({ error: 'Translation not found.' });
    return;
  }
  const parsed = z.object({ favourite: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid favourite value.' });
    return;
  }
  item.favourite = parsed.data.favourite;
  saveDb(db);
  res.json({ item });
});

workspaceRouter.delete('/translations/:id', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  const db = loadDb();
  const before = db.translations.length;
  db.translations = db.translations.filter((t) => !(t.id === req.params.id && t.userId === uid));
  if (db.translations.length === before) {
    res.status(404).json({ error: 'Translation not found.' });
    return;
  }
  saveDb(db);
  res.json({ ok: true });
});

// Glossary CRUD + Import
const glossarySchema = z.object({
  term: z.string().trim().min(1, 'Term is required.').max(140),
  preferredTranslation: z.string().trim().min(1, 'Preferred translation is required.').max(200),
  sourceLang: z.string().trim().min(2).max(10),
  targetLang: z.string().trim().min(2).max(10),
  domain: z.string().trim().max(80).default('General'),
  notes: z.string().trim().max(400).default(''),
});

workspaceRouter.get('/glossary', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  const db = loadDb();
  res.json({ items: db.glossary.filter((g) => g.userId === uid) });
});

workspaceRouter.post('/glossary', (req: AuthedRequest, res: Response) => {
  const parsed = glossarySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid glossary entry.' });
    return;
  }
  const uid = req.user!.id;
  const db = loadDb();
  const now = new Date().toISOString();
  const item = {
    id: makeId('gls'),
    userId: uid,
    ...parsed.data,
    createdAt: now,
    updatedAt: now,
  };
  db.glossary.unshift(item);
  saveDb(db);
  logActivity(uid, 'glossary', `Added glossary term "${item.term}" → "${item.preferredTranslation}"`);
  res.status(201).json({ item });
});

workspaceRouter.patch('/glossary/:id', (req: AuthedRequest, res: Response) => {
  const parsed = glossarySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid glossary update.' });
    return;
  }
  const uid = req.user!.id;
  const db = loadDb();
  const item = db.glossary.find((g) => g.id === req.params.id && g.userId === uid);
  if (!item) {
    res.status(404).json({ error: 'Glossary entry not found.' });
    return;
  }
  Object.assign(item, parsed.data, { updatedAt: new Date().toISOString() });
  saveDb(db);
  res.json({ item });
});

workspaceRouter.delete('/glossary/:id', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  const db = loadDb();
  const before = db.glossary.length;
  db.glossary = db.glossary.filter((g) => !(g.id === req.params.id && g.userId === uid));
  if (db.glossary.length === before) {
    res.status(404).json({ error: 'Glossary entry not found.' });
    return;
  }
  saveDb(db);
  res.json({ ok: true });
});

workspaceRouter.post('/glossary/import', (req: AuthedRequest, res: Response) => {
  const parsed = z.object({ entries: z.array(glossarySchema).min(1).max(200) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide between 1 and 200 valid glossary entries to import.' });
    return;
  }
  const uid = req.user!.id;
  const db = loadDb();
  const now = new Date().toISOString();
  const added = parsed.data.entries.map((e) => ({
    id: makeId('gls'),
    userId: uid,
    ...e,
    createdAt: now,
    updatedAt: now,
  }));
  db.glossary.unshift(...added);
  saveDb(db);
  logActivity(uid, 'glossary', `Imported ${added.length} glossary entries`);
  res.status(201).json({ count: added.length, items: added });
});

// Voice history
const voiceSchema = z.object({
  speaker: z.enum(['A', 'B']),
  sourceText: z.string().trim().min(1).max(4000),
  translatedText: z.string().trim().min(1).max(4000),
  sourceLang: z.string().min(2).max(10),
  targetLang: z.string().min(2).max(10),
  mode: z.enum(['single', 'conversation']),
});

workspaceRouter.get('/voice', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  res.json({ items: loadDb().voiceHistory.filter((v) => v.userId === uid) });
});

workspaceRouter.post('/voice', (req: AuthedRequest, res: Response) => {
  const parsed = voiceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid voice history record.' });
    return;
  }
  const uid = req.user!.id;
  const db = loadDb();
  const item = {
    id: makeId('vc'),
    userId: uid,
    ...parsed.data,
    createdAt: new Date().toISOString(),
  };
  db.voiceHistory.unshift(item);
  saveDb(db);
  logActivity(uid, 'voice', `Voice translation (${item.sourceLang.toUpperCase()} → ${item.targetLang.toUpperCase()})`);
  res.status(201).json({ item });
});

workspaceRouter.delete('/voice/:id', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  const db = loadDb();
  db.voiceHistory = db.voiceHistory.filter((v) => !(v.id === req.params.id && v.userId === uid));
  saveDb(db);
  res.json({ ok: true });
});

// Documents history
workspaceRouter.get('/documents', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  res.json({ items: loadDb().documents.filter((d) => d.userId === uid) });
});

workspaceRouter.delete('/documents/:id', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  const db = loadDb();
  db.documents = db.documents.filter((d) => !(d.id === req.params.id && d.userId === uid));
  saveDb(db);
  res.json({ ok: true });
});

// Chat conversations
workspaceRouter.get('/conversations', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  res.json({ items: loadDb().conversations.filter((c) => c.userId === uid) });
});

workspaceRouter.post('/conversations', (req: AuthedRequest, res: Response) => {
  const parsed = z
    .object({
      title: z.string().trim().min(1).max(120).default('New conversation'),
      mode: z.string().trim().max(40).default('general'),
      targetLang: z.string().trim().max(10).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid conversation data.' });
    return;
  }
  const uid = req.user!.id;
  const db = loadDb();
  const now = new Date().toISOString();
  const item = {
    id: makeId('cnv'),
    userId: uid,
    title: parsed.data.title,
    mode: parsed.data.mode,
    targetLang: parsed.data.targetLang,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
  db.conversations.unshift(item);
  saveDb(db);
  res.status(201).json({ item });
});

workspaceRouter.delete('/conversations/:id', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  const db = loadDb();
  db.conversations = db.conversations.filter((c) => !(c.id === req.params.id && c.userId === uid));
  saveDb(db);
  res.json({ ok: true });
});

// Saved dictionary words
const savedWordSchema = z.object({
  word: z.string().trim().min(1).max(120),
  sourceLang: z.string().trim().min(2).max(10),
  targetLang: z.string().trim().min(2).max(10),
  translation: z.string().trim().min(1).max(200),
  partOfSpeech: z.string().trim().max(60).default(''),
  meaning: z.string().trim().max(600).default(''),
  pronunciation: z.string().trim().max(120).default(''),
  example: z.string().trim().max(500).default(''),
});

workspaceRouter.get('/words', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  res.json({ items: loadDb().savedWords.filter((w) => w.userId === uid) });
});

workspaceRouter.post('/words', (req: AuthedRequest, res: Response) => {
  const parsed = savedWordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid word payload.' });
    return;
  }
  const uid = req.user!.id;
  const db = loadDb();
  const exists = db.savedWords.find(
    (w) =>
      w.userId === uid &&
      w.word.toLowerCase() === parsed.data.word.toLowerCase() &&
      w.targetLang === parsed.data.targetLang
  );
  if (exists) {
    res.json({ item: exists, duplicate: true });
    return;
  }
  const item = {
    id: makeId('wrd'),
    userId: uid,
    ...parsed.data,
    createdAt: new Date().toISOString(),
  };
  db.savedWords.unshift(item);
  saveDb(db);
  logActivity(uid, 'dictionary', `Saved word "${item.word}" (${item.translation})`);
  res.status(201).json({ item });
});

workspaceRouter.delete('/words/:id', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  const db = loadDb();
  db.savedWords = db.savedWords.filter((w) => !(w.id === req.params.id && w.userId === uid));
  saveDb(db);
  res.json({ ok: true });
});

// Learning progress
workspaceRouter.get('/learning', (req: AuthedRequest, res: Response) => {
  res.json({ progress: getOrInitLearning(req.user!.id) });
});

workspaceRouter.post('/learning/complete-lesson', (req: AuthedRequest, res: Response) => {
  const parsed = z
    .object({
      lessonId: z.string().trim().min(1).max(120),
      level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
      targetLang: z.string().min(2).max(10).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid lesson payload.' });
    return;
  }
  const uid = req.user!.id;
  const db = loadDb();
  const progress = getOrInitLearning(uid);
  if (!progress.completedLessons.includes(parsed.data.lessonId)) {
    progress.completedLessons.push(parsed.data.lessonId);
  }
  if (parsed.data.level) progress.level = parsed.data.level;
  if (parsed.data.targetLang) progress.targetLang = parsed.data.targetLang;
  touchLearningStreak(progress);
  db.learningProgress[uid] = progress;
  saveDb(db);
  logActivity(uid, 'learning', `Completed lesson: ${parsed.data.lessonId}`);
  res.json({ progress });
});

workspaceRouter.post('/learning/record-quiz', (req: AuthedRequest, res: Response) => {
  const parsed = z
    .object({
      score: z.number().int().min(0).max(50),
      total: z.number().int().min(1).max(50),
      topic: z.string().trim().min(1).max(100),
      level: z.enum(['beginner', 'intermediate', 'advanced']),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid quiz score payload.' });
    return;
  }
  const uid = req.user!.id;
  const db = loadDb();
  const progress = getOrInitLearning(uid);
  progress.quizScores.unshift({
    id: makeId('qz'),
    score: Math.min(parsed.data.score, parsed.data.total),
    total: parsed.data.total,
    topic: parsed.data.topic,
    level: parsed.data.level,
    createdAt: new Date().toISOString(),
  });
  progress.quizScores = progress.quizScores.slice(0, 50);
  touchLearningStreak(progress);
  db.learningProgress[uid] = progress;
  saveDb(db);
  logActivity(uid, 'learning', `Quiz completed: ${parsed.data.score}/${parsed.data.total} (${parsed.data.topic})`);
  res.json({ progress });
});

workspaceRouter.post('/learning/review-word', (req: AuthedRequest, res: Response) => {
  const parsed = z.object({ count: z.number().int().min(1).max(50).default(1) }).safeParse(req.body);
  const uid = req.user!.id;
  const db = loadDb();
  const progress = getOrInitLearning(uid);
  progress.reviewedWords += parsed.success ? parsed.data.count : 1;
  touchLearningStreak(progress);
  db.learningProgress[uid] = progress;
  saveDb(db);
  res.json({ progress });
});

// Activities & Full Data Export
workspaceRouter.get('/activities', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  res.json({ items: loadDb().activities.filter((a) => a.userId === uid) });
});

workspaceRouter.get('/export', (req: AuthedRequest, res: Response) => {
  const uid = req.user!.id;
  const db = loadDb();
  const payload = {
    exportedAt: new Date().toISOString(),
    profile: {
      name: req.user!.name,
      email: req.user!.email,
      preferences: req.user!.preferences,
    },
    translations: db.translations.filter((t) => t.userId === uid),
    glossary: db.glossary.filter((g) => g.userId === uid),
    voiceHistory: db.voiceHistory.filter((v) => v.userId === uid),
    documents: db.documents.filter((d) => d.userId === uid),
    conversations: db.conversations.filter((c) => c.userId === uid),
    savedWords: db.savedWords.filter((w) => w.userId === uid),
    learningProgress: getOrInitLearning(uid),
  };
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="linguabridge-workspace-export.json"');
  res.send(JSON.stringify(payload, null, 2));
});
