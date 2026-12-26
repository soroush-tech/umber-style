import Link from 'next/link'
import { Interactive } from './Interactive'
import { edge, Outside } from './outside'

export function HomePage({ other }: { other: string }) {
  return (
    <main>
      <Link href={other}>To other</Link>
      <Interactive />
      <Outside className={edge}>Outside</Outside>
      <Outside data-hover gap={9}>
        Outside with a gap
      </Outside>
    </main>
  )
}
