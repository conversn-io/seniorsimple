'use client';

/**
 * WO-1880 — port of FET src/pages/ThankYou.tsx.
 *
 * Call mode: the page's job is the call, so the DNI number is the primary CTA
 * (+ sticky bar). Lead mode: the request is already in, so the page confirms
 * it and offers the call as a secondary option.
 *
 * Removed from FET as non-compliant / not ours: the 1:59 "agent available"
 * countdown + auto-redirect (fabricated urgency), the "1 in 3 families" fear
 * banner and "waiting could mean higher premiums" line, Trustpilot/Google
 * star ratings and "50,000+ Americans" (FET's numbers, not SeniorSimple's),
 * and "your lowest rates are ready" (no quote exists yet).
 */

import { useEffect, useState } from 'react';
import { Check, Phone } from 'lucide-react';
import BrandMark from '../BrandMark';
import CallLink from '../CallLink';
import FeFooter from '../FeFooter';
import StickyCta from '../StickyCta';
import { useFe } from '../FeFunnelProvider';
import { FE_ANSWERS_KEY } from '../LeadCapture';
import { stateFromZip } from '@/lib/zip-to-state';

interface StoredAnswers {
  firstName?: string;
  zipCode?: string;
  coverageAmount?: string;
}

function coverageLabel(raw?: string): string | null {
  if (!raw) return null;
  if (raw.startsWith('$')) return raw;
  const top = raw.includes('-') ? raw.split('-')[1] : raw.replace(/\D/g, '');
  const n = Number(top);
  return Number.isFinite(n) && n > 0 ? `$${n.toLocaleString('en-US')}` : null;
}

