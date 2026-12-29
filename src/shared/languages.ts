export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  rtl?: boolean;
  sttCode: string;
  ttsSupported: boolean;
  offlinePackAvailable: boolean;
  region: 'South Asia' | 'Europe' | 'East Asia' | 'Middle East' | 'Global' | 'Southeast Asia' | 'Africa';
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', sttCode: 'en-US', ttsSupported: true, offlinePackAvailable: true, region: 'Global' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', sttCode: 'ta-IN', ttsSupported: true, offlinePackAvailable: true, region: 'South Asia' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', sttCode: 'hi-IN', ttsSupported: true, offlinePackAvailable: true, region: 'South Asia' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', sttCode: 'ml-IN', ttsSupported: true, offlinePackAvailable: false, region: 'South Asia' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', sttCode: 'te-IN', ttsSupported: true, offlinePackAvailable: false, region: 'South Asia' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', sttCode: 'kn-IN', ttsSupported: true, offlinePackAvailable: false, region: 'South Asia' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', sttCode: 'bn-IN', ttsSupported: true, offlinePackAvailable: false, region: 'South Asia' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', sttCode: 'mr-IN', ttsSupported: true, offlinePackAvailable: false, region: 'South Asia' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', sttCode: 'gu-IN', ttsSupported: true, offlinePackAvailable: false, region: 'South Asia' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', sttCode: 'pa-IN', ttsSupported: true, offlinePackAvailable: false, region: 'South Asia' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', rtl: true, sttCode: 'ur-PK', ttsSupported: true, offlinePackAvailable: false, region: 'South Asia' },
  { code: 'sa', name: 'Sanskrit', nativeName: 'संस्कृतम्', sttCode: 'hi-IN', ttsSupported: false, offlinePackAvailable: false, region: 'South Asia' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', rtl: true, sttCode: 'ar-SA', ttsSupported: true, offlinePackAvailable: true, region: 'Middle East' },
  { code: 'fr', name: 'French', nativeName: 'Français', sttCode: 'fr-FR', ttsSupported: true, offlinePackAvailable: true, region: 'Europe' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', sttCode: 'de-DE', ttsSupported: true, offlinePackAvailable: true, region: 'Europe' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', sttCode: 'es-ES', ttsSupported: true, offlinePackAvailable: true, region: 'Europe' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', sttCode: 'pt-BR', ttsSupported: true, offlinePackAvailable: false, region: 'Europe' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', sttCode: 'it-IT', ttsSupported: true, offlinePackAvailable: false, region: 'Europe' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', sttCode: 'nl-NL', ttsSupported: true, offlinePackAvailable: false, region: 'Europe' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', sttCode: 'ru-RU', ttsSupported: true, offlinePackAvailable: false, region: 'Europe' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', sttCode: 'pl-PL', ttsSupported: true, offlinePackAvailable: false, region: 'Europe' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', sttCode: 'sv-SE', ttsSupported: true, offlinePackAvailable: false, region: 'Europe' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', sttCode: 'el-GR', ttsSupported: true, offlinePackAvailable: false, region: 'Europe' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', sttCode: 'uk-UA', ttsSupported: true, offlinePackAvailable: false, region: 'Europe' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', sttCode: 'ja-JP', ttsSupported: true, offlinePackAvailable: true, region: 'East Asia' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', sttCode: 'ko-KR', ttsSupported: true, offlinePackAvailable: false, region: 'East Asia' },
  { code: 'zh', name: 'Chinese (Simplified)', nativeName: '简体中文', sttCode: 'zh-CN', ttsSupported: true, offlinePackAvailable: true, region: 'East Asia' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', sttCode: 'tr-TR', ttsSupported: true, offlinePackAvailable: false, region: 'Middle East' },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', rtl: true, sttCode: 'he-IL', ttsSupported: true, offlinePackAvailable: false, region: 'Middle East' },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', rtl: true, sttCode: 'fa-IR', ttsSupported: true, offlinePackAvailable: false, region: 'Middle East' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', sttCode: 'vi-VN', ttsSupported: true, offlinePackAvailable: false, region: 'Southeast Asia' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', sttCode: 'th-TH', ttsSupported: true, offlinePackAvailable: false, region: 'Southeast Asia' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', sttCode: 'id-ID', ttsSupported: true, offlinePackAvailable: false, region: 'Southeast Asia' },
  { code: 'tl', name: 'Filipino', nativeName: 'Filipino', sttCode: 'fil-PH', ttsSupported: true, offlinePackAvailable: false, region: 'Southeast Asia' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', sttCode: 'sw-KE', ttsSupported: true, offlinePackAvailable: false, region: 'Africa' },
];

