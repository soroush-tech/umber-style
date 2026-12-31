import { readThemeChoices } from '@umber-style/next/cookie'
import type { ReactNode } from 'react'

export default async function ReadingLayout({ children }: { children: ReactNode }) {
  await readThemeChoices()
  return children
}
