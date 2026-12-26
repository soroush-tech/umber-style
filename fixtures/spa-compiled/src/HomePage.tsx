import { ThemeProvider } from '@umber-style/react'
import {
  Button,
  Chip,
  Counted,
  LargeTitle,
  Panel,
  Pulse,
  Tag,
  Title,
  WideButton,
} from './components'
import { Named, Schemed } from './schemed'
import { Sided } from './sided'
import { Viewport } from './viewport'

export function HomePage() {
  return (
    <>
      <Title>Home</Title>
      <Button data-hover>Base</Button>
      <Button data-hover tone="#d7f5dd">
        Props
      </Button>
      <Button data-hover style={{ padding: 20, '&:hover': { opacity: 0.5 } }}>
        Style
      </Button>
      <WideButton data-hover tone="#fbdcdc">
        Wide
      </WideButton>
      <Tag>Tag</Tag>
      <Tag gap={14}>Tag with a gap</Tag>
      <Pulse>Pulse</Pulse>
      <Chip data-hover tone="#fbdcdc">
        Chip
      </Chip>
      <LargeTitle size={36}>Large</LargeTitle>
      <Counted>Counted</Counted>
      <Counted gap={9}>Counted with a gap</Counted>
      <Sided>Sided</Sided>
      <Schemed>Schemed</Schemed>
      <Named>Named</Named>
      <Viewport>Viewport</Viewport>
      <Panel>Root theme</Panel>
      <ThemeProvider theme={{ palette: { primary: '#b3261e' } }}>
        <Panel>Another token</Panel>
        <Button data-hover>Another token</Button>
        <ThemeProvider theme={{ breakpoints: { md: '500px' } }}>
          <Panel>Another breakpoint</Panel>
        </ThemeProvider>
      </ThemeProvider>
    </>
  )
}
