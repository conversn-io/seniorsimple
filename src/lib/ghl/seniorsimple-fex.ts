/**
 * WO-1878 — FEX quiz → GHL location vTM82D7FNpIlnPgw6XNC (SeniorSimple.org).
 *
 * Every FEX quiz submit:
 *   1. upserts the contact with the FEX fields (and a ZIP-derived state that
 *      overwrites any stale value),
 *   2. re-applies `fex-quiz-submit` (removed first so "Tag Added" re-fires),
 *      plus the conditional tags,
 *   3. creates an opportunity in Final Expense New Lead / 1.0 New Lead — the
 *      trigger the PS-01 routing workflow listens on. A returning phone gets a
 *      new opportunity every time.
 *
 * Auth: a location Private Integration token for this sub-account, in
 * SENIORSIMPLE_FEX_GHL_TOKEN (falls back to SENIORSIMPLE_JWT).
 */

const GHL_BASE = 'https://services.leadconnectorhq.com';
const GHL_VERSION = '2021-07-28';

export const FEX_GHL_LOCATION_ID = 'vTM82D7FNpIlnPgw6XNC';
export const FEX_PIPELINE_ID = 'C6nc23pZEJWPeGlcY1nz'; // Final Expense New Lead
export const FEX_STAGE_NEW_LEAD_ID = '4ead420c-2d58-4768-b97c-abd9e9f49697'; // 1.0 ⚪ New Lead
export const FEX_OPPORTUNITY_SOURCE = 'SeniorSimple FEX Quiz';

export const FEX_TAGS = {
  submit: 'fex-quiz-submit',
  metaLead: 'fex-meta-lead',
  test: 'fex-test',
  under50: 'fex-under-50',
  duplicate: 'fex-duplicate',
  /** WO-1890: OTP variant — contact exists, no opportunity until verify. */
  otpUnverified: 'fex-otp-unverified',
} as const;

/**
 * WO-1890 fields PS-01 adds in GHL after deploy. They don't exist yet, so they
 * are looked up by key at run time and skipped until they do — the upsert
 * never fails on a missing field.
 */
export const FEX_NEW_FIELD_KEYS = {
  healthTier: 'contact.fex__health_tier',
  funnelVariant: 'contact.fex__funnel_variant',
  otpVerified: 'contact.fex__otp_verified',
} as const;

// Contact custom field ids in this location (keys in comments). Ids are used
// rather than keys because the v2 upsert matches on id reliably.
const FIELD_IDS = {
  fexAgeRange: 'POHLh3dgRWKcCUpOFDoa', // contact.fex__age_range
  fexCoverageAmount: 'w1fi7mMHXKRWLo0l7RN3', // contact.fex__coverage_amount (MONETORY)
  fexTobaccoUse: 'hX7zUpcQXlocFyMDNxs4', // contact.fex__tobacco_use
  fexBeneficiary: 'W8gFXvVIzdLpvtxWbS06', // contact.fex__beneficiary
  trustedForm: 'gfSkVL1o3CmJcUdiUygI', // contact.trusted_form
  jornayaId: 'ksTZwItUW2x6ss35y4bE', // contact.jornayaid
  stateName: '3HuYCka6X8EuTbswyRgQ', // contact.state_name
  metaAdId: 'lMSc0HKsqURkpMDmDr9i', // contact.meta_ad_id
  adAngleS4: 'az76sDBMLt54buJxMB4J', // contact.ad_angle_s4
  creativeCodeS5: 'StMJaxpJjzow96UY1oXO', // contact.creative_code_s5
  leadSourceDetail: 'es4gbwOyOggIRIGI2MB0', // contact.lead_source_detail
  leadReceivedAt: 'RZFXvvBUDh7ajpB325hq', // contact.lead_received_at
  tcpaConsent: 'Or3XGFjx1dzeiCVI63A7', // contact.tcpa_consent
} as const;

