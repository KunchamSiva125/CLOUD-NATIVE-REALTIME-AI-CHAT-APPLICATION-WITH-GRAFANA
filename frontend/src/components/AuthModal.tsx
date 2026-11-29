import React, { useState, useEffect } from 'react';
import {
  Phone, Mail, CheckCircle2, AlertCircle,
  Eye, EyeOff, Bot, User as UserIcon, X
} from 'lucide-react';
import { api } from '../services/api';
import { User } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onSuccess: (user: User) => void;
  onClose?: () => void;
}

const COUNTRY_CODES = [
  { code: '+1', country: 'US/CA (+1)' },
  { code: '+44', country: 'UK (+44)' },
  { code: '+91', country: 'India (+91)' },
  { code: '+49', country: 'Germany (+49)' },
  { code: '+33', country: 'France (+33)' },
  { code: '+81', country: 'Japan (+81)' },
  { code: '+61', country: 'Australia (+61)' },
  { code: '+971', country: 'UAE (+971)' },
  { code: '+65', country: 'Singapore (+65)' },
  { code: '+86', country: 'China (+86)' }
];

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onSuccess, onClose }) => {
  if (!isOpen) return null;

  // View state: 'LOGIN' | 'SIGNUP' | 'FORGOT_MOBILE' | 'FORGOT_EMAIL'
  const [view, setView] = useState<'LOGIN' | 'SIGNUP' | 'FORGOT_MOBILE' | 'FORGOT_EMAIL'>('LOGIN');
  const [method, setMethod] = useState<'MOBILE' | 'GMAIL'>('MOBILE');

  // Common Form Fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [countryCode, setCountryCode] = useState('+1');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP Verification Challenge State
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [testOtpHint, setTestOtpHint] = useState<string | null>(null);

  // UI status
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Cooldown countdown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Reset form when switching main view or method
  const handleSwitchView = (newView: 'LOGIN' | 'SIGNUP') => {
    setView(newView);
    setErrorMsg(null);
    setSuccessMsg(null);
    setOtpSent(false);
    setOtpVerified(false);
    setVerificationToken(null);
    setOtpCode('');
  };

  const handleSwitchMethod = (newMethod: 'MOBILE' | 'GMAIL') => {
    setMethod(newMethod);
    setErrorMsg(null);
    setSuccessMsg(null);
    setOtpSent(false);
    setOtpVerified(false);
    setVerificationToken(null);
    setOtpCode('');
  };

  // ---------------- MOBILE OTP SEND & VERIFY ----------------

  const handleSendMobileOtp = async (purpose: string) => {
    if (!mobileNumber.trim()) {
      setErrorMsg('Please enter a valid mobile number.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.sendMobileOtp(countryCode, mobileNumber.trim(), purpose);
      if (res.success) {
        setOtpSent(true);
        setResendCooldown(res.cooldownSeconds || 60);
        setSuccessMsg(res.message);
        if (res.testOtpPreview) {
          setTestOtpHint(res.testOtpPreview);
        }
      } else {
        setErrorMsg(res.message);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMobileOtp = async (purpose: string) => {
    if (!otpCode.trim()) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.verifyMobileOtp(countryCode, mobileNumber.trim(), otpCode.trim(), purpose);
      if (res.verified) {
        setOtpVerified(true);
        setVerificationToken(res.verificationToken);
        setSuccessMsg('Phone number verified successfully! You can now set your password.');

        // If in LOGIN mode and user already exists, complete login directly!
        if (view === 'LOGIN' && res.userExists) {
          await api.loginWithMobile({
            countryCode,
            mobileNumber: mobileNumber.trim(),
            verificationToken: res.verificationToken
          });
          const currentUser = await api.getCurrentUser();
          onSuccess(currentUser);
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid or expired OTP code.');
    } finally {
      setLoading(false);
    }
  };

  // ---------------- GMAIL OTP SEND & VERIFY ----------------

  const handleSendEmailOtp = async (purpose: string) => {
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.sendEmailOtp(email.trim(), purpose);
      if (res.success) {
        setOtpSent(true);
        setResendCooldown(res.cooldownSeconds || 60);
        setSuccessMsg(res.message);
        if (res.testOtpPreview) {
          setTestOtpHint(res.testOtpPreview);
        }
      } else {
        setErrorMsg(res.message);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmailOtp = async (purpose: string) => {
    if (!otpCode.trim()) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.verifyEmailOtp(email.trim(), otpCode.trim(), purpose);
      if (res.verified) {
        setOtpVerified(true);
        setVerificationToken(res.verificationToken);
        setSuccessMsg('Email verified successfully! You can now set your password.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  // ---------------- FORM SUBMISSION HANDLERS ----------------

  const handleMobileSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setErrorMsg('First and last name are required.');
      return;
    }
    if (!otpVerified || !verificationToken) {
      setErrorMsg('Please verify your mobile number before creating an account.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      await api.registerWithMobile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        countryCode,
        mobileNumber: mobileNumber.trim(),
        verificationToken,
        password,
        confirmPassword
      });
      const currentUser = await api.getCurrentUser();
      onSuccess(currentUser);
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setErrorMsg('First and last name are required.');
      return;
    }
    if (!otpVerified || !verificationToken) {
      setErrorMsg('Please verify your email address before creating an account.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      await api.registerWithEmail({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        verificationToken,
        password,
        confirmPassword
      });
      const currentUser = await api.getCurrentUser();
      onSuccess(currentUser);
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      if (method === 'MOBILE') {
        if (!mobileNumber.trim()) {
          setErrorMsg('Mobile number is required.');
          setLoading(false);
          return;
        }
        await api.loginWithMobile({
          countryCode,
          mobileNumber: mobileNumber.trim(),
          otpCode: otpCode.trim() || undefined,
          password: password || undefined,
          verificationToken: verificationToken || undefined
        });
      } else {
        if (!email.trim() || !password) {
          setErrorMsg('Email and password are required.');
          setLoading(false);
          return;
        }
        await api.loginWithEmail({
          email: email.trim(),
          password,
          mfaCode: mfaCode.trim() || undefined
        });
      }
      const currentUser = await api.getCurrentUser();
      onSuccess(currentUser);
    } catch (err: any) {
      setErrorMsg(err.message || 'Login failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  // ---------------- FORGOT PASSWORD HANDLERS ----------------

  const handleMobileForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpVerified || !verificationToken) {
      setErrorMsg('Please verify the recovery OTP code first.');
      return;
    }
    if (password.length < 8 || password !== confirmPassword) {
      setErrorMsg('Passwords must match and have at least 8 characters.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      await api.resetMobilePassword({
        countryCode,
        mobileNumber: mobileNumber.trim(),
        verificationToken,
        newPassword: password,
        confirmPassword
      });
      setSuccessMsg('Password reset successful! You can now sign in.');
      setTimeout(() => setView('LOGIN'), 1500);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpVerified || !verificationToken) {
      setErrorMsg('Please verify the recovery OTP code first.');
      return;
    }
    if (password.length < 8 || password !== confirmPassword) {
      setErrorMsg('Passwords must match and have at least 8 characters.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      await api.resetEmailPassword({
        email: email.trim(),
        verificationToken,
        newPassword: password,
        confirmPassword
      });
      setSuccessMsg('Password reset successful! You can now sign in.');
      setTimeout(() => setView('LOGIN'), 1500);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  // Fast Dev Login for Instant Capstone Testing
  const handleDevLogin = async (emailAddr: string, name: string) => {
    setLoading(true);
    try {
      await api.devLogin(emailAddr, name);
      const user = await api.getCurrentUser();
      onSuccess(user);
    } catch (err: any) {
      setErrorMsg(err.message || 'Dev login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(7, 10, 20, 0.88)',
      backdropFilter: 'blur(16px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 100,
      padding: '16px'
    }}>
      <div className="glass-panel" style={{
        width: '100%',
        maxWidth: '460px',
        maxHeight: '94vh',
        overflowY: 'auto',
        padding: '28px 24px',
        background: 'var(--bg-cards)',
        borderRadius: 'var(--radius-xl)',
        border: '1px solid var(--border-subtle)',
        boxShadow: 'var(--shadow-elevation-3)',
        position: 'relative'
      }}>
        {onClose && (
          <button
            onClick={onClose}
            className="btn-icon"
            style={{ position: 'absolute', top: '16px', right: '16px' }}
            title="Close"
          >
            <X size={16} />
          </button>
        )}
        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '44px',
            height: '44px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--color-primary-accent)',
            color: '#fff',
            marginBottom: '10px'
          }}>
            <Bot size={22} />
          </div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 600, margin: 0, letterSpacing: '-0.015em', fontFamily: 'var(--font-display)' }}>
            Chatmee
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '3px' }}>
            {view === 'LOGIN' ? 'Sign in to access your persistent workspace' :
             view === 'SIGNUP' ? 'Create a secure Chatmee account' : 'Account recovery'}
          </p>
        </div>

        {/* View Switcher: Sign In vs Create Account */}
        {(view === 'LOGIN' || view === 'SIGNUP') && (
          <div style={{
            display: 'flex',
            background: 'var(--bg-surface)',
            padding: '4px',
            borderRadius: '12px',
            marginBottom: '20px',
            border: '1px solid var(--border-subtle)'
          }}>
            <button
              type="button"
              onClick={() => handleSwitchView('LOGIN')}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: '8px',
                border: 'none',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer',
                transition: 'all 0.2s',
                background: view === 'LOGIN' ? 'var(--accent-primary)' : 'transparent',
                color: view === 'LOGIN' ? '#fff' : 'var(--text-secondary)'
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => handleSwitchView('SIGNUP')}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: '8px',
                border: 'none',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer',
                transition: 'all 0.2s',
                background: view === 'SIGNUP' ? 'var(--accent-primary)' : 'transparent',
                color: view === 'SIGNUP' ? '#fff' : 'var(--text-secondary)'
              }}
            >
              Create Account
            </button>
          </div>
        )}

        {/* Method Switcher: Mobile vs Gmail */}
        {(view === 'LOGIN' || view === 'SIGNUP') && (
          <div style={{
            display: 'flex',
            gap: '8px',
            marginBottom: '22px'
          }}>
            <button
              type="button"
              onClick={() => handleSwitchMethod('MOBILE')}
              className="btn-secondary"
              style={{
                flex: 1,
                justifyContent: 'center',
                borderColor: method === 'MOBILE' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                background: method === 'MOBILE' ? 'rgba(99, 102, 241, 0.12)' : 'transparent',
                color: method === 'MOBILE' ? 'var(--accent-primary)' : 'var(--text-secondary)'
              }}
            >
              <Phone size={16} /> Mobile Number
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMethod('GMAIL')}
              className="btn-secondary"
              style={{
                flex: 1,
                justifyContent: 'center',
                borderColor: method === 'GMAIL' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                background: method === 'GMAIL' ? 'rgba(99, 102, 241, 0.12)' : 'transparent',
                color: method === 'GMAIL' ? 'var(--accent-primary)' : 'var(--text-secondary)'
              }}
            >
              <Mail size={16} /> Gmail / Email
            </button>
          </div>
        )}

        {/* Alert Banners */}
        {errorMsg && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            color: '#ef4444',
            padding: '10px 14px',
            borderRadius: '10px',
            fontSize: '0.85rem',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div style={{
            background: 'rgba(34, 197, 94, 0.12)',
            border: '1px solid rgba(34, 197, 94, 0.35)',
            color: '#22c55e',
            padding: '10px 14px',
            borderRadius: '10px',
            fontSize: '0.85rem',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Development Challenge Preview Hint */}
        {testOtpHint && (
          <div style={{
            background: 'rgba(99, 102, 241, 0.12)',
            border: '1px solid rgba(99, 102, 241, 0.35)',
            color: 'var(--accent-primary)',
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '0.82rem',
            marginBottom: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span>Preview OTP: <strong>{testOtpHint}</strong></span>
            <button
              type="button"
              onClick={() => setOtpCode(testOtpHint)}
              style={{
                background: 'var(--accent-primary)',
                color: '#fff',
                border: 'none',
                padding: '2px 8px',
                borderRadius: '4px',
                fontSize: '0.75rem',
                cursor: 'pointer'
              }}
            >
              Auto-Fill
            </button>
          </div>
        )}

        {/* ======================= VIEW: LOGIN ======================= */}
        {view === 'LOGIN' && (
          <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {method === 'MOBILE' ? (
              <>
                {/* 2.1 Mobile Login */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>
                    Mobile Number
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="input"
                      style={{ width: '130px', flexShrink: 0 }}
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>{c.country}</option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      placeholder="e.g. 4155552671"
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      className="input"
                      style={{ flex: 1 }}
                      required
                    />
                  </div>
                </div>

                {/* Continue / Send OTP Button */}
                {!otpSent ? (
                  <button
                    type="button"
                    onClick={() => handleSendMobileOtp('LOGIN')}
                    disabled={loading || !mobileNumber.trim()}
                    className="btn-primary"
                    style={{ width: '100%', marginTop: '4px' }}
                  >
                    {loading ? 'Initiating Challenge...' : 'Continue / Send OTP'}
                  </button>
                ) : (
                  <>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                        <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Enter 6-Digit OTP</label>
                        {resendCooldown > 0 ? (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Resend in {resendCooldown}s</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSendMobileOtp('LOGIN')}
                            style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontSize: '0.78rem', cursor: 'pointer' }}
                          >
                            Resend OTP
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder="123456"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        className="input"
                        style={{ textAlign: 'center', letterSpacing: '6px', fontSize: '1.2rem', fontWeight: 700 }}
                        required
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleVerifyMobileOtp('LOGIN')}
                      disabled={loading || otpCode.length < 6}
                      className="btn-primary"
                      style={{ width: '100%' }}
                    >
                      {loading ? 'Verifying OTP...' : 'Verify OTP & Sign In'}
                    </button>
                  </>
                )}

                {/* Password Fallback */}
                <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>
                    Or Login with Account Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Account Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input"
                      style={{ paddingRight: '40px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer'
                      }}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {password && (
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-primary"
                      style={{ width: '100%', marginTop: '10px' }}
                    >
                      Sign In with Password
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setView('FORGOT_MOBILE')}
                  style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontSize: '0.82rem', cursor: 'pointer', textAlign: 'center', marginTop: '6px' }}
                >
                  Forgot password for mobile?
                </button>
              </>
            ) : (
              <>
                {/* 2.2 Gmail Login */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>
                    Gmail / Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="you@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input"
                    required
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>
                    Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input"
                      style={{ paddingRight: '40px' }}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer'
                      }}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Optional MFA Code */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: 'var(--text-muted)' }}>
                    Security MFA Code (If enabled)
                  </label>
                  <input
                    type="text"
                    placeholder="MFA verification code"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    className="input"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !email.trim() || !password}
                  className="btn-primary"
                  style={{ width: '100%', marginTop: '6px' }}
                >
                  {loading ? 'Authenticating...' : 'Sign In with Gmail'}
                </button>

                <button
                  type="button"
                  onClick={() => setView('FORGOT_EMAIL')}
                  style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontSize: '0.82rem', cursor: 'pointer', textAlign: 'center', marginTop: '6px' }}
                >
                  Forgot password for Gmail?
                </button>
              </>
            )}
          </form>
        )}

        {/* ======================= VIEW: SIGNUP ======================= */}
        {view === 'SIGNUP' && (
          <>
            {method === 'MOBILE' ? (
              /* 3.1 Mobile Registration (Strict Field Order) */
              <form onSubmit={handleMobileSignupSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* 1. First name */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>1. First Name</label>
                  <input
                    type="text"
                    placeholder="Jane"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="input"
                    required
                  />
                </div>

                {/* 2. Last name */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>2. Last Name</label>
                  <input
                    type="text"
                    placeholder="Doe"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="input"
                    required
                  />
                </div>

                {/* 3 & 4 & 5. Country Code + Mobile Number + Verify Button aligned to right */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
                    3 & 4. Mobile Number
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="input"
                      style={{ width: '110px', flexShrink: 0 }}
                      disabled={otpVerified}
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>{c.country}</option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      placeholder="4155552671"
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      className="input"
                      style={{ flex: 1 }}
                      disabled={otpVerified}
                      required
                    />
                    {/* 5. Verify Button */}
                    <button
                      type="button"
                      onClick={() => handleSendMobileOtp('SIGNUP')}
                      disabled={loading || otpVerified || !mobileNumber.trim() || resendCooldown > 0}
                      className={otpVerified ? 'btn-secondary' : 'btn-primary'}
                      style={{ flexShrink: 0, padding: '0 14px', fontSize: '0.82rem' }}
                    >
                      {otpVerified ? 'Verified ✓' : loading ? 'Sending...' : resendCooldown > 0 ? `${resendCooldown}s` : 'Verify'}
                    </button>
                  </div>
                </div>

                {/* 6 & 7. OTP Input & Verify OTP Button displayed below mobile-number row */}
                {otpSent && !otpVerified && (
                  <div style={{ background: 'var(--bg-surface)', padding: '12px', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>
                      6. Verification Code (OTP)
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="6-digit code"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        className="input"
                        style={{ textAlign: 'center', letterSpacing: '4px', fontWeight: 700 }}
                      />
                      {/* 7. Verify OTP button */}
                      <button
                        type="button"
                        onClick={() => handleVerifyMobileOtp('SIGNUP')}
                        disabled={loading || otpCode.length < 6}
                        className="btn-primary"
                        style={{ flexShrink: 0 }}
                      >
                        Verify OTP
                      </button>
                    </div>
                  </div>
                )}

                {/* 8. New password */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
                    8. New Password {otpVerified ? '' : '(Unlocked after verification)'}
                  </label>
                  <input
                    type="password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input"
                    disabled={!otpVerified}
                    required
                  />
                </div>

                {/* 9. Confirm password */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
                    9. Confirm Password
                  </label>
                  <input
                    type="password"
                    placeholder="Confirm matching password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="input"
                    disabled={!otpVerified}
                    required
                  />
                </div>

                {/* 10. Create Account Button */}
                <button
                  type="submit"
                  disabled={loading || !otpVerified || password.length < 8 || password !== confirmPassword}
                  className="btn-primary"
                  style={{ width: '100%', marginTop: '6px', padding: '12px' }}
                >
                  {loading ? 'Creating Account...' : '10. Create Account'}
                </button>
              </form>
            ) : (
              /* 3.2 Gmail Registration (Strict Field Order) */
              <form onSubmit={handleEmailSignupSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* 1. First name */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>1. First Name</label>
                  <input
                    type="text"
                    placeholder="Jane"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="input"
                    required
                  />
                </div>

                {/* 2. Last name */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>2. Last Name</label>
                  <input
                    type="text"
                    placeholder="Doe"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="input"
                    required
                  />
                </div>

                {/* 3 & 4. Gmail / Email Input + Verify Button aligned to right */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
                    3. Gmail / Email Address
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="email"
                      placeholder="you@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="input"
                      style={{ flex: 1 }}
                      disabled={otpVerified}
                      required
                    />
                    {/* 4. Verify Button */}
                    <button
                      type="button"
                      onClick={() => handleSendEmailOtp('SIGNUP')}
                      disabled={loading || otpVerified || !email.trim() || resendCooldown > 0}
                      className={otpVerified ? 'btn-secondary' : 'btn-primary'}
                      style={{ flexShrink: 0, padding: '0 14px', fontSize: '0.82rem' }}
                    >
                      {otpVerified ? 'Verified ✓' : loading ? 'Sending...' : resendCooldown > 0 ? `${resendCooldown}s` : 'Verify'}
                    </button>
                  </div>
                </div>

                {/* 5 & 6. OTP Input & Verify OTP Button displayed below email row */}
                {otpSent && !otpVerified && (
                  <div style={{ background: 'var(--bg-surface)', padding: '12px', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>
                      5. Email Verification Code
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="6-digit code"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        className="input"
                        style={{ textAlign: 'center', letterSpacing: '4px', fontWeight: 700 }}
                      />
                      {/* 6. Verify OTP button */}
                      <button
                        type="button"
                        onClick={() => handleVerifyEmailOtp('SIGNUP')}
                        disabled={loading || otpCode.length < 6}
                        className="btn-primary"
                        style={{ flexShrink: 0 }}
                      >
                        Verify Code
                      </button>
                    </div>
                  </div>
                )}

                {/* 7. New password */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
                    7. New Password {otpVerified ? '' : '(Unlocked after verification)'}
                  </label>
                  <input
                    type="password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input"
                    disabled={!otpVerified}
                    required
                  />
                </div>

                {/* 8. Confirm password */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
                    8. Confirm Password
                  </label>
                  <input
                    type="password"
                    placeholder="Confirm matching password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="input"
                    disabled={!otpVerified}
                    required
                  />
                </div>

                {/* 9. Create Account Button */}
                <button
                  type="submit"
                  disabled={loading || !otpVerified || password.length < 8 || password !== confirmPassword}
                  className="btn-primary"
                  style={{ width: '100%', marginTop: '6px', padding: '12px' }}
                >
                  {loading ? 'Creating Account...' : '9. Create Account'}
                </button>
              </form>
            )}
          </>
        )}

        {/* ======================= VIEW: FORGOT PASSWORD ======================= */}
        {(view === 'FORGOT_MOBILE' || view === 'FORGOT_EMAIL') && (
          <form onSubmit={view === 'FORGOT_MOBILE' ? handleMobileForgotSubmit : handleEmailForgotSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>
              {view === 'FORGOT_MOBILE' ? 'Reset Password via Mobile' : 'Reset Password via Gmail'}
            </h4>

            {view === 'FORGOT_MOBILE' ? (
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>Registered Mobile Number</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="input"
                    style={{ width: '110px' }}
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>{c.country}</option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    placeholder="4155552671"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    className="input"
                    style={{ flex: 1 }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => handleSendMobileOtp('FORGOT_PASSWORD')}
                    disabled={loading || !mobileNumber.trim() || resendCooldown > 0}
                    className="btn-primary"
                    style={{ flexShrink: 0 }}
                  >
                    Send Code
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>Registered Email Address</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="email"
                    placeholder="you@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input"
                    style={{ flex: 1 }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => handleSendEmailOtp('FORGOT_PASSWORD')}
                    disabled={loading || !email.trim() || resendCooldown > 0}
                    className="btn-primary"
                    style={{ flexShrink: 0 }}
                  >
                    Send Code
                  </button>
                </div>
              </div>
            )}

            {otpSent && (
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  placeholder="6-digit recovery code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  className="input"
                  style={{ textAlign: 'center', letterSpacing: '4px', fontWeight: 700 }}
                />
                <button
                  type="button"
                  onClick={() => view === 'FORGOT_MOBILE' ? handleVerifyMobileOtp('FORGOT_PASSWORD') : handleVerifyEmailOtp('FORGOT_PASSWORD')}
                  disabled={loading || otpCode.length < 6}
                  className="btn-primary"
                  style={{ flexShrink: 0 }}
                >
                  Verify Code
                </button>
              </div>
            )}

            {otpVerified && (
              <>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>Set New Password</label>
                  <input
                    type="password"
                    placeholder="New password (8+ chars)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input"
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>Confirm New Password</label>
                  <input
                    type="password"
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="input"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || password.length < 8 || password !== confirmPassword}
                  className="btn-primary"
                  style={{ width: '100%', marginTop: '6px' }}
                >
                  {loading ? 'Updating Password...' : 'Save New Password & Continue'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setView('LOGIN')}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.82rem', cursor: 'pointer', textAlign: 'center', marginTop: '6px' }}
            >
              ← Back to Sign In
            </button>
          </form>
        )}

        {/* Rapid Test Dev Users Switcher */}
        <div style={{
          marginTop: '24px',
          paddingTop: '16px',
          borderTop: '1px solid var(--border-subtle)',
          textAlign: 'center'
        }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>
            Quick Capstone Evaluation Profiles
          </span>
          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => handleDevLogin('alice@chatmee.app', 'Alice Smith')}
              className="btn-secondary"
              style={{ fontSize: '0.76rem', padding: '4px 10px' }}
            >
              <UserIcon size={12} /> Alice (Lead)
            </button>
            <button
              type="button"
              onClick={() => handleDevLogin('bob@chatmee.app', 'Bob Jones')}
              className="btn-secondary"
              style={{ fontSize: '0.76rem', padding: '4px 10px' }}
            >
              <UserIcon size={12} /> Bob (Eng)
            </button>
            <button
              type="button"
              onClick={() => handleDevLogin('charlie@chatmee.app', 'Charlie Admin')}
              className="btn-secondary"
              style={{ fontSize: '0.76rem', padding: '4px 10px' }}
            >
              <UserIcon size={12} /> Charlie (SecOps)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
