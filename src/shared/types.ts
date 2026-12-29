export type AppPage =
  | 'landing'
  | 'login'
  | 'register'
  | 'reset-password'
  | 'dashboard'
  | 'translate'
  | 'glossary'
  | 'voice'
  | 'documents'
  | 'image-ocr'
  | 'writing'
  | 'email'
  | 'chat'
  | 'dictionary'
  | 'learning'
  | 'subtitles'
  | 'compare'
  | 'workspace'
  | 'offline'
  | 'settings';

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  preferredLang: string;
  defaultSourceLang: string;
  defaultTargetLang: string;
  voiceId: string;
  speechRate: number;
  autoPlayTranslation: boolean;
  saveHistory: boolean;
  emailNotifications: boolean;
  learningReminders: boolean;
  glossaryAutoApply: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  preferences: UserPreferences;
}

export interface TranslationRecord {
  id: string;
  userId: string;
  sourceText: string;
  translatedText: string;
  sourceLang: string;
  detectedLang?: string;
  targetLang: string;
  tone: string;
  alternatives: string[];
  explanation: string;
  appliedGlossary: Array<{ term: string; preferred: string }>;
  chunksCount?: number;
  favourite: boolean;
  createdAt: string;
}

export interface GlossaryEntry {
  id: string;
  userId: string;
  term: string;
  preferredTranslation: string;
  sourceLang: string;
  targetLang: string;
  domain: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface VoiceHistoryRecord {
  id: string;
  userId: string;
  speaker: 'A' | 'B';
  sourceText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  mode: 'single' | 'conversation';
  createdAt: string;
}

export interface DocumentRecord {
  id: string;
  userId: string;
  filename: string;
  fileType: 'pdf' | 'docx' | 'txt';
  fileSizeBytes: number;
  detectedLang: string;
  targetLang: string;
  pagesCount: number;
  translatedPreview: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  detectedLang?: string;
  mode?: string;
  createdAt: string;
}

export interface ChatConversation {
  id: string;
  userId: string;
  title: string;
  mode: string;
  targetLang?: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface SavedWord {
  id: string;
  userId: string;
  word: string;
  sourceLang: string;
  targetLang: string;
  translation: string;
  partOfSpeech: string;
  meaning: string;
  pronunciation: string;
  example: string;
  createdAt: string;
}

export interface LearningProgress {
  userId: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  targetLang: string;
  completedLessons: string[];
  quizScores: Array<{ id: string; score: number; total: number; topic: string; level: string; createdAt: string }>;
  reviewedWords: number;
  streakDays: number;
  lastActiveDate: string;
}

export interface ActivityRecord {
  id: string;
  userId: string;
  kind: 'translation' | 'glossary' | 'voice' | 'document' | 'ocr' | 'writing' | 'chat' | 'dictionary' | 'learning' | 'subtitle' | 'compare';
  summary: string;
  createdAt: string;
}

export interface WorkspaceSummary {
  translationsCount: number;
  favouritesCount: number;
  glossaryCount: number;
  voiceCount: number;
  documentsCount: number;
  conversationsCount: number;
  savedWordsCount: number;
  completedLessonsCount: number;
  quizzesCompleted: number;
  averageQuizPercent: number;
  streakDays: number;
  recentActivities: ActivityRecord[];
}

export interface DictionaryResult {
  word: string;
  detectedLang: string;
  targetLang: string;
  translation: string;
  pronunciation: string;
  partOfSpeech: string;
  meaning: string;
  contextualMeaning: string;
  synonyms: string[];
  antonyms: string[];
  relatedWords: string[];
  exampleSentences: Array<{ source: string; translation: string }>;
  usageExplanation: string;
}

export interface SubtitleCue {
  index: number;
  timestamp: string;
  text: string;
  translatedText?: string;
}

export interface ComparisonResult {
  sourceText: string;
  detectedLang: string;
  targetLang: string;
  alternatives: Array<{
    label: string;
    translation: string;
    strengths: string;
    contextNote: string;
  }>;
  draftAnalysis?: {
    missingMeaning: string[];
    inconsistentTerms: string[];
    suggestedImprovements: string;
  };
  glossaryCompliance: Array<{ term: string; preferred: string; respected: boolean }>;
  summaryExplanation: string;
}