export interface FexGhlInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string; // E.164
  zipCode: string | null;
  state: string | null;
  stateName: string | null;
  ageRange: string | null;
  coverageAmount: number | null;
  tobaccoUse: string | null;
  beneficiary: string | null;
  trustedFormCertUrl: string | null;
  jornayaLeadId: string | null;
  metaAdId: string | null;
  s4: string | null;
  s5: string | null;
  leadSourceDetail: string;
  receivedAtIso: string;
  tcpaConsent: string;
  tags: string[];
  /** WO-1890 — default true. False for an OTP-pending lead (no routing). */
  createOpportunity?: boolean;
  /** WO-1890 — tags to take off first (e.g. fex-otp-unverified on verify). */
  removeTags?: string[];
  /** WO-1890 — canonical values for the new fields (sent once they exist). */
  healthTier?: string | null;
  funnelVariant?: string | null;
  otpStatus?: string | null;
}

export interface FexGhlResult {
  ok: boolean;
  contactId: string | null;
  opportunityId: string | null;
  tagsApplied: string[];
  errors: string[];
}

function token(): string | null {
  return process.env.SENIORSIMPLE_FEX_GHL_TOKEN || process.env.SENIORSIMPLE_JWT || null;
}

export function fexGhlConfigured(): boolean {
  return !!token();
}