export const LANGUAGE_MAP = new Map<string, LanguageOption>(LANGUAGES.map((l) => [l.code, l]));

export function getLanguageName(code: string): string {
  if (code === 'auto') return 'Auto-detect';
  return LANGUAGE_MAP.get(code)?.name ?? code;
}

export function isRtlLanguage(code: string): boolean {
  return Boolean(LANGUAGE_MAP.get(code)?.rtl);
}

export const TTS_VOICES = [
  { id: 'Kore', label: 'Kore — Clear & Balanced' },
  { id: 'Puck', label: 'Puck — Warm & Expressive' },
  { id: 'Charon', label: 'Charon — Deep & Composed' },
  { id: 'Fenrir', label: 'Fenrir — Crisp & Authoritative' },
  { id: 'Zephyr', label: 'Zephyr — Bright & Conversational' },
] as const;

export type TtsVoiceId = (typeof TTS_VOICES)[number]['id'];

export const TRANSLATION_TONES = [
  { id: 'standard', label: 'Standard', description: 'Natural, accurate everyday rendering' },
  { id: 'formal', label: 'Formal', description: 'Polite, official, respectful register' },
  { id: 'informal', label: 'Informal', description: 'Relaxed, conversational tone' },
  { id: 'academic', label: 'Academic', description: 'Scholarly, precise, citation-ready' },
  { id: 'technical', label: 'Technical', description: 'Domain-accurate engineering terminology' },
  { id: 'professional', label: 'Professional', description: 'Clear executive and business copy' },
] as const;

export type TranslationTone = (typeof TRANSLATION_TONES)[number]['id'];

export interface OfflinePhrasePack {
  id: string;
  targetCode: string;
  targetName: string;
  nativeName: string;
  sizeLabel: string;
  description: string;
  phrases: Array<{ en: string; translated: string; category: string; transliteration?: string }>;
}

