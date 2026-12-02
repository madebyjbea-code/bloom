'use client';
// The WELL quiz, one question per screen. Used by onboarding, "Retake the
// quiz" and the public /quiz page.
//   mode 'app' | 'retake': adds the optional consent screen + barriers (Part 4)
//   mode 'public':         ends with "Where should we send your result?"
// onDone({ answers, consent, barriers, barriersOther, lead }) — the parent
// scores it and shows the result.
import { useMemo, useState } from 'react';
import { PARTS, RATING_LABELS, BARRIERS, CONSENT_TEXT, visibleQuestions, questionText } from '../lib/quiz';

const FONT = 'DM Sans, sans-serif';
const C = { cream: '#f7f3ed', dark: '#2d5a2d', text: '#1f2a1f', muted: '#6b6b63', line: '#e3ddd2', soft: '#eef5ee' };

const optStyle = (on) => ({
  width: '100%', textAlign: 'left', padding: '15px 16px', borderRadius: 14, cursor: 'pointer', fontFamily: FONT,
  fontSize: 15, lineHeight: 1.4, color: C.text, background: on ? C.soft : 'white',
  border: `2px solid ${on ? C.dark : C.line}`, fontWeight: on ? 600 : 500, minHeight: 52,
});
const primary = (on) => ({
  width: '100%', padding: 15, borderRadius: 14, border: 'none', fontFamily: FONT, fontSize: 15, fontWeight: 700,
  background: on ? C.dark : '#c8d8c8', color: 'white', cursor: on ? 'pointer' : 'default',
});

