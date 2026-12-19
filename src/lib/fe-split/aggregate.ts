/**
 * WO-1899 — pure aggregation for /admin/fe-split.
 *
 * Input: every `analytics_events` row with event_category = 'fe_funnel' and
 * site_key = seniorsimple.org in the window, plus the `leads` rows for the
 * same window. Output: everything the page renders. No I/O here, so it can be
 * unit-tested and reused by a cron later.
 *
 * Definitions (from the WO):
 *  - A "session" is `session_id` (= fe_sid, carried from /fe/start).
 *  - Experiment sessions are those whose assignment is random or cookie.
 *    override (QA) and direct (no /fe/start) are counted in the health panel.
 *  - Bot `variant_assigned` rows (BOT_UA_RE) are left out of "assigned".
 *  - Test traffic: properties.is_test = true on any event, or the session's
 *    lead has leads.is_test = true.
 */

import { BOT_UA_RE } from '@/lib/fe-funnels/bots';
import { FE_VARIANTS, type FeVariant } from '@/lib/fe-funnels/schema';
import { twoProportionZ } from './stats';

export const ANSWER_KEYS = [
  'coverage_purpose',
  'age_range',
  'tobacco_use',
  'health_tier',
  'coverage_amount_range',
  'insurance_stage',
] as const;

export const MIN_LEADS_FOR_WINNER = 30;
export const KILL_LANDINGS = 150;
export const AGENT_AD_SETS: Record<string, string> = {
  '120254580825580526': 'Kimberly',
  '120254580825980526': 'Heather',
};

export interface EventRow {
  session_id: string | null;
  event_name: string;
  created_at: string;
  user_agent: string | null;
  properties: Record<string, unknown> | null;
}

export interface LeadRow {
  session_id: string | null;
  is_test: boolean | null;
  created_at: string;
}

type Variant = FeVariant;
const isVariant = (v: unknown): v is Variant =>
  typeof v === 'string' && (FE_VARIANTS as readonly string[]).includes(v);

interface Session {
  id: string;
  variant: Variant | null;
  assignment: string | null;
  test: boolean;
  events: Set<string>;
  firstAt: string;
  placement: string | null;
  s5: string | null;
  adSet: string | null;
  steps: Map<number, string>; // step_number → step_key (step_view)
  lastStep: number | null;
  lastAt: string;
  answers: Map<string, string>; // canonical key → last answer
  dqReasons: string[];
  leadAt: string | null;
}

export interface HeadlineRow {
  variant: Variant;
  assigned: number;
  landed: number;
  land_pct: number | null;
  engaged: number;
  contact_view: number;
  leads: number;
  visit_to_lead_pct: number | null;
  share: number; // of assigned
  est_spend: number | null;
  est_cpl: number | null;
  leads_table: number; // leads-table count for the variant (all assignments)
  lead_events_all: number; // lead_submit events for the variant (all assignments)
  reconcile_warn: boolean;
  kill_flag: boolean;
}

export interface PairTest {
  a: Variant;
  b: Variant;
  rate_a: number;
  rate_b: number;
  z: number;
  p: number;
}

export interface Guard {
  ready: boolean;
  min_leads: number;
  pairs: PairTest[];
  leader: Variant | null; // only when significant vs every other variant
}

export interface StepRow {
  step_number: number;
  step_key: string;
  sessions: number;
  pct_of_landed: number | null;
  drop_pct: number | null;
  flag: '' | 'yellow' | 'red';
  abandoned: number;
}

export interface AnswerRow {
  key: string;
  answer: string;
  counts: Record<Variant, number>;
  shares: Record<Variant, number | null>;
}

export interface CutRow {
  key: string;
  label?: string;
  landed: Record<Variant, number>;
  leads: Record<Variant, number>;
}

export interface Health {
  assigned_raw: Record<Variant, number>;
  assigned_bot: Record<Variant, number>;
  assigned_human: Record<Variant, number>;
  landed: Record<Variant, number>;
  override_sessions: number;
  direct_sessions: number;
  events_missing_variant: number;
  test_sessions: number;
}

export interface FeSplitAggregate {
  since: string;
  until: string;
  generated_at: string;
  headline: HeadlineRow[];
  totals: { assigned: number; landed: number; leads: number; spend: number | null; cpl: number | null };
  guard: Guard;
  steps: Record<Variant, StepRow[]>;
  answers: AnswerRow[];
  dq: { reason: string; counts: Record<Variant, number> }[];
  byPlacement: CutRow[];
  byAd: CutRow[];
  byAdSet: CutRow[];
  daily: { day: string; leads: Record<Variant, number> }[];
  health: Health;
}

