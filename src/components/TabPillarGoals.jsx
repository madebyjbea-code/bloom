'use client';
// Goals by pillar (Dreamfora-style). Each pillar shows its daily minimum for
// this week, then the goals you've set under it: a ring for the weekly
// target, and the goal's own small habits to tick off today. Ticking every
// step (or "Log today") counts one day toward the weekly target.

import { useEffect, useMemo, useState } from 'react';
import { createGoal, getGoals, getGoalLogsForWeek, getWeekStart, logGoalInstance, updateGoal } from '../lib/goalsTasks';
import { PILLARS, PILLAR_ORDER } from '../lib/habitPillars';
import { GOAL_TEMPLATES, GOAL_REWARD_COINS, goalPillar, goalSteps, weekMinimumFlags, getStepTicks, setStepTicks } from '../lib/pillarGoals';
import { getMinimums } from '../lib/pillars';

const FONT = 'DM Sans, sans-serif';
const todayKey = () => new Date().toISOString().split('T')[0];
const MIN_TEXT = (p, m) => ({
  sleep: `${m.sleep} hours of sleep a night`, movement: `${m.movement} minutes of movement a day`,
  nourish: 'Log what you eat each day', water: `${m.water} litres of water a day`,
  mindfulness: `${m.mindfulness} mindful minutes a day`, connection: 'One moment of connection a day',
}[p]);

