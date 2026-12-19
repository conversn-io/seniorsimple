/**
 * WO-1899 — visual parts for /admin/fe-split, copied from LegalSimple's
 * /admin/funnel (conversn-io/legalsimple src/app/admin/funnel/page.tsx).
 * Copied, not imported across repos.
 */

import type React from 'react';

export const C = {
  ink: '#0B1F3A',
  muted: '#64748B',
  paper: '#F7F5F0',
  line: '#D9D2C6',
  soft: '#EEE9E0',
  green: '#2D7A4F',
  gold: '#C49A3C',
  red: '#C0392B',
  redBg: '#FEF1F0',
  yellowBg: '#FFF8E6',
};
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SERIF = 'Playfair Display, Georgia, serif';

export function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <main
      style={{
        fontFamily: 'Inter, system-ui, sans-serif',
        padding: '32px',
        maxWidth: '1180px',
        margin: '0 auto',
        color: C.ink,
        background: C.paper,
        minHeight: '100vh',
      }}
    >
      {children}
    </main>
  );
}

export function Section({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section
      style={{
        marginBottom: '28px',
        background: '#FFFFFF',
        border: `1px solid ${C.line}`,
        borderRadius: '12px',
        padding: '20px 24px',
      }}
    >
      <h2 style={{ fontSize: '1.0625rem', margin: '0 0 12px', fontFamily: SERIF }}>{title}</h2>
      {children}
      {note && <p style={{ color: C.muted, fontSize: '0.8125rem', margin: '12px 0 0', lineHeight: 1.5 }}>{note}</p>}
    </section>
  );
}

export function KPIGrid({ items }: { items: { label: string; value: string; sub?: string }[] }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
      {items.map((it) => (
        <div
          key={it.label}
          style={{ border: `1px solid ${C.soft}`, borderRadius: '8px', padding: '12px 16px', background: C.paper }}
        >
          <div style={{ fontSize: '0.75rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {it.label}
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 600, marginTop: '4px', fontFamily: SERIF }}>{it.value}</div>
          {it.sub && <div style={{ fontSize: '0.8125rem', color: C.muted, marginTop: '2px' }}>{it.sub}</div>}
        </div>
      ))}
    </div>
  );
}

export type RowTone = 'red' | 'yellow' | undefined;

export function Table({
  head,
  rows,
  tones,
}: {
  head: string[];
  rows: (string | React.ReactNode)[][];
  tones?: RowTone[];
}) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
        <thead>
          <tr>
            {head.map((h) => (
              <th
                key={h}
                style={{
                  textAlign: 'left',
                  padding: '8px 10px',
                  borderBottom: `1px solid ${C.line}`,
                  color: C.muted,
                  fontWeight: 500,
                  fontSize: '0.75rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  whiteSpace: 'nowrap',
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const tone = tones?.[i];
            const bg = tone === 'red' ? C.redBg : tone === 'yellow' ? C.yellowBg : i % 2 === 0 ? 'transparent' : '#FAFAF6';
            return (
              <tr key={i} style={{ background: bg }}>
                {row.map((cell, j) => (
                  <td
                    key={j}
                    style={{
                      padding: '8px 10px',
                      borderBottom: `1px solid ${C.soft}`,
                      fontFamily: typeof cell === 'string' && /^[\d$—-]/.test(cell) ? MONO : 'inherit',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={head.length} style={{ padding: '16px', textAlign: 'center', color: C.muted }}>
                No data in this window
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Bar({ pct }: { pct: number }) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '140px' }}>
      <div style={{ flex: 1, height: '8px', background: C.soft, borderRadius: '999px', overflow: 'hidden' }}>
        <div
          style={{
            width: `${clamped}%`,
            height: '100%',
            background: clamped >= 50 ? C.green : clamped >= 20 ? C.gold : C.red,
          }}
        />
      </div>
      <span style={{ fontSize: '0.8125rem', fontFamily: MONO, minWidth: '44px', textAlign: 'right' }}>{pct.toFixed(1)}%</span>
    </div>
  );
}

export function Callout({ tone, children }: { tone: 'red' | 'yellow' | 'green' | 'muted'; children: React.ReactNode }) {
  const styles = {
    red: { bg: C.redBg, border: '#F5C6C0', fg: C.red },
    yellow: { bg: C.yellowBg, border: '#EAD9A8', fg: '#7A5B12' },
    green: { bg: '#EEF7F1', border: '#BFDCC9', fg: C.green },
    muted: { bg: C.paper, border: C.line, fg: C.muted },
  }[tone];
  return (
    <div
      style={{
        background: styles.bg,
        border: `1px solid ${styles.border}`,
        borderRadius: '8px',
        padding: '12px 16px',
        color: styles.fg,
        fontSize: '0.875rem',
        margin: '8px 0',
      }}
    >
      {children}
    </div>
  );
}
