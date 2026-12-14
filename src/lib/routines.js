// src/lib/routines.js
// The member's routines: the four defaults (any of which can be hidden) plus
// routines they made themselves or added from suggestions. Stored on the
// device, like routine step edits.
//
//   bloom-routine-steps    { key: steps[] }   step edits, for any routine (existing)
//   bloom-custom-routines  { key: { label, icon, color, steps, from? } }
//   bloom-hidden-routines  [key, ...]          default routines they've hidden

const CUSTOM_KEY = 'bloom-custom-routines';
const HIDDEN_KEY = 'bloom-hidden-routines';
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch { return fb; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const ROUTINE_COLORS = ['#d4a84a', '#7a9e7e', '#8a7a9e', '#c4a882', '#5b8fb5', '#c0577a', '#7a9a3a'];
export const ROUTINE_ICONS = ['🌅', '☀️', '🌙', '⏱', '🏃', '🧘', '💧', '🥗', '🤝', '📚', '🛁', '🌿'];

export function getCustomRoutines() { return read(CUSTOM_KEY, {}); }
export function getHiddenRoutines() { return read(HIDDEN_KEY, []); }

// All routines to show, in order: defaults (not hidden), then their own
export function listRoutines(defaults) {
  const hidden = getHiddenRoutines();
  const custom = getCustomRoutines();
  return [
    ...Object.entries(defaults).filter(([k]) => !hidden.includes(k)).map(([key, r]) => ({ key, ...r, isDefault: true })),
    ...Object.entries(custom).map(([key, r]) => ({ key, ...r, isDefault: false })),
  ];
}

export function findRoutine(defaults, key) {
  if (defaults[key]) return { key, ...defaults[key], isDefault: true };
  const c = getCustomRoutines()[key];
  return c ? { key, ...c, isDefault: false } : null;
}

export function saveCustomRoutine(key, routine) {
  write(CUSTOM_KEY, { ...getCustomRoutines(), [key]: routine });
}

export function deleteCustomRoutine(key) {
  const all = getCustomRoutines(); delete all[key]; write(CUSTOM_KEY, all);
  const steps = read('bloom-routine-steps', {}); if (steps[key]) { delete steps[key]; write('bloom-routine-steps', steps); }
}

export function hideRoutine(key) { write(HIDDEN_KEY, [...new Set([...getHiddenRoutines(), key])]); }
export function unhideRoutine(key) { write(HIDDEN_KEY, getHiddenRoutines().filter((k) => k !== key)); }

export const newRoutineKey = () => `my_${Date.now().toString(36)}`;

// ── Suggestions ─────────────────────────────────────────────────────────────
// Short routines that combine a few pillars. Ranked for the member by the
// pillars their goals and steps cover, their chronotype and their quiz style.
// A step's `pillar` (+ `amount`) covers that pillar when finished on the timer.
export const ROUTINE_SUGGESTIONS = [
  { id: 'gentle_wake', label: 'Gentle Wake-Up', icon: '☀️', color: '#d4a84a', pillars: ['water', 'sleep', 'mindfulness'], chrono: ['wolf', 'dolphin'],
    why: 'A slow start for evening people: light and water before anything demanding.',
    steps: [
      { name: 'Glass of water', duration: 2, pillar: 'water', amount: 0.25 },
      { name: 'Open the curtains or step outside', duration: 5 },
      { name: 'Slow breathing', duration: 3, pillar: 'mindfulness' },
      { name: 'Plan one thing for today', duration: 3 },
    ] },
  { id: 'early_energy', label: 'Early Energy', icon: '🌅', color: '#c4733a', pillars: ['movement', 'water', 'sleep'], chrono: ['lion', 'bear'],
    why: 'Uses your natural morning energy for movement before the day fills up.',
    steps: [
      { name: 'Glass of water', duration: 2, pillar: 'water', amount: 0.25 },
      { name: 'Morning light walk', duration: 15, pillar: 'movement' },
      { name: 'Quick stretch', duration: 5, pillar: 'movement' },
    ] },
  { id: 'evening_reset', label: 'Evening Reset', icon: '🌙', color: '#8a7a9e', pillars: ['sleep', 'mindfulness', 'connection'], chrono: [],
    why: 'Closes the day: tidy your head, note the good bits, and ease into sleep.',
    steps: [
      { name: 'Phone away', duration: 1 },
      { name: 'Tidy one small space', duration: 5 },
      { name: 'Three good things', duration: 5, pillar: 'connection', connection: { kind: 'self', type: 'journaling' } },
      { name: 'Slow breathing', duration: 4, pillar: 'mindfulness' },
    ] },
  { id: 'desk_break', label: 'Desk Break', icon: '💧', color: '#5b8fb5', pillars: ['movement', 'water', 'mindfulness'], chrono: [], style: ['rooted', 'flex'],
    why: 'A short reset between work blocks: move, drink, breathe.',
    steps: [
      { name: 'Stand and stretch', duration: 3, pillar: 'movement' },
      { name: 'Refill your water', duration: 2, pillar: 'water', amount: 0.25 },
      { name: 'Look out of a window and breathe', duration: 2, pillar: 'mindfulness' },
    ] },
  { id: 'lunch_reset', label: 'Lunch Reset', icon: '🥗', color: '#7a9a3a', pillars: ['nourish', 'movement'], chrono: [],
    why: 'Turns lunch into a real break: eat away from the screen, then a short walk.',
    steps: [
      { name: 'Screen-free lunch', duration: 20 },
      { name: 'Short walk', duration: 10, pillar: 'movement' },
    ] },
  { id: 'move_your_way', label: 'Move Your Way', icon: '🏃', color: '#c4a882', pillars: ['movement'], chrono: [], style: ['intuitive', 'flex'],
    why: 'No set workout: warm up, then do whatever your body fancies today.',
    steps: [
      { name: 'Warm up', duration: 5, pillar: 'movement' },
      { name: 'Your choice: walk, dance, yoga or a video', duration: 20, pillar: 'movement' },
      { name: 'Stretch it out', duration: 5, pillar: 'movement' },
    ] },
  { id: 'connect_hour', label: 'Connection Time', icon: '🤝', color: '#c0577a', pillars: ['connection'], chrono: [],
    why: 'A little protected time for the people who matter.',
    steps: [
      { name: 'Message or call someone', duration: 10, pillar: 'connection', connection: { kind: 'others', type: 'call' } },
      { name: 'Plan your next catch-up', duration: 5 },
    ] },
  { id: 'sunday_prep', label: 'Week Ahead Prep', icon: '📚', color: '#7a9e7e', pillars: ['nourish', 'mindfulness', 'sleep'], chrono: [], style: ['rooted'],
    why: 'Set the week up once so the weekdays take less willpower.',
    steps: [
      { name: 'Look at the week ahead', duration: 10 },
      { name: 'Plan a few meals and shop', duration: 15 },
      { name: 'Choose your bedtime for the week', duration: 2 },
    ] },
];

// Best suggestions first; ones they already added are left out
export function suggestRoutines({ pillars = [], chronotype = null, style = null } = {}) {
  const added = new Set(Object.values(getCustomRoutines()).map((r) => r.from).filter(Boolean));
  const s = String(style || '').toLowerCase();
  const score = (r) =>
    r.pillars.filter((p) => pillars.includes(p)).length * 2
    + (chronotype && r.chrono.includes(chronotype) ? 2 : 0)
    - (chronotype && r.chrono.length && !r.chrono.includes(chronotype) ? 3 : 0)
    + (s && r.style?.includes(s) ? 1 : 0);
  return ROUTINE_SUGGESTIONS.filter((r) => !added.has(r.id)).sort((a, b) => score(b) - score(a));
}

// A suggestion as a routine of their own
export function addSuggestedRoutine(sug) {
  const key = newRoutineKey();
  saveCustomRoutine(key, {
    label: sug.label, icon: sug.icon, color: sug.color, from: sug.id,
    steps: sug.steps.map((st, i) => ({ ...st, id: `${key}_${i}` })),
  });
  return key;
}
