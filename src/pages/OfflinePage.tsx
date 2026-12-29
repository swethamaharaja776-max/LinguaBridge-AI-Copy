import { Download, Search, Trash2, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { OFFLINE_PHRASE_PACKS, type OfflinePhrasePack } from '../shared/languages';

const STORAGE_KEY = 'lb_offline_packs_v1';

function readInstalled(): Record<string, OfflinePhrasePack> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function OfflinePage() {
  const { notify } = useApp();
  const [installed, setInstalled] = useState<Record<string, OfflinePhrasePack>>(readInstalled);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [selectedPackId, setSelectedPackId] = useState<string>('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const persist = (next: Record<string, OfflinePhrasePack>) => {
    setInstalled(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      notify('Browser storage limit reached.', 'error');
    }
  };

  const installPack = (pack: OfflinePhrasePack) => {
    persist({ ...installed, [pack.id]: pack });
    setSelectedPackId(pack.id);
    notify(`Installed ${pack.targetName} offline phrasebook pack.`, 'success');
  };

  const removePack = (id: string) => {
    const next = { ...installed };
    delete next[id];
    persist(next);
    if (selectedPackId === id) setSelectedPackId('');
    notify('Offline pack removed.', 'info');
  };

  const installedList = Object.values(installed);
  const activePack = installed[selectedPackId] || installedList[0] || null;
  const q = query.trim().toLowerCase();
  const matchingPhrases = activePack
    ? activePack.phrases.filter(
        (p) =>
          !q ||
          p.en.toLowerCase().includes(q) ||
          p.translated.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Offline Translation Packs"
        description="Download compact bilingual phrasebook packs directly to your browser for genuine offline lookup. Cloud AI features (free-form translation, OCR, PDF, chat, and TTS) require an internet connection."
      />

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-3 text-sm">
        {isOnline ? (
          <Wifi className="w-4 h-4 text-teal-600 shrink-0" />
        ) : (
          <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
        )}
        <span className="text-slate-700 dark:text-slate-300">
          {isOnline
            ? 'Connected — Cloud AI translation and pack downloads are available.'
            : 'Offline — You can search installed phrasebook packs below without internet access.'}
        </span>
      </div>

      {/* Installed Packs & Local Lookup */}
      {installedList.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-navy-900 dark:text-white">
              Local phrasebook lookup
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activePack?.id || ''}
                onChange={(e) => setSelectedPackId(e.target.value)}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium"
              >
                {installedList.map((p) => (
                  <option key={p.id} value={p.id}>
                    English ↔ {p.targetName}
                  </option>
                ))}
              </select>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search phrases..."
                  className="h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs w-52"
                />
              </div>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
            {matchingPhrases.map((p, idx) => (
              <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-medium text-slate-900 dark:text-white">{p.en}</span>
                  <span className="text-xs text-slate-400 ml-2">{p.category}</span>
                </div>
                <div className="sm:text-right">
                  <p className="font-medium text-teal-700 dark:text-teal-400">{p.translated}</p>
                  {p.transliteration && <p className="font-mono text-xs text-slate-400">{p.transliteration}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Available Packs */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Available language packs
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {OFFLINE_PHRASE_PACKS.map((pack) => {
            const isInstalled = Boolean(installed[pack.id]);
            return (
              <div
                key={pack.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-navy-900 dark:text-white">
                      {pack.targetName}
                    </h3>
                    <span className="font-mono text-xs text-slate-400">{pack.sizeLabel}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {pack.nativeName} · {pack.phrases.length} phrases
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-1">{pack.description}</p>
                </div>
                {isInstalled ? (
                  <button
                    onClick={() => removePack(pack.id)}
                    className="w-full py-2 px-3 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove pack</span>
                  </button>
                ) : (
                  <button
                    onClick={() => installPack(pack)}
                    disabled={!isOnline}
                    className="w-full py-2 px-3 rounded-lg bg-navy-900 dark:bg-teal-600 text-white text-xs font-medium hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download pack</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
