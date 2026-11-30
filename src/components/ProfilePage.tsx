

import React, { useEffect, useState } from 'react';
import { api, setAuthToken } from '../api/client';
import type {
  AppView,
  AssistantLogItem,
  CityInfo,
  FriendConnection,
  SavedRoute,
  UserProfile,
  VoiceHistoryItem,
} from '../types/locallens';

interface ProfilePageProps {
  user: UserProfile | null;
  cities: CityInfo[];
  onAuthChange: (user: UserProfile | null) => void;
  onNavigate: (view: AppView) => void;
}

const DEFAULT_AVATAR_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrBrMbewl8d13KLhXfDyoXQwiyR8HBxrU4G112AEnHM_rXdTCkncThPKJfSp-4UXfWyPxDVXeKgujJ65x4jzcvyPOm2vbTPussy24-E8uCrLZIkWOSQ9BYZK3TWWvbknkAlo7D8loFUSfdfR7ZKSEH4-WIrjx4r3i8A0BvXPdoNpvhEk4AgvDJ5dHW4Hhv4UHoyaZg7GH9nTorhrIU6hVM6NtJ74FXoE6nWsLRusWMFdKycHTdiS82Jetsei33Uk0F8TIqrT0m6j';

const LANG_OPTIONS = [
  { code: 'hi-IN', label: 'Hindi (हिन्दी)' },
  { code: 'gu-IN', label: 'Gujarati (ગુજરાતી)' },
  { code: 'mr-IN', label: 'Marathi (मराठी)' },
  { code: 'kn-IN', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'en-IN', label: 'English (India)' },
];

