// src/lib/planAnswers.js
// The optional quiz answers that can include health information (Q14).
// Stored apart from the profile, only with consent, only readable by the
// member themselves, and removed by "Delete my data".
import { supabase } from './supabase';

export async function savePlanAnswers(userId, { consent, barriers = [], other = '' }) {
  if (!userId) return false;
  try {
    if (!consent) { await supabase.from('user_plan_answers').delete().eq('user_id', userId); return true; }
    const { error } = await supabase.from('user_plan_answers').upsert({
      user_id: userId, consent: true, consented_at: new Date().toISOString(),
      barriers: barriers.filter((b) => b !== 'none' && b !== 'prefer_not'),
      other_text: (other || '').slice(0, 140) || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    return !error;
  } catch { return false; }
}

export async function getPlanAnswers(userId) {
  if (!userId) return null;
  try {
    const { data } = await supabase.from('user_plan_answers').select('consent,barriers,other_text,consented_at').eq('user_id', userId).maybeSingle();
    return data || null;
  } catch { return null; }
}

export async function deletePlanAnswers(userId) {
  try { await supabase.from('user_plan_answers').delete().eq('user_id', userId); return true; } catch { return false; }
}
