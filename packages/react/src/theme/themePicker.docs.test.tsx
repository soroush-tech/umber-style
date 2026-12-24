import { act, render, screen } from '@testing-library/react'
import { createCache, createMemorySheet } from '@umber-style/core'
import { useSelectTheme } from '../hooks'
import { createStyle } from '../style/createStyle'

// The picker of docs/root-theme.md, "A theme picker": the code of the page is the code here.

const light = { palette: { text: '#111111' } }
const dark = { palette: { text: '#eeeeee' } }
const pink = { palette: { text: '#aa0055' } }
const themes = { light, dark }

const { ThemeProvider } = createStyle(light, {
  prefix: 'pick',
  cache: createCache({ hasLayers: true, prefix: 'pick', sheet: createMemorySheet() }),
})

// region: picker
function ThemePicker() {
  const [current, setTheme, names] = useSelectTheme<typeof themes>()
  return names.map((name) => (
    <button key={name} type="button" aria-pressed={current === name} onClick={() => setTheme(name)}>
      {name}
    </button>
  ))
}
// endregion

const buttons = () => screen.getAllByRole('button').map((button) => button.textContent)
const pressed = () => screen.getByRole('button', { pressed: true }).textContent
const press = (name: string) => act(() => screen.getByRole('button', { name }).click())

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  document.documentElement.removeAttribute('data-theme')
  localStorage.clear()
})

describe('the theme picker of the docs', () => {
  it('is three-way for light and dark: system is chosen until another is', () => {
    render(
      <ThemeProvider themes={themes} system>
        <ThemePicker />
      </ThemeProvider>
    )
    expect(buttons()).toEqual(['light', 'dark', 'system'])
    expect(pressed()).toBe('system')
    press('dark')
    expect(pressed()).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    press('system')
    expect(pressed()).toBe('system')
    expect(localStorage.getItem('umber-theme')).toBeNull()
  })

  it('has a button for each of any number of themes', () => {
    render(
      <ThemeProvider themes={{ light, dark, pink }} system>
        <ThemePicker />
      </ThemeProvider>
    )
    expect(buttons()).toEqual(['light', 'dark', 'pink', 'system'])
    press('pink')
    expect(pressed()).toBe('pink')
  })

  it('offers no system without a light and a dark theme: the first name is the default', () => {
    render(
      <ThemeProvider themes={{ pink, blue: dark }}>
        <ThemePicker />
      </ThemeProvider>
    )
    expect(buttons()).toEqual(['pink', 'blue'])
  })
})
