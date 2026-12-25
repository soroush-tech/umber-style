import { Direction, styled } from '@umber-style/react'
import { dir, keep } from '@umber-style/rtl'
import { useState } from 'react'
import { Box, Button, Label, Row, Section } from '../ui'

const Note = styled('div', { name: 'Note' })(({ theme }) => ({
  position: 'relative',
  textAlign: 'left',
  marginLeft: 8,
  paddingLeft: theme.space[5],
  paddingRight: theme.space[8],
  paddingBlock: theme.space[3],
  borderLeft: `6px solid ${theme.palette.primary}`,
  borderRadius: '0 16px 16px 0',
  backgroundColor: theme.palette.surface,
  boxShadow: '6px 4px 0 rgba(0, 0, 0, 0.12)',
}))

const Arrow = styled('span')({
  display: 'inline-block',
  translate: dir({ ltr: '6px', rtl: '-6px' }),
  scale: dir({ ltr: '1 1', rtl: '-1 1' }),
})
const Pinned = styled('span')(({ theme }) => ({
  position: 'absolute',
  top: 6,
  left: keep('auto'),
  right: keep('10px'),
  fontSize: theme.fontSizes.xs,
  color: theme.palette.muted,
}))

const directions = ['ltr', 'rtl'] as const

export function Rtl() {
  const [direction, setDirection] = useState<(typeof directions)[number]>('ltr')
  return (
    <Section
      id="rtl"
      title="Right to left"
      caption="The rtl() plugin mirrors margins, padding, borders, corners and shadows under :dir(). dir() gives a value per direction, keep() never flips."
    >
      <Row>
        {directions.map((value) => (
          <Button
            key={value}
            aria-pressed={direction === value}
            data-dir={value}
            onClick={() => setDirection(value)}
          >
            {value}
          </Button>
        ))}
      </Row>
      <Box>
        <Direction dir={direction}>
          <Note>
            margin-left, border-left, text-align: left <Arrow>&rarr;</Arrow>
            <Pinned>keep(): right</Pinned>
          </Note>
          <Box as="div">
            <Direction dir="ltr">
              <Label>Direction dir="ltr" island</Label>
              <Note>never mirrored in here</Note>
            </Direction>
          </Box>
        </Direction>
      </Box>
    </Section>
  )
}
