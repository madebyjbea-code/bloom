// src/app/api/account/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { adminClient, getAppUser } from '../../../lib/serverAuth';
import { ensureFoundingMembership } from '../../../lib/membership';

export const dynamic = 'force-dynamic';

const normEmail = (s: unknown) => String(s || '').trim().toLowerCase();
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

async function findCode(code: string) {
  const admin = adminClient();
  const { data } = await admin
    .from('access_codes')
    .select('code, redeemed, redeemed_by, email')
    .ilike('code', likeEscape(code))
    .limit(1);
  return data?.[0] || null;
}

async function loadAccount(userId: string) {
  const admin = adminClient();
  const [{ data: user }, { data: stats }] = await Promise.all([
    admin.from('users').select('*').eq('id', userId).maybeSingle(),
    admin.from('user_stats').select('*').eq('user_id', userId).maybeSingle(),
  ]);
  if (user) {
    delete (user as any).google_calendar_token;
    delete (user as any).google_calendar_refresh_token;
  }
  return { user, stats };
}

export async function GET(req: NextRequest) {
  const me = await getAppUser(req);
  if (!me) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  if (!me.userId) return NextResponse.json({ linked: false, email: me.email, isAdmin: false });
  const { user, stats } = await loadAccount(me.userId);
  // Existing members get their founding membership on their next visit
  if (user) await ensureFoundingMembership(me.userId, (user as any).access_code);
  return NextResponse.json({ linked: true, user, stats, isAdmin: me.isAdmin, email: me.email });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const admin = adminClient();
  const code = String(body.accessCode || '').trim().toLowerCase();

  // ── New buyer: order email + code → sign-in session. No email is sent. ──
  if (body.action === 'redeem') {
    const email = normEmail(body.email);
    if (!code || !email) {
      return NextResponse.json({ error: 'Enter the email you bought with and your access code.' }, { status: 400 });
    }
    const found = await findCode(code);
    if (!found) {
      return NextResponse.json({ error: 'We couldn’t find that access code. Check your purchase email.' }, { status: 404 });
    }
    if (found.redeemed) {
      return NextResponse.json({ error: 'This code is already connected to an account. If it’s yours, choose “Email me a code” instead.' }, { status: 409 });
    }
    if (!found.email) {
      return NextResponse.json({ error: 'This code isn’t ready for sign-in yet. Please contact support.' }, { status: 409 });
    }
    if (normEmail(found.email) !== email) {
      return NextResponse.json({ error: 'That email doesn’t match the one you bought with. Use the email from your order.' }, { status: 403 });
    }

    // Make sure a sign-in account exists for this email (fails harmlessly if it already does)
    await admin.auth.admin.createUser({ email, email_confirm: true }).catch(() => {});
    const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    if (linkErr || !link?.properties?.hashed_token) {
      console.error('[account/redeem] generateLink', linkErr);
      return NextResponse.json({ error: 'Could not sign you in. Please try again.' }, { status: 500 });
    }

    // The quiz they took before buying, so setup needs no local data
    let quiz: any = null;
    try {
      const { data: lead } = await admin.from('quiz_leads').select('result').eq('email', email)
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      quiz = lead?.result || null;
    } catch {}

    return NextResponse.json({ token_hash: link.properties.hashed_token, email, quiz });
  }

  // Everything below needs a signed-in session
  const me = await getAppUser(req);
  if (!me) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  if (body.action === 'check') {
    if (!code) return NextResponse.json({ valid: false });
    const found = await findCode(code);
    return NextResponse.json({ valid: !!found && !found.redeemed, used: !!found?.redeemed });
  }

  if (body.action === 'link') {
    if (me.userId) {
      const acc = await loadAccount(me.userId);
      return NextResponse.json({ linked: true, ...acc, isAdmin: me.isAdmin });
    }
    if (!code) return NextResponse.json({ error: 'Enter your access code' }, { status: 400 });
    const { data: rows, error: findErr } = await admin.from('users').select('id, auth_id')
      .ilike('access_code', likeEscape(code))
      .order('created_at', { ascending: false }).limit(1);
    if (findErr) {
      console.error('[account/link]', findErr);
      return NextResponse.json({ error: 'WELL is being updated. Please try again in a few minutes.', detail: findErr.message }, { status: 500 });
    }
    const row = rows?.[0];
    if (!row) {
      const found = await findCode(code);
      const unused = !!found && !found.redeemed;
      return NextResponse.json({
        error: unused
          ? 'This code is valid. Let’s set up your plan.'
          : 'No account found with that code. Check your purchase email.',
        unused,
      }, { status: 404 });
    }
    if (row.auth_id && row.auth_id !== me.authId) {
      return NextResponse.json({ error: 'That account is already connected to a different email. Sign in with that email, or contact support.' }, { status: 409 });
    }
    const { error } = await admin.from('users').update({ auth_id: me.authId, email: me.email }).eq('id', row.id);
    if (error) return NextResponse.json({ error: 'Could not link your account' }, { status: 500 });
    await ensureFoundingMembership(row.id, code);
    const acc = await loadAccount(row.id);
    return NextResponse.json({ linked: true, ...acc, isAdmin: false });
  }

  if (body.action === 'create') {
    if (me.userId) {
      const acc = await loadAccount(me.userId);
      return NextResponse.json({ linked: true, ...acc, isAdmin: me.isAdmin });
    }
    const name = String(body.name || '').trim().slice(0, 60);
    if (!name) return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 });
    if (!code) return NextResponse.json({ error: 'Please enter your access code.' }, { status: 400 });

    const found = await findCode(code);
    if (!found) {
      return NextResponse.json({ error: 'We couldn’t find that access code. Check it against your purchase email.' }, { status: 400 });
    }
    if (found.redeemed) {
      return NextResponse.json({ error: 'This code is already connected to a WELL account. If it’s yours, sign in with the email you first used.' }, { status: 409 });
    }
    if (found.email && normEmail(me.email) !== normEmail(found.email)) {
      return NextResponse.json({ error: 'That email doesn’t match the one you bought with.' }, { status: 403 });
    }

    const str = (v: unknown, max = 60) => (typeof v === 'string' ? v.slice(0, max) : null);

    let quiz: any = body.quiz && typeof body.quiz === 'object' ? body.quiz : null;
    if (!quiz && me.email) {
      try {
        const { data: lead } = await admin.from('quiz_leads').select('result').eq('email', me.email)
          .order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (lead?.result) quiz = lead.result;
      } catch {}
    }
    const quizCols = quiz ? {
      quiz_version: Number(quiz.version) || 2,
      quiz_style: str(quiz.style, 20),
      quiz_rhythm: str(quiz.rhythm, 20),
      focus_pillars: Array.isArray(quiz.focus) ? quiz.focus.slice(0, 3).map((x: unknown) => String(x).slice(0, 20)) : null,
      pillar_ratings: quiz.ratings && typeof quiz.ratings === 'object' ? quiz.ratings : null,
      life_answers: quiz.life && typeof quiz.life === 'object' ? quiz.life : null,
      quiz_habit_count: Number(quiz.habitCount) || null,
      quiz_taken_at: new Date().toISOString(),
    } : {};

    const baseRow = {
      auth_id: me.authId,
      email: me.email,
      access_code: code,
      name,
      avatar_type: 'mini-me',
      avatar_name: null,
      avatar_emoji: str(body.avatarEmoji, 8) || '🧑‍🌿',
      chronotype: str(body.chronotype),
      lifestyle_level: str(body.lifestyleLevel),
      archetype_key: str(body.archetypeKey),
      archetype_name: str(body.archetypeName),
      archetype_icon: str(body.archetypeIcon, 8),
      current_week: 1,
      program_start_date: new Date().toISOString(),
    };
    let { data: user, error } = await admin.from('users').insert({ ...baseRow, ...quizCols }).select('id').single();
    if (error && quiz) {
      console.warn('[account/create] saving without quiz columns:', error.message);
      ({ data: user, error } = await admin.from('users').insert(baseRow).select('id').single());
    }
    if (error || !user) {
      console.error('[account/create]', error);
      return NextResponse.json({ error: 'Could not create your account. Please try again.' }, { status: 500 });
    }
    await admin.from('access_codes').update({ redeemed: true, redeemed_by: user.id }).eq('code', found.code);
    await ensureFoundingMembership(user.id, found.code);
    const acc = await loadAccount(user.id);
    return NextResponse.json({ linked: true, ...acc, isAdmin: false });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}