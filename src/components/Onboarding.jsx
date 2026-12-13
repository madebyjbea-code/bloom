'use client';
// New member set-up, after the buyer has signed in with their order email and code.
// The quiz result came with the sign-in (from quiz_leads), so this screen only asks for a name.
import { useEffect, useState } from 'react';
import { getHabitsForUser } from '../lib/springProgram';
import { useStore } from '../lib/store';
import { createAccount, pendingRedeem, clearPendingRedeem } from '../lib/authClient';
import { hydrateAccount } from '../lib/hydrateAccount';
import { createGoal } from '../lib/goalsTasks';
import { computeResult, resultTitle, starterGoals, fitHabits } from '../lib/quiz';

const FONT = 'DM Sans, sans-serif';

// Quiz result from quiz_leads → the shape the app expects
function fromLead(q) {
  if (!q) return null;
  return computeResult(q.answers || {}, { consent: false, barriers: [], focusChoice: q.focus || [] }) && {
    version: q.version || 2,
    style: q.style || 'flex',
    rhythm: q.rhythm || 'settled',
    clock: q.clock || 'bear',
    level: q.level || 'building',
    focus: q.focus || [],
    ratings: q.ratings || {},
    life: q.life || {},
    program: q.program || 'steadybuilder',
    habitCount: q.habitCount || 4,
    smaller: !!q.smaller,
    barriers: [],
  };
}

const DEFAULT_RESULT = {
  version: 2, style: 'flex', rhythm: 'settled', clock: 'bear', level: 'building',
  focus: [], ratings: {}, life: {}, program: 'steadybuilder', habitCount: 4, smaller: false, barriers: [],
};

export default function Onboarding({ onComplete }) {
  const [pending, setPending] = useState(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const setHabits = useStore((s) => s.setHabits);

  useEffect(() => { setPending(pendingRedeem()); }, []);

  // Quiz from the purchase-time lead, or sensible defaults
  const r = fromLead(pending?.quiz) || DEFAULT_RESULT;

  async function finish(e) {
    e.preventDefault();
    if (!pending?.code) { setError('Your sign-in has expired. Please sign in again with your code.'); return; }
    if (!name.trim()) { setError('Please enter your name.'); return; }
    setBusy(true);
    setError('');
    try {
      const created = await createAccount({
        accessCode: pending.code,
        name: name.trim(),
        avatarType: 'mini-me',
        avatarEmoji: '🧑‍🌿',
        chronotype: r.clock,
        lifestyleLevel: r.level,
        archetypeKey: r.program,
        archetypeName: resultTitle(r),
        archetypeIcon: '🌿',
        quiz: r,
      });
      const user = created.user;
      hydrateAccount(user, created.stats);
      setHabits(fitHabits(getHabitsForUser(r.program, 1), r));
      for (const g of starterGoals(r)) {
        await createGoal(user.id, { name: g.name, category: g.pillar, weekly_target: g.target, steps: g.steps, description: g.description, is_custom: false });
      }
      try { localStorage.removeItem('well-quiz'); } catch {}
      clearPendingRedeem();
      onComplete();
    } catch (err) {
      console.error(err);
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const wrap = { minHeight: '100vh', background: '#f7f3ed', fontFamily: FONT, color: '#1f2a1f', display: 'flex', justifyContent: 'center' };
  const input = { padding: '13px 14px', borderRadius: 12, border: '1.5px solid #e3ddd2', fontSize: 16, fontFamily: FONT, width: '100%', boxSizing: 'border-box' };

  // Signed in without a pending buyer session (e.g. refreshed after a long wait)
  if (!pending) {
    return (
      <div style={wrap}>
        <div style={{ width: '100%', maxWidth: 480, padding: '56px 22px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 30, margin: 0 }}>Let’s get you signed in</h1>
          <p style={{ fontSize: 15, lineHeight: 1.6, color: '#4a4a42', margin: 0 }}>
            Go back to sign in, choose “I bought WELL”, and enter the email you bought with and your access code.
          </p>
          <button onClick={() => { window.location.reload(); }} style={{ padding: 16, borderRadius: 14, border: 'none', background: '#2d5a2d', color: 'white', fontSize: 16, fontWeight: 700, cursor: 'pointer', fontFamily: FONT }}>
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={wrap}>
      <form onSubmit={finish} style={{ width: '100%', maxWidth: 520, padding: '36px 22px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#4f6b4f' }}>Your result</div>
          <div style={{ fontFamily: 'Instrument Serif, serif', fontSize: 26 }}>{resultTitle(r)}</div>
        </div>

        <h2 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 26, margin: '8px 0 0' }}>Almost there</h2>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>What should we call you?
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" style={input} />
        </label>

        {error && <div style={{ background: '#fdf0f0', border: '1px solid #e0a0a0', borderRadius: 10, padding: '10px 14px', fontSize: 13.5, color: '#a03a3a', lineHeight: 1.5 }}>{error}</div>}

        <button type="submit" disabled={busy} style={{ padding: 16, borderRadius: 14, border: 'none', background: busy ? '#c8d8c8' : '#2d5a2d', color: 'white', fontSize: 16, fontWeight: 700, cursor: 'pointer', fontFamily: FONT }}>
          {busy ? 'Setting up your plan…' : 'Start my plan'}
        </button>
      </form>
    </div>
  );
}