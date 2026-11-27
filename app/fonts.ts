import { Bebas_Neue, Inter } from 'next/font/google';

// Self-hosted at build time by next/font (no render-blocking request to Google Fonts).
// Exposed as CSS variables: var(--font-display) and var(--font-body).

// Brand face: the wordmark and the marketing pages only
export const displayFont = Bebas_Neue({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-display',
});

// Text face for the whole app. Variable font: one file covers every weight (400–600 in the app)
export const bodyFont = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-body',
});
