'use client';

/**
 * WO-1880 — /fe/burial-chat and /fe/es/burial-chat (one bilingual component,
 * ported from FET's BurialChat + BurialChatES). Also loaded standalone inside
 * the ChatBubble iframe.
 *
 * Lead mode: the qualified step renders <LeadCapture> inline with the chat
 * answers. Call mode: the qualified step is a tap-to-call button (CallLink).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Phone } from 'lucide-react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import BrandMark from '@/components/fe-funnels/BrandMark';
import CallLink from '@/components/fe-funnels/CallLink';
import FeFooter from '@/components/fe-funnels/FeFooter';
import LeadCapture from '@/components/fe-funnels/LeadCapture';

const AGENT_IMG = '/fe/agent-sarah.jpg';

/* ── Types ── */
interface ChatOption {
  value: string;
  label: string;
}

interface ChatMsg {
  type: 'text' | 'options' | 'call' | 'other-options';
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

type StepKey = 'intro' | 'insurance' | 'health' | 'qualified' | 'dq';
type T = <V>(en: V, es: V) => V;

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
    case 'intro':
      return [
        text(t('Hi there! 👋', '¡Hola! 👋'), true),
        text(
          t(
            "I'm Sarah, your SeniorSimple assistant. I help people look into burial coverage options for their families.",
            'Soy Sarah, su asistente de SeniorSimple. Ayudo a las personas a conocer opciones de cobertura funeraria para sus familias.',
          ),
        ),
        text(t('Are you between 50 and 75 years old?', '¿Tiene entre 50 y 75 años?')),
        options([
          { value: '50-75', label: t("Yes, I'm 50-75", 'Sí, tengo entre 50-75') },
          { value: 'outside_range', label: t("No, I'm not in that range", 'No, no estoy en ese rango') },
        ]),
      ];
    case 'insurance':
      return [
        text(
          t(
            'Please confirm that you do not already have life insurance or a final expense plan?',
            'Por favor confirme que no tiene actualmente un seguro de vida o un plan de gastos finales.',
          ),
          true,
        ),
        options([
          { value: 'no_coverage', label: t("No, I don't have coverage", 'No, no tengo cobertura') },
          { value: 'has_coverage', label: t('Yes, I already have coverage', 'Sí, ya tengo cobertura') },
        ]),
      ];
    case 'health':
      return [
        text(
          t(
            'Thank you! One more quick question — do you have any serious health conditions that would prevent you from getting coverage?',
            '¡Gracias! Una última pregunta rápida — ¿tiene alguna condición de salud grave que le impida obtener cobertura?',
          ),
          true,
        ),
        options([
          { value: 'yes', label: t('Yes', 'Sí') },
          { value: 'no', label: 'No' },
        ]),
      ];
    case 'qualified': {
      const intro = text(
        t(
          'Thank you! Based on your answers, burial coverage of up to <strong>$25,000*</strong> may be available to you.',
          '¡Gracias! Según sus respuestas, puede haber cobertura funeraria de hasta <strong>$25,000*</strong> disponible para usted.',
        ),
        true,
      );
      return isLead
        ? [
            intro,
            text(
              t(
                'Tell me where a licensed agent can reach you with your <strong>free quote</strong>. There is no obligation.',
                'Dígame dónde puede contactarle un agente licenciado con su <strong>cotización gratis</strong>. Sin compromiso.',
              ),
            ),
          ]
        : [
            intro,
            text(
              t(
                'Call now to speak with a licensed agent and get your <strong>free quote</strong>. There is no obligation.',
                'Llame ahora para hablar con un agente licenciado y obtener su <strong>cotización gratis</strong>. Sin compromiso.',
              ),
            ),
            { type: 'call', show: false, loading: true },
          ];
    }
    case 'dq':
      return [
        text(
          t(
            "Thank you. Based on your answers, we can't match you with an option through this online chat.",
            'Gracias. Según sus respuestas, no podemos encontrarle una opción a través de este chat en línea.',
          ),
          true,
        ),
        isLead
          ? text(
              t(
                'You may still have options — you can look at other final expense choices below.',
                'Es posible que aún tenga opciones — puede ver otras opciones de gastos finales a continuación.',
              ),
            )
          : text(
              t(
                'However, a licensed agent may still be able to help. Call to discuss your options.',
                'Sin embargo, un agente licenciado aún podría ayudarle. Llame para hablar de sus opciones.',
              ),
            ),
        { type: isLead ? 'other-options' : 'call', show: false, loading: true },
      ];
  }
}

function nextStep(step: StepKey, value: string): StepKey | null {
  if (step === 'intro') return value === '50-75' ? 'insurance' : 'dq';
  if (step === 'insurance') return value === 'no_coverage' ? 'health' : 'dq';
  if (step === 'health') return value === 'no' ? 'qualified' : 'dq';
  return null;
}

function calcTypingDelay(s?: string) {
  if (!s) return 700;
  const words = s.trim().split(' ').length;
  const delay = (words / 120) * 60000 * 0.7;
  return Math.min(Math.max(delay, 700), 2800);
}

