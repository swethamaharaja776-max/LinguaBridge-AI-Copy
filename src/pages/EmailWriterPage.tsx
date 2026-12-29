import { Copy, Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch, copyToClipboard, downloadTextFile } from '../lib/api';

const EMAIL_MODES = [
  { id: 'email', label: 'Write email' },
  { id: 'email-reply', label: 'Draft reply' },
  { id: 'email-subject', label: 'Subject lines' },
  { id: 'message', label: 'Short message' },
  { id: 'translate-tone', label: 'Translate email' },
  { id: 'grammar', label: 'Proofread' },
] as const;

export function EmailWriterPage() {
  const { notify } = useApp();
  const [mode, setMode] = useState<(typeof EMAIL_MODES)[number]['id']>('email');
  const [targetLang, setTargetLang] = useState('en');
  const [tone, setTone] = useState('professional');
  const [recipient, setRecipient] = useState('');
  const [inputText, setInputText] = useState('');
  const [subjectLine, setSubjectLine] = useState('');
  const [outputText, setOutputText] = useState('');
  const [alternateSubjects, setAlternateSubjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGenerate = async () => {
    if (!inputText.trim()) {
      setError('Please describe your email or paste the incoming message.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{
        subjectLine?: string;
        output: string;
        alternateSubjects?: string[];
      }>('/api/ai/writing', {
        method: 'POST',
        body: JSON.stringify({
          mode,
          text: inputText,
          targetLang,
          tone,
          recipient: recipient.trim() || undefined,
        }),
      });
      setSubjectLine(res.subjectLine || '');
      setOutputText(res.output || '');
      setAlternateSubjects(res.alternateSubjects || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate email.');
    } finally {
      setLoading(false);
    }
  };

  const fullCopyText = subjectLine ? `Subject: ${subjectLine}\n\n${outputText}` : outputText;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Email & Message Writer"
        description="Draft professional emails, multilingual replies, concise messages, and clear subject lines with tone control."
      />

      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
        {EMAIL_MODES.map((m) => (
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

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Language</label>
          <LanguageSelect value={targetLang} onChange={setTargetLang} className="w-full" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Tone</label>
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          >
            {['professional', 'formal', 'friendly', 'casual', 'diplomatic', 'urgent'].map((t) => (
              <option key={t} value={t}>
                {t[0].toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Recipient (optional)</label>
          <input
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="e.g., Hiring Manager, Client Team"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col gap-4">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            rows={10}
            placeholder={
              mode === 'email-reply'
                ? 'Paste the received email and briefly state how you want to respond...'
                : mode === 'translate-tone'
                  ? 'Paste the email you want translated with tone preserved...'
                  : 'Describe the purpose, key points, and desired call to action...'
            }
            className="w-full resize-none bg-transparent text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="self-end inline-flex items-center gap-2 px-5 h-10 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-60 transition-colors"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? 'Drafting...' : 'Generate draft'}</span>
          </button>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col gap-3">
          {error ? (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          ) : (
            <>
              {subjectLine && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Subject</label>
                  <input
                    value={subjectLine}
                    onChange={(e) => setSubjectLine(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-medium"
                  />
                </div>
              )}
              <textarea
                value={outputText}
                onChange={(e) => setOutputText(e.target.value)}
                rows={subjectLine ? 8 : 10}
                placeholder="Generated email or message will appear here..."
                className="w-full resize-none bg-transparent text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              {outputText && (
                <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    onClick={async () => {
                      const ok = await copyToClipboard(fullCopyText);
                      notify(ok ? 'Draft copied.' : 'Copy failed.', ok ? 'success' : 'error');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                  <button
                    onClick={() => downloadTextFile(fullCopyText, `linguabridge-email-${targetLang}.txt`)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download TXT</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {alternateSubjects.length > 0 && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Alternate subject lines</h3>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {alternateSubjects.map((s, idx) => (
              <li key={idx} className="py-2 flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-800 dark:text-slate-200">{s}</span>
                <button
                  onClick={() => setSubjectLine(s)}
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
  );
}
