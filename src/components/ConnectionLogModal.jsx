'use client';

// Connection pillar logger — opens from the Connection card on Home, the
// same way sleep and the other pillars open their own logger.
// Two kinds: with someone else, or with yourself. "Other" takes a fill-in.

import { useState } from 'react';
import { CONNECTION_OPTIONS, getConnections, addConnection, removeConnection, describeConnection } from '../lib/connection';

const FONT = 'DM Sans,sans-serif';

export default function ConnectionLogModal({ onClose, onChange }) {
  const [entries, setEntries] = useState(() => getConnections());
  const [kind, setKind] = useState('others');
  const [type, setType] = useState(null);
  const [note, setNote] = useState('');

  const group = CONNECTION_OPTIONS[kind];
  const selected = group.types.find((t) => t.key === type);
  const canSave = selected && (!selected.fillIn || note.trim());

  function save() {
    if (!canSave) return;
    const next = addConnection({ kind, type, note });
    setEntries(next);
    setType(null); setNote('');
    onChange?.(next);
  }
  function remove(id) {
    const next = removeConnection(id);
    setEntries(next);
    onChange?.(next);
  }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: 'white', borderRadius: 24, padding: 28, width: 460, maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto', fontFamily: FONT }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <h2 style={{ fontFamily: 'Instrument Serif,serif', fontSize: 22, margin: 0 }}>🤝 Connection</h2>
          <button onClick={onClose} aria-label="Close" style={{ width: 30, height: 30, borderRadius: '50%', border: '1.5px solid #e8e4de', background: 'transparent', cursor: 'pointer', fontSize: 15 }}>✕</button>
        </div>
        <p style={{ fontSize: 13, color: '#888', margin: '0 0 16px' }}>One moment a day covers this pillar — with someone else or with yourself.</p>

        {/* Kind */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
          {Object.entries(CONNECTION_OPTIONS).map(([k, g]) => (
            <button key={k} onClick={() => { setKind(k); setType(null); setNote(''); }}
              style={{ padding: '12px 10px', borderRadius: 14, border: `1.5px solid ${kind === k ? g.color : '#e8e4de'}`, background: kind === k ? g.bg : 'white', color: kind === k ? g.color : '#888', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: FONT }}>
              {g.emoji} {g.label}
            </button>
          ))}
        </div>

        {/* Type */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {group.types.map((t) => (
            <button key={t.key} onClick={() => setType(t.key)}
              style={{ padding: '8px 13px', borderRadius: 99, border: `1.5px solid ${type === t.key ? group.color : '#e8e4de'}`, background: type === t.key ? group.bg : 'white', color: type === t.key ? group.color : '#555', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: FONT }}>
              {t.emoji} {t.label}
            </button>
          ))}
        </div>

        {selected && (
          <input value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') save(); }} autoFocus
            placeholder={selected.fillIn ? (kind === 'self' ? 'e.g. long walk alone, reading in the bath' : 'e.g. dinner with colleagues') : 'Add a note (optional) — who, or what you did'}
            aria-label="Connection note"
            style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 12, border: '1.5px solid #e8e4de', fontSize: 13, fontFamily: FONT, outline: 'none', marginBottom: 12 }} />
        )}

        <button onClick={save} disabled={!canSave}
          style={{ width: '100%', padding: 12, borderRadius: 12, border: 'none', background: canSave ? group.color : '#e8e4de', color: 'white', fontSize: 14, fontWeight: 600, cursor: canSave ? 'pointer' : 'not-allowed', fontFamily: FONT }}>
          {selected ? `Log ${selected.fillIn ? 'this moment' : selected.label.toLowerCase()}` : 'Pick what you did'}
        </button>

        {/* Today */}
        <div style={{ marginTop: 18 }}>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#888', marginBottom: 8 }}>Today</div>
          {entries.length === 0 ? (
            <p style={{ fontSize: 12, color: '#bbb', fontStyle: 'italic', margin: 0 }}>Nothing logged yet today.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {entries.map((e) => {
                const d = describeConnection(e);
                const g = CONNECTION_OPTIONS[e.kind] || CONNECTION_OPTIONS.others;
                return (
                  <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 11px', borderRadius: 12, background: g.bg, border: `1px solid ${g.border}` }}>
                    <span style={{ fontSize: 16 }}>{d.emoji}</span>
                    <span style={{ flex: 1, fontSize: 13, color: '#2a2a2a' }}>{d.label}</span>
                    <span style={{ fontSize: 10.5, color: g.color, fontWeight: 600 }}>{e.kind === 'self' ? 'self' : 'others'}</span>
                    <button onClick={() => remove(e.id)} aria-label={`Remove ${d.label}`} style={{ border: 'none', background: 'none', color: '#bbb', cursor: 'pointer', fontSize: 13 }}>✕</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
