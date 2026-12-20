import type { Cache, PageExtractOptions, PageParts } from '../cache'
import { readRenderedRoots } from './renderContext'
import { scanHtml } from './scanHtml'

// The characters that end or open something in the value of an attribute in double quotes.
const ATTRIBUTE_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '"': '&quot;',
  '<': '&lt;',
  '>': '&gt;',
}

/**
 * The ` nonce="..."` attribute of a style tag written as text, with `&`, `"`, `<` and `>` escaped, or ''
 * without a nonce. Its space comes first, so that it is written right after the name of the tag or
 * another attribute.
 */
export function createNonceAttribute(nonce: string | undefined): string {
  if (nonce === undefined) return ''
  let escaped = ''
  for (const character of nonce) escaped += ATTRIBUTE_ESCAPES[character] ?? character
  return ` nonce="${escaped}"`
}

/** What a style tag is written with, besides its CSS. */
export interface StyleTagOptions {
  /** The nonce of the tag, for a policy that allows style elements by nonce. Default: the cache's (`CacheOptions.nonce`). */
  nonce?: string
}

/** The style element of `css`: the cache's key, the stamp of its options for the browser to compare, and its nonce. */
function createTag(cache: Cache, css: string, nonce = cache.nonce): string {
  return `<style data-style="${cache.prefix}" data-options="${cache.fingerprint}"${createNonceAttribute(nonce)}>${css}</style>`
}

/**
 * The style element of a static page or a server render: everything `cache` inserted, whatever page
 * inserted it. A cache that renders more than one page (a server process) should use `extractPageStyles`,
 * which carries only what one page uses. The element is stamped with the options of the cache
 * (`data-options`), which a cache made in the browser compares with its own; it holds no list of ids,
 * because the browser reads the rules themselves. It carries the nonce of `options`, else that of the
 * cache, when there is one.
 */
export function createStyleTag(cache: Cache, options: StyleTagOptions = {}): string {
  return createTag(cache, cache.extract().css, options.nonce)
}

/** What one page needs: its CSS, what that CSS covers, and the element to put in its head. */
export interface PageStyles {
  /** The CSS of the page: the layer order, the `@property` rules, the `@keyframes` rules, the themes, the rules of its classes. */
  css: string
  /** The theme classes and the classes that `css` has rules for. */
  ids: string[]
  /** The stamp of the options of the cache: the `data-options` of the style element, for a page that writes the element itself. */
  options: string
  /** The style element with `css`, stamped with the options of the cache, with the nonce of the options or of the cache. */
  tag: string
}

/** What `extractPageStyles` is told besides the markup of the page. */
export interface PageStyleOptions {
  /** Theme classes (`themeClass(...)` results, or their first class) to include although no element of `html` has them: the themes the page offers for switching, and the one on `<html>`, which `html` does not hold when it is the markup of the root only. They get the variables that the page uses, like the others. */
  themes?: readonly string[]
  /** Animation names (`keyframes` results) whose `@keyframes` rule to include although no class of `html` uses them: for a use the engine cannot see. Names that `keyframes` did not return are ignored. */
  animations?: readonly string[]
  /**
   * The context object of the server render of the page (Vue: the second argument of `renderToString`,
   * the same object the render ran with). With it the page holds exactly the root themes that render
   * declared, found by id, so that pages rendered one after the other on one engine each get their own root
   * rules, whatever was declared after. Without it the root theme is the one declared last.
   */
  context?: object
}

/**
 * The CSS of one page, decided from the page: the finished `html` is scanned for the class names it
 * holds (the values of its `class` and `className` attributes only; scripts, styles, comments and other
 * attributes are not looked at), and only those classes are written, with the `@keyframes` rules they
 * use and the theme classes trimmed to the variables that the page uses. Nothing depends on what else the cache holds, on the
 * order pages were rendered in, or on pages being rendered at the same time, and the cache is not changed.
 * The `<style href precedence>` elements that `html` carries already (React's server render of the
 * client build emits them) are not written again. The global rules are those inserted for the app
 * (`engine.insertGlobal`), which are in every page, and those of the `Global` components that `html`
 * rendered: a style element it carries, or a marker that names the set (a `<meta name="<prefix>-global">`
 * of React, a comment `<!--<prefix>-global ...-->` of Vue). A set that another page rendered is not.
 * The tag carries the nonce of `options`, else that of the cache, when there is one: a server whose cache
 * serves many requests gives the nonce of each request here.
 */
export function extractPageStyles(
  cache: Cache,
  html: string,
  options: PageStyleOptions & StyleTagOptions = {}
): PageStyles {
  const { css, ids } = cache.extractPage(...readPage(html, options))
  return { css, ids, options: cache.fingerprint, tag: createTag(cache, css, options.nonce) }
}

/** The class names of `html`, and what `extractPage` is told besides them. */
function readPage(
  html: string,
  options: PageStyleOptions
): [classNames: Iterable<string>, options: PageExtractOptions] {
  const { classes, carried, rendered } = scanHtml(html)
  const themes = (options.themes ?? []).flatMap((value) => value.split(/\s+/))
  const roots = options.context === undefined ? undefined : readRenderedRoots(options.context)
  return [classes, { themes, animations: options.animations, carried, rendered, roots }]
}

/**
 * `extractPageStyles` in two parts, decided from `html` the same way: the rules that no class stands for
 * (the layer order, the `@property` and `@keyframes` rules, the theme classes, the global rules) and the
 * rules of the classes. The two CSS texts joined in this order are the CSS of `extractPageStyles`.
 */
export function extractPageStyleParts(
  cache: Cache,
  html: string,
  options: PageStyleOptions = {}
): PageParts {
  return cache.extractPageParts(...readPage(html, options))
}
