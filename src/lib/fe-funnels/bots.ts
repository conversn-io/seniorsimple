/**
 * WO-1899 — who is not a person on /fe/start.
 *
 * The first week of the split showed 85% of `variant_assigned` rows came from
 * Meta's link crawler (facebookexternalhit), which fetches every ad URL and
 * never renders the page. These hits inflated "assigned" ~15× and burned a
 * sticky-variant cookie on nobody. /fe/start still redirects them, but logs
 * nothing and sets no cookie.
 *
 * The same regex is used by /admin/fe-split to discount the old rows, so the
 * page and the gate always agree on what a bot is.
 *
 * Isomorphic: no Node or browser APIs.
 */

/**
 * Known non-human fetchers seen on /fe/start, plus generic crawler words.
 * Kept conservative: a plain desktop Chrome UA is never matched, even though
 * some of those never land, because there is no way to tell from the UA.
 */
export const BOT_UA_RE =
  /facebookexternalhit|facebot|facebookcatalog|meta-externalagent|meta-externalfetcher|okhttp|dalvik|whatsapp\/|telegrambot|adsbot|mediapartners|bot\/|crawler|spider|slurp|headless|phantomjs|lighthouse|python-|python\/|curl\/|wget\/|go-http-client|axios\/|node-fetch|java\//i;
// `bot/` (with the slash) catches Googlebot/, Applebot/, bingbot/ … without
// matching phone models that end in "bot" (e.g. CUBOT).

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua || !ua.trim()) return true; // real browsers always send one
  return BOT_UA_RE.test(ua);
}

/** Purpose / Sec-Purpose / X-Purpose say "prefetch" or "preview" for speculative fetches. */
export function isPrefetch(headers: { get(name: string): string | null }): boolean {
  for (const h of ['purpose', 'sec-purpose', 'x-purpose', 'x-moz']) {
    const v = (headers.get(h) || '').toLowerCase();
    if (v.includes('prefetch') || v.includes('preview') || v.includes('prerender')) return true;
  }
  return false;
}

export interface RequestPurpose {
  purpose: string | null;
  sec_purpose: string | null;
  x_purpose: string | null;
}

export function purposeHeaders(headers: { get(name: string): string | null }): RequestPurpose {
  const cut = (v: string | null) => (v ? v.slice(0, 100) : null);
  return {
    purpose: cut(headers.get('purpose')),
    sec_purpose: cut(headers.get('sec-purpose')),
    x_purpose: cut(headers.get('x-purpose')),
  };
}
