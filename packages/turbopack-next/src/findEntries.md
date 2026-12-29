# findEntries.ts

The entries of the App Router of a project: the files that Next.js loads by itself, which the compile starts from, each with the layouts and templates around it.

```mermaid
flowchart TD
  root["the project"] --> app{"app, or else src/app?"}
  app -->|neither| none["no entries"]
  app --> folder["a folder: its files whose name is an entry, with an extension of pageExtensions"]
  folder --> parents["its layout and template join the parents of the folder"]
  parents --> entries["each entry file, with the parents down to its folder"]
  parents --> folder
```

## Decided

- The names are those of the files that Next.js renders: pages, layouts, templates, and the files for loading, errors and the like. A route handler has no components, and is none.
- A name is an entry when the file is `<name>.<extension>` for one of `pageExtensions`, so an extension with a dot (`full.tsx`) works, and `page.full.tsx` is no entry of `['tsx']` alone.
- A layout or a template is among its own parents: it changes nothing, as an entry loads with itself.
- Every folder is read, also a private one and a slot: an entry too many costs a compile of what it imports, and one too few would leave its modules out.
