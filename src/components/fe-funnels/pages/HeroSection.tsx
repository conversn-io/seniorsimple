'use client';

/**
 * WO-1880 — hero for /fe/lead (LeadLanding). Ported from FET
 * src/components/HeroSection.tsx. The ZIP is handed to the quiz through
 * sessionStorage('landing_zip'), which QuizShell reads.
 *
 * WO-1890: this is the ONLY ZIP input on the /fe/lead path. It is validated on
 * blur (/api/validate-zipcode) and its state rides along, so neither the quiz
 * nor the contact screen asks again. A visitor who taps without a ZIP is asked
 * for it once, on the contact screen.
 */

import { useRef, useState } from 'react';
import Image from 'next/image';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { checkZip, onlyDigits, type FieldCheck } from '@/lib/fe-funnels/validate';
import { FE_LANDING_ZIP_KEY, FE_LANDING_ZIP_STATE_KEY } from '@/components/fe-funnels/LeadCapture';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import { Button } from '@/components/fe-funnels/ui/button';
import { Input } from '@/components/fe-funnels/ui/input';

const TRUST_BADGES = [
  { src: '/fe/seal-pci-dss.avif', alt: 'PCI DSS Secure', w: 97, h: 37 },
  { src: '/fe/seal-sitelock.avif', alt: 'SiteLock Protected', w: 105, h: 40 },
  { src: '/fe/seal-tcpa.avif', alt: 'TCPA Compliant', w: 97, h: 37 },
];

