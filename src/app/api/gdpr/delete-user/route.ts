import { adminClient, getAppUser } from '../../../../lib/serverAuth';
import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/gdpr/delete-user
 * GDPR Article 17 — Right to Erasure
 *
 * Deletes all rows belonging to userId across every live table.
 * Order matters: child rows before parent rows to avoid FK violations.
 *
 * Request:  { userId: "uuid" }
 * Response: { success: true, deleted_at: "ISO", summary: [...] }
 */
export async function POST(req: NextRequest) {
  try {
    // Only ever deletes the signed-in member's own data
    const me = await getAppUser(req);
    if (!me) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
    const userId = me.userId;
    const supabase = adminClient();
    if (!userId) {
      // Signed in but never created an account — just remove the sign-in
      await supabase.auth.admin.deleteUser(me.authId).catch(() => {});
      return NextResponse.json({ success: true, deleted_at: new Date().toISOString(), summary: [] });
    }

    console.log(`[GDPR] Delete start — userId: ${userId}`);

    // Ordered: child/dependent tables first, root record (users) last.
    // Every table confirmed present in live Supabase.
    const targets: { table: string; col: string }[] = [
      { table: 'bad_habit_logs',         col: 'user_id' },
      { table: 'bad_habits',             col: 'user_id' },
      { table: 'goal_logs',              col: 'user_id' },
      { table: 'goal_week_results',      col: 'user_id' },
      { table: 'task_logs',              col: 'user_id' },
      { table: 'tasks',                  col: 'user_id' },
      { table: 'goals',                  col: 'user_id' },
      { table: 'habit_completions',      col: 'user_id' },
      { table: 'habit_streaks',          col: 'user_id' },
      { table: 'streaks',                col: 'user_id' },
      { table: 'rest_days',              col: 'user_id' },
      { table: 'weekly_reflections',     col: 'user_id' },
      { table: 'green_donations',        col: 'user_id' },
      { table: 'green_energy_donations', col: 'user_id' },
      { table: 'course_progress',        col: 'user_id' },
      { table: 'coaching_sessions',      col: 'user_id' },
      { table: 'enrollments',            col: 'user_id' },
      { table: 'user_subscriptions',     col: 'user_id' },
      { table: 'user_inventory',         col: 'user_id' },
      { table: 'intake_responses',       col: 'user_id' },
      { table: 'quiz_funnel_events',     col: 'user_id' },
      { table: 'feature_votes',          col: 'user_id' },
      { table: 'feature_requests',       col: 'user_id' },
      { table: 'feedback',               col: 'user_id' },
      { table: 'community_posts',        col: 'user_id' },
      { table: 'user_stats',             col: 'user_id' },
      { table: 'pillar_daily',           col: 'user_id' },
      { table: 'pillar_checkins',        col: 'user_id' },
      { table: 'sleep_logs',             col: 'user_id' },
      { table: 'habit_schedules',        col: 'user_id' },
      { table: 'coaching_interest',      col: 'user_id' },
      { table: 'quiz_answers',           col: 'user_id' },
      { table: 'user_plan_answers',      col: 'user_id' },
      { table: 'app_admins',             col: 'user_id' },
      { table: 'users',                  col: 'id' },      // root — must be last
    ];

    const summary: { table: string; status: string; count: number }[] = [];

    // Revoke WELL's Google Calendar access before the tokens are deleted.
    try {
      const { data: u } = await supabase.from('users')
        .select('google_calendar_token, google_calendar_refresh_token').eq('id', userId).maybeSingle();
      const token = u?.google_calendar_refresh_token || u?.google_calendar_token;
      if (token) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: 'POST' });
    } catch (e) { console.warn('[GDPR] google revoke', e); }

    // Public-quiz result saved under their email (before they joined).
    if (me.email) {
      try { await supabase.from('quiz_leads').delete().ilike('email', me.email); } catch (e) { console.warn('[GDPR] quiz_leads', e); }
    }

    for (const { table, col } of targets) {
      const { error, data } = await supabase
        .from(table)
        .delete()
        .eq(col, userId)
        .select('*');
      const count = (data || []).length;

      if (error) {
        console.warn(`[GDPR] ${table}: ${error.message}`);
        summary.push({ table, status: 'error', count: 0 });
      } else {
        console.log(`[GDPR] ${table}: deleted ${count ?? 0} rows`);
        summary.push({ table, status: 'ok', count: count ?? 0 });
      }
    }

    // Finally remove the sign-in itself
    try { await supabase.auth.admin.deleteUser(me.authId); } catch (e) { console.warn('[GDPR] auth user', e); }

    const deletedAt = new Date().toISOString();
    console.log(`[GDPR] Complete — ${userId} — ${deletedAt}`);

    return NextResponse.json({ success: true, userId, deleted_at: deletedAt, summary });

  } catch (err) {
    console.error('[GDPR] Unexpected error:', err);
    return NextResponse.json(
      { error: 'Deletion failed', details: err instanceof Error ? err.message : 'Unknown' },
      { status: 500 }
    );
  }
}
