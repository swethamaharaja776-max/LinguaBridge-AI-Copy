import { Download, Loader2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch, downloadTextFile } from '../lib/api';
import { getLanguageName, TRANSLATION_TONES, type TranslationTone } from '../shared/languages';
import type { SubtitleCue } from '../shared/types';

const SAMPLE_SRT = `1
00:00:01,000 --> 00:00:04,200
Welcome to LinguaBridge AI.

2
00:00:04,500 --> 00:00:08,100
We translate subtitles while preserving every timestamp exactly.`;

export function SubtitlePage() {
  const { notify } = useApp();
  const [srtInput, setSrtInput] = useState(SAMPLE_SRT);
  const [filename, setFilename] = useState('subtitles.srt');
  const [targetLang, setTargetLang] = useState('ta');
  const [tone, setTone] = useState<TranslationTone>('standard');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [translatedSrt, setTranslatedSrt] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.srt') && !file.name.toLowerCase().endsWith('.txt')) {
      setError('Please upload a valid .srt subtitle file.');
      return;
    }
    const text = await file.text();
    setFilename(file.name);
    setSrtInput(text);
    setCues([]);
    setTranslatedSrt('');
    setError('');
  };

  const handleTranslate = async () => {
    if (!srtInput.trim()) {
      setError('Please upload or paste SRT subtitle content.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{
        cueCount: number;
        cues: SubtitleCue[];
        translatedSrt: string;
      }>('/api/ai/subtitle', {
        method: 'POST',
        body: JSON.stringify({ srtContent: srtInput, targetLang, tone }),
      });
      setCues(res.cues);
      setTranslatedSrt(res.translatedSrt);
      notify(`Translated ${res.cueCount} subtitle cues with timestamps locked.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Subtitle translation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subtitle Translator (SRT)"
        description="Translate SubRip (.srt) files in batches while keeping cue numbers and exact timestamps strictly untouched."
        actions={
          <>
            <input
              ref={inputRef}
              type="file"
              accept=".srt,.txt"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files?.[0])}
            />
            <button
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Upload className="w-4 h-4" />
              <span>Upload SRT</span>
            </button>
            {translatedSrt && (
              <button
                onClick={() =>
                  downloadTextFile(
                    translatedSrt,
                    `${filename.replace(/\.srt$/i, '')}.${targetLang}.srt`,
                    'text/plain;charset=utf-8'
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-teal-600 text-white rounded-lg hover:bg-teal-700"
              >
                <Download className="w-4 h-4" />
                <span>Export SRT</span>
              </button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Target language</label>
          <LanguageSelect value={targetLang} onChange={setTargetLang} className="w-56" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Tone</label>
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value as TranslationTone)}
            className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          >
            {TRANSLATION_TONES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={handleTranslate}
          disabled={loading}
          className="ml-auto inline-flex items-center gap-2 px-5 h-10 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-50"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{loading ? 'Translating cues...' : 'Translate subtitles'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Input SRT ({filename})</span>
          <span>Cue indices and HH:MM:SS,mmm timestamps remain locked</span>
        </div>
        <textarea
          value={srtInput}
          onChange={(e) => setSrtInput(e.target.value)}
          rows={7}
          className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs leading-relaxed"
        />
      </div>

      {cues.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4 font-medium w-14">#</th>
                <th className="py-3 px-4 font-medium w-56">Timestamp (locked)</th>
                <th className="py-3 px-4 font-medium">Original</th>
                <th className="py-3 px-4 font-medium">Translated ({getLanguageName(targetLang)})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {cues.map((c) => (
                <tr key={c.index}>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">{c.index}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {c.timestamp}
                  </td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{c.text}</td>
                  <td className="py-3 px-4 font-medium text-navy-900 dark:text-teal-300 whitespace-pre-wrap">
                    {c.translatedText}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
