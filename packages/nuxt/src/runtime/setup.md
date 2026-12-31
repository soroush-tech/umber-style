# setup.ts

The plugin that runs the set-up file of the app. `#umber/setup` is an alias that the module sets to the file of
the option `setup`: importing it calls `configure`.

```mermaid
flowchart LR
  entry["the entry of the app"] --> plugin["this plugin, enforce: pre"]
  plugin --> file["#umber/setup: configure()"]
  file --> others["the other plugins, then the components"]
```

`configure` has to run before the first component renders and before anything uses the default style, on the
server and in the browser. It is a file of this package, not a generated one, so that the compiler of `compile`
follows it: it searches the packages it is given by name.
