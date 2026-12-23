// The shared types under the `react-native` condition: the same as `shared.ts`, with the React Native
// binding loaded, so that the `native` part of a shared style is checked against the platform's styles.
// The type it names is how the declarations of both module formats keep the import that loads it.
export type { NativeStyleObject } from '@umber-style/react-native'
export * from './shared'
