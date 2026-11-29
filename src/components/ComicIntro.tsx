
import React, { useState, useEffect, useRef } from 'react';
import { realIncidentSlides } from '../data/storyScenes';

interface ComicIntroProps {
  onComplete: () => void;
}

const STITCH_SCENE_IMAGES = {
  scene1:
    'https://lh3.googleusercontent.com/aida/ALJJyrBZUIe5GfwFaHMXCfa8Wjp6DMZqLy54j31MMUNvzeM6_ptx2E13wItuZ9Ia17KecwD6w70B5CqyKu6KTb5f8aoo-U-fCxyQ4vneC5fAlY5SftLXcNAYxrThfsGTRzRytcsk8bB16dwuHx0UgiKAq-Qk8aMCQ6L4pqlv0tg0b5yA7fRRQnlCXCedNwkY_6kXA6I158t1CC4tscLO7tulYPhkXIKQr-x-PAq5iw2ETjVPvSC4-XgcKd4ZfLqKj9JlyTSPTeJfeBkBzc5Iuw',
  scene2:
    'https://lh3.googleusercontent.com/aida/ALJJyrDkpf_HP9xKeL6EvAP427vKvTNxi9rruv7_7clJQFSRYMHZLhKC4KClo76cCe7b5b3fLNYJAznJmCt_7kyNAxLkYB_JPx_ltUVDa7is_m1uqb2QV5Lsb4MbpuP_dt1GhWIswxbzqXyYuMm1iYZmEf8ffi9ZXMSDbNmsN-uoSAYl3ahJezYNZBJyeG7O0W4cTswZGjXCAEspyWxR77ZMtP3qlTNc5mN-7FT5oz7cQWmEiX2ZhJZLvclNpcsFVPXLGP6y_cMWw7giSnhbh5bYZg',
  scene3:
    'https://lh3.googleusercontent.com/aida/ALJJyrDaE3NgpPRraxRV1A25MMFehch8PXHed7oGPwUdkLIRtjEne4HMTqp3_l8nhNYWViErB_XY7LXf5AP86gRW3L_SrcKQ4ubNP-VoJbJhvbbdwDAYuAna-aYp1j02xmCL80kGL2TYiIDlqpwS_OftYLsEQASOPzp0xA6j8E0V_aA3RNmgbOQ_mOY3wvZ6_Hh39n_B2W2kPfWvjgZgmbsMt-RE2P23aRlDsR-Kab6LdzVfmkUYtBaBZ4YEfWdR-P07SBNqql7xfr1CfboZLj0',
  scene4:
    'https://lh3.googleusercontent.com/aida/ALJJyrAQ1U0YgfD3fOUYPX2ahz-gpTfGxQEokmYFhd0uypz46eQzOP2AMVJtDwZszXlCg01YJUjWftOEsvt_1FxjObj_1K_3jZmimBBGZJ6r-LO8Ci9-uP-1X0vXZBgDa5pDsAg5QVV1dpBbke7DYt-N-Ag1lAbUL1_BQgWyflGHnz_9b95d2EgV2qlySQTgcgH5OHH9R42kTwaYTokDTyIxjJUpo9DwpKmiludaZreZhuoa3XGESSAhJQVwfuMybi9mo4lW654sUTM',
};

const TypewriterText: React.FC<{ text: string; speed?: number; delay?: number }> = ({
  text,
  speed = 24,
  delay = 0,
}) => {
  const [displayed, setDisplayed] = useState('');
  const idxRef = useRef(0);

  useEffect(() => {
    setDisplayed('');
    idxRef.current = 0;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    const timeoutId = setTimeout(() => {
      intervalId = setInterval(() => {
        if (idxRef.current < text.length) {
          setDisplayed(text.slice(0, idxRef.current + 1));
          idxRef.current++;
        } else if (intervalId) {
          clearInterval(intervalId);
        }
      }, speed);
    }, delay);

    return () => {
      clearTimeout(timeoutId);
      if (intervalId) clearInterval(intervalId);
    };
  }, [text, speed, delay]);

  return <span>{displayed}</span>;
};

