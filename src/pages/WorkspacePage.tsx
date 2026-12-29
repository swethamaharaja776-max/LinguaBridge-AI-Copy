import { Download, Search, Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiDownload, apiFetch, formatBytes, formatRelativeDate } from '../lib/api';
import { getLanguageName } from '../shared/languages';
import type {
  ActivityRecord,
  ChatConversation,
  DocumentRecord,
  SavedWord,
  TranslationRecord,
  VoiceHistoryRecord,
} from '../shared/types';

type Tab = 'translations' | 'favourites' | 'words' | 'documents' | 'voice' | 'chats' | 'activity';

export function WorkspacePage() {
  const { notify, navigate } = useApp();
  const [tab, setTab] = useState<Tab>('translations');
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [translations, setTranslations] = useState<TranslationRecord[]>([]);
  const [words, setWords] = useState<SavedWord[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [voice, setVoice] = useState<VoiceHistoryRecord[]>([]);
  const [chats, setChats] = useState<ChatConversation[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [t, w, d, v, c, a] = await Promise.all([
        apiFetch<{ items: TranslationRecord[] }>('/api/workspace/translations'),
        apiFetch<{ items: SavedWord[] }>('/api/workspace/words'),
        apiFetch<{ items: DocumentRecord[] }>('/api/workspace/documents'),
        apiFetch<{ items: VoiceHistoryRecord[] }>('/api/workspace/voice'),
        apiFetch<{ items: ChatConversation[] }>('/api/workspace/conversations'),
        apiFetch<{ items: ActivityRecord[] }>('/api/workspace/activities'),
      ]);
      setTranslations(t.items);
      setWords(w.items);
      setDocuments(d.items);
      setVoice(v.items);
      setChats(c.items);
      setActivities(a.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load workspace.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sortItems = <T extends { createdAt: string }>(arr: T[]): T[] => {
    return [...arr].sort((a, b) =>
      sortOrder === 'newest'
        ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        : new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  };

  const q = search.trim().toLowerCase();

  const toggleFav = async (item: TranslationRecord) => {
    await apiFetch(`/api/workspace/translations/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ favourite: !item.favourite }),
    });
    setTranslations((prev) => prev.map((x) => (x.id === item.id ? { ...x, favourite: !x.favourite } : x)));
  };

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'translations', label: 'Translations' },
    { id: 'favourites', label: 'Favourites' },
    { id: 'words', label: 'Saved Words' },
    { id: 'documents', label: 'Documents' },
    { id: 'voice', label: 'Voice History' },
    { id: 'chats', label: 'Chats' },
    { id: 'activity', label: 'Activity' },
  ];

  const displayedTx = sortItems(
    translations.filter((t) => {
      if (tab === 'favourites' && !t.favourite) return false;
      if (!q) return true;
      return t.sourceText.toLowerCase().includes(q) || t.translatedText.toLowerCase().includes(q);
    })
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personal Workspace"
        description="Search, filter, sort, manage, and export every saved record belonging to your account."
        actions={
          <button
            onClick={() =>
              apiDownload('/api/workspace/export', undefined, 'linguabridge-workspace-export.json').catch(() =>
                notify('Export failed.', 'error')
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-4 h-4" />
            <span>Export JSON</span>
          </button>
        }
      />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-950 text-navy-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search records..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-lg bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : tab === 'translations' || tab === 'favourites' ? (
        displayedTx.length === 0 ? (
          <EmptyState
            title={tab === 'favourites' ? 'No favourite translations yet' : 'No translations saved'}
            description="Run translations in the AI Translator to build your searchable personal archive."
            actionLabel="Open Translator"
            onAction={() => navigate('translate')}
          />
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
            {displayedTx.map((t) => (
              <div key={t.id} className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {getLanguageName(t.detectedLang || t.sourceLang)} → {getLanguageName(t.targetLang)} · {t.tone} ·{' '}
                    {formatRelativeDate(t.createdAt)}
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-2">{t.sourceText}</p>
                  <p className="text-sm font-medium text-navy-900 dark:text-teal-300 line-clamp-2">
                    {t.translatedText}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => toggleFav(t)}
                    aria-label="Toggle favourite"
                    className={`p-1.5 rounded-lg ${
                      t.favourite ? 'text-amber-500' : 'text-slate-400 hover:text-amber-500'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${t.favourite ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/workspace/translations/${t.id}`, { method: 'DELETE' });
                      setTranslations((prev) => prev.filter((x) => x.id !== t.id));
                    }}
                    aria-label="Delete translation"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'words' ? (
        words.length === 0 ? (
          <EmptyState
            title="No saved words"
            description="Bookmark vocabulary items from the Smart Dictionary."
            actionLabel="Open Dictionary"
            onAction={() => navigate('dictionary')}
          />
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
            {sortItems(words.filter((w) => !q || w.word.toLowerCase().includes(q) || w.translation.toLowerCase().includes(q))).map((w) => (
              <div key={w.id} className="p-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-navy-900 dark:text-white">
                    {w.word} <span className="font-normal text-teal-700 dark:text-teal-400">→ {w.translation}</span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {w.partOfSpeech} · {w.pronunciation} · {w.meaning}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/workspace/words/${w.id}`, { method: 'DELETE' });
                    setWords((prev) => prev.filter((x) => x.id !== w.id));
                  }}
                  aria-label="Remove saved word"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )
      ) : tab === 'documents' ? (
        documents.length === 0 ? (
          <EmptyState
            title="No uploaded documents yet"
            description="Translated PDF, DOCX, and TXT files will be logged here."
            actionLabel="Translate Document"
            onAction={() => navigate('documents')}
          />
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
            {sortItems(documents).map((d) => (
              <div key={d.id} className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{d.filename}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {d.fileType.toUpperCase()} · {formatBytes(d.fileSizeBytes)} · {d.pagesCount} pages/sections ·{' '}
                    {getLanguageName(d.targetLang)} · {formatRelativeDate(d.createdAt)}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{d.translatedPreview}</p>
                </div>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/workspace/documents/${d.id}`, { method: 'DELETE' });
                    setDocuments((prev) => prev.filter((x) => x.id !== d.id));
                  }}
                  aria-label="Delete document record"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )
      ) : tab === 'voice' ? (
        voice.length === 0 ? (
          <EmptyState
            title="No voice history"
            description="Your spoken translations will appear here."
            actionLabel="Open Voice Translator"
            onAction={() => navigate('voice')}
          />
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
            {sortItems(voice).map((v) => (
              <div key={v.id} className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 tabular-nums">
                    Speaker {v.speaker} · {getLanguageName(v.sourceLang)} → {getLanguageName(v.targetLang)} ·{' '}
                    {formatRelativeDate(v.createdAt)}
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{v.sourceText}</p>
                  <p className="text-sm font-medium text-teal-700 dark:text-teal-400">{v.translatedText}</p>
                </div>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/workspace/voice/${v.id}`, { method: 'DELETE' });
                    setVoice((prev) => prev.filter((x) => x.id !== v.id));
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )
      ) : tab === 'chats' ? (
        chats.length === 0 ? (
          <EmptyState
            title="No chat history"
            description="Conversations with the multilingual AI assistant are stored here."
            actionLabel="Open AI Assistant"
            onAction={() => navigate('chat')}
          />
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
            {sortItems(chats).map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{c.title}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {c.mode} · {c.messages.length} messages · {formatRelativeDate(c.updatedAt)}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/workspace/conversations/${c.id}`, { method: 'DELETE' });
                    setChats((prev) => prev.filter((x) => x.id !== c.id));
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
          {activities.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No recorded activity yet.</p>
          ) : (
            activities.map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs text-slate-400 capitalize w-20 shrink-0">{a.kind}</span>
                  <span className="text-slate-800 dark:text-slate-200 truncate">{a.summary}</span>
                </div>
                <span className="text-xs text-slate-400 tabular-nums shrink-0">
                  {formatRelativeDate(a.createdAt)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
