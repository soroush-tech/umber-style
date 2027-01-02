# use-playwright.mjs

Runs the browser tier on older browsers. A Playwright version drives only the browsers it was built with,
so an older browser is an older Playwright: the script pins one for the whole workspace, in this checkout,
as `use-react.mjs` does for React.

- **The versions are in one place:** `OLDER_PLAYWRIGHT` in `.github/workflows/ci.yml`. The oldest is the one
  whose browsers are nearest to the two years of `docs/browser-support.md`.
- **All three packages are pinned together** (`playwright`, `playwright-core`, `@playwright/test`), by a root
  `pnpm.overrides`: two versions in one install do not find each other's browsers.
- **Its installer needs an older Node.** Playwright 1.50 and 1.55 cannot unpack a browser on Node 26 (they use an
  option of `fs` that was removed). Only the download runs on Node 22; the tests run on the Node of the
  repository.
- **Not pinned in the lockfile**, so nothing of it reaches a commit or a published package.

```mermaid
flowchart LR
  v["a version"] --> ok{"x.y.z?"}
  ok -->|no| stop["error, exit 1"]
  ok -->|yes| pin["pnpm.overrides in package.json"] --> i["pnpm install --no-frozen-lockfile"]
  i --> d["download the browsers on Node 22"] --> t["test:browser --no-file-parallelism"]
```
