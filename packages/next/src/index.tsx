'use client'

// The component is the binding's: it is made of the registry its components write into, which is a context
// of that package's modules, so it is re-exported and never copied (#248).
export {
  StyleRegistry,
  type StyleRegistryProps,
  type UmberCache,
} from '@umber-style/react/internal'
