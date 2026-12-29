import { Copy, Download, Loader2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch, copyToClipboard, downloadTextFile } from '../lib/api';
import { getLanguageName } from '../shared/languages';

interface OcrResult {
  filename: string;
  targetLang: string;
  extractedText: string;
  translatedText: string;
  detectedLangName: string;
  readability: 'clear' | 'partial' | 'unreadable';
  qualityNote: string;
  regions: Array<{ text: string; top: number; left: number; width: number; height: number }>;
}

export function ImageOcrPage() {
  const { notify } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [targetLang, setTargetLang] = useState('en');
  const [showRegions, setShowRegions] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<OcrResult | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFile = (next: File | undefined) => {
    if (!next) return;
    setError('');
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(next.type)) {
      setError('Only JPG, JPEG, PNG, and WEBP images are supported.');
      return;
    }
    if (next.size > 8 * 1024 * 1024) {
      setError('Image exceeds the 8 MB limit.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setPreviewUrl(URL.createObjectURL(next));
    setResult(null);
  };

  const handleExtract = async () => {
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const form = new FormData();
      form.append('image', file);
      form.append('targetLang', targetLang);
      const res = await apiFetch<OcrResult>('/api/ai/ocr', { method: 'POST', body: form });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image OCR failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Image Translator — OCR"
        description="Upload photographs, signs, menus, or scanned sheets (JPG, PNG, WEBP up to 8 MB) to extract text, detect regions, and translate."
      />

      <div className="flex flex-wrap items-end gap-4">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <button
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 px-4 h-10 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Upload className="w-4 h-4" />
          <span>{file ? 'Change image' : 'Upload image'}</span>
        </button>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block">Translate to</label>
          <LanguageSelect value={targetLang} onChange={setTargetLang} className="w-56" />
        </div>

        <button
          onClick={handleExtract}
          disabled={!file || loading}
          className="ml-auto inline-flex items-center gap-2 px-5 h-10 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-50"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{loading ? 'Reading image...' : 'Extract & translate'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {previewUrl && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate">{file?.name}</span>
              {result && result.regions.length > 0 && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={showRegions}
                    onChange={(e) => setShowRegions(e.target.checked)}
                    className="accent-teal-600"
                  />
                  <span>Highlight regions</span>
                </label>
              )}
            </div>
            <div className="relative rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-950">
              <img src={previewUrl} alt="Uploaded preview for OCR" className="w-full h-auto block" />
              {showRegions &&
                result?.regions.map((r, i) => (
                  <div
                    key={i}
                    title={r.text}
                    style={{
                      top: `${Math.max(0, Math.min(95, r.top))}%`,
                      left: `${Math.max(0, Math.min(95, r.left))}%`,
                      width: `${Math.max(4, Math.min(100 - r.left, r.width))}%`,
                      height: `${Math.max(4, Math.min(100 - r.top, r.height))}%`,
                    }}
                    className="absolute border-2 border-teal-500 bg-teal-500/10 rounded pointer-events-none"
                  />
                ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            {result ? (
              <>
                {result.readability !== 'clear' && (
                  <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
                    Readability: {result.readability} — {result.qualityNote}
                  </div>
                )}

                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Extracted text ({result.detectedLangName})
                    </h3>
                    <button
                      onClick={async () => {
                        const ok = await copyToClipboard(result.extractedText);
                        notify(ok ? 'Extracted text copied.' : 'Copy failed.', ok ? 'success' : 'error');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-navy-900"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {result.extractedText || 'No readable text detected.'}
                  </p>
                </div>

                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-medium text-teal-700 dark:text-teal-400">
                      Translation ({getLanguageName(result.targetLang)})
                    </h3>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={async () => {
                          const ok = await copyToClipboard(result.translatedText);
                          notify(ok ? 'Translation copied.' : 'Copy failed.', ok ? 'success' : 'error');
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </button>
                      <button
                        onClick={() => downloadTextFile(result.translatedText, `ocr-${result.targetLang}.txt`)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-900 dark:text-white whitespace-pre-wrap leading-relaxed">
                    {result.translatedText || '—'}
                  </p>
                </div>
              </>
            ) : (
              <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-500 dark:text-slate-400">
                Click &ldquo;Extract &amp; translate&rdquo; to process this image.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
