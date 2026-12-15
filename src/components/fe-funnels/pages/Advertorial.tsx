'use client';

/**
 * WO-1880 — /fe/advertorial and /fe/es/advertorial (one bilingual component,
 * ported from FET's Advertorial + AdvertorialES).
 *
 * Result CTA: lead mode → the quote quiz; call mode → tap-to-call (CallLink).
 */

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Info, Loader2, Phone } from 'lucide-react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import BrandMark from '@/components/fe-funnels/BrandMark';
import CallLink from '@/components/fe-funnels/CallLink';
import FeFooter from '@/components/fe-funnels/FeFooter';
import { Button } from '@/components/fe-funnels/ui/button';
import { Progress } from '@/components/fe-funnels/ui/progress';

type Phase = 'quiz' | 'thinking' | 'qualified' | 'dq';
type T = <V>(en: V, es: V) => V;

interface Question {
  key: 'age' | 'existing_policy' | 'interested';
  title: string;
  options: { value: string; label: string }[];
}

function questions(t: T): Question[] {
  return [
    {
      key: 'age',
      title: t('How old are you?', '¿Cuál es su edad?'),
      options: [
        { value: 'under_60', label: t('Under 60', 'Menor de 60') },
        { value: '60-80', label: '60-80' },
        { value: 'over_80', label: t('Over 80', 'Mayor de 80') },
      ],
    },
    {
      key: 'existing_policy',
      title: t('Do you have an existing life insurance policy?', '¿Tiene una póliza de seguro de vida existente?'),
      options: [
        { value: 'yes', label: t('Yes', 'Sí') },
        { value: 'no', label: 'No' },
      ],
    },
    {
      key: 'interested',
      title: t('Are you interested in a final expense plan?', '¿Le interesa un plan de gastos finales?'),
      options: [
        { value: 'yes', label: t('Yes', 'Sí') },
        { value: 'no', label: 'No' },
      ],
    },
  ];
}

function isDq(step: number, value: string): boolean {
  if (step === 0) return value === 'under_60' || value === 'over_80';
  if (step === 1) return value === 'yes';
  if (step === 2) return value === 'no';
  return false;
}

