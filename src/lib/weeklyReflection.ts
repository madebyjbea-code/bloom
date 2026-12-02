// ============================================================================
// lib/weeklyReflection.ts
//
// Aggregates data from all 5 pillars for the weekly reflection modal:
//   1. Habits (mindfulness + movement category completion %)
//   2. Sleep  (consistency, quality, avg times — from sleep_logs)
//   3. Nutrition (top / sparse nutrients — from localStorage Nourish data)
//   4. Bad habits (violations + health cost for the week)
//   5. Overall (compiled summary object the modal renders)
// ============================================================================

import { supabase } from './supabase';

export type SleepEntry = {
  id: string;
  bedtime: string;       // ISO timestamp
  wake_time: string;     // ISO timestamp
  quality_score: number; // 1–10
  logged_at: string;
};

export type WeeklySleepSummary = {
  entries: SleepEntry[];
  avgQuality: number | null;
  avgBedtimeLabel: string | null;  // "11:14 pm"
  avgWakeLabel: string | null;     // "6:58 am"
  consistencyMin: number | null;   // avg deviation from mean bedtime (mins) — lower = more consistent
  trend: 'improving' | 'stable' | 'declining' | null;
  daysLogged: number;
};

export type WeeklyHabitSummary = {
  totalScheduled: number;
  totalCompleted: number;
  pct: number;
  mindfulnessPct: number;
  movementPct: number;
  sleepHabitPct: number;
  nutritionHabitPct: number;
};

export type NutrientRow = { key: string; label: string; avgPct: number };

export type WeeklyNutritionSummary = {
  topNutrients: NutrientRow[];    // highest avg % DV across the week
  sparseNutrients: NutrientRow[]; // lowest avg % DV — "opportunities"
  daysLogged: number;
  anyData: boolean;
};

export type WeeklyBadHabitSummary = {
  violations: { name: string; emoji: string; count: number; healthLost: number }[];
  totalViolations: number;
  totalHealthLost: number;
};

