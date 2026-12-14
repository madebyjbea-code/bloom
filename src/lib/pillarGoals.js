// src/lib/pillarGoals.js
// Goals live under a pillar (Dreamfora-style). The pillar's daily minimum
// stays the base; a goal is something extra to work towards each week, with
// its own small habits ("steps").
//
// Storage: goals table — `category` holds the pillar key, `steps` (jsonb) the
// goal's habits, `description` the template text. Weekly progress is
// goal_logs (one row per day the goal was worked on).

import { getMinimums } from './pillars';
import { pillarForHabit, PILLAR_ORDER } from './habitPillars';

export const GOAL_REWARD_COINS = 30;

// Templates per pillar. `fit` says which quiz style the goal suits best
// (Rooted / Flex / Intuitive / Any). `ideas` are general ways to build the
// goal; the member picks the ones that suit them, and those become the
// goal's baby steps. An idea's own `fit` puts it first for that style
// (e.g. scheduling a set time for Rooted). `avoid` lists chronotypes the
// goal clashes with, so it isn't suggested first to them.
export const GOAL_TEMPLATES = {
  movement: [
    { name: 'Strength training at home', target: 3, fit: 'Flex',
      description: 'Short sessions in your living room, no equipment needed. Strength training twice a week or more supports energy, sleep and bone health.',
      ideas: [
        { t: 'Schedule your sessions for the week', fit: 'Rooted' },
        { t: 'Lay out your workout clothes the night before' },
        { t: 'Choose a workout video to follow', fit: 'Flex' },
        { t: 'Start with just 10 minutes', fit: 'Intuitive' },
        { t: 'Pick a session that matches your energy today', fit: 'Intuitive' },
        { t: 'Stretch for a few minutes afterwards' },
      ] },
    { name: 'Get outside every day', target: 7, fit: 'Any',
      description: 'A daily walk or time in a park. Daylight helps your mood and sleep, especially in winter.',
      ideas: [
        { t: 'Block a walk in your day', fit: 'Rooted' },
        { t: 'Keep shoes and a coat by the door' },
        { t: 'Pair it with a call or a podcast', fit: 'Flex' },
        { t: 'Step outside whenever you feel stuck', fit: 'Intuitive' },
      ] },
    { name: 'Move more on work days', target: 5, fit: 'Rooted',
      description: 'Walking meetings, stairs, a lunch walk. Made for desk-heavy weeks.',
      ideas: [
        { t: 'Set a reminder to stand up each hour', fit: 'Rooted' },
        { t: 'Take one call on your feet' },
        { t: 'Take the long way round', fit: 'Intuitive' },
        { t: 'Plan a short walk into your lunch break', fit: 'Flex' },
      ] },
    { name: 'Build up to a 5K', target: 3, fit: 'Rooted', avoid: [],
      description: 'Walk-run sessions that build up gently over about 8 weeks.',
      ideas: [
        { t: 'Schedule your runs for the week', fit: 'Rooted' },
        { t: 'Choose a beginner plan or app to follow', fit: 'Flex' },
        { t: 'Lay out your running kit the night before' },
        { t: 'Run by feel, walk when you need to', fit: 'Intuitive' },
      ] },
  ],
  sleep: [
    { name: 'A steady bedtime on work nights', target: 5, fit: 'Rooted', avoid: ['wolf'],
      description: 'A regular bedtime is one of the strongest levers for better sleep and steadier energy.',
      ideas: [
        { t: 'Choose your bedtime and set a reminder', fit: 'Rooted' },
        { t: 'Put your phone to charge outside the bedroom' },
        { t: 'Start winding down an hour before', fit: 'Flex' },
        { t: 'Head to bed when you first feel sleepy', fit: 'Intuitive' },
      ] },
    { name: 'Morning light soon after waking', target: 5, fit: 'Any',
      description: 'Light early in the day sets your body clock, so you feel sleepy at the right time at night.',
      ideas: [
        { t: 'Open the curtains as soon as you wake' },
        { t: 'Have your first drink by a window or outside', fit: 'Flex' },
        { t: 'Make a short walk part of your morning', fit: 'Rooted' },
      ] },
    { name: 'A calmer wind-down', target: 4, fit: 'Intuitive',
      description: 'No strict bedtime: just a gentle routine that tells your body the day is done.',
      ideas: [
        { t: 'Dim the lights in the evening' },
        { t: 'Choose a book or a calm activity for tonight', fit: 'Intuitive' },
        { t: 'Set a screens-off time', fit: 'Rooted' },
        { t: 'Note down what is on your mind before bed', fit: 'Flex' },
      ] },
  ],
  nourish: [
    { name: 'A protein-first breakfast', target: 5, fit: 'Any',
      description: 'Starting the day with protein keeps energy and cravings steadier until lunch.',
      ideas: [
        { t: 'Pick two or three breakfasts you like', fit: 'Flex' },
        { t: 'Add protein to your shopping list' },
        { t: 'Prep breakfast the night before', fit: 'Rooted' },
        { t: 'Notice how you feel by mid-morning', fit: 'Intuitive' },
      ] },
    { name: 'More variety of plants', target: 5, fit: 'Flex',
      description: 'Variety feeds a healthy gut. Herbs, nuts, seeds, beans and spices all count.',
      ideas: [
        { t: 'Try one new plant food this week', fit: 'Intuitive' },
        { t: 'Keep a mixed bag of nuts and seeds to hand' },
        { t: 'Add a handful of herbs or beans to one meal', fit: 'Flex' },
        { t: 'Plan your plants into the weekly shop', fit: 'Rooted' },
      ] },
    { name: 'Cook at home more', target: 3, fit: 'Rooted',
      description: 'Simple home-cooked meals, made easy with a little planning.',
      ideas: [
        { t: 'Plan your meals for the week', fit: 'Rooted' },
        { t: 'Choose a recipe you want to try', fit: 'Flex' },
        { t: 'Cook once, eat twice' },
        { t: 'Cook whatever you fancy from what you have', fit: 'Intuitive' },
      ] },
    { name: 'One meal without screens', target: 4, fit: 'Intuitive',
      description: 'Eating slowly and without distraction helps you notice when you are full.',
      ideas: [
        { t: 'Choose which meal will be screen-free', fit: 'Rooted' },
        { t: 'Leave your phone in another room while you eat' },
        { t: 'Notice the first few bites', fit: 'Intuitive' },
      ] },
  ],
  water: [
    { name: 'Water before coffee', target: 5, fit: 'Rooted',
      description: 'A full glass first thing rehydrates you after the night.',
      ideas: [
        { t: 'Leave a glass out the night before', fit: 'Rooted' },
        { t: 'Keep water by your bed' },
        { t: 'Have a glass while the kettle boils', fit: 'Flex' },
      ] },
    { name: 'Drink steadily through the day', target: 5, fit: 'Flex',
      description: 'Having water within reach is the easiest way to drink more without thinking about it.',
      ideas: [
        { t: 'Carry a bottle you like' },
        { t: 'Set a few reminders through the day', fit: 'Rooted' },
        { t: 'Pair a glass with each meal', fit: 'Flex' },
        { t: 'Drink whenever you notice you are thirsty', fit: 'Intuitive' },
      ] },
  ],
  mindfulness: [
    { name: 'A daily breathing practice', target: 5, fit: 'Any',
      description: 'A few minutes of slow breathing calms the stress response.',
      ideas: [
        { t: 'Pick a time of day for it', fit: 'Rooted' },
        { t: 'Choose a guided breathing app or video', fit: 'Flex' },
        { t: 'Start with two minutes' },
        { t: 'Breathe slowly whenever you feel tense', fit: 'Intuitive' },
      ] },
    { name: 'Evening gratitude', target: 4, fit: 'Intuitive',
      description: 'Writing down a few good things helps the brain notice them more.',
      ideas: [
        { t: 'Keep a notebook by your bed' },
        { t: 'Set an evening reminder', fit: 'Rooted' },
        { t: 'Share a good thing with someone', fit: 'Flex' },
      ] },
    { name: 'Plan tomorrow tonight', target: 4, fit: 'Rooted',
      description: 'A few minutes of planning clears your head before bed.',
      ideas: [
        { t: 'Choose a planner or notes app', fit: 'Flex' },
        { t: 'Pick your top three for tomorrow' },
        { t: 'Do it at the same time each evening', fit: 'Rooted' },
      ] },
  ],
  connection: [
    { name: 'Stay close to family', target: 1, fit: 'Rooted',
      description: 'Regular contact keeps the people who matter close, even when life is busy.',
      ideas: [
        { t: 'Set a regular call time', fit: 'Rooted' },
        { t: 'Send a photo or voice note', fit: 'Flex' },
        { t: 'Reach out when someone comes to mind', fit: 'Intuitive' },
      ] },
    { name: 'Reach out to friends', target: 2, fit: 'Flex',
      description: 'A voice note, a message, a coffee. Small contact adds up.',
      ideas: [
        { t: 'Make a list of people you want to see more' },
        { t: 'Put a catch-up in the diary', fit: 'Rooted' },
        { t: 'Reply to one message you have been putting off', fit: 'Flex' },
        { t: 'Suggest something you would both enjoy', fit: 'Intuitive' },
      ] },
    { name: 'Time for yourself', target: 1, fit: 'Intuitive',
      description: 'Time alone doing something you enjoy counts as connection too.',
      ideas: [
        { t: 'Block an hour in your week', fit: 'Rooted' },
        { t: 'Make a list of things you enjoy doing alone' },
        { t: 'Follow whatever you feel like doing', fit: 'Intuitive' },
      ] },
  ],
};

