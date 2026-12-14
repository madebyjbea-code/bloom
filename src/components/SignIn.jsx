'use client';
// Two doors into WELL:
//   • "I bought WELL": order email + access code from the purchase email. No email is sent.
//   • "I'm a member": email me a 6-digit code (returning members).
import { useState } from 'react';
import { sendEmailCode, verifyEmailCode, redeemCode } from '../lib/authClient';

const FONT = 'DM Sans, sans-serif';
const INPUT = { width: '100%', boxSizing: 'border-box', padding: '14px 16px', borderRadius: 14, border: '1.5px solid #d8d2c8', fontSize: 16, fontFamily: FONT, background: 'white', outline: 'none' };
const BTN = (on) => ({ width: '100%', padding: '14px', borderRadius: 14, border: 'none', background: on ? '#2d5a2d' : '#c8d8c8', color: 'white', fontSize: 15, fontWeight: 600, cursor: on ? 'pointer' : 'default', fontFamily: FONT });
const TAB = (on) => ({ flex: 1, padding: '10px 8px', borderRadius: 99, border: 'none', background: on ? 'white' : 'transparent', fontWeight: on ? 700 : 600, color: on ? '#1a1a16' : '#666', cursor: 'pointer', fontFamily: FONT, fontSize: 13, boxShadow: on ? '0 1px 3px rgba(0,0,0,0.08)' : 'none' });

const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s).trim());