export default function ThankYou() {
  const { t, isLead, track } = useFe();
  const [answers, setAnswers] = useState<StoredAnswers>({});

  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem(FE_ANSWERS_KEY);
      if (stored) setAnswers(JSON.parse(stored));
    } catch {
      /* noop */
    }
    track('page_view', { page: 'thank_you' });
    track('thank_you_view');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const firstName = answers.firstName?.trim() || '';
  const state = stateFromZip(answers.zipCode)?.stateName ?? null;
  const coverage = coverageLabel(answers.coverageAmount);

  const headline = isLead
    ? t('Thanks — your request is in', 'Gracias — recibimos su solicitud')
    : coverage
      ? t(`Let's review your ${coverage} coverage options`, `Revisemos sus opciones de cobertura de ${coverage}`)
      : t("Let's review your coverage options", 'Revisemos sus opciones de cobertura');

  const sub = isLead
    ? t(
        'A licensed insurance agent will contact you shortly at the number you gave us to go over options and pricing. There is no obligation.',
        'Un agente de seguros licenciado se comunicará con usted pronto al número que nos dio para revisar opciones y precios. No hay ninguna obligación.',
      )
    : state
      ? t(
          `A licensed agent can walk you through plans available in ${state} and what they would cost.`,
          `Un agente licenciado puede explicarle los planes disponibles en ${state} y cuánto costarían.`,
        )
      : t(
          'A licensed agent can walk you through the plans available to you and what they would cost.',
          'Un agente licenciado puede explicarle los planes disponibles para usted y cuánto costarían.',
        );

  return (
    <div className="min-h-screen flex flex-col bg-fe-background">
      <header className="border-b border-fe-border bg-fe-card px-4 py-3">
        <div className="max-w-[620px] mx-auto flex items-center justify-center">
          <BrandMark size="sm" />
        </div>
      </header>

      <main className="flex-1 flex items-start justify-center px-4 md:px-6 pt-6 pb-28">
        <div className="w-full max-w-[620px]">
          <div className="space-y-5 rounded-2xl bg-fe-card shadow-sm border border-fe-border p-[clamp(22px,4vw,36px)]">
            <div className="flex items-center justify-center gap-2 text-fe-cta">
              <Check className="h-5 w-5" aria-hidden />
              <span className="text-base font-bold">{t('Request Received', 'Solicitud Recibida')}</span>
            </div>

            <h1 className="text-center font-extrabold leading-[1.1] text-fe-secondary text-[clamp(28px,5.5vw,44px)]">
              {firstName ? `${firstName}, ` : ''}
              {headline}
            </h1>

            <p className="text-center text-fe-muted-foreground font-medium leading-relaxed max-w-md mx-auto text-[clamp(15px,2vw,17px)]">
              {sub}
            </p>

            {/* Agent module (D4: "Sarah" persona approved). */}
            <div className="grid grid-cols-[88px_1fr] gap-3 items-center rounded-xl bg-fe-muted p-4">
              <img
                src="/fe/agent-sarah.jpg"
                alt={t('Sarah, your SeniorSimple assistant', 'Sarah, su asistente de SeniorSimple')}
                width={88}
                height={88}
                className="w-[88px] h-[88px] rounded-xl object-cover border-2 border-fe-border"
              />
              <div>
                <p className="italic text-[15px] leading-[1.45] text-fe-secondary">
                  “
                  {t(
                    `Hi ${firstName || 'there'}, a licensed agent will walk you through your options in just a few minutes.`,
                    `Hola${firstName ? ` ${firstName}` : ''}, un agente licenciado le explicará sus opciones en pocos minutos.`,
                  )}
                  ”
                </p>
                <p className="mt-1 text-sm font-bold text-fe-secondary">
                  Sarah M.{' '}
                  <span className="font-medium text-fe-muted-foreground">· {t('SeniorSimple Assistant', 'Asistente de SeniorSimple')}</span>
                </p>
              </div>
            </div>

            {isLead ? (
              <div className="text-center space-y-2">
                <p className="text-sm text-fe-muted-foreground">
                  {t(
                    "Prefer to talk now? You don't have to wait for us to call:",
                    '¿Prefiere hablar ahora? No tiene que esperar nuestra llamada:',
                  )}
                </p>
                <CallLink
                  placement="thank_you_secondary"
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-fe-primary px-5 py-3 font-bold text-fe-primary hover:bg-fe-primary/5 transition-colors"
                >
                  {(display) => (
                    <>
                      <Phone className="h-4 w-4" aria-hidden />
                      {t('Call', 'Llamar al')} {display}
                    </>
                  )}
                </CallLink>
              </div>
            ) : (
              <>
                <CallLink
                  id="thankyou-cta"
                  placement="thank_you_primary"
                  className="flex flex-col items-center justify-center w-full rounded-2xl font-extrabold bg-fe-cta text-fe-cta-foreground hover:bg-fe-cta/90 transition-colors h-[clamp(80px,10vw,92px)] shadow-md"
                >
                  {(display) => (
                    <>
                      <span className="flex items-center gap-2 md:gap-3 text-[15px] md:text-xl">
                        <Phone className="h-5 w-5 md:h-6 md:w-6 shrink-0" aria-hidden />
                        <span>{t('Call Now to Review Your Options', 'Llame Ahora para Revisar sus Opciones')}</span>
                      </span>
                      <span className="text-sm md:text-base font-semibold opacity-90 mt-0.5">{display}</span>
                    </>
                  )}
                </CallLink>
                <p className="text-center text-sm text-fe-muted-foreground">
                  {t(
                    "You'll speak with a licensed agent who will review your options and pricing — no obligation.",
                    'Hablará con un agente licenciado que revisará sus opciones y precios — sin compromiso.',
                  )}
                </p>
              </>
            )}

            <div className="space-y-3 pt-4 border-t border-fe-border">
              <div>
                <p className="text-sm font-semibold text-fe-secondary">{t('Is this really free?', '¿Esto es realmente gratis?')}</p>
                <p className="text-sm text-fe-muted-foreground">
                  {t(
                    "Yes — there's no cost or obligation to speak with an agent.",
                    'Sí — no hay costo ni obligación de hablar con un agente.',
                  )}
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-fe-secondary">{t('Do I need a medical exam?', '¿Necesito un examen médico?')}</p>
                <p className="text-sm text-fe-muted-foreground">
                  {t(
                    'Many final expense plans do not require a medical exam. Health questions and eligibility vary by plan.',
                    'Muchos planes de gastos finales no requieren examen médico. Las preguntas de salud y la elegibilidad varían según el plan.',
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <FeFooter />
      {!isLead && <StickyCta triggerId="thankyou-cta" placement="thank_you_sticky" />}
    </div>
  );
}