// ── Fitting templates to the quiz profile ───────────────────────────────────
const STYLE_NAME = { rooted: 'Rooted', flex: 'Flex', intuitive: 'Intuitive' };
const styleName = (style) => STYLE_NAME[String(style || '').toLowerCase()] || null;

// The ideas a goal starts with: ones that fit the style first, then general
// ones, up to `n`. The member can change these before adding the goal.
export function defaultSteps(t, style, n = 2) {
  const s = styleName(style);
  const ideas = t?.ideas || [];
  const fits = ideas.filter((i) => s && i.fit === s);
  const general = ideas.filter((i) => !i.fit);
  return [...fits, ...general, ...ideas].map((i) => i.t).filter((x, k, a) => a.indexOf(x) === k).slice(0, n);
}

// Templates for a pillar, best fit first: matching style, then 'Any', and
// anything that clashes with the chronotype last.
export function rankTemplates(pillar, { style, chronotype } = {}) {
  const s = styleName(style);
  const score = (t) => (t.fit === s ? 2 : t.fit === 'Any' ? 1 : 0) - ((t.avoid || []).includes(chronotype) ? 3 : 0);
  return [...(GOAL_TEMPLATES[pillar] || [])].sort((a, b) => score(b) - score(a));
}

// Back-compat: older code reads template.steps
Object.values(GOAL_TEMPLATES).forEach((list) => list.forEach((t) => { t.steps = defaultSteps(t); }));