export default function Advertorial() {
  const { t, locale, isLead, track, href } = useFe();
  const QUESTIONS = questions(t);
  const THINKING_MESSAGES = [
    t('Reviewing your answers...', 'Revisando sus respuestas...'),
    t('Looking at plan types...', 'Consultando tipos de planes...'),
    t('Almost done...', 'Casi listo...'),
  ];

  const [phase, setPhase] = useState<Phase>('quiz');
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>(['', '', '']);
  const [thinkingIdx, setThinkingIdx] = useState(0);
  // Date is client-only so server and first client render match.
  const [today, setToday] = useState('');

  useEffect(() => {
    track('page_view', { page_label: 'advertorial' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setToday(
      new Date().toLocaleDateString(locale === 'es' ? 'es-US' : 'en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    );
  }, [locale]);

  // Thinking animation cycle
  useEffect(() => {
    if (phase !== 'thinking') return;
    let done: ReturnType<typeof setTimeout> | undefined;
    const interval = setInterval(() => {
      setThinkingIdx((prev) => {
        if (prev >= THINKING_MESSAGES.length - 1) {
          clearInterval(interval);
          done = setTimeout(() => {
            setPhase('qualified');
            track('advertorial_result', { page_label: 'advertorial', result: 'options_available' });
          }, 800);
          return prev;
        }
        return prev + 1;
      });
    }, 1100);
    return () => {
      clearInterval(interval);
      if (done) clearTimeout(done);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const handleAnswer = useCallback(
    (value: string) => {
      const q = QUESTIONS[step];
      const updated = [...answers];
      updated[step] = value;
      setAnswers(updated);
      track('question_answer', { page_label: 'advertorial', step_name: q.key, answer: value });

      if (isDq(step, value)) {
        track('advertorial_dq', { page_label: 'advertorial', step_name: q.key, answer: value });
        setPhase('dq');
        return;
      }

      if (step < QUESTIONS.length - 1) {
        setStep(step + 1);
      } else {
        track('advertorial_complete', { page_label: 'advertorial' });
        setThinkingIdx(0);
        setPhase('thinking');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [step, answers, track],
  );

  const restart = () => {
    setPhase('quiz');
    setStep(0);
    setAnswers(['', '', '']);
  };

  const progress = phase === 'quiz' ? ((step + 1) / QUESTIONS.length) * 100 : 100;
  const q = QUESTIONS[step];

  return (
    <div className="min-h-screen bg-fe-background text-fe-foreground flex flex-col">
      {/* Advertisement label */}
      <div className="border-b border-fe-border py-1.5 px-3 text-center text-[0.65rem] md:text-[0.8rem] text-fe-muted-foreground">
        <span className="font-bold uppercase tracking-wider text-fe-foreground">{t('Advertisement', 'Anuncio')}</span>
        {' · '}
        {t('Final Expenses', 'Gastos Finales')}
        {today && <> · {today}</>}
      </div>

      <header className="flex justify-center py-2 md:py-3 border-b border-fe-border">
        <BrandMark size="sm" />
      </header>

      <main className="flex-1 max-w-[780px] mx-auto w-full px-3 py-3 md:py-10 space-y-3 md:space-y-6">
        <h1 className="text-[1.2rem] md:text-[2.125rem] font-extrabold leading-[1.15] text-fe-foreground text-center">
          {t(
            "Today you can take a step toward your family's peace of mind in just a few minutes.",
            'Hoy puede dar un paso hacia la tranquilidad de su familia en solo unos minutos.',
          )}
        </h1>

        {/* Byline */}
        <div className="flex items-center justify-center gap-2">
          <div className="h-8 w-8 md:h-10 md:w-10 rounded-full bg-fe-primary flex items-center justify-center text-fe-primary-foreground font-bold text-[0.65rem] md:text-sm">
            SS
          </div>
          <p className="text-[0.7rem] md:text-sm text-fe-muted-foreground">
            {t('By: ', 'Por: ')}
            <span className="font-bold text-fe-foreground">{t('The SeniorSimple Team', 'El Equipo de SeniorSimple')}</span>
          </p>
        </div>

        {/* Family photo */}
        <div className="rounded-xl overflow-hidden max-h-[150px] md:max-h-none">
          <Image
            src="/fe/family-advertorial.jpg"
            alt={t('Happy multi-generational family', 'Familia feliz multigeneracional')}
            width={1920}
            height={1278}
            sizes="(min-width: 800px) 780px, 100vw"
            priority
            className="w-full h-full object-cover"
          />
        </div>

        {/* Quiz / Thinking / Result card */}
        <div className="bg-fe-card border border-fe-border rounded-2xl p-4 md:p-8 shadow-sm">
          {phase === 'quiz' && (
            <div className="space-y-3 md:space-y-5">
              <h2 className="text-base md:text-2xl font-bold text-fe-foreground text-center">{q.title}</h2>
              <p className="text-[0.7rem] md:text-sm text-fe-muted-foreground text-center">
                {t('Question', 'Pregunta')} {step + 1} / {QUESTIONS.length}
              </p>
              <Progress value={progress} className="h-1.5 md:h-2" />
              <div
                className={`grid gap-2 md:gap-3 pt-1 ${q.options.length === 2 ? 'grid-cols-2 max-w-xs mx-auto' : 'grid-cols-3'}`}
              >
                {q.options.map((opt) => (
                  <Button
                    key={opt.value}
                    className="h-11 md:h-14 text-sm md:text-base font-semibold rounded-xl bg-fe-primary text-fe-primary-foreground hover:bg-fe-primary/90"
                    onClick={() => handleAnswer(opt.value)}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {phase === 'thinking' && (
            <div className="flex flex-col items-center gap-4 py-8" aria-live="polite">
              <Loader2 className="h-10 w-10 animate-spin text-fe-primary" />
              <p className="text-lg font-semibold text-fe-foreground">{THINKING_MESSAGES[thinkingIdx]}</p>
            </div>
          )}

          {phase === 'qualified' && (
            <div className="flex flex-col items-center gap-5 py-4">
              <CheckCircle2 className="h-14 w-14 text-fe-cta" />
              <h2 className="text-2xl md:text-3xl font-extrabold text-fe-foreground text-center">
                {t('Thank You', '¡Gracias!')}
              </h2>
              <p className="text-lg text-fe-foreground text-center font-medium">
                {t(
                  'Based on your answers, final expense options may be available for you.',
                  'Según sus respuestas, puede haber opciones de gastos finales disponibles para usted.',
                )}
              </p>

              {isLead ? (
                <Link
                  href={href('quote')}
                  prefetch={false}
                  className="flex items-center justify-center gap-2 w-full max-w-md h-[72px] md:h-[80px] rounded-2xl text-lg md:text-xl font-bold shadow-lg bg-fe-cta text-fe-cta-foreground hover:bg-fe-cta/90 transition-colors"
                >
                  {t('Get My Free Quote', 'Obtener Mi Cotización Gratis')} <ArrowRight className="h-5 w-5" />
                </Link>
              ) : (
                <CallLink
                  placement="advertorial_result"
                  className="flex items-center justify-center gap-2 w-full max-w-md h-[72px] md:h-[80px] rounded-2xl text-lg md:text-xl font-bold shadow-lg bg-fe-cta text-fe-cta-foreground hover:bg-fe-cta/90 transition-colors"
                >
                  {(display) => (
                    <>
                      <Phone className="h-5 w-5" />
                      {t('Call Now', 'Llame Ahora')} — {display}
                    </>
                  )}
                </CallLink>
              )}

              <p className="text-sm text-fe-muted-foreground text-center">
                {isLead
                  ? t('A few more questions, then a licensed agent can review your options. No obligation.', 'Unas preguntas más y un agente licenciado podrá revisar sus opciones. Sin compromiso.')
                  : t('A licensed agent can review your options with you. No obligation.', 'Un agente licenciado puede revisar sus opciones con usted. Sin compromiso.')}
              </p>
            </div>
          )}

          {phase === 'dq' && (
            <div className="flex flex-col items-center gap-4 py-6">
              <Info className="h-12 w-12 text-fe-primary" />
              <h2 className="text-xl font-bold text-fe-foreground text-center">
                {t("We Couldn't Match You Online", 'No Pudimos Encontrarle una Opción en Línea')}
              </h2>
              <p className="text-sm text-fe-muted-foreground text-center max-w-sm">
                {t(
                  "Based on your answers, we're unable to match you with a plan through this page right now.",
                  'Según sus respuestas, no podemos encontrarle un plan a través de esta página en este momento.',
                )}
              </p>
              <Button variant="outline" className="mt-2" onClick={restart}>
                {t('Start Over', 'Comenzar de nuevo')}
              </Button>
              <p className="text-xs text-fe-muted-foreground text-center">
                {t('Prefer to talk? Call ', '¿Prefiere hablar? Llame al ')}
                <CallLink placement="advertorial_dq" className="underline font-semibold text-fe-foreground" />
              </p>
            </div>
          )}
        </div>
      </main>

      <div className="mt-auto">
        <FeFooter />
      </div>
    </div>
  );
}