// Defined outside QuizFlow so inputs keep focus while typing
function Shell({ children, partTitle, back, step, total }) {
  return (
    <div style={{ minHeight: '100vh', background: C.cream, fontFamily: FONT, color: C.text, display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 520, padding: '22px 20px 40px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={back} aria-label="Back" style={{ width: 40, height: 40, borderRadius: 99, border: `1px solid ${C.line}`, background: 'white', cursor: 'pointer', fontSize: 16, flexShrink: 0 }}>‹</button>
          <div style={{ flex: 1, height: 6, background: '#e4ede4', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{ width: `${Math.round((step / total) * 100)}%`, height: '100%', background: '#5a7a5a', borderRadius: 99, transition: 'width .3s' }} />
          </div>
        </div>
        {partTitle && <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#4f6b4f' }}>{partTitle}</div>}
        {children}
      </div>
    </div>
  );
}

export default function QuizFlow({ mode = 'app', initialAnswers = null, startAtExtras = false, onDone = null, onCancel = null }) {
  const [answers, setAnswers] = useState(initialAnswers || {});
  const [idx, setIdx] = useState(0);
  const [stage, setStage] = useState(startAtExtras ? (mode === 'public' ? 'lead' : 'consent') : 'intro1');
  const [consent, setConsent] = useState(false);
  const [barriers, setBarriers] = useState([]);
  const [barriersOther, setBarriersOther] = useState('');
  const [lead, setLead] = useState({ name: '', email: '', newsletter: false });

  const qs = useMemo(() => visibleQuestions(answers), [answers]);
  const q = qs[idx];
  const total = qs.length + 1;
  const step = stage === 'q' ? idx + 1 : stage.startsWith('intro') ? Math.max(idx, 0) : total;
  const set = (id, v) => setAnswers((a) => ({ ...a, [id]: v }));

  function next() {
    if (idx < qs.length - 1) {
      const nq = qs[idx + 1];
      if (nq.part === 3 && q.part !== 3 && PARTS[3].intro) { setIdx(idx + 1); setStage('intro3'); return; }
      setIdx(idx + 1);
      return;
    }
    setStage(mode === 'public' ? 'lead' : 'consent');
  }
  function back() {
    if (stage === 'intro3') { setIdx(idx - 1); setStage('q'); return; }
    if (stage === 'consent' || stage === 'lead') { setStage('q'); setIdx(qs.length - 1); return; }
    if (stage === 'barriers') { setStage('consent'); return; }
    if (idx > 0) { if (qs[idx].part === 3 && qs[idx - 1].part !== 3) { setStage('intro3'); return; } setIdx(idx - 1); return; }
    if (stage === 'q') { setStage('intro1'); return; }
    onCancel?.();
  }
  function finish(extra = {}) {
    onDone?.({ answers, consent, barriers: consent ? barriers : [], barriersOther: consent ? barriersOther.trim() : '', lead: null, ...extra });
  }

  // multi-select with exclusive options (tap again to unselect)
  function toggle(list, v, exclusive = []) {
    if (list.includes(v)) return list.filter((x) => x !== v);
    if (exclusive.includes(v)) return [v];
    return [...list.filter((x) => !exclusive.includes(x)), v];
  }

  const shell = { back, step: Math.min(step, total), total };

  // ── Intro screens ──
  if (stage === 'intro1' || stage === 'intro3') {
    const part = stage === 'intro1' ? 1 : 3;
    return (
      <Shell {...shell} partTitle={`Part ${part === 1 ? 1 : 3} · ${PARTS[part].title}`}>
        <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 32, lineHeight: 1.15, margin: '20px 0 0' }}>{PARTS[part].intro}</h1>
        {part === 1 && <p style={{ fontSize: 14, color: C.muted, lineHeight: 1.6, margin: 0 }}>About 4 minutes. Your answers shape your goals, your habits and when your plan puts them.</p>}
        <button style={{ ...primary(true), marginTop: 12 }} onClick={() => setStage('q')}>{part === 1 ? 'Let’s start' : 'Continue'}</button>
      </Shell>
    );
  }

  // ── Consent + barriers (app / retake only) ──
  if (stage === 'consent') {
    return (
      <Shell {...shell} partTitle="Optional">
        <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 28, lineHeight: 1.2, margin: 0 }}>One more, if you like</h1>
        <p style={{ fontSize: 14.5, color: C.muted, lineHeight: 1.6, margin: 0 }}>{CONSENT_TEXT}</p>
        <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start', background: 'white', border: `1.5px solid ${consent ? C.dark : C.line}`, borderRadius: 14, padding: '14px 16px', cursor: 'pointer' }}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ width: 20, height: 20, marginTop: 1, accentColor: C.dark }} />
          <span style={{ fontSize: 14, lineHeight: 1.5 }}>I agree to WELL using this answer to tailor my plan. <a href="/privacy" target="_blank" rel="noreferrer" style={{ color: C.dark }}>Privacy policy</a></span>
        </label>
        <button style={primary(consent)} disabled={!consent} onClick={() => setStage('barriers')}>Continue</button>
        <button onClick={() => { setConsent(false); finish({ consent: false, barriers: [] }); }} style={{ background: 'none', border: 'none', color: C.muted, fontSize: 14, cursor: 'pointer', fontFamily: FONT, padding: 10 }}>Skip this</button>
      </Shell>
    );
  }
  if (stage === 'barriers') {
    return (
      <Shell {...shell} partTitle="Optional">
        <h2 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 26, lineHeight: 1.2, margin: 0 }}>{BARRIERS.text}</h2>
        <div style={{ fontSize: 13, color: C.muted }}>Pick as many as you like, or none.</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {BARRIERS.options.map((o) => {
            const on = barriers.includes(o.v);
            return <button key={o.v} aria-pressed={on} onClick={() => setBarriers((b) => toggle(b, o.v, BARRIERS.exclusive))} style={optStyle(on)}>{o.t}</button>;
          })}
        </div>
        {barriers.includes('other') && (
          <input value={barriersOther} onChange={(e) => setBarriersOther(e.target.value)} placeholder="Tell us a little (optional)" maxLength={140}
            style={{ padding: '12px 14px', borderRadius: 12, border: `1.5px solid ${C.line}`, fontSize: 15, fontFamily: FONT }} />
        )}
        <button style={primary(true)} onClick={() => finish()}>See my result</button>
      </Shell>
    );
  }

  // ── Public: where to send the result ──
  if (stage === 'lead') {
    const ok = lead.name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email.trim());
    return (
      <Shell {...shell} partTitle="Your result is ready">
        <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 30, lineHeight: 1.15, margin: 0 }}>Where should we send your result?</h1>
        <p style={{ fontSize: 14, color: C.muted, lineHeight: 1.6, margin: 0 }}>You’ll see it straight away on the next screen, and we’ll email you a copy to keep.</p>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>First name
          <input value={lead.name} onChange={(e) => setLead({ ...lead, name: e.target.value })} autoComplete="given-name" style={{ padding: '13px 14px', borderRadius: 12, border: `1.5px solid ${C.line}`, fontSize: 16, fontFamily: FONT }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>Email
          <input type="email" inputMode="email" value={lead.email} onChange={(e) => setLead({ ...lead, email: e.target.value })} autoComplete="email" style={{ padding: '13px 14px', borderRadius: 12, border: `1.5px solid ${C.line}`, fontSize: 16, fontFamily: FONT }} />
        </label>
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13.5, lineHeight: 1.5, cursor: 'pointer' }}>
          <input type="checkbox" checked={lead.newsletter} onChange={(e) => setLead({ ...lead, newsletter: e.target.checked })} style={{ width: 18, height: 18, marginTop: 2, accentColor: C.dark }} />
          Send me the WELL newsletter too: seasonal tips and news, about twice a month.
        </label>
        <button style={primary(ok)} disabled={!ok} onClick={() => finish({ lead: { name: lead.name.trim(), email: lead.email.trim().toLowerCase(), newsletter: lead.newsletter } })}>Show my result</button>
        <p style={{ fontSize: 11.5, color: '#999', lineHeight: 1.5, margin: 0 }}>By continuing you agree to our <a href="/privacy" target="_blank" rel="noreferrer" style={{ color: C.dark }}>privacy policy</a>. Unsubscribe anytime.</p>
      </Shell>
    );
  }

  // ── Questions ──
  if (!q) return null;
  const val = answers[q.id];
  const part = PARTS[q.part];

  if (q.type === 'ratings') {
    const r = val || {};
    const done = q.rows.every((row) => typeof r[row.v] === 'number');
    return (
      <Shell {...shell} partTitle={`Part ${q.part} · ${part.title}`}>
        <h2 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 26, lineHeight: 1.2, margin: 0 }}>{questionText(q, answers)}</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {q.rows.map((row) => (
            <div key={row.v} style={{ background: 'white', border: `1px solid ${C.line}`, borderRadius: 14, padding: '12px 12px 10px' }}>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>{row.t}{row.hint && <span style={{ fontWeight: 400, color: C.muted, fontSize: 13 }}> · {row.hint}</span>}</div>
              <div role="radiogroup" aria-label={row.t} style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
                {RATING_LABELS.map((l, i) => {
                  const on = r[row.v] === i;
                  return (
                    <button key={l} role="radio" aria-checked={on} onClick={() => set('pillars', { ...r, [row.v]: i })}
                      style={{ minHeight: 44, borderRadius: 10, border: `1.5px solid ${on ? C.dark : C.line}`, background: on ? C.dark : '#faf7f2', color: on ? 'white' : C.text, fontSize: 11.5, fontWeight: 600, lineHeight: 1.2, padding: '6px 4px', cursor: 'pointer', fontFamily: FONT }}>{l}</button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <button style={primary(done)} disabled={!done} onClick={next}>Next</button>
      </Shell>
    );
  }

  if (q.type === 'multi') {
    const list = val || [];
    return (
      <Shell {...shell} partTitle={`Part ${q.part} · ${part.title}`}>
        <h2 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 26, lineHeight: 1.2, margin: 0 }}>{questionText(q, answers)}</h2>
        <div style={{ fontSize: 13, color: C.muted }}>Pick any that apply.</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {q.options.map((o) => {
            const on = list.includes(o.v);
            return <button key={o.v} aria-pressed={on} onClick={() => set(q.id, toggle(list, o.v, q.exclusive || []))} style={optStyle(on)}>{o.t}</button>;
          })}
        </div>
        <button style={primary(list.length > 0)} disabled={!list.length} onClick={next}>Next</button>
      </Shell>
    );
  }

  // single
  const needsOther = q.other && val === 'other';
  return (
    <Shell {...shell} partTitle={`Part ${q.part} · ${part.title}`}>
      <h2 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 26, lineHeight: 1.2, margin: 0 }}>{questionText(q, answers)}</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {q.options.map((o) => (
          <button key={o.v} aria-pressed={val === o.v}
            onClick={() => {
              set(q.id, o.v);
              if (!(q.other && o.v === 'other')) setTimeout(next, 180);
            }}
            style={optStyle(val === o.v)}>{o.t}</button>
        ))}
      </div>
      {needsOther && (
        <>
          <input autoFocus value={answers.weekOther || ''} onChange={(e) => set('weekOther', e.target.value)} placeholder="What fills your week?" maxLength={80}
            style={{ padding: '13px 14px', borderRadius: 12, border: `1.5px solid ${C.line}`, fontSize: 16, fontFamily: FONT }} />
          <button style={primary(true)} onClick={next}>Next</button>
        </>
      )}
    </Shell>
  );
}