const zero = (): Record<Variant, number> => ({ lead: 0, quote: 0, chat: 0 });
const pct = (n: number, d: number): number | null => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** YYYY-MM-DD in America/Los_Angeles. */
export function pacificDay(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

const ENGAGE_EVENTS = new Set(['question_answer', 'cta_click']);

export function aggregateFeSplit(opts: {
  since: string;
  until: string;
  events: EventRow[];
  leads: LeadRow[];
  spend: number | null;
}): FeSplitAggregate {
  const { events, leads, spend } = opts;
  const sorted = [...events].sort((a, b) => a.created_at.localeCompare(b.created_at));

  const testLeadSids = new Set(leads.filter((l) => l.is_test && l.session_id).map((l) => l.session_id!));

  const health: Health = {
    assigned_raw: zero(),
    assigned_bot: zero(),
    assigned_human: zero(),
    landed: zero(),
    override_sessions: 0,
    direct_sessions: 0,
    events_missing_variant: 0,
    test_sessions: 0,
  };

  const sessions = new Map<string, Session>();
  const get = (id: string, at: string): Session => {
    let s = sessions.get(id);
    if (!s) {
      s = {
        id,
        variant: null,
        assignment: null,
        test: testLeadSids.has(id),
        events: new Set(),
        firstAt: at,
        placement: null,
        s5: null,
        adSet: null,
        steps: new Map(),
        lastStep: null,
        lastAt: at,
        answers: new Map(),
        dqReasons: [],
        leadAt: null,
      };
      sessions.set(id, s);
    }
    return s;
  };

  // Assigned rows that came from bots: their sessions are dropped entirely.
  const botSids = new Set<string>();

  for (const e of sorted) {
    const p = e.properties || {};
    const variant = p.funnel_variant;
    if (!e.session_id) continue;

    if (e.event_name === 'variant_assigned') {
      const assignment = str(p.assignment);
      if (isVariant(variant) && (assignment === 'random' || assignment === 'cookie')) {
        health.assigned_raw[variant]++;
        const ua = e.user_agent || str(p.user_agent) || '';
        if (!ua || BOT_UA_RE.test(ua)) {
          health.assigned_bot[variant]++;
          botSids.add(e.session_id);
          continue;
        }
      }
    }

    if (!isVariant(variant) && e.event_name !== 'variant_assigned') health.events_missing_variant++;

    const s = get(e.session_id, e.created_at);
    if (p.is_test === true || p.is_test === 'true') s.test = true;
    if (!s.variant && isVariant(variant)) s.variant = variant;
    // variant_assigned is the authoritative assignment; otherwise first seen.
    const assignment = str(p.assignment);
    if (e.event_name === 'variant_assigned' && assignment) s.assignment = assignment;
    else if (!s.assignment && assignment) s.assignment = assignment;

    const tp = (p.tracking_params || {}) as Record<string, unknown>;
    if (!s.placement) s.placement = str(p.placement) || str(tp.placement);
    if (!s.s5) s.s5 = str(tp.s5);
    if (!s.adSet) s.adSet = str(tp.utm_term);

    s.events.add(e.event_name);
    s.lastAt = e.created_at;

    const stepNo = num(p.step_number);
    const stepKey = str(p.step_key);
    if (e.event_name === 'step_view' && stepNo !== null) {
      if (!s.steps.has(stepNo)) s.steps.set(stepNo, stepKey || `step_${stepNo}`);
    }
    if (stepNo !== null && (e.event_name === 'step_view' || e.event_name === 'question_answer')) {
      s.lastStep = stepNo;
    }
    if (e.event_name === 'question_answer' && stepKey) {
      const ans = str(p.answer);
      if (ans) s.answers.set(stepKey, ans);
    }
    if (e.event_name === 'dq') s.dqReasons.push(str(p.reason) || 'unknown');
    if (e.event_name === 'lead_submit' && !s.leadAt) s.leadAt = e.created_at;
  }

  const all = [...sessions.values()].filter((s) => !botSids.has(s.id));
  for (const s of all) if (s.test) health.test_sessions++;
  const live = all.filter((s) => !s.test && s.variant);

  for (const s of live) {
    if (s.assignment === 'override') health.override_sessions++;
    // Events but no variant_assigned row: landed on /fe/<variant> without /fe/start.
    else if (!s.events.has('variant_assigned')) health.direct_sessions++;
  }
  // Assigned (human) counts come from variant_assigned rows that survived the bot filter.
  for (const s of live) {
    if (s.events.has('variant_assigned') && (s.assignment === 'random' || s.assignment === 'cookie')) {
      health.assigned_human[s.variant!]++;
    }
  }

  const exp = live.filter((s) => s.assignment === 'random' || s.assignment === 'cookie');
  const landed = (s: Session) => s.events.has('page_view');
  const isLead = (s: Session) => s.events.has('lead_submit');

  for (const s of exp) if (landed(s)) health.landed[s.variant!]++;

  // Reconcile: leads table vs lead_submit events, both over every assignment.
  const sidVariant = new Map<string, Variant>();
  for (const s of live) sidVariant.set(s.id, s.variant!);
  const leadsTable = zero();
  for (const l of leads) {
    if (l.is_test || !l.session_id) continue;
    const v = sidVariant.get(l.session_id);
    if (v) leadsTable[v]++;
  }
  const leadEventsAll = zero();
  for (const s of live) if (isLead(s)) leadEventsAll[s.variant!]++;

  const assignedTotal = FE_VARIANTS.reduce((n, v) => n + health.assigned_human[v], 0);

  const headline: HeadlineRow[] = FE_VARIANTS.map((v) => {
    const ss = exp.filter((s) => s.variant === v);
    const nLanded = ss.filter(landed).length;
    const nLeads = ss.filter(isLead).length;
    const assigned = health.assigned_human[v];
    const share = assignedTotal > 0 ? assigned / assignedTotal : 0;
    const estSpend = spend === null ? null : Math.round(spend * share * 100) / 100;
    return {
      variant: v,
      assigned,
      landed: nLanded,
      land_pct: pct(nLanded, assigned),
      engaged: ss.filter((s) => [...ENGAGE_EVENTS].some((e) => s.events.has(e))).length,
      contact_view: ss.filter((s) => s.events.has('contact_view')).length,
      leads: nLeads,
      visit_to_lead_pct: pct(nLeads, nLanded),
      share,
      est_spend: estSpend,
      est_cpl: estSpend !== null && nLeads > 0 ? Math.round((estSpend / nLeads) * 100) / 100 : null,
      leads_table: leadsTable[v],
      lead_events_all: leadEventsAll[v],
      reconcile_warn: Math.abs(leadsTable[v] - leadEventsAll[v]) > 1,
      kill_flag: nLanded >= KILL_LANDINGS && nLeads === 0,
    };
  });

  // Est. spend must add up to campaign spend exactly: put the rounding
  // remainder on the variant with the largest share.
  if (spend !== null && assignedTotal > 0) {
    const sum = headline.reduce((n, h) => n + (h.est_spend ?? 0), 0);
    const diff = Math.round((spend - sum) * 100) / 100;
    if (diff !== 0) {
      const top = [...headline].sort((a, b) => b.share - a.share)[0];
      top.est_spend = Math.round(((top.est_spend ?? 0) + diff) * 100) / 100;
      top.est_cpl = top.leads > 0 ? Math.round((top.est_spend / top.leads) * 100) / 100 : null;
    }
  }

  // ---- sample-size guard + pairwise z-tests ----
  const minLeads = Math.min(...headline.map((h) => h.leads));
  const ready = minLeads >= MIN_LEADS_FOR_WINNER;
  const pairs: PairTest[] = [];
  if (ready) {
    for (let i = 0; i < headline.length; i++) {
      for (let j = i + 1; j < headline.length; j++) {
        const A = headline[i];
        const B = headline[j];
        const t = twoProportionZ(A.leads, A.landed, B.leads, B.landed);
        pairs.push({ a: A.variant, b: B.variant, rate_a: t.p1, rate_b: t.p2, z: t.z, p: t.p });
      }
    }
  }
  let leader: Variant | null = null;
  if (ready) {
    const best = [...headline].sort((a, b) => (b.visit_to_lead_pct ?? 0) - (a.visit_to_lead_pct ?? 0))[0];
    const vsOthers = pairs.filter((p) => p.a === best.variant || p.b === best.variant);
    if (vsOthers.length && vsOthers.every((p) => p.p < 0.05)) leader = best.variant;
  }

  // ---- step drop-off per variant ----
  const steps = { lead: [], quote: [], chat: [] } as Record<Variant, StepRow[]>;
  for (const v of FE_VARIANTS) {
    const ss = exp.filter((s) => s.variant === v);
    const nLanded = ss.filter(landed).length;
    const reach = new Map<number, { key: string; n: number; abandoned: number }>();
    for (const s of ss) {
      for (const [no, key] of s.steps) {
        const r = reach.get(no) || { key, n: 0, abandoned: 0 };
        r.n++;
        reach.set(no, r);
      }
      if (!isLead(s) && s.lastStep !== null) {
        const r = reach.get(s.lastStep) || { key: s.steps.get(s.lastStep) || `step_${s.lastStep}`, n: 0, abandoned: 0 };
        r.abandoned++;
        reach.set(s.lastStep, r);
      }
    }
    let prev: number | null = null;
    steps[v] = [...reach.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([no, r]) => {
        const drop = prev !== null && prev > 0 ? Math.round(((prev - r.n) / prev) * 1000) / 10 : null;
        prev = r.n;
        return {
          step_number: no,
          step_key: r.key,
          sessions: r.n,
          pct_of_landed: pct(r.n, nLanded),
          drop_pct: drop,
          flag: drop === null ? '' : drop > 25 ? 'red' : drop > 15 ? 'yellow' : '',
          abandoned: r.abandoned,
        } as StepRow;
      });
  }

  // ---- answer distribution ----
  const answers: AnswerRow[] = [];
  for (const key of ANSWER_KEYS) {
    const byAnswer = new Map<string, Record<Variant, number>>();
    const totals = zero();
    for (const s of exp) {
      const a = s.answers.get(key);
      if (!a) continue;
      const c = byAnswer.get(a) || zero();
      c[s.variant!]++;
      byAnswer.set(a, c);
      totals[s.variant!]++;
    }
    for (const [answer, counts] of [...byAnswer.entries()].sort()) {
      const shares = {} as Record<Variant, number | null>;
      for (const v of FE_VARIANTS) shares[v] = pct(counts[v], totals[v]);
      answers.push({ key, answer, counts, shares });
    }
  }

  const dqMap = new Map<string, Record<Variant, number>>();
  for (const s of exp) {
    for (const r of new Set(s.dqReasons)) {
      const c = dqMap.get(r) || zero();
      c[s.variant!]++;
      dqMap.set(r, c);
    }
  }
  const dq = [...dqMap.entries()].map(([reason, counts]) => ({ reason, counts })).sort((a, b) => a.reason.localeCompare(b.reason));

  // ---- cuts ----
  const cut = (keyOf: (s: Session) => string | null, labelOf?: (k: string) => string): CutRow[] => {
    const m = new Map<string, CutRow>();
    for (const s of exp) {
      if (!landed(s) && !isLead(s)) continue;
      const k = keyOf(s) || '(none)';
      const row = m.get(k) || { key: k, label: labelOf?.(k), landed: zero(), leads: zero() };
      if (landed(s)) row.landed[s.variant!]++;
      if (isLead(s)) row.leads[s.variant!]++;
      m.set(k, row);
    }
    const total = (r: CutRow) => FE_VARIANTS.reduce((n, v) => n + r.landed[v], 0);
    return [...m.values()].sort((a, b) => total(b) - total(a));
  };

  const dailyMap = new Map<string, Record<Variant, number>>();
  for (const s of exp) {
    if (!s.leadAt) continue;
    const d = pacificDay(s.leadAt);
    const c = dailyMap.get(d) || zero();
    c[s.variant!]++;
    dailyMap.set(d, c);
  }

  const totLeads = headline.reduce((n, h) => n + h.leads, 0);
  return {
    since: opts.since,
    until: opts.until,
    generated_at: new Date().toISOString(),
    headline,
    totals: {
      assigned: assignedTotal,
      landed: headline.reduce((n, h) => n + h.landed, 0),
      leads: totLeads,
      spend,
      cpl: spend !== null && totLeads > 0 ? Math.round((spend / totLeads) * 100) / 100 : null,
    },
    guard: { ready, min_leads: minLeads, pairs, leader },
    steps,
    answers,
    dq,
    byPlacement: cut((s) => s.placement),
    byAd: cut((s) => s.s5),
    byAdSet: cut(
      (s) => s.adSet,
      (k) => AGENT_AD_SETS[k] || (k === '(none)' ? 'no utm_term' : 'other'),
    ),
    daily: [...dailyMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([day, leads]) => ({ day, leads })),
    health,
  };
}
