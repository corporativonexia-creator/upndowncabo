// Public flag only. Never include a user's cookies in this lookup.
export async function readOnline(): Promise<boolean> {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
  const res = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/storefront_availability?id=eq.true&select=online", {
    headers: { apikey: key }, cache: "no-store", signal: AbortSignal.timeout(3500)
  });
  if (!res.ok) throw new Error("Estado no disponible");
  const rows = await res.json();
  if (typeof rows?.[0]?.online !== "boolean") throw new Error("Estado no disponible");
  return rows[0].online;
}
let cached: { online: boolean; until: number } | undefined;
export async function publicOnline() {
  if (cached && Date.now() < cached.until) return cached.online;
  try {
    const online = await readOnline();
    cached = { online, until: Date.now() + 5000 };
    return online;
  } catch { return false; }
}
