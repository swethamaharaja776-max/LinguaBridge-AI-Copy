import { AlertCircle, CheckCircle2, Info, Loader2, Pause, Play, RotateCcw, Square, Volume2, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../lib/api';
import { base64ToAudioBlob, speakWithBrowser, stopBrowserTts } from '../../lib/speech';
import { LANGUAGE_MAP, LANGUAGES, type TtsVoiceId } from '../../shared/languages';

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Something went wrong</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">{this.state.error.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:opacity-90 transition-opacity"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function ToastStack() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)]"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start gap-3 px-4 py-3 rounded-lg border text-sm shadow-sm transition-all bg-white dark:bg-slate-900 ${
            t.type === 'error'
              ? 'border-red-200 dark:border-red-900/60 text-red-900 dark:text-red-200'
              : t.type === 'success'
                ? 'border-teal-200 dark:border-teal-900/60 text-teal-900 dark:text-teal-200'
                : 'border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
          }`}
        >
          {t.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
          ) : t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-teal-600 dark:text-teal-400" />
          ) : (
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-500 dark:text-slate-400" />
          )}
          <span className="flex-1 leading-snug">{t.message}</span>
          <button
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function LanguageSelect({
  value,
  onChange,
  includeAuto = false,
  id,
  ariaLabel,
  className = '',
}: {
  value: string;
  onChange: (code: string) => void;
  includeAuto?: boolean;
  id?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const regions = ['Global', 'South Asia', 'Europe', 'East Asia', 'Middle East', 'Southeast Asia', 'Africa'] as const;
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-500 transition-colors ${className}`}
    >
      {includeAuto && <option value="auto">Auto-detect language</option>}
      {regions.map((region) => {
        const list = LANGUAGES.filter((l) => l.region === region);
        if (list.length === 0) return null;
        return (
          <optgroup key={region} label={region}>
            {list.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.nativeName})
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">{description}</p>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center space-y-3 bg-slate-50/50 dark:bg-slate-900/40">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-2 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function InlineAudioPlayer({
  text,
  languageCode,
  voice = 'Kore',
  rate = 1,
  compact = false,
}: {
  text: string;
  languageCode: string;
  voice?: TtsVoiceId;
  rate?: number;
  compact?: boolean;
}) {
  const { notify } = useApp();
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastTextRef = useRef<string>('');

  useEffect(() => {
    if (lastTextRef.current !== `${text}|${voice}|${languageCode}`) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
        setAudioUrl(null);
      }
      setPlaying(false);
      setPaused(false);
      lastTextRef.current = `${text}|${voice}|${languageCode}`;
    }
  }, [text, voice, languageCode, audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, [rate]);

  useEffect(() => {
    return () => {
      if (audioRef.current) audioRef.current.pause();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      stopBrowserTts();
    };
  }, [audioUrl]);

  const playGeneratedOrFallback = async () => {
    if (!text.trim()) return;
    if (audioRef.current && audioUrl) {
      audioRef.current.playbackRate = rate;
      await audioRef.current.play();
      setPlaying(true);
      setPaused(false);
      return;
    }
    setLoading(true);
    try {
      const bcp47 = LANGUAGE_MAP.get(languageCode)?.sttCode || languageCode;
      const res = await apiFetch<{ audioBase64: string; mimeType: string }>('/api/ai/tts', {
        method: 'POST',
        body: JSON.stringify({ text: text.slice(0, 2500), voice, languageCode: bcp47 }),
      });
      const blob = base64ToAudioBlob(res.audioBase64, res.mimeType || 'audio/wav');
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.playbackRate = rate;
      audio.onended = () => {
        setPlaying(false);
        setPaused(false);
      };
      audio.onpause = () => {
        if (!audio.ended) setPaused(true);
      };
      audioRef.current = audio;
      setAudioUrl(url);
      await audio.play();
      setPlaying(true);
      setPaused(false);
    } catch {
      // Honest fallback to browser speech synthesis if server TTS unavailable
      const utt = speakWithBrowser(text, languageCode, rate, () => {
        setPlaying(false);
        setPaused(false);
      });
      if (utt) {
        setPlaying(true);
        setPaused(false);
        notify('Playing using browser speech voice.', 'info');
      } else {
        notify('Audio playback is unavailable in this browser.', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const pauseOrResume = async () => {
    if (audioRef.current) {
      if (paused) {
        await audioRef.current.play();
        setPaused(false);
        setPlaying(true);
      } else {
        audioRef.current.pause();
        setPaused(true);
        setPlaying(false);
      }
    } else if (window.speechSynthesis) {
      if (paused) {
        window.speechSynthesis.resume();
        setPaused(false);
        setPlaying(true);
      } else {
        window.speechSynthesis.pause();
        setPaused(true);
        setPlaying(false);
      }
    }
  };

  const stop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    stopBrowserTts();
    setPlaying(false);
    setPaused(false);
  };

  const replay = async () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = rate;
      await audioRef.current.play();
      setPlaying(true);
      setPaused(false);
      return;
    }
    await playGeneratedOrFallback();
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={playing ? stop : playGeneratedOrFallback}
        disabled={loading || !text.trim()}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        title="Listen"
      >
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : playing ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5" />}
        <span>{playing ? 'Stop' : 'Listen'}</span>
      </button>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      {!playing && !paused ? (
        <button
          type="button"
          onClick={playGeneratedOrFallback}
          disabled={loading || !text.trim()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          <span>{loading ? 'Generating audio' : 'Play'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={pauseOrResume}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-teal-600 text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0"
        >
          {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          <span>{paused ? 'Resume' : 'Pause'}</span>
        </button>
      )}
      <button
        type="button"
        onClick={stop}
        disabled={!playing && !paused}
        aria-label="Stop audio"
        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
      >
        <Square className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={replay}
        disabled={loading || !text.trim()}
        aria-label="Replay audio"
        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
      >
        <RotateCcw className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-navy-900 via-navy-800 to-teal-700 text-white/90 p-6 ${className}`}
      >
        <span className="text-sm font-medium tracking-tight">{fallbackTitle}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
