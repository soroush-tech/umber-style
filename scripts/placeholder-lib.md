# placeholder-lib.mjs

The logic of `pnpm placeholder`: argument parsing, the free/taken/unknown check of a name, the
temporary folder of a placeholder and the publish loop. It is described in `placeholder.md`; it is a
separate file so that the tests can import it without the command line running and exiting.

```mermaid
flowchart LR
  parseArgs --> publishPlaceholders
  publishPlaceholders --> checkName
  publishPlaceholders --> buildFolder
  publishPlaceholders --> summarize
```
