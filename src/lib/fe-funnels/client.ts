'use client';

/**
 * WO-1880 — browser runtime for the /fe/* funnels: param passthrough,
 * session id, the analytics ledger and the Meta pixel (deduped with CAPI).
 *
 * Nothing in here throws or blocks navigation. Analytics must never break a
 * funnel.
 */

import { FE_META_PIXEL_ID, FE_SITE_KEY, type FeMode } from './config';

/* ------------------------------------------------------------------ *
 * Inbound params — every query param on landing, kept for the session.
 * ------------------------------------------------------------------ */

const PARAMS_KEY = 'fe_tracking_params';
/** WO-1878 reads this key on /final-expense-quote; keep them in step. */
const FEX_PARAMS_KEY = 'fex_tracking_params';
const MAX_VALUE_LEN = 300;
const MAX_PARAMS = 40;

function readStored(): Record<string, string> {
  try {
    const raw = window.sessionStorage.getItem(PARAMS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Merge the current URL's params over what is stored and persist. Params on
 * THIS load win; stored ones carry forward, so an in-funnel hop that lost
 * the query string keeps the original ad click's attribution.
 */
export function captureFeParams(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const fresh: Record<string, string> = {};
  let n = 0;
  new URLSearchParams(window.location.search).forEach((value, key) => {
    if (!value || n >= MAX_PARAMS) return;
    fresh[key.slice(0, 60)] = value.slice(0, MAX_VALUE_LEN);
    n++;
  });
  const merged = { ...readStored(), ...fresh };
  try {
    const raw = JSON.stringify(merged);
    window.sessionStorage.setItem(PARAMS_KEY, raw);
    window.sessionStorage.setItem(FEX_PARAMS_KEY, raw);
  } catch {
    /* storage disabled — params still ride on the URL */
  }
  return merged;
}

/** Append the session's params to an internal href (existing keys win). */
export function withFeParams(href: string, params: Record<string, string>): string {
  if (!href.startsWith('/')) return href;
  const [pathAndQuery, hash] = href.split('#');
  const [path, query] = pathAndQuery.split('?');
  const sp = new URLSearchParams(query || '');
  for (const [k, v] of Object.entries(params)) {
    if (!sp.has(k)) sp.set(k, v);
  }
  const qs = sp.toString();
  return `${path}${qs ? `?${qs}` : ''}${hash ? `#${hash}` : ''}`;
}

export function resolveMode(params: Record<string, string>, fallback: FeMode): FeMode {
  const m = (params.mode || '').toLowerCase();
  return m === 'call' || m === 'lead' ? m : fallback;
}

export function isTestVisit(params: Record<string, string>): boolean {
  const v = (params.test || '').toLowerCase();
  return v === '1' || v === 'true';
}

/* ------------------------------------------------------------------ *
 * Session
 * ------------------------------------------------------------------ */

const SESSION_KEY = 'fe_session_id';

export function getFeSessionId(): string {
  if (typeof window === 'undefined') return 'ssr';
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const id = `fe_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    return `fe_${Date.now().toString(36)}`;
  }
}

export function newEventId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/* ------------------------------------------------------------------ *
 * Ledger + Meta
 * ------------------------------------------------------------------ */

export interface FeTrackContext {
  slug: string;
  funnelType: string;
  locale: 'en' | 'es';
  mode: FeMode;
  params: Record<string, string>;
  isTest: boolean;
}

export interface FeTrackOptions {
  /** Fire a Meta standard event (browser + server, one shared event_id). */
  meta?: 'Contact' | 'Lead';
  /** Hashed server-side before reaching Meta. */
  contact?: { email?: string; phone?: string; firstName?: string; lastName?: string; zipCode?: string };
  /** Reuse an event id (e.g. the Lead id the submit route also sends). */
  eventId?: string;
}

function readCookie(name: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function getMetaCookies(params: Record<string, string>): { fbp: string | null; fbc: string | null } {
  if (typeof document === 'undefined') return { fbp: null, fbc: null };
  const fbp = readCookie('_fbp');
  let fbc = readCookie('_fbc');
  if (!fbc && params.fbclid) fbc = `fb.1.${Date.now()}.${params.fbclid}`;
  return { fbp, fbc };
}

/**
 * Browser half of a Meta event, scoped to the /fe pixel only. `trackSingle`
 * keeps it off any other pixel that happens to be initialised on the page.
 * Test visits (?test=1) never reach Meta.
 */
export function fireFePixel(
  name: 'Contact' | 'Lead',
  eventId: string,
  data: Record<string, unknown>,
  isTest: boolean,
): void {
  if (isTest || typeof window === 'undefined') return;
  try {
    const fbq = (window as unknown as { fbq?: (...a: unknown[]) => void }).fbq;
    if (typeof fbq === 'function') {
      fbq('trackSingle', FE_META_PIXEL_ID, name, data, { eventID: eventId });
    }
  } catch {
    /* never break the page */
  }
}

/**
 * One analytics_events row (+ the server half of a Meta event when asked).
 * Uses keepalive so a tel: handoff on iOS can't cancel it.
 */
export function feTrack(
  ctx: FeTrackContext,
  event: string,
  properties: Record<string, unknown> = {},
  opts: FeTrackOptions = {},
): string {
  const eventId = opts.eventId || newEventId(event);
  if (typeof window === 'undefined') return eventId;

  if (opts.meta) {
    fireFePixel(opts.meta, eventId, { content_name: ctx.funnelType, content_category: 'final_expense' }, ctx.isTest);
  }

  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event, fe_funnel_type: ctx.funnelType, fe_event_id: eventId, ...properties });
  } catch {
    /* ditto */
  }

  try {
    const cookies = opts.meta ? getMetaCookies(ctx.params) : { fbp: null, fbc: null };
    void fetch('/api/fe-funnels/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        event,
        eventId,
        sessionId: getFeSessionId(),
        siteKey: FE_SITE_KEY,
        funnelType: ctx.funnelType,
        route: ctx.slug,
        locale: ctx.locale,
        mode: ctx.mode,
        isTest: ctx.isTest,
        pageUrl: window.location.href,
        referrer: document.referrer || null,
        params: ctx.params,
        properties,
        meta: opts.meta && !ctx.isTest ? opts.meta : null,
        contact: opts.contact ?? null,
        fbp: cookies.fbp,
        fbc: cookies.fbc,
      }),
    }).catch(() => {});
  } catch {
    /* ditto */
  }

  return eventId;
}
