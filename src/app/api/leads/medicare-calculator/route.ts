import { NextRequest, NextResponse } from 'next/server';
import { callreadyQuizDb } from '@/lib/callready-quiz-db';
import { createCorsResponse, handleCorsOptions } from '@/lib/cors-headers';
import { formatPhoneForGHL, formatE164 } from '@/utils/phone-utils';
import * as crypto from 'crypto';
import { stateFromZip } from '@/lib/zip-to-state';

// Medicare GHL Webhook URL - Use same webhook as other SeniorSimple funnels
const MEDICARE_GHL_WEBHOOK_URL = process.env.NEXT_PUBLIC_GHL_WEBHOOK_SENIORSIMPLE || 
  process.env.annuity_GHL_webhook || 
  "https://services.leadconnectorhq.com/hooks/vTM82D7FNpIlnPgw6XNC/webhook-trigger/28ef726d-7ead-4cd2-aa85-dfc6192adfb6";

export async function OPTIONS() {
  return handleCorsOptions();
}

// Helper function to hash phone number
function phoneHash(phone: string | null): string | null {
  if (!phone) return null;
  return crypto.createHash('sha256').update(phone).digest('hex');
}

// Helper function to upsert contact
async function upsertContact(email: string, firstName: string | null, lastName: string | null, phone: string | null) {
  const emailLower = email?.toLowerCase();
  const normalizedPhone = phone ? formatE164(phone) : null;
  
  // Try to find existing contact by email or phone
  const { data: existingByEmail } = await callreadyQuizDb
    .from('contacts')
    .select('*')
    .eq('email', emailLower)
    .maybeSingle();
  
  // If phone provided, also check by phone_hash
  let existingByPhone = null;
  if (normalizedPhone) {
    const phoneHashVal = phoneHash(normalizedPhone);
    const { data: phoneMatch } = await callreadyQuizDb
      .from('contacts')
      .select('*')
      .eq('phone_hash', phoneHashVal)
      .maybeSingle();
    existingByPhone = phoneMatch;
  }
  
  const existing = existingByEmail || existingByPhone;
  
  if (existing?.id) {
    // Update existing contact with new info
    const updateData: any = {};
    if (firstName && !existing.first_name) updateData.first_name = firstName;
    if (lastName && !existing.last_name) updateData.last_name = lastName;
    if (normalizedPhone && !existing.phone) {
      updateData.phone = normalizedPhone;
      updateData.phone_hash = phoneHash(normalizedPhone);
    }
    
    if (Object.keys(updateData).length > 0) {
      const { data: updated, error } = await callreadyQuizDb
        .from('contacts')
        .update(updateData)
        .eq('id', existing.id)
        .select('*')
        .single();
      
      if (error) throw error;
      return updated;
    }
    return existing;
  }
  
  // Create new contact
  const { data: newContact, error } = await callreadyQuizDb
    .from('contacts')
    .insert({
      email: emailLower,
      first_name: firstName,
      last_name: lastName,
      phone: normalizedPhone,
      phone_hash: normalizedPhone ? phoneHash(normalizedPhone) : null,
    })
    .select('*')
    .single();
  
  if (error) {
    // If insert fails, try to find by email as fallback
    const { data: fallbackContact } = await callreadyQuizDb
      .from('contacts')
      .select('*')
      .eq('email', emailLower)
      .maybeSingle();
    
    if (fallbackContact) return fallbackContact;
    throw error;
  }
  
  return newContact;
}

// Helper function to upsert lead
interface ConsentRecord {
  consent: boolean;
  consentDisclosure: string | null;
  consentTimestamp: string | null;
  trustedFormCertUrl: string | null;
  jornayaLeadId: string | null;
  landingPage: string | null;
  ipAddress: string | null;
}

