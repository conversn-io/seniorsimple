'use client';

/**
 * WO-1880 — /fe/chat and /fe/es/chat. Ported from FET's ChatFunnel.
 *
 * Lead mode: the final step renders <LeadCapture> inline with the chat answers.
 * Call mode: the final step is a tap-to-call button (CallLink).
 *
 * WO-1890: the questions use the quiz's canonical schema (step keys = the
 * canonical answer keys): 3-option health (serious → the quiz's health DQ),
 * the quiz's coverage buckets, and age bands in place of "older than 55?"
 * (Under 50 → the existing soft exit). Each screen logs `step_view`, each
 * answer one `question_answer`.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Phone } from 'lucide-react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import BrandMark from '@/components/fe-funnels/BrandMark';
import CallLink from '@/components/fe-funnels/CallLink';
import FeFooter from '@/components/fe-funnels/FeFooter';
import LeadCapture from '@/components/fe-funnels/LeadCapture';
import { canonicalizeAnswers, canonicalValue, type CanonicalKey } from '@/lib/fe-funnels/schema';

const AGENT_IMG = '/fe/agent-sarah.jpg';

/* ── Types ── */
interface ChatOption {
  value: string;
  label: string;
}

interface ChatMsg {
  type: 'text' | 'options' | 'call';
  /** Static, trusted copy only (may contain <strong>/<br/>). */
  text?: string;
  options?: ChatOption[];
  show: boolean;
  loading: boolean;
}

interface ChatEntry {
  id: number;
  step?: StepKey;
  sender: 'agent' | 'user';
  messages: ChatMsg[];
}

type QuestionStep = 'coverage_purpose' | 'tobacco_use' | 'health_tier' | 'insurance_stage' | 'coverage_amount_range' | 'age_range';
type StepKey = QuestionStep | 'qualified' | 'health_dq';
const QUESTION_STEPS: QuestionStep[] = ['coverage_purpose', 'tobacco_use', 'health_tier', 'insurance_stage', 'coverage_amount_range', 'age_range'];
type T = <V>(en: V, es: V) => V;

/* ── Typing dots ── */
function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-2 h-2 rounded-full bg-fe-muted-foreground/40 animate-bounce"
          style={{ animationDelay: `${i * 0.15}s`, animationDuration: '0.6s' }}
        />
      ))}
    </span>
  );
}

const text = (s: string, show = false): ChatMsg => ({ type: 'text', text: s, show, loading: true });
const options = (opts: ChatOption[]): ChatMsg => ({ type: 'options', options: opts, show: false, loading: true });

