'use client';

/**
 * WO-1890 — the code entry that takes the submit button's place on the
 * contact screen (RateRoots HELOC method). No route change, no modal.
 * 6 digits, autocomplete=one-time-code, submits itself at 6. Resend after
 * 30 s. After 3 wrong codes it hands off to a call.
 */

import { useEffect, useRef, useState } from 'react';
import { Loader2, Phone } from 'lucide-react';
import CallLink from './CallLink';
import { useFe } from './FeFunnelProvider';

export const OTP_RESEND_SECONDS = 30;
export const OTP_MAX_ATTEMPTS = 3;

interface Props {
  phoneDisplay: string;
  sending: boolean;
  sendError: boolean;
  verifying: boolean;
  error: string | null;
  attempts: number;
  /** ms epoch of the last send, for the resend timer. */
  sentAt: number;
  onVerify: (code: string) => void;
  onResend: () => void;
}

export default function InlineOtp(props: Props) {
  const { t } = useFe();
  const [code, setCode] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const locked = props.attempts >= OTP_MAX_ATTEMPTS;

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  // A wrong code clears the box for the next try.
  useEffect(() => {
    if (props.error) setCode('');
  }, [props.error, props.attempts]);

  const left = Math.max(0, OTP_RESEND_SECONDS - Math.floor((now - props.sentAt) / 1000));

  const onChange = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 6);
    setCode(d);
    if (d.length === 6 && !props.verifying && !locked) props.onVerify(d);
  };

  if (locked) {
    return (
      <div className="space-y-3 text-center animate-fe-fade-in" role="alert">
        <p className="text-sm font-semibold">
          {t("That code didn't work. A licensed agent can help you by phone.", 'Ese código no funcionó. Un agente licenciado puede ayudarle por teléfono.')}
        </p>
        <CallLink
          placement="otp_fallback"
          className="flex items-center justify-center h-14 text-lg rounded-xl gap-2 w-full bg-fe-cta text-fe-cta-foreground hover:bg-fe-cta/90 font-bold transition-colors"
        >
          {(display) => (
            <>
              <Phone className="h-5 w-5" /> {t('Call', 'Llamar')} {display}
            </>
          )}
        </CallLink>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border-2 border-fe-secondary/40 bg-fe-muted/50 p-4 animate-fe-fade-in">
      <div className="text-center space-y-1">
        <label htmlFor="fe-otp" className="block text-base font-semibold">
          {t('Enter the 6-digit code we texted to', 'Ingrese el código de 6 dígitos que enviamos a')}{' '}
          <span className="whitespace-nowrap">{props.phoneDisplay}</span>
        </label>
        <p className="text-xs text-fe-muted-foreground">
          {props.sending
            ? t('Sending your code…', 'Enviando su código…')
            : t('Wrong number? Just edit it above.', '¿Número equivocado? Edítelo arriba.')}
        </p>
      </div>

      <input
        ref={inputRef}
        id="fe-otp"
        name="one-time-code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        value={code}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!props.error}
        aria-describedby={props.error ? 'fe-otp-error' : undefined}
        className="h-14 w-full rounded-xl border-2 border-fe-border bg-fe-card text-center text-2xl font-bold tracking-[0.5em] focus:border-fe-secondary focus:outline-none"
        placeholder="••••••"
      />

      {props.verifying && (
        <p className="flex items-center justify-center gap-2 text-sm text-fe-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {t('Checking…', 'Verificando…')}
        </p>
      )}
      {props.error && (
        <p id="fe-otp-error" role="alert" className="text-sm text-center text-fe-destructive">
          {props.error}
        </p>
      )}
      {props.sendError && (
        <p role="alert" className="text-sm text-center text-fe-destructive">
          {t("We couldn't send a code. Tap Resend, or call us.", 'No pudimos enviar el código. Toque Reenviar o llámenos.')}
        </p>
      )}

      <div className="text-center text-sm">
        {left > 0 && !props.sendError ? (
          <span className="text-fe-muted-foreground">
            {t('Resend code in', 'Reenviar código en')} {left}s
          </span>
        ) : (
          <button type="button" onClick={props.onResend} className="font-semibold text-fe-secondary underline underline-offset-2">
            {t('Resend code', 'Reenviar código')}
          </button>
        )}
      </div>
    </div>
  );
}
