'use client';
// New member set-up:
//   intro → the WELL quiz → result → (sign in, if needed) → name, avatar
//   and access code → app.
// The quiz and its scoring live in lib/quiz.js; the screens in QuizFlow /
// QuizResult. Existing members never see this: they're connected on the
// LinkAccount screen.

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getHabitsForUser } from '../lib/springProgram';
import { useStore } from '../lib/store';
import { createAccount } from '../lib/authClient';
import { hydrateAccount } from '../lib/hydrateAccount';
import { createGoal } from '../lib/goalsTasks';
import { computeResult, resultTitle, starterGoals, fitHabits } from '../lib/quiz';
import { savePlanAnswers } from '../lib/planAnswers';
import QuizFlow from './QuizFlow';
import QuizResult from './QuizResult';

const FONT = 'DM Sans, sans-serif';

// Quiz funnel analytics (anonymous, per browser session)
function sessionId() {
  if (typeof window === 'undefined') return null;
  let id = sessionStorage.getItem('quiz_session_id');
  if (!id) { id = crypto.randomUUID(); sessionStorage.setItem('quiz_session_id', id); }
  return id;
}
async function track(event_type) {
  const id = sessionId(); if (!id) return;
  try { await supabase.from('quiz_funnel_events').insert({ session_id: id, event_type }); } catch {}
}

function savedPublicQuiz() {
  try {
    const s = JSON.parse(localStorage.getItem('well-quiz') || 'null');
    return s && s.answers && Date.now() - (s.at || 0) < 60 * 86400000 ? s.answers : null;
  } catch { return null; }
}

function readPendingQuiz() {
  try {
    if (!localStorage.getItem('well-pending-setup')) return null;
    const s = JSON.parse(localStorage.getItem('well-quiz') || 'null');
    if (!s?.answers || Date.now() - (s.at || 0) >= 60 * 86400000) return null;
    return s;
  } catch { return null; }
}

export default function Onboarding({ onComplete, onNeedSignIn }) {
  const [phase, setPhase] = useState('intro'); // intro | quiz | result | details
  const [prefill, setPrefill] = useState(null);
  const [out, setOut] = useState(null); // QuizFlow output
  const [focusChoice, setFocusChoice] = useState([]);
  const [name, setName] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [avatarType, setAvatarType] = useState('mini-me');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const setHabits = useStore((s) => s.setHabits);

  useEffect(() => {
    const pending = readPendingQuiz();
    if (!pending) { setPrefill(savedPublicQuiz()); return; }
    // Coming back from sign-in: pick up the quiz where it stopped
useEffect(() => {
  try {
    const p = JSON.parse(localStorage.getItem('well-pending-setup') || 'null');
    if (p?.out) { setOut(p.out); setFocusChoice(p.focusChoice || []); setPhase('details'); }
  } catch {}
}, []);
    setOut({
      answers: pending.answers,
      consent: !!pending.consent,
      barriers: pending.barriers || [],
      barriersOther: pending.barriersOther || '',
    });
    setFocusChoice(Array.isArray(pending.focusChoice) ? pending.focusChoice : []);
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) setPhase(data?.session ? 'details' : 'result');
    }).catch(() => { if (!cancelled) setPhase('result'); });
    return () => { cancelled = true; };
  }, []);

  // "Set up my plan": needs an account, so sign in first if needed (answers are kept)