// Pillar of a saved goal (old goals may hold a habit category or nothing)
export function goalPillar(goal) {
  if (!goal) return 'movement';
  if (PILLAR_ORDER.includes(goal.category)) return goal.category;
  return pillarForHabit({ category: goal.category, name: goal.name }) || 'movement';
}

export function goalSteps(goal) {
  const s = goal?.steps;
  if (Array.isArray(s)) return s.map((x) => (typeof x === 'string' ? x : x?.name)).filter(Boolean);
  return [];
}

// ── Daily minimum: this week (Mon–Sun), one flag per day ────────────────────
const key = (d) => d.toISOString().split('T')[0];
export function thisWeekDays() {
  const d = new Date();
  const mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); return key(x); });
}

export function weekMinimumFlags(todayStats = {}) {
  const mins = getMinimums();
  let log = {}, foods = {}, conns = {};
  try { log = JSON.parse(localStorage.getItem('bloom-daily-stats-log') || '{}'); } catch {}
  try { foods = JSON.parse(localStorage.getItem('bloom-nourish-foods') || '{}'); } catch {}
  try { conns = JSON.parse(localStorage.getItem('bloom-connection-log') || '{}'); } catch {}
  const today = key(new Date());
  const out = {};
  for (const p of PILLAR_ORDER) out[p] = [];
  for (const day of thisWeekDays()) {
    const s = day === today ? { ...(log[day] || {}), ...todayStats } : (log[day] || {});
    const future = day > today;
    out.sleep.push(future ? null : Number(s.sleep || 0) >= mins.sleep);
    out.movement.push(future ? null : Number(s.movement || 0) >= mins.movement);
    out.mindfulness.push(future ? null : Number(s.mindfulness || 0) >= mins.mindfulness);
    out.water.push(future ? null : Number(s.water || 0) >= mins.water);
    out.nourish.push(future ? null : (foods[day] || []).length > 0);
    out.connection.push(future ? null : (conns[day] || []).length > 0 || Number(s.connection || 0) >= mins.connection);
  }
  return out;
}