const ProfilePage: React.FC<ProfilePageProps> = ({
  user,
  cities,
  onAuthChange,
  onNavigate,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [homeCity, setHomeCity] = useState('Ahmedabad');
  const [prefLang, setPrefLang] = useState('hi-IN');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Authenticated sub-tabs
  const [tab, setTab] = useState<'friends' | 'routes' | 'history'>('friends');
  const [friends, setFriends] = useState<FriendConnection[]>([]);
  const [routes, setRoutes] = useState<SavedRoute[]>([]);
  const [voiceHistory, setVoiceHistory] = useState<VoiceHistoryItem[]>([]);
  const [assistantLogs, setAssistantLogs] = useState<AssistantLogItem[]>([]);

  // Friend search & request
  const [friendQuery, setFriendQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [relationType, setRelationType] = useState<'Friend' | 'Family' | 'Local Guide'>('Family');

  // New saved route
  const [fromPlace, setFromPlace] = useState('');
  const [toPlace, setToPlace] = useState('');
  const [routeNotes, setRouteNotes] = useState('');

  const loadAccountData = async () => {
    if (!user) return;
    try {
      const [fr, rt, vh, al] = await Promise.all([
        api.getFriends(),
        api.getSavedRoutes(),
        api.getVoiceHistory(),
        api.getAssistantHistory(),
      ]);
      setFriends(fr);
      setRoutes(rt);
      setVoiceHistory(vh);
      setAssistantLogs(al);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile data.');
    }
  };

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name);
      setHomeCity(user.home_city);
      setPrefLang(user.preferred_language);
      loadAccountData();
    }
  }, [user?.id]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res =
        authMode === 'login'
          ? await api.login(username.trim(), password)
          : await api.register({
            username: username.trim(),
            password,
            display_name: displayName.trim() || username.trim(),
            home_city: homeCity.trim() || 'Ahmedabad',
            preferred_language: prefLang,
          });
      onAuthChange(res.user);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.login('aarav', 'locallens123');
      onAuthChange(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    onAuthChange(null);
    setFriends([]);
    setRoutes([]);
    setVoiceHistory([]);
    setAssistantLogs([]);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const updated = await api.updateMe({
        display_name: displayName,
        home_city: homeCity,
        preferred_language: prefLang,
      });
      onAuthChange(updated);
      setNotice('Profile updated.');
      setTimeout(() => setNotice(''), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const size = 160;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        try {
          const updated = await api.updateMe({ avatar_url: dataUrl });
          onAuthChange(updated);
          setNotice('Profile picture updated.');
          setTimeout(() => setNotice(''), 2000);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not save profile picture.');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleResetAvatar = async () => {
    setError('');
    try {
      const updated = await api.updateMe({ avatar_url: '' });
      onAuthChange(updated);
      setNotice('Reset to default avatar.');
      setTimeout(() => setNotice(''), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset avatar.');
    }
  };

  const handleSearchUsers = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const found = await api.searchUsers(friendQuery);
      setSearchResults(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'User search failed.');
    }
  };

  const handleConnect = async (targetUsername: string) => {
    setError('');
    try {
      await api.sendFriendRequest(targetUsername, relationType);
      setNotice(`Request sent to @${targetUsername}`);
      setTimeout(() => setNotice(''), 2500);
      loadAccountData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send request.');
    }
  };

  const handleRespond = async (connId: string, action: 'accept' | 'reject') => {
    setError('');
    try {
      await api.respondFriendRequest(connId, action);
      loadAccountData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to respond.');
    }
  };

  const handleAddRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromPlace.trim() || !toPlace.trim()) return;
    setError('');
    try {
      const created = await api.createSavedRoute({
        city_id: cities[0]?.id || 'pune',
        from_place: fromPlace.trim(),
        to_place: toPlace.trim(),
        notes: routeNotes.trim(),
      });
      setRoutes((prev) => [created, ...prev]);
      setFromPlace('');
      setToPlace('');
      setRouteNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save route.');
    }
  };

  const handleDeleteRoute = async (routeId: string) => {
    try {
      await api.deleteSavedRoute(routeId);
      setRoutes((prev) => prev.filter((r) => r.id !== routeId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete route.');
    }
  };

  const replayVoiceText = (text: string, langCode: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = langCode || 'mr-IN';
    utt.rate = 0.92;
    setTimeout(() => window.speechSynthesis.speak(utt), 50);
  };

  if (!user) {
    return (
      <div className="flex-1 flex flex-col gap-gutter-md max-w-md w-full mx-auto">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Traveller Profile &amp; Family Circle
          </h1>
          <span className="font-label text-label-sm text-light-primary">
            JWT-secured SQLite account · Saved routes, voice history &amp; friends
          </span>
        </div>

        {error && (
          <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container border border-light-tertiary px-gutter-md py-gutter-sm text-body-md">
            ⚠ {error}
          </div>
        )}

        <div className="rounded-md bg-brand-sandstone border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-title text-title-md text-ink-dark">Quick Hackathon Demo</span>
          <p className="font-body text-body-md text-ink-dark">
            Sign in instantly as <strong>Aarav Patel</strong> (<code>aarav</code>) with pre-seeded
            Family &amp; Local Guide connections, saved routes, and voice history.
          </p>
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={loading}
            className="mt-1 px-gutter-md py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md border-2 border-ink-dark cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Signing in…' : 'Sign In as Demo Traveller (Aarav)'}
          </button>
        </div>

        <form
          onSubmit={handleAuthSubmit}
          className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-sm"
        >
          <div className="flex gap-gutter-xs border-b border-light-outline-variant pb-gutter-xs">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`flex-1 py-gutter-xs rounded-DEFAULT font-label text-label-sm cursor-pointer ${authMode === 'login' ? 'bg-light-primary text-light-on-primary' : 'text-ink-dark'
                }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`flex-1 py-gutter-xs rounded-DEFAULT font-label text-label-sm cursor-pointer ${authMode === 'register' ? 'bg-light-primary text-light-on-primary' : 'text-ink-dark'
                }`}
            >
              Create Account
            </button>
          </div>

          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username (e.g., aarav, diya, shankar)"
            className="rounded-DEFAULT border border-ink-dark bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-md text-ink-dark"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 chars)"
            className="rounded-DEFAULT border border-ink-dark bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-md text-ink-dark"
          />

          {authMode === 'register' && (
            <>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Full Name (e.g., Rohan Mehta)"
                className="rounded-DEFAULT border border-ink-dark bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-md text-ink-dark"
              />
              <input
                type="text"
                required
                value={homeCity}
                onChange={(e) => setHomeCity(e.target.value)}
                placeholder="Home City (e.g., Surat)"
                className="rounded-DEFAULT border border-ink-dark bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-md text-ink-dark"
              />
              <select
                value={prefLang}
                onChange={(e) => setPrefLang(e.target.value)}
                aria-label="Preferred Language"
                className="rounded-DEFAULT border border-ink-dark bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-md text-ink-dark"
              >
                {LANG_OPTIONS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-md border-2 border-ink-dark cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Please wait…' : authMode === 'login' ? 'Sign In' : 'Create Secure Profile'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col gap-gutter-md">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            {user.display_name} (@{user.username})
          </h1>
          <span className="font-label text-label-sm text-light-primary">
            Home: {user.home_city} · Secure JWT Session Active
          </span>
        </div>
        <div className="flex items-center gap-gutter-xs">
          {notice && (
            <span className="px-gutter-sm py-1 rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm border border-light-primary">
              ✓ {notice}
            </span>
          )}
          <button
            type="button"
            onClick={() => onNavigate('preferences')}
            className="px-gutter-sm py-1 rounded-full bg-light-surface-container-low border border-ink-dark font-label text-label-sm cursor-pointer"
          >
            App Settings
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="px-gutter-sm py-1 rounded-full bg-light-error-container text-light-on-error-container border border-light-tertiary font-label text-label-sm cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container border border-light-tertiary px-gutter-md py-gutter-sm text-body-md">
          ⚠ {error}
        </div>
      )}

      {/* Profile Picture */}
      <div className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-md">
          <img
            src={user.avatar_url?.trim() ? user.avatar_url : DEFAULT_AVATAR_URL}
            alt={`${user.display_name} profile`}
            className="w-16 h-16 rounded-full object-cover border-2 border-ink-dark bg-brand-sandstone"
          />
          <div>
            <h2 className="font-title text-title-md text-ink-dark">Profile Picture</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Default Aarav avatar is active unless you upload your own photo.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-gutter-xs">
          <label className="px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-sm border border-ink-dark cursor-pointer">
            Upload Photo
            <input
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </label>
          {user.avatar_url && (
            <button
              type="button"
              onClick={handleResetAvatar}
              className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low text-ink-dark font-label text-label-sm border border-ink-dark cursor-pointer"
            >
              Reset Default
            </button>
          )}
        </div>
      </div>

      {/* Profile Editor */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md grid grid-cols-1 md:grid-cols-4 gap-gutter-sm items-end"
      >
        <div>
          <label className="block font-label text-label-sm text-light-outline mb-1">Name</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-DEFAULT border border-ink-dark px-gutter-sm py-gutter-xs text-body-md"
          />
        </div>
        <div>
          <label className="block font-label text-label-sm text-light-outline mb-1">Home City</label>
          <input
            type="text"
            value={homeCity}
            onChange={(e) => setHomeCity(e.target.value)}
            className="w-full rounded-DEFAULT border border-ink-dark px-gutter-sm py-gutter-xs text-body-md"
          />
        </div>
        <div>
          <label className="block font-label text-label-sm text-light-outline mb-1">Language</label>
          <select
            value={prefLang}
            onChange={(e) => setPrefLang(e.target.value)}
            className="w-full rounded-DEFAULT border border-ink-dark px-gutter-sm py-gutter-xs text-body-md"
          >
            {LANG_OPTIONS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm border border-ink-dark cursor-pointer"
        >
          Save Profile
        </button>
      </form>

      {/* Sub-Tabs: Friends & Family | Saved Routes | Voice & Assistant History */}
      <div className="flex gap-gutter-xs border-b border-light-outline-variant pb-gutter-xs">
        <button
          type="button"
          onClick={() => setTab('friends')}
          className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm border cursor-pointer ${tab === 'friends'
              ? 'bg-light-primary text-light-on-primary border-ink-dark'
              : 'bg-light-surface-container-low text-ink-dark border-light-outline-variant'
            }`}
        >
          Friends &amp; Family ({friends.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('routes')}
          className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm border cursor-pointer ${tab === 'routes'
              ? 'bg-light-primary text-light-on-primary border-ink-dark'
              : 'bg-light-surface-container-low text-ink-dark border-light-outline-variant'
            }`}
        >
          Saved Routes ({routes.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm border cursor-pointer ${tab === 'history'
              ? 'bg-light-primary text-light-on-primary border-ink-dark'
              : 'bg-light-surface-container-low text-ink-dark border-light-outline-variant'
            }`}
        >
          Voice &amp; Assistant History ({voiceHistory.length + assistantLogs.length})
        </button>
      </div>

      {/* Tab 1: Friends & Family */}
      {tab === 'friends' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <section className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-ink-dark">Your Connections</h2>
            {friends.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                No connections yet. Search travellers on the right to connect!
              </p>
            ) : (
              friends.map((f) => (
                <div
                  key={f.id}
                  className="rounded-DEFAULT bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex items-center justify-between gap-gutter-sm"
                >
                  <div>
                    <div className="font-title text-title-md text-ink-dark">
                      {f.peer_name} <span className="font-label text-label-sm text-light-outline">(@{f.peer_username})</span>
                    </div>
                    <div className="font-label text-label-sm text-light-primary">
                      {f.relation_type} · {f.peer_city} · {f.status}
                    </div>
                  </div>
                  {f.status === 'pending' && f.direction === 'incoming' && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => handleRespond(f.id, 'accept')}
                        className="px-gutter-sm py-1 rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespond(f.id, 'reject')}
                        className="px-gutter-sm py-1 rounded-DEFAULT bg-light-error-container text-light-on-error-container font-label text-label-sm cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </section>

          <section className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-ink-dark">Find Friends, Family &amp; Guides</h2>
            <form onSubmit={handleSearchUsers} className="flex flex-wrap gap-gutter-xs">
              <input
                type="text"
                value={friendQuery}
                onChange={(e) => setFriendQuery(e.target.value)}
                placeholder="Search username or name (e.g., diya, shankar)"
                className="flex-1 rounded-DEFAULT border border-ink-dark px-gutter-sm py-gutter-xs text-body-md"
              />
              <select
                value={relationType}
                onChange={(e) => setRelationType(e.target.value as 'Friend' | 'Family' | 'Local Guide')}
                aria-label="Relation type"
                className="rounded-DEFAULT border border-ink-dark px-gutter-sm py-gutter-xs text-body-md"
              >
                <option value="Family">Family</option>
                <option value="Friend">Friend</option>
                <option value="Local Guide">Local Guide</option>
              </select>
              <button
                type="submit"
                className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm border border-ink-dark cursor-pointer"
              >
                Search
              </button>
            </form>

            <div className="flex flex-col gap-gutter-xs">
              {searchResults.map((u) => (
                <div
                  key={u.id}
                  className="rounded-DEFAULT bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex items-center justify-between"
                >
                  <div>
                    <div className="font-title text-title-md text-ink-dark">{u.display_name}</div>
                    <div className="font-label text-label-sm text-light-outline">
                      @{u.username} · {u.home_city}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleConnect(u.username)}
                    className="px-gutter-sm py-1 rounded-full bg-brand-sandstone text-ink-dark font-label text-label-sm border border-ink-dark cursor-pointer"
                  >
                    + Connect ({relationType})
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Tab 2: Saved Routes */}
      {tab === 'routes' && (
        <div className="flex flex-col gap-gutter-sm">
          <form
            onSubmit={handleAddRoute}
            className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md grid grid-cols-1 md:grid-cols-4 gap-gutter-xs"
          >
            <input
              type="text"
              required
              value={fromPlace}
              onChange={(e) => setFromPlace(e.target.value)}
              placeholder="From (e.g., Pune Station)"
              className="rounded-DEFAULT border border-ink-dark px-gutter-sm py-gutter-xs text-body-md"
            />
            <input
              type="text"
              required
              value={toPlace}
              onChange={(e) => setToPlace(e.target.value)}
              placeholder="To (e.g., Kothrud Stand)"
              className="rounded-DEFAULT border border-ink-dark px-gutter-sm py-gutter-xs text-body-md"
            />
            <input
              type="text"
              value={routeNotes}
              onChange={(e) => setRouteNotes(e.target.value)}
              placeholder="Fare note (e.g., Fair meter ₹120)"
              className="rounded-DEFAULT border border-ink-dark px-gutter-sm py-gutter-xs text-body-md"
            />
            <button
              type="submit"
              className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm border border-ink-dark cursor-pointer"
            >
              Save Route
            </button>
          </form>

          {routes.map((r) => (
            <article
              key={r.id}
              className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md flex items-center justify-between gap-gutter-sm"
            >
              <div>
                <h3 className="font-title text-title-md text-ink-dark">
                  {r.from_place} → {r.to_place}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {r.notes || 'Saved route'} · {r.city_id.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteRoute(r.id)}
                className="px-gutter-sm py-1 rounded-DEFAULT bg-light-error-container text-light-on-error-container font-label text-label-sm cursor-pointer"
              >
                Delete
              </button>
            </article>
          ))}
        </div>
      )}

      {/* Tab 3: Voice & Assistant History */}
      {tab === 'history' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <section className="flex flex-col gap-gutter-xs">
            <h2 className="font-title text-title-md text-ink-dark">Recent Voice Translations (Text Only)</h2>
            {voiceHistory.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                No voice history yet. Translate a phrase in Voice Bridge!
              </p>
            ) : (
              voiceHistory.map((v) => (
                <article
                  key={v.id}
                  className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-sm flex items-center justify-between gap-gutter-sm"
                >
                  <div className="min-w-0">
                    <div className="font-label text-label-sm text-light-primary">
                      {v.from_lang} → {v.to_lang}
                    </div>
                    <div className="font-body text-body-md text-light-on-surface-variant truncate">
                      {v.original_text}
                    </div>
                    <div className="font-title text-title-md text-ink-dark truncate">
                      {v.translated_text}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => replayVoiceText(v.translated_text, v.to_lang)}
                    aria-label="Replay translation"
                    className="w-9 h-9 rounded-full bg-light-surface-variant text-light-primary inline-flex items-center justify-center shrink-0 border border-ink-dark cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                      volume_up
                    </span>
                  </button>
                </article>
              ))
            )}
          </section>

          <section className="flex flex-col gap-gutter-xs">
            <h2 className="font-title text-title-md text-ink-dark">Local Assistant History</h2>
            {assistantLogs.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                Ask Smart Assistant a question to see your saved local answers here.
              </p>
            ) : (
              assistantLogs.map((a) => (
                <article
                  key={a.id}
                  className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-sm flex flex-col gap-1"
                >
                  <span className="font-label text-label-sm text-light-secondary">
                    Q: {a.question}
                  </span>
                  <span className="font-title text-title-md text-ink-dark">{a.answer_title}</span>
                  <span className="font-body text-body-md text-light-on-surface-variant">{a.detail}</span>
                </article>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default ProfilePage;
