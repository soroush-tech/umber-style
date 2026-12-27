'use client'

import type { ThemeRefs } from '@umber-style/react'
import { useState } from 'react'
import { type AppTheme, styled } from '../style'
import { Button, Row } from '../ui'

type Refs = ThemeRefs<AppTheme>

const variants = {
  solid: (theme: Refs) => ({
    backgroundColor: theme.palette.primary,
    color: theme.palette.onPrimary,
  }),
  outline: (theme: Refs) => ({ borderColor: theme.palette.primary, color: theme.palette.primary }),
  ghost: () => ({ borderColor: 'transparent', backgroundColor: 'transparent' }),
}

const sizes = {
  sm: { padding: '2px 10px' },
  md: {},
  lg: { padding: '12px 24px', fontSize: '1rem' },
}

const variantNames = ['solid', 'outline', 'ghost'] as const
const sizeNames = ['sm', 'md', 'lg'] as const

// `variant` and `sizing` are not HTML attributes, so they do not reach the element.
const Variant = styled(Button, { name: 'Variant' })<{
  variant: keyof typeof variants
  sizing: keyof typeof sizes
}>(
  ({ theme, variant }) => variants[variant](theme),
  ({ sizing }) => sizes[sizing]
)

export function Variants() {
  const [sizing, setSizing] = useState<keyof typeof sizes>('md')
  return (
    <>
      <Row>
        {sizeNames.map((name) => (
          <Button key={name} aria-pressed={sizing === name} onClick={() => setSizing(name)}>
            {name}
          </Button>
        ))}
      </Row>
      <Row>
        {variantNames.map((name) => (
          <Variant key={name} variant={name} sizing={sizing}>
            {name}
          </Variant>
        ))}
      </Row>
    </>
  )
}
