import type { Metadata } from 'next';

/** WO-1899 — operator pages: never indexed (robots.ts also disallows /admin/). */
export const metadata: Metadata = {
  title: 'Admin · SeniorSimple',
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
