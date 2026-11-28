import React, { useState, useEffect } from 'react';
import {
  X, Laptop, User, Shield, MessageSquare, Palette, Bell,
  Globe, LogOut, Trash2, Download, Check,
  Moon, Sun, Smartphone, Sliders
} from 'lucide-react';
import { User as UserType, DeviceSession } from '../types';
import { api } from '../services/api';

interface SettingsModalProps {
  currentUser: UserType | null;
  onClose: () => void;
  onSwitchUser: (email: string, displayName: string) => Promise<void>;
  onUpdatePresence: (status: 'ONLINE' | 'AWAY' | 'DND' | 'OFFLINE') => Promise<void>;
  onTogglePrivacy: (key: 'readReceiptsEnabled' | 'typingIndicatorsEnabled', value: boolean) => Promise<void>;
  theme: 'dark' | 'light';
  setTheme: (t: 'dark' | 'light') => void;
  onLogout: () => void;
  onUserUpdated?: (user: UserType) => void;
}

type SettingsCategory =
  | 'DEVICES'
  | 'ACCOUNT'
  | 'PRIVACY'
  | 'HISTORY'
  | 'APPEARANCE'
  | 'NOTIFICATIONS'
  | 'LANGUAGE'
  | 'ACCESSIBILITY';

const APP_LANGUAGES = [
  { code: 'en', name: 'English (US)', dir: 'ltr' },
  { code: 'es', name: 'Español (Spanish)', dir: 'ltr' },
  { code: 'fr', name: 'Français (French)', dir: 'ltr' },
  { code: 'de', name: 'Deutsch (German)', dir: 'ltr' },
  { code: 'hi', name: 'हिन्दी (Hindi)', dir: 'ltr' },
  { code: 'ar', name: 'العربية (Arabic)', dir: 'rtl' },
  { code: 'ja', name: '日本語 (Japanese)', dir: 'ltr' },
  { code: 'zh', name: '中文 (Chinese)', dir: 'ltr' }
];