export default function SignIn({ onSignedIn, existingMember = false }) {
  const [mode, setMode] = useState(existingMember ? 'member' : 'buyer');
  const [step, setStep] = useState('email'); // member flow: email | code
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);

  function switchMode(m) {
    setMode(m); setStep('email'); setCode(''); setError('');
  }

  // ── New buyer ────────────────────────────────────────────────
  async function buyerSubmit(e) {
    e?.preventDefault();
    if (!isEmail(email) || !code.trim()) return;
    setBusy(true); setError('');
    try {
      await redeemCode(email, code);
      onSignedIn?.();
    } catch (err) {
      setError(err?.message || 'Could not sign you in. Please try again.');
      setBusy(false);
    }
  }

  // ── Returning member ────────────────────────────────────────
  async function sendMemberCode(e) {
    e?.preventDefault();
    if (!isEmail(email)) return;
    setBusy(true); setError('');
    try { await sendEmailCode(email); setStep('code'); }
    catch (err) {
      const msg = String(err?.message || '');
      setError(/rate|limit|seconds/i.test(msg) ? 'Too many codes requested. Wait a minute and try again.' : 'Could not send the code. Check the email address and try again.');
    }
    setBusy(false);
  }

  async function verifyMemberCode(e) {
    e?.preventDefault();
    if (code.trim().length < 6) return;
    setBusy(true); setError('');
    try { await verifyEmailCode(email, code); onSignedIn?.(); }
    catch { setError('That code didn’t work. Check it, or send a new one.'); }
    setBusy(false);
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f7f3ed', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20, fontFamily: FONT }}>
      <div style={{ width: '100%', maxWidth: 400, background: 'white', borderRadius: 24, padding: '30px 26px', boxShadow: '0 10px 40px rgba(40,60,40,0.08)' }}>
        <div style={{ fontFamily: 'Instrument Serif, serif', fontSize: 30, color: '#1a2e1a', marginBottom: 2 }}>WELL</div>
        <div style={{ fontSize: 12, color: '#8aa88a', marginBottom: 18 }}>by J Bea</div>

        <div style={{ display: 'flex', gap: 4, background: '#ebe6dd', borderRadius: 99, padding: 4, marginBottom: 20 }}>
          <button type="button" onClick={() => switchMode('buyer')} style={TAB(mode === 'buyer')}>I bought WELL</button>
          <button type="button" onClick={() => switchMode('member')} style={TAB(mode === 'member')}>I’m a member</button>
        </div>

        {mode === 'buyer' && (
          <form onSubmit={buyerSubmit}>
            <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 26, margin: '0 0 8px', color: '#1a1a1a' }}>Welcome</h1>
            <p style={{ fontSize: 14, color: '#666', lineHeight: 1.6, margin: '0 0 18px' }}>
              Enter the email you bought with and the access code from your purchase email.
            </p>
            <input style={INPUT} type="email" inputMode="email" autoComplete="email" placeholder="The email you bought with"
              value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            <input style={{ ...INPUT, marginTop: 10 }} autoCapitalize="none" autoComplete="off" placeholder="well-access-…"
              value={code} onChange={(e) => setCode(e.target.value)} />
            {error && <div style={{ fontSize: 13, color: '#b0442e', marginTop: 10, lineHeight: 1.5 }}>{error}</div>}
            <button type="submit" disabled={!isEmail(email) || !code.trim() || busy}
              style={{ ...BTN(isEmail(email) && !!code.trim() && !busy), marginTop: 14 }}>
              {busy ? 'Checking…' : 'Continue'}
            </button>
            <p style={{ fontSize: 13, color: '#888', margin: '14px 0 0', textAlign: 'center' }}>
              No code yet? <a href={process.env.NEXT_PUBLIC_FOUNDING_URL || 'https://jbeastudios.com/products/the-well-app'} style={{ color: '#2d5a2d' }}>Become a founding member</a>
            </p>
          </form>
        )}

        {mode === 'member' && step === 'email' && (
          <form onSubmit={sendMemberCode}>
            <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 26, margin: '0 0 8px', color: '#1a1a1a' }}>Welcome back</h1>
            <p style={{ fontSize: 14, color: '#666', lineHeight: 1.6, margin: '0 0 18px' }}>
              Enter your email and we’ll send you a 6-digit code. Your progress stays exactly as it is.
            </p>
            <input style={INPUT} type="email" inputMode="email" autoComplete="email" placeholder="you@example.com"
              value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            {error && <div style={{ fontSize: 13, color: '#b0442e', marginTop: 10 }}>{error}</div>}
            <button type="submit" disabled={!isEmail(email) || busy} style={{ ...BTN(isEmail(email) && !busy), marginTop: 14 }}>
              {busy ? 'Sending…' : 'Send my code'}
            </button>
          </form>
        )}

        {mode === 'member' && step === 'code' && (
          <form onSubmit={verifyMemberCode}>
            <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 26, margin: '0 0 8px', color: '#1a1a1a' }}>Check your email</h1>
            <p style={{ fontSize: 14, color: '#666', lineHeight: 1.6, margin: '0 0 18px' }}>
              We sent a 6-digit code to <strong>{email.trim()}</strong>. It can take a minute; check spam too.
            </p>
            <input style={{ ...INPUT, fontSize: 24, letterSpacing: 8, textAlign: 'center' }} inputMode="numeric" autoComplete="one-time-code"
              maxLength={6} placeholder="••••••" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
            {error && <div style={{ fontSize: 13, color: '#b0442e', marginTop: 10 }}>{error}</div>}
            <button type="submit" disabled={code.length < 6 || busy} style={{ ...BTN(code.length === 6 && !busy), marginTop: 14 }}>
              {busy ? 'Checking…' : 'Sign in'}
            </button>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
              <button type="button" onClick={() => { setStep('email'); setCode(''); setError(''); }} style={{ background: 'none', border: 'none', color: '#5a7a5a', fontSize: 13, cursor: 'pointer', fontFamily: FONT }}>← Different email</button>
              <button type="button" disabled={resent} onClick={async () => { await sendMemberCode(); setResent(true); setTimeout(() => setResent(false), 60000); }}
                style={{ background: 'none', border: 'none', color: resent ? '#aaa' : '#5a7a5a', fontSize: 13, cursor: resent ? 'default' : 'pointer', fontFamily: FONT }}>
                {resent ? 'Code sent' : 'Send a new code'}
              </button>
            </div>
          </form>
        )}
      </div>

      <div style={{ width: '100%', maxWidth: 400, padding: '22px 8px 0', fontSize: 12.5, color: '#777', lineHeight: 1.6 }}>
        <strong style={{ color: '#4a5a4a' }}>About WELL.</strong> WELL helps you build steady daily habits across six pillars:
        sleep, movement, nourishment, hydration, mindfulness and connection. A short quiz shapes a plan around your energy,
        rhythm and the time you really have, with goals, routines and gentle meal logging. You can optionally connect Google
        Calendar so WELL can see when you're busy, suggest free slots, and add the habit blocks you schedule.
        <div style={{ marginTop: 10 }}>
          <a href="/privacy" style={{ color: '#5a7a5a', fontWeight: 600 }}>Privacy policy</a>
          <span style={{ color: '#ccc' }}> · </span>
          <a href="/terms" style={{ color: '#5a7a5a', fontWeight: 600 }}>Terms</a>
          <span style={{ color: '#ccc' }}> · </span>
          <a href="/quiz" style={{ color: '#5a7a5a', fontWeight: 600 }}>Take the free quiz</a>
          <span style={{ color: '#ccc' }}> · </span>
          <span>JBEA Studios, Netherlands</span>
        </div>
      </div>
    </div>
  );
}