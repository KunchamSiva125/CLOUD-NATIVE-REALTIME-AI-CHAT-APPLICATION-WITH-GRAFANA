import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, X, Send } from 'lucide-react';

interface ChatiaVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendVoiceMessage: (text: string, durationSecs: number) => Promise<void>;
}

export const ChatiaVoiceModal: React.FC<ChatiaVoiceModalProps> = ({
  isOpen,
  onClose,
  onSendVoiceMessage
}) => {
  const [isRecording, setIsRecording] = useState(true);
  const [duration, setDuration] = useState(0);
  const [transcription, setTranscription] = useState('');
  const [waveHeights, setWaveHeights] = useState<number[]>(new Array(24).fill(10));
  const timerRef = useRef<any>(null);
  const animRef = useRef<any>(null);
  const recognitionRef = useRef<any>(null);

  // Initialize recording when modal opens
  useEffect(() => {
    if (!isOpen) {
      if (timerRef.current) clearInterval(timerRef.current);
      if (animRef.current) clearInterval(animRef.current);
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      return;
    }

    setIsRecording(true);
    setDuration(0);
    setTranscription('');

    // Timer
    timerRef.current = setInterval(() => {
      setDuration((prev) => prev + 1);
    }, 1000);

    // Waveform animation
    animRef.current = setInterval(() => {
      setWaveHeights((prev) =>
        prev.map(() => Math.floor(Math.random() * 32) + 6)
      );
    }, 120);

    // Browser SpeechRecognition if supported
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onresult = (event: any) => {
          let interimTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            interimTranscript += event.results[i][0].transcript;
          }
          if (interimTranscript.trim()) {
            setTranscription(interimTranscript);
          }
        };

        recognition.onerror = (e: any) => {
          console.warn('SpeechRecognition error', e);
        };

        recognition.start();
        recognitionRef.current = recognition;
      } catch (e) {
        console.warn('SpeechRecognition initialization error', e);
      }
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (animRef.current) clearInterval(animRef.current);
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleRecording = () => {
    if (isRecording) {
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
      if (animRef.current) clearInterval(animRef.current);
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      setWaveHeights(new Array(24).fill(6));
    } else {
      setIsRecording(true);
      timerRef.current = setInterval(() => setDuration((prev) => prev + 1), 1000);
      animRef.current = setInterval(() => {
        setWaveHeights((prev) => prev.map(() => Math.floor(Math.random() * 32) + 6));
      }, 120);

      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const rec = new SpeechRecognition();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = 'en-US';
          rec.onresult = (event: any) => {
            let text = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
              text += event.results[i][0].transcript;
            }
            if (text.trim()) setTranscription(text);
          };
          rec.start();
          recognitionRef.current = rec;
        } catch {}
      }
    }
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleSend = async () => {
    const finalDuration = duration || 1;
    const cleanText = transcription.trim() || `Voice Note (${formatDuration(finalDuration)})`;
    await onSendVoiceMessage(cleanText, finalDuration);
    onClose();
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.75)',
      backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 100
    }} onClick={onClose}>
      <div
        className="glass-panel"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '420px',
          maxWidth: '92vw',
          background: 'var(--bg-cards)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-xl)',
          padding: '24px',
          boxShadow: 'var(--shadow-elevation-3)'
        }}
      >
        {/* Top Header */}
        <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: isRecording ? 'var(--color-online)' : 'var(--color-away)'
            }} />
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Voice note recorder
            </h3>
          </div>
          <button
            onClick={onClose}
            className="btn-icon"
            style={{ width: '30px', height: '30px', padding: 0 }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Duration Badge */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '3px 12px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-surface-active)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-primary)',
            fontSize: '0.84rem'
          }}>
            <span className="tabular-nums" style={{ fontWeight: 600 }}>{formatDuration(duration)}</span>
            <span style={{ color: 'var(--text-muted)' }}>•</span>
            <span style={{ color: isRecording ? 'var(--color-online)' : 'var(--text-muted)', fontSize: '0.78rem' }}>
              {isRecording ? 'Listening' : 'Paused'}
            </span>
          </div>
        </div>

        {/* Microphone Button */}
        <div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0 16px' }}>
          <button
            onClick={toggleRecording}
            title={isRecording ? 'Tap to pause' : 'Tap to resume'}
            style={{
              width: '64px',
              height: '64px',
              borderRadius: 'var(--radius-lg)',
              background: isRecording ? 'var(--color-primary-accent)' : 'var(--bg-surface-active)',
              border: '1px solid var(--border-subtle)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'var(--transition-smooth)'
            }}
          >
            {isRecording ? <Mic size={26} /> : <MicOff size={26} />}
          </button>
        </div>

        {/* Dynamic Waveform Visualizer */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '3px',
          height: '36px',
          width: '100%',
          marginBottom: '16px'
        }}>
          {waveHeights.map((h, i) => (
            <div
              key={i}
              style={{
                width: '3px',
                height: `${h}px`,
                background: isRecording ? 'var(--color-primary-accent)' : 'var(--text-muted)',
                borderRadius: '2px',
                opacity: isRecording ? 0.9 : 0.35,
                transition: 'height 0.1s ease'
              }}
            />
          ))}
        </div>

        {/* Live Speech-to-Text Transcription Box */}
        <div style={{
          width: '100%',
          minHeight: '64px',
          maxHeight: '100px',
          overflowY: 'auto',
          background: 'var(--bg-surface-active)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          padding: '10px 12px',
          margin: '0 0 18px',
          textAlign: 'center'
        }}>
          {transcription ? (
            <p style={{ fontSize: '0.86rem', lineHeight: '1.4', color: 'var(--text-primary)', fontWeight: 500 }}>
              {transcription}
            </p>
          ) : (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {isRecording ? 'Speak into your microphone...' : 'Recording paused. Click to resume.'}
            </p>
          )}
        </div>

        {/* Bottom Actions */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '10px' }}>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary"
            style={{ flex: 1, justifyContent: 'center', padding: '8px 14px', fontSize: '0.84rem' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSend}
            disabled={duration === 0 && !transcription.trim()}
            className="btn-primary"
            style={{
              flex: 1.2,
              justifyContent: 'center',
              padding: '8px 14px',
              fontSize: '0.84rem',
              opacity: (duration > 0 || transcription.trim()) ? 1 : 0.5,
              cursor: (duration > 0 || transcription.trim()) ? 'pointer' : 'not-allowed'
            }}
          >
            <Send size={14} /> Send voice note
          </button>
        </div>
      </div>
    </div>
  );
};