const ComicIntro: React.FC<ComicIntroProps> = ({ onComplete }) => {
  const [scene, setScene] = useState<1 | 2 | 3 | 4>(1);
  const [slideIdx, setSlideIdx] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const currentSlide = realIncidentSlides[slideIdx];

  const prevSlide = () =>
    setSlideIdx((i) => (i - 1 + realIncidentSlides.length) % realIncidentSlides.length);
  const nextSlide = () =>
    setSlideIdx((i) => (i + 1) % realIncidentSlides.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    if (diff > 40) prevSlide();
    else if (diff < -40) nextSlide();
    touchStartX.current = null;
  };

  // ─────────── SCENE 1: ARRIVAL & REALITY CHECK ───────────
  if (scene === 1) {
    return (
      <div className="relative min-h-screen w-full max-w-[390px] mx-auto overflow-hidden flex flex-col justify-between bg-ink-dark shadow-2xl">
        <img
          src={STITCH_SCENE_IMAGES.scene1}
          alt="Aarav and Diya arriving outside Pune railway station with black-and-yellow auto rickshaws"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to top, rgba(15,23,42,0.92) 0%, rgba(15,23,42,0.22) 45%, rgba(15,23,42,0.72) 100%)',
          }}
        />

        {/* Top Bar */}
        <header className="relative z-10 px-page-margin pt-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span
              role="status"
              className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-mono text-label-sm tabular-nums border border-ink-dark"
            >
              1 / 4
            </span>
            <span className="font-label text-label-sm text-light-surface-container-lowest">
              Pune Station
            </span>
          </div>

          <button
            type="button"
            onClick={onComplete}
            className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-ink-dark font-label text-label-sm border-2 border-ink-dark hover:bg-light-surface-container-high transition-colors duration-150 cursor-pointer"
          >
            Skip Intro
          </button>
        </header>

        {/* Swipeable Real Incident Card + Speech Bubbles */}
        <main className="relative z-10 px-page-margin flex-1 flex flex-col justify-between py-gutter-md gap-gutter-sm">
          <section
            aria-label="Real Incident News Hook"
            className="flex flex-col gap-gutter-sm"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <article className="w-full rounded-md bg-brand-sandstone text-ink-dark border-2 border-ink-dark p-gutter-md shadow-lg flex flex-col gap-gutter-xs">
              <header className="flex flex-wrap items-center justify-between gap-gutter-xs">
                <span
                  role="status"
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-tertiary text-light-on-tertiary font-label text-label-sm shrink-0"
                >
                  REALITY CHECK
                </span>
                <span className="font-label text-label-sm text-light-secondary">
                  {currentSlide.source}
                </span>
              </header>

              <h2 className="font-title text-title-md text-ink-dark text-balance">
                {currentSlide.headline}
              </h2>
              <p className="font-body text-body-md text-ink-dark text-pretty">
                {currentSlide.fact}
              </p>

              <footer className="flex items-center justify-between pt-gutter-xs border-t border-light-outline-variant">
                <div className="flex items-center gap-gutter-xs" aria-label="Slide indicators">
                  {realIncidentSlides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      aria-label={`Incident ${idx + 1}`}
                      className={
                        idx === slideIdx
                          ? 'w-2.5 h-2.5 rounded-full bg-ink-dark cursor-pointer'
                          : 'w-2 h-2 rounded-full bg-light-outline cursor-pointer'
                      }
                    />
                  ))}
                </div>
                <div className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    onClick={prevSlide}
                    aria-label="Previous incident"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-lowest text-ink-dark border border-ink-dark hover:bg-light-surface-container-high active:scale-95 transition-transform cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                      chevron_left
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={nextSlide}
                    aria-label="Next incident"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-lowest text-ink-dark border border-ink-dark hover:bg-light-surface-container-high active:scale-95 transition-transform cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                      chevron_right
                    </span>
                  </button>
                </div>
              </footer>
            </article>
          </section>

          <section aria-label="Dialogue" className="flex flex-col gap-gutter-sm mb-gutter-sm">
            <div className="animate-bubble-1 self-start max-w-[85%] rounded-md bg-light-surface-container-lowest text-ink-dark border-2 border-ink-dark px-gutter-md py-gutter-sm shadow-md">
              <span className="block font-label text-label-sm text-light-secondary">
                Aarav (Hindi)
              </span>
              <p className="font-body text-body-md text-ink-dark text-pretty">
                "<TypewriterText text="Bhaiya, station se Mandir tak kitna hoga?" speed={22} />"
              </p>
            </div>

            <div className="animate-bubble-2 self-end max-w-[82%] rounded-md bg-light-surface-container-low text-ink-dark border-2 border-ink-dark px-gutter-md py-gutter-sm shadow-md">
              <span className="block font-label text-label-sm text-light-tertiary">
                Diya (Nervous)
              </span>
              <p className="font-body text-body-md text-ink-dark text-pretty">
                "
                <TypewriterText
                  text="Bhai, everyone is staring... they don't understand us!"
                  speed={22}
                  delay={600}
                />
                "
              </p>
            </div>
          </section>
        </main>

        {/* Bottom Scene Navigation */}
        <footer className="relative z-10 px-page-margin pb-gutter-lg pt-gutter-sm flex items-center justify-between gap-gutter-md">
          <span className="font-label text-label-sm text-light-surface-container-highest">
            Scene 1 · Arrival
          </span>

          <button
            type="button"
            onClick={() => setScene(2)}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg border-2 border-ink-dark shadow-md hover:bg-light-primary-container active:scale-95 transition-transform cursor-pointer"
          >
            <span>Next Scene</span>
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </footer>
      </div>
    );
  }

  // ─────────── SCENE 2: LANGUAGE-BARRIER SCAM ───────────
  if (scene === 2) {
    return (
      <div className="relative min-h-screen w-full max-w-[390px] mx-auto overflow-hidden flex flex-col justify-between bg-ink-dark shadow-2xl">
        <img
          src={STITCH_SCENE_IMAGES.scene2}
          alt="Ramesh with arms crossed confronting Aarav at a terracotta-red Indian street auto stand"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to top, rgba(15,23,42,0.92) 0%, rgba(15,23,42,0.18) 46%, rgba(15,23,42,0.72) 100%)',
          }}
        />

        {/* Top Bar */}
        <header className="relative z-10 px-page-margin pt-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span
              role="status"
              className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-mono text-label-sm tabular-nums border border-ink-dark"
            >
              2 / 4
            </span>
            <span className="font-label text-label-sm text-light-surface-container-lowest">
              Auto Stand
            </span>
          </div>

          <button
            type="button"
            onClick={onComplete}
            className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-ink-dark font-label text-label-sm border-2 border-ink-dark hover:bg-light-surface-container-high transition-colors cursor-pointer"
          >
            Skip Intro
          </button>
        </header>

        {/* Speech Bubbles & Fare Gap Callout */}
        <main className="relative z-10 px-page-margin flex-1 flex flex-col justify-start pt-gutter-md gap-gutter-md">
          <div className="animate-bubble-1 self-end max-w-[88%] rounded-md bg-light-error-container text-light-on-error-container border-2 border-ink-dark p-gutter-md shadow-lg">
            <div className="flex items-center justify-between gap-gutter-sm mb-gutter-xs">
              <span className="font-label text-label-sm text-light-tertiary">
                Ramesh · Local Stand
              </span>
              <span className="font-mono text-mono-md text-light-tertiary tabular-nums">₹300</span>
            </div>
            <p className="font-body text-body-md text-ink-dark text-pretty">
              "
              <TypewriterText
                text="Hindi nahi samajhta! Bahar se aaye ho? ₹300 lagega, baithna hai toh baitho."
                speed={20}
              />
              "
            </p>
          </div>

          <div className="animate-bubble-2 self-start rounded-md bg-light-surface-container-lowest text-ink-dark border-2 border-ink-dark px-gutter-md py-gutter-sm shadow-md flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-light-tertiary text-headline-md" aria-hidden="true">
              warning
            </span>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-tertiary">Overcharge Alert</span>
              <span className="font-mono text-mono-md text-ink-dark tabular-nums">
                Actual local fare: ₹120 – ₹150
              </span>
            </div>
          </div>
        </main>

        {/* Bottom Caption + Navigation */}
        <footer className="relative z-10 px-page-margin pb-gutter-lg flex flex-col gap-gutter-md">
          <div className="rounded-md bg-light-tertiary text-light-on-tertiary border-2 border-ink-dark p-gutter-md shadow-md">
            <p className="font-title text-title-md text-light-on-tertiary text-pretty">
              When you don't speak the local language, you can't question the price — or spot the
              scam.
            </p>
          </div>

          <div className="flex items-center justify-between gap-gutter-sm">
            <button
              type="button"
              onClick={() => setScene(1)}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest text-ink-dark font-label text-label-lg border-2 border-ink-dark hover:bg-light-surface-container-high transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                arrow_back
              </span>
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={() => setScene(3)}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg border-2 border-ink-dark shadow-md hover:bg-light-primary-container active:scale-95 transition-transform cursor-pointer"
            >
              <span>See LocalLens Fix</span>
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // ─────────── SCENE 3: LOCALLENS VOICE BRIDGE ───────────
  if (scene === 3) {
    return (
      <div className="relative min-h-screen w-full max-w-[390px] mx-auto overflow-hidden flex flex-col justify-between bg-ink-dark shadow-2xl">
        <img
          src={STITCH_SCENE_IMAGES.scene3}
          alt="Aarav holding LocalLens phone while Shankar Dada and Aaji welcome him warmly"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to top, rgba(15,23,42,0.90) 0%, rgba(15,23,42,0.20) 45%, rgba(15,23,42,0.75) 100%)',
          }}
        />

        {/* Top Bar */}
        <header className="relative z-10 px-page-margin pt-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span
              role="status"
              className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-mono text-label-sm tabular-nums border border-ink-dark"
            >
              3 / 4
            </span>
            <span className="font-label text-label-sm text-light-surface-container-lowest">
              Voice Bridge
            </span>
          </div>

          <button
            type="button"
            onClick={onComplete}
            className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-ink-dark font-label text-label-sm border-2 border-ink-dark hover:bg-light-surface-container-high transition-colors cursor-pointer"
          >
            Skip Intro
          </button>
        </header>

        {/* LocalLens Intelligence Card + Speech Bubbles */}
        <main className="relative z-10 px-page-margin flex-1 flex flex-col justify-start pt-gutter-md gap-gutter-sm">
          <article className="w-full rounded-md bg-light-surface-container-lowest text-ink-dark border-2 border-ink-dark p-gutter-md shadow-lg flex flex-col gap-gutter-xs">
            <header className="flex items-center justify-between gap-gutter-sm">
              <span
                role="status"
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm border border-light-primary"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  verified
                </span>
                <span>METER VERIFIED</span>
              </span>
              <span className="font-mono text-mono-md text-light-primary tabular-nums">
                ₹120 – ₹150
              </span>
            </header>

            <div className="flex items-center gap-gutter-xs pt-gutter-xs">
              <span className="material-symbols-outlined text-light-primary text-headline-md" aria-hidden="true">
                translate
              </span>
              <p className="font-body text-body-md text-ink-dark">
                <strong>Voice Bridge:</strong> Hindi / Gujarati → Spoken in Local Marathi
              </p>
            </div>
          </article>

          <div className="animate-bubble-1 self-end max-w-[85%] rounded-md bg-light-surface-container-lowest text-ink-dark border-2 border-ink-dark px-gutter-md py-gutter-sm shadow-md">
            <span className="block font-label text-label-sm text-light-primary">
              Shankar Dada · Auto Driver
            </span>
            <p className="font-body text-body-md text-ink-dark text-pretty">
              "<TypewriterText text="Arre aao beta! Meter se ₹130 hi hoga, chalo!" speed={22} />"
            </p>
          </div>

          <div className="animate-bubble-2 self-start max-w-[78%] rounded-md bg-brand-sandstone text-ink-dark border-2 border-ink-dark px-gutter-md py-gutter-sm shadow-md">
            <span className="block font-label text-label-sm text-light-secondary">
              Diya · Relieved
            </span>
            <p className="font-body text-body-md text-ink-dark text-pretty">
              "<TypewriterText text="He understood us, Bhai! No scam!" speed={22} delay={550} />"
            </p>
          </div>
        </main>

        {/* Bottom Scene Navigation */}
        <footer className="relative z-10 px-page-margin pb-gutter-lg pt-gutter-sm flex items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => setScene(2)}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest text-ink-dark font-label text-label-lg border-2 border-ink-dark hover:bg-light-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={() => setScene(4)}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg border-2 border-ink-dark shadow-md hover:bg-light-primary-container active:scale-95 transition-transform cursor-pointer"
          >
            <span>Next Scene</span>
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </footer>
      </div>
    );
  }

  // ─────────── SCENE 4: WELCOME TO LOCALLENS ───────────
  return (
    <div className="relative min-h-screen w-full max-w-[390px] mx-auto overflow-hidden flex flex-col justify-between bg-ink-dark shadow-2xl">
      <img
        src={STITCH_SCENE_IMAGES.scene4}
        alt="Aarav, Diya, Shankar Dada, and Aaji smiling together on a sunny Indian street"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(15,23,42,0.92) 0%, rgba(15,23,42,0.12) 45%, rgba(15,23,42,0.72) 100%)',
        }}
      />

      {/* Top Bar */}
      <header className="relative z-10 px-page-margin pt-gutter-md flex items-center justify-between gap-gutter-sm">
        <span
          role="status"
          className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-mono text-label-sm tabular-nums border border-ink-dark"
        >
          4 / 4
        </span>

        <span className="px-gutter-sm py-gutter-xs rounded-full bg-brand-sandstone text-ink-dark font-label text-label-sm border border-ink-dark">
          Build for Bharat
        </span>
      </header>

      {/* Hero Title & Tagline */}
      <main className="relative z-10 px-page-margin pt-gutter-md flex-1 flex flex-col justify-start gap-gutter-sm">
        <div className="rounded-md bg-light-surface-container-lowest text-ink-dark border-2 border-ink-dark p-gutter-md shadow-lg flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-light-primary text-light-on-primary">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                record_voice_over
              </span>
            </span>
            <h1 className="font-display text-display-lg-mobile text-ink-dark tracking-tight">
              LOCALLENS
            </h1>
          </div>
          <p className="font-title text-title-md text-light-primary text-balance">
            Speak in your language. Hear in theirs. Know the fair local price.
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            Built for every Indian traveller, student, and family.
          </p>
        </div>
      </main>

      {/* Primary Launch CTA */}
      <footer className="relative z-10 px-page-margin pb-gutter-lg pt-gutter-md flex flex-col gap-gutter-sm">
        <button
          type="button"
          onClick={onComplete}
          className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-full bg-light-primary text-light-on-primary font-label text-label-lg border-2 border-ink-dark shadow-lg hover:bg-light-primary-container active:scale-95 transition-transform cursor-pointer"
        >
          <span>Start LocalLens Now</span>
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            arrow_forward
          </span>
        </button>

        <button
          type="button"
          onClick={() => setScene(1)}
          className="w-full inline-flex items-center justify-center gap-gutter-xs py-gutter-xs text-light-surface-container-lowest font-label text-label-sm hover:underline cursor-pointer"
        >
          <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
            replay
          </span>
          <span>Replay Comic Story</span>
        </button>
      </footer>
    </div>
  );
};

export default ComicIntro;
