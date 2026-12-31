'use client'

import '../(client-reference)/setup'
import { ThemesPage } from '@umber-fixtures/shared/themesPage'
import { readThemeChoices } from '@umber-style/next/cookie'
import type { ThemeChoices } from '@umber-style/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

/** What `readThemeChoices` of the build that a client component gets says when it is called. */
function readRefusal(): string {
  try {
    void readThemeChoices()
    return ''
  } catch (error) {
    return (error as Error).message
  }
}

/**
 * The themes page with what the tests of theme cookies need besides it: the choices that the server read,
 * a link to the other route of the group and a button that asks the server for the page again.
 */
export function CookieThemes({ choices, other }: { choices: ThemeChoices; other: string }) {
  const router = useRouter()
  const read = Object.entries(choices)
    .map(([key, name]) => `${key}=${name}`)
    .sort()
    .join(' ')
  return (
    <>
      <p>
        <Link href={other} data-testid="cookie-navigate">
          {other}
        </Link>{' '}
        <button type="button" data-testid="cookie-refresh" onClick={() => router.refresh()}>
          refresh
        </button>{' '}
        <code data-testid="cookie-read">{read}</code>
      </p>
      <p data-testid="cookie-client">{readRefusal()}</p>
      <ThemesPage choices={choices} />
    </>
  )
}
