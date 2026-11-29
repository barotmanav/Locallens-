

import { useState, useEffect } from 'react';
import { api } from './api/client';
import type {
  AppView,
  CityInfo,
  FareBenchmark,
  HealthStatus,
  PriceAlert,
  UserPreferences,
  UserProfile,
} from './types/locallens';

import ComicIntro from './components/ComicIntro';
import AppShell from './components/AppShell';
import HomeHub from './components/HomeHub';
import LocalIntelligenceMap from './components/LocalIntelligenceMap';
import VoiceTranslator from './components/VoiceTranslator';
import PriceAlerts from './components/PriceAlerts';
import SmartAssistant from './components/SmartAssistant';
import TrustSafety from './components/TrustSafety';
import MyPreferences from './components/MyPreferences';
import CommunitiesPage from './components/CommunitiesPage';
import ProfilePage from './components/ProfilePage';
import './App.css';

const DEFAULT_CITY: CityInfo = {
  id: 'pune',
  name: 'Pune',
  state: 'Maharashtra',
  local_name: 'पुणे',
  local_language: 'Marathi',
  local_lang_code: 'mr-IN',
  tip: 'In Pune, auto-rickshaws use 1.5x night tariff between 12:00 AM and 5:00 AM.',
};

const LANG_LABEL_MAP: Record<string, string> = {
  'hi-IN': 'Hindi',
  'gu-IN': 'Gujarati',
  'mr-IN': 'Marathi',
  'pa-IN': 'Punjabi',
  'en-IN': 'English',
};

function App() {
  const [view, setView] = useState<AppView>('intro');
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [cities, setCities] = useState<CityInfo[]>([DEFAULT_CITY]);
  const [prefs, setPrefs] = useState<UserPreferences>({
    id: 'default-user',
    preferred_language: 'hi-IN',
    secondary_languages: ['gu-IN', 'en-IN'],
    selected_city_id: 'pune',
    favourite_cities: ['Pune', 'Mumbai', 'Ahmedabad'],
    saved_routes: ['Pune Station → University Gate', 'Pune Station → Dagdusheth Temple'],
    speech_rate: 0.92,
  });
  const [topFare, setTopFare] = useState<FareBenchmark | null>(null);
  const [alertCategoryFilter, setAlertCategoryFilter] = useState<string>('All');
  const [selectedAlert, setSelectedAlert] = useState<PriceAlert | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  // Initial load from backend (with graceful offline fallback)
  useEffect(() => {
    Promise.all([api.getHealth(), api.getCities(), api.getPreferences(), api.getMe()]).then(
      ([healthRes, citiesRes, prefsRes, meRes]) => {
        setHealth(healthRes);
        if (citiesRes.length > 0) setCities(citiesRes);
        if (prefsRes) setPrefs(prefsRes);
        if (meRes) setUser(meRes);
      },
    );
  }, []);

  // Load top fare benchmark whenever active city changes
  useEffect(() => {
    api.getFares(prefs.selected_city_id).then((fares) => {
      setTopFare(fares[0] || null);
    });
  }, [prefs.selected_city_id]);

  const selectedCity =
    cities.find((c) => c.id === prefs.selected_city_id) || cities[0] || DEFAULT_CITY;

  const handleCityChange = async (cityId: string) => {
    const updated = await api.updatePreferences({ selected_city_id: cityId });
    setPrefs(updated);
  };

  if (view === 'intro') {
    return (
      <div className="app-root">
        <ComicIntro onComplete={() => setView('home')} />
      </div>
    );
  }

  return (
    <div className="app-root">
      <AppShell
        activeView={view}
        onNavigate={setView}
        city={selectedCity}
        health={health}
        user={user}
      >
        {view === 'home' && (
          <HomeHub
            cities={cities}
            selectedCity={selectedCity}
            onChangeCity={handleCityChange}
            preferredLanguageLabel={LANG_LABEL_MAP[prefs.preferred_language] || 'Hindi'}
            topFare={topFare}
            onNavigate={setView}
            onSelectCategory={(cat) => {
              setAlertCategoryFilter(cat);
              setView('alerts');
            }}
          />
        )}

        {view === 'map' && (
          <LocalIntelligenceMap city={selectedCity} onNavigate={setView} />
        )}

        {view === 'voice' && (
          <VoiceTranslator
            embedded
            preferredLangCode={prefs.preferred_language}
            localLangCode={selectedCity.local_lang_code}
            cityId={selectedCity.id}
            onShowStory={() => setView('intro')}
          />
        )}

        {view === 'alerts' && (
          <PriceAlerts
            city={selectedCity}
            initialCategory={alertCategoryFilter}
            onSelectAlert={(alert) => {
              setSelectedAlert(alert);
              setView('trust');
            }}
          />
        )}

        {view === 'assistant' && (
          <SmartAssistant city={selectedCity} onNavigate={setView} />
        )}

        {view === 'trust' && selectedAlert && (
          <TrustSafety
            alert={selectedAlert}
            onAlertUpdated={(updated) => setSelectedAlert(updated)}
            onBack={() => setView('alerts')}
          />
        )}

        {view === 'communities' && (
          <CommunitiesPage city={selectedCity} user={user} onNavigate={setView} />
        )}

        {view === 'profile' && (
          <ProfilePage
            user={user}
            cities={cities}
            onAuthChange={(nextUser) => {
              setUser(nextUser);
              api.getPreferences().then((p) => {
                if (p) setPrefs(p);
              });
            }}
            onNavigate={setView}
          />
        )}

        {view === 'preferences' && (
          <MyPreferences
            preferences={prefs}
            cities={cities}
            selectedCity={selectedCity}
            onUpdate={(updated) => setPrefs(updated)}
          />
        )}
      </AppShell>
    </div>
  );
}

export default App;
