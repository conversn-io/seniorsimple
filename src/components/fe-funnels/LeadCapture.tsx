'use client';

/**
 * WO-1880 lead mode — the contact step (phone, email, express TCPA consent)
 * shared by the quiz, the chat funnels and /fe/coverage. Submits through the
 * existing SeniorSimple FE lead path (see src/lib/fe-funnels/lead.ts).
 */

import { useState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { feConsentText } from '@/lib/fe-funnels/config';
import { submitFeLead } from '@/lib/fe-funnels/lead';
import { useTrustedForm } from '@/hooks/useTrustedForm';
import { useFe } from './FeFunnelProvider';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

export const FE_ANSWERS_KEY = 'fe_quiz_answers';

export interface LeadCaptureProps {
  answers: Record<string, unknown>;
  firstName?: string;
  lastName?: string;
  zipCode?: string;
  dateOfBirth?: string | null;
  smoker?: string | null;
  coverageAmount?: unknown;
  coveragePurpose?: string | null;
  title?: string;
  subtitle?: string;
  /** Where to go after a successful submit (a /fe slug). */
  next?: string;
  compact?: boolean;
}

const digits = (s: string) => s.replace(/\D/g, '');

function formatPhone(v: string): string {
  const d = digits(v).replace(/^1/, '').slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export default function LeadCapture(props: LeadCaptureProps) {
  const fe = useFe();
  const { t } = fe;
  const [firstName, setFirstName] = useState(props.firstName ?? '');
  const [lastName, setLastName] = useState(props.lastName ?? '');
  const [zip, setZip] = useState(props.zipCode ?? '');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useTrustedForm({ enabled: true });

  const buttonLabel = t('Get My Free Quote', 'Obtener Mi Cotización Gratis');
  const consentText = feConsentText(fe.locale, buttonLabel);
  const askName = !props.firstName || !props.lastName;
  const askZip = !props.zipCode;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const f = firstName.trim();
    const l = lastName.trim();
    const z = digits(zip);
    const p = digits(phone).replace(/^1/, '');
    const em = email.trim();
    if (!f || !l) return setError(t('Please enter your first and last name.', 'Ingrese su nombre y apellido.'));
    if (z.length !== 5) return setError(t('Please enter a valid 5-digit ZIP code.', 'Ingrese un código postal válido de 5 dígitos.'));
    if (p.length !== 10) return setError(t('Please enter a valid 10-digit phone number.', 'Ingrese un número de teléfono válido de 10 dígitos.'));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return setError(t('Please enter a valid email address.', 'Ingrese un correo electrónico válido.'));
    setError('');
    setBusy(true);

    fe.track('lead_submit_attempt', { step_name: 'contact' });
    const result = await submitFeLead({
      firstName: f,
      lastName: l,
      email: em,
      phone: p,
      zipCode: z,
      answers: props.answers,
      dateOfBirth: props.dateOfBirth ?? null,
      smoker: props.smoker ?? null,
      coverageAmount: props.coverageAmount,
      coveragePurpose: props.coveragePurpose ?? null,
      consentText,
      slug: fe.slug || 'root',
      funnelType: fe.funnelType,
      locale: fe.locale,
      params: fe.params,
      isTest: fe.isTest,
    });

    fe.track(result.ok ? 'lead_submit' : 'lead_submit_error', {
      step_name: 'contact',
      ...(result.ok ? {} : { error: result.error }),
    });

    try {
      window.sessionStorage.setItem(
        FE_ANSWERS_KEY,
        JSON.stringify({ ...props.answers, firstName: f, lastName: l, zipCode: z, mode: 'lead', submitted: result.ok }),
      );
    } catch {
      /* non-fatal */
    }

    // A failed submit still lands on the thank-you page (same as the live
    // FE quiz) — the visitor can call, and the error is in the ledger.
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

      {askName && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="fe-first">{t('First name', 'Nombre')}</Label>
            <Input id="fe-first" name="firstName" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} className="h-12 text-base rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fe-last">{t('Last name', 'Apellido')}</Label>
            <Input id="fe-last" name="lastName" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} className="h-12 text-base rounded-xl" />
          </div>
        </div>
      )}

      {askZip && (
        <div className="space-y-1.5">
          <Label htmlFor="fe-zip">{t('ZIP code', 'Código postal')}</Label>
          <Input id="fe-zip" name="zip" inputMode="numeric" autoComplete="postal-code" maxLength={5} value={zip} onChange={(e) => setZip(digits(e.target.value).slice(0, 5))} className="h-12 text-base rounded-xl" />
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="fe-phone">{t('Phone number', 'Número de teléfono')}</Label>
        <Input id="fe-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="(555) 555-5555" className="h-12 text-base rounded-xl" />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="fe-email">{t('Email', 'Correo electrónico')}</Label>
        <Input id="fe-email" name="email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 text-base rounded-xl" />
      </div>

      {error && <p role="alert" className="text-sm text-fe-destructive">{error}</p>}

      {/* Express written consent — directly above the button, stored verbatim. */}
      <p className="text-[11px] leading-snug text-fe-muted-foreground" data-tf-element-role="consent-language">
        {consentText}
      </p>

      <Button type="submit" variant="cta" disabled={busy} className="w-full h-14 text-lg rounded-xl font-bold" data-tf-element-role="submit">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : buttonLabel}
      </Button>

      <p className="flex items-center justify-center gap-1.5 text-xs text-fe-muted-foreground">
        <Lock className="h-3.5 w-3.5" /> {t('Your information is sent over a secure connection.', 'Su información se envía por una conexión segura.')}
      </p>
    </form>
  );
}
