'use client';

/**
 * WO-1880 / WO-1890 — lead mode submit.
 *
 * Every /fe/* lead goes through the SAME pipeline as the live SeniorSimple FE
 * quiz: /api/leads/submit-without-otp with funnelType 'final-expense-quote'.
 * That route (WO-1878) derives state from ZIP, writes the CRM lead, applies
 * the fex-* tags and creates the Final Expense New Lead opportunity in GHL
 * vTM82D7FNpIlnPgw6XNC — so /fe leads get the AZ/TX routing and the FEX
 * Delivery Log for free.
 *
 * WO-1890: the answers are the canonical schema (src/lib/fe-funnels/schema.ts)
 * from every funnel. With OTP on, the lead is written as `pending` (no
 * opportunity, no Meta Lead) and promoted by /api/fe-funnels/otp on verify.
 */

import { FE_CONSENT_VERSION, FE_META_PIXEL_ID } from './config';
import { fireFePixel, fireFePixelCustom, getFeSessionId, getMetaCookies, newEventId } from './client';
import {
  beneficiaryFor,
  canonicalizeAnswers,
  coverageMidpoint,
  ghlTobacco,
  type FeAssignment,
  type FeCanonicalAnswers,
  type FeVariant,
} from './schema';
import { getLeadIdToken, getTrustedFormCertUrl } from '@/hooks/useTrustedForm';

export interface FeLeadInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  zipCode: string;
  /** From /api/validate-zipcode on blur, when it answered. */
  state?: string | null;
  stateName?: string | null;
  /** Canonical answers (legacy keys are mapped too). */
  answers: FeCanonicalAnswers | Record<string, unknown>;
  /** Page-specific extras kept on the lead as-is (e.g. calculator inputs). */
  extra?: Record<string, unknown>;
  /** A dollar figure from a page with no coverage bucket (the calculator). */
  coverageNumber?: number | null;
  consentText: string;
  /** Route context. */
  slug: string;
  funnelType: string;
  locale: 'en' | 'es';
  params: Record<string, string>;
  isTest: boolean;
  variant: FeVariant | null;
  assignment: FeAssignment | null;
  /** 'pending' when the on-page OTP is on; 'none' otherwise. */
  otpStatus: 'none' | 'pending';
}

export interface FeLeadResult {
  ok: boolean;
  leadId?: string | null;
  error?: string;
  /** The Lead event id to reuse on OTP verify (pending only). */
  capiEventId?: string;
}

export async function submitFeLead(input: FeLeadInput): Promise<FeLeadResult> {
  const capiEventId = newEventId('lead');
  const pending = input.otpStatus === 'pending';
  const a = canonicalizeAnswers(input.answers as Record<string, unknown>);
  const coverage =
    coverageMidpoint(a.coverage_amount_range ?? null) ??
    (typeof input.coverageNumber === 'number' && input.coverageNumber > 0 ? input.coverageNumber : null);
  const tobaccoUse = ghlTobacco(a.tobacco_use);
  const beneficiary = beneficiaryFor(a.coverage_purpose);
  const trustedFormCertUrl = getTrustedFormCertUrl();
  const jornayaLeadId = getLeadIdToken();
  const cookies = getMetaCookies(input.params);

  const quizAnswers = {
    ...(input.extra ?? {}),
    // Canonical schema — the same keys the event ledger and GHL use.
    ...a,
    funnel_variant: input.variant,
    otp_status: input.otpStatus,
    // Fields the WO-1878 route reads by these names.
    zipCode: input.zipCode,
    ageRange: a.age_range ?? null,
    coverageAmount: coverage,
    coverageAmountRange: a.coverage_amount_range ?? null,
    tobaccoUse,
    beneficiaryRelationship: beneficiary,
    coveragePurpose: a.coverage_purpose ?? null,
    fe_route: input.slug,
    fe_funnel_type: input.funnelType,
    fe_locale: input.locale,
    fe_mode: 'lead',
  };

  // Browser half of the Lead pair; the route fires the server half with the
  // same id. With OTP pending, Lead waits for verify and the browser sends
  // LeadUnverified instead (Campaign B doesn't optimize on it).
  const pixelData = { content_name: input.funnelType, content_category: 'final_expense' };
  if (pending) fireFePixelCustom('LeadUnverified', pixelData, input.isTest);
  else fireFePixel('Lead', capiEventId, pixelData, input.isTest);

  const utmParams: Record<string, string> = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id']) {
    if (input.params[k]) utmParams[k] = input.params[k];
  }

  try {
    const res = await fetch('/api/leads/submit-without-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: input.email,
        phoneNumber: input.phone,
        firstName: input.firstName,
        lastName: input.lastName,
        zipCode: input.zipCode,
        state: input.state ?? undefined,
        stateName: input.stateName ?? undefined,
        funnelType: 'final-expense-quote',
        quizAnswers,
        calculatedResults: { leadScore: 75 },
        coverageAmount: coverage,
        ageRange: a.age_range ?? null,
        tobaccoUse,
        beneficiaryRelationship: beneficiary,
        utmParams,
        trackingParams: input.params,
        sessionId: getFeSessionId(),
        trustedFormCertUrl,
        jornayaLeadId,
        consent: true,
        isTest: input.isTest,
        // Pending leads don't send Lead now; the verify route does, with this id.
        capiEventId: input.isTest || pending ? undefined : capiEventId,
        metaCookies: { fbp: cookies.fbp, fbc: cookies.fbc, fbLoginId: null },
        landingPage: typeof window !== 'undefined' ? window.location.href : null,
        referrer: typeof document !== 'undefined' ? document.referrer || null : null,
        feFunnel: {
          route: input.slug,
          funnelType: input.funnelType,
          locale: input.locale,
          mode: 'lead',
          consentVersion: FE_CONSENT_VERSION,
          consentText: input.consentText,
          pixelId: FE_META_PIXEL_ID,
          funnelVariant: input.variant,
          assignment: input.assignment,
          otpStatus: input.otpStatus,
        },
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      return { ok: false, error: json?.error || `HTTP ${res.status}` };
    }
    return { ok: true, leadId: json?.leadId ?? json?.lead?.id ?? null, capiEventId };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'network_error' };
  }
}