export default function BurialChat() {
  const { t, isLead, track, href } = useFe();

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
  const nextId = useRef(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const answered = useRef<Set<number>>(new Set());

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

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
    },
    [t, isLead, reveal],
  );

  useEffect(() => {
    track('page_view', { page_label: 'burial_chat' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const iv = setInterval(() => {
      setLoadingIdx((prev) => Math.min(prev + 1, LOADING_MESSAGES.length - 1));
    }, 800);
    const start = setTimeout(() => {
      clearInterval(iv);
      setLoading(false);
      pushAgent('intro');
    }, 800 * LOADING_MESSAGES.length);
    return () => {
      clearInterval(iv);
      clearTimeout(start);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const id = setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 120);
    return () => clearTimeout(id);
  }, [chat]);

  function handleAnswer(entry: ChatEntry, opt: ChatOption) {
    if (!entry.step || answered.current.has(entry.id)) return;
    answered.current.add(entry.id);

    const userEntry: ChatEntry = {
      id: nextId.current++,
      sender: 'user',
      messages: [{ type: 'text', text: opt.label, show: true, loading: false }],
    };

    track('chat_answer', { page_label: 'burial_chat', step: entry.step, answer: opt.value });
    setAnswers((prev) => ({ ...prev, [entry.step as string]: opt.value }));

    const next = nextStep(entry.step, opt.value);
    if (!next) {
      setChat((prev) => [...prev, userEntry]);
      return;
    }
    if (next === 'qualified') track('chat_qualified', { page_label: 'burial_chat' });
    if (next === 'dq') track('chat_dq', { page_label: 'burial_chat', step: entry.step });
    pushAgent(next, [userEntry]);
  }

  const qualifiedReady = chat.some((e) => e.step === 'qualified' && e.messages.every((m) => !m.loading));

  const ctaCls =
    'flex items-center justify-center gap-2 w-full text-sm font-bold text-fe-cta-foreground bg-fe-cta hover:bg-fe-cta/90 rounded-full py-2.5 px-5 transition-all hover:-translate-y-0.5 hover:shadow-md';

  return (
    <div className="min-h-screen bg-fe-background text-fe-foreground flex flex-col">
      {/* Neutral top bar */}
      <div className="bg-fe-alert-bar text-fe-alert-bar-foreground py-2 px-4 text-center text-sm font-medium">
        {t('Burial coverage options for adults 50–75', 'Opciones de cobertura funeraria para adultos de 50 a 75 años')}
      </div>

      {/* Call mode: helpline bar */}
      {!isLead && (
        <div className="bg-fe-primary py-1.5 px-4 text-center text-fe-primary-foreground">
          <p className="text-sm lg:text-base font-semibold">
            {t('Speak with a licensed agent:', 'Hable con un agente licenciado:')}{' '}
            <CallLink placement="burial_chat_header" className="underline underline-offset-2" />
          </p>
        </div>
      )}

      <header className="flex justify-center py-3">
        <BrandMark />
      </header>

      <div className="max-w-3xl mx-auto px-4">
        <div className="pb-3 text-center">
          <p className="text-xl lg:text-2xl font-bold">
            <span className="text-fe-primary underline decoration-fe-primary decoration-2 underline-offset-4">
              {t('Adults 50-75', 'Adultos de 50-75')}
            </span>
            {t(' May Qualify For Up To ', ' Pueden Calificar Para Hasta ')}
            <span className="text-fe-cta">$25,000*</span>
            {t(' In Burial Coverage', ' En Cobertura Funeraria')}
          </p>
          <p className="mt-1 text-xs text-fe-muted-foreground">
            {t('*For those who qualify. Amounts vary by age, health, state and carrier.', '*Para quienes califiquen. Los montos varían según la edad, la salud, el estado y la compañía.')}
          </p>
        </div>

        <div className="bg-fe-muted border-l-4 border-fe-primary p-4 mb-4 rounded-r-lg">
          <p className="text-sm text-fe-foreground">
            {t('Funeral costs can run ', 'Los costos funerarios pueden llegar a ')}
            <strong>{t('$10,000 or more', '$10,000 o más')}</strong>
            {t(
              ' in many states. Burial coverage can help your family cover them. No medical exam for many plans — just a few health questions.º',
              ' en muchos estados. La cobertura funeraria puede ayudar a su familia a cubrirlos. Muchos planes no requieren examen médico — solo unas preguntas de salud.º',
            )}
          </p>
        </div>
      </div>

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
                                <CallLink placement={entry.step === 'dq' ? 'burial_chat_dq' : 'burial_chat_qualified'} className={ctaCls}>
                                  {(display) => (
                                    <>
                                      <Phone className="h-4 w-4" />
                                      {t(`Call ${display} Now`, `Llamar al ${display} Ahora`)}
                                    </>
                                  )}
                                </CallLink>
                              ) : msg.type === 'other-options' ? (
                                <div className="space-y-2">
                                  <Link href={href('lead')} prefetch={false} target="_top" className={ctaCls}>
                                    {t('See Other Options', 'Ver Otras Opciones')} <ArrowRight className="h-4 w-4" />
                                  </Link>
                                  <p className="text-xs text-center text-fe-muted-foreground">
                                    {t('Prefer to talk? Call ', '¿Prefiere hablar? Llame al ')}
                                    <CallLink placement="burial_chat_dq" className="underline font-semibold text-fe-foreground" />
                                  </p>
                                </div>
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
              {isLead && qualifiedReady && (
                <div className="rounded-xl border border-fe-border bg-fe-background p-4 animate-fe-fade-in">
                  <LeadCapture compact answers={answers} extra={{ funnel: 'burial_chat' }} />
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
