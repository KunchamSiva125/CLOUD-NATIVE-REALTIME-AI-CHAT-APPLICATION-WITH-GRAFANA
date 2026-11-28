/**
 * Speech Synthesis (TTS) & Speech Recognition (STT) utility for ChatMee
 * Powers the Language Speaking Translator and Word Pronunciation.
 */

export const LANGUAGE_LOCALE_MAP: Record<string, { locale: string; name: string; flag: string }> = {
  en: { locale: 'en-US', name: 'English', flag: '🇺🇸' },
  es: { locale: 'es-ES', name: 'Spanish (Español)', flag: '🇪🇸' },
  fr: { locale: 'fr-FR', name: 'French (Français)', flag: '🇫🇷' },
  de: { locale: 'de-DE', name: 'German (Deutsch)', flag: '🇩🇪' },
  hi: { locale: 'hi-IN', name: 'Hindi (हिन्दी)', flag: '🇮🇳' },
  it: { locale: 'it-IT', name: 'Italian (Italiano)', flag: '🇮🇹' },
  ja: { locale: 'ja-JP', name: 'Japanese (日本語)', flag: '🇯🇵' },
  zh: { locale: 'zh-CN', name: 'Chinese (中文)', flag: '🇨🇳' },
  ru: { locale: 'ru-RU', name: 'Russian (Русский)', flag: '🇷🇺' },
  pt: { locale: 'pt-BR', name: 'Portuguese (Português)', flag: '🇧🇷' },
  ar: { locale: 'ar-SA', name: 'Arabic (العربية)', flag: '🇸🇦' },
  ko: { locale: 'ko-KR', name: 'Korean (한국어)', flag: '🇰🇷' },
  ta: { locale: 'ta-IN', name: 'Tamil (தமிழ்)', flag: '🇮🇳' },
  te: { locale: 'te-IN', name: 'Telugu (తెలుగు)', flag: '🇮🇳' },
  nl: { locale: 'nl-NL', name: 'Dutch (Nederlands)', flag: '🇳🇱' }
};

export function getLanguageLocale(langCode: string): string {
  const code = langCode.toLowerCase().trim();
  return LANGUAGE_LOCALE_MAP[code]?.locale || (code.length === 2 ? `${code}-${code.toUpperCase()}` : code) || 'en-US';
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
}

/**
 * Speaks text using the browser's speech synthesis engine in the selected language accent.
 */
export function speakText(
  text: string,
  langCode: string = 'en',
  onStart?: () => void,
  onEnd?: () => void,
  onError?: (err: any) => void
): boolean {
  if (!isSpeechSynthesisSupported()) {
    console.warn('Speech synthesis is not supported on this browser/platform');
    if (onError) onError(new Error('Speech synthesis unsupported'));
    return false;
  }

  try {
    window.speechSynthesis.cancel(); // Stop any pending speech

    // Clean text: strip voice note tags, markdown brackets, etc.
    const cleanText = text
      .replace(/\[Voice (?:Note|Message):[^\]]+\]/gi, '')
      .replace(/\[File Attachment:[^\]]+\]/gi, '')
      .replace(/\[\w+\]\s*/g, '')
      .trim();

    if (!cleanText) return false;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    const targetLocale = getLanguageLocale(langCode);
    utterance.lang = targetLocale;
    utterance.rate = 0.95;
    utterance.pitch = 1.0;

    // Pick matching system voice if available
    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase())
      || voices.find((v) => v.lang.toLowerCase().startsWith(langCode.toLowerCase()));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    if (onStart) utterance.onstart = onStart;
    utterance.onend = () => {
      if (onEnd) onEnd();
    };
    utterance.onerror = (e) => {
      console.warn('Speech synthesis utterance error:', e);
      if (onEnd) onEnd();
      if (onError) onError(e);
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch (err) {
    console.error('Failed to trigger speech synthesis:', err);
    if (onEnd) onEnd();
    if (onError) onError(err);
    return false;
  }
}

export function stopSpeech(): void {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}
