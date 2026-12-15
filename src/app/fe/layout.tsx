/**
 * WO-1880 — /fe/* funnels (ported from Final Expense Today).
 *
 * Paid landers: noindex, and kept out of the sitemap until Keenan approves.
 * `.fe-funnel` scopes the fe-* theme tokens (src/tailwind.css).
 */

import type { Metadata } from 'next';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function FeLayout({ children }: { children: React.ReactNode }) {
  return <div className="fe-funnel min-h-screen">{children}</div>;
}
