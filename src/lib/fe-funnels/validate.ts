'use client';

/**
 * WO-1890 — contact field checks for the /fe/* contact screen.
 *
 * Each check runs on blur, in parallel, with a ~1.5 s budget. Only a bad
 * FORMAT blocks a submit: when an API call fails, times out or can't decide,
 * the lead goes through. ZIP returns the state so the lead payload carries it.
 */

import { stateFromZip } from '@/lib/zip-to-state';

export const CHECK_TIMEOUT_MS = 1500;

export type FieldName = 'first_name' | 'last_name' | 'zip' | 'phone' | 'email';

export interface FieldCheck {
  /** false only for a hard (format) error that blocks submit. */
  ok: boolean;
  /** Machine reason for the ledger — never the value. */
  reason?: string;
  /** Soft note shown under the field (e.g. a typo suggestion). Doesn't block. */
  hint?: string;
  /** ZIP: the state it resolved to. */
  state?: string | null;
  stateName?: string | null;
  /** Email: suggested correction. */
  suggestion?: string;
}

async function postWithTimeout(url: string, body: unknown, ms = CHECK_TIMEOUT_MS): Promise<{ status: number; json: Record<string, unknown> } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json };
  } catch {
    return null; // timeout or network — callers let the lead through
  } finally {
    clearTimeout(timer);
  }
}

export const onlyDigits = (s: string) => s.replace(/\D/g, '');

/** 10 US digits from whatever was typed or autofilled (+1, dots, spaces…). */
export function phoneDigits(v: string): string {
  const d = onlyDigits(v);
  return d.length === 11 && d.startsWith('1') ? d.slice(1) : d;
}

export function formatPhone(v: string): string {
  const d = phoneDigits(v).slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/* ---------------- name ---------------- */

export function checkName(v: string, field: 'first_name' | 'last_name'): FieldCheck {
  const t = v.trim();
  if (!t) return { ok: false, reason: 'empty' };
  if (!/[a-zA-ZÀ-ÿ]/.test(t)) return { ok: false, reason: `${field}_format` };
  return { ok: true };
}

/* ---------------- ZIP ---------------- */

export function zipFormatOk(v: string): boolean {
  return /^\d{5}$/.test(onlyDigits(v));
}

export async function checkZip(v: string): Promise<FieldCheck> {
  const zip = onlyDigits(v);
  if (!zip) return { ok: false, reason: 'empty' };
  if (zip.length !== 5) return { ok: false, reason: 'format' };
  const local = stateFromZip(zip);
  const r = await postWithTimeout('/api/validate-zipcode', { zipCode: zip });
  if (r && r.json?.valid === true) {
    // The server's lead route uses the same local table for routing; prefer it
    // so the shown state and the routed state can't disagree.
    return {
      ok: true,
      state: local?.state ?? (typeof r.json.state === 'string' ? r.json.state : null),
      stateName: local?.stateName ?? (typeof r.json.stateName === 'string' ? r.json.stateName : null),
    };
  }
  if (local) return { ok: true, state: local.state, stateName: local.stateName };
  if (r && (r.status === 404 || r.json?.valid === false)) return { ok: false, reason: 'not_found' };
  return { ok: true, state: null, stateName: null, reason: 'unverified' };
}

/* ---------------- phone ---------------- */

export function phoneFormatOk(v: string): boolean {
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(phoneDigits(v));
}

export async function checkPhone(v: string): Promise<FieldCheck> {
  const d = phoneDigits(v);
  if (!d) return { ok: false, reason: 'empty' };
  if (!phoneFormatOk(d)) return { ok: false, reason: 'format' };
  const r = await postWithTimeout('/api/validate-phone', { phone: d });
  // Twilio says "not a number" → a soft hint. Its outages look the same, so
  // it never blocks; only the format check above does.
  if (r && r.status === 200 && r.json?.valid === false) return { ok: true, reason: 'lookup_invalid', hint: 'check' };
  return { ok: true, reason: r ? undefined : 'unverified' };
}

/* ---------------- email ---------------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const COMMON_DOMAINS = [
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'aol.com',
  'outlook.com',
  'icloud.com',
  'comcast.net',
  'att.net',
  'msn.com',
  'live.com',
  'sbcglobal.net',
  'verizon.net',
  'bellsouth.net',
  'charter.net',
  'cox.net',
  'me.com',
  'ymail.com',
  'rocketmail.com',
  'earthlink.net',
  'juno.com',
];

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[m][n];
}

/** gmial.com → gmail.com, yahoo.con → yahoo.com. Null when it looks right. */
export function suggestEmail(v: string): string | null {
  const email = v.trim().toLowerCase();
  const at = email.lastIndexOf('@');
  if (at < 1) return null;
  const local = email.slice(0, at);
  let domain = email.slice(at + 1);
  if (!domain || COMMON_DOMAINS.includes(domain)) return null;
  domain = domain.replace(/\.(con|cmo|ocm|vom|xom|comm|om|co,)$/, '.com').replace(/\.(ne|nett|bet)$/, '.net');
  if (COMMON_DOMAINS.includes(domain)) return `${local}@${domain}`;
  let best: string | null = null;
  let bestD = 3;
  for (const c of COMMON_DOMAINS) {
    const dist = editDistance(domain, c);
    if (dist > 0 && dist < bestD) {
      bestD = dist;
      best = c;
    }
  }
  return best && bestD <= 2 ? `${local}@${best}` : null;
}

export function emailFormatOk(v: string): boolean {
  return EMAIL_RE.test(v.trim());
}

export async function checkEmail(v: string): Promise<FieldCheck> {
  const e = v.trim();
  if (!e) return { ok: false, reason: 'empty' };
  if (!emailFormatOk(e)) return { ok: false, reason: 'format' };
  const suggestion = suggestEmail(e) ?? undefined;
  const r = await postWithTimeout('/api/validate-email', { email: e });
  if (r && r.status === 200 && r.json?.valid === false && r.json?.disposable) {
    return { ok: true, reason: 'disposable', hint: 'check', suggestion };
  }
  return { ok: true, reason: suggestion ? 'typo_suggested' : r ? undefined : 'unverified', suggestion };
}
