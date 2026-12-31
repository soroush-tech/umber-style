// The example of the reference page of withTheme() and withStyle(), as it is on the page.
import { render, screen } from '@testing-library/react'
import { Component } from 'react'
import { createStyle, type SheetEntry } from '@umber-style/react'

const lightTheme = { palette: { primary: '#1b5fd1', surface: '#ffffff' }, space: [0, 4, 8, 16] }

const { StyleSheet, apply, withStyle, withTheme } = createStyle(lightTheme, { prefix: 'doc' })

const sheet = StyleSheet.create((theme) => ({
  card: { padding: theme.space[3], background: theme.palette.surface },
}))

interface CardProps {
  title: string
  theme: typeof lightTheme
  styles: { card: SheetEntry }
}

class Card extends Component<CardProps> {
  static variant = 'outlined'

  render() {
    const { title, theme, styles } = this.props
    return (
      <section {...apply(styles.card)} data-accent={theme.palette.primary}>
        {title}
      </section>
    )
  }
}

// The props of Card without theme and styles, its ref, and its statics.
export const ThemedCard = withTheme(withStyle(sheet)(Card))

describe('the example of withTheme.docs.md', () => {
  it('gives a class component its theme and its styles', () => {
    render(<ThemedCard title="Plan" />)
    expect(screen.getByText('Plan').dataset.accent).toBe('#1b5fd1')
    expect(screen.getByText('Plan').className).toMatch(/^doc-/)
  })
})
