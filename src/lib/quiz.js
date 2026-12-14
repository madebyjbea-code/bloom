// src/lib/quiz.js
// The WELL quiz (v2, Nov 2026): questions, scoring and what the result
// changes in the plan. Source of truth for wording: the "WELL quiz —
// question draft v1" doc. Used by the in-app onboarding, "Retake the quiz"
// and the public /quiz page.

import { GOAL_TEMPLATES, defaultSteps } from './pillarGoals';
import { PILLARS, PILLAR_ORDER, pillarForHabit } from './habitPillars';

export const QUIZ_VERSION = 2;

// ── Questions ────────────────────────────────────────────────────────────────
// type: single | multi | ratings | text-other
// `part` groups screens; `showIf(answers)` hides a question.
export const PARTS = {
  1: { title: 'How you like to work', intro: 'First, a few questions about how you like to look after yourself. There are no wrong answers.' },
  2: { title: 'Your six pillars', intro: null },
  3: { title: 'Your life right now', intro: 'Now, what your days actually look like. Your plan should fit your life, not the other way round.' },
  4: { title: 'Optional, with your consent', intro: null },
};

export const RATING_LABELS = ['Struggling', 'Could be better', 'Mostly fine', 'Going well'];

export const QUESTIONS = [
  { id: 'q1', part: 1, type: 'single', text: 'When a new routine sticks for you, what does it usually look like?', options: [
    { v: 'rooted', t: 'The same thing at the same time each day' },
    { v: 'flex', t: 'An adaptable plan I fit in wherever it works' },
    { v: 'intuitive', t: 'Whatever feels right on the day' },
  ] },
  { id: 'q2', part: 1, type: 'single', text: 'How do you feel about reminders and set times?', options: [
    { v: 'rooted', t: 'I like them, they keep me on track' },
    { v: 'flex', t: 'Fine as a nudge, not a rule' },
    { v: 'intuitive', t: 'They make me feel pressured' },
  ] },
  { id: 'q3', part: 1, type: 'single', text: 'What usually makes a habit fall away for you?', options: [
    { v: 'rooted', t: 'It has no set time, so the day squeezes it out' },
    { v: 'flex', t: 'Doing the same thing every day gets boring' },
    { v: 'intuitive', t: 'It starts to feel like a chore' },
    { v: 'toomuch', t: 'I take on too much at once' },
  ] },
  { id: 'wake', part: 1, type: 'single', text: 'On a free day with no alarm, when do you wake up?', options: [
    { v: 'early', t: 'Before 7:00' },
    { v: 'mid', t: 'Between 7:00 and 8:30' },
    { v: 'late', t: 'After 8:30' },
    { v: 'varies', t: 'It varies a lot' },
  ] },
  { id: 'energy', part: 1, type: 'single', text: 'When do you have the most energy?', options: [
    { v: 'morning', t: 'Early morning' },
    { v: 'midday', t: 'Late morning to early afternoon' },
    { v: 'evening', t: 'Late afternoon and evening' },
    { v: 'varies', t: 'It comes and goes' },
  ] },
  { id: 'pillars', part: 2, type: 'ratings', text: 'How is each of these going for you right now?', rows: [
    { v: 'sleep', t: 'Sleep' },
    { v: 'movement', t: 'Movement' },
    { v: 'nourish', t: 'Nourish', hint: 'how you eat' },
    { v: 'water', t: 'Hydration' },
    { v: 'mindfulness', t: 'Mindfulness', hint: 'time to slow down' },
    { v: 'connection', t: 'Connection', hint: 'with others or with yourself' },
  ] },
  { id: 'level', part: 2, type: 'single', text: 'How much of this is already part of your life?', options: [
    { v: 'foundation', t: "I'm just starting out" },
    { v: 'building', t: 'I have some habits, on and off' },
    { v: 'optimization', t: "I'm fairly consistent" },
    { v: 'advanced', t: "It's a big part of my life" },
  ] },
  { id: 'week', part: 3, type: 'single', text: 'What fills most of your week?', other: true, options: [
    { v: 'work', t: 'Work' },
    { v: 'study', t: 'Study' },
    { v: 'both', t: 'Both work and study' },
    { v: 'neither', t: 'Neither right now' },
    { v: 'other', t: 'Something else' },
  ] },
  { id: 'say', part: 3, type: 'single',
    text: (a) => (['work', 'study', 'both'].includes(a.week) ? 'How much say do you have over when you work or study?' : 'How much say do you have over your day?'),
    options: [
      { v: 'flexible', t: 'Fully flexible' },
      { v: 'some', t: 'Some flexibility' },
      { v: 'fixed', t: 'Fixed hours' },
      { v: 'shifts', t: 'Shifts or a rota' },
    ] },
  { id: 'place', part: 3, type: 'single', text: 'Where do you spend most of your working day?',
    showIf: (a) => ['work', 'study', 'both'].includes(a.week),
    options: [
      { v: 'home', t: 'At home' },
      { v: 'office', t: 'At an office or campus' },
      { v: 'mix', t: 'A mix of both' },
      { v: 'feet', t: 'On my feet or on the move' },
    ] },
  { id: 'dependants', part: 3, type: 'multi', text: 'Who else depends on your time?', exclusive: ['me'], options: [
    { v: 'me', t: 'Just me' },
    { v: 'children', t: 'Children' },
    { v: 'care', t: 'Someone I care for' },
    { v: 'pets', t: 'Pets' },
  ] },
  { id: 'time', part: 3, type: 'single', text: 'On a typical day, how much time could you realistically give yourself?', options: [
    { v: 'u15', t: 'Less than 15 minutes' },
    { v: '15_30', t: '15–30 minutes' },
    { v: '30_60', t: '30–60 minutes' },
    { v: 'o60', t: 'More than an hour' },
  ] },
  { id: 'unpredictable', part: 3, type: 'multi', text: 'When is your day hardest to predict?', exclusive: ['predictable', 'all'], options: [
    { v: 'mornings', t: 'Mornings' },
    { v: 'evenings', t: 'Evenings' },
    { v: 'weekends', t: 'Weekends' },
    { v: 'all', t: 'All of it' },
    { v: 'predictable', t: "It's fairly predictable" },
  ] },
];

