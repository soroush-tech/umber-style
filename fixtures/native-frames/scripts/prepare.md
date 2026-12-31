# prepare.mjs

## What it does

Makes the app that goes on a device, in a folder outside the workspace.

```mermaid
flowchart TD
  folder{"the folder new or empty?"} -->|"no"| stop["stop"]
  folder -->|"yes"| build["build core, cache, react-native, motion"]
  build --> pack["pnpm pack each into the folder"]
  pack --> write["package.json from device/, the tarballs in it; app.json, index.tsx, src/"]
  write --> install["npm install"]
  install --> versions["versions.json: what was installed, and the commit"]
```

## Why outside the workspace

- The app gets the packages as they would be published: `dist`, through `publishConfig`, from a tarball.
- The workspace develops against another React Native than Expo has; in one tree the app could get both.
- pnpm's paths are long, and a native build on Windows fails on long paths.
- CI installs no Expo.

`versions.json` is read by the report, so that a result names what it measured. The script deletes nothing:
after a change, give it a new folder.
