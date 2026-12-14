// src/app/terms/page.tsx — Terms of Service
//
// Plain-language terms for WELL, including what a founding membership includes
// and the refund rules. Keep it in step with the sales page on jbeastudios.com:
// if the offer changes, change it here too and update LAST_UPDATED.
//
// Contact email: set NEXT_PUBLIC_CONTACT_EMAIL in Vercel (same as the privacy page).

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service · WELL',
  description: 'The terms for using WELL by JBEA Studios, including founding memberships and refunds.',
};

const LAST_UPDATED = '14 December 2026';
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';

const S = {
  page: { maxWidth: 780, margin: '0 auto', padding: '40px 20px 60px', fontFamily: 'DM Sans, sans-serif', color: '#444' } as const,
  h1: { fontFamily: 'Instrument Serif, serif', fontSize: 34, fontWeight: 400, margin: '0 0 6px', color: '#1a1a1a' } as const,
  h2: { fontSize: 19, fontWeight: 700, color: '#2a2a2a', margin: '36px 0 10px' } as const,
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

export default function TermsPage() {
  return (
    <main style={S.page}>
      <h1 style={S.h1}>Terms of Service</h1>
      <p style={{ ...S.p, color: '#888', fontSize: 13 }}>WELL by JBEA Studios · Last updated {LAST_UPDATED}</p>

      <div style={S.box}>
        <p style={{ ...S.p, margin: 0 }}>
          <strong>The short version:</strong> a founding membership is a one-time payment for ongoing access to WELL,
          with no subscription. Because you get access straight away, purchases are not refundable. WELL supports healthy habits
          but is not medical advice. Be kind in the community.
        </p>
      </div>

      <h2 style={S.h2}>1. Who we are</h2>
      <p style={S.p}>
        WELL is made by <strong>JBEA Studios</strong>, a sole proprietorship in the Netherlands, registered with the Dutch
        Chamber of Commerce (KVK) under number 95760415. Questions: <Contact />.
      </p>
      <p style={S.p}>
        By creating an account or using WELL, you agree to these terms and to our{' '}
        <a style={S.a} href="/privacy">Privacy Policy</a>. You need to be 16 or older to use WELL.
      </p>

      <h2 style={S.h2}>2. Founding membership</h2>
      <ul style={S.ul}>
        <li>You buy a founding membership once, through our shop on jbeastudios.com (run on Shopify). There is no subscription and nothing renews.</li>
        <li>After purchase you get an access code by email. It connects one WELL account to your purchase, using the email address you bought with. Please don't share it.</li>
        <li>Your membership gives you the full WELL app for as long as we offer WELL, including features we add later that are part of the core app, at no extra cost.</li>
        <li>WELL is still growing. Some features are in early access and may change, and some (such as calendar planning) unlock once they're ready for everyone. We'll always tell you what's live and what's coming.</li>
        <li>Paid extras, such as 1:1 coaching, may be offered separately. Anything included with your membership is stated on the page where you bought it.</li>
      </ul>

      <h2 style={S.h2}>3. No refunds</h2>
      <p style={S.p}>
        WELL is a digital product that you can use as soon as your access code arrives. When you buy, you ask us to give you
        access straight away and you agree that, once you have it, you lose the 14-day right of withdrawal that normally
        applies to online purchases in the EU. For that reason, founding memberships are <strong>not refundable</strong>.
      </p>
      <p style={S.p}>
        This doesn't affect your legal rights if WELL doesn't work as described. If something is wrong, contact us and we'll
        fix it, or put it right in another way the law requires.
      </p>

      <h2 style={S.h2}>4. Not medical advice</h2>
      <p style={S.p}>
        WELL offers general wellness guidance: habits, routines, sleep, movement, food logging and reflection. It is not a
        medical device and does not diagnose, treat or replace care from a doctor, dietitian or mental health professional.
        Nutrition figures are estimates. Talk to a professional before making big changes to your diet, exercise or sleep,
        especially if you're pregnant, have a health condition or have a history of disordered eating. If you're in crisis,
        contact your local emergency number.
      </p>

      <h2 style={S.h2}>5. Your account and content</h2>
      <ul style={S.ul}>
        <li>Keep access to your email safe: that's how you sign in.</li>
        <li>What you log and write in WELL stays yours. You give us permission to store and process it only to run WELL for you, as described in the <a style={S.a} href="/privacy">Privacy Policy</a>.</li>
        <li>In the community, be respectful. No harassment, hate, spam, sharing other people's private information, or promoting harmful practices such as extreme dieting. We may remove posts or close accounts that break these rules.</li>
        <li>Don't try to break, copy, resell or overload the app, or get into other people's data.</li>
      </ul>

      <h2 style={S.h2}>6. Connected services</h2>
      <p style={S.p}>
        If you connect Google Calendar or turn on notifications, those services' own terms also apply. You can disconnect them
        at any time. See the <a style={S.a} href="/privacy">Privacy Policy</a> for exactly what we access.
      </p>

      <h2 style={S.h2}>7. Availability and changes</h2>
      <ul style={S.ul}>
        <li>We work to keep WELL running smoothly, but it may sometimes be unavailable for updates or outages.</li>
        <li>We may improve or change features over time. We won't take away the core app you paid for while WELL is offered.</li>
        <li>If we ever close WELL, we'll tell members at least 30 days ahead and help you download your data.</li>
      </ul>

      <h2 style={S.h2}>8. Ending your account</h2>
      <p style={S.p}>
        You can delete your account and all your data at any time in <em>Settings → Delete My Data</em>. We may suspend or
        close an account that seriously or repeatedly breaks these terms, and will tell you why.
      </p>

      <h2 style={S.h2}>9. Liability</h2>
      <p style={S.p}>
        We're responsible for providing WELL with reasonable care. To the extent the law allows, we're not liable for indirect
        losses, or for health decisions you make based on the app. Our total liability is limited to the amount you paid for
        WELL. Nothing in these terms limits rights you have under consumer law that can't be limited.
      </p>

      <h2 style={S.h2}>10. Law and disputes</h2>
      <p style={S.p}>
        Dutch law applies to these terms. If something goes wrong, please contact us first and we'll do our best to sort it out.
        If you live in another EU country, you keep the protection of your own country's consumer law and can bring a claim there.
      </p>

      <h2 style={S.h2}>11. Changes to these terms</h2>
      <p style={S.p}>
        If we change these terms in a way that matters, we'll tell you in the app before the change applies. The date at the
        top always shows the latest version.
      </p>

      <div style={{ textAlign: 'center', marginTop: 50, paddingTop: 20, borderTop: '1px solid #e8e4de' }}>
        <a href="/" style={{ color: '#8aad8a', textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>← Back to WELL</a>
      </div>
    </main>
  );
}
