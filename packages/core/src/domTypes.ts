/** The global scope's type: where the DOM types come from, when the project has them. */
type Globals = typeof globalThis

/** What a name is where the project has no DOM types: a thing the engine only hands on. */
type Opaque = object

/** The page's `Document`, or an opaque object where the project has no DOM types (React Native). */
export type PageDocument = Globals extends { document: infer D } ? D : Opaque

/** The page's `Node`, or an opaque object where the project has no DOM types. */
export type PageNode = Globals extends { Node: { prototype: infer N } } ? N : Opaque

/** The page's `HTMLStyleElement`, or an opaque object where the project has no DOM types. */
export type PageStyleElement = Globals extends { HTMLStyleElement: { prototype: infer E } }
  ? E
  : Opaque

/** The page's `ParentNode` (a document or an element), or an opaque object where the project has no DOM types. */
export type PageParent = Globals extends { Element: { prototype: infer E } }
  ? E | PageDocument
  : Opaque

/** The page's `Element`, or an opaque object where the project has no DOM types. */
export type PageElement = Globals extends { Element: { prototype: infer E } } ? E : Opaque