// ── Today's ticks on a goal's steps (local; resets each day) ────────────────
const STEP_KEY = 'bloom-goal-steps';
export function getStepTicks(goalId) {
  try { return (JSON.parse(localStorage.getItem(STEP_KEY) || '{}')[key(new Date())] || {})[goalId] || []; }
  catch { return []; }
}
export function setStepTicks(goalId, ticks) {
  try {
    const all = JSON.parse(localStorage.getItem(STEP_KEY) || '{}');
    const today = key(new Date());
    const day = { ...(all[today] || {}), [goalId]: ticks };
    localStorage.setItem(STEP_KEY, JSON.stringify({ [today]: day })); // only today is kept
  } catch {}
}

// ── Upgrading goals saved from the old templates ────────────────────────────
// The first templates gave specific steps ("Push-up ladder, 15 min"). Goals
// saved from them, with their steps untouched, move to the new template's
// general ideas. Goals with edited or own steps are left alone.
const LEGACY = {
  'Home strength training sessions': ['Strength training at home', ['Push-up ladder, 15 min', 'Stretch after training, 5 min']],
  'Get outside every day': ['Get outside every day', ['Get outside, 15 min']],
  'Move more on work days': ['Move more on work days', ['Lunch walk, 10 min', 'Take the stairs']],
  'Train for a 5K': ['Build up to a 5K', ['Walk-run session, 25 min']],
  'Lights out by 22:30 on work nights': ['A steady bedtime on work nights', ['Phone off at 21:30', 'Wind-down routine, 15 min']],
  'Morning light within an hour of waking': ['Morning light soon after waking', ['10 min outside or by a bright window']],
  'A calmer wind-down': ['A calmer wind-down', ['Dim the lights', 'Read or stretch, 10 min']],
  'Protein-first breakfast': ['A protein-first breakfast', ['Protein at breakfast']],
  '30 different plants a week': ['More variety of plants', ['Add one new plant today']],
  'Cook at home more': ['Cook at home more', ['Cook one meal at home']],
  'One meal without screens': ['One meal without screens', ['Eat one meal screen-free']],
  'Water before coffee': ['Water before coffee', ['Full glass of water on waking']],
  'Carry a bottle': ['Drink steadily through the day', ['Fill your bottle in the morning']],
  'A daily breathing practice': ['A daily breathing practice', ['Box breathing, 5 min']],
  'Evening gratitude': ['Evening gratitude', ['Write 3 good things']],
  'Plan tomorrow tonight': ['Plan tomorrow tonight', ['Tomorrow plan, 5 min']],
  'Call family every week': ['Stay close to family', ['Call family']],
  'Reach out to a friend': ['Reach out to friends', ['Message or meet a friend']],
  'A date with yourself': ['Time for yourself', ['Self-date, 1 hour']],
};

// New steps for a goal still on old template steps, or null to leave it
export function upgradedSteps(goal, style) {
  const hit = LEGACY[goal?.name];
  const steps = goalSteps(goal);
  if (!hit || !steps.length || !steps.every((s) => hit[1].includes(s))) return null;
  const t = Object.values(GOAL_TEMPLATES).flat().find((x) => x.name === hit[0]);
  return t ? defaultSteps(t, style) : null;
}

// ── Steps done several times a day ("3x 5-min movement snacks") ─────────────
// Each one is logged on its own; the step counts as done after the last.
export function repeatCount(name) {
  const m = String(name || '').match(/^\s*(\d+)\s*[x×]\s/i);
  const n = m ? parseInt(m[1], 10) : 1;
  return n > 1 && n <= 12 ? n : 1;
}
const REP_KEY = 'bloom-step-repeats'; // { date: { stepId: n } }, today only
export function getRepeatDone(id) {
  try { return (JSON.parse(localStorage.getItem(REP_KEY) || '{}')[key(new Date())] || {})[id] || 0; } catch { return 0; }
}
export function setRepeatDone(id, n) {
  try {
    const all = JSON.parse(localStorage.getItem(REP_KEY) || '{}');
    const today = key(new Date());
    const day = { ...(all[today] || {}) };
    if (n > 0) day[id] = n; else delete day[id];
    localStorage.setItem(REP_KEY, JSON.stringify({ [today]: day }));
  } catch {}
}
