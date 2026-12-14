'use client';
// Goals by pillar (Dreamfora-style). Each pillar shows its daily minimum for
// this week, then the goals you've set under it: a ring for the weekly
// target, and the goal's own small habits to tick off today. Ticking every
// step (or "Log today") counts one day toward the weekly target.

import { useEffect, useMemo, useState } from 'react';
import { getWeekStart } from '../lib/goalsTasks';
import { usePillarGoals } from '../lib/usePillarGoals';
import { PILLARS, PILLAR_ORDER } from '../lib/habitPillars';
import { GOAL_REWARD_COINS, goalPillar, goalSteps, weekMinimumFlags, rankTemplates, defaultSteps } from '../lib/pillarGoals';
import { getMinimums } from '../lib/pillars';

const FONT = 'DM Sans, sans-serif';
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
// Templates are ranked for the member's quiz style and chronotype; the first
// is "Suggested for you". Each goal's baby steps are picked from general
// ideas for how to build it (plus any of their own).
function AddGoalSheet({ initialPillar, onClose, onAdd, profile = {} }) {
  const first = rankTemplates(initialPillar || 'movement', profile)[0];
  const [pillar, setPillar] = useState(initialPillar || 'movement');
  const [openIdx, setOpenIdx] = useState(0);
  const [target, setTarget] = useState(first?.target || 3);
  const [steps, setSteps] = useState(first ? defaultSteps(first, profile.style) : []);
  const [own, setOwn] = useState(false);
  const [ownName, setOwnName] = useState('');
  const [busy, setBusy] = useState(false);
  const mins = getMinimums();
  const P = PILLARS[pillar];
  const templates = rankTemplates(pillar, profile);

  const pickPillar = (k) => { setPillar(k); setOwn(false); setOpenIdx(0); const t = rankTemplates(k, profile)[0]; setTarget(t?.target || 3); setSteps(t ? defaultSteps(t, profile.style) : []); };
  const openTemplate = (i) => { setOwn(false); setOpenIdx(i); setTarget(templates[i].target); setSteps(defaultSteps(templates[i], profile.style)); };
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
  const ideas = own ? [] : (templates[openIdx]?.ideas || []).map((i) => i.t);
  const ownSteps = steps.map((x, i) => ({ x, i })).filter(({ x }) => !ideas.includes(x));
  const toggleIdea = (t) => setSteps(steps.includes(t) ? steps.filter((x) => x !== t) : [...steps, t]);
  const StepEditor = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: '#5f5f57' }}>{own ? 'Your baby steps' : 'How do you want to build it? Pick your baby steps'}</span>
      {ideas.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {ideas.map((t) => {
            const on = steps.includes(t);
            return (
              <button key={t} onClick={() => toggleIdea(t)} aria-pressed={on}
                style={{ padding: '8px 12px', minHeight: 36, borderRadius: 99, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: FONT, textAlign: 'left', border: `1.5px solid ${on ? P.bar : '#e3ddd2'}`, background: on ? P.bg : 'white', color: on ? P.color : '#4a4a42' }}>
                {on ? '✓ ' : ''}{t}
              </button>
            );
          })}
        </div>
      )}
      {ownSteps.map(({ x, i }) => (
        <div key={i} style={{ display: 'flex', gap: 6 }}>
          <input value={x} onChange={(e) => setSteps(steps.map((y, j) => (j === i ? e.target.value : y)))} placeholder="e.g. Lay out my gym bag"
            style={{ flex: 1, minWidth: 0, padding: '9px 12px', borderRadius: 10, border: '1.5px solid #e8e2d7', background: '#faf7f2', fontSize: 13.5, fontFamily: FONT }} />
          <button aria-label="Remove step" onClick={() => setSteps(steps.filter((_, j) => j !== i))} style={{ width: 36, borderRadius: 10, border: '1px solid #e8e2d7', background: 'white', color: '#a85a5a', cursor: 'pointer' }}>✕</button>
        </div>
      ))}
      {steps.length < 6 && <button onClick={() => setSteps([...steps, ''])} style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: '#2d5a2d', fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: '4px 0', fontFamily: FONT }}>＋ Add my own step</button>}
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

        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#4f6b4f' }}>Goal ideas</div>
        {templates.map((t, i) => (openIdx === i ? (
          <div key={t.name} style={{ background: 'white', border: '2px solid #2d5a2d', borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
              <span style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.25 }}>{t.name}</span>
              {i === 0 && profile.style ? <span style={{ fontSize: 11.5, fontWeight: 700, color: 'white', background: '#2d5a2d', borderRadius: 99, padding: '4px 9px', whiteSpace: 'nowrap' }}>Suggested for you</span> : t.fit !== 'Any' && <span style={{ fontSize: 11.5, fontWeight: 700, color: '#2d5a2d', background: '#eef5ee', borderRadius: 99, padding: '4px 9px', whiteSpace: 'nowrap' }}>Fits a {t.fit} week</span>}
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
// Each pillar holds the baby steps from your quiz plan (the old habits, drawn
// by the parent through `renderSteps`) and any goals you've added, each with
// its own baby steps to tick off.
//   renderSteps(pk) → node | null   the plan's baby steps for that pillar
//   stepCounts      → { [pk]: n }   how many plan steps each pillar has
//   starterName     → e.g. "Steady Builder plan"
//   toolbar, footer → nodes from the parent (energy mode, add a step, quit habits…)
export default function TabPillarGoals({ userId, manualStats = {}, toast = () => {}, onReward, renderSteps, stepCounts = {}, starterName = 'Your plan', toolbar = null, footer = null, profile = {} }) {
  const [filter, setFilter] = useState('all');
  const [adding, setAdding] = useState(null); // pillar key when the sheet is open
  const [openGoal, setOpenGoal] = useState(null);
  const { goals, loading, celebrate, countOf, loggedToday, logToday, tick, isStepDone, repeatOf, addGoal: add, archive: archiveGoal } = usePillarGoals(userId, { toast, onReward, style: profile.style });

  const flags = useMemo(() => weekMinimumFlags(manualStats), [manualStats]);
  const mins = getMinimums();

  async function addGoal(input) { if (await add(input)) setAdding(null); }
  async function archive(g) { if (await archiveGoal(g)) setOpenGoal(null); }

  const byPillar = {};
  goals.forEach((g) => { const p = goalPillar(g); (byPillar[p] = byPillar[p] || []).push(g); });
  const shown = PILLAR_ORDER.filter((p) => filter === 'all' || filter === p);
  const weekLabel = (() => { try { return new Date(getWeekStart() + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch { return ''; } })();

  return (
    <div style={{ padding: '20px 16px 32px', maxWidth: 760, fontFamily: FONT, color: '#1f2a1f', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#4f6b4f', letterSpacing: 1, textTransform: 'uppercase' }}>Week of {weekLabel}</div>
          <h1 style={{ margin: 0, fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 34, lineHeight: 1.05 }}>Your goals</h1>
        </div>
        <button onClick={() => setAdding(filter === 'all' ? 'movement' : filter)} style={{ background: '#2d5a2d', color: 'white', border: 'none', fontSize: 14, fontWeight: 600, borderRadius: 99, padding: '11px 16px', minHeight: 44, cursor: 'pointer', fontFamily: FONT }}>＋ New goal</button>
      </div>

      {toolbar}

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
        const planSteps = stepCounts[pk] ? renderSteps?.(pk) : null;
        if (!list.length && !planSteps) {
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
            {planSteps && (
              <div style={{ background: 'white', border: '1px solid #e8e2d7', borderRadius: 20, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>🌱 {starterName}: {P.label}</span>
                  <span style={{ fontSize: 12.5, color: '#5f5f57' }}>Baby steps from your quiz plan · {stepCounts[pk]} step{stepCounts[pk] > 1 ? 's' : ''}</span>
                </div>
                {planSteps}
              </div>
            )}
            {list.map((g) => {
              const steps = goalSteps(g); const isOpen = openGoal === g.id; const done = countOf(g);
              const reached = done >= g.weekly_target;
              return (
                <div key={g.id} style={{ background: 'white', border: `1px solid ${reached ? P.bar : '#e8e2d7'}`, borderRadius: 20, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <button onClick={() => setOpenGoal(isOpen ? null : g.id)} aria-expanded={isOpen}
                    style={{ display: 'flex', gap: 14, alignItems: 'center', background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', fontFamily: FONT, color: 'inherit' }}>
                    <Ring done={Math.min(done, g.weekly_target)} target={g.weekly_target} color={P.bar} track={P.bg} />
                    <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>{g.name}</span>
                      <span style={{ fontSize: 12.5, color: reached ? P.color : '#5f5f57', fontWeight: reached ? 700 : 400 }}>
                        {reached ? 'Reached this week 🌟' : `${g.weekly_target - done} more this week`}{steps.length ? ` · ${steps.length} baby step${steps.length > 1 ? 's' : ''}` : ''}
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
                            const on = isStepDone(g, i);
                            return (
                              <button key={i} onClick={() => !loggedToday(g) && tick(g, i)} aria-pressed={on}
                                style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#faf7f2', border: 'none', borderRadius: 12, padding: '10px 12px', cursor: loggedToday(g) ? 'default' : 'pointer', textAlign: 'left', fontFamily: FONT, color: 'inherit' }}>
                                <span style={{ width: 22, height: 22, borderRadius: 7, boxSizing: 'border-box', border: on ? 'none' : '2px solid #c9c1b4', background: on ? '#2d5a2d' : 'transparent', color: 'white', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{on ? '✓' : ''}</span>
                                <span style={{ flex: 1, fontSize: 13.5, fontWeight: 600 }}>{s}</span>
                                {repeatOf(g, i).n > 1 && <span style={{ fontSize: 11, fontWeight: 700, color: P.color }}>{repeatOf(g, i).done}/{repeatOf(g, i).n}</span>}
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

      {!loading && footer}

      {adding && <AddGoalSheet profile={profile} initialPillar={adding} onClose={() => setAdding(null)} onAdd={addGoal} />}
    </div>
  );
}