async function ghl(method: string, path: string, body?: unknown): Promise<{ ok: boolean; status: number; json: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${GHL_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token()}`,
        Version: GHL_VERSION,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    let json: any = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { raw: text };
    }
    return { ok: res.ok, status: res.status, json };
  } finally {
    clearTimeout(timer);
  }
}

let fieldKeyCache: { at: number; ids: Record<string, string> } | null = null;

/** contact.<key> → field id for this location, cached 10 min. {} on failure. */
async function fieldIdsByKey(): Promise<Record<string, string>> {
  if (fieldKeyCache && Date.now() - fieldKeyCache.at < 10 * 60 * 1000) return fieldKeyCache.ids;
  try {
    const res = await ghl('GET', `/locations/${FEX_GHL_LOCATION_ID}/customFields?model=contact`);
    if (!res.ok) return fieldKeyCache?.ids ?? {};
    const ids: Record<string, string> = {};
    for (const f of res.json?.customFields ?? []) {
      if (f?.fieldKey && f?.id) ids[String(f.fieldKey)] = String(f.id);
    }
    fieldKeyCache = { at: Date.now(), ids };
    return ids;
  } catch {
    return fieldKeyCache?.ids ?? {};
  }
}

function field(id: string, value: unknown) {
  if (value === null || value === undefined || value === '') return null;
  return { id, field_value: value };
}

export async function syncFexLeadToGhl(input: FexGhlInput): Promise<FexGhlResult> {
  const result: FexGhlResult = { ok: false, contactId: null, opportunityId: null, tagsApplied: [], errors: [] };
  if (!fexGhlConfigured()) {
    result.errors.push('no_ghl_token');
    return result;
  }

  // 1. Upsert contact. State is always sent so a stale value is overwritten.
  const customFields = [
    field(FIELD_IDS.fexAgeRange, input.ageRange),
    field(FIELD_IDS.fexCoverageAmount, input.coverageAmount),
    field(FIELD_IDS.fexTobaccoUse, input.tobaccoUse),
    field(FIELD_IDS.fexBeneficiary, input.beneficiary),
    field(FIELD_IDS.trustedForm, input.trustedFormCertUrl),
    field(FIELD_IDS.jornayaId, input.jornayaLeadId),
    field(FIELD_IDS.stateName, input.stateName),
    field(FIELD_IDS.metaAdId, input.metaAdId),
    field(FIELD_IDS.adAngleS4, input.s4),
    field(FIELD_IDS.creativeCodeS5, input.s5),
    field(FIELD_IDS.leadSourceDetail, input.leadSourceDetail),
    field(FIELD_IDS.leadReceivedAt, input.receivedAtIso),
    field(FIELD_IDS.tcpaConsent, input.tcpaConsent),
  ].filter(Boolean) as Array<{ id: string; field_value: unknown }>;

  const wantsNew = input.healthTier || input.funnelVariant || input.otpStatus;
  if (wantsNew) {
    const ids = await fieldIdsByKey();
    const extra: Array<[string, unknown]> = [
      [FEX_NEW_FIELD_KEYS.healthTier, input.healthTier],
      [FEX_NEW_FIELD_KEYS.funnelVariant, input.funnelVariant],
      [FEX_NEW_FIELD_KEYS.otpVerified, input.otpStatus],
    ];
    for (const [key, value] of extra) {
      const f = ids[key] ? field(ids[key], value) : null;
      if (f) customFields.push(f);
    }
  }

  const upsert = await ghl('POST', '/contacts/upsert', {
    locationId: FEX_GHL_LOCATION_ID,
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone,
    postalCode: input.zipCode || undefined,
    state: input.state || undefined,
    country: 'US',
    source: 'SeniorSimple Final Expense Quiz',
    customFields,
  });
  const contactId: string | null = upsert.json?.contact?.id || null;
  if (!upsert.ok || !contactId) {
    result.errors.push(`contact_upsert_${upsert.status}:${JSON.stringify(upsert.json).slice(0, 300)}`);
    return result;
  }
  result.contactId = contactId;

  // 2. Tags. Remove the submit tag first so GHL's "Tag Added" trigger fires
  //    again for a returning contact.
  const toRemove = [...(input.tags.includes(FEX_TAGS.submit) ? [FEX_TAGS.submit] : []), ...(input.removeTags ?? [])];
  if (toRemove.length) {
    const del = await ghl('DELETE', `/contacts/${contactId}/tags`, { tags: toRemove });
    if (!del.ok) result.errors.push(`tag_remove_${del.status}`);
  }
  const add = await ghl('POST', `/contacts/${contactId}/tags`, { tags: input.tags });
  if (add.ok) result.tagsApplied = input.tags;
  else result.errors.push(`tag_add_${add.status}:${JSON.stringify(add.json).slice(0, 200)}`);

  // 3. Opportunity — one per submit, including returning contacts. An
  //    OTP-pending lead gets none, so nothing routes to an agent.
  if (input.createOpportunity === false) {
    result.ok = !!result.contactId;
    return result;
  }
  const date = input.receivedAtIso.slice(0, 10);
  const opp = await ghl('POST', '/opportunities/', {
    locationId: FEX_GHL_LOCATION_ID,
    pipelineId: FEX_PIPELINE_ID,
    pipelineStageId: FEX_STAGE_NEW_LEAD_ID,
    contactId,
    name: `FEX Quiz – ${input.firstName} ${input.lastName} – ${date}`.replace(/\s+/g, ' ').trim(),
    status: 'open',
    source: FEX_OPPORTUNITY_SOURCE,
  });
  result.opportunityId = opp.json?.opportunity?.id || null;
  const existingOppId: string | undefined = opp.json?.meta?.existingId;
  if (!result.opportunityId && opp.json?.code === 'OPPORTUNITY_NO_DUPLICATE' && existingOppId) {
    // The location has "allow duplicate opportunities" off, so GHL refuses a
    // second opportunity for a returning contact. Reopen the existing one at
    // 1.0 New Lead so it is back in the queue, and flag it: the "Opportunity
    // Created" trigger will NOT fire for this submit until the setting is on.
    const reopen = await ghl('PUT', `/opportunities/${existingOppId}`, {
      pipelineId: FEX_PIPELINE_ID,
      pipelineStageId: FEX_STAGE_NEW_LEAD_ID,
      status: 'open',
      name: `FEX Quiz – ${input.firstName} ${input.lastName} – ${date}`.replace(/\s+/g, ' ').trim(),
    });
    result.opportunityId = existingOppId;
    result.errors.push(`opportunity_duplicate_blocked:reopened_${existingOppId}${reopen.ok ? '' : `_failed_${reopen.status}`}`);
  } else if (!opp.ok || !result.opportunityId) {
    result.errors.push(`opportunity_${opp.status}:${JSON.stringify(opp.json).slice(0, 300)}`);
  }

  result.ok = !!(result.contactId && result.opportunityId);
  return result;
}
