// SEO Agency drop-in — serves the IndexNow ownership key file for this host.
// Reached via a vercel.json rewrite from /{32-hex}.txt so it never collides
// with existing dynamic /[slug] routes at the app root.

const SUPABASE_URL = "https://vpysqshhafthuxvokwqj.supabase.co";
const ANON_KEY = "sb_publishable_aQx814evNIrDuA0eQ7ovyQ_U8LrpJ-B";

const KEY_RE = /^[a-f0-9]{32}$/i;

export const revalidate = 86400;
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  const claimedKey = key.toLowerCase();
  if (!KEY_RE.test(claimedKey)) {
    return new Response("Not Found", { status: 404 });
  }
  const host = new URL(req.url).host;
  const res = await fetch(
    `${SUPABASE_URL}/functions/v1/serve-indexnow-key?key=${claimedKey}&host=${encodeURIComponent(host)}`,
    { headers: { Authorization: `Bearer ${ANON_KEY}`, apikey: ANON_KEY } },
  );
  if (!res.ok) return new Response("Not Found", { status: 404 });
  return new Response(await res.text(), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