// Part 4 — only in the app (never on the public page), behind consent.
export const CONSENT_TEXT = 'One optional question to fit your plan even better. Your answer can include health information. WELL only uses it to shape your plan. It is never shared or sold, and you can change or delete it anytime in Settings.';
export const BARRIERS = {
  id: 'barriers', part: 4, type: 'multi', optional: true,
  text: 'Is anything making some of this harder for you right now?',
  exclusive: ['none', 'prefer_not'],
  options: [
    { v: 'movement_hard', t: 'Moving is hard on my body (pain, injury, mobility)' },
    { v: 'pregnant', t: "I'm pregnant or recently had a baby" },
    { v: 'mental_health', t: 'My mental health needs some extra care right now' },
    { v: 'difficult_time', t: "I'm going through a really difficult time" },
    { v: 'diet', t: 'I follow a specific diet (vegetarian, halal, allergies…)' },
    { v: 'food_sensitive', t: 'Food is a sensitive topic for me' },
    { v: 'few_people', t: "I don't have many people around me right now" },
    { v: 'cycle', t: 'My cycle affects how I feel' },
    { v: 'other', t: 'Other' },
    { v: 'none', t: 'None of these' },
    { v: 'prefer_not', t: 'Prefer not to say' },
  ],
};

export function visibleQuestions(answers) {
  return QUESTIONS.filter((q) => !q.showIf || q.showIf(answers));
}
export const questionText = (q, answers) => (typeof q.text === 'function' ? q.text(answers) : q.text);

// ── Result text ──────────────────────────────────────────────────────────────
export const STYLE_INFO = {
  rooted:    { name: 'Rooted',    line: 'You thrive on rhythm: the same thing at the same time is what sticks.',
               plan: 'Your habits get set times and gentle reminders, so they become part of the day.' },
  flex:      { name: 'Flex',      line: 'You like a plan with room to move.',
               plan: 'Your habits sit in morning, afternoon and evening windows instead of fixed times, so a busy day still counts.' },
  intuitive: { name: 'Intuitive', line: 'You go by how you feel, and your plan follows your lead.',
               plan: 'No set times and no pressure: a short list you can pick from each day, with reminders kept light.' },
};
export const RHYTHM_INFO = {
  settled:  { word: 'settled',  line: 'Your weeks have a dependable shape right now, so your plan can lean on it.' },
  changing: { word: 'changing', line: 'Some of your week moves around, so your plan keeps the habits that matter in the reliable parts.' },
  full:     { word: 'full',     line: 'Your days are full and hard to predict, so your plan stays small and flexible on purpose.' },
};
export const CLOCK_INFO = {
  lion:    { name: 'Early riser',     animal: 'Lion',    plan: 'Your plan puts movement and focus in the morning.' },
  bear:    { name: 'Steady daytimer', animal: 'Bear',    plan: 'Your plan follows the sun: active mornings, a calm wind-down.' },
  wolf:    { name: 'Evening person',  animal: 'Wolf',    plan: 'Your plan starts gently and saves movement for later in the day.' },
  dolphin: { name: 'Light sleeper',   animal: 'Dolphin', plan: 'Your plan protects your wind-down and keeps mornings flexible.' },
};

