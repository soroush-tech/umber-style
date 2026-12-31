# pages

The records of the registry: one data file for each package, `<package>.json`.

A key is the `<Name>` of a page. Its record has `exports`, the names the page documents by the entry of
the package that exports them, and where they differ from the usual: `entry` (the page of an entry other
than the root, whose route ends in it), `isLive: false` (nothing to run in a web page) and `also` (the
names another package exports again). They are data, not code: nothing in them is worked out.

`page.ts` has the shapes, and `pagesOf()`, which adds the route and the two files from the folder of the
package and the name of the page. `../index.ts` joins the lists, and its test checks them against the
disk and the exports.

A new package adds its file here and two lines in `../index.ts`.

```mermaid
flowchart LR
  data["core.json, react.json, motion.json, ..."] --> pagesOf["pagesOf(): route and files"]
  pagesOf --> index["../index.ts: pages, apis"]
  index --> test["index.test.ts: disk and exports"]
```
