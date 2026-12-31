# useRecorder.ts

## What it does

Records the times between frames in a frame callback of the UI thread.

```mermaid
flowchart TD
  ask["record(duration) on the JavaScript thread"] --> arm["empty the list, set the time left"]
  frame["each frame, UI thread"] --> on{"time left and a previous frame?"}
  on -->|"no"| skip["nothing"]
  on -->|"yes"| push["keep the time since the previous frame, take it from the time left"]
  push --> done{"none left?"}
  done -->|"yes"| answer["send the list to the JavaScript thread"]
```

The window is counted on the UI thread: a JavaScript thread that is held only delays the answer. A frame the
UI thread was on time for and the render thread or the GPU was not is not seen here.
