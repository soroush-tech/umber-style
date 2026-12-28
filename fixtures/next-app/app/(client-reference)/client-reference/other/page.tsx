import Link from 'next/link'

// Where a client-side navigation to the page starts: nothing of the button is on it.
export default function ClientReferenceStartPage() {
  return (
    <Link href="/client-reference" data-testid="link-client-reference">
      Client reference
    </Link>
  )
}
