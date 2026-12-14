'use client';

import { useState, useEffect, useCallback } from 'react';
import Onboarding from '../components/Onboarding';
import Dashboard from '../components/Dashboard';
import OneSignalProvider from '../components/OneSignalProvider';
import SignIn from '../components/SignIn';
import LinkAccount from '../components/LinkAccount';
import { supabase } from '../lib/supabase';
import { useStore } from '../lib/store';
import { fetchAccount, linkAccount } from '../lib/authClient';
import { hydrateAccount } from '../lib/hydrateAccount';

// Flow:
//   landing → "Start the quiz" → quiz → result → "Set up my plan"
//     (if not signed in: sign in, then pick up the quiz where it stopped)
//   landing → "Log in" → sign in → app (or link / quiz if not yet connected)

type AppStep = 'loading' | 'landing' | 'quiz' | 'signin' | 'link' | 'onboarding' | 'dashboard' | 'error';

const FONT = 'DM Sans, sans-serif';

export default function Home() {
  // Render only a neutral screen until mounted, so server and first client render match
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState<AppStep>('loading');
  const [email, setEmail] = useState<string | null>(null);

  const resolve = useCallback(async () => {
    setStep('loading');
    const { data } = await supabase.auth.getSession();
    if (!data?.session) { setStep('landing'); return; }

    let acct: any;
    try { acct = await fetchAccount(); } catch { setStep('error'); return; }
    if (!acct.signedIn) { setStep('landing'); return; }
    setEmail(acct.email || data.session.user?.email || null);

    if (acct.linked) {
      hydrateAccount(acct.user, acct.stats);
      setStep(acct.user?.archetype_key || useStore.getState().archetypeKey ? 'dashboard' : 'onboarding');
      return;
    }
    if (typeof window !== 'undefined' && sessionStorage.getItem('well-redeem')) {
      setStep('onboarding');
      return;
    }
    // Signed in after finishing the quiz: carry on with setup
    try {
      if (localStorage.getItem('well-pending-setup')) { setStep('onboarding'); return; }
    } catch {}

    // This device may already know their access code
    const local = useStore.getState();
    if (local.userId && local.accessCode) {
      try {
        const res = await linkAccount(local.accessCode);
        hydrateAccount(res.user, res.stats);
        setStep('dashboard');
        return;
      } catch { /* fall through to the link screen */ }
    }
    setStep('link');
  }, []);

  useEffect(() => {
    setMounted(true);
    resolve();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setStep('landing');
    });
    return () => { sub?.subscription?.unsubscribe(); };
  }, [resolve]);

  if (!mounted || step === 'loading') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f7f3ed' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🌱</div>
          <p style={{ fontSize: 14, color: '#888', fontFamily: FONT }}>Loading...</p>
        </div>
      </div>
    );
  }

  if (step === 'error') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f7f3ed', fontFamily: FONT, padding: 20 }}>
        <div style={{ textAlign: 'center', maxWidth: 320 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📡</div>
          <p style={{ fontSize: 14, color: '#666', lineHeight: 1.6 }}>Couldn’t reach WELL. Check your connection and try again.</p>
          <button onClick={resolve} style={{ marginTop: 12, padding: '10px 20px', borderRadius: 99, border: 'none', background: '#2d5a2d', color: 'white', fontWeight: 600, cursor: 'pointer' }}>Try again</button>
        </div>
      </div>
    );
  }

  if (step === 'landing') {
    return <Landing onLogin={() => setStep('signin')} />;
  }

  if (step === 'signin') {
    const existing = !!useStore.getState().userId;
    return <SignIn existingMember={existing} onSignedIn={resolve} />;
  }

  if (step === 'link') {
    return (
      <LinkAccount
        email={email}
        onLinked={(res: any) => { hydrateAccount(res.user, res.stats); setStep('dashboard'); }}
        onNew={() => setStep('onboarding')}
      />
    );
  }

  if (step === 'onboarding') {
    return <Onboarding onComplete={() => setStep('dashboard')} />;
  }

  return (
    <>
      <OneSignalProvider />
      <Dashboard />
    </>
  );
}

function Landing({onLogin }: { onLogin: () => void }) {
  const btn = { width: '100%', padding: 16, borderRadius: 14, fontSize: 16, fontWeight: 700, cursor: 'pointer', fontFamily: FONT } as const;
  return (
    <div style={{ minHeight: '100vh', background: '#f7f3ed', fontFamily: FONT, color: '#1f2a1f', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 480, padding: '56px 22px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ fontFamily: 'Instrument Serif, serif', fontSize: 28 }}>WELL</div>
        <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 40, lineHeight: 1.08, margin: 0 }}>
          Find your wellness style, <em style={{ color: '#3f6f3f' }}>fitted to your real life</em>
        </h1>
        <p style={{ fontSize: 15.5, lineHeight: 1.65, color: '#4a4a42', margin: 0 }}>
          Six pillars, a plan that fits your week, and habits that stick. Start with a short quiz.
        </p>
        <a href="/quiz" style={{ ...btn, border: 'none', background: '#2d5a2d', color: 'white', textAlign: 'center', textDecoration: 'none', display: 'block' }}>Start the quiz</a>
        <button onClick={onLogin} style={{ ...btn, border: '1.5px solid #cfc7b9', background: 'white', color: '#2d5a2d' }}>Already a member? Log in</button>
        <div style={{ fontSize: 12.5, color: '#8a8a80', textAlign: 'center', marginTop: 8 }}>
          <a href="/terms" style={{ color: '#5a7a5a' }}>Terms</a>
          <span style={{ color: '#ccc' }}> · </span>
          <a href="/privacy" style={{ color: '#5a7a5a' }}>Privacy</a>
        </div>
      </div>
    </div>
  );
}