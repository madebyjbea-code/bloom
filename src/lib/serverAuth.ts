// src/lib/serverAuth.ts — SERVER ONLY (API routes). Never import from a component.
//
// Every API route that touches someone's data works out WHO is calling from
// their sign-in token, instead of trusting a userId sent by the browser.
//
//   const me = await getAppUser(req);
//   if (!me) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
//   ...use me.userId
//
// me.authId  = the Supabase Auth account (auth.users.id)
// me.userId  = the app's own user row (public.users.id) — what the rest of
//              the app calls userId. Null until the account is linked.
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { NextRequest } from 'next/server';

let _admin: SupabaseClient | null = null;

// Full-access client (service role key). Bypasses database rules, so only
// ever use it after checking who the caller is.
export function adminClient(): SupabaseClient {
  if (!_admin) {
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
    _admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _admin;
}

export type AppUser = { authId: string; email: string | null; userId: string | null; isAdmin: boolean };

export async function getAppUser(req: NextRequest | Request): Promise<AppUser | null> {
  const header = req.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;
  try {
    const admin = adminClient();
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data?.user) return null;
    const authId = data.user.id;
    const { data: row } = await admin.from('users').select('id').eq('auth_id', authId).maybeSingle();
    let isAdmin = false;
    if (row?.id) {
      const { data: a } = await admin.from('app_admins').select('user_id').eq('user_id', row.id).maybeSingle();
      isAdmin = !!a;
    }
    return { authId, email: data.user.email || null, userId: row?.id || null, isAdmin };
  } catch {
    return null;
  }
}
