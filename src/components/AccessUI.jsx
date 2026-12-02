'use client';
// The product ladder, as the person sees it:
//   ProgramBanner  — "Winter Reset · day 12 of 28" (and "keep your progress" near the end)
//   FreeBanner     — after a program ends: tracking continues, the rest is paused
//   LockedTab      — shown in place of a tab the free tier doesn't include
//   UpgradeModal   — what Premium includes + the checkout link
//   PlanSettings   — Settings → Your plan, with the admin "preview as" switch
import { useState } from 'react';
import { PREMIUM_URL, paywallOn, setPreviewTier, getPreviewTier } from '../lib/access';

const card = { background: 'white', border: '1.5px solid #e8e4de', borderRadius: 20, padding: 20 };
const btn = { padding: '11px 20px', borderRadius: 99, border: 'none', cursor: 'pointer', fontFamily: 'DM Sans,sans-serif', fontSize: 14, fontWeight: 600 };
const fmtDate = (d) => { try { return new Date(d + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long' }); } catch { return d; } };

const PREMIUM_INCLUDES = [
  'Your goals, habits and streaks, picked up exactly where you left them',
  'Routines, the planner and your mini-you',
  'Every seasonal program included, all year',
  'Seasonal check-ins, progress views and the cohort',
];

const LOCKED_COPY = {
  goals:     { icon: '🎯', title: 'Your goals are paused', body: 'Every goal and its progress is saved.' },
  habits:    { icon: '✅', title: 'Your goals and habits are paused', body: 'Everything you built is saved: every goal, habit and streak.' },
  routines:  { icon: '⏱', title: 'Your routines are paused', body: 'Your routines and their steps are saved, ready to start again.' },
  science:   { icon: '🔬', title: 'The habit science library is part of Premium', body: 'The research behind each habit, explained simply.' },
  companion: { icon: '🌱', title: 'Your mini-you is resting', body: 'They will be right where you left them, outfit and all.' },
  planner:   { icon: '📅', title: 'The planner is part of Premium', body: 'Fit your pillars and goals into your real calendar.' },
  community: { icon: '🌱', title: 'The cohort is part of Premium', body: 'See how everyone doing the season together is getting on.' },
  courses:   { icon: '📚', title: 'Programs are included in Premium', body: 'Every seasonal program, all year.' },
  planet:    { icon: '🌍', title: 'Green Energy is paused', body: 'Your Green Energy balance is saved.' },
};

export function UpgradeButton({ label = 'Keep everything with Premium', onOpen, dark }) {
  return (
    <button onClick={onOpen} style={{ ...btn, background: dark ? '#f7f3ed' : '#2d5a2d', color: dark ? '#1a2e1a' : 'white' }}>{label}</button>
  );
}

export function UpgradeModal({ open, onClose, access }) {
  if (!open) return null;
  const ended = access?.endedProgram;
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(20,30,20,0.45)', zIndex: 400, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...card, maxWidth: 440, width: '100%', padding: 26, borderRadius: 24 }}>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '1.2px', textTransform: 'uppercase', color: '#5a7a5a', marginBottom: 6 }}>WELL Premium</div>
        <h2 style={{ fontFamily: 'Instrument Serif,serif', fontSize: 28, fontWeight: 400, margin: '0 0 8px', color: '#1a1a1a' }}>
          {ended ? `Keep going after the ${ended.name}` : 'Keep your progress growing'}
        </h2>
        <p style={{ fontSize: 13.5, color: '#666', lineHeight: 1.6, margin: '0 0 14px' }}>
          Nothing is deleted. Premium simply switches everything back on.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18 }}>
          {PREMIUM_INCLUDES.map((t) => (
            <div key={t} style={{ display: 'flex', gap: 10, fontSize: 13.5, color: '#2a2a2a', lineHeight: 1.5 }}><span style={{ color: '#5a7a5a', fontWeight: 700 }}>✓</span>{t}</div>
          ))}
        </div>
        {PREMIUM_URL ? (
          <a href={PREMIUM_URL} target="_blank" rel="noopener noreferrer" style={{ ...btn, display: 'block', textAlign: 'center', textDecoration: 'none', background: '#2d5a2d', color: 'white' }}>See Premium plans</a>
        ) : (
          <div style={{ ...btn, textAlign: 'center', background: '#f0f0e8', color: '#888', cursor: 'default' }}>Premium opens soon</div>
        )}
        <button onClick={onClose} style={{ ...btn, width: '100%', background: 'transparent', color: '#888', marginTop: 6, fontWeight: 500 }}>Not now: keep tracking my pillars for free</button>
      </div>
    </div>
  );
}

export function ProgramBanner({ access, onUpgrade }) {
  const p = access?.program;
  if (!p || access.tier === 'premium') return null;
  const nearEnd = p.daysLeft <= 5;
  const pct = Math.round((p.dayNumber / p.totalDays) * 100);
  return (
    <div style={{ background: '#1a2e1a', borderRadius: 20, padding: '16px 20px', color: '#f7f3ed', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ fontFamily: 'Instrument Serif,serif', fontSize: 22 }}>{p.name}</div>
        <div style={{ fontSize: 12, color: '#a9c4a9', fontWeight: 600 }}>Day {p.dayNumber} of {p.totalDays} · {p.daysLeft === 0 ? 'last day' : `${p.daysLeft} day${p.daysLeft === 1 ? '' : 's'} left`}</div>
      </div>
      <div style={{ height: 6, background: 'rgba(255,255,255,0.12)', borderRadius: 99, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: '#8aad8a' }} />
      </div>
      {nearEnd && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, color: '#dfe8df', lineHeight: 1.5, flex: '1 1 220px' }}>
            Your program ends on {fmtDate(p.endsAt)}. Keep your goals, streaks and mini-you with Premium, or carry on tracking your pillars for free.
          </span>
          <UpgradeButton dark label="Keep my progress" onOpen={onUpgrade} />
        </div>
      )}
    </div>
  );
}