// ── Scoring ──────────────────────────────────────────────────────────────────
export function scoreStyle(a) {
  const n = { rooted: 0, flex: 0, intuitive: 0 };
  ['q1', 'q2', 'q3'].forEach((k) => { if (n[a[k]] !== undefined) n[a[k]] += 1; });
  const max = Math.max(n.rooted, n.flex, n.intuitive);
  const top = Object.keys(n).filter((k) => n[k] === max);
  return top.length === 1 ? top[0] : 'flex'; // a tie goes to Flex, the middle option
}

export function scoreClock(a) {
  if (a.wake === 'varies' || a.energy === 'varies') return 'dolphin';
  if (a.wake === 'early' && a.energy === 'morning') return 'lion';
  if (a.wake === 'late' && a.energy === 'evening') return 'wolf';
  if (a.wake === 'early' || a.energy === 'morning') return a.energy === 'evening' ? 'bear' : 'lion';
  if (a.wake === 'late' || a.energy === 'evening') return 'wolf';
  return 'bear';
}

export function scoreRhythm(a) {
  const unp = (a.unpredictable || []).filter((x) => x !== 'predictable');
  const dependants = (a.dependants || []).some((x) => x !== 'me');
  if (a.say === 'shifts' || unp.includes('all') || unp.length >= 2) return 'full';
  if (unp.length === 1 || dependants) return 'changing';
  return 'settled';
}

// Lowest-rated 2–3 pillars (a 3rd only when it's also struggling or
// "could be better"). When pillars tie at the cut-off, `tied` lists them so
// the result screen can ask which to start with; `focus` is the default pick.
export function scoreFocus(a) {
  const r = a.pillars || {};
  const rated = PILLAR_ORDER.map((p) => ({ p, v: typeof r[p] === 'number' ? r[p] : 2 }))
    .sort((x, y) => x.v - y.v || PILLAR_ORDER.indexOf(x.p) - PILLAR_ORDER.indexOf(y.p));
  const count = rated[2] && rated[2].v <= 1 ? 3 : 2;
  const cut = rated[count - 1].v;
  const sure = rated.filter((x) => x.v < cut).map((x) => x.p);
  const atCut = rated.filter((x) => x.v === cut).map((x) => x.p);
  const slots = count - sure.length;
  return { focus: [...sure, ...atCut.slice(0, slots)], tied: atCut.length > slots ? atCut : [], slots, sure };
}

// Program key — reuses the existing 8 programs underneath (habits, timings),
// so nothing about tailoring is lost.
export function pickProgram({ style, clock, rhythm, level, focus, a }) {
  const f = focus || [];
  if (clock === 'wolf') return 'nightowl';
  if (clock === 'dolphin' || rhythm === 'full') return 'scattered';
  if (style === 'intuitive' && f.includes('sleep') && f.includes('mindfulness')) return 'burnout';
  if (f[0] === 'nourish' || (f.includes('nourish') && f.includes('water'))) return 'nurturer';
  if (level === 'foundation' && (a.time === 'u15' || a.time === '15_30')) return 'rebuilder';
  if (clock === 'lion' && (style === 'rooted' || level === 'optimization' || level === 'advanced')) return 'optimizer';
  if (a.wake === 'late') return 'slowstarter';
  return 'steadybuilder';
}

export const HABITS_FOR_TIME = { u15: 3, '15_30': 4, '30_60': 5, o60: 99 };

export function computeResult(a, extras = {}) {
  const style = scoreStyle(a);
  const clock = scoreClock(a);
  const rhythm = scoreRhythm(a);
  const level = a.level || 'building';
  const { focus, tied, slots, sure } = scoreFocus(a);
  const chosen = extras.focusChoice && tied.length ? [...sure, ...extras.focusChoice.filter((p) => tied.includes(p)).slice(0, slots)] : focus;
  const program = pickProgram({ style, clock, rhythm, level, focus: chosen, a });
  let habitCount = HABITS_FOR_TIME[a.time] || 4;
  if (a.q3 === 'toomuch') habitCount = Math.max(2, habitCount - 1);
  if (a.week === 'both') habitCount = Math.max(2, Math.min(habitCount, 4));
  const barriers = extras.consent ? (extras.barriers || []).filter((b) => b !== 'none' && b !== 'prefer_not') : [];
  if (barriers.includes('difficult_time') || barriers.includes('mental_health')) habitCount = Math.max(2, Math.min(habitCount, 3));
  return {
    version: QUIZ_VERSION,
    style, rhythm, clock, level,
    focus: chosen, tied, slots,
    ratings: a.pillars || {},
    program, habitCount,
    smaller: a.q3 === 'toomuch' || barriers.includes('difficult_time') || barriers.includes('mental_health'),
    life: {
      week: a.week || null, weekOther: a.weekOther || null, say: a.say || null, place: a.place || null,
      dependants: a.dependants || [], time: a.time || null, unpredictable: a.unpredictable || [],
    },
    barriers,
  };
}

