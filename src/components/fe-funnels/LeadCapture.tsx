'use client';

/**
 * WO-1880 / WO-1890 — the ONE contact screen for every /fe/* funnel in lead
 * mode: first name, last name, ZIP (only if not already known), phone, email,
 * then the TCPA text directly above the button (ss-fe-funnels-v1).
 *
 *  - Autofill-friendly: autocomplete tokens on every input, no keystroke
 *    masking; the phone is formatted on blur.
 *  - Fast validation: each field is checked on blur, in parallel, ~1.5 s
 *    budget. Only a bad format blocks; API failures let the lead through.
 *    Submit shows every field error at once.
 *  - OTP variant (flag): the code entry replaces the button on this same
 *    screen; the code is sent in parallel with the pending-lead write.
 *
 * Submits through the existing SeniorSimple FE lead path (lib/fe-funnels/lead).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Lock } from 'lucide-react';
import { feConsentText } from '@/lib/fe-funnels/config';
import { fireFePixel } from '@/lib/fe-funnels/client';
import { submitFeLead, type FeLeadResult } from '@/lib/fe-funnels/lead';
import {
  checkEmail,
  checkName,
  checkPhone,
  checkZip,
  emailFormatOk,
  formatPhone,
  onlyDigits,
  phoneDigits,
  phoneFormatOk,
  zipFormatOk,
  type FieldCheck,
  type FieldName,
} from '@/lib/fe-funnels/validate';
import { useTrustedForm } from '@/hooks/useTrustedForm';
import { useFe } from './FeFunnelProvider';
import InlineOtp, { OTP_MAX_ATTEMPTS } from './InlineOtp';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

export const FE_ANSWERS_KEY = 'fe_quiz_answers';
/** Set by the /fe/lead hero; the only ZIP input on that path. */
export const FE_LANDING_ZIP_KEY = 'landing_zip';
export const FE_LANDING_ZIP_STATE_KEY = 'landing_zip_state';

export interface LeadCaptureProps {
  /** Canonical answers (legacy keys are mapped too). */
  answers: Record<string, unknown>;
  /** Page-specific data kept on the lead as-is (not an answer). */
  extra?: Record<string, unknown>;
  /** A dollar figure from a page with no coverage bucket (the calculator). */
  coverageNumber?: number | null;
  /** A ZIP the funnel already has. Falls back to the /fe/lead hero's ZIP. */
  knownZip?: string;
  title?: string;
  subtitle?: string;
  /** Where to go after a successful submit (a /fe slug). */
  next?: string;
  compact?: boolean;
}

type Values = Record<FieldName, string>;
type KnownZip = { zip: string; state: string | null; stateName: string | null };
const EMPTY: Values = { first_name: '', last_name: '', zip: '', phone: '', email: '' };

const AUTOFILL_WINDOW_MS = 100;

export function readLandingZip(): KnownZip | null {
  try {
    const zip = window.sessionStorage.getItem(FE_LANDING_ZIP_KEY) || '';
    if (!zipFormatOk(zip)) return null;
    const raw = window.sessionStorage.getItem(FE_LANDING_ZIP_STATE_KEY);
    const st = raw ? JSON.parse(raw) : null;
    return { zip, state: st?.state ?? null, stateName: st?.stateName ?? null };
  } catch {
    return null;
  }
}

