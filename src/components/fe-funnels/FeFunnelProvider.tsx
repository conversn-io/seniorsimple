'use client';

/**
 * WO-1880 — per-page runtime for the /fe/* funnels.
 *
 * Every ported page reads its mode, locale, params, phone number and tracking
 * from `useFe()` instead of from globals, so the same component works in call
 * and lead mode, in English and Spanish, with no hard-coded numbers.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FE_FALLBACK_NUMBER,
  FE_RETREAVER,
  askChecking as askCheckingFlag,
  fePath,
  otpEnabled as otpEnabledFlag,
  type FeLocale,
  type FeMode,
} from '@/lib/fe-funnels/config';
import {
  captureFeParams,
  feTrack,
  isTestVisit,
  resolveFeVariant,
  resolveMode,
  withFeParams,
  type FeTrackContext,
  type FeTrackOptions,
} from '@/lib/fe-funnels/client';
import type { FeAssignment, FeVariant } from '@/lib/fe-funnels/schema';
import { resolveTrackingNumber, type ResolvedNumber } from '@/lib/fe-gateway/retreaver';

export interface FeDial {
  e164: string;
  display: string;
  tel: string;
  /** True once Retreaver DNI answered; false on the fallback line. */
  tracked: boolean;
}

interface FeContextValue {
  slug: string;
  funnelType: string;
  locale: FeLocale;
  mode: FeMode;
  isLead: boolean;
  isTest: boolean;
  params: Record<string, string>;
  /** WO-1890 split variant for this session (null outside the split). */
  variant: FeVariant | null;
  assignment: FeAssignment | null;
  /** WO-1890 flags, URL overrides applied. False until params are read. */
  otpOn: boolean;
  askChecking: boolean;
  /** True once the browser has read the URL params and flags. */
  ready: boolean;
  dial: FeDial;
  /** EN/ES text picker. */
  t: <T>(en: T, es: T) => T;
  /** Href to another /fe route in this locale, carrying the session's params. */
  href: (slug: string) => string;
  /** Client-side navigation to another /fe route (params carried). */
  go: (slug: string) => void;
  track: (event: string, properties?: Record<string, unknown>, opts?: FeTrackOptions) => string;
  /** Call-CTA tap: ledger row + Meta Contact (browser + CAPI, one event id). */
  onCallClick: (placement: string) => void;
}

const FeContext = createContext<FeContextValue | null>(null);

export function useFe(): FeContextValue {
  const ctx = useContext(FeContext);
  if (!ctx) throw new Error('useFe() must be used inside <FeFunnelProvider>');
  return ctx;
}

function toDial(n: ResolvedNumber): FeDial {
  return { e164: n.e164, display: n.display, tel: `tel:${n.e164}`, tracked: n.tracked };
}

const FALLBACK_DIAL: FeDial = toDial({ ...FE_FALLBACK_NUMBER, tracked: false });

interface Props {
  slug: string;
  funnelType: string;
  locale: FeLocale;
  defaultMode: FeMode;
  children: React.ReactNode;
}

export default function FeFunnelProvider({ slug, funnelType, locale, defaultMode, children }: Props) {
  const router = useRouter();
  // Params are only known in the browser; start empty so SSR markup is stable.
  const [params, setParams] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);
  const [dial, setDial] = useState<FeDial>(FALLBACK_DIAL);
  const [variantInfo, setVariantInfo] = useState<{ variant: FeVariant | null; assignment: FeAssignment | null }>({
    variant: null,
    assignment: null,
  });

  useEffect(() => {
    const p = captureFeParams();
    setParams(p);
    setVariantInfo(resolveFeVariant(slug, p));
    setReady(true);
  }, [slug]);

  const mode = resolveMode(params, defaultMode);
  const isTest = isTestVisit(params);
  const otpOn = ready && otpEnabledFlag(params);
  const askChecking = ready && askCheckingFlag(params);
  const { variant, assignment } = variantInfo;

  // DNI — only worth a request when a call CTA can be shown.
  useEffect(() => {
    if (!ready || !FE_RETREAVER.campaignKey) return;
    let cancelled = false;
    const bundle = {
      params,
      visitorId: (typeof window !== 'undefined' && window.sessionStorage.getItem('fe_session_id')) || 'fe_anon',
      capturedAt: Date.now(),
      landingUrl: typeof window !== 'undefined' ? window.location.href : '',
      referrer: typeof document !== 'undefined' ? document.referrer : '',
    };
    resolveTrackingNumber(
      bundle,
      { fe_route: slug || 'root', fe_funnel_type: funnelType, fe_mode: mode },
      { campaignKey: FE_RETREAVER.campaignKey, fallback: { ...FE_FALLBACK_NUMBER, tracked: false } },
    ).then((n) => {
      if (!cancelled) setDial(toDial(n));
    });
    return () => {
      cancelled = true;
    };
  }, [ready, params, slug, funnelType, mode]);

  const trackCtx: FeTrackContext = useMemo(
    () => ({ slug: slug || 'root', funnelType, locale, mode, params, isTest, variant, assignment, otpEnabled: otpOn }),
    [slug, funnelType, locale, mode, params, isTest, variant, assignment, otpOn],
  );

  // Queue events fired before params are captured, so the first page_view
  // still carries the landing params.
  const queue = useRef<Array<[string, Record<string, unknown>, FeTrackOptions]>>([]);
  useEffect(() => {
    if (!ready) return;
    for (const [e, p, o] of queue.current) feTrack(trackCtx, e, p, o);
    queue.current = [];
  }, [ready, trackCtx]);

  const track = useCallback(
    (event: string, properties: Record<string, unknown> = {}, opts: FeTrackOptions = {}) => {
      if (!ready) {
        queue.current.push([event, properties, opts]);
        return opts.eventId ?? '';
      }
      return feTrack(trackCtx, event, properties, opts);
    },
    [ready, trackCtx],
  );

  const href = useCallback((target: string) => withFeParams(fePath(target, locale), params), [locale, params]);
  // Navigation is client-only, so read the session's params at call time: a
  // page that redirects from its first effect (Calculating) runs before
  // `params` state is filled and would otherwise drop utm/test/fbclid.
  const go = useCallback(
    (target: string) => router.push(withFeParams(fePath(target, locale), captureFeParams())),
    [router, locale],
  );

  const onCallClick = useCallback(
    (placement: string) => {
      track('call_cta_click', { placement, dial_number: dial.e164, dial_tracked: dial.tracked }, { meta: 'Contact' });
    },
    [track, dial],
  );

  const value: FeContextValue = useMemo(
    () => ({
      slug,
      funnelType,
      locale,
      mode,
      isLead: mode === 'lead',
      isTest,
      params,
      variant,
      assignment,
      otpOn,
      askChecking,
      ready,
      dial,
      t: <T,>(en: T, es: T) => (locale === 'es' ? es : en),
      href,
      go,
      track,
      onCallClick,
    }),
    [slug, funnelType, locale, mode, isTest, params, variant, assignment, otpOn, askChecking, ready, dial, href, go, track, onCallClick],
  );

  return <FeContext.Provider value={value}>{children}</FeContext.Provider>;
}
