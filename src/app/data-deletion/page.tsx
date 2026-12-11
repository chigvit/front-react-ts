import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalPage } from '@/shared/ui/legal/LegalPage'
import { LEGAL_UPDATED, SITE_NAME } from '@/shared/config/site'

export const metadata: Metadata = {
  title: `Delete your data - ${SITE_NAME}`,
  description: `How to delete your ${SITE_NAME} account and personal data.`,
}

export default function DataDeletionPage() {
  return (
    <LegalPage title="Delete your account and data" updated={LEGAL_UPDATED}>
      <p>You can ask us to delete your {SITE_NAME} account and all personal data linked to it at any time, including data we received when you signed in with Google, Facebook or Microsoft.</p>

      <h2>How to request deletion</h2>
      <ul>
        <li>Open the support chat (the chat button in the bottom-right corner of any page). Signing in first is best, because it lets us confirm the request comes from you.</li>
        <li>Write &quot;Please delete my account&quot; and the email address of your account.</li>
        <li>We may ask you to confirm the request from that email address.</li>
      </ul>

      <h2>What happens next</h2>
      <ul>
        <li>We delete your account, profile, photos, orders, messages and sign-in links within 30 days and confirm when it is done.</li>
        <li>Reviews you left for others are anonymised rather than removed, so other users&apos; ratings stay accurate.</li>
        <li>Copies in our backups are removed within 90 days.</li>
      </ul>

      <h2>Signed in with Facebook, Google or Microsoft?</h2>
      <p>
        Deleting your {SITE_NAME} account removes the data we hold. You can also remove our access from the
        provider side: on Facebook go to Settings &amp; privacy → Settings → Apps and websites; for Google
        visit myaccount.google.com/connections; for Microsoft visit account.live.com/consent/Manage.
      </p>

      <p>More details are in our <Link href="/privacy">Privacy Policy</Link>.</p>
    </LegalPage>
  )
}