export type WeeklyReflectionData = {
  weekStart: string;
  sleep: WeeklySleepSummary;
  habits: WeeklyHabitSummary;
  nutrition: WeeklyNutritionSummary;
  badHabits: WeeklyBadHabitSummary;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

// Monday of the week containing d, as a LOCAL YYYY-MM-DD.
// (The old version used toISOString() on local midnight, which in NL/CET is
// 23:00 UTC the day before — so "Monday" came back as Sunday's date.)
export function getWeekStartStr(d: Date = new Date()): string {
  const date = new Date(d);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday
  date.setDate(date.getDate() + diff);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// The 7 day-keys of a week, in the same format the app uses for its daily
// localStorage logs. Anchored at local noon so the date never slips.
export function weekDayKeys(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${weekStart}T12:00:00`);
    d.setDate(d.getDate() + i);
    return d.toISOString().split('T')[0];
  });
}

function minutesSinceMidnight(isoStr: string): number {
  const d = new Date(isoStr);
  return d.getHours() * 60 + d.getMinutes();
}

function minutesToLabel(mins: number): string {
  // Normalise to 0–1440 range
  const m = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const min = m % 60;
  const period = h >= 12 ? 'pm' : 'am';
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${h12}:${String(min).padStart(2, '0')} ${period}`;
}

/** Circular mean for bedtimes (handles midnight crossover correctly) */
function circularMeanMinutes(values: number[]): number {
  if (!values.length) return 0;
  const radians = values.map((v) => (v / 1440) * 2 * Math.PI);
  const sinMean = radians.reduce((s, r) => s + Math.sin(r), 0) / values.length;
  const cosMean = radians.reduce((s, r) => s + Math.cos(r), 0) / values.length;
  let angle = Math.atan2(sinMean, cosMean);
  if (angle < 0) angle += 2 * Math.PI;
  return Math.round((angle / (2 * Math.PI)) * 1440);
}

function circularDeviation(values: number[], mean: number): number {
  if (values.length < 2) return 0;
  const devs = values.map((v) => {
    let diff = Math.abs(v - mean);
    if (diff > 720) diff = 1440 - diff; // wrap
    return diff;
  });
  return Math.round(devs.reduce((s, d) => s + d, 0) / devs.length);
}

// ── 1. Sleep ─────────────────────────────────────────────────────────────────

export async function getWeeklySleepSummary(
  userId: string,
  weekStart: string
): Promise<WeeklySleepSummary> {
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  try {
    const { data } = await supabase
      .from('sleep_logs')
      .select('id, bedtime, wake_time, quality_score, logged_at')
      .eq('user_id', userId)
      .gte('logged_at', weekStart)
      .lt('logged_at', weekEnd.toISOString().split('T')[0])
      .order('bedtime', { ascending: true });

    const entries = (data as SleepEntry[]) || [];

    if (!entries.length) {
      return { entries: [], avgQuality: null, avgBedtimeLabel: null, avgWakeLabel: null, consistencyMin: null, trend: null, daysLogged: 0 };
    }

    const avgQuality = Math.round(
      (entries.reduce((s, e) => s + (e.quality_score || 0), 0) / entries.length) * 10
    ) / 10;

    const bedMins  = entries.map((e) => minutesSinceMidnight(e.bedtime));
    const wakeMins = entries.map((e) => minutesSinceMidnight(e.wake_time));
    const meanBed  = circularMeanMinutes(bedMins);
    const meanWake = circularMeanMinutes(wakeMins);
    const consistencyMin = circularDeviation(bedMins, meanBed);

    // Trend: compare quality of first half vs second half of the week
    let trend: WeeklySleepSummary['trend'] = 'stable';
    if (entries.length >= 4) {
      const half = Math.floor(entries.length / 2);
      const firstHalf  = entries.slice(0, half).reduce((s, e) => s + e.quality_score, 0) / half;
      const secondHalf = entries.slice(half).reduce((s, e) => s + e.quality_score, 0) / (entries.length - half);
      if (secondHalf - firstHalf >= 1) trend = 'improving';
      else if (firstHalf - secondHalf >= 1) trend = 'declining';
    }

    return {
      entries,
      avgQuality,
      avgBedtimeLabel: minutesToLabel(meanBed),
      avgWakeLabel: minutesToLabel(meanWake),
      consistencyMin,
      trend,
      daysLogged: entries.length,
    };
  } catch {
    return { entries: [], avgQuality: null, avgBedtimeLabel: null, avgWakeLabel: null, consistencyMin: null, trend: null, daysLogged: 0 };
  }
}

// ── 2. Habits ────────────────────────────────────────────────────────────────

export type HabitLogEntry = {
  habit_key: string;
  category: string;
  completed: boolean;
};

export function getWeeklyHabitSummary(
  weekLogs: HabitLogEntry[]
): WeeklyHabitSummary {
  const total = weekLogs.length;
  const completed = weekLogs.filter((l) => l.completed).length;

  function catPct(cat: string): number {
    const catLogs = weekLogs.filter((l) => l.category === cat);
    if (!catLogs.length) return 0;
    return Math.round((catLogs.filter((l) => l.completed).length / catLogs.length) * 100);
  }

  return {
    totalScheduled: total,
    totalCompleted: completed,
    pct: total ? Math.round((completed / total) * 100) : 0,
    mindfulnessPct: catPct('mindfulness'),
    movementPct: catPct('movement'),
    sleepHabitPct: catPct('sleep'),
    nutritionHabitPct: catPct('nutrition'),
  };
}

// ── 3. Nutrition ─────────────────────────────────────────────────────────────
// Reads the week's Nourish food log — `bloom-nourish-foods`, keyed by date,
// each day an array of food entries with USDA nutrients (what TabNourish writes).
// Each nutrient is totalled per day (that's what %DV means), then averaged
// over the days that have food logged.

export function getWeeklyNutritionSummary(weekStart: string): WeeklyNutritionSummary {
  const empty = { topNutrients: [], sparseNutrients: [], daysLogged: 0, anyData: false };
  try {
    const foodsByDate: Record<string, { nutrients?: { key: string; label: string; percent_dv: number }[] }[]> =
      JSON.parse(localStorage.getItem('bloom-nourish-foods') || '{}');
    const days = weekDayKeys(weekStart);
    const loggedDays = days.filter((d) => (foodsByDate[d] || []).length > 0);
    if (!loggedDays.length) return empty;

    const totals: Record<string, { label: string; sum: number }> = {};
    let daysWithNutrients = 0;
    for (const day of loggedDays) {
      const dayTotals: Record<string, { label: string; pct: number }> = {};
      for (const entry of foodsByDate[day] || []) {
        for (const n of entry.nutrients || []) {
          if (typeof n.percent_dv !== 'number') continue;
          if (!dayTotals[n.key]) dayTotals[n.key] = { label: n.label, pct: 0 };
          dayTotals[n.key].pct += n.percent_dv;
        }
      }
      if (Object.keys(dayTotals).length) daysWithNutrients++;
      for (const [key, v] of Object.entries(dayTotals)) {
        if (!totals[key]) totals[key] = { label: v.label, sum: 0 };
        totals[key].sum += Math.min(150, v.pct); // one huge day can't carry the week
      }
    }
    if (!daysWithNutrients) return { ...empty, daysLogged: loggedDays.length, anyData: true };

    // Macros/limits (sugar, sat fat, sodium…) aren't "coverage" — keep to vitamins & minerals
    const SKIP = new Set(['calories', 'energy', 'protein', 'fat', 'sat_fat', 'carbs', 'fiber', 'sugar', 'sodium', 'omega3', 'cholesterol']);
    const rows: NutrientRow[] = Object.entries(totals)
      .filter(([key]) => !SKIP.has(key))
      .map(([key, { label, sum }]) => ({ key, label, avgPct: Math.round(sum / daysWithNutrients) }));
    rows.sort((a, b) => b.avgPct - a.avgPct);

    return {
      topNutrients: rows.filter((r) => r.avgPct >= 60).slice(0, 3),
      sparseNutrients: rows.filter((r) => r.avgPct < 40).slice(-3).reverse(),
      daysLogged: loggedDays.length,
      anyData: true,
    };
  } catch {
    return empty;
  }
}

// ── 4. Bad habits ─────────────────────────────────────────────────────────────
// Reads the week's slips from the bad_habit_logs table (what TabBadHabits writes).

export async function getWeeklyBadHabitSummary(
  userId: string | null,
  badHabits: { key: string; name: string; emoji: string; healthPenalty: number }[],
  weekStart: string
): Promise<WeeklyBadHabitSummary> {
  const empty = { violations: [], totalViolations: 0, totalHealthLost: 0 };
  if (!userId || !badHabits.length) return empty;
  try {
    const days = weekDayKeys(weekStart);
    const { data } = await supabase
      .from('bad_habit_logs')
      .select('bad_habit_key, date, failed')
      .eq('user_id', userId)
      .gte('date', days[0])
      .lte('date', days[6]);
    const rows = (data as { bad_habit_key: string; date: string; failed: boolean }[]) || [];

    const violations = badHabits.map((h) => {
      const count = rows.filter((r) => r.bad_habit_key === h.key && r.failed).length;
      return { name: h.name, emoji: h.emoji, count, healthLost: count * (h.healthPenalty || 0) };
    }).filter((v) => v.count > 0);

    return {
      violations,
      totalViolations: violations.reduce((s, v) => s + v.count, 0),
      totalHealthLost: violations.reduce((s, v) => s + v.healthLost, 0),
    };
  } catch {
    return empty;
  }
}

// ── 5. Save reflection to Supabase ───────────────────────────────────────────

export async function saveWeeklyReflection(
  userId: string,
  weekStart: string,
  data: WeeklyReflectionData,
  reflection: {
    whatWorked: string;
    whatChallenging: string;
    intention: string;
    energyRating: number;
  }
): Promise<boolean> {
  try {
    const { error } = await supabase.from('weekly_reflections').upsert({
      user_id: userId,
      week_start: weekStart,

      habit_pct: data.habits.pct,
      mindfulness_pct: data.habits.mindfulnessPct,
      movement_pct: data.habits.movementPct,

      avg_quality: data.sleep.avgQuality,
      sleep_consistency_min: data.sleep.consistencyMin,
      avg_bedtime: data.sleep.avgBedtimeLabel,
      avg_wake: data.sleep.avgWakeLabel,

      top_nutrients: data.nutrition.topNutrients.map((n) => n.key),
      sparse_nutrients: data.nutrition.sparseNutrients.map((n) => n.key),
      nourish_days: data.nutrition.daysLogged,

      bad_habit_violations: data.badHabits.totalViolations,
      bad_habit_health_lost: data.badHabits.totalHealthLost,

      reflection_what_worked: reflection.whatWorked,
      reflection_what_challenging: reflection.whatChallenging,
      reflection_intention: reflection.intention,
      energy_rating: reflection.energyRating,
    }, { onConflict: 'user_id,week_start' });

    return !error;
  } catch {
    return false;
  }
}

// ── Reflection schedule helpers ──────────────────────────────────────────────

// The most recent time the reflection slot came round (≤ now).
function lastOccurrence(reflectionDay: number, reflectionTime: string, now = new Date()): Date {
  const [hour, minute] = reflectionTime.split(':').map(Number);
  const d = new Date(now);
  d.setHours(hour, minute, 0, 0);
  const back = (now.getDay() - reflectionDay + 7) % 7;
  d.setDate(d.getDate() - back);
  if (d > now) d.setDate(d.getDate() - 7); // today's slot hasn't arrived yet
  return d;
}

// Which week a reflection slot covers: the Mon–Sun week of the day BEFORE the
// slot. Sunday 7pm / Friday 6pm → this week; Monday 9am → last week.
export function weekCoveredBy(slot: Date): string {
  const before = new Date(slot);
  before.setDate(before.getDate() - 1);
  return getWeekStartStr(before);
}

const GRACE_DAYS = 3; // still prompt if the app is opened up to 3 days late

// Returns the week to reflect on if the prompt is due, otherwise null.
// The old version only fired if the app happened to be open on the exact
// day, after the exact time — miss Sunday evening and the week was skipped.
export function reflectionDueWeek(
  reflectionDay: number,
  reflectionTime: string,
  lastReflectionWeekStart: string | null,
  now = new Date()
): string | null {
  const slot = lastOccurrence(reflectionDay, reflectionTime, now);
  if (now.getTime() - slot.getTime() > GRACE_DAYS * 864e5) return null;
  const week = weekCoveredBy(slot);
  return lastReflectionWeekStart === week ? null : week;
}

// Week to use when the person opens the reflection themselves: the overdue
// week if there is one, otherwise the current week.
export function reflectionWeekForManualOpen(schedule: { day: number; time: string } | null, lastReflectionWeekStart: string | null): string {
  if (schedule) {
    const due = reflectionDueWeek(schedule.day, schedule.time, lastReflectionWeekStart);
    if (due) return due;
  }
  return getWeekStartStr();
}

// Kept for anything still importing it
export function shouldTriggerReflection(reflectionDay: number, reflectionTime: string, lastReflectionWeekStart: string | null): boolean {
  return reflectionDueWeek(reflectionDay, reflectionTime, lastReflectionWeekStart) !== null;
}

export function describeSchedule(schedule: { day: number; time: string } | null): string | null {
  if (!schedule) return null;
  const opt = REFLECTION_DAY_OPTIONS.find((o) => o.day === schedule.day && o.time === schedule.time);
  if (opt) return opt.label;
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return `${days[schedule.day]} ${schedule.time}`;
}

export const REFLECTION_DAY_OPTIONS = [
  { label: 'Sunday 7pm',  day: 0, time: '19:00' },
  { label: 'Monday 9am',  day: 1, time: '09:00' },
  { label: 'Friday 6pm',  day: 5, time: '18:00' },
];
