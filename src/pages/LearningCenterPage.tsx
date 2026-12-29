import { CheckCircle2, Loader2, Mic, MicOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { InlineAudioPlayer, LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { createSpeechRecognition, isSpeechRecognitionSupported } from '../lib/speech';
import { getLanguageName } from '../shared/languages';
import type { LearningProgress } from '../shared/types';

interface VocabCard {
  term: string;
  transliteration: string;
  translation: string;
  partOfSpeech: string;
  meaning: string;
  example: string;
  exampleTranslation: string;
}

interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

interface GrammarLesson {
  title: string;
  summary: string;
  rules: string[];
  examples: Array<{ target: string; transliteration: string; english: string; note: string }>;
  exercises: Array<{ question: string; answer: string; explanation: string }>;
}

interface PronunciationEval {
  accuracyPercent: number;
  assessment: string;
  tips: string[];
  syllableGuide: string;
}

export function LearningCenterPage() {
  const { user, notify } = useApp();
  const [tab, setTab] = useState<'vocab' | 'quiz' | 'grammar' | 'pronunciation' | 'progress'>('vocab');
  const [targetLang, setTargetLang] = useState(user?.preferences.defaultTargetLang || 'ta');
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [progress, setProgress] = useState<LearningProgress | null>(null);

  // Vocabulary
  const [vocabTopic, setVocabTopic] = useState('Everyday Communication');
  const [vocab, setVocab] = useState<VocabCard[]>([]);
  const [vocabLoading, setVocabLoading] = useState(false);

  // Quiz
  const [quizType, setQuizType] = useState<'mcq' | 'fill-blank' | 'matching' | 'sentence-completion'>('mcq');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);

  // Grammar
  const [grammarTopic, setGrammarTopic] = useState('Essential Sentence Structure');
  const [lesson, setLesson] = useState<GrammarLesson | null>(null);
  const [grammarLoading, setGrammarLoading] = useState(false);
  const [revealedEx, setRevealedEx] = useState<Record<number, boolean>>({});

  // Pronunciation
  const [targetPhrase, setTargetPhrase] = useState('வணக்கம், நீங்கள் எப்படி இருக்கிறீர்கள்?');
  const [spoken, setSpoken] = useState('');
  const [listening, setListening] = useState(false);
  const [evalResult, setEvalResult] = useState<PronunciationEval | null>(null);
  const [evalLoading, setEvalLoading] = useState(false);
  const recRef = useRef<ReturnType<typeof createSpeechRecognition>>(null);

  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ progress: LearningProgress }>('/api/workspace/learning')
      .then((res) => setProgress(res.progress))
      .catch(() => undefined);
  }, []);

  const loadVocab = async () => {
    setVocabLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ words: VocabCard[] }>('/api/ai/learning/vocabulary', {
        method: 'POST',
        body: JSON.stringify({ targetLang, level, topic: vocabTopic }),
      });
      setVocab(res.words || []);
      const p = await apiFetch<{ progress: LearningProgress }>('/api/workspace/learning/review-word', {
        method: 'POST',
        body: JSON.stringify({ count: res.words?.length || 1 }),
      });
      setProgress(p.progress);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load vocabulary.');
    } finally {
      setVocabLoading(false);
    }
  };

  const loadQuiz = async () => {
    setQuizLoading(true);
    setError('');
    setQuizSubmitted(false);
    setAnswers({});
    try {
      const res = await apiFetch<{ questions: QuizQuestion[] }>('/api/ai/learning/quiz', {
        method: 'POST',
        body: JSON.stringify({ targetLang, level, quizType, topic: vocabTopic }),
      });
      setQuestions(res.questions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate quiz.');
    } finally {
      setQuizLoading(false);
    }
  };

  const submitQuiz = async () => {
    const score = questions.filter((q) => answers[q.id] === q.correctAnswer).length;
    setQuizSubmitted(true);
    try {
      const res = await apiFetch<{ progress: LearningProgress }>('/api/workspace/learning/record-quiz', {
        method: 'POST',
        body: JSON.stringify({
          score,
          total: questions.length,
          topic: `${getLanguageName(targetLang)} · ${quizType}`,
          level,
        }),
      });
      setProgress(res.progress);
      notify(`Quiz saved: ${score}/${questions.length}`, 'success');
    } catch {
      notify('Quiz scored locally; could not sync.', 'error');
    }
  };

  const loadGrammar = async () => {
    setGrammarLoading(true);
    setError('');
    setRevealedEx({});
    try {
      const res = await apiFetch<GrammarLesson>('/api/ai/learning/grammar', {
        method: 'POST',
        body: JSON.stringify({ targetLang, level, topic: grammarTopic }),
      });
      setLesson(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load grammar lesson.');
    } finally {
      setGrammarLoading(false);
    }
  };

  const markLessonComplete = async () => {
    if (!lesson) return;
    try {
      const res = await apiFetch<{ progress: LearningProgress }>('/api/workspace/learning/complete-lesson', {
        method: 'POST',
        body: JSON.stringify({
          lessonId: `${getLanguageName(targetLang)}: ${lesson.title}`,
          level,
          targetLang,
        }),
      });
      setProgress(res.progress);
      notify('Lesson marked complete.', 'success');
    } catch {
      notify('Could not save lesson completion.', 'error');
    }
  };

  const togglePronunciationMic = async () => {
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      setError('Speech recognition is unavailable in this browser. Type what you pronounced below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      setError('Microphone permission denied.');
      return;
    }
    const rec = createSpeechRecognition(targetLang);
    if (!rec) return;
    recRef.current = rec;
    setListening(true);
    rec.onresult = (ev) => {
      let text = '';
      for (let i = 0; i < ev.results.length; i += 1) {
        text += `${ev.results[i][0].transcript} `;
      }
      setSpoken(text.trim());
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  const evaluatePronunciation = async () => {
    if (!targetPhrase.trim() || !spoken.trim()) {
      setError('Provide both the target phrase and your spoken transcript.');
      return;
    }
    setEvalLoading(true);
    setError('');
    try {
      const res = await apiFetch<PronunciationEval>('/api/ai/learning/pronunciation', {
        method: 'POST',
        body: JSON.stringify({ targetPhrase, spokenTranscript: spoken, targetLang }),
      });
      setEvalResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setEvalLoading(false);
    }
  };

  const tabs = [
    { id: 'vocab', label: 'Daily Vocabulary' },
    { id: 'quiz', label: 'Interactive Quiz' },
    { id: 'grammar', label: 'Grammar Practice' },
    { id: 'pronunciation', label: 'Pronunciation' },
    { id: 'progress', label: 'Progress' },
  ] as const;

  const quizScore = questions.filter((q) => answers[q.id] === q.correctAnswer).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Language Learning Center"
        description="Structured vocabulary, quizzes, grammar lessons, and pronunciation feedback saved to your account."
      />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setError('');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-950 text-navy-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== 'progress' && (
          <div className="flex flex-wrap items-center gap-2">
            <LanguageSelect value={targetLang} onChange={setTargetLang} className="w-48 h-9 text-xs" />
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as typeof level)}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {tab === 'vocab' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input
              value={vocabTopic}
              onChange={(e) => setVocabTopic(e.target.value)}
              placeholder="Topic (e.g., Travel, Workplace, Food)"
              className="flex-1 min-w-[200px] h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
            <button
              onClick={loadVocab}
              disabled={vocabLoading}
              className="inline-flex items-center gap-2 px-5 h-10 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:opacity-95 disabled:opacity-50"
            >
              {vocabLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Generate daily words</span>
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {vocab.map((w, i) => (
              <div
                key={i}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold text-navy-900 dark:text-white">{w.term}</h3>
                    <p className="font-mono text-xs text-slate-500">{w.transliteration}</p>
                  </div>
                  <InlineAudioPlayer text={w.term} languageCode={targetLang} compact />
                </div>
                <p className="text-sm font-medium text-teal-700 dark:text-teal-400">
                  {w.translation} · <span className="text-xs text-slate-500 font-normal">{w.partOfSpeech}</span>
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{w.meaning}</p>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs space-y-0.5">
                  <p className="text-slate-800 dark:text-slate-200">{w.example}</p>
                  <p className="text-slate-500 dark:text-slate-400">{w.exampleTranslation}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'quiz' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center">
            <select
              value={quizType}
              onChange={(e) => setQuizType(e.target.value as typeof quizType)}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              <option value="mcq">Multiple choice</option>
              <option value="fill-blank">Fill in the blanks</option>
              <option value="matching">Word matching</option>
              <option value="sentence-completion">Sentence completion</option>
            </select>
            <button
              onClick={loadQuiz}
              disabled={quizLoading}
              className="inline-flex items-center gap-2 px-5 h-10 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg disabled:opacity-50"
            >
              {quizLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Start new quiz</span>
            </button>
          </div>

          {questions.length > 0 && (
            <div className="space-y-4">
              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                >
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {idx + 1}. {q.prompt}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => {
                      const picked = answers[q.id] === opt;
                      const isCorrect = quizSubmitted && opt === q.correctAnswer;
                      const isWrong = quizSubmitted && picked && opt !== q.correctAnswer;
                      return (
                        <button
                          key={opt}
                          disabled={quizSubmitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          className={`text-left px-3.5 py-2.5 rounded-lg border text-sm transition-colors ${
                            isCorrect
                              ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200 font-medium'
                              : isWrong
                                ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
                                : picked
                                  ? 'border-navy-900 dark:border-teal-500 bg-slate-100 dark:bg-slate-800 font-medium'
                                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizSubmitted && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">{q.explanation}</p>
                  )}
                </div>
              ))}

              <div className="flex items-center justify-between gap-4 pt-2">
                {!quizSubmitted ? (
                  <button
                    onClick={submitQuiz}
                    disabled={Object.keys(answers).length < questions.length}
                    className="px-5 py-2.5 text-sm font-medium bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50"
                  >
                    Submit answers
                  </button>
                ) : (
                  <p className="text-sm font-semibold text-navy-900 dark:text-white tabular-nums">
                    Score: {quizScore} / {questions.length} ({Math.round((quizScore / questions.length) * 100)}%)
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'grammar' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input
              value={grammarTopic}
              onChange={(e) => setGrammarTopic(e.target.value)}
              placeholder="Grammar topic (e.g., Verb tenses, Honorifics)"
              className="flex-1 min-w-[220px] h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
            <button
              onClick={loadGrammar}
              disabled={grammarLoading}
              className="inline-flex items-center gap-2 px-5 h-10 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg disabled:opacity-50"
            >
              {grammarLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Load lesson</span>
            </button>
          </div>

          {lesson && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">{lesson.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{lesson.summary}</p>
                </div>
                <button
                  onClick={markLessonComplete}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-teal-600 text-white rounded-lg hover:bg-teal-700"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark complete</span>
                </button>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Key rules</h3>
                <ul className="list-disc pl-5 text-sm text-slate-700 dark:text-slate-300 space-y-1.5">
                  {lesson.rules.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Examples</h3>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                  {lesson.examples.map((ex, i) => (
                    <div key={i} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                      <div className="space-y-0.5">
                        <p className="font-medium text-navy-900 dark:text-white">{ex.target}</p>
                        <p className="font-mono text-xs text-slate-500">{ex.transliteration}</p>
                        <p className="text-slate-600 dark:text-slate-400">{ex.english} — {ex.note}</p>
                      </div>
                      <InlineAudioPlayer text={ex.target} languageCode={targetLang} compact />
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Practice exercises</h3>
                {lesson.exercises.map((ex, i) => (
                  <div key={i} className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 space-y-2 text-sm">
                    <p className="font-medium text-slate-900 dark:text-white">{ex.question}</p>
                    <button
                      onClick={() => setRevealedEx((p) => ({ ...p, [i]: !p[i] }))}
                      className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                    >
                      {revealedEx[i] ? 'Hide answer' : 'Show answer & explanation'}
                    </button>
                    {revealedEx[i] && (
                      <div className="pt-1 text-xs space-y-1 text-slate-700 dark:text-slate-300">
                        <p className="font-semibold">{ex.answer}</p>
                        <p>{ex.explanation}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'pronunciation' && (
        <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Target phrase</label>
            <div className="flex flex-wrap gap-2">
              <input
                value={targetPhrase}
                onChange={(e) => setTargetPhrase(e.target.value)}
                className="flex-1 min-w-[240px] h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
              <InlineAudioPlayer text={targetPhrase} languageCode={targetLang} />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Speak into your microphone (or enter recognized text)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                value={spoken}
                onChange={(e) => setSpoken(e.target.value)}
                placeholder="Your spoken attempt appears here..."
                className="flex-1 min-w-[240px] h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
              <button
                onClick={togglePronunciationMic}
                className={`inline-flex items-center gap-1.5 px-4 h-10 text-sm font-medium rounded-lg text-white ${
                  listening ? 'bg-red-600' : 'bg-navy-900 dark:bg-teal-600'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{listening ? 'Stop' : 'Record'}</span>
              </button>
              <button
                onClick={evaluatePronunciation}
                disabled={evalLoading}
                className="inline-flex items-center gap-1.5 px-4 h-10 text-sm font-medium bg-teal-600 text-white rounded-lg disabled:opacity-50"
              >
                {evalLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Evaluate</span>
              </button>
            </div>
          </div>

          {evalResult && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-3xl font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                  {evalResult.accuracyPercent}%
                </span>
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{evalResult.assessment}</span>
              </div>
              <p className="text-xs font-mono text-slate-500">Syllables: {evalResult.syllableGuide}</p>
              <ul className="list-disc pl-5 text-sm text-slate-700 dark:text-slate-300 space-y-1">
                {evalResult.tips.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {tab === 'progress' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Current streak', value: `${progress?.streakDays ?? 0} days` },
              { label: 'Completed lessons', value: progress?.completedLessons.length ?? 0 },
              { label: 'Words reviewed', value: progress?.reviewedWords ?? 0 },
              { label: 'Quizzes taken', value: progress?.quizScores.length ?? 0 },
            ].map((stat) => (
              <div
                key={stat.label}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
                <p className="mt-1.5 font-display text-2xl font-semibold text-navy-900 dark:text-white tabular-nums">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Completed lessons</h3>
              {progress && progress.completedLessons.length > 0 ? (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {progress.completedLessons.map((l) => (
                    <li key={l} className="py-2 text-slate-700 dark:text-slate-300">
                      {l}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">Complete a grammar lesson to track progress here.</p>
              )}
            </div>

            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Quiz history</h3>
              {progress && progress.quizScores.length > 0 ? (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {progress.quizScores.map((q) => (
                    <li key={q.id} className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-700 dark:text-slate-300 truncate">
                        {q.topic} · {q.level}
                      </span>
                      <span className="font-mono text-xs font-medium text-teal-700 dark:text-teal-400 tabular-nums">
                        {q.score}/{q.total}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">Finish a quiz to see your recorded scores here.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
