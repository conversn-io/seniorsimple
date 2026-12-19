/**
 * WO-1890 — the /fe/start 3-way split (lead · quote · chat).
 *
 * The server picks a variant and answers 307 to /fe/<variant>, keeping the
 * whole query string and adding fe_variant / fe_assign / fe_sid so the
 * funnel's events carry the assignment and the same session id.
 *
 *  - weights: env FE_SPLIT=lead:1,quote:1,chat:1 (bad/empty → equal)
 *  - sticky:  cookie fe_variant, 30 days
 *  - QA:      ?v=lead|quote|chat (override; also re-sets the cookie)
 *  - logs one `variant_assigned` row (assignment random|cookie|override)
 *    BEFORE the redirect. Direct landings on /fe/<variant> log
 *    assignment=direct on their own events (client.ts).
 *  - noindex (X-Robots-Tag); a route handler, so never in the sitemap.
 *  - WO-1899: bots (facebookexternalhit & co.) and prefetch/preview requests
 *    are still redirected, but log no `variant_assigned` and get no cookie.
 *    Real visitors' rows carry the UA and the Purpose headers.
 */

import { NextRequest, NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { callreadyQuizDb } from '@/lib/callready-quiz-db';
import { FE_SITE_KEY, fePath, type FeLocale } from '@/lib/fe-funnels/config';
import { FE_VARIANTS, isFeVariant, type FeAssignment, type FeVariant } from '@/lib/fe-funnels/schema';
import { isBotUserAgent, isPrefetch, purposeHeaders } from '@/lib/fe-funnels/bots';

export const FE_VARIANT_COOKIE = 'fe_variant';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

export function parseSplit(raw: string | undefined): Array<[FeVariant, number]> {
  const weights = new Map<FeVariant, number>();
  for (const part of (raw || '').split(',')) {
    const [k, v] = part.split(':').map((x) => x.trim());
    const w = Number(v);
    if (isFeVariant(k) && Number.isFinite(w) && w >= 0) weights.set(k, w);
  }
  const out = FE_VARIANTS.map((v) => [v, weights.get(v) ?? 0] as [FeVariant, number]).filter(([, w]) => w > 0);
  return out.length ? out : FE_VARIANTS.map((v) => [v, 1]);
}

/** Weighted pick; integer weights scaled ×1000 so fractions work. */
export function pickVariant(split: Array<[FeVariant, number]>): FeVariant {
  const scaled = split.map(([v, w]) => [v, Math.round(w * 1000)] as const);
  const total = scaled.reduce((s, [, w]) => s + w, 0);
  let r = randomInt(total);
  for (const [v, w] of scaled) {
    if (r < w) return v;
    r -= w;
  }
  return scaled[scaled.length - 1][0];
}

function newSessionId(): string {
  const a = Date.now().toString(36);
  const b = randomInt(36 ** 6, 36 ** 8).toString(36);
  return `fe_${a}_${b}`;
}

export async function handleFeStart(req: NextRequest, locale: FeLocale): Promise<NextResponse> {
  const url = req.nextUrl;
  const override = (url.searchParams.get('v') || '').toLowerCase();
  const cookie = req.cookies.get(FE_VARIANT_COOKIE)?.value;
  const split = parseSplit(process.env.FE_SPLIT);
  const allowed = new Set(split.map(([v]) => v));

  let variant: FeVariant;
  let assignment: FeAssignment;
  if (isFeVariant(override)) {
    variant = override;
    assignment = 'override';
  } else if (isFeVariant(cookie) && allowed.has(cookie)) {
    variant = cookie;
    assignment = 'cookie';
  } else {
    variant = pickVariant(split);
    assignment = 'random';
  }

  const sid = newSessionId();
  const params: Record<string, string> = {};
  for (const [k, v] of url.searchParams.entries()) {
    if (Object.keys(params).length >= 40) break;
    params[k.slice(0, 60)] = v.slice(0, 300);
  }
  const testParam = (params.test || '').toLowerCase();
  const isTest = testParam === '1' || testParam === 'true';

  const userAgent = req.headers.get('user-agent') || '';
  const nonHuman = isBotUserAgent(userAgent) || isPrefetch(req.headers);

  // Log before redirecting. Never blocks the visitor for long.
  if (!nonHuman) try {
    const insert = callreadyQuizDb.from('analytics_events').insert({
      event_name: 'variant_assigned',
      event_category: 'fe_funnel',
      event_label: locale === 'es' ? 'es/start' : 'start',
      session_id: sid,
      page_url: url.toString().slice(0, 1000),
      referrer: (req.headers.get('referer') || '').slice(0, 500) || null,
      user_agent: userAgent.slice(0, 500) || null,
      utm_source: params.utm_source ?? null,
      utm_medium: params.utm_medium ?? null,
      utm_campaign: params.utm_campaign ?? null,
      utm_term: params.utm_term ?? null,
      utm_content: params.utm_content ?? null,
      properties: {
        site_key: FE_SITE_KEY,
        funnel_type: 'final-expense-fe-start',
        fe_route: locale === 'es' ? 'es/start' : 'start',
        funnel_variant: variant,
        assignment,
        split: Object.fromEntries(split),
        locale,
        is_test: isTest,
        placement: params.placement ?? null,
        tracking_params: params,
        user_agent: userAgent.slice(0, 300) || null,
        request_purpose: purposeHeaders(req.headers),
      },
    });
    const timeout = new Promise<{ error: { message: string } }>((resolve) =>
      setTimeout(() => resolve({ error: { message: 'timeout' } }), 1500),
    );
    const { error } = await Promise.race([insert, timeout]);
    if (error) console.warn('[fe/start] variant_assigned insert failed', error.message);
  } catch (err) {
    console.warn('[fe/start] variant_assigned threw', err);
  }

  const dest = new URL(fePath(variant, locale), url.origin);
  for (const [k, v] of url.searchParams.entries()) {
    if (k === 'v') continue;
    dest.searchParams.append(k, v);
  }
  dest.searchParams.set('fe_variant', variant);
  dest.searchParams.set('fe_assign', assignment);
  dest.searchParams.set('fe_sid', sid);

  const res = NextResponse.redirect(dest, 307);
  if (!nonHuman) {
    res.cookies.set(FE_VARIANT_COOKIE, variant, { maxAge: COOKIE_MAX_AGE, path: '/', sameSite: 'lax', secure: true });
  }
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  res.headers.set('Cache-Control', 'private, no-store');
  return res;
}
