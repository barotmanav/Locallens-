

import React from 'react';
import type { AppView, CityInfo, FareBenchmark } from '../types/locallens';

interface HomeHubProps {
  cities: CityInfo[];
  selectedCity: CityInfo;
  onChangeCity: (cityId: string) => void;
  preferredLanguageLabel: string;
  topFare: FareBenchmark | null;
  onNavigate: (view: AppView) => void;
  onSelectCategory: (category: string) => void;
}

const LOCAL_CATEGORIES = [
  { id: 'Auto', title: 'Auto & Cab', sub: 'ऑटो / टॅक्सी', icon: 'electric_rickshaw', color: 'text-light-primary' },
  { id: 'Bus', title: 'Bus & Metro', sub: 'बस / मेट्रो', icon: 'directions_bus', color: 'text-light-primary' },
  { id: 'Station', title: 'Station & Stands', sub: 'रेल्वे स्टेशन', icon: 'train', color: 'text-light-primary' },
  { id: 'Vegetables', title: 'Vegetables & Fruit', sub: 'भाजी / फल विक्रेता', icon: 'eco', color: 'text-light-tertiary' },
  { id: 'Kirana', title: 'Kirana & Grocery', sub: 'किराणा स्टोर', icon: 'storefront', color: 'text-light-tertiary' },
  { id: 'All', title: 'Chai & Services', sub: 'चहा / स्थानीय सेवा', icon: 'local_cafe', color: 'text-light-secondary' },
];

const HomeHub: React.FC<HomeHubProps> = ({
  cities,
  selectedCity,
  onChangeCity,
  preferredLanguageLabel,
  topFare,
  onNavigate,
  onSelectCategory,
}) => {
  return (
    <main className="flex-1 flex flex-col gap-gutter-lg">
      {/* City & Language Pair Context Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-gutter-sm">
          <div className="flex items-center gap-gutter-xs min-w-0">
            <span className="material-symbols-outlined text-light-primary text-body-lg" aria-hidden="true">
              location_on
            </span>
            <label htmlFor="hub-city-select" className="font-label text-label-sm text-light-on-surface shrink-0">
              City:
            </label>
            <select
              id="hub-city-select"
              value={selectedCity.id}
              onChange={(e) => onChangeCity(e.target.value)}
              className="bg-transparent border-0 p-0 font-label text-label-sm text-light-primary font-bold focus:ring-0 cursor-pointer"
            >
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}, {c.state}
                </option>
              ))}
            </select>
          </div>
          <span className="font-label text-label-sm text-light-outline shrink-0">Switch</span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('voice')}
          className="flex items-center justify-between gap-gutter-sm rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-gutter-sm hover:bg-light-surface-container-high transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-gutter-xs">
            <span className="material-symbols-outlined text-light-secondary text-body-lg" aria-hidden="true">
              translate
            </span>
            <span className="font-label text-label-sm text-light-on-surface">
              You: {preferredLanguageLabel} ↔ Local: {selectedCity.local_language}
            </span>
          </div>
          <span className="material-symbols-outlined text-light-primary text-body-lg" aria-hidden="true">
            arrow_forward
          </span>
        </button>
      </div>

      {/* Quick Fare & Price Check Card */}
      <section aria-label="Quick fare check" className="flex flex-col gap-gutter-sm">
        <article className="w-full rounded-md bg-light-surface-container-lowest text-ink-dark border-2 border-ink-dark p-gutter-md shadow-md flex flex-col gap-gutter-sm">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span
              role="status"
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm border border-light-primary"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                verified
              </span>
              <span>CITY-WISE BENCHMARK</span>
            </span>
            <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
              {topFare ? `${topFare.distance_km} km · ${topFare.updated_label}` : '3.4 km · Updated 12m ago'}
            </span>
          </header>

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-ink-dark">
                {topFare
                  ? `From: ${topFare.from_place} → To: ${topFare.to_place}`
                  : 'From: Pune Station → To: Dagdusheth Temple'}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                {topFare
                  ? `Based on ${topFare.source_type} (${topFare.sample_count} observations).`
                  : 'Based on meter tariff & locally reported observations.'}
              </p>
            </div>

            <div className="flex flex-col items-start md:items-end shrink-0">
              <span className="font-label text-label-sm text-light-secondary">
                Estimated Fair Range
              </span>
              <span className="font-display text-display-lg-mobile text-light-primary tabular-nums">
                {topFare ? `₹${topFare.fare_min} – ₹${topFare.fare_max}` : '₹60 – ₹80'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
            <button
              type="button"
              onClick={() => onNavigate('voice')}
              className="w-full md:w-auto inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg border-2 border-ink-dark shadow-sm hover:bg-light-primary-container active:scale-95 transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                mic
              </span>
              <span>Speak to Driver / Vendor Now</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="w-full md:w-auto inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-brand-sandstone text-ink-dark font-label text-label-lg border-2 border-ink-dark hover:bg-light-surface-container-high active:scale-95 transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                map
              </span>
              <span>Route &amp; Fare Map</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="w-full md:w-auto inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-low text-ink-dark font-label text-label-sm border border-ink-dark hover:bg-light-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-body-lg text-light-primary" aria-hidden="true">
                support_agent
              </span>
              <span>Ask Local Assistant</span>
            </button>
          </div>
        </article>
      </section>

      {/* Local Vendor & Transport Category Grid */}
      <section aria-label="Local vendor and transport categories" className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-title-md text-light-on-surface">
            Local Categories · स्थानीय श्रेणियाँ
          </h2>
          <span className="font-label text-label-sm text-light-on-surface-variant">
            6 benchmarks
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-gutter-sm">
          {LOCAL_CATEGORIES.map((cat) => (
            <button
              key={cat.title}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="text-left rounded-DEFAULT bg-light-surface-container-low text-light-on-surface border border-light-outline-variant p-gutter-md hover:bg-light-surface-container-high hover:border-ink-dark transition-colors flex flex-col gap-gutter-xs cursor-pointer"
            >
              <span className={`material-symbols-outlined text-headline-md ${cat.color}`} aria-hidden="true">
                {cat.icon}
              </span>
              <h3 className="font-title text-title-md text-light-on-surface">{cat.title}</h3>
              <span className="font-label text-label-sm text-light-secondary">{cat.sub}</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
};

export default HomeHub;
