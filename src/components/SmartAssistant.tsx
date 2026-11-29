

import React, { useState } from 'react';
import { api } from '../api/client';
import type { AppView, AssistantResponse, CityInfo } from '../types/locallens';


interface SmartAssistantProps {
  city: CityInfo;
  onNavigate: (view: AppView) => void;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  response?: AssistantResponse;
}

const SUGGESTED_QUESTIONS = [
  'Nearest clean medical store?',
  'Fair price for 1kg Alphonso mango?',
  'Station se Kothrud auto ka kitna lagega?',
];

const SmartAssistant: React.FC<SmartAssistantProps> = ({ city, onNavigate }) => {
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: 'init-u',
      role: 'user',
      text: 'Mujhe station se university jaana hai. Kitna lagega?',
    },
    {
      id: 'init-a',
      role: 'assistant',
      text: '',
      response: {
        answer_title: 'Auto: ₹80–₹110 (15 min) · Metro: ₹30 (18 min).',
        detail:
          'Tip: Ask the driver for meter rate near Gate 1. Based on Pune RTO meter tariff & local observations.',
        badge: 'City-Wise Benchmark',
        actions: ['map', 'voice'],
      },
    },
  ]);
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);

  const sendQuestion = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const userTurn: ChatTurn = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setTurns((prev) => [...prev, userTurn]);
    setInput('');
    setLoading(true);

    try {
      const res = await api.askAssistant(trimmed, city.id);
      const botTurn: ChatTurn = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.answer_title,
        response: res,
      };
      setTurns((prev) => [...prev, botTurn]);
    } finally {
      setLoading(false);
    }
  };

  const handleVoiceAsk = () => {
    const SpeechRecognitionCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setInput('Nearest clean medical store?');
      return;
    }
    const rec = new SpeechRecognitionCtor();
    rec.lang = 'hi-IN';
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onresult = (e: any) => {
      const transcript = e.results?.[0]?.[0]?.transcript || '';
      setListening(false);
      if (transcript) sendQuestion(transcript);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <div className="flex-1 flex flex-col gap-gutter-md">
      {/* Sub-header */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Smart Local Assistant
          </h1>
          <span className="font-label text-label-sm text-light-secondary">
            Ask anything in {city.name} · Hindi, Gujarati, Marathi
          </span>
        </div>
      </div>

      {/* Chat Q&A Feed */}
      <main className="flex-1 flex flex-col gap-gutter-md">
        {turns.map((turn) =>
          turn.role === 'user' ? (
            <div
              key={turn.id}
              className="self-end max-w-[85%] rounded-md bg-brand-sandstone text-ink-dark border-2 border-ink-dark p-gutter-md shadow-sm flex flex-col gap-gutter-xs"
            >
              <span className="font-label text-label-sm text-ink-dark">Aarav (Voice Q&amp;A)</span>
              <p className="font-body text-body-lg text-ink-dark">"{turn.text}"</p>
            </div>
          ) : (
            <div
              key={turn.id}
              className="self-start max-w-[90%] rounded-md bg-light-surface-container-lowest text-ink-dark border-2 border-ink-dark p-gutter-md shadow-md flex flex-col gap-gutter-sm"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm text-light-primary">
                  LocalLens Assistant
                </span>
                <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm">
                  {turn.response?.badge || 'City-Wise Benchmark'}
                </span>
              </div>
              <p className="font-title text-title-md text-ink-dark">
                {turn.response?.answer_title}
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {turn.response?.detail}
              </p>
              <div className="flex flex-wrap gap-gutter-xs pt-gutter-xs">
                <button
                  type="button"
                  onClick={() => onNavigate('map')}
                  className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-low text-light-primary font-label text-label-sm border border-light-primary cursor-pointer"
                >
                  View Route Map
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('voice')}
                  className="px-gutter-sm py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                >
                  Speak in {city.local_language}
                </button>
              </div>
            </div>
          ),
        )}

        {loading && (
          <div className="self-start rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm text-body-md text-light-on-surface-variant">
            Checking {city.name} local benchmarks…
          </div>
        )}

        {/* Quick Suggested Prompts */}
        <section aria-label="Travel suggestions" className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Suggested Local Questions
          </span>
          <div className="flex flex-wrap gap-gutter-xs">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendQuestion(q)}
                className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low text-ink-dark font-label text-label-sm border border-light-outline-variant hover:bg-light-surface-container-high cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </section>
      </main>

      {/* Voice & Text Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="flex items-center gap-gutter-sm pt-gutter-sm"
      >
        <button
          type="button"
          onClick={handleVoiceAsk}
          aria-label="Voice input"
          className={`w-11 h-11 rounded-full border-2 border-ink-dark inline-flex items-center justify-center shrink-0 cursor-pointer ${listening
              ? 'bg-light-tertiary text-light-on-tertiary animate-pulse'
              : 'bg-light-primary text-light-on-primary'
            }`}
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            {listening ? 'graphic_eq' : 'mic'}
          </span>
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label="Ask LocalLens Assistant"
          placeholder="Ask about fares, metro, or local prices..."
          className="flex-1 rounded-full bg-light-surface-container-lowest border-2 border-ink-dark px-gutter-md py-gutter-sm font-body text-body-md text-ink-dark"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="px-gutter-md py-gutter-sm rounded-full bg-brand-amber text-ink-dark font-label text-label-lg border-2 border-ink-dark cursor-pointer disabled:opacity-50"
        >
          Ask
        </button>
      </form>
    </div>
  );
};

export default SmartAssistant;