function Ring({ done, target, color, track, size = 48 }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r, pct = Math.min(1, target ? done / target : 0);
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth="5" />
        {pct > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={`${c * pct} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      </svg>
      <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>{done}/{target}</span>
    </div>
  );
}

function MinimumDots({ flags, p }) {
  return (
    <div style={{ display: 'flex', gap: 3 }} aria-hidden="true">
      {flags.map((f, i) => (
        <span key={i} style={{ flex: 1, height: 5, borderRadius: 9, background: f ? p.bar : f === null ? 'rgba(0,0,0,0.05)' : p.bg }} />
      ))}
    </div>
  );
}

// ── Add a goal ──────────────────────────────────────────────────────────────
function AddGoalSheet({ initialPillar, onClose, onAdd }) {
  const [pillar, setPillar] = useState(initialPillar || 'movement');
  const [openIdx, setOpenIdx] = useState(0);
  const [target, setTarget] = useState(GOAL_TEMPLATES[initialPillar || 'movement']?.[0]?.target || 3);
  const [steps, setSteps] = useState(GOAL_TEMPLATES[initialPillar || 'movement']?.[0]?.steps || []);
  const [own, setOwn] = useState(false);
  const [ownName, setOwnName] = useState('');
  const [busy, setBusy] = useState(false);
  const mins = getMinimums();
  const P = PILLARS[pillar];
  const templates = GOAL_TEMPLATES[pillar] || [];

  const pickPillar = (k) => { setPillar(k); setOwn(false); setOpenIdx(0); const t = GOAL_TEMPLATES[k]?.[0]; setTarget(t?.target || 3); setSteps(t?.steps || []); };
  const openTemplate = (i) => { setOwn(false); setOpenIdx(i); setTarget(templates[i].target); setSteps(templates[i].steps); };
  const openOwn = () => { setOwn(true); setOpenIdx(-1); setTarget(3); setSteps(['']); };

  async function add() {
    const t = own ? null : templates[openIdx];
    const name = own ? ownName.trim() : t?.name;
    if (!name) return;
    setBusy(true);
    await onAdd({ name, category: pillar, weekly_target: target, steps: steps.map((s) => s.trim()).filter(Boolean), description: t?.description || '', is_custom: own });
    setBusy(false);
  }

  const btn = (on) => ({ minHeight: 44, borderRadius: 14, border: on ? `2px solid ${PILLARS[pillar].bar}` : '1.5px solid #e3ddd2', background: on ? PILLARS[pillar].bg : 'white', color: on ? PILLARS[pillar].color : '#4a4a42', fontSize: 13, fontWeight: on ? 700 : 600, cursor: 'pointer', fontFamily: FONT });
  const Stepper = () => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #efe9df', paddingTop: 12 }}>
      <span style={{ fontSize: 14, fontWeight: 600 }}>Days per week</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <button aria-label="Fewer" onClick={() => setTarget(Math.max(1, target - 1))} style={{ width: 40, height: 40, borderRadius: 99, border: '1.5px solid #e3ddd2', background: 'white', fontSize: 18, color: '#2d5a2d', cursor: 'pointer' }}>−</button>
        <span style={{ width: 28, textAlign: 'center', fontSize: 17, fontWeight: 700 }}>{target}</span>
        <button aria-label="More" onClick={() => setTarget(Math.min(7, target + 1))} style={{ width: 40, height: 40, borderRadius: 99, border: '1.5px solid #e3ddd2', background: 'white', fontSize: 18, color: '#2d5a2d', cursor: 'pointer' }}>+</button>
      </div>
    </div>
  );
  const StepEditor = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: '#5f5f57' }}>Habits for this goal (you can edit these)</span>
      {steps.map((s, i) => (
        <div key={i} style={{ display: 'flex', gap: 6 }}>
          <input value={s} onChange={(e) => setSteps(steps.map((x, j) => (j === i ? e.target.value : x)))} placeholder="e.g. Push-up ladder, 15 min"
            style={{ flex: 1, minWidth: 0, padding: '9px 12px', borderRadius: 10, border: '1.5px solid #e8e2d7', background: '#faf7f2', fontSize: 13.5, fontFamily: FONT }} />
          {steps.length > 1 && <button aria-label="Remove habit" onClick={() => setSteps(steps.filter((_, j) => j !== i))} style={{ width: 36, borderRadius: 10, border: '1px solid #e8e2d7', background: 'white', color: '#a85a5a', cursor: 'pointer' }}>✕</button>}
        </div>
      ))}
      {steps.length < 4 && <button onClick={() => setSteps([...steps, ''])} style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: '#2d5a2d', fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: '4px 0', fontFamily: FONT }}>＋ Add a habit</button>}
    </div>
  );

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(20,30,20,0.45)', zIndex: 300, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#f7f3ed', width: '100%', maxWidth: 520, maxHeight: '92vh', overflowY: 'auto', borderRadius: '24px 24px 0 0', padding: '20px 16px 28px', boxSizing: 'border-box', fontFamily: FONT, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 28 }}>New goal</h2>
          <button onClick={onClose} aria-label="Close" style={{ width: 40, height: 40, borderRadius: 99, border: '1px solid #e8e2d7', background: 'white', cursor: 'pointer', fontSize: 16 }}>✕</button>
        </div>

        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#4f6b4f' }}>Which pillar?</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          {PILLAR_ORDER.map((k) => <button key={k} onClick={() => pickPillar(k)} style={btn(pillar === k)}>{PILLARS[k].label}</button>)}
        </div>

        <div style={{ background: '#eef5ee', borderRadius: 14, padding: '12px 14px', fontSize: 13, lineHeight: 1.5, color: '#2f4a2f' }}>
          <strong>Your minimum stays the same:</strong> {MIN_TEXT(pillar, mins).toLowerCase()}. A goal is something extra you want to work towards.
        </div>

        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#4f6b4f' }}>Suggested for you</div>
        {templates.map((t, i) => (openIdx === i ? (
          <div key={t.name} style={{ background: 'white', border: '2px solid #2d5a2d', borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
              <span style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.25 }}>{t.name}</span>
              {t.fit !== 'Any' && <span style={{ fontSize: 11.5, fontWeight: 700, color: '#2d5a2d', background: '#eef5ee', borderRadius: 99, padding: '4px 9px', whiteSpace: 'nowrap' }}>Fits a {t.fit} week</span>}
            </div>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: '#4a4a42' }}>{t.description}</p>
            {StepEditor()}
            {Stepper()}
            <button disabled={busy} onClick={add} style={{ background: '#2d5a2d', color: 'white', border: 'none', fontWeight: 700, fontSize: 15, borderRadius: 14, padding: 14, cursor: 'pointer', fontFamily: FONT }}>{busy ? 'Adding…' : 'Add this goal'}</button>
          </div>
        ) : (
          <button key={t.name} onClick={() => openTemplate(i)} style={{ textAlign: 'left', background: 'white', border: '1px solid #e8e2d7', borderRadius: 18, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 4, cursor: 'pointer', fontFamily: FONT }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: '#1f2a1f' }}>{t.name}</span>
            <span style={{ fontSize: 13, lineHeight: 1.5, color: '#5f5f57' }}>{t.description}</span>
          </button>
        )))}

        {own ? (
          <div style={{ background: 'white', border: '2px solid #2d5a2d', borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 700, color: '#5f5f57' }}>Your goal
              <input autoFocus value={ownName} onChange={(e) => setOwnName(e.target.value)} placeholder={`e.g. ${P.label === 'Movement' ? '3 calisthenics workouts a week' : 'Something you want to work towards'}`}
                style={{ padding: '10px 12px', borderRadius: 10, border: '1.5px solid #e8e2d7', fontSize: 15, fontFamily: FONT, fontWeight: 500, color: '#1f2a1f' }} />
            </label>
            {StepEditor()}
            {Stepper()}
            <button disabled={busy || !ownName.trim()} onClick={add} style={{ background: ownName.trim() ? '#2d5a2d' : '#c8d8c8', color: 'white', border: 'none', fontWeight: 700, fontSize: 15, borderRadius: 14, padding: 14, cursor: 'pointer', fontFamily: FONT }}>{busy ? 'Adding…' : 'Add my goal'}</button>
          </div>
        ) : (
          <button onClick={openOwn} style={{ background: 'transparent', border: '1.5px dashed #b9b09f', borderRadius: 18, padding: 14, fontSize: 14, fontWeight: 700, color: '#2d5a2d', minHeight: 48, cursor: 'pointer', fontFamily: FONT }}>Write my own goal</button>
        )}
      </div>
    </div>
  );
}

// ── The Goals screen ────────────────────────────────────────────────────────
export default function TabPillarGoals({ userId, manualStats = {}, toast = () => {}, onReward }) {
  const [goals, setGoals] = useState([]);
  const [logs, setLogs] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [adding, setAdding] = useState(null); // pillar key when the sheet is open
  const [openGoal, setOpenGoal] = useState(null);
  const [ticks, setTicks] = useState({});
  const [celebrate, setCelebrate] = useState(null);

  const flags = useMemo(() => weekMinimumFlags(manualStats), [manualStats]);
  const mins = getMinimums();

  async function load() {
    if (!userId) { setLoading(false); return; }
    const [g, l] = await Promise.all([getGoals(userId), getGoalLogsForWeek(userId, getWeekStart())]);
    // Goals tied to a single habit card live on that card; this screen shows pillar goals
    const mine = g.filter((x) => !x.linked_habit_key);
    setGoals(mine); setLogs(l);
    const t = {}; mine.forEach((x) => { t[x.id] = getStepTicks(x.id); }); setTicks(t);
    setLoading(false);
  }
  useEffect(() => { load(); }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const countOf = (g) => new Set(logs[g.id] || []).size;
  const loggedToday = (g) => (logs[g.id] || []).includes(todayKey());

  async function logToday(g) {
    if (loggedToday(g)) return;
    const ok = await logGoalInstance(g.id, userId);
    if (!ok) { toast('Couldn’t save that. Try again'); return; }
    const before = countOf(g);
    setLogs((prev) => ({ ...prev, [g.id]: [...(prev[g.id] || []), todayKey()] }));
    if (before + 1 === g.weekly_target) {
      setCelebrate(g.name);
      onReward?.(GOAL_REWARD_COINS);
      setTimeout(() => setCelebrate(null), 5000);
    } else toast(`✓ ${g.name}: ${before + 1} of ${g.weekly_target} this week`);
  }

  function tick(g, i) {
    const steps = goalSteps(g);
    const cur = ticks[g.id] || [];
    const next = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i];
    setTicks((prev) => ({ ...prev, [g.id]: next }));
    setStepTicks(g.id, next);
    if (steps.length && next.length === steps.length) logToday(g);
  }

  async function addGoal(input) {
    const g = await createGoal(userId, input);
    if (!g) { toast('Couldn’t add the goal. Try again'); return; }
    setGoals((prev) => [...prev, { ...g, steps: g.steps ?? input.steps, description: g.description ?? input.description }]);
    setAdding(null);
    toast(`🎯 ${g.name} added`);
  }

  async function archive(g) {
    if (!window.confirm(`Archive “${g.name}”? Its progress is kept.`)) return;
    if (await updateGoal(g.id, { status: 'archived' })) { setGoals((prev) => prev.filter((x) => x.id !== g.id)); setOpenGoal(null); }
  }

  const byPillar = {};
  goals.forEach((g) => { const p = goalPillar(g); (byPillar[p] = byPillar[p] || []).push(g); });
  const shown = PILLAR_ORDER.filter((p) => filter === 'all' || filter === p);
  const weekLabel = (() => { try { return new Date(getWeekStart() + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch { return ''; } })();

  return (
    <div style={{ padding: '20px 16px 32px', maxWidth: 640, fontFamily: FONT, color: '#1f2a1f', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#4f6b4f', letterSpacing: 1, textTransform: 'uppercase' }}>Week of {weekLabel}</div>
          <h1 style={{ margin: 0, fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 34, lineHeight: 1.05 }}>Your goals</h1>
        </div>
        <button onClick={() => setAdding(filter === 'all' ? 'movement' : filter)} style={{ background: '#2d5a2d', color: 'white', border: 'none', fontSize: 14, fontWeight: 600, borderRadius: 99, padding: '11px 16px', minHeight: 44, cursor: 'pointer', fontFamily: FONT }}>＋ New goal</button>
      </div>

      <div className="habits-scroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
        {['all', ...PILLAR_ORDER].map((k) => {
          const on = filter === k;
          return <button key={k} onClick={() => setFilter(k)} style={{ border: on ? 'none' : '1.5px solid #e3ddd2', background: on ? '#1f2a1f' : 'white', color: on ? 'white' : '#4a4a42', borderRadius: 99, padding: '8px 13px', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer', fontFamily: FONT }}>{k === 'all' ? 'All' : PILLARS[k].label}</button>;
        })}
      </div>

      {celebrate && (
        <div role="status" style={{ background: '#1a2e1a', color: '#f7f3ed', borderRadius: 18, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ width: 42, height: 42, borderRadius: 12, background: '#d4af6a', color: '#1a2e1a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 13 }}>+{GOAL_REWARD_COINS}</span>
          <div><div style={{ fontSize: 14, fontWeight: 700 }}>Goal reached: {celebrate} 🎉</div><div style={{ fontSize: 12.5, color: '#c9d8c9' }}>{GOAL_REWARD_COINS} coins for your mini-you</div></div>
        </div>
      )}

      {loading ? <p style={{ fontSize: 13, color: '#aaa' }}>Loading your goals…</p> : shown.map((pk) => {
        const P = PILLARS[pk]; const list = byPillar[pk] || []; const f = flags[pk] || [];
        const metDays = f.filter(Boolean).length; const soFar = f.filter((x) => x !== null).length;
        if (!list.length) {
          return (
            <section key={pk} style={{ display: 'flex', alignItems: 'center', gap: 10, border: '1.5px dashed #cfc7b9', borderRadius: 18, padding: '12px 14px' }}>
              <span style={{ width: 34, height: 34, borderRadius: 10, background: P.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17 }}>{P.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{P.label}</div>
                <div style={{ fontSize: 12.5, color: '#5f5f57' }}>Minimum met {metDays} / {soFar} days. Add a goal to go further?</div>
              </div>
              <button onClick={() => setAdding(pk)} style={{ background: 'none', border: 'none', color: '#2d5a2d', fontSize: 13, fontWeight: 700, padding: '12px 4px', cursor: 'pointer', fontFamily: FONT }}>Add</button>
            </section>
          );
        }
        return (
          <section key={pk} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 34, height: 34, borderRadius: 10, background: P.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17 }}>{P.icon}</span>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 700 }}>
                  <span>{P.label}</span><span style={{ fontSize: 12, fontWeight: 600, color: P.color }} title={MIN_TEXT(pk, mins)}>Daily minimum {metDays} / 7</span>
                </div>
                <MinimumDots flags={f} p={P} />
              </div>
            </div>
            {list.map((g) => {
              const steps = goalSteps(g); const isOpen = openGoal === g.id; const done = countOf(g); const t = ticks[g.id] || [];
              const reached = done >= g.weekly_target;
              return (
                <div key={g.id} style={{ background: 'white', border: `1px solid ${reached ? P.bar : '#e8e2d7'}`, borderRadius: 20, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <button onClick={() => setOpenGoal(isOpen ? null : g.id)} aria-expanded={isOpen}
                    style={{ display: 'flex', gap: 14, alignItems: 'center', background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', fontFamily: FONT, color: 'inherit' }}>
                    <Ring done={Math.min(done, g.weekly_target)} target={g.weekly_target} color={P.bar} track={P.bg} />
                    <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>{g.name}</span>
                      <span style={{ fontSize: 12.5, color: reached ? P.color : '#5f5f57', fontWeight: reached ? 700 : 400 }}>
                        {reached ? 'Reached this week 🌟' : `${g.weekly_target - done} more this week`}{steps.length ? ` · ${steps.length} habit${steps.length > 1 ? 's' : ''}` : ''}
                      </span>
                    </span>
                    <span aria-hidden="true" style={{ color: '#aaa', fontSize: 14 }}>{isOpen ? '▴' : '▾'}</span>
                  </button>

                  {isOpen && (
                    <>
                      {g.description && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: '#5f5f57' }}>{g.description}</p>}
                      {steps.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {steps.map((s, i) => {
                            const on = t.includes(i) || loggedToday(g);
                            return (
                              <button key={i} onClick={() => !loggedToday(g) && tick(g, i)} aria-pressed={on}
                                style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#faf7f2', border: 'none', borderRadius: 12, padding: '10px 12px', cursor: loggedToday(g) ? 'default' : 'pointer', textAlign: 'left', fontFamily: FONT, color: 'inherit' }}>
                                <span style={{ width: 22, height: 22, borderRadius: 7, boxSizing: 'border-box', border: on ? 'none' : '2px solid #c9c1b4', background: on ? '#2d5a2d' : 'transparent', color: 'white', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{on ? '✓' : ''}</span>
                                <span style={{ flex: 1, fontSize: 13.5, fontWeight: 600 }}>{s}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <button onClick={() => archive(g)} style={{ background: 'none', border: 'none', color: '#999', fontSize: 12, cursor: 'pointer', textDecoration: 'underline', padding: '8px 0', fontFamily: FONT }}>Archive goal</button>
                        <button disabled={loggedToday(g)} onClick={() => logToday(g)}
                          style={{ background: loggedToday(g) ? '#e4ede4' : '#2d5a2d', color: loggedToday(g) ? '#3a6a3a' : 'white', border: 'none', borderRadius: 99, padding: '10px 16px', fontSize: 13, fontWeight: 700, cursor: loggedToday(g) ? 'default' : 'pointer', fontFamily: FONT }}>
                          {loggedToday(g) ? '✓ Done today' : 'Log today'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
            <button onClick={() => setAdding(pk)} style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: P.color, fontSize: 13, fontWeight: 700, cursor: 'pointer', padding: '2px 0', fontFamily: FONT }}>＋ Add a {P.label.toLowerCase()} goal</button>
          </section>
        );
      })}

      {adding && <AddGoalSheet initialPillar={adding} onClose={() => setAdding(null)} onAdd={addGoal} />}
    </div>
  );
}

