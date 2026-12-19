/**
 * WO-1899 — server-only loaders for /admin/fe-split.
 *
 * Reads with the service-role client (never shipped to the browser) and pulls
 * Meta spend with a server env token. Names, phones and emails are never
 * selected.
 */

import { callreadyQuizDb } from '@/lib/callready-quiz-db';
import { FE_SITE_KEY } from '@/lib/fe-funnels/config';
import { pacificDay, type EventRow, type LeadRow } from './aggregate';

/** Campaign B (WO-1890). The single ad set was split per agent on 2026-12-18, so spend is read at campaign level. */
export const FE_SPLIT_CAMPAIGN_ID = '120254476106910526';
const GRAPH_VERSION = 'v21.0';
const PAGE = 1000;
const MAX_ROWS = 50_000;

export async function loadEvents(since: string, until: string): Promise<EventRow[]> {
  const out: EventRow[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await callreadyQuizDb
      .from('analytics_events')
      .select('session_id, event_name, created_at, user_agent, properties')
      .eq('event_category', 'fe_funnel')
      .eq('properties->>site_key', FE_SITE_KEY)
      .gte('created_at', since)
      .lte('created_at', until)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`analytics_events: ${error.message}`);
    out.push(...((data || []) as EventRow[]));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

export async function loadLeads(since: string, until: string): Promise<LeadRow[]> {
  const { data, error } = await callreadyQuizDb
    .from('leads')
    .select('session_id, is_test, created_at')
    .eq('site_key', FE_SITE_KEY)
    .gte('created_at', since)
    .lte('created_at', until)
    .limit(10_000);
  if (error) throw new Error(`leads: ${error.message}`);
  return (data || []) as LeadRow[];
}

export interface SpendResult {
  spend: number | null;
  since_day: string;
  until_day: string;
  error?: string;
}

/**
 * Campaign spend over the window. Meta reports by day in the ad account's
 * timezone (Pacific), so the window is widened to whole Pacific days.
 */
export async function loadSpend(since: string, until: string): Promise<SpendResult> {
  const since_day = pacificDay(since);
  const until_day = pacificDay(until);
  const token = process.env.META_ADS_READ_TOKEN || process.env.META_CAPI_ACCESS_TOKEN_SENIORSIMPLE;
  if (!token) return { spend: null, since_day, until_day, error: 'META_ADS_READ_TOKEN is not set' };
  const q = new URLSearchParams({
    fields: 'spend',
    level: 'campaign',
    time_range: JSON.stringify({ since: since_day, until: until_day }),
    access_token: token,
  });
  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${FE_SPLIT_CAMPAIGN_ID}/insights?${q}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json()) as { data?: { spend?: string }[]; error?: { message?: string } };
    if (!res.ok || body.error) {
      return { spend: null, since_day, until_day, error: (body.error?.message || `HTTP ${res.status}`).slice(0, 160) };
    }
    const spend = (body.data || []).reduce((n, r) => n + (Number(r.spend) || 0), 0);
    return { spend: Math.round(spend * 100) / 100, since_day, until_day };
  } catch (err) {
    return { spend: null, since_day, until_day, error: err instanceof Error ? err.message.slice(0, 160) : 'fetch failed' };
  }
}
