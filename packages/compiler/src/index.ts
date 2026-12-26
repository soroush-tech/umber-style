// What needs no build tool at run time: nothing that this entry reaches imports a value from `vite`.
export * from './basePlan'
export { type CompiledBase, createBaseExtractor } from './compile/extractBase'
export * from './compile/registration'
