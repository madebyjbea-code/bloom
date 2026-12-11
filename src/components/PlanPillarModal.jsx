'use client';

// "＋ Plan" for a pillar: put it in a routine step, or give it a time.

import { useState } from 'react';
import { DEFAULT_ROUTINES, PILLAR_BADGE } from './TabRoutines';
import {
  getPlannedTimes, setPlannedTime, clearPlannedTime, fmtTime,
} from '../lib/pillarPlans';

const FONT = 'DM Sans,sans-serif';

// A sensible first step for each pillar. Every field stays editable.
const STEP_PRESETS = {
  movement:    { name: 'Movement', duration: 15, routine: 'morning' },
  mindfulness: { name: 'Breathwork or meditation', duration: 10, routine: 'morning' },
  water:       { name: 'Big glass of water', duration: 1, amount: 0.5, routine: 'morning' },
  connection:  { name: 'Journal or reach out to someone', duration: 10, routine: 'winddown', connection: { kind: 'self', type: 'journaling' } },
  sleep:       { name: 'Lights off on time', duration: 2, routine: 'winddown' },
  nourish:     { name: 'Prep or plan a meal', duration: 15, routine: 'morning' },
};
// Sleep and Nourish are logged by their own trackers, so their routine step is a reminder.
const AUTO_COVER = new Set(['movement', 'mindfulness', 'water', 'connection']);

function readCustomSteps() {
  try { return JSON.parse(localStorage.getItem('bloom-routine-steps') || '{}'); } catch { return {}; }
}

