'use client';

/**
 * WO-1880 — port of FET src/pages/Calculating.tsx. A short interstitial after
 * the quiz, then on to quote/thank-you. FET's hard-coded ZIP→city table is
 * replaced by the real ZIP→state lookup (no invented city names).
 */

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import BrandMark from '../BrandMark';
import FeFooter from '../FeFooter';
import { useFe } from '../FeFunnelProvider';
import { FE_ANSWERS_KEY } from '../LeadCapture';
import { stateFromZip } from '@/lib/zip-to-state';

interface StoredAnswers {
  firstName?: string;
  zipCode?: string;
}

export default function Calculating() {
  const { t, go, track } = useFe();
  const [answers, setAnswers] = useState<StoredAnswers>({});

  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem(FE_ANSWERS_KEY);
      if (stored) setAnswers(JSON.parse(stored));
    } catch {
      /* noop */
    }
    track('page_view', { page: 'calculating' });
    const timer = window.setTimeout(() => go('quote/thank-you'), 3000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const name = answers.firstName?.trim();
  const state = stateFromZip(answers.zipCode)?.stateName ?? null;

  return (
    <div className="min-h-screen bg-fe-background flex flex-col">
      <header className="border-b border-fe-border bg-fe-card px-4 py-3">
        <div className="max-w-xl mx-auto flex items-center">
          <BrandMark />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="text-center space-y-6 animate-fe-fade-in" role="status" aria-live="polite">
          <Loader2 className="h-16 w-16 text-fe-primary mx-auto motion-safe:animate-spin" aria-hidden />
          <h1 className="text-2xl md:text-3xl font-bold text-fe-foreground">
            {t('Reviewing your answers', 'Revisando sus respuestas')}
            {name && (
              <>
                {', '}
                <span className="text-fe-primary">{name}</span>
              </>
            )}
            {state && (
              <>
                <br />
                {t('for options available in ', 'para opciones disponibles en ')}
                <span className="text-fe-primary">{state}</span>
              </>
            )}
          </h1>
          <p className="text-fe-muted-foreground text-lg">
            {t('This only takes a moment…', 'Esto solo toma un momento…')}
          </p>
        </div>
      </main>

      <FeFooter />
    </div>
  );
}
