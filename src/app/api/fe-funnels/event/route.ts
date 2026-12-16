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
import { CANONICAL_KEYS, canonicalStepKey, canonicalValue, isFeVariant, type CanonicalKey } from '@/lib/fe-funnels/schema';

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
  /** WO-1890 */
  funnelVariant?: string | null;
  assignment?: string | null;
  otpEnabled?: boolean;
  contact?: { email?: string; phone?: string; firstName?: string; lastName?: string; zipCode?: string } | null;
  fbp?: string | null;
  fbc?: string | null;
}

const str = (v: unknown, max = 500): string | null =>
  typeof v === 'string' && v ? v.slice(0, max) : null;

/** Never in the ledger: names, phone, email, full DOB, OTP codes. */
const PII_KEY = /(^|_)(e-?mail|phone|first_?name|last_?name|full_?name|date_?of_?birth|dob|otp_?code)$/i;

/**
 * WO-1890 — every event row in the same shape. Answers are mapped to the
 * canonical schema here too, so an old client can't write old keys/values.
 */
function normalizeProperties(event: string, raw: unknown): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 40)) {
      if (PII_KEY.test(k)) continue;
      p[k.slice(0, 60)] = v;
    }
  }
  // WO-1880 used step_name; WO-1890 uses step_key.
  const stepKey = canonicalStepKey(p.step_key ?? p.step_name ?? p.step);
  if (stepKey) p.step_key = stepKey;
  delete p.step_name;
  delete p.step;
  if (event === 'question_answer' && stepKey) {
    if ((CANONICAL_KEYS as string[]).includes(stepKey)) {
      p.answer = canonicalValue(stepKey as CanonicalKey, p.answer);
    } else if (stepKey === 'name') {
      p.answer = '[provided]';
    }
    if (typeof p.answer_label === 'string') p.answer_label = p.answer_label.replace(/<[^>]+>/g, '').slice(0, 120);
  }
  return p;
}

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
        ...normalizeProperties(event, body.properties),
        site_key: FE_SITE_KEY,
        funnel_variant: isFeVariant(body.funnelVariant) ? body.funnelVariant : null,
        assignment: str(body.assignment, 20),
        otp_enabled: body.otpEnabled === true,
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
