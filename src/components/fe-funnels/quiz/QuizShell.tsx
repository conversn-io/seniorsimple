'use client';

/**
 * /fe/quote — the FET pre-qual quiz (WO-1880 port, reshaped by WO-1890).
 *
 * Lead mode: questions → ONE contact screen (LeadCapture: name, ZIP only if
 *            not already known, phone, email, TCPA) → /quote/calculating.
 * Call mode: questions → name → ZIP (skipped when the hero already has it)
 *            → /quote/calculating → thank-you (dial). Otherwise unchanged.
 *
 * The checking-account question sits behind NEXT_PUBLIC_FE_ASK_CHECKING (off
 * at launch; ?checking=1 restores the step and its DQ). When it is off the
 * payload carries checking_account: null — never a default.
 *
 * Every screen logs one `step_view`; every answer one `question_answer`
 * (canonical step_key + answer, the label shown, ms on step). DQ answers end
 * on a soft-exit/call screen, log `dq` and never reach the lead pipeline.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Phone } from 'lucide-react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import BrandMark from '@/components/fe-funnels/BrandMark';
import CallLink from '@/components/fe-funnels/CallLink';
import FeFooter from '@/components/fe-funnels/FeFooter';
import LanguageSwitcher from '@/components/fe-funnels/LanguageSwitcher';
import LeadCapture, { FE_ANSWERS_KEY, readLandingZip } from '@/components/fe-funnels/LeadCapture';
import StickyCta from '@/components/fe-funnels/StickyCta';
import { Progress } from '@/components/fe-funnels/ui/progress';
import { ageRangeFromBirthYear, canonicalizeAnswers, canonicalValue, type CanonicalKey } from '@/lib/fe-funnels/schema';
import StepCoveragePurpose from './steps/StepCoveragePurpose';
import StepDateOfBirth from './steps/StepDateOfBirth';
import StepSmoker from './steps/StepSmoker';
import StepHealthTier from './steps/StepHealthTier';
import StepCoverageAmount from './steps/StepCoverageAmount';
import StepInsuranceStage from './steps/StepInsuranceStage';
import StepCheckingAccount from './steps/StepCheckingAccount';
import StepName from './steps/StepName';
import StepZipCode from './steps/StepZipCode';

/** Raw values as the step components emit them. */
export interface QuizAnswers {
  coveragePurpose: string;
  dateOfBirth: string;
  smoker: string;
  healthTier: string;
  coverageAmount: string;
  insuranceStage: string;
  checkingAccount: string;
  firstName: string;
  lastName: string;
  zipCode: string;
}

type QuestionKey = 'coveragePurpose' | 'dateOfBirth' | 'smoker' | 'healthTier' | 'coverageAmount' | 'insuranceStage' | 'checkingAccount';
type StepId = QuestionKey | 'name' | 'zipCode' | 'contact';

/** Quiz step → canonical step_key. */
const STEP_KEY: Record<StepId, string> = {
  coveragePurpose: 'coverage_purpose',
  dateOfBirth: 'age_range',
  smoker: 'tobacco_use',
  healthTier: 'health_tier',
  coverageAmount: 'coverage_amount_range',
  insuranceStage: 'insurance_stage',
  checkingAccount: 'checking_account',
  name: 'name',
  zipCode: 'zip',
  contact: 'contact',
};

const EMPTY: QuizAnswers = {
  coveragePurpose: '',
  dateOfBirth: '',
  smoker: '',
  healthTier: '',
  coverageAmount: '',
  insuranceStage: '',
  checkingAccount: '',
  firstName: '',
  lastName: '',
  zipCode: '',
};

/** The text the visitor tapped (answer_label), EN / ES. */
const LABELS: Partial<Record<QuestionKey, Record<string, [string, string]>>> = {
  coveragePurpose: {
    family: ['Protect my family from funeral costs', 'Proteger a mi familia de gastos funerarios'],
    mortgage: ['Leave money for loved ones', 'Dejar dinero para mis seres queridos'],
    end_of_life: ['Cover burial & final expenses', 'Cubrir entierro y gastos finales'],
  },
  smoker: { Yes: ['Yes', 'Sí'], No: ['No', 'No'] },
  healthTier: {
    healthy: ['No major health issues', 'Sin problemas de salud importantes'],
    moderate: ['Some conditions', 'Algunas condiciones'],
    serious: ['Serious conditions', 'Condiciones graves'],
  },
  coverageAmount: {
    '5000-15000': ['$5,000 – $15,000', '$5,000 – $15,000'],
    '15000-30000': ['$15,000 – $30,000', '$15,000 – $30,000'],
    '30000-50000': ['$30,000 – $50,000', '$30,000 – $50,000'],
  },
  insuranceStage: {
    'has-coverage': ['I already have coverage', 'Ya tengo cobertura'],
    'no-coverage': ["I don't yet have any coverage", 'Todavía no tengo cobertura'],
  },
  checkingAccount: { yes: ['Yes', 'Sí'], no: ['No', 'No'] },
};