async function upsertLead(
  contactId: string,
  sessionId: string | null,
  quizAnswers: any,
  calculatorResults: any,
  utmParams: any,
  zipCode: string | null,
  consentRecord: ConsentRecord,
  // WO-1888: is_test, state and the SDS decision. Merged into the row last.
  extraLeadFields: Record<string, any> = {}
) {
  // Generate session ID if not provided
  const finalSessionId = sessionId || crypto.randomUUID();
  
  // Try to find existing lead by contact_id and session_id
  let existingLead = null;
  if (finalSessionId) {
    const { data: existing } = await callreadyQuizDb
      .from('leads')
      .select('*')
      .eq('contact_id', contactId)
      .eq('session_id', finalSessionId)
      .maybeSingle();
    existingLead = existing;
  }
  
  // Extract UTM parameters
  const utmSource = utmParams?.utm_source || null;
  const utmMedium = utmParams?.utm_medium || null;
  const utmCampaign = utmParams?.utm_campaign || null;
  const utmTerm = utmParams?.utm_term || null;
  const utmContent = utmParams?.utm_content || null;
  
  const normalizedPhone = quizAnswers?.phone ? formatE164(quizAnswers.phone) : null;

  const leadData: any = {
    contact_id: contactId,
    session_id: finalSessionId,
    funnel_type: 'Medicare',
    // WO-1888: one brand key for SeniorSimple. Rows before 2026-12-16 carry the
    // bare 'seniorsimple'; filter on both when reading history.
    site_key: 'seniorsimple.org',
    status: 'new',
    is_verified: true, // No OTP required for calculator leads
    // Identity has to live in the `contact` JSONB as well as the contacts FK,
    // because that column is what every reader actually reads: the Slack lead
    // alerts (notify_lead_default) and leads_set_lead_hash() both go through
    // contact->>'first_name' / 'email' / 'phone'. Without it the alert posts
    // "(no name)" and lead_hash stays null, so SDS never sees the lead.
    contact: {
      email: quizAnswers?.email ? String(quizAnswers.email).toLowerCase() : null,
      phone: normalizedPhone,
      first_name: quizAnswers?.firstName || null,
      last_name: quizAnswers?.lastName || null,
      zip_code: zipCode || quizAnswers?.zipCode || null,
    },
    quiz_answers: {
      ...quizAnswers,
      calculator_results: calculatorResults,
      // The disclosure text + timestamp live in quiz_answers because `leads`
      // has no column for them; the buyer-facing proof is the cert URL and the
      // consent boolean, which are top-level columns.
      consent_disclosure: consentRecord.consentDisclosure,
      consent_timestamp: consentRecord.consentTimestamp,
      trusted_form_cert_url: consentRecord.trustedFormCertUrl,
    },
    zip_code: zipCode,
    utm_source: utmSource,
    utm_medium: utmMedium,
    utm_campaign: utmCampaign,
    utm_term: utmTerm,
    utm_content: utmContent,
    verified_at: new Date().toISOString(),
    consent: consentRecord.consent,
    trustedform_cert_url: consentRecord.trustedFormCertUrl,
    jornaya_lead_id: consentRecord.jornayaLeadId,
    landing_page: consentRecord.landingPage,
    ip_address: consentRecord.ipAddress,
    ...extraLeadFields,
  };

  if (existingLead?.id) {
    // A session keeps its first SDS decision: a retry is not a repeat submitter.
    if (existingLead.sds_disposition) {
      leadData.sds_identity_id = existingLead.sds_identity_id;
      leadData.sds_disposition = existingLead.sds_disposition;
      leadData.is_duplicate = existingLead.is_duplicate;
    }
    if (existingLead.is_test) leadData.is_test = true;

    // Never let a re-submit that failed to capture a cert erase consent proof
    // we already hold for this lead. Consent itself is sticky for the same
    // reason — it was given once, under a disclosure we already recorded.
    if (!leadData.trustedform_cert_url && existingLead.trustedform_cert_url) {
      leadData.trustedform_cert_url = existingLead.trustedform_cert_url;
      leadData.quiz_answers.trusted_form_cert_url = existingLead.trustedform_cert_url;
    }
    if (!leadData.jornaya_lead_id && existingLead.jornaya_lead_id) {
      leadData.jornaya_lead_id = existingLead.jornaya_lead_id;
    }
    if (!leadData.consent && existingLead.consent) {
      leadData.consent = existingLead.consent;
    }

    const { data: updatedLead, error } = await callreadyQuizDb
      .from('leads')
      .update(leadData)
      .eq('id', existingLead.id)
      .select('*')
      .single();

    if (error) throw error;
    return updatedLead;
  }
  
  // Create new lead
  const { data: newLead, error } = await callreadyQuizDb
    .from('leads')
    .insert(leadData)
    .select('*')
    .single();
  
  if (error) throw error;
  return newLead;
}

// WO-1888: SDS decision for the Medicare lane. Fail open: null on any error.
async function medicareDedup(phone: string, email: string, sessionId: string | null) {
  try {
    const { data, error } = await callreadyQuizDb.rpc('sds_dedup_check', {
      p_input: {
        brand: 'seniorsimple.org',
        funnel: 'Medicare',
        phone: formatE164(phone),
        email,
        session_id: sessionId || null,
      },
    });
    if (error) console.warn('[WO-1888] sds_dedup_check failed (treating as new):', error.message);
    return error ? null : data;
  } catch (e) {
    console.warn('[WO-1888] sds_dedup_check threw (treating as new):', e);
    return null;
  }
}

