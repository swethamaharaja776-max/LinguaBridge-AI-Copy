import { Check, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch, copyToClipboard } from '../lib/api';
import type { ComparisonResult } from '../shared/types';

export function CompareLabPage() {
  const { notify } = useApp();
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('ta');
  const [sourceText, setSourceText] = useState('');
  const [draftTranslation, setDraftTranslation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const handleAnalyze = async () => {
    if (!sourceText.trim()) {
      setError('Please enter source text to compare.');
      return;
    }
    setLoading(true);
    setError('');
    setSelectedIdx(null);
    try {
      const res = await apiFetch<ComparisonResult>('/api/ai/compare', {
        method: 'POST',
        body: JSON.stringify({
          sourceText,
          sourceLang,
          targetLang,
          draftTranslation: draftTranslation.trim() || undefined,
        }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Translation Comparison Lab"
        description="Compare translation alternatives side-by-side, inspect missing meaning or inconsistent terms in your draft, and verify glossary adherence."
      />

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Source language</label>
          <LanguageSelect value={sourceLang} onChange={setSourceLang} includeAuto className="w-52" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Target language</label>
          <LanguageSelect value={targetLang} onChange={setTargetLang} className="w-52" />
        </div>
        <button
          onClick={handleAnalyze}
          disabled={loading}
          className="ml-auto inline-flex items-center gap-2 px-5 h-10 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-50"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{loading ? 'Analyzing...' : 'Compare translations'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Source text</label>
          <textarea
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            rows={5}
            placeholder="Enter the original passage..."
            className="w-full resize-none bg-transparent text-sm leading-relaxed focus:outline-none"
          />
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Your draft translation (optional, for quality audit)
          </label>
          <textarea
            value={draftTranslation}
            onChange={(e) => setDraftTranslation(e.target.value)}
            rows={5}
            placeholder="Paste an existing translation to check for missing meaning or terminology drift..."
            className="w-full resize-none bg-transparent text-sm leading-relaxed focus:outline-none"
          />
        </div>
      </div>

      {result && (
        <div className="space-y-6">
          <p className="text-sm text-slate-700 dark:text-slate-300">{result.summaryExplanation}</p>

          <div className="grid md:grid-cols-3 gap-4">
            {result.alternatives.map((alt, idx) => {
              const chosen = selectedIdx === idx;
              return (
                <div
                  key={alt.label}
                  className={`p-5 rounded-xl border flex flex-col justify-between gap-4 bg-white dark:bg-slate-900 ${
                    chosen ? 'border-teal-600 dark:border-teal-500' : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-teal-700 dark:text-teal-400">{alt.label}</h3>
                    <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                      {alt.translation}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{alt.strengths}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-500 leading-relaxed">{alt.contextNote}</p>
                  </div>
                  <button
                    onClick={async () => {
                      setSelectedIdx(idx);
                      const ok = await copyToClipboard(alt.translation);
                      notify(ok ? `Selected & copied "${alt.label}".` : 'Selected option.', 'success');
                    }}
                    className={`w-full py-2 px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                      chosen
                        ? 'bg-teal-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {chosen && <Check className="w-3.5 h-3.5" />}
                    <span>{chosen ? 'Preferred translation' : 'Select & copy'}</span>
                  </button>
                </div>
              );
            })}
          </div>

          {(result.draftAnalysis || result.glossaryCompliance.length > 0) && (
            <div className="grid md:grid-cols-2 gap-4">
              {result.draftAnalysis && (
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Draft quality review</h3>
                  <div className="space-y-1 text-sm">
                    <p className="text-xs font-medium text-slate-500">Missing meaning</p>
                    {result.draftAnalysis.missingMeaning.length > 0 ? (
                      <ul className="list-disc pl-5 text-slate-700 dark:text-slate-300 space-y-1">
                        {result.draftAnalysis.missingMeaning.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-slate-600 dark:text-slate-400">No significant omissions detected.</p>
                    )}
                  </div>
                  <div className="space-y-1 text-sm">
                    <p className="text-xs font-medium text-slate-500">Inconsistent terminology</p>
                    {result.draftAnalysis.inconsistentTerms.length > 0 ? (
                      <ul className="list-disc pl-5 text-slate-700 dark:text-slate-300 space-y-1">
                        {result.draftAnalysis.inconsistentTerms.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-slate-600 dark:text-slate-400">Terminology appears consistent.</p>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {result.draftAnalysis.suggestedImprovements}
                  </p>
                </div>
              )}

              {result.glossaryCompliance.length > 0 && (
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Glossary compliance</h3>
                  <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {result.glossaryCompliance.map((g) => (
                      <li key={g.term} className="py-2 flex items-center justify-between gap-2">
                        <span>
                          {g.term} → <strong>{g.preferred}</strong>
                        </span>
                        <span className={`text-xs font-medium ${g.respected ? 'text-teal-700 dark:text-teal-400' : 'text-amber-700 dark:text-amber-400'}`}>
                          {g.respected ? 'Matched' : 'Missing'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
