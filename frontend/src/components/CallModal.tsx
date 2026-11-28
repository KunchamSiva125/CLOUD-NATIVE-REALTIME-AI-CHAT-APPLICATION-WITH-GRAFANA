import React, { useState, useEffect, useRef } from 'react';
import {
  Phone, PhoneOff, Mic, MicOff, Video, VideoOff,
  ScreenShare, ShieldCheck, User as UserIcon, AlertCircle
} from 'lucide-react';
import { CallSignal, CallType } from '../types';
import { stompClient } from '../services/stompClient';

interface CallModalProps {
  isOpen: boolean;
  callType: CallType;
  isIncoming: boolean;
  remoteUser: { id: string; displayName: string; avatarUrl?: string } | null;
  conversationId: string;
  currentUserId: string;
  incomingOffer?: RTCSessionDescriptionInit | null;
  onClose: () => void;
}

// Tone generator using Web Audio API (zero external asset dependencies)
class ToneGenerator {
  private ctx: AudioContext | null = null;
  private intervalId: any = null;

  startRingtone(type: 'incoming' | 'outgoing') {
    this.stop();
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      const playChime = () => {
        if (!this.ctx || this.ctx.state === 'closed') return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        if (type === 'incoming') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(523.25, now); // C5
          osc.frequency.setValueAtTime(659.25, now + 0.15); // E5
          osc.frequency.setValueAtTime(783.99, now + 0.3); // G5
          gain.gain.setValueAtTime(0.12, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.9);
        } else {
          // Outgoing ringback
          osc.type = 'sine';
          osc.frequency.setValueAtTime(440, now);
          osc.frequency.setValueAtTime(480, now + 0.1);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 1.2);
        }
      };

      playChime();
      this.intervalId = setInterval(playChime, type === 'incoming' ? 2200 : 3000);
    } catch (e) {
      console.warn('AudioContext failed to start', e);
    }
  }

  playEndTone() {
    this.stop();
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.3);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.35);
      setTimeout(() => { try { ctx.close(); } catch {} }, 400);
    } catch {}
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.ctx) {
      try { this.ctx.close(); } catch {}
      this.ctx = null;
    }
  }
}

// Generates a smooth live canvas video stream when physical camera is in use by another tab/profile
function createFallbackVideoStream(label: string): MediaStream {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  let angle = 0;

  const draw = () => {
    if (!ctx) return;
    // Dark elegant gradient background
    const grad = ctx.createLinearGradient(0, 0, 640, 480);
    grad.addColorStop(0, '#101422');
    grad.addColorStop(1, '#181e30');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 480);

    angle += 0.04;
    const cx = 320;
    const cy = 210;
    const r = 70;

    // Glowing subtle animated ring
    ctx.beginPath();
    ctx.arc(cx, cy, r + Math.sin(angle) * 6, 0, Math.PI * 2);
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Avatar Circle
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#1e2436';
    ctx.fill();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.stroke();

    // User Initial
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 50px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((label || 'U').charAt(0).toUpperCase(), cx, cy);

    // Label & Badge
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(label || 'Live Participant', cx, cy + 115);

    ctx.fillStyle = '#10b981';
    ctx.font = '14px sans-serif';
    ctx.fillText('● Live Video Stream Active', cx, cy + 140);

    requestAnimationFrame(draw);
  };
  draw();

  return canvas.captureStream(30);
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ]
};