export const OFFLINE_PHRASE_PACKS: OfflinePhrasePack[] = [
  {
    id: 'pack-en-ta',
    targetCode: 'ta',
    targetName: 'Tamil',
    nativeName: 'தமிழ்',
    sizeLabel: '18 KB',
    description: 'Essential Tamil greetings, travel, emergency, and tech terms paired with English.',
    phrases: [
      { en: 'Hello', translated: 'வணக்கம்', category: 'Greetings', transliteration: 'Vanakkam' },
      { en: 'Thank you', translated: 'நன்றி', category: 'Greetings', transliteration: 'Nandri' },
      { en: 'How are you?', translated: 'நீங்கள் எப்படி இருக்கிறீர்கள்?', category: 'Greetings', transliteration: 'Neengal eppadi irukkireergal?' },
      { en: 'Good morning', translated: 'காலை வணக்கம்', category: 'Greetings', transliteration: 'Kaalai vanakkam' },
      { en: 'Please help me', translated: 'தயவுசெய்து எனக்கு உதவுங்கள்', category: 'Emergency', transliteration: 'Thayavuseithu enakku uthavungal' },
      { en: 'Where is the station?', translated: 'நிலையம் எங்கே இருக்கிறது?', category: 'Travel', transliteration: 'Nilaiyam enge irukkirathu?' },
      { en: 'How much is this?', translated: 'இதன் விலை என்ன?', category: 'Shopping', transliteration: 'Ithan vilai enna?' },
      { en: 'I do not understand', translated: 'எனக்குப் புரியவில்லை', category: 'Everyday', transliteration: 'Enakku puriyavillai' },
      { en: 'Artificial Intelligence', translated: 'செயற்கை நுண்ணறிவு', category: 'Technology', transliteration: 'Seyarkai nunnariivu' },
      { en: 'Machine Learning', translated: 'இயந்திரக் கற்றல்', category: 'Technology', transliteration: 'Iyandhirak katral' },
      { en: 'Water', translated: 'தண்ணீர்', category: 'Everyday', transliteration: 'Thanneer' },
      { en: 'Goodbye', translated: 'போய் வருகிறேன்', category: 'Greetings', transliteration: 'Poi varugiren' },
    ],
  },
  {
    id: 'pack-en-hi',
    targetCode: 'hi',
    targetName: 'Hindi',
    nativeName: 'हिन्दी',
    sizeLabel: '16 KB',
    description: 'Everyday Hindi phrases, workplace terms, and travel essentials.',
    phrases: [
      { en: 'Hello', translated: 'नमस्ते', category: 'Greetings', transliteration: 'Namaste' },
      { en: 'Thank you', translated: 'धन्यवाद', category: 'Greetings', transliteration: 'Dhanyavaad' },
      { en: 'How are you?', translated: 'आप कैसे हैं?', category: 'Greetings', transliteration: 'Aap kaise hain?' },
      { en: 'Good morning', translated: 'सुप्रभात', category: 'Greetings', transliteration: 'Suprabhat' },
      { en: 'Please help me', translated: 'कृपया मेरी मदद करें', category: 'Emergency', transliteration: 'Kripya meri madad karein' },
      { en: 'Where is the station?', translated: 'स्टेशन कहाँ है?', category: 'Travel', transliteration: 'Station kahaan hai?' },
      { en: 'How much is this?', translated: 'यह कितने का है?', category: 'Shopping', transliteration: 'Yah kitne ka hai?' },
      { en: 'I do not understand', translated: 'मुझे समझ नहीं आया', category: 'Everyday', transliteration: 'Mujhe samajh nahi aaya' },
      { en: 'Artificial Intelligence', translated: 'कृत्रिम बुद्धिमत्ता', category: 'Technology', transliteration: 'Kritrim buddhimatta' },
      { en: 'Water', translated: 'पानी', category: 'Everyday', transliteration: 'Paani' },
      { en: 'Yes', translated: 'हाँ', category: 'Everyday', transliteration: 'Haan' },
      { en: 'No', translated: 'नहीं', category: 'Everyday', transliteration: 'Nahi' },
    ],
  },
  {
    id: 'pack-en-es',
    targetCode: 'es',
    targetName: 'Spanish',
    nativeName: 'Español',
    sizeLabel: '14 KB',
    description: 'Core Spanish phrases for travel, conversation, and business meetings.',
    phrases: [
      { en: 'Hello', translated: 'Hola', category: 'Greetings' },
      { en: 'Thank you', translated: 'Gracias', category: 'Greetings' },
      { en: 'How are you?', translated: '¿Cómo estás?', category: 'Greetings' },
      { en: 'Good morning', translated: 'Buenos días', category: 'Greetings' },
      { en: 'Please help me', translated: 'Por favor, ayúdeme', category: 'Emergency' },
      { en: 'Where is the station?', translated: '¿Dónde está la estación?', category: 'Travel' },
      { en: 'How much is this?', translated: '¿Cuánto cuesta esto?', category: 'Shopping' },
      { en: 'I do not understand', translated: 'No entiendo', category: 'Everyday' },
      { en: 'Artificial Intelligence', translated: 'Inteligencia artificial', category: 'Technology' },
      { en: 'Water', translated: 'Agua', category: 'Everyday' },
      { en: 'Excuse me', translated: 'Disculpe', category: 'Everyday' },
      { en: 'Goodbye', translated: 'Adiós', category: 'Greetings' },
    ],
  },
  {
    id: 'pack-en-fr',
    targetCode: 'fr',
    targetName: 'French',
    nativeName: 'Français',
    sizeLabel: '15 KB',
    description: 'Core French phrases for daily communication, dining, and business.',
    phrases: [
      { en: 'Hello', translated: 'Bonjour', category: 'Greetings' },
      { en: 'Thank you', translated: 'Merci', category: 'Greetings' },
      { en: 'How are you?', translated: 'Comment allez-vous ?', category: 'Greetings' },
      { en: 'Good evening', translated: 'Bonsoir', category: 'Greetings' },
      { en: 'Please help me', translated: 'S’il vous plaît, aidez-moi', category: 'Emergency' },
      { en: 'Where is the station?', translated: 'Où est la gare ?', category: 'Travel' },
      { en: 'How much is this?', translated: 'Combien coûte ceci ?', category: 'Shopping' },
      { en: 'I do not understand', translated: 'Je ne comprends pas', category: 'Everyday' },
      { en: 'Artificial Intelligence', translated: 'Intelligence artificielle', category: 'Technology' },
      { en: 'Water', translated: 'Eau', category: 'Everyday' },
      { en: 'Excuse me', translated: 'Excusez-moi', category: 'Everyday' },
      { en: 'Goodbye', translated: 'Au revoir', category: 'Greetings' },
    ],
  },
  {
    id: 'pack-en-de',
    targetCode: 'de',
    targetName: 'German',
    nativeName: 'Deutsch',
    sizeLabel: '15 KB',
    description: 'Core German phrases for work, travel, and everyday exchanges.',
    phrases: [
      { en: 'Hello', translated: 'Hallo', category: 'Greetings' },
      { en: 'Thank you', translated: 'Danke schön', category: 'Greetings' },
      { en: 'How are you?', translated: 'Wie geht es Ihnen?', category: 'Greetings' },
      { en: 'Good morning', translated: 'Guten Morgen', category: 'Greetings' },
      { en: 'Please help me', translated: 'Bitte helfen Sie mir', category: 'Emergency' },
      { en: 'Where is the station?', translated: 'Wo ist der Bahnhof?', category: 'Travel' },
      { en: 'How much is this?', translated: 'Wie viel kostet das?', category: 'Shopping' },
      { en: 'I do not understand', translated: 'Ich verstehe nicht', category: 'Everyday' },
      { en: 'Artificial Intelligence', translated: 'Künstliche Intelligenz', category: 'Technology' },
      { en: 'Water', translated: 'Wasser', category: 'Everyday' },
      { en: 'Excuse me', translated: 'Entschuldigung', category: 'Everyday' },
      { en: 'Goodbye', translated: 'Auf Wiedersehen', category: 'Greetings' },
    ],
  },
  {
    id: 'pack-en-ja',
    targetCode: 'ja',
    targetName: 'Japanese',
    nativeName: '日本語',
    sizeLabel: '17 KB',
    description: 'Polite Japanese phrases with romaji readings for offline lookup.',
    phrases: [
      { en: 'Hello', translated: 'こんにちは', category: 'Greetings', transliteration: 'Konnichiwa' },
      { en: 'Thank you', translated: 'ありがとうございます', category: 'Greetings', transliteration: 'Arigatou gozaimasu' },
      { en: 'Good morning', translated: 'おはようございます', category: 'Greetings', transliteration: 'Ohayou gozaimasu' },
      { en: 'Please help me', translated: '助けてください', category: 'Emergency', transliteration: 'Tasukete kudasai' },
      { en: 'Where is the station?', translated: '駅はどこですか？', category: 'Travel', transliteration: 'Eki wa doko desu ka?' },
      { en: 'How much is this?', translated: 'これはいくらですか？', category: 'Shopping', transliteration: 'Kore wa ikura desu ka?' },
      { en: 'I do not understand', translated: 'わかりません', category: 'Everyday', transliteration: 'Wakarimasen' },
      { en: 'Artificial Intelligence', translated: '人工知能', category: 'Technology', transliteration: 'Jinkou chinou' },
      { en: 'Water', translated: '水', category: 'Everyday', transliteration: 'Mizu' },
      { en: 'Excuse me', translated: 'すみません', category: 'Everyday', transliteration: 'Sumimasen' },
      { en: 'Goodbye', translated: 'さようなら', category: 'Greetings', transliteration: 'Sayounara' },
    ],
  },
  {
    id: 'pack-en-ar',
    targetCode: 'ar',
    targetName: 'Arabic',
    nativeName: 'العربية',
    sizeLabel: '16 KB',
    description: 'Modern Standard Arabic essentials with pronunciation guides.',
    phrases: [
      { en: 'Hello', translated: 'مرحباً', category: 'Greetings', transliteration: 'Marhaban' },
      { en: 'Thank you', translated: 'شكراً لك', category: 'Greetings', transliteration: 'Shukran lak' },
      { en: 'Good morning', translated: 'صباح الخير', category: 'Greetings', transliteration: 'Sabah al-khayr' },
      { en: 'Please help me', translated: 'من فضلك ساعدني', category: 'Emergency', transliteration: 'Min fadlak saa’idni' },
      { en: 'Where is the station?', translated: 'أين المحطة؟', category: 'Travel', transliteration: 'Ayna al-mahatta?' },
      { en: 'How much is this?', translated: 'كم سعر هذا؟', category: 'Shopping', transliteration: 'Kam si’r hatha?' },
      { en: 'I do not understand', translated: 'لا أفهم', category: 'Everyday', transliteration: 'La afham' },
      { en: 'Artificial Intelligence', translated: 'الذكاء الاصطناعي', category: 'Technology', transliteration: 'Al-dhaka’ al-istina’i' },
      { en: 'Water', translated: 'ماء', category: 'Everyday', transliteration: 'Ma’' },
      { en: 'Goodbye', translated: 'مع السلامة', category: 'Greetings', transliteration: 'Ma’a al-salama' },
    ],
  },
  {
    id: 'pack-en-zh',
    targetCode: 'zh',
    targetName: 'Chinese (Simplified)',
    nativeName: '简体中文',
    sizeLabel: '16 KB',
    description: 'Mandarin Chinese essentials with Pinyin readings for offline lookup.',
    phrases: [
      { en: 'Hello', translated: '你好', category: 'Greetings', transliteration: 'Nǐ hǎo' },
      { en: 'Thank you', translated: '谢谢', category: 'Greetings', transliteration: 'Xièxie' },
      { en: 'Good morning', translated: '早上好', category: 'Greetings', transliteration: 'Zǎoshang hǎo' },
      { en: 'Please help me', translated: '请帮我', category: 'Emergency', transliteration: 'Qǐng bāng wǒ' },
      { en: 'Where is the station?', translated: '车站在哪里？', category: 'Travel', transliteration: 'Chēzhàn zài nǎlǐ?' },
      { en: 'How much is this?', translated: '这个多少钱？', category: 'Shopping', transliteration: 'Zhège duōshao qián?' },
      { en: 'I do not understand', translated: '我不明白', category: 'Everyday', transliteration: 'Wǒ bù míngbái' },
      { en: 'Artificial Intelligence', translated: '人工智能', category: 'Technology', transliteration: 'Réngōng zhìnéng' },
      { en: 'Water', translated: '水', category: 'Everyday', transliteration: 'Shuǐ' },
      { en: 'Goodbye', translated: '再见', category: 'Greetings', transliteration: 'Zàijiàn' },
    ],
  },
];