export function FreeBanner({ access, onUpgrade }) {
  if (access?.tier !== 'free') return null;
  const ended = access.endedProgram;
  return (
    <div style={{ ...card, background: 'linear-gradient(135deg,#f3f8f3,#f7f3ed)', border: '1.5px solid #b5ceb5', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontFamily: 'Instrument Serif,serif', fontSize: 22, color: '#1a1a1a' }}>
        {ended ? `The ${ended.name} has finished. Well done.` : 'You are on WELL Free'}
      </div>
      <p style={{ fontSize: 13.5, color: '#555', lineHeight: 1.6, margin: 0 }}>
        Your six pillars keep counting every day. Goals, routines and your mini-you are paused, with all your progress saved.
      </p>
      <div><UpgradeButton onOpen={onUpgrade} /></div>
    </div>
  );
}

export function LockedTab({ tab, onUpgrade, onHome }) {
  const c = LOCKED_COPY[tab] || { icon: '🔒', title: 'This is part of Premium', body: 'Your progress is saved.' };
  return (
    <div style={{ padding: '40px 26px', display: 'flex', justifyContent: 'center' }}>
      <div style={{ ...card, maxWidth: 460, width: '100%', textAlign: 'center', padding: 30 }}>
        <div style={{ fontSize: 36, marginBottom: 10 }}>{c.icon}</div>
        <h2 style={{ fontFamily: 'Instrument Serif,serif', fontSize: 26, fontWeight: 400, margin: '0 0 8px', color: '#1a1a1a' }}>{c.title}</h2>
        <p style={{ fontSize: 13.5, color: '#666', lineHeight: 1.6, margin: '0 0 20px' }}>{c.body} Premium switches it back on.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
          <UpgradeButton onOpen={onUpgrade} />
          <button onClick={onHome} style={{ ...btn, background: 'transparent', color: '#5a7a5a' }}>Log today&apos;s pillars</button>
        </div>
      </div>
    </div>
  );
}

// Home, free tier: replaces mini-you in the left column.
export function RestingCompanion({ onUpgrade }) {
  return (
    <div style={{ ...card, textAlign: 'center', padding: '24px 18px' }}>
      <div style={{ fontSize: 40, opacity: 0.55, marginBottom: 6 }}>😴</div>
      <div style={{ fontFamily: 'Instrument Serif,serif', fontSize: 19, color: '#1a1a1a', marginBottom: 4 }}>Your mini-you is resting</div>
      <div style={{ fontSize: 12, color: '#888', lineHeight: 1.5, marginBottom: 12 }}>Saved exactly as you left them.</div>
      <button onClick={onUpgrade} style={{ ...btn, padding: '8px 16px', fontSize: 12.5, background: '#f0f7f0', color: '#3a6a3a', border: '1.5px solid #b5ceb5' }}>Wake them up</button>
    </div>
  );
}

export function PlanSettings({ access, isAdmin, onChanged, onUpgrade }) {
  const [preview, setPreview] = useState(() => getPreviewTier());
  const label = { full: 'Full access (beta)', premium: 'Premium', program: access?.program ? `${access.program.name} (program)` : 'Program', free: 'Free' }[access?.tier || 'full'];
  const pick = (t) => { setPreviewTier(t); setPreview(t); onChanged?.(); };
  return (
    <div style={{ ...card, marginBottom: 20 }}>
      <div style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1.2px', color: '#888', marginBottom: 10 }}>Your plan</div>
      <div style={{ fontSize: 16, fontWeight: 600, color: '#1a1a1a', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 12.5, color: '#888', lineHeight: 1.6 }}>
        {access?.tier === 'program' && access.program && <>Full access until {fmtDate(access.program.endsAt)}. </>}
        {access?.tier === 'premium' && (access.premiumUntil ? <>Renews or ends on {fmtDate(access.premiumUntil)}. </> : <>No end date. </>)}
        {access?.tier === 'free' && <>Pillar tracking is free forever. Everything else is saved and paused. </>}
        {access?.tier === 'full' && <>Everyone has full access during the beta. </>}
      </div>
      {(access?.tier === 'free' || access?.tier === 'program') && <div style={{ marginTop: 12 }}><UpgradeButton onOpen={onUpgrade} /></div>}

      {isAdmin && (
        <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px dashed #e8e4de' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#9a6810', marginBottom: 6 }}>ADMIN · preview the app as</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[[null, 'Real account'], ['free', 'Free'], ['program', 'Program (day 24/28)'], ['premium', 'Premium']].map(([t, l]) => (
              <button key={l} onClick={() => pick(t)}
                style={{ padding: '6px 12px', borderRadius: 99, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'DM Sans,sans-serif', border: `1.5px solid ${preview === t ? '#c4880a' : '#e8e4de'}`, background: preview === t ? '#fdf3dc' : 'white', color: preview === t ? '#7a5a10' : '#888' }}>{l}</button>
            ))}
          </div>
          <div style={{ fontSize: 11, color: '#aaa', marginTop: 6 }}>
            Only on this device, and only changes what you see. Paywall is {paywallOn() ? 'ON for members' : 'OFF (everyone has full access)'}.
          </div>
        </div>
      )}
    </div>
  );
}
