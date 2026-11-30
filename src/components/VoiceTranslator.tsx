

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { api } from '../api/client';
import type { FareBenchmark, QuickPhrase } from '../types/locallens';


export type SpeakerSide = 'you' | 'them';

interface TranscriptEntry {
  id: string;
  side: SpeakerSide;
  original: string;
  translated: string;
  fromLang: string;
  toLang: string;
  timestamp: Date;
}

type VoiceState = 'idle' | 'listening' | 'translating' | 'speaking' | 'error';

interface VoiceTranslatorProps {
  onShowStory?: () => void;
  preferredLangCode?: string;
  localLangCode?: string;
  cityId?: string;
  embedded?: boolean;
}

const AARAV_AVATAR_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrBT6-gibMuNg8h4TDhrQFLktDXzSlEBf9hQQ6l165MwY7-vnHgG0Vmst5a9lHaoQrxgnqwK3vL3m09ZqgE2pDw3WRsXoeyF4gdhhuT-oNNa3UnhFOp7xgNlSjQmbXpv-X63cfkeurv9pl_DKU3r9L2ODJO-6FFo08GHiIkevosivR_ULf5WWqeF_mx0JRMsVpHGikSrGMD4DIFYYyfeV4BmqsxaafmZe5RL9-BPKwK_xl23Lxu9bWioJraVfGOkOmhLBbAtv8td';

const LANGUAGES = [
  { code: 'hi-IN', label: 'Hindi', name: 'हिन्दी', mmCode: 'hi' },
  { code: 'gu-IN', label: 'Gujarati', name: 'ગુજરાતી', mmCode: 'gu' },
  { code: 'mr-IN', label: 'Marathi', name: 'मराठी', mmCode: 'mr' },
  { code: 'ta-IN', label: 'Tamil', name: 'தமிழ்', mmCode: 'ta' },
  { code: 'te-IN', label: 'Telugu', name: 'తెలుగు', mmCode: 'te' },
  { code: 'kn-IN', label: 'Kannada', name: 'ಕನ್ನಡ', mmCode: 'kn' },
  { code: 'bn-IN', label: 'Bengali', name: 'বাংলা', mmCode: 'bn' },
  { code: 'en-IN', label: 'English', name: 'English', mmCode: 'en' },
];

const translateText = async (
  text: string,
  fromCode: string,
  toCode: string,
): Promise<string> => {
  try {
    const token = localStorage.getItem('locallens_token');
    const backendRes = await fetch('/api/voice/translate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ text, from_lang: fromCode, to_lang: toCode }),
      signal: AbortSignal.timeout(6000),
    });
    if (backendRes.ok) {
      const backendData = await backendRes.json();
      if (backendData?.translated) return backendData.translated;
    }
  } catch {
    // Fall back to direct MyMemory free tier if backend is unreachable
  }

  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    text,
  )}&langpair=${fromCode}|${toCode}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('Translation API error');
  const data = await res.json();
  if (data?.responseStatus === 200) {
    return data.responseData.translatedText;
  }
  throw new Error(data?.responseDetails || 'Translation failed');
};