export default function LeadCapture(props: LeadCaptureProps) {
  const fe = useFe();
  const { t } = fe;

  // ZIP known before this screen? Decided once, in the browser.
  const [known, setKnown] = useState<KnownZip | null | undefined>(undefined);
  useEffect(() => {
    if (props.knownZip && zipFormatOk(props.knownZip)) {
      const fromHero = readLandingZip();
      const z = onlyDigits(props.knownZip);
      setKnown(fromHero && fromHero.zip === z ? fromHero : { zip: z, state: null, stateName: null });
    } else {
      setKnown(readLandingZip());
    }
  }, [props.knownZip]);
  const askZip = known === null;

  const [values, setValues] = useState<Values>(EMPTY);
  const valuesRef = useRef(values);
  valuesRef.current = values;
  const [checks, setChecks] = useState<Partial<Record<FieldName, FieldCheck>>>({});
  const [shown, setShown] = useState<Partial<Record<FieldName, boolean>>>({});
  const [checking, setChecking] = useState<Partial<Record<FieldName, boolean>>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const inflight = useRef<Partial<Record<FieldName, Promise<FieldCheck>>>>({});
  const checkedValue = useRef<Partial<Record<FieldName, string>>>({});
  const lastInput = useRef<Partial<Record<FieldName, number>>>({});
  const autofillReported = useRef(false);
  // First focus per field (WO-1914): separates "never tapped" from "tapped and quit".
  const focused = useRef<Set<FieldName>>(new Set());

  // OTP variant state
  const [otpStage, setOtpStage] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpSendError, setOtpSendError] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpAttempts, setOtpAttempts] = useState(0);
  const [otpSentAt, setOtpSentAt] = useState(0);
  const leadPromise = useRef<Promise<FeLeadResult> | null>(null);
  const otpPhone = useRef('');
  const prewarmed = useRef(false);

  useTrustedForm({ enabled: true });

  const buttonLabel = t('Get My Free Quote', 'Obtener Mi Cotización Gratis');
  const consentText = feConsentText(fe.locale, buttonLabel);

  const fieldsShown = useMemo<FieldName[]>(
    () => ['first_name', 'last_name', ...(askZip ? (['zip'] as FieldName[]) : []), 'phone', 'email'],
    [askZip],
  );

  const viewLogged = useRef(false);
  useEffect(() => {
    if (known === undefined || viewLogged.current) return;
    viewLogged.current = true;
    fe.track('contact_view', { step_key: 'contact', fields_shown: fieldsShown });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known]);

  /* ---------------- checks ---------------- */

  const runCheck = useCallback(
    (field: FieldName, raw: string): Promise<FieldCheck> => {
      const existing = inflight.current[field];
      if (checkedValue.current[field] === raw && existing) return existing;
      checkedValue.current[field] = raw;
      let p: Promise<FieldCheck>;
      if (field === 'first_name' || field === 'last_name') p = Promise.resolve(checkName(raw, field));
      else if (field === 'zip') p = checkZip(raw);
      else if (field === 'phone') p = checkPhone(raw);
      else p = checkEmail(raw);
      inflight.current[field] = p;
      setChecking((c) => ({ ...c, [field]: true }));
      void p.then((res) => {
        if (checkedValue.current[field] !== raw) return; // superseded
        setChecks((c) => ({ ...c, [field]: res }));
        setChecking((c) => ({ ...c, [field]: false }));
        fe.track(res.ok ? 'contact_field_valid' : 'contact_field_error', {
          step_key: 'contact',
          field,
          reason: res.reason ?? (res.ok ? 'ok' : 'invalid'),
        });
      });
      return p;
    },
    [fe],
  );

  function prewarm() {
    if (prewarmed.current) return;
    prewarmed.current = true;
    fetch('/api/fe-funnels/otp', { method: 'GET', cache: 'no-store' }).catch(() => {});
  }

  const setValue = (field: FieldName, v: string) => {
    setValues((prev) => ({ ...prev, [field]: v }));
    if (shown[field]) setShown((s) => ({ ...s, [field]: false }));
    setFormError('');

    // Autofill: 2+ fields filled within 100 ms.
    const now = performance.now();
    lastInput.current[field] = now;
    const recent = (Object.entries(lastInput.current) as Array<[FieldName, number]>)
      .filter(([, ts]) => now - ts <= AUTOFILL_WINDOW_MS)
      .map(([f]) => f);
    if (recent.length >= 2) {
      if (!autofillReported.current) {
        autofillReported.current = true;
        // Report once the burst settles, so every filled field is counted.
        setTimeout(() => {
          const settled = performance.now();
          const fields = (Object.entries(lastInput.current) as Array<[FieldName, number]>)
            .filter(([, ts]) => settled - ts <= AUTOFILL_WINDOW_MS + 200)
            .map(([f]) => f);
          fe.track('contact_autofilled', { step_key: 'contact', fields });
        }, 150);
      }
      // Autofill doesn't blur — check what it filled once state has it.
      setTimeout(() => {
        for (const f of recent) {
          const cur = valuesRef.current[f];
          if (cur) {
            setShown((s) => ({ ...s, [f]: true }));
            void runCheck(f, cur);
          }
        }
      }, 0);
    }

    // OTP: editing the phone hides the code entry (no "change number" screen).
    if (field === 'phone') {
      if (otpStage && phoneDigits(v) !== otpPhone.current) {
        setOtpStage(false);
        setOtpError(null);
        setOtpAttempts(0);
        setBusy(false);
      }
      if (fe.otpOn && onlyDigits(v).length >= 3) prewarm();
    }
  };

  const onBlur = (field: FieldName) => {
    let v = values[field];
    if (field === 'phone' && phoneFormatOk(v)) {
      v = formatPhone(v);
      setValues((prev) => ({ ...prev, phone: v }));
    }
    if (!v.trim()) return; // empty: say so on submit, not on tab-through
    setShown((s) => ({ ...s, [field]: true }));
    void runCheck(field, v);
  };

  /* ---------------- OTP ---------------- */

  const sendCode = useCallback(
    async (phone: string, isResend: boolean) => {
      setOtpSending(true);
      setOtpSendError(false);
      setOtpSentAt(Date.now());
      fe.track(isResend ? 'otp_resend' : 'otp_send', { step_key: 'contact', attempt: otpAttempts });
      try {
        const res = await fetch('/api/fe-funnels/otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'send', phone }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      } catch (err) {
        setOtpSendError(true);
        fe.track('otp_send_error', { step_key: 'contact', error: err instanceof Error ? err.message.slice(0, 80) : 'send_failed' });
      } finally {
        setOtpSending(false);
      }
    },
    [fe, otpAttempts],
  );

  const goNext = useCallback(() => {
    const next = props.next ?? 'quote/thank-you';
    // Inside the same-origin ChatBubble iframe, leave the frame so the
    // thank-you page takes over the whole window.
    if (window.top && window.top !== window.self) {
      try {
        window.top.location.href = fe.href(next);
        return;
      } catch {
        /* cross-origin parent: fall through */
      }
    }
    fe.go(next);
  }, [fe, props.next]);

  const verifyCode = useCallback(
    async (code: string) => {
      setOtpVerifying(true);
      setOtpError(null);
      const attempt = otpAttempts + 1;
      const lead = leadPromise.current ? await leadPromise.current : null;
      let verified = false;
      let locked = false;
      try {
        const res = await fetch('/api/fe-funnels/otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'verify',
            phone: otpPhone.current,
            code,
            leadId: lead?.leadId ?? null,
            eventId: lead?.capiEventId ?? null,
          }),
        });
        const json = await res.json().catch(() => ({}));
        verified = json?.verified === true;
        locked = json?.locked === true;
      } catch {
        verified = false;
      }
      const msSinceSend = otpSentAt ? Date.now() - otpSentAt : null;
      setOtpVerifying(false);

      if (!verified) {
        setOtpAttempts(locked ? OTP_MAX_ATTEMPTS : attempt);
        setOtpError(t("That code doesn't match. Please try again.", 'Ese código no coincide. Inténtelo de nuevo.'));
        fe.track('otp_verify_fail', { step_key: 'contact', attempt, ms_since_send: msSinceSend });
        return;
      }

      // Browser half of Meta Lead — the verify route sent the server half
      // with this same id.
      if (lead?.capiEventId) {
        fireFePixel('Lead', lead.capiEventId, { content_name: fe.funnelType, content_category: 'final_expense' }, fe.isTest);
      }
      fe.track('otp_verify_success', { step_key: 'contact', attempt, ms_since_send: msSinceSend });
      fe.track(lead?.ok ? 'lead_submit' : 'lead_submit_error', {
        step_key: 'contact',
        otp_status: 'verified',
        ...(lead?.ok ? {} : { error: lead?.error ?? 'no_pending_lead' }),
      });
      goNext();
    },
    [fe, goNext, otpAttempts, otpSentAt, t],
  );

  /* ---------------- submit ---------------- */

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || known === undefined) return;

    // 1. Format first, every field at once.
    const v = values;
    const req = (val: string, ok: boolean): FieldCheck =>
      !val.trim() ? { ok: false, reason: 'empty' } : ok ? { ok: true } : { ok: false, reason: 'format' };
    const fmt: Partial<Record<FieldName, FieldCheck>> = {
      first_name: checkName(v.first_name, 'first_name'),
      last_name: checkName(v.last_name, 'last_name'),
      phone: req(v.phone, phoneFormatOk(v.phone)),
      email: req(v.email, emailFormatOk(v.email)),
      ...(askZip ? { zip: req(v.zip, zipFormatOk(v.zip)) } : {}),
    };
    // Keep async results (state, hints, not-found) where the value hasn't changed.
    const merged = { ...fmt };
    for (const f of fieldsShown) {
      const prev = checks[f];
      if (fmt[f]?.ok && prev && checkedValue.current[f] === v[f]) merged[f] = prev;
    }
    setChecks(merged);
    setShown(Object.fromEntries(fieldsShown.map((f) => [f, true])));
    const failing = fieldsShown.filter((f) => !merged[f]?.ok);
    if (failing.length) {
      for (const f of failing) {
        fe.track('contact_field_error', { step_key: 'contact', field: f, reason: merged[f]?.reason ?? 'invalid', on: 'submit' });
      }
      setFormError(t('Please fix the highlighted fields.', 'Corrija los campos marcados.'));
      document.getElementById(`fe-${failing[0]}`)?.focus();
      return;
    }

    setBusy(true);
    setFormError('');

    // 2. ZIP → state (finishes the blur check, ≤1.5 s). A ZIP that isn't
    //    real blocks; a slow or failed lookup doesn't.
    let zip = known?.zip ?? onlyDigits(v.zip);
    let state = known?.state ?? null;
    let stateName = known?.stateName ?? null;
    if (askZip) {
      const zc = await runCheck('zip', v.zip);
      if (!zc.ok) {
        setChecks((c) => ({ ...c, zip: zc }));
        setShown((s) => ({ ...s, zip: true }));
        setFormError(t('Please fix the highlighted fields.', 'Corrija los campos marcados.'));
        setBusy(false);
        return;
      }
      zip = onlyDigits(v.zip);
      state = zc.state ?? null;
      stateName = zc.stateName ?? null;
    }

    const phone = phoneDigits(v.phone);
    const first = v.first_name.trim();
    const last = v.last_name.trim();
    const email = v.email.trim();
    const pending = fe.otpOn;

    try {
      // Read by Calculating / ThankYou (browser only, never the ledger).
      window.sessionStorage.setItem(
        FE_ANSWERS_KEY,
        JSON.stringify({
          ...props.answers,
          firstName: first,
          zipCode: zip,
          coverageAmount: props.answers.coverage_amount_range ?? undefined,
          mode: 'lead',
        }),
      );
    } catch {
      /* non-fatal */
    }

    fe.track('lead_submit_attempt', { step_key: 'contact', otp_status: pending ? 'pending' : 'none' });
    const leadCall = submitFeLead({
      firstName: first,
      lastName: last,
      email,
      phone,
      zipCode: zip,
      state,
      stateName,
      answers: props.answers,
      extra: props.extra,
      coverageNumber: props.coverageNumber ?? null,
      consentText,
      slug: fe.slug || 'root',
      funnelType: fe.funnelType,
      locale: fe.locale,
      params: fe.params,
      isTest: fe.isTest,
      variant: fe.variant,
      assignment: fe.assignment,
      otpStatus: pending ? 'pending' : 'none',
    });

    if (pending) {
      // The code entry replaces the button now; the SMS and the pending-lead
      // write run in parallel behind it.
      otpPhone.current = phone;
      setOtpAttempts(0);
      setOtpError(null);
      setOtpStage(true);
      leadPromise.current = leadCall;
      void sendCode(phone, false);
      void leadCall.then((r) => {
        fe.track(r.ok ? 'lead_pending' : 'lead_submit_error', {
          step_key: 'contact',
          otp_status: 'pending',
          ...(r.ok ? {} : { error: r.error }),
        });
      });
      return;
    }

    const result = await leadCall;
    fe.track(result.ok ? 'lead_submit' : 'lead_submit_error', {
      step_key: 'contact',
      otp_status: 'none',
      ...(result.ok ? {} : { error: result.error }),
    });
    // A failed submit still lands on the thank-you page (same as the live
    // FE quiz) — the visitor can call, and the error is in the ledger.
    goNext();
  };

  /* ---------------- render ---------------- */

  const fieldError = (f: FieldName): string | null => {
    const c = checks[f];
    if (!shown[f] || !c || c.ok) return null;
    switch (f) {
      case 'first_name':
        return t('Please enter your first name.', 'Ingrese su nombre.');
      case 'last_name':
        return t('Please enter your last name.', 'Ingrese su apellido.');
      case 'zip':
        return c.reason === 'not_found'
          ? t("We couldn't find that ZIP code.", 'No encontramos ese código postal.')
          : t('Please enter a 5-digit ZIP code.', 'Ingrese un código postal de 5 dígitos.');
      case 'phone':
        return t('Please enter a 10-digit phone number.', 'Ingrese un número de teléfono de 10 dígitos.');
      case 'email':
        return t('Please enter a valid email address.', 'Ingrese un correo electrónico válido.');
    }
  };

  const fieldProps = (f: FieldName) => {
    const err = fieldError(f);
    return {
      id: `fe-${f}`,
      value: values[f],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue(f, e.target.value),
      onBlur: () => onBlur(f),
      onFocus: () => {
        if (f === 'phone' && fe.otpOn) prewarm();
        if (focused.current.has(f)) return;
        focused.current.add(f);
        fe.track('contact_field_focus', { step_key: 'contact', field: f });
      },
      'aria-invalid': !!err,
      'aria-describedby': err ? `fe-${f}-msg` : undefined,
      className: `h-12 text-base rounded-xl ${err ? 'border-fe-destructive' : ''}`,
    };
  };

  const msg = (f: FieldName) => {
    const err = fieldError(f);
    if (err) {
      return (
        <p id={`fe-${f}-msg`} className="text-xs text-fe-destructive">
          {err}
        </p>
      );
    }
    const c = checks[f];
    if (f === 'zip' && shown.zip && c?.ok && c.stateName) {
      return (
        <p className="flex items-center gap-1 text-xs text-fe-icon-positive">
          <CheckCircle2 className="h-3.5 w-3.5" /> {c.stateName}
        </p>
      );
    }
    if (f === 'email' && c?.suggestion) {
      const s = c.suggestion;
      return (
        <p className="text-xs text-fe-muted-foreground">
          {t('Did you mean', '¿Quiso decir')}{' '}
          <button
            type="button"
            className="font-semibold text-fe-secondary underline underline-offset-2"
            onClick={() => {
              setValue('email', s);
              setShown((x) => ({ ...x, email: true }));
              void runCheck('email', s);
            }}
          >
            {s}
          </button>
          ?
        </p>
      );
    }
    if ((f === 'phone' || f === 'email') && c?.hint) {
      return (
        <p className="text-xs text-fe-muted-foreground">
          {f === 'phone'
            ? t('Please double-check this number.', 'Verifique este número.')
            : t('Please double-check this email.', 'Verifique este correo.')}
        </p>
      );
    }
    if (checking[f] && shown[f] && (f === 'zip' || f === 'phone' || f === 'email')) {
      return <p className="text-xs text-fe-muted-foreground">{t('Checking…', 'Verificando…')}</p>;
    }
    return null;
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate autoComplete="on">
      {/* TrustedForm: must be uncontrolled, no value attribute. */}
      <input type="hidden" name="xxTrustedFormCertUrl" id="xxTrustedFormCertUrl" />
      <input type="hidden" name="universal_leadid" id="leadid_token" />

      {(props.title || !props.compact) && (
        <div className="text-center space-y-1">
          <h2 className="text-xl md:text-2xl font-semibold">
            {props.title ?? t('Where should a licensed agent reach you?', '¿Dónde puede contactarle un agente licenciado?')}
          </h2>
          <p className="text-sm text-fe-muted-foreground">
            {props.subtitle ??
              t('A licensed agent will review your options with you. No obligation.', 'Un agente licenciado revisará sus opciones con usted. Sin compromiso.')}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="fe-first_name">{t('First name', 'Nombre')}</Label>
          <Input name="firstName" type="text" autoComplete="given-name" autoCapitalize="words" {...fieldProps('first_name')} />
          {msg('first_name')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fe-last_name">{t('Last name', 'Apellido')}</Label>
          <Input name="lastName" type="text" autoComplete="family-name" autoCapitalize="words" {...fieldProps('last_name')} />
          {msg('last_name')}
        </div>
      </div>

      {askZip && (
        <div className="space-y-1.5">
          <Label htmlFor="fe-zip">{t('ZIP code', 'Código postal')}</Label>
          <Input name="zip" type="text" inputMode="numeric" autoComplete="postal-code" maxLength={10} {...fieldProps('zip')} />
          {msg('zip')}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="fe-phone">{t('Phone number', 'Número de teléfono')}</Label>
        <Input
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="(555) 555-5555"
          {...fieldProps('phone')}
        />
        {msg('phone')}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="fe-email">{t('Email', 'Correo electrónico')}</Label>
        <Input
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          {...fieldProps('email')}
        />
        {msg('email')}
      </div>

      {formError && (
        <p role="alert" className="text-sm text-fe-destructive">
          {formError}
        </p>
      )}

      {/* Express written consent — directly above the button, stored verbatim. */}
      <p className="text-[11px] leading-snug text-fe-muted-foreground" data-tf-element-role="consent-language">
        {consentText}
      </p>

      {otpStage ? (
        <InlineOtp
          phoneDisplay={formatPhone(otpPhone.current)}
          sending={otpSending}
          sendError={otpSendError}
          verifying={otpVerifying}
          error={otpError}
          attempts={otpAttempts}
          sentAt={otpSentAt}
          onVerify={verifyCode}
          onResend={() => void sendCode(otpPhone.current, true)}
        />
      ) : (
        <Button type="submit" variant="cta" disabled={busy} className="w-full h-14 text-lg rounded-xl font-bold" data-tf-element-role="submit">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : buttonLabel}
        </Button>
      )}

      <p className="flex items-center justify-center gap-1.5 text-xs text-fe-muted-foreground">
        <Lock className="h-3.5 w-3.5" /> {t('Your information is sent over a secure connection.', 'Su información se envía por una conexión segura.')}
      </p>
    </form>
  );
}
