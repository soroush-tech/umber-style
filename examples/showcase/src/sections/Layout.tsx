import { transition } from '@umber-style/motion'
import { styled } from '@umber-style/react'
import { useState } from 'react'
import { Box, Button, Label, Row, Section, Stack } from '../ui'

const Shell = styled('div', { name: 'Shell' })(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: '200px 1fr',
  ...transition({ property: 'grid-template-columns', duration: theme.motion.duration.base }),
  '&[data-collapsed]': { gridTemplateColumns: '56px 1fr' },
  border: `1px solid ${theme.palette.border}`,
  borderRadius: theme.radii.md,
  overflow: 'hidden',
}))
const Rail = styled('nav')(({ theme }) => ({
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  backgroundColor: theme.palette.sunken,
  padding: theme.space[3],
  display: 'grid',
  alignContent: 'start',
  gap: theme.space[3],
}))
const Content = styled('div')(({ theme }) => ({ padding: theme.space[4], minWidth: 0 }))

const Track = styled('div')({
  display: 'grid',
  gridTemplateRows: '0fr',
  ...transition({ property: 'grid-template-rows', duration: 250 }),
  '&[data-open]': { gridTemplateRows: '1fr' },
})
const Clip = styled('div')({ minHeight: 0, overflow: 'hidden' })

export function Layout() {
  const [isCollapsed, setCollapsed] = useState(false)
  const [isOpen, setOpen] = useState(false)
  return (
    <Section
      id="layout"
      title="A size that pushes content"
      caption="Transition the grid tracks of the parent: a push sidebar (columns) and a collapse (0fr to 1fr), with no measured height."
    >
      <Row>
        <Button
          aria-pressed={isCollapsed}
          data-testid="sidebar"
          onClick={() => setCollapsed(!isCollapsed)}
        >
          collapse sidebar
        </Button>
      </Row>
      <Shell data-collapsed={isCollapsed || undefined}>
        <Rail>
          <span>&#9776; Navigation</span>
          <span>&#9733; Favourites</span>
          <span>&#9881; Settings</span>
        </Rail>
        <Content>
          The content column takes the rest of the width, and re-wraps as the rail moves.
        </Content>
      </Shell>
      <Stack gap={0}>
        <Row>
          <Button aria-expanded={isOpen} data-testid="collapse" onClick={() => setOpen(!isOpen)}>
            {isOpen ? 'close' : 'open'} section
          </Button>
        </Row>
        <Track data-open={isOpen || undefined}>
          <Clip inert={!isOpen}>
            <Box>
              Content of any height.
              <br />
              Nothing is measured.
              <br />
              inert keeps it out of the tab order while closed.
            </Box>
          </Clip>
        </Track>
        <Label>what follows moves with it</Label>
      </Stack>
    </Section>
  )
}
