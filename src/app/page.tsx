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

// Flow: sign in (email code) → connect to a WELL account → app.
//   • existing member on a device they already use: connected automatically
//     with the access code this device remembers
//   • existing member on a new device: enters their access code once
//   • new member: quiz → name + access code → account created on the server
type AppStep = 'loading' | 'signin' | 'link' | 'onboarding' | 'dashboard' | 'error';

export default function Home() {
  const [step, setStep] = useState<AppStep>('loading');
  const [email, setEmail] = useState<string | null>(null);

  const resolve = useCallback(async () => {
    setStep('loading');
    const { data } = await supabase.auth.getSession();
    if (!data?.session) { setStep('signin'); return; }
    let acct: any;
    try { acct = await fetchAccount(); } catch { setStep('error'); return; }
    if (!acct.signedIn) { setStep('signin'); return; }
    setEmail(acct.email || data.session.user?.email || null);

    if (acct.linked) {
      hydrateAccount(acct.user, acct.stats);
      setStep(acct.user?.archetype_key || useStore.getState().archetypeKey ? 'dashboard' : 'onboarding');
      return;
    }
    // Not connected yet — this device may already know their access code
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
    resolve();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setStep('signin');
    });
    return () => { sub?.subscription?.unsubscribe(); };
  }, [resolve]);

  if (step === 'loading') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f7f3ed' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🌱</div>
          <p style={{ fontSize: 14, color: '#888', fontFamily: 'DM Sans, sans-serif' }}>Loading...</p>
          {/* Visible before the app starts, so Google and search engines can see what WELL is */}
          <p style={{ maxWidth: 360, margin: '28px auto 0', fontSize: 12, color: '#999', lineHeight: 1.6, fontFamily: 'DM Sans, sans-serif' }}>
            WELL helps you build steady daily habits across six pillars: sleep, movement, nourishment, hydration,
            mindfulness and connection, with an optional Google Calendar connection to find time for them.
            <br /><a href="/privacy" style={{ color: '#5a7a5a' }}>Privacy policy</a> · JBEA Studios
          </p>
        </div>
      </div>
    );
  }

  if (step === 'error') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f7f3ed', fontFamily: 'DM Sans, sans-serif', padding: 20 }}>
        <div style={{ textAlign: 'center', maxWidth: 320 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📡</div>
          <p style={{ fontSize: 14, color: '#666', lineHeight: 1.6 }}>Couldn’t reach WELL. Check your connection and try again.</p>
          <button onClick={resolve} style={{ marginTop: 12, padding: '10px 20px', borderRadius: 99, border: 'none', background: '#2d5a2d', color: 'white', fontWeight: 600, cursor: 'pointer' }}>Try again</button>
        </div>
      </div>
    );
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
