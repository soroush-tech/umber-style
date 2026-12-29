'use client'

import { useSelectTheme } from '@umber-style/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { styled, type themes } from './style'
import { Button, Row } from './ui'

const Bar = styled('nav')(({ theme }) => ({
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  gap: theme.space[3],
  maxWidth: 920,
  marginInline: 'auto',
  padding: `${theme.space[5]} ${theme.space[5]} 0`,
}))

const Tab = styled(Link)(({ theme }) => ({
  color: theme.palette.text,
  textDecoration: 'none',
  fontWeight: 600,
  padding: '6px 14px',
  borderRadius: theme.radii.full,
  '&:hover': { backgroundColor: theme.palette.sunken },
  '&[aria-current="page"]': {
    backgroundColor: theme.palette.primary,
    color: theme.palette.onPrimary,
  },
}))

const pages = [
  ['/', 'Home'],
  ['/components', 'Components'],
] as const

export function Nav() {
  const path = usePathname()
  // The names are known once the page is mounted; `Row` keeps their space until then.
  const [current, setTheme, names] = useSelectTheme<typeof themes>()
  return (
    <Bar>
      <Row>
        {pages.map(([href, label]) => (
          <Tab key={href} href={href} aria-current={path === href ? 'page' : undefined}>
            {label}
          </Tab>
        ))}
      </Row>
      <Row role="group" aria-label="theme">
        {names.map((name) => (
          <Button key={name} aria-pressed={current === name} onClick={() => setTheme(name)}>
            {name}
          </Button>
        ))}
      </Row>
    </Bar>
  )
}
