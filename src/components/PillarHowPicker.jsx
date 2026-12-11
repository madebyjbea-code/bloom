'use client';

// Step 1 of Plan: how you'll cover this pillar today.
// Controlled by the parent. `value` is today's choice; `onChange(choice)` saves it.
//   choice = { source: 'goal', id, label, steps } | { source: 'custom', label } | null

import { useEffect, useState } from 'react';
import { getCustomHows, addCustomHow, getTodayHow, setTodayHow, clearTodayHow } from '../lib/pillarPlans';
import { goalSteps, goalPillar } from '../lib/pillarGoals';
import { getGoals } from '../lib/goalsTasks';

const FONT = 'DM Sans,sans-serif';
const sub = { fontSize: 11, fontWeight: 600, color: '#888', marginBottom: 6 };
const chip = (on) => ({
  padding: '8px 12px', borderRadius: 99, fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
  fontFamily: FONT, textAlign: 'left',
  border: `1.5px solid ${on ? '#5a7a5a' : '#e8e4de'}`,
  background: on ? '#f0f7f0' : 'white', color: on ? '#3a6a3a' : '#555',
});

export default function PillarHowPicker({ pillarKey, goals = [], loading = false, value, onChange }) {
  const [custom, setCustom] = useState(() => getCustomHows(pillarKey));
  const [text, setText] = useState('');

  const isGoalOn = (g) => value?.source === 'goal' && value.id === g.id;
  const isCustomOn = (label) => value?.source === 'custom' && value.label === label;

  function useText() {
    const t = text.trim();
    if (!t) return;
    addCustomHow(pillarKey, t);
    setCustom(getCustomHows(pillarKey));
    onChange({ source: 'custom', label: t });
    setText('');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16, fontFamily: FONT }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.8px', textTransform: 'uppercase', color: '#5a7a5a' }}>
        1 · How will you cover it today?
      </div>

      {loading && <div style={{ fontSize: 12, color: '#aaa' }}>Loading your goals…</div>}

      {!loading && goals.length > 0 && (
        <div>
          <div style={sub}>Your goals</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {goals.map((g) => (
              <button key={g.id}
                onClick={() => onChange({ source: 'goal', id: g.id, label: g.name, steps: goalSteps(g) })}
                style={chip(isGoalOn(g))}>
                🎯 {g.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {!loading && goals.length === 0 && (
        <div style={{ fontSize: 12, color: '#999', lineHeight: 1.5 }}>
          No goals under this pillar yet. Add one in Goals, or type something below.
        </div>
      )}

      {custom.length > 0 && (
        <div>
          <div style={sub}>Saved before</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {custom.map((label) => (
              <button key={label}
                onClick={() => onChange({ source: 'custom', label })}
                style={chip(isCustomOn(label))}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <div style={sub}>Something else</div>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') useText(); }}
            placeholder="e.g. Pilates class"
            aria-label="Something else"
            style={{ flex: 1, minWidth: 0, padding: '9px 12px', borderRadius: 10, border: '1.5px solid #e8e4de', fontSize: 13, fontFamily: FONT }}
          />
          <button onClick={useText} disabled={!text.trim()}
            style={{ padding: '0 14px', borderRadius: 10, border: 'none', fontSize: 12.5, fontWeight: 600, fontFamily: FONT,
              background: text.trim() ? '#5a7a5a' : '#e8e4de', color: 'white', cursor: text.trim() ? 'pointer' : 'not-allowed' }}>
            Use
          </button>
        </div>
      </div>

      {value && (
        <button onClick={() => onChange(null)}
          style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: '#999', fontSize: 11.5, cursor: 'pointer', textDecoration: 'underline', fontFamily: FONT, padding: 0 }}>
          Clear today's choice
        </button>
      )}
    </div>
  );
}
export function PillarHowSheet({ pillar, userId, onContinue, onClose }) {
  const [how, setHow] = useState(() => getTodayHow(pillar.key));
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    if (!userId) { setLoading(false); return; }
    getGoals(userId).then((list) => {
      if (!alive) return;
      setGoals(list.filter((g) => !g.linked_habit_key && goalPillar(g) === pillar.key));
      setLoading(false);
    });
    return () => { alive = false; };
  }, [userId, pillar.key]);

  function pick(choice) {
    setHow(choice);
    if (choice) setTodayHow(pillar.key, choice);
    else clearTodayHow(pillar.key);
  }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 220, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: 'white', borderRadius: 24, padding: 24, width: 440, maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto', fontFamily: FONT }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ fontFamily: 'Instrument Serif,serif', fontSize: 22, margin: 0 }}>{pillar.icon} {pillar.label}</h2>
          <button onClick={onClose} aria-label="Close" style={{ width: 30, height: 30, borderRadius: '50%', border: '1.5px solid #e8e4de', background: 'transparent', cursor: 'pointer', fontSize: 15 }}>✕</button>
        </div>
        <PillarHowPicker pillarKey={pillar.key} goals={goals} loading={loading} value={how} onChange={pick} />
        <button onClick={onContinue}
          style={{ width: '100%', padding: 13, borderRadius: 12, border: 'none', background: '#5a7a5a', color: 'white', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: FONT }}>
          {how ? 'Continue' : 'Skip for now'}
        </button>
      </div>
    </div>
  );
}