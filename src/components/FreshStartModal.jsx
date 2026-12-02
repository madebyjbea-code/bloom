'use client';
// Settings → "Start fresh". Clears the plan, never the history:
// logs, pillar history, health, coins, Green Energy, avatar and reflections all stay.
import { useState } from 'react';

const opt = (on) => ({
  display: 'flex', gap: 10, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 12, cursor: 'pointer',
  border: `1.5px solid ${on ? '#8aad8a' : '#e8e4de'}`, background: on ? '#f3f8f3' : 'white', textAlign: 'left',
  fontFamily: 'DM Sans,sans-serif', width: '100%',
});

export default function FreshStartModal({ open, onClose, onConfirm, onRetake }) {
  const [habits, setHabits] = useState(true);
  const [habitMode, setHabitMode] = useState('restart'); // 'restart' | 'blank'
  const [goals, setGoals] = useState(true);
  const [quitting, setQuitting] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!open) return null;

  const nothing = !habits && !goals && !quitting;

  async function go() {
    if (nothing) return;
    setBusy(true);
    try { await onConfirm({ habits, habitMode, goals, quitting }); } finally { setBusy(false); }
  }

  const Check = ({ on }) => (
    <span style={{ width: 18, height: 18, borderRadius: 5, flexShrink: 0, marginTop: 1, border: `2px solid ${on ? '#5a7a5a' : '#ccc'}`, background: on ? '#5a7a5a' : 'white', color: 'white', fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{on ? '✓' : ''}</span>
  );
  const Radio = ({ on }) => (
    <span style={{ width: 16, height: 16, borderRadius: '50%', flexShrink: 0, marginTop: 2, border: `2px solid ${on ? '#5a7a5a' : '#ccc'}`, background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {on && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#5a7a5a' }} />}
    </span>
  );

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(20,30,20,0.45)', zIndex: 400, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: 'white', borderRadius: 24, padding: 24, maxWidth: 480, width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
        <h2 style={{ fontFamily: 'Instrument Serif,serif', fontSize: 26, fontWeight: 400, margin: '0 0 6px' }}>🌱 Start fresh</h2>
        <p style={{ fontSize: 13.5, color: '#666', lineHeight: 1.6, margin: '0 0 16px' }}>
          A clean slate for your plan. Your history stays: every log, your pillar history, health, coins, Green Energy, mini-you and reflections.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button onClick={() => setHabits(!habits)} style={opt(habits)}>
            <Check on={habits} />
            <span><span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#2a2a2a' }}>Reset my daily habits</span>
              <span style={{ display: 'block', fontSize: 12, color: '#888', marginTop: 2 }}>Clears your habit list, the habits you added yourself and your energy-mode stacks.</span></span>
          </button>
          {habits && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingLeft: 28 }}>
              <button onClick={() => setHabitMode('restart')} style={{ ...opt(habitMode === 'restart'), padding: '10px 12px' }}>
                <Radio on={habitMode === 'restart'} />
                <span><span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>Restart my program at week 1</span>
                  <span style={{ display: 'block', fontSize: 11.5, color: '#888', marginTop: 2 }}>Starter habits again, building up week by week.</span></span>
              </button>
              <button onClick={() => setHabitMode('blank')} style={{ ...opt(habitMode === 'blank'), padding: '10px 12px' }}>
                <Radio on={habitMode === 'blank'} />
                <span><span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>Start with an empty list</span>
                  <span style={{ display: 'block', fontSize: 11.5, color: '#888', marginTop: 2 }}>Pick your own habits, or choose a new program from Courses.</span></span>
              </button>
            </div>
          )}

          <button onClick={() => setGoals(!goals)} style={opt(goals)}>
            <Check on={goals} />
            <span><span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#2a2a2a' }}>Archive my current goals</span>
              <span style={{ display: 'block', fontSize: 12, color: '#888', marginTop: 2 }}>They move out of the way, with their progress kept, so you can set new ones.</span></span>
          </button>

          <button onClick={() => setQuitting(!quitting)} style={opt(quitting)}>
            <Check on={quitting} />
            <span><span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#2a2a2a' }}>Clear the habits I&apos;m stopping</span>
              <span style={{ display: 'block', fontSize: 12, color: '#888', marginTop: 2 }}>Stops tracking them. Past logs are kept.</span></span>
          </button>

          <button onClick={onRetake} style={{ ...opt(false), borderStyle: 'dashed' }}>
            <span style={{ width: 18, flexShrink: 0, textAlign: 'center' }}>↻</span>
            <span><span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#2a2a2a' }}>Retake the quiz</span>
              <span style={{ display: 'block', fontSize: 12, color: '#888', marginTop: 2 }}>A new result and a plan fitted to your life right now. Your history stays.</span></span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
          <button onClick={onClose} style={{ flex: 1, padding: 12, borderRadius: 12, border: '1.5px solid #e8e4de', background: 'white', color: '#888', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'DM Sans,sans-serif' }}>Cancel</button>
          <button onClick={go} disabled={busy || nothing}
            style={{ flex: 2, padding: 12, borderRadius: 12, border: 'none', background: busy || nothing ? '#c8d8c8' : '#2d5a2d', color: 'white', fontSize: 13, fontWeight: 600, cursor: busy || nothing ? 'default' : 'pointer', fontFamily: 'DM Sans,sans-serif' }}>
            {busy ? 'Starting fresh…' : 'Start fresh'}
          </button>
        </div>
      </div>
    </div>
  );
}
