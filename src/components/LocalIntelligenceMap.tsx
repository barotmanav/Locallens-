

import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import type { AppView, CityInfo, FareBenchmark, NearbyEssential } from '../types/locallens';

interface LocalIntelligenceMapProps {
  city: CityInfo;
  onNavigate: (view: AppView) => void;
}

const ROUTE_MAP_IMAGE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrCn_SA_yn4RZ9CZoUbzLlIiJ6EkFHIWNHCwDpLs-tby4qAjwrMTJm8LPY1qaGUjZ4P9XCma9fTxn9OWcH5ixahcEspWpvuLy1crV_LYTcPuuf1_bEKrOQdMka3NX-Egg0k-jgs1pGp7xCzi8UoVvECfJ-e5qNKYolPV1zjrjJMPexg90f8CkVAprIDpriI2nH6yE5BWCSteFchncTrHKEqKqpmSGf3PR922d6rF8Zis2QYa_SLt8F1q6YQTY7qCVhoaJmYYpACPmtA';

const LocalIntelligenceMap: React.FC<LocalIntelligenceMapProps> = ({ city, onNavigate }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [fares, setFares] = useState<FareBenchmark[]>([]);
  const [selectedFare, setSelectedFare] = useState<FareBenchmark | null>(null);
  const [essentials, setEssentials] = useState<NearbyEssential[]>([]);
  const [showDetails, setShowDetails] = useState(false);
  const [mapImgFailed, setMapImgFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([api.getFares(city.id, searchQuery), api.getEssentials(city.id)]).then(
      ([faresData, essData]) => {
        if (cancelled) return;
        setFares(faresData);
        setSelectedFare(faresData[0] || null);
        setEssentials(essData);
        setLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [city.id, searchQuery]);

  const iconForEssential = (cat: string) => {
    if (cat === 'ATM') return { icon: 'local_atm', color: 'text-light-primary' };
    if (cat === 'Hospital' || cat === 'Pharmacy')
      return { icon: 'local_hospital', color: 'text-light-tertiary' };
    return { icon: 'storefront', color: 'text-light-secondary' };
  };

  return (
    <div className="flex-1 flex flex-col gap-gutter-md">
      {/* Header & Search */}
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="Back to Home Hub"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-lowest text-ink-dark border border-ink-dark hover:bg-light-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <div>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Local Intelligence
            </h1>
            <span className="font-label text-label-sm text-light-primary">
              {city.name} · Route &amp; Nearby Essentials
            </span>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm rounded-full bg-light-surface-container-lowest border-2 border-ink-dark px-gutter-md py-gutter-sm">
          <span className="material-symbols-outlined text-light-primary text-body-lg" aria-hidden="true">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search routes in ${city.name} (e.g., University, Temple, Kothrud)…`}
            aria-label="Search route or place"
            className="w-full bg-transparent border-none p-0 font-body text-body-md text-ink-dark focus:ring-0"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-light-outline text-label-sm cursor-pointer"
            >
              ✕
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('voice')}
            aria-label="Search by voice"
            className="text-light-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              mic
            </span>
          </button>
        </div>

        {/* Route Selector Chips */}
        {fares.length > 0 && (
          <div className="flex flex-wrap gap-gutter-xs">
            {fares.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFare(f)}
                className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm border transition-colors cursor-pointer ${selectedFare?.id === f.id
                    ? 'bg-light-primary text-light-on-primary border-ink-dark'
                    : 'bg-light-surface-container-lowest text-ink-dark border-light-outline-variant hover:bg-light-surface-container-high'
                  }`}
              >
                {f.from_place} → {f.to_place}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Route Map + Fare Card + Nearby Services */}
      <main className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-start">
        {/* Illustrated Route Map */}
        <section aria-label="Route map" className="md:col-span-7 flex flex-col gap-gutter-sm">
          <div className="relative rounded-md overflow-hidden border-2 border-ink-dark shadow-md bg-brand-sandstone">
            {!mapImgFailed ? (
              <img
                src={ROUTE_MAP_IMAGE_URL}
                onError={() => setMapImgFailed(true)}
                alt={`Illustrated route map in ${city.name}`}
                className="w-full h-56 md:h-80 object-cover"
              />
            ) : (
              <div className="w-full h-56 md:h-80 bg-brand-sandstone flex flex-col items-center justify-center p-gutter-md text-center">
                <span className="material-symbols-outlined text-display-lg-mobile text-light-primary">
                  alt_route
                </span>
                <p className="font-title text-title-md text-ink-dark mt-2">
                  {selectedFare
                    ? `${selectedFare.from_place} → ${selectedFare.to_place}`
                    : `${city.name} Local Route`}
                </p>
              </div>
            )}
            <div className="p-gutter-sm bg-light-surface-container-lowest border-t-2 border-ink-dark flex flex-wrap items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-sm text-ink-dark">
                {selectedFare
                  ? `${selectedFare.from_place} → ${selectedFare.to_place}`
                  : 'No matching route found'}
              </span>
              {selectedFare && (
                <span className="font-mono text-mono-md text-light-primary tabular-nums">
                  ~ {selectedFare.distance_km} km · {selectedFare.duration_min} min
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Auto Fare Estimate + Nearby Services */}
        <section
          aria-label="Fare estimate and nearby services"
          className="md:col-span-5 flex flex-col gap-gutter-md"
        >
          {loading ? (
            <div className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md text-body-md text-light-on-surface-variant">
              Loading {city.name} fare benchmarks…
            </div>
          ) : selectedFare ? (
            <article className="w-full rounded-md bg-light-surface-container-lowest text-ink-dark border-2 border-ink-dark p-gutter-md shadow-md flex flex-col gap-gutter-sm">
              <header className="flex items-center justify-between gap-gutter-sm">
                <span className="font-title text-title-md text-ink-dark">
                  {selectedFare.mode} Fare Estimate
                </span>
                <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm border border-light-primary">
                  {selectedFare.sample_count} reports
                </span>
              </header>

              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-display text-display-lg-mobile text-light-primary tabular-nums">
                  ₹{selectedFare.fare_min} – ₹{selectedFare.fare_max}
                </span>
                {selectedFare.metro_fare && (
                  <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                    Metro: ₹{selectedFare.metro_fare}
                  </span>
                )}
              </div>

              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                City-wise benchmark · {selectedFare.source_type} ({selectedFare.updated_label}).
              </p>

              <button
                type="button"
                onClick={() => setShowDetails((d) => !d)}
                className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg border-2 border-ink-dark hover:bg-light-primary-container active:scale-95 transition-transform cursor-pointer"
              >
                <span>{showDetails ? 'Hide Details' : 'View Details'}</span>
              </button>

              {showDetails && (
                <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-xs">
                  <div className="flex justify-between font-body text-body-md">
                    <span>Base Meter (1.5 km)</span>
                    <span className="font-mono tabular-nums">₹{selectedFare.base_meter}</span>
                  </div>
                  <div className="flex justify-between font-body text-body-md">
                    <span>
                      Per km ({Math.max(0, selectedFare.distance_km - 1.5).toFixed(1)} km × ₹
                      {selectedFare.per_km})
                    </span>
                    <span className="font-mono tabular-nums">
                      ₹{Math.round(Math.max(0, selectedFare.distance_km - 1.5) * selectedFare.per_km)}
                    </span>
                  </div>
                  <div className="flex justify-between font-body text-body-md">
                    <span>Traffic / Waiting Buffer</span>
                    <span className="font-mono tabular-nums">{selectedFare.traffic_buffer}</span>
                  </div>
                </div>
              )}
            </article>
          ) : (
            <div className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md text-body-md text-ink-dark">
              No matching route found in {city.name}. Try clearing your search or report a new route in
              Price Alerts.
            </div>
          )}

          {/* Nearby Essentials */}
          <article className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-ink-dark">
              Nearby Essentials · पास की सेवाएँ
            </h2>
            <div className="grid grid-cols-3 gap-gutter-xs">
              {essentials.slice(0, 3).map((ess) => {
                const { icon, color } = iconForEssential(ess.category);
                return (
                  <div
                    key={ess.id}
                    title={`${ess.name} (${ess.area}) · ${ess.hours_note}`}
                    className="rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant p-gutter-sm text-center"
                  >
                    <span className={`material-symbols-outlined ${color} text-headline-md`} aria-hidden="true">
                      {icon}
                    </span>
                    <span className="block font-label text-label-sm text-ink-dark">
                      {ess.category} · {ess.distance_label}
                    </span>
                    <span className="block font-body text-[11px] text-light-on-surface-variant truncate">
                      {ess.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </article>
        </section>
      </main>
    </div>
  );
};

export default LocalIntelligenceMap;
