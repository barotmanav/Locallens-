

import type {
  AssistantLogItem,
  AssistantResponse,
  AuthResponse,
  CityInfo,
  Community,
  CommunityPost,
  FareBenchmark,
  FriendConnection,
  HealthStatus,
  NearbyEssential,
  PriceAlert,
  QuickPhrase,
  SavedRoute,
  UserPreferences,
  UserProfile,
  VoiceHistoryItem,
} from '../types/locallens';

const TOKEN_KEY = 'locallens_token';
const CACHE_PREFIX = 'locallens_cache:';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

function readLocalCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeLocalCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchWithCache<T>(cacheKey: string, url: string, fallbackEmpty?: T): Promise<T> {
  try {
    const fresh = await fetchJson<T>(url);
    writeLocalCache(cacheKey, fresh);
    return fresh;
  } catch (err) {
    const cached = readLocalCache<T>(cacheKey);
    if (cached !== null) return cached;
    if (fallbackEmpty !== undefined) return fallbackEmpty;
    throw err;
  }
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) detail = errBody.detail;
    } catch {
      // Ignore parse error
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  async getHealth(): Promise<HealthStatus> {
    try {
      return await fetchJson<HealthStatus>('/api/health');
    } catch {
      return {
        status: 'offline',
        version: '1.0.0',
        mode: 'KEY_NOT_SET',
        banner: 'Backend Offline — Start FastAPI server for live SQLite data',
        keys: { stt: 'KEY_NOT_SET', translate: 'KEY_NOT_SET', tts: 'KEY_NOT_SET' },
      };
    }
  },

  async getCities(): Promise<CityInfo[]> {
    return fetchWithCache<CityInfo[]>('cities', '/api/v1/cities', []);
  },

  async getFares(city?: string, q?: string): Promise<FareBenchmark[]> {
    const params = new URLSearchParams();
    if (city) params.set('city', city);
    if (q) params.set('q', q);
    return fetchWithCache<FareBenchmark[]>(
      `fares:${city || 'all'}:${q || ''}`,
      `/api/v1/fares?${params.toString()}`,
      [],
    );
  },

  async getEssentials(city?: string): Promise<NearbyEssential[]> {
    const params = new URLSearchParams();
    if (city) params.set('city', city);
    return fetchWithCache<NearbyEssential[]>(
      `essentials:${city || 'pune'}`,
      `/api/v1/essentials?${params.toString()}`,
      [],
    );
  },

  async getQuickPhrases(): Promise<QuickPhrase[]> {
    return fetchWithCache<QuickPhrase[]>('phrases', '/api/v1/phrases', []);
  },

  async getAlerts(category?: string, city?: string): Promise<PriceAlert[]> {
    const params = new URLSearchParams();
    if (category && category !== 'All') params.set('category', category);
    if (city) params.set('city', city);
    return fetchWithCache<PriceAlert[]>(
      `alerts:${category || 'All'}:${city || 'all'}`,
      `/api/v1/alerts?${params.toString()}`,
      [],
    );
  },

  async createAlert(payload: {
    city_id: string;
    category: string;
    route_or_item: string;
    quoted_amount: number;
    notes?: string;
  }): Promise<PriceAlert> {
    return fetchJson<PriceAlert>('/api/v1/alerts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async sendAlertFeedback(alertId: string, action: 'confirm' | 'flag'): Promise<PriceAlert> {
    return fetchJson<PriceAlert>(`/api/v1/alerts/${alertId}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  },

  async askAssistant(question: string, city_id: string): Promise<AssistantResponse> {
    return fetchJson<AssistantResponse>('/api/v1/assistant/ask', {
      method: 'POST',
      body: JSON.stringify({ question, city_id }),
    });
  },

  async getPreferences(): Promise<UserPreferences | null> {
    return fetchWithCache<UserPreferences | null>('preferences', '/api/v1/preferences', null);
  },

  async updatePreferences(payload: Partial<UserPreferences>): Promise<UserPreferences> {
    const updated = await fetchJson<UserPreferences>('/api/v1/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    writeLocalCache('preferences', updated);
    return updated;
  },

  // ── Auth & Profile ──
  async login(username: string, password: string): Promise<AuthResponse> {
    const res = await fetchJson<AuthResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setAuthToken(res.access_token);
    return res;
  },

  async register(payload: {
    username: string;
    password: string;
    display_name: string;
    home_city: string;
    preferred_language: string;
  }): Promise<AuthResponse> {
    const res = await fetchJson<AuthResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.access_token);
    return res;
  },

  async getMe(): Promise<UserProfile | null> {
    if (!getAuthToken()) return null;
    try {
      return await fetchJson<UserProfile>('/api/v1/auth/me');
    } catch {
      return null;
    }
  },

  async updateMe(payload: {
    display_name?: string;
    home_city?: string;
    preferred_language?: string;
    avatar_url?: string;
  }): Promise<UserProfile> {
    return fetchJson<UserProfile>('/api/v1/auth/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async searchUsers(q: string): Promise<UserProfile[]> {
    return fetchJson<UserProfile[]>(`/api/v1/auth/users/search?q=${encodeURIComponent(q)}`);
  },

  // ── Saved Routes & History ──
  async getSavedRoutes(): Promise<SavedRoute[]> {
    return fetchJson<SavedRoute[]>('/api/v1/routes');
  },

  async createSavedRoute(payload: {
    city_id: string;
    from_place: string;
    to_place: string;
    notes?: string;
  }): Promise<SavedRoute> {
    return fetchJson<SavedRoute>('/api/v1/routes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteSavedRoute(routeId: string): Promise<void> {
    await fetchJson<{ deleted: string }>(`/api/v1/routes/${routeId}`, { method: 'DELETE' });
  },

  async getVoiceHistory(): Promise<VoiceHistoryItem[]> {
    return fetchJson<VoiceHistoryItem[]>('/api/v1/history/voice');
  },

  async getAssistantHistory(): Promise<AssistantLogItem[]> {
    return fetchJson<AssistantLogItem[]>('/api/v1/history/assistant');
  },

  // ── Friends & Family ──
  async getFriends(): Promise<FriendConnection[]> {
    return fetchJson<FriendConnection[]>('/api/v1/friends');
  },

  async sendFriendRequest(
    recipient_username: string,
    relation_type: 'Friend' | 'Family' | 'Local Guide',
  ): Promise<{ id: string; status: string; peer_username: string; peer_name: string }> {
    return fetchJson('/api/v1/friends/request', {
      method: 'POST',
      body: JSON.stringify({ recipient_username, relation_type }),
    });
  },

  async respondFriendRequest(connId: string, action: 'accept' | 'reject'): Promise<void> {
    await fetchJson(`/api/v1/friends/${connId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  },

  // ── Communities & Q&A ──
  async getCommunities(city?: string): Promise<Community[]> {
    const params = city ? `?city=${encodeURIComponent(city)}` : '';
    return fetchJson<Community[]>(`/api/v1/communities${params}`);
  },

  async createCommunity(payload: {
    name: string;
    city_id: string;
    category: string;
    description: string;
  }): Promise<Community> {
    return fetchJson<Community>('/api/v1/communities', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async joinCommunity(commId: string): Promise<Community> {
    return fetchJson<Community>(`/api/v1/communities/${commId}/join`, { method: 'POST' });
  },

  async getCommunityPosts(commId: string): Promise<CommunityPost[]> {
    return fetchJson<CommunityPost[]>(`/api/v1/communities/${commId}/posts`);
  },

  async createCommunityPost(
    commId: string,
    payload: { title: string; body: string; is_question: boolean },
  ): Promise<CommunityPost> {
    return fetchJson<CommunityPost>(`/api/v1/communities/${commId}/posts`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async upvoteCommunityPost(postId: string): Promise<CommunityPost> {
    return fetchJson<CommunityPost>(`/api/v1/communities/posts/${postId}/upvote`, {
      method: 'POST',
    });
  },
};
