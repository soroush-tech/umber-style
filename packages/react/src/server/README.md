# server/

What a request sends and what the page keeps of it: the slot that holds the state of one request, the elements and the texts that carry what a cache wrote, the sender that writes the style texts of a component, the client component that holds those texts under a nonce, and the store of the registry that `StyleRegistry` (`@umber-style/next`, through `../internal.ts`) provides. Imports no other folder.

`index.ts` re-exports, for the files of the client build, the browser parts: `NonceStyles`, the style elements and the registry. `index.server.ts` re-exports, for the files of the server build, the slot, the sender and the style elements; it names no file that calls a hook or makes a context. A file of the server build never imports `index.ts`: `NonceStyles.tsx` and the registry make a context, and a server that loads the server build with no bundler would load them. Each file has its sidecar `.md` and its tests beside it.

| File                     | What it is for                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| `NonceStyles.tsx`        | The browser part of a request under a nonce: holds the style texts and renders none of them.        |
| `inlineStyles.server.ts` | Makes the function that sends the style texts of a component, in one of two forms by the nonce.     |
| `serverContext.ts`       | The slot of the current request and the readers of its nonce.                                       |
| `styleElements.ts`       | Turns what a cache wrote into the `<style href precedence>` elements and `<meta>` markers of React. |
| `styleRegistry.ts`       | The store of one request, the context that carries it, and how the components fill it.              |
