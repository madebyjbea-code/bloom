'use client';

// CohortPulse.jsx — the top of the Cohort page.
//   1. The current challenge (set in Admin → Challenge): what it is, your
//      progress, and the group's shared total toward a target.
//   2. "Together this week": running totals since Monday.
// Everything here only ever counts UP during a week or challenge — no
// percentages, no "today vs yesterday" — so a quiet day never reads as a
// decline. Totals are shown once anyone else is active; until then you see
// your own contribution.

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getActiveChallenge, challengeProgress, CHALLENGE_PILLARS } from '../lib/challenges';
import { useContent, BLURB_DEFAULTS } from '../lib/content';

const FONT = 'DM Sans,sans-serif';
const CARD = { background: 'white', border: '1.5px solid #e8e4de', borderRadius: 20, padding: 20 };
const LABEL = { fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1.2px', color: '#888', marginBottom: 12 };

function mondayStr() {
  const d = new Date();
  const back = (d.getDay() + 6) % 7; // days since Monday
  d.setDate(d.getDate() - back);
  return d.toISOString().split('T')[0];
}
const fmtDay = (s) => { try { return new Date(s + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); } catch { return s; } };

export default function CohortPulse({ userId, myPillars = [], isAdmin = false, onOpenAdmin }) {
  const [challenge, setChallenge] = useState(null);
  const [progress, setProgress] = useState(null);
  const [week, setWeek] = useState(null);
  const [loading, setLoading] = useState(true);
  const intro = useContent('cohort.intro', BLURB_DEFAULTS['cohort.intro']);
  const emptyText = useContent('challenge.empty', BLURB_DEFAULTS['challenge.empty']);

  useEffect(() => {
    (async () => {
      const today = new Date().toISOString().split('T')[0];
      try {
        const ch = await getActiveChallenge();
        setChallenge(ch);
        if (ch) setProgress(await challengeProgress(ch, userId));
        // Totals come from the database as sums only — members can't read each other's rows
        const { data: t, error } = await supabase.rpc('cohort_week_totals', { p_start: mondayStr(), p_end: today });
        if (!error && t) {
          setWeek({ checkins: t.checkins || 0, fullDays: t.full_days || 0, people: t.people || 0, others: t.others || 0, mine: t.mine || 0 });
        } else {
          // Fallback until the SQL is run
          const { data } = await supabase.from('pillar_checkins').select('user_id,covered').gte('date', mondayStr()).lte('date', today);
          const rows = data || [];
          const people = new Set(rows.filter((r) => (r.covered || 0) > 0).map((r) => r.user_id));
          setWeek({
            checkins: rows.reduce((a, r) => a + (r.covered || 0), 0),
            fullDays: rows.filter((r) => (r.covered || 0) >= 6).length,
            people: people.size,
            others: [...people].filter((id) => id !== userId).length,
            mine: rows.filter((r) => r.user_id === userId).reduce((a, r) => a + (r.covered || 0), 0),
          });
        }
      } catch { setWeek(null); }
      setLoading(false);
    })();
  }, [userId]);

  const P = CHALLENGE_PILLARS.find((p) => p.key === (challenge?.pillar || '')) || CHALLENGE_PILLARS[0];
  const mineToday = challenge?.pillar ? myPillars.includes(challenge.pillar) : myPillars.length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, fontFamily: FONT }}>
      {intro && <p style={{ fontSize: 13, color: '#888', lineHeight: 1.6, margin: 0 }}>{intro}</p>}

      {/* Challenge */}
      <div style={{ ...CARD, background: 'linear-gradient(135deg,#f3f8f3,#f7f3ed)', border: '1.5px solid #b5ceb5' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
          <div style={{ ...LABEL, color: '#5a7a5a' }}>🎯 Challenge</div>
          {challenge?.ends_on && <div style={{ fontSize: 11, color: '#888' }}>until {fmtDay(challenge.ends_on)}</div>}
        </div>
        {loading ? (
          <div style={{ fontSize: 13, color: '#aaa' }}>Loading…</div>
        ) : challenge ? (
          <>
            {!challenge.legacy && <div style={{ fontFamily: 'Instrument Serif,serif', fontSize: 24, color: '#1a1a1a', marginBottom: 6 }}>{P.emoji} {challenge.title}</div>}
            {challenge.description && <div style={{ fontSize: 14, color: '#2a2a2a', lineHeight: 1.6, whiteSpace: 'pre-wrap', marginBottom: 12 }}>{challenge.description}</div>}

            {progress && challenge.personal_target > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, color: '#3a6a3a', marginBottom: 6 }}>
                  <span>You</span><span>{Math.min(progress.mineDays, challenge.personal_target)} of {challenge.personal_target} days{progress.mineDays >= challenge.personal_target ? ' 🌟' : ''}</span>
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  {Array.from({ length: challenge.personal_target }, (_, i) => (
                    <div key={i} style={{ flex: 1, height: 10, borderRadius: 99, background: i < progress.mineDays ? '#5a7a5a' : 'rgba(90,122,90,0.15)' }} />
                  ))}
                </div>
                {!mineToday && <div style={{ fontSize: 11.5, color: '#888', marginTop: 6 }}>Cover {P.key ? P.label.toLowerCase() : 'a pillar'} today to add a day.</div>}
              </div>
            )}

            {progress && challenge.cohort_target > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, color: '#3a6a3a', marginBottom: 6 }}>
                  <span>Together</span><span>{progress.total} of {challenge.cohort_target} {P.unit}</span>
                </div>
                <div style={{ height: 10, background: 'rgba(90,122,90,0.15)', borderRadius: 99, overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, Math.round((progress.total / challenge.cohort_target) * 100))}%`, height: '100%', background: 'linear-gradient(90deg,#8aad8a,#5a7a5a)', borderRadius: 99 }} />
                </div>
                {progress.total >= challenge.cohort_target && <div style={{ fontSize: 12, color: '#3a6a3a', marginTop: 6, fontWeight: 600 }}>🎉 Target reached together!</div>}
              </div>
            )}
          </>
        ) : (
          <div style={{ fontSize: 13, color: '#888', lineHeight: 1.6 }}>
            {emptyText}
            {isAdmin && onOpenAdmin && <> <button onClick={onOpenAdmin} style={{ fontSize: 12, fontWeight: 600, color: '#9a6810', background: '#fdf3dc', border: 'none', borderRadius: 99, padding: '3px 10px', cursor: 'pointer', fontFamily: FONT, marginLeft: 4 }}>Set one in Admin</button></>}
          </div>
        )}
      </div>

      {/* Together this week — only once other members are active */}
      {!loading && week && week.others > 0 && (
      <div style={CARD}>
        <div style={LABEL}>🌱 Together this week</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, marginBottom: 12 }}>
          {[
            { v: week.checkins, l: 'pillar check-ins' },
            { v: week.fullDays, l: 'full-marks days 🌟' },
            { v: week.people, l: 'members showing up' },
          ].map((x) => (
            <div key={x.l} style={{ background: '#f7f3ed', borderRadius: 14, padding: '12px 8px', textAlign: 'center' }}>
              <div style={{ fontFamily: 'Syne,sans-serif', fontSize: 22, fontWeight: 700, color: '#3a6a3a' }}>{x.v}</div>
              <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{x.l}</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 12.5, color: '#555' }}>You’ve added <strong>{week.mine}</strong> of those check-ins. Totals start fresh every Monday.</div>
      </div>
      )}
    </div>
  );
}
