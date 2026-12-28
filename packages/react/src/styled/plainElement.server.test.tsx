import { createCache, createEngine } from '@umber-style/core'
import { bindEngine } from '../style/createStyle.server'
import type { CacheFunction } from '../server/serverContext'
import { findAll, resolveTree, type ResolvedNode } from '../vitest.resolveTree'

// A class of a sheet entry on a plain element of a server component has no CSS (#369). The forms the
// docs give instead are the ones below: docs/nextjs.md, "A plain element in a server component".

const theme = { palette: { text: '#111111' } }

/** The slot of one request, which `React.cache` keeps inside a real server render only. */
const requestCache: CacheFunction = (make) => {
  let value: ReturnType<typeof make> | undefined
  return () => (value ??= make())
}

function setup() {
  const engine = createEngine(theme, { prefix: 'p', cache: createCache({ prefix: 'p' }) })
  return bindEngine(engine, requestCache)
}

const readCss = (tree: ResolvedNode[]) =>
  findAll(tree, 'style')
    .map((element) => element.children.join(''))
    .join('')

describe('a sheet entry on a plain element in the server components build', () => {
  it('gets a class and no style element from apply() and .className', async () => {
    const { StyleSheet, apply } = setup()
    const styles = StyleSheet.create({ box: { paddingLeft: 7 } })
    const tree = await resolveTree(
      <>
        <p {...apply(styles.box)}>apply</p>
        <div className={styles.box.className}>className</div>
      </>
    )
    expect(findAll(tree, 'p')[0].props.className).toBe(styles.box.className)
    expect(findAll(tree, 'div')[0].props.className).toBe(styles.box.className)
    expect(findAll(tree, 'style')).toEqual([])
  })

  it('gets its rule from a styled component given the entry or the handle in style', async () => {
    const { StyleSheet, styled } = setup()
    const styles = StyleSheet.create({ box: { paddingLeft: 7 } })
    const toned = StyleSheet.create((view) => ({ note: { color: view.palette.text } }))
    const Box = styled('div')({})
    const tree = await resolveTree(
      <>
        <Box style={styles.box}>entry</Box>
        <Box as="p" style={toned.note}>
          handle
        </Box>
      </>
    )
    const css = readCss(tree)
    const [first] = String(findAll(tree, 'div')[0].props.className).split(' ').reverse()
    const [second] = String(findAll(tree, 'p')[0].props.className).split(' ').reverse()
    expect(css).toContain(`.${first}{padding-left:7px;}`)
    expect(css).toContain(`.${second}{color:var(--p-palette-text);}`)
  })

  it('gets the rules of body and html from Global', async () => {
    const { StyleSheet, Global } = setup()
    const styles = StyleSheet.create({ body: { margin: 0 }, html: { fontSize: 15 } })
    const tree = await resolveTree(<Global styles={{ body: styles.body, html: styles.html }} />)
    const css = readCss(tree)
    expect(css).toContain('body{margin:0;}')
    expect(css).toContain('html{font-size:15px;}')
  })
})
