# pages

The records of the registry, one file for each package, so that no file holds them all.

`page.ts` has the shape of a record (`DocsPage`) and `page()`, which works out the route and the two
files from the folder of the package and the name of the page. Each `<package>.ts` is the list of that
package. `../index.ts` joins the lists, and its test checks them against the disk and the exports.

A new package adds its file here and one line in `../index.ts`. One that only exports others again has
records in `../reexports.ts` instead.

```mermaid
flowchart LR
  page["page()"] --> lists["core.ts, react.ts, motion.ts, ..."]
  lists --> index["../index.ts: pages, apis"]
  index --> test["index.test.ts: disk and exports"]
```
