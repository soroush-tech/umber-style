// The record of a reference page, and what makes it from the data file of its package. See README.md.

export interface DocsPage {
  /** The package name on npm. */
  package: string
  /** `<Name>` of the two files. */
  name: string
  /** The import path of the page, without the scope. */
  route: string
  /** The reference, from the root of the repository. */
  docs: string
  /** The page with the live demos, from the root of the repository. */
  demo: string
  /** Whether the demo page has a demo that runs in a web page. */
  isLive: boolean
  /** The names the page documents, by the entry of the package that exports them. */
  exports: Record<string, readonly string[]>
  /**
   * The names among them that another package exports again, by the folder of that package and its
   * entry: they are documented here and nowhere else.
   */
  also: Record<string, DocsPage['exports']>
}

/** A page as the data file of its package has it, under its name. */
export interface PageRecord {
  /** The entry the route ends in, for a page whose route is an entry of its own; the name otherwise. */
  entry?: string
  /** Default true. */
  isLive?: boolean
  exports: DocsPage['exports']
  also?: DocsPage['also']
}

/** The pages of the package in `folder`, from its data file. */
export function pagesOf(folder: string, records: Record<string, PageRecord>): DocsPage[] {
  return Object.entries(records).map(
    ([name, { entry = name, isLive = true, exports, also = {} }]) => {
      const file = `packages/${folder}/src/${name}`
      return {
        package: `@umber-style/${folder}`,
        name,
        route: `/${folder}/${entry}/`,
        docs: `${file}.docs.md`,
        demo: `${file}.demo.mdx`,
        isLive,
        exports,
        also,
      }
    }
  )
}
