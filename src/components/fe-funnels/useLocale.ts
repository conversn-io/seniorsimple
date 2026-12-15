'use client';

/**
 * Compat shim so ported FET components keep their `useLocale()` / `pick()`
 * calls. `localePath()` maps an old FET path to its /fe/* equivalent in the
 * current locale, with the session's params carried along.
 */

import { useCallback } from 'react';
import type { FeLocale } from '@/lib/fe-funnels/config';
import { useFe } from './FeFunnelProvider';

export type Locale = FeLocale;

/** Old FET path → /fe slug. Legal pages map to SeniorSimple's own. */
const FET_TO_FE: Record<string, string> = {
  '/': '',
  '/final-expense-quote': 'quote',
  '/final-expense-quote/calculating': 'quote/calculating',
  '/final-expense-quote/thank-you': 'quote/thank-you',
  '/lead': 'lead',
  '/burial': 'burial',
  '/burial-chat': 'burial-chat',
  '/burial-chat-es': 'burial-chat',
  '/chat': 'chat',
  '/calculator': 'calculator',
  '/coverage': 'coverage',
  '/advertorial': 'advertorial',
  '/gastos-finales': 'advertorial',
  '/burial-insurance': 'burial-insurance',
  '/funeral-insurance': 'funeral-insurance',
  '/final-expense-insurance': 'final-expense-insurance',
};

const SITE_PAGES: Record<string, string> = {
  '/privacy': '/privacy-policy',
  '/terms': '/terms-of-service',
  '/disclaimer': '/disclaimers',
  '/contact': '/contact',
  '/about': '/about',
};

export function pick<T>(locale: Locale, en: T, es: T): T {
  return locale === 'es' ? es : en;
}

export function useLocale() {
  const { locale, href } = useFe();
  const localePath = useCallback(
    (path: string): string => {
      if (/^(https?:|tel:|mailto:|#)/.test(path)) return path;
      const [p, hash] = path.split('#');
      const clean = p.replace(/^\/es(?=\/|$)/, '') || '/';
      if (SITE_PAGES[clean]) return SITE_PAGES[clean];
      const slug = FET_TO_FE[clean] ?? clean.replace(/^\//, '');
      return href(slug) + (hash ? `#${hash}` : '');
    },
    [href],
  );
  return { locale, localePath };
}
