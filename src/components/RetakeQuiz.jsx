'use client';
// Settings → Start fresh → Retake the quiz. Full-screen quiz, then the new
// result; "Use this plan" updates the profile, the optional answers and adds
// starter goals for focus pillars that don't have a goal yet. History stays.
import { useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useStore } from '../lib/store';
import { createGoal, getGoals } from '../lib/goalsTasks';
import { computeResult, resultTitle, starterGoals } from '../lib/quiz';
import { goalPillar } from '../lib/pillarGoals';
import { savePlanAnswers } from '../lib/planAnswers';
import QuizFlow from './QuizFlow';
import QuizResult from './QuizResult';

export default function RetakeQuiz({ userId, onClose, onSaved }) {
  const [out, setOut] = useState(null);
  const [focusChoice, setFocusChoice] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const setUser = useStore((s) => s.setUser);

  const result = useMemo(() => (out ? computeResult(out.answers, { consent: out.consent, barriers: out.barriers, focusChoice }) : null), [out, focusChoice]);

  async function save() {
    setBusy(true); setError('');
    const label = resultTitle(result);
    const base = { chronotype: result.clock, lifestyle_level: result.level, archetype_key: result.program, archetype_name: label, archetype_icon: '🌿' };
    const quizCols = {
      quiz_version: result.version, quiz_style: result.style, quiz_rhythm: result.rhythm, focus_pillars: result.focus,
      pillar_ratings: result.ratings, life_answers: result.life, quiz_habit_count: result.habitCount, quiz_taken_at: new Date().toISOString(),
    };
    try {
      let { error: e1 } = await supabase.from('users').update({ ...base, ...quizCols }).eq('id', userId);
      if (e1) ({ error: e1 } = await supabase.from('users').update(base).eq('id', userId)); // quiz columns not added yet
      if (e1) throw e1;
      await savePlanAnswers(userId, { consent: out.consent, barriers: out.barriers, other: out.barriersOther });
      // Starter goals only for focus pillars with no active goal yet
      const existing = await getGoals(userId);
      const covered = new Set(existing.filter((g) => !g.linked_habit_key).map((g) => goalPillar(g)));
      for (const g of starterGoals(result)) {
        if (covered.has(g.pillar)) continue;
        await createGoal(userId, { name: g.name, category: g.pillar, weekly_target: g.target, steps: g.steps, description: g.description, is_custom: false });
      }
      setUser({ chronotype: result.clock, lifestyleLevel: result.level, archetypeKey: result.program, archetypeName: label, archetypeIcon: '🌿' });
      onSaved?.(label);
    } catch (e) {
      console.error('retake', e);
      setError('Couldn’t save your new result. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 500, overflowY: 'auto', background: '#f7f3ed' }}>
      {!result ? (
        <QuizFlow mode="retake" onCancel={onClose} onDone={(o) => { setOut(o); setFocusChoice([]); }} />
      ) : (
        <QuizResult
          result={result}
          mode="app"
          focusChoice={focusChoice}
          onFocusChoice={setFocusChoice}
          primaryLabel="Use this plan"
          onPrimary={save}
          busy={busy}
          secondary={
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, fontFamily: 'DM Sans, sans-serif' }}>
              {error && <div style={{ color: '#a4532e', fontSize: 13 }}>{error}</div>}
              <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#6b6b63', fontSize: 14, cursor: 'pointer', padding: 8, fontFamily: 'inherit' }}>Keep my current plan</button>
            </div>
          }
        />
      )}
    </div>
  );
}
