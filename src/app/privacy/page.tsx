import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalPage } from '@/shared/ui/legal/LegalPage'
import { LEGAL_UPDATED, SITE_NAME, SITE_URL } from '@/shared/config/site'

export const metadata: Metadata = {
  title: `Privacy Policy - ${SITE_NAME}`,
  description: `How ${SITE_NAME} collects, uses and protects your personal data.`,
}

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated={LEGAL_UPDATED}>
      <p>
        This policy explains what personal data {SITE_NAME} (&quot;we&quot;, &quot;us&quot;) collects when you
        use {SITE_URL} and our app, why we collect it, and the choices you have. {SITE_NAME} is the
        controller of your personal data under the UK GDPR and the Data Protection Act 2018.
      </p>

      <h2>Data we collect</h2>
      <ul>
        <li><strong>Account details</strong>: your name, email address, password (stored only as a secure hash) and, if you verify it, your phone number.</li>
        <li><strong>Sign-in with Google, Facebook or Microsoft</strong>: if you choose one of these, we receive your account ID with that provider, your name, email address and profile picture. We never receive your password for those services and we do not post anything on your behalf.</li>
        <li><strong>Profile information</strong>: photo, languages, the services and prices you offer, portfolio photos and your area (the outward part of your postcode).</li>
        <li><strong>Orders</strong>: job descriptions, photos, addresses or postcodes, dates, and the responses from masters.</li>
        <li><strong>Messages</strong>: order chat messages, contact details you choose to share with the other party, and messages to our support chat.</li>
        <li><strong>Ratings and reviews</strong> you give or receive.</li>
        <li><strong>Technical data</strong>: IP address, browser type and request logs, kept to run and secure the service.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To create and run your account and let you sign in (contract).</li>
        <li>To connect customers with masters, deliver orders and messages (contract).</li>
        <li>To send service emails and phone verification codes (contract).</li>
        <li>To suggest a work type for your order. This is done by software running on our own servers; your text is not sent to outside AI services (legitimate interests).</li>
        <li>To prevent fraud and abuse and keep the service secure (legitimate interests).</li>
        <li>To comply with the law (legal obligation).</li>
      </ul>
      <p>We do not sell your data, we do not show advertising and we do not use advertising or analytics trackers.</p>

      <h2>Who we share it with</h2>
      <ul>
        <li><strong>Other users</strong>: your public profile, ratings and the order details needed to do the job. Your contact details are shared only when you choose to share them.</li>
        <li><strong>Cloudflare</strong>: delivers and protects our website traffic.</li>
        <li><strong>Resend</strong>: delivers our service emails.</li>
        <li><strong>Google, Facebook (Meta) or Microsoft</strong>: only if you choose to sign in with them.</li>
        <li><strong>OpenStreetMap</strong>: map images are loaded from OpenStreetMap servers, which see your IP address.</li>
        <li>Authorities, where the law requires it.</li>
      </ul>
      <p>Some of these providers may process data outside the UK; where they do, they use safeguards approved under UK law.</p>

      <h2>Cookies and local storage</h2>
      <p>
        We use only what the site needs to work: your browser&apos;s local storage keeps you signed in and
        remembers your support chat, and a short-lived session value protects social sign-in. We do not use
        tracking cookies.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account is open. When you delete your account, we delete or anonymise
        your personal data within 30 days, and it disappears from backups within 90 days. We may keep a
        minimal record where the law requires it.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask to access, correct, delete or receive a copy of your data, to restrict or object to
        how we use it, and to withdraw consent at any time. See{' '}
        <Link href="/data-deletion">how to delete your data</Link>. If you are unhappy with how we handle
        your data, you can complain to the Information Commissioner&apos;s Office at{' '}
        <a href="https://ico.org.uk" target="_blank" rel="noopener noreferrer">ico.org.uk</a>.
      </p>

      <h2>Children</h2>
      <p>The service is not intended for anyone under 18.</p>

      <h2>Contact</h2>
      <p>
        For any privacy question or request, write to us through the support chat (the chat button in the
        bottom-right corner of any page). You do not need to be signed in.
      </p>

      <h2>Changes</h2>
      <p>If we change this policy, we will update the date above and, for significant changes, let you know on the site.</p>
    </LegalPage>
  )
}
