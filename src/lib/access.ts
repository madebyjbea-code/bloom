// ============================================================================
// lib/access.ts   →   src/lib/access.ts
//
// The single source of truth for "does this person have premium access."
// Beta lifetime members, coaching clients, and (later) course purchasers all
// funnel through the same `enrollments` table — this file is what reads it.
//
// The product ladder (Nov 2026):
//   Free     → log the six pillars. Goals, routines, mini-you etc. pause.
//   Program  → one-off purchase (e.g. Winter Reset). Full app until it ends.
//   Premium  → subscription. Full app, every seasonal program included.
//   Blueprint→ 1:1 coaching. Full app while the coaching runs.
//
// getAccessState() is what the Dashboard reads. Nothing locks until the
// paywall flag is on (NEXT_PUBLIC_ENABLE_PAYWALL=true) — until then everyone
// gets the full app, exactly like today. The admin can preview each tier
// from Settings → Your plan without touching real data.
// ============================================================================

import { supabase } from './supabase';

export type Enrollment = {
  id: string;
  user_id: string;
  product_id: string;
  status: 'active' | 'completed' | 'paused' | 'expired' | 'revoked';
  started_at: string;
  expires_at: string | null; // null = lifetime
};

// Does this user have ANY enrollment that grants current access — regardless
// of which product (beta, coaching, a specific course) it came from.
// This is intentionally the broad check: right now every product type grants
// the same blanket premium access. If/when a course-specific gate is needed
// later (e.g. "premium but hasn't bought Living Well"), that's a narrower,
// separate function built at that time — don't guess at it now.
export async function hasActiveAccess(userId: string): Promise<boolean> {
  if (!userId) return false;
  try {
    const { data } = await supabase
      .from('enrollments')
      .select('status, expires_at')
      .eq('user_id', userId)
      .in('status', ['active', 'completed']);
    if (!data || data.length === 0) return false;
    const today = new Date().toISOString().split('T')[0];
    return data.some((e) => e.expires_at === null || e.expires_at >= today);
  } catch {
    return false; // fail closed — never accidentally grant access on an error
  }
}

// All of a user's enrollments (for a future account/settings view — "your
// programs" — showing what they own and when it expires, if ever).
export async function getUserEnrollments(userId: string): Promise<Enrollment[]> {
  if (!userId) return [];
  try {
    const { data } = await supabase.from('enrollments').select('*').eq('user_id', userId);
    return (data as Enrollment[]) || [];
  } catch {
    return [];
  }
}

// Does this user have access to one SPECIFIC product (by slug)? Narrower than
// hasActiveAccess — use this once course-specific gating exists (e.g. "has
// this person bought Living Well specifically," once purchases aren't just
// blanket premium anymore).
export async function hasProductAccess(userId: string, productSlug: string): Promise<boolean> {
  if (!userId) return false;
  try {
    const { data: product } = await supabase.from('products').select('id').eq('slug', productSlug).maybeSingle();
    if (!product) return false;
    const { data } = await supabase
      .from('enrollments')
      .select('status, expires_at')
      .eq('user_id', userId)
      .eq('product_id', product.id)
      .in('status', ['active', 'completed'])
      .maybeSingle();
    if (!data) return false;
    const today = new Date().toISOString().split('T')[0];
    return data.expires_at === null || data.expires_at >= today;
  } catch {
    return false;
  }
}


// ── Product ladder ─────────────────────────────────────────────────────────

export type Tier = 'full' | 'premium' | 'program' | 'free';
export type ProductKind = 'program' | 'premium' | 'coaching' | 'beta';

export type AccessState = {
  tier: Tier;                 // 'full' = paywall off (everyone gets everything)
  source: 'paywall-off' | 'preview' | 'enrollment' | 'cache' | 'none';
  program?: { slug: string; name: string; startedAt: string; endsAt: string; daysLeft: number; dayNumber: number; totalDays: number };
  endedProgram?: { slug: string; name: string; endedAt: string }; // most recent program that ran out
  premiumUntil?: string | null; // null = no end date
};

const PREVIEW_KEY = 'bloom-preview-tier';
const CACHE_KEY = 'bloom-access-cache';

export const paywallOn = () => process.env.NEXT_PUBLIC_ENABLE_PAYWALL === 'true';

// Admin-only "see the app as…" switch. Stored on this device only.
export function getPreviewTier(): Tier | null {
  try { const v = localStorage.getItem(PREVIEW_KEY); return (v === 'free' || v === 'program' || v === 'premium') ? v : null; } catch { return null; }
}
export function setPreviewTier(t: Tier | null) {
  try { t ? localStorage.setItem(PREVIEW_KEY, t) : localStorage.removeItem(PREVIEW_KEY); } catch {}
}

// Products carry a `kind` column (see sql/2026-11-18_access.sql). Older rows
// without it are guessed from the slug so nothing breaks before the SQL runs.
export function productKind(p: any): ProductKind {
  const k = p?.kind;
  if (k === 'program' || k === 'premium' || k === 'coaching' || k === 'beta') return k;
  const slug = String(p?.slug || '').toLowerCase() + ' ' + String(p?.type || '').toLowerCase();
  if (/premium|lifetime|beta|founding|subscription|membership/.test(slug)) return 'premium';
  if (/blueprint|coaching|1-1|one-to-one/.test(slug)) return 'coaching';
  return 'program';
}

