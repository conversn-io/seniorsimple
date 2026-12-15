/**
 * WO-1880 — /fe/* funnel event ledger + server half of Meta events.
 *
 * POST /api/fe-funnels/event
 *
 * One `analytics_events` row per event in the CallReady CRM (site_key
 * seniorsimple.org, a per-route funnel_type that contains "final-expense").
 * When the client asks for a Meta event (Contact on a call tap), the server
 * fires the CAPI counterpart with the SAME event id the browser pixel used, on
 * the /fe pixel only, so Meta dedupes the pair (Integration = Multiple).
 *
 * Lead CAPI is NOT fired here: in lead mode /api/leads/submit-without-otp
 * sends it after the lead is saved, with the browser's event id.
 *
 * Beacon semantics: answers 202 whenever the body parses. The client sends
 * this with keepalive during tel: handoffs and cannot retry.
 */

import { NextRequest, NextResponse } from 'next/server';
import { callreadyQuizDb } from '@/lib/callready-quiz-db';
import { sendMetaCAPIEvent, createCustomEvent, buildUserData } from '@/lib/meta-capi-service';
import { FE_META_PIXEL_ID, FE_SITE_KEY, FE_ROUTES } from '@/lib/fe-funnels/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EVENT_RE = /^[a-z][a-z0-9_]{1,48}$/;
const META_EVENTS = new Set(['Contact']);
const FUNNEL_TYPES = new Set(FE_ROUTES.map((r) => r.funnelType));

interface Body {
  event?: string;
  eventId?: string;
  sessionId?: string;
  funnelType?: string;
  route?: string;
  locale?: string;
  mode?: string;
  isTest?: boolean;
  pageUrl?: string;
  referrer?: string | null;
  params?: Record<string, string>;
  properties?: Record<string, unknown>;
  meta?: string | null;
  contact?: { email?: string; phone?: string; firstName?: string; lastName?: string; zipCode?: string } | null;
  fbp?: string | null;
  fbc?: string | null;
}

const str = (v: unknown, max = 500): string | null =>
  typeof v === 'string' && v ? v.slice(0, max) : null;

function clientIp(req: NextRequest): string | null {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip');
}

export async function POST(req: NextRequest) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, error: 'bad_json' }, { status: 202 });
  }

  const event = body.event ?? '';
  if (!EVENT_RE.test(event)) {
    return NextResponse.json({ ok: false, error: 'bad_event' }, { status: 202 });
  }
  const funnelType = body.funnelType ?? '';
  if (!FUNNEL_TYPES.has(funnelType)) {
    return NextResponse.json({ ok: false, error: 'bad_funnel_type' }, { status: 202 });
  }

  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(body.params ?? {}).slice(0, 40)) {
    if (typeof v === 'string') params[k.slice(0, 60)] = v.slice(0, 300);
  }
  // Test visits are decided server-side too, so a missing client flag
  // can't push a test event into CAPI.
  const testParam = (params.test || '').toLowerCase();
  const isTest = body.isTest === true || testParam === '1' || testParam === 'true';
  const ua = (req.headers.get('user-agent') || '').slice(0, 500);
  const ip = clientIp(req);

  /* ---------------- 1. Ledger (CRM, not CMS) ---------------- */
  let ledgerOk = false;
  try {
    const { error } = await callreadyQuizDb.from('analytics_events').insert({
      event_name: event,
      event_category: 'fe_funnel',
      event_label: str(body.route, 100) ?? '',
      session_id: str(body.sessionId, 100),
      page_url: str(body.pageUrl, 1000),
      referrer: str(body.referrer, 500),
      user_agent: ua || null,
      utm_source: params.utm_source ?? null,
      utm_medium: params.utm_medium ?? null,
      utm_campaign: params.utm_campaign ?? null,
      utm_term: params.utm_term ?? null,
      utm_content: params.utm_content ?? null,
      properties: {
        // Client properties first so they can't overwrite the fields below.
        ...(body.properties && typeof body.properties === 'object' ? body.properties : {}),
        site_key: FE_SITE_KEY,
        funnel_type: funnelType,
        fe_route: str(body.route, 100),
        locale: body.locale === 'es' ? 'es' : 'en',
        mode: body.mode === 'call' ? 'call' : 'lead',
        is_test: isTest,
        event_id: str(body.eventId, 120),
        placement: params.placement ?? null,
        tracking_params: params,
      },
    });
    ledgerOk = !error;
    if (error) console.warn('[fe-funnels/event] ledger insert failed', error.message);
  } catch (err) {
    console.warn('[fe-funnels/event] ledger threw', err);
  }

  /* ---------------- 2. Server half of the Meta pair ---------------- */
  const metaName = body.meta && META_EVENTS.has(body.meta) ? body.meta : null;
  if (metaName && body.eventId && !isTest) {
    try {
      const c = body.contact ?? {};
      const userData = buildUserData({
        email: c.email ?? null,
        phone: c.phone ?? null,
        first_name: c.firstName ?? null,
        last_name: c.lastName ?? null,
        zip_code: c.zipCode ?? null,
        ip_address: ip,
        user_agent: ua || null,
        external_id: str(body.sessionId, 100),
        fbp: str(body.fbp, 200),
        fbc: str(body.fbc, 300),
      });
      const capiEvent = createCustomEvent({
        eventName: metaName,
        leadId: str(body.sessionId, 100) ?? body.eventId,
        userData,
        customData: { content_name: funnelType, content_category: 'final_expense' },
        eventSourceUrl: str(body.pageUrl, 1000) ?? undefined,
      });
      capiEvent.event_id = body.eventId;
      const result = await sendMetaCAPIEvent(capiEvent, { pixelId: FE_META_PIXEL_ID });
      if (!result.success) console.warn(`[fe-funnels/event] CAPI ${metaName} failed:`, result.error);
    } catch (err) {
      console.warn('[fe-funnels/event] CAPI threw', err);
    }
  }

  return NextResponse.json({ ok: true, ledger: ledgerOk }, { status: 202 });
}