export default function HeroSection() {
  const { t, go, track } = useFe();
  const [zip, setZip] = useState('');
  const [check, setCheck] = useState<FieldCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const checked = useRef<{ zip: string; p: Promise<FieldCheck> } | null>(null);

  const validate = (raw: string): Promise<FieldCheck> => {
    const clean = onlyDigits(raw);
    if (checked.current?.zip === clean) return checked.current.p;
    setChecking(true);
    const p = checkZip(clean).then((res) => {
      if (checked.current?.zip === clean) {
        setCheck(res);
        setChecking(false);
        track(res.ok ? 'contact_field_valid' : 'contact_field_error', {
          step_key: 'zip',
          field: 'zip',
          placement: 'hero',
          reason: res.reason ?? (res.ok ? 'ok' : 'invalid'),
        });
      }
      return res;
    });
    checked.current = { zip: clean, p };
    return p;
  };

  const handleGetQuotes = async () => {
    const clean = onlyDigits(zip);
    let res: FieldCheck | null = null;
    if (clean) {
      res = await validate(clean);
      if (!res.ok) return; // the message under the field says why
    }
    try {
      if (res?.ok) {
        window.sessionStorage.setItem(FE_LANDING_ZIP_KEY, clean);
        window.sessionStorage.setItem(
          FE_LANDING_ZIP_STATE_KEY,
          JSON.stringify({ state: res.state ?? null, stateName: res.stateName ?? null }),
        );
      } else {
        window.sessionStorage.removeItem(FE_LANDING_ZIP_KEY);
        window.sessionStorage.removeItem(FE_LANDING_ZIP_STATE_KEY);
      }
    } catch {
      /* storage unavailable — the contact screen will ask for ZIP */
    }
    track('cta_click', { cta_type: 'zip_form', placement: 'hero', zip_provided: !!res?.ok });
    go('quote');
  };

  const zipError =
    check && !check.ok
      ? check.reason === 'not_found'
        ? t("We couldn't find that ZIP code.", 'No encontramos ese código postal.')
        : t('Please enter a 5-digit ZIP code.', 'Ingrese un código postal de 5 dígitos.')
      : null;

  return (
    <>
      {/* Neutral top bar */}
      <div className="bg-[var(--fe-alert-bar)] text-[var(--fe-alert-bar-foreground)] py-2 px-4 text-center text-sm font-medium tracking-wide">
        {t('Final expense options for adults 50–85', 'Opciones de gastos finales para adultos de 50 a 85 años')}
      </div>

      <section id="final-expense-hero" className="bg-fe-muted">
        <div className="max-w-[1200px] mx-auto px-4 py-16 md:py-20 grid md:grid-cols-[3fr_2fr] gap-10 items-center">
          {/* Left column */}
          <div className="space-y-6">
            <span className="inline-block text-sm font-semibold tracking-wider uppercase text-fe-secondary">
              {t(
                'Coverage options for ages 50–85 — no medical exam for many plansº',
                'Opciones de cobertura para edades 50–85 — sin examen médico en muchos planesº',
              )}
            </span>

            <h1 className="text-3xl md:text-[2.75rem] font-extrabold leading-tight text-fe-foreground">
              {t(
                <>
                  Give Your Family Peace of Mind About <span className="text-fe-secondary">Funeral Costs</span>
                </>,
                <>
                  Dé a Su Familia Tranquilidad Ante los <span className="text-fe-secondary">Gastos Funerarios</span>
                </>,
              )}
            </h1>

            <p className="text-lg text-fe-muted-foreground leading-relaxed">
              {t(
                <>
                  See your options in minutes — no medical exam for many plans, just a few health questionsº — and
                  plans may start around <span className="font-bold text-fe-foreground">$15/month*</span> for those
                  who qualify.
                </>,
                <>
                  Vea sus opciones en minutos — sin examen médico en muchos planes, solo unas preguntas de saludº — y
                  los planes pueden comenzar alrededor de <span className="font-bold text-fe-foreground">$15/mes*</span>{' '}
                  para quienes califiquen.
                </>,
              )}
            </p>

            {/* ZIP capture form */}
            <form
              className="flex flex-col sm:flex-row gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void handleGetQuotes();
              }}
            >
              <div className="relative w-full sm:w-[60%]">
                <Input
                  id="hero-zip"
                  name="zip"
                  type="text"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={10}
                  value={zip}
                  onChange={(e) => {
                    setZip(e.target.value);
                    setCheck(null);
                  }}
                  onBlur={() => {
                    if (onlyDigits(zip)) void validate(zip);
                  }}
                  aria-invalid={!!zipError}
                  aria-describedby="hero-zip-msg"
                  placeholder={t('ZIP Code', 'Código Postal')}
                  aria-label={t('ZIP Code', 'Código Postal')}
                  className="h-14 text-base rounded-xl pl-4 pr-10 tracking-wider border-2 border-fe-border focus:border-fe-secondary"
                />
                {checking ? (
                  <Loader2 className="absolute right-3 top-7 -translate-y-1/2 h-5 w-5 animate-spin text-fe-muted-foreground" />
                ) : check?.ok ? (
                  <CheckCircle2 className="absolute right-3 top-7 -translate-y-1/2 h-5 w-5 text-fe-icon-positive" />
                ) : null}
                <p id="hero-zip-msg" className="mt-1 min-h-[1rem] text-xs" aria-live="polite">
                  {zipError ? (
                    <span className="text-fe-destructive">{zipError}</span>
                  ) : check?.ok && check.stateName ? (
                    <span className="text-fe-icon-positive">{check.stateName} ✓</span>
                  ) : null}
                </p>
              </div>
              <Button type="submit" variant="cta" className="h-14 text-lg font-bold rounded-xl px-8 w-full sm:w-[40%]">
                {t('Check My Options', 'Ver Mis Opciones')}
              </Button>
            </form>

            {/* Trust badges */}
            <div className="flex items-center gap-4 sm:gap-5 pt-2 flex-wrap">
              {TRUST_BADGES.map((seal) => (
                <img
                  key={seal.alt}
                  src={seal.src}
                  alt={seal.alt}
                  width={seal.w}
                  height={seal.h}
                  loading="lazy"
                  className="h-7 sm:h-10 w-auto object-contain"
                />
              ))}
            </div>
          </div>

          {/* Image (right column on desktop, stacked below on mobile) */}
          <div className="md:flex md:justify-end">
            <Image
              src="/fe/hero-couple.webp"
              alt={t('Happy senior couple embracing outdoors', 'Feliz pareja de adultos mayores abrazándose al aire libre')}
              width={1920}
              height={1071}
              sizes="(min-width: 768px) 448px, 100vw"
              priority
              className="rounded-2xl w-full md:max-w-md h-auto object-cover shadow-lg md:shadow-xl"
            />
          </div>
        </div>
      </section>
    </>
  );
}
