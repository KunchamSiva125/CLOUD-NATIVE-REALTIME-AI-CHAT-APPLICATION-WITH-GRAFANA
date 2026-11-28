import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Volume2,
  Mic,
  MicOff,
  Languages,
  BookOpen,
  ArrowRightLeft,
  Copy,
  Check,
  Send,
  Loader2,
  Sparkles,
  VolumeX,
  CornerDownLeft
} from 'lucide-react';
import { api } from '../services/api';
import {
  speakText,
  stopSpeech,
  isSpeechRecognitionSupported,
  LANGUAGE_LOCALE_MAP
} from '../utils/speechUtils';

interface LanguageTranslatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendToChat: (text: string) => void;
  onInsertIntoComposer: (text: string) => void;
  initialWord?: string;
  initialTargetLang?: string;
}

export const LanguageTranslatorModal: React.FC<LanguageTranslatorModalProps> = ({
  isOpen,
  onClose,
  onSendToChat,
  onInsertIntoComposer,
  initialWord = '',
  initialTargetLang = 'es'
}) => {
  const [activeTab, setActiveTab] = useState<'spoken' | 'word'>('spoken');

  // ------------------ SPOKEN TRANSLATOR STATE ------------------
  const [spokenSourceLang, setSpokenSourceLang] = useState('en');
  const [spokenTargetLang, setSpokenTargetLang] = useState(initialTargetLang || 'es');
  const [spokenInputText, setSpokenInputText] = useState('');
  const [spokenTranslatedText, setSpokenTranslatedText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isTranslatingSpoken, setIsTranslatingSpoken] = useState(false);
  const [autoSpeakOutput, setAutoSpeakOutput] = useState(true);
  const [isPlayingInputAudio, setIsPlayingInputAudio] = useState(false);
  const [isPlayingOutputAudio, setIsPlayingOutputAudio] = useState(false);
  const [spokenCopied, setSpokenCopied] = useState(false);

  // ------------------ WORD TRANSLATOR STATE ------------------
  const [wordInput, setWordInput] = useState(initialWord || '');
  const [wordTargetLang, setWordTargetLang] = useState(initialTargetLang || 'es');
  const [wordTranslation, setWordTranslation] = useState('');
  const [isTranslatingWord, setIsTranslatingWord] = useState(false);
  const [wordCopied, setWordCopied] = useState(false);
  const [multiLangResults, setMultiLangResults] = useState<Record<string, string>>({});
  const [activeSpeakingWordLang, setActiveSpeakingWordLang] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);

  // Update initial word if passed
  useEffect(() => {
    if (initialWord) {
      setWordInput(initialWord);
      setActiveTab('word');
      handleTranslateWord(initialWord, wordTargetLang);
    }
  }, [initialWord]);

  // Real-time live translation for Word Translator as user types
  useEffect(() => {
    const clean = wordInput.trim();
    if (!clean) {
      setWordTranslation('');
      setMultiLangResults({});
      return;
    }
    const timer = setTimeout(() => {
      handleTranslateWord(clean, wordTargetLang);
    }, 350);

    return () => clearTimeout(timer);
  }, [wordInput, wordTargetLang]);

  // Real-time live translation for Spoken Voice input
  useEffect(() => {
    const clean = spokenInputText.trim();
    if (!clean || isListening) return;
    const timer = setTimeout(() => {
      handleTranslateSpoken(clean, spokenTargetLang, spokenSourceLang);
    }, 400);

    return () => clearTimeout(timer);
  }, [spokenInputText, spokenTargetLang, spokenSourceLang, isListening]);

  // Clean up speech on unmount
  useEffect(() => {
    return () => {
      stopSpeech();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  if (!isOpen) return null;

  // ------------------ SPEECH RECOGNITION (SPOKEN TRANSLATOR) ------------------
  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const startListening = () => {
    if (!isSpeechRecognitionSupported()) {
      alert('Speech recognition is not supported on this browser. You can type or paste your spoken phrase directly into the input box below.');
      return;
    }

    try {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = LANGUAGE_LOCALE_MAP[spokenSourceLang]?.locale || 'en-US';

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript.trim()) {
          setSpokenInputText(transcript);
        }
      };

      rec.onerror = (e: any) => {
        console.warn('Speech recognition error', e);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      rec.start();
      recognitionRef.current = rec;
    } catch (e) {
      console.error('Failed to start speech recognition', e);
      setIsListening(false);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsListening(false);
    // If we have input text, trigger translation automatically
    if (spokenInputText.trim()) {
      handleTranslateSpoken(spokenInputText, spokenTargetLang, spokenSourceLang);
    }
  };

  // ------------------ TRANSLATION EXECUTION ------------------
  const handleTranslateSpoken = async (text: string, target: string, source: string) => {
    if (!text.trim()) return;
    setIsTranslatingSpoken(true);
    try {
      const res = await api.translateText(text, target, source);
      setSpokenTranslatedText(res.translatedText);

      // Auto speak translated output if enabled
      if (autoSpeakOutput && res.translatedText) {
        setIsPlayingOutputAudio(true);
        speakText(
          res.translatedText,
          target,
          () => setIsPlayingOutputAudio(true),
          () => setIsPlayingOutputAudio(false),
          () => setIsPlayingOutputAudio(false)
        );
      }
    } catch (err) {
      console.error('Translation error:', err);
      setSpokenTranslatedText(`[${target.toUpperCase()}] ${text}`);
    } finally {
      setIsTranslatingSpoken(false);
    }
  };

  const handleTranslateWord = async (word: string, target: string) => {
    const clean = word.trim();
    if (!clean) {
      setWordTranslation('');
      setMultiLangResults({});
      return;
    }

    setIsTranslatingWord(true);
    try {
      // 1. Primary target language translation
      const primaryRes = await api.translateText(clean, target);
      setWordTranslation(primaryRes.translatedText);

      // 2. Multi-language matrix (Spanish, French, German, Hindi, Italian, Japanese)
      const matrixLangs = ['es', 'fr', 'de', 'hi', 'it', 'ja'].filter((l) => l !== target);
      const results: Record<string, string> = {
        [target]: primaryRes.translatedText
      };

      // Parallel batch fetch for top languages
      await Promise.all(
        matrixLangs.map(async (l) => {
          try {
            const r = await api.translateText(clean, l);
            results[l] = r.translatedText;
          } catch {
            results[l] = `[${l.toUpperCase()}] ${clean}`;
          }
        })
      );

      setMultiLangResults(results);
    } catch (err) {
      console.warn('Word translation failed:', err);
      setWordTranslation(`[${target.toUpperCase()}] ${clean}`);
    } finally {
      setIsTranslatingWord(false);
    }
  };

  const handleSwapSpokenLanguages = () => {
    const oldSrc = spokenSourceLang;
    const oldTgt = spokenTargetLang;
    setSpokenSourceLang(oldTgt);
    setSpokenTargetLang(oldSrc);
    // Swap texts if available
    if (spokenTranslatedText) {
      setSpokenInputText(spokenTranslatedText);
      setSpokenTranslatedText('');
    }
  };

  const handleSpeakWord = (text: string, lang: string) => {
    if (activeSpeakingWordLang === lang) {
      stopSpeech();
      setActiveSpeakingWordLang(null);
      return;
    }

    setActiveSpeakingWordLang(lang);
    speakText(
      text,
      lang,
      () => setActiveSpeakingWordLang(lang),
      () => setActiveSpeakingWordLang(null),
      () => setActiveSpeakingWordLang(null)
    );
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(5, 8, 15, 0.78)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={onClose}
    >
      <div
        className="glass-panel"
        style={{
          width: '680px',
          maxWidth: '100%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-cards)',
          borderRadius: 'var(--radius-xl)',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-elevation-3)',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div style={{
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface-active)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-primary-accent)',
              boxShadow: 'none'
            }}>
              <Languages size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.08rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Language translator
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                Real-time speech translation and dictionary lookup
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn-icon"
            style={{ width: '30px', height: '30px', borderRadius: 'var(--radius-md)' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Navigation Pill Selector */}
        <div style={{ padding: '12px 20px 0' }}>
          <div style={{
            display: 'flex',
            background: 'var(--bg-surface)',
            padding: '3px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)'
          }}>
            <button
              type="button"
              onClick={() => setActiveTab('spoken')}
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '8px 14px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.84rem',
                fontWeight: 500,
                border: 'none',
                cursor: 'pointer',
                background: activeTab === 'spoken' ? 'var(--color-primary-accent)' : 'transparent',
                color: activeTab === 'spoken' ? '#ffffff' : 'var(--text-secondary)',
                transition: 'var(--transition-smooth)',
                boxShadow: 'none'
              }}
            >
              <Mic size={15} /> Spoken voice translator
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('word')}
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '8px 14px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.84rem',
                fontWeight: 500,
                border: 'none',
                cursor: 'pointer',
                background: activeTab === 'word' ? 'var(--color-primary-accent)' : 'transparent',
                color: activeTab === 'word' ? '#ffffff' : 'var(--text-secondary)',
                transition: 'var(--transition-smooth)',
                boxShadow: 'none'
              }}
            >
              <BookOpen size={15} /> Word & term translator
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>

          {/* ==============================================================
              TAB 1: SPOKEN VOICE TRANSLATOR
             ============================================================== */}
          {activeTab === 'spoken' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

              {/* Language Selection & Swap Bar */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                background: 'rgba(255, 255, 255, 0.03)',
                padding: '10px 14px',
                borderRadius: '14px',
                border: '1px solid var(--border-subtle)'
              }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Speak In (Source)
                  </label>
                  <select
                    value={spokenSourceLang}
                    onChange={(e) => setSpokenSourceLang(e.target.value)}
                    className="input-field"
                    style={{ height: '36px', fontSize: '0.85rem', padding: '0 10px', cursor: 'pointer' }}
                  >
                    {Object.entries(LANGUAGE_LOCALE_MAP).map(([code, meta]) => (
                      <option key={code} value={code}>
                        {meta.flag} {meta.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleSwapSpokenLanguages}
                  className="btn-icon"
                  style={{
                    width: '36px',
                    height: '36px',
                    marginTop: '16px',
                    borderRadius: '50%',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--border-subtle)'
                  }}
                  title="Swap Languages"
                >
                  <ArrowRightLeft size={16} />
                </button>

                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Translate & Speak To
                  </label>
                  <select
                    value={spokenTargetLang}
                    onChange={(e) => {
                      setSpokenTargetLang(e.target.value);
                      if (spokenInputText.trim()) {
                        handleTranslateSpoken(spokenInputText, e.target.value, spokenSourceLang);
                      }
                    }}
                    className="input-field"
                    style={{ height: '36px', fontSize: '0.85rem', padding: '0 10px', cursor: 'pointer' }}
                  >
                    {Object.entries(LANGUAGE_LOCALE_MAP).map(([code, meta]) => (
                      <option key={code} value={code}>
                        {meta.flag} {meta.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Big Interactive Microphone Speaking Controller */}
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '24px 16px',
                background: 'linear-gradient(180deg, rgba(168, 85, 247, 0.08) 0%, rgba(99, 102, 241, 0.04) 100%)',
                borderRadius: '18px',
                border: '1px dashed rgba(168, 85, 247, 0.35)',
                textAlign: 'center'
              }}>
                <button
                  type="button"
                  onClick={toggleListening}
                  style={{
                    width: '74px',
                    height: '74px',
                    borderRadius: '50%',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    background: isListening
                      ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
                      : 'linear-gradient(135deg, #a855f7 0%, #6366f1 100%)',
                    boxShadow: isListening
                      ? '0 0 0 10px rgba(239, 68, 68, 0.25), 0 0 24px rgba(239, 68, 68, 0.5)'
                      : '0 8px 24px rgba(124, 58, 237, 0.45)',
                    transition: 'all 0.25s ease'
                  }}
                  title={isListening ? 'Click to Stop Listening & Translate' : 'Click to Speak into Microphone'}
                >
                  {isListening ? <MicOff size={30} /> : <Mic size={30} />}
                </button>

                <div style={{ marginTop: '12px' }}>
                  <div style={{ fontSize: '0.94rem', fontWeight: 600, color: isListening ? '#f87171' : 'var(--text-primary)' }}>
                    {isListening ? 'Listening to speech... Click to finish' : 'Click to Speak in ' + (LANGUAGE_LOCALE_MAP[spokenSourceLang]?.name || 'your language')}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {isListening ? 'Speak naturally into your microphone' : 'Or type your text below to translate and listen to spoken audio'}
                  </div>
                </div>

                {/* Auto-speak toggle */}
                <label style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginTop: '12px',
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer'
                }}>
                  <input
                    type="checkbox"
                    checked={autoSpeakOutput}
                    onChange={(e) => setAutoSpeakOutput(e.target.checked)}
                    style={{ accentColor: '#a855f7' }}
                  />
                  <span>Automatically speak translated voice output aloud</span>
                </label>
              </div>

              {/* Spoken Text Inputs & Outputs Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>

                {/* Original Spoken Text Box */}
                <div style={{
                  background: 'rgba(0, 0, 0, 0.22)',
                  borderRadius: '14px',
                  padding: '14px',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      {LANGUAGE_LOCALE_MAP[spokenSourceLang]?.flag} Original Speech
                    </span>
                    {spokenInputText && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isPlayingInputAudio) {
                            stopSpeech();
                            setIsPlayingInputAudio(false);
                          } else {
                            speakText(
                              spokenInputText,
                              spokenSourceLang,
                              () => setIsPlayingInputAudio(true),
                              () => setIsPlayingInputAudio(false),
                              () => setIsPlayingInputAudio(false)
                            );
                          }
                        }}
                        className="btn-icon"
                        style={{ padding: '3px 8px', fontSize: '0.74rem', gap: '4px', display: 'flex', alignItems: 'center' }}
                        title="Listen to original pronunciation"
                      >
                        {isPlayingInputAudio ? <VolumeX size={14} color="#f87171" /> : <Volume2 size={14} color="#a855f7" />}
                        <span>{isPlayingInputAudio ? 'Stop' : 'Listen'}</span>
                      </button>
                    )}
                  </div>

                  <textarea
                    value={spokenInputText}
                    onChange={(e) => setSpokenInputText(e.target.value)}
                    placeholder="Transcribed speech appears here, or type/paste text directly..."
                    rows={4}
                    className="input-field"
                    style={{ resize: 'none', fontSize: '0.88rem', flex: 1, padding: '10px' }}
                  />

                  <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      onClick={() => handleTranslateSpoken(spokenInputText, spokenTargetLang, spokenSourceLang)}
                      disabled={!spokenInputText.trim() || isTranslatingSpoken}
                      className="btn-primary"
                      style={{ padding: '6px 14px', fontSize: '0.8rem', gap: '6px', display: 'flex', alignItems: 'center' }}
                    >
                      {isTranslatingSpoken ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                      <span>Translate</span>
                    </button>
                  </div>
                </div>

                {/* Translated Output Box with TTS Audio */}
                <div style={{
                  background: 'rgba(124, 58, 237, 0.08)',
                  borderRadius: '14px',
                  padding: '14px',
                  border: '1px solid rgba(139, 92, 246, 0.3)',
                  display: 'flex',
                  flexDirection: 'column'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--color-violet-400)', textTransform: 'uppercase' }}>
                      {LANGUAGE_LOCALE_MAP[spokenTargetLang]?.flag} Spoken Translation
                    </span>
                    {spokenTranslatedText && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            if (isPlayingOutputAudio) {
                              stopSpeech();
                              setIsPlayingOutputAudio(false);
                            } else {
                              speakText(
                                spokenTranslatedText,
                                spokenTargetLang,
                                () => setIsPlayingOutputAudio(true),
                                () => setIsPlayingOutputAudio(false),
                                () => setIsPlayingOutputAudio(false)
                              );
                            }
                          }}
                          className="btn-icon"
                          style={{
                            padding: '3px 8px',
                            fontSize: '0.74rem',
                            gap: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            background: isPlayingOutputAudio ? 'rgba(239, 68, 68, 0.2)' : 'rgba(168, 85, 247, 0.2)'
                          }}
                          title="Speak Translation Out Loud"
                        >
                          {isPlayingOutputAudio ? <VolumeX size={14} color="#f87171" /> : <Volume2 size={14} color="#a855f7" />}
                          <span>{isPlayingOutputAudio ? 'Stop Voice' : 'Speak Voice'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div style={{
                    flex: 1,
                    minHeight: '80px',
                    padding: '10px',
                    borderRadius: '8px',
                    background: 'rgba(0, 0, 0, 0.25)',
                    fontSize: '0.92rem',
                    color: '#ffffff',
                    lineHeight: '1.45',
                    overflowY: 'auto'
                  }}>
                    {isTranslatingSpoken ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                        <Loader2 size={16} className="animate-spin" /> Translating voice...
                      </div>
                    ) : spokenTranslatedText ? (
                      <div>{spokenTranslatedText}</div>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                        Translated output will appear here with audio pronunciation...
                      </span>
                    )}
                  </div>

                  {/* Actions for Translated Output */}
                  {spokenTranslatedText && (
                    <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(spokenTranslatedText);
                          setSpokenCopied(true);
                          setTimeout(() => setSpokenCopied(false), 2000);
                        }}
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '0.78rem', gap: '4px', display: 'flex', alignItems: 'center' }}
                      >
                        {spokenCopied ? <Check size={13} color="#4ade80" /> : <Copy size={13} />}
                        <span>{spokenCopied ? 'Copied' : 'Copy'}</span>
                      </button>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            onInsertIntoComposer(spokenTranslatedText);
                            onClose();
                          }}
                          className="btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.78rem', gap: '4px', display: 'flex', alignItems: 'center' }}
                          title="Insert translated text into chat composer"
                        >
                          <CornerDownLeft size={13} />
                          <span>Insert</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onSendToChat(`🌐 [${spokenTargetLang.toUpperCase()} Spoken]: ${spokenTranslatedText}`);
                            onClose();
                          }}
                          className="btn-primary"
                          style={{ padding: '6px 14px', fontSize: '0.78rem', gap: '4px', display: 'flex', alignItems: 'center' }}
                          title="Directly send translated voice message to conversation"
                        >
                          <Send size={13} />
                          <span>Send to Chat</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

              </div>

            </div>
          )}

          {/* ==============================================================
              TAB 2: WORD & TERM TRANSLATOR
             ============================================================== */}
          {activeTab === 'word' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

              {/* Word Search Bar with Language Picker */}
              <div style={{
                display: 'flex',
                gap: '10px',
                alignItems: 'center',
                background: 'rgba(0, 0, 0, 0.25)',
                padding: '6px 12px',
                borderRadius: '16px',
                border: '1px solid var(--border-subtle)'
              }}>
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <BookOpen size={18} color="var(--color-violet-400)" />
                  <input
                    type="text"
                    value={wordInput}
                    onChange={(e) => setWordInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleTranslateWord(wordInput, wordTargetLang);
                      }
                    }}
                    placeholder="Type a word or term (e.g. 'Innovation', 'Serendipity', 'Welcome')..."
                    className="input-field"
                    style={{ border: 'none', background: 'transparent', height: '40px', fontSize: '0.92rem', padding: '0 4px', boxShadow: 'none' }}
                    autoFocus
                  />
                  {wordInput && (
                    <button
                      type="button"
                      onClick={() => setWordInput('')}
                      className="btn-icon"
                      style={{ padding: '4px' }}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div style={{ width: '170px' }}>
                  <select
                    value={wordTargetLang}
                    onChange={(e) => {
                      setWordTargetLang(e.target.value);
                      if (wordInput.trim()) {
                        handleTranslateWord(wordInput, e.target.value);
                      }
                    }}
                    className="input-field"
                    style={{ height: '36px', fontSize: '0.82rem', padding: '0 8px', cursor: 'pointer' }}
                  >
                    {Object.entries(LANGUAGE_LOCALE_MAP).map(([code, meta]) => (
                      <option key={code} value={code}>
                        {meta.flag} {meta.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => handleTranslateWord(wordInput, wordTargetLang)}
                  disabled={!wordInput.trim() || isTranslatingWord}
                  className="btn-primary"
                  style={{ padding: '8px 16px', fontSize: '0.84rem', gap: '6px', display: 'flex', alignItems: 'center' }}
                >
                  {isTranslatingWord ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                  <span>Translate</span>
                </button>
              </div>

              {/* Real-Time Live Status Indicator */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: isTranslatingWord ? '#f59e0b' : '#10b981', display: 'inline-block' }} />
                  {isTranslatingWord ? 'Translating in real time...' : 'Real-time Neural Translation (Hugging Face MarianMT & Deep-Translator)'}
                </span>
                {wordInput && (
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                    {wordInput.split(/\s+/).filter(Boolean).length} word{wordInput.split(/\s+/).filter(Boolean).length > 1 ? 's' : ''}
                  </span>
                )}
              </div>

              {/* Main Word Translation Result Card */}
              {wordTranslation ? (
                <div style={{
                  background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.12) 0%, rgba(99, 102, 241, 0.06) 100%)',
                  borderRadius: '18px',
                  padding: '18px 22px',
                  border: '1px solid rgba(139, 92, 246, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px'
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-violet-400)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {LANGUAGE_LOCALE_MAP[wordTargetLang]?.flag} {LANGUAGE_LOCALE_MAP[wordTargetLang]?.name}
                      </span>
                      <span style={{ fontSize: '0.72rem', background: 'rgba(255,255,255,0.08)', padding: '2px 8px', borderRadius: '8px', color: 'var(--text-muted)' }}>
                        Original: "{wordInput}"
                      </span>
                    </div>
                    <div style={{ fontSize: '1.45rem', fontWeight: 700, color: '#ffffff', letterSpacing: '0.01em' }}>
                      {wordTranslation}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {/* Speak Pronunciation Button */}
                    <button
                      type="button"
                      onClick={() => handleSpeakWord(wordTranslation, wordTargetLang)}
                      className="btn-secondary"
                      style={{
                        padding: '8px 14px',
                        fontSize: '0.82rem',
                        gap: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        background: activeSpeakingWordLang === wordTargetLang ? 'rgba(168, 85, 247, 0.35)' : 'rgba(255, 255, 255, 0.06)'
                      }}
                      title="Listen to correct word pronunciation"
                    >
                      <Volume2 size={16} color={activeSpeakingWordLang === wordTargetLang ? '#c084fc' : '#a855f7'} />
                      <span>{activeSpeakingWordLang === wordTargetLang ? 'Speaking...' : 'Speak'}</span>
                    </button>

                    {/* Copy Button */}
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(wordTranslation);
                        setWordCopied(true);
                        setTimeout(() => setWordCopied(false), 2000);
                      }}
                      className="btn-secondary"
                      style={{ padding: '8px 12px', fontSize: '0.82rem' }}
                      title="Copy translated word"
                    >
                      {wordCopied ? <Check size={15} color="#4ade80" /> : <Copy size={15} />}
                    </button>

                    {/* Insert into composer */}
                    <button
                      type="button"
                      onClick={() => {
                        onInsertIntoComposer(wordTranslation);
                        onClose();
                      }}
                      className="btn-primary"
                      style={{ padding: '8px 16px', fontSize: '0.82rem', gap: '6px', display: 'flex', alignItems: 'center' }}
                      title="Insert word into active message"
                    >
                      <CornerDownLeft size={14} />
                      <span>Insert Word</span>
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Multi-Language Comparison Grid */}
              <div>
                <h4 style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Multi-Language Word Matrix (Instant Listen & Pronounce)
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                  {['es', 'fr', 'de', 'hi', 'it', 'ja'].map((langKey) => {
                    const meta = LANGUAGE_LOCALE_MAP[langKey];
                    const translatedWord = multiLangResults[langKey] || (wordInput ? '...' : '—');
                    const isSpeakingThis = activeSpeakingWordLang === langKey;

                    return (
                      <div
                        key={langKey}
                        style={{
                          background: 'rgba(0, 0, 0, 0.2)',
                          borderRadius: '12px',
                          padding: '12px',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px'
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span>{meta?.flag}</span>
                            <span>{meta?.name?.split(' ')[0]}</span>
                          </div>
                          <div style={{ fontSize: '0.96rem', fontWeight: 600, color: '#ffffff', marginTop: '3px' }}>
                            {translatedWord}
                          </div>
                        </div>

                        {translatedWord && translatedWord !== '—' && translatedWord !== '...' && (
                          <button
                            type="button"
                            onClick={() => handleSpeakWord(translatedWord, langKey)}
                            className="btn-icon"
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              background: isSpeakingThis ? 'rgba(168, 85, 247, 0.35)' : 'rgba(255, 255, 255, 0.05)'
                            }}
                            title={`Listen in ${meta?.name}`}
                          >
                            <Volume2 size={13} color={isSpeakingThis ? '#c084fc' : 'var(--text-secondary)'} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Modal Bottom Footer */}
        <div style={{
          padding: '14px 24px',
          borderTop: '1px solid var(--border-subtle)',
          background: 'rgba(0, 0, 0, 0.15)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            Supports Web Speech Synthesis (TTS), MarianMT & Deep-Translator
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary"
            style={{ padding: '6px 16px', fontSize: '0.82rem' }}
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
