import { Suspense } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import type { ThemeChoices } from '@umber-style/core'
import { ChoicesRoot } from '../choices'
import { createStyle } from '../style/createStyle'

// What a boundary that hydrates late shows in a real browser, from the HTML of the server to the end.

const themes = { light: { name: 'light' }, dark: { name: 'dark' } }

let count = 0
let root: Root | undefined

afterEach(() => {
  root?.unmount()
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-theme')
  localStorage.clear()
})

/** Hydrates a page with `dark` stored, and gives every text that the reader in its boundary held. */
async function readTexts(choices: ThemeChoices | undefined) {
  count += 1
  const { ThemeProvider, useTheme } = createStyle(themes.light, {
    prefix: `latepaint${count}`,
    hasServerStyleElements: false,
  })
  const Name = () => <p>{(useTheme() as typeof themes.light).name}</p>
  const app = (
    <ChoicesRoot choices={choices}>
      <ThemeProvider themes={themes} defaultTheme="light">
        <Suspense fallback="wait">
          <Name />
        </Suspense>
      </ThemeProvider>
    </ChoicesRoot>
  )
  const host = document.body.appendChild(document.createElement('div'))
  host.innerHTML = renderToString(app)
  localStorage.setItem('umber-theme', 'dark')
  const node = host.querySelector('p') as HTMLElement
  const texts = [node.textContent]
  const observer = new MutationObserver(() => texts.push(node.textContent))
  observer.observe(host, { subtree: true, childList: true, characterData: true })
  const errors: unknown[] = []
  root = hydrateRoot(host, app, { onRecoverableError: (error) => errors.push(error) })
  await expect.poll(() => host.querySelector('p')?.textContent).toBe('dark')
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 50)))
  observer.disconnect()
  return { texts, errors, isKept: host.querySelector('p') === node }
}

describe('a boundary that hydrates late, in a browser', () => {
  it('never holds another theme than the chosen one where the server was told it', async () => {
    const { texts, errors, isKept } = await readTexts({ 'umber-theme': 'dark' })
    expect([...new Set(texts)]).toEqual(['dark'])
    expect(errors).toEqual([])
    expect(isKept).toBe(true)
  })

  it('goes from the theme of the server to the stored one in the same element', async () => {
    const { texts, errors, isKept } = await readTexts(undefined)
    expect([...new Set(texts)]).toEqual(['light', 'dark'])
    expect(errors).toEqual([])
    expect(isKept).toBe(true)
  })
})
