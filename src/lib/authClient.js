// src/lib/authClient.js — sign-in helpers for the browser.
import { supabase } from './supabase';

export async function getAccessToken() {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch { return null; }
}

export async function authFetch(url, opts = {}) {
  const token = await getAccessToken();
  const headers = { ...(opts.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(url, { ...opts, headers });
}

// Returning members: email me a 6-digit code
export async function sendEmailCode(email) {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { shouldCreateUser: true },
  });
  if (error) throw error;
}

export async function verifyEmailCode(email, code) {
  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: code.trim(),
    type: 'email',
  });
  if (error) throw error;
  return data?.session || null;
}

// New buyers: order email + access code. No email is sent.
// On success the session is created and the quiz is kept for setup.
export async function redeemCode(email, accessCode) {
  const res = await fetch('/api/account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'redeem', email: email.trim().toLowerCase(), accessCode: accessCode.trim() }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(json.error || 'Could not sign you in');
    e.status = res.status;
    throw e;
  }
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: json.token_hash,
    type: 'magiclink',
  });
  if (error) throw error;
  try {
    sessionStorage.setItem('well-redeem', JSON.stringify({
      code: accessCode.trim().toLowerCase(),
      email: json.email,
      quiz: json.quiz || null,
    }));
  } catch {}
  return data?.session || null;
}

export function pendingRedeem() {
  try { return JSON.parse(sessionStorage.getItem('well-redeem') || 'null'); } catch { return null; }
}

export function clearPendingRedeem() {
  try { sessionStorage.removeItem('well-redeem'); } catch {}
}

export async function signOutEverywhere() {
  try { await supabase.auth.signOut(); } catch {}
}

export async function fetchAccount() {
  const res = await authFetch('/api/account');
  if (res.status === 401) return { signedIn: false };
  const json = await res.json().catch(() => ({}));
  return { signedIn: true, ...json };
}

export async function linkAccount(accessCode) {
  const res = await authFetch('/api/account', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'link', accessCode }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(json.error || 'Could not link your account');
    e.status = res.status;
    e.unused = !!json.unused;
    throw e;
  }
  return json;
}

export async function createAccount(profile) {
  const res = await authFetch('/api/account', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'create', ...profile }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(json.error || 'Could not create your account'); e.status = res.status; throw e; }
  return json;
}

export async function checkAccessCode(accessCode) {
  const res = await authFetch('/api/account', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'check', accessCode }),
  });
  const json = await res.json().catch(() => ({}));
  return !!json.valid;
}