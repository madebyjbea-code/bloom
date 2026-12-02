// src/lib/habitPillars.js
// Which of the six pillars each habit feeds. Habits carry an older
// `category` (sleep / movement / mindfulness / nutrition / wellness); this
// maps them onto the pillars, with per-habit overrides for the mixed ones.

export const PILLARS = {
  sleep:       { key: 'sleep',       label: 'Sleep',       icon: '😴', color: '#3e4f8a', bg: '#e3e7f4', bar: '#5b6ea8' },
  movement:    { key: 'movement',    label: 'Movement',    icon: '🏃', color: '#9a4f1c', bg: '#f7e6d9', bar: '#c4733a' },
  nourish:     { key: 'nourish',     label: 'Nourish',     icon: '🥗', color: '#4d6420', bg: '#e9f0dc', bar: '#7a9a3a' },
  water:       { key: 'water',       label: 'Hydration',   icon: '💧', color: '#1f6687', bg: '#dcecf3', bar: '#3f8fb5' },
  mindfulness: { key: 'mindfulness', label: 'Mindfulness', icon: '🧘', color: '#5f4480', bg: '#ece4f2', bar: '#8a6aa8' },
  connection:  { key: 'connection',  label: 'Connection',  icon: '🤝', color: '#9a3558', bg: '#f5e1e8', bar: '#c0577a' },
};
export const PILLAR_ORDER = ['sleep', 'movement', 'nourish', 'water', 'mindfulness', 'connection'];

const BY_KEY = {
  // Hydration
  water_on_wake: 'water', water_morning: 'water', water_first: 'water', electrolyte_wake: 'water',
  // Morning light sets the body clock → Sleep
  morning_light_10: 'sleep', morning_light_15: 'sleep', light_before_coffee: 'sleep',
  // Moving outdoors
  sunrise_walk: 'movement',
  // Stress resilience
  cold_exposure: 'mindfulness',
};

const BY_CATEGORY = {
  sleep: 'sleep', movement: 'movement', mindfulness: 'mindfulness',
  nutrition: 'nourish', nourish: 'nourish', water: 'water', hydration: 'water', connection: 'connection',
};

const BY_WORDS = [
  [/water|hydrat|electrolyte/i, 'water'],
  [/sunlight|morning light|sleep|bed|wind-down|screens before/i, 'sleep'],
  [/call|friend|family|date|connect/i, 'connection'],
];

// Returns a pillar key, or null for habits that don't feed one (e.g. a sustainable swap).
export function pillarForHabit(h) {
  if (!h) return null;
  if (h.pillar && PILLARS[h.pillar]) return h.pillar;
  if (BY_KEY[h.key]) return BY_KEY[h.key];
  if (BY_CATEGORY[h.category]) return BY_CATEGORY[h.category];
  for (const [re, p] of BY_WORDS) if (re.test(h.name || '')) return p;
  return null;
}

export function pillarInfo(h) {
  const k = pillarForHabit(h);
  return k ? PILLARS[k] : null;
}