const prettyName = (p: any) => p?.name || p?.title || String(p?.slug || 'Your program').replace(/[-_]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
const dayKey = (d: Date) => d.toISOString().split('T')[0];
const daysBetween = (a: string, b: string) => Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 86400000);

export async function getAccessState(userId: string, isAdmin = false): Promise<AccessState> {
  // Admin preview wins, so the admin can walk through each tier.
  const preview = isAdmin ? getPreviewTier() : null;
  if (preview) return previewState(preview);
  if (!paywallOn()) return { tier: 'full', source: 'paywall-off' };
  if (!userId) return { tier: 'free', source: 'none' };

  try {
    const { data: enr, error } = await supabase
      .from('enrollments')
      .select('product_id, status, started_at, expires_at')
      .eq('user_id', userId);
    if (error) throw error;
    const ids = Array.from(new Set((enr || []).map((e: any) => e.product_id))).filter(Boolean);
    let products: any[] = [];
    if (ids.length) {
      const { data: prods, error: pErr } = await supabase.from('products').select('*').in('id', ids);
      if (pErr) throw pErr;
      products = prods || [];
    }
    const byId: Record<string, any> = Object.fromEntries(products.map(p => [p.id, p]));
    const today = dayKey(new Date());
    const live = (e: any) => ['active', 'completed'].includes(e.status) && (e.expires_at === null || e.expires_at >= today);

    let state: AccessState = { tier: 'free', source: 'enrollment' };

    // Most recent program that has ended — for "your Winter Reset ended" copy.
    const ended = (enr || [])
      .filter((e: any) => productKind(byId[e.product_id]) === 'program' && e.expires_at && e.expires_at < today)
      .sort((a: any, b: any) => (b.expires_at > a.expires_at ? 1 : -1))[0];
    if (ended) state.endedProgram = { slug: byId[ended.product_id]?.slug || '', name: prettyName(byId[ended.product_id]), endedAt: ended.expires_at };

    const active = (enr || []).filter(live);
    // Anything active with no end date counts as ongoing access, whatever its
    // label — so a lifetime/beta enrollment can never be locked by mistake.
    const prem = active.find((e: any) => ['premium', 'coaching', 'beta'].includes(productKind(byId[e.product_id])) || e.expires_at === null);
    const prog = active
      .filter((e: any) => productKind(byId[e.product_id]) === 'program' && e.expires_at)
      .sort((a: any, b: any) => (a.expires_at > b.expires_at ? -1 : 1))[0];

    if (prog) {
      const start = String(prog.started_at || today).slice(0, 10);
      const total = Math.max(1, daysBetween(start, prog.expires_at) + 1);
      state.program = {
        slug: byId[prog.product_id]?.slug || '', name: prettyName(byId[prog.product_id]),
        startedAt: start, endsAt: prog.expires_at,
        daysLeft: Math.max(0, daysBetween(today, prog.expires_at)),
        dayNumber: Math.min(total, Math.max(1, daysBetween(start, today) + 1)), totalDays: total,
      };
    }
    if (prem) { state.tier = 'premium'; state.premiumUntil = prem.expires_at; }
    else if (prog) state.tier = 'program';

    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ userId, state, at: Date.now() })); } catch {}
    return state;
  } catch {
    // Network or database hiccup: don't lock out someone who has paid.
    // Use the last known state from the past 7 days, otherwise free.
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (c && c.userId === userId && Date.now() - c.at < 7 * 86400000) return { ...c.state, source: 'cache' };
    } catch {}
    return { tier: 'free', source: 'none' };
  }
}

function previewState(t: Tier): AccessState {
  const today = new Date();
  if (t === 'program') {
    const start = new Date(today); start.setDate(today.getDate() - 23);
    const end = new Date(start); end.setDate(start.getDate() + 27);
    return { tier: 'program', source: 'preview', program: { slug: 'winter-reset', name: 'Winter Reset', startedAt: dayKey(start), endsAt: dayKey(end), daysLeft: 4, dayNumber: 24, totalDays: 28 } };
  }
  if (t === 'free') {
    const ended = new Date(today); ended.setDate(today.getDate() - 3);
    return { tier: 'free', source: 'preview', endedProgram: { slug: 'winter-reset', name: 'Winter Reset', endedAt: dayKey(ended) } };
  }
  return { tier: 'premium', source: 'preview', premiumUntil: null };
}

// What the free tier keeps. Everything else shows a "paused" screen with the
// person's progress kept safe. Edit this list to change the free tier.
export const FREE_TABS = ['dashboard', 'nourish', 'settings', 'roadmap', 'admin'];
export const isLocked = (state: AccessState | null, tab: string) =>
  !!state && state.tier === 'free' && !FREE_TABS.includes(tab);

// Where the upgrade buttons go. Set these in Vercel once checkout exists
// (Stripe Payment Link, Shopify product page, etc.).
export const PREMIUM_URL = process.env.NEXT_PUBLIC_PREMIUM_URL || '';
export const PROGRAM_URL = process.env.NEXT_PUBLIC_PROGRAM_URL || '';
