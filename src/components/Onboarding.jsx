'use client';
// New member set-up, after purchase. The quiz lives at /quiz (one quiz only).
// This screen: enter the access code from the purchase email, confirm the
// name and companion, and create the account.

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getHabitsForUser } from '../lib/springProgram';
import { useStore } from '../lib/store';
import { createAccount } from '../lib/authClient';
import { hydrateAccount } from '../lib/hydrateAccount';
import { createGoal } from '../lib/goalsTasks';
import { computeResult, resultTitle, starterGoals, fitHabits } from '../lib/quiz';
import { savePlanAnswers } from '../lib/planAnswers';

const FONT = 'DM Sans, sans-serif';
const FOUNDING_URL = process.env.NEXT_PUBLIC_FOUNDING_URL || 'https://jbeastudios.com/products/the-well-app';

function readQuiz() {
  try {
    const s = JSON.parse(localStorage.getItem('well-quiz') || 'null');
    return s && s.answers && Date.now() - (s.at || 0) < 60 * 86400000 ? s : null;
  } catch { return null; }
}

export default function Onboarding({ onComplete }) {
  const [saved, setSaved] = useState(null);      // quiz result saved on this device
  const [checked, setChecked] = useState(false);
  const [name, setName] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const avatarType = 'mini-me'; // people only, for now
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const setHabits = useStore((s) => s.setHabits);

  useEffect(() => {
    setSaved(readQuiz());
    setChecked(true);
  }, []);

  const result = saved ? computeResult(saved.answers, { consent: false, barriers: [], focusChoice: [] }) : null;

  async function finish(e) {
    e.preventDefault();
    if (!name.trim()) { setError('Please enter your name.'); return; }
    if (!accessCode.trim()) { setError('Please enter your access code.'); return; }
    setBusy(true);
    setError('');
    try {
      const r = result || {
        clock: 'bear', level: 'building', program: 'steadybuilder', style: 'flex', rhythm: 'settled',
        focus: [], habitCount: 4, smaller: false, barriers: [], life: {},
      };
      const created = await createAccount({
        accessCode: accessCode.trim().toLowerCase(),
        name: name.trim(),
        avatarType: 'mini-me',
        avatarName: null,
        avatarEmoji: avatarEmojis[avatarType] || '🧑‍🌿',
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

      if (saved?.answers && saved.consent) {
        await savePlanAnswers(user.id, { consent: true, barriers: saved.barriers || [], other: saved.barriersOther || '' });
      }
      for (const g of starterGoals(r)) {
        await createGoal(user.id, { name: g.name, category: g.pillar, weekly_target: g.target, steps: g.steps, description: g.description, is_custom: false });
      }
      try { localStorage.removeItem('well-quiz'); } catch {}
      onComplete();
    } catch (err) {
      console.error(err);
      setError(err?.status ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!checked) return null;

  const wrap = { minHeight: '100vh', background: '#f7f3ed', fontFamily: FONT, color: '#1f2a1f', display: 'flex', justifyContent: 'center' };
  const input = { padding: '13px 14px', borderRadius: 12, border: '1.5px solid #e3ddd2', fontSize: 16, fontFamily: FONT, width: '100%', boxSizing: 'border-box' };

  // No quiz on this device: send them to /quiz first
  if (!saved) {
    return (
      <div style={wrap}>
        <div style={{ width: '100%', maxWidth: 480, padding: '56px 22px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 32, margin: 0 }}>Take the quiz first</h1>
          <p style={{ fontSize: 15, lineHeight: 1.6, color: '#4a4a42', margin: 0 }}>
            It takes about 3 minutes and shapes your plan. Once you've got your result, come back here and enter your access code.
          </p>
          <a href="/quiz" style={{ display: 'block', textAlign: 'center', padding: 16, borderRadius: 14, background: '#2d5a2d', color: 'white', fontSize: 16, fontWeight: 700, textDecoration: 'none' }}>
            Take the quiz
          </a>
          <button onClick={() => window.location.reload()} style={{ background: 'none', border: 'none', color: '#5a7a5a', fontSize: 14, cursor: 'pointer', fontFamily: FONT, padding: 8 }}>
            I've taken it, continue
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
          <div style={{ fontFamily: 'Instrument Serif, serif', fontSize: 26 }}>{resultTitle(result)}</div>
        </div>

        <h2 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 26, margin: '8px 0 0' }}>Enter your access code</h2>
        <p style={{ fontSize: 13.5, color: '#666', lineHeight: 1.5, margin: 0 }}>
          It's in your purchase email, starting bloom-spring-.
        </p>
        <input value={accessCode} onChange={(e) => setAccessCode(e.target.value)} autoCapitalize="none" placeholder="bloom-spring-.." style={input} />

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>What should we call you?
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" style={input} />
        </label>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Your companion</span>
        </div>

        {error && <div style={{ background: '#fdf0f0', border: '1px solid #e0a0a0', borderRadius: 10, padding: '10px 14px', fontSize: 13.5, color: '#a03a3a', lineHeight: 1.5 }}>{error}</div>}

        <button type="submit" disabled={busy} style={{ padding: 16, borderRadius: 14, border: 'none', background: busy ? '#c8d8c8' : '#2d5a2d', color: 'white', fontSize: 16, fontWeight: 700, cursor: 'pointer', fontFamily: FONT }}>
          {busy ? 'Setting up your plan…' : 'Start my plan'}
        </button>

        <p style={{ fontSize: 13, color: '#888', textAlign: 'center', margin: 0 }}>
          Don't have a code? <a href={FOUNDING_URL} style={{ color: '#2d5a2d' }}>Become a founding member</a>
        </p>
      </form>
    </div>
  );
}