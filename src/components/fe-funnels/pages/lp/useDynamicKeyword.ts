'use client';

/**
 * Keyword insertion for the Google PPC landers: reads ?kw, then ?utm_term,
 * from the funnel session params (useFe().params), sanitizes it and swaps it
 * into the headline. Falls back to the page default on anything odd.
 *
 * Params are captured client-side after mount, so SSR and the first client
 * render always show the default keyword (no hydration mismatch).
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';

export type DkiSource = 'kw' | 'utm_term' | 'default';

export interface DynamicKeyword {
  keyword: string;
  source: DkiSource;
  /** True when the keyword came from the URL (not the page default). */
  isDynamic: boolean;
}

const MAX_LEN = 40;

/**
 * Search terms that would put a non-compliant promise in the H1
 * (e.g. "guaranteed acceptance burial insurance"). These fall back to the
 * page default instead.
 */
const BLOCKED = /\b(guarantee[sd]?|guaranteed|approv\w*|pre ?approved|instant|free|government|govt|medicare|medicaid|program|benefits?|no health|no questions|day one|tax)\b/i;

function sanitize(input: string): string {
  // Letters and spaces only; anything that looks like markup bails to default.
  if (/[<>{}]/.test(input)) return '';
  const stripped = input.replace(/[^a-zA-Z ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (stripped.length <= MAX_LEN) return stripped;
  const clipped = stripped.slice(0, MAX_LEN);
  const lastSpace = clipped.lastIndexOf(' ');
  return lastSpace > MAX_LEN * 0.5 ? clipped.slice(0, lastSpace) : clipped.trim();
}

function titleCase(input: string): string {
  return input
    .toLowerCase()
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

export function useDynamicKeyword(defaultKeyword: string, adGroup: string): DynamicKeyword {
  const { params, track } = useFe();
  const kwRaw = params.kw;
  const utmRaw = params.utm_term;

  const value = useMemo<DynamicKeyword>(() => {
    const raw = kwRaw || utmRaw;
    const source: DkiSource = kwRaw ? 'kw' : utmRaw ? 'utm_term' : 'default';
    if (!raw) return { keyword: defaultKeyword, source: 'default', isDynamic: false };
    const cleaned = sanitize(raw);
    if (!cleaned || cleaned.length < 3 || BLOCKED.test(cleaned)) {
      return { keyword: defaultKeyword, source: 'default', isDynamic: false };
    }
    return { keyword: titleCase(cleaned), source, isDynamic: true };
  }, [defaultKeyword, kwRaw, utmRaw]);

  const lastKey = useRef<string | null>(null);
  useEffect(() => {
    if (!value.isDynamic) return;
    const k = `${adGroup}|${value.keyword}|${value.source}`;
    if (lastKey.current === k) return;
    lastKey.current = k;
    track('dki_applied', {
      ad_group: adGroup,
      keyword: value.keyword,
      source: value.source,
      default_keyword: defaultKeyword,
    });
  }, [adGroup, defaultKeyword, value, track]);

  return value;
}
