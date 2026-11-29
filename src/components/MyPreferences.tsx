

import React, { useState } from 'react';
import { api } from '../api/client';
import type { CityInfo, UserPreferences } from '../types/locallens';

interface MyPreferencesProps {
  preferences: UserPreferences;
  cities: CityInfo[];
  selectedCity: CityInfo;
  onUpdate: (updated: UserPreferences) => void;
}

const PREF_LANGUAGES = [
  { code: 'hi-IN', label: 'Hindi (हिन्दी)' },
  { code: 'gu-IN', label: 'Gujarati (ગુજરાતી)' },
  { code: 'mr-IN', label: 'Marathi (मराठी)' },
  { code: 'pa-IN', label: 'Punjabi (ਪੰਜਾਬੀ)' },
  { code: 'en-IN', label: 'English (India)' },
];

const MyPreferences: React.FC<MyPreferencesProps> = ({
  preferences,
  cities,
  selectedCity,
  onUpdate,
}) => {
  const [newRoute, setNewRoute] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const savePrefs = async (patch: Partial<UserPreferences>) => {
    const updated = await api.updatePreferences(patch);
    onUpdate(updated);
    setSavedNotice('Preferences saved.');
    setTimeout(() => setSavedNotice(''), 2000);
  };

  const handleAddRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoute.trim()) return;
    const next = [...preferences.saved_routes, newRoute.trim()];
    setNewRoute('');
    savePrefs({ saved_routes: next });
  };

  const handleRemoveRoute = (idx: number) => {
    const next = preferences.saved_routes.filter((_, i) => i !== idx);
    savePrefs({ saved_routes: next });
  };

  return (
    <div className="flex-1 flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">My Preferences</h1>
          <span className="font-label text-label-sm text-light-primary">
            Language, Cities &amp; Local Tips
          </span>
        </div>
        {savedNotice && (
          <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm border border-light-primary">
            ✓ {savedNotice}
          </span>
        )}
      </div>

      <main className="flex-1 flex flex-col gap-gutter-sm max-w-xl w-full mx-auto">
        {/* Preferred Language */}
        <article className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-light-primary text-headline-md" aria-hidden="true">
              translate
            </span>
            <div>
              <h2 className="font-title text-title-md text-ink-dark">Preferred Language</h2>
              <span className="font-body text-body-md text-light-on-surface-variant">
                Used as your default "You Speak" language in Voice Bridge
              </span>
            </div>
          </div>
          <select
            value={preferences.preferred_language}
            onChange={(e) => savePrefs({ preferred_language: e.target.value })}
            aria-label="Preferred Language"
            className="w-full rounded-DEFAULT bg-light-surface-container-low border border-ink-dark px-gutter-md py-gutter-sm font-body text-body-md text-ink-dark"
          >
            {PREF_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </article>

        {/* Active City */}
        <article className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-light-secondary text-headline-md" aria-hidden="true">
              location_city
            </span>
            <div>
              <h2 className="font-title text-title-md text-ink-dark">Current Pilot City</h2>
              <span className="font-body text-body-md text-light-on-surface-variant">
                Favourites: {preferences.favourite_cities.join(', ')}
              </span>
            </div>
          </div>
          <select
            value={preferences.selected_city_id}
            onChange={(e) => savePrefs({ selected_city_id: e.target.value })}
            aria-label="Current Pilot City"
            className="w-full rounded-DEFAULT bg-light-surface-container-low border border-ink-dark px-gutter-md py-gutter-sm font-body text-body-md text-ink-dark"
          >
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}, {c.state} ({c.local_language})
              </option>
            ))}
          </select>
        </article>

        {/* Saved Quick Routes */}
        <article className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-light-tertiary text-headline-md" aria-hidden="true">
              bookmark
            </span>
            <h2 className="font-title text-title-md text-ink-dark">Quick Routes</h2>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            {preferences.saved_routes.map((route, idx) => (
              <div
                key={`${route}-${idx}`}
                className="flex items-center justify-between gap-gutter-sm rounded-DEFAULT bg-light-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs"
              >
                <span className="font-body text-body-md text-ink-dark">{route}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveRoute(idx)}
                  aria-label={`Remove ${route}`}
                  className="text-light-tertiary font-label text-label-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddRoute} className="flex gap-gutter-xs pt-gutter-xs">
            <input
              type="text"
              value={newRoute}
              onChange={(e) => setNewRoute(e.target.value)}
              placeholder="Add route (e.g., Hostel ↔ Market)"
              className="flex-1 rounded-DEFAULT border border-ink-dark bg-light-surface-container-lowest px-gutter-sm py-gutter-xs text-body-md text-ink-dark"
            />
            <button
              type="submit"
              className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm border border-ink-dark cursor-pointer"
            >
              Add
            </button>
          </form>
        </article>

        {/* Personalised Tip */}
        <article className="rounded-md bg-brand-sandstone border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-md text-ink-dark">
            Personalised Tip · {selectedCity.name}
          </h2>
          <p className="font-body text-body-md text-ink-dark">{selectedCity.tip}</p>
        </article>
      </main>
    </div>
  );
};

export default MyPreferences;
