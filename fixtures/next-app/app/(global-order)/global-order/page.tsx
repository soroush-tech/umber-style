import { Global } from '@umber-fixtures/shared/style'
import { ClientWordSpacing } from '../client'

// `color` and `wordSpacing` are set by client components too; `letterSpacing` by this one alone.
export default function GlobalOrderPage() {
  return (
    <main data-testid="page-global-order">
      <Global
        styles={{ body: { color: 'rgb(200, 0, 0)', letterSpacing: '3px', wordSpacing: '1px' } }}
      />
      <ClientWordSpacing />
    </main>
  )
}
