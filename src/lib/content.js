// src/lib/content.js
// Editable app text (blurbs, habit science, the Courses page) stored in the
// `site_content` table, edited from the Admin tab. Every slot has a default
// in the code, so the app looks the same until you change something — and
// still works if the table hasn't been created yet.
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const cache = {};
let loading = null;
const listeners = new Set();

async function loadAll(force = false) {
  if (loading && !force) return loading;
  loading = (async () => {
    try {
      const { data, error } = await supabase.from('site_content').select('key,value');
      if (!error) (data || []).forEach((r) => { cache[r.key] = r.value; });
    } catch {}
    listeners.forEach((fn) => fn());
  })();
  return loading;
}

// Read a slot. Returns the saved value, or the fallback.
export function useContent(key, fallback) {
  const [, bump] = useState(0);
  useEffect(() => {
    const fn = () => bump((n) => n + 1);
    listeners.add(fn);
    loadAll();
    return () => { listeners.delete(fn); };
  }, []);
  return cache[key] !== undefined && cache[key] !== null ? cache[key] : fallback;
}

export async function saveContent(key, value) {
  const { error } = await supabase.from('site_content').upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
  cache[key] = value;
  listeners.forEach((fn) => fn());
}

export async function resetContent(key) {
  const { error } = await supabase.from('site_content').delete().eq('key', key);
  if (error) throw error;
  delete cache[key];
  listeners.forEach((fn) => fn());
}

export async function getContent(key) {
  await loadAll();
  return cache[key];
}

// ── Short blurbs you can edit from Admin → Blurbs ───────────────────────────
// To make another bit of text editable: add it here, then use
// useContent('<key>', BLURB_DEFAULTS['<key>']) where the text is shown.
export const BLURBS = [
  { key: 'science.intro', label: 'Habit Science — intro under the title',
    default: 'Every habit in your program is backed by peer-reviewed research. Tap any card to read the science behind it — understanding why a habit works makes it more likely to stick.' },
  { key: 'cohort.intro', label: 'Cohort — line at the top of the page',
    default: 'Everyone doing the season together. Totals only — nobody is singled out.' },
  { key: 'challenge.empty', label: 'Cohort — shown when no challenge is running',
    default: 'A new challenge is on its way. Keep covering your pillars in the meantime.' },
];
export const BLURB_DEFAULTS = Object.fromEntries(BLURBS.map((b) => [b.key, b.default]));

// ── Courses page ────────────────────────────────────────────────────────────
export const COURSES_DEFAULT = {
  intro: 'Evidence-backed programs and personalised coaching. Coming soon.',
  featured: {
    title: 'Living Well',
    emoji: '🌱',
    tag: 'Coming Soon',
    description: 'A self-paced course built around the foundations that actually move the needle — sleep, nourishment, movement, stress, and the habits that hold it all together. Every module is grounded in peer-reviewed research.',
    modules: [
      { emoji: '😴', title: 'Sleep as a foundation', body: 'Why sleep quality matters more than quantity, and how your chronotype shapes the optimal window for your body.' },
      { emoji: '🥗', title: 'Nourishment without rules', body: 'Building a relationship with food that supports energy, mood, and long-term health — no tracking, no restriction.' },
      { emoji: '🏃', title: 'Movement that fits your life', body: 'How to find and sustain a movement practice that works with your energy patterns, not against them.' },
      { emoji: '🧘', title: 'Stress & recovery', body: 'The science of the stress response, nervous system regulation, and why rest is as important as output.' },
      { emoji: '🌿', title: 'Habit architecture', body: 'How to design habits that stick using your natural strengths — and how to work with your weak spots.' },
      { emoji: '🔬', title: 'The science layer', body: 'Every module links to the peer-reviewed research behind it. Understand why, not just what.' },
    ],
    tags: ['📖 Self-paced', '🎯 Personalised', '🔬 Science-backed'],
    noteTitle: '🎁 Beta members get this free',
    noteBody: 'Current founding members receive Living Well included when it launches. After that it becomes part of the premium plan.',
  },
  horizon: [
    { emoji: '🌙', title: 'Cycle Syncing', body: 'Training, nutrition, and habit stacks aligned with your menstrual cycle phases.' },
    { emoji: '🍂', title: 'Preparing to Hibernate', body: 'An autumn reset — winding down, building resilience, preparing your body for winter.' },
    { emoji: '❄️', title: 'Holiday Season Special', body: 'Maintaining your foundations through the most disruptive time of year.' },
  ],
};
