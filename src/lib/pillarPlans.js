// src/lib/pillarPlans.js
// "Plan it" times for pillars: a time for today, or a usual time that
// applies every day until changed. Stored on the device for now; once
// scheduling launches the same plans can be written to the calendar.

const KEY = 'bloom-pillar-plans';          // { date: { pillar: 'HH:MM' } }
const USUAL_KEY = 'bloom-pillar-usual';    // { pillar: 'HH:MM' }
const today = () => new Date().toISOString().split('T')[0];
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch { return fb; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export function getPlannedTimes(day = today()) {
  return { ...read(USUAL_KEY, {}), ...(read(KEY, {})[day] || {}) };
}

export function setPlannedTime(pillar, time, { usual = false } = {}) {
  const all = read(KEY, {});
  const d = today();
  all[d] = { ...(all[d] || {}), [pillar]: time };
  write(KEY, all);
  if (usual) write(USUAL_KEY, { ...read(USUAL_KEY, {}), [pillar]: time });
}

export function clearPlannedTime(pillar) {
  const all = read(KEY, {});
  const d = today();
  if (all[d]) { delete all[d][pillar]; write(KEY, all); }
  const usual = read(USUAL_KEY, {});
  if (usual[pillar]) { delete usual[pillar]; write(USUAL_KEY, usual); }
}

export function fmtTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h >= 12 ? 'pm' : 'am'}`;
}
// ── Today's "how" (one per pillar per day) ───────────────────────────────
const HOW_KEY = 'bloom-pillar-how';               // { date: { pillar: { source, id?, label, steps? } } }
const CUSTOM_HOW_KEY = 'bloom-pillar-custom-how'; // { pillar: [label, ...] } reusable "something else"

export function getTodayHow(pillar, day = today()) {
  return read(HOW_KEY, {})[day]?.[pillar] || null;
}

export function setTodayHow(pillar, choice, day = today()) {
  const all = read(HOW_KEY, {});
  all[day] = { ...(all[day] || {}), [pillar]: choice };
  // keep about 60 days so progress views can read back
  const cutoff = Date.now() - 60 * 864e5;
  for (const d of Object.keys(all)) {
    if (new Date(`${d}T12:00:00`).getTime() < cutoff) delete all[d];
  }
  write(HOW_KEY, all);
}

export function clearTodayHow(pillar, day = today()) {
  const all = read(HOW_KEY, {});
  if (all[day]) { delete all[day][pillar]; write(HOW_KEY, all); }
}

export function getCustomHows(pillar) {
  return read(CUSTOM_HOW_KEY, {})[pillar] || [];
}

export function addCustomHow(pillar, label) {
  const all = read(CUSTOM_HOW_KEY, {});
  const list = (all[pillar] || []).filter((l) => l.toLowerCase() !== label.toLowerCase());
  all[pillar] = [label, ...list].slice(0, 12);
  write(CUSTOM_HOW_KEY, all);
}