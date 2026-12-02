// src/lib/connection.js
// The Connection pillar: moments of connecting with someone else or with
// yourself. Stored on the device, keyed by day (same date format as the
// other daily logs), so the reflection and progress views can read history.

export const CONNECTION_KEY = 'bloom-connection-log';

export const CONNECTION_OPTIONS = {
  others: {
    label: 'With someone',
    emoji: '🤝',
    color: '#c47a5a',
    bg: '#fdf3ed',
    border: '#e8c4a8',
    types: [
      { key: 'call',    emoji: '📞', label: 'Phone or video call' },
      { key: 'friends', emoji: '☕', label: 'Time with friends' },
      { key: 'family',  emoji: '🏡', label: 'Time with family' },
      { key: 'partner', emoji: '💞', label: 'Quality time with partner' },
      { key: 'other',   emoji: '✏️', label: 'Other', fillIn: true },
    ],
  },
  self: {
    label: 'With yourself',
    emoji: '🌸',
    color: '#8a5a7a',
    bg: '#faf0f6',
    border: '#e0c0d4',
    types: [
      { key: 'self_date',  emoji: '🌷', label: 'Self date' },
      { key: 'self_care',  emoji: '🛁', label: 'Self-care moment' },
      { key: 'journaling', emoji: '📓', label: 'Journaling' },
      { key: 'other',      emoji: '✏️', label: 'Other', fillIn: true },
    ],
  },
};

const todayKey = () => new Date().toISOString().split('T')[0];

function readAll() {
  try { return JSON.parse(localStorage.getItem(CONNECTION_KEY) || '{}'); } catch { return {}; }
}
function writeAll(all) {
  try { localStorage.setItem(CONNECTION_KEY, JSON.stringify(all)); } catch {}
}

export function getConnections(day = todayKey()) {
  return readAll()[day] || [];
}

export function getConnectionsByDay() {
  return readAll();
}

export function addConnection({ kind, type, note = '' }, day = todayKey()) {
  const all = readAll();
  const entry = { id: `c${Date.now()}`, kind, type, note: note.trim(), at: new Date().toISOString() };
  all[day] = [...(all[day] || []), entry];
  writeAll(all);
  return all[day];
}

export function removeConnection(id, day = todayKey()) {
  const all = readAll();
  all[day] = (all[day] || []).filter((e) => e.id !== id);
  writeAll(all);
  return all[day];
}

export function describeConnection(e) {
  const group = CONNECTION_OPTIONS[e.kind];
  const t = group?.types.find((x) => x.key === e.type);
  if (!t) return { emoji: '🤝', label: e.note || 'Connection' };
  if (t.fillIn) return { emoji: t.emoji, label: e.note || 'Other' };
  return { emoji: t.emoji, label: e.note ? `${t.label} · ${e.note}` : t.label };
}
