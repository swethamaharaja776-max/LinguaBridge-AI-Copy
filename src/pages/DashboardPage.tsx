import {
  ArrowRight,
  BookMarked,
  BookOpen,
  FileText,
  GitCompare,
  GraduationCap,
  Image as ImageIcon,
  Languages,
  MessageSquare,
  Mic,
  PenTool,
  Subtitles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch, formatRelativeDate } from '../lib/api';
import type { WorkspaceSummary } from '../shared/types';

export function DashboardPage() {
  const { user, navigate } = useApp();
  const [summary, setSummary] = useState<WorkspaceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch<WorkspaceSummary>('/api/workspace/summary')
      .then((res) => {
        if (active) setSummary(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load workspace summary.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const tools = [
    { id: 'translate' as const, title: 'AI Translator', desc: 'Tone-aware text translation with glossary enforcement.', icon: Languages },
    { id: 'voice' as const, title: 'Voice Translator', desc: 'Live speech recognition and two-way conversation audio.', icon: Mic },
    { id: 'documents' as const, title: 'Document Translator', desc: 'PDF OCR, DOCX, and TXT page-wise translation.', icon: FileText },
    { id: 'image-ocr' as const, title: 'Image OCR', desc: 'Extract and translate text from photos and scans.', icon: ImageIcon },
    { id: 'chat' as const, title: 'AI Assistant', desc: 'Contextual multilingual chat, explanations, and summaries.', icon: MessageSquare },
    { id: 'writing' as const, title: 'Writing Studio', desc: 'Grammar, rewriting, tone conversion, and email drafts.', icon: PenTool },
    { id: 'glossary' as const, title: 'My Glossary', desc: 'Custom domain terminology automatically applied.', icon: BookMarked },
    { id: 'dictionary' as const, title: 'Smart Dictionary', desc: 'Meanings, IPA, synonyms, examples, and saved words.', icon: BookOpen },
    { id: 'learning' as const, title: 'Learning Center', desc: 'Daily vocabulary, quizzes, grammar, and pronunciation.', icon: GraduationCap },
    { id: 'subtitles' as const, title: 'Subtitle Translator', desc: 'SRT cue translation preserving original timestamps.', icon: Subtitles },
    { id: 'compare' as const, title: 'Comparison Lab', desc: 'Evaluate alternatives and terminology consistency.', icon: GitCompare },
  ];

  const stats = [
    { label: 'Translations', value: summary?.translationsCount ?? 0 },
    { label: 'Glossary terms', value: summary?.glossaryCount ?? 0 },
    { label: 'Documents', value: summary?.documentsCount ?? 0 },
    { label: 'Saved words', value: summary?.savedWordsCount ?? 0 },
    { label: 'Learning streak', value: `${summary?.streakDays ?? 0}d` },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome, ${user?.name || 'there'}`}
        description="Your unified workspace for multilingual translation, voice, documents, writing assistance, and language learning."
        actions={
          <button
            onClick={() => navigate('translate')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
          >
            <span>New Translation</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        }
      />

      {error && (
        <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Flat KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{s.label}</p>
            <p className="mt-1.5 font-display text-2xl font-semibold text-navy-900 dark:text-white tabular-nums">
              {loading ? '—' : s.value}
            </p>
          </div>
        ))}
      </div>

      {/* Quick Launch Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Tools</h2>
          <button
            onClick={() => navigate('workspace')}
            className="text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline"
          >
            Open saved workspace
          </button>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tools.map((t) => (
            <button
              key={t.id}
              onClick={() => navigate(t.id)}
              className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-500/70 transition-colors flex items-start gap-4"
            >
              <t.icon className="w-5 h-5 text-navy-900 dark:text-teal-400 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{t.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Activity */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Recent activity</h2>
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
            ))}
          </div>
        ) : summary && summary.recentActivities.length > 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
            {summary.recentActivities.map((act) => (
              <div key={act.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0 flex items-center gap-3">
                  <span className="text-xs text-slate-400 capitalize w-20 shrink-0">{act.kind}</span>
                  <span className="text-slate-800 dark:text-slate-200 truncate">{act.summary}</span>
                </div>
                <span className="text-xs text-slate-400 tabular-nums shrink-0">
                  {formatRelativeDate(act.createdAt)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No activity yet"
            description="Your translations, glossary updates, documents, voice sessions, and learning milestones will appear here."
            actionLabel="Start translating"
            onAction={() => navigate('translate')}
          />
        )}
      </section>
    </div>
  );
}
