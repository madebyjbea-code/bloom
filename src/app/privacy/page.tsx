// src/app/privacy/page.tsx — Privacy Policy & GDPR rights
//
// Written to cover GDPR and Google's OAuth verification (Google API Services
// User Data Policy, incl. the Limited Use disclosure). Keep it in step with
// the app: if you add a provider or start collecting something new, add it here
// and change LAST_UPDATED.
//
// Contact email: set NEXT_PUBLIC_CONTACT_EMAIL in Vercel to an inbox you read.

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy · WELL',
  description: 'How WELL by JBEA Studios collects, uses and protects your data, including Google Calendar data.',
};

const LAST_UPDATED = '26 November 2026';
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';

const S = {
  page: { maxWidth: 780, margin: '0 auto', padding: '40px 20px 60px', fontFamily: 'DM Sans, sans-serif', color: '#444' } as const,
  h1: { fontFamily: 'Instrument Serif, serif', fontSize: 34, fontWeight: 400, margin: '0 0 6px', color: '#1a1a1a' } as const,
  h2: { fontSize: 19, fontWeight: 700, color: '#2a2a2a', margin: '36px 0 10px' } as const,
  h3: { fontSize: 15, fontWeight: 700, color: '#2a2a2a', margin: '18px 0 6px' } as const,
  p: { lineHeight: 1.65, margin: '0 0 10px', fontSize: 15 } as const,
  ul: { lineHeight: 1.7, paddingLeft: 20, margin: '0 0 10px', fontSize: 15 } as const,
  box: { background: '#f7f3ed', borderLeft: '4px solid #8aad8a', borderRadius: 12, padding: '14px 18px', margin: '18px 0' } as const,
  a: { color: '#3a6a3a', fontWeight: 600 } as const,
};

function Contact() {
  return CONTACT_EMAIL
    ? <a style={S.a} href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
    : <a style={S.a} href="https://instagram.com/byjbea">@byjbea on Instagram</a>;
}

