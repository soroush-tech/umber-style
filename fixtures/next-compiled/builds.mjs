// The builds of the app, each with its port: with `withUmber` and without it, for the tests to compare. A
// second pair has partial prerendering, a switch of the whole app that the routes of `.full.tsx` do not build with.
// A third is a static export. It is built first: Next.js empties `.next`, the folder of the other builds, for it.
export const BUILDS = {
  'export-compiled': 4118,
  'export-plain': 4119,
  compiled: 4114,
  plain: 4115,
  'ppr-compiled': 4116,
  'ppr-plain': 4117,
}
