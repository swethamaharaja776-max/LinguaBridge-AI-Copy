import {
  ArrowLeftRight,
  ArrowRight,
  BookMarked,
  ChevronDown,
  Copy,
  FileText,
  Globe,
  Image as ImageIcon,
  Loader2,
  Mail,
  MessageSquare,
  Mic,
  Moon,
  Subtitles,
  Sun,
} from 'lucide-react';
import { useState } from 'react';
import { InlineAudioPlayer, LanguageSelect, SafeImage } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch, copyToClipboard } from '../lib/api';
import { getLanguageName, isRtlLanguage, LANGUAGES, TRANSLATION_TONES, type TranslationTone } from '../shared/languages';

const HERO_IMG = '/src/assets/images/hero_linguabridge_1798424830660.jpg';
const DOCS_IMG = '/src/assets/images/feature_documents_1798424830802.jpg';
const VOICE_IMG = '/src/assets/images/feature_voice_1798424830041.jpg';
const LEARNING_IMG = '/src/assets/images/feature_learning_1798424829392.jpg';

const FAQ_ITEMS = [
  {
    q: 'Which languages are supported by LinguaBridge AI?',
    a: 'LinguaBridge AI configures 35 languages with verified BCP-47 codes, including Tamil, English, Hindi, Malayalam, Telugu, Kannada, Bengali, Marathi, Gujarati, Punjabi, Urdu, Sanskrit, Arabic, French, German, Spanish, Portuguese, Italian, Japanese, Korean, Chinese, Russian, and more. Capabilities such as offline phrasebooks and speech synthesis are clearly marked per language.',
  },
  {
    q: 'How does the custom glossary work during translation?',
    a: 'When you save preferred term mappings in My Glossary (for example, "Artificial Intelligence" → "செயற்கை நுண்ணறிவு" in Computer Science), LinguaBridge AI automatically matches and enforces those exact terms during text translation, document translation, and translation comparison checks.',
  },
  {
    q: 'Can I translate scanned PDFs and photographs?',
    a: 'Yes. Uploaded PDFs are processed page-by-page using server-side multimodal OCR without skipping pages. DOCX and TXT files are parsed cleanly and translated in context-preserving chunks, with downloadable DOCX and TXT output. JPG, PNG, and WEBP images include region-aware OCR and readability feedback.',
  },
  {
    q: 'What genuinely works offline?',
    a: 'Cloud-powered AI translation, OCR, document processing, and chat require an internet connection. The Offline Translation Center lets you download compact bilingual phrasebook packs (Tamil, Hindi, Spanish, French, German, Japanese, Arabic, Chinese) directly to your browser so you can look up phrases and search saved terms without connectivity.',
  },
  {
    q: 'How are my account credentials and data protected?',
    a: 'Passwords are hashed server-side using scrypt with unique per-user salts and verified with timing-safe comparisons. API keys stay strictly on the server, uploads are checked for type and size limits, and every workspace collection is isolated to your signed-in account.',
  },
];

