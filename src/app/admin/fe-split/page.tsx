/**
 * /admin/fe-split — WO-1899. Results page for the /fe/start 3-way split
 * (lead · quote · chat, WO-1890). Pattern: LegalSimple /admin/funnel.
 *
 * Auth:   ?token=<ADMIN_API_TOKEN>, constant-time compare.
 * Window: default activation (2026-12-17 14:48 UTC) → now.
 *         ?from=YYYY-MM-DD&to=YYYY-MM-DD (UTC days) or ?hours=24|72|168.
 * Data:   analytics_events (event_category fe_funnel, site_key
 *         seniorsimple.org) + leads, read server-side with the service role;
 *         Meta campaign spend from a server env token. No PII is selected.
 */

import { FE_VARIANTS, type FeVariant } from '@/lib/fe-funnels/schema';
import {
  aggregateFeSplit,
  KILL_LANDINGS,
  MIN_LEADS_FOR_WINNER,
  type CutRow,
  type FeSplitAggregate,
} from '@/lib/fe-split/aggregate';
import { FE_SPLIT_CAMPAIGN_ID, loadEvents, loadLeads, loadSpend, type SpendResult } from '@/lib/fe-split/load';
import { Bar, C, Callout, KPIGrid, Section, Table, Wrap, type RowTone } from './ui';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 30;

const ACTIVATION = '2026-12-17T14:48:00.000Z';
const PRESETS = [
  { label: 'Since activation', hours: '' },
  { label: '24h', hours: '24' },
  { label: '3 days', hours: '72' },
  { label: '7 days', hours: '168' },
];

type Params = { token?: string; from?: string; to?: string; hours?: string };

