'use client';
// Today's steps (Home). One checklist of every baby step due today, grouped
// by pillar: the steps from your quiz plan (the old habits, ticked through
// the parent so coins, health and streaks work as before) and the steps of
// the goals you've added (ticked here; finishing all of a goal's steps logs
// the day toward its weekly target).
//
// planSteps: [{ key, name, emoji, pillar, done, sub, kind, onTap, onPick }]
//   kind 'check'  → normal checkbox
//   kind 'weekly' → logs toward a weekly target (sub says "2 of 3 this week")
//   kind 'pick'   → needs a weekly target first; onPick(n) sets it
//   onRelease()   → moves it to Saved for later (no confirm; it's one tap to bring back)
// saved: [{ key, name, emoji, onRestore }] released steps, behind a small toggle

import { useState } from 'react';
import { PILLARS, PILLAR_ORDER } from '../lib/habitPillars';
import { GOAL_REWARD_COINS, goalPillar, goalSteps } from '../lib/pillarGoals';
import { usePillarGoals } from '../lib/usePillarGoals';

const FONT = 'DM Sans,sans-serif';
const OTHER = { key: 'other', label: 'Other steps', icon: '✨', color: '#5a5a52', bg: '#f0ede8' };

function Box({ on }) {
  return (
    <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: 7, boxSizing: 'border-box', flexShrink: 0, border: on ? 'none' : '2px solid #c9c1b4', background: on ? '#2d5a2d' : 'transparent', color: 'white', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{on ? '✓' : ''}</span>
  );
}

function ReleaseButton({ onRelease, name }) {
  if (!onRelease) return null;
  return (
    <button onClick={onRelease} title="Save for later" aria-label={`Save ${name} for later`}
      style={{ width: 36, minHeight: 36, borderRadius: 10, border: 'none', background: 'transparent', color: '#b0a898', fontSize: 13, cursor: 'pointer', flexShrink: 0, fontFamily: FONT }}>✕</button>
  );
}

// "2/3" dots for steps done several times a day
function Repeat({ r }) {
  if (!r || r.n < 2) return null;
  return (
    <span aria-label={`${r.done} of ${r.n}`} style={{ display: 'inline-flex', gap: 3, marginTop: 3 }}>
      {Array.from({ length: r.n }, (_, k) => <span key={k} style={{ width: 8, height: 8, borderRadius: 9, background: k < r.done ? '#5a8a5a' : '#ddd6ca' }} />)}
    </span>
  );
}

function Row({ on, title, sub, onClick, emoji, onRelease, repeat }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: on ? '#f3f8f3' : '#faf7f2', borderRadius: 12 }}>
    <button onClick={onClick} aria-pressed={on}
      style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, background: 'transparent', border: 'none', borderRadius: 12, padding: '10px 12px', minHeight: 44, cursor: 'pointer', textAlign: 'left', fontFamily: FONT, color: '#1f2a1f' }}>
      <Box on={on} />
      {emoji && <span style={{ fontSize: 16 }} aria-hidden="true">{emoji}</span>}
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 13.5, fontWeight: 600, textDecoration: on ? 'line-through' : 'none', color: on ? '#6a8a6a' : '#1f2a1f' }}>{title}</span>
        {sub && <span style={{ fontSize: 11.5, color: '#8a8a80' }}>{sub}</span>}
        <Repeat r={repeat} />
      </span>
    </button>
    <ReleaseButton onRelease={onRelease} name={title} />
    </div>
  );
}

