// src/lib/challenges.js
// Weekly (or any-length) challenges, set from Admin → Challenge and shown at
// the top of the Cohort page. One runs at a time: the newest whose dates
// include today.
import { supabase } from './supabase';

export const CHALLENGE_PILLARS = [
  { key: '',            label: 'Any pillar',  emoji: '🌿', unit: 'pillar check-ins' },
  { key: 'sleep',       label: 'Sleep',       emoji: '😴', unit: 'good-sleep days' },
  { key: 'movement',    label: 'Movement',    emoji: '🏃', unit: 'movement days' },
  { key: 'nourish',     label: 'Nourish',     emoji: '🥗', unit: 'nourished days' },
  { key: 'mindfulness', label: 'Mindfulness', emoji: '🧘', unit: 'mindful days' },
  { key: 'water',       label: 'Hydration',   emoji: '💧', unit: 'hydrated days' },
  { key: 'connection',  label: 'Connection',  emoji: '🤝', unit: 'connection days' },
];

const today = () => new Date().toISOString().split('T')[0];

export async function getActiveChallenge() {
  try {
    const d = today();
    const { data, error } = await supabase.from('challenges').select('*')
      .lte('starts_on', d).gte('ends_on', d)
      .order('created_at', { ascending: false }).limit(1);
    if (error) throw error;
    if (data?.[0]) return data[0];
  } catch {}
  // Older way: newest "Weekly challenge" post in the Cohort feed
  try {
    const { data } = await supabase.from('community_posts').select('id,content,created_at')
      .eq('post_type', 'challenge').is('parent_id', null).order('created_at', { ascending: false }).limit(1);
    const p = data?.[0];
    if (p) return { id: `post_${p.id}`, title: 'This week’s challenge', description: p.content, pillar: null, personal_target: null, cohort_target: null, legacy: true };
  } catch {}
  return null;
}

export async function listChallenges(limit = 10) {
  const { data, error } = await supabase.from('challenges').select('*').order('starts_on', { ascending: false }).limit(limit);
  if (error) throw error;
  return data || [];
}

export async function saveChallenge(c) {
  const row = {
    title: c.title.trim(),
    description: (c.description || '').trim(),
    pillar: c.pillar || null,
    personal_target: c.personal_target ? Number(c.personal_target) : null,
    cohort_target: c.cohort_target ? Number(c.cohort_target) : null,
    starts_on: c.starts_on,
    ends_on: c.ends_on,
  };
  const q = c.id ? supabase.from('challenges').update(row).eq('id', c.id) : supabase.from('challenges').insert(row);
  const { error } = await q;
  if (error) throw error;
}

export async function deleteChallenge(id) {
  const { error } = await supabase.from('challenges').delete().eq('id', id);
  if (error) throw error;
}

// Progress for a challenge: yours and everyone's, counted from pillar_checkins
// (one row per member per day). Totals only ever go up during a challenge.
export async function challengeProgress(ch, userId) {
  if (!ch || ch.legacy || !ch.starts_on) return null;
  const end = ch.ends_on < today() ? ch.ends_on : today();
  try {
    const { data: t, error } = await supabase.rpc('challenge_totals', { p_start: ch.starts_on, p_end: end, p_pillar: ch.pillar || null });
    if (!error && t) return { mineDays: t.mine_days || 0, total: t.total || 0, people: t.people || 0 };
  } catch {}
  // Fallback until the SQL is run
  try {
    const { data } = await supabase.from('pillar_checkins').select('user_id,date,pillars,covered')
      .gte('date', ch.starts_on).lte('date', end);
    const rows = data || [];
    const hit = (r) => (ch.pillar ? (r.pillars || []).includes(ch.pillar) : (r.covered || 0) > 0);
    const countRow = (r) => (ch.pillar ? 1 : (r.covered || 0));
    const mineDays = rows.filter((r) => r.user_id === userId && hit(r)).length;
    const total = rows.filter(hit).reduce((a, r) => a + countRow(r), 0);
    const people = new Set(rows.filter(hit).map((r) => r.user_id)).size;
    return { mineDays, total, people };
  } catch { return null; }
}