const ACCENT_COLORS = [
  { name: 'Indigo', color: '#6366f1' },
  { name: 'Blue', color: '#3b82f6' },
  { name: 'Emerald', color: '#10b981' },
  { name: 'Rose', color: '#ec4899' },
  { name: 'Amber', color: '#f59e0b' }
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  currentUser,
  onClose,
  onSwitchUser: _onSwitchUser,
  onUpdatePresence: _onUpdatePresence,
  onTogglePrivacy,
  theme,
  setTheme,
  onLogout,
  onUserUpdated
}) => {
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('ACCOUNT');
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [devices, setDevices] = useState<DeviceSession[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<UserType[]>([]);
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // Profile Form State
  const [firstName, setFirstName] = useState(currentUser?.firstName || '');
  const [lastName, setLastName] = useState(currentUser?.lastName || '');
  const [statusMessage, setStatusMessage] = useState(currentUser?.statusMessage || '');
  const [selectedLanguage, setSelectedLanguage] = useState(currentUser?.locale || 'en');
  const [accentColor, setAccentColor] = useState('#6366f1');
  const [fontSize, setFontSize] = useState('medium');
  const [highContrast, setHighContrast] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [searchLangQuery, setSearchLangQuery] = useState('');

  // Delete Account Confirmation
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    loadSettingsAndData();
  }, [currentUser?.id]);

  const loadSettingsAndData = async () => {
    try {
      const [fetchedSettings, fetchedDevices, fetchedBlocked] = await Promise.all([
        api.getSettings(),
        api.getLinkedDevices().catch(() => []),
        api.getBlockedUsers().catch(() => [])
      ]);
      setSettings(fetchedSettings);
      setDevices(fetchedDevices);
      setBlockedUsers(fetchedBlocked);

      if (fetchedSettings.accentColor) setAccentColor(fetchedSettings.accentColor);
      if (fetchedSettings.fontSize) setFontSize(fetchedSettings.fontSize);
      if (fetchedSettings.highContrast !== undefined) setHighContrast(fetchedSettings.highContrast);
      if (fetchedSettings.reducedMotion !== undefined) setReducedMotion(fetchedSettings.reducedMotion);
      if (fetchedSettings.language) setSelectedLanguage(fetchedSettings.language);
    } catch (e) {
      console.warn('Failed to load full settings map', e);
    }
  };

  const handleSaveSettings = async (patch: Record<string, any>) => {
    setLoading(true);
    try {
      const updated = await api.updateSettings(patch);
      setSettings(updated);
      setSaveStatus('Settings updated');
      setTimeout(() => setSaveStatus(null), 2000);
    } catch (e) {
      console.error('Failed to save settings', e);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const updated = await api.updateProfile({
        firstName,
        lastName,
        displayName: `${firstName} ${lastName}`.trim(),
        statusMessage
      });
      if (onUserUpdated) onUserUpdated(updated);
      setSaveStatus('Profile saved successfully');
      setTimeout(() => setSaveStatus(null), 2000);
    } catch (e: any) {
      alert(e.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeDevice = async (deviceId: string) => {
    try {
      await api.revokeDevice(deviceId);
      setDevices((prev) => prev.filter((d) => d.sessionId !== deviceId));
    } catch (e) {
      alert('Failed to revoke device session.');
    }
  };

  const handleRevokeOtherDevices = async () => {
    try {
      await api.revokeOtherSessions();
      setDevices((prev) => prev.filter((d) => d.isCurrent));
    } catch (e) {
      alert('Failed to revoke other sessions.');
    }
  };

  const handleUnblockUser = async (targetUserId: string) => {
    try {
      await api.unblockUser(targetUserId);
      setBlockedUsers((prev) => prev.filter((u) => u.id !== targetUserId));
    } catch (e) {
      alert('Failed to unblock user.');
    }
  };

  const handleExportData = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({
      user: currentUser,
      settings,
      devices,
      exportTimestamp: new Date().toISOString()
    }, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `chatmee_data_export_${currentUser?.id}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleDeleteAccountConfirm = async () => {
    try {
      await api.deleteAccount();
      alert('Your account has been deleted.');
      onLogout();
    } catch (e: any) {
      alert(e.message || 'Failed to delete account');
    }
  };

  const filteredLanguages = APP_LANGUAGES.filter((l) =>
    l.name.toLowerCase().includes(searchLangQuery.toLowerCase()) || l.code.toLowerCase().includes(searchLangQuery.toLowerCase())
  );

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(7, 10, 20, 0.85)',
      backdropFilter: 'blur(12px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 80,
      padding: '16px'
    }}>
      <div className="glass-panel" style={{
        width: '900px',
        maxWidth: '96vw',
        height: '84vh',
        display: 'flex',
        flexDirection: 'row',
        background: 'var(--bg-cards)',
        borderRadius: 'var(--radius-xl)',
        overflow: 'hidden',
        border: '1px solid var(--border-subtle)',
        boxShadow: 'var(--shadow-elevation-3)'
      }}>
        {/* Left Settings Navigation Bar */}
        <div style={{
          width: '240px',
          borderRight: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-surface)'
        }}>
          {/* Header */}
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, margin: 0, fontFamily: 'var(--font-display)' }}>Settings</h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Preferences & workspace</span>
          </div>

          {/* Navigation Items */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <button
              onClick={() => setActiveCategory('DEVICES')}
              className={activeCategory === 'DEVICES' ? 'btn-primary' : 'btn-ghost'}
              style={{ justifyContent: 'flex-start', padding: '9px 12px', fontSize: '0.84rem' }}
            >
              <Smartphone size={16} /> Linked devices
            </button>
            <button
              onClick={() => setActiveCategory('ACCOUNT')}
              className={activeCategory === 'ACCOUNT' ? 'btn-primary' : 'btn-ghost'}
              style={{ justifyContent: 'flex-start', padding: '9px 12px', fontSize: '0.84rem' }}
            >
              <User size={16} /> Account
            </button>
            <button
              onClick={() => setActiveCategory('PRIVACY')}
              className={activeCategory === 'PRIVACY' ? 'btn-primary' : 'btn-ghost'}
              style={{ justifyContent: 'flex-start', padding: '9px 12px', fontSize: '0.84rem' }}
            >
              <Shield size={16} /> Privacy & safety
            </button>
            <button
              onClick={() => setActiveCategory('HISTORY')}
              className={activeCategory === 'HISTORY' ? 'btn-primary' : 'btn-ghost'}
              style={{ justifyContent: 'flex-start', padding: '9px 12px', fontSize: '0.84rem' }}
            >
              <MessageSquare size={16} /> Chat history
            </button>
            <button
              onClick={() => setActiveCategory('APPEARANCE')}
              className={activeCategory === 'APPEARANCE' ? 'btn-primary' : 'btn-ghost'}
              style={{ justifyContent: 'flex-start', padding: '9px 12px', fontSize: '0.84rem' }}
            >
              <Palette size={16} /> Appearance
            </button>
            <button
              onClick={() => setActiveCategory('NOTIFICATIONS')}
              className={activeCategory === 'NOTIFICATIONS' ? 'btn-primary' : 'btn-ghost'}
              style={{ justifyContent: 'flex-start', padding: '9px 12px', fontSize: '0.84rem' }}
            >
              <Bell size={16} /> Notifications
            </button>
            <button
              onClick={() => setActiveCategory('LANGUAGE')}
              className={activeCategory === 'LANGUAGE' ? 'btn-primary' : 'btn-ghost'}
              style={{ justifyContent: 'flex-start', padding: '9px 12px', fontSize: '0.84rem' }}
            >
              <Globe size={16} /> Language
            </button>
            <button
              onClick={() => setActiveCategory('ACCESSIBILITY')}
              className={activeCategory === 'ACCESSIBILITY' ? 'btn-primary' : 'btn-ghost'}
              style={{ justifyContent: 'flex-start', padding: '9px 12px', fontSize: '0.84rem' }}
            >
              <Sliders size={16} /> Accessibility
            </button>
          </div>

          {/* Footer User Info & Logout */}
          <div style={{ padding: '14px', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
              <div className="avatar" style={{ width: '36px', height: '36px', fontSize: '0.9rem' }}>
                {currentUser?.displayName?.charAt(0) || 'U'}
              </div>
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontWeight: 600, fontSize: '0.85rem', textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                  {currentUser?.displayName}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {currentUser?.status}
                </div>
              </div>
            </div>
            <button onClick={onLogout} title="Sign Out" className="btn-icon" style={{ color: '#ef4444' }}>
              <LogOut size={16} />
            </button>
          </div>
        </div>

        {/* Right Settings Content Area */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* Top Bar with Close Button */}
          <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h4 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                {activeCategory === 'DEVICES' && '9.1 Linked Devices & Active Sessions'}
                {activeCategory === 'ACCOUNT' && '9.2 Account Credentials & Identity'}
                {activeCategory === 'PRIVACY' && '9.3 Privacy, Disappearing Chats & AI Controls'}
                {activeCategory === 'HISTORY' && '9.4 Chat History & Retention'}
                {activeCategory === 'APPEARANCE' && '9.5 Appearance, Wallpaper & Themes'}
                {activeCategory === 'NOTIFICATIONS' && '9.6 Notification Alerts & Quiet Hours'}
                {activeCategory === 'LANGUAGE' && '9.7 App Language & Localization'}
                {activeCategory === 'ACCESSIBILITY' && '9.8 Accessibility & Contrast'}
              </h4>
              {saveStatus && <span style={{ fontSize: '0.78rem', color: '#22c55e', fontWeight: 600 }}>{saveStatus}</span>}
            </div>
            <button onClick={onClose} className="btn-icon"><X size={18} /></button>
          </div>

          {/* Tab Content Body */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '24px' }}>

            {/* ---------------- 9.1 LINKED DEVICES ---------------- */}
            {activeCategory === 'DEVICES' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h5 style={{ margin: 0, fontSize: '0.95rem' }}>Active Signed-In Devices</h5>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Manage authenticated web sessions and PWA installations.
                    </p>
                  </div>
                  <button
                    onClick={handleRevokeOtherDevices}
                    className="btn-secondary"
                    style={{ fontSize: '0.8rem', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                  >
                    Sign Out Other Devices
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {devices.length === 0 ? (
                    <div style={{
                      padding: '16px',
                      background: 'var(--bg-surface)',
                      borderRadius: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Laptop size={22} color="var(--accent-primary)" />
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Current Browser / PWA (This Device)</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Web Application • Active Now</div>
                        </div>
                      </div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--accent-primary)', fontWeight: 600, background: 'rgba(99, 102, 241, 0.12)', padding: '3px 8px', borderRadius: '4px' }}>
                        Current Session
                      </span>
                    </div>
                  ) : (
                    devices.map((d) => (
                      <div key={d.sessionId} style={{
                        padding: '14px 16px',
                        background: 'var(--bg-surface)',
                        borderRadius: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        border: d.isCurrent ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <Smartphone size={20} color={d.isCurrent ? 'var(--accent-primary)' : 'var(--text-muted)'} />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                              {d.deviceLabel} {d.isCurrent && <span style={{ color: 'var(--accent-primary)', fontSize: '0.75rem' }}>(Current)</span>}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Platform: {d.platform} • IP: {d.ipAddress} • Last Active: {new Date(d.lastActiveAt).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        {!d.isCurrent && (
                          <button
                            onClick={() => handleRevokeDevice(d.sessionId)}
                            className="btn-ghost"
                            style={{ color: '#ef4444', fontSize: '0.8rem' }}
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ---------------- 9.2 ACCOUNT ---------------- */}
            {activeCategory === 'ACCOUNT' && (
              <form onSubmit={handleUpdateProfile} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>First Name</label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="input"
                      required
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>Last Name</label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="input"
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>Status Message / Bio</label>
                  <input
                    type="text"
                    placeholder="Available for collaboration"
                    value={statusMessage}
                    onChange={(e) => setStatusMessage(e.target.value)}
                    className="input"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>Verified Email</label>
                    <input
                      type="text"
                      value={currentUser?.email || 'Not verified'}
                      disabled
                      className="input"
                      style={{ opacity: 0.7 }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>Verified Mobile</label>
                    <input
                      type="text"
                      value={currentUser?.verifiedPhone || 'Not linked'}
                      disabled
                      className="input"
                      style={{ opacity: 0.7 }}
                    />
                  </div>
                </div>

                <button type="submit" disabled={loading} className="btn-primary" style={{ alignSelf: 'flex-start', padding: '10px 20px' }}>
                  Save Profile Changes
                </button>

                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '18px', marginTop: '10px' }}>
                  <h5 style={{ margin: '0 0 10px 0', fontSize: '0.92rem' }}>Account Security & Data Export</h5>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button type="button" onClick={handleExportData} className="btn-secondary" style={{ fontSize: '0.82rem' }}>
                      <Download size={15} /> Export Account Data (JSON)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(true)}
                      className="btn-secondary"
                      style={{ fontSize: '0.82rem', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.4)' }}
                    >
                      <Trash2 size={15} /> Delete Account...
                    </button>
                  </div>
                </div>

                {showDeleteConfirm && (
                  <div style={{ background: 'rgba(239, 68, 68, 0.12)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.4)' }}>
                    <div style={{ fontWeight: 700, color: '#ef4444', marginBottom: '6px' }}>Confirm Permanent Deletion</div>
                    <p style={{ fontSize: '0.82rem', margin: '0 0 12px 0' }}>
                      This action will revoke all sessions and anonymize your identity in ChatMee.
                    </p>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button type="button" onClick={handleDeleteAccountConfirm} className="btn-primary" style={{ background: '#ef4444', border: 'none' }}>
                        Yes, Delete My Account
                      </button>
                      <button type="button" onClick={() => setShowDeleteConfirm(false)} className="btn-secondary">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )}

            {/* ---------------- 9.3 PRIVACY ---------------- */}
            {activeCategory === 'PRIVACY' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>
                    Disappearing Messages Default
                  </label>
                  <select
                    value={settings.disappearingMessagesDefault || 'off'}
                    onChange={(e) => handleSaveSettings({ disappearingMessagesDefault: e.target.value })}
                    className="input"
                    style={{ width: '220px' }}
                  >
                    <option value="off">Off</option>
                    <option value="24h">24 Hours</option>
                    <option value="7d">7 Days</option>
                    <option value="90d">90 Days</option>
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>Last Seen Visibility</label>
                    <select
                      value={settings.lastSeenVisibility || 'everyone'}
                      onChange={(e) => handleSaveSettings({ lastSeenVisibility: e.target.value })}
                      className="input"
                    >
                      <option value="everyone">Everyone</option>
                      <option value="contacts">Contacts Only</option>
                      <option value="nobody">Nobody</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px' }}>Online Presence</label>
                    <select
                      value={settings.presenceVisibility || 'everyone'}
                      onChange={(e) => handleSaveSettings({ presenceVisibility: e.target.value })}
                      className="input"
                    >
                      <option value="everyone">Visible to Everyone</option>
                      <option value="nobody">Hidden (Offline)</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={currentUser?.readReceiptsEnabled ?? true}
                      onChange={(e) => onTogglePrivacy('readReceiptsEnabled', e.target.checked)}
                    />
                    <span>Read Receipts (Blue double checks)</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={currentUser?.typingIndicatorsEnabled ?? true}
                      onChange={(e) => onTogglePrivacy('typingIndicatorsEnabled', e.target.checked)}
                    />
                    <span>Typing Indicators</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={settings.aiHistoryAccessEnabled ?? true}
                      onChange={(e) => handleSaveSettings({ aiHistoryAccessEnabled: e.target.checked })}
                    />
                    <span>Allow AI Assistant to reference conversation history (with Consent Gate)</span>
                  </label>
                </div>

                {/* Blocked Accounts List */}
                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '16px' }}>
                  <h5 style={{ margin: '0 0 10px 0', fontSize: '0.92rem' }}>Blocked Accounts</h5>
                  {blockedUsers.length === 0 ? (
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>No blocked users.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {blockedUsers.map((b) => (
                        <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-surface)', padding: '8px 12px', borderRadius: '8px' }}>
                          <span style={{ fontSize: '0.85rem' }}>{b.displayName} ({b.email})</span>
                          <button onClick={() => handleUnblockUser(b.id)} className="btn-secondary" style={{ fontSize: '0.78rem' }}>
                            Unblock
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ---------------- 9.4 CHAT HISTORY ---------------- */}
            {activeCategory === 'HISTORY' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Manage chat data retention and local outbox caching.
                </p>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button onClick={handleExportData} className="btn-secondary" style={{ fontSize: '0.85rem' }}>
                    <Download size={16} /> Export All Messages & Media
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Clear offline outbox queue?')) {
                        localStorage.removeItem('chatmee_outbox_queue');
                        alert('Local queue cleared.');
                      }
                    }}
                    className="btn-secondary"
                    style={{ fontSize: '0.85rem' }}
                  >
                    Clear Local Outbox Cache
                  </button>
                </div>
              </div>
            )}

            {/* ---------------- 9.5 APPEARANCE ---------------- */}
            {activeCategory === 'APPEARANCE' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '8px' }}>Interface Theme</label>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      className={theme === 'dark' ? 'btn-primary' : 'btn-secondary'}
                      style={{ fontSize: '0.85rem', flex: 1, justifyContent: 'center' }}
                    >
                      <Moon size={16} /> Dark Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('light')}
                      className={theme === 'light' ? 'btn-primary' : 'btn-secondary'}
                      style={{ fontSize: '0.85rem', flex: 1, justifyContent: 'center' }}
                    >
                      <Sun size={16} /> Light Mode
                    </button>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '8px' }}>App Accent Colour</label>
                  <div style={{ display: 'flex', gap: '12px' }}>
                    {ACCENT_COLORS.map((c) => (
                      <button
                        key={c.color}
                        type="button"
                        onClick={() => {
                          setAccentColor(c.color);
                          handleSaveSettings({ accentColor: c.color });
                          document.documentElement.style.setProperty('--accent-primary', c.color);
                        }}
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          background: c.color,
                          border: accentColor === c.color ? '3px solid #fff' : 'none',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fff'
                        }}
                      >
                        {accentColor === c.color && <Check size={16} />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '8px' }}>Font Size</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {['small', 'medium', 'large'].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setFontSize(s);
                          handleSaveSettings({ fontSize: s });
                        }}
                        className={fontSize === s ? 'btn-primary' : 'btn-secondary'}
                        style={{ fontSize: '0.85rem', textTransform: 'capitalize' }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ---------------- 9.6 NOTIFICATIONS ---------------- */}
            {activeCategory === 'NOTIFICATIONS' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.notificationsMessages ?? true}
                    onChange={(e) => handleSaveSettings({ notificationsMessages: e.target.checked })}
                  />
                  <span>Message Notifications</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.notificationsAi ?? true}
                    onChange={(e) => handleSaveSettings({ notificationsAi: e.target.checked })}
                  />
                  <span>AI Automation & Job Status Alerts</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.notificationsSound ?? true}
                    onChange={(e) => handleSaveSettings({ notificationsSound: e.target.checked })}
                  />
                  <span>Notification Sound & Haptic Vibration</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.quietHoursEnabled ?? false}
                    onChange={(e) => handleSaveSettings({ quietHoursEnabled: e.target.checked })}
                  />
                  <span>Do Not Disturb (Quiet Hours: 10 PM - 8 AM)</span>
                </label>
              </div>
            )}

            {/* ---------------- 9.7 APP LANGUAGE ---------------- */}
            {activeCategory === 'LANGUAGE' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <input
                  type="text"
                  placeholder="Search available application languages..."
                  value={searchLangQuery}
                  onChange={(e) => setSearchLangQuery(e.target.value)}
                  className="input"
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '280px', overflowY: 'auto' }}>
                  {filteredLanguages.map((lang) => {
                    const isSelected = selectedLanguage === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          setSelectedLanguage(lang.code);
                          handleSaveSettings({ language: lang.code });
                          document.documentElement.dir = lang.dir;
                        }}
                        className="btn-secondary"
                        style={{
                          justifyContent: 'space-between',
                          borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                          background: isSelected ? 'rgba(99, 102, 241, 0.12)' : 'transparent'
                        }}
                      >
                        <span style={{ fontSize: '0.88rem' }}>{lang.name}</span>
                        {isSelected && <span style={{ color: 'var(--accent-primary)', fontWeight: 600, fontSize: '0.78rem' }}>Selected ✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ---------------- 9.8 ACCESSIBILITY ---------------- */}
            {activeCategory === 'ACCESSIBILITY' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={highContrast}
                    onChange={(e) => {
                      setHighContrast(e.target.checked);
                      handleSaveSettings({ highContrast: e.target.checked });
                    }}
                  />
                  <span>High Contrast Mode (WCAG 2.2 AA Compliance)</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={reducedMotion}
                    onChange={(e) => {
                      setReducedMotion(e.target.checked);
                      handleSaveSettings({ reducedMotion: e.target.checked });
                    }}
                  />
                  <span>Reduced Motion (Minimize UI Transitions)</span>
                </label>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
};
