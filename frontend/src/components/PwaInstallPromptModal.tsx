import React, { useState, useEffect } from 'react';
import { Download, Globe, Smartphone, Monitor, X, Sparkles, CheckCircle2 } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PwaInstallPromptModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installedSuccess, setInstalledSuccess] = useState(false);

  useEffect(() => {
    // 1. Check if already running as installed standalone PWA
    const standaloneMode =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true ||
      document.referrer.includes('android-app://');

    setIsStandalone(standaloneMode);
    if (standaloneMode) return;

    // 2. Check if user dismissed in this session
    const dismissed = sessionStorage.getItem('chatmee_pwa_prompt_dismissed');
    if (dismissed === 'true') return;

    // 3. Detect iOS Safari
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIos(isIosDevice);

    // 4. Listen for Chrome/Edge/Android beforeinstallprompt event
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Show modal after brief 1s delay
      setTimeout(() => setIsOpen(true), 1000);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // If on iOS or browsers where event doesn't fire immediately, open modal after 1.5s
    const timer = setTimeout(() => {
      if (!sessionStorage.getItem('chatmee_pwa_prompt_dismissed')) {
        setIsOpen(true);
      }
    }, 1500);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      clearTimeout(timer);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setInstalledSuccess(true);
          setTimeout(() => {
            setIsOpen(false);
            sessionStorage.setItem('chatmee_pwa_prompt_dismissed', 'true');
          }, 1800);
        } else {
          handleContinueAsWeb();
        }
      } catch (err) {
        console.warn('Install prompt error:', err);
      }
    } else if (isIos) {
      // iOS doesn't support programmatic prompt, keep modal open showing instructions
      // The instructions are visible in the modal body
    } else {
      // Fallback: Notify desktop/android user where to click
      alert('To install ChatMee, click the install icon ⊕ in your browser address bar, or tap browser menu > "Add to Home Screen".');
      handleContinueAsWeb();
    }
  };

  const handleContinueAsWeb = () => {
    sessionStorage.setItem('chatmee_pwa_prompt_dismissed', 'true');
    setIsOpen(false);
  };

  if (!isOpen || isStandalone) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: 'rgba(2, 6, 23, 0.75)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        animation: 'fadeIn 0.25s ease-out'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          background: 'linear-gradient(145deg, #0f172a, #0b1120)',
          border: '1px solid rgba(59, 130, 246, 0.35)',
          borderRadius: '20px',
          padding: '28px 24px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 25px rgba(59, 130, 246, 0.2)',
          color: '#f8fafc',
          position: 'relative',
          textAlign: 'center'
        }}
      >
        {/* Close / Dismiss 'X' */}
        <button
          onClick={handleContinueAsWeb}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: 'rgba(255, 255, 255, 0.06)',
            border: 'none',
            borderRadius: '50%',
            width: '32px',
            height: '32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#94a3b8',
            cursor: 'pointer'
          }}
          title="Continue as web"
        >
          <X size={16} />
        </button>

        {/* Application Icon & Glow */}
        <div style={{ display: 'inline-flex', position: 'relative', marginBottom: '16px' }}>
          <div
            style={{
              position: 'absolute',
              inset: '-8px',
              background: 'radial-gradient(circle, rgba(59, 130, 246, 0.4) 0%, transparent 70%)',
              borderRadius: '50%',
              filter: 'blur(8px)'
            }}
          />
          <div
            style={{
              position: 'relative',
              width: '64px',
              height: '64px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 16px rgba(37, 99, 235, 0.35)'
            }}
          >
            <Sparkles size={32} color="#ffffff" />
          </div>
        </div>

        {/* Question Title */}
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 8px', color: '#ffffff' }}>
          Do you want to install the application?
        </h2>

        {/* Description Subtitle */}
        <p style={{ fontSize: '0.875rem', color: '#94a3b8', lineHeight: 1.5, margin: '0 0 20px' }}>
          Install <strong>ChatMee</strong> on your device for instant launch, offline messaging, and full-screen experience on both mobile and desktop.
        </p>

        {/* Device Badges */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '12px',
            marginBottom: '20px'
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.75rem',
              color: '#38bdf8',
              background: 'rgba(56, 189, 248, 0.1)',
              padding: '4px 10px',
              borderRadius: '999px',
              border: '1px solid rgba(56, 189, 248, 0.2)'
            }}
          >
            <Smartphone size={13} /> Mobile PWA App
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.75rem',
              color: '#a78bfa',
              background: 'rgba(167, 139, 250, 0.1)',
              padding: '4px 10px',
              borderRadius: '999px',
              border: '1px solid rgba(167, 139, 250, 0.2)'
            }}
          >
            <Monitor size={13} /> Desktop App Window
          </span>
        </div>

        {/* iOS Specific Instructions if Safari */}
        {isIos && (
          <div
            style={{
              background: 'rgba(30, 41, 59, 0.7)',
              border: '1px solid rgba(148, 163, 184, 0.2)',
              borderRadius: '12px',
              padding: '12px',
              fontSize: '0.8rem',
              color: '#cbd5e1',
              marginBottom: '20px',
              textAlign: 'left'
            }}
          >
            <p style={{ margin: '0 0 4px', fontWeight: 600, color: '#38bdf8' }}>iOS Safari Install Steps:</p>
            <ol style={{ margin: 0, paddingLeft: '18px', lineHeight: 1.4 }}>
              <li>Tap the <strong>Share</strong> button (⎋) at the bottom of Safari</li>
              <li>Scroll down and tap <strong>"Add to Home Screen"</strong> (⊞)</li>
              <li>Tap <strong>"Add"</strong> in the top-right corner</li>
            </ol>
          </div>
        )}

        {/* Success Feedback */}
        {installedSuccess && (
          <div
            style={{
              background: 'rgba(34, 197, 94, 0.15)',
              border: '1px solid #22c55e',
              color: '#4ade80',
              padding: '10px',
              borderRadius: '10px',
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              marginBottom: '16px'
            }}
          >
            <CheckCircle2 size={16} /> App installed successfully! Launching...
          </div>
        )}

        {/* Options: Two Prominent Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {/* Option 1: Download / Install */}
          <button
            onClick={handleInstallClick}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '12px',
              padding: '13px 18px',
              fontSize: '0.95rem',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.4)',
              transition: 'transform 0.15s ease, background 0.15s ease'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
            onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
          >
            <Download size={18} />
            Download / Install Application
          </button>

          {/* Option 2: Continue as Web */}
          <button
            onClick={handleContinueAsWeb}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              background: 'transparent',
              color: '#94a3b8',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              borderRadius: '12px',
              padding: '11px 18px',
              fontSize: '0.9rem',
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#ffffff';
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.4)';
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#94a3b8';
              e.currentTarget.style.borderColor = 'rgba(148, 163, 184, 0.25)';
              e.currentTarget.style.background = 'transparent';
            }}
          >
            <Globe size={16} />
            Continue as Web
          </button>
        </div>
      </div>
    </div>
  );
};
