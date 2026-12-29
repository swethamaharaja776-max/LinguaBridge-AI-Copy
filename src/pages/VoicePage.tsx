import { Loader2, Mic, MicOff, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { InlineAudioPlayer, LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch, formatRelativeDate } from '../lib/api';
import { createSpeechRecognition, isSpeechRecognitionSupported } from '../lib/speech';
import { getLanguageName, TTS_VOICES, type TtsVoiceId } from '../shared/languages';
import type { VoiceHistoryRecord } from '../shared/types';

export function VoicePage() {
  const { user, notify } = useApp();
  const [mode, setMode] = useState<'single' | 'conversation'>('conversation');
  const [langA, setLangA] = useState('en');
  const [langB, setLangB] = useState(user?.preferences.defaultTargetLang || 'ta');
  const [voiceId, setVoiceId] = useState<TtsVoiceId>((user?.preferences.voiceId as TtsVoiceId) || 'Kore');
  const [speechRate, setSpeechRate] = useState(user?.preferences.speechRate || 1.0);

  const [listeningSpeaker, setListeningSpeaker] = useState<'A' | 'B' | null>(null);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [manualText, setManualText] = useState('');
  const [translating, setTranslating] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [micError, setMicError] = useState('');
  const [history, setHistory] = useState<VoiceHistoryRecord[]>([]);
  const [latestOutput, setLatestOutput] = useState<{ text: string; lang: string; speaker: 'A' | 'B' } | null>(null);

  const recRef = useRef<ReturnType<typeof createSpeechRecognition>>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const sttSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    apiFetch<{ items: VoiceHistoryRecord[] }>('/api/workspace/voice')
      .then((res) => setHistory(res.items))
      .catch(() => undefined);
    return () => {
      if (recRef.current) {
        try {
          recRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const translateAndRecord = async (speaker: 'A' | 'B', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const sourceLang = speaker === 'A' ? langA : langB;
    const targetLang = speaker === 'A' ? langB : langA;
    setTranslating(true);
    setMicError('');
    try {
      const res = await apiFetch<{ translation: string }>('/api/ai/translate', {
        method: 'POST',
        body: JSON.stringify({
          text: clean,
          sourceLang,
          targetLang,
          tone: 'standard',
          saveToHistory: false,
        }),
      });
      setLatestOutput({ text: res.translation, lang: targetLang, speaker });
      const saved = await apiFetch<{ item: VoiceHistoryRecord }>('/api/workspace/voice', {
        method: 'POST',
        body: JSON.stringify({
          speaker,
          sourceText: clean,
          translatedText: res.translation,
          sourceLang,
          targetLang,
          mode,
        }),
      });
      setHistory((prev) => [saved.item, ...prev]);
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'Voice translation failed.');
    } finally {
      setTranslating(false);
    }
  };

  const toggleMic = async (speaker: 'A' | 'B') => {
    setMicError('');
    if (listeningSpeaker === speaker && recRef.current) {
      recRef.current.stop();
      setListeningSpeaker(null);
      if (liveTranscript.trim()) {
        const final = liveTranscript.trim();
        setLiveTranscript('');
        await translateAndRecord(speaker, final);
      }
      return;
    }

    if (!sttSupported) {
      setMicError(
        'Live browser speech recognition is not available in this browser. You can upload an audio recording or type below to translate and hear natural speech.'
      );
      return;
    }

    if (recRef.current) {
      recRef.current.abort();
    }

    // Request mic permission cleanly first so permission errors are surfaced clearly
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      setMicError('Microphone access was denied. Please allow microphone permissions in your browser settings.');
      return;
    }

    const lang = speaker === 'A' ? langA : langB;
    const rec = createSpeechRecognition(lang);
    if (!rec) return;
    recRef.current = rec;
    let accumulated = '';
    setLiveTranscript('');
    setListeningSpeaker(speaker);

    rec.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const chunk = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) {
          accumulated += `${chunk} `;
        } else {
          interim += chunk;
        }
      }
      setLiveTranscript(`${accumulated}${interim}`.trim());
    };
    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setMicError('Microphone permission denied by browser.');
      } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setMicError(`Speech recognition error: ${ev.error}`);
      }
      setListeningSpeaker(null);
    };
    rec.onend = () => {
      setListeningSpeaker(null);
    };
    rec.start();
  };

  const handleAudioUpload = async (file: File | undefined) => {
    if (!file) return;
    setTranscribing(true);
    setMicError('');
    try {
      const form = new FormData();
      form.append('audio', file);
      const res = await apiFetch<{ transcript: string }>('/api/ai/transcribe', {
        method: 'POST',
        body: form,
      });
      if (!res.transcript) {
        setMicError('No spoken words were detected in the audio file.');
        return;
      }
      setManualText(res.transcript);
      notify('Audio transcribed. Translating now...', 'success');
      await translateAndRecord('A', res.transcript);
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'Audio transcription failed.');
    } finally {
      setTranscribing(false);
      if (audioInputRef.current) audioInputRef.current.value = '';
    }
  };

  const deleteHistoryItem = async (id: string) => {
    try {
      await apiFetch(`/api/workspace/voice/${id}`, { method: 'DELETE' });
      setHistory((prev) => prev.filter((h) => h.id !== id));
    } catch {
      notify('Could not delete record.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Voice Translator"
        description="Speak via live microphone or upload an audio recording for speech-to-text, instant translation, and natural WAV speech playback."
        actions={
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
            <button
              onClick={() => setMode('single')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'single'
                  ? 'bg-white dark:bg-slate-950 text-navy-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Single speaker
            </button>
            <button
              onClick={() => setMode('conversation')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'conversation'
                  ? 'bg-white dark:bg-slate-950 text-navy-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Two-way conversation
            </button>
          </div>
        }
      />

      {!sttSupported && (
        <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-200">
          Your browser does not expose Web Speech Recognition. Upload an audio recording (MP3, WAV, WEBM, M4A) to transcribe with server-side AI or enter text manually.
        </div>
      )}

      {micError && (
        <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
          {micError}
        </div>
      )}

      {/* Voice & Speed Controls */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center gap-6">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block">Playback voice</label>
          <select
            value={voiceId}
            onChange={(e) => setVoiceId(e.target.value as TtsVoiceId)}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          >
            {TTS_VOICES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1 min-w-[180px]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>Speech speed</span>
            <span>{speechRate.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={0.7}
            max={1.5}
            step={0.05}
            value={speechRate}
            onChange={(e) => setSpeechRate(Number(e.target.value))}
            className="w-full accent-teal-600"
          />
        </div>
        <div className="ml-auto">
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => handleAudioUpload(e.target.files?.[0])}
          />
          <button
            onClick={() => audioInputRef.current?.click()}
            disabled={transcribing}
            className="inline-flex items-center gap-2 px-3.5 h-9 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60"
          >
            {transcribing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>{transcribing ? 'Transcribing...' : 'Upload audio file'}</span>
          </button>
        </div>
      </div>

      {/* Speaker Panels */}
      <div className={`grid ${mode === 'conversation' ? 'md:grid-cols-2' : 'md:grid-cols-1'} gap-6`}>
        <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {mode === 'conversation' ? 'Speaker A' : 'Source speaker'}
            </h2>
            <LanguageSelect value={langA} onChange={setLangA} className="max-w-[200px]" />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Translates into {getLanguageName(langB)}
          </p>
          <button
            onClick={() => toggleMic('A')}
            disabled={translating}
            className={`w-full h-14 rounded-xl inline-flex items-center justify-center gap-2.5 text-sm font-medium transition-colors ${
              listeningSpeaker === 'A'
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-navy-900 dark:bg-teal-600 text-white hover:bg-navy-800 dark:hover:bg-teal-500'
            }`}
          >
            {listeningSpeaker === 'A' ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            <span>
              {listeningSpeaker === 'A'
                ? 'Stop & translate'
                : `Speak in ${getLanguageName(langA)}`}
            </span>
          </button>
        </div>

        {mode === 'conversation' && (
          <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Speaker B</h2>
              <LanguageSelect value={langB} onChange={setLangB} className="max-w-[200px]" />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Translates into {getLanguageName(langA)}
            </p>
            <button
              onClick={() => toggleMic('B')}
              disabled={translating}
              className={`w-full h-14 rounded-xl inline-flex items-center justify-center gap-2.5 text-sm font-medium transition-colors ${
                listeningSpeaker === 'B'
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-teal-600 text-white hover:bg-teal-700'
              }`}
            >
              {listeningSpeaker === 'B' ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              <span>
                {listeningSpeaker === 'B'
                  ? 'Stop & translate'
                  : `Speak in ${getLanguageName(langB)}`}
              </span>
            </button>
          </div>
        )}

        {mode === 'single' && (
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Target speech language</span>
            <LanguageSelect value={langB} onChange={setLangB} className="w-60" />
          </div>
        )}
      </div>

      {/* Live Transcript or Manual Entry */}
      {(listeningSpeaker || liveTranscript) && (
        <div className="p-4 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/30 space-y-1">
          <p className="text-xs font-medium text-teal-800 dark:text-teal-300">
            Live transcript {listeningSpeaker ? `(Speaker ${listeningSpeaker} listening)` : ''}
          </p>
          <p className="text-sm text-slate-900 dark:text-white">{liveTranscript || 'Listening...'}</p>
        </div>
      )}

      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row gap-3">
        <input
          value={manualText}
          onChange={(e) => setManualText(e.target.value)}
          placeholder="Or type a spoken phrase to translate and synthesize audio..."
          className="flex-1 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
        />
        <button
          onClick={async () => {
            if (!manualText.trim()) return;
            await translateAndRecord('A', manualText);
            setManualText('');
          }}
          disabled={translating || !manualText.trim()}
          className="inline-flex items-center justify-center gap-2 px-4 h-10 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap"
        >
          {translating && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Translate &amp; Prepare Audio</span>
        </button>
      </div>

      {/* Latest Output Player */}
      {latestOutput && (
        <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest translation · Speaker {latestOutput.speaker} · {getLanguageName(latestOutput.lang)}
            </p>
            <InlineAudioPlayer
              text={latestOutput.text}
              languageCode={latestOutput.lang}
              voice={voiceId}
              rate={speechRate}
            />
          </div>
          <p className="text-xl font-medium text-navy-900 dark:text-white leading-relaxed">{latestOutput.text}</p>
        </div>
      )}

      {/* Voice History */}
      {history.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Voice translation history</h2>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
            {history.map((item) => (
              <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Speaker {item.speaker} · {getLanguageName(item.sourceLang)} → {getLanguageName(item.targetLang)} · {formatRelativeDate(item.createdAt)}
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{item.sourceText}</p>
                  <p className="text-sm font-medium text-navy-900 dark:text-teal-300">{item.translatedText}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <InlineAudioPlayer
                    text={item.translatedText}
                    languageCode={item.targetLang}
                    voice={voiceId}
                    rate={speechRate}
                    compact
                  />
                  <button
                    onClick={() => deleteHistoryItem(item.id)}
                    aria-label="Delete voice entry"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
