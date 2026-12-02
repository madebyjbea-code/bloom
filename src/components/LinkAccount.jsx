'use client';
// Shown after sign-in when this email isn't connected to a WELL account yet:
// existing members enter their access code once; new members start the quiz.
import { useState } from 'react';
import { linkAccount, signOutEverywhere } from '../lib/authClient';

const FONT = 'DM Sans, sans-serif';

export default function LinkAccount({ email, onLinked, onNew }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function link(e) {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true); setError('');
    try { onLinked(await linkAccount(code)); }
    catch (err) { setError(err.message); }
    setBusy(false);
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f7f3ed', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, fontFamily: FONT }}>
      <div style={{ width: '100%', maxWidth: 400, background: 'white', borderRadius: 24, padding: '30px 26px', boxShadow: '0 10px 40px rgba(40,60,40,0.08)' }}>
        <h1 style={{ fontFamily: 'Instrument Serif, serif', fontWeight: 400, fontSize: 26, margin: '0 0 6px' }}>You&apos;re signed in 🌱</h1>
        <p style={{ fontSize: 13.5, color: '#666', lineHeight: 1.6, margin: '0 0 20px' }}>{email ? <>As <strong>{email}</strong>. </> : null}Is this your first time, or are you already a member?</p>

        <button onClick={onNew} style={{ width: '100%', padding: 14, borderRadius: 14, border: 'none', background: '#2d5a2d', color: 'white', fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: FONT, marginBottom: 18 }}>
          I&apos;m new: start the quiz
        </button>

        <form onSubmit={link} style={{ borderTop: '1px solid #eee', paddingTop: 18 }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, color: '#2a2a2a', marginBottom: 4 }}>Already a member?</div>
          <div style={{ fontSize: 12.5, color: '#888', marginBottom: 10 }}>Enter your access code once to connect your account to this email.</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Access code" autoCapitalize="none"
              style={{ flex: 1, minWidth: 0, padding: '12px 14px', borderRadius: 12, border: '1.5px solid #d8d2c8', fontSize: 15, fontFamily: FONT }} />
            <button type="submit" disabled={!code.trim() || busy} style={{ padding: '0 18px', borderRadius: 12, border: '1.5px solid #b5ceb5', background: '#f3f8f3', color: '#3a6a3a', fontWeight: 600, cursor: 'pointer', fontFamily: FONT }}>{busy ? '…' : 'Connect'}</button>
          </div>
          {error && <div style={{ fontSize: 13, color: '#b0442e', marginTop: 10, lineHeight: 1.5 }}>{error}</div>}
        </form>

        <button onClick={async () => { await signOutEverywhere(); window.location.reload(); }} style={{ marginTop: 18, background: 'none', border: 'none', color: '#999', fontSize: 12.5, cursor: 'pointer', fontFamily: FONT }}>Use a different email</button>
      </div>
    </div>
  );
}