export function LandingPage() {
  const { user, navigate, notify, resolvedTheme, setTheme } = useApp();

  // Live translation sandbox on the landing page
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('ta');
  const [tone, setTone] = useState<TranslationTone>('standard');
  const [inputText, setInputText] = useState(
    'Artificial Intelligence is transforming global communication and helping teams collaborate across languages.'
  );
  const [outputText, setOutputText] = useState('');
  const [detectedName, setDetectedName] = useState('');
  const [explanation, setExplanation] = useState('');
  const [translating, setTranslating] = useState(false);
  const [txError, setTxError] = useState('');

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [langRegionFilter, setLangRegionFilter] = useState<string>('All');

  const handleSwap = () => {
    if (sourceLang === 'auto') {
      setSourceLang(targetLang);
      setTargetLang('en');
    } else {
      const prevSrc = sourceLang;
      setSourceLang(targetLang);
      setTargetLang(prevSrc);
    }
    if (outputText) {
      setInputText(outputText);
      setOutputText('');
    }
  };

  const runTranslation = async () => {
    if (!inputText.trim()) {
      setTxError('Please enter text to translate.');
      return;
    }
    setTranslating(true);
    setTxError('');
    try {
      const res = await apiFetch<{
        translation: string;
        detectedLangName: string;
        explanation: string;
      }>('/api/ai/translate', {
        method: 'POST',
        body: JSON.stringify({
          text: inputText,
          sourceLang,
          targetLang,
          tone,
          applyGlossary: Boolean(user),
          saveToHistory: Boolean(user),
        }),
      });
      setOutputText(res.translation);
      setDetectedName(res.detectedLangName);
      setExplanation(res.explanation);
    } catch (err) {
      setTxError(err instanceof Error ? err.message : 'Translation failed. Please try again.');
    } finally {
      setTranslating(false);
    }
  };

  const regions = ['All', 'South Asia', 'Europe', 'East Asia', 'Middle East', 'Southeast Asia', 'Africa'];
  const filteredLanguages =
    langRegionFilter === 'All' ? LANGUAGES : LANGUAGES.filter((l) => l.region === langRegionFilter);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg font-bold tracking-tight text-navy-900 dark:text-white whitespace-nowrap shrink-0"
          >
            LinguaBridge AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#translate" className="hover:text-navy-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Translate
            </a>
            <a href="#features" className="hover:text-navy-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#languages" className="hover:text-navy-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Languages
            </a>
            <a href="#faq" className="hover:text-navy-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <button
            onClick={() => navigate(user ? 'dashboard' : 'register')}
            className="px-4 py-2 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0"
          >
            {user ? 'Open Workspace' : 'Get Started'}
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-sm font-medium text-teal-700 dark:text-teal-400">
                Multilingual AI Communication Platform
              </p>
              <h1
                className="font-display font-bold tracking-tight text-navy-900 dark:text-white text-balance leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.75rem)' }}
              >
                Break Language Barriers. Connect the World.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Translate text, voice, PDFs, images, and subtitles with glossary consistency, writing refinement, dictionary lookup, and structured language learning in one workspace.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  onClick={() => navigate(user ? 'dashboard' : 'register')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{user ? 'Enter Dashboard' : 'Create Free Account'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#translate"
                  className="text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  Try live translator
                </a>
                {!user && (
                  <button
                    onClick={() => navigate('login')}
                    className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    Sign in
                  </button>
                )}
              </div>
              <div className="pt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>35 verified languages</span>
                <span aria-hidden="true">·</span>
                <span>PDF, DOCX, TXT &amp; SRT support</span>
                <span aria-hidden="true">·</span>
                <span>Two-way voice &amp; OCR</span>
              </div>
            </div>

            <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[280px] sm:min-h-[380px]">
              <SafeImage
                src={HERO_IMG}
                alt="Modern international glass communications pavilion with deep navy architecture and natural dawn lighting"
                className="w-full h-full object-cover"
                fallbackTitle="LinguaBridge AI"
              />
            </div>
          </div>
        </section>

        {/* Main Interactive Translation Interface */}
        <section id="translate" className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-navy-900 dark:text-white text-balance">
                  Live translation workspace
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl">
                  Test real server-side translation with automatic language detection, tone adjustment, and natural speech playback.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full">
                {TRANSLATION_TONES.slice(0, 4).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTone(t.id)}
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
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <LanguageSelect
                  value={sourceLang}
                  onChange={setSourceLang}
                  includeAuto
                  ariaLabel="Source language"
                  className="flex-1 sm:max-w-xs"
                />
                <button
                  onClick={handleSwap}
                  aria-label="Swap source and target languages"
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
                  onClick={runTranslation}
                  disabled={translating}
                  className="sm:ml-auto inline-flex items-center justify-center gap-2 px-5 h-10 text-sm font-medium bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {translating && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{translating ? 'Translating...' : 'Translate'}</span>
                </button>
              </div>

              <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
                <div className="p-5 flex flex-col gap-3">
                  <textarea
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    rows={5}
                    dir={isRtlLanguage(sourceLang) ? 'rtl' : 'ltr'}
                    placeholder="Type or paste text to translate..."
                    className="w-full resize-none bg-transparent text-base leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
                    <span>{inputText.length} characters</span>
                    {detectedName && <span>Detected: {detectedName}</span>}
                  </div>
                </div>

                <div className="p-5 flex flex-col justify-between gap-3 bg-white/70 dark:bg-slate-900/40">
                  <div
                    dir={isRtlLanguage(targetLang) ? 'rtl' : 'ltr'}
                    className="min-h-[120px] text-base leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap"
                  >
                    {txError ? (
                      <p className="text-sm text-red-600 dark:text-red-400">{txError}</p>
                    ) : outputText ? (
                      outputText
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">
                        Your {getLanguageName(targetLang)} translation will appear here.
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                      {explanation || `${getLanguageName(targetLang)} · ${tone} register`}
                    </span>
                    <div className="flex items-center gap-2">
                      {outputText && (
                        <>
                          <InlineAudioPlayer text={outputText} languageCode={targetLang} compact />
                          <button
                            onClick={async () => {
                              const ok = await copyToClipboard(outputText);
                              notify(ok ? 'Translation copied.' : 'Copy failed.', ok ? 'success' : 'error');
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Features Asymmetric Bento */}
        <section id="features" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-12">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-navy-900 dark:text-white text-balance">
              Built for real multilingual workflows
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Move smoothly between quick translations, technical documents, live speech, writing polish, and structured language study.
            </p>
          </div>

          <div className="grid md:grid-cols-12 gap-6 items-stretch">
            <div className="md:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
              <div className="aspect-[16/9] sm:aspect-[21/10] w-full overflow-hidden">
                <SafeImage
                  src={DOCS_IMG}
                  alt="Aligned white manuscripts and navy stylus on cool stone desk"
                  className="w-full h-full object-cover"
                  fallbackTitle="Document & Subtitle Translation"
                />
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">PDF · DOCX · TXT · SRT</p>
                  <h3 className="font-display text-xl font-semibold text-navy-900 dark:text-white">
                    Smart Document &amp; Subtitle Translation
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Process multi-page digital and scanned PDFs page-by-page without skipping pages, extract DOCX cleanly with heading structure preserved, and translate SRT subtitle files while keeping cue numbers and timestamps untouched.
                  </p>
                </div>
                <button
                  onClick={() => navigate('documents')}
                  className="self-start inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline pt-2"
                >
                  <span>Open Document Translator</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="md:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
              <div className="aspect-[4/3] w-full overflow-hidden">
                <SafeImage
                  src={VOICE_IMG}
                  alt="Matte deep-navy condenser microphone with subtle teal rim lighting"
                  className="w-full h-full object-cover"
                  fallbackTitle="Voice Translation"
                />
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Speech-to-text · Two-way mode</p>
                  <h3 className="font-display text-xl font-semibold text-navy-900 dark:text-white">
                    AI Voice Translator
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Live microphone transcription, audio file transcription, separate Speaker A and Speaker B languages, and natural WAV speech playback with speed control.
                  </p>
                </div>
                <button
                  onClick={() => navigate('voice')}
                  className="self-start inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline pt-2"
                >
                  <span>Open Voice Translator</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="md:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
              <div className="aspect-[4/3] w-full overflow-hidden">
                <SafeImage
                  src={LEARNING_IMG}
                  alt="Sunlit minimalist study desk with open linen notebook and teal ceramic cup"
                  className="w-full h-full object-cover"
                  fallbackTitle="Language Learning Center"
                />
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Beginner · Intermediate · Advanced</p>
                  <h3 className="font-display text-xl font-semibold text-navy-900 dark:text-white">
                    Learning Center &amp; Dictionary
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Daily vocabulary cards, interactive quizzes, structured grammar lessons, pronunciation feedback, and a full dictionary saving your favourite words.
                  </p>
                </div>
                <button
                  onClick={() => navigate('learning')}
                  className="self-start inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline pt-2"
                >
                  <span>Explore Learning Center</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="md:col-span-7 grid sm:grid-cols-2 gap-4">
              {[
                { icon: BookMarked, title: 'Custom Glossary Memory', desc: 'Define preferred technical and brand terms once and apply them consistently across translations.', page: 'glossary' as const },
                { icon: ImageIcon, title: 'Image Translator & OCR', desc: 'Extract text from JPG, PNG, and WEBP images with region highlighting and readability checks.', page: 'image-ocr' as const },
                { icon: Mail, title: 'Writing Studio & Email', desc: 'Fix grammar, shift tone, summarize long drafts, and compose multilingual emails and replies.', page: 'writing' as const },
                { icon: MessageSquare, title: 'Contextual AI Assistant', desc: 'Converse across languages with automatic language detection, explanations, and saved chat history.', page: 'chat' as const },
                { icon: Subtitles, title: 'Translation Comparison Lab', desc: 'Compare multiple alternatives side-by-side, inspect terminology drift, and check glossary adherence.', page: 'compare' as const },
                { icon: Globe, title: 'Offline Phrasebook Packs', desc: 'Download verified bilingual packs for instant lookup without claiming cloud AI works offline.', page: 'offline' as const },
              ].map((item) => (
                <button
                  key={item.title}
                  onClick={() => navigate(item.page)}
                  className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-500/60 dark:hover:border-teal-500/60 transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <item.icon className="w-5 h-5 text-navy-900 dark:text-teal-400" />
                    <h4 className="font-display text-base font-semibold text-navy-900 dark:text-white">
                      {item.title}
                    </h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Supported Languages */}
        <section id="languages" className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-navy-900 dark:text-white">
                  Supported languages
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl">
                  Real BCP-47 language codes verified across translation, speech, and optional offline phrasebook packs.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full">
                {regions.map((r) => (
                  <button
                    key={r}
                    onClick={() => setLangRegionFilter(r)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      langRegionFilter === r
                        ? 'bg-white dark:bg-slate-950 text-navy-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-6 gap-y-4 pt-2">
              {filteredLanguages.map((lang) => (
                <div
                  key={lang.code}
                  className="py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-0.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {lang.name}
                    </span>
                    <span className="font-mono text-xs text-slate-400 shrink-0">{lang.code}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">{lang.nativeName}</span>
                    {lang.offlinePackAvailable && <span className="text-teal-700 dark:text-teal-400 shrink-0">Pack</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works & Why LinguaBridge AI */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 grid lg:grid-cols-12 gap-12">
          <div className="lg:col-span-6 space-y-8">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-navy-900 dark:text-white">
              How it works
            </h2>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
              {[
                {
                  num: '01',
                  title: 'Choose your input channel',
                  body: 'Type or paste text, speak into your microphone, upload PDF/DOCX/TXT documents, attach an image for OCR, or load an SRT subtitle file.',
                },
                {
                  num: '02',
                  title: 'Apply tone and custom glossary rules',
                  body: 'Select formal, academic, technical, or everyday register while LinguaBridge AI automatically applies your saved terminology mappings.',
                },
                {
                  num: '03',
                  title: 'Listen, compare, export, and save',
                  body: 'Play natural generated audio, compare alternative renderings, export translated DOCX or SRT files, and organize history in your workspace.',
                },
              ].map((step) => (
                <div key={step.num} className="py-6 grid grid-cols-12 gap-4">
                  <span className="col-span-2 font-mono text-sm text-teal-700 dark:text-teal-400 tabular-nums pt-0.5">
                    {step.num}.
                  </span>
                  <div className="col-span-10 space-y-1.5">
                    <h3 className="font-display text-lg font-semibold text-navy-900 dark:text-white">
                      {step.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{step.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-8">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-navy-900 dark:text-white">
              Why LinguaBridge AI
            </h2>
            <div className="grid sm:grid-cols-2 gap-6">
              {[
                {
                  title: 'Server-side AI integration',
                  desc: 'All translation, OCR, chat, and speech generation run through secured server routes with explicit error feedback when quotas or keys need attention.',
                },
                {
                  title: 'Terminology consistency',
                  desc: 'Your personal glossary memory injects domain-specific terms into translations and verifies compliance in the Comparison Lab.',
                },
                {
                  title: 'Honest offline boundaries',
                  desc: 'Local phrasebook packs stay available without internet while cloud AI features clearly indicate connectivity requirements.',
                },
                {
                  title: 'Private isolated workspaces',
                  desc: 'Passwords are hashed with scrypt, sessions are server-verified, and every saved record is scoped strictly to your account.',
                },
              ].map((reason) => (
                <div key={reason.title} className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="font-display text-base font-semibold text-navy-900 dark:text-white">
                    {reason.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{reason.desc}</p>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-wrap gap-6 text-sm text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Real DOCX export</span>
              </div>
              <div className="flex items-center gap-2">
                <Mic className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Live STT &amp; WAV TTS</span>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
          <div className="max-w-4xl mx-auto px-5 sm:px-8 py-16 lg:py-20 space-y-8">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-navy-900 dark:text-white">
              Frequently asked questions
            </h2>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left"
                    >
                      <span className="font-medium text-slate-900 dark:text-slate-100">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="font-display text-base font-bold text-navy-900 dark:text-white">LinguaBridge AI</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Break Language Barriers. Connect the World. · © {new Date().getFullYear()} LinguaBridge AI
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
            <button onClick={() => navigate('offline')} className="hover:text-navy-900 dark:hover:text-white transition-colors">
              Offline Packs
            </button>
            <button onClick={() => navigate(user ? 'dashboard' : 'login')} className="hover:text-navy-900 dark:hover:text-white transition-colors">
              {user ? 'Dashboard' : 'Sign in'}
            </button>
            <button
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              className="inline-flex items-center gap-1.5 hover:text-navy-900 dark:hover:text-white transition-colors"
              aria-label="Toggle light and dark theme"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
