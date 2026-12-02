# urls.ts

## What it does

`flipUrls(value)` writes the address of each `url()` of a value for the other side: a run of letters of the
address that is `left`, `right`, `ltr` or `rtl` becomes its opposite (`chevron-left.svg` is
`chevron-right.svg`, `flags/ltr.webp` is `flags/rtl.webp`). Nothing outside `url()` is read. `index.ts`
calls it for every declaration when the switch `urls` is on (it is off by default).

## Why it exists

Some apps keep an image for each direction and name it so. With the switch on, the right-to-left cache
asks for the image of the other direction.

## The logic

```mermaid
flowchart TD
  value["value"] --> find["the next 'url(' (indexOf)"]
  find --> found{"found?"}
  found -->|no| rest["the rest of the value as it is"]
  found -->|yes| close["findClose: the ')' that ends it, quotes skipped"]
  close --> closed{"found?"}
  closed -->|no| rest
  closed -->|yes| fn{"no letter just before 'url('?"}
  fn -->|yes| address["flipAddress: each run of letters that is left, right, ltr or rtl, mirrored"]
  fn -->|no| asIs["the address as it is"]
  address --> find
  asIs --> find
```

## What it guarantees

- A word that only holds a side (`bright.png`, `leftover.svg`) stays: the runs of letters are compared
  whole.
- A function whose name ends in `url` (`myurl(...)`) is not read.
- A `)` inside a quoted address does not end it.

## Decisions

- The whole address is read, its folders too (`rtl/menu.left.gif`): an app that keeps the images of a
  direction in a folder of that name gets them.

## Limits

- Only lowercase words are compared: `Left.png` stays.
- A host name that holds such a word (`left.example.com`) is flipped too.