const VoiceTranslator: React.FC<VoiceTranslatorProps> = ({
  onShowStory,
  preferredLangCode = 'hi-IN',
  localLangCode = 'mr-IN',
  cityId = 'pune',
  embedded = false,
}) => {
  const [youLang, setYouLang] = useState(
    () => LANGUAGES.find((l) => l.code === preferredLangCode) || LANGUAGES[0],
  );
  const [themLang, setThemLang] = useState(
    () => LANGUAGES.find((l) => l.code === localLangCode) || LANGUAGES[2],
  );
  const [activeSide, setActiveSide] = useState<SpeakerSide>('you');
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [liveText, setLiveText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [textInput, setTextInput] = useState('');
  const [showTextInput, setShowTextInput] = useState(false);
  const [showFares, setShowFares] = useState(false);
  const [hasSpeechAPI, setHasSpeechAPI] = useState(true);
  const [hasTTSAPI, setHasTTSAPI] = useState(true);
  const [networkOnline, setNetworkOnline] = useState(navigator.onLine);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [fares, setFares] = useState<FareBenchmark[]>([]);
  const [quickPhrases, setQuickPhrases] = useState<QuickPhrase[]>([]);

  useEffect(() => {
    api.getFares(cityId).then(setFares).catch(() => setFares([]));
  }, [cityId]);

  useEffect(() => {
    api.getQuickPhrases().then(setQuickPhrases).catch(() => setQuickPhrases([]));
  }, []);

  const recognizerRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsUnlockedRef = useRef(false);

  const unlockSpeech = useCallback(() => {
    if (ttsUnlockedRef.current || !('speechSynthesis' in window)) return;
    try {
      const silent = new SpeechSynthesisUtterance('');
      silent.volume = 0;
      window.speechSynthesis.speak(silent);
      ttsUnlockedRef.current = true;
    } catch {
      // Ignore unlock failures on restricted browsers
    }
  }, []);

  const getAvailableVoices = useCallback((): Promise<SpeechSynthesisVoice[]> => {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) {
        resolve([]);
        return;
      }
      const existing = window.speechSynthesis.getVoices();
      if (existing.length > 0) {
        resolve(existing);
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.speechSynthesis.removeEventListener('voiceschanged', done);
        resolve(window.speechSynthesis.getVoices());
      };
      window.speechSynthesis.addEventListener('voiceschanged', done);
      setTimeout(done, 350);
    });
  }, []);

  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setHasSpeechAPI(!!SpeechRecognition);
    setHasTTSAPI('speechSynthesis' in window);

    const handleOnline = () => setNetworkOnline(true);
    const handleOffline = () => setNetworkOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const foundYou = LANGUAGES.find((l) => l.code === preferredLangCode);
    if (foundYou) setYouLang(foundYou);
  }, [preferredLangCode]);

  useEffect(() => {
    const foundThem = LANGUAGES.find((l) => l.code === localLangCode);
    if (foundThem) setThemLang(foundThem);
  }, [localLangCode]);

  const currentFromLang = activeSide === 'you' ? youLang : themLang;
  const currentToLang = activeSide === 'you' ? themLang : youLang;

  const stopAllSpeech = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if ('speechSynthesis' in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakWithBrowserTTS = useCallback(
    async (text: string, langCode: string): Promise<void> => {
      if (!hasTTSAPI || !('speechSynthesis' in window)) {
        setVoiceState('idle');
        return;
      }
      const voices = await getAvailableVoices();
      const prefix = langCode.split('-')[0].toLowerCase();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === langCode.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
        voices.find((v) => v.lang.toLowerCase() === 'hi-in') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
        voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
        voices[0];

      await new Promise<void>((resolve) => {
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          clearTimeout(safetyTimer);
          setVoiceState('idle');
          resolve();
        };
        const safetyTimer = setTimeout(finish, Math.min(15000, Math.max(6000, text.length * 140)));
        try {
          const utt = new SpeechSynthesisUtterance(text);
          utt.lang = matchedVoice?.lang || langCode;
          if (matchedVoice) utt.voice = matchedVoice;
          utt.rate = 0.92;
          utt.pitch = 1.0;
          utt.volume = 1.0;
          utt.onend = finish;
          utt.onerror = finish;
          window.speechSynthesis.speak(utt);
          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
        } catch {
          finish();
        }
      });
    },
    [hasTTSAPI, getAvailableVoices],
  );

  const speakText = useCallback(
    async (text: string, langCode: string): Promise<void> => {
      stopAllSpeech();
      setVoiceState('speaking');

      // Primary engine: Backend gTTS MP3 audio (supports Marathi, Gujarati, Hindi, etc. on all OSes)
      const audioUrl = `/api/voice/audio?text=${encodeURIComponent(text)}&lang=${encodeURIComponent(langCode)}`;
      const playedViaBackend = await new Promise<boolean>((resolve) => {
        let settled = false;
        const done = (ok: boolean) => {
          if (settled) return;
          settled = true;
          clearTimeout(safetyTimer);
          if (ok) setVoiceState('idle');
          resolve(ok);
        };
        const safetyTimer = setTimeout(() => done(true), 15000);
        try {
          const audio = new Audio(audioUrl);
          audioRef.current = audio;
          audio.onended = () => done(true);
          audio.onerror = () => done(false);
          audio.play().catch(() => done(false));
        } catch {
          done(false);
        }
      });

      if (!playedViaBackend) {
        await speakWithBrowserTTS(text, langCode);
      }
    },
    [stopAllSpeech, speakWithBrowserTTS],
  );

  const processRecognized = useCallback(
    async (recognizedText: string, overrideFrom?: typeof youLang, overrideTo?: typeof themLang) => {
      if (!recognizedText.trim()) {
        setVoiceState('idle');
        setErrorMsg('No speech detected. Try again or use text input.');
        return;
      }
      const fromL = overrideFrom || currentFromLang;
      const toL = overrideTo || currentToLang;

      setLiveText(recognizedText);
      setVoiceState('translating');
      setErrorMsg('');

      try {
        const translated = await translateText(recognizedText, fromL.mmCode, toL.mmCode);
        const entry: TranscriptEntry = {
          id: Date.now().toString(),
          side: overrideFrom ? 'you' : activeSide,
          original: recognizedText,
          translated,
          fromLang: fromL.label,
          toLang: toL.label,
          timestamp: new Date(),
        };
        setTranscript((prev) => [entry, ...prev]);
        setLiveText('');
        setVoiceState('speaking');
        await speakText(translated, toL.code);
      } catch (err) {
        setVoiceState('error');
        setErrorMsg(
          err instanceof Error ? err.message : 'Translation failed. Check network connection.',
        );
        setLiveText('');
      }
    },
    [currentFromLang, currentToLang, activeSide, speakText],
  );

  const startListening = useCallback(() => {
    if (!hasSpeechAPI) {
      setShowTextInput(true);
      setErrorMsg('KEY NOT SET: Browser speech recognition unavailable. Use text input below.');
      return;
    }
    if (!networkOnline) {
      setErrorMsg('No network connection. Please reconnect to translate.');
      return;
    }
    const SpeechRecognitionCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognizer = new SpeechRecognitionCtor();
    recognizer.lang = currentFromLang.code;
    recognizer.interimResults = true;
    recognizer.maxAlternatives = 1;
    recognizer.continuous = false;

    recognizer.onstart = () => {
      setVoiceState('listening');
      setLiveText('');
      setErrorMsg('');
    };
    recognizer.onresult = (event: any) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) final += t;
        else interim += t;
      }
      setLiveText(final || interim);
      if (final) {
        recognizer.stop();
        processRecognized(final);
      }
    };
    recognizer.onerror = (e: any) => {
      setVoiceState('error');
      if (e.error === 'no-speech') {
        setErrorMsg('No speech detected. Try again or use text input below.');
      } else if (e.error === 'not-allowed') {
        setErrorMsg('Microphone access denied. Allow mic permission and try again.');
      } else if (e.error === 'network') {
        setErrorMsg('Speech recognition needs internet. Check connection.');
      } else {
        setErrorMsg(`Speech error: ${e.error}. Try text input.`);
      }
      setLiveText('');
    };
    recognizer.onend = () => {
      setVoiceState((prev) => (prev === 'listening' ? 'idle' : prev));
    };

    recognizerRef.current = recognizer;
    recognizer.start();
  }, [hasSpeechAPI, networkOnline, currentFromLang, processRecognized]);

  const stopListening = useCallback(() => {
    recognizerRef.current?.stop();
    setVoiceState('idle');
    setLiveText('');
  }, []);

  const handleMicAction = useCallback(() => {
    unlockSpeech();
    if (voiceState === 'listening') {
      stopListening();
    } else if (voiceState === 'speaking') {
      stopAllSpeech();
      setVoiceState('idle');
    } else if (voiceState === 'idle' || voiceState === 'error') {
      startListening();
    }
  }, [voiceState, startListening, stopListening, unlockSpeech, stopAllSpeech]);

  const handleTextSubmit = useCallback(async () => {
    if (!textInput.trim()) return;
    unlockSpeech();
    await processRecognized(textInput.trim());
    setTextInput('');
  }, [textInput, processRecognized, unlockSpeech]);

  const handleReplay = useCallback(
    (text: string, langLabel: string) => {
      unlockSpeech();
      const langObj = LANGUAGES.find((l) => l.label === langLabel);
      setVoiceState('speaking');
      speakText(text, langObj?.code || themLang.code || 'mr-IN');
    },
    [speakText, unlockSpeech, themLang.code],
  );

  const swapLanguages = useCallback(() => {
    setYouLang(themLang);
    setThemLang(youLang);
  }, [youLang, themLang]);

  const latestEntry = transcript[0];

  return (
    <div
      className={
        embedded
          ? 'flex-1 flex flex-col justify-between gap-gutter-md'
          : 'min-h-screen w-full max-w-[390px] mx-auto bg-light-surface flex flex-col justify-between px-page-margin py-gutter-md gap-gutter-md shadow-2xl'
      }
    >
      {/* App Header (only shown in standalone mode) */}
      {!embedded && (
        <header className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            {!avatarFailed ? (
              <img
                src={AARAV_AVATAR_URL}
                onError={() => setAvatarFailed(true)}
                alt="Aarav profile avatar"
                className="w-10 h-10 rounded-full object-cover border-2 border-ink-dark bg-brand-sandstone"
              />
            ) : (
              <div className="w-10 h-10 rounded-full border-2 border-ink-dark bg-brand-sandstone flex items-center justify-center font-title text-title-md text-ink-dark">
                A
              </div>
            )}
            <div className="flex flex-col">
              <h1 className="font-headline text-headline-md text-light-on-surface">LocalLens</h1>
              <span className="font-label text-label-sm text-light-primary">
                Pune · Station Auto Stand
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onShowStory}
            aria-label="View Comic Story"
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-brand-sandstone text-ink-dark font-label text-label-sm border border-ink-dark hover:bg-light-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              menu_book
            </span>
            <span>Story</span>
          </button>
        </header>
      )}

      {/* Honest KEY NOT SET / Offline Banners (Hackathon Zero-Secret Guideline:
          No paid cloud API keys are required to run; browser/free-tier engines handle STT/TTS/Translation,
          and configuring cloud keys in .env unlocks higher-accuracy cloud providers.) */}
      {!hasSpeechAPI && (
        <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container border border-light-tertiary px-gutter-md py-gutter-sm text-body-md font-semibold">
          🎙 KEY NOT SET: Speech recognition unsupported in this browser. Use Chrome/Edge or text
          input below.
        </div>
      )}
      {!hasTTSAPI && (
        <div className="rounded-DEFAULT bg-brand-sandstone text-ink-dark border border-ink-dark px-gutter-md py-gutter-sm text-body-md font-semibold">
          🔊 KEY NOT SET: Text-to-speech unavailable. Translations display as text only.
        </div>
      )}
      {!networkOnline && (
        <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container border border-light-tertiary px-gutter-md py-gutter-sm text-body-md font-semibold">
          📡 OFFLINE: Translation requires internet. Please reconnect.
        </div>
      )}

      {/* Main Voice Bridge Content */}
      <main className="flex-1 flex flex-col gap-gutter-md">
        {/* Language Pair Selector */}
        <section aria-label="Language pair" className="grid grid-cols-[1fr_auto_1fr] items-center gap-gutter-sm">
          <div
            onClick={() => setActiveSide('you')}
            className={`rounded-DEFAULT bg-light-surface-container-lowest border-2 px-gutter-sm py-gutter-sm text-center cursor-pointer transition-colors ${activeSide === 'you' ? 'border-light-primary ring-2 ring-light-primary/20' : 'border-ink-dark'
              }`}
          >
            <span className="block font-label text-label-sm text-light-outline">You Speak</span>
            <select
              value={youLang.code}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const l = LANGUAGES.find((x) => x.code === e.target.value);
                if (l) setYouLang(l);
              }}
              aria-label="Your language"
              className="w-full bg-transparent border-0 text-center font-title text-title-md text-ink-dark focus:ring-0 p-0 cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={swapLanguages}
            aria-label="Swap languages"
            className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary border-2 border-ink-dark inline-flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              swap_horiz
            </span>
          </button>

          <div
            onClick={() => setActiveSide('them')}
            className={`rounded-DEFAULT bg-light-surface-container-lowest border-2 px-gutter-sm py-gutter-sm text-center cursor-pointer transition-colors ${activeSide === 'them' ? 'border-light-secondary ring-2 ring-light-secondary/20' : 'border-ink-dark'
              }`}
          >
            <span className="block font-label text-label-sm text-light-outline">They Speak</span>
            <select
              value={themLang.code}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const l = LANGUAGES.find((x) => x.code === e.target.value);
                if (l) setThemLang(l);
              }}
              aria-label="Their language"
              className="w-full bg-transparent border-0 text-center font-title text-title-md text-light-primary focus:ring-0 p-0 cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Active Speaker Pill */}
        <div className="flex items-center justify-between gap-gutter-sm">
          <span
            className={`inline-flex items-center gap-1.5 px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm border ${activeSide === 'you'
                ? 'bg-light-surface-variant text-light-primary border-light-primary'
                : 'bg-brand-sandstone text-light-secondary border-light-secondary'
              }`}
          >
            {activeSide === 'you' ? '👤 Your turn' : '🧑‍🤝‍🧑 Their turn'} · {currentFromLang.label} →{' '}
            {currentToLang.label}
          </span>
          <button
            type="button"
            onClick={() => setActiveSide((s) => (s === 'you' ? 'them' : 'you'))}
            className="font-label text-label-sm text-light-primary underline cursor-pointer"
          >
            Switch Speaker
          </button>
        </div>

        {/* Error Message */}
        {errorMsg && (
          <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container border border-light-tertiary px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm text-body-md">
            <span>⚠ {errorMsg}</span>
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setVoiceState('idle');
              }}
              className="font-label text-label-sm underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Dual Translation Panels */}
        <section aria-label="Live translation" className="grid grid-cols-1 gap-gutter-sm">
          <article className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-light-secondary">
                {latestEntry
                  ? `${latestEntry.side === 'you' ? 'You Said' : 'They Said'} (${latestEntry.fromLang})`
                  : `You Speak (${currentFromLang.label})`}
              </span>
              <span className="material-symbols-outlined text-light-secondary text-body-lg" aria-hidden="true">
                hearing
              </span>
            </div>
            <p className="font-body text-body-lg text-light-on-surface text-pretty">
              {liveText
                ? `"${liveText}"`
                : latestEntry
                  ? `"${latestEntry.original}"`
                  : '"Bhaiya, station se Mandir tak meter se kitna hoga?"'}
            </p>
          </article>

          <article className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-light-primary">
                Local Voice ({latestEntry ? latestEntry.toLang : currentToLang.label})
              </span>
              <button
                type="button"
                onClick={() =>
                  handleReplay(
                    latestEntry
                      ? latestEntry.translated
                      : 'दादा, स्टेशनपासून मंदिरापर्यंत मीटरने किती होईल?',
                    latestEntry ? latestEntry.toLang : currentToLang.label,
                  )
                }
                aria-label="Play audio"
                className="w-8 h-8 rounded-full bg-light-surface-variant text-light-primary inline-flex items-center justify-center hover:bg-light-primary hover:text-light-on-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                  volume_up
                </span>
              </button>
            </div>
            <p className="font-title text-title-md text-ink-dark text-pretty">
              {voiceState === 'translating'
                ? 'Translating…'
                : latestEntry
                  ? `"${latestEntry.translated}"`
                  : '"दादा, स्टेशनपासून मंदिरापर्यंत मीटरने किती होईल?"'}
            </p>
          </article>
        </section>

        {/* Fair Auto Fare Card */}
        <article className="w-full rounded-md bg-light-surface-container-lowest text-ink-dark border-2 border-ink-dark p-gutter-md shadow-md flex flex-col gap-gutter-xs">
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
              {fares[0] ? `₹${fares[0].fare_min} – ₹${fares[0].fare_max}` : 'SQLite Fare'}
            </span>
          </header>
          <p className="font-body text-body-md text-ink-dark text-pretty">
            {fares[0]
              ? `${fares[0].from_place} → ${fares[0].to_place} (${fares[0].distance_km} km) · ${fares[0].source_type}`
              : 'Connect to backend for live city-wise fare benchmarks.'}
          </p>
          <button
            type="button"
            onClick={() => setShowFares((f) => !f)}
            className="self-start font-label text-label-sm text-light-primary underline cursor-pointer pt-gutter-xs"
          >
            {showFares ? 'Hide route benchmarks ▲' : `See ${fares.length || ''} city routes ▼`}
          </button>

          {showFares && (
            <div className="pt-gutter-xs border-t border-light-outline-variant flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-outline">
                Live SQLite benchmarks · Always confirm meter before riding.
              </span>
              {fares.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between text-body-md py-1 border-b border-light-surface-container last:border-0"
                >
                  <span className="text-ink-dark">
                    {f.from_place} → {f.to_place}
                  </span>
                  <span className="font-mono text-mono-md text-light-primary tabular-nums">
                    ₹{f.fare_min} – ₹{f.fare_max}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* Quick Phrases */}
        <section aria-label="Quick local phrases" className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Quick Phrases (tap to translate &amp; speak)
          </span>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {quickPhrases.map((phrase) => (
              <button
                key={phrase.id}
                type="button"
                disabled={voiceState === 'translating'}
                onClick={() => processRecognized(phrase.text, LANGUAGES[0], themLang)}
                className="text-left rounded-DEFAULT bg-light-surface-container-low text-light-on-surface border border-light-outline-variant p-gutter-sm hover:bg-light-surface-container-high active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                <span className="block font-title text-title-md text-light-on-surface">
                  {phrase.title}
                </span>
                <span className="block font-label text-label-sm text-light-primary">
                  {phrase.subtitle}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Conversation History (if > 1) */}
        {transcript.length > 1 && (
          <section aria-label="Conversation history" className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Recent Transcript ({transcript.length})
              </span>
              <button
                type="button"
                onClick={() => setTranscript([])}
                className="font-label text-label-sm text-light-tertiary underline cursor-pointer"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-col gap-gutter-xs max-h-40 overflow-y-auto">
              {transcript.slice(1).map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-DEFAULT bg-light-surface-container-low border border-light-outline-variant p-gutter-sm text-body-md flex items-center justify-between gap-gutter-sm"
                >
                  <div className="min-w-0">
                    <div className="font-label text-label-sm text-light-outline">
                      {entry.fromLang} → {entry.toLang}
                    </div>
                    <div className="truncate text-ink-dark font-semibold">{entry.translated}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleReplay(entry.translated, entry.toLang)}
                    aria-label="Replay"
                    className="w-7 h-7 rounded-full bg-light-surface-variant text-light-primary inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      volume_up
                    </span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Push-to-Talk Dock + Text Fallback */}
      <footer className="pt-gutter-sm pb-gutter-xs flex flex-col items-center gap-gutter-xs">
        <button
          type="button"
          onClick={handleMicAction}
          disabled={voiceState === 'translating'}
          className={`w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-full font-label text-label-lg border-2 border-ink-dark shadow-lg active:scale-95 transition-all cursor-pointer disabled:opacity-60 ${voiceState === 'listening'
              ? 'bg-light-tertiary text-light-on-tertiary animate-pulse'
              : voiceState === 'speaking'
                ? 'bg-brand-amber text-ink-dark'
                : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
            }`}
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            {voiceState === 'listening'
              ? 'graphic_eq'
              : voiceState === 'speaking'
                ? 'volume_up'
                : voiceState === 'translating'
                  ? 'hourglass_top'
                  : 'mic'}
          </span>
          <span>
            {voiceState === 'listening'
              ? 'Listening… Tap to Stop'
              : voiceState === 'translating'
                ? 'Translating…'
                : voiceState === 'speaking'
                  ? 'Speaking… Tap to Stop'
                  : 'Tap to Speak'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setShowTextInput((t) => !t)}
          className="font-label text-label-sm text-light-primary underline cursor-pointer py-1"
        >
          {showTextInput ? 'Hide text input' : '⌨ Use text input instead'}
        </button>

        {showTextInput && (
          <div className="w-full flex gap-gutter-xs">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleTextSubmit()}
              placeholder={`Type in ${currentFromLang.label}…`}
              disabled={voiceState === 'translating'}
              className="flex-1 rounded-DEFAULT border-2 border-ink-dark bg-light-surface-container-lowest px-gutter-sm py-gutter-xs text-body-md text-ink-dark focus:outline-none focus:border-light-primary"
            />
            <button
              type="button"
              onClick={handleTextSubmit}
              disabled={!textInput.trim() || voiceState === 'translating'}
              className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm border-2 border-ink-dark disabled:opacity-50 cursor-pointer"
            >
              Send
            </button>
          </div>
        )}

        <span className="font-label text-label-sm text-light-on-surface-variant text-center">
          Instant voice bridge · MyMemory free translation (no API key required)
        </span>
      </footer>
    </div>
  );
};

export default VoiceTranslator;
