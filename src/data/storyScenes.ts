// storyScenes.ts
// Real Incident news slides for Scene 1 of ComicIntro.tsx.
// Grounded in real Indian auto-rickshaw language-barrier news.

export interface RealIncidentSlide {
  id: number;
  tag: string;
  headline: string;
  source: string;
  fact: string;
}

export const realIncidentSlides: RealIncidentSlide[] = [
  {
    id: 1,
    tag: '📰 REAL INCIDENT · 1/3',
    headline: 'Language-Based Auto Fare Gap',
    source: 'The Times of India · Dec 2, 2024',
    fact: 'An auto driver quoted ₹300 to a Hindi-speaking passenger and ₹200 to a Kannada-speaking passenger for the exact same ride.',
  },
  {
    id: 2,
    tag: '📰 REAL INCIDENT · 2/3',
    headline: 'Overcharging & Intimidation Over Language',
    source: 'The Indian Express · June 13, 2025',
    fact: 'A newcomer was threatened and demanded ₹390 instead of the ₹296 fare during a local-language dispute.',
  },
  {
    id: 3,
    tag: '🔍 REALITY CHECK · 3/3',
    headline: 'Why LocalLens Exists',
    source: 'Build for Bharat · Everyday Access for All',
    fact: 'Speak in your language, hear in theirs, and see the fair local fare range before you step into the ride.',
  },
];
