import { styled } from '@umber-style/react'
import { Section } from '../ui'

const List = styled('ul')(({ theme }) => ({
  margin: 0,
  paddingLeft: theme.space[5],
  display: 'grid',
  gap: theme.space[2],
}))

const items = [
  [
    'Server rendering',
    'ThemeScript, extractPageStyles, server components and hydration need a server. index.html carries the text of themeScript() instead.',
  ],
  [
    'React Native and react-hybrid',
    'useLayoutTransition, useScrollProgress, useTimelineProgress and the hybrid hooks run on a phone; on the web they add nothing to show.',
  ],
  ['Vue', 'The composables of @umber-style/vue and @umber-style/motion/vue need Vue.'],
  [
    'CacheProvider and createStyle',
    'A second engine or cache (an iframe, a shadow root, a prefix of its own) is not set up here; this page uses the default style.',
  ],
  [
    'observeInView',
    'For a root of your own (an iframe or a shadow root); the page itself needs no call.',
  ],
  ['startManualClock', 'A clock for tests.'],
]

export function NotShown() {
  return (
    <Section
      id="not-shown"
      title="Not shown here"
      caption="Documented, but not part of a client-only web page."
    >
      <List>
        {items.map(([name, reason]) => (
          <li key={name}>
            <strong>{name}:</strong> {reason}
          </li>
        ))}
      </List>
    </Section>
  )
}
