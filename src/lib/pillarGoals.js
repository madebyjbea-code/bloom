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

// Templates per pillar. `fit` hints at which style it suits (shown as a tag).
export const GOAL_TEMPLATES = {
  movement: [
    { name: 'Home strength training sessions', target: 3, fit: 'Flex',
      description: 'Short gitbodyweight sessions you can do in your living room, no equipment needed. Strength training twice a week or more supports energy, sleep and bone health.',
      steps: ['Push-up ladder, 15 min', 'Stretch after training, 5 min'] },
    { name: 'Get outside every day', target: 7, fit: 'Any',
      description: 'A daily walk or time in a park. Daylight helps your mood and sleep, especially in winter.',
      steps: ['Get outside, 15 min'] },
    { name: 'Move more on work days', target: 5, fit: 'Rooted',
      description: 'Walking meetings, stairs, a lunch walk. Made for desk-heavy weeks.',
      steps: ['Lunch walk, 10 min', 'Take the stairs'] },
    { name: 'Train for a 5K', target: 3, fit: 'Rooted',
      description: 'Walk-run sessions that build up over 8 weeks.',
      steps: ['Walk-run session, 25 min'] },
  ],
  sleep: [
    { name: 'Lights out by 22:30 on work nights', target: 5, fit: 'Rooted',
      description: 'A steady bedtime is one of the strongest levers for better sleep and steadier energy.',
      steps: ['Phone off at 21:30', 'Wind-down routine, 15 min'] },
    { name: 'Morning light within an hour of waking', target: 5, fit: 'Any',
      description: 'Light early in the day sets your body clock, so you feel sleepy at the right time at night.',
      steps: ['10 min outside or by a bright window'] },
    { name: 'A calmer wind-down', target: 4, fit: 'Intuitive',
      description: 'No strict bedtime: just a gentle routine that tells your body the day is done.',
      steps: ['Dim the lights', 'Read or stretch, 10 min'] },
  ],
  nourish: [
    { name: 'Protein-first breakfast', target: 5, fit: 'Any',
      description: 'Starting the day with protein keeps energy and cravings steadier until lunch.',
      steps: ['Protein at breakfast'] },
    { name: '30 different plants a week', target: 5, fit: 'Flex',
      description: 'Variety feeds a healthy gut. Herbs, nuts, seeds, beans and spices all count.',
      steps: ['Add one new plant today'] },
    { name: 'Cook at home more', target: 3, fit: 'Rooted',
      description: 'Simple home-cooked meals, made easy with a little planning.',
      steps: ['Cook one meal at home'] },
    { name: 'One meal without screens', target: 4, fit: 'Intuitive',
      description: 'Eating slowly and without distraction helps you notice when you are full.',
      steps: ['Eat one meal screen-free'] },
  ],
  water: [
    { name: 'Water before coffee', target: 5, fit: 'Rooted',
      description: 'A full glass first thing rehydrates you after the night.',
      steps: ['Full glass of water on waking'] },
    { name: 'Carry a bottle', target: 5, fit: 'Flex',
      description: 'Having water within reach is the easiest way to drink more without thinking about it.',
      steps: ['Fill your bottle in the morning'] },
  ],
  mindfulness: [
    { name: 'A daily breathing practice', target: 5, fit: 'Any',
      description: 'A few minutes of slow breathing calms the stress response.',
      steps: ['Box breathing, 5 min'] },
    { name: 'Evening gratitude', target: 4, fit: 'Intuitive',
      description: 'Writing down a few good things helps the brain notice them more.',
      steps: ['Write 3 good things'] },
    { name: 'Plan tomorrow tonight', target: 4, fit: 'Rooted',
      description: 'Five minutes of planning clears your head before bed.',
      steps: ['Tomorrow plan, 5 min'] },
  ],
  connection: [
    { name: 'Call family every week', target: 1, fit: 'Rooted',
      description: 'A regular call keeps the people who matter close, even when life is busy.',
      steps: ['Call family'] },
    { name: 'Reach out to a friend', target: 2, fit: 'Flex',
      description: 'A voice note, a message, a coffee. Small contact adds up.',
      steps: ['Message or meet a friend'] },
    { name: 'A date with yourself', target: 1, fit: 'Intuitive',
      description: 'Time alone doing something you enjoy counts as connection too.',
      steps: ['Self-date, 1 hour'] },
  ],
};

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
