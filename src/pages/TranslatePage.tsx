import {
  ArrowLeftRight,
  Copy,
  Download,
  GitCompare,
  Loader2,
  Share2,
  Star,
} from 'lucide-react';
import { useState } from 'react';
import { InlineAudioPlayer, LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch, copyToClipboard, downloadTextFile } from '../lib/api';
import {
  getLanguageName,
  isRtlLanguage,
  TRANSLATION_TONES,
  type TranslationTone,
  type TtsVoiceId,
} from '../shared/languages';

export function TranslatePage() {
  const { user, notify, navigate } = useApp();
  const [sourceLang, setSourceLang] = useState(user?.preferences.defaultSourceLang || 'auto');
  const [targetLang, setTargetLang] = useState(user?.preferences.defaultTargetLang || 'ta');
  const [tone, setTone] = useState<TranslationTone>('standard');
  const [contextNote, setContextNote] = useState('');
  const [applyGlossary, setApplyGlossary] = useState(user?.preferences.glossaryAutoApply ?? true);
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [detectedLangName, setDetectedLangName] = useState('');
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [explanation, setExplanation] = useState('');
  const [appliedGlossary, setAppliedGlossary] = useState<Array<{ term: string; preferred: string }>>([]);
  const [chunksCount, setChunksCount] = useState(1);
  const [recordId, setRecordId] = useState<string | undefined>();
  const [favourite, setFavourite] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSwap = () => {
    if (sourceLang === 'auto') {
      setSourceLang(targetLang);
      setTargetLang('en');
    } else {
      const prev = sourceLang;
      setSourceLang(targetLang);
      setTargetLang(prev);
    }
    if (outputText) {
      setInputText(outputText);
      setOutputText('');
      setAlternatives([]);
      setExplanation('');
      setAppliedGlossary([]);
      setRecordId(undefined);
      setFavourite(false);
    }
  };

  const handleTranslate = async () => {
    if (!inputText.trim()) {
      setError('Please enter text to translate.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{
        detectedLang: string;
        detectedLangName: string;
        translation: string;
        alternatives: string[];
        explanation: string;
        chunksCount: number;
        appliedGlossary: Array<{ term: string; preferred: string }>;
        recordId?: string;
      }>('/api/ai/translate', {
        method: 'POST',
        body: JSON.stringify({
          text: inputText,
          sourceLang,
          targetLang,
          tone,
          contextNote: contextNote.trim() || undefined,
          applyGlossary,
          saveToHistory: true,
        }),
      });
      setOutputText(res.translation);
      setDetectedLangName(res.detectedLangName);
      setAlternatives(res.alternatives || []);
      setExplanation(res.explanation || '');
      setAppliedGlossary(res.appliedGlossary || []);
      setChunksCount(res.chunksCount || 1);
      setRecordId(res.recordId);
      setFavourite(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setLoading(false);
    }
  };

  const toggleFavourite = async () => {
    if (!recordId) return;
    try {
      const next = !favourite;
      await apiFetch(`/api/workspace/translations/${recordId}`, {
        method: 'PATCH',
        body: JSON.stringify({ favourite: next }),
      });
      setFavourite(next);
      notify(next ? 'Saved to favourites.' : 'Removed from favourites.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update favourite.', 'error');
    }
  };

  const handleShare = async () => {
    if (!outputText) return;
    const payload = `Source (${detectedLangName || getLanguageName(sourceLang)}):\n${inputText}\n\nTranslation (${getLanguageName(targetLang)} · ${tone}):\n${outputText}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'LinguaBridge AI Translation', text: payload });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    const ok = await copyToClipboard(payload);
    notify(ok ? 'Translation copied for sharing.' : 'Could not share translation.', ok ? 'success' : 'error');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Translation Engine"
        description="Context-aware translation with automatic language detection, tone registers, long-text chunking, and automatic glossary enforcement."
        actions={
          <button
            onClick={() => navigate('compare')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <GitCompare className="w-4 h-4" />
            <span>Comparison Lab</span>
          </button>
        }
      />

      {/* Tone Selector & Options */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full">
          {TRANSLATION_TONES.map((t) => (
            <button
              key={t.id}
              onClick={() => setTone(t.id)}
              title={t.description}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tone === t.id
                  ? 'bg-white dark:bg-slate-950 text-navy-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={applyGlossary}
            onChange={(e) => setApplyGlossary(e.target.checked)}
            className="w-4 h-4 accent-teal-600 rounded"
          />
          <span>Apply My Glossary</span>
        </label>
      </div>

      {/* Main Editor */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
          <LanguageSelect
            value={sourceLang}
            onChange={setSourceLang}
            includeAuto
            ariaLabel="Source language"
            className="flex-1 sm:max-w-xs"
          />
          <button
            onClick={handleSwap}
            aria-label="Swap languages"
            className="self-center h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
          <LanguageSelect
            value={targetLang}
            onChange={setTargetLang}
            ariaLabel="Target language"
            className="flex-1 sm:max-w-xs"
          />
          <button
            onClick={handleTranslate}
            disabled={loading}
            className="sm:ml-auto inline-flex items-center justify-center gap-2 px-5 h-10 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? 'Translating...' : 'Translate'}</span>
          </button>
        </div>

        <div className="grid lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-5 flex flex-col gap-3">
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              rows={9}
              dir={isRtlLanguage(sourceLang) ? 'rtl' : 'ltr'}
              placeholder="Enter sentences, paragraphs, or long text (automatically segmented into chunks above 3,200 characters)..."
              className="w-full resize-none bg-transparent text-base leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            <div className="space-y-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
              <input
                type="text"
                value={contextNote}
                onChange={(e) => setContextNote(e.target.value)}
                placeholder="Optional context (e.g., legal contract, university lecture, mobile UI button)"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
              />
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>
                  {inputText.length} / 24,000 chars
                  {inputText.length > 3200 ? ' · Chunked translation enabled' : ''}
                </span>
                {inputText && (
                  <button
                    onClick={() => {
                      setInputText('');
                      setOutputText('');
                      setAlternatives([]);
                      setExplanation('');
                      setAppliedGlossary([]);
                      setError('');
                    }}
                    className="hover:text-slate-900 dark:hover:text-white"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between gap-4 bg-slate-50/40 dark:bg-slate-950/30">
            <div
              dir={isRtlLanguage(targetLang) ? 'rtl' : 'ltr'}
              className="min-h-[210px] text-base leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap"
            >
              {error ? (
                <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              ) : outputText ? (
                outputText
              ) : (
                <span className="text-slate-400 dark:text-slate-500">
                  Translation output in {getLanguageName(targetLang)} will appear here.
                </span>
              )}
            </div>

            {outputText && (
              <div className="space-y-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {detectedLangName ? `Detected: ${detectedLangName}` : getLanguageName(sourceLang)}
                    {' → '}
                    {getLanguageName(targetLang)}
                    {chunksCount > 1 ? ` · ${chunksCount} chunks` : ''}
                  </span>
                  <InlineAudioPlayer
                    text={outputText}
                    languageCode={targetLang}
                    voice={(user?.preferences.voiceId as TtsVoiceId) || 'Kore'}
                    rate={user?.preferences.speechRate || 1}
                    compact
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={async () => {
                      const ok = await copyToClipboard(outputText);
                      notify(ok ? 'Copied translation.' : 'Copy failed.', ok ? 'success' : 'error');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                  <button
                    onClick={() => downloadTextFile(outputText, `translation-${targetLang}.txt`)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download TXT</span>
                  </button>
                  <button
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                  {recordId && (
                    <button
                      onClick={toggleFavourite}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        favourite
                          ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${favourite ? 'fill-current' : ''}`} />
                      <span>{favourite ? 'Favourited' : 'Favourite'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Applied Glossary, Alternatives & Nuance Explanation */}
      {(appliedGlossary.length > 0 || alternatives.length > 0 || explanation) && (
        <div className="grid md:grid-cols-2 gap-6">
          {(explanation || appliedGlossary.length > 0) && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              {explanation && (
                <div className="space-y-1.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Translation notes</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{explanation}</p>
                </div>
              )}
              {appliedGlossary.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Applied glossary terms</h3>
                  <ul className="space-y-1.5 text-sm">
                    {appliedGlossary.map((g) => (
                      <li key={g.term} className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
                        <span className="font-medium">{g.term}</span>
                        <span className="text-teal-700 dark:text-teal-400">{g.preferred}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {alternatives.length > 0 && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Alternative phrasings</h3>
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {alternatives.map((alt, idx) => (
                  <li key={idx} className="py-2.5 flex items-start justify-between gap-3">
                    <span className="text-sm text-slate-800 dark:text-slate-200" dir={isRtlLanguage(targetLang) ? 'rtl' : 'ltr'}>
                      {alt}
                    </span>
                    <button
                      onClick={() => setOutputText(alt)}
                      className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline shrink-0"
                    >
                      Use
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
