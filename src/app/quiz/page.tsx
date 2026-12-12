'use client';
// Public quiz: jbeastudios-friendly link (…/quiz). No sign-in. Ends with the
// result on screen + a copy by email, and the founding member offer.
import { useMemo, useState } from 'react';
import QuizFlow from '../../components/QuizFlow';
import QuizResult from '../../components/QuizResult';
import { computeResult } from '../../lib/quiz';

const FOUNDING_URL = process.env.NEXT_PUBLIC_FOUNDING_URL || 'https://jbeastudios.com/products/the-well-app';

export default function PublicQuiz() {
  const [done, setDone] = useState<any>(null);
  const [focusChoice, setFocusChoice] = useState<string[]>([]);
  const [error, setError] = useState('');

  const result = useMemo(() => (done ? computeResult(done.answers, { focusChoice }) : null), [done, focusChoice]);

  async function onDone(out: any) {
    setError('');
    const r = computeResult(out.answers, {});
    console.log(out.answers.pillars, r.focus);
    setDone(out);
    // Keep it on this device, so the app can pick it up after purchase
    try { localStorage.setItem('well-quiz', JSON.stringify({ answers: out.answers, at: Date.now() })); } catch {}
    try {
      const res = await fetch('/api/quiz-lead', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...out.lead, result: r }),
      });
      if (!res.ok) setError('We couldn’t email your result just now, but here it is.');
    } catch { setError('We couldn’t email your result just now, but here it is.'); }
  }

  if (!done || !result) return <QuizFlow mode="public" onDone={onDone} onCancel={() => { window.location.href = 'https://jbeastudios.com'; }} />;

  return (
    <QuizResult
      result={result}
      name={done.lead?.name}
      mode="public"
      focusChoice={focusChoice}
      onFocusChoice={setFocusChoice}
      primaryLabel="Become a founding member"
      onPrimary={() => { window.location.href = FOUNDING_URL; }}
      secondary={
        <div style={{ fontFamily: 'DM Sans, sans-serif', fontSize: 13, color: '#6b6b63', lineHeight: 1.6, textAlign: 'center' }}>
          {error ? <div style={{ color: '#a4532e', marginBottom: 6 }}>{error}</div> : <div style={{ marginBottom: 6 }}>A copy is on its way to your inbox.</div>}
          Your goals and daily steps are ready inside WELL.
        </div>
      }
    />
  );
}
