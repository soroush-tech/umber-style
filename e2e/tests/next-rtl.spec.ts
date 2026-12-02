import { RTL_ROUTES, runRtlScenario } from '../helpers/rtl'
import { test } from '../helpers/test'

// Right to left on the production build of the App Router fixture `next-rtl` (see helpers/rtl.ts): a
// server component and a client component flip under `<html dir="rtl">`, the first HTML has the classes
// of the hydrated page, and an area under `Direction dir="ltr"` stays left to right. The
// development tier runs the same pages in dev-tests/rtl.spec.ts.
for (const route of RTL_ROUTES) {
  test(`right to left: ${route.title} (${route.path})`, async ({ page, request, fixture }) => {
    await runRtlScenario(page, { request, port: fixture.port }, route.path)
  })
}
