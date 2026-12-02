/** Each word of a file name that names a side or a direction, by the word for the other one. */
const MIRRORED: Readonly<Record<string, string>> = {
  left: 'right',
  right: 'left',
  ltr: 'rtl',
  rtl: 'ltr',
}

/** Whether `char` is an ASCII letter: the words of a name are the runs of letters. */
function isLetter(char: string): boolean {
  const lower = char.toLowerCase()
  return lower >= 'a' && lower <= 'z'
}

/** The address `address` with each run of letters that is `left`, `right`, `ltr` or `rtl` written for the other side. */
function flipAddress(address: string): string {
  let text = ''
  let index = 0
  while (index < address.length) {
    let end = index
    while (end < address.length && isLetter(address[end])) end++
    if (end === index) {
      text += address[index]
      index++
      continue
    }
    const word = address.slice(index, end)
    text += Object.hasOwn(MIRRORED, word) ? MIRRORED[word] : word
    index = end
  }
  return text
}

/** Where the `url(` that starts at `open` ends: the index of its closing parenthesis, quotes skipped, or -1. */
function findClose(value: string, open: number): number {
  let quote = ''
  for (let index = open + 4; index < value.length; index++) {
    const char = value[index]
    if (quote !== '') {
      if (char === quote) quote = ''
    } else if (char === '"' || char === "'") quote = char
    else if (char === ')') return index
  }
  return -1
}

/**
 * `value` with the address of each `url()` written for the other side: a word of the address that is
 * `left`, `right`, `ltr` or `rtl`, between characters that are not letters (`arrow-left.png`,
 * `icon_rtl.svg`), becomes its opposite; `bright.png` stays. Nothing outside `url()` is read.
 */
export function flipUrls(value: string): string {
  let text = ''
  let from = 0
  let open = value.indexOf('url(')
  while (open !== -1) {
    const close = findClose(value, open)
    if (close === -1) break
    const isFunction = open === 0 || !isLetter(value[open - 1])
    const address = value.slice(open + 4, close)
    text += value.slice(from, open + 4) + (isFunction ? flipAddress(address) : address)
    from = close
    open = value.indexOf('url(', close)
  }
  return text + value.slice(from)
}