export const resultTitle = (r) => `${STYLE_INFO[r.style].name}, in a ${RHYTHM_INFO[r.rhythm].word} season`;

// ── Starter goals: one per focus pillar, fitted to the style ────────────────
export function starterGoals(r) {
  const fitName = STYLE_INFO[r.style].name;
  return (r.focus || []).map((p) => {
    const list = GOAL_TEMPLATES[p] || [];
    const t = list.find((x) => x.fit === fitName) || list.find((x) => x.fit === 'Any') || list[0];
    if (!t) return null;
    // Smaller start when time is short or they tend to take on too much
    const target = r.smaller || r.life.time === 'u15' ? Math.max(1, Math.min(t.target, 3)) : t.target;
    return { pillar: p, name: t.name, description: t.description, steps: defaultSteps(t, r.style), target };
  }).filter(Boolean);
}

// ── Program habits trimmed to the time they have ─────────────────────────────
export function fitHabits(habits, r) {
  if (!Array.isArray(habits)) return [];
  let list = [...habits];
  // Movement barriers: drop cold exposure and intense sessions from the start
  if (r.barriers.includes('movement_hard') || r.barriers.includes('pregnant')) {
    list = list.filter((h) => !/cold|hiit|run\b|sprint/i.test(`${h.key} ${h.name}`));
  }
  if (r.barriers.includes('mental_health') || r.barriers.includes('difficult_time')) {
    list = list.filter((h) => !/cold/i.test(`${h.key} ${h.name}`));
  }
  // Keep at least one habit for each focus pillar, then fill up to the count
  const n = Math.min(r.habitCount, list.length);
  const keep = [];
  r.focus.forEach((p) => { const h = list.find((x) => pillarForHabit(x) === p && !keep.includes(x)); if (h) keep.push(h); });
  list.forEach((h) => { if (keep.length < n && !keep.includes(h)) keep.push(h); });
  return keep.slice(0, Math.max(n, 1));
}

// ── Today's members: old archetype → new result (until they retake) ─────────
export const ARCHETYPE_TRANSLATION = {
  burnout:       { style: 'intuitive', rhythm: 'changing', focus: ['sleep', 'mindfulness'] },
  rebuilder:     { style: 'intuitive', rhythm: 'settled',  focus: ['sleep', 'movement'] },
  nightowl:      { style: 'flex',      rhythm: 'changing', focus: ['sleep', 'movement'], clock: 'wolf' },
  optimizer:     { style: 'rooted',    rhythm: 'settled',  focus: ['movement', 'nourish'], clock: 'lion' },
  scattered:     { style: 'flex',      rhythm: 'full',     focus: ['mindfulness', 'sleep'], clock: 'dolphin' },
  nurturer:      { style: 'flex',      rhythm: 'settled',  focus: ['nourish', 'water'] },
  slowstarter:   { style: 'intuitive', rhythm: 'settled',  focus: ['movement', 'mindfulness'] },
  steadybuilder: { style: 'rooted',    rhythm: 'settled',  focus: ['movement', 'nourish'], clock: 'bear' },
};

// Display label for any member: new result if they have one, else translated
export function memberResultLabel(user) {
  if (user?.quiz_style && user?.quiz_rhythm && STYLE_INFO[user.quiz_style] && RHYTHM_INFO[user.quiz_rhythm]) {
    return resultTitle({ style: user.quiz_style, rhythm: user.quiz_rhythm });
  }
  const t = ARCHETYPE_TRANSLATION[user?.archetype_key];
  return t ? resultTitle(t) : null;
}

export const PILLAR_LABEL = (p) => PILLARS[p]?.label || p;

// Gentle support line for the two hardest Q14 answers
export const SUPPORT_NOTE = 'WELL can support you, but it isn’t a replacement for care. If things feel like too much, please reach out to your GP or someone you trust. In the Netherlands you can talk to 113 anytime (call 113 or 0800-0113).';
