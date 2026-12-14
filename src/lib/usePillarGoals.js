'use client';
// Shared state for pillar goals (goals with their own baby steps), used by
// the Goals tab and by "Today's steps" on Home so both tick the same way:
// ticking every step of a goal logs one day toward its weekly target, and
// reaching the target pays GOAL_REWARD_COINS once.

import { useEffect, useState } from 'react';
import { createGoal, getGoals, getGoalLogsForWeek, getWeekStart, logGoalInstance, updateGoal } from './goalsTasks';
import { GOAL_REWARD_COINS, goalSteps, getStepTicks, setStepTicks } from './pillarGoals';

const todayKey = () => new Date().toISOString().split('T')[0];

export function usePillarGoals(userId, { toast = () => {}, onReward } = {}) {
  const [goals, setGoals] = useState([]);
  const [logs, setLogs] = useState({});
  const [loading, setLoading] = useState(true);
  const [ticks, setTicks] = useState({});
  const [celebrate, setCelebrate] = useState(null);

  async function load() {
    if (!userId) { setLoading(false); return; }
    const [g, l] = await Promise.all([getGoals(userId), getGoalLogsForWeek(userId, getWeekStart())]);
    // Goals tied to a single habit card live on that card; these are pillar goals
    const mine = g.filter((x) => !x.linked_habit_key);
    setGoals(mine); setLogs(l);
    const t = {}; mine.forEach((x) => { t[x.id] = getStepTicks(x.id); }); setTicks(t);
    setLoading(false);
  }
  useEffect(() => { load(); }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const countOf = (g) => new Set(logs[g.id] || []).size;
  const loggedToday = (g) => (logs[g.id] || []).includes(todayKey());

  async function logToday(g) {
    if (loggedToday(g)) return;
    const ok = await logGoalInstance(g.id, userId);
    if (!ok) { toast('Couldn’t save that. Try again'); return; }
    const before = countOf(g);
    setLogs((prev) => ({ ...prev, [g.id]: [...(prev[g.id] || []), todayKey()] }));
    if (before + 1 === g.weekly_target) {
      setCelebrate(g.name);
      onReward?.(GOAL_REWARD_COINS);
      setTimeout(() => setCelebrate(null), 5000);
    } else toast(`✓ ${g.name}: ${before + 1} of ${g.weekly_target} this week`);
  }

  function tick(g, i) {
    if (loggedToday(g)) return;
    const steps = goalSteps(g);
    const cur = ticks[g.id] || [];
    const next = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i];
    setTicks((prev) => ({ ...prev, [g.id]: next }));
    setStepTicks(g.id, next);
    if (steps.length && next.length === steps.length) logToday(g);
  }

  // A step reads as done once ticked, or once the goal is logged for today
  const isStepDone = (g, i) => loggedToday(g) || (ticks[g.id] || []).includes(i);

  async function addGoal(input) {
    const g = await createGoal(userId, input);
    if (!g) { toast('Couldn’t add the goal. Try again'); return null; }
    setGoals((prev) => [...prev, { ...g, steps: g.steps ?? input.steps, description: g.description ?? input.description }]);
    toast(`🎯 ${g.name} added`);
    return g;
  }

  async function archive(g) {
    if (!window.confirm(`Archive “${g.name}”? Its progress is kept.`)) return false;
    if (await updateGoal(g.id, { status: 'archived' })) { setGoals((prev) => prev.filter((x) => x.id !== g.id)); return true; }
    return false;
  }

  return { goals, logs, loading, ticks, celebrate, countOf, loggedToday, logToday, tick, isStepDone, addGoal, archive, reload: load };
}
