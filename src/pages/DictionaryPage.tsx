import { Bookmark, Loader2, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { InlineAudioPlayer, LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { getLanguageName } from '../shared/languages';
import type { DictionaryResult } from '../shared/types';

export function DictionaryPage() {
  const { notify } = useApp();
  const [word, setWord] = useState('');
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('ta');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DictionaryResult | null>(null);

  const handleSearch = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!word.trim()) {
      setError('Please enter a word or expression.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<DictionaryResult>('/api/ai/dictionary', {
        method: 'POST',
        body: JSON.stringify({ word: word.trim(), sourceLang, targetLang }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dictionary lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveWord = async () => {
    if (!result) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ duplicate?: boolean }>('/api/workspace/words', {
        method: 'POST',
        body: JSON.stringify({
          word: result.word,
          sourceLang: result.detectedLang || sourceLang,
          targetLang: result.targetLang,
          translation: result.translation,
          partOfSpeech: result.partOfSpeech,
          meaning: result.meaning,
          pronunciation: result.pronunciation,
          example: result.exampleSentences?.[0]?.source || '',
        }),
      });
      notify(res.duplicate ? 'Already saved in your word list.' : 'Word saved to favourites.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save word.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Dictionary"
        description="Look up words across languages for meanings, pronunciation, parts of speech, synonyms, antonyms, contextual usage, and example sentences."
      />

      <form
        onSubmit={handleSearch}
        className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-5 space-y-1">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Word or phrase</label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder="e.g., resilience, serenity, வணக்கம்..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
        </div>
        <div className="sm:col-span-2 space-y-1">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">From</label>
          <LanguageSelect value={sourceLang} onChange={setSourceLang} includeAuto className="w-full" />
        </div>
        <div className="sm:col-span-3 space-y-1">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">To</label>
          <LanguageSelect value={targetLang} onChange={setTargetLang} className="w-full" />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 dark:bg-teal-600 text-white text-sm font-medium hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-50"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Lookup</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {result && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
          <div className="p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline gap-3">
                <h2 className="font-display text-3xl font-bold text-navy-900 dark:text-white">{result.word}</h2>
                <span className="font-mono text-sm text-slate-500 dark:text-slate-400">{result.pronunciation}</span>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {result.partOfSpeech} · {getLanguageName(result.detectedLang)} → {getLanguageName(result.targetLang)}
              </p>
              <p className="text-xl font-semibold text-teal-700 dark:text-teal-400 pt-1">{result.translation}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <InlineAudioPlayer text={result.word} languageCode={result.detectedLang || 'en'} compact />
              <button
                onClick={handleSaveWord}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-navy-900 dark:bg-teal-600 text-white hover:opacity-90"
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save word'}</span>
              </button>
            </div>
          </div>

          <div className="p-6 grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">Core meaning</h3>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{result.meaning}</p>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">Contextual meaning</h3>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{result.contextualMeaning}</p>
            </div>
          </div>

          <div className="p-6 grid sm:grid-cols-3 gap-6 text-sm">
            <div className="space-y-1.5">
              <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">Synonyms</h3>
              <p className="text-slate-800 dark:text-slate-200">{result.synonyms?.join(' · ') || '—'}</p>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">Antonyms</h3>
              <p className="text-slate-800 dark:text-slate-200">{result.antonyms?.join(' · ') || '—'}</p>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">Related words</h3>
              <p className="text-slate-800 dark:text-slate-200">{result.relatedWords?.join(' · ') || '—'}</p>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">Example sentences</h3>
            <ul className="space-y-3">
              {result.exampleSentences?.map((ex, i) => (
                <li key={i} className="space-y-0.5 text-sm">
                  <p className="text-slate-900 dark:text-white font-medium">{ex.source}</p>
                  <p className="text-slate-600 dark:text-slate-400">{ex.translation}</p>
                </li>
              ))}
            </ul>
            <p className="text-sm text-slate-600 dark:text-slate-400 pt-3 border-t border-slate-200 dark:border-slate-800 leading-relaxed">
              <strong className="text-slate-800 dark:text-slate-200">Usage:</strong> {result.usageExplanation}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