export default function PrivacyPage() {
  return (
    <main style={S.page}>
      <h1 style={S.h1}>Privacy Policy</h1>
      <p style={{ ...S.p, color: '#888', fontSize: 13 }}>WELL by JBEA Studios · Last updated {LAST_UPDATED}</p>

      <div style={S.box}>
        <p style={{ ...S.p, margin: 0 }}>
          <strong>The short version:</strong> we collect what WELL needs to build and run your plan, nothing more.
          We never sell your data, never use it for advertising, and never share your habit, food or calendar data
          with anyone except the service providers listed below that run the app. You can delete everything yourself, any time.
        </p>
      </div>

      {/* ── 1 ── */}
      <h2 style={S.h2}>1. Who we are</h2>
      <p style={S.p}>
        WELL is a wellness habit app made by <strong>JBEA Studios</strong>, a sole proprietorship
        run by Jessica (J Bea) in the Netherlands, registered with the Dutch Chamber of Commerce (KVK) under number 95760415.
        JBEA Studios is the data controller for the personal data described here.
      </p>
      <p style={S.p}>Questions or requests: <Contact />. We reply within 7 days and handle formal GDPR requests within one month.</p>

      {/* ── 2 ── */}
      <h2 style={S.h2}>2. What we collect and why</h2>

      <h3 style={S.h3}>Your account</h3>
      <ul style={S.ul}>
        <li><strong>Email address</strong>: to sign you in with a one-time code and to contact you about your account.</li>
        <li><strong>Name, companion/avatar choices, access code</strong>: to set up your account and link it to your purchase.</li>
        <li>Legal basis: performance of our contract with you (GDPR art. 6(1)(b)).</li>
      </ul>

      <h3 style={S.h3}>Your quiz and plan</h3>
      <ul style={S.ul}>
        <li><strong>Quiz answers</strong> (energy, routine, sleep timing, how each pillar feels, how much time you have, work or study rhythm, who you care for) and the result we calculate from them: to build your plan. Basis: contract.</li>
        <li><strong>Optional life-circumstance answers</strong> (for example health limits or budget): only if you tick the consent box, used only to make your plan realistic, never shown to anyone. Because these can reveal health information, the basis is your <strong>explicit consent</strong> (art. 9(2)(a)). You can skip them, and withdraw at any time in <em>Settings → Your Data & Privacy</em>.</li>
        <li><strong>Public quiz</strong> (taken before joining): your name, email and result, so we can email you your result. Newsletter emails only if you tick that box (consent). If you don't join, we delete this after 12 months.</li>
        <li><strong>Quiz steps reached</strong>: an anonymous count of which quiz screens are reached, to improve the quiz. It isn't linked to your name.</li>
      </ul>

      <h3 style={S.h3}>What you log in the app</h3>
      <ul style={S.ul}>
        <li>Habits and habits you're breaking, goals and their steps, routines, sleep logs, check-ins, reflections, Green Energy pledges, community posts, coins and companion progress. Basis: contract.</li>
        <li><strong>Meals</strong> you log in Nourish. If you type a meal, the text is sent to our AI provider to estimate what's in it (see section 4). Your Nourish view settings and diet choices are stored <strong>only on your device</strong>.</li>
        <li>Wellness data can be sensitive. We use it only to show you your own progress and plan. We do not make medical diagnoses, and WELL is not medical advice.</li>
      </ul>

      <h3 style={S.h3}>Reminders</h3>
      <ul style={S.ul}>
        <li>If you turn on notifications, OneSignal receives a device push token so we can send reminders. Basis: consent. Turn it off any time in your device or app settings.</li>
      </ul>

      {/* ── 3 ── Google */}
      <h2 style={S.h2}>3. Google Calendar</h2>
      <p style={S.p}>
        Connecting a calendar is optional. If you connect Google Calendar, WELL asks Google for two permissions:
      </p>
      <ul style={S.ul}>
        <li><strong>See your calendar events</strong> (<code>calendar.readonly</code>): WELL reads the start and end times (and titles) of your events for the days you open in the Planner, so it can show your day and suggest free slots for habits.</li>
        <li><strong>Add and remove events</strong> (<code>calendar.events</code>): only when you choose to schedule a habit block, WELL creates that one event in your calendar, and removes it if you delete the block in WELL. WELL never edits or deletes events it didn't create.</li>
      </ul>
      <p style={S.p}>
        <strong>What we store:</strong> only the access tokens Google gives us, so the connection keeps working. Your calendar
        events are fetched when you view the Planner and shown to you; they are not saved in our database, not used to build
        profiles, and never used for advertising.
      </p>
      <p style={S.p}>
        <strong>Who sees it:</strong> no one but you. Google user data is not sold, not shared with third parties, not used to
        train AI models, and not read by people, except where you ask us to help with a problem and give permission, where
        it's needed for security, or where the law requires it.
      </p>
      <p style={S.p}>
        <strong>How to disconnect:</strong> tap <em>Disconnect</em> next to "Calendar connected" in the Planner. WELL then
        asks Google to cancel its access and deletes the tokens. You can also remove WELL at{' '}
        <a style={S.a} href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>.
        Deleting your WELL account does both automatically.
      </p>
      <div style={S.box}>
        <p style={{ ...S.p, margin: 0 }}>
          WELL’s use and transfer to any other app of information received from Google APIs will adhere to the{' '}
          <a style={S.a} href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>,
          including the Limited Use requirements.
        </p>
      </div>
      <p style={S.p}>
        If you paste a calendar link (iCal) instead, we store that link so we can read your busy times, and delete it when
        you disconnect or delete your account.
      </p>

      {/* ── 4 ── */}
      <h2 style={S.h2}>4. Who helps us run WELL</h2>
      <p style={S.p}>We use these service providers (processors). Each only gets what it needs, under a data processing agreement:</p>
      <ul style={S.ul}>
        <li><strong>Supabase</strong>: database and sign-in. Stores your account and app data.</li>
        <li><strong>Vercel</strong>: hosts the app.</li>
        <li><strong>Resend</strong>: sends sign-in codes and quiz-result emails (gets your email address).</li>
        <li><strong>Anthropic</strong>: estimates the contents of meals you type in Nourish. It receives only the meal text, not your name or email, and doesn't use it to train its models.</li>
        <li><strong>OneSignal</strong>: push reminders (device token only).</li>
        <li><strong>Google</strong>: only if you connect Google Calendar (see section 3).</li>
        <li><strong>Shopify</strong> (and the tools that send your access code after purchase): handle payment and your order details. Shopify has its own privacy policy; we never see your card details.</li>
      </ul>
      <p style={S.p}>
        Some providers are based in or use servers outside the EU (for example in the US). Where that happens, transfers are
        protected by the EU-US Data Privacy Framework or the EU Standard Contractual Clauses.
      </p>

      {/* ── 5 ── */}
      <h2 style={S.h2}>5. How long we keep it</h2>
      <ul style={S.ul}>
        <li>Your account data: as long as you have an account. If you delete your account, it's removed straight away (backups roll over within 30 days).</li>
        <li>Public quiz results from people who don't join: 12 months.</li>
        <li>Order records: as long as Dutch tax law requires (7 years), kept by Shopify and in our bookkeeping, not in the app.</li>
      </ul>

      {/* ── 6 ── */}
      <h2 style={S.h2}>6. Your rights</h2>
      <ul style={S.ul}>
        <li><strong>See and correct</strong> your data: most of it is visible and editable in the app; retake the quiz any time.</li>
        <li><strong>Get a copy</strong> (access and portability): email us and we'll send your data as a file within one month.</li>
        <li><strong>Delete everything</strong>: <em>Settings → Delete My Data</em>. This removes your account, logs, posts, quiz answers and calendar connection, and can't be undone.</li>
        <li><strong>Withdraw consent</strong> (life-circumstance answers, newsletter, notifications, calendar) at any time, without affecting anything done before.</li>
        <li><strong>Object or restrict</strong> how we use your data: email us.</li>
        <li><strong>Complain</strong> to the Dutch data protection authority,{' '}
          <a style={S.a} href="https://autoriteitpersoonsgegevens.nl">Autoriteit Persoonsgegevens</a>, or the one where you live.
        </li>
      </ul>

      {/* ── 7 ── */}
      <h2 style={S.h2}>7. Security</h2>
      <p style={S.p}>
        You sign in with a one-time code sent to your email, so there's no password to leak. All traffic is encrypted (HTTPS),
        data is encrypted at rest, and database rules make sure each member can only reach their own data. Only the founder
        can access the admin tools.
      </p>

      {/* ── 8 ── */}
      <h2 style={S.h2}>8. Age</h2>
      <p style={S.p}>WELL is for people aged 16 and over. We don't knowingly collect data from anyone younger; if you think we have, contact us and we'll delete it.</p>

      {/* ── 9 ── */}
      <h2 style={S.h2}>9. Cookies and on-device storage</h2>
      <p style={S.p}>
        We don't use advertising or tracking cookies. WELL saves some things on your device (local storage) so the app works
        and stays fast: your sign-in session, preferences, Nourish settings and quiz progress. Deleting your account in
        the app clears it; you can also clear it any time in your browser settings.
      </p>

      {/* ── 10 ── */}
      <h2 style={S.h2}>10. Changes</h2>
      <p style={S.p}>If we change this policy in a way that matters, we'll tell you in the app before it applies. The date at the top always shows the latest version.</p>

      <div style={{ textAlign: 'center', marginTop: 50, paddingTop: 20, borderTop: '1px solid #e8e4de' }}>
        <a href="/terms" style={{ color: '#8aad8a', textDecoration: 'none', fontSize: 14, fontWeight: 600, marginRight: 18 }}>Terms of Service</a>
        <a href="/" style={{ color: '#8aad8a', textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>← Back to WELL</a>
      </div>
    </main>
  );
}