export default function PlanPillarModal({ pillar, onClose, onPlanned }) {
  const preset = STEP_PRESETS[pillar.key];

  const [mode, setMode] = useState('routine');
  const [routineKey, setRoutineKey] = useState(preset.routine);
  const [name, setName] = useState(preset.name);
  const [minutes, setMinutes] = useState(preset.duration);
  const existing = getPlannedTimes()[pillar.key] || '';
  const [time, setTime] = useState(existing || (pillar.key === 'sleep' ? '22:30' : '12:00'));
  const [usual, setUsual] = useState(false);

  const custom = readCustomSteps();
  const routines = Object.entries(DEFAULT_ROUTINES).map(([k, r]) => ({ key: k, label: r.label, icon: r.icon, steps: custom[k] || r.steps }));
  const already = routines.filter((r) => r.steps.some((s) => s.pillar === pillar.key));

  function addToRoutine() {
    const r = routines.find((x) => x.key === routineKey);
    const step = {
      id: `${routineKey}_${pillar.key}_${Date.now()}`,
      name: name.trim() || preset.name,
      duration: Math.max(1, Number(minutes) || preset.duration),
      ...(AUTO_COVER.has(pillar.key) ? { pillar: pillar.key } : {}),
      ...(pillar.key === 'water' ? { amount: preset.amount } : {}),
      ...(pillar.key === 'connection' ? { connection: preset.connection } : {}),
    };
    const next = { ...custom, [routineKey]: [...r.steps, step] };
    try { localStorage.setItem('bloom-routine-steps', JSON.stringify(next)); } catch {}
    onPlanned?.(`${pillar.icon} Added to ${r.label}${AUTO_COVER.has(pillar.key) ? ' · finishing it covers ' + pillar.label : ''}`);
    onClose();
  }

  function saveTime() {
    setPlannedTime(pillar.key, time, { usual });
    onPlanned?.(`⏰ ${pillar.label} planned for ${fmtTime(time)}${usual ? ' every day' : ' today'}`);
    onClose();
  }

  function removeTime() {
    clearPlannedTime(pillar.key);
    onPlanned?.(`${pillar.label} time removed`);
    onClose();
  }

  const tab = (k, label) => (
    <button onClick={() => setMode(k)}
      style={{ flex: 1, padding: '9px 8px', borderRadius: 99, border: 'none', background: mode === k ? 'white' : 'transparent',
        fontWeight: mode === k ? 700 : 600, color: mode === k ? '#1a1a16' : '#666', cursor: 'pointer', fontFamily: FONT, fontSize: 13,
        boxShadow: mode === k ? '0 1px 3px rgba(0,0,0,0.08)' : 'none' }}>
      {label}
    </button>
  );
  const input = { width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 10, border: '1.5px solid #e8e4de', fontSize: 13, fontFamily: FONT, outline: 'none' };

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 210 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: 'white', borderRadius: 24, padding: 26, width: 440, maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto', fontFamily: FONT }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <h2 style={{ fontFamily: 'Instrument Serif,serif', fontSize: 22, margin: 0 }}>{pillar.icon} Plan {pillar.label.toLowerCase()}</h2>
          <button onClick={onClose} aria-label="Close" style={{ width: 30, height: 30, borderRadius: '50%', border: '1.5px solid #e8e4de', background: 'transparent', cursor: 'pointer', fontSize: 15 }}>✕</button>
        </div>
        <p style={{ fontSize: 13, color: '#888', margin: '0 0 16px' }}>Add it to a routine, or pick a time. It shows on the card.</p>

        <div style={{ display: 'flex', gap: 4, background: '#ebe6dd', borderRadius: 99, padding: 4, marginBottom: 16 }}>
          {tab('routine', '🔁 Add to a routine')}
          {tab('time', '⏰ Pick a time')}
        </div>

        {mode === 'routine' ? (
          <>
            {already.length > 0 && (
              <div style={{ fontSize: 12, color: '#5a7a5a', background: '#f3f8f3', borderRadius: 10, padding: '8px 10px', marginBottom: 12 }}>
                Already in: {already.map((r) => r.label).join(', ')}
              </div>
            )}
            <div style={{ fontSize: 12, fontWeight: 600, color: '#555', marginBottom: 6 }}>Which routine?</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
              {routines.map((r) => (
                <button key={r.key} onClick={() => setRoutineKey(r.key)}
                  style={{ padding: '7px 12px', borderRadius: 99, border: `1.5px solid ${routineKey === r.key ? '#5a7a5a' : '#e8e4de'}`,
                    background: routineKey === r.key ? '#f0f7f0' : 'white', color: routineKey === r.key ? '#3a6a3a' : '#555',
                    fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: FONT }}>
                  {r.icon} {r.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 8, marginBottom: 8 }}>
              <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Step name" style={input} />
              <input type="number" min="1" value={minutes} onChange={(e) => setMinutes(e.target.value)} aria-label="Minutes" style={input} />
            </div>
            <div style={{ fontSize: 11.5, color: '#888', marginBottom: 14 }}>
              {AUTO_COVER.has(pillar.key)
                ? <>{PILLAR_BADGE[pillar.key]} Finishing this step on the routine timer covers {pillar.label}{pillar.key === 'water' ? ' (+0.5 L)' : ''}.</>
                : <>A reminder step. {pillar.label} still counts when you log it{pillar.key === 'sleep' ? ' in the sleep card' : ' in Nourish'}.</>}
            </div>
            <button onClick={addToRoutine}
              style={{ width: '100%', padding: 12, borderRadius: 12, border: 'none', background: '#5a7a5a', color: 'white', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: FONT }}>
              Add step
            </button>
          </>
        ) : (
          <>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#555', marginBottom: 6 }}>When?</div>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Planned time" style={{ ...input, marginBottom: 10, fontSize: 16 }} />
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#444', marginBottom: 12, cursor: 'pointer' }}>
              <input type="checkbox" checked={usual} onChange={(e) => setUsual(e.target.checked)} style={{ width: 16, height: 16, accentColor: '#5a7a5a' }} />
              Make this my usual time (every day)
            </label>
            <div style={{ fontSize: 11.5, color: '#888', marginBottom: 14 }}>
              Shows on the {pillar.label} card. Reminders at this time arrive once notifications launch.
            </div>
            <button onClick={saveTime}
              style={{ width: '100%', padding: 12, borderRadius: 12, border: 'none', background: '#5a7a5a', color: 'white', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: FONT }}>
              Save time
            </button>
            {existing && (
              <button onClick={removeTime}
                style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 12, border: '1.5px solid #e8e4de', background: 'white', color: '#888', fontSize: 13, cursor: 'pointer', fontFamily: FONT }}>
                Remove planned time
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}