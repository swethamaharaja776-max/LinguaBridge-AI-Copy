import { Download, FileText, Loader2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiDownload, apiFetch, downloadTextFile, formatBytes } from '../lib/api';
import { getLanguageName, TRANSLATION_TONES, type TranslationTone } from '../shared/languages';

interface DocResult {
  filename: string;
  fileType: 'pdf' | 'docx' | 'txt';
  fileSizeBytes: number;
  detectedLangName: string;
  targetLang: string;
  pagesCount: number;
  pages: Array<{ pageNumber: number; originalText: string; translatedText: string }>;
  fullTranslated: string;
}

export function DocumentsPage() {
  const { notify } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [targetLang, setTargetLang] = useState('ta');
  const [tone, setTone] = useState<TranslationTone>('standard');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DocResult | null>(null);
  const [activePage, setActivePage] = useState<number>(1);
  const [exportingDocx, setExportingDocx] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const acceptFile = (next: File | undefined) => {
    if (!next) return;
    setError('');
    const lower = next.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx') && !lower.endsWith('.txt')) {
      setError('Unsupported format. Please upload a PDF, DOCX, or TXT file.');
      return;
    }
    if (next.size > 12 * 1024 * 1024) {
      setError('File exceeds the 12 MB upload limit.');
      return;
    }
    setFile(next);
    setResult(null);
  };

  const handleTranslate = async () => {
    if (!file) {
      setError('Please select a document first.');
      return;
    }
    setProcessing(true);
    setError('');
    setResult(null);
    try {
      const form = new FormData();
      form.append('document', file);
      form.append('targetLang', targetLang);
      form.append('tone', tone);
      const res = await apiFetch<DocResult>('/api/ai/document', {
        method: 'POST',
        body: form,
      });
      setResult(res);
      setActivePage(1);
      notify(`Translated ${res.pagesCount} ${res.fileType === 'pdf' ? 'pages' : 'sections'}.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document translation failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleExportDocx = async () => {
    if (!result) return;
    setExportingDocx(true);
    try {
      await apiDownload(
        '/api/ai/document/export-docx',
        {
          filename: `${result.filename.replace(/\.[^.]+$/, '')}-${result.targetLang}.docx`,
          title: `${result.filename} (${getLanguageName(result.targetLang)})`,
          content: result.fullTranslated,
        },
        `translated-${result.targetLang}.docx`
      );
      notify('DOCX file downloaded.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'DOCX export failed.', 'error');
    } finally {
      setExportingDocx(false);
    }
  };

  const currentPageData = result?.pages.find((p) => p.pageNumber === activePage) || result?.pages[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Document Translator"
        description="Upload PDF (digital or scanned OCR), DOCX, or TXT files up to 12 MB. Every page is translated sequentially with headings and tables preserved where possible."
      />

      <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            acceptFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
          className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 p-8 text-center space-y-2 transition-colors bg-slate-50/50 dark:bg-slate-950/30"
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,text/plain"
            className="hidden"
            onChange={(e) => acceptFile(e.target.files?.[0])}
          />
          <Upload className="w-6 h-6 text-slate-400 mx-auto" />
          {file ? (
            <div className="space-y-1">
              <p className="text-sm font-medium text-navy-900 dark:text-white inline-flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-600" />
                <span>{file.name}</span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatBytes(file.size)} · Ready to process
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Drop a PDF, DOCX, or TXT file here, or click to browse
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Maximum size 12 MB · Scanned PDFs use multimodal OCR</p>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Target language</label>
            <LanguageSelect value={targetLang} onChange={setTargetLang} className="w-56" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Tone register</label>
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
            disabled={processing || !file}
            className="ml-auto inline-flex items-center gap-2 px-5 h-10 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-50 transition-colors"
          >
            {processing && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{processing ? 'Extracting & translating...' : 'Translate document'}</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>

      {result && currentPageData && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-slate-600 dark:text-slate-400">
              <strong className="text-slate-900 dark:text-white">{result.filename}</strong> · {result.detectedLangName} →{' '}
              {getLanguageName(result.targetLang)} · {result.pagesCount} {result.fileType === 'pdf' ? 'pages' : 'sections'}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportDocx}
                disabled={exportingDocx}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50"
              >
                {exportingDocx ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                <span>Download DOCX</span>
              </button>
              <button
                onClick={() =>
                  downloadTextFile(
                    result.fullTranslated,
                    `${result.filename.replace(/\.[^.]+$/, '')}-${result.targetLang}.txt`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download TXT</span>
              </button>
            </div>
          </div>

          {result.pages.length > 1 && (
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full">
              {result.pages.map((p) => (
                <button
                  key={p.pageNumber}
                  onClick={() => setActivePage(p.pageNumber)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md tabular-nums whitespace-nowrap shrink-0 ${
                    activePage === p.pageNumber
                      ? 'bg-white dark:bg-slate-950 text-navy-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {result.fileType === 'pdf' ? `Page ${p.pageNumber}` : `Section ${p.pageNumber}`}
                </button>
              ))}
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
              <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Original ({result.fileType === 'pdf' ? `Page ${currentPageData.pageNumber}` : `Section ${currentPageData.pageNumber}`})
              </h3>
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 dark:text-slate-200 max-h-[460px] overflow-y-auto">
                {currentPageData.originalText}
              </pre>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
              <h3 className="text-xs font-medium text-teal-700 dark:text-teal-400">
                Translated ({getLanguageName(result.targetLang)})
              </h3>
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-900 dark:text-white max-h-[460px] overflow-y-auto">
                {currentPageData.translatedText}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
