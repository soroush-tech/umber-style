import { readThemeChoices } from '@umber-style/next/cookie'
import { Suspense } from 'react'
import { CookieThemes } from '../../cookie-themes'

// The page of /themes-cookie behind a boundary that waits, so that its providers render in a later piece of
// the stream (#436).
async function Late() {
  await new Promise((resolve) => setTimeout(resolve, 500))
  return <CookieThemes choices={await readThemeChoices()} other="/themes-cookie" />
}

export default function StreamedThemesCookiePage() {
  return (
    <Suspense fallback={<p>waiting</p>}>
      <Late />
    </Suspense>
  )
}