function labelFor(field: QuestionKey, raw: string, t: (en: string, es: string) => string): string {
  if (field === 'dateOfBirth') return raw.slice(0, 4);
  const pair = LABELS[field]?.[raw];
  return pair ? t(pair[0], pair[1]) : raw;
}

function canonicalFor(field: QuestionKey, raw: string): string | null {
  if (field === 'dateOfBirth') return ageRangeFromBirthYear(parseInt(raw.slice(0, 4), 10));
  return canonicalValue(STEP_KEY[field] as CanonicalKey, raw);
}

export default function QuizShell() {
  const fe = useFe();
  const { t, isLead, ready, askChecking } = fe;
  const [answers, setAnswers] = useState<QuizAnswers>(EMPTY);
  const [stepIdx, setStepIdx] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [heroZip, setHeroZip] = useState<string | null>(null);
  const completing = useRef(false);
  const stepShownAt = useRef<number>(Date.now());

  // The /fe/lead hero's ZIP, when there is one, is the only ZIP input on that path.
  useEffect(() => {
    const z = readLandingZip();
    if (z) {
      setHeroZip(z.zip);
      setAnswers((a) => ({ ...a, zipCode: a.zipCode || z.zip }));
    }
  }, []);

  const steps = useMemo<StepId[]>(() => {
    const q: StepId[] = ['coveragePurpose', 'dateOfBirth', 'smoker', 'healthTier', 'coverageAmount', 'insuranceStage'];
    if (askChecking) q.push('checkingAccount');
    if (isLead) return [...q, 'contact'];
    return heroZip ? [...q, 'name'] : [...q, 'name', 'zipCode'];
  }, [askChecking, isLead, heroZip]);

  const stepCount = steps.length;
  const step = Math.min(stepIdx, stepCount - 1);
  const stepId = steps[step];

  useEffect(() => {
    fe.track('page_view', { page_label: 'quiz' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // One step_view per screen, once the flags are read (so step_count is right).
  useEffect(() => {
    if (!ready) return;
    stepShownAt.current = Date.now();
    if (stepId === 'contact') return; // LeadCapture logs contact_view
    fe.track('step_view', { step_number: step + 1, step_key: STEP_KEY[stepId], step_count: stepCount });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, step, stepId]);

  const advance = useCallback(() => {
    setDirection('forward');
    setStepIdx((s) => Math.min(s + 1, stepCount - 1));
  }, [stepCount]);

  const back = useCallback(() => {
    setDirection('back');
    setStepIdx((s) => Math.max(0, s - 1));
  }, []);

  const logAnswer = useCallback(
    (stepKey: string, answer: string | null, label: string | null) => {
      fe.track('question_answer', {
        step_number: step + 1,
        step_key: stepKey,
        answer,
        answer_label: label,
        ms_on_step: Date.now() - stepShownAt.current,
        step_count: stepCount,
      });
    },
    [fe, step, stepCount],
  );

  /** Canonical answers; checking_account is null unless the question was asked. */
  const canonical = useCallback(
    (a: QuizAnswers) =>
      canonicalizeAnswers({
        coverage_purpose: a.coveragePurpose,
        dateOfBirth: a.dateOfBirth,
        tobacco_use: a.smoker,
        health_tier: a.healthTier,
        coverage_amount_range: a.coverageAmount,
        insurance_stage: a.insuranceStage,
        ...(askChecking && a.checkingAccount ? { checking_account: a.checkingAccount } : {}),
      }),
    [askChecking],
  );

  const answer = useCallback(
    (field: QuestionKey, value: string) => {
      const next = { ...answers, [field]: value };
      setAnswers(next);
      logAnswer(STEP_KEY[field], canonicalFor(field, value), labelFor(field, value, t));
      if (steps[step + 1] === 'contact') {
        fe.track('quiz_complete', { answers: canonical(next), step_count: stepCount });
      }
      advance();
    },
    [advance, answers, canonical, fe, logAnswer, step, stepCount, steps, t],
  );

  const dq = useCallback(
    (field: QuestionKey, value: string, reason: string) => {
      logAnswer(STEP_KEY[field], canonicalFor(field, value), labelFor(field, value, t));
      fe.track('dq', { reason, step_key: STEP_KEY[field], step_number: step + 1 });
    },
    [fe, logAnswer, step, t],
  );

  /* ---- call mode: name (+ ZIP), then calculating ---- */

  const completeCall = useCallback(
    (final: QuizAnswers) => {
      if (completing.current) return;
      completing.current = true;
      const c = canonical(final);
      fe.track('quiz_complete', { answers: c, step_count: stepCount });
      try {
        window.sessionStorage.setItem(
          FE_ANSWERS_KEY,
          JSON.stringify({ ...c, firstName: final.firstName, zipCode: final.zipCode, coverageAmount: final.coverageAmount, mode: fe.mode }),
        );
      } catch {
        /* non-fatal */
      }
      fe.go('quote/calculating');
    },
    [canonical, fe, stepCount],
  );

  const onName = useCallback(
    (firstName: string, lastName: string) => {
      const final = { ...answers, firstName, lastName };
      setAnswers(final);
      // Never put the visitor's name in the ledger.
      logAnswer('name', '[provided]', null);
      if (steps[step + 1] === 'zipCode') advance();
      else completeCall(final);
    },
    [advance, answers, completeCall, logAnswer, step, steps],
  );

  const onZip = useCallback(
    (zipCode: string) => {
      const final = { ...answers, zipCode };
      setAnswers(final);
      logAnswer('zip', zipCode, zipCode);
      completeCall(final);
    },
    [answers, completeCall, logAnswer],
  );

  const progress = ((step + 1) / stepCount) * 100;
  const transition = direction === 'forward' ? 'animate-fe-slide-in-right' : 'animate-fe-slide-in-left';
  const showPhone = !isLead && step >= 4;

  return (
    <div className="min-h-screen bg-fe-background flex flex-col">
      <header className="sticky top-0 z-40 border-b border-fe-border bg-fe-card px-4 py-3">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <BrandMark />
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            {showPhone && (
              <CallLink
                placement="quiz_header"
                className="inline-flex items-center justify-center gap-2 border-2 border-fe-cta text-fe-cta font-semibold rounded-full text-sm hover:bg-fe-cta hover:text-fe-cta-foreground transition-colors h-10 w-10 md:w-auto md:h-9 md:px-4 md:py-1.5 animate-fe-fade-in"
                aria-label={t('Call a licensed agent', 'Llame a un agente licenciado')}
              >
                {(display) => (
                  <>
                    <Phone className="h-5 w-5 md:h-3.5 md:w-3.5" />
                    <span className="hidden md:inline">{display}</span>
                  </>
                )}
              </CallLink>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-xl mx-auto w-full px-4 pt-3">
        <div className="flex items-center gap-3">
          <Progress value={progress} className="h-2 flex-1" />
          <span className="text-xs font-medium text-fe-muted-foreground whitespace-nowrap">
            {t('Step', 'Paso')} {step + 1} {t('of', 'de')} {stepCount}
          </span>
        </div>
      </div>

      <main className="flex-1 flex items-start justify-center px-4 pt-4 pb-32">
        <div key={stepId} className={`w-full max-w-xl ${transition}`}>
          {stepId === 'coveragePurpose' && (
            <StepCoveragePurpose value={answers.coveragePurpose} onNext={(v) => answer('coveragePurpose', v)} />
          )}
          {stepId === 'dateOfBirth' && (
            <StepDateOfBirth value={answers.dateOfBirth} onNext={(v) => answer('dateOfBirth', v)} onBack={back} />
          )}
          {stepId === 'smoker' && <StepSmoker value={answers.smoker} onNext={(v) => answer('smoker', v)} onBack={back} />}
          {stepId === 'healthTier' && (
            <StepHealthTier
              value={answers.healthTier}
              onNext={(v) => answer('healthTier', v)}
              onBack={back}
              onDQ={() => dq('healthTier', 'serious', 'high_risk_health')}
            />
          )}
          {stepId === 'coverageAmount' && (
            <StepCoverageAmount value={answers.coverageAmount} onNext={(v) => answer('coverageAmount', v)} onBack={back} />
          )}
          {stepId === 'insuranceStage' && (
            <StepInsuranceStage value={answers.insuranceStage} onNext={(v) => answer('insuranceStage', v)} onBack={back} />
          )}
          {stepId === 'checkingAccount' && (
            <StepCheckingAccount
              value={answers.checkingAccount}
              onNext={(v) => answer('checkingAccount', v)}
              onBack={back}
              onDQ={() => dq('checkingAccount', 'no', 'no_checking_account')}
            />
          )}
          {stepId === 'name' && <StepName firstName={answers.firstName} lastName={answers.lastName} onNext={onName} onBack={back} />}
          {stepId === 'zipCode' && <StepZipCode value={answers.zipCode} onNext={onZip} onBack={back} />}
          {stepId === 'contact' && (
            <div className="px-2">
              <LeadCapture
                answers={{ ...canonical(answers), birth_year: answers.dateOfBirth.slice(0, 4) || null }}
                knownZip={heroZip ?? undefined}
                title={t('Last step: where should we send your options?', 'Último paso: ¿a dónde enviamos sus opciones?')}
                next="quote/calculating"
              />
              <button type="button" onClick={back} className="mt-3 w-full text-sm text-fe-muted-foreground underline">
                {t('Back', 'Atrás')}
              </button>
            </div>
          )}
        </div>
      </main>

      <FeFooter />
      {showPhone && <StickyCta alwaysVisible placement="quiz_sticky" />}
    </div>
  );
}
