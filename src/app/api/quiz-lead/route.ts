// src/app/api/quiz-lead/route.ts
// Public quiz: saves the person's result + email (server-side, so the
// quiz_leads table is never readable from the browser) and emails them a copy
// through Resend when RESEND_API_KEY is set.
import { NextRequest, NextResponse } from 'next/server';
import { adminClient } from '../../../lib/serverAuth';

export const dynamic = 'force-dynamic';

const STYLE: Record<string, string> = { rooted: 'Rooted', flex: 'Flex', intuitive: 'Intuitive' };
const RHYTHM: Record<string, string> = { settled: 'settled', changing: 'changing', full: 'full' };
const PILLAR: Record<string, string> = { sleep: 'Sleep', movement: 'Movement', nourish: 'Nourish', water: 'Hydration', mindfulness: 'Mindfulness', connection: 'Connection' };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
  const name = String(body.name || '').trim().slice(0, 60);
  const r = body.result && typeof body.result === 'object' ? body.result : null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || !r || !STYLE[r.style] || !RHYTHM[r.rhythm]) {
    return NextResponse.json({ error: 'Please check your name and email.' }, { status: 400 });
  }
  // Only keep what the result needs (the public quiz never asks health questions)
  const result = {
    version: 2, style: r.style, rhythm: r.rhythm, clock: String(r.clock || '').slice(0, 10), level: String(r.level || '').slice(0, 20),
    focus: Array.isArray(r.focus) ? r.focus.filter((p: string) => PILLAR[p]).slice(0, 3) : [],
    ratings: r.ratings && typeof r.ratings === 'object' ? r.ratings : {},
    life: r.life && typeof r.life === 'object' ? r.life : {},
    program: String(r.program || '').slice(0, 20), habitCount: Number(r.habitCount) || null,
  };

  try {
    const { error } = await adminClient().from('quiz_leads').insert({ email, name, newsletter: !!body.newsletter, result });
    if (error) throw error;
  } catch (e) {
    console.error('[quiz-lead] save', e);
    return NextResponse.json({ error: 'Could not save your result right now.' }, { status: 500 });
  }

  // Email a copy (best effort — the result is already on their screen)
  const key = process.env.RESEND_API_KEY;
  const from = process.env.QUIZ_EMAIL_FROM || 'WELL <hello@jbeastudios.com>';
  const cta = process.env.NEXT_PUBLIC_FOUNDING_URL || 'https://jbeastudios.com/products/the-well-app';
  if (key) {
    const title = `${STYLE[result.style]}, in a ${RHYTHM[result.rhythm]} season`;
    const focus = result.focus.map((p: string) => PILLAR[p]).join(' and ');
    const html = `<div style="font-family:Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#1f2a1f">
      <div style="background:#1a2e1a;color:#f7f3ed;border-radius:18px;padding:26px 24px">
        <div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#a9c4a9">${esc(name)}, your wellness style</div>
        <div style="font-family:Georgia,serif;font-size:32px;line-height:1.1;margin-top:8px">${esc(title)}</div>
      </div>
      <p style="font-size:15px;line-height:1.6">Your plan would start with <strong>${esc(focus || 'the pillars that need you most')}</strong>, fitted to the time you have and the way your weeks actually go.</p>
      <p style="font-size:15px;line-height:1.6">Your goals and daily steps are ready inside WELL.</p>
      <p><a href="${esc(cta)}" style="display:inline-block;background:#2d5a2d;color:#fff;text-decoration:none;font-weight:700;border-radius:99px;padding:14px 26px">Become a founding member</a></p>
      <p style="font-size:12px;color:#888">You're receiving this because you took the WELL quiz.</p>
    </div>`;
    try {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [email], subject: `Your WELL result: ${title}`, html }),
      });
    } catch (e) { console.warn('[quiz-lead] email', e); }
  }
  return NextResponse.json({ ok: true });
}
