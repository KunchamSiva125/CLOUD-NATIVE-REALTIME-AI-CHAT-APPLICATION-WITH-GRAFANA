import {
  User, Conversation, ConversationMember, Message,
  AiConversation, AiMessage, TaskReminder, ScheduledMessage,
  DeviceSession, AiAutomationConfig, AiJob
} from '../types';

const rawApiBase = (import.meta.env.VITE_API_BASE_URL || '').trim();
const normalizedApiBase = rawApiBase
  ? (rawApiBase.startsWith('http://') || rawApiBase.startsWith('https://') ? rawApiBase : `https://${rawApiBase}`).replace(/\/$/, '')
  : '';
const API_BASE = (normalizedApiBase ? normalizedApiBase : '') + '/api/v1';

class ApiService {
  private token: string | null = null;
  private refreshToken: string | null = null;
  private isRefreshing = false;
  private refreshSubscribers: ((token: string) => void)[] = [];

  constructor() {
    this.token = localStorage.getItem('chatmee_token');
    this.refreshToken = localStorage.getItem('chatmee_refresh_token');
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('chatmee_token', token);
    } else {
      localStorage.removeItem('chatmee_token');
    }
  }

  getToken(): string | null {
    return this.token;
  }

  setRefreshToken(refreshToken: string | null) {
    this.refreshToken = refreshToken;
    if (refreshToken) {
      localStorage.setItem('chatmee_refresh_token', refreshToken);
    } else {
      localStorage.removeItem('chatmee_refresh_token');
    }
  }

  getRefreshToken(): string | null {
    return this.refreshToken;
  }

  private onTokenRefreshed(token: string) {
    this.refreshSubscribers.forEach((cb) => cb(token));
    this.refreshSubscribers = [];
  }

  private addRefreshSubscriber(cb: (token: string) => void) {
    this.refreshSubscribers.push(cb);
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> || {})
    };

    if (this.token && !endpoint.startsWith('/auth/')) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    if (this.refreshToken && !endpoint.startsWith('/auth/')) {
      headers['X-Session-Refresh-Token'] = this.refreshToken;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers
    });

    if (response.status === 401 && !endpoint.includes('/auth/refresh') && !endpoint.includes('/auth/login') && this.refreshToken) {
      // Attempt token refresh
      if (!this.isRefreshing) {
        this.isRefreshing = true;
        try {
          const newAuth = await this.refreshSession();
          this.isRefreshing = false;
          this.onTokenRefreshed(newAuth.token);
          // Retry original request with new token
          headers['Authorization'] = `Bearer ${newAuth.token}`;
          const retryRes = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
          if (!retryRes.ok) throw new Error('Request failed after refresh');
          return retryRes.status === 204 ? ({} as T) : retryRes.json();
        } catch (refreshErr) {
          this.isRefreshing = false;
          this.setToken(null);
          this.setRefreshToken(null);
          window.dispatchEvent(new CustomEvent('chatmee_auth_expired'));
          throw new Error('Session expired. Please sign in again.');
        }
      } else {
        // Wait for active refresh to finish
        return new Promise<T>((resolve, reject) => {
          this.addRefreshSubscriber(async (newToken) => {
            try {
              headers['Authorization'] = `Bearer ${newToken}`;
              const retryRes = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
              if (!retryRes.ok) throw new Error('Request failed after token refresh');
              resolve(retryRes.status === 204 ? ({} as T) : retryRes.json());
            } catch (e) {
              reject(e);
            }
          });
        });
      }
    }

    if ((response.status === 401 || (response.status === 403 && endpoint.includes('/me'))) && !endpoint.startsWith('/auth/')) {
      this.setToken(null);
      this.setRefreshToken(null);
      window.dispatchEvent(new CustomEvent('chatmee_auth_expired'));
      throw new Error('Session expired or unauthorized');
    }

    if (!response.ok) {
      const errorText = await response.text();
      let errorMsg = `HTTP Error ${response.status}`;
      try {
        const json = JSON.parse(errorText);
        errorMsg = json.message || json.detail || errorMsg;
      } catch {
        errorMsg = errorText || errorMsg;
      }
      throw new Error(errorMsg);
    }

    if (response.status === 204) {
      return {} as T;
    }

    return response.json();
  }

  // ---------------- AUTHENTICATION METHODS ----------------

  async devLogin(email: string, displayName: string): Promise<any> {
    this.setToken(null);
    this.setRefreshToken(null);
    const res = await this.request<any>('/auth/dev-login', {
      method: 'POST',
      body: JSON.stringify({ email, displayName })
    });
    this.setToken(res.token);
    if (res.refreshToken) this.setRefreshToken(res.refreshToken);
    return res;
  }


  async sendMobileOtp(countryCode: string, mobileNumber: string, purpose: string = 'LOGIN'): Promise<any> {
    return this.request('/auth/mobile/send-otp', {
      method: 'POST',
      body: JSON.stringify({ countryCode, mobileNumber, purpose })
    });
  }

  async verifyMobileOtp(countryCode: string, mobileNumber: string, otpCode: string, purpose: string = 'LOGIN'): Promise<any> {
    return this.request('/auth/mobile/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ countryCode, mobileNumber, otpCode, purpose })
    });
  }

  async registerWithMobile(data: {
    firstName: string;
    lastName: string;
    countryCode: string;
    mobileNumber: string;
    verificationToken: string;
    password: string;
    confirmPassword: string;
  }): Promise<any> {
    const res = await this.request<any>('/auth/mobile/register', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    this.setToken(res.token);
    if (res.refreshToken) this.setRefreshToken(res.refreshToken);
    return res;
  }

  async loginWithMobile(data: {
    countryCode: string;
    mobileNumber: string;
    otpCode?: string;
    password?: string;
    verificationToken?: string;
  }): Promise<any> {
    const res = await this.request<any>('/auth/mobile/login', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    this.setToken(res.token);
    if (res.refreshToken) this.setRefreshToken(res.refreshToken);
    return res;
  }

  async requestMobileForgotPassword(countryCode: string, mobileNumber: string): Promise<any> {
    return this.request('/auth/mobile/forgot-password/request', {
      method: 'POST',
      body: JSON.stringify({ countryCode, mobileNumber })
    });
  }

  async resetMobilePassword(data: {
    countryCode: string;
    mobileNumber: string;
    verificationToken: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<void> {
    return this.request('/auth/mobile/forgot-password/reset', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async sendEmailOtp(email: string, purpose: string = 'SIGNUP'): Promise<any> {
    return this.request('/auth/email/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email, purpose })
    });
  }

  async verifyEmailOtp(email: string, otpCode: string, purpose: string = 'SIGNUP'): Promise<any> {
    return this.request('/auth/email/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otpCode, purpose })
    });
  }

  async registerWithEmail(data: {
    firstName: string;
    lastName: string;
    email: string;
    verificationToken: string;
    password: string;
    confirmPassword: string;
  }): Promise<any> {
    const res = await this.request<any>('/auth/email/register', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    this.setToken(res.token);
    if (res.refreshToken) this.setRefreshToken(res.refreshToken);
    return res;
  }

  async loginWithEmail(data: {
    email: string;
    password: string;
    mfaCode?: string;
  }): Promise<any> {
    const res = await this.request<any>('/auth/email/login', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    this.setToken(res.token);
    if (res.refreshToken) this.setRefreshToken(res.refreshToken);
    return res;
  }

  async requestEmailForgotPassword(email: string): Promise<any> {
    return this.request('/auth/email/forgot-password/request', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  }

  async resetEmailPassword(data: {
    email: string;
    verificationToken: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<void> {
    return this.request('/auth/email/forgot-password/reset', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async refreshSession(): Promise<any> {
    if (!this.refreshToken) throw new Error('No refresh token available');
    const res = await this.request<any>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: this.refreshToken })
    });
    this.setToken(res.token);
    if (res.refreshToken) this.setRefreshToken(res.refreshToken);
    return res;
  }

  async logout(): Promise<void> {
    try {
      if (this.refreshToken) {
        await this.request('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken: this.refreshToken })
        });
      }
    } catch (e) {
      console.warn('Backend logout failed:', e);
    } finally {
      this.setToken(null);
      this.setRefreshToken(null);
    }
  }

  // ---------------- USER & SETTINGS ----------------

  async getCurrentUser(): Promise<User> {
    return this.request<User>('/me');
  }

  async updateProfile(updates: Partial<User>): Promise<User> {
    return this.request<User>('/me', {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  }

  async getSettings(): Promise<Record<string, any>> {
    return this.request<Record<string, any>>('/users/me/settings');
  }

  async updateSettings(settings: Record<string, any>): Promise<Record<string, any>> {
    return this.request<Record<string, any>>('/users/me/settings', {
      method: 'PATCH',
      body: JSON.stringify(settings)
    });
  }

  async updatePreferences(preferences: Record<string, any>): Promise<User> {
    return this.request<User>('/me/preferences', {
      method: 'PATCH',
      body: JSON.stringify(preferences)
    });
  }

  async searchUsers(query: string): Promise<User[]> {
    return this.request<User[]>(`/users/search?q=${encodeURIComponent(query)}`);
  }

  // ---------------- LINKED DEVICES ----------------

  async getLinkedDevices(): Promise<DeviceSession[]> {
    return this.request<DeviceSession[]>('/users/me/devices');
  }

  async revokeDevice(deviceId: string): Promise<void> {
    return this.request<void>(`/users/me/devices/${deviceId}/revoke`, {
      method: 'POST'
    });
  }

  async revokeOtherSessions(): Promise<void> {
    return this.request<void>('/users/me/sessions/revoke-others', {
      method: 'POST'
    });
  }

  // ---------------- PRIVACY & BLOCKING ----------------

  async blockUser(targetUserId: string): Promise<void> {
    return this.request<void>(`/users/me/block/${targetUserId}`, {
      method: 'POST'
    });
  }

  async unblockUser(targetUserId: string): Promise<void> {
    return this.request<void>(`/users/me/block/${targetUserId}`, {
      method: 'DELETE'
    });
  }

  async getBlockedUsers(): Promise<User[]> {
    return this.request<User[]>('/users/me/blocked');
  }

  async deleteAccount(): Promise<void> {
    return this.request<void>('/users/me', {
      method: 'DELETE'
    });
  }

  // ---------------- CONVERSATIONS ----------------

  async getConversations(): Promise<Conversation[]> {
    return this.request<Conversation[]>('/conversations');
  }

  async createConversation(type: 'DIRECT' | 'GROUP', title: string, memberIds: string[], description?: string): Promise<Conversation> {
    return this.request<Conversation>('/conversations', {
      method: 'POST',
      body: JSON.stringify({ type, title, memberIds, description })
    });
  }

  async getConversation(id: string): Promise<Conversation> {
    return this.request<Conversation>(`/conversations/${id}`);
  }

  async getMembers(conversationId: string): Promise<ConversationMember[]> {
    return this.request<ConversationMember[]>(`/conversations/${conversationId}/members`);
  }

  // ---------------- MESSAGES ----------------

  async getMessages(conversationId: string, page: number = 0, size: number = 50): Promise<{ content: Message[] }> {
    return this.request<{ content: Message[] }>(`/conversations/${conversationId}/messages?page=${page}&size=${size}`);
  }

  async sendMessage(conversationId: string, message: {
    clientMessageId: string;
    text: string;
    replyToMessageId?: string;
    attachmentIds?: string[];
    poll?: { question: string; options: string[] };
  }): Promise<Message> {
    return this.request<Message>(`/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify(message)
    });
  }

  async editMessage(conversationId: string, messageId: string, text: string): Promise<Message> {
    return this.request<Message>(`/conversations/${conversationId}/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ text })
    });
  }

  async deleteMessage(conversationId: string, messageId: string): Promise<void> {
    return this.request<void>(`/conversations/${conversationId}/messages/${messageId}`, {
      method: 'DELETE'
    });
  }

  async toggleReaction(messageId: string, emoji: string): Promise<Message> {
    return this.request<Message>(`/messages/${messageId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji })
    });
  }

  async votePoll(messageId: string, optionIndex: number): Promise<Message> {
    return this.request<Message>(`/messages/${messageId}/poll/vote`, {
      method: 'POST',
      body: JSON.stringify({ optionIndex })
    });
  }

  async pinMessage(conversationId: string, messageId: string, pin: boolean = true): Promise<void> {
    return this.request<void>(`/conversations/${conversationId}/messages/${messageId}/pin`, {
      method: 'POST',
      body: JSON.stringify({ pin })
    });
  }

  // ---------------- AI ASSISTANT & AUTOMATION ----------------

  async getSmartReplies(recentMessages: string[]): Promise<string[]> {
    const res = await this.request<{ suggestions: string[] }>('/ai/smart-replies', {
      method: 'POST',
      body: JSON.stringify({ recentMessages })
    });
    return res.suggestions || [];
  }

  async analyzeMessage(conversationId: string, messageId: string, text: string): Promise<any> {
    return this.request(`/conversations/${conversationId}/ai/analyze-message`, {
      method: 'POST',
      body: JSON.stringify({ messageId, text })
    });
  }

  async transcribeAudio(conversationId: string, language: string = 'en', audioDataUrl?: string): Promise<any> {
    return this.request(`/conversations/${conversationId}/ai/transcribe-audio`, {
      method: 'POST',
      body: JSON.stringify({ language, sourceDataUrl: audioDataUrl })
    });
  }

  async summarizeAudio(conversationId: string, transcription: string): Promise<any> {
    return this.request(`/conversations/${conversationId}/ai/summarize-audio`, {
      method: 'POST',
      body: JSON.stringify({ transcription })
    });
  }

  async checkUrls(url?: string, text?: string): Promise<{ hasMaliciousUrl: boolean; maliciousUrls: string[]; threatCategory: string; warningMessage: string }> {
    return this.request('/ai/url-check', {
      method: 'POST',
      body: JSON.stringify({ url, text })
    });
  }

  async inspectPdf(pdfBase64?: string, fileName?: string): Promise<{ isMalicious: boolean; riskScore: number; suspiciousFeatures: string[]; details: string }> {
    return this.request('/ai/pdf-inspect', {
      method: 'POST',
      body: JSON.stringify({ pdfBase64, fileName })
    });
  }


  async configureAutomation(conversationId: string, config: Partial<AiAutomationConfig>): Promise<AiAutomationConfig> {
    return this.request<AiAutomationConfig>(`/conversations/${conversationId}/ai/automations`, {
      method: 'POST',
      body: JSON.stringify(config)
    });
  }

  async getAutomationConfig(conversationId: string): Promise<AiAutomationConfig | null> {
    try {
      const res = await this.request<AiAutomationConfig>(`/conversations/${conversationId}/ai/automations`);
      if (!res || !res.id) return null;
      return res;
    } catch {
      return null;
    }
  }

  async stopAutomation(conversationId: string, automationId: string): Promise<void> {
    return this.request<void>(`/conversations/${conversationId}/ai/automations/${automationId}/stop`, {
      method: 'POST'
    });
  }

  async runAutomaticChat(conversationId: string): Promise<Message> {
    return this.request<Message>(`/conversations/${conversationId}/ai/run-automatic-chat`, {
      method: 'POST'
    });
  }

  async getAiJob(conversationId: string, jobId: string): Promise<AiJob> {
    return this.request<AiJob>(`/conversations/${conversationId}/ai/jobs/${jobId}`);
  }

  async rewriteText(text: string, tone: string): Promise<{ originalText: string; suggestedRewrite: string; toneApplied: string }> {
    return this.request<{ originalText: string; suggestedRewrite: string; toneApplied: string }>('/ai/writing-assistant', {
      method: 'POST',
      body: JSON.stringify({ text, tone })
    });
  }

  async translateText(text: string, targetLanguage: string, sourceLanguage?: string): Promise<{ originalText: string; translatedText: string; sourceLanguage?: string; targetLanguage: string }> {
    return this.request<{ originalText: string; translatedText: string; sourceLanguage?: string; targetLanguage: string }>('/ai/translate', {
      method: 'POST',
      body: JSON.stringify({ text, targetLanguage, sourceLanguage })
    });
  }

  async reportMessage(messageId: string, reason: string): Promise<void> {
    return this.request<void>('/reports', {
      method: 'POST',
      body: JSON.stringify({ messageId, reason })
    });
  }

  async createReport(targetType: string, targetId: string, reason: string): Promise<void> {
    return this.request<void>('/reports', {
      method: 'POST',
      body: JSON.stringify({ targetType, targetId, reason })
    });
  }

  async checkImportance(text: string): Promise<{ importanceScore: number; reasoning?: string }> {
    return this.request<{ importanceScore: number; reasoning?: string }>('/ai/check-importance', {
      method: 'POST',
      body: JSON.stringify({ text })
    });
  }

  async checkSpam(text: string): Promise<{ isSpam: boolean; warningMessage?: string; spamConfidence?: number }> {
    return this.request<{ isSpam: boolean; warningMessage?: string; spamConfidence?: number }>('/ai/check-spam', {
      method: 'POST',
      body: JSON.stringify({ text })
    });
  }

  async getAiConversations(): Promise<AiConversation[]> {
    return this.request<AiConversation[]>('/ai/conversations');
  }

  async createAiConversation(title: string): Promise<AiConversation> {
    return this.request<AiConversation>('/ai/conversations', {
      method: 'POST',
      body: JSON.stringify({ title })
    });
  }

  async getAiMessages(aiConversationId: string): Promise<AiMessage[]> {
    return this.request<AiMessage[]>(`/ai/conversations/${aiConversationId}/messages`);
  }

  async sendAiPrompt(aiConversationId: string, prompt: string, authorizedContext?: any, consent?: boolean): Promise<AiMessage> {
    return this.request<AiMessage>(`/ai/conversations/${aiConversationId}/prompt`, {
      method: 'POST',
      body: JSON.stringify({ prompt, authorizedContext, consent })
    });
  }

  async summarizeMessages(messages: string[]): Promise<{ summary: string; keyPoints: string[] }> {
    return this.request<{ summary: string; keyPoints: string[] }>('/ai/summarize', {
      method: 'POST',
      body: JSON.stringify({ messages })
    });
  }

  async extractActionItems(messages: string[]): Promise<{ actionItems: string[] }> {
    return this.request<{ actionItems: string[] }>('/ai/action-items', {
      method: 'POST',
      body: JSON.stringify({ messages })
    });
  }

  async getTasks(): Promise<TaskReminder[]> {
    return this.request<TaskReminder[]>('/tasks');
  }

  async createTask(title: string, conversationId?: string, messageId?: string, assignedToId?: string, dueAt?: string, priority: string = 'MEDIUM'): Promise<TaskReminder> {
    return this.request<TaskReminder>('/tasks', {
      method: 'POST',
      body: JSON.stringify({ title, conversationId, messageId, assignedToId, dueAt, priority })
    });
  }

  async updateTaskStatus(taskId: string, status: string): Promise<TaskReminder> {
    return this.request<TaskReminder>(`/tasks/${taskId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
  }

  async globalSearch(query: string): Promise<{ messages: Message[]; conversations: Conversation[] }> {
    return this.request(`/search?q=${encodeURIComponent(query)}`);
  }

  async getScheduledMessages(): Promise<ScheduledMessage[]> {
    return this.request<ScheduledMessage[]>('/scheduled-messages');
  }

  async scheduleMessage(conversationId: string, text: string, scheduledFor: string): Promise<ScheduledMessage> {
    return this.request<ScheduledMessage>('/scheduled-messages', {
      method: 'POST',
      body: JSON.stringify({ conversationId, text, scheduledFor })
    });
  }

  async cancelScheduledMessage(id: string): Promise<void> {
    return this.request<void>(`/scheduled-messages/${id}`, {
      method: 'DELETE'
    });
  }

  // ---------------- LARGE FILE MULTIPART TRANSFERS ----------------

  async initMultipartUpload(conversationId: string, filename: string, contentType: string, totalSizeBytes: number, partSizeBytes: number = 5 * 1024 * 1024): Promise<any> {
    return this.request('/files/uploads', {
      method: 'POST',
      body: JSON.stringify({ conversationId, filename, contentType, totalSizeBytes, partSizeBytes })
    });
  }

  async uploadMultipartChunk(uploadId: string, partNumber: number, chunkBlob: Blob): Promise<{ partNumber: string; etag: string }> {
    const formData = new FormData();
    formData.append('chunk', chunkBlob, `part-${partNumber}`);

    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    let res = await fetch(`${API_BASE}/files/uploads/${uploadId}/parts/${partNumber}`, {
      method: 'POST',
      headers,
      body: formData
    });

    // Auto token refresh retry on 401
    if (res.status === 401 && this.refreshToken) {
      try {
        const newAuth = await this.refreshSession();
        const refreshed = newAuth?.token || this.token;
        if (refreshed) headers['Authorization'] = `Bearer ${refreshed}`;
        const retryFormData = new FormData();
        retryFormData.append('chunk', chunkBlob, `part-${partNumber}`);
        res = await fetch(`${API_BASE}/files/uploads/${uploadId}/parts/${partNumber}`, {
          method: 'POST',
          headers,
          body: retryFormData
        });
      } catch (refreshErr) {
        console.error('Session refresh failed during chunk upload', refreshErr);
      }
    }

    if (!res.ok) {
      let detail = '';
      try {
        const errJson = await res.json();
        if (errJson) {
          const msg = errJson.message || errJson.error || errJson.detail;
          if (msg) detail = `: ${msg}`;
        }
      } catch {
        if (res.statusText) detail = `: ${res.statusText}`;
      }
      throw new Error(`Failed to upload chunk part ${partNumber}${detail}`);
    }
    return res.json();
  }

  async completeMultipartUpload(uploadId: string, completedParts: Record<number, string>): Promise<any> {
    return this.request(`/files/uploads/${uploadId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ completedParts })
    });
  }

  async abortMultipartUpload(uploadId: string): Promise<void> {
    return this.request<void>(`/files/uploads/${uploadId}/abort`, {
      method: 'POST'
    });
  }

  async getFileDownloadInfo(fileId: string): Promise<{ downloadUrl: string; originalFilename: string; contentType: string; sizeBytes: number }> {
    return this.request(`/files/${fileId}/download-url`);
  }

  // Legacy local attachment upload intent
  async createUploadIntent(conversationId: string, filename: string, contentType: string, sizeBytes: number): Promise<any> {
    return this.request('/attachments/upload-intents', {
      method: 'POST',
      body: JSON.stringify({ conversationId, filename, contentType, sizeBytes })
    });
  }

  async uploadLocalFile(attachmentId: string, file: File): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);
    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    let response = await fetch(`${API_BASE}/attachments/${attachmentId}/local-upload`, {
      method: 'POST',
      headers,
      body: formData
    });

    if (response.status === 401 && this.refreshToken) {
      try {
        const newAuth = await this.refreshSession();
        const refreshed = newAuth?.token || this.token;
        if (refreshed) headers['Authorization'] = `Bearer ${refreshed}`;
        const retryFormData = new FormData();
        retryFormData.append('file', file);
        response = await fetch(`${API_BASE}/attachments/${attachmentId}/local-upload`, {
          method: 'POST',
          headers,
          body: retryFormData
        });
      } catch (err) {
        console.error('Session refresh failed during local file upload', err);
      }
    }

    if (!response.ok) {
      let detail = '';
      try {
        const errJson = await response.json();
        if (errJson && (errJson.message || errJson.error)) {
          detail = `: ${errJson.message || errJson.error}`;
        }
      } catch {}
      throw new Error(`File upload failed${detail}`);
    }
    return response.json();
  }

  async downloadAttachment(attachmentId: string, fallbackFilename: string = 'attachment'): Promise<void> {
    let downloadUrl = '';
    let filename = fallbackFilename;

    try {
      const info = await this.getFileDownloadInfo(attachmentId);
      downloadUrl = info.downloadUrl;
      if (info.originalFilename) filename = info.originalFilename;
    } catch {
      const res = await this.request<{ downloadUrl: string }>(`/attachments/${attachmentId}/download-url`);
      downloadUrl = res.downloadUrl;
    }

    if (!downloadUrl) throw new Error('No download URL returned from server');

    // 1. Direct S3 Presigned URL (AWS Cloud)
    if (downloadUrl.startsWith('http://') || downloadUrl.startsWith('https://')) {
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = filename;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    // 2. High-Performance Direct Native Streaming with token (Streams multi-GB files directly to disk without RAM exhaustion)
    let fullUrl = downloadUrl.startsWith('http') ? downloadUrl : `${API_BASE}${downloadUrl.replace('/api/v1', '')}`;
    if (this.token) {
      const separator = fullUrl.includes('?') ? '&' : '?';
      fullUrl = `${fullUrl}${separator}token=${encodeURIComponent(this.token)}`;
    }

    const a = document.createElement('a');
    a.href = fullUrl;
    a.download = filename;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}

export const api = new ApiService();
