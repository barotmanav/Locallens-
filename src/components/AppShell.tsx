// src/components/AppShell.tsx
// Responsive mobile (390px) & desktop (1280px) navigation shell matching Stitch Design System.

import React, { useEffect, useState } from 'react';
import type { AppView, CityInfo, HealthStatus, UserProfile } from '../types/locallens';

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  city: CityInfo;
  health: HealthStatus | null;
  user?: UserProfile | null;
  children: React.ReactNode;
}

const AARAV_AVATAR_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrBrMbewl8d13KLhXfDyoXQwiyR8HBxrU4G112AEnHM_rXdTCkncThPKJfSp-4UXfWyPxDVXeKgujJ65x4jzcvyPOm2vbTPussy24-E8uCrLZIkWOSQ9BYZK3TWWvbknkAlo7D8loFUSfdfR7ZKSEH4-WIrjx4r3i8A0BvXPdoNpvhEk4AgvDJ5dHW4Hhv4UHoyaZg7GH9nTorhrIU6hVM6NtJ74FXoE6nWsLRusWMFdKycHTdiS82Jetsei33Uk0F8TIqrT0m6j';

const NAV_ITEMS: { view: AppView; label: string; icon: string }[] = [
  { view: 'home', label: 'Home Hub', icon: 'home' },
  { view: 'map', label: 'Route Map', icon: 'map' },
  { view: 'voice', label: 'Voice Bridge', icon: 'mic' },
  { view: 'assistant', label: 'Assistant', icon: 'support_agent' },
  { view: 'alerts', label: 'Price Alerts', icon: 'campaign' },
  { view: 'communities', label: 'Communities', icon: 'groups' },
  { view: 'profile', label: 'Profile', icon: 'person' },
  { view: 'preferences', label: 'Preferences', icon: 'tune' },
];

const MOBILE_TABS: { view: AppView; label: string; icon: string }[] = [
  { view: 'home', label: 'Home Hub', icon: 'home' },
  { view: 'voice', label: 'Voice', icon: 'mic' },
  { view: 'communities', label: 'Circles', icon: 'groups' },
  { view: 'alerts', label: 'Alerts', icon: 'campaign' },
  { view: 'profile', label: 'Profile', icon: 'person' },
];

const AppShell: React.FC<AppShellProps> = ({
  activeView,
  onNavigate,
  city,
  health,
  user,
  children,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const isKeyMissing = !health || health.mode === 'KEY_NOT_SET';
  const avatarSrc = user?.avatar_url?.trim() ? user.avatar_url : AARAV_AVATAR_URL;
  const avatarInitial = (user?.display_name || 'A').charAt(0).toUpperCase();

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.avatar_url]);

  return (
    <div className="min-h-screen w-full max-w-[390px] md:max-w-5xl mx-auto bg-light-surface flex flex-col justify-between px-page-margin md:px-gutter-lg py-gutter-md gap-gutter-md pb-24 md:pb-gutter-lg shadow-xl md:my-4 md:rounded-xl md:border-2 md:border-ink-dark">
      {/* Top Header & Desktop Navigation */}
      <header className="flex flex-col gap-gutter-sm border-b border-light-outline-variant pb-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-gutter-sm text-left cursor-pointer"
          >
            {!avatarFailed ? (
              <img
                src={avatarSrc}
                onError={() => setAvatarFailed(true)}
                alt={user ? `${user.display_name} avatar` : 'Traveller avatar'}
                className="w-10 h-10 rounded-full object-cover border-2 border-ink-dark bg-brand-sandstone"
              />
            ) : (
              <div className="w-10 h-10 rounded-full border-2 border-ink-dark bg-brand-sandstone flex items-center justify-center font-title text-title-md text-ink-dark">
                {avatarInitial}
              </div>
            )}
            <div className="flex flex-col">
              <span className="font-headline text-headline-md text-light-on-surface">
                LocalLens
              </span>
              <span className="font-label text-label-sm text-light-primary">
                {city.name}, {city.state} · {city.local_name}
              </span>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav aria-label="Primary navigation" className="hidden md:flex flex-wrap items-center gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.view;
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => onNavigate(item.view)}
                  className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm border transition-colors cursor-pointer ${
                    active
                      ? 'bg-light-primary text-light-on-primary border-ink-dark'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-high'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onNavigate('intro')}
              className="px-gutter-md py-gutter-xs rounded-full bg-brand-sandstone text-ink-dark font-label text-label-sm border border-ink-dark hover:bg-light-surface-container-high cursor-pointer"
            >
              Comic Story
            </button>
          </nav>

          {/* Safe Demo Mode Status Pill (Hackathon Zero-Secret Guideline)
              When paid cloud STT/Translate/TTS keys are not configured in .env, the backend
              honestly reports KEY_NOT_SET and LocalLens runs browser/free-tier fallbacks + SQLite.
              Adding cloud API keys later upgrades this automatically to Live Cloud Mode. */}
          <div className="flex items-center gap-gutter-xs">
            <span
              title={health?.banner || 'Safe Demo Mode (API Key Not Set)'}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm border border-light-outline-variant"
            >
              <span className="material-symbols-outlined text-body-md text-light-primary" aria-hidden="true">
                shield
              </span>
              <span>{isKeyMissing ? 'Safe Demo Mode (KEY_NOT_SET)' : 'Live Cloud Mode'}</span>
            </span>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="md:hidden inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-low text-ink-dark font-label text-label-sm border border-ink-dark cursor-pointer"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                person
              </span>
              <span>{user ? user.username : 'Sign In'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('intro')}
              className="md:hidden inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-brand-sandstone text-ink-dark font-label text-label-sm border border-ink-dark cursor-pointer"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                menu_book
              </span>
              <span>Story</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main View Content */}
      <div className="flex-1 flex flex-col">{children}</div>

      {/* Mobile Bottom-Tab Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 max-w-[390px] mx-auto bg-light-surface-container-lowest border-t-2 border-ink-dark px-gutter-sm py-gutter-xs grid grid-cols-5 gap-1 z-30"
      >
        {MOBILE_TABS.map((tab) => {
          const active =
            activeView === tab.view ||
            (tab.view === 'home' && activeView === 'map') ||
            (tab.view === 'alerts' && activeView === 'trust');
          return (
            <button
              key={tab.view}
              type="button"
              onClick={() => onNavigate(tab.view)}
              className={`flex flex-col items-center gap-0.5 py-1 font-label text-[11px] cursor-pointer ${
                active ? 'text-light-primary font-bold' : 'text-light-on-surface-variant'
              }`}
            >
              <span
                className="material-symbols-outlined text-headline-md"
                style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default AppShell;
