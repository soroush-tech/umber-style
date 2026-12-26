import { ThemeProvider } from '@umber-style/react'
import { Button, Panel, Pulse, Tag, Title, WideButton } from './components'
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
