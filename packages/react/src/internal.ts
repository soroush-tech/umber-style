// What the sibling packages of the family need from the binding, not for apps: this entry makes no promise of stability between releases.
// `@umber-style/next` re-exports it. It imports `next/navigation`, so only a program that has `next` loads this entry.
export { StyleRegistry, type StyleRegistryProps, type UmberCache } from './registry'
