import { ThemesPage } from '@umber-fixtures/shared/themesPage'

// The four cases of theme switching (#175): the page is a client component with its own outermost
// provider, shared with the Vike fixture.
export default function Page() {
  return <ThemesPage />
}
