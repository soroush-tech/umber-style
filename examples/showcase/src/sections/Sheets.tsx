import { css as emit, cx, injectGlobal, keyframes as emitKeyframes } from '@umber-style/css'
import {
  apply,
  css,
  type SheetEntry,
  styled,
  StyleSheet,
  type Theme,
  useStyle,
  withStyle,
  withTheme,
} from '@umber-style/react'
import { Component, useState } from 'react'
import { Button, Code, Grid, Label, Row, Section, Stack } from '../ui'

// 5. StyleSheet.create and the style prop
const sheet = StyleSheet.create((theme) => ({
  box: {
    padding: theme.space[4],
    borderRadius: theme.radii.md,
    border: `2px solid ${theme.palette.primary}`,
  },
  filled: { backgroundColor: theme.palette.primary, color: theme.palette.onPrimary },
  round: { borderRadius: theme.radii.full },
}))
const fixed = StyleSheet.create({ dashed: { borderStyle: 'dashed' } })

const Panel = styled('div', { name: 'Panel' })(({ theme }) => ({
  padding: theme.space[2],
  borderRadius: 0,
  color: theme.palette.text,
  border: `2px solid ${theme.palette.border}`,
}))

class Legacy extends Component<{ styles: { box: SheetEntry } }> {
  render() {
    return <p {...apply(this.props.styles.box)}>class component with withStyle</p>
  }
}
const WithStyle = withStyle(sheet)(Legacy)
const ThemeName = withTheme(({ theme }: { theme: Theme }) => <Code>{theme.palette.primary}</Code>)

export function Sheets() {
  const styles = useStyle(sheet)
  const [isFilled, setFilled] = useState(false)
  const [isRound, setRound] = useState(false)
  const [width, setWidth] = useState(100)
  return (
    <Section
      id="sheets"
      title="StyleSheet and the style prop"
      caption="Sheet entries, lists and plain objects merge into one class in the overrides layer, so they win over the component."
    >
      <Row>
        <Button aria-pressed={isFilled} onClick={() => setFilled(!isFilled)}>
          filled entry
        </Button>
        <Button aria-pressed={isRound} onClick={() => setRound(!isRound)}>
          round entry
        </Button>
        <Button onClick={() => setWidth(width === 100 ? 60 : 100)}>width {width}%</Button>
      </Row>
      <Panel style={styles.box}>one entry</Panel>
      <Panel
        style={[
          styles.box,
          isFilled && styles.filled,
          isRound && styles.round,
          { width: `${width}%` },
        ]}
      >
        a list: entries and a plain object, the last wins
      </Panel>
      <Panel style={{ borderRadius: 24, textAlign: 'center' }}>
        a plain object beats the component's borderRadius: 0
      </Panel>
      <Panel style={[sheet.box, fixed.dashed]}>
        sheet.box handle (no hook) and an object sheet
      </Panel>
      <p {...apply(styles.box, styles.filled)}>apply() on a plain paragraph</p>
      <WithStyle />
      <span>
        withTheme: primary is <ThemeName />
      </span>
    </Section>
  )
}

// 6. css(), the template form, and @umber-style/css
const pill = css({
  display: 'inline-block',
  padding: '6px 14px',
  borderRadius: 999,
  border: '2px solid currentColor',
})
const strong = css(pill, { fontWeight: 800 })
const shadowed = css`
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
`
const Composed = styled('span')(pill, { fontStyle: 'italic' })

injectGlobal({ '.plain-mark': { textDecoration: 'underline wavy' } })
const wiggle = emitKeyframes({ '0%, 100%': { rotate: '-2deg' }, '50%': { rotate: '2deg' } })
const plain = emit({
  display: 'inline-block',
  padding: '6px 14px',
  borderRadius: 8,
  border: '1px dashed currentColor',
})
const plainActive = emit({
  borderStyle: 'solid',
  animation: `${wiggle} 600ms ease-in-out infinite`,
})

export function CssSection() {
  const [isActive, setActive] = useState(false)
  return (
    <Section
      id="css"
      title="css, cx and templates"
      caption="css() of the React binding makes reusable styles; @umber-style/css gives class names with no theme, and cx merges them."
    >
      <Grid min={260}>
        <Stack gap={2}>
          <Label>@umber-style/react</Label>
          <Row>
            <span {...apply(pill)}>apply(pill)</span>
            <span className={String(strong)}>css(pill, ...)</span>
          </Row>
          <Row>
            <span {...apply(pill, shadowed)}>template css</span>
            <Composed>css in styled</Composed>
          </Row>
          <Code>{strong.styles}</Code>
        </Stack>
        <Stack gap={2}>
          <Label>@umber-style/css</Label>
          <Row>
            <span className={cx(plain, isActive && plainActive)}>cx(plain, active)</span>
            <span className="plain-mark">injectGlobal</span>
          </Row>
          <Row>
            <Button aria-pressed={isActive} onClick={() => setActive(!isActive)}>
              toggle cx
            </Button>
          </Row>
        </Stack>
      </Grid>
    </Section>
  )
}
