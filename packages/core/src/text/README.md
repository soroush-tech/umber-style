# text/

Readers of plain text: the small, hand-written scanners that the rest of the engine builds on. A file here imports no other folder.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File           | What it is for                                                                           |
| -------------- | ---------------------------------------------------------------------------------------- |
| `codeAt.ts`    | The code point of a text at an index, `NaN` past the end.                                |
| `cssName.ts`   | Reads a CSS identifier (a class or variable name) out of text, with its escapes decoded. |
| `hash.ts`      | A short, stable base 36 hash of a string.                                                |
| `variables.ts` | The names of the variables a CSS text refers to through `var(...)`.                      |
