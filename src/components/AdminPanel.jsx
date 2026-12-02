'use client';
// Admin tab (only the admin account sees it): set challenges, edit the Courses
// page, habit science and blurbs — no Supabase needed for day-to-day edits.
import { useEffect, useState } from 'react';
import { listChallenges, saveChallenge, deleteChallenge, CHALLENGE_PILLARS } from '../lib/challenges';
import { useContent, saveContent, resetContent, BLURBS, COURSES_DEFAULT } from '../lib/content';
import { HABIT_SCIENCE } from './TabHabitReview';

const FONT = 'DM Sans,sans-serif';
const CARD = { background: 'white', border: '1.5px solid #e8e4de', borderRadius: 20, padding: 20, marginBottom: 16 };
const LABEL = { fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1.2px', color: '#888', marginBottom: 6, display: 'block' };
const INPUT = { width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 10, border: '1.5px solid #e8e4de', fontSize: 13, fontFamily: FONT, background: 'white' };
const BTN = (primary) => ({ padding: '9px 16px', borderRadius: 99, border: primary ? 'none' : '1.5px solid #e8e4de', background: primary ? '#2d5a2d' : 'white', color: primary ? 'white' : '#666', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: FONT });

const iso = (d) => d.toISOString().split('T')[0];
function thisWeek() {
  const d = new Date(); const back = (d.getDay() + 6) % 7;
  const mon = new Date(d); mon.setDate(d.getDate() - back);
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  return { starts_on: iso(mon), ends_on: iso(sun) };
}
const TABLE_HINT = 'Run sql/2026-11-18_admin.sql in Supabase first.';

function Field({ label, children }) {
  return <label style={{ display: 'block', marginBottom: 12 }}><span style={LABEL}>{label}</span>{children}</label>;
}

// ── Challenges ──────────────────────────────────────────────────────────────
function ChallengeEditor({ toast }) {
  const blank = { title: '', description: '', pillar: 'connection', personal_target: 5, cohort_target: '', ...thisWeek() };
  const [form, setForm] = useState(blank);
  const [list, setList] = useState([]);
  const [err, setErr] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const refresh = () => listChallenges().then((l) => { setList(l); setErr(''); }).catch(() => setErr(TABLE_HINT));
  useEffect(() => { refresh(); }, []);

  async function save() {
    if (!form.title.trim()) { toast('Give the challenge a title'); return; }
    if (form.ends_on < form.starts_on) { toast('The end date is before the start date'); return; }
    try { await saveChallenge(form); toast(form.id ? '✓ Challenge updated' : '🎯 Challenge set'); setForm(blank); refresh(); }
    catch { toast(TABLE_HINT); }
  }
  async function remove(c) {
    if (!window.confirm(`Delete “${c.title}”?`)) return;
    try { await deleteChallenge(c.id); refresh(); } catch { toast('Could not delete'); }
  }
  const today = iso(new Date());
  const P = CHALLENGE_PILLARS.find((p) => p.key === (form.pillar || '')) || CHALLENGE_PILLARS[0];

  return (
    <>
      <div style={CARD}>
        <div style={{ fontFamily: 'Instrument Serif,serif', fontSize: 22, marginBottom: 4 }}>{form.id ? 'Edit challenge' : 'Set a challenge'}</div>
        <p style={{ fontSize: 12.5, color: '#888', margin: '0 0 14px', lineHeight: 1.5 }}>Shows at the top of the Cohort page while today is between the dates. Progress is counted automatically from members’ pillar logs.</p>
        <Field label="Title"><input style={INPUT} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Five days of connection" /></Field>
        <Field label="Description"><textarea style={{ ...INPUT, minHeight: 80, resize: 'vertical' }} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Call a friend, write a letter, take yourself on a date. Any moment you log under Connection counts." /></Field>
        <Field label="Which pillar counts">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {CHALLENGE_PILLARS.map((p) => (
              <button key={p.key || 'any'} onClick={() => set('pillar', p.key)} style={{ ...BTN(false), padding: '6px 12px', fontSize: 12, borderColor: form.pillar === p.key ? '#5a7a5a' : '#e8e4de', background: form.pillar === p.key ? '#f0f7f0' : 'white', color: form.pillar === p.key ? '#3a6a3a' : '#666' }}>{p.emoji} {p.label}</button>
            ))}
          </div>
        </Field>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <Field label="Starts"><input type="date" style={INPUT} value={form.starts_on} onChange={(e) => set('starts_on', e.target.value)} /></Field>
          <Field label="Ends"><input type="date" style={INPUT} value={form.ends_on} onChange={(e) => set('ends_on', e.target.value)} /></Field>
          <Field label="Personal target (days, optional)"><input type="number" min="1" max="31" style={INPUT} value={form.personal_target || ''} onChange={(e) => set('personal_target', e.target.value)} /></Field>
          <Field label={`Group target (${P.unit}, optional)`}><input type="number" min="1" style={INPUT} value={form.cohort_target || ''} onChange={(e) => set('cohort_target', e.target.value)} placeholder="e.g. 100" /></Field>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={save} style={BTN(true)}>{form.id ? 'Save changes' : 'Set challenge'}</button>
          {form.id && <button onClick={() => setForm(blank)} style={BTN(false)}>Cancel</button>}
        </div>
      </div>

      <div style={CARD}>
        <span style={LABEL}>Recent challenges</span>
        {err ? <div style={{ fontSize: 13, color: '#a4532e' }}>{err}</div> : list.length === 0 ? <div style={{ fontSize: 13, color: '#aaa' }}>None yet.</div> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {list.map((c) => {
              const live = c.starts_on <= today && c.ends_on >= today;
              return (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, background: live ? '#f0f7f0' : '#f7f3ed' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{c.title} {live && <span style={{ fontSize: 10, color: 'white', background: '#5a7a5a', borderRadius: 99, padding: '1px 7px', marginLeft: 4 }}>LIVE</span>}</div>
                    <div style={{ fontSize: 11.5, color: '#888' }}>{c.starts_on} → {c.ends_on}</div>
                  </div>
                  <button onClick={() => setForm({ ...c, pillar: c.pillar || '' })} style={{ ...BTN(false), padding: '5px 12px', fontSize: 12 }}>Edit</button>
                  <button onClick={() => remove(c)} style={{ ...BTN(false), padding: '5px 10px', fontSize: 12, color: '#c85a5a' }}>✕</button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

// ── Habit science ───────────────────────────────────────────────────────────
function ScienceEditor({ toast }) {
  const overrides = useContent('habit_science', {});
  const keys = Object.keys(HABIT_SCIENCE).sort();
  const [key, setKey] = useState(keys[0] || '');
  const base = HABIT_SCIENCE[key] || {};
  const cur = { ...base, ...(overrides[key] || {}) };
  const [form, setForm] = useState({ why: cur.why || '', cite: cur.cite || '', tip: cur.tip || '' });
  useEffect(() => { const c = { ...(HABIT_SCIENCE[key] || {}), ...(overrides[key] || {}) }; setForm({ why: c.why || '', cite: c.cite || '', tip: c.tip || '' }); }, [key, overrides]);
  const edited = !!overrides[key];

  async function save() {
    try { await saveContent('habit_science', { ...overrides, [key]: form }); toast('✓ Saved — live in the app now'); }
    catch { toast(TABLE_HINT); }
  }
  async function revert() {
    const next = { ...overrides }; delete next[key];
    try { await saveContent('habit_science', next); toast('↩️ Back to the original'); } catch { toast(TABLE_HINT); }
  }
  const pretty = (k) => k.replace(/_/g, ' ');

  return (
    <div style={CARD}>
      <div style={{ fontFamily: 'Instrument Serif,serif', fontSize: 22, marginBottom: 12 }}>Habit science</div>
      <Field label="Habit">
        <select style={INPUT} value={key} onChange={(e) => setKey(e.target.value)}>
          {keys.map((k) => <option key={k} value={k}>{HABIT_SCIENCE[k].icon} {pretty(k)}{overrides[k] ? ' · edited' : ''}</option>)}
        </select>
      </Field>
      <Field label="Why it works"><textarea style={{ ...INPUT, minHeight: 100, resize: 'vertical' }} value={form.why} onChange={(e) => setForm({ ...form, why: e.target.value })} /></Field>
      <Field label="Sources"><input style={INPUT} value={form.cite} onChange={(e) => setForm({ ...form, cite: e.target.value })} /></Field>
      <Field label="Tip"><textarea style={{ ...INPUT, minHeight: 60, resize: 'vertical' }} value={form.tip} onChange={(e) => setForm({ ...form, tip: e.target.value })} /></Field>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={save} style={BTN(true)}>Save</button>
        {edited && <button onClick={revert} style={BTN(false)}>Revert to original</button>}
      </div>
    </div>
  );
}

// ── Blurbs ──────────────────────────────────────────────────────────────────
function BlurbRow({ b, toast }) {
  const value = useContent(b.key, b.default);
  const [text, setText] = useState(value);
  useEffect(() => { setText(value); }, [value]);
  const changed = text !== value;
  return (
    <div style={{ marginBottom: 16 }}>
      <span style={LABEL}>{b.label}</span>
      <textarea style={{ ...INPUT, minHeight: 60, resize: 'vertical' }} value={text} onChange={(e) => setText(e.target.value)} />
      <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
        <button disabled={!changed} onClick={async () => { try { await saveContent(b.key, text); toast('✓ Saved'); } catch { toast(TABLE_HINT); } }} style={{ ...BTN(true), padding: '6px 14px', fontSize: 12, opacity: changed ? 1 : 0.4 }}>Save</button>
        {value !== b.default && <button onClick={async () => { try { await resetContent(b.key); toast('↩️ Reset'); } catch { toast(TABLE_HINT); } }} style={{ ...BTN(false), padding: '6px 14px', fontSize: 12 }}>Reset to original</button>}
      </div>
    </div>
  );
}
function BlurbEditor({ toast }) {
  return (
    <div style={CARD}>
      <div style={{ fontFamily: 'Instrument Serif,serif', fontSize: 22, marginBottom: 12 }}>Blurbs</div>
      {BLURBS.map((b) => <BlurbRow key={b.key} b={b} toast={toast} />)}
    </div>
  );
}

// ── Courses page ────────────────────────────────────────────────────────────
function ListEditor({ items, onChange, addLabel }) {
  const upd = (i, k, v) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const move = (i, d) => { const n = [...items]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); onChange(n); };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {items.map((it, i) => (
        <div key={i} style={{ display: 'grid', gridTemplateColumns: '52px 1fr auto', gap: 6, alignItems: 'start', background: '#f7f3ed', borderRadius: 12, padding: 8 }}>
          <input style={{ ...INPUT, textAlign: 'center', padding: '8px 4px' }} value={it.emoji} onChange={(e) => upd(i, 'emoji', e.target.value)} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input style={INPUT} value={it.title} onChange={(e) => upd(i, 'title', e.target.value)} placeholder="Title" />
            <textarea style={{ ...INPUT, minHeight: 50, resize: 'vertical' }} value={it.body} onChange={(e) => upd(i, 'body', e.target.value)} placeholder="Description" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <button disabled={i === 0} onClick={() => move(i, -1)} style={{ ...BTN(false), padding: '3px 8px', fontSize: 11 }}>↑</button>
            <button disabled={i === items.length - 1} onClick={() => move(i, 1)} style={{ ...BTN(false), padding: '3px 8px', fontSize: 11 }}>↓</button>
            <button onClick={() => onChange(items.filter((_, j) => j !== i))} style={{ ...BTN(false), padding: '3px 8px', fontSize: 11, color: '#c85a5a' }}>✕</button>
          </div>
        </div>
      ))}
      <button onClick={() => onChange([...items, { emoji: '🌿', title: '', body: '' }])} style={{ ...BTN(false), alignSelf: 'flex-start', fontSize: 12 }}>＋ {addLabel}</button>
    </div>
  );
}
function CoursesEditor({ toast }) {
  const saved = useContent('courses_page', null);
  const [page, setPage] = useState(() => ({ ...COURSES_DEFAULT, ...(saved || {}), featured: { ...COURSES_DEFAULT.featured, ...((saved || {}).featured || {}) } }));
  useEffect(() => { if (saved) setPage({ ...COURSES_DEFAULT, ...saved, featured: { ...COURSES_DEFAULT.featured, ...(saved.featured || {}) } }); }, [saved]);
  const f = page.featured;
  const setF = (k, v) => setPage({ ...page, featured: { ...f, [k]: v } });

  return (
    <div style={CARD}>
      <div style={{ fontFamily: 'Instrument Serif,serif', fontSize: 22, marginBottom: 4 }}>Courses page</div>
      <p style={{ fontSize: 12.5, color: '#888', margin: '0 0 14px' }}>Everything on the Courses tab. Changes go live when you press Save.</p>
      <Field label="Intro"><textarea style={{ ...INPUT, minHeight: 50 }} value={page.intro} onChange={(e) => setPage({ ...page, intro: e.target.value })} /></Field>
      <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr 1fr', gap: 8 }}>
        <Field label="Emoji"><input style={{ ...INPUT, textAlign: 'center' }} value={f.emoji} onChange={(e) => setF('emoji', e.target.value)} /></Field>
        <Field label="Featured course"><input style={INPUT} value={f.title} onChange={(e) => setF('title', e.target.value)} /></Field>
        <Field label="Label"><input style={INPUT} value={f.tag} onChange={(e) => setF('tag', e.target.value)} placeholder="Coming Soon / Open now" /></Field>
      </div>
      <Field label="Description"><textarea style={{ ...INPUT, minHeight: 80 }} value={f.description} onChange={(e) => setF('description', e.target.value)} /></Field>
      <span style={LABEL}>What’s inside</span>
      <ListEditor items={f.modules} onChange={(v) => setF('modules', v)} addLabel="Add module" />
      <div style={{ height: 12 }} />
      <Field label="Tags (comma separated)"><input style={INPUT} value={(f.tags || []).join(', ')} onChange={(e) => setF('tags', e.target.value.split(',').map((t) => t.trim()).filter(Boolean))} /></Field>
      <Field label="Note title"><input style={INPUT} value={f.noteTitle} onChange={(e) => setF('noteTitle', e.target.value)} /></Field>
      <Field label="Note text"><textarea style={{ ...INPUT, minHeight: 50 }} value={f.noteBody} onChange={(e) => setF('noteBody', e.target.value)} /></Field>
      <span style={LABEL}>On the horizon</span>
      <ListEditor items={page.horizon} onChange={(v) => setPage({ ...page, horizon: v })} addLabel="Add upcoming course" />
      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button onClick={async () => { try { await saveContent('courses_page', page); toast('✓ Courses page saved'); } catch { toast(TABLE_HINT); } }} style={BTN(true)}>Save</button>
        {saved && <button onClick={async () => { if (!window.confirm('Put the Courses page back to the original text?')) return; try { await resetContent('courses_page'); setPage(COURSES_DEFAULT); toast('↩️ Reset'); } catch { toast(TABLE_HINT); } }} style={BTN(false)}>Reset to original</button>}
      </div>
    </div>
  );
}

const SECTIONS = [
  { key: 'challenge', label: '🎯 Challenge' },
  { key: 'courses', label: '📚 Courses' },
  { key: 'science', label: '🔬 Habit science' },
  { key: 'blurbs', label: '✏️ Blurbs' },
];

export default function AdminPanel({ toast = () => {} }) {
  const [section, setSection] = useState('challenge');
  return (
    <div style={{ padding: '22px 26px', maxWidth: 720, fontFamily: FONT }}>
      <h1 style={{ fontFamily: 'Instrument Serif,serif', fontSize: 28, fontWeight: 400, margin: '0 0 4px' }}>Admin 🛠️</h1>
      <p style={{ fontSize: 13, color: '#888', margin: '0 0 16px' }}>Only you can see this tab. Edits go live for everyone straight away.</p>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
        {SECTIONS.map((s) => (
          <button key={s.key} onClick={() => setSection(s.key)} style={{ ...BTN(section === s.key), padding: '7px 14px', fontSize: 12.5 }}>{s.label}</button>
        ))}
      </div>
      {section === 'challenge' && <ChallengeEditor toast={toast} />}
      {section === 'courses' && <CoursesEditor toast={toast} />}
      {section === 'science' && <ScienceEditor toast={toast} />}
      {section === 'blurbs' && <BlurbEditor toast={toast} />}
    </div>
  );
}
