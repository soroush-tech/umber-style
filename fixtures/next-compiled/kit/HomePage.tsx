import Link from 'next/link'
import { edge, Framed, Inside } from './framed'
import { Interactive } from './Interactive'
import { Outside } from './outside'

export function HomePage({ other }: { other: string }) {
  return (
    <main>
      <Link href={other}>To other</Link>
      <Interactive />
      <Framed className={edge}>
        Framed with <Inside>text inside</Inside>
      </Framed>
      <Outside>Outside</Outside>
      <Outside data-hover gap={9}>
        Outside with a gap
      </Outside>
    </main>
  )
}
