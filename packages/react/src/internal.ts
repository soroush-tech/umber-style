// What the sibling packages of the family need from the binding, not for apps: this entry makes no promise of stability between releases.
// `@umber-style/next` builds `StyleRegistry` on it: the store that the binding's components write into.
export { ChoicesRoot } from './choices'
export {
  createRegistryStore,
  getRegistryContext,
  markRegistryRendered,
  registerTexts,
  type StyleRegistryStore,
} from './server'