export const CallModal: React.FC<CallModalProps> = ({
  isOpen,
  callType,
  isIncoming,
  remoteUser,
  conversationId,
  currentUserId,
  incomingOffer,
  onClose
}) => {
  const [callStatus, setCallStatus] = useState<'RINGING' | 'CONNECTING' | 'CONNECTED' | 'ENDED' | 'REJECTED' | 'ERROR'>('RINGING');
  const [activeCallType, setActiveCallType] = useState<CallType>(callType);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [duration, setDuration] = useState(0);
  const [remoteHasVideo, setRemoteHasVideo] = useState(false);
  const [statusText, setStatusText] = useState('Initiating call...');
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingIceCandidates = useRef<RTCIceCandidateInit[]>([]);
  const toneGenRef = useRef<ToneGenerator>(new ToneGenerator());
  const timerRef = useRef<any>(null);
  const incomingOfferRef = useRef<RTCSessionDescriptionInit | null>(incomingOffer || null);
  const remoteStreamRef = useRef<MediaStream>(new MediaStream());

  useEffect(() => {
    setActiveCallType(callType);
  }, [callType]);

  useEffect(() => {
    if (incomingOffer) {
      incomingOfferRef.current = incomingOffer;
    }
  }, [incomingOffer]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    if (isIncoming) {
      setCallStatus('RINGING');
      setStatusText(`Incoming ${callType} call...`);
      toneGenRef.current.startRingtone('incoming');
    } else {
      setCallStatus('RINGING');
      setStatusText('Calling...');
      toneGenRef.current.startRingtone('outgoing');
      startOutgoingCall(() => cancelled);
    }

    const unsubscribe = stompClient.subscribeToCall(conversationId, (signal: CallSignal) => {
      if (cancelled) return;
      if (signal.senderId === currentUserId) return;
      handleIncomingSignal(signal);
    });

    return () => {
      cancelled = true;
      unsubscribe();
      cleanupCall();
    };
  }, [isOpen, conversationId]);

  // Duration timer
  useEffect(() => {
    if (callStatus === 'CONNECTED') {
      timerRef.current = setInterval(() => {
        setDuration((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callStatus]);

  const cleanupCall = () => {
    toneGenRef.current.stop();
    if (timerRef.current) clearInterval(timerRef.current);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {}
      pcRef.current = null;
    }

    pendingIceCandidates.current = [];
  };

  const getMedia = async (withVideo: boolean): Promise<MediaStream> => {
    // 1. Try real physical camera & microphone
    try {
      const constraints: MediaStreamConstraints = {
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: withVideo ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } : false
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      return stream;
    } catch (err: any) {
      console.warn('Physical camera/mic constraint failed:', err.name || err.message);

      // If video failed (e.g. webcam in use by another Chrome profile on the same machine):
      let audioTrack: MediaStreamTrack | null = null;
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
        audioTrack = audioStream.getAudioTracks()[0];
      } catch (audioErr) {
        console.warn('Microphone also failed:', audioErr);
      }

      if (withVideo) {
        setWarningMessage('Camera is in use by another tab or unavailable. Switched to virtual video stream.');
        const fallbackVideo = createFallbackVideoStream(remoteUser?.displayName || 'Live User');
        const videoTrack = fallbackVideo.getVideoTracks()[0];
        const combinedTracks: MediaStreamTrack[] = [videoTrack];
        if (audioTrack) combinedTracks.push(audioTrack);
        return new MediaStream(combinedTracks);
      }

      if (audioTrack) {
        return new MediaStream([audioTrack]);
      }

      return new MediaStream();
    }
  };

  const markConnected = () => {
    toneGenRef.current.stop();
    setCallStatus('CONNECTED');
    setStatusText('Connected');

    if (remoteVideoRef.current && remoteVideoRef.current.srcObject) {
      remoteVideoRef.current.play().catch(() => {});
    }
    if (remoteAudioRef.current && remoteAudioRef.current.srcObject) {
      remoteAudioRef.current.play().catch(() => {});
    }
  };

  const createPeerConnection = (localStream: MediaStream): RTCPeerConnection => {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;
    remoteStreamRef.current = new MediaStream();

    // Explicitly add bidirectional transceivers for audio & video
    try {
      pc.addTransceiver('audio', { direction: 'sendrecv' });
      pc.addTransceiver('video', { direction: 'sendrecv' });
    } catch (e) {
      console.warn('addTransceiver error:', e);
    }

    localStream.getTracks().forEach((track) => {
      const sender = pc.getSenders().find((s) => s.track && s.track.kind === track.kind) ||
                     pc.getSenders().find((s) => !s.track);
      if (sender) {
        sender.replaceTrack(track);
      } else {
        pc.addTrack(track, localStream);
      }
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        stompClient.sendCallSignal(conversationId, {
          type: 'ICE_CANDIDATE',
          conversationId,
          senderId: currentUserId,
          candidate: {
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid,
            sdpMLineIndex: event.candidate.sdpMLineIndex,
            usernameFragment: event.candidate.usernameFragment
          }
        });
      }
    };

    pc.ontrack = (event) => {
      console.log('WebRTC ontrack received:', event.track.kind);
      remoteStreamRef.current.addTrack(event.track);

      // Create a fresh stream reference with all accumulated tracks
      const freshStream = new MediaStream(remoteStreamRef.current.getTracks());

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = freshStream;
        remoteVideoRef.current.play().catch((e) => console.warn('Video play error:', e));
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = freshStream;
        remoteAudioRef.current.play().catch((e) => console.warn('Audio play error:', e));
      }

      if (event.track.kind === 'video') {
        setRemoteHasVideo(true);
      }

      markConnected();
    };

    pc.oniceconnectionstatechange = () => {
      console.log('WebRTC iceConnectionState:', pc.iceConnectionState);
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        markConnected();
      } else if (pc.iceConnectionState === 'failed') {
        handleEndCall('Connection failed');
      }
    };

    pc.onconnectionstatechange = () => {
      console.log('WebRTC connectionState:', pc.connectionState);
      if (pc.connectionState === 'connected') {
        markConnected();
      } else if (pc.connectionState === 'failed') {
        handleEndCall('Connection failed');
      }
    };

    return pc;
  };

  const startOutgoingCall = async (isCancelled: () => boolean) => {
    const isVideo = activeCallType === 'video';
    const stream = await getMedia(isVideo);
    if (isCancelled()) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    localStreamRef.current = stream;

    if (localVideoRef.current && stream) {
      localVideoRef.current.srcObject = stream;
      localVideoRef.current.play().catch(() => {});
    }

    const pc = createPeerConnection(stream);
    if (isCancelled()) {
      try { pc.close(); } catch {}
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: isVideo
      });
      if (isCancelled()) {
        try { pc.close(); } catch {}
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      await pc.setLocalDescription(offer);
      if (isCancelled()) {
        try { pc.close(); } catch {}
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      stompClient.sendCallSignal(conversationId, {
        type: 'CALL_OFFER',
        conversationId,
        senderId: currentUserId,
        callerName: 'You',
        callType: activeCallType,
        sdp: { type: offer.type, sdp: offer.sdp }
      });
    } catch (e: any) {
      if (!isCancelled()) {
        console.error('Failed to create WebRTC offer', e);
        setCallStatus('ERROR');
        setStatusText('Failed to establish WebRTC offer');
      }
    }
  };

  const acceptIncomingCall = async () => {
    toneGenRef.current.stop();
    setCallStatus('CONNECTING');
    setStatusText('Connecting...');

    const isVideo = activeCallType === 'video';
    const stream = await getMedia(isVideo);
    localStreamRef.current = stream;

    if (localVideoRef.current && stream) {
      localVideoRef.current.srcObject = stream;
      localVideoRef.current.play().catch(() => {});
    }

    const pc = createPeerConnection(stream);

    const offerToUse = incomingOfferRef.current;
    if (offerToUse) {
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offerToUse));

        // Drain any queued ICE candidates
        for (const cand of pendingIceCandidates.current) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch (e) {
            console.warn('Error adding queued ICE candidate', e);
          }
        }
        pendingIceCandidates.current = [];

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        stompClient.sendCallSignal(conversationId, {
          type: 'CALL_ANSWER',
          conversationId,
          senderId: currentUserId,
          sdp: { type: answer.type, sdp: answer.sdp }
        });
      } catch (err: any) {
        console.error('Failed to handle incoming offer', err);
        handleEndCall('Call setup failed');
      }
    }
  };

  const handleIncomingSignal = async (signal: CallSignal) => {
    const pc = pcRef.current;

    switch (signal.type) {
      case 'CALL_OFFER':
        if (signal.sdp) {
          incomingOfferRef.current = signal.sdp;
          if (signal.callType) setActiveCallType(signal.callType);
        }
        break;

      case 'CALL_ANSWER':
        if (pc && signal.sdp) {
          try {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));

              // Drain queued ICE candidates
              for (const cand of pendingIceCandidates.current) {
                try {
                  await pc.addIceCandidate(new RTCIceCandidate(cand));
                } catch (e) {
                  console.warn('Error adding queued candidate', e);
                }
              }
              pendingIceCandidates.current = [];

              markConnected();
            }
          } catch (e) {
            console.error('Error setting remote description on answer', e);
          }
        }
        break;

      case 'ICE_CANDIDATE':
        if (signal.candidate) {
          if (pc && pc.remoteDescription && pc.remoteDescription.type) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
            } catch (e) {
              console.warn('Failed to add received ICE candidate', e);
            }
          } else {
            pendingIceCandidates.current.push(signal.candidate);
          }
        }
        break;

      case 'CALL_REJECT':
        toneGenRef.current.playEndTone();
        setCallStatus('REJECTED');
        setStatusText(signal.reason === 'BUSY' ? 'User is on another call' : 'Call declined');
        setTimeout(() => onClose(), 2000);
        break;

      case 'CALL_END':
        toneGenRef.current.playEndTone();
        setCallStatus('ENDED');
        setStatusText('Call ended');
        setTimeout(() => onClose(), 1500);
        break;

      default:
        break;
    }
  };

  const handleEndCall = (reason?: string) => {
    toneGenRef.current.playEndTone();
    stompClient.sendCallSignal(conversationId, {
      type: 'CALL_END',
      conversationId,
      senderId: currentUserId,
      reason
    });
    cleanupCall();
    setCallStatus('ENDED');
    setStatusText(reason || 'Call ended');
    setTimeout(() => onClose(), 1200);
  };

  const handleDeclineCall = () => {
    toneGenRef.current.stop();
    stompClient.sendCallSignal(conversationId, {
      type: 'CALL_REJECT',
      conversationId,
      senderId: currentUserId,
      reason: 'DECLINED'
    });
    cleanupCall();
    onClose();
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      audioTracks.forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsMuted(!isMuted);
    }
  };

  const toggleVideo = async () => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      if (videoTracks.length > 0) {
        videoTracks.forEach((track) => {
          track.enabled = !track.enabled;
        });
        setIsVideoOff(!isVideoOff);
      } else if (pcRef.current) {
        // Upgrade from audio-only to video
        try {
          const videoStream = await getMedia(true);
          const newTrack = videoStream.getVideoTracks()[0];
          if (newTrack) {
            localStreamRef.current.addTrack(newTrack);
            pcRef.current.addTrack(newTrack, localStreamRef.current);
            if (localVideoRef.current) {
              localVideoRef.current.srcObject = localStreamRef.current;
              localVideoRef.current.play().catch(() => {});
            }
            setActiveCallType('video');
            setIsVideoOff(false);
          }
        } catch (e) {
          console.warn('Could not upgrade to video', e);
        }
      }
    }
  };

  const toggleScreenShare = async () => {
    if (!pcRef.current) return;

    if (isScreenSharing) {
      // Revert to local camera video track
      const cameraStream = await getMedia(true);
      if (cameraStream) {
        const cameraTrack = cameraStream.getVideoTracks()[0];
        const sender = pcRef.current.getSenders().find((s) => s.track && s.track.kind === 'video');
        if (sender && cameraTrack) {
          sender.replaceTrack(cameraTrack);
        }
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = cameraStream;
          localVideoRef.current.play().catch(() => {});
        }
        localStreamRef.current = cameraStream;
        setIsScreenSharing(false);
      }
    } else {
      // Share screen
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = screenStream.getVideoTracks()[0];
        const sender = pcRef.current.getSenders().find((s) => s.track && s.track.kind === 'video');

        if (sender) {
          sender.replaceTrack(screenTrack);
        } else if (pcRef.current && localStreamRef.current) {
          pcRef.current.addTrack(screenTrack, localStreamRef.current);
        }

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = screenStream;
          localVideoRef.current.play().catch(() => {});
        }

        setIsScreenSharing(true);

        screenTrack.onended = () => {
          setIsScreenSharing(false);
          toggleScreenShare(); // revert
        };
      } catch (e) {
        console.warn('Screen share canceled or failed', e);
      }
    }
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(5, 7, 12, 0.88)',
      backdropFilter: 'blur(16px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 100,
      padding: '16px'
    }}>
      {/* Dedicated Remote Audio Player (Always active and unmuted for reliable 2-way sound) */}
      <audio
        ref={remoteAudioRef}
        autoPlay
        playsInline
        muted={false}
        style={{ position: 'fixed', opacity: 0, pointerEvents: 'none', width: '1px', height: '1px', bottom: 0, left: 0 }}
      />

      <div style={{
        width: '100%',
        maxWidth: activeCallType === 'video' ? '860px' : '440px',
        height: activeCallType === 'video' ? '580px' : '480px',
        background: 'var(--bg-surface-elevated)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '16px',
        boxShadow: '0 24px 64px rgba(0, 0, 0, 0.7)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        position: 'relative'
      }}>
        {/* Top Header Information */}
        <div style={{
          padding: '14px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface-card)',
          zIndex: 10
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: 'var(--bg-surface-active)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-primary-accent)'
            }}>
              {activeCallType === 'video' ? <Video size={16} /> : <Phone size={16} />}
            </div>
            <div>
              <div style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                {remoteUser?.displayName || 'Direct Participant'}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={12} color="var(--color-success)" />
                <span>WebRTC E2E Encrypted</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {callStatus === 'CONNECTED' ? (
              <span className="badge badge-success tabular-nums" style={{ fontSize: '0.8rem', padding: '4px 10px' }}>
                {formatDuration(duration)}
              </span>
            ) : (
              <span className="badge badge-neutral" style={{ fontSize: '0.76rem' }}>
                {statusText}
              </span>
            )}
          </div>
        </div>

        {/* Warning notification banner if mic/cam has fallback */}
        {warningMessage && (
          <div style={{
            padding: '8px 16px',
            background: 'rgba(234, 179, 8, 0.1)',
            borderBottom: '1px solid rgba(234, 179, 8, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.8rem',
            color: '#fbbf24',
            zIndex: 10
          }}>
            <AlertCircle size={14} />
            <span>{warningMessage}</span>
          </div>
        )}

        {/* Main Content Stage */}
        <div style={{ flex: 1, position: 'relative', background: '#0a0d14', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {/* VIDEO MODE */}
          {activeCallType === 'video' ? (
            <div style={{ width: '100%', height: '100%', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {/* Remote Video Stream (video picture output, muted so sound plays reliably through audio element) */}
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                muted={true}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  opacity: remoteHasVideo && callStatus === 'CONNECTED' ? 1 : 0,
                  pointerEvents: remoteHasVideo && callStatus === 'CONNECTED' ? 'auto' : 'none',
                  zIndex: 1,
                  transition: 'opacity 0.25s ease'
                }}
              />

              {/* Placeholder when remote video is waiting or off */}
              {(!remoteHasVideo || callStatus !== 'CONNECTED') && (
                <div style={{ textAlign: 'center', padding: '24px' }}>
                  <div style={{
                    width: '84px',
                    height: '84px',
                    borderRadius: '50%',
                    background: 'var(--bg-surface-active)',
                    border: '2px solid var(--border-focus)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 16px',
                    color: 'var(--color-primary-accent)',
                    fontSize: '1.8rem',
                    fontWeight: 700
                  }}>
                    {remoteUser?.displayName ? remoteUser.displayName.charAt(0).toUpperCase() : <UserIcon size={36} />}
                  </div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
                    {remoteUser?.displayName || 'Direct Participant'}
                  </h3>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    {statusText}
                  </p>
                </div>
              )}

              {/* Picture-in-picture Local Self Video Stream (ALWAYS MUTED to prevent echo feedback) */}
              <div style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                width: '160px',
                height: '105px',
                borderRadius: '10px',
                overflow: 'hidden',
                background: '#121622',
                border: '1.5px solid var(--border-subtle)',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.6)'
              }}>
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted={true}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: isScreenSharing ? 'none' : 'scaleX(-1)',
                    display: isVideoOff ? 'none' : 'block'
                  }}
                />
                {isVideoOff && (
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.74rem' }}>
                    Camera off
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* VOICE MODE */
            <div style={{ textAlign: 'center', padding: '32px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{
                width: '96px',
                height: '96px',
                borderRadius: '50%',
                background: 'var(--bg-surface-active)',
                border: '2px solid var(--border-focus)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '20px',
                color: 'var(--color-primary-accent)',
                fontSize: '2.2rem',
                fontWeight: 700,
                boxShadow: callStatus === 'CONNECTED' ? '0 0 32px rgba(37, 99, 235, 0.25)' : 'none',
                transition: 'var(--transition-fast)'
              }}>
                {remoteUser?.displayName ? remoteUser.displayName.charAt(0).toUpperCase() : <UserIcon size={40} />}
              </div>

              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
                {remoteUser?.displayName || 'Direct Participant'}
              </h3>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: '24px' }}>
                {statusText}
              </p>

              {/* Animated subtle audio wave visualizer */}
              {callStatus === 'CONNECTED' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', height: '24px' }}>
                  {[12, 20, 16, 24, 18, 14, 22, 10, 16, 20, 12].map((height, i) => (
                    <div
                      key={i}
                      style={{
                        width: '3px',
                        height: `${height}px`,
                        background: 'var(--color-primary-accent)',
                        borderRadius: '2px',
                        opacity: isMuted ? 0.3 : 0.85
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Control Bar */}
        <div style={{
          padding: '16px 24px',
          background: 'var(--bg-surface-card)',
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px'
        }}>
          {isIncoming && callStatus === 'RINGING' ? (
            /* Incoming Ringing Actions */
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              <button
                type="button"
                onClick={handleDeclineCall}
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  background: '#ef4444',
                  border: 'none',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(239, 68, 68, 0.4)'
                }}
                title="Decline"
              >
                <PhoneOff size={22} />
              </button>

              <button
                type="button"
                onClick={acceptIncomingCall}
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  background: '#10b981',
                  border: 'none',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)'
                }}
                title="Accept"
              >
                <Phone size={22} />
              </button>
            </div>
          ) : (
            /* Active Call Controls */
            <>
              {/* Mic Mute / Unmute */}
              <button
                type="button"
                onClick={toggleMute}
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: isMuted ? 'rgba(239, 68, 68, 0.15)' : 'var(--bg-surface-active)',
                  border: isMuted ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid var(--border-subtle)',
                  color: isMuted ? '#ef4444' : 'var(--text-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
                title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
              </button>

              {/* Video Camera Toggle */}
              <button
                type="button"
                onClick={toggleVideo}
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: isVideoOff ? 'rgba(239, 68, 68, 0.15)' : 'var(--bg-surface-active)',
                  border: isVideoOff ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid var(--border-subtle)',
                  color: isVideoOff ? '#ef4444' : 'var(--text-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
                title={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
              >
                {isVideoOff ? <VideoOff size={18} /> : <Video size={18} />}
              </button>

              {/* Screen Share */}
              {activeCallType === 'video' && (
                <button
                  type="button"
                  onClick={toggleScreenShare}
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    background: isScreenSharing ? 'var(--color-primary-accent)' : 'var(--bg-surface-active)',
                    border: '1px solid var(--border-subtle)',
                    color: isScreenSharing ? '#ffffff' : 'var(--text-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                  title={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
                >
                  <ScreenShare size={18} />
                </button>
              )}

              {/* Hang Up Button */}
              <button
                type="button"
                onClick={() => handleEndCall('Call terminated')}
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  background: '#ef4444',
                  border: 'none',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  marginLeft: '8px',
                  boxShadow: '0 4px 14px rgba(239, 68, 68, 0.4)'
                }}
                title="End call"
              >
                <PhoneOff size={20} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