export async function POST(request: NextRequest) {
  console.log('📝 Medicare Calculator Lead Submission API Called');
  
  try {
    const body = await request.json();
    console.log('📥 Request Body:', JSON.stringify({ ...body, phone: '***' }, null, 2));
    
    const {
      firstName,
      lastName,
      email,
      phone,
      zipCode,
      preferredContact,
      calculatorResults,
      source,
      landingPage,
      sessionId,
      consent,
      consentDisclosure,
      consentTimestamp,
      trustedFormCertUrl,
      jornayaLeadId,
      isTest: isTestFlag,
      trackingParams,
      ...utmParams
    } = body;

    // WO-1888: a test submit lands as is_test so it posts no Slack card, never
    // bills and stays out of drought baselines (same contract as the FEX quiz).
    const isTest =
      isTestFlag === true ||
      trackingParams?.test === '1' || trackingParams?.test === 'true' ||
      utmParams?.test === '1' || utmParams?.test === 'true';
    const zipState = stateFromZip(zipCode);

    if (!email || !phone) {
      return createCorsResponse({ error: 'Email and phone number are required' }, 400);
    }

    // Find or create contact
    console.log('👤 Upserting contact...');
    const contact = await upsertContact(email, firstName, lastName, phone);
    console.log('✅ Contact upserted:', contact.id);

    // Consent proof travels with the lead. `consent` is only ever true when the
    // client says the disclosure was rendered and submitted under — we never
    // infer it from the mere presence of a phone number.
    const consentRecord: ConsentRecord = {
      consent: consent === true,
      consentDisclosure: consentDisclosure || null,
      consentTimestamp: consentTimestamp || new Date().toISOString(),
      trustedFormCertUrl: trustedFormCertUrl || null,
      jornayaLeadId: jornayaLeadId || null,
      landingPage: landingPage || null,
      ipAddress:
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    };

    if (!consentRecord.consent) {
      console.warn('⚠️ Medicare lead submitted without a consent flag — check the form wiring');
    }
    if (!consentRecord.trustedFormCertUrl) {
      console.warn('⚠️ Medicare lead has no TrustedForm certificate');
    }

    // WO-1888: SDS decision. Policy for seniorsimple.org is accept: a repeat is
    // tagged and still delivered. Fail open — a dedup outage must not drop a lead.
    // Skipped when this session already has a row (it keeps its first decision).
    let sds: any = null;
    if (sessionId) {
      const { data: prior } = await callreadyQuizDb
        .from('leads')
        .select('id')
        .eq('contact_id', contact.id)
        .eq('session_id', sessionId)
        .maybeSingle();
      if (!prior) sds = await medicareDedup(phone, email, sessionId);
    } else {
      sds = await medicareDedup(phone, email, sessionId);
    }
    const extraLeadFields: Record<string, any> = {
      is_test: isTest,
      state: zipState?.state || null,
      state_name: zipState?.stateName || null,
      ...(sds ? {
        sds_identity_id: sds.identity_id || null,
        sds_disposition: sds.disposition || null,
        is_duplicate: sds.disposition === 'DUPLICATE' || sds.actions?.mark_duplicate === true,
      } : {}),
    };

    // Find or create lead
    console.log('📋 Upserting lead...');
    const lead = await upsertLead(
      contact.id,
      sessionId || null,
      {
        firstName,
        lastName,
        email,
        phone,
        zipCode,
        preferredContact
      },
      calculatorResults,
      utmParams,
      zipCode || null,
      consentRecord,
      extraLeadFields
    );
    console.log('✅ Lead upserted:', lead.id);

    if (sds?.scope_id && sds?.disposition !== 'DUPLICATE') {
      try {
        await callreadyQuizDb.rpc('sds_attach_lead', {
          p_scope_id: sds.scope_id,
          p_lead_id: lead.id,
          p_disposition: sds.disposition,
        });
      } catch (e) {
        console.warn('[WO-1888] sds_attach_lead failed (non-fatal):', e);
      }
    }

    // Prepare GHL webhook payload
    const formattedPhone = formatPhoneForGHL(phone);
    const ghlPayload = {
      firstName: firstName || contact.first_name,
      lastName: lastName || contact.last_name,
      email: email || contact.email,
      phone: formattedPhone,
      zipCode: zipCode || '',
      source: source || 'medicare_calculator',
      landingPage: landingPage || '',
      calculatorResults: calculatorResults || {},
      funnelType: 'Medicare',
      leadId: lead.id,
      sessionId: lead.session_id,
      // Mirror the consent proof into GHL so reps working the contact can see
      // it. Supabase remains the system of record — this is a convenience copy.
      consent: lead.consent,
      trustedFormCertUrl: lead.trustedform_cert_url || '',
      ...utmParams
    };

    // Send to GHL webhook
    console.log('📤 Sending to GHL webhook...');
    try {
      const ghlResponse = await fetch(MEDICARE_GHL_WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(ghlPayload),
      });

      if (!ghlResponse.ok) {
        console.warn('⚠️ GHL webhook returned non-OK status:', ghlResponse.status);
      } else {
        console.log('✅ GHL webhook sent successfully');
      }
    } catch (ghlError) {
      console.error('❌ GHL webhook error (non-fatal):', ghlError);
      // Don't fail the request if GHL webhook fails
    }

    return createCorsResponse({
      success: true,
      leadId: lead.id,
      contactId: contact.id,
      message: 'Lead submitted successfully'
    });

  } catch (error: any) {
    console.error('❌ Error processing Medicare calculator lead:', error);
    return createCorsResponse(
      { 
        error: 'Failed to process lead submission',
        details: error.message 
      },
      500
    );
  }
}