export default function TodaySteps({ userId, toast, onReward, style = null, planSteps = [], saved = [], headerExtra = null, weekLabel = '', onOpenGoals }) {
  const [showSaved, setShowSaved] = useState(false);
  const { goals, loading, celebrate, tick, isStepDone, repeatOf, loggedToday, logToday } = usePillarGoals(userId, { toast, onReward, style });

  // Group everything by pillar
  const groups = {};
  const push = (pk, item) => { (groups[pk] = groups[pk] || []).push(item); };
  planSteps.forEach((s) => push(s.pillar || 'other', { type: 'plan', s }));
  goals.forEach((g) => {
    const steps = goalSteps(g);
    // A goal without baby steps shows as one step: logging it counts the day
    if (!steps.length) push(goalPillar(g), { type: 'whole', g });
    steps.forEach((name, i) => push(goalPillar(g), { type: 'goal', g, i, name }));
  });
  const order = [...PILLAR_ORDER, 'other'].filter((k) => groups[k]?.length);

  // Progress across everything ticked today ('pick' steps aren't due yet)
  let total = 0, doneN = 0;
  order.forEach((k) => groups[k].forEach((it) => {
    if (it.type === 'plan') { if (it.s.kind === 'pick') return; total++; if (it.s.done) doneN++; }
    else if (it.type === 'whole') { total++; if (loggedToday(it.g)) doneN++; }
    else { total++; if (isStepDone(it.g, it.i)) doneN++; }
  }));
  const pct = total ? Math.round((doneN / total) * 100) : 0;

  return (
    <div style={{ background: 'white', border: '1.5px solid #e8e4de', borderRadius: 20, padding: 20, fontFamily: FONT, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1.2px', color: '#888' }}>
            Today&apos;s steps toward your goals{weekLabel ? ` · ${weekLabel}` : ''}
          </div>
          {headerExtra}
        </div>
        {onOpenGoals && (
          <button onClick={onOpenGoals} style={{ background: 'none', border: 'none', color: '#2d5a2d', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: '6px 0', fontFamily: FONT }}>Goals ›</button>
        )}
      </div>

      {celebrate && (
        <div role="status" style={{ background: '#1a2e1a', color: '#f7f3ed', borderRadius: 14, padding: '10px 14px', fontSize: 13, fontWeight: 600 }}>
          Goal reached: {celebrate} 🎉 +{GOAL_REWARD_COINS} coins
        </div>
      )}

      {!order.length && !loading && (
        <p style={{ margin: 0, fontSize: 13, color: '#888', lineHeight: 1.5 }}>
          No baby steps yet. Add a goal to one of your pillars and its steps will show up here each day.
        </p>
      )}

      {order.length > 0 && (
      <div className="habits-scroll" style={{ display: 'flex', alignItems: 'flex-start', gap: 10, overflowX: 'auto', scrollSnapType: 'x mandatory', paddingBottom: 6, WebkitOverflowScrolling: 'touch' }}>
      {order.map((pk) => {
        const P = PILLARS[pk] || OTHER;
        return (
          <section key={pk} style={{ flex: '0 0 260px', maxWidth: '80vw', scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', gap: 6, border: '1px solid #eee8de', borderRadius: 16, padding: 10, boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: P.color }}>
              <span style={{ width: 22, height: 22, borderRadius: 7, background: P.bg, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>{P.icon}</span>
              {P.label}
            </div>
            {groups[pk].map((it) => {
              if (it.type === 'whole') {
                return <Row key={it.g.id} on={loggedToday(it.g)} emoji={it.g.emoji} title={it.g.name} sub="Your goal" onClick={() => logToday(it.g)} />;
              }
              if (it.type === 'goal') {
                return <Row key={`${it.g.id}-${it.i}`} on={isStepDone(it.g, it.i)} title={it.name} sub={it.g.name} repeat={repeatOf(it.g, it.i)} onClick={() => tick(it.g, it.i)} />;
              }
              const s = it.s;
              if (s.kind === 'pick') {
                return (
                  <div key={s.key} style={{ background: '#fdf8f3', border: '1.5px dashed #c4a882', borderRadius: 12, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ flex: 1, fontSize: 13.5, fontWeight: 600, color: '#7a6040' }}>{s.emoji} {s.name}</span>
                      <ReleaseButton onRelease={s.onRelease} name={s.name} />
                    </div>
                    <span style={{ fontSize: 11.5, color: '#a08860' }}>{s.sub}</span>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {[1, 2, 3, 4, 5, 7].map((n) => (
                        <button key={n} onClick={() => s.onPick(n)} style={{ fontSize: 11, fontWeight: 600, padding: '6px 10px', minHeight: 32, borderRadius: 99, border: '1.5px solid #d4af6a', background: 'white', color: '#9a7a2a', cursor: 'pointer', fontFamily: FONT }}>{n === 7 ? 'Daily' : `${n}x`}</button>
                      ))}
                    </div>
                  </div>
                );
              }
              return <Row key={s.key} on={s.done} emoji={s.emoji} title={s.name} sub={s.sub} repeat={s.repeat} onClick={s.onTap} onRelease={s.onRelease} />;
            })}
          </section>
        );
      })}
      </div>
      )}

      {saved.length > 0 && (
        <div>
          <button onClick={() => setShowSaved((v) => !v)} aria-expanded={showSaved}
            style={{ background: 'none', border: 'none', padding: '6px 0', fontSize: 12, fontWeight: 600, color: '#8a7a5a', cursor: 'pointer', fontFamily: FONT }}>
            Saved for later ({saved.length}) {showSaved ? '▴' : '▾'}
          </button>
          {showSaved && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {saved.map((x) => (
                <button key={x.key} onClick={x.onRestore}
                  style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', minHeight: 32, background: 'white', border: '1px solid #e8d9c4', borderRadius: 99, fontSize: 12, color: '#666', cursor: 'pointer', fontFamily: FONT }}>
                  {x.emoji} {x.name} <span style={{ color: '#5a8a5a', fontWeight: 700 }}>+ bring back</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {total > 0 && (
        <div style={{ padding: '11px 14px', background: '#f7f3ed', borderRadius: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}><span>Today&apos;s progress</span><span style={{ fontWeight: 600 }}>{doneN}/{total} steps</span></div>
          <div style={{ height: 7, background: '#e8e4de', borderRadius: 99, overflow: 'hidden' }}><div style={{ height: '100%', width: `${pct}%`, background: 'linear-gradient(90deg,#8aad8a,#5a7a5a)', borderRadius: 99, transition: 'width 0.5s' }} /></div>
        </div>
      )}
    </div>
  );
}
