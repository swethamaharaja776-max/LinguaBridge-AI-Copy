import { Copy, Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch, copyToClipboard, downloadTextFile } from '../lib/api';

const WRITING_MODES = [
  { id: 'grammar', label: 'Grammar fix' },
  { id: 'spelling', label: 'Spelling fix' },
  { id: 'rewrite', label: 'Rewrite' },
  { id: 'improve', label: 'Improve flow' },
  { id: 'summarize', label: 'Summarize' },
  { id: 'tone', label: 'Tone convert' },
  { id: 'professional', label: 'Professional' },
  { id: 'academic', label: 'Academic' },
  { id: 'casual', label: 'Casual' },
  { id: 'formal', label: 'Formal' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'translate-tone', label: 'Translate + Tone' },
] as const;

export function WritingStudioPage() {
  const { notify } = useApp();
  const [mode, setMode] = useState<(typeof WRITING_MODES)[number]['id']>('grammar');
  const [targetLang, setTargetLang] = useState('en');
  const [tone, setTone] = useState('professional');
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [highlights, setHighlights] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRun = async () => {
    if (!inputText.trim()) {
      setError('Please enter text to process.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ output: string; highlights: string[] }>('/api/ai/writing', {
        method: 'POST',
        body: JSON.stringify({ mode, text: inputText, targetLang, tone }),
      });
      setOutputText(res.output || '');
      setHighlights(res.highlights || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Writing assistant request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Writing Studio"
        description="Correct grammar and spelling, rewrite sentences, summarize passages, and adapt writing tone across languages."
      />

      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
        {WRITING_MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === m.id
                ? 'bg-white dark:bg-slate-950 text-navy-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Output language</label>
          <LanguageSelect value={targetLang} onChange={setTargetLang} className="w-52" />
        </div>
        {(mode === 'tone' || mode === 'rewrite' || mode === 'translate-tone') && (
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Tone</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              {['professional', 'academic', 'formal', 'friendly', 'casual', 'persuasive'].map((t) => (
                <option key={t} value={t}>
                  {t[0].toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
          </div>
        )}
        <button
          onClick={handleRun}
          disabled={loading}
          className="ml-auto inline-flex items-center gap-2 px-5 h-10 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-60 transition-colors"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{loading ? 'Processing...' : 'Refine text'}</span>
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-3">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Source draft</label>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            rows={11}
            placeholder="Paste a sentence, paragraph, or draft to polish..."
            className="w-full resize-none bg-transparent text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Editable result</label>
            {outputText && (
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    const ok = await copyToClipboard(outputText);
                    notify(ok ? 'Copied result.' : 'Copy failed.', ok ? 'success' : 'error');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </button>
                <button
                  onClick={() => downloadTextFile(outputText, `writing-${mode}-${targetLang}.txt`)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </div>
            )}
          </div>
          {error ? (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          ) : (
            <textarea
              value={outputText}
              onChange={(e) => setOutputText(e.target.value)}
              rows={11}
              placeholder="Refined text will appear here and can be edited directly..."
              className="w-full resize-none bg-transparent text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
          )}
        </div>
      </div>

      {highlights.length > 0 && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Key changes &amp; improvements</h3>
          <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-400 list-disc pl-5">
            {highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
