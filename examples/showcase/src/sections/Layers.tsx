import { Global, StyleSheet, styled } from '@umber-style/react'
import { useState } from 'react'
import { Button, Code, Row, Section, Stack } from '../ui'

const Target = styled('button', { name: 'LayerTarget' })(({ theme }) => ({
  font: 'inherit',
  alignSelf: 'flex-start',
  padding: '10px 18px',
  borderRadius: theme.radii.sm,
  border: 0,
  backgroundColor: theme.palette.sunken,
  color: theme.palette.text,
  '&:hover': { backgroundColor: theme.palette.primary, color: theme.palette.onPrimary },
}))

const app = StyleSheet.create({ override: { backgroundColor: 'darkslateblue', color: 'white' } })

export function Layers() {
  const [hasOverride, setOverride] = useState(true)
  return (
    <Section
      id="layers"
      title="Cascade layers"
      caption="theme, global, components, overrides: a later layer wins whatever the specificity, and unlayered CSS beats them all."
    >
      {/* A global rule with a far higher specificity than a class still loses to a component. */}
      <Global
        styles={{ 'html body main section#layers button.layer-global': { backgroundColor: 'red' } }}
      />
      <Stack gap={3}>
        <Target className="layer-global">a very specific Global rule loses to the component</Target>
        <Row>
          <Button aria-pressed={hasOverride} onClick={() => setOverride(!hasOverride)}>
            app override
          </Button>
        </Row>
        <Target style={hasOverride && app.override}>
          an app rule in the style prop beats the component, :hover included
        </Target>
        <Target className="unlayered">
          unlayered CSS (a style element in index.html) beats the component
        </Target>
        <span>
          Order: <Code>@layer show-theme, show-global, show-components, show-overrides;</Code>
        </span>
      </Stack>
    </Section>
  )
}
