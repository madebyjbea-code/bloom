'use client';
// The quiz result: style × rhythm, body clock, pillar snapshot, focus
// pillars (with a picker when pillars tie), starter goals (in the app only)
// and the next step.
import { PILLARS, PILLAR_ORDER } from '../lib/habitPillars';
import { STYLE_INFO, RHYTHM_INFO, CLOCK_INFO, RATING_LABELS, resultTitle, starterGoals, SUPPORT_NOTE } from '../lib/quiz';

const FONT = 'DM Sans, sans-serif';

export default function QuizResult({ result, name = '', mode = 'app', focusChoice = [], onFocusChoice = null, primaryLabel = 'Continue', onPrimary = null, busy = false, secondary = null }) {
  const S = STYLE_INFO[result.style]; const R = RHYTHM_INFO[result.rhythm]; const K = CLOCK_INFO[result.clock];
  const goals = mode === 'public' ? [] : starterGoals(result);
  const needsPick = result.tied?.length > 0;
  const picked = focusChoice || [];
  const allGood = PILLAR_ORDER.every((p) => (result.ratings?.[p] ?? 0) >= 3);
  const support = result.barriers?.includes('difficult_time') || result.barriers?.includes('mental_health');

  return (
    <div style={{ minHeight: '100vh', background: '#f7f3ed', fontFamily: FONT, color: '#1f2a1f', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 560, padding: '24px 20px 48px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ background: '#1a2e1a', color: '#f7f3ed', borderRadius: 24, padding: '26px 22px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: '#a9c4a9' }}>{name ? `${name}, your wellness style` : 'Your wellness style'}</span>
          <h1 style={{ margin: 0, fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 36, lineHeight: 1.08 }}>{resultTitle(result)}</h1>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: '#dfe8df' }}>{S.line} {R.line}</p>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: '#c9d8c9' }}>{S.plan}</p>
        </div>

        <div style={{ background: 'white', border: '1px solid #e8e2d7', borderRadius: 18, padding: '16px 18px', display: 'flex', gap: 14, alignItems: 'center' }}>
          <span style={{ width: 44, height: 44, borderRadius: 12, background: '#fbf4e0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }} aria-hidden="true">
            {{ lion: '🦁', bear: '🐻', wolf: '🐺', dolphin: '🐬' }[result.clock]}
          </span>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#6e5410', textTransform: 'uppercase', letterSpacing: 1 }}>Body clock</div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{K.name} ({K.animal})</div>
            <div style={{ fontSize: 13, color: '#5f5f57', lineHeight: 1.5 }}>{K.plan}</div>
          </div>
        </div>

        <div style={{ background: 'white', border: '1px solid #e8e2d7', borderRadius: 18, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#4f6b4f', textTransform: 'uppercase', letterSpacing: 1 }}>Your six pillars</div>
          {PILLAR_ORDER.map((p) => {
            const v = result.ratings?.[p] ?? 2; const P = PILLARS[p];
            const focus = (needsPick ? [...(result.focus || []).filter((x) => !result.tied.includes(x)), ...picked] : result.focus || []).includes(p);
            return (
              <div key={p} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 92, fontSize: 13.5, fontWeight: focus ? 700 : 500, color: focus ? P.color : '#1f2a1f' }}>{P.label}</span>
                <div style={{ flex: 1, height: 8, background: P.bg, borderRadius: 99, overflow: 'hidden' }} aria-hidden="true">
                  <div style={{ width: `${((v + 1) / 4) * 100}%`, height: '100%', background: P.bar, borderRadius: 99 }} />
                </div>
                <span style={{ width: 96, fontSize: 11.5, color: '#6b6b63', textAlign: 'right' }}>{RATING_LABELS[v]}</span>
              </div>
            );
          })}
        </div>

        {needsPick && (
          <div style={{ background: '#eef5ee', borderRadius: 18, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{allGood ? 'Everything’s going well! Which would you like to grow first?' : 'Which would you like to start with?'}</div>
            <div style={{ fontSize: 13, color: '#4f6b4f' }}>Pick {result.slots}. You can add the others later.</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {result.tied.map((p) => {
                const on = picked.includes(p);
                return (
                  <button key={p} aria-pressed={on}
                    onClick={() => onFocusChoice?.(on ? picked.filter((x) => x !== p) : [...picked, p].slice(-result.slots))}
                    style={{ minHeight: 44, padding: '8px 14px', borderRadius: 99, border: `2px solid ${on ? PILLARS[p].bar : '#d9d2c5'}`, background: on ? PILLARS[p].bg : 'white', color: on ? PILLARS[p].color : '#3d3d36', fontWeight: 700, fontSize: 13.5, cursor: 'pointer', fontFamily: FONT }}>
                    {PILLARS[p].icon} {PILLARS[p].label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {goals.length > 0 && (!needsPick || picked.length === result.slots) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#4f6b4f', textTransform: 'uppercase', letterSpacing: 1 }}>Your starter goals</div>
            {goals.map((g) => (
              <div key={g.name} style={{ background: 'white', border: '1px solid #e8e2d7', borderRadius: 16, padding: '12px 14px', display: 'flex', gap: 12, alignItems: 'center' }}>
                <span style={{ width: 36, height: 36, borderRadius: 10, background: PILLARS[g.pillar].bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }} aria-hidden="true">{PILLARS[g.pillar].icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 700 }}>{g.name}</div>
                  <div style={{ fontSize: 12.5, color: '#5f5f57' }}>{PILLARS[g.pillar].label} · {g.target} day{g.target === 1 ? '' : 's'} a week</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {support && (
          <div style={{ background: '#fbf4e0', borderRadius: 16, padding: '14px 16px', fontSize: 13.5, lineHeight: 1.6, color: '#5a4510' }}>{SUPPORT_NOTE}</div>
        )}

        {onPrimary && (
          <button onClick={onPrimary} disabled={busy || (needsPick && picked.length !== result.slots)}
            style={{ width: '100%', padding: 16, borderRadius: 14, border: 'none', background: busy || (needsPick && picked.length !== result.slots) ? '#c8d8c8' : '#2d5a2d', color: 'white', fontSize: 16, fontWeight: 700, cursor: 'pointer', fontFamily: FONT }}>
            {busy ? 'One moment…' : primaryLabel}
          </button>
        )}
        {secondary}
      </div>
    </div>
  );
}
