import { Loose } from '../../../kit/loose'

// Rendered for each request, in a process that has rendered the compiled component of the same class.
export const dynamic = 'force-dynamic'

export default function Page() {
  return (
    <main>
      <Loose>
        <span>One</span>
        <span>Two</span>
      </Loose>
    </main>
  )
}
