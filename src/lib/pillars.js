// src/lib/pillars.js
// The six pillars in one place: their daily minimums (per member, with
// defaults), and syncing the day's amounts to Supabase (pillar_daily) so
// they follow you to a new phone and can feed goals and progress.
//
// Local storage stays the fast, offline copy:
//   bloom-daily-stats      today's totals (Dashboard)
//   bloom-daily-stats-log  { date: { water, mindfulness, movement, sleep, connection } }
//   bloom-connection-log   { date: [moments] }

import { supabase } from './supabase';

export const DEFAULT_MINIMUMS = { sleep: 6, movement: 15, nourish: 1, mindfulness: 10, water: 2.5, connection: 1 };
// Sensible ranges for when members can change them (after launch)
export const MINIMUM_RANGES = {
  sleep: [5, 9], movement: [10, 60], nourish: [1, 3], mindfulness: [5, 30], water: [1.5, 3.5], connection: [1, 3],
};
const MIN_KEY = 'bloom-pillar-minimums';

export function getMinimums() {
  try { return { ...DEFAULT_MINIMUMS, ...(JSON.parse(localStorage.getItem(MIN_KEY) || '{}')) }; }
  catch { return { ...DEFAULT_MINIMUMS }; }
}

export function setMinimums(userId, next) {
  const clean = { ...getMinimums() };
  for (const [k, v] of Object.entries(next || {})) {
    const r = MINIMUM_RANGES[k];
    if (!r || !Number.isFinite(Number(v))) continue;
    clean[k] = Math.min(r[1], Math.max(r[0], Number(v)));
  }
  try { localStorage.setItem(MIN_KEY, JSON.stringify(clean)); } catch {}
  if (userId) supabase.from('users').update({ pillar_minimums: clean }).eq('id', userId).then(() => {}, () => {});
  return clean;
}

export const met = (pillar, amount) => Number(amount || 0) >= getMinimums()[pillar];

const SYNCED = ['water', 'mindfulness', 'movement', 'sleep', 'connection'];

// Upsert today's (or a given day's) amounts. Fire-and-forget: the app never
// waits on the network to update what you see.
export async function syncPillarDay(userId, date, stats, extra = {}) {
  if (!userId || !date || !stats) return;
  const rows = SYNCED
    .filter((k) => stats[k] != null)
    .map((k) => ({
      user_id: userId, date, pillar: k, amount: Number(stats[k]) || 0,
      details: extra[k] ?? null, updated_at: new Date().toISOString(),
    }));
  if (extra.nourish != null) rows.push({ user_id: userId, date, pillar: 'nourish', amount: Number(extra.nourish) || 0, details: null, updated_at: new Date().toISOString() });
  if (!rows.length) return;
  try { await supabase.from('pillar_daily').upsert(rows, { onConflict: 'user_id,date,pillar' }); } catch {}
}

// On load: bring the last `days` days down from Supabase and merge them into
// the local log (taking the larger amount, so neither copy loses anything).
// Returns today's merged totals so the Dashboard can show them.
export async function pullPillarHistory(userId, days = 60) {
  if (!userId) return null;
  const since = new Date(Date.now() - days * 864e5).toISOString().split('T')[0];
  let rows = [];
  try {
    const { data } = await supabase.from('pillar_daily').select('date,pillar,amount,details').eq('user_id', userId).gte('date', since);
    rows = data || [];
  } catch { return null; }
  let log = {}, conn = {};
  try { log = JSON.parse(localStorage.getItem('bloom-daily-stats-log') || '{}'); } catch {}
  try { conn = JSON.parse(localStorage.getItem('bloom-connection-log') || '{}'); } catch {}
  for (const r of rows) {
    if (r.pillar === 'nourish') continue;
    const day = (log[r.date] ||= {});
    day[r.pillar] = Math.max(Number(day[r.pillar] || 0), Number(r.amount) || 0);
    if (r.pillar === 'connection' && Array.isArray(r.details) && (conn[r.date] || []).length < r.details.length) conn[r.date] = r.details;
  }
  try {
    localStorage.setItem('bloom-daily-stats-log', JSON.stringify(log));
    localStorage.setItem('bloom-connection-log', JSON.stringify(conn));
  } catch {}
  const today = new Date().toISOString().split('T')[0];
  return log[today] || null;
}

// One-time upload of history that only ever lived on this device.
export async function backfillLocalHistory(userId) {
  if (!userId) return;
  const flag = `bloom-pillar-backfill-${userId}`;
  try { if (localStorage.getItem(flag)) return; } catch { return; }
  let log = {}, conn = {};
  try { log = JSON.parse(localStorage.getItem('bloom-daily-stats-log') || '{}'); } catch {}
  try { conn = JSON.parse(localStorage.getItem('bloom-connection-log') || '{}'); } catch {}
  const dates = Object.keys(log).sort().slice(-120);
  for (const d of dates) await syncPillarDay(userId, d, log[d], { connection: conn[d] || null });
  try { localStorage.setItem(flag, new Date().toISOString()); } catch {}
}