async function startSetup() {
  const { data } = await supabase.auth.getSession();
  if (!data?.session) {
    try { localStorage.setItem('well-pending-setup', JSON.stringify({ out, focusChoice })); } catch {}
    onNeedSignIn?.();
    return;
  }
  setPhase('details');
}

  async function beginSetup() {
    const { data } = await supabase.auth.getSession();
    if (!data?.session) {
      try {
        localStorage.setItem('well-pending-setup', '1');
        if (out?.answers) {
          localStorage.setItem('well-quiz', JSON.stringify({
            answers: out.answers,
            consent: !!out.consent,
            barriers: out.barriers || [],
            barriersOther: out.barriersOther || '',
            focusChoice,
            at: Date.now(),
          }));
        }
      } catch {}
      onNeedSignIn?.();
      return;
    }
    setPhase('details');
  }

  const result = useMemo(() => (out ? computeResult(out.answers, { consent: out.consent, barriers: out.barriers, focusChoice }) : null), [out, focusChoice]);

  async function finish(e) {
    e.preventDefault();
    if (!name.trim()) { setError('Please enter your name.'); return; }
    if (!accessCode.trim()) { setError('Please enter your access code.'); return; }
    setBusy(true); setError('');
    try {
      const avatarEmojis = { pet: '🦔', 'mini-me': '🧑‍🌿', simple: '📊' };
      const created = await createAccount({
        accessCode: accessCode.trim().toLowerCase(),
        name: name.trim(),
        avatarType,
        avatarName: avatarType === 'pet' ? 'Fern' : null,
        avatarEmoji: avatarEmojis[avatarType] || '🧑‍🌿',
        chronotype: result.clock,
        lifestyleLevel: result.level,
        // The program underneath (same 8 programs as before); the label is the new result
        archetypeKey: result.program,
        archetypeName: resultTitle(result),
        archetypeIcon: '🌿',
        quiz: result,
      });
      const user = created.user;
      hydrateAccount(user, created.stats);

      // Program habits, fitted to their time and answers
      setHabits(fitHabits(getHabitsForUser(result.program, 1), result));

      // Optional answers (only with consent) — stored apart from the profile
      if (out.consent) await savePlanAnswers(user.id, { consent: true, barriers: out.barriers, other: out.barriersOther });

      // One starter goal per focus pillar
      for (const g of starterGoals(result)) {
        await createGoal(user.id, { name: g.name, category: g.pillar, weekly_target: g.target, steps: g.steps, description: g.description, is_custom: false });
      }

      try {
        await supabase.from('community_posts').insert({
          user_id: user.id, user_name: user.name, user_avatar_emoji: user.avatar_emoji,
          content: 'Just started their WELL plan! Let’s bloom 🌱', post_type: 'milestone',
        });
      } catch {}
      try { localStorage.removeItem('well-quiz'); localStorage.removeItem('well-pending-setup'); } catch {}
      track('account_created');
      onComplete();
    } catch (err) {
      console.error(err);
      setError(err?.status ? err.message : 'Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }

  // ── Intro ──
  if (phase === 'intro') {
    return (
      <div style={{ minHeight: '100vh', background: '#f7f3ed', fontFamily: FONT, color: '#1f2a1f', display: 'flex', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: 520, padding: '48px 22px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontFamily: 'Instrument Serif, serif', fontSize: 28 }}>WELL</div>
          <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 38, lineHeight: 1.08, margin: 0 }}>
            Find your wellness style, <em style={{ color: '#3f6f3f' }}>fitted to your real life</em>
          </h1>
          <p style={{ fontSize: 15.5, lineHeight: 1.65, color: '#4a4a42', margin: 0 }}>
            A few questions about how you like to look after yourself and what your days actually look like. Your answers shape your goals, your habits and when your plan puts them.
          </p>
          <div style={{ fontSize: 13, color: '#6b6b63' }}>About 4 minutes · 14 questions</div>
          {prefill ? (
            <>
              <button onClick={() => { track('quiz_resumed'); setPhase('quiz'); }} style={{ padding: 16, borderRadius: 14, border: 'none', background: '#2d5a2d', color: 'white', fontSize: 16, fontWeight: 700, cursor: 'pointer', fontFamily: FONT }}>
                Continue with my quiz result
              </button>
              <button onClick={() => { setPrefill(null); track('quiz_started'); setPhase('quiz'); }} style={{ background: 'none', border: 'none', color: '#5a7a5a', fontSize: 14, cursor: 'pointer', fontFamily: FONT, padding: 8 }}>
                Take the quiz again
              </button>
            </>
          ) : (
            <button onClick={() => { track('quiz_started'); setPhase('quiz'); }} style={{ padding: 16, borderRadius: 14, border: 'none', background: '#2d5a2d', color: 'white', fontSize: 16, fontWeight: 700, cursor: 'pointer', fontFamily: FONT }}>
              Start the quiz
            </button>
          )}
        </div>
      </div>
    );
  }

  // ── Quiz ──
  if (phase === 'quiz') {
    return (
      <QuizFlow
        mode="app"
        initialAnswers={prefill}
        startAtExtras={!!prefill}
        onCancel={() => setPhase('intro')}
        onDone={(o) => { setOut(o); setFocusChoice([]); track('quiz_completed'); setPhase('result'); }}
      />
    );
  }

  // ── Result ──
  if (phase === 'result' && result) {
    return (
      <QuizResult
        result={result}
        mode="app"
        focusChoice={focusChoice}
        onFocusChoice={setFocusChoice}
        primaryLabel="Set up my plan"
        onPrimary={beginSetup}
        secondary={<button onClick={() => setPhase('quiz')} style={{ background: 'none', border: 'none', color: '#5a7a5a', fontSize: 14, cursor: 'pointer', fontFamily: FONT, padding: 8 }}>Change my answers</button>}
      />
    );
  }

  // ── Name, avatar, access code ──
  const input = { padding: '13px 14px', borderRadius: 12, border: '1.5px solid #e3ddd2', fontSize: 16, fontFamily: FONT, width: '100%', boxSizing: 'border-box' };
  return (
    <div style={{ minHeight: '100vh', background: '#f7f3ed', fontFamily: FONT, color: '#1f2a1f', display: 'flex', justifyContent: 'center' }}>
      <form onSubmit={finish} style={{ width: '100%', maxWidth: 520, padding: '36px 22px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 32, margin: 0 }}>Almost there</h1>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>What should we call you?
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" style={input} />
        </label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Your companion</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
            {[['mini-me', '🧑‍🌿', 'Mini-you'], ['pet', '🦔', 'Pet'], ['simple', '📊', 'Simple']].map(([k, icon, label]) => (
              <button type="button" key={k} onClick={() => setAvatarType(k)} aria-pressed={avatarType === k}
                style={{ padding: '12px 6px', borderRadius: 12, border: `2px solid ${avatarType === k ? '#2d5a2d' : '#e3ddd2'}`, background: avatarType === k ? '#eef5ee' : 'white', cursor: 'pointer', fontFamily: FONT }}>
                <div style={{ fontSize: 26 }}>{icon}</div><div style={{ fontSize: 12, color: '#5f5f57', marginTop: 4 }}>{label}</div>
              </button>
            ))}
          </div>
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>Access code
          <input value={accessCode} onChange={(e) => setAccessCode(e.target.value)} autoCapitalize="none" placeholder="From your purchase email" style={input} />
        </label>
        {error && <div style={{ background: '#fdf0f0', border: '1px solid #e0a0a0', borderRadius: 10, padding: '10px 14px', fontSize: 13.5, color: '#a03a3a', lineHeight: 1.5 }}>{error}</div>}
        <button type="submit" disabled={busy} style={{ padding: 16, borderRadius: 14, border: 'none', background: busy ? '#c8d8c8' : '#2d5a2d', color: 'white', fontSize: 16, fontWeight: 700, cursor: 'pointer', fontFamily: FONT }}>
          {busy ? 'Setting up your plan…' : 'Start my plan'}
        </button>
        <button type="button" onClick={() => setPhase('result')} style={{ background: 'none', border: 'none', color: '#5a7a5a', fontSize: 14, cursor: 'pointer', fontFamily: FONT }}>‹ Back to my result</button>
        <p style={{ fontSize: 13, color: '#888', textAlign: 'center', margin: 0 }}>
          No code yet? <a href={process.env.NEXT_PUBLIC_FOUNDING_URL || 'https://jbeastudios.com/products/the-well-app'} style={{ color: '#2d5a2d' }}>Become a founding member</a>
        </p>
      </form>
    </div>
  );
}