/* ── Message script ── */
function buildStep(step: StepKey, t: T, isLead: boolean): ChatMsg[] {
  switch (step) {
    case 'coverage_purpose':
      return [
        text(t("Hi! I'm Sarah, your SeniorSimple assistant. 👋", '¡Hola! Soy Sarah, su asistente de SeniorSimple. 👋'), true),
        text(
          t(
            "I'll ask a few quick questions so a licensed agent can help you review your options.",
            'Le haré unas preguntas rápidas para que un agente licenciado pueda ayudarle a revisar sus opciones.',
          ),
        ),
        text(t('What would you like coverage for?', '¿Para qué le gustaría tener cobertura?')),
        options([
          { value: 'family', label: t('My family', 'Mi familia') },
          { value: 'mortgage', label: t('My mortgage', 'Mi hipoteca') },
          { value: 'end_of_life', label: t('End of life', 'Gastos al final de la vida') },
        ]),
      ];
    case 'tobacco_use':
      return [
        text(t('Understood. And do you smoke?', 'Entendido. ¿Usted fuma?'), true),
        options([
          { value: 'yes', label: t('Yes', 'Sí') },
          { value: 'no', label: 'No' },
        ]),
      ];
    case 'health_tier':
      return [
        text(t('Got it. How would you describe your health?', 'Entendido. ¿Cómo describiría su salud?'), true),
        options([
          { value: 'healthy', label: t('No major health issues', 'Sin problemas de salud importantes') },
          { value: 'moderate', label: t('Some conditions (e.g., diabetes, high blood pressure)', 'Algunas condiciones (p. ej., diabetes, presión alta)') },
          { value: 'serious', label: t('Serious conditions (e.g., on oxygen, hospice, recent cancer treatment)', 'Condiciones graves (p. ej., oxígeno, hospicio, tratamiento reciente de cáncer)') },
        ]),
      ];
    case 'health_dq':
      return [
        text(
          t(
            "Thank you for sharing. With serious conditions, the plans we review online usually aren't the right fit.",
            'Gracias por compartirlo. Con condiciones graves, los planes que revisamos en línea normalmente no son la mejor opción.',
          ),
          true,
        ),
        text(
          t(
            'A licensed agent can talk through other options with you by phone, at no cost.',
            'Un agente licenciado puede revisar otras opciones con usted por teléfono, sin costo.',
          ),
        ),
        { type: 'call', show: false, loading: true },
      ];
    case 'insurance_stage':
      return [
        text(t('What stage are you at with life insurance?', '¿En qué etapa está con su seguro de vida?'), true),
        options([
          { value: 'has_coverage', label: t('I already have coverage', 'Ya tengo cobertura') },
          { value: 'no_coverage', label: t("I don't yet have any coverage", 'Todavía no tengo cobertura') },
        ]),
      ];
    case 'coverage_amount_range':
      return [
        text(t('How much coverage are you thinking about?', '¿Cuánta cobertura está considerando?'), true),
        options([
          { value: '5000-15000', label: '$5,000 – $15,000' },
          { value: '15000-30000', label: '$15,000 – $30,000' },
          { value: '30000-50000', label: '$30,000 – $50,000' },
        ]),
      ];
    case 'age_range':
      return [
        text(t('And how old are you?', '¿Y qué edad tiene?'), true),
        options([
          { value: '50-59', label: '50–59' },
          { value: '60-69', label: '60–69' },
          { value: '70-79', label: '70–79' },
          { value: '80_plus', label: '80+' },
          { value: 'under_50', label: t('Under 50', 'Menos de 50') },
        ]),
      ];
    case 'qualified':
      return isLead
        ? [
            text(
              t(
                'Thank you! Based on your answers, final expense options may be available for you.',
                '¡Gracias! Según sus respuestas, puede haber opciones de gastos finales disponibles para usted.',
              ),
              true,
            ),
            text(
              t(
                'Tell me where a licensed agent can reach you with your <strong>free quote</strong>. There is no obligation.',
                'Dígame dónde puede contactarle un agente licenciado con su <strong>cotización gratis</strong>. Sin compromiso.',
              ),
            ),
          ]
        : [
            text(
              t(
                'Thank you! Based on your answers, final expense options may be available for you.',
                '¡Gracias! Según sus respuestas, puede haber opciones de gastos finales disponibles para usted.',
              ),
              true,
            ),
            text(
              t(
                'Call now to speak with a licensed agent and get your <strong>free quote</strong>. There is no obligation.',
                'Llame ahora para hablar con un agente licenciado y obtener su <strong>cotización gratis</strong>. Sin compromiso.',
              ),
            ),
            { type: 'call', show: false, loading: true },
          ];
  }
}

const NEXT_STEP: Partial<Record<StepKey, StepKey>> = {
  coverage_purpose: 'tobacco_use',
  tobacco_use: 'health_tier',
  health_tier: 'insurance_stage',
  insurance_stage: 'coverage_amount_range',
  coverage_amount_range: 'age_range',
  age_range: 'qualified',
};

/* ── Helper ── */
function calcTypingDelay(s?: string) {
  if (!s) return 700;
  const words = s.trim().split(' ').length;
  const delay = (words / 120) * 60000 * 0.7;
  return Math.min(Math.max(delay, 700), 2800);
}

