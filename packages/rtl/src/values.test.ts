import { isLength, isVar, joinWords, mapWords, negateLength, splitWords } from './values'

describe('splitWords', () => {
  it('cuts a value at white space, commas and slashes, and keeps the text between the words', () => {
    expect(splitWords('  6px 9px,\t2em/ 1rem ')).toEqual({
      words: ['6px', '9px', '2em', '1rem'],
      gaps: ['  ', ' ', ',\t', '/ ', ' '],
    })
  })

  it('keeps a function and a quoted text whole, with what they hold', () => {
    expect(splitWords('rgb(1, 2, 3) "a, b/c" fn(x (y, z))').words).toEqual([
      'rgb(1, 2, 3)',
      '"a, b/c"',
      'fn(x (y, z))',
    ])
    expect(splitWords("url('a b') 'c(d' 1px").words).toEqual(["url('a b')", "'c(d'", '1px'])
  })

  it('reads a closing parenthesis with none open as a character of the word', () => {
    expect(splitWords('a) b').words).toEqual(['a)', 'b'])
  })

  it('has one gap and no word for an empty or blank value', () => {
    expect(splitWords('')).toEqual({ words: [], gaps: [''] })
    expect(splitWords(' , ')).toEqual({ words: [], gaps: [' , '] })
  })

  it('is undone by joinWords, character for character', () => {
    for (const value of ['', '7px', ' a  b ', 'x,y / z', 'calc( 1px + 2px )  ,"q r"']) {
      expect(joinWords(splitWords(value))).toBe(value)
    }
  })
})

describe('mapWords', () => {
  it('replaces each word with what the function returns for it and its index, and keeps the gaps', () => {
    expect(mapWords(' a,  b / c', (word, index) => `${word}${index}`)).toBe(' a0,  b1 / c2')
  })
})

describe('isLength', () => {
  it('is true for a number, with or without a unit or a sign, and for a math function', () => {
    const words = ['0', '12px', '.25em', '-3vw', '+7%', '-.5rem', 'calc(1px + 1em)']
    for (const word of [...words, 'MAX(1px, 2em)', 'clamp(1px, 2vw, 3px)', 'min(4px,1em)']) {
      expect(isLength(word)).toBe(true)
    }
  })

  it('is false for a keyword, a colour, a reference and any other function', () => {
    const words = ['', 'inset', 'red', '#fff', '-webkit-box', 'var(--x)', 'rgb(0 0 0)', '-']
    for (const word of [...words, '(1px)']) {
      expect(isLength(word)).toBe(false)
    }
  })
})

describe('isVar', () => {
  it('is true for a var(), with or without a fallback, in any case', () => {
    for (const word of ['var(--x)', 'var(--x, 2px)', 'VAR(--x, var(--y, 1px))']) {
      expect(isVar(word)).toBe(true)
    }
  })

  it('is false for any other word', () => {
    for (const word of ['', 'var', 'var(--x', 'calc(var(--x))', 'red', '2px']) {
      expect(isVar(word)).toBe(false)
    }
  })
})

describe('negateLength', () => {
  it('gives a number the other sign and keeps its unit', () => {
    expect(negateLength('11px')).toBe('-11px')
    expect(negateLength('-11px')).toBe('11px')
    expect(negateLength('+11px')).toBe('-11px')
    expect(negateLength('.75em')).toBe('-.75em')
    expect(negateLength('-.75em')).toBe('.75em')
  })

  it('keeps a zero as it is', () => {
    expect(negateLength('0')).toBe('0')
    expect(negateLength('0.0px')).toBe('0.0px')
  })

  it('multiplies anything else by -1 in a calc()', () => {
    expect(negateLength('var(--gap)')).toBe('calc(-1 * var(--gap))')
    expect(negateLength('calc(2px + 1em)')).toBe('calc(-1 * calc(2px + 1em))')
  })
})