function tokenAuthed(provided: string | undefined): boolean {
  const expected = (process.env.ADMIN_API_TOKEN || '').trim();
  if (!expected || !provided) return false;
  if (provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < provided.length; i++) diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function parseDay(s: string | undefined, endOfDay = false): string | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + (endOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z'));
  return isNaN(d.getTime()) ? null : d.toISOString();
}

const fmtPct = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n.toFixed(1)}%`);
const fmtNum = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString());
const fmtUsd = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtP = (p: number) => (p < 0.001 ? '<0.001' : p.toFixed(3));
const LABEL: Record<FeVariant, string> = { lead: 'Lead (hero form)', quote: 'Quote (quiz)', chat: 'Chat' };

export default async function FeSplitPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  if (!tokenAuthed(params.token)) {
    return (
      <Wrap>
        <h1 style={{ fontSize: '1.5rem' }}>Admin — FEX split test</h1>
        <p style={{ color: C.muted }}>
          Append <code>?token=&lt;ADMIN_API_TOKEN&gt;</code> to the URL.
        </p>
      </Wrap>
    );
  }

  let since: string;
  let until: string;
  let rangeLabel: string;
  const from = parseDay(params.from);
  const hours = parseInt(params.hours || '', 10);
  if (from) {
    since = from;
    until = parseDay(params.to, true) || new Date().toISOString();
    rangeLabel = `${params.from} → ${params.to || 'now'} (UTC days)`;
  } else if (Number.isFinite(hours) && hours > 0) {
    const h = Math.min(720, hours);
    since = new Date(Date.now() - h * 3600_000).toISOString();
    until = new Date().toISOString();
    rangeLabel = `last ${h}h`;
  } else {
    since = ACTIVATION;
    until = new Date().toISOString();
    rangeLabel = 'since activation (2026-12-17 06:48 PT) → now';
  }
  // Nothing before activation is part of the test (it was QA).
  if (since < ACTIVATION) since = ACTIVATION;

  let data: FeSplitAggregate;
  let spend: SpendResult;
  try {
    const [events, leads, sp] = await Promise.all([loadEvents(since, until), loadLeads(since, until), loadSpend(since, until)]);
    spend = sp;
    data = aggregateFeSplit({ since, until, events, leads, spend: sp.spend });
  } catch (err) {
    return (
      <Wrap>
        <Callout tone="red">Query failed: {err instanceof Error ? err.message : String(err)}</Callout>
      </Wrap>
    );
  }

  return (
    <Wrap>
      <Header token={params.token!} params={params} rangeLabel={rangeLabel} since={since} until={until} />
      <Headline data={data} spend={spend} />
      <GuardPanel data={data} />
      <Steps data={data} />
      <Answers data={data} />
      <Cuts data={data} />
      <HealthPanel data={data} />
      <p style={{ color: C.muted, fontSize: '0.75rem' }}>
        Generated {data.generated_at} · WO-1899 · read daily for health, weekly for the winner.
      </p>
    </Wrap>
  );
}

function Header({
  token,
  params,
  rangeLabel,
  since,
  until,
}: {
  token: string;
  params: Params;
  rangeLabel: string;
  since: string;
  until: string;
}) {
  const current = params.from ? 'custom' : params.hours || '';
  const pill = (active: boolean) => ({
    padding: '6px 14px',
    borderRadius: '999px',
    background: active ? C.ink : '#FFFFFF',
    color: active ? C.paper : C.ink,
    border: `1px solid ${active ? C.ink : C.line}`,
    fontSize: '0.8125rem',
    textDecoration: 'none',
    fontWeight: 500,
  });
  const input = { padding: '6px 10px', border: `1px solid ${C.line}`, borderRadius: '6px', fontSize: '0.875rem' };
  return (
    <header style={{ marginBottom: '28px' }}>
      <h1 style={{ fontSize: '1.75rem', margin: 0, fontFamily: 'Playfair Display, Georgia, serif' }}>
        FEX split test — /fe/start (lead · quote · chat)
      </h1>
      <p style={{ color: C.muted, margin: '4px 0 16px' }}>
        Window: {rangeLabel} · Campaign {FE_SPLIT_CAMPAIGN_ID} · test traffic and bot hits excluded
      </p>
      <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', flexWrap: 'wrap' }}>
        {PRESETS.map((p) => {
          const qs = new URLSearchParams({ token });
          if (p.hours) qs.set('hours', p.hours);
          return (
            <a key={p.label} href={`/admin/fe-split?${qs}`} style={pill(current === p.hours)}>
              {p.label}
            </a>
          );
        })}
      </div>
      <form
        method="GET"
        style={{
          display: 'flex',
          gap: '8px',
          alignItems: 'center',
          flexWrap: 'wrap',
          padding: '12px 14px',
          background: '#FFFFFF',
          border: `1px solid ${C.line}`,
          borderRadius: '8px',
        }}
      >
        <input type="hidden" name="token" value={token} />
        <label style={{ fontSize: '0.875rem', color: C.muted }}>From:</label>
        <input type="date" name="from" defaultValue={since.slice(0, 10)} min="2026-12-17" style={input} />
        <label style={{ fontSize: '0.875rem', color: C.muted }}>To:</label>
        <input type="date" name="to" defaultValue={until.slice(0, 10)} style={input} />
        <button
          type="submit"
          style={{
            padding: '6px 16px',
            background: C.ink,
            color: C.paper,
            border: 0,
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: 500,
          }}
        >
          Query
        </button>
        <span style={{ color: C.muted, fontSize: '0.8125rem', marginLeft: 'auto' }}>(UTC; never earlier than activation)</span>
      </form>
    </header>
  );
}

function Headline({ data, spend }: { data: FeSplitAggregate; spend: SpendResult }) {
  const t = data.totals;
  const rows = data.headline.map((h) => [
    LABEL[h.variant],
    fmtNum(h.assigned),
    fmtNum(h.landed),
    fmtPct(h.land_pct),
    fmtNum(h.engaged),
    fmtNum(h.contact_view),
    <span key="l">
      {fmtNum(h.leads)}
      {h.reconcile_warn && (
        <span title={`leads table ${h.leads_table} vs lead_submit ${h.lead_events_all}`}> ⚠️ {h.leads_table} in leads</span>
      )}
    </span>,
    h.visit_to_lead_pct === null ? '—' : <Bar key="b" pct={h.visit_to_lead_pct} />,
    fmtUsd(h.est_spend),
    fmtUsd(h.est_cpl),
  ]);
  const tones: RowTone[] = data.headline.map((h) => (h.kill_flag ? 'red' : undefined));
  return (
    <Section
      title="1 · Results by variant"
      note={
        <>
          <b>Primary metric: visit → lead</b> (leads ÷ landed). Assigned = human <code>variant_assigned</code> rows
          (random or cookie). All three variants run the same ads, so spend can only be split by each variant&apos;s
          share of assigned sessions: est. spend = campaign spend × share. Spend is Meta&apos;s whole Pacific days{' '}
          {spend.since_day} → {spend.until_day}.{' '}
          {spend.error && <span style={{ color: C.red }}>Spend unavailable: {spend.error}.</span>} ⚠️ = leads table and{' '}
          <code>lead_submit</code> events differ by more than 1. Red row = {KILL_LANDINGS}+ landings and 0 leads.
        </>
      }
    >
      <div style={{ marginBottom: '16px' }}>
        <KPIGrid
          items={[
            { label: 'Assigned (human)', value: fmtNum(t.assigned) },
            { label: 'Landed', value: fmtNum(t.landed), sub: `${fmtPct(t.assigned ? (t.landed / t.assigned) * 100 : null)} of assigned` },
            { label: 'Leads', value: fmtNum(t.leads), sub: `${fmtPct(t.landed ? (t.leads / t.landed) * 100 : null)} visit → lead` },
            { label: 'Campaign spend', value: fmtUsd(t.spend) },
            { label: 'Blended CPL', value: fmtUsd(t.cpl) },
          ]}
        />
      </div>
      <Table
        head={['Variant', 'Assigned', 'Landed', 'Land %', 'Engaged', 'Contact view', 'Leads', 'Visit → lead', 'Est. spend', 'Est. CPL']}
        rows={rows}
        tones={tones}
      />
    </Section>
  );
}

function GuardPanel({ data }: { data: FeSplitAggregate }) {
  const g = data.guard;
  return (
    <Section
      title="2 · Is there a winner?"
      note={`Two-proportion z-test on visit → lead, pooled, two-sided. A leader is marked only when every variant has ${MIN_LEADS_FOR_WINNER}+ leads and the best variant beats both others at p < 0.05.`}
    >
      {!g.ready ? (
        <Callout tone="muted">
          <b>Not enough data.</b> The smallest variant has {g.min_leads} lead{g.min_leads === 1 ? '' : 's'}; every variant
          needs {MIN_LEADS_FOR_WINNER}+ before any call is made.
        </Callout>
      ) : (
        <>
          {g.leader ? (
            <Callout tone="green">
              <b>Leader: {LABEL[g.leader]}</b>, significant against both other variants.
            </Callout>
          ) : (
            <Callout tone="yellow">
              <b>No significant leader yet.</b> Keep the split running.
            </Callout>
          )}
          <Table
            head={['Pair', 'Rate A', 'Rate B', 'z', 'p-value', 'Significant']}
            rows={g.pairs.map((p) => [
              `${p.a} vs ${p.b}`,
              fmtPct(p.rate_a * 100),
              fmtPct(p.rate_b * 100),
              p.z.toFixed(2),
              fmtP(p.p),
              p.p < 0.05 ? 'yes' : 'no',
            ])}
          />
        </>
      )}
    </Section>
  );
}

function Steps({ data }: { data: FeSplitAggregate }) {
  return (
    <Section
      title="3 · Step drop-off by variant"
      note="Sessions reaching each step (step_view). Drop % is from the step before. 🟡 more than 15% drop, 🔴 more than 25%. Abandoned = sessions whose last step event was this step and that never submitted a lead."
    >
      {FE_VARIANTS.map((v) => {
        const rows = data.steps[v];
        return (
          <div key={v} style={{ marginBottom: '18px' }}>
            <h3 style={{ fontSize: '0.9375rem', margin: '0 0 6px' }}>{LABEL[v]}</h3>
            <Table
              head={['#', 'Step', 'Sessions', '% of landed', 'Drop', 'Abandoned']}
              rows={rows.map((r) => [
                String(r.step_number),
                r.step_key,
                fmtNum(r.sessions),
                fmtPct(r.pct_of_landed),
                r.drop_pct === null ? '—' : `${r.flag === 'red' ? '🔴 ' : r.flag === 'yellow' ? '🟡 ' : ''}${r.drop_pct.toFixed(1)}%`,
                fmtNum(r.abandoned),
              ])}
              tones={rows.map((r) => (r.flag === 'red' ? 'red' : r.flag === 'yellow' ? 'yellow' : undefined))}
            />
          </div>
        );
      })}
    </Section>
  );
}

function Answers({ data }: { data: FeSplitAggregate }) {
  return (
    <Section
      title="4 · Answers by variant"
      note="Share of each answer among sessions in that variant that answered the question (last answer per session). The keys are the same in all three funnels, so the columns compare directly."
    >
      <Table
        head={['Question', 'Answer', 'Lead', 'Quote', 'Chat']}
        rows={data.answers.map((a) => [
          a.key,
          a.answer,
          ...FE_VARIANTS.map((v) => (a.counts[v] ? `${fmtPct(a.shares[v])} (${a.counts[v]})` : '—')),
        ])}
      />
      <h3 style={{ fontSize: '0.9375rem', margin: '18px 0 6px' }}>Disqualified, by reason (sessions)</h3>
      <Table head={['Reason', 'Lead', 'Quote', 'Chat']} rows={data.dq.map((d) => [d.reason, ...FE_VARIANTS.map((v) => fmtNum(d.counts[v]))])} />
    </Section>
  );
}

function cutRows(rows: CutRow[], withRate: boolean) {
  return rows.map((r) => [
    r.label ? `${r.label} · ${r.key}` : r.key,
    ...FE_VARIANTS.flatMap((v) => {
      const cells = [fmtNum(r.landed[v]), fmtNum(r.leads[v])];
      if (withRate) cells.push(r.landed[v] ? fmtPct((r.leads[v] / r.landed[v]) * 100) : '—');
      return cells;
    }),
  ]);
}

function Cuts({ data }: { data: FeSplitAggregate }) {
  const headRate = FE_VARIANTS.flatMap((v) => [`${v} landed`, `${v} leads`, `${v} v→l`]);
  const head = FE_VARIANTS.flatMap((v) => [`${v} landed`, `${v} leads`]);
  return (
    <Section title="5 · Cuts">
      <h3 style={{ fontSize: '0.9375rem', margin: '0 0 6px' }}>By placement</h3>
      <Table head={['Placement', ...headRate]} rows={cutRows(data.byPlacement, true)} />
      <h3 style={{ fontSize: '0.9375rem', margin: '18px 0 6px' }}>By agent ad set (utm_term, from 2026-12-18)</h3>
      <Table head={['Ad set', ...headRate]} rows={cutRows(data.byAdSet, true)} />
      <h3 style={{ fontSize: '0.9375rem', margin: '18px 0 6px' }}>By ad (s5 code)</h3>
      <Table head={['Ad (s5)', ...head]} rows={cutRows(data.byAd, false)} />
      <h3 style={{ fontSize: '0.9375rem', margin: '18px 0 6px' }}>Leads per day (Pacific)</h3>
      <Table
        head={['Day', 'Lead', 'Quote', 'Chat']}
        rows={data.daily.map((d) => [d.day, ...FE_VARIANTS.map((v) => fmtNum(d.leads[v]))])}
      />
    </Section>
  );
}

function HealthPanel({ data }: { data: FeSplitAggregate }) {
  const h = data.health;
  const totalRaw = FE_VARIANTS.reduce((n, v) => n + h.assigned_raw[v], 0);
  const totalBot = FE_VARIANTS.reduce((n, v) => n + h.assigned_bot[v], 0);
  return (
    <Section
      title="6 · Tracking health"
      note={
        <>
          Bot = a <code>variant_assigned</code> row whose user agent is a crawler (mostly <code>facebookexternalhit</code>,
          Meta&apos;s link checker, which fetches every ad URL and never renders the page). Since WO-1899 /fe/start no
          longer logs these. A low human land % means visitors leave between the redirect and the first event.
        </>
      }
    >
      {totalBot > 0 && (
        <Callout tone="yellow">
          {fmtNum(totalBot)} of {fmtNum(totalRaw)} assigned rows ({fmtPct((totalBot / totalRaw) * 100)}) in this window are
          bots. They are excluded from every number above.
        </Callout>
      )}
      <Table
        head={['Variant', 'Assigned (raw)', 'Bots', 'Assigned (human)', 'Landed', 'Human land %']}
        rows={FE_VARIANTS.map((v) => [
          LABEL[v],
          fmtNum(h.assigned_raw[v]),
          fmtNum(h.assigned_bot[v]),
          fmtNum(h.assigned_human[v]),
          fmtNum(h.landed[v]),
          fmtPct(h.assigned_human[v] ? (h.landed[v] / h.assigned_human[v]) * 100 : null),
        ])}
      />
      <div style={{ marginTop: '14px' }}>
        <KPIGrid
          items={[
            { label: 'Direct hits', value: fmtNum(h.direct_sessions), sub: 'events, no variant_assigned' },
            { label: 'QA overrides', value: fmtNum(h.override_sessions), sub: '?v= sessions' },
            { label: 'Events missing variant', value: fmtNum(h.events_missing_variant) },
            { label: 'Test sessions', value: fmtNum(h.test_sessions), sub: 'excluded' },
          ]}
        />
      </div>
    </Section>
  );
}
