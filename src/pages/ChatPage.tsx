import { Copy, Loader2, Plus, Send, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { InlineAudioPlayer, LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch, copyToClipboard } from '../lib/api';
import type { ChatConversation, ChatMessage } from '../shared/types';

const CHAT_MODES = [
  { id: 'general', label: 'General' },
  { id: 'translate', label: 'Translate' },
  { id: 'explain', label: 'Explain' },
  { id: 'summarize', label: 'Summarize' },
  { id: 'grammar', label: 'Grammar' },
] as const;

export function ChatPage() {
  const { notify } = useApp();
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [mode, setMode] = useState<(typeof CHAT_MODES)[number]['id']>('general');
  const [replyLang, setReplyLang] = useState('auto');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = async () => {
    try {
      const res = await apiFetch<{ items: ChatConversation[] }>('/api/workspace/conversations');
      setConversations(res.items);
    } catch {
      // ignore initial error
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const selectConversation = (conv: ChatConversation) => {
    setActiveId(conv.id);
    setMessages(conv.messages || []);
    setError('');
  };

  const startNewChat = () => {
    setActiveId(null);
    setMessages([]);
    setInput('');
    setError('');
  };

  const deleteConversation = async (id: string) => {
    try {
      await apiFetch(`/api/workspace/conversations/${id}`, { method: 'DELETE' });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) {
        startNewChat();
      }
      notify('Conversation deleted.', 'info');
    } catch {
      notify('Could not delete conversation.', 'error');
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setError('');
    setInput('');
    const userMsg: ChatMessage = {
      id: `tmp_u_${Date.now()}`,
      role: 'user',
      content: text,
      mode,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setSending(true);
    try {
      const res = await apiFetch<{ reply: string; conversationId?: string }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeId || undefined,
          message: text,
          mode,
          replyLang,
          history: messages.slice(-12).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const assistantMsg: ChatMessage = {
        id: `tmp_a_${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        mode,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      if (res.conversationId) {
        setActiveId(res.conversationId);
        loadConversations();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Multilingual AI Assistant"
        description="Converse in any supported language. Replies automatically match your language unless you choose a specific reply language."
        actions={
          <button
            onClick={startNewChat}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500"
          >
            <Plus className="w-4 h-4" />
            <span>New chat</span>
          </button>
        }
      />

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Conversation History List */}
        <aside className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2 max-h-[600px] overflow-y-auto">
          <p className="px-2 pt-1 text-xs font-medium text-slate-500 dark:text-slate-400">History</p>
          {conversations.length === 0 ? (
            <p className="px-2 py-4 text-xs text-slate-400">Your saved conversations will appear here.</p>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                  activeId === c.id
                    ? 'bg-slate-100 dark:bg-slate-800 text-navy-900 dark:text-white font-medium'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
                onClick={() => selectConversation(c)}
              >
                <span className="truncate flex-1">{c.title}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteConversation(c.id);
                  }}
                  aria-label="Delete conversation"
                  className="opacity-60 group-hover:opacity-100 text-slate-400 hover:text-red-600 p-0.5 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </aside>

        {/* Active Chat Panel */}
        <section className="lg:col-span-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-[620px] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full">
              {CHAT_MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    mode === m.id
                      ? 'bg-white dark:bg-slate-950 text-navy-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">Reply in:</span>
              <LanguageSelect value={replyLang} onChange={setReplyLang} includeAuto className="h-9 text-xs" />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-3 text-slate-500 dark:text-slate-400 px-4">
                <p className="text-base font-medium text-slate-800 dark:text-slate-200">
                  Ask in Tamil, Hindi, French, Spanish, Japanese, English, or any supported language.
                </p>
                <p className="text-sm max-w-md">
                  Try asking to translate an idiom, explain a grammar rule, proofread a paragraph, or summarize meeting notes.
                </p>
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                    m.role === 'user'
                      ? 'bg-navy-900 dark:bg-teal-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.role === 'assistant' && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={async () => {
                          const ok = await copyToClipboard(m.content);
                          notify(ok ? 'Response copied.' : 'Copy failed.', ok ? 'success' : 'error');
                        }}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </button>
                      <InlineAudioPlayer
                        text={m.content}
                        languageCode={replyLang === 'auto' ? 'en' : replyLang}
                        compact
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-xl px-4 py-3 bg-slate-100 dark:bg-slate-800 text-sm text-slate-500 inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Write your message in any language..."
              className="flex-1 h-11 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:border-teal-600"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="h-11 px-4 rounded-lg bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50 inline-flex items-center gap-1.5 text-sm font-medium shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
