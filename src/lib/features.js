// src/lib/features.js
// Beta features: visible to the admin account in the live app, hidden from
// everyone else until you flip them on. One place to manage what's "not ready".
//
// To launch a feature for everyone: set its `everyone` to true (or set the
// matching NEXT_PUBLIC_ENABLE_* env var to "true" in Vercel and redeploy).

export const ADMIN_USER_ID = '3f5a0efe-6932-4821-b7fa-334a8f0bffc3';

const FEATURES = {
  // Calendar connection, Planner tab, "find time" prompt on Home.
  // Keep admin-only until Google verification is approved.
  scheduling: { everyone: process.env.NEXT_PUBLIC_ENABLE_SCHEDULING === 'true' },
  // Courses & Coaching tab (programs, 1:1 waitlist). Admin-only until the
  // Winter Reset launch.
  programs:   { everyone: process.env.NEXT_PUBLIC_ENABLE_PROGRAMS === 'true' },
};

export function canUse(feature, userId) {
  const f = FEATURES[feature];
  if (!f) return false;
  return f.everyone || userId === ADMIN_USER_ID;
}

// True when the admin is seeing something regular members can't — used to
// show a small "beta" label so you never forget it's hidden from others.
export function isBetaFor(feature, userId) {
  const f = FEATURES[feature];
  return !!f && !f.everyone && userId === ADMIN_USER_ID;
}