/* ── Page component ── */
export default function ChatFunnel() {
  const { t, isLead, track, go, ready } = useFe();

  const LOADING_MESSAGES = [
    t('Getting things ready...', 'Preparando todo...'),
    t('Checking options in your state...', 'Verificando opciones en su estado...'),
    t('Preparing a few quick questions...', 'Preparando unas preguntas rápidas...'),
  ];

  const [loading, setLoading] = useState(true);
  const [loadingIdx, setLoadingIdx] = useState(0);
  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const bottomRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const formScrolled = useRef(false);
  const nextId = useRef(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const answered = useRef<Set<number>>(new Set());
  const stepShownAt = useRef<number>(Date.now());
  const pendingView = useRef<StepKey | null>(null);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);

  // Clear pending timers on unmount.
  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  /* Reveal an agent entry's messages one by one with typing delays. */
  const reveal = useCallback(
    (entry: ChatEntry) => {
      const msgs = entry.messages;
      let delay = 700;
      for (let i = 0; i < msgs.length; i++) {
        later(() => {
          setChat((prev) =>
            prev.map((e) =>
              e.id !== entry.id
                ? e
                : {
                    ...e,
                    messages: e.messages.map((m, j) =>
                      j === i ? { ...m, loading: false } : j === i + 1 ? { ...m, show: true } : m,
                    ),
                  },
            ),
          );
        }, delay);
        const nextMsg = msgs[i + 1];
        delay += nextMsg && nextMsg.type !== 'text' ? 10 : calcTypingDelay(msgs[i].text) + 350;
      }
    },
    [later],
  );

  const pushAgent = useCallback(
    (step: StepKey, extra: ChatEntry[] = []) => {
      const entry: ChatEntry = { id: nextId.current++, step, sender: 'agent', messages: buildStep(step, t, isLead) };
      setChat((prev) => [...prev, ...extra, entry]);
      reveal(entry);
      stepShownAt.current = Date.now();
      if ((QUESTION_STEPS as StepKey[]).includes(step)) pendingView.current = step;
    },
    [t, isLead, reveal],
  );

  // One step_view per question, logged once the flags/params are ready.
  useEffect(() => {
    const step = pendingView.current;
    if (!ready || !step) return;
    pendingView.current = null;
    track('step_view', {
      step_number: QUESTION_STEPS.indexOf(step as QuestionStep) + 1,
      step_key: step,
      step_count: QUESTION_STEPS.length,
    });
  });

  // Page view on mount
  useEffect(() => {
    track('page_view', { page_label: 'chat' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Loading rotation → start chat
  useEffect(() => {
    const iv = setInterval(() => {
      setLoadingIdx((prev) => Math.min(prev + 1, LOADING_MESSAGES.length - 1));
    }, 800);
    const start = setTimeout(() => {
      clearInterval(iv);
      setLoading(false);
      pushAgent('coverage_purpose');
    }, 800 * LOADING_MESSAGES.length);
    return () => {
      clearInterval(iv);
      clearTimeout(start);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const qualifiedReady = chat.some((e) => e.step === 'qualified' && e.messages.every((m) => !m.loading));
  const showForm = isLead && qualifiedReady;

  // Auto-scroll on chat changes, until the contact form is up. After that
  // nothing moves the page, so typing or opening the keyboard can't jump it.
  useEffect(() => {
    if (showForm) return;
    const id = setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 120);
    return () => clearTimeout(id);
  }, [chat, showForm]);

  // When the form appears, bring its top (not its bottom) into view, ~16px
  // below the screen edge. Scrolling to the bottom hid the name/ZIP fields
  // above a 560px in-app-browser screen (WO-1914).
  useEffect(() => {
    if (!showForm || formScrolled.current) return;
    const id = setTimeout(() => {
      const el = formRef.current;
      if (!el) return;
      formScrolled.current = true;
      const top = el.getBoundingClientRect().top + window.scrollY - 16;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 120);
    return () => clearTimeout(id);
  }, [showForm]);

  /* Handle an answer button */
  function handleAnswer(entry: ChatEntry, opt: ChatOption) {
    if (!entry.step || answered.current.has(entry.id)) return;
    answered.current.add(entry.id);

    const userEntry: ChatEntry = {
      id: nextId.current++,
      sender: 'user',
      messages: [{ type: 'text', text: opt.label, show: true, loading: false }],
    };

    const step = entry.step as QuestionStep;
    track('question_answer', {
      page_label: 'chat',
      step_number: QUESTION_STEPS.indexOf(step) + 1,
      step_key: step,
      answer: canonicalValue(step as CanonicalKey, opt.value),
      answer_label: opt.label,
      ms_on_step: Date.now() - stepShownAt.current,
      step_count: QUESTION_STEPS.length,
    });
    setAnswers((prev) => ({ ...prev, [step]: opt.value }));

    // Serious health → the quiz's health DQ: a call option, no lead.
    if (step === 'health_tier' && opt.value === 'serious') {
      track('dq', { reason: 'high_risk_health', step_key: step, step_number: QUESTION_STEPS.indexOf(step) + 1 });
      pushAgent('health_dq', [userEntry]);
      return;
    }

    // Under 50 → the existing soft exit (the general lead page).
    if (step === 'age_range' && opt.value === 'under_50') {
      track('dq', { reason: 'under_50', step_key: step, step_number: QUESTION_STEPS.indexOf(step) + 1 });
      setChat((prev) => [...prev, userEntry]);
      later(() => go('lead'), 2000);
      return;
    }

    const next = NEXT_STEP[entry.step];
    if (!next) {
      setChat((prev) => [...prev, userEntry]);
      return;
    }
    if (next === 'qualified') track('chat_qualified', { page_label: 'chat' });
    pushAgent(next, [userEntry]);
  }

  return (
    <div className="min-h-screen bg-fe-background text-fe-foreground flex flex-col">
      {/* Neutral top bar */}
      <div className="bg-fe-alert-bar text-fe-alert-bar-foreground py-2 px-4 text-center text-sm font-medium">
        {t('Final expense coverage options for adults 50+', 'Opciones de seguro de gastos finales para adultos de 50+')}
      </div>

      {/* Call mode: helpline bar */}
      {!isLead && (
        <div className="bg-fe-primary py-1.5 px-4 text-center text-fe-primary-foreground">
          <p className="text-sm lg:text-base font-semibold">
            {t('Speak with a licensed agent:', 'Hable con un agente licenciado:')}{' '}
            <CallLink placement="chat_header" className="underline underline-offset-2" />
          </p>
        </div>
      )}

      <header className="flex justify-center py-3">
        <BrandMark />
      </header>

      {/* Tagline */}
      <div className="pb-3 px-4 text-center">
        <p className="max-w-3xl mx-auto text-xl lg:text-2xl font-bold">
          {t('Adults 50+ May Qualify For Up To ', 'Los Adultos de 50+ Pueden Calificar Para Hasta ')}
          <span className="text-fe-cta">$25,000*</span>
          {t(' In Final Expense Coverage', ' En Cobertura de Gastos Finales')}
        </p>
        <p className="mt-1 text-xs text-fe-muted-foreground">
          {t('*For those who qualify. Amounts vary by age, health, state and carrier.', '*Para quienes califiquen. Los montos varían según la edad, la salud, el estado y la compañía.')}
        </p>
      </div>

      {/* Info box */}
      <div className="bg-fe-muted border-l-4 border-fe-primary p-4 mx-4 sm:mx-auto mb-4 max-w-3xl rounded-r-lg">
        <p className="text-sm text-fe-foreground">
          {t('Funeral costs can run ', 'Los costos funerarios pueden llegar a ')}
          <strong>{t('$10,000 or more', '$10,000 o más')}</strong>
          {t(
            ' in many states. A final expense policy can help your family cover them. No medical exam for many plans — just a few health questions.º',
            ' en muchos estados. Una póliza de gastos finales puede ayudar a su familia a cubrirlos. Muchos planes no requieren examen médico — solo unas preguntas de salud.º',
          )}
        </p>
      </div>

      {/* Main content */}
      <div className="flex-1 px-3 pb-10">
        {loading ? (
          <div className="mt-10 flex items-center justify-center">
            <div className="text-center">
              <svg className="mx-auto w-20 h-20 animate-spin text-fe-muted fill-fe-primary" viewBox="0 0 100 101" xmlns="http://www.w3.org/2000/svg" aria-hidden>
                <path d="M100 50.59C100 78.2 77.61 100.59 50 100.59S0 78.2 0 50.59 22.39.59 50 .59s50 22.38 50 50z" fill="currentColor" />
                <path d="M93.97 39.04c2.42-.64 3.89-3.13 3.04-5.49a50.07 50.07 0 0 0-56.27-32.28c-2.47.41-3.92 2.92-3.28 5.35.64 2.42 3.12 3.85 5.6 3.48a40.07 40.07 0 0 1 45.05 25.51c.9 2.34 3.44 3.81 5.86 3.43z" fill="currentFill" />
              </svg>
              <p className="mt-5 font-bold text-fe-primary text-sm" aria-live="polite">
                {LOADING_MESSAGES[loadingIdx]}
              </p>
            </div>
          </div>
        ) : (
          <div className="max-w-md mx-auto bg-fe-card rounded-lg shadow-sm border border-fe-border">
            {/* Agent header */}
            <div className="flex items-center justify-center gap-3 p-4">
              <div className="relative flex-shrink-0">
                <img src={AGENT_IMG} alt="Sarah" width={48} height={48} className="w-12 h-12 rounded-full object-cover" />
                <span className="absolute -top-1 -right-2 inline-flex rounded-full h-4 w-4 bg-green-500 border-2 border-fe-card" />
              </div>
              <div className="text-sm font-semibold">
                Sarah
                <br />
                <span className="text-xs text-fe-muted-foreground font-normal">
                  {t('Your SeniorSimple assistant', 'Su asistente de SeniorSimple')}
                </span>
              </div>
            </div>

            {/* Messages */}
            <div className="pb-6 px-3 space-y-4" aria-live="polite">
              {chat.map((entry) => (
                <div key={entry.id}>
                  {entry.sender === 'agent' ? (
                    <div className="flex items-end gap-2 w-5/6">
                      <img src={AGENT_IMG} alt="Sarah" width={32} height={32} className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
                      <div className="space-y-2">
                        {entry.messages.map((msg, mi) =>
                          msg.show ? (
                            <div key={mi} className="bg-fe-muted p-3 rounded-lg shadow-sm w-fit">
                              {msg.loading ? (
                                <TypingDots />
                              ) : msg.type === 'text' ? (
                                <p className="text-sm" dangerouslySetInnerHTML={{ __html: msg.text || '' }} />
                              ) : msg.type === 'options' ? (
                                <div className="space-y-2">
                                  {msg.options?.map((opt) => (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      onClick={() => handleAnswer(entry, opt)}
                                      disabled={entry.step !== undefined && answers[entry.step] !== undefined}
                                      className="w-full text-sm font-bold text-fe-primary-foreground bg-fe-primary hover:bg-fe-primary/90 disabled:opacity-60 rounded-full py-2 px-5 transition-all hover:-translate-y-0.5 hover:shadow-md"
                                    >
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                              ) : msg.type === 'call' ? (
                                <CallLink
                                  placement={entry.step === 'health_dq' ? 'chat_dq' : 'chat_qualified'}
                                  className="flex items-center justify-center gap-2 w-full text-sm font-bold text-fe-cta-foreground bg-fe-cta hover:bg-fe-cta/90 rounded-full py-2.5 px-5 transition-all hover:-translate-y-0.5 hover:shadow-md"
                                >
                                  {(display) => (
                                    <>
                                      <Phone className="h-4 w-4" />
                                      {t(`Call ${display} Now`, `Llamar al ${display} Ahora`)}
                                    </>
                                  )}
                                </CallLink>
                              ) : null}
                            </div>
                          ) : null,
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-end gap-2">
                      <div className="space-y-2">
                        {entry.messages.map((msg, mi) =>
                          msg.show ? (
                            <div key={mi} className="bg-fe-primary/10 p-3 rounded-lg shadow-sm w-fit ml-auto">
                              <p className="text-sm">{msg.text}</p>
                            </div>
                          ) : null,
                        )}
                      </div>
                      <div className="w-8 h-8 rounded-full bg-fe-muted flex-shrink-0 flex items-center justify-center text-[10px] font-bold text-fe-muted-foreground">
                        {t('You', 'Usted')}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {/* Lead mode: contact step inline, right under Sarah's last message. */}
              {showForm && (
                <div ref={formRef} className="rounded-xl border border-fe-border bg-fe-background p-4 animate-fe-fade-in">
                  <LeadCapture
                    compact
                    title={t('Last step: where should we send your options?', 'Último paso: ¿a dónde enviamos sus opciones?')}
                    answers={{ ...canonicalizeAnswers(answers) }}
                    extra={{ funnel: 'chat' }}
                  />
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>
        )}
      </div>

      <FeFooter />
    </div>
  );
}